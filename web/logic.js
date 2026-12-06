// ───────── 交易所看盤（手機版）核心邏輯 ─────────
// 資料來源：玩樂宇宙大解密 rebirth-market.vercel.app（裝備掛單、成交行情、中文潛能）

const MIN_INTERVAL = 1;                // 網站的即時來源大約每 1～1.5 分鐘更新一次
const REQUEST_GAP = 300;
const MARKET_TTL = 2 * 60 * 1000;      // 整包市場資料在記憶體留 2 分鐘

const GRADE_ZH = { 0: "無潛能", 1: "特殊", 2: "稀有", 3: "罕見" };
const CAT_ZH = { EQUIPMENT_WEAPON: "武器", EQUIPMENT_ARMOUR: "防具", EQUIPMENT_ACCESSORY: "飾品" };
const SLOT_ZH = { Helmet: "帽子", Cape: "披風", Longcoat: "套服", Shield: "盾牌", Shoes: "鞋子", Gloves: "手套",
  Bottom: "褲裙", Top: "上衣", Earring: "耳環", FaceAccessory: "臉飾", Pendant: "墜飾", EyeAccessory: "眼飾",
  TwohandedSword: "雙手劍", OnehandedSword: "單手劍", TwohandedAxe: "雙手斧", OnehandedAxe: "單手斧",
  TwohandedBlunt: "雙手棍", OnehandedBlunt: "單手棍", Claw: "拳套", Spear: "槍", Polearm: "矛", Staff: "長杖",
  Wand: "短杖", Bow: "弓", Crossbow: "弩", Dagger: "短劍", Knuckle: "指虎", Gun: "火槍", Blade: "刀刃",
  MagicArrow: "魔法箭", DualBowgun: "雙弩槍" };
const JOB_ZH = { Warrior: "劍士", Magician: "法師", Archer: "弓箭手", Thief: "盜賊", Pirate: "海盜", Mercedes: "精靈遊俠" };
const JOBS = [["", "全部職業"], ["Warrior", "劍士"], ["Magician", "法師"], ["Archer", "弓箭手"], ["Thief", "盜賊"], ["Pirate", "海盜"]];
const CATS = [["", "全部類別"], ["EQUIPMENT_WEAPON", "武器"], ["EQUIPMENT_ARMOUR", "防具"], ["EQUIPMENT_ACCESSORY", "飾品"]];
const GRADES = [["", "全部潛能"], ["3", "罕見"], ["2", "稀有"], ["1", "特殊"], ["0", "無潛能"]];
const SORTS = [["price", "價格低到高"], ["deal", "比行情便宜"], ["hot", "重點屬性高"], ["new", "最新上架"]];
const HOTS = [["watt", "攻擊力"], ["matt", "魔法攻擊力"], ["str", "力量"], ["dex", "敏捷"], ["int", "智力"], ["luk", "幸運"]];
const MAIN_STATS = new Set(["str", "dex", "int", "luk"]);
const BASE_ZH = { str: "力量", dex: "敏捷", int: "智力", luk: "幸運", watt: "攻擊力", matt: "魔法攻擊力",
  def: "物理防禦力", mdef: "魔法防禦力", hp: "HP", mp: "MP", acc: "命中率", eva: "迴避率", speed: "移動速度",
  jump: "跳躍力", knockback: "擊退" };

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

// 列表用的簡短讀法：10.5億、2,744萬、9,000
function fmtCompact(v) {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (n >= 1e8) return `${(Math.round(n / 1e6) / 100).toLocaleString("en-US")}億`;
  if (n >= 1e4) return `${Math.round(n / 1e4).toLocaleString("en-US")}萬`;
  return Math.trunc(n).toLocaleString("en-US");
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

function fmtTime(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || !n) return "";
  const d = new Date(n);
  return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function norm(s) { return String(s || "").replace(/\s+/g, "").toLowerCase(); }

// ───────── 物品 ─────────
function slotLabel(item) { return SLOT_ZH[item.slot] || item.slot || ""; }
function jobsLabel(item) {
  const jobs = item.jobs || [];
  return jobs.length ? jobs.map(j => JOB_ZH[j] || j).join("、") : "全職業";
}
function itemMatches(item, q) {
  const t = norm(q);
  return !t || [item.name, item.nameKo, item.nameEn].some(n => norm(n).includes(t));
}
function itemForJob(item, job) { return !job || !(item.jobs || []).length || item.jobs.includes(job); }

// 近 30 天某潛能等級的成交統計；樣本太少不算
function gradeSales(item, grade) {
  const s = item && item.sales && item.sales[String(grade)];
  return s && s.n ? s : null;
}
function totalSold(item) {
  return Object.values((item && item.sales) || {}).reduce((a, s) => a + (s.n || 0), 0);
}

// 掛價比同潛能等級的成交中位便宜多少（%），樣本少於 3 筆不算
function dealPct(listing, item) {
  const s = gradeSales(item, listing.grade);
  if (!s || s.n < 3 || !s.median) return null;
  return Math.round((1 - listing.price / s.median) * 100);
}

// 重點屬性：基本值＋潛能固定值（主屬性另外加上全屬性），百分比另外算
function hotValue(listing, hot) {
  const pct = listing.pct || {}, stats = listing.stats || {};
  let flat = (Number(stats[hot]) || 0) + (Number(pct[hot]) || 0);
  let percent = Number(pct[hot + "%"]) || 0;
  if (MAIN_STATS.has(hot)) { flat += Number(pct.all) || 0; percent += Number(pct["all%"]) || 0; }
  return { flat, percent };
}
function hotLabel(listing, hot) {
  const v = hotValue(listing, hot), name = (HOTS.find(h => h[0] === hot) || [hot, hot])[1];
  if (!v.flat && !v.percent) return "";
  return `${name} ${v.flat}${v.percent ? `（+${v.percent}%）` : ""}`;
}

const PCT_ZH = { str: "力量", dex: "敏捷", int: "智力", luk: "幸運", all: "全屬性", watt: "攻擊力", matt: "魔法攻擊力",
  hp: "最大HP", mp: "最大MP", boss: "BOSS 傷害", ied: "無視防禦", crit: "爆擊率", critwound: "爆擊傷害",
  hpsteal: "HP 吸收", mpsteal: "MP 吸收" };
// 成交紀錄的潛能加總 {"watt%": 9, "dex": 14} → 攻擊力+9%／敏捷+14
function pctText(pct) {
  return Object.entries(pct || {}).map(([k, v]) => {
    const isPct = k.endsWith("%"), base = isPct ? k.slice(0, -1) : k;
    return `${PCT_ZH[base] || base}+${v}${isPct ? "%" : ""}`;
  }).join("／");
}

function potentialText(listing) {
  return (listing.lines || []).map(l => l.text.replace(/\s*:\s*/, "")).join("／");
}

function upgradeText(listing) {
  const out = [];
  if (listing.upgrades != null) out.push(`可上卷 ${listing.upgrades}`);
  if (listing.enhanced) out.push(`強化 +${listing.enhanced}`);
  if (listing.gems) out.push(`寶石 ${listing.gems}`);
  return out.join("　");
}

// ───────── 潛能／素質條件 ─────────
// 潛能條件：{kind:"pot", stat:"int", type:"pct"|"flat"|"any", value:6|null, cmp:"gte"|"eq", lines:1|2|3}
//   例：有一排剛好 智力6% → {stat:"int", type:"pct", value:6, cmp:"eq", lines:1}
//       三排都是智力     → {stat:"int", type:"any", value:null, lines:3}
// 素質條件：{kind:"base", stat:"watt", value:80} → 基本素質 攻擊力 ≥ 80
const POT_STATS = [["int", "智力"], ["luk", "幸運"], ["dex", "敏捷"], ["str", "力量"], ["all", "全屬性"],
  ["watt", "攻擊力"], ["matt", "魔法攻擊力"], ["boss", "BOSS 傷害"], ["ied", "無視防禦"], ["crit", "爆擊率"],
  ["critwound", "爆擊傷害"], ["hp", "最大HP"], ["mp", "最大MP"], ["hpsteal", "HP 吸收"], ["mpsteal", "MP 吸收"]];
const PCT_ONLY = new Set(["boss", "ied", "crit", "critwound", "hpsteal", "mpsteal"]);
const BASE_STATS = [["int", "智力"], ["luk", "幸運"], ["dex", "敏捷"], ["str", "力量"], ["watt", "攻擊力"],
  ["matt", "魔法攻擊力"], ["def", "物理防禦力"], ["mdef", "魔法防禦力"], ["hp", "HP"], ["mp", "MP"],
  ["acc", "命中率"], ["eva", "迴避率"], ["speed", "移動速度"], ["jump", "跳躍力"], ["upgrades", "可上卷次數"]];

function lineMatches(line, c) {
  if (!line || !line.stat) return false;
  const isPct = line.stat.endsWith("%"), base = isPct ? line.stat.slice(0, -1) : line.stat;
  if (base !== c.stat) return false;
  if (c.type === "pct" && !isPct) return false;
  if (c.type === "flat" && isPct) return false;
  if (c.value != null && c.value !== "") {
    const v = Number(line.value), want = Number(c.value);
    if (c.cmp === "eq" ? v !== want : v < want) return false;
  }
  return true;
}

function baseValue(listing, stat) {
  if (stat === "upgrades") return Number(listing.upgrades) || 0;
  return Number((listing.stats || {})[stat] ?? (listing.other || {})[stat]) || 0;
}

function condMatches(listing, c) {
  if (c.kind === "base") return baseValue(listing, c.stat) >= Number(c.value || 0);
  const n = (listing.lines || []).filter(l => lineMatches(l, c)).length;
  return n >= (Number(c.lines) || 1);
}

function condLabel(c) {
  const name = ((c.kind === "base" ? BASE_STATS : POT_STATS).find(s => s[0] === c.stat) || [c.stat, c.stat])[1];
  if (c.kind === "base") return `素質 ${name} ${c.value || 0} 以上`;
  const unit = c.type === "pct" ? "%" : "";
  const kind = c.type === "pct" ? "%" : c.type === "flat" ? "（固定值）" : "";
  const val = c.value != null && c.value !== "" ? (c.cmp === "eq" ? ` 剛好 ${c.value}${unit}` : ` ${c.value}${unit} 以上`) : kind;
  const lines = Number(c.lines) >= 3 ? "三排都是" : Number(c.lines) === 2 ? "至少兩排" : "有一排";
  return `${lines} ${name}${val}`;
}

// ───────── 篩選與排序（交易所分頁） ─────────
function filterListings(market, f) {
  const items = market.items || {};
  const out = [];
  for (const l of market.listings || []) {
    const it = items[l.item];
    if (!it) continue;
    if (f.grade !== "" && f.grade != null && String(l.grade) !== String(f.grade)) continue;
    if (f.cat && it.category !== f.cat) continue;
    if (!itemForJob(it, f.job)) continue;
    if (!itemMatches(it, f.q)) continue;
    if (f.conds && f.conds.length && !f.conds.every(c => condMatches(l, c))) continue;
    out.push({ l, it, deal: dealPct(l, it), hot: hotValue(l, f.hot || "watt") });
  }
  const by = {
    price: (a, b) => a.l.price - b.l.price,
    deal: (a, b) => (b.deal ?? -999) - (a.deal ?? -999) || a.l.price - b.l.price,
    hot: (a, b) => b.hot.flat - a.hot.flat || b.hot.percent - a.hot.percent || a.l.price - b.l.price,
    new: (a, b) => (b.l.listedAt || 0) - (a.l.listedAt || 0),
  }[f.sort || "price"];
  return out.sort(by);
}

function summarize(rows) {
  const prices = rows.map(r => r.l.price).sort((a, b) => a - b);
  const median = prices.length ? (prices.length % 2 ? prices[(prices.length - 1) / 2]
    : (prices[prices.length / 2 - 1] + prices[prices.length / 2]) / 2) : null;
  return { count: rows.length, min: prices[0] ?? null, median, cheap: rows.filter(r => r.deal != null && r.deal >= 25).length };
}

// ───────── 單一物品（明細、關注） ─────────
// /item/KEY.json → { item, listings（由便宜到貴）, sold }
function parseItemFile(json, key) {
  const items = (json && json.items) || {};
  const item = items[key] || Object.values(items)[0] || null;
  const listings = ((json && json.listings) || []).filter(l => !item || l.item === item.key)
    .sort((a, b) => a.price - b.price);
  const soldRaw = (json && json.sold) || {};
  const sold = Array.isArray(soldRaw) ? soldRaw : (soldRaw[key] || []);
  return { item, listings, sold };
}

function cheapestListing(listings, minGrade) {
  const g = Number(minGrade) || 0;
  return listings.filter(l => l.grade >= g).sort((a, b) => a.price - b.price)[0] || null;
}

// 潛能行情表：每個等級的成交統計＋目前在售
function gradeTable(item, listings) {
  return [3, 2, 1, 0].map(g => {
    const s = gradeSales(item, g), ls = listings.filter(l => l.grade === g);
    return { grade: g, sold: s ? s.n : 0, median: s ? s.median : null, p25: s ? s.p25 : null, p75: s ? s.p75 : null,
      onSale: ls.length, low: ls.length ? Math.min(...ls.map(l => l.price)) : null };
  }).filter(r => r.sold || r.onSale);
}

// 走勢：某等級每天的成交 [日期, 筆數, 中位, 最低, 最高]
function dailySeries(item, grade, days = 30) {
  const s = gradeSales(item, grade);
  return s && Array.isArray(s.daily) ? s.daily.slice(-days).map(d => ({ date: d[0], n: d[1], median: d[2], min: d[3], max: d[4] })) : [];
}

// 舊版（官方交易所）關注清單 → 新網站的物品；用韓文名稱對應
function migrateWatch(oldList, items) {
  const byKo = new Map();
  for (const it of Object.values(items || {})) byKo.set(norm(it.nameKo), it);
  const kept = [], dropped = [];
  for (const w of oldList || []) {
    const it = byKo.get(norm(w.ko));
    if (it) kept.push({ key: it.key, name: it.name, target: w.target ?? null, minGrade: 0, last: null });
    else dropped.push(w.zh || w.ko);
  }
  return { kept, dropped };
}

function niceTicks(lo, hi, n = 3) {
  const span = Math.max(hi - lo, 1), raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
  const ticks = [];
  for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) ticks.push(v);
  return ticks;
}

if (typeof module !== "undefined") {
  module.exports = { fmtPrice, fmtShort, fmtCompact, withShort, parsePrice, fmtTime, norm, slotLabel, jobsLabel,
    itemMatches, itemForJob, gradeSales, totalSold, dealPct, hotValue, hotLabel, potentialText, pctText, upgradeText,
    filterListings, summarize, lineMatches, condMatches, condLabel, baseValue, POT_STATS, BASE_STATS, PCT_ONLY, parseItemFile, cheapestListing, gradeTable, dailySeries, migrateWatch, niceTicks,
    GRADE_ZH, CAT_ZH, SLOT_ZH, JOBS, CATS, GRADES, SORTS, HOTS, BASE_ZH };
}
