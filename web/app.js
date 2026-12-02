// ───────── 交易所看盤（手機版）介面 ─────────
// 這個頁面由 App 以 https://rebirth-maple.com/app/ 為網址載入，所以可以直接讀網站自己的 API。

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
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 21v-5h-5"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>',
};

// ───────── API（同網域直接讀，所有請求排隊、間隔 REQUEST_GAP） ─────────
class ApiError extends Error {}
class Api {
  constructor() { this.chain = Promise.resolve(); this.last = 0; }
  queue(fn) {
    const p = this.chain.then(async () => {
      const wait = REQUEST_GAP - (Date.now() - this.last);
      if (wait > 0) await sleep(wait);
      try { return await fn(); } finally { this.last = Date.now(); }
    });
    this.chain = p.catch(() => {});
    return p;
  }
  async raw(path) {
    let r;
    try { r = await fetch(path, { headers: { Accept: "application/json, text/plain, */*" }, cache: "no-store" }); }
    catch (e) { throw new ApiError("連不上網路，請檢查手機連線"); }
    if (r.status === 403 || r.status === 503) throw new ApiError(`網站暫時擋住了（HTTP ${r.status}），晚點再試`);
    if (r.status === 429) throw new ApiError("刷新太頻繁了，請把刷新間隔調長");
    if (!r.ok) throw new ApiError(`網站回應錯誤（HTTP ${r.status}）`);
    try { return await r.json(); } catch (e) { throw new ApiError("網站回傳的格式看不懂，可能改版了"); }
  }
  get(path, params) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params || {})) if (v !== null && v !== undefined && v !== "") q.append(k, v);
    const url = path + (q.toString() ? "?" + q : "");
    return this.queue(async () => {
      const j = await this.raw(url);
      if (j.code !== "SUCCESS") throw new ApiError(`網站回傳錯誤：${j.message}`);
      return j.data || {};
    });
  }
  status() { return this.get("/api/marketplace/status"); }
  grouped({ itemName, category, cursor, size = 50 } = {}) {
    return this.get("/api/marketplace/items/grouped", { itemCategory: category, itemName, cursor, size });
  }
  groupOptions(code, main, sub, size = 50) {
    return this.get("/api/marketplace/items/grouped/options", { itemCode: code, itemMainType: main, itemSubType: sub, size });
  }
  listings(code, main, sub, size = 20) {
    return this.get("/api/marketplace/items/itemOption",
      { itemCode: code, itemMainType: main, itemSubType: sub, status: "LISTED", sort: "PRICE_ASC", size });
  }
  timeseries(code, main, sub, days = 7) {
    return this.get("/api/marketplace/items/stats/timeseries", { itemCode: code, itemMainType: main, itemSubType: sub, days });
  }
  nameLocale() { return this.queue(() => this.raw("/gameinfo/name-locale.json")); }
}

const api = new Api(), names = new Names();
const S = {
  watch: store.get("mmv.watch", []),   // [{code, main, sub, ko, zh, target, last}]
  set: Object.assign({ interval: 5, vibrate: true }, store.get("mmv.settings", {})),
  log: store.get("mmv.log", []),
  rt: {},                              // 執行期狀態：上架數、賣家、變動、提醒過的價格…
  tab: "watch", nextAt: 0, refreshing: false, timer: null, due: false, alertMsg: "",
  search: { cat: "", cursor: null, mode: "browse", items: [], note: "讀取中…", busy: false, token: 0 },
  detail: null, sheet: null, localeAt: 0, localeErr: "",
};
const saveWatch = () => store.set("mmv.watch", S.watch);
const saveSet = () => store.set("mmv.settings", S.set);
const findWatch = code => S.watch.find(w => w.code === code);

function toast(text) {
  const t = $("#toast");
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2200);
}

// ───────── 分頁 ─────────
function showTab(tab) {
  S.tab = tab;
  for (const v of ["watch", "search", "settings"]) $(`#view-${v}`).hidden = v !== tab;
  document.querySelectorAll(".tabbar button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  window.scrollTo(0, 0);
  if (tab === "search" && !S.search.items.length && !S.search.busy) runSearch();
  if (tab === "settings") renderSettings();
}

// ───────── 交易所狀態 ─────────
function setMarket(data, err) {
  const dot = $("#mdot"), txt = $("#mtext");
  if (err) { dot.className = "dot bad"; txt.textContent = "連不上交易所"; return; }
  if (data && data.closed) {
    const ro = data.reopenAt;
    const when = /^\d+$/.test(String(ro || "")) ? fmtTs(ro) : (ro || "未定");
    dot.className = "dot bad"; txt.textContent = `維護中，預計 ${when} 開放`;
  } else { dot.className = "dot ok"; txt.textContent = "交易所營業中"; }
}

// ───────── 關注清單 ─────────
function cardHtml(w) {
  const rt = S.rt[w.code] || {};
  const hit = w.last != null && w.target && w.last <= w.target;
  const none = w.last == null && rt.checked;
  const price = w.last != null ? fmtPrice(w.last) : (rt.checked ? "目前沒人賣" : "讀取中…");
  const meta = [];
  if (w.target) meta.push(`目標 <b class="num">${fmtPrice(w.target)}</b>`);
  if (rt.count != null) meta.push(`上架 <b class="num">${fmtPrice(rt.count)}${rt.more ? "+" : ""}</b>`);
  if (rt.seller) meta.push(`最便宜那筆：${esc(rt.seller)} ×${esc(rt.qty)}`);
  if (rt.err) meta.push(`<span style="color:var(--bad)">${esc(rt.err)}</span>`);
  return `<article class="card wcard${hit ? " hit" : ""}${none ? " none-sell" : ""}" data-code="${esc(w.code)}" tabindex="0">
    <div class="wtop"><h3>${esc(w.zh || w.ko)}</h3>${hit ? '<span class="tag hit">達標</span>' : ""}
      <button class="more" data-act="more" aria-label="更多動作">${ICON.more}</button></div>
    <div class="wprice"><span class="big num">${price}</span>${w.last >= 10000 ? `<span class="short">${fmtShort(w.last)}</span>` : ""}${rt.change ? `<span class="chg ${rt.dir}">${esc(rt.change)}</span>` : ""}</div>
    ${meta.length ? `<div class="wmeta">${meta.map(m => `<span>${m}</span>`).join("")}</div>` : ""}
    ${rt.stats ? `<div class="wstats">${esc(rt.stats)}</div>` : ""}
  </article>`;
}

function renderWatch() {
  const badge = $("#badge");
  badge.hidden = !S.watch.length; badge.textContent = S.watch.length;
  $("#watch-list").innerHTML = S.watch.length ? S.watch.map(cardHtml).join("")
    : `<div class="empty card"><strong>還沒有關注的物品</strong>到「搜尋」找到想買的東西，點進去按「加入關注」，這裡就會幫你盯著最低價。</div>`;
}

function renderAlert() {
  $("#alert").hidden = !S.alertMsg;
  $("#alert-text").textContent = S.alertMsg;
}

function renderLog() {
  $("#log-wrap").hidden = !S.log.length;
  $("#log").innerHTML = S.log.map(l => {
    const d = new Date(l.t);
    return `<li><time>${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}</time>${esc(l.msg)}</li>`;
  }).join("");
}

function tickSubline() {
  if (S.tab !== "watch") return;
  if (S.refreshing) { $("#next").textContent = "刷新中…"; return; }
  const left = Math.max(0, Math.round((S.nextAt - Date.now()) / 1000));
  $("#next").textContent = S.nextAt ? `下次刷新 ${Math.floor(left / 60)}:${pad2(left % 60)}` : "";
  $("#every").textContent = `每 ${S.set.interval} 分鐘自動刷新`;
}

function setRefreshing(on) {
  S.refreshing = on;
  $("#btn-refresh").classList.toggle("spin", on);
  tickSubline();
}

function scheduleNext() {
  clearTimeout(S.timer);
  const mins = Math.max(MIN_INTERVAL, Number(S.set.interval) || 5);
  S.nextAt = Date.now() + mins * 60000;
  S.timer = setTimeout(() => {
    if (document.visibilityState === "visible") refreshAll(); else S.due = true;
  }, mins * 60000);
}

async function refreshAll() {
  if (S.refreshing) return;
  setRefreshing(true);
  try {
    try { setMarket(await api.status()); } catch (e) { setMarket(null, e.message); }
    for (const w of [...S.watch]) {
      const rt = S.rt[w.code] || (S.rt[w.code] = {});
      try {
        const lst = await api.listings(w.code, w.main, w.sub, 5);
        const cheapest = (lst.items || [])[0] || null;
        let count = null, more = false;
        try {
          const g = await api.groupOptions(w.code, w.main, w.sub, 50);
          count = (g.items || []).reduce((s, i) => s + (Number(i.onSaleCount) || 0), 0);
          more = !!g.hasNext;
        } catch (e) { /* 上架數拿不到不影響最低價 */ }
        applyResult(w, cheapest, count, more);
        rt.err = "";
      } catch (e) { rt.err = e.message; }
      renderWatch();
    }
    saveWatch();
  } finally {
    setRefreshing(false);
    scheduleNext();
  }
}

function applyResult(w, cheapest, count, more) {
  const rt = S.rt[w.code] || (S.rt[w.code] = {});
  rt.checked = true; rt.count = count; rt.more = more;
  const nw = cheapest && cheapest.price != null ? Math.trunc(Number(cheapest.price)) : null;
  const old = w.last;
  if (nw != null && old != null && nw !== old) {
    const d = nw - old;
    rt.change = `${d > 0 ? "▲" : "▼"} ${Math.abs(d).toLocaleString("en-US")}`;
    rt.dir = d > 0 ? "up" : "down";
  } else if (nw != null && old != null) { rt.change = "持平"; rt.dir = "flat"; }
  else rt.change = "";
  rt.qty = cheapest ? (cheapest.quantity ?? "") : "";
  rt.seller = cheapest ? (cheapest.sellerName || "") : "";
  rt.stats = cheapest ? optionSummary(cheapest.extra) : "";
  w.last = nw;
  checkAlert(w);
}

function checkAlert(w) {
  const rt = S.rt[w.code] || (S.rt[w.code] = {});
  const p = w.last, t = w.target;
  if (p == null || !t || p > t) { delete rt.alerted; return; }
  if (rt.alerted != null && p >= rt.alerted) return;   // 同一個價位只提醒一次
  rt.alerted = p;
  const msg = `${w.zh} 最低 ${withShort(p)}，已經低於目標 ${fmtPrice(t)}`
    + (rt.seller ? `（${rt.seller} ×${rt.qty}）` : "") + (rt.stats ? `｜${rt.stats}` : "");
  S.alertMsg = msg; renderAlert();
  S.log.unshift({ t: Date.now(), msg }); S.log = S.log.slice(0, 30);
  store.set("mmv.log", S.log); renderLog();
  if (S.set.vibrate && navigator.vibrate) { try { navigator.vibrate([180, 80, 180]); } catch (e) { /* 不支援就算了 */ } }
}

function watchMenu(code) {
  const w = findWatch(code);
  if (!w) return;
  openSheet(`<h3>${esc(w.zh)}</h3><div class="menu">
    <button data-m="detail">看明細</button><button data-m="target">設定目標價</button>
    <button data-m="remove" class="danger">從關注清單移除</button></div>`, {
    onMount(sh) {
      sh.addEventListener("click", e => {
        const m = e.target.closest("[data-m]")?.dataset.m;
        if (m === "detail") { closeSheet(); openDetail({ itemCode: w.code, itemMainType: w.main, itemSubType: w.sub, itemName: w.ko }); }
        if (m === "target") editTarget(w);
        if (m === "remove") confirmRemove(w);
      });
    },
  });
}

function confirmRemove(w) {
  openSheet(`<h3>把「${esc(w.zh)}」移出關注清單？</h3><p class="note">之後想再看，可以從搜尋重新加入。</p>
    <div class="actions"><button class="btn" data-a="no">取消</button><button class="btn primary" data-a="yes">移除</button></div>`, {
    onMount(sh) {
      sh.querySelector('[data-a="no"]').onclick = closeSheet;
      sh.querySelector('[data-a="yes"]').onclick = () => {
        S.watch = S.watch.filter(x => x.code !== w.code); delete S.rt[w.code];
        saveWatch(); renderWatch(); closeSheet(); toast("已移出關注清單");
      };
    },
  });
}

function askPrice(name, current, initial, onOk) {
  openSheet(`<h3>${esc(name)} 的目標價</h3>
    <p class="note">${current != null ? `目前最低 ${esc(withShort(current))}\n` : ""}最低價跌到這個價格以下就提醒你。留空＝只看不提醒。</p>
    <div class="field"><input id="pin" inputmode="decimal" autocomplete="off" placeholder="例如 123456、5000萬、2.5億" value="${esc(initial || "")}"></div>
    <div class="quick"><button class="chip" data-add="萬">加「萬」</button><button class="chip" data-add="億">加「億」</button><button class="chip" data-clear="1">清除</button></div>
    <div class="err" id="perr"></div>
    <div class="actions"><button class="btn" data-a="no">取消</button><button class="btn primary" data-a="ok">確定</button></div>`, {
    onMount(sh) {
      const inp = sh.querySelector("#pin"), err = sh.querySelector("#perr");
      const ok = () => {
        let v;
        try { v = parsePrice(inp.value); } catch (e) { err.textContent = "看不懂這個金額，請打像 123456、5000萬、2.5億 這樣"; return; }
        closeSheet(); onOk(v);
      };
      sh.querySelector('[data-a="no"]').onclick = closeSheet;
      sh.querySelector('[data-a="ok"]').onclick = ok;
      inp.addEventListener("keydown", e => { if (e.key === "Enter") ok(); });
      sh.querySelectorAll("[data-add]").forEach(b => b.onclick = () => { inp.value += b.dataset.add; inp.focus(); });
      sh.querySelector("[data-clear]").onclick = () => { inp.value = ""; err.textContent = ""; inp.focus(); };
      setTimeout(() => inp.focus(), 60);
    },
  });
}

function editTarget(w) {
  askPrice(w.zh, w.last, w.target ? fmtPrice(w.target) : "", v => {
    w.target = v;
    if (S.rt[w.code]) delete S.rt[w.code].alerted;
    saveWatch(); renderWatch(); checkAlert(w);
    toast(v ? `目標價設為 ${fmtPrice(v)}` : "已取消提醒");
  });
}

function addWatch(item) {
  const code = item.itemCode;
  if (!code) return;
  const existing = findWatch(code);
  if (existing) { editTarget(existing); return; }
  const zh = names.zh(item.itemName);
  askPrice(zh, item.minPrice ?? null, "", v => {
    S.watch.push({ code, main: item.itemMainType, sub: item.itemSubType, ko: item.itemName, zh, target: v, last: null });
    saveWatch(); renderWatch(); toast("已加入關注清單");
    if (S.detail) renderDetailHead();
    refreshAll();
  });
}

// ───────── 搜尋／瀏覽 ─────────
function rowHtml(it) {
  const chips = [typeLabel(it.itemMainType, it.itemSubType), reqLabel(it.itemRequirement)].filter(Boolean);
  return `<button class="row" data-code="${esc(it.itemCode)}">
    <div class="rmain"><div class="rname">${esc(names.zh(it.itemName))}</div>
      <div class="rsub">${chips.map(c => `<span class="mini">${esc(c)}</span>`).join("")}</div></div>
    <div class="rside"><div class="num">${fmtPrice(it.minPrice)}</div><div class="rcount">上架 ${fmtPrice(it.onSaleCount)}</div></div>
  </button>`;
}

function renderSearch() {
  const s = S.search;
  $("#snote").textContent = s.note;
  $("#results").hidden = !s.items.length;
  $("#results").innerHTML = s.items.map(rowHtml).join("");
  $("#more").hidden = !(s.mode === "browse" && s.cursor);
  $("#more").disabled = s.busy;
  document.querySelectorAll("#cats .chip").forEach(c => c.classList.toggle("on", c.dataset.cat === s.cat));
}

async function runSearch(append = false) {
  const s = S.search, text = $("#q").value.trim();
  if (append && s.busy) return;
  const token = ++s.token;            // 新的搜尋蓋掉還沒回來的舊搜尋
  const stale = () => token !== s.token;
  s.busy = true;
  try {
    if (!text) {
      s.mode = "browse";
      if (!append) { s.cursor = null; s.note = "讀取最新上架…"; renderSearch(); }
      const data = await api.grouped({ category: s.cat || null, cursor: append ? s.cursor : null, size: 50 });
      if (stale()) return;
      const items = data.items || [];
      s.items = append ? [...s.items, ...items.filter(i => !s.items.some(x => x.itemCode === i.itemCode))] : items;
      s.cursor = data.hasNext ? data.nextCursor : null;
      const label = CATEGORIES.find(c => c[1] === s.cat)?.[0] || "全部";
      s.note = `最新上架（${label}）`;
    } else {
      s.mode = "search";
      if (!names.ready && !HANGUL.test(text)) {
        s.note = "中文對照表還在下載，等一下再搜尋，或先用韓文名稱";
      } else {
        s.note = "搜尋中…"; renderSearch();
        const [items, note] = await searchItems(api, names, text, s.cat || null);
        if (stale()) return;
        s.items = items; s.note = note;
      }
    }
  } catch (e) { if (!stale()) s.note = `讀取失敗：${e.message}`; }
  finally { if (!stale()) { s.busy = false; renderSearch(); } }
}

// ───────── 明細頁 ─────────
function openDetail(item) {
  const equip = EQUIP_MAINS.has(String(item.itemMainType || "").toUpperCase());
  S.detail = { item, equip, tab: "list", rows: null, groups: null, points: null, err: "", zh: names.zh(item.itemName) };
  const d = S.detail, page = $("#detail");
  page.innerHTML = `<div class="page-bar">
      <button class="icon-btn" data-act="back" aria-label="返回">${ICON.back}</button>
      <h2>${esc(d.zh)}</h2>
      <button class="icon-btn" data-act="reload" aria-label="重新整理">${ICON.refresh}</button></div>
    <div class="d-head" id="d-head"></div>
    <div class="seg" id="d-seg"></div>
    <div class="d-body" id="d-body"><div class="loading">讀取中…</div></div>`;
  page.hidden = false; page.scrollTop = 0;
  renderDetailHead(); renderDetailSeg(); loadDetail();
}

function closeDetail() { S.detail = null; $("#detail").hidden = true; $("#detail").innerHTML = ""; renderWatch(); }

function renderDetailHead() {
  const d = S.detail;
  if (!d) return;
  const it = d.item, chips = [typeLabel(it.itemMainType, it.itemSubType), reqLabel(it.itemRequirement)].filter(Boolean);
  const meds = (d.points || []).map(p => p.medianPrice).filter(v => v != null);
  let count = it.onSaleCount;
  if (d.groups && !d.groups.hasNext) count = (d.groups.items || []).reduce((s, g) => s + (Number(g.onSaleCount) || 0), 0);
  const low = d.rows ? (d.rows.length ? fmtPrice(d.rows[0].price) : "沒人賣") : "—";
  const watched = findWatch(it.itemCode);
  $("#d-head").innerHTML = `<div class="d-chips">${chips.map(c => `<span class="mini">${esc(c)}</span>`).join("")}<span class="ko">${esc(it.itemName)}</span></div>
    <div class="kpis">
      <div class="kpi"><div class="v num">${low}</div><div class="c">目前最低價</div></div>
      <div class="kpi"><div class="v num">${count != null ? fmtPrice(count) : "—"}</div><div class="c">上架數</div></div>
      <div class="kpi"><div class="v num">${meds.length ? fmtPrice(meds[meds.length - 1]) : "—"}</div><div class="c">最新中位價</div></div>
    </div>
    <button class="btn ${watched ? "" : "primary"} block" data-act="watch">${watched ? `已關注，目標價 ${watched.target ? fmtPrice(watched.target) : "未設定"}（點這裡修改）` : "加入關注"}</button>`;
}

function renderDetailSeg() {
  const d = S.detail;
  const tabs = [["list", "最便宜的掛單"], ...(d.equip ? [["groups", "依素質分組比價"]] : []), ["chart", "近 7 天走勢"]];
  $("#d-seg").innerHTML = tabs.map(([k, t]) => `<button data-seg="${k}" class="${d.tab === k ? "on" : ""}">${t}</button>`).join("");
}

async function loadDetail() {
  const d = S.detail;
  if (!d) return;
  const { itemCode: c, itemMainType: m, itemSubType: s } = d.item;
  d.err = "";
  try {
    const [lst, ts, groups] = await Promise.all([
      api.listings(c, m, s, d.equip ? 50 : 30),
      api.timeseries(c, m, s, 7).catch(() => ({})),
      api.groupOptions(c, m, s, 100).catch(() => null),
    ]);
    if (S.detail !== d) return;
    d.rows = lst.items || [];
    if (!d.equip && d.rows.some(r => r.extra)) d.equip = true;   // 類型判斷不到、但其實有素質
    d.groups = groups; d.points = ts.points || [];
  } catch (e) { if (S.detail === d) d.err = e.message; }
  if (S.detail === d) { renderDetailHead(); renderDetailSeg(); renderDetailBody(); }
}

function renderDetailBody() {
  const d = S.detail, body = $("#d-body");
  if (!d) return;
  if (d.err) { body.innerHTML = `<div class="empty card"><strong>讀取失敗</strong>${esc(d.err)}</div>`; return; }
  if (!d.rows) { body.innerHTML = `<div class="loading">讀取中…</div>`; return; }
  if (d.tab === "list") {
    if (!d.rows.length) { body.innerHTML = `<div class="empty card"><strong>目前沒有人在賣</strong>加入關注後，有人上架就會在清單裡看到。</div>`; return; }
    body.innerHTML = (d.equip ? `<p class="hint">點任一筆可以看完整素質。</p>` : "") + `<div class="card">${d.rows.map((r, i) => `
      <button class="lrow" data-row="${i}">
        <div class="ltop"><span class="lprice num">${fmtPrice(r.price)}</span>${r.price >= 10000 ? `<span class="short">${fmtShort(r.price)}</span>` : ""}
          <span class="lseller">${esc(r.sellerName || "")}${d.equip ? "" : ` ×${esc(r.quantity ?? "")}`}</span></div>
        <div class="lsub">上架 ${fmtTs(r.createdAt)}　到期 ${esc(r.expiresDate || "")}</div>
        ${d.equip && r.extra ? `<div class="lstats">${esc(optionSummary(r.extra))}</div>` : ""}
      </button>`).join("")}</div>`;
  } else if (d.tab === "groups") {
    const g = [...((d.groups && d.groups.items) || [])].sort((a, b) => (a.minPrice ?? Infinity) - (b.minPrice ?? Infinity));
    if (!g.length) { body.innerHTML = `<div class="empty card"><strong>沒有素質分組資料</strong></div>`; return; }
    body.innerHTML = `<p class="hint">同一件裝備依素質分開比價，點一組看完整素質${d.groups.hasNext ? "（只列前 100 種）" : ""}。</p><div class="card">${g.map((x, i) => `
      <button class="lrow" data-group="${i}">
        <div class="ltop"><span class="lprice num">${fmtPrice(x.minPrice)}</span><span class="short">起</span>
          <span class="lseller">上架 ${fmtPrice(x.onSaleCount)}</span></div>
        <div class="lstats">${esc(optionSummary(x.itemOption) || "（沒有素質資料）")}</div>
      </button>`).join("")}</div>`;
    d.sortedGroups = g;
  } else {
    const pts = (d.points || []).filter(p => p.medianPrice != null);
    body.innerHTML = `<div class="card chart-card"><h4>每天所有掛單的中位價${d.equip ? "（不分素質）" : ""}</h4>
      <p>用中位數而不是平均，才不會被亂掛的天價拉高。按住圖表左右滑可以看每天的數字。</p>
      <svg id="chart" height="210"></svg>
      <table class="days num"><thead><tr><th>日期</th><th>中位價</th><th>最低</th><th>掛單樣本</th></tr></thead><tbody>
      ${[...(d.points || [])].reverse().map(p => `<tr><td>${esc(String(p.bucketDate || "").slice(5).replace("-", "/"))}</td><td>${fmtPrice(p.medianPrice)}</td><td>${fmtPrice(p.minPrice)}</td><td>${fmtPrice(p.sampleCount)}</td></tr>`).join("")}
      </tbody></table></div>`;
    drawChart(pts);
  }
}

function tipHtml(name, opt, priceLine) {
  const d = decodeOption(opt);
  if (!d) return `<div class="tip"><div class="t-name">${esc(name)}</div><div class="t-meta">這筆沒有素質資料。</div>${priceLine || ""}</div>`;
  const meta = optionMeta(d);
  const stats = d.stats.map(([k, v]) => {
    const unit = PCT_UNIT.has(k) ? "%" : STAGE_UNIT.has(k) ? "等級" : "";
    return `<div><span>${esc(STAT_ZH[k] || k)} : </span><b>${esc(signed(v))}${unit}</b></div>`;
  }).join("");
  let pot = "";
  if (d.potLines.length) {
    const g = d.potGrade;
    pot = `<div class="t-pot"><h5 style="color:var(--g${g || 1})">◆ ${g ? esc(POT_GRADE_ZH[g] || "") : ""}潛能</h5>
      ${d.potLines.map(l => `<div>${esc(potentialLineText(l))}</div>`).join("")}</div>`;
  }
  return `<div class="tip"><div class="t-name">${esc(name)}</div>${meta.length ? `<div class="t-meta">${meta.map(esc).join("　")}</div>` : ""}
    <div class="t-stats">${stats}</div>${pot}${priceLine || ""}</div>`;
}

function showTip(opt, price, extra) {
  const d = S.detail;
  const priceLine = `<div class="t-price"><span>${esc(extra || "")}</span><span>單價 <b class="num">${fmtPrice(price)}</b></span></div>`;
  openSheet(tipHtml(d.zh, opt, priceLine), { dark: true });
}

function drawChart(pts) {
  const svg = $("#chart");
  if (!svg) return;
  const w = svg.clientWidth || 340, h = 210;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  if (!pts.length) { svg.innerHTML = `<text x="${w / 2}" y="${h / 2}" text-anchor="middle" fill="#5B6577" font-size="14">這個物品還沒有走勢資料</text>`; return; }
  const L = 54, R = 30, T = 22, B = 26;
  const vals = pts.map(p => p.medianPrice);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.1 || Math.max(1, hi * 0.05);
  let ticks = niceTicks(Math.max(0, lo - pad), hi + pad);
  if (ticks.length < 2) ticks = [Math.max(0, lo - pad), hi + pad];
  lo = ticks[0]; hi = ticks[ticks.length - 1];
  const n = pts.length;
  const X = i => L + (w - L - R) * (n > 1 ? i / (n - 1) : 0.5);
  const Y = v => T + (h - T - B) * (1 - (v - lo) / (hi - lo));
  const xy = pts.map((p, i) => [X(i), Y(p.medianPrice)]);
  let s = ticks.map(v => `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#E6EAF0"/>
    <text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#6E7787">${esc(fmtShort(Math.round(v)))}</text>`).join("");
  if (n > 1) {
    const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join("");
    s += `<path d="${line}L${xy[n - 1][0]},${h - B}L${xy[0][0]},${h - B}Z" fill="#FCE9DC"/>`;
    s += `<path d="${line}" fill="none" stroke="#E0661A" stroke-width="2" stroke-linejoin="round"/>`;
  }
  s += xy.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4" fill="#E0661A" stroke="#fff" stroke-width="2"/>
    <text x="${x}" y="${h - 8}" text-anchor="middle" font-size="11" fill="#6E7787">${esc(String(pts[i].bucketDate || "").slice(5).replace("-", "/"))}</text>`).join("");
  const [lx, ly] = xy[n - 1];
  s += `<text x="${lx}" y="${ly - 10}" text-anchor="end" font-size="12" font-weight="700" fill="#1E2533">${esc(fmtShort(vals[n - 1]))}</text><g id="hov"></g>`;
  svg.innerHTML = s;

  const hov = svg.querySelector("#hov");
  const show = ev => {
    const r = svg.getBoundingClientRect();
    const x = (ev.clientX - r.left) * (w / r.width);
    let i = 0;
    xy.forEach(([px], k) => { if (Math.abs(px - x) < Math.abs(xy[i][0] - x)) i = k; });
    const [px, py] = xy[i], p = pts[i];
    const lines = [String(p.bucketDate || ""), `中位價 ${fmtPrice(p.medianPrice)}`, `最低 ${fmtPrice(p.minPrice)}`];
    const bw = 136, bh = 62, bx = px + 12 + bw < w ? px + 12 : px - 12 - bw, by = Math.max(4, Math.min(py - bh / 2, h - B - bh));
    hov.innerHTML = `<line x1="${px}" x2="${px}" y1="${T - 8}" y2="${h - B}" stroke="#AEB7C4" stroke-dasharray="3 3"/>
      <circle cx="${px}" cy="${py}" r="7" fill="none" stroke="#E0661A" stroke-width="2"/>
      <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="#1A2238" stroke="#3C4A6E"/>
      ${lines.map((t, k) => `<text x="${bx + 10}" y="${by + 18 + k * 17}" font-size="12" fill="${k ? "#F2F4F8" : "#AEB8CC"}">${esc(t)}</text>`).join("")}`;
  };
  svg.onpointerdown = svg.onpointermove = show;
  svg.onpointerleave = () => { hov.innerHTML = ""; };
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
  const sw = $("#vib");
  sw.classList.toggle("on", !!S.set.vibrate); sw.setAttribute("aria-checked", S.set.vibrate ? "true" : "false");
  $("#locale-note").textContent = S.localeErr ? `下載失敗：${S.localeErr}`
    : names.ready ? `已載入 ${names.entries.length.toLocaleString("en-US")} 個物品名稱${S.localeAt ? `，${new Date(S.localeAt).toLocaleDateString("zh-TW")} 更新` : ""}。每天會自動更新一次。`
    : "下載中…";
  $("#ver").textContent = APP_VERSION;
}

async function loadNames(force) {
  const cached = store.get("mmv.locale", null);
  if (!force && cached && Array.isArray(cached.d) && Date.now() - cached.t < 86400000) {
    names.load(cached.d); S.localeAt = cached.t; return;
  }
  try {
    const compact = compactLocale(await api.nameLocale());
    names.load(compact); S.localeAt = Date.now(); S.localeErr = "";
    store.set("mmv.locale", { t: S.localeAt, d: compact });
  } catch (e) {
    if (cached && Array.isArray(cached.d)) { names.load(cached.d); S.localeAt = cached.t; }
    S.localeErr = e.message;
  }
}

// ───────── 返回鍵（由 App 呼叫） ─────────
window.appBack = function () {
  if (closeSheet()) return true;
  if (S.detail) { closeDetail(); return true; }
  if (S.tab !== "watch") { showTab("watch"); return true; }
  return false;
};

// ───────── 綁定事件與啟動 ─────────
function bind() {
  document.querySelector(".tabbar").addEventListener("click", e => {
    const b = e.target.closest("[data-tab]"); if (b) showTab(b.dataset.tab);
  });
  $("#btn-refresh").onclick = () => { if (S.detail) loadDetail(); else refreshAll(); };
  $("#alert-close").onclick = () => { S.alertMsg = ""; renderAlert(); };
  $("#watch-list").addEventListener("click", e => {
    const card = e.target.closest(".wcard"); if (!card) return;
    if (e.target.closest('[data-act="more"]')) { watchMenu(card.dataset.code); return; }
    const w = findWatch(card.dataset.code);
    if (w) openDetail({ itemCode: w.code, itemMainType: w.main, itemSubType: w.sub, itemName: w.ko });
  });
  $("#q").addEventListener("keydown", e => { if (e.key === "Enter") { e.target.blur(); runSearch(); } });
  $("#qgo").onclick = () => { $("#q").blur(); runSearch(); };
  $("#cats").innerHTML = CATEGORIES.map(([t, v]) => `<button class="chip" data-cat="${v}">${t}</button>`).join("");
  $("#cats").addEventListener("click", e => {
    const c = e.target.closest("[data-cat]"); if (!c) return;
    S.search.cat = c.dataset.cat; runSearch();
  });
  $("#more").onclick = () => runSearch(true);
  $("#results").addEventListener("click", e => {
    const r = e.target.closest("[data-code]"); if (!r) return;
    const it = S.search.items.find(x => x.itemCode === r.dataset.code); if (it) openDetail(it);
  });
  $("#detail").addEventListener("click", e => {
    const d = S.detail; if (!d) return;
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "back") return closeDetail();
    if (act === "reload") { d.rows = null; renderDetailBody(); return loadDetail(); }
    if (act === "watch") return addWatch(Object.assign({ minPrice: d.rows && d.rows[0] ? d.rows[0].price : null }, d.item));
    const seg = e.target.closest("[data-seg]");
    if (seg) { d.tab = seg.dataset.seg; renderDetailSeg(); renderDetailBody(); return; }
    const row = e.target.closest("[data-row]");
    if (row && d.equip) { const r = d.rows[Number(row.dataset.row)]; return showTip(r.extra, r.price, `${r.sellerName || ""} 賣`); }
    const grp = e.target.closest("[data-group]");
    if (grp) { const g = d.sortedGroups[Number(grp.dataset.group)]; return showTip(g.itemOption, g.minPrice, `這組上架 ${g.onSaleCount} 件，最低`); }
  });
  $("#intervals").innerHTML = [3, 5, 10, 15, 30].map(m => `<button class="chip" data-min="${m}">${m} 分鐘</button>`).join("");
  $("#intervals").addEventListener("click", e => {
    const c = e.target.closest("[data-min]"); if (!c) return;
    S.set.interval = Number(c.dataset.min); saveSet(); renderSettings(); scheduleNext(); tickSubline();
  });
  $("#vib").onclick = () => { S.set.vibrate = !S.set.vibrate; saveSet(); renderSettings(); };
  $("#relocale").onclick = async () => {
    $("#locale-note").textContent = "下載中…";
    await loadNames(true); renderSettings(); toast(S.localeErr ? "下載失敗" : "中文對照表已更新");
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && (S.due || (S.nextAt && Date.now() >= S.nextAt))) { S.due = false; refreshAll(); }
  });
  window.addEventListener("resize", () => { if (S.detail && S.detail.tab === "chart") renderDetailBody(); });
  setInterval(tickSubline, 1000);
}

function init() {
  bind();
  renderWatch(); renderAlert(); renderLog(); showTab("watch");
  refreshAll();
  loadNames().then(() => {
    renderWatch();
    if (S.tab === "search" || S.search.items.length) runSearch();
    if (S.tab === "settings") renderSettings();
  });
}

window.App = { S, showTab, openDetail, closeDetail, runSearch, refreshAll, addWatch, watchMenu, showTip, renderDetailBody, names, api };
document.addEventListener("DOMContentLoaded", init);
