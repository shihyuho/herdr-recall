/* PROTOTYPE, throwaway. See prototype-all-filter.html for the question and the variants.
   The dialog is a cut-down copy of app.js's demo (All only); rows, order and search come
   from Recall's own lib/. The narrowing runs on listView's rows, outside lib/. */

import { listView } from "./lib/listview.js";
import { segments } from "./lib/fuzzy.js";
import { STATUS_WORD } from "./lib/items.js";
import { createWorld, focusPane, targetPane, SPACE_COLORS } from "./world.js";

const VARIANTS = {
  A: "⌃F 選單，按字母就關（⇧+字母則留著）",
  B: "⌃F 選單，留著直到 ⏎",
  C: "常駐選項列（含數量）",
};
const params = new URLSearchParams(window.location.search);
let variant = VARIANTS[params.get("variant")] ? params.get("variant") : "A";

const STATUS = [["n", "blocked", "needs you"], ["f", "done", "finished"], ["w", "working", "working"], ["i", "idle", "idle"]];
const KIND = [["a", "agent", "agent"], ["p", "pane", "pane"], ["t", "tab", "tab"], ["s", "space", "space"]];
const HERE = "@here";
const CYCLE_KEY = { status: "s", kind: "d", space: "g" };

const dlg = document.getElementById("dlg");
const whereEl = document.getElementById("where");
const stateEl = document.getElementById("state");
const keysEl = document.getElementById("keys");

/** The site's demo world plus ten more spaces, so Space has more values than there are digits. */
const MORE_SPACES = ["billing", "search-svc", "mobile-app", "design-system", "data-pipeline", "auth", "notifications", "admin-console", "analytics", "onboarding"];
function makeWorld() {
  const w = createWorld();
  const zsh = { key: "shell", name: "zsh", icon: null, tint: false, tile: null, color: null, shell: true, agent: false };
  MORE_SPACES.forEach((name, i) => {
    const folder = `/Users/you/code/${name}`;
    const tab = { id: `tb-x${i}`, index: 1, name: "1", named: false, active: true, status: null, panes: 1, zoomed: false, settled: false, settled_at: null, changed_at: null, working_since: null };
    w.snap.spaces.push({ id: `sp-x${i}`, index: 5 + i, name, named: false, folder, machine: null, branch: "main", active: false, status: null, tabs: [tab] });
    w.snap.panes.push({ pane: `p-x${i}`, terminal: `t-x${i}`, tab: tab.id, title: `t-x${i}`, cwd: folder, branch: "main", status: null, app: null, program: zsh, focused: true, zoomed: false, movable: true });
  });
  return w;
}

let world = makeWorld();
const state = {
  picking: false, // variant A: the search field is asking for a space's name
  pick: "",
  pickAt: 0,
  snap: world.snap,
  query: "",
  at: 0,
  rows: [],
  open: true,
  now: 5000,
  /** Applied conditions, in the order they were added: [{ dim, value }]. Kept while the dialog is closed. */
  filters: [],
  menu: false, // variant A: the menu is showing
  rowFocus: false, // variant C: the keyboard is in the option row
  cursor: 0, // variant C: which option the keyboard is on
};

/* ---------- the narrowing itself ---------- */
function hereSpace() {
  return state.snap.spaces.find((s) => s.id === state.snap.focused?.space);
}
function dims() {
  const here = hereSpace();
  return [
    { id: "status", label: "Status", opts: STATUS },
    { id: "kind", label: "Kind", opts: KIND },
    { id: "space", label: "Space", opts: [["h", HERE, `here (${here?.name ?? "?"})`], ...state.snap.spaces.map((s) => ["", s.id, s.name])] },
  ];
}
/** Variant A: the spaces whose name holds what was typed, unbroken ones first, then scattered letters. */
function pickMatches() {
  const q = state.pick.trim().toLowerCase();
  const spaces = state.snap.spaces;
  if (!q) return spaces;
  const scattered = (name) => { let i = 0; for (const c of name) if (c === q[i]) i++; return i === q.length; };
  const whole = spaces.filter((s) => s.name.toLowerCase().includes(q));
  return [...whole, ...spaces.filter((s) => !whole.includes(s) && scattered(s.name.toLowerCase()))];
}
function startPick() {
  state.menu = false;
  state.picking = true;
  state.pick = "";
  state.pickAt = 0;
}
function endPick(space) {
  state.picking = false;
  if (space) toggle("space", space.id);
}
function flatOpts() {
  return dims().flatMap((d) => d.opts.map(([key, value, label]) => ({ dim: d.id, key, value, label })));
}
const has = (dim, value) => state.filters.some((f) => f.dim === dim && f.value === value);
function toggle(dim, value) {
  if (has(dim, value)) state.filters = state.filters.filter((f) => !(f.dim === dim && f.value === value));
  else state.filters.push({ dim, value });
}
/** Variant B: one value per dimension, stepping through its options and then back to none. */
function cycle(dim) {
  const values = dims().find((d) => d.id === dim).opts.map((o) => o[1]);
  const cur = state.filters.find((f) => f.dim === dim)?.value;
  const next = values[values.indexOf(cur) + 1];
  state.filters = state.filters.filter((f) => f.dim !== dim);
  if (next) state.filters.push({ dim, value: next });
}
function valueOf(item, dim) {
  return dim === "status" ? item.status : dim === "kind" ? item.kind : item.spaceId;
}
/** Same dimension: any value. Different dimensions: all of them. */
function passes(item, filters = state.filters) {
  const here = state.snap.focused?.space;
  return ["status", "kind", "space"].every((dim) => {
    const values = filters.filter((f) => f.dim === dim).map((f) => (f.value === HERE ? here : f.value));
    return !values.length || values.includes(valueOf(item, dim));
  });
}
function label(f) {
  const opt = flatOpts().find((o) => o.dim === f.dim && o.value === f.value);
  return opt?.label ?? f.value;
}

function view() {
  const resting = listView("all", state.snap, "", { cluesAvailable: false }).rows;
  const narrowed = resting.filter((r) => passes(r.item));
  const rows = listView("all", state.snap, state.query, { cluesAvailable: false }).rows.filter((r) => passes(r.item));
  // The place Enter goes back to. When the conditions leave it out and nothing is typed, it is
  // pinned first anyway, marked, and not counted: ⌘E ⏎ goes back whatever was left applied.
  const back = resting.find((r) => !r.item.current);
  const pin = state.filters.length && !state.query.trim() && back && !passes(back.item);
  if (pin) rows.unshift({ ...back, pinned: true });
  // Nothing typed: the previous place carries its tag wherever it sits, pinned or not.
  if (!state.query.trim() && back) rows.forEach((r) => { if (r.item.key === back.item.key) r.previous = true; });
  const selected = pin ? 0 : Math.max(0, rows.findIndex((r) => !r.item.current));
  return { rows, count: rows.length - (pin ? 1 : 0), total: narrowed.length, all: resting.length, resting, selected };
}

/* ---------- drawing ---------- */
function esc(s) {
  return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
function icon(name) {
  return `<span class="ico" style="--icon:url(icons/${name}.svg)" aria-hidden="true"></span>`;
}
function highlighted(text, idx, cls) {
  const segs = idx?.length ? segments(text, idx) : [{ text: text ?? "", hit: false }];
  return `<span class="${cls}">${segs.map((s) => (s.hit ? `<b>${esc(s.text)}</b>` : esc(s.text))).join("")}</span>`;
}
function badge(item) {
  if (!item.spaceId) return `<span class="c-bd"></span>`;
  const letter = [...(item.spaceName ?? "?")][0]?.toUpperCase() ?? "?";
  return `<span class="c-bd" style="background:${SPACE_COLORS[item.spaceId] ?? "#888"}">${esc(letter)}</span>`;
}
function glyph(status) {
  if (status === "working") return `<span class="c-g"><span class="spin" aria-label="working"></span></span>`;
  const g = status === "blocked" || status === "done" ? "●" : status === "idle" ? "○" : "";
  return `<span class="c-g st-${status ?? "none"}">${g}</span>`;
}
const KIND_ICON = { space: "spaces", tab: "tabs", pane: "panes", agent: "agents" };

dlg.classList.add("live", "all");
dlg.innerHTML = `
  <div class="dlg-head">
    <div class="dlg-title">Find Anywhere</div>
    <label class="dlg-search">
      ${icon("search")}
      <span class="pills"></span>
      <input type="text" spellcheck="false" autocomplete="off" aria-label="Search" placeholder="Type to search" />
      <span class="dlg-count"></span>
    </label>
    <span class="dlg-esc">Esc</span>
  </div>
  <div class="facets"></div>
  <div class="dlg-body">
    <nav class="dlg-rail" aria-label="Categories">
      ${[["all", "All"], ["spaces", "Spaces"], ["tabs", "Tabs"], ["panes", "Panes"], ["agents", "Agents"], ["search", "Clues"]]
        .map(([ic, l], i) => `<button type="button" tabindex="-1" aria-current="${i === 0}">${icon(ic)}<span>${l}</span></button>`).join("")}
    </nav>
    <div class="dlg-table">
      <div class="dlg-cols" aria-hidden="true">
        <span class="h-pad"></span><span class="h-nm">NAME</span><span class="h-loc">LOCATION</span><span class="h-fld">FOLDER</span><span class="h-br">BRANCH</span><span class="h-st">STATUS</span><span class="h-bd"></span>
      </div>
      <div class="dlg-rows" role="listbox" aria-label="Results"></div>
    </div>
  </div>
  <div class="dlg-foot"></div>
  <div class="menu" hidden></div>
  <button class="dlg-closed" type="button" hidden><strong>Recall is closed</strong><span>Press <kbd>⌘E</kbd>, or click here, to open it again</span></button>
`;
const $ = (sel) => dlg.querySelector(sel);
const input = $("input");
const pillsEl = $(".pills");
const countEl = $(".dlg-count");
const facetsEl = $(".facets");
const menuEl = $(".menu");
const rowsEl = $(".dlg-rows");
const footEl = $(".dlg-foot");
const closedEl = $(".dlg-closed");

function optionRows({ counts, cursor }) {
  const resting = counts ? listView("all", state.snap, "", { cluesAvailable: false }).rows : [];
  let n = -1;
  return dims().map((d) => `<div class="opt-row"><b>${d.label}</b>${d.opts.map(([key, value, text]) => {
    if (!counts && !key && !has(d.id, value)) return ""; // the menu lists what has a letter, and what is applied
    n++;
    const count = counts ? resting.filter((r) => passes(r.item, [{ dim: d.id, value }])).length : null;
    return `<button type="button" tabindex="-1" class="opt${cursor === n ? " cursor" : ""}" data-dim="${d.id}" data-value="${esc(value)}" aria-pressed="${has(d.id, value)}">`
      + (counts || !key ? "" : `<kbd>${esc(key)}</kbd>`) + esc(text) + (counts ? `<em>${count}</em>` : "") + `</button>`;
  }).join("")}${!counts && d.id === "space" ? `<button type="button" tabindex="-1" class="opt" data-pick="1"><kbd>/</kbd>by name…</button>` : ""}</div>`).join("");
}

function draw(v) {
  const typed = state.picking ? state.pick : state.query;
  if (input.value !== typed) input.value = typed;
  const found = state.picking ? pickMatches() : [];
  countEl.textContent = state.picking ? `${found.length}/${state.snap.spaces.length}` : state.query.trim() ? `${v.count}/${v.total}` : String(v.count);
  input.placeholder = state.picking ? "Space name" : state.filters.length && variant !== "C" ? "Type to search these" : "Type to search";

  // One pill per dimension, in the order each was first used: its first value, then how many more.
  const used = [...new Set(state.filters.map((f) => f.dim))];
  pillsEl.innerHTML = variant === "C" ? "" : used.map((dim) => {
    const names = state.filters.filter((f) => f.dim === dim).map(label);
    // One value: the value itself. Several: the dimension's name and how many.
    const text = names.length > 1
      ? `${{ status: "Status", kind: "Kind", space: "Space" }[dim]} <i>${names.length}</i>`
      : `${dim === "space" ? "<i>in</i>" : ""}${esc(names[0])}`;
    return `<span class="pill" data-dim="${dim}" title="${esc(names.join(", "))}">${text}<button type="button" tabindex="-1" data-dim="${dim}" aria-label="Remove">×</button></span>`;
  }).join("")
    + (state.picking ? `<span class="pill"><i>in…</i></span>` : "");

  const menuHint = variant === "B"
    ? "按字母套用或取消，可以連續按 · <b>⏎</b> 或 <b>esc</b> 回到打字"
    : "按字母套用並回到打字 · <b>⇧</b>+字母套用後留著，可以再按 · <b>esc</b> 不改";
  const pickHint = `打名稱片段 · <b>⏎</b> 套用框起來的那個，框線跳到下一個，可以連按 · <b>← → ↑ ↓</b> 移動 · <b>esc</b> ${variant === "B" ? "回選單" : "回到打字"}`;
  menuEl.hidden = !(variant !== "C" && (state.menu || state.picking || state.editing));
  if (state.editing) {
    // ← from the start of the search field: every applied condition, one chip each, to walk and delete.
    const DIM = { status: "Status", kind: "Kind", space: "Space" };
    let i = -1;
    menuEl.innerHTML = [...new Set(state.filters.map((f) => f.dim))].map((dim) =>
      `<div class="opt-row"><b>${DIM[dim]}</b>${state.filters.map((f, at) => f.dim !== dim ? "" :
        `<button type="button" tabindex="-1" class="opt${at === state.editAt ? " cursor" : ""}" data-edit="${at}" aria-pressed="true">${esc(label(f))}</button>`).join("")}</div>`).join("")
      + `<div class="menu-hint"><b>← → ↑ ↓</b> 移動 · <b>⌫</b> 拿掉框起來的那個 · <b>⇧⌫</b> 拿掉整列 · <b>⌃F</b> 加新的 · <b>/</b> 挑 space · <b>→</b> 到底、<b>esc</b> 或打字回到搜尋</div>`;
    void i;
  } else if (state.picking) {
    menuEl.innerHTML = `<div class="opt-row"><b>Space</b>${found.map((s, i) =>
      `<button type="button" tabindex="-1" class="opt${i === state.pickAt ? " cursor" : ""}" data-dim="space" data-value="${esc(s.id)}" aria-pressed="${has("space", s.id)}">${esc(s.name)}</button>`).join("") || `<span class="menu-hint">No space by that name</span>`}</div>`
      + `<div class="menu-hint">${pickHint}</div>`;
  } else if (!menuEl.hidden) menuEl.innerHTML = optionRows({})
    + (state.filters.length ? `<div class="opt-row"><b></b><button type="button" tabindex="-1" class="opt" data-clear="1"><kbd>x</kbd>clear all</button></div>` : "")
    + `<div class="menu-hint">${menuHint}</div>`;

  facetsEl.classList.toggle("focus", variant === "C" && state.rowFocus);
  facetsEl.innerHTML = variant === "C" ? optionRows({ counts: true, cursor: state.rowFocus ? state.cursor : -1 }) : "";

  if (!v.rows.length) {
    const why = state.filters.length ? (state.query ? "Nothing matches under these conditions" : "Nothing under these conditions") : state.query ? "Nothing matches" : "Nothing here yet";
    rowsEl.innerHTML = `<div class="dlg-empty">${why}</div>`;
  } else {
    rowsEl.innerHTML = v.rows.map(({ item, hits, pinned, previous }, i) => {
      const name = [
        item.crumb ? highlighted(item.crumb, hits.where, "crumb") : "",
        highlighted(item.title, hits.title, "tt"),
        item.current ? `<span class="tag quiet">current</span>` : "",
        previous ? `<span class="tag">previous</span>` : "",
        item.message ? `<span class="msg">${esc(item.message)}</span>` : "",
      ].join("");
      const word = STATUS_WORD[item.status];
      return `<div class="r ${i === state.at ? "sel" : ""} ${item.current ? "cur" : ""} ${pinned ? "pinned" : ""}" role="option" aria-selected="${i === state.at}" data-i="${i}">`
        + glyph(item.status)
        + `<span class="c-ic">${icon(KIND_ICON[item.kind] ?? "panes")}</span>`
        + `<span class="c-nm"><span class="line">${name}</span></span>`
        + `<span class="c-loc"></span>`
        + `<span class="c-fld">${esc(item.path)}</span>`
        + `<span class="c-br">${esc(item.branch)}</span>`
        + `<span class="c-st">${word ? `<span class="st-${item.status}">${esc(word)}</span>` : ""}</span>`
        + badge(item)
        + `</div>`;
    }).join("");
  }

  footEl.innerHTML = hints().map(([k, l, cls]) => `<span class="k ${cls ?? ""}"><span>${esc(k)}</span>${esc(l)}</span>`).join("");
  scrollToSelected();
  drawWhere();
  drawPanel(v);
}

function hints() {
  if (state.editing) return [["←→↑↓", "move"], ["⌫", "remove"], ["⌃F", "add"], ["/", "space by name"], ["esc", "back", "end"]];
  if (state.picking) return [["type", "space name"], ["←→↑↓", "move"], ["⏎", "apply, next"], ["esc", "done", "end"]];
  if (state.menu) return variant === "B"
    ? [["a–z", "toggle"], ["/", "space by name"], ["⏎", "done"], ["esc", "back", "end"]]
    : [["a–z", "apply"], ["⇧a–z", "apply, stay"], ["/", "space by name"], ["esc", "back", "end"]];
  if (variant === "C" && state.rowFocus) return [["←→", "move"], ["space", "toggle"], ["⏎", "back to search"], ["esc", "back", "end"]];
  const out = [["⏎", "open"], ["↑↓", "move"]];
  out.push(["⌃F", variant === "C" ? "options" : "narrow"]);
  if (state.filters.length && !state.query) out.push(["⌫", "remove"], ["←", "edit"], ["⌃U", "remove all"]);
  out.push(["esc", state.query ? "clear" : "close", "end"]);
  return out;
}

function scrollToSelected() {
  const el = rowsEl.children[state.at];
  if (!el || !el.classList.contains("r")) return;
  const top = el.offsetTop - rowsEl.offsetTop;
  if (top < rowsEl.scrollTop) rowsEl.scrollTop = top - 4;
  else if (top + el.offsetHeight > rowsEl.scrollTop + rowsEl.clientHeight) rowsEl.scrollTop = top + el.offsetHeight - rowsEl.clientHeight + 4;
}

function drawWhere() {
  const here = listView("panes", state.snap, "", {}).rows.find((r) => r.item.current)?.item;
  if (here) whereEl.innerHTML = `${badge(here)}<span>${esc(here.where)} › ${esc(here.title)}</span>`;
}

/* ---------- the state panel (outside the design) ---------- */
function drawPanel(v) {
  const DIM = { status: "狀態", kind: "種類", space: "Space" };
  const line = (dim) => {
    const fs = state.filters.filter((f) => f.dim === dim);
    return `<dt>${DIM[dim]}</dt><dd class="${fs.length ? "" : "none"}">${fs.length ? fs.map((f) => esc(label(f))).join(" <i>或</i> ") : "不限"}</dd>`;
  };
  // The place Enter would go back to with no conditions: the first resting row that isn't where you are.
  const back = v.resting.find((r) => !r.item.current)?.item;
  const lost = back && !passes(back) && state.filters.length;
  const target = v.rows[state.at]?.item;
  stateEl.innerHTML = `<h2>目前狀態</h2>
    <dl>
      ${line("status")}${line("kind")}${line("space")}
      <dt>查詢</dt><dd class="${state.query ? "" : "none"}">${state.query ? `<code>${esc(state.query)}</code>` : "（空）"}</dd>
      <dt>列數</dt><dd>顯示 <b>${v.count}</b> · 條件內共 <b>${v.total}</b> · All 全部 ${v.all}</dd>
      <dt>⏎ 會去</dt><dd class="${target ? "" : "none"}">${target ? esc((target.crumb ?? "") + target.title) : "沒有列"}</dd>
    </dl>
    ${lost ? `<div class="warn">上一個位置「${esc((back.crumb ?? "") + back.title)}」不符合條件。${state.query.trim() ? "正在打字，所以不釘。" : "它仍釘在第一列（標 previous、不計數），⌘E ⏎ 照樣回得去。"}</div>` : ""}
    <div class="acts"><button type="button" id="clear">清空條件</button><button type="button" id="reset">重置 demo</button></div>`;

  const common = [
    ["←（游標在最前面）", "展開已套用的條件：← → 移動，⌫ 拿掉那一個"],
    ["打字", "fzf 搜尋，只在條件留下的列裡找"],
    ["↑ ↓ / ⏎", "移動 / 前往（「你在」會跟著變）"],
    ["⌫（查詢為空）", "拿掉游標旁那顆 pill，也就是那個面向的全部條件"],
    ["⌃U", "先清查詢；查詢已空就清掉全部條件"],
    ["esc", "先清查詢，再關閉；條件留著"],
    ["⌘E", "開啟 / 關閉"],
  ];
  const own = {
    A: [["⌃F", "叫出選單"], ["n f w i", "狀態，套用後選單關閉"], ["a p t s", "種類，同上"], ["h", "Space：這個 space"], ["⇧ + 字母", "套用後選單留著，可以再按下一個"], ["/ 名稱 ⏎", "Space：⏎ 套用後框線跳到下一個，可連按；esc 回到打字"], ["pill 的 ×", "拿掉那個面向的全部條件（滑過看完整清單）"]],
    B: [["⌃F", "叫出選單，留著"], ["n f w i", "狀態，可連續按"], ["a p t s", "種類，可連續按"], ["h", "Space：這個 space"], ["/ 名稱 ⏎", "Space：⏎ 套用後框線跳到下一個，可連按；esc 回選單"], ["⏎ 或 esc", "關選單，回到打字"], ["pill 的 ×", "拿掉那個條件"]],
    C: [["點選項", "套用 / 取消，數字是 All 裡符合的列數"], ["⌃F", "鍵盤進入選項列"], ["← → / space", "在選項列裡移動 / 切換"], ["⏎ 或 esc", "回到搜尋欄"]],
  }[variant];
  const note = {
    A: "一個條件兩個鍵（⌃F n）。兩個條件：⌃F ⇧N f，最後一個不按 ⇧ 就順便關了。",
    B: "一個條件三個鍵（⌃F n ⏎）。兩個條件：⌃F n f ⏎。規則只有一條，但單一條件多按一下。",
    C: "所有選項一直看得到，不用背字母；代價是多佔兩三列高度，鍵盤操作步數最多。",
  }[variant];
  keysEl.innerHTML = `<h2>變體 ${variant}：${VARIANTS[variant]}</h2>
    <table>${[...own, ...common].map(([k, d]) => `<tr><td>${esc(k)}</td><td>${esc(d)}</td></tr>`).join("")}</table>
    <div class="warn">${note}</div>`;
}

/* ---------- behaviour ---------- */
function refresh(reaim) {
  const v = view();
  state.rows = v.rows;
  if (reaim) state.at = v.selected;
  state.at = Math.min(state.at, Math.max(0, v.rows.length - 1));
  draw(v);
}
function select(i) {
  if (!state.rows.length) return;
  const n = state.rows.length;
  state.at = ((i % n) + n) % n;
  refresh(false);
}
function setOpen(open) {
  state.open = open;
  closedEl.hidden = open;
  state.menu = false;
  state.rowFocus = false;
  state.picking = false;
  state.editing = false;
  if (open) {
    state.query = ""; // the query starts empty each time; the conditions stay
    refresh(true);
    input.focus({ preventScroll: true });
  } else {
    input.blur();
  }
}
function openRow(i) {
  const r = state.rows[i];
  if (!r) return;
  const p = targetPane(state.snap, r.item);
  if (!p) return;
  state.now += 1000;
  state.snap = focusPane(state.snap, p.pane, state.now);
  setOpen(false);
  drawWhere();
}

input.addEventListener("input", () => {
  if (state.picking) { state.pick = input.value; state.pickAt = 0; refresh(false); return; }
  state.query = input.value;
  refresh(true);
});

/**
 * Among the menu's chips matching `selector`, the one on the line below (or above) chip `at`,
 * as drawn, that sits nearest it. `at` itself when there is no such line.
 */
function lineMove(selector, at, down) {
  const chips = [...menuEl.querySelectorAll(selector)].map((el) => el.getBoundingClientRect());
  const cur = chips[at];
  if (!cur) return at;
  const lines = [...new Set(chips.map((r) => Math.round(r.top)))].sort((a, b) => a - b);
  const line = lines[lines.indexOf(Math.round(cur.top)) + (down ? 1 : -1)];
  if (line === undefined) return at;
  const off = (r) => Math.abs(r.left + r.width / 2 - (cur.left + cur.width / 2));
  let best = at;
  chips.forEach((r, i) => {
    if (Math.round(r.top) === line && (best === at || off(r) < off(chips[best]))) best = i;
  });
  return best;
}

input.addEventListener("keydown", (e) => {
  const ctrl = e.ctrlKey && !e.metaKey && !e.altKey;
  const key = e.key.toLowerCase();

  // Walking the applied conditions. They are shown grouped by dimension, so walk them in that order.
  if (state.editing) {
    // The last stop, after every chip, is "+ add" (-1): Enter there opens the menu.
    const order = ["status", "kind", "space"].flatMap((d) => state.filters.map((f, at) => (f.dim === d ? at : -1)).filter((at) => at >= 0));
    const pos = order.indexOf(state.editAt);
    const toMenu = () => { state.editing = false; state.menu = true; };
    if (e.key === "ArrowLeft") state.editAt = order[Math.max(0, pos - 1)];
    else if (e.key === "ArrowRight") { if (pos === order.length - 1) state.editing = false; else state.editAt = order[pos + 1]; }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") state.editAt = order[lineMove(".opt[data-edit]", pos, e.key === "ArrowDown")];
    else if (e.key === "Backspace" || e.key === "Delete") {
      if (e.shiftKey) {
        // ⇧⌫: the framed chip's whole line
        const dim = state.filters[state.editAt]?.dim;
        state.filters = state.filters.filter((f) => f.dim !== dim);
        if (!state.filters.length) state.editing = false; else state.editAt = state.filters.length - 1;
      } else if (state.editAt >= 0) {
        state.filters.splice(state.editAt, 1);
        const left = order.filter((at) => at !== state.editAt).map((at) => (at > state.editAt ? at - 1 : at));
        if (!state.filters.length) state.editing = false; else state.editAt = left[Math.min(pos, left.length - 1)];
      }
      e.preventDefault();
      refresh(true);
      return;
    } else if (ctrl && key === "f") toMenu();
    else if (key === "/") { state.editing = false; startPick(); }
    else if (e.key === "Escape" || e.key === "Enter") state.editing = false;
    else if (e.key.length === 1 && !ctrl && !e.metaKey) { state.editing = false; refresh(false); return; } // typing goes to the search
    else if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
    e.preventDefault();
    refresh(false);
    return;
  }
  // Variant A: the menu takes the next key, whatever it is.
  if (state.menu) {
    if (e.metaKey || ["shift", "control", "alt", "meta"].includes(key)) return;
    e.preventDefault();
    if (key === "/" || key === "?") { startPick(); refresh(false); return; }
    if (key === "x" && !ctrl && state.filters.length) { state.filters = []; state.menu = false; refresh(true); return; }
    const opt = !ctrl && flatOpts().find((o) => o.key && o.key === key);
    if (opt) toggle(opt.dim, opt.value);
    const stay = opt ? variant === "B" || e.shiftKey : variant === "B" && !["enter", "escape"].includes(key) && !(ctrl && key === "f");
    state.menu = stay;
    refresh(Boolean(opt));
    return;
  }
  // Variant A: the search field is asking for a space's name; letters type into it.
  if (state.picking) {
    const found = pickMatches();
    const n = Math.max(1, found.length);
    let taken = true;
    if (e.key === "ArrowRight" || (ctrl && key === "n")) state.pickAt = (state.pickAt + 1) % n;
    else if (e.key === "ArrowLeft" || (ctrl && key === "p")) state.pickAt = (state.pickAt - 1 + n) % n;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      state.pickAt = lineMove(".opt[data-dim='space']", state.pickAt, e.key === "ArrowDown");
    }
    else if (e.key === "Enter") {
      // Apply the framed one and step to the next, so Enter again takes the one after it.
      const s = found[state.pickAt];
      if (s) { toggle("space", s.id); state.pickAt = Math.min(state.pickAt + 1, found.length - 1); }
    } else if (e.key === "Escape" || (e.key === "Backspace" && !input.value)) {
      endPick(null);
      state.menu = variant === "B"; // B steps back to the menu
    }
    else taken = false;
    if (taken) { e.preventDefault(); refresh(!state.picking); }
    return;
  }
  // Variant C: the keyboard is in the option row.
  if (variant === "C" && state.rowFocus) {
    if (e.metaKey) return;
    e.preventDefault();
    const opts = flatOpts();
    if (e.key === "ArrowRight") state.cursor = (state.cursor + 1) % opts.length;
    else if (e.key === "ArrowLeft") state.cursor = (state.cursor - 1 + opts.length) % opts.length;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      // jump to the same place in the next or previous dimension
      const starts = dims().reduce((acc, d) => [...acc, acc[acc.length - 1] + d.opts.length], [0]);
      const row = starts.findIndex((s, i) => state.cursor >= s && state.cursor < starts[i + 1]);
      const to = (row + (e.key === "ArrowDown" ? 1 : -1) + 3) % 3;
      state.cursor = Math.min(starts[to] + (state.cursor - starts[row]), starts[to + 1] - 1);
    } else if (e.key === " ") { const o = opts[state.cursor]; toggle(o.dim, o.value); refresh(true); return; }
    else if (e.key === "Enter" || e.key === "Escape" || (ctrl && key === "f")) state.rowFocus = false;
    refresh(false);
    return;
  }

  let handled = true;
  if (ctrl && key === "f") {
    if (variant === "C") state.rowFocus = true; else state.menu = true;
    refresh(false);
  } else if (ctrl && key === "u") {
    // First the query, then every condition: the same two steps Escape takes before closing.
    if (state.query) state.query = ""; else state.filters = [];
    refresh(true);
  } else if (e.key === "ArrowLeft" && variant !== "C" && state.filters.length && input.selectionStart === 0 && input.selectionEnd === 0) {
    state.editing = true;
    // start on the one nearest the search field: the last chip as shown
    state.editAt = ["status", "kind", "space"].flatMap((d) => state.filters.map((f, at) => (f.dim === d ? at : -1)).filter((at) => at >= 0)).pop();
    refresh(false);
  } else if (e.key === "Backspace" && !input.value && state.filters.length) {
    // The pill next to the cursor goes whole: every value of the dimension it stands for.
    const last = [...new Set(state.filters.map((f) => f.dim))].pop();
    state.filters = state.filters.filter((f) => f.dim !== last);
    refresh(true);
  } else if (e.key === "ArrowDown" || (ctrl && key === "n")) select(state.at + 1);
  else if (e.key === "ArrowUp" || (ctrl && key === "p")) select(state.at - 1);
  else if (e.key === "Enter") openRow(state.at);
  else if (e.key === "Tab") { /* categories are out of this prototype */ }
  else if (e.key === "Escape") {
    if (state.query) { state.query = ""; refresh(true); } else setOpen(false);
  } else if (ctrl && key === "c") setOpen(false);
  else handled = false;
  if (handled) e.preventDefault();
});

rowsEl.addEventListener("click", (e) => {
  const el = e.target.closest(".r");
  if (el) openRow(Number(el.dataset.i));
});
pillsEl.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  const pill = e.target.closest(".pill");
  if (!b) {
    // Clicking a pill itself opens the menu, where everything applied shows as pressed.
    if (!pill?.dataset.dim) return;
    e.preventDefault();
    state.menu = true;
    refresh(false);
    input.focus({ preventScroll: true });
    return;
  }
  e.preventDefault();
  state.filters = state.filters.filter((f) => f.dim !== b.dataset.dim);
  refresh(true);
  input.focus({ preventScroll: true });
});
function optionClick(e) {
  const b = e.target.closest(".opt");
  if (!b) return;
  if (b.dataset.edit) {
    state.filters.splice(Number(b.dataset.edit), 1);
    state.editing = false;
    refresh(true);
    input.focus({ preventScroll: true });
    return;
  }
  if (b.dataset.clear) { state.filters = []; state.menu = false; refresh(true); input.focus({ preventScroll: true }); return; }
  if (b.dataset.add) { state.editing = false; state.menu = true; refresh(false); input.focus({ preventScroll: true }); return; }
  if (b.dataset.pick) { state.editing = false; startPick(); refresh(false); input.focus({ preventScroll: true }); return; }
  toggle(b.dataset.dim, b.dataset.value);
  if (variant !== "B") { state.menu = false; state.picking = false; }
  refresh(true);
  input.focus({ preventScroll: true });
}
menuEl.addEventListener("click", optionClick);
facetsEl.addEventListener("click", optionClick);
closedEl.addEventListener("click", () => setOpen(true));
dlg.addEventListener("mousedown", (e) => {
  if (state.open && !e.target.closest("input")) { e.preventDefault(); input.focus({ preventScroll: true }); }
});

document.addEventListener("keydown", (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "e") return;
  e.preventDefault();
  setOpen(!(state.open && document.activeElement === input));
});

stateEl.addEventListener("click", (e) => {
  if (e.target.id === "clear") { state.filters = []; refresh(true); }
  if (e.target.id === "reset") { world = makeWorld(); state.snap = world.snap; state.filters = []; state.now = 5000; setOpen(true); }
  if (state.open) input.focus({ preventScroll: true });
});

/* ---------- the variant switcher ---------- */
const labelEl = document.getElementById("variant-label");
function setVariant(v) {
  variant = v;
  const url = new URL(window.location.href);
  url.searchParams.set("variant", v);
  window.history.replaceState(null, "", url);
  labelEl.textContent = `${v} · ${VARIANTS[v]}`;
  state.editing = false;
  state.menu = false;
  state.picking = false;
  state.rowFocus = false;
  refresh(true);
  if (state.open) input.focus({ preventScroll: true });
}
function step(by) {
  const keys = Object.keys(VARIANTS);
  setVariant(keys[(keys.indexOf(variant) + by + keys.length) % keys.length]);
}
document.getElementById("prev").addEventListener("click", () => step(-1));
document.getElementById("next").addEventListener("click", () => step(1));

// ?filters=status:blocked,space:sp-pay starts with those conditions applied (for links and screenshots).
state.filters = (params.get("filters") ?? "").split(",").filter(Boolean).map((p) => { const [dim, value] = p.split(":"); return { dim, value }; });

setVariant(variant);
input.focus({ preventScroll: true });
