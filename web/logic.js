// ───────── 交易所看盤（手機版）核心邏輯：格式化、名稱對照、搜尋、素質解讀 ─────────
// 從電腦版 maple_market_viewer.py 移植，行為保持一致。

const KST_SKEW_MS = 9 * 3600 * 1000;   // 網站把韓國時間當 UTC 存，時間戳記固定快 9 小時
const MIN_INTERVAL = 3;                // 網站 CDN 約 3 分鐘更新一次
const REQUEST_GAP = 400;               // 每個請求至少間隔
const MAX_NAME_QUERIES = 8;

const MAIN_ZH = { WEAPON: "武器", ARMOUR: "防具", ACCESSORY: "飾品", SHIELD: "副武器",
  CONSUME: "消耗", ETC: "其他", CASH: "商城" };
const SUB_ZH = { Scroll: "卷軸", Throwing: "飛鏢", Arrow: "箭矢", Bullet: "子彈", Capsule: "膠囊",
  Cube: "方塊", ProtectCharm: "護身符", Consume: "", Etc: "", Longcoat: "套服", Top: "上衣",
  Bottom: "褲裙", Helmet: "帽子", Gloves: "手套", Shoes: "鞋子", Cape: "披風", Earring: "耳環",
  Spear: "槍", Bow: "弓", Crossbow: "弩", Wand: "短杖", Staff: "長杖", Knuckle: "指虎", Gun: "火槍",
  Claw: "拳套", Dagger: "短劍", PetEquipment: "寵物裝備" };
const JOB_ZH = { Warrior: "劍士", Magician: "法師", Archer: "弓箭手", Bowman: "弓箭手", Thief: "盜賊",
  Pirate: "海盜", Beginner: "初心者", Mercedes: "精靈遊俠" };
const CATEGORIES = [["全部", ""], ["裝備", "EQUIPMENT"], ["消耗", "CONSUME"], ["商城", "CASH"], ["其他", "ETC"]];

function fmtPrice(v) {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n).toLocaleString("en-US") : String(v);
}

function fmtShort(v) {
  if (v === null || v === undefined) return "—";
  v = Math.trunc(Number(v));
  const yi = Math.floor(v / 1e8), r = v % 1e8, wan = Math.floor(r / 1e4), r2 = r % 1e4;
  const parts = [];
  if (yi) parts.push(`${yi.toLocaleString("en-US")}億`);
  if (wan) parts.push(`${wan.toLocaleString("en-US")}萬`);
  if (r2 || !parts.length) parts.push(r2.toLocaleString("en-US"));
  return parts.join("");
}

function withShort(v) {
  if (v === null || v === undefined) return "—";
  return fmtPrice(v) + (Number(v) >= 10000 ? `（${fmtShort(v)}）` : "");
}

function parsePrice(text) {
  const s = String(text || "").replace(/[\s,，]/g, "");
  if (!s) return null;
  const m = s.match(/^(?:(\d+(?:\.\d+)?)億)?(?:(\d+(?:\.\d+)?)萬)?(\d+)?$/);
  if (!m || (m[1] === undefined && m[2] === undefined && m[3] === undefined)) throw new Error("bad price");
  return Math.round(Number(m[1] || 0) * 1e8 + Number(m[2] || 0) * 1e4 + Number(m[3] || 0));
}

function pad2(n) { return String(n).padStart(2, "0"); }

function fmtTs(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || !n) return "";
  const d = new Date(n - KST_SKEW_MS);
  return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function typeLabel(main, sub) {
  const m = MAIN_ZH[main || ""] ?? (main || "");
  if ((sub || "").startsWith("CASH_Equipment_")) sub = sub.slice("CASH_Equipment_".length);
  const s = SUB_ZH[sub] ?? (sub || "");
  return s && s.toLowerCase() !== (main || "").toLowerCase() ? `${m}/${s}` : m;
}

function reqLabel(req) {
  if (!req) return "";
  const parts = [];
  if (req.level) parts.push(`Lv${req.level}`);
  if (req.jobs && req.jobs.length) parts.push(req.jobs.map(j => JOB_ZH[j] || j).join("、"));
  return parts.join(" ");
}

// ───────── 中韓名稱對照 ─────────
const HANGUL = /[가-힣]/;
function norm(s) { return String(s || "").replace(/\s+/g, ""); }

// 網站對照表 → 精簡成 [[韓文, 繁中, 簡中], ...]，存手機比較省空間
function compactLocale(data) {
  const out = [];
  for (const [key, v] of Object.entries(data || {})) {
    if (!v || typeof v !== "object") continue;
    const ko = v.ko || key;
    out.push([ko, v.zhTw || v.zhCn || ko, v.zhCn || "", key]);
  }
  return out;
}

class Names {
  constructor() { this.ready = false; this.byKo = new Map(); this.entries = []; }
  load(compact) {
    const byKo = new Map(), entries = [];
    for (const [ko, zh, cn, key] of compact) {
      byKo.set(norm(ko), [zh, cn]);
      if (key && !byKo.has(norm(key))) byKo.set(norm(key), [zh, cn]);
      entries.push([norm(zh).toLowerCase(), norm(cn).toLowerCase(), zh, ko]);
    }
    this.byKo = byKo; this.entries = entries; this.ready = true;
  }
  zh(ko) { const v = this.byKo.get(norm(ko)); return v ? v[0] : (ko || ""); }
  matches(ko, text) {
    const t = norm(text).toLowerCase();
    if (HANGUL.test(t)) return norm(ko).includes(t);
    const v = this.byKo.get(norm(ko));
    if (!v) return false;
    return norm(v[0]).toLowerCase().includes(t) || norm(v[1]).toLowerCase().includes(t);
  }
  search(text, limit = 40) {
    const t = norm(text).toLowerCase();
    if (!t) return [];
    const isKo = HANGUL.test(t), hits = [], seen = new Set();
    for (const [nzh, ncn, zh, ko] of this.entries) {
      const hay = isKo ? [norm(ko)] : [nzh, ncn];
      let best = null;
      for (const h of hay) {
        if (h && h.includes(t)) {
          const score = [h === t ? 0 : h.startsWith(t) ? 1 : 2, h.length];
          if (!best || score[0] < best[0] || (score[0] === best[0] && score[1] < best[1])) best = score;
        }
      }
      if (best && !seen.has(norm(ko))) { seen.add(norm(ko)); hits.push([best, zh, ko]); }
    }
    hits.sort((a, b) => a[0][0] - b[0][0] || a[0][1] - b[0][1] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
    return hits.slice(0, limit).map(h => [h[1], h[2]]);
  }
}

// API 只認韓文名稱（子字串比對）：中文先找候選韓文名，查完再用中文過濾一次
async function searchItems(api, names, text, category) {
  text = text.trim();
  if (HANGUL.test(text)) {
    const data = await api.grouped({ itemName: text, category, size: 100 });
    const items = data.items || [];
    return [items, `找到 ${items.length} 筆` + (data.hasNext ? "（太多了，只列前 100 筆）" : "")];
  }
  const cands = names.search(text);
  if (!cands.length) return [[], `中文對照表裡找不到「${text}」`];
  const queried = [], results = new Map();
  let truncated = false;
  for (const [, ko] of cands) {
    if (queried.some(q => ko.includes(q))) continue;
    if (queried.length >= MAX_NAME_QUERIES) { truncated = true; break; }
    queried.push(ko);
    const data = await api.grouped({ itemName: ko, category, size: 100 });
    for (const it of data.items || []) {
      if (names.matches(it.itemName, text) && !results.has(it.itemCode)) results.set(it.itemCode, it);
    }
  }
  const items = [...results.values()].sort((a, b) =>
    names.zh(a.itemName).length - names.zh(b.itemName).length || (b.onSaleCount || 0) - (a.onSaleCount || 0));
  let note = `找到 ${items.length} 筆正在賣的物品`;
  if (truncated) note += "（符合的名稱太多，打完整一點會更準）";
  return [items, note];
}

// ───────── 裝備素質解讀（代號取自網站前端，2026-11 版） ─────────
const STAT_ZH = { b1: "STR", b2: "DEX", b3: "INT", b4: "LUK", b5: "名聲", c1: "攻擊力", c2: "魔法攻擊力",
  c3: "物理防禦力", c4: "魔法防禦力", c6: "命中率", c7: "迴避率", c8: "HP", c9: "MP", c10: "移動速度",
  c11: "跳躍力", c12: "攻擊速度", c13: "擊退", c15: "爆擊率", c16: "攻速", r1: "冰冷耐性", r2: "火焰耐性",
  r3: "閃電耐性", r4: "毒耐性", r5: "神聖耐性" };
const STAT_SHORT = { c1: "攻擊", c2: "魔攻", c3: "物防", c4: "魔防", c6: "命中", c7: "迴避", c10: "移速",
  c11: "跳躍", c13: "擊退", c15: "爆擊", c16: "攻速", r1: "冰抗", r2: "火抗", r3: "雷抗", r4: "毒抗", r5: "聖抗" };
const POT_STAT_ZH = { c3: "物理防禦力", c8: "最大HP", c9: "最大MP" };
const STAT_ALIAS = { c5: "c4", c14: "c13" };
const STAT_ORDER = ["b1", "b2", "b3", "b4", "b5", "c1", "c2", "c8", "c9", "c3", "c4", "c6", "c7", "c10", "c11",
  "c12", "c16", "c15", "r1", "r2", "r3", "r4", "r5", "c13"];
const ALL_STAT_KEYS = ["b1", "b2", "b3", "b4"];
const PCT_UNIT = new Set(["c15"]), STAGE_UNIT = new Set(["c16"]);
const META_KEYS = new Set(["e1", "e2", "e3", "e4", "e5"]);
const HIDDEN_KEYS = new Set(["c12", "g1", "g2", "m1", "m2"]);
const POT_LINE_ZH = { x1: "BOSS 傷害+{v}%", x2: "吸收傷害的 {v}% 為 HP", x3: "吸收傷害的 {v}% 為 MP",
  x4v: "攻擊時無視怪物 {v}% 的防禦率", x4: "無視怪物 {v}% 防禦力", x5: "受到的 HP・MP 回復效果+{v}%",
  x6: "楓幣掉落率+{v}%", x7: "道具掉落率+{v}%", x8: "PK 擊退耐性+{v}%", x9: "PK 異常狀態持續時間-{v}%",
  x10: "無視 PK 冰凍", x11: "攻擊時造成致命傷 +20%" };
const POT_GRADE_ZH = { 0: "無", 1: "特殊", 2: "稀有", 3: "罕見" };
const EQUIP_MAINS = new Set(["WEAPON", "ARMOUR", "ARMOR", "ACCESSORY", "SHIELD", "EQUIPMENT"]);

function jsonish(v) {
  if (typeof v === "string") {
    const s = v.startsWith("__json__:") ? v.slice(9) : v;
    if (s[0] === "{" || s[0] === "[") { try { return JSON.parse(s); } catch (e) { return v; } }
  }
  return v;
}
function num(v) { const n = Number(v); return v !== "" && v !== null && Number.isFinite(n) ? n : v; }
function signed(v) { const n = num(v); return typeof n === "number" && n < 0 ? `${n}` : `+${n}`; }
function normKeys(d) {
  const out = {};
  for (const [k, v] of Object.entries(d || {})) {
    const k0 = String(k).toLowerCase(), k2 = STAT_ALIAS[k0] || k0;
    if (k2 !== k0 && k2 in out) continue;
    out[k2] = v;
  }
  return out;
}
function attSpeed(v) {
  const s = Number(v);
  if (v === "" || v === null || v === undefined || !Number.isFinite(s) || s <= 0) return null;
  return s <= 2 ? "最快" : s === 3 ? "非常快" : s === 4 ? "快" : s <= 6 ? "普通" : s <= 8 ? "慢" : "非常慢";
}
function statChip(code, v, short) {
  const unit = PCT_UNIT.has(code) ? "%" : STAGE_UNIT.has(code) ? "等級" : "";
  const label = (short && STAT_SHORT[code]) || STAT_ZH[code] || code;
  return `${label}${signed(v)}${unit}`;
}
function potParts(codes, isRate, variant, short) {
  const d = normKeys(jsonish(codes) || {});
  if (typeof d !== "object") return null;
  const parts = [], unit = isRate ? "%" : "";
  const allstat = ALL_STAT_KEYS.every(k => k in d && num(d[k]) === num(d.b1));
  if (allstat) parts.push(`全屬性${signed(d.b1)}${unit}`);
  for (const [k, v] of Object.entries(d)) {
    if (allstat && ALL_STAT_KEYS.includes(k)) continue;
    const tpl = (variant && POT_LINE_ZH[k + "v"]) || POT_LINE_ZH[k];
    if (tpl) { parts.push(tpl.replace("{v}", String(num(v)))); continue; }
    if (!(k in STAT_ZH)) return null;
    if (isRate) parts.push(`${(short && STAT_SHORT[k]) || POT_STAT_ZH[k] || STAT_ZH[k]}${signed(v)}%`);
    else if (POT_STAT_ZH[k] && !short) parts.push(`${POT_STAT_ZH[k]}${signed(v)}`);
    else parts.push(statChip(k, v, short));
  }
  return parts;
}
function potentialLineText(line, short) {
  line = jsonish(line);
  if (!line || typeof line !== "object") return String(line ?? "");
  const variant = String(line.gv ?? "") === "1", out = [];
  for (const [key, isRate] of [["go", false], ["gr", true], ["ge", true]]) {
    if (line[key]) {
      const p = potParts(line[key], isRate, variant, short);
      if (p === null) return line.text || "";   // 網站沒翻的新代號 → 用原文
      out.push(...p);
    }
  }
  return out.length ? out.join("、") : (line.text || "");
}
function decodeOption(opt) {
  opt = jsonish(opt);
  if (!opt || typeof opt !== "object" || !Object.keys(opt).length) return null;
  const n = normKeys(opt), stats = [], seen = new Set();
  for (const k of [...STAT_ORDER, ...Object.keys(n).filter(k => !STAT_ORDER.includes(k))]) {
    if (seen.has(k) || !(k in n) || META_KEYS.has(k) || HIDDEN_KEYS.has(k)) continue;
    seen.add(k);
    if (n[k] !== null && n[k] !== "") stats.push([k, n[k]]);
  }
  const asInt = v => { const x = num(v); return typeof x === "number" ? Math.trunc(x) : null; };
  let gems = jsonish(n.m1);
  gems = gems && typeof gems === "object" ? Object.keys(gems).length : (asInt(gems) || 0);
  let lines = jsonish(n.g2) || {};
  lines = Array.isArray(lines) ? lines : (typeof lines === "object"
    ? Object.keys(lines).sort((a, b) => Number(a) - Number(b)).map(k => lines[k]) : []);
  const grade = asInt(n.g1);
  return { stats, upgrade: n.e3 !== undefined && n.e3 !== "" ? asInt(n.e3) : null, enhance: asInt(n.e1) || 0,
    charge: asInt(n.e4) || 0, refined: asInt(n.e5) === 1, gems,
    attSpeed: n.c12 !== undefined && n.c12 !== "" ? attSpeed(n.c12) : null,
    potGrade: grade || null, potLines: lines };
}
function optionSummary(opt) {
  const d = decodeOption(opt);
  if (!d) return "";
  const segs = [d.stats.map(([k, v]) => statChip(k, v, true)).join(" ")];
  const meta = [];
  if (d.upgrade !== null) meta.push(`升級${d.upgrade}`);
  if (d.enhance) meta.push(`強化+${d.enhance}`);
  if (d.gems) meta.push(`寶石${d.gems}`);
  if (d.refined) meta.push("加工");
  if (meta.length) segs.push(meta.join(" "));
  if (d.potLines.length) {
    const g = d.potGrade ? (POT_GRADE_ZH[d.potGrade] || "") : "";
    segs.push(`潛能[${g}] ` + d.potLines.map(l => potentialLineText(l, true)).join("／"));
  }
  return segs.filter(Boolean).join("｜");
}
function optionMeta(d) {
  const meta = [];
  if (d.upgrade !== null) meta.push(`可升級次數 ${d.upgrade}`);
  if (d.enhance) meta.push(`強化 +${d.enhance}`);
  if (d.gems) meta.push(`強化寶石 ${d.gems} 顆`);
  if (d.refined) meta.push("加工完成");
  if (d.charge) meta.push(`充填 ${d.charge}`);
  if (d.attSpeed) meta.push(`攻速 ${d.attSpeed}`);
  return meta;
}

function niceTicks(lo, hi, n = 3) {
  const span = Math.max(hi - lo, 1), raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
  const ticks = [];
  for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) ticks.push(v);
  return ticks;
}

if (typeof module !== "undefined") {
  module.exports = { fmtPrice, fmtShort, withShort, parsePrice, fmtTs, typeLabel, reqLabel, norm, HANGUL,
    compactLocale, Names, searchItems, decodeOption, optionSummary, optionMeta, potentialLineText, statChip,
    niceTicks, STAT_ZH, PCT_UNIT, STAGE_UNIT, POT_GRADE_ZH, EQUIP_MAINS, CATEGORIES, signed };
}
