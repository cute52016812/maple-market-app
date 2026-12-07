// ───────── 交易所看盤（手機版）核心邏輯 ─────────
// 資料來源：玩樂宇宙大解密 rebirth-market.vercel.app（裝備掛單、成交行情、中文潛能）

const MIN_INTERVAL = 1;                // 網站的即時來源大約每 1～2 分鐘更新一次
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
const SORTS = [["price", "價格低到高"], ["deal", "比行情便宜"], ["focus", "主屬性 % 高"], ["hot", "重點屬性高"], ["new", "最新上架"]];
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

// 網站的 item.sales：鍵 "0" 是「全部等級合計」，"1"~"3" 是特殊／稀有／罕見（近 30 天）
function gradeSales(item, grade) {
  const s = item && item.sales && item.sales[String(grade)];
  return s && s.n ? s : null;
}
function allSales(item) { return gradeSales(item, 0); }
function totalSold(item) { const s = allSales(item); return s ? s.n : 0; }

// ───────── 主屬性（照網站 focusOf 的算法） ─────────
const WEARER_STATS = { Magician: ["int"], Warrior: ["str"], Archer: ["dex"], Thief: ["luk"], Pirate: ["str", "dex"] };
const STAT_LABEL = { str: "STR", dex: "DEX", int: "INT", luk: "LUK" };
const JOB_ALIAS = { Mercedes: "Archer" };
const isWeapon = item => item && item.category === "EQUIPMENT_WEAPON";

// 這件裝備給哪些職業穿（飾品、全職業回傳 null）
function wearersOf(item) {
  if (!item || item.category === "EQUIPMENT_ACCESSORY" || !(item.jobs || []).length) return null;
  const t = [...new Set(item.jobs.map(j => JOB_ALIAS[j] || j))].filter(j => j in WEARER_STATS);
  return t.length > 0 && t.length < Object.keys(WEARER_STATS).length ? t : null;
}

// 主屬性：防具／飾品取「穿的職業的主屬性% ＋ 全屬性%」最大的那個；武器看攻擊% 或魔攻%
function focusOf(entry, item) {
  const pct = (entry && entry.pct) || {}, all = Number(pct["all%"]) || 0, w = wearersOf(item);
  if (isWeapon(item)) {
    const m = Number(pct["matt%"]) || 0, a = Number(pct["watt%"]) || 0;
    if (w && w.every(j => j === "Magician")) return { focus: "魔攻", value: m };
    if (w && !w.includes("Magician")) return { focus: "攻擊", value: a };
    return m > a ? { focus: "魔攻", value: m } : { focus: "攻擊", value: a };
  }
  const stats = w ? [...new Set(w.flatMap(j => WEARER_STATS[j]))] : ["str", "dex", "int", "luk"];
  let c = { focus: "主屬性", value: all };
  for (const k of stats) {
    const t = (Number(pct[k + "%"]) || 0) + all;
    if (t > c.value || c.focus === "主屬性") c = { focus: STAT_LABEL[k], value: t };
  }
  return c;
}
const groupLabel = (grade, f) => Number(grade) === 0 ? "無潛能" : f.value ? f.focus : "無主屬性";

// 網站的分位數算法（不內插）
function quantile(sorted, q) { return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : null; }
function statsOf(prices) {
  const s = [...prices].sort((a, b) => a - b);
  return { n: s.length, median: quantile(s, 0.5), p25: quantile(s, 0.25), p75: quantile(s, 0.75) };
}

// 「同潛能」比對用的簽名：成交紀錄只記主屬性%（武器另外記攻擊／魔攻等）
const SIG_ARMOR = ["str%", "dex%", "int%", "luk%", "all%"];
const SIG_WEAPON = [...SIG_ARMOR, "watt%", "watt", "matt%", "matt", "boss%", "ied%", "crit%", "critwound%", "hpsteal%", "mpsteal%"];
function sigOf(entry, item) {
  const keys = isWeapon(item) ? SIG_WEAPON : SIG_ARMOR, pct = entry.pct || {};
  return `${entry.grade}|` + keys.filter(k => Number(pct[k])).map(k => `${k}:${Number(pct[k])}`).join(",");
}

// 每件裝備的成交索引（同潛能、同主屬性數值、各等級主屬性中位）
function buildDealIndex(item, sold) {
  const twin = new Map(), focus = new Map(), gradeVals = new Map();
  for (const s of sold || []) {
    const sig = sigOf(s, item), f = focusOf(s, item), fk = `${s.grade}|${f.focus}|${f.value}`;
    (twin.get(sig) || twin.set(sig, []).get(sig)).push(s.price);
    if (f.value > 0) (focus.get(fk) || focus.set(fk, []).get(fk)).push(s.price);
    (gradeVals.get(s.grade) || gradeVals.set(s.grade, []).get(s.grade)).push(f.value);
  }
  const gradeMid = new Map();
  for (const [g, vs] of gradeVals) gradeMid.set(g, quantile(vs.sort((a, b) => a - b), 0.5) || 0);
  return { twin, focus, gradeMid };
}

// 這筆掛單跟什麼比、便宜多少（照網站：同潛能 → 同主屬性數值 → 同等級）
function dealInfo(listing, item, idx) {
  if (!idx) return null;
  const f = focusOf(listing, item);
  let basis = null, st = null;
  const twin = idx.twin.get(sigOf(listing, item)) || [];
  if (twin.length >= 3) { basis = "same"; st = statsOf(twin); }
  else if (f.value > 0) {
    const fp = idx.focus.get(`${listing.grade}|${f.focus}|${f.value}`) || [];
    if (fp.length >= 3) { basis = "focus"; st = statsOf(fp); }
  }
  if (!st && listing.grade > 0 && !(f.value > (idx.gradeMid.get(listing.grade) || 0))) {
    const g = gradeSales(item, listing.grade);
    if (g && g.n >= 3 && g.median) { basis = "grade"; st = { n: g.n, median: g.median, p25: g.p25, p75: g.p75 }; }
  }
  if (!st || !st.median) return { focus: f, basis: null };
  const label = basis === "same" ? (listing.grade ? "同潛能" : "同為無潛能")
    : basis === "focus" ? `同 ${f.focus} ${f.value}%` : `同${GRADE_ZH[listing.grade]}`;
  return { focus: f, basis, label, n: st.n, median: st.median, pct: Math.round((1 - listing.price / st.median) * 100),
    deal: basis !== "grade" && listing.price <= 0.75 * st.median };
}

// 相容舊介面：只要便宜 %
function dealPct(listing, item, idx) { const d = dealInfo(listing, item, idx); return d && d.basis ? d.pct : null; }

// ───────── 潛能行情（主屬性分組）＋我要賣 ─────────
const EO_STATS = [["watt%", "攻擊力 %", "%", "physical"], ["watt", "攻擊力（固定值）", "", "physical"],
  ["matt%", "魔法攻擊力 %", "%", "magic"], ["matt", "魔法攻擊力（固定值）", "", "magic"], ["boss%", "BOSS 傷害", "%", "all"],
  ["ied%", "無視防禦", "%", "all"], ["crit%", "爆擊率", "%", "all"], ["critwound%", "爆擊傷害", "%", "all"],
  ["hpsteal%", "HP 吸收", "%", "magic"], ["mpsteal%", "MP 吸收", "%", "magic"]];

function buildLadder(item, listings, sold) {
  const finish = rows => rows.map(r => Object.assign(r, statsOf(r.prices)))
    .sort((a, b) => b.value - a.value || b.grade - a.grade).slice(0, 10);
  if (isWeapon(item)) {
    const w = wearersOf(item), magic = !w || w.includes("Magician"), phys = !w || w.some(j => j !== "Magician");
    return EO_STATS.filter(([, , , f]) => f === "all" || (f === "magic" ? magic : phys)).map(([key, label, unit]) => {
      const m = new Map();
      const get = (g, v) => m.get(`${g}|${v}`) || m.set(`${g}|${v}`, { stat: label, grade: g, value: v, prices: [], ask: null }).get(`${g}|${v}`);
      for (const s of sold || []) { const v = Number((s.pct || {})[key]); if (v) get(s.grade, v).prices.push(s.price); }
      for (const l of listings || []) {
        const v = Number((l.pct || {})[key]); if (!v) continue;
        const r = get(l.grade, v); if (r.ask == null || l.price < r.ask) r.ask = l.price;
      }
      const rows = finish([...m.values()]);
      return { stat: label, unit, n: rows.reduce((a, r) => a + r.n, 0), rows };
    }).filter(g => g.rows.length);
  }
  const m = new Map();
  const get = (lab, g, v) => { const k = `${lab}|${g}|${v}`; return m.get(k) || m.set(k, { stat: lab, grade: g, value: v, prices: [], ask: null }).get(k); };
  for (const s of sold || []) { const f = focusOf(s, item); get(groupLabel(s.grade, f), s.grade, f.value).prices.push(s.price); }
  for (const l of listings || []) {
    const f = focusOf(l, item), r = get(groupLabel(l.grade, f), l.grade, f.value);
    if (r.ask == null || l.price < r.ask) r.ask = l.price;
  }
  const groups = new Map();
  for (const r of m.values()) {
    const g = groups.get(r.stat) || groups.set(r.stat, { stat: r.stat, unit: "%", n: 0, rows: [] }).get(r.stat);
    g.rows.push(r); g.n += r.prices.length;
  }
  const order = st => st === "無潛能" ? 2 : st === "無主屬性" ? 1 : 0;
  return [...groups.values()].map(g => Object.assign(g, { rows: finish(g.rows) }))
    .sort((a, b) => order(a.stat) - order(b.stat) || b.n - a.n);
}

// 建議售價取整：一億以上取到百萬，其他取到萬
const roundPrice = v => v >= 1e8 ? 1e6 * Math.round(v / 1e6) : Math.max(1e4, 1e4 * Math.round(v / 1e4));

function sellOptions(ladder) {
  const opts = [];
  for (const g of ladder) for (const r of g.rows) {
    const label = r.grade ? `${GRADE_ZH[r.grade]}・${g.stat}${r.value ? (g.unit ? ` ${r.value}${g.unit}` : ` +${r.value}`) : ""}` : "無潛能";
    opts.push({ id: `${g.stat}|${r.grade}|${r.value}`, label, row: r });
  }
  return opts;
}
function defaultSellOption(opts, focusGrade, focusValue) {
  return (focusGrade != null && opts.find(o => o.row.grade === focusGrade && o.row.value === focusValue))
    || opts.reduce((best, o) => !best || o.row.n > best.row.n ? o : best, null);
}
function sellSuggest(row) {
  const cheaper = row.ask != null && row.median != null && row.ask < row.median;
  return { quick: cheaper ? roundPrice(0.99 * row.ask) : row.p25 != null ? roundPrice(row.p25) : null, quickByAsk: cheaper,
    suggest: row.median != null ? roundPrice(row.median) : null, slow: row.p75 != null ? roundPrice(row.p75) : null,
    ask: row.ask, n: row.n };
}

// ───────── 價格走勢（照網站 daysOf） ─────────
// daily: [[日期, 筆數, 中位, 最低, 最高], ...] → 每天一筆，成交價＝近 7 天依筆數加權（幾何平均）
function daysOf(daily, todayISO) {
  if (!daily || !daily.length) return [];
  const byDate = new Map(daily.map(d => [d[0], d]));
  const start = Date.parse(`${daily[0][0]}T00:00:00Z`), end = Date.parse(`${todayISO}T00:00:00Z`);
  const out = [], win = [];
  let price = daily[0][2], median = daily[0][2];
  for (let t = start; t <= end; t += 864e5) {
    const date = new Date(t).toISOString().slice(0, 10), d = byDate.get(date), n = d ? d[1] : 0;
    win.push({ n, median: d ? d[2] : 0 });
    if (win.length > 7) win.shift();
    const tot = win.reduce((a, x) => a + x.n, 0);
    if (tot > 0) price = Math.exp(win.reduce((a, x) => a + (x.n ? x.n * Math.log(x.median) : 0), 0) / tot);
    if (d) median = d[2];
    out.push({ date, price, volume: n, turnover: n * (d ? d[2] : 0), median });
  }
  return out;
}
const METRICS = [["price", "成交價"], ["volume", "成交量"], ["turnover", "成交額"], ["median", "單日中位"]];
function rollup(days, metric) {
  if (!days.length) return null;
  if (metric === "price") return days[days.length - 1].price;
  if (metric === "volume") return days.reduce((a, d) => a + d.volume, 0);
  if (metric === "turnover") return days.reduce((a, d) => a + d.turnover, 0);
  const v = days.reduce((a, d) => a + d.volume, 0);
  return v ? days.reduce((a, d) => a + d.volume * d.median, 0) / v : days[days.length - 1].median;
}
// 本期 vs 前期（同樣天數）
function trendSummary(days, range) {
  const cur = days.slice(-range), prev = days.slice(-2 * range, -range);
  const out = {};
  for (const [k] of METRICS) {
    const c = rollup(cur, k), p = prev.length ? rollup(prev, k) : null;
    out[k] = { cur: c, prev: p, change: c != null && p ? c / p - 1 : null };
  }
  return { cur, prev, metrics: out };
}

// 價格走勢可選的潛能等級（有每日資料的才列），順序：全部、特殊、稀有、罕見
function trendGrades(item) {
  return [0, 1, 2, 3].filter(g => { const s = item && item.sales && item.sales[String(g)]; return s && (s.daily || []).length; });
}
const TREND_GRADE_ZH = { 0: "全部", 1: "特殊", 2: "稀有", 3: "罕見" };
// 台灣時間的今天（YYYY-MM-DD）
function todayTW(now = Date.now()) { return new Date(now + 8 * 3600e3).toISOString().slice(0, 10); }
// 走勢用的每日資料：補到今天（每日資料最後一天比今天晚就用最後一天）
function itemDays(item, grade, now) {
  const s = item && item.sales && item.sales[String(grade)], daily = (s && s.daily) || [];
  if (!daily.length) return [];
  const t = todayTW(now), last = daily[daily.length - 1][0];
  return daysOf(daily, last > t ? last : t);
}

// ───────── 首頁（home.json）：今日好貨、市場走勢、本週動向 ─────────
// 今日好貨的 vsSold = 掛價 ÷ 成交行情 − 1（-0.83 ＝ 便宜 83%）
function dealRef(d) { const r = 1 + Number(d && d.vsSold); return r > 0 ? d.price / r : null; }
function dealOff(d) { return Math.round(-Number(d && d.vsSold) * 100); }
function weekTurnover(daily) {
  const sum = a => a.reduce((t, d) => t + (Number(d.value) || 0), 0);
  const cur = sum((daily || []).slice(-7)), prev = sum((daily || []).slice(-14, -7));
  return { cur, prev, change: prev ? cur / prev - 1 : null };
}
// 本週動向的 key：「ITEM|等級」（等級 0 ＝ 全部）
function splitTrendKey(key) {
  const [item, g] = String(key || "").split("|");
  return { item, grade: g == null || g === "" ? null : Number(g) };
}
function fmtChange(c) {
  if (c == null || !isFinite(c)) return "";
  const p = Math.round(c * 100);
  return p === 0 ? "持平" : `${p > 0 ? "▲" : "▼"} ${Math.abs(p).toLocaleString("en-US")}%`;
}

// ───────── 道具：技能書、卷軸（官方交易所 rebirth-maple.com 的即時資料） ─────────
const GOODS_KINDS = [["book", "技能書"], ["scroll", "卷軸"]];
const GOODS_SORTS = [["price", "最低價低到高"], ["price-desc", "最低價高到低"], ["onsale", "在售最多"], ["new", "最新上架"]];
const SCROLL_RATES = [["", "全部"], ["10", "10%"], ["30", "30%"], ["60", "60%"], ["70", "70%"], ["100", "100%"]];
const BOOK_LEVELS = [["", "全部"], ["20", "20 級"], ["30", "30 級"]];

// 官方的分類 → 技能書／卷軸（其他消耗品不收）
function goodsKindOf(g) {
  if (!g) return null;
  if (g.itemSubType === "Scroll") return "scroll";
  if (/마스터리북/.test(g.itemName || "")) return "book";
  return null;
}
// 「[技能書]會心之眼30」→ { title: "會心之眼", level: 30, adv: false }
function bookInfo(name) {
  const m = String(name || "").match(/^\s*\[([^\]]*)\]\s*(.*?)\s*(\d+)?\s*$/);
  if (!m) return { title: String(name || ""), level: null, adv: false };
  return { title: m[2] || String(name), level: m[3] ? Number(m[3]) : null, adv: /進階/.test(m[1]) };
}
// 「耳環敏捷卷軸60%」→ 60
function scrollRate(name) { const m = String(name || "").match(/(\d+)\s*%\s*$/); return m ? Number(m[1]) : null; }

// 官方 grouped 的一筆 + 名稱對照 → App 用的道具
// names: Map(去空白韓文名 → { name, en, icon })
function parseGoods(items, names) {
  const out = [];
  for (const g of items || []) {
    const kind = goodsKindOf(g);
    if (!kind) continue;
    const n = (names && names.get(norm(g.itemName))) || {};
    const name = n.name || g.itemName;
    const book = kind === "book" ? bookInfo(name) : null;
    out.push({ code: g.itemCode, main: g.itemMainType, sub: g.itemSubType, ko: g.itemName, name, en: n.en || "", icon: n.icon || "",
      kind, title: book ? book.title : name, level: book ? book.level : null, adv: book ? book.adv : false,
      rate: kind === "scroll" ? scrollRate(name) : null,
      minAsk: g.minPrice == null ? null : Number(g.minPrice), maxAsk: g.maxPrice == null ? null : Number(g.maxPrice),
      onSale: Number(g.onSaleCount) || 0, latest: Number(g.latestCreatedAt) || 0 });
  }
  return out;
}
// 搜尋：空白分開的每個詞都要符合（中文、英文、韓文名稱都可以）
function goodsMatches(g, q) {
  const terms = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = norm(`${g.name}|${g.en}|${g.ko}`);
  return terms.every(t => hay.includes(norm(t)));
}
function filterGoods(list, f) {
  const out = (list || []).filter(g => g.kind === (f.kind || "book") && goodsMatches(g, f.q)
    && (f.kind !== "scroll" || !f.rate || g.rate === Number(f.rate))
    && (f.kind !== "book" || !f.lv || g.level === Number(f.lv)));
  const by = {
    price: (a, b) => (a.minAsk ?? Infinity) - (b.minAsk ?? Infinity),
    "price-desc": (a, b) => (b.minAsk ?? -1) - (a.minAsk ?? -1),
    onsale: (a, b) => b.onSale - a.onSale || (a.minAsk ?? Infinity) - (b.minAsk ?? Infinity),
    new: (a, b) => b.latest - a.latest,
  }[f.sort || "price"] || ((a, b) => 0);
  return out.sort(by);
}

// 官方的每日成交（timeseries.points）→ daysOf 用的格式，數量當權重
function goodsDaily(points) {
  return (points || []).filter(p => Number(p.totalQuantity) > 0 && Number(p.medianPrice) > 0)
    .map(p => [p.bucketDate, Number(p.totalQuantity), Number(p.medianPrice), Number(p.minPrice), Number(p.maxPrice)]);
}
// 近 N 天的成交摘要：筆數、數量、依數量加權的中位／前 25%／後 75%
function goodsStats(points, todayISO, days = 7) {
  const since = new Date(Date.parse(`${todayISO}T00:00:00Z`) - (days - 1) * 864e5).toISOString().slice(0, 10);
  const win = (points || []).filter(p => p.bucketDate >= since && Number(p.totalQuantity) > 0 && Number(p.medianPrice) > 0);
  const trades = win.reduce((a, p) => a + (Number(p.sampleCount) || 0), 0);
  const qty = win.reduce((a, p) => a + Number(p.totalQuantity), 0);
  const sorted = [...win].sort((a, b) => a.medianPrice - b.medianPrice);
  const at = q => { let acc = 0; for (const p of sorted) { acc += Number(p.totalQuantity); if (acc >= q * qty) return Number(p.medianPrice); } return null; };
  return { days, trades, qty, median: qty ? at(0.5) : null, p25: qty ? at(0.25) : null, p75: qty ? at(0.75) : null,
    low: win.length ? Math.min(...win.map(p => Number(p.minPrice))) : null };
}
// 道具價格取整：一萬以下取整數、百萬以下取到百、一億以下取到萬、一億以上取到百萬
const roundGoods = v => v == null ? null : v >= 1e8 ? 1e6 * Math.round(v / 1e6) : v >= 1e6 ? 1e4 * Math.round(v / 1e4)
  : v >= 1e4 ? 100 * Math.round(v / 100) : Math.max(1, Math.round(v));
function goodsSell(st, ask) {
  const cheaper = ask != null && st.median != null && ask < st.median;
  return { quick: cheaper ? roundGoods(ask * 0.99) : roundGoods(st.p25), quickByAsk: cheaper,
    suggest: roundGoods(st.median), slow: roundGoods(st.p75), ask: ask ?? null, trades: st.trades, qty: st.qty };
}

// ───────── 楓幣匯率（照網站：台幣 → 楓世界金幣 → 宇宙點數 UP → 奇幻方塊 → 在交易所賣成楓幣） ─────────
const TWD_PACKS = [{ amount: 400, cost: 60 }, { amount: 800, cost: 120 }, { amount: 1600, cost: 290 }, { amount: 3600, cost: 590 },
  { amount: 6400, cost: 990 }, { amount: 13200, cost: 1990 }, { amount: 26e3, cost: 3990 }, { amount: 66e3, cost: 9990 }];
const UP_PACKS = [{ amount: 5e3, cost: 700 }, { amount: 1e4, cost: 1400 }, { amount: 3e4, cost: 4200 }, { amount: 5e4, cost: 6300 }, { amount: 2e5, cost: 24999 }];
const CUBE_UP = { single: 990, bundle: 900, best: 79e3 / 88 };
const bestPack = packs => packs.reduce((b, p) => !b || p.amount / p.cost > b.amount / b.cost ? p : b, null);
function rateAt(median, cubeUp = CUBE_UP.best) {
  const a = bestPack(TWD_PACKS), u = bestPack(UP_PACKS);
  if (!(median > 0)) return null;
  const wPerTwd = a.amount / a.cost, upPerW = u.amount / u.cost, upPerTwd = wPerTwd * upPerW;
  const twdPerCube = cubeUp / upPerTwd, mesoPerTwd = median / twdPerCube;
  return { wPerTwd, upPerW, upPerTwd, cubeUp, twdPerCube, mesoPerTwd, twdPerYi: 1e8 / mesoPerTwd };
}
// 最新一天成交少於 20 顆就用前一天
function latestSold(rate) {
  const d = ((rate && rate.daily) || []).filter(x => x.median > 0), a = d[d.length - 1];
  if (!a) return null;
  const n = a.trades >= 20 ? a : d[d.length - 2] || a;
  return { date: n.date, median: n.median, trades: a.trades, quantity: a.quantity, today: a.date };
}
// 宇宙里程兌換券：近 7 天成交（依數量的中位）換算每 NT$ 多少楓幣
function voucherQuote(v, r, today) {
  const since = new Date(Date.parse(today) - 7 * 864e5).toISOString().slice(0, 10);
  const days = (v.daily || []).filter(d => d.date > since), trades = days.reduce((a, d) => a + d.trades, 0);
  let price = null;
  if (trades >= 5) {
    const s = [...days].sort((a, b) => a.median - b.median), tot = s.reduce((a, d) => a + d.quantity, 0);
    let acc = 0;
    for (const d of s) if ((acc += d.quantity) >= tot / 2) { price = d.median; break; }
  }
  const minAsk = v.asks && v.asks[0] ? v.asks[0].price : null, p = price ?? minAsk;
  const twdCost = v.um / r.upPerTwd, mesoPerTwd = p ? p / twdCost : null;
  return { um: v.um, trades, price, minAsk, per10k: p ? p / v.um * 1e4 : null, twdCost, mesoPerTwd, twdPerYi: mesoPerTwd ? 1e8 / mesoPerTwd : null };
}
function fmtTwd(v) {
  if (v == null || !isFinite(v)) return "—";
  return `NT$${v < 10 ? (Math.round(v * 10) / 10).toLocaleString("en-US") : Math.round(v).toLocaleString("en-US")}`;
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

// 主屬性條件：{kind:"focus", value:12} → 主屬性合計（主屬性% ＋ 全屬性%；武器看攻擊／魔攻%）≥ 12
function condMatches(listing, c, item) {
  if (c.kind === "focus") return !item || focusOf(listing, item).value >= Number(c.value || 0);
  if (c.kind === "base") return baseValue(listing, c.stat) >= Number(c.value || 0);
  const n = (listing.lines || []).filter(l => lineMatches(l, c)).length;
  return n >= (Number(c.lines) || 1);
}

function condLabel(c) {
  if (c.kind === "focus") return `主屬性合計 ${c.value || 0}% 以上`;
  const name = ((c.kind === "base" ? BASE_STATS : POT_STATS).find(s => s[0] === c.stat) || [c.stat, c.stat])[1];
  if (c.kind === "base") return `素質 ${name} ${c.value || 0} 以上`;
  const unit = c.type === "pct" ? "%" : "";
  const kind = c.type === "pct" ? "%" : c.type === "flat" ? "（固定值）" : "";
  const val = c.value != null && c.value !== "" ? (c.cmp === "eq" ? ` 剛好 ${c.value}${unit}` : ` ${c.value}${unit} 以上`) : kind;
  const lines = Number(c.lines) >= 3 ? "三排都是" : Number(c.lines) === 2 ? "至少兩排" : "有一排";
  return `${lines} ${name}${val}`;
}

// ───────── 篩選與排序（交易所分頁） ─────────
// 市場資料的每件裝備成交索引（同一份資料只算一次）
const _idxCache = new WeakMap();
function marketIndex(market, key) {
  let c = _idxCache.get(market);
  if (!c) { c = new Map(); _idxCache.set(market, c); }
  if (!c.has(key)) c.set(key, buildDealIndex((market.items || {})[key], ((market.sold || {})[key]) || []));
  return c.get(key);
}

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
    if (f.conds && f.conds.length && !f.conds.every(c => condMatches(l, c, it))) continue;
    const info = dealInfo(l, it, marketIndex(market, l.item));
    if (f.dealOnly && !(info && info.deal)) continue;
    out.push({ l, it, info, deal: info && info.basis ? info.pct : null, hot: hotValue(l, f.hot || "watt") });
  }
  const by = {
    price: (a, b) => a.l.price - b.l.price,
    deal: (a, b) => (b.deal ?? -999) - (a.deal ?? -999) || a.l.price - b.l.price,
    focus: (a, b) => (b.info ? b.info.focus.value : 0) - (a.info ? a.info.focus.value : 0) || a.l.price - b.l.price,
    hot: (a, b) => b.hot.flat - a.hot.flat || b.hot.percent - a.hot.percent || a.l.price - b.l.price,
    new: (a, b) => (b.l.listedAt || 0) - (a.l.listedAt || 0),
  }[f.sort || "price"];
  return out.sort(by);
}

function summarize(rows) {
  const prices = rows.map(r => r.l.price).sort((a, b) => a - b);
  const median = prices.length ? (prices.length % 2 ? prices[(prices.length - 1) / 2]
    : (prices[prices.length / 2 - 1] + prices[prices.length / 2]) / 2) : null;
  return { count: rows.length, min: prices[0] ?? null, median, cheap: rows.filter(r => r.info && r.info.deal).length };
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
    filterListings, summarize, lineMatches, wearersOf, focusOf, groupLabel, quantile, statsOf, sigOf, buildDealIndex, dealInfo, allSales, buildLadder, roundPrice, sellOptions, defaultSellOption, sellSuggest, daysOf, rollup, trendSummary, marketIndex, METRICS, trendGrades, todayTW, itemDays, dealRef, dealOff, weekTurnover, splitTrendKey, fmtChange, GOODS_KINDS, GOODS_SORTS, SCROLL_RATES, BOOK_LEVELS, goodsKindOf, bookInfo, scrollRate, parseGoods, goodsMatches, filterGoods, goodsDaily, goodsStats, roundGoods, goodsSell, TWD_PACKS, UP_PACKS, CUBE_UP, rateAt, latestSold, voucherQuote, fmtTwd, condMatches, condLabel, baseValue, POT_STATS, BASE_STATS, PCT_ONLY, parseItemFile, cheapestListing, migrateWatch, niceTicks,
    GRADE_ZH, CAT_ZH, SLOT_ZH, JOBS, CATS, GRADES, SORTS, HOTS, BASE_ZH };
}
