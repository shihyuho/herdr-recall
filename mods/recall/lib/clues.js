// Rows of the Clues category, from a snapshot plus what clues-refresh.js fetched:
//   data = { paneState: Map pane → { cwd, command, ssh, shellPid },
//            content: Map pane → text, procs: Map | null, listeners: [] | null }
// Clues covers every terminal pane, agents included, so `.text` finds the
// agent session that printed it. (herdr-recent-navigator leaves agents out.)

import { index, tabName, tildify } from "./items.js";
import * as mru from "./mru.js";
import {
  CLUE_ORDER, bufferKind, commandIsShell, excerptSteps, firstChars, paneForPid, parseFilter, rankClues, scoreClue, sshHost,
} from "./clue-extract.js";

// How much of its first line stands for a pane listed without a search.
const PREVIEW_MAX = 300;

function firstLine(text) {
  return firstChars((text ?? "").split("\n").map((l) => l.trim()).find(Boolean) ?? "", PREVIEW_MAX);
}

/** The panes Clues can list, each with what a row needs to say where it is. */
function candidates(snap) {
  const ix = index(snap);
  const out = [];
  for (const p of snap.panes) {
    if (!p.terminal) continue;
    const d = ix.described.get(p.pane);
    const at = ix.tab.get(p.tab);
    if (!at) continue;
    out.push({
      pane: p,
      // What Herdr reports, not the Pane name: an editor is told by it.
      title: d.agent?.title || p.title,
      program: d.program,
      cwd: d.cwd,
      spaceId: at.space.id,
      spaceName: at.space.name,
      tabName: tabName(at.tab),
      where: `${at.space.name} › ${tabName(at.tab)}`,
      at: mru.lastFocused(snap.history, "pane", p.pane),
      rank: snap.history.pane.findIndex((e) => e.id === p.pane),
      order: out.length,
      current: snap.focused?.pane === p.pane,
    });
  }
  return out;
}

function row(c, clue, detail, context, home, extra = {}) {
  const shown = context === "-" ? "-" : tildify(context, home);
  return {
    kind: "clue",
    clue,
    key: extra.key ?? `clue:${clue}:${c.pane.pane}${extra.suffix ?? ""}`,
    id: c.pane.pane,
    title: detail,
    detail: shown,
    where: c.where,
    spaceId: c.spaceId,
    spaceName: c.spaceName,
    tabName: c.tabName,
    terminal: c.pane.terminal,
    path: tildify(c.cwd, home),
    branch: c.pane.branch ?? null,
    program: c.program,
    status: null,
    current: c.current,
    at: c.at,
    rank: c.rank,
    order: c.order,
    // A buffer row shows only its excerpt, so it is searched by that and its whole
    // line (a term the excerpt cut off still matches); other rows by all they show.
    fields: extra.line
      ? [{ key: "title", text: detail }, { key: "line", text: extra.line }]
      : [
        { key: "clue", text: clue },
        { key: "title", text: detail },
        { key: "detail", text: shown === "-" ? "" : shown },
        { key: "where", text: c.where },
      ],
    actions: [["tab.select", { id: c.pane.tab }], ["pane.focus", { pane: c.pane.pane }]],
    ...(extra.item ?? {}),
  };
}

function hint(clue, detail, reason, context) {
  return {
    kind: "hint",
    clue,
    key: `hint:${clue}:${detail}:${reason}`,
    id: null,
    title: detail,
    reason,
    detail: context ?? "",
    where: "",
    path: "",
    program: null,
    status: null,
    current: false,
    at: null,
    rank: Infinity,
    fields: [
      { key: "clue", text: clue },
      { key: "title", text: detail },
      { key: "reason", text: reason },
      { key: "detail", text: context ?? "" },
    ],
    actions: [],
  };
}

/**
 * Most recently focused pane first, never-focused panes after in Herdr's
 * order; a pane's rows stay together in clue order (ssh, cmd, ...).
 */
function byRecency(rows) {
  const r = (x) => (x.rank === undefined || x.rank < 0 ? Infinity : x.rank);
  const o = (x) => x.order ?? Infinity;
  return [...rows].sort((a, b) => r(a) - r(b) || o(a) - o(b) || (CLUE_ORDER[a.clue] ?? 9) - (CLUE_ORDER[b.clue] ?? 9));
}

/** A pane's ssh and cmd rows, or only the kind asked for. */
function stateRows(c, data, home, only) {
  const rows = [];
  const o = data.paneState.get(c.pane.pane);
  if (!o) return rows;
  if (o.ssh && (!only || only === "ssh")) rows.push(row(c, "ssh", o.ssh, sshHost(o.ssh), home));
  if (o.command && !commandIsShell(o.command) && (!only || only === "cmd")) rows.push(row(c, "cmd", o.command, o.cwd || "-", home));
  return rows;
}

/**
 * A pane's file or term row for what it printed: `ex` is the line that
 * matched, or null to list the pane without one. Its key leaves the kind
 * out: a pane can turn from term to file when its command becomes known.
 */
function printedRow(c, kind, text, ex, home) {
  const key = `clue:printed:${c.pane.pane}`;
  if (!ex) return row(c, kind.kind, kind.file ? tildify(kind.file, home) : firstLine(text), kind.context, home, { key });
  return row(c, kind.kind, ex.text, kind.context, home, { key, line: ex.line, item: { excerpt: ex.hit } });
}

function shellMap(cs, data) {
  const shells = new Map();
  for (const c of cs) {
    const pid = data.paneState.get(c.pane.pane)?.shellPid;
    if (pid) shells.set(pid, c);
  }
  return shells;
}

function pidRows(cs, data, home, needle) {
  if (!/^\d+$/u.test(needle)) return [];
  const pid = Number(needle);
  const procs = data.procs;
  const shells = shellMap(cs, data);
  const owner = procs ? paneForPid(pid, shells, procs) : null;
  if (owner) return [row(owner, "pid", procs.get(pid)?.command || `pid ${pid}`, "-", home)];
  if (!procs || procs.size === 0) return [hint("pid", `pid ${pid}`, "ps/lsof unavailable")];
  if (!procs.has(pid)) return [hint("pid", `pid ${pid}`, "no such process")];
  if (data.paneState.size === 0) return [];
  return [hint("pid", procs.get(pid).command || `pid ${pid}`, "not in any pane", "")];
}

function portRows(cs, data, home, needle) {
  const procs = data.procs ?? new Map();
  const shells = shellMap(cs, data);
  const ownerRow = (l) => {
    const c = paneForPid(l.pid, shells, procs);
    return c ? row(c, "port", l.addr, procs.get(l.pid)?.command || `pid ${l.pid}`, home, { suffix: `:${l.addr}:${l.pid}` }) : null;
  };
  if (needle === "") {
    const listeners = [...(data.listeners ?? [])].sort((a, b) => a.port - b.port);
    return byRecency(listeners.map(ownerRow).filter(Boolean));
  }
  if (!/^\d+$/u.test(needle) || Number(needle) > 65535) return [];
  const port = Number(needle);
  if (!data.listeners?.length) return [hint("port", `port ${port}`, "ps/lsof unavailable")];
  const rows = [];
  const orphans = [];
  for (const l of data.listeners.filter((x) => x.port === port)) {
    const r = ownerRow(l);
    if (r) rows.push(r);
    else orphans.push(l);
  }
  const hints = data.paneState.size ? orphans.map((l) => hint("port", l.addr, "not in any pane", procs.get(l.pid)?.command || `pid ${l.pid}`)) : [];
  if (!rows.length && !orphans.length) return [hint("port", `port ${port}`, "nothing listening")];
  return [...byRecency(rows), ...hints];
}

// What was worked out of each pane for the last query, per data object, so a redraw searches only what changed.
const SEARCHED = new WeakMap();

function searchedFor(data, query) {
  let last = SEARCHED.get(data);
  if (last?.query !== query) SEARCHED.set(data, last = { query, panes: new Map() });
  return last.panes;
}

/**
 * Takes the search of a pane's text on, one step at least, for as long as
 * `more()` says. The steps are put back only when some are left: if Herdr
 * interrupts the render in the middle of one, the pane counts as searched,
 * and the next render goes on instead of failing on it again.
 */
function searchText(pane, more) {
  const { steps } = pane;
  pane.steps = null;
  let step;
  do step = steps.next(); while (!step.done && more());
  if (step.done) pane.match = step.value;
  else pane.steps = steps;
}

/**
 * Clues' rows for a query, ranked: `{ rows: [{ item, hits }], filter,
 * label, needle, pending }`. `label` is the prefix to show as a chip.
 * Herdr interrupts a render after about 50 ms, so with a `budget` (ms) the
 * search stops once it is spent: `pending` is then true, the rows are those
 * found so far, and the same call again carries on from there.
 */
export function buildClues(snap, data, query, budget = Infinity) {
  const { filter, label, needle } = parseFilter(query);
  const n = needle.trim();
  const cs = candidates(snap);
  const home = snap.home;
  const listed = (rows) => ({ rows: rows.map((item) => ({ item, hits: {} })), filter, label, needle, pending: false });
  if (filter === "port") return listed(portRows(cs, data, home, n));
  if (filter === "pid") return listed(pidRows(cs, data, home, n));

  const byKind = filter === "file" || filter === "term";
  const runs = filter === null || filter === "cmd" || filter === "ssh"; // what a pane runs
  const prints = byKind || ((filter === null || filter === "content") && n !== ""); // what it printed

  const panes = searchedFor(data, query);
  const started = Date.now();
  const inTime = () => Date.now() - started < budget;
  let worked = false;
  // One piece of work at least each time, so a search always moves on.
  const mayWork = () => (!worked || inTime()) && (worked = true);
  const found = [];
  let pending = false;
  /** Works a pane's rows out again when `sig`, what they are made of, changed; until its turn they stay as they were. */
  const list = (part, sig, rowsOf) => {
    if (part.sig === sig) return;
    if (!mayWork()) { pending = true; return; }
    // The signature first, so that it isn't tried again if Herdr interrupts the scoring.
    part.sig = sig;
    part.rows = [];
    part.rows = rowsOf().map((item) => scoreClue(item, filter === null ? query : n)).filter(Boolean);
  };
  for (const c of byRecency(cs)) {
    const id = c.pane.pane;
    const state = data.paneState.get(id);
    const text = data.content.get(id) ?? null;
    let pane = panes.get(id);
    if (!pane) panes.set(id, pane = { text: null, steps: null, match: null, runs: { sig: null, rows: [] }, printed: { sig: null, rows: [] } });
    // The search of its text goes by the text alone: a title that keeps changing must not start it over.
    if (pane.text !== text) Object.assign(pane, { text, steps: n && text ? excerptSteps(text, n) : null, match: null, printed: { sig: null, rows: [] } });
    const kind = bufferKind(state ?? { cwd: c.cwd, command: null }, c.title);
    const reads = prints && text !== null && (!byKind || kind.kind === filter);
    if (reads && pane.steps) {
      if (mayWork()) searchText(pane, inTime);
      if (pane.steps) pending = true;
    }
    // What its rows are made of: not its title, which only says whether it is a file.
    const { terminal, tab, branch } = c.pane;
    const sig = JSON.stringify([{ ...c, title: null, pane: null }, terminal, tab, branch, kind, state?.command, state?.cwd, state?.ssh]);
    // What it runs and what it printed are kept apart, so a search of its text never takes its other rows away.
    if (runs) list(pane.runs, sig, () => stateRows(c, data, home, filter));
    if (reads && (n === "" || pane.match !== null)) list(pane.printed, sig, () => [printedRow(c, kind, text, pane.match, home)]);
    else pane.printed = { sig: null, rows: [] };
    found.push(...pane.runs.rows, ...pane.printed.rows);
  }
  return { rows: rankClues(found), filter, label, needle, pending };
}
