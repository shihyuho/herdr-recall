/* herdr-recall landing — theme, the live Recall demo, copy, reveal.
   The demo draws the dialog in HTML, but every list rule (rows, order,
   search, tiers, selection, Clues) comes from Recall's own lib/, which the
   site links in rather than copies: lib/listview.js is the same seam the
   mod and its tests use, and All's Filter is lib/filter.js's reducer, fed
   the same keys and clicks main.js feeds it. No dependencies. */

import { listView } from "./lib/listview.js";
import { segments } from "./lib/fuzzy.js";
import { location } from "./lib/columns.js";
import { STATUS_WORD, spaceNames } from "./lib/items.js";
import { CLEAR_KEY, emptyFilter, expanded, filterStep, keptConditions, menu, picker, pills } from "./lib/filter.js";
import { expandedChips, pickerChips } from "./lib/chipflow.js";
import { metricsFor } from "./lib/textwidth.js";
import { actionFor, normalizeKeys } from "./lib/config.js";
import { createWorld, focusPane, targetPane, tryFilter, SPACE_COLORS } from "./world.js";
import { describe } from "./herdr-versions.js";

/* ---------- theme toggle ---------- */
var root = document.documentElement;
var toggle = document.getElementById("theme-toggle");
if (toggle) {
  toggle.addEventListener("click", function () {
    var cur = root.getAttribute("data-theme");
    var next = cur
      ? cur === "dark" ? "light" : "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("recall-theme", next); } catch (e) {}
  });
}

/* ---------- Herdr versions ---------- */
// CI publishes herdr.json beside the page. Without it (no JavaScript, a local
// preview, a fork's site) the static HTML already says describe(null).
function herdrParts(list) {
  return list.map(function (p) {
    if (typeof p === "string") return document.createTextNode(p);
    var el = document.createElement(p.href ? "a" : p.code ? "code" : "b");
    if (p.href) { el.className = "link"; el.href = p.href; }
    el.textContent = p.a ?? p.code ?? p.b;
    return el;
  });
}
function herdrFill(name, list) {
  var el = document.querySelector('[data-herdr="' + name + '"]');
  if (el) el.replaceChildren(...list);
}
fetch("herdr.json", { cache: "no-cache" })
  .then(function (r) { return r.ok ? r.json() : null; })
  .then(function (results) {
    if (!results) return;
    var site = describe(results);
    herdrFill("hero", herdrParts(site.hero));
    herdrFill("note", herdrParts(site.note));
    herdrFill("by-hand", herdrParts(site.byHand));
    herdrFill("rows", site.rows.map(function (r) {
      var row = document.createElement("div");
      row.className = "file-row";
      var v = document.createElement("b");
      v.textContent = r.version;
      var says = document.createElement("span");
      var mark = document.createElement("span");
      mark.className = "mark mark-" + r.check;
      mark.textContent = r.mark;
      says.append(mark, " ", ...herdrParts(r.says));
      row.append(v, says);
      return row;
    }));
  })
  .catch(function () {});

/* ---------- the Recall demo ---------- */
// Mirrors mods/recall/ui.js: the same categories, titles, icons and colors.
const CATEGORIES = ["all", "spaces", "tabs", "panes", "agents", "clues"];
const CATEGORY = {
  all: { label: "All", title: "Find Anywhere", icon: "all" },
  spaces: { label: "Spaces", title: "Recent Spaces", icon: "spaces" },
  tabs: { label: "Tabs", title: "Recent Tabs", icon: "tabs" },
  panes: { label: "Panes", title: "Recent Panes", icon: "panes" },
  agents: { label: "Agents", title: "Agents", icon: "agents" },
  clues: { label: "Clues", title: "Find by Clue", icon: "search" },
};
const SORTS = [["mru", "Recent"], ["priority", "Priority"], ["grouped", "Grouped"]];
const KIND_ICON = { space: "spaces", tab: "tabs", pane: "panes", agent: "agents", clue: "panes", hint: "search", "to-clues": "search" };
const CLUE_COLOR = { ssh: "cyan", cmd: "yellow", file: "magenta", term: "blue", port: "cyan", pid: "magenta" };
const CHIP_COLOR = { ".": "accent", port: "cyan", pid: "magenta" };
// recall.json's keybindings with nothing set: the keys the demo answers to.
const KEYS = normalizeKeys(undefined);
// A browser key as Herdr spells a keystroke (see lib/config.js's normalizeKey).
const NAMED_KEYS = {
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Enter: "enter", Escape: "escape",
  Backspace: "backspace", Delete: "delete", Tab: "tab", " ": "space", Home: "home", End: "end", PageUp: "pageup", PageDown: "pagedown",
};
function keystroke(e) {
  const name = NAMED_KEYS[e.key] ?? ([...e.key].length === 1 ? e.key.toLowerCase() : null);
  if (!name) return null; // a modifier on its own
  return [e.ctrlKey && "ctrl", e.altKey && "alt", e.shiftKey && "shift", name].filter(Boolean).join("-");
}

const dlg = document.getElementById("dlg");
const whereEl = document.getElementById("where");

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
function titleHits(item, hits) {
  if (!item.excerpt) return hits.title;
  return Array.from({ length: item.excerpt[1] - item.excerpt[0] }, (_, i) => item.excerpt[0] + i);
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

if (dlg) {
  const world = createWorld();
  const state = {
    snap: world.snap,
    clueData: world.clueData,
    category: "agents",
    agentSort: "mru",
    query: "",
    at: 0,
    rows: [],
    open: true,
    now: 5000,
    // All's Filter, kept for this visit to the page as the mod keeps it
    // between opens: the conditions outlive a close, the mode does not.
    filter: emptyFilter(),
  };

  dlg.classList.add("live");
  dlg.insertAdjacentHTML("beforeend", `
    <div class="dlg-head">
      <div class="dlg-title"></div>
      <label class="dlg-search">
        ${icon("search")}
        <span class="dlg-pills"></span>
        <span class="dlg-chip" hidden></span>
        <input type="text" spellcheck="false" autocomplete="off" aria-label="Search" placeholder="Type to search" />
        <span class="dlg-count"></span>
      </label>
      <div class="dlg-sort" role="group" aria-label="Sort agents">
        ${SORTS.map(([k, l]) => `<button type="button" data-sort="${k}">${l}</button>`).join("")}
      </div>
      <span class="dlg-esc">Esc</span>
    </div>
    <div class="dlg-body">
      <nav class="dlg-rail" aria-label="Categories">
        ${CATEGORIES.map((c) => `<button type="button" data-cat="${c}">${icon(CATEGORY[c].icon)}<span>${CATEGORY[c].label}</span></button>`).join("")}
      </nav>
      <div class="dlg-table">
        <div class="dlg-cols" aria-hidden="true">
          <span class="h-pad"></span><span class="h-nm">NAME</span><span class="h-loc">LOCATION</span><span class="h-fld">FOLDER</span><span class="h-br">BRANCH</span><span class="h-st">STATUS</span><span class="h-bd"></span>
        </div>
        <div class="dlg-rows" role="listbox" aria-label="Results"></div>
      </div>
    </div>
    <div class="dlg-foot"></div>
    <div class="dlg-panel" hidden></div>
    <button class="dlg-closed" type="button" hidden><strong>Recall is closed</strong><span>Press <kbd>⌘E</kbd>, or click here, to open it again</span></button>
  `);

  const $ = (sel) => dlg.querySelector(sel);
  const input = $("input");
  const titleEl = $(".dlg-title");
  const chip = $(".dlg-chip");
  const countEl = $(".dlg-count");
  const sortEl = $(".dlg-sort");
  const rowsEl = $(".dlg-rows");
  const footEl = $(".dlg-foot");
  const locHead = $(".h-loc");
  const closedEl = $(".dlg-closed");
  const pillsEl = $(".dlg-pills");
  const panelEl = $(".dlg-panel");
  const tableEl = $(".dlg-table");

  const view = () => listView(state.category, state.snap, state.query, {
    agentSort: state.agentSort, clueData: state.clueData, filter: state.filter.conditions,
  });

  /* ----- All's Filter: lib/filter.js decides, as in main.js; this only applies it ----- */

  /** Where the Space conditions point: the spaces by name in Herdr's order, and the one you are in. */
  const where = () => ({ spaces: spaceNames(state.snap), here: state.snap.focused?.space ?? null });
  /** The Filter's menu, picker and expanded view are All's. */
  const mode = (m) => state.category === "all" && state.filter.mode === m;

  /**
   * Where the panel draws each chip, worked out by lib/chipflow.js as the
   * mod works it out: from the list's width, and the text-width estimate
   * for a font other than Geist. The panel draws these very lines, so the
   * lines ↑ ↓ move between are the lines a visitor sees.
   */
  function layoutChips() {
    const width = tableEl.clientWidth;
    const metrics = metricsFor(getComputedStyle(dlg).fontFamily);
    if (state.filter.mode === "picking") return pickerChips(picker(state.filter, where().spaces).spaces.map((s) => s.name), width, metrics);
    if (state.filter.mode === "expanded") {
      return expandedChips(expanded(state.filter, where()).map((line) => line.chips.map((c) => c.label)), width, metrics);
    }
    return [];
  }

  const filterContext = () => ({ query: state.query, category: state.category, spaces: where().spaces, chips: layoutChips(), navigation: false });

  /** The Filter and the query after an event; new conditions or a new query pick the opening row again. */
  function takeFilter({ filter, query }) {
    const reaim = filter.conditions !== state.filter.conditions || query !== state.query;
    state.filter = filter;
    state.query = query;
    refresh(reaim);
  }

  /** A click, named by what was clicked, or the space's name typed. */
  function filterEvent(event) {
    takeFilter(filterStep(state.filter, event, filterContext()));
    input.focus({ preventScroll: true });
  }

  /** Recompute the rows; `reaim` re-picks the opening selection, as a query change does. */
  function refresh(reaim) {
    const v = view();
    state.rows = v.rows;
    if (reaim) state.at = v.selected;
    state.at = Math.min(state.at, Math.max(0, v.rows.length - 1));
    draw(v);
  }

  function draw(v) {
    const c = state.category;
    dlg.classList.toggle("all", c === "all");
    titleEl.textContent = CATEGORY[c].title;
    locHead.textContent = c === "spaces" ? "CONTENTS" : "LOCATION";
    sortEl.hidden = c !== "agents";
    sortEl.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sort === state.agentSort)));
    dlg.querySelectorAll(".dlg-rail button").forEach((b) => b.setAttribute("aria-current", String(b.dataset.cat === c)));
    const picking = mode("picking");
    const shown = pills(state.filter, c, where());
    for (const m of ["menu", "picking", "expanded"]) dlg.classList.toggle(`f-${m}`, mode(m));
    input.placeholder = picking ? "Space name" : shown.length ? "Type to search these" : "Type to search";
    // While picking, the field holds a space's name; the query waits as it was.
    const value = picking ? state.filter.pick.name : state.query;
    if (input.value !== value) input.value = value;
    countEl.textContent = picking ? picker(state.filter, where().spaces).count
      : state.query.trim() && v.total !== null ? `${v.count}/${v.total}` : String(v.count);
    pillsEl.innerHTML = shown.map((p) => `<span class="pill" data-pill="${p.dim}" title="${esc(p.tip)}"><span>${esc(p.text)}</span>`
      + `<button type="button" tabindex="-1" data-remove="${p.dim}" aria-label="Remove ${esc(p.tip)}">×</button></span>`).join("")
      + (picking ? `<span class="pill pending">in…</span>` : "");
    chip.hidden = !v.label;
    if (v.label) {
      chip.textContent = v.label === "." ? "content" : v.label;
      chip.dataset.c = CHIP_COLOR[v.label] ?? CLUE_COLOR[v.label] ?? "accent";
    }

    if (!v.rows.length) {
      const msg = shown.length ? (state.query ? "Nothing matches under these conditions" : "Nothing under these conditions")
        : state.query ? "Nothing matches" : "Nothing here yet";
      rowsEl.innerHTML = `<div class="dlg-empty">${msg}</div>`;
    } else {
      rowsEl.innerHTML = v.rows.map((r, i) => rowHtml(r, i)).join("");
    }
    footEl.innerHTML = hints(shown.length > 0).map(([k, l, cls]) => `<span class="k ${cls ?? ""}"><span>${esc(k)}</span>${esc(l)}</span>`).join("");
    drawPanel();
    scrollToSelected();
  }

  /* ----- the panel under the header: the menu, the space picker, the expanded view ----- */

  /** A line of the panel: its dimension's name in its box, then its chips. */
  const panelLine = (label, chips, cls) => `<div class="fp-line ${cls}"><b>${esc(label)}</b><div class="fp-chips">${chips.join("")}</div></div>`;
  const panelHint = (text) => `<div class="fp-hint">${esc(text)}</div>`;

  /** Chips by the lines chipflow.js worked out for them, not wrapped by the browser. */
  function chipLines(chips, layout, labelOf) {
    const byLine = [];
    chips.forEach((chip, i) => {
      const line = layout[i]?.line ?? 0;
      (byLine[line] ??= { first: i, chips: [] }).chips.push(chip);
    });
    return byLine.filter(Boolean).map(({ first, chips: drawn }) => panelLine(labelOf(first), drawn, "laid")).join("");
  }

  /** A menu option: its letter, if it has one, and its name; pressed when applied. */
  const option = ({ key, label, pressed, data }) => `<button type="button" tabindex="-1" class="fo${key ? "" : " bare"}" aria-pressed="${pressed}" ${data}>`
    + `${key ? `<kbd>${esc(key)}</kbd>` : ""}<span>${esc(label)}</span></button>`;

  function menuHtml() {
    const { dims, clear } = menu(state.filter, where());
    const lines = dims.map((d) => panelLine(d.label, [
      ...d.options.map((o) => option({ key: o.key, label: o.label, pressed: o.pressed, data: `data-dim="${o.dim}" data-value="${esc(o.value)}"` })),
      d.pick ? option({ key: d.pick.key, label: d.pick.label, pressed: false, data: `data-pick="1"` }) : "",
    ], "wraps"));
    if (clear) lines.push(panelLine("", [option({ key: CLEAR_KEY, label: "clear all", pressed: false, data: `data-clear="1"` })], "wraps"));
    return lines.join("") + panelHint("A letter applies its option · ⇧ and a letter applies it and stays · / picks spaces by name · Esc changes nothing");
  }

  function pickerHtml() {
    const { spaces } = picker(state.filter, where().spaces);
    const chip = (s) => `<button type="button" tabindex="-1" class="fc${s.pressed ? " on" : ""}${s.framed ? " framed" : ""}" data-space="${esc(s.id)}">`
      + `${highlighted(s.name, s.hits, "nm")}</button>`;
    const lines = spaces.length
      ? chipLines(spaces.map(chip), layoutChips(), (i) => (i === 0 ? "Space" : ""))
      : panelLine("Space", [`<span class="fp-none">No space by that name</span>`], "laid");
    return lines + panelHint("Type part of a name · ⏎ applies the framed space and frames the next · ← → ↑ ↓ move · Esc goes back to your search");
  }

  function expandedHtml() {
    const chips = expanded(state.filter, where()).flatMap((line) => line.chips.map((c) => ({ ...c, lineLabel: line.label })));
    const html = chips.map((c) => `<button type="button" tabindex="-1" class="fc on${c.framed ? " framed" : ""}" `
      + `data-chip-dim="${c.dim}" data-chip-value="${esc(c.value)}">${esc(c.label)}</button>`);
    return chipLines(html, layoutChips(), (i) => (i === 0 || chips[i - 1].dim !== chips[i].dim ? chips[i].lineLabel : ""))
      + panelHint("← → ↑ ↓ move · ⌫ removes the framed one · ⇧⌫ removes its line · ⌃F adds · / picks spaces · → past the last, Esc or typing goes back to your search");
  }

  /** The panel, drawn over the top of the list, while the Filter is in one of its modes. */
  function drawPanel() {
    const html = mode("menu") ? menuHtml() : mode("picking") ? pickerHtml() : mode("expanded") ? expandedHtml() : "";
    panelEl.hidden = !html;
    panelEl.innerHTML = html;
  }

  function rowHtml({ item, hits, previous, pinned }, i) {
    const isClue = item.kind === "clue" || item.kind === "hint";
    const ic = isClue
      ? `<span class="clue ${item.kind === "hint" ? "" : `cl-${CLUE_COLOR[item.clue] ?? ""}`}">${esc(item.clue)}</span>`
      : icon(KIND_ICON[item.kind] ?? "panes");
    const name = [
      item.crumb ? highlighted(item.crumb, hits.where, "crumb") : "",
      highlighted(item.title, titleHits(item, hits), "tt"),
      // Where you are, and where Enter goes back to (listView flags it);
      // Clues' rows are clues, not places, and carry neither.
      !isClue && item.current ? `<span class="tag current">current</span>` : "",
      previous ? `<span class="tag previous">previous</span>` : "",
      item.kind === "hint" ? `<span class="why">(${esc(item.reason)})</span>` : "",
      item.message ? `<span class="msg">${esc(item.message)}</span>` : "",
    ].join("");
    const word = STATUS_WORD[item.status];
    const cls = ["r", i === state.at ? "sel" : "", item.current ? "cur" : "", item.kind === "hint" ? "hint" : "",
      // The previous place, listed though the Filter leaves it out (ADR 0003): quieter, and ruled off.
      pinned ? "pinned" : ""].join(" ");
    const loc = item.kind === "to-clues" ? "" : location(item);
    return `<div class="${cls}" role="option" aria-selected="${i === state.at}" data-i="${i}">`
      + glyph(item.status)
      + `<span class="c-ic${isClue ? " is-clue" : ""}">${ic}</span>`
      // On a phone the location columns are hidden; the name shows it on a second line instead.
      // All's path moves there too, so a narrow row keeps room for the name.
      + `<span class="c-nm"><span class="line">${name}</span>${sub(item, hits, loc)}</span>`
      + `<span class="c-loc">${esc(loc)}</span>`
      + `<span class="c-fld">${esc(item.path)}</span>`
      + `<span class="c-br">${esc(item.branch)}</span>`
      + `<span class="c-st">${word ? `<span class="st-${item.status}">${esc(word)}</span>` : ""}</span>`
      + badge(item)
      + `</div>`;
  }

  function sub(item, hits, loc) {
    if (state.category !== "all") return loc ? `<span class="sub">${esc(loc)}</span>` : "";
    return item.crumb ? highlighted(item.crumb.replace(/ › $/u, ""), hits.where, "sub") : "";
  }

  /** The keys worth knowing now, as ui.js lists them: [keys, what they do, class]. */
  function hints(applied) {
    if (mode("menu")) {
      const clear = applied ? [[CLEAR_KEY, "clear all", "opt"]] : [];
      return [["a–z", "apply"], ["⇧a–z", "apply, stay", "opt"], ["/", "space by name", "opt"], ...clear, ["esc", "back", "end"]];
    }
    if (mode("picking")) return [["type", "space name"], ["←→↑↓", "move", "opt"], ["⏎", "apply, next"], ["esc", "done", "end"]];
    if (mode("expanded")) {
      return [["←→↑↓", "move"], ["⌫", "remove"], ["⇧⌫", "remove line", "opt"], ["⌃F", "add", "opt"], ["/", "space by name", "opt"], ["esc", "back", "end"]];
    }
    const out = [["⏎", "open"], ["↑↓", "move"], ["⇥", "category", "opt"]];
    if (state.category === "agents") out.push(["⌃S", "sort", "opt"]);
    if (state.category === "clues") out.push([".", "buffers", "opt"], ["cmd ssh file term port pid", "prefixes", "opt"]);
    if (state.category === "all") {
      out.push(["⌃F", "filter", "opt"]);
      if (applied && !state.query) out.push(["←", "edit", "opt"], ["⌫", "remove", "opt"], ["⌃U", "clear all", "opt"]);
    }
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

  function select(i) {
    if (!state.rows.length) return;
    const n = state.rows.length;
    state.at = ((i % n) + n) % n;
    rowsEl.querySelectorAll(".r").forEach((el, j) => {
      el.classList.toggle("sel", j === state.at);
      el.setAttribute("aria-selected", String(j === state.at));
    });
    scrollToSelected();
  }

  function switchTo(category, sort) {
    state.category = category;
    // Leaving All closes the Filter's menu, picker or expanded view; the conditions stay.
    state.filter = { conditions: state.filter.conditions, mode: "none" };
    if (sort) state.agentSort = sort;
    refresh(true);
  }

  function drawWhere(flash) {
    const here = listView("panes", state.snap, "", {}).rows.find((r) => r.item.current)?.item;
    if (!here || !whereEl) return;
    whereEl.innerHTML = `${badge(here)}<span>${esc(here.where)} › ${esc(here.title)}</span>`;
    if (flash) {
      whereEl.classList.remove("flash");
      void whereEl.offsetWidth;
      whereEl.classList.add("flash");
    }
  }

  function setOpen(open, { focus = true } = {}) {
    state.open = open;
    closedEl.hidden = open;
    // Only the conditions outlive a close, read back as the mod reads its
    // kept ones against the spaces there are: never the menu, picking or the query.
    state.filter = { conditions: keptConditions(state.filter.conditions, spaceNames(state.snap).map((s) => s.id)), mode: "none" };
    if (open) {
      state.query = "";
      refresh(true);
      if (focus) input.focus({ preventScroll: true });
    } else {
      refresh(false);
      input.blur();
    }
  }

  function openRow(i) {
    const r = state.rows[i];
    if (!r) return;
    const item = r.item;
    if (item.kind === "to-clues") { switchTo("clues"); input.focus({ preventScroll: true }); return; }
    const p = targetPane(state.snap, item);
    if (!p) return;
    state.now += 1000;
    state.snap = focusPane(state.snap, p.pane, state.now);
    drawWhere(true);
    setOpen(false);
  }

  input.addEventListener("input", () => {
    if (mode("picking")) { filterEvent({ type: "name", name: input.value }); return; }
    state.query = input.value;
    refresh(true);
  });

  input.addEventListener("keydown", (e) => {
    // ⌘ keys are Herdr's (⌘E opens and closes Recall), not the dialog's.
    if (e.metaKey || e.isComposing) return;
    const k = keystroke(e);
    if (!k) return;
    // The Filter first, as in main.js: while its menu is open it takes every
    // key, while picking every key but those that type the space's name, and
    // while expanded every key but one that types, which it types itself.
    const text = [...e.key].length === 1 && !e.ctrlKey && !e.altKey ? e.key : null;
    const result = filterStep(state.filter, { type: "key", key: k, action: actionFor(KEYS, k), text }, filterContext());
    if (result.taken) {
      e.preventDefault();
      takeFilter(result);
      return;
    }
    if (mode("picking")) return; // the field types the name
    const ctrl = e.ctrlKey && !e.metaKey && !e.altKey;
    const key = e.key.toLowerCase();
    let handled = true;
    if (e.key === "ArrowDown" || (ctrl && key === "n")) select(state.at + 1);
    else if (e.key === "ArrowUp" || (ctrl && key === "p")) select(state.at - 1);
    else if (e.key === "Enter") openRow(state.at);
    else if (e.key === "Tab") {
      const i = CATEGORIES.indexOf(state.category);
      switchTo(CATEGORIES[(i + (e.shiftKey ? -1 : 1) + CATEGORIES.length) % CATEGORIES.length]);
    } else if (ctrl && key === "s") {
      if (state.category === "agents") {
        const i = SORTS.findIndex(([k]) => k === state.agentSort);
        switchTo("agents", SORTS[(i + 1) % SORTS.length][0]);
      }
    } else if (e.key === "Escape") {
      if (state.query) { state.query = ""; refresh(true); } else setOpen(false);
    } else if (ctrl && key === "c") setOpen(false);
    else handled = false;
    if (handled) e.preventDefault();
  });

  rowsEl.addEventListener("click", (e) => {
    const el = e.target.closest(".r");
    if (el) openRow(Number(el.dataset.i));
  });
  dlg.querySelector(".dlg-rail").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    switchTo(b.dataset.cat);
    input.focus({ preventScroll: true });
  });
  sortEl.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    switchTo("agents", b.dataset.sort);
    input.focus({ preventScroll: true });
  });
  closedEl.addEventListener("click", () => setOpen(true));

  // A pill opens the menu; its × removes its dimension, and not the pill under it.
  pillsEl.addEventListener("click", (e) => {
    const remove = e.target.closest("[data-remove]");
    const pill = e.target.closest("[data-pill]");
    if (!remove && !pill) return;
    e.preventDefault();
    filterEvent(remove ? { type: "click", on: "remove", dim: remove.dataset.remove } : { type: "click", on: "pill", dim: pill.dataset.pill });
  });
  // The panel leaves the keyboard in the search field, and a click on it goes no further.
  panelEl.addEventListener("mousedown", (e) => e.preventDefault());
  panelEl.addEventListener("click", (e) => {
    const d = e.target.closest("button")?.dataset;
    if (!d) return;
    if (d.pick) filterEvent({ type: "click", on: "pick" });
    else if (d.clear) filterEvent({ type: "click", on: "clear" });
    else if (d.space) filterEvent({ type: "click", on: "option", dim: "space", value: d.space });
    else if (d.chipDim) filterEvent({ type: "click", on: "chip", dim: d.chipDim, value: d.chipValue });
    else if (d.dim) filterEvent({ type: "click", on: "option", dim: d.dim, value: d.value });
  });

  // The open key: opens Recall, or closes it when it already has focus.
  document.addEventListener("keydown", (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "e") return;
    e.preventDefault();
    if (state.open && document.activeElement === input) { setOpen(false); return; }
    if (!state.open) setOpen(true, { focus: false });
    input.focus({ preventScroll: true });
    const r = dlg.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) document.getElementById("demo").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // "Try it" buttons anywhere on the page drive the demo. Each sets what it
  // names: a category, a query and All's Filter (none, unless it names one).
  document.querySelectorAll("[data-q]").forEach((b) => {
    if (dlg.contains(b)) return;
    b.addEventListener("click", () => {
      state.open = true;
      closedEl.hidden = true;
      state.category = b.dataset.cat || state.category;
      if (b.dataset.sort) state.agentSort = b.dataset.sort;
      else if (state.category === "agents") state.agentSort = "mru";
      state.query = b.dataset.q ?? "";
      state.filter = { conditions: tryFilter(b.dataset.filter), mode: "none" };
      refresh(true);
      document.getElementById("demo").scrollIntoView({ behavior: "smooth", block: "start" });
      input.focus({ preventScroll: true });
      const n = input.value.length;
      input.setSelectionRange(n, n);
    });
  });

  drawWhere(false);
  refresh(true);
}

/* ---------- copy buttons ---------- */
document.querySelectorAll(".copy").forEach((btn) => {
  btn.addEventListener("click", () => {
    const card = btn.closest(".cmd");
    const pre = card && card.querySelector("pre");
    if (!pre) return;
    const lines = pre.querySelectorAll(".ln");
    const text = lines.length ? Array.from(lines, (l) => l.textContent).join("\n") : pre.textContent;
    const done = () => {
      const old = btn.textContent;
      btn.textContent = "copied";
      btn.classList.add("ok");
      setTimeout(() => { btn.textContent = old; btn.classList.remove("ok"); }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, done);
    } else {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta); done();
    }
  });
});

/* ---------- scroll reveal ---------- */
const reveals = document.querySelectorAll(".reveal");
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduce || !("IntersectionObserver" in window)) {
  reveals.forEach((el) => el.classList.add("in"));
} else {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { threshold: 0.16 });
  reveals.forEach((el) => io.observe(el));
}
