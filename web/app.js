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
  market: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10h16l-1.5-5h-13z"/><path d="M5 10v9h14v-9"/><path d="M10 19v-5h4v5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 21v-5h-5"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>',
};
const img = (it, cls = "ico") => it && it.icon
  ? `<img class="${cls}" src="${esc(it.icon)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : `<span class="${cls}"></span>`;
const gtag = g => `<span class="gtag g${Number(g) || 0}">${esc(GRADE_ZH[g] ?? "")}</span>`;
const dealTag = d => d == null || d < 10 ? "" : `<span class="deal${d < 25 ? " mild" : ""}">便宜 ${d}%</span>`;

// ───────── 資料來源：先讀網站的即時來源，失敗改讀每小時更新的備份 ─────────
class SrcError extends Error {}
class Source {
  constructor() {
    this.chain = Promise.resolve(); this.last = 0;
    this.live = undefined; this.liveAt = 0; this.mode = "";
    this.market = null; this.marketAt = 0; this.marketP = null;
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
  async item(key) { return parseItemFile(await this.get(`item/${encodeURIComponent(key)}.json`), key); }
  modeText() { return this.mode === "live" ? "即時來源" : this.mode === "static" ? "每小時備份" : ""; }
}

const src = new Source();
const S = {
  watch: store.get("mmv2.watch", null),   // [{key, name, icon, target, minGrade, last}]
  set: Object.assign({ interval: 1, vibrate: true, autoMarket: true }, store.get("mmv.settings", {})),
  log: store.get("mmv.log", []),
  notice: store.get("mmv2.notice", ""),
  rt: {}, tab: "watch", nextAt: 0, refreshing: false, timer: null, due: false, alertMsg: "",
  mk: Object.assign({ q: "", job: "", cat: "", grade: "", sort: "price", hot: "watt", conds: [] }, store.get("mmv2.filters", {}),
    { shown: 40, rows: null, busy: false, err: "" }),
  detail: null, sheet: null,
};
if (!store.get("mmv3.fast", false)) { S.set.interval = 1; store.set("mmv.settings", S.set); store.set("mmv3.fast", true); }
const saveWatch = () => store.set("mmv2.watch", S.watch);
const saveSet = () => store.set("mmv.settings", S.set);
const saveFilters = () => { const { q, job, cat, grade, sort, hot, conds } = S.mk; store.set("mmv2.filters", { q, job, cat, grade, sort, hot, conds }); };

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
  for (const v of ["watch", "market", "settings"]) $(`#view-${v}`).hidden = v !== tab;
  document.querySelectorAll(".tabbar button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  window.scrollTo(0, 0);
  if (tab === "market" && !S.mk.rows && !S.mk.busy) loadMarket();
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
  if (rt.median) meta.push(`同等級行情 <b class="num">${fmtCompact(rt.median)}</b>`);
  if (rt.err) meta.push(`<span style="color:var(--bad)">${esc(rt.err)}</span>`);
  return `<article class="card wcard${hit ? " hit" : ""}${none ? " none-sell" : ""}" data-key="${esc(w.key)}" tabindex="0">
    <div class="whead">${img({ icon: w.icon })}<div style="flex:1;min-width:0">
      <div class="wtop"><h3>${esc(w.name)}</h3>${w.minGrade ? `<span class="gtag g${w.minGrade}">${esc(GRADE_ZH[w.minGrade])}以上</span>` : ""}
        ${hit ? '<span class="tag hit">達標</span>' : ""}<button class="more" data-act="more" aria-label="更多動作">${ICON.more}</button></div>
      <div class="wprice"><span class="big num">${price}</span>${w.last >= 10000 ? `<span class="short">${fmtShort(w.last)}</span>` : ""}${rt.change ? `<span class="chg ${rt.dir}">${esc(rt.change)}</span>` : ""}</div>
    </div></div>
    ${meta.length ? `<div class="wmeta">${meta.map(m => `<span>${m}</span>`).join("")}</div>` : ""}
    ${c ? `<div class="wline">${gtag(c.grade)}${c.lines && c.lines.length ? `<span>${esc(potentialText(c))}</span>` : ""}<span>${esc(c.seller || "")}</span>${dealTag(rt.deal)}</div>` : ""}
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
        applyResult(w, f.item, pool[0] || null, pool.length);
        rt.err = "";
      } catch (e) { rt.err = e.message; anyErr = e; }
      renderWatch();
    }
    saveWatch();
    setSourceStatus(anyErr && !src.mode ? anyErr : null);
    if (S.detail && S.detail.listings) loadDetail(true);   // 明細頁開著就順便更新（不清空畫面）
    if (S.tab === "market" && S.set.autoMarket && src.market && Date.now() - src.marketAt >= MARKET_TTL) loadMarket(true);
  } finally { setRefreshing(false); scheduleNext(); }
}

function applyResult(w, item, cheapest, count) {
  const rt = S.rt[w.key] || (S.rt[w.key] = {});
  rt.checked = true; rt.count = count; rt.cheapest = cheapest; rt.item = item;
  rt.deal = cheapest ? dealPct(cheapest, item) : null;
  const gs = cheapest ? gradeSales(item, cheapest.grade) : null;
  rt.median = gs ? gs.median : null;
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
      ${hot ? `<div class="lc-hot">重點 ${esc(hot)}</div>` : ""}
    </div>
    <div class="lc-side"><div class="lc-price num">${fmtCompact(l.price)}</div>${dealTag(r.deal)}</div>
  </button>`;
}

function renderConds() {
  const cs = S.mk.conds || [];
  $("#conds").innerHTML = cs.map((c, i) => `<span class="cond">${esc(condLabel(c))}<button data-del="${i}" aria-label="刪除這個條件">×</button></span>`).join("")
    + `<button class="add-cond" id="add-cond">＋ 潛能／素質條件</button>`;
}

// 新增條件的面板
function openCondSheet() {
  const st = { kind: "pot", stat: "int", type: "pct", value: "", cmp: "gte", lines: 1, err: "" };
  const chips = (opts, cur, attr, disabled = () => false) => opts.map(([v, t]) =>
    `<button class="chip${String(v) === String(cur) ? " on" : ""}" ${attr}="${v}"${disabled(v) ? " disabled" : ""}>${t}</button>`).join("");
  const draft = () => {
    const c = { kind: st.kind, stat: st.stat };
    if (st.kind === "base") c.value = Number(st.value) || 0;
    else Object.assign(c, { type: PCT_ONLY.has(st.stat) ? "pct" : st.type, value: st.value === "" ? null : Number(st.value), cmp: st.cmp, lines: st.lines });
    return c;
  };
  const body = () => {
    const pot = st.kind === "pot", pctOnly = PCT_ONLY.has(st.stat);
    return `<h3>新增條件</h3>
      <div class="pick">${chips([["pot", "潛能"], ["base", "素質"]], st.kind, "data-k")}</div>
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
    <div><b class="num">${sm.cheap}</b><span>便宜 25% 以上</span></div>`;
  $("#mlist").innerHTML = mk.rows.length
    ? mk.rows.slice(0, mk.shown).map(lcardHtml).join("")
    : `<div class="empty card"><strong>沒有符合的掛單</strong>換個關鍵字，或把篩選條件放寬一點${(mk.conds || []).length ? "（可以點條件旁邊的 × 刪掉）" : ""}。</div>`;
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

// ───────── 明細頁 ─────────
function openDetail(key, focusId) {
  const seed = (src.market && src.market.items[key]) || null;
  S.detail = { key, item: seed, listings: null, sold: [], tab: "list", gradeFilter: "", trendGrade: null, err: "", focusId };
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
  const it = d.item, ls = d.listings || [];
  $("#detail .page-bar h2").textContent = it.name;
  const chips = [slotLabel(it), it.level ? `Lv${it.level}` : "", jobsLabel(it), it.upgradeSlots ? `可上卷 ${it.upgradeSlots} 次` : ""].filter(Boolean);
  const w = findWatch(it.key);
  $("#d-head").innerHTML = `<div class="d-top">${img(it, "ico big")}<div class="d-chips">
      ${chips.map(c => `<span class="mini">${esc(c)}</span>`).join("")}<span class="ko">${esc(it.nameEn || it.nameKo || "")}</span></div></div>
    <div class="kpis">
      <div class="kpi"><div class="v num">${d.listings ? (ls.length ? fmtCompact(ls[0].price) : "沒人賣") : "—"}</div><div class="c">目前最低</div></div>
      <div class="kpi"><div class="v num">${d.listings ? ls.length : "—"}</div><div class="c">在售</div></div>
      <div class="kpi"><div class="v num">${totalSold(it).toLocaleString("en-US")}</div><div class="c">近 30 天成交</div></div>
    </div>
    <button class="btn ${w ? "" : "primary"} block" data-act="watch">${w ? `已關注｜目標 ${w.target ? fmtCompact(w.target) : "未設定"}${w.minGrade ? `｜${GRADE_ZH[w.minGrade]}以上` : ""}（點這裡修改）` : "加入關注"}</button>`;
}

function renderDetailSeg() {
  const d = S.detail;
  $("#d-seg").innerHTML = [["list", "在售掛單"], ["grades", "潛能行情"], ["trend", "成交走勢"]]
    .map(([k, t]) => `<button data-seg="${k}" class="${d.tab === k ? "on" : ""}">${t}</button>`).join("");
}

async function loadDetail(quiet) {
  const d = S.detail;
  if (!d) return;
  d.err = "";
  const keepScroll = quiet ? $("#detail").scrollTop : 0;
  try {
    const f = await src.item(d.key);
    if (S.detail !== d) return;
    d.item = f.item || d.item; d.listings = f.listings; d.sold = f.sold;
    if (!d.item) throw new SrcError("找不到這件裝備的資料");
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
  const it = d.item;
  if (d.tab === "list") {
    const present = [3, 2, 1, 0].filter(g => d.listings.some(l => l.grade === g));
    const ls = d.listings.filter(l => d.gradeFilter === "" || String(l.grade) === String(d.gradeFilter));
    body.innerHTML = gradeChips(d.gradeFilter, [["", `全部 ${d.listings.length}`], ...present.map(g => [g, `${GRADE_ZH[g]} ${d.listings.filter(l => l.grade === g).length}`])], "data-gf")
      + (ls.length ? `<div class="card">${ls.map(l => {
        const hot = hotLabel(l, S.mk.hot);
        return `<button class="lrow" data-row="${esc(l.id)}">
          <div class="ltop"><span class="lprice num">${fmtCompact(l.price)}</span>${gtag(l.grade)}${dealTag(dealPct(l, it))}<span class="lseller">${esc(l.seller || "")}</span></div>
          ${l.lines && l.lines.length ? `<div class="lstats">${potentialHtml(l)}</div>` : ""}
          <div class="lmeta">${hot ? `<span>${esc(hot)}</span>` : ""}<span>${esc(upgradeText(l))}</span><span>上架 ${fmtTime(l.listedAt)}</span></div>
        </button>`;
      }).join("")}</div>` : `<div class="empty card"><strong>目前沒有人在賣</strong>加入關注後，有人上架就會在清單裡看到。</div>`);
  } else if (d.tab === "grades") {
    const rows = gradeTable(it, d.listings);
    body.innerHTML = `<p class="hint">近 30 天的成交，依潛能等級分開算。綠色＝目前最低掛價比成交中位便宜 25% 以上。</p>
      <div class="card" style="overflow:hidden"><table class="gt num"><thead><tr><th>潛能</th><th>成交中位</th><th>成交</th><th>最低掛價</th></tr></thead><tbody>
      ${rows.map(r => {
        const cheap = r.low != null && r.median && r.low <= r.median * 0.75;
        return `<tr><td>${gtag(r.grade)}</td>
          <td>${r.median ? fmtCompact(r.median) : "—"}${r.p25 ? `<small>${fmtCompact(r.p25)}–${fmtCompact(r.p75)}</small>` : ""}</td>
          <td>${r.sold} 筆</td>
          <td class="${cheap ? "low-deal" : ""}">${r.low != null ? fmtCompact(r.low) : "—"}<small>在售 ${r.onSale}</small></td></tr>`;
      }).join("")}</tbody></table></div>
      ${d.sold && d.sold.length ? `<div class="section-title">最近成交</div><div class="card">${d.sold.slice(0, 20).map(s => `
        <div class="lrow"><div class="ltop"><span class="lprice num">${fmtCompact(s.price)}</span>${gtag(s.grade)}
        <span class="lseller">${esc(pctText(s.pct))}</span></div></div>`).join("")}</div>` : ""}`;
  } else {
    const grades = [3, 2, 1, 0].filter(g => dailySeries(it, g).length);
    if (d.trendGrade == null || !grades.includes(d.trendGrade)) d.trendGrade = grades[0] ?? null;
    const series = d.trendGrade == null ? [] : dailySeries(it, d.trendGrade);
    body.innerHTML = (grades.length ? gradeChips(d.trendGrade, grades.map(g => [g, GRADE_ZH[g]]), "data-tg") : "")
      + `<div class="card chart-card"><h4>${d.trendGrade != null ? `${GRADE_ZH[d.trendGrade]}　` : ""}每天成交中位價</h4>
      <p>近 30 天有成交的日子。按住圖表左右滑可以看每天的數字。</p>
      <svg id="chart" height="210"></svg>
      <table class="days num"><thead><tr><th>日期</th><th>成交</th><th>中位價</th><th>最低</th></tr></thead><tbody>
      ${[...series].reverse().map(p => `<tr><td>${esc(p.date.slice(5).replace("-", "/"))}</td><td>${p.n}</td><td>${fmtCompact(p.median)}</td><td>${fmtCompact(p.min)}</td></tr>`).join("")}
      </tbody></table></div>`;
    drawChart(series);
  }
}

function tipHtml(l) {
  const it = (S.detail && S.detail.item) || (src.market && src.market.items[l.item]) || { name: "" };
  const base = [];
  for (const [k, v] of Object.entries(l.stats || {})) if (Number(v)) base.push([BASE_ZH[k] || k, v]);
  for (const [k, v] of Object.entries(l.other || {})) if (Number(v)) base.push([BASE_ZH[k] || k, v]);
  const deal = dealPct(l, it), gs = gradeSales(it, l.grade);
  const meta = [upgradeText(l), l.attempts ? `已上卷 ${l.attempts} 次` : ""].filter(Boolean);
  return `<div class="tip"><div class="t-name">${esc(it.name)}</div>
    ${meta.length ? `<div class="t-meta">${esc(meta.join("　"))}</div>` : ""}
    <div class="t-base">${base.map(([k, v]) => `<div><span>${esc(k)} : </span><b>+${esc(v)}</b></div>`).join("")}</div>
    ${l.lines && l.lines.length ? `<div class="t-pot"><h5 style="color:var(--g${l.grade || 1})">◆ ${esc(GRADE_ZH[l.grade])}潛能</h5>
      ${l.lines.map(x => `<div>${esc(x.text)}</div>`).join("")}</div>` : `<div class="t-pot"><h5 style="color:var(--tip-dim)">沒有潛能</h5></div>`}
    <div class="t-price"><span>${esc(l.seller || "")}<br>到期 ${esc(l.expires || "")}</span>
      <span style="text-align:right">單價 <b class="num">${fmtPrice(l.price)}</b><br>${gs ? `同等級行情 ${fmtCompact(gs.median)}` : ""}${deal != null && deal >= 10 ? `　<span class="t-deal">便宜 ${deal}%</span>` : ""}</span></div></div>`;
}

function showTip(l) { openSheet(tipHtml(l), { dark: true }); }

function drawChart(pts) {
  const svg = $("#chart");
  if (!svg) return;
  const w = svg.clientWidth || 340, h = 210;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  if (!pts.length) { svg.innerHTML = `<text x="${w / 2}" y="${h / 2}" text-anchor="middle" fill="#5B6577" font-size="14">還沒有成交資料</text>`; return; }
  const L = 54, R = 30, T = 22, B = 26;
  const vals = pts.map(p => p.median);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.1 || Math.max(1, hi * 0.05);
  let ticks = niceTicks(Math.max(0, lo - pad), hi + pad);
  if (ticks.length < 2) ticks = [Math.max(0, lo - pad), hi + pad];
  lo = ticks[0]; hi = ticks[ticks.length - 1];
  const n = pts.length;
  const X = i => L + (w - L - R) * (n > 1 ? i / (n - 1) : 0.5);
  const Y = v => T + (h - T - B) * (1 - (v - lo) / (hi - lo));
  const xy = pts.map((p, i) => [X(i), Y(p.median)]);
  let s = ticks.map(v => `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#E6EAF0"/>
    <text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#6E7787">${esc(fmtCompact(v))}</text>`).join("");
  if (n > 1) {
    const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join("");
    s += `<path d="${line}L${xy[n - 1][0]},${h - B}L${xy[0][0]},${h - B}Z" fill="#FFE0EE"/>`;
    s += `<path d="${line}" fill="none" stroke="#FF4F9A" stroke-width="2" stroke-linejoin="round"/>`;
  }
  const every = Math.max(1, Math.ceil(n / 6));   // 日期標籤不要擠在一起
  s += xy.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${n > 20 ? 3 : 4}" fill="#FF4F9A" stroke="#fff" stroke-width="1.5"/>
    ${(n - 1 - i) % every === 0 ? `<text x="${x}" y="${h - 8}" text-anchor="middle" font-size="11" fill="#6E7787">${esc(pts[i].date.slice(5).replace("-", "/"))}</text>` : ""}`).join("");
  const [lx, ly] = xy[n - 1];
  s += `<text x="${lx}" y="${ly - 10}" text-anchor="end" font-size="12" font-weight="700" fill="#1E2533">${esc(fmtCompact(vals[n - 1]))}</text><g id="hov"></g>`;
  svg.innerHTML = s;
  const hov = svg.querySelector("#hov");
  const show = ev => {
    const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * (w / r.width);
    let i = 0;
    xy.forEach(([px], k) => { if (Math.abs(px - x) < Math.abs(xy[i][0] - x)) i = k; });
    const [px, py] = xy[i], p = pts[i];
    const lines = [p.date, `中位價 ${fmtPrice(p.median)}`, `成交 ${p.n} 筆　最低 ${fmtCompact(p.min)}`];
    const bw = 158, bh = 62, bx = px + 12 + bw < w ? px + 12 : px - 12 - bw, by = Math.max(4, Math.min(py - bh / 2, h - B - bh));
    hov.innerHTML = `<line x1="${px}" x2="${px}" y1="${T - 8}" y2="${h - B}" stroke="#AEB7C4" stroke-dasharray="3 3"/>
      <circle cx="${px}" cy="${py}" r="7" fill="none" stroke="#FF4F9A" stroke-width="2"/>
      <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="#241634" stroke="#4E3466"/>
      ${lines.map((t, k) => `<text x="${bx + 10}" y="${by + 18 + k * 17}" font-size="12" fill="${k ? "#F7F1FA" : "#C9B6D6"}">${esc(t)}</text>`).join("")}`;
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
  for (const [id, on] of [["#vib", S.set.vibrate], ["#automk", S.set.autoMarket]]) {
    const sw = $(id); sw.classList.toggle("on", !!on); sw.setAttribute("aria-checked", on ? "true" : "false");
  }
  $("#src-note").textContent = src.mode === "live" ? "目前讀的是即時來源，大約每 1～1.5 分鐘更新一次。"
    : src.mode === "static" ? "即時來源暫時連不上，目前讀的是每小時更新的備份。" : "還沒讀過資料。";
  $("#ver").textContent = APP_VERSION;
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
  $("#btn-refresh").onclick = () => {
    if (S.detail) { S.detail.listings = null; renderDetailBody(); loadDetail(); }
    else if (S.tab === "market") loadMarket(true);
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
    const del = e.target.closest("[data-del]");
    if (del) { S.mk.conds = S.mk.conds.filter((_, i) => i !== Number(del.dataset.del)); applyFilters(); }
  });
  $("#mlist").addEventListener("click", e => {
    const c = e.target.closest("[data-i]"); if (!c || !S.mk.rows) return;
    const r = S.mk.rows[Number(c.dataset.i)]; if (r) openDetail(r.it.key, r.l.id);
  });

  $("#detail").addEventListener("click", e => {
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
    if (tg) { d.trendGrade = Number(tg.dataset.tg); renderDetailBody(); return; }
    const row = e.target.closest("[data-row]");
    if (row) { const l = d.listings.find(x => x.id === row.dataset.row); if (l) showTip(l); }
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
  window.addEventListener("resize", () => { if (S.detail && S.detail.tab === "trend") renderDetailBody(); });
  setInterval(tickSubline, 1000);
}

function init() {
  bind();
  renderWatch(); renderAlert(); renderLog(); showTab("watch");
  refreshAll();
}

window.App = { S, src, showTab, openDetail, closeDetail, loadMarket, applyFilters, refreshAll, addWatch, watchMenu, showTip, renderDetailBody };
document.addEventListener("DOMContentLoaded", init);
