// ───────── 5278神秘交易所（手機版）介面 ─────────
// App 以 https://rebirth-market.vercel.app/app/ 為網址載入這個頁面，所以 /data/… 與物品圖示都是同網域。

const APP_VERSION = "__VERSION__";
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};
const ICON = {
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>',
  goods: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h11a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1z"/><path d="M5 18a2 2 0 0 1 2-2h12"/><path d="M9 8h6M9 11h4"/></svg>',
  market: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10h16l-1.5-5h-13z"/><path d="M5 10v9h14v-9"/><path d="M10 19v-5h4v5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 21v-5h-5"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v16h16"/><path d="M7 15l4-5 3 3 5-6"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>',
};
const img = (it, cls = "ico") => it && it.icon
  ? `<img class="${cls}" src="${esc(it.icon)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : `<span class="${cls}"></span>`;
const gtag = g => `<span class="gtag g${Number(g) || 0}">${esc(GRADE_ZH[g] ?? "")}</span>`;
// 便宜／貴多少（跟網站一樣：同潛能 → 同主屬性數值 → 同等級的成交中位比）
const dealTag = info => !info || !info.basis || info.pct == null ? ""
  : info.pct >= 10 ? `<span class="deal${info.deal ? "" : " mild"}">便宜 ${info.pct}%</span>`
  : info.pct <= -10 ? `<span class="deal pricey">貴 ${Math.min(-info.pct, 999)}%</span>` : "";
const focusTag = (l, it) => {
  if (!l.grade) return "";
  const f = focusOf(l, it);
  return f.value ? `<span class="ftag">${esc(f.focus)} ${f.value}%</span>` : "";
};
const chgHtml = c => { const t = fmtChange(c); return t ? `<span class="chg ${c > 0.004 ? "up" : c < -0.004 ? "down" : "flat"}">${esc(t)}</span>` : ""; };

// ───────── 資料來源：先讀網站的即時來源，失敗改讀每小時更新的備份 ─────────
class SrcError extends Error {}
class Source {
  constructor() {
    this.chain = Promise.resolve(); this.last = 0;
    this.live = undefined; this.liveAt = 0; this.mode = "";
    this.market = null; this.marketAt = 0; this.marketP = null;
    this.home = null; this.homeAt = 0; this.homeP = null;
  }
  queue(fn) {
    const p = this.chain.then(async () => {
      const wait = REQUEST_GAP - (Date.now() - this.last);
      if (wait > 0) await sleep(wait);
      try { return await fn(); } finally { this.last = Date.now(); }
    });
    this.chain = p.catch(() => {});
    return p;
  }
  json(url, timeout = 20000) {
    return this.queue(async () => {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
      let r;
      try { r = await fetch(url, { cache: "no-store", signal: ctl.signal }); }
      catch (e) { throw new SrcError(e.name === "AbortError" ? "連線逾時" : "連不上網路，請檢查手機連線"); }
      finally { clearTimeout(t); }
      if (!r.ok) throw new SrcError(`資料來源回應錯誤（HTTP ${r.status}）`);
      try { return await r.json(); } catch (e) { throw new SrcError("資料格式看不懂，網站可能改版了"); }
    });
  }
  async liveBase() {
    if (this.live !== undefined && Date.now() - this.liveAt < 10 * 60000) return this.live;
    this.liveAt = Date.now();
    try {
      const j = await this.json("/data/live.json", 8000);
      this.live = j && /^https:\/\/[^\s"'<>]+$/.test(j.url || "") ? j.url.replace(/\/+$/, "") : null;
    } catch (e) { this.live = null; }
    return this.live;
  }
  async get(path) {
    const live = await this.liveBase();
    if (live) {
      try { const j = await this.json(`${live}/${path}`, 15000); this.mode = "live"; return j; }
      catch (e) { this.live = null; this.liveAt = Date.now(); }   // 即時來源掛了，10 分鐘內都用備份
    }
    const j = await this.json(`/data/${path}`);
    this.mode = "static";
    return j;
  }
  marketData(force) {
    if (!force && this.market && Date.now() - this.marketAt < MARKET_TTL) return Promise.resolve(this.market);
    if (!this.marketP) {
      this.marketP = this.get("market.json")
        .then(m => { this.market = m; this.marketAt = Date.now(); return m; })
        .finally(() => { this.marketP = null; });
    }
    return this.marketP;
  }
  homeData(force) {
    if (!force && this.home && Date.now() - this.homeAt < MARKET_TTL) return Promise.resolve(this.home);
    if (!this.homeP) {
      this.homeP = this.get("home.json")
        .then(h => { this.home = h; this.homeAt = Date.now(); return h; })
        .finally(() => { this.homeP = null; });
    }
    return this.homeP;
  }
  async item(key) { return parseItemFile(await this.get(`item/${encodeURIComponent(key)}.json`), key); }
  // 即時來源沒有的檔案（楓幣匯率、道具清單）直接讀網站上的
  rateData(force) {
    if (!force && this.rate && Date.now() - this.rateAt < MARKET_TTL) return Promise.resolve(this.rate);
    if (!this.rateP) {
      this.rateP = this.json("/data/rate.json")
        .then(r => { this.rate = r; this.rateAt = Date.now(); return r; })
        .finally(() => { this.rateP = null; });
    }
    return this.rateP;
  }
  modeText() { return this.mode === "live" ? "即時來源" : this.mode === "static" ? "每小時備份" : ""; }
}

const src = new Source();

// ───────── 官方交易所（rebirth-maple.com）：技能書、卷軸的即時資料 ─────────
// 官方網站不讓別的網站直接讀，所以 App 在頁面裡放一個看不見的「橋」：
// 手機版把 https://rebirth-maple.com/__5278/bridge.html 換成 App 自帶的小頁面，
// 它跟官方網站同一個來源，可以照常讀官方 API，再用 postMessage 把結果傳回來。
const OFFICIAL = "https://rebirth-maple.com";
class Official {
  constructor() { this.frame = null; this.ready = null; this.seq = 0; this.wait = new Map(); this.chain = Promise.resolve(); this.last = 0; }
  boot() {
    if (this.ready) return this.ready;
    this.ready = new Promise((res, rej) => {
      const t = setTimeout(() => rej(new SrcError("連不上官方交易所")), 15000);
      this.onMsg = e => {
        if (e.origin !== OFFICIAL || !e.data || typeof e.data !== "object") return;
        const m = e.data;
        if (m.type === "ready") { clearTimeout(t); res(); return; }
        const w = this.wait.get(m.id); if (!w) return;
        this.wait.delete(m.id); clearTimeout(w.t);
        if (m.ok) w.res(m.body); else w.rej(new SrcError(m.status ? `官方交易所回應錯誤（HTTP ${m.status}）` : "連不上官方交易所"));
      };
      window.addEventListener("message", this.onMsg);
      const f = document.createElement("iframe");
      f.src = `${OFFICIAL}/__5278/bridge.html`; f.title = "官方交易所資料"; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1;
      f.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";
      document.body.appendChild(f); this.frame = f;
    }).catch(e => {
      window.removeEventListener("message", this.onMsg);
      if (this.frame) this.frame.remove();
      this.frame = null; this.ready = null;
      throw e;
    });
    return this.ready;
  }
  raw(path, timeout = 20000) {
    const p = this.chain.then(async () => {
      await this.boot();
      const wait = REQUEST_GAP - (Date.now() - this.last);
      if (wait > 0) await sleep(wait);
      try {
        return await new Promise((res, rej) => {
          const id = ++this.seq, t = setTimeout(() => { this.wait.delete(id); rej(new SrcError("官方交易所連線逾時")); }, timeout);
          this.wait.set(id, { res, rej, t });
          this.frame.contentWindow.postMessage({ id, path }, OFFICIAL);
        });
      } finally { this.last = Date.now(); }
    });
    this.chain = p.catch(() => {});
    return p;
  }
  async api(path, params) {
    const q = new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v != null && v !== "")).toString();
    let j;
    try { j = JSON.parse(await this.raw(`/api/marketplace/${path}${q ? `?${q}` : ""}`)); }
    catch (e) { if (e instanceof SrcError) throw e; throw new SrcError("官方交易所的資料看不懂，可能改版了"); }
    if (!j || j.code !== "SUCCESS") throw new SrcError(`官方交易所：${(j && j.message) || "沒有回應"}`);
    return j.data || {};
  }
}
const official = new Official();
const S = {
  watch: store.get("mmv2.watch", null),   // [{key, name, icon, target, minGrade, last}]
  set: Object.assign({ interval: 1, vibrate: true, autoMarket: true }, store.get("mmv.settings", {})),
  log: store.get("mmv.log", []),
  notice: store.get("mmv2.notice", ""),
  rt: {}, tab: "watch", nextAt: 0, refreshing: false, timer: null, due: false, alertMsg: "",
  home: { busy: false, err: "", list: "turnover" },
  mk: Object.assign({ q: "", job: "", cat: "", grade: "", sort: "price", hot: "watt", conds: [], dealOnly: false }, store.get("mmv2.filters", {}),
    { shown: 40, rows: null, busy: false, err: "" }),
  detail: null, sheet: null, gd: null,
  goods: Object.assign({ kind: "book", q: "", rate: "", lv: "", sort: "price" }, store.get("mmv5.goods", {}),
    { list: null, rows: null, at: 0, busy: false, err: "", fallback: null, shown: 40 }),
  rate: { busy: false, err: "", chart: "rate", range: 30, yi: "1", twd: "100" },
};
if (!store.get("mmv3.fast", false)) { S.set.interval = 1; store.set("mmv.settings", S.set); store.set("mmv3.fast", true); }
const saveWatch = () => store.set("mmv2.watch", S.watch);
const saveSet = () => store.set("mmv.settings", S.set);
const saveFilters = () => { const { q, job, cat, grade, sort, hot, conds, dealOnly } = S.mk; store.set("mmv2.filters", { q, job, cat, grade, sort, hot, conds, dealOnly }); };

// 潛能文字，符合目前條件的那幾排用黃色標起來
function potentialHtml(l) {
  const pots = (S.mk.conds || []).filter(c => c.kind === "pot");
  return (l.lines || []).map(x => {
    const t = esc(x.text.replace(/\s*:\s*/, ""));
    return pots.some(c => lineMatches(x, c)) ? `<mark class="hl">${t}</mark>` : t;
  }).join("／");
}
const findWatch = key => (S.watch || []).find(w => w.key === key);

function toast(text) {
  const t = $("#toast");
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2200);
}

function setSourceStatus(err) {
  const dot = $("#mdot"), txt = $("#mtext");
  if (err) { dot.className = "dot bad"; txt.textContent = "讀不到資料"; return; }
  dot.className = src.mode === "live" ? "dot ok" : "dot";
  txt.textContent = src.mode === "live" ? "即時資料" : src.mode === "static" ? "每小時備份資料" : "連線中…";
}

// ───────── 分頁 ─────────
function showTab(tab) {
  S.tab = tab;
  for (const v of ["watch", "home", "market", "goods", "settings"]) $(`#view-${v}`).hidden = v !== tab;
  document.querySelectorAll(".tabbar button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  window.scrollTo(0, 0);
  if (tab === "market" && !S.mk.rows && !S.mk.busy) loadMarket();
  if (tab === "home") {
    if (!src.home || Date.now() - src.homeAt >= MARKET_TTL) loadHome(); else renderHome();
    if (!src.rate || Date.now() - src.rateAt >= MARKET_TTL) loadRate(); else renderRate();
  }
  if (tab === "goods") loadGoods();
  if (tab === "settings") renderSettings();
}

// ───────── 關注清單 ─────────
function cardHtml(w) {
  const rt = S.rt[w.key] || {}, c = rt.cheapest;
  const hit = w.last != null && w.target && w.last <= w.target;
  const none = w.last == null && rt.checked;
  const price = w.last != null ? fmtPrice(w.last) : (rt.checked ? "目前沒人賣" : "讀取中…");
  const meta = [];
  if (w.target) meta.push(`目標 <b class="num">${fmtPrice(w.target)}</b>`);
  if (rt.count != null) meta.push(`在售 <b class="num">${rt.count}</b>`);
  if (rt.info && rt.info.basis) meta.push(`${esc(rt.info.label)}行情 <b class="num">${fmtCompact(rt.info.median)}</b>`);
  if (rt.err) meta.push(`<span style="color:var(--bad)">${esc(rt.err)}</span>`);
  return `<article class="card wcard${hit ? " hit" : ""}${none ? " none-sell" : ""}" data-key="${esc(w.key)}" tabindex="0">
    <div class="whead">${img({ icon: w.icon })}<div style="flex:1;min-width:0">
      <div class="wtop"><h3>${esc(w.name)}</h3>${w.minGrade ? `<span class="gtag g${w.minGrade}">${esc(GRADE_ZH[w.minGrade])}以上</span>` : ""}
        ${hit ? '<span class="tag hit">達標</span>' : ""}<button class="more" data-act="more" aria-label="更多動作">${ICON.more}</button></div>
      <div class="wprice"><span class="big num">${price}</span>${w.last >= 10000 ? `<span class="short">${fmtShort(w.last)}</span>` : ""}${rt.change ? `<span class="chg ${rt.dir}">${esc(rt.change)}</span>` : ""}</div>
    </div></div>
    ${meta.length ? `<div class="wmeta">${meta.map(m => `<span>${m}</span>`).join("")}</div>` : ""}
    ${c ? `<div class="wline">${gtag(c.grade)}${rt.item ? focusTag(c, rt.item) : ""}${c.lines && c.lines.length ? `<span>${esc(potentialText(c))}</span>` : ""}<span>${esc(c.seller || "")}</span>${dealTag(rt.info)}</div>` : ""}
  </article>`;
}

function renderWatch() {
  const list = S.watch || [];
  const badge = $("#badge");
  badge.hidden = !list.length; badge.textContent = list.length;
  $("#notice").hidden = !S.notice;
  $("#notice-text").textContent = S.notice;
  $("#watch-list").innerHTML = list.length ? list.map(cardHtml).join("")
    : `<div class="empty card"><strong>還沒有關注的裝備</strong>到「交易所」找到想買的裝備，點進去按「加入關注」，這裡就會幫你盯著最低價。</div>`;
}

function renderAlert() { $("#alert").hidden = !S.alertMsg; $("#alert-text").textContent = S.alertMsg; }

function renderLog() {
  $("#log-wrap").hidden = !S.log.length;
  $("#log").innerHTML = S.log.map(l => `<li><time>${fmtTime(l.t)}</time>${esc(l.msg)}</li>`).join("");
}

function tickSubline() {
  if (S.tab !== "watch") return;
  if (S.refreshing) { $("#next").textContent = "刷新中…"; return; }
  const left = Math.max(0, Math.round((S.nextAt - Date.now()) / 1000));
  $("#next").textContent = S.nextAt ? `下次刷新 ${Math.floor(left / 60)}:${pad2(left % 60)}` : "";
  $("#every").textContent = `每 ${S.set.interval} 分鐘自動刷新`;
}

function setRefreshing(on) { S.refreshing = on; $("#btn-refresh").classList.toggle("spin", on); tickSubline(); }

function scheduleNext() {
  clearTimeout(S.timer);
  const mins = Math.max(MIN_INTERVAL, Number(S.set.interval) || 5);
  S.nextAt = Date.now() + mins * 60000;
  S.timer = setTimeout(() => { if (document.visibilityState === "visible") refreshAll(); else S.due = true; }, mins * 60000);
}

// 第一次打開新版：把舊版（官方交易所）的關注清單轉過來
async function migrateIfNeeded() {
  if (S.watch !== null) return;
  const old = store.get("mmv.watch", []);
  if (!old.length) { S.watch = []; saveWatch(); return; }
  try {
    const m = await src.marketData();
    const { kept, dropped } = migrateWatch(old, m.items);
    for (const w of kept) w.icon = (m.items[w.key] || {}).icon || "";
    S.watch = kept; saveWatch();
    if (dropped.length) {
      S.notice = `新的資料來源只有裝備，這些物品已從關注清單移除：${dropped.join("、")}`;
      store.set("mmv2.notice", S.notice);
    }
  } catch (e) { S.watch = []; }   // 這次沒轉成功，舊清單還在，之後可以重裝再試
}

async function refreshAll() {
  if (S.refreshing) return;
  setRefreshing(true);
  let anyErr = null;
  try {
    await migrateIfNeeded();
    renderWatch();
    for (const w of [...(S.watch || [])]) {
      const rt = S.rt[w.key] || (S.rt[w.key] = {});
      try {
        const f = await src.item(w.key);
        if (f.item && !w.icon) w.icon = f.item.icon;
        const pool = f.listings.filter(l => l.grade >= (w.minGrade || 0));
        applyResult(w, f.item, pool[0] || null, pool.length, f.item ? buildDealIndex(f.item, f.sold) : null);
        rt.err = "";
      } catch (e) { rt.err = e.message; anyErr = e; }
      renderWatch();
    }
    saveWatch();
    setSourceStatus(anyErr && !src.mode ? anyErr : null);
    if (S.detail && S.detail.listings) loadDetail(true);   // 明細頁開著就順便更新（不清空畫面）
    if (S.gd && S.gd.listings && S.goods.fallback == null) loadGoodsDetail(true);
    if (S.tab === "goods" && S.goods.list && Date.now() - S.goods.at >= GOODS_TTL) loadGoods(true);
    if (S.tab === "home" && src.rate && Date.now() - src.rateAt >= MARKET_TTL) loadRate(true);
    if (S.tab === "market" && S.set.autoMarket && src.market && Date.now() - src.marketAt >= MARKET_TTL) loadMarket(true);
    if (S.tab === "home" && src.home && Date.now() - src.homeAt >= MARKET_TTL) loadHome(true);
  } finally { setRefreshing(false); scheduleNext(); }
}

function applyResult(w, item, cheapest, count, idx) {
  const rt = S.rt[w.key] || (S.rt[w.key] = {});
  rt.checked = true; rt.count = count; rt.cheapest = cheapest; rt.item = item;
  rt.info = cheapest && item ? dealInfo(cheapest, item, idx) : null;
  const nw = cheapest ? Math.trunc(Number(cheapest.price)) : null, old = w.last;
  if (nw != null && old != null && nw !== old) {
    const d = nw - old;
    rt.change = `${d > 0 ? "▲" : "▼"} ${fmtCompact(Math.abs(d))}`; rt.dir = d > 0 ? "up" : "down";
  } else if (nw != null && old != null) { rt.change = "持平"; rt.dir = "flat"; }
  else rt.change = "";
  w.last = nw;
  checkAlert(w);
}

function checkAlert(w) {
  const rt = S.rt[w.key] || (S.rt[w.key] = {});
  const p = w.last, t = w.target;
  if (p == null || !t || p > t) { delete rt.alerted; return; }
  if (rt.alerted != null && p >= rt.alerted) return;   // 同一個價位只提醒一次
  rt.alerted = p;
  const c = rt.cheapest;
  const msg = `${w.name} 最低 ${withShort(p)}，已經低於目標 ${fmtPrice(t)}`
    + (c ? `｜${[GRADE_ZH[c.grade], potentialText(c)].filter(Boolean).join(" ")}${c.seller ? `｜${c.seller}` : ""}` : "");
  S.alertMsg = msg; renderAlert();
  S.log.unshift({ t: Date.now(), msg }); S.log = S.log.slice(0, 30);
  store.set("mmv.log", S.log); renderLog();
  if (S.set.vibrate && navigator.vibrate) { try { navigator.vibrate([180, 80, 180]); } catch (e) { /* 不支援就算了 */ } }
}

function watchMenu(key) {
  const w = findWatch(key);
  if (!w) return;
  openSheet(`<h3>${esc(w.name)}</h3><div class="menu">
    <button data-m="detail">看明細</button><button data-m="target">修改目標價／潛能條件</button>
    <button data-m="remove" class="danger">從關注清單移除</button></div>`, {
    onMount(sh) {
      sh.addEventListener("click", e => {
        const m = e.target.closest("[data-m]")?.dataset.m;
        if (m === "detail") { closeSheet(); openDetail(w.key); }
        if (m === "target") editWatch(w);
        if (m === "remove") confirmRemove(w);
      });
    },
  });
}

function confirmRemove(w) {
  openSheet(`<h3>把「${esc(w.name)}」移出關注清單？</h3><p class="note">之後想再看，可以從交易所重新加入。</p>
    <div class="actions"><button class="btn" data-a="no">取消</button><button class="btn primary" data-a="yes">移除</button></div>`, {
    onMount(sh) {
      sh.querySelector('[data-a="no"]').onclick = closeSheet;
      sh.querySelector('[data-a="yes"]').onclick = () => {
        S.watch = S.watch.filter(x => x.key !== w.key); delete S.rt[w.key];
        saveWatch(); renderWatch(); closeSheet(); toast("已移出關注清單");
      };
    },
  });
}

// 目標價＋潛能條件
function askWatch(name, current, initial, minGrade, onOk) {
  let grade = Number(minGrade) || 0;
  const gradeBtns = [[0, "不限"], [1, "特殊以上"], [2, "稀有以上"], [3, "罕見"]];
  openSheet(`<h3>關注「${esc(name)}」</h3>
    <p class="note">${current != null ? `目前最低 ${esc(withShort(current))}\n` : ""}最低價跌到目標價以下就提醒你。留空＝只看不提醒。</p>
    <label class="lbl" for="pin">目標價</label>
    <div class="field" style="margin-top:6px"><input id="pin" inputmode="decimal" autocomplete="off" placeholder="例如 123456、5000萬、2.5億" value="${esc(initial || "")}"></div>
    <div class="quick"><button class="chip" data-add="萬">加「萬」</button><button class="chip" data-add="億">加「億」</button><button class="chip" data-clear="1">清除</button></div>
    <label class="lbl">只看這個潛能等級以上的掛單</label>
    <div class="grade-pick">${gradeBtns.map(([g, t]) => `<button class="chip${g === grade ? " on" : ""}" data-g="${g}">${t}</button>`).join("")}</div>
    <div class="err" id="perr"></div>
    <div class="actions"><button class="btn" data-a="no">取消</button><button class="btn primary" data-a="ok">確定</button></div>`, {
    onMount(sh) {
      const inp = sh.querySelector("#pin"), err = sh.querySelector("#perr");
      const ok = () => {
        let v;
        try { v = parsePrice(inp.value); } catch (e) { err.textContent = "看不懂這個金額，請打像 123456、5000萬、2.5億 這樣"; return; }
        closeSheet(); onOk(v, grade);
      };
      sh.querySelector('[data-a="no"]').onclick = closeSheet;
      sh.querySelector('[data-a="ok"]').onclick = ok;
      inp.addEventListener("keydown", e => { if (e.key === "Enter") ok(); });
      sh.querySelectorAll("[data-add]").forEach(b => b.onclick = () => { inp.value += b.dataset.add; inp.focus(); });
      sh.querySelector("[data-clear]").onclick = () => { inp.value = ""; err.textContent = ""; inp.focus(); };
      sh.querySelectorAll("[data-g]").forEach(b => b.onclick = () => {
        grade = Number(b.dataset.g);
        sh.querySelectorAll("[data-g]").forEach(x => x.classList.toggle("on", x === b));
      });
    },
  });
}

function editWatch(w) {
  askWatch(w.name, w.last, w.target ? fmtPrice(w.target) : "", w.minGrade, (v, g) => {
    const gradeChanged = g !== (w.minGrade || 0);
    w.target = v; w.minGrade = g;
    if (gradeChanged) w.last = null;
    if (S.rt[w.key]) delete S.rt[w.key].alerted;
    saveWatch(); renderWatch(); if (S.detail) renderDetailHead();
    toast(v ? `目標價設為 ${fmtPrice(v)}` : "已更新");
    if (gradeChanged) refreshAll(); else checkAlert(w);
  });
}

function addWatch(item, currentLow) {
  const existing = findWatch(item.key);
  if (existing) { editWatch(existing); return; }
  askWatch(item.name, currentLow ?? null, "", 0, (v, g) => {
    S.watch = S.watch || [];
    S.watch.push({ key: item.key, name: item.name, icon: item.icon || "", target: v, minGrade: g, last: null });
    saveWatch(); renderWatch(); toast("已加入關注清單");
    if (S.detail) renderDetailHead();
    refreshAll();
  });
}

// ───────── 交易所（所有掛單） ─────────
function fillSelect(sel, opts, value) {
  sel.innerHTML = opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(value) ? " selected" : ""}>${esc(t)}</option>`).join("");
}

function lcardHtml(r, i) {
  const { l, it } = r;
  const hot = hotLabel(l, S.mk.hot);
  return `<button class="card lcard" data-i="${i}">
    ${img(it)}
    <div class="lc-main">
      <div class="lc-top"><span class="lc-name">${esc(it.name)}</span>${gtag(l.grade)}</div>
      <div class="lc-sub">${esc(slotLabel(it))}${it.level ? ` Lv${it.level}` : ""}　${esc(l.seller || "")}</div>
      ${l.lines && l.lines.length ? `<div class="lc-pot">${potentialHtml(l)}</div>` : ""}
      ${hot || focusTag(l, it) ? `<div class="lc-hot">${focusTag(l, it)}${hot ? `<span>重點 ${esc(hot)}</span>` : ""}</div>` : ""}
    </div>
    <div class="lc-side"><div class="lc-price num">${fmtCompact(l.price)}</div>${dealTag(r.info)}
      ${r.info && r.info.basis ? `<div class="lc-ref">${esc(r.info.label)} ${fmtCompact(r.info.median)}</div>` : ""}</div>
  </button>`;
}

function renderConds() {
  const cs = S.mk.conds || [];
  $("#conds").innerHTML = `<button class="deal-only${S.mk.dealOnly ? " on" : ""}" id="deal-only" aria-pressed="${S.mk.dealOnly}">只看低於行情</button>`
    + cs.map((c, i) => `<span class="cond">${esc(condLabel(c))}<button data-del="${i}" aria-label="刪除這個條件">×</button></span>`).join("")
    + `<button class="add-cond" id="add-cond">＋ 潛能／素質條件</button>`;
}

// 新增條件的面板
function openCondSheet() {
  const st = { kind: "pot", stat: "int", type: "pct", value: "", cmp: "gte", lines: 1, err: "" };
  const chips = (opts, cur, attr, disabled = () => false) => opts.map(([v, t]) =>
    `<button class="chip${String(v) === String(cur) ? " on" : ""}" ${attr}="${v}"${disabled(v) ? " disabled" : ""}>${t}</button>`).join("");
  const draft = () => {
    if (st.kind === "focus") return { kind: "focus", value: Number(st.value) || 0 };
    const c = { kind: st.kind, stat: st.stat };
    if (st.kind === "base") c.value = Number(st.value) || 0;
    else Object.assign(c, { type: PCT_ONLY.has(st.stat) ? "pct" : st.type, value: st.value === "" ? null : Number(st.value), cmp: st.cmp, lines: st.lines });
    return c;
  };
  const body = () => {
    const pot = st.kind === "pot", pctOnly = PCT_ONLY.has(st.stat);
    const kinds = `<h3>新增條件</h3>
      <div class="pick">${chips([["pot", "潛能"], ["focus", "主屬性合計"], ["base", "素質"]], st.kind, "data-k")}</div>`;
    if (st.kind === "focus") return `${kinds}
      <p class="note" style="margin:10px 0 0">防具、飾品：穿的職業的主屬性 % ＋ 全屬性 %，三排加起來（例如 LUK 9% ＋ LUK 6% ＋ 全屬性 3% ＝ 18%）。武器看攻擊力 % 或魔法攻擊力 %。</p>
      <label class="lbl">最少要幾 %</label>
      <div class="valrow"><input id="c-val" inputmode="numeric" placeholder="例如 15" value="${esc(st.value)}"><span>% 以上</span></div>
      <div class="preview" id="c-prev">${esc(condLabel(draft()))}</div>
      <div class="err">${esc(st.err)}</div>
      <div class="actions"><button class="btn" data-a="no">取消</button><button class="btn primary" data-a="ok">加入條件</button></div>`;
    return `${kinds}
      <label class="lbl">${pot ? "潛能屬性" : "素質屬性"}</label>
      <div class="pick">${chips(pot ? POT_STATS : BASE_STATS, st.stat, "data-s")}</div>
      ${pot ? `<label class="lbl">數值類型</label>
      <div class="pick">${chips([["pct", "%"], ["flat", "固定值"], ["any", "都算"]], pctOnly ? "pct" : st.type, "data-t", v => pctOnly && v !== "pct")}</div>` : ""}
      <label class="lbl">${pot ? "每一排的數值（可以留空）" : "最少要多少"}</label>
      <div class="valrow"><input id="c-val" inputmode="numeric" placeholder="${pot ? "例如 6" : "例如 80"}" value="${esc(st.value)}">
        ${pot ? `<div class="pick" style="margin:0">${chips([["gte", "以上"], ["eq", "剛好"]], st.cmp, "data-c")}</div>` : "<span>以上</span>"}</div>
      ${pot ? `<label class="lbl">幾排要符合</label>
      <div class="pick">${chips([[1, "至少 1 排"], [2, "至少 2 排"], [3, "3 排都是"]], st.lines, "data-n")}</div>` : ""}
      <div class="preview" id="c-prev">${esc(condLabel(draft()))}</div>
      <div class="err">${esc(st.err)}</div>
      <div class="actions"><button class="btn" data-a="no">取消</button><button class="btn primary" data-a="ok">加入條件</button></div>`;
  };
  openSheet(body(), {
    onMount(sh) {
      const redraw = () => { sh.innerHTML = `<div class="grab"></div>${body()}`; };
      sh.addEventListener("input", e => {
        if (e.target.id !== "c-val") return;
        st.value = e.target.value.replace(/[^\d.]/g, "");
        sh.querySelector("#c-prev").textContent = condLabel(draft());
      });
      sh.addEventListener("click", e => {
        const b = e.target.closest("button"); if (!b || b.disabled) return;
        const d = b.dataset;
        if (d.k) { st.kind = d.k; st.stat = d.k === "pot" ? "int" : "watt"; st.value = ""; st.err = ""; }
        else if (d.s) st.stat = d.s;
        else if (d.t) st.type = d.t;
        else if (d.c) st.cmp = d.c;
        else if (d.n) st.lines = Number(d.n);
        else if (d.a === "no") return closeSheet();
        else if (d.a === "ok") {
          if (st.kind === "base" && !(Number(st.value) > 0)) { st.err = "素質條件要填最少多少，例如 80"; redraw(); return; }
          if (st.kind === "focus" && !(Number(st.value) > 0)) { st.err = "要填最少幾 %，例如 15"; redraw(); return; }
          S.mk.conds = [...(S.mk.conds || []), draft()];
          closeSheet(); applyFilters(); toast("已加入條件");
          return;
        } else return;
        redraw();
      });
    },
  });
}

function renderMarket() {
  const mk = S.mk;
  $("#q").value = mk.q;
  renderConds();
  document.querySelectorAll("#jobs .chip").forEach(c => c.classList.toggle("on", c.dataset.job === mk.job));
  if (mk.err) {
    $("#msum").hidden = true; $("#mmore").hidden = true;
    $("#mlist").innerHTML = `<div class="empty card"><strong>讀不到交易所資料</strong>${esc(mk.err)}<br><br><button class="btn" id="mretry">再試一次</button></div>`;
    $("#mretry").onclick = () => loadMarket(true);
    return;
  }
  if (!mk.rows) {
    $("#msum").hidden = true; $("#mmore").hidden = true;
    $("#mlist").innerHTML = `<div class="loading">下載交易所資料中…（第一次比較久）</div>`;
    return;
  }
  const sm = summarize(mk.rows);
  $("#msum").hidden = false;
  $("#msum").innerHTML = `<div><b class="num">${sm.count.toLocaleString("en-US")}</b><span>在售掛單</span></div>
    <div><b class="num">${fmtCompact(sm.min)}</b><span>最低</span></div>
    <div><b class="num">${fmtCompact(sm.median)}</b><span>掛價中位</span></div>
    <div><b class="num">${sm.cheap}</b><span>低於行情</span></div>`;
  $("#mlist").innerHTML = mk.rows.length
    ? mk.rows.slice(0, mk.shown).map(lcardHtml).join("")
    : `<div class="empty card"><strong>沒有符合的掛單</strong>換個關鍵字，或把篩選條件放寬一點${(mk.conds || []).length ? "（可以點條件旁邊的 × 刪掉）" : ""}${mk.dealOnly ? "，也可以關掉「只看低於行情」" : ""}。</div>`;
  $("#mmore").hidden = mk.rows.length <= mk.shown;
  $("#mmore").textContent = `顯示更多（還有 ${(mk.rows.length - mk.shown).toLocaleString("en-US")} 筆）`;
  const m = src.market;
  $("#msrc").textContent = m ? `資料時間 ${fmtTime(Date.parse(m.fetchedAt)) || fmtTime(src.marketAt)}（${src.modeText()}）　資料來源：玩樂宇宙大解密` : "";
}

function applyFilters() {
  const mk = S.mk;
  if (!src.market) return;
  mk.rows = filterListings(src.market, mk);
  mk.shown = 40;
  saveFilters();
  renderMarket();
}

async function loadMarket(force) {
  const mk = S.mk;
  if (mk.busy) return;
  const quiet = !!src.market, y = window.scrollY, shown = mk.shown;
  mk.busy = true; mk.err = "";
  if (!src.market) renderMarket();
  try {
    await src.marketData(force);
    setSourceStatus();
    if (quiet) {   // 已經有畫面：換新資料但維持原本位置
      mk.rows = filterListings(src.market, mk); mk.shown = shown; renderMarket(); window.scrollTo(0, y);
    } else applyFilters();
  } catch (e) {
    if (quiet) toast(`交易所資料更新失敗：${e.message}`);
    else { mk.err = e.message; setSourceStatus(e); renderMarket(); }
  } finally { mk.busy = false; }
}

// ───────── 行情（今日好貨、市場走勢、本週動向） ─────────
const HOME_LISTS = [["turnover", "成交額最高"], ["risers", "漲最多"], ["fallers", "跌最多"]];

function homeDealHtml(d, i) {
  const ref = dealRef(d), lines = (d.lines || []).map(t => String(t).replace(/\s*:\s*/, ""));
  return `<button class="hrow" data-deal="${i}">
    ${img(d)}
    <div class="hr-main">
      <div class="hr-top"><span class="hr-name">${esc(d.name)}</span>${d.enhanced ? `<span class="enh">+${esc(d.enhanced)}</span>` : ""}${gtag(d.grade)}</div>
      ${lines.length ? `<div class="hr-sub">${esc(lines.join("／"))}</div>` : ""}
    </div>
    <div class="hr-side"><div class="hr-price num">${fmtCompact(d.price)}</div><span class="deal">便宜 ${dealOff(d)}%</span>
      ${ref ? `<div class="hr-ref">行情 ${fmtCompact(ref)}</div>` : ""}</div>
  </button>`;
}

function homeTrendHtml(x, i, list) {
  const { grade } = splitTrendKey(x.key);
  return `<button class="hrow" data-trend="${i}">
    ${img(x)}
    <div class="hr-main">
      <div class="hr-top"><span class="hr-name">${esc(x.name)}</span>${grade ? gtag(grade) : ""}</div>
      <div class="hr-sub">${esc(x.detail || "")}${x.turnover ? `　本週成交 ${fmtCompact(x.turnover)}` : ""}</div>
    </div>
    <div class="hr-side"><div class="hr-price num">${fmtCompact(x.price)}</div>
      ${list !== "turnover" && x.change != null ? chgHtml(x.change) : `<div class="hr-ref">成交價</div>`}</div>
  </button>`;
}

function homeLists(h) {
  const tr = (h && h.trends) || {}, pick = { turnover: tr.top, risers: tr.risers, fallers: tr.fallers }[S.home.list];
  return (pick || []).filter(x => !x.group || x.group === "equip");
}

function renderHome() {
  const el = $("#home"), h = src.home, H = S.home;
  if (!h) {
    el.innerHTML = H.err
      ? `<div class="empty card"><strong>讀不到行情資料</strong>${esc(H.err)}<br><br><button class="btn" data-act="home-retry">再試一次</button></div>`
      : `<div class="loading">讀取行情中…</div>`;
    return;
  }
  const deals = (h.deals && h.deals.top) || [], tr = h.trends || {}, wk = weekTurnover(tr.daily);
  const rows = homeLists(h);
  el.innerHTML = `
    <section class="card hsec">
      <div class="hs-head"><h3>今日好貨</h3><span class="hs-count">共 <b class="num">${(h.deals && h.deals.count) || deals.length}</b> 筆</span></div>
      <p class="hs-note">掛價比最近同潛能的成交便宜很多的掛單，點進去看細節。</p>
      <div class="hlist">${deals.length ? deals.map(homeDealHtml).join("") : `<div class="hs-empty">現在沒有特別便宜的掛單</div>`}</div>
      <button class="btn block" data-act="all-deals">到交易所看全部低於行情的掛單</button>
    </section>
    <section class="card hsec">
      <div class="hs-head"><h3>市場走勢</h3></div>
      <div class="hkpi"><b class="num">${fmtCompact(tr.turnover || wk.cur)}</b><span>近 7 天全部裝備的成交額</span>${wk.change != null ? `<span class="hk-chg">比前 7 天 ${chgHtml(wk.change)}</span>` : ""}</div>
      <svg class="chart" id="hchart" height="190" role="img" aria-label="近 30 天每天的成交額"></svg>
      <p class="hs-note">每天的成交額（近 30 天）。按住圖表左右滑可以看每一天。</p>
    </section>
    <section class="card hsec">
      <div class="hs-head"><h3>本週動向</h3></div>
      <div class="minitabs" role="tablist">${HOME_LISTS.map(([k, t]) => `<button role="tab" data-hl="${k}" class="${H.list === k ? "on" : ""}" aria-selected="${H.list === k}">${t}</button>`).join("")}</div>
      <div class="hlist">${rows.length ? rows.map((x, i) => homeTrendHtml(x, i, H.list)).join("") : `<div class="hs-empty">這週還沒有資料</div>`}</div>
    </section>
    <p class="src-note">資料時間 ${fmtTime(Date.parse(h.fetchedAt)) || fmtTime(src.homeAt)}（${src.modeText()}）　資料來源：玩樂宇宙大解密</p>`;
  const daily = tr.daily || [];
  drawChart($("#hchart"), {
    labels: daily.map(d => d.date), cur: daily.map(d => Number(d.value) || 0), zero: true,
    tip: i => [daily[i].date, `成交額 ${fmtCompact(daily[i].value)}`],
  });
}

async function loadHome(force) {
  const H = S.home;
  if (H.busy) return;
  H.busy = true; H.err = "";
  if (!src.home) renderHome();
  const y = window.scrollY;
  try {
    await src.homeData(force);
    setSourceStatus();
    if (S.tab === "home") { renderHome(); window.scrollTo(0, y); }
  } catch (e) {
    if (src.home) toast(`行情更新失敗：${e.message}`);
    else { H.err = e.message; setSourceStatus(e); renderHome(); }
  } finally { H.busy = false; }
}

// 從行情頁跳到交易所，只看低於行情的掛單
function showAllDeals() {
  Object.assign(S.mk, { q: "", job: "", cat: "", grade: "", conds: [], dealOnly: true, sort: "deal" });
  fillSelect($("#f-cat"), CATS, ""); fillSelect($("#f-grade"), GRADES, ""); $("#f-sort").value = "deal";
  saveFilters();
  if (src.market) applyFilters();
  showTab("market");
  toast("已切到「只看低於行情」，由便宜最多排起");
}

// ───────── 明細頁 ─────────
function openDetail(key, focusId, opt = {}) {
  const seed = (src.market && src.market.items[key]) || null;
  S.detail = { key, item: seed, listings: null, sold: [], idx: null, ladder: null, tab: opt.tab || "list", gradeFilter: "",
    lgroup: null, tr: { grade: opt.trendGrade ?? null, metric: "price", range: 30 }, sellId: null, err: "", focusId };
  const page = $("#detail");
  page.innerHTML = `<div class="page-bar">
      <button class="icon-btn" data-act="back" aria-label="返回">${ICON.back}</button>
      <h2>${esc(seed ? seed.name : "讀取中…")}</h2>
      <button class="icon-btn" data-act="reload" aria-label="重新整理">${ICON.refresh}</button></div>
    <div class="d-head" id="d-head"></div><div class="seg" id="d-seg"></div>
    <div class="d-body" id="d-body"><div class="loading">讀取中…</div></div>`;
  page.hidden = false; page.scrollTop = 0;
  renderDetailHead(); renderDetailSeg(); loadDetail();
}

function closeDetail() { S.detail = null; $("#detail").hidden = true; $("#detail").innerHTML = ""; renderWatch(); }

function renderDetailHead() {
  const d = S.detail;
  if (!d || !d.item) { if (d) $("#d-head").innerHTML = ""; return; }
  const it = d.item, ls = d.listings || [], all = allSales(it);
  $("#detail .page-bar h2").textContent = it.name;
  const chips = [slotLabel(it), it.level ? `Lv${it.level}` : "", jobsLabel(it), it.upgradeSlots ? `可上卷 ${it.upgradeSlots} 次` : ""].filter(Boolean);
  const w = findWatch(it.key);
  $("#d-head").innerHTML = `<div class="d-top">${img(it, "ico big")}<div class="d-chips">
      ${chips.map(c => `<span class="mini">${esc(c)}</span>`).join("")}<span class="ko">${esc(it.nameEn || it.nameKo || "")}</span></div></div>
    <div class="kpis">
      <div class="kpi"><div class="v num">${d.listings ? (ls.length ? fmtCompact(ls[0].price) : "沒人賣") : "—"}</div><div class="c">目前最低</div></div>
      <div class="kpi"><div class="v num">${d.listings ? ls.length : "—"}</div><div class="c">在售</div></div>
      <div class="kpi"><div class="v num">${all ? all.n.toLocaleString("en-US") : 0}<small> 筆</small></div><div class="c">近 30 天成交${all && all.median ? `<br>中位 ${fmtCompact(all.median)}` : ""}</div></div>
    </div>
    <button class="btn ${w ? "" : "primary"} block" data-act="watch">${w ? `已關注｜目標 ${w.target ? fmtCompact(w.target) : "未設定"}${w.minGrade ? `｜${GRADE_ZH[w.minGrade]}以上` : ""}（點這裡修改）` : "加入關注"}</button>`;
}

const DETAIL_TABS = [["list", "在售掛單"], ["ladder", "潛能行情"], ["trend", "價格走勢"], ["sell", "我要賣"]];
function renderDetailSeg() {
  const d = S.detail;
  $("#d-seg").innerHTML = DETAIL_TABS.map(([k, t]) => `<button data-seg="${k}" class="${d.tab === k ? "on" : ""}">${t}</button>`).join("");
}

async function loadDetail(quiet) {
  const d = S.detail;
  if (!d) return;
  d.err = "";
  const keepScroll = quiet ? $("#detail").scrollTop : 0;
  try {
    const f = await src.item(d.key);
    if (S.detail !== d) return;
    if (!(f.item || d.item)) throw new SrcError("找不到這件裝備的資料");
    d.item = f.item || d.item; d.listings = f.listings; d.sold = f.sold;
    d.idx = buildDealIndex(d.item, d.sold);
    d.ladder = buildLadder(d.item, d.listings, d.sold);
    setSourceStatus();
  } catch (e) { if (S.detail === d) d.err = e.message; }
  if (S.detail !== d) return;
  if (quiet && d.err) { d.err = ""; return; }   // 背景更新失敗就保留舊畫面
  if (quiet && S.sheet) { renderDetailHead(); return; }   // 正在看某一筆的素質時不要打斷
  renderDetailHead(); renderDetailSeg(); renderDetailBody();
  if (quiet) $("#detail").scrollTop = keepScroll;
  if (d.focusId) {   // 從交易所點進來：直接打開那一筆的素質
    const l = (d.listings || []).find(x => x.id === d.focusId);
    d.focusId = null;
    if (l) showTip(l);
  }
}

function gradeChips(active, grades, attr) {
  return `<div class="gchips">${grades.map(([g, t]) => `<button class="chip${String(g) === String(active) ? " on" : ""}" ${attr}="${g}">${t}</button>`).join("")}</div>`;
}

function renderDetailBody() {
  const d = S.detail, body = $("#d-body");
  if (!d) return;
  if (d.err) { body.innerHTML = `<div class="empty card"><strong>讀取失敗</strong>${esc(d.err)}</div>`; return; }
  if (!d.listings) { body.innerHTML = `<div class="loading">讀取中…</div>`; return; }
  ({ list: renderListTab, ladder: renderLadderTab, trend: renderTrendTab, sell: renderSellTab }[d.tab] || renderListTab)(d, body);
}

// 在售掛單
function renderListTab(d, body) {
  const it = d.item;
  const present = [3, 2, 1, 0].filter(g => d.listings.some(l => l.grade === g));
  const ls = d.listings.filter(l => d.gradeFilter === "" || String(l.grade) === String(d.gradeFilter));
  body.innerHTML = gradeChips(d.gradeFilter, [["", `全部 ${d.listings.length}`], ...present.map(g => [g, `${GRADE_ZH[g]} ${d.listings.filter(l => l.grade === g).length}`])], "data-gf")
    + (ls.length ? `<div class="card">${ls.map(l => {
      const hot = hotLabel(l, S.mk.hot), info = dealInfo(l, it, d.idx);
      return `<button class="lrow" data-row="${esc(l.id)}">
        <div class="ltop"><span class="lprice num">${fmtCompact(l.price)}</span>${gtag(l.grade)}${focusTag(l, it)}${dealTag(info)}<span class="lseller">${esc(l.seller || "")}</span></div>
        ${l.lines && l.lines.length ? `<div class="lstats">${potentialHtml(l)}</div>` : ""}
        <div class="lmeta">${info && info.basis ? `<span class="basis">${esc(info.label)}行情 ${fmtCompact(info.median)}（${info.n} 筆）</span>` : ""}${hot ? `<span>${esc(hot)}</span>` : ""}<span>${esc(upgradeText(l))}</span><span>上架 ${fmtTime(l.listedAt)}</span></div>
      </button>`;
    }).join("")}</div>` : `<div class="empty card"><strong>目前沒有人在賣</strong>加入關注後，有人上架就會在清單裡看到。</div>`);
}

const ladderValue = (g, r) => !r.grade ? "" : !r.value ? "" : g.unit ? `${r.value}${g.unit}` : `+${r.value}`;

// 潛能行情：主屬性分組（武器依每一種潛能）
function renderLadderTab(d, body) {
  const lad = d.ladder || [], weapon = isWeapon(d.item);
  if (!lad.length) {
    body.innerHTML = `<div class="empty card"><strong>還算不出潛能行情</strong>近 30 天沒有成交紀錄，也沒有人在賣。</div>`;
    return;
  }
  if (!lad.some(g => g.stat === d.lgroup)) d.lgroup = lad[0].stat;
  const g = lad.find(x => x.stat === d.lgroup);
  body.innerHTML = `<p class="hint">${weapon
      ? "武器依每一種潛能分開算：同一個數值近 30 天的成交中位和目前最低掛價。"
      : "依主屬性分組：穿這件的職業的主屬性 % ＋ 全屬性 %，三排加起來。例如 LUK 9% ＋ 全屬性 3% 算 LUK 12%。"}
      綠色＝目前有人掛得比成交中位便宜 25% 以上。點一列可以看該掛多少。</p>
    ${gradeChips(d.lgroup, lad.map(x => [x.stat, `${esc(x.stat)}<small class="cnt">${x.n} 筆</small>`]), "data-lg")}
    <div class="card" style="overflow:hidden"><table class="gt num"><thead><tr><th>潛能</th><th>成交中位</th><th>成交</th><th>最低掛價</th></tr></thead><tbody>
    ${g.rows.map(r => {
      const cheap = r.ask != null && r.median && r.ask <= r.median * 0.75;
      return `<tr data-lrow="${esc(`${g.stat}|${r.grade}|${r.value}`)}"><td>${gtag(r.grade)}<b class="lv">${esc(ladderValue(g, r))}</b></td>
        <td>${r.median ? fmtCompact(r.median) : "—"}${r.n >= 4 ? `<small>${fmtCompact(r.p25)}–${fmtCompact(r.p75)}</small>` : ""}</td>
        <td>${r.n} 筆</td>
        <td class="${cheap ? "low-deal" : ""}">${r.ask != null ? fmtCompact(r.ask) : "—"}</td></tr>`;
    }).join("")}</tbody></table></div>
    ${d.sold && d.sold.length ? `<div class="section-title">最近成交</div><div class="card">${d.sold.slice(0, 20).map(s => {
      const f = focusOf(s, d.item);
      return `<div class="lrow"><div class="ltop"><span class="lprice num">${fmtCompact(s.price)}</span>${gtag(s.grade)}
        ${s.grade && f.value && !weapon ? `<span class="ftag">${esc(f.focus)} ${f.value}%</span>` : ""}<span class="lseller">${esc(pctText(s.pct))}</span></div></div>`;
    }).join("")}</div>` : ""}`;
}

// 價格走勢
const METRIC_NOTE = {
  price: "成交價＝近 7 天的成交依筆數加權平均，比單日中位穩，不容易被一兩筆怪價格帶走。",
  volume: "每天成交幾筆。",
  turnover: "每天的成交筆數 × 當天中位價，大約的成交金額。",
  median: "當天所有成交的中位價；沒有成交的日子沿用前一天。",
};
const fmtMetric = (k, v) => v == null ? "—" : k === "volume" ? `${Math.round(v).toLocaleString("en-US")} 筆` : fmtCompact(v);

function renderTrendTab(d, body) {
  const it = d.item, grades = trendGrades(it), t = d.tr;
  if (!grades.length) {
    body.innerHTML = `<div class="empty card"><strong>還沒有成交紀錄</strong>這件裝備最近沒有人買賣，畫不出走勢。</div>`;
    return;
  }
  if (t.grade == null || !grades.includes(t.grade)) t.grade = grades[0];
  const days = itemDays(it, t.grade), sm = trendSummary(days, t.range);
  const label = (METRICS.find(m => m[0] === t.metric) || METRICS[0])[1];
  const cur = sm.cur, prev = sm.prev.length ? sm.prev : null;
  body.innerHTML = gradeChips(t.grade, grades.map(g => [g, TREND_GRADE_ZH[g]]), "data-tg")
    + `<div class="ranges">${[7, 30, 90].map(r => `<button class="${t.range === r ? "on" : ""}" data-tr="${r}">${r} 天</button>`).join("")}</div>
    <div class="mcards">${METRICS.map(([k, name]) => {
      const m = sm.metrics[k];
      return `<button class="mcard${t.metric === k ? " on" : ""}" data-tm="${k}" aria-pressed="${t.metric === k}">
        <span class="mc-t">${name}</span><b class="num">${esc(fmtMetric(k, m.cur))}</b>
        <span class="mc-c">${m.change != null ? `比前 ${t.range} 天 ${chgHtml(m.change)}` : `前 ${t.range} 天沒有資料`}</span></button>`;
    }).join("")}</div>
    <div class="card chart-card">
      <div class="ch-head"><h4>${esc(TREND_GRADE_ZH[t.grade])}・${esc(label)}</h4>
        <div class="legend"><span><i class="lg-cur"></i>近 ${t.range} 天</span>${prev ? `<span><i class="lg-prev"></i>前 ${t.range} 天</span>` : ""}</div></div>
      <svg class="chart" id="chart" height="210" role="img" aria-label="${esc(label)}走勢"></svg>
      <p>${esc(METRIC_NOTE[t.metric])}按住圖表左右滑可以看每一天。</p>
      <table class="days num"><thead><tr><th>日期</th><th>成交</th><th>單日中位</th><th>成交價</th></tr></thead><tbody>
      ${[...cur].reverse().filter(p => p.volume).map(p => `<tr><td>${esc(p.date.slice(5).replace("-", "/"))}</td><td>${p.volume}</td><td>${fmtCompact(p.median)}</td><td>${fmtCompact(p.price)}</td></tr>`).join("")
        || `<tr><td colspan="4" style="text-align:center;color:var(--muted)">這段期間沒有成交</td></tr>`}
      </tbody></table></div>`;
  const off = prev ? cur.length - prev.length : 0;
  drawChart($("#chart"), {
    labels: cur.map(p => p.date), cur: cur.map(p => p[t.metric]), prev: prev ? prev.map(p => p[t.metric]) : null,
    zero: t.metric === "volume" || t.metric === "turnover", fmt: v => fmtMetric(t.metric, v),
    tip: i => {
      const out = [cur[i].date, `${label} ${fmtMetric(t.metric, cur[i][t.metric])}`];
      const p = prev && prev[i - off];
      if (p) out.push(`前期 ${p.date.slice(5).replace("-", "/")}　${fmtMetric(t.metric, p[t.metric])}`);
      return out;
    },
  });
}

// 我要賣：該掛多少
function renderSellTab(d, body) {
  const opts = sellOptions(d.ladder || []);
  if (!opts.length) {
    body.innerHTML = `<div class="empty card"><strong>還算不出建議價</strong>近 30 天沒有成交紀錄，也沒有人在賣。</div>`;
    return;
  }
  const o = opts.find(x => x.id === d.sellId) || defaultSellOption(opts, null, null);
  d.sellId = o.id;
  const sg = sellSuggest(o.row), n = sg.n;
  const price = v => v == null ? `<b class="num">—</b>` : `<b class="num">${fmtCompact(v)}</b><small class="num">${fmtPrice(v)}</small>`;
  const warn = n === 0 ? "這個潛能近 30 天沒有成交，只能參考目前的掛價。"
    : n < 3 ? `這個潛能近 30 天只成交 ${n} 筆，價格僅供參考。` : "";
  body.innerHTML = `<p class="hint">選你要賣的那件是什麼潛能，依近 30 天${isWeapon(d.item) ? "同一種潛能、同數值" : "同主屬性 %"}的成交算出建議價。</p>
    <label class="lbl" for="sell-opt">你的裝備</label>
    <select id="sell-opt" class="sel">${opts.map(x => `<option value="${esc(x.id)}"${x.id === o.id ? " selected" : ""}>${esc(x.label)}（成交 ${x.row.n} 筆）</option>`).join("")}</select>
    ${warn ? `<div class="warn">${esc(warn)}</div>` : ""}
    <div class="sell">
      <div class="sc main"><span class="sc-t">建議掛價</span>${price(sg.suggest)}<span class="sc-m">同潛能成交的中位數，正常速度賣得掉</span></div>
      <div class="sc"><span class="sc-t">想快賣</span>${price(sg.quick)}<span class="sc-m">${sg.quickByAsk ? `比目前最低掛價 ${fmtCompact(sg.ask)} 再低一點` : "成交價偏低的那一段（前 25%）"}</span></div>
      <div class="sc"><span class="sc-t">不急慢慢賣</span>${price(sg.slow)}<span class="sc-m">成交價偏高的那一段（後 25%）</span></div>
      <div class="sc wide"><span class="sc-t">目前最低掛價</span>${sg.ask != null ? price(sg.ask) : `<b>沒人在賣</b>`}<span class="sc-m">同潛能正在賣的最便宜一筆${sg.ask != null && sg.suggest && sg.ask < sg.suggest * 0.75 ? "，比行情低很多，想快賣可能要跟著降" : ""}</span></div>
    </div>
    <p class="hint" style="margin-top:12px">價格取整到萬（一億以上取整到百萬）。成交紀錄只記主屬性 %，其他潛能（像 HP、防禦）不影響這裡的分組。</p>`;
}

function tipHtml(l) {
  const it = (S.detail && S.detail.item && S.detail.item.key === l.item && S.detail.item) || (src.market && src.market.items[l.item]) || { name: "" };
  const idx = S.detail && S.detail.idx && S.detail.key === l.item ? S.detail.idx
    : src.market && src.market.items[l.item] ? marketIndex(src.market, l.item) : null;
  const info = it.key ? dealInfo(l, it, idx) : null;
  const base = [];
  for (const [k, v] of Object.entries(l.stats || {})) if (Number(v)) base.push([BASE_ZH[k] || k, v]);
  for (const [k, v] of Object.entries(l.other || {})) if (Number(v)) base.push([BASE_ZH[k] || k, v]);
  const f = it.key && l.grade ? focusOf(l, it) : null;
  const meta = [upgradeText(l), l.attempts ? `已上卷 ${l.attempts} 次` : "", f && f.value ? `主屬性 ${f.focus} ${f.value}%` : ""].filter(Boolean);
  const verdict = !info || !info.basis ? "" : info.pct >= 10 ? `　<span class="t-deal">便宜 ${info.pct}%</span>`
    : info.pct <= -10 ? `　<span class="t-pricey">貴 ${Math.min(-info.pct, 999)}%</span>` : "";
  return `<div class="tip"><div class="t-name">${esc(it.name)}</div>
    ${meta.length ? `<div class="t-meta">${esc(meta.join("　"))}</div>` : ""}
    <div class="t-base">${base.map(([k, v]) => `<div><span>${esc(k)} : </span><b>+${esc(v)}</b></div>`).join("")}</div>
    ${l.lines && l.lines.length ? `<div class="t-pot"><h5 style="color:var(--g${l.grade || 1})">◆ ${esc(GRADE_ZH[l.grade])}潛能</h5>
      ${l.lines.map(x => `<div>${esc(x.text)}</div>`).join("")}</div>` : `<div class="t-pot"><h5 style="color:var(--tip-dim)">沒有潛能</h5></div>`}
    <div class="t-price"><span>${esc(l.seller || "")}<br>到期 ${esc(l.expires || "")}</span>
      <span style="text-align:right">單價 <b class="num">${fmtPrice(l.price)}</b><br>${info && info.basis ? `${esc(info.label)}行情 ${fmtCompact(info.median)}（${info.n} 筆）` : "行情資料不夠"}${verdict}</span></div></div>`;
}

function showTip(l) { openSheet(tipHtml(l), { dark: true }); }

// 折線圖：cur＝本期（實線＋底色），prev＝前期（虛線，靠右對齊）
const textW = t => [...String(t)].reduce((a, c) => a + (/[⺀-鿿＀-￯　-〿]/.test(c) ? 12 : 7), 0);
function drawChart(svg, o) {
  if (!svg) return;
  const w = svg.clientWidth || 340, h = Number(svg.getAttribute("height")) || 210;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  const cur = (o.cur || []).map(v => Number(v) || 0), n = cur.length, fmt = o.fmt || fmtCompact;
  if (!n) { svg.innerHTML = `<text x="${w / 2}" y="${h / 2}" text-anchor="middle" fill="#7A677D" font-size="14">還沒有資料</text>`; return; }
  const prev = o.prev && o.prev.length ? o.prev.map(v => Number(v) || 0) : null, off = prev ? n - prev.length : 0;
  const all = prev ? [...cur, ...prev] : cur;
  let lo = o.zero ? 0 : Math.min(...all), hi = Math.max(...all);
  const pad = (hi - lo) * 0.1 || Math.max(1, hi * 0.05);
  let ticks = niceTicks(o.zero ? 0 : Math.max(0, lo - pad), hi + pad);
  if (ticks.length < 2) ticks = [Math.max(0, lo - pad), hi + pad];
  lo = ticks[0]; hi = ticks[ticks.length - 1];
  const tf = o.tickFmt || fmtCompact, tickW = Math.max(...ticks.map(v => textW(tf(v))));
  const L = Math.max(36, tickW + 12), R = 14, T = 18, B = 24;
  const X = i => L + (w - L - R) * (n > 1 ? i / (n - 1) : 0.5);
  const Y = v => T + (h - T - B) * (1 - (v - lo) / (hi - lo || 1));
  const path = pts => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  let s = ticks.map(v => `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#F3DDE8"/>
    <text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#7A677D">${esc(tf(v))}</text>`).join("");
  if (prev) {
    const pp = prev.map((v, k) => [X(k + off), Y(v)]);
    if (pp.length > 1) s += `<path d="${path(pp)}" fill="none" stroke="#A898AC" stroke-width="1.5" stroke-dasharray="4 4" stroke-linejoin="round"/>`;
  }
  const xy = cur.map((v, i) => [X(i), Y(v)]);
  if (n > 1) {
    s += `<path d="${path(xy)}L${xy[n - 1][0]},${Y(lo)}L${xy[0][0]},${Y(lo)}Z" fill="#FF4F9A" fill-opacity=".12"/>`;
    s += `<path d="${path(xy)}" fill="none" stroke="#FF4F9A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  const every = Math.max(1, Math.ceil(n / 5));   // 日期標籤不要擠在一起
  for (let i = n - 1; i >= 0; i -= every) {
    const lab = String(o.labels[i] || "").slice(5).replace("-", "/");
    s += `<text x="${Math.min(Math.max(X(i), L + 14), w - R - 14)}" y="${h - 7}" text-anchor="middle" font-size="11" fill="#7A677D">${esc(lab)}</text>`;
  }
  const [lx, ly] = xy[n - 1];
  s += `<circle cx="${lx}" cy="${ly}" r="4" fill="#FF4F9A" stroke="#fff" stroke-width="2"/>`;
  s += `<text x="${lx - 6}" y="${Math.max(12, ly - 9)}" text-anchor="end" font-size="12" font-weight="700" fill="#2A1F2D" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(fmt(cur[n - 1]))}</text><g class="hov"></g>`;
  svg.innerHTML = s;
  const hov = svg.querySelector(".hov");
  const show = ev => {
    const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * (w / r.width);
    const i = Math.max(0, Math.min(n - 1, Math.round((x - L) / ((w - L - R) / Math.max(1, n - 1)))));
    const [px, py] = xy[i], lines = o.tip ? o.tip(i) : [o.labels[i], fmt(cur[i])];
    const bw = Math.max(...lines.map(textW)) + 20, bh = 14 + lines.length * 17;
    const bx = px + 12 + bw < w ? px + 12 : Math.max(2, px - 12 - bw), by = Math.max(4, Math.min(py - bh / 2, h - B - bh));
    hov.innerHTML = `<line x1="${px}" x2="${px}" y1="${T - 6}" y2="${h - B}" stroke="#B9A7BC" stroke-dasharray="3 3"/>
      <circle cx="${px}" cy="${py}" r="6" fill="#fff" stroke="#FF4F9A" stroke-width="2.5"/>
      <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="7" fill="#241634" stroke="#4E3466"/>
      ${lines.map((t, k) => `<text x="${bx + 10}" y="${by + 19 + k * 17}" font-size="12" fill="${k ? "#F7F1FA" : "#C9B6D6"}"${k === 1 ? ' font-weight="700"' : ""}>${esc(t)}</text>`).join("")}`;
  };
  svg.onpointerdown = svg.onpointermove = show;
  svg.onpointerleave = () => { hov.innerHTML = ""; };
}

// ───────── 道具分頁：技能書、卷軸 ─────────
const GOODS_TTL = 2 * 60 * 1000;
// 道具價格差一點就差很多（9,999 跟 10,699），一百萬以下顯示完整數字
const fmtGoods = v => v == null ? "—" : Number(v) < 1e6 ? fmtPrice(v) : fmtCompact(v);
const goodsTag = g => g.kind === "book"
  ? `<span class="ktag book">${g.adv ? "進階書" : "技能書"}${g.level ? ` ${g.level}` : ""}</span>`
  : `<span class="ktag scroll">${g.rate != null ? `${g.rate}%` : "卷軸"}</span>`;
const saveGoods = () => { const { kind, q, rate, lv, sort } = S.goods; store.set("mmv5.goods", { kind, q, rate, lv, sort }); };

// 中文名稱與圖示：先用大解密的道具清單（有圖示），找不到的再用官方的名稱對照表；存在手機一天
async function goodsNames(items) {
  const day = new Date().toISOString().slice(0, 10);
  let cache = store.get("mmv5.names", null);
  if (!cache || cache.day !== day) cache = { day, map: {}, loc: false };
  if (!cache.vercel) {
    try {
      const g = await src.json("/data/goods.json");
      for (const it of g.items || []) if (it.nameKo) cache.map[norm(it.nameKo)] = [it.name, it.nameEn || "", it.icon || ""];
      cache.vercel = true;
    } catch (e) { /* 沒圖示也能用 */ }
  }
  const missing = (items || []).filter(i => goodsKindOf(i) && !cache.map[norm(i.itemName)]);
  if (missing.length && !cache.loc) {
    try {
      const loc = JSON.parse(await official.raw("/gameinfo/name-locale.json", 40000));
      const want = new Set(missing.map(i => norm(i.itemName)));
      for (const [k, v] of Object.entries(loc)) {
        if (!v || typeof v !== "object") continue;
        for (const key of [norm(v.ko || k), norm(k)]) if (want.has(key) && v.zhTw) cache.map[key] = [v.zhTw, v.en || "", ""];
      }
      cache.loc = true;
    } catch (e) { /* 沒中文名就先顯示韓文 */ }
  }
  store.set("mmv5.names", cache);
  const m = new Map();
  for (const [k, [name, en, icon]] of Object.entries(cache.map)) m.set(k, { name, en, icon });
  return m;
}

// 官方連不上時的備案：大解密網站的道具清單（更新比較慢）
function goodsFromVercel(g) {
  return (g.items || []).map(it => {
    const kind = it.kind === "scroll" ? "scroll" : /^\s*\[技能/.test(it.name || "") ? "book" : null;
    if (!kind) return null;
    const book = kind === "book" ? bookInfo(it.name) : null;
    return { code: it.key, vkey: it.key, ko: it.nameKo, name: it.name, en: it.nameEn || "", icon: it.icon || "", kind,
      title: book ? book.title : it.name, level: book ? book.level : null, adv: book ? book.adv : false,
      rate: kind === "scroll" ? scrollRate(it.name) : null, minAsk: it.onSale ? it.minAsk : null, maxAsk: it.maxAsk,
      onSale: it.onSale || 0, latest: it.listedAt || 0, soldMedian: it.soldMedian };
  }).filter(Boolean);
}

async function loadGoods(force) {
  const G = S.goods;
  if (G.busy) return;
  if (!force && G.list && Date.now() - G.at < GOODS_TTL) { renderGoods(); return; }
  G.busy = true; G.err = "";
  if (!G.list) renderGoods();
  const y = window.scrollY;
  try {
    const items = [];
    let cursor = null, pages = 0;
    do {
      const d = await official.api("items/grouped", { itemCategory: "CONSUME", size: 100, cursor });
      items.push(...(d.items || []));
      cursor = d.hasNext ? d.nextCursor : null;
    } while (cursor && ++pages < 15);
    G.list = parseGoods(items, await goodsNames(items));
    G.at = Date.now(); G.fallback = null;
  } catch (e) {
    G.err = e.message;
    if (!G.list || G.fallback) {
      try {
        const g = await src.json("/data/goods.json");
        G.list = goodsFromVercel(g); G.at = Date.now(); G.fallback = g.fetchedAt || "";
      } catch (e2) { /* 兩邊都讀不到 */ }
    } else toast(`道具更新失敗：${e.message}`);
  } finally { G.busy = false; }
  if (S.tab === "goods") { renderGoods(); window.scrollTo(0, y); }
}

function goodsRowHtml(g, i) {
  return `<button class="card lcard grow" data-g="${i}">
    ${img(g)}
    <div class="lc-main">
      <div class="lc-top"><span class="lc-name">${esc(g.kind === "book" ? g.title : g.name)}</span>${goodsTag(g)}</div>
      <div class="lc-sub">${esc(g.en || g.ko || "")}</div>
    </div>
    <div class="lc-side"><div class="lc-price num">${g.minAsk != null ? fmtGoods(g.minAsk) : "沒人賣"}</div>
      <div class="lc-ref">在售 ${g.onSale} 筆</div></div>
  </button>`;
}

function renderGoods() {
  const G = S.goods;
  $("#g-kind").innerHTML = GOODS_KINDS.map(([k, t]) => `<button role="tab" data-gk="${k}" class="${G.kind === k ? "on" : ""}" aria-selected="${G.kind === k}">${t}</button>`).join("");
  const subs = G.kind === "scroll" ? SCROLL_RATES : BOOK_LEVELS, cur = G.kind === "scroll" ? G.rate : G.lv;
  $("#g-sub").innerHTML = subs.map(([v, t]) => `<button class="chip${String(cur) === v ? " on" : ""}" data-gs="${v}">${t}</button>`).join("");
  $("#gq").placeholder = G.kind === "book" ? "搜尋技能書，例如：會心之眼、精通" : "搜尋卷軸，例如：耳環 敏捷、混沌";
  const list = $("#glist"), sum = $("#gsum");
  if (!G.list) {
    sum.hidden = true; $("#gmore").hidden = true;
    list.innerHTML = G.busy ? `<div class="loading">讀取官方交易所的技能書和卷軸…</div>`
      : `<div class="empty card"><strong>讀不到道具資料</strong>${esc(G.err || "")}<br><br><button class="btn" data-act="goods-retry">再試一次</button></div>`;
    $("#gsrc").textContent = "";
    return;
  }
  const rows = filterGoods(G.list, G);
  G.rows = rows;
  const asks = rows.map(g => g.minAsk).filter(v => v != null), onSale = rows.reduce((a, g) => a + g.onSale, 0);
  sum.hidden = false;
  sum.innerHTML = `<div><b class="num">${rows.length}</b><span>種</span></div>
    <div><b class="num">${onSale.toLocaleString("en-US")}</b><span>筆在售</span></div>
    <div><b class="num">${asks.length ? fmtGoods(Math.min(...asks)) : "—"}</b><span>最便宜</span></div>`;
  list.innerHTML = (G.fallback != null ? `<div class="warn" style="margin-bottom:10px">官方交易所暫時連不上：${esc(G.err)}。先顯示大解密網站 ${esc(fmtTime(Date.parse(G.fallback)))} 的資料，價格可能不是最新的。</div>` : "")
    + (rows.length ? `${rows.slice(0, G.shown).map(goodsRowHtml).join("")}`
      : `<div class="empty card"><strong>找不到符合的${G.kind === "book" ? "技能書" : "卷軸"}</strong>換個關鍵字，或把上面的篩選改回「全部」。</div>`);
  $("#gmore").hidden = rows.length <= G.shown;
  $("#gsrc").textContent = G.fallback != null ? "資料來源：玩樂宇宙大解密（備案）"
    : `資料時間 ${fmtTime(G.at)}　資料來源：官方交易所（即時）　點一個看掛單和價格走勢`;
}

// ───────── 道具明細 ─────────
function openGoods(g) {
  S.gd = { g, tab: "list", listings: null, points: null, err: "", tr: { range: 30, metric: "price" }, qty: 1 };
  const page = $("#detail");
  page.innerHTML = `<div class="page-bar">
      <button class="icon-btn" data-act="back" aria-label="返回">${ICON.back}</button>
      <h2>${esc(g.kind === "book" ? g.title : g.name)}</h2>
      <button class="icon-btn" data-act="reload" aria-label="重新整理">${ICON.refresh}</button></div>
    <div class="d-head" id="d-head"></div><div class="seg" id="d-seg"></div>
    <div class="d-body" id="d-body"><div class="loading">讀取中…</div></div>`;
  page.hidden = false; page.scrollTop = 0;
  renderGoodsHead(); renderGoodsSeg(); loadGoodsDetail();
}
function closeGoods() { S.gd = null; $("#detail").hidden = true; $("#detail").innerHTML = ""; }

function goodsSummary(gd) {
  const st = gd.points ? goodsStats(gd.points, todayTW(), 7) : null;
  const ask = gd.listings && gd.listings.length ? gd.listings[0].price : gd.g.minAsk;
  const pct = st && st.median && ask != null ? Math.round((1 - ask / st.median) * 100) : null;
  return { st, ask, pct };
}

function renderGoodsHead() {
  const gd = S.gd; if (!gd) return;
  const g = gd.g, { st, ask, pct } = goodsSummary(gd);
  const chips = [g.kind === "book" ? (g.adv ? "技能進階書" : "技能書") : "卷軸", g.kind === "book" && g.level ? `上限 ${g.level} 級` : "",
    g.kind === "scroll" && g.rate != null ? `成功率 ${g.rate}%` : ""].filter(Boolean);
  const vs = pct == null ? "" : pct >= 5 ? `<span class="deal${pct >= 25 ? "" : " mild"}">比成交便宜 ${pct}%</span>`
    : pct <= -5 ? `<span class="deal pricey">比成交貴 ${Math.min(-pct, 999)}%</span>` : `<span class="deal mild">接近成交價</span>`;
  $("#d-head").innerHTML = `<div class="d-top">${img(g, "ico big")}<div class="d-chips">
      ${chips.map(c => `<span class="mini">${esc(c)}</span>`).join("")}<span class="ko">${esc(g.en || g.ko || "")}</span></div></div>
    <div class="kpis">
      <div class="kpi"><div class="v num">${ask != null ? fmtGoods(ask) : "沒人賣"}</div><div class="c">目前最低${vs ? `<br>${vs}` : ""}</div></div>
      <div class="kpi"><div class="v num">${g.onSale}</div><div class="c">在售（筆）</div></div>
      <div class="kpi"><div class="v num">${st ? st.qty.toLocaleString("en-US") : "—"}<small> 個</small></div><div class="c">近 7 天成交${st && st.median ? `<br>中位 ${fmtGoods(st.median)}` : ""}</div></div>
    </div>`;
}

const GOODS_TABS = [["list", "在售掛單"], ["trend", "價格走勢"], ["sell", "我要賣"]];
function renderGoodsSeg() {
  $("#d-seg").innerHTML = GOODS_TABS.map(([k, t]) => `<button data-seg="${k}" class="${S.gd.tab === k ? "on" : ""}">${t}</button>`).join("");
}

async function loadGoodsDetail(quiet) {
  const gd = S.gd; if (!gd) return;
  const g = gd.g, keep = quiet ? $("#detail").scrollTop : 0;
  try {
    if (S.goods.fallback != null || !g.main) {
      const gl = await src.json("/data/goods-listings.json");
      gd.listings = ((gl.listings || {})[g.vkey || g.code] || []).map(([price, quantity, seller, at, expires]) => ({ price, quantity, seller, at, expires }))
        .sort((a, b) => a.price - b.price);
      gd.points = null; gd.stale = gl.fetchedAt || "";
    } else {
      const base = { itemCode: g.code, itemMainType: g.main, itemSubType: g.sub };
      const ls = await official.api("items/itemOption", { ...base, status: "LISTED", sort: "PRICE_ASC", size: 20 });
      const ts = await official.api("items/stats/timeseries", { ...base, days: 90 });
      if (S.gd !== gd) return;
      gd.listings = (ls.items || []).map(l => ({ price: Number(l.price), quantity: Number(l.quantity) || 1, seller: l.sellerName || "", at: Number(l.createdAt) || 0, expires: l.expiresDate || "" }));
      gd.points = ts.points || [];
      if (gd.listings.length) g.minAsk = gd.listings[0].price;
    }
    gd.err = "";
  } catch (e) { if (S.gd === gd && !quiet) gd.err = e.message; }
  if (S.gd !== gd) return;
  renderGoodsHead(); renderGoodsSeg(); renderGoodsBody();
  if (quiet) $("#detail").scrollTop = keep;
}

function renderGoodsBody() {
  const gd = S.gd, body = $("#d-body"); if (!gd) return;
  if (gd.err) { body.innerHTML = `<div class="empty card"><strong>讀取失敗</strong>${esc(gd.err)}</div>`; return; }
  if (!gd.listings) { body.innerHTML = `<div class="loading">讀取中…</div>`; return; }
  const stale = gd.stale != null ? `<div class="warn" style="margin-bottom:10px">官方交易所連不上，這是大解密網站 ${esc(fmtTime(Date.parse(gd.stale)))} 的掛單。</div>` : "";
  if (gd.tab === "trend") return renderGoodsTrend(gd, body, stale);
  if (gd.tab === "sell") return renderGoodsSell(gd, body, stale);
  body.innerHTML = stale + (gd.listings.length ? `<p class="hint">最便宜的 ${gd.listings.length} 筆，價格是一個的單價。</p><div class="card">${gd.listings.map(l => `
    <div class="lrow"><div class="ltop"><span class="lprice num">${fmtGoods(l.price)}</span><span class="qty">× ${l.quantity.toLocaleString("en-US")}</span>
      <span class="lseller">${esc(l.seller)}</span></div>
      <div class="lmeta">${l.quantity > 1 ? `<span>合計 ${fmtGoods(l.price * l.quantity)}</span>` : ""}${l.price >= 1e6 ? `<span>單價 ${fmtPrice(l.price)}</span>` : ""}${l.at ? `<span>上架 ${fmtTime(l.at)}</span>` : ""}${l.expires ? `<span>到期 ${esc(String(l.expires).slice(5).replace("-", "/"))}</span>` : ""}</div></div>`).join("")}</div>`
    : `<div class="empty card"><strong>目前沒有人在賣</strong>可以看看價格走勢，或晚點再來。</div>`);
}

function renderGoodsTrend(gd, body, stale) {
  if (!gd.points || !gd.points.length) {
    body.innerHTML = stale + `<div class="empty card"><strong>${gd.points ? "最近 90 天沒有成交" : "看不到走勢"}</strong>${gd.points ? "這個道具最近沒有人買賣。" : "官方交易所連上之後才看得到成交紀錄。"}</div>`;
    return;
  }
  const t = gd.tr, days = daysOf(goodsDaily(gd.points), todayTW()), sm = trendSummary(days, t.range);
  const names = { price: "成交價", volume: "成交數量", turnover: "成交額", median: "單日中位" };
  const fmtM = (k, v) => v == null ? "—" : k === "volume" ? `${Math.round(v).toLocaleString("en-US")} 個` : fmtGoods(v);
  const cur = sm.cur, prev = sm.prev.length ? sm.prev : null, off = prev ? cur.length - prev.length : 0;
  body.innerHTML = stale + `<div class="ranges">${[7, 30, 90].map(r => `<button class="${t.range === r ? "on" : ""}" data-tr="${r}">${r} 天</button>`).join("")}</div>
    <div class="mcards">${METRICS.map(([k]) => {
      const m = sm.metrics[k];
      return `<button class="mcard${t.metric === k ? " on" : ""}" data-tm="${k}" aria-pressed="${t.metric === k}">
        <span class="mc-t">${names[k]}</span><b class="num">${esc(fmtM(k, m.cur))}</b>
        <span class="mc-c">${m.change != null ? `比前 ${t.range} 天 ${chgHtml(m.change)}` : `前 ${t.range} 天沒有資料`}</span></button>`;
    }).join("")}</div>
    <div class="card chart-card">
      <div class="ch-head"><h4>${esc(names[t.metric])}</h4>
        <div class="legend"><span><i class="lg-cur"></i>近 ${t.range} 天</span>${prev ? `<span><i class="lg-prev"></i>前 ${t.range} 天</span>` : ""}</div></div>
      <svg class="chart" id="chart" height="210" role="img" aria-label="${esc(names[t.metric])}走勢"></svg>
      <p>${t.metric === "price" ? "成交價＝近 7 天的成交依數量加權平均，不容易被一兩筆怪價格帶走。" : t.metric === "volume" ? "每天賣出幾個。" : t.metric === "turnover" ? "每天的成交數量 × 當天中位價，大約的成交金額。" : "當天成交的中位價；沒成交的日子沿用前一天。"}按住圖表左右滑可以看每一天。</p>
      <table class="days num"><thead><tr><th>日期</th><th>數量</th><th>單日中位</th><th>最低</th></tr></thead><tbody>
      ${[...gd.points].filter(p => p.bucketDate >= (cur[0] ? cur[0].date : "")).reverse().map(p => `<tr><td>${esc(p.bucketDate.slice(5).replace("-", "/"))}</td><td>${Number(p.totalQuantity).toLocaleString("en-US")}</td><td>${fmtGoods(p.medianPrice)}</td><td>${fmtGoods(p.minPrice)}</td></tr>`).join("")
        || `<tr><td colspan="4" style="text-align:center;color:var(--muted)">這段期間沒有成交</td></tr>`}
      </tbody></table></div>`;
  drawChart($("#chart"), {
    labels: cur.map(p => p.date), cur: cur.map(p => p[t.metric]), prev: prev ? prev.map(p => p[t.metric]) : null,
    zero: t.metric === "volume" || t.metric === "turnover", fmt: v => fmtM(t.metric, v),
    tip: i => {
      const out = [cur[i].date, `${names[t.metric]} ${fmtM(t.metric, cur[i][t.metric])}`];
      const p = prev && prev[i - off];
      if (p) out.push(`前期 ${p.date.slice(5).replace("-", "/")}　${fmtM(t.metric, p[t.metric])}`);
      return out;
    },
  });
}

function renderGoodsSell(gd, body, stale) {
  const { st, ask } = goodsSummary(gd);
  if (!st || !st.median) {
    body.innerHTML = stale + `<div class="empty card"><strong>還算不出建議價</strong>${st ? "近 7 天沒有成交，" : ""}${ask != null ? `目前最低掛價是 ${fmtGoods(ask)}。` : "目前也沒有人在賣。"}</div>`;
    return;
  }
  const sg = goodsSell(st, ask);
  const price = v => v == null ? `<b class="num">—</b>` : `<b class="num">${fmtGoods(v)}</b><small class="num">${fmtPrice(v)}</small>`;
  body.innerHTML = stale + `<p class="hint">依近 7 天的成交（${st.trades} 筆、${st.qty.toLocaleString("en-US")} 個）算出一個的建議價。</p>
    ${st.trades < 3 ? `<div class="warn">近 7 天只成交 ${st.trades} 筆，價格僅供參考。</div>` : ""}
    <div class="sell">
      <div class="sc main"><span class="sc-t">建議掛價（一個）</span>${price(sg.suggest)}<span class="sc-m">近 7 天成交的中位數，正常速度賣得掉</span></div>
      <div class="sc"><span class="sc-t">想快賣</span>${price(sg.quick)}<span class="sc-m">${sg.quickByAsk ? `比目前最低掛價 ${fmtGoods(sg.ask)} 再低一點` : "成交價偏低的那一段"}</span></div>
      <div class="sc"><span class="sc-t">不急慢慢賣</span>${price(sg.slow)}<span class="sc-m">成交價偏高的那一段</span></div>
      <div class="sc wide"><span class="sc-t">目前最低掛價</span>${sg.ask != null ? price(sg.ask) : `<b>沒人在賣</b>`}<span class="sc-m">正在賣的最便宜一筆${sg.ask != null && sg.suggest && sg.ask < sg.suggest * 0.75 ? "，比行情低很多，想快賣可能要跟著降" : ""}</span></div>
    </div>
    <label class="lbl" for="g-qty" style="margin-top:14px">要賣幾個</label>
    <div class="valrow"><input id="g-qty" inputmode="numeric" value="${esc(gd.qty)}"><span>個</span></div>
    <div class="qtysum" id="g-qsum">${qtySumHtml(sg, gd.qty)}</div>`;
}
function qtySumHtml(sg, qty) {
  const n = Math.max(0, Math.floor(Number(qty) || 0));
  if (!n || !sg.suggest) return "";
  return `照建議價合計 <b class="num">${fmtGoods(sg.suggest * n)}</b>（${fmtPrice(sg.suggest * n)}）`;
}

// ───────── 楓幣匯率（行情分頁最上面） ─────────
function rateModel(r) {
  const ls = latestSold(r); if (!ls) return null;
  const q = rateAt(ls.median); if (!q) return null;
  const today = (r.daily[r.daily.length - 1] || {}).date || todayTW();
  const snap = (r.snapshots || [])[0] || {};
  const d30 = r.daily.filter(d => d.median > 0), base = d30[Math.max(0, d30.length - 31)];
  return { ls, q, today, snap, change30: base && base.median ? ls.median / base.median - 1 : null,
    vouchers: (r.vouchers || []).map(v => voucherQuote(v, q, today)) };
}

function renderRate() {
  const el = $("#rate"), r = src.rate, R = S.rate;
  if (!r) {
    el.innerHTML = R.err ? `<section class="card hsec"><div class="hs-head"><h3>楓幣匯率</h3></div><p class="hs-note">讀不到匯率資料：${esc(R.err)}</p></section>`
      : `<section class="card hsec"><div class="hs-head"><h3>楓幣匯率</h3></div><div class="loading" style="padding:20px 0">讀取中…</div></section>`;
    return;
  }
  const m = rateModel(r);
  if (!m) { el.innerHTML = `<section class="card hsec"><div class="hs-head"><h3>楓幣匯率</h3></div><p class="hs-note">今天還沒有方塊成交，算不出匯率。</p></section>`; return; }
  const best = m.vouchers.filter(v => v.price != null && v.mesoPerTwd).sort((a, b) => b.mesoPerTwd - a.mesoPerTwd)[0];
  el.innerHTML = `<section class="card hsec rate">
    <div class="hs-head"><h3>楓幣匯率</h3><span class="hs-count">方塊 30 天 ${chgHtml(m.change30)}</span></div>
    <div class="rate-big"><span>1 億楓幣約</span><b class="num">${esc(fmtTwd(m.q.twdPerYi))}</b></div>
    <p class="hs-note" style="margin-top:0">以 ${esc(m.ls.date.slice(5).replace("-", "/"))} 奇幻方塊成交中位 ${fmtCompact(m.ls.median)} 計算</p>
    <div class="rate-grid">
      <div><span>NT$100 約可換</span><b class="num">${fmtCompact(100 * m.q.mesoPerTwd)}</b></div>
      <div><span>奇幻方塊目前最低</span><b class="num">${m.snap.minAsk ? fmtCompact(m.snap.minAsk) : "—"}</b></div>
      <div><span>一顆方塊約</span><b class="num">${esc(fmtTwd(m.q.twdPerCube))}</b></div>
      <div><span>今日成交</span><b class="num">${(m.ls.today === m.today ? m.ls.quantity : 0).toLocaleString("en-US")} 顆</b></div>
    </div>
    <div class="calc">
      <div class="valrow"><input id="rc-yi" inputmode="decimal" placeholder="楓幣" value="${esc(R.yi)}"><span>億楓幣 ≈</span><b class="num" id="rc-yi-out">${esc(calcYi(R.yi, m))}</b></div>
      <div class="valrow"><span>NT$</span><input id="rc-twd" inputmode="decimal" placeholder="台幣" value="${esc(R.twd)}"><span>≈</span><b class="num" id="rc-twd-out">${esc(calcTwd(R.twd, m))}</b></div>
    </div>
    <div class="minitabs" role="tablist">${[["rate", "NT$／1億"], ["cube", "方塊價"]].map(([k, t]) => `<button data-rc="${k}" class="${R.chart === k ? "on" : ""}" aria-selected="${R.chart === k}">${t}</button>`).join("")}</div>
    <div class="ranges">${[[30, "30 天"], [90, "90 天"], [0, "全部"]].map(([k, t]) => `<button class="${R.range === k ? "on" : ""}" data-rr="${k}">${t}</button>`).join("")}</div>
    <svg class="chart" id="rchart" height="190" role="img" aria-label="楓幣匯率走勢"></svg>
    ${m.vouchers.some(v => v.price != null || v.minAsk != null) ? `<div class="vou">
      <h4>宇宙里程兌換券（儲值換楓幣）</h4>
      <table class="days num"><thead><tr><th>面額</th><th>7 天成交</th><th>成交價</th><th>NT$／1億</th></tr></thead><tbody>
      ${m.vouchers.map(v => `<tr${best && v.um === best.um ? ' class="best"' : ""}><td>${v.um.toLocaleString("en-US")} UM</td><td>${v.trades} 張</td><td>${v.price != null ? fmtCompact(v.price) : "—"}</td><td>${v.twdPerYi ? esc(fmtTwd(v.twdPerYi)) : "—"}</td></tr>`).join("")}
      </tbody></table>
      ${best ? `<p class="hs-note">賣兌換券最好的是 ${best.um.toLocaleString("en-US")} UM：每 NT$100 換 ${fmtCompact(100 * best.mesoPerTwd)}；賣方塊是 ${fmtCompact(100 * m.q.mesoPerTwd)}。</p>` : ""}
    </div>` : ""}
    <p class="hs-note">算法跟大解密網站一樣：用最划算的金幣包和點數包買奇幻方塊（一顆 ${Math.round(m.q.cubeUp * 10) / 10} UP），再照交易所成交價賣成楓幣。</p>
  </section>`;
  const days = r.daily.filter(d => d.median > 0), pts = R.range ? days.slice(-R.range) : days;
  const isRate = R.chart === "rate", val = d => isRate ? rateAt(d.median).twdPerYi : d.median;
  drawChart($("#rchart"), {
    labels: pts.map(d => d.date), cur: pts.map(val), fmt: v => isRate ? fmtTwd(v) : fmtCompact(v),
    tickFmt: v => isRate ? `NT$${Math.round(v)}` : fmtCompact(v),
    tip: i => [pts[i].date, isRate ? `1 億 ≈ ${fmtTwd(val(pts[i]))}` : `方塊 ${fmtCompact(pts[i].median)}`, `成交 ${pts[i].quantity.toLocaleString("en-US")} 顆`],
  });
}
function calcYi(v, m) { const n = Number(v); return n > 0 ? fmtTwd(n * m.q.twdPerYi) : "—"; }
function calcTwd(v, m) { const n = Number(v); return n > 0 ? `${fmtCompact(n * m.q.mesoPerTwd)} 楓幣` : "—"; }

async function loadRate(force) {
  const R = S.rate;
  if (R.busy) return;
  R.busy = true; R.err = "";
  if (!src.rate) renderRate();
  try { await src.rateData(force); }
  catch (e) { R.err = e.message; if (src.rate) toast(`匯率更新失敗：${e.message}`); }
  finally { R.busy = false; }
  if (S.tab === "home") renderRate();
}

// ───────── 底部面板 ─────────
function openSheet(html, { dark = false, onMount } = {}) {
  closeSheet();
  const scrim = document.createElement("div");
  scrim.className = "scrim"; scrim.onclick = closeSheet;
  const sh = document.createElement("div");
  sh.className = "sheet" + (dark ? " dark" : ""); sh.setAttribute("role", "dialog");
  sh.innerHTML = `<div class="grab"></div>${html}`;
  document.body.append(scrim, sh);
  S.sheet = { scrim, sh };
  if (onMount) onMount(sh);
}
function closeSheet() {
  if (!S.sheet) return false;
  S.sheet.scrim.remove(); S.sheet.sh.remove(); S.sheet = null;
  return true;
}

// ───────── 設定 ─────────
function renderSettings() {
  document.querySelectorAll("#intervals .chip").forEach(c => c.classList.toggle("on", Number(c.dataset.min) === Number(S.set.interval)));
  for (const [id, on] of [["#vib", S.set.vibrate], ["#automk", S.set.autoMarket]]) {
    const sw = $(id); sw.classList.toggle("on", !!on); sw.setAttribute("aria-checked", on ? "true" : "false");
  }
  $("#src-note").textContent = src.mode === "live" ? "目前讀的是即時來源，大約每 1～2 分鐘更新一次。"
    : src.mode === "static" ? "即時來源暫時連不上，目前讀的是每小時更新的備份。" : "還沒讀過資料。";
  $("#ver").textContent = APP_VERSION;
}

// ───────── 返回鍵（由 App 呼叫） ─────────
window.appBack = function () {
  if (closeSheet()) return true;
  if (S.detail) { closeDetail(); return true; }
  if (S.gd) { closeGoods(); return true; }
  if (S.tab !== "watch") { showTab("watch"); return true; }
  return false;
};

// ───────── 綁定事件與啟動 ─────────
function goodsDetailClick(e) {
  const gd = S.gd;
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (act === "back") return closeGoods();
  if (act === "reload") { gd.listings = null; renderGoodsBody(); return loadGoodsDetail(); }
  const seg = e.target.closest("[data-seg]");
  if (seg) { gd.tab = seg.dataset.seg; renderGoodsSeg(); renderGoodsBody(); return; }
  const trr = e.target.closest("[data-tr]");
  if (trr) { gd.tr.range = Number(trr.dataset.tr); renderGoodsBody(); return; }
  const tm = e.target.closest("[data-tm]");
  if (tm) { gd.tr.metric = tm.dataset.tm; renderGoodsBody(); }
}

function bind() {
  document.querySelector(".tabbar").addEventListener("click", e => {
    const b = e.target.closest("[data-tab]"); if (b) showTab(b.dataset.tab);
  });
  $("#btn-refresh").onclick = () => {
    if (S.detail) { S.detail.listings = null; renderDetailBody(); loadDetail(); }
    else if (S.gd) { S.gd.listings = null; renderGoodsBody(); loadGoodsDetail(); }
    else if (S.tab === "market") loadMarket(true);
    else if (S.tab === "goods") loadGoods(true);
    else if (S.tab === "home") { loadHome(true); loadRate(true); }
    else refreshAll();
  };
  $("#alert-close").onclick = () => { S.alertMsg = ""; renderAlert(); };
  $("#notice-close").onclick = () => { S.notice = ""; store.set("mmv2.notice", ""); renderWatch(); };
  $("#watch-list").addEventListener("click", e => {
    const card = e.target.closest(".wcard"); if (!card) return;
    if (e.target.closest('[data-act="more"]')) { watchMenu(card.dataset.key); return; }
    openDetail(card.dataset.key);
  });

  $("#jobs").innerHTML = JOBS.map(([v, t]) => `<button class="chip" data-job="${v}">${t}</button>`).join("");
  $("#jobs").addEventListener("click", e => {
    const c = e.target.closest("[data-job]"); if (!c) return;
    S.mk.job = c.dataset.job; applyFilters();
  });
  fillSelect($("#f-cat"), CATS, S.mk.cat);
  fillSelect($("#f-grade"), GRADES, S.mk.grade);
  fillSelect($("#f-sort"), SORTS, S.mk.sort);
  fillSelect($("#f-hot"), HOTS.map(([k, t]) => [k, `重點：${t}`]), S.mk.hot);
  for (const [id, key] of [["#f-cat", "cat"], ["#f-grade", "grade"], ["#f-sort", "sort"], ["#f-hot", "hot"]]) {
    $(id).onchange = e => { S.mk[key] = e.target.value; applyFilters(); };
  }
  const doSearch = () => { $("#q").blur(); S.mk.q = $("#q").value.trim(); applyFilters(); };
  $("#q").addEventListener("keydown", e => { if (e.key === "Enter") doSearch(); });
  $("#q").addEventListener("search", doSearch);
  $("#qgo").onclick = doSearch;
  $("#mmore").onclick = () => { S.mk.shown += 40; renderMarket(); };
  $("#conds").addEventListener("click", e => {
    if (e.target.closest("#add-cond")) return openCondSheet();
    if (e.target.closest("#deal-only")) { S.mk.dealOnly = !S.mk.dealOnly; applyFilters(); return; }
    const del = e.target.closest("[data-del]");
    if (del) { S.mk.conds = S.mk.conds.filter((_, i) => i !== Number(del.dataset.del)); applyFilters(); }
  });
  $("#mlist").addEventListener("click", e => {
    const c = e.target.closest("[data-i]"); if (!c || !S.mk.rows) return;
    const r = S.mk.rows[Number(c.dataset.i)]; if (r) openDetail(r.it.key, r.l.id);
  });

  $("#home").addEventListener("click", e => {
    const h = src.home; if (!h) { if (e.target.closest('[data-act="home-retry"]')) loadHome(true); return; }
    const deal = e.target.closest("[data-deal]");
    if (deal) { const x = h.deals.top[Number(deal.dataset.deal)]; if (x) openDetail(x.item, x.id); return; }
    const tr = e.target.closest("[data-trend]");
    if (tr) {
      const x = homeLists(h)[Number(tr.dataset.trend)]; if (!x) return;
      const k = splitTrendKey(x.key);
      openDetail(k.item, null, { tab: "trend", trendGrade: k.grade });
      return;
    }
    const hl = e.target.closest("[data-hl]");
    if (hl) { S.home.list = hl.dataset.hl; renderHome(); return; }
    if (e.target.closest('[data-act="all-deals"]')) showAllDeals();
  });

  $("#detail").addEventListener("input", e => {
    if (S.gd && e.target.id === "g-qty") {
      S.gd.qty = e.target.value;
      const { st, ask } = goodsSummary(S.gd);
      if (st && st.median) $("#g-qsum").innerHTML = qtySumHtml(goodsSell(st, ask), S.gd.qty);
    }
  });
  $("#detail").addEventListener("change", e => {
    const d = S.detail;
    if (d && e.target.id === "sell-opt") { d.sellId = e.target.value; renderDetailBody(); }
  });
  $("#detail").addEventListener("click", e => {
    if (S.gd) return goodsDetailClick(e);
    const d = S.detail; if (!d) return;
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "back") return closeDetail();
    if (act === "reload") { d.listings = null; renderDetailBody(); return loadDetail(); }
    if (act === "watch" && d.item) return addWatch(d.item, d.listings && d.listings[0] ? d.listings[0].price : null);
    const seg = e.target.closest("[data-seg]");
    if (seg) { d.tab = seg.dataset.seg; renderDetailSeg(); renderDetailBody(); return; }
    const gf = e.target.closest("[data-gf]");
    if (gf) { d.gradeFilter = gf.dataset.gf; renderDetailBody(); return; }
    const tg = e.target.closest("[data-tg]");
    if (tg) { d.tr.grade = Number(tg.dataset.tg); renderDetailBody(); return; }
    const trr = e.target.closest("[data-tr]");
    if (trr) { d.tr.range = Number(trr.dataset.tr); renderDetailBody(); return; }
    const tm = e.target.closest("[data-tm]");
    if (tm) { d.tr.metric = tm.dataset.tm; renderDetailBody(); return; }
    const lg = e.target.closest("[data-lg]");
    if (lg) { d.lgroup = lg.dataset.lg; renderDetailBody(); return; }
    const lr = e.target.closest("[data-lrow]");
    if (lr) { d.sellId = lr.dataset.lrow; d.tab = "sell"; renderDetailSeg(); renderDetailBody(); $("#detail").scrollTop = 0; return; }
    const row = e.target.closest("[data-row]");
    if (row) { const l = d.listings.find(x => x.id === row.dataset.row); if (l) showTip(l); }
  });

  // 道具分頁
  fillSelect($("#g-sort"), GOODS_SORTS, S.goods.sort);
  $("#gq").value = S.goods.q;
  const goodsSearch = () => { S.goods.q = $("#gq").value.trim(); S.goods.shown = 40; saveGoods(); renderGoods(); };
  $("#gq").addEventListener("input", () => { clearTimeout(goodsSearch.t); goodsSearch.t = setTimeout(goodsSearch, 250); });
  $("#gq").addEventListener("keydown", e => { if (e.key === "Enter") { e.target.blur(); goodsSearch(); } });
  $("#g-sort").addEventListener("change", e => { S.goods.sort = e.target.value; saveGoods(); renderGoods(); });
  $("#g-kind").addEventListener("click", e => {
    const b = e.target.closest("[data-gk]"); if (!b) return;
    S.goods.kind = b.dataset.gk; S.goods.shown = 40; saveGoods(); renderGoods(); window.scrollTo(0, 0);
  });
  $("#g-sub").addEventListener("click", e => {
    const b = e.target.closest("[data-gs]"); if (!b) return;
    if (S.goods.kind === "scroll") S.goods.rate = b.dataset.gs; else S.goods.lv = b.dataset.gs;
    S.goods.shown = 40; saveGoods(); renderGoods();
  });
  $("#glist").addEventListener("click", e => {
    if (e.target.closest('[data-act="goods-retry"]')) return loadGoods(true);
    const r = e.target.closest("[data-g]");
    if (r && S.goods.rows) { const g = S.goods.rows[Number(r.dataset.g)]; if (g) openGoods(g); }
  });
  $("#gmore").addEventListener("click", () => { S.goods.shown += 40; renderGoods(); });
  // 楓幣匯率
  $("#rate").addEventListener("click", e => {
    const rc = e.target.closest("[data-rc]"); if (rc) { S.rate.chart = rc.dataset.rc; renderRate(); return; }
    const rr = e.target.closest("[data-rr]"); if (rr) { S.rate.range = Number(rr.dataset.rr); renderRate(); }
  });
  $("#rate").addEventListener("input", e => {
    const m = src.rate && rateModel(src.rate); if (!m) return;
    if (e.target.id === "rc-yi") { S.rate.yi = e.target.value; $("#rc-yi-out").textContent = calcYi(S.rate.yi, m); }
    if (e.target.id === "rc-twd") { S.rate.twd = e.target.value; $("#rc-twd-out").textContent = calcTwd(S.rate.twd, m); }
  });

  $("#intervals").innerHTML = [1, 2, 3, 5, 10].map(m => `<button class="chip" data-min="${m}">${m === 1 ? "1 分鐘（即時）" : `${m} 分鐘`}</button>`).join("");
  $("#intervals").addEventListener("click", e => {
    const c = e.target.closest("[data-min]"); if (!c) return;
    S.set.interval = Number(c.dataset.min); saveSet(); renderSettings(); scheduleNext(); tickSubline();
  });
  $("#vib").onclick = () => { S.set.vibrate = !S.set.vibrate; saveSet(); renderSettings(); };
  $("#automk").onclick = () => { S.set.autoMarket = !S.set.autoMarket; saveSet(); renderSettings(); };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && (S.due || (S.nextAt && Date.now() >= S.nextAt))) { S.due = false; refreshAll(); }
  });
  window.addEventListener("resize", () => {
    if (S.detail && S.detail.tab === "trend") renderDetailBody();
    else if (S.gd && S.gd.tab === "trend") renderGoodsBody();
    else if (!S.detail && !S.gd && S.tab === "home") { if (src.home) renderHome(); if (src.rate) renderRate(); }
  });
  setInterval(tickSubline, 1000);
}

function init() {
  bind();
  renderWatch(); renderAlert(); renderLog(); showTab("watch");
  refreshAll();
}

window.App = { S, src, official, showTab, openDetail, closeDetail, openGoods, loadGoods, loadRate, loadMarket, loadHome, applyFilters, refreshAll, addWatch, watchMenu, showTip, renderDetailBody };
document.addEventListener("DOMContentLoaded", init);
