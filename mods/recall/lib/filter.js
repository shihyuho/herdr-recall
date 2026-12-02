// The Filter: conditions on Status and Kind that limit what All lists
// before the query, and what each key and click does to it. Pure: no gpui,
// no Herdr runtime, so `node --test` drives it.
//
// A condition is { dim, value }: dim "status" with a Herdr status, or dim
// "kind" with a row's kind. A Filter is { conditions, mode }: the
// conditions in the order they were added, and the mode its keys are in,
// "none" or "menu" (the menu is open and takes every key).
//
//   filterStep(filter, event, { query, category }) → { filter, query, taken }
//     event: { type: "key", key, action }: a keystroke in Herdr's spelling
//            and the recall.json action it is bound to, either may be null
//            (a bound action reaches the navigator without its keystroke);
//            or { type: "click", on: "option" | "clear" | "pill" | "remove",
//            dim?, value? }, named by what was clicked.
//     query: the query after the event (⌃U clears it first).
//     taken: false when the key is not the Filter's; the navigator then
//            handles it as it would without a Filter.
//   passes(item, conditions): whether a row meets them (listview.js).
//   pills(filter, category), menu(filter): what the drawing shows.

/** The menu's options, each with its fixed letter, in the order it lists them. */
export const OPTIONS = [
  { dim: "status", key: "n", value: "blocked", label: "needs you" },
  { dim: "status", key: "f", value: "done", label: "finished" },
  { dim: "status", key: "w", value: "working", label: "working" },
  { dim: "status", key: "i", value: "idle", label: "idle" },
  { dim: "kind", key: "a", value: "agent", label: "agent" },
  { dim: "kind", key: "p", value: "pane", label: "pane" },
  { dim: "kind", key: "t", value: "tab", label: "tab" },
  { dim: "kind", key: "s", value: "space", label: "space" },
];

/** No conditions, and the keys going where they go without a Filter. */
export function emptyFilter() {
  return { conditions: [], mode: "none" };
}

const isApplied = (conditions, dim, value) => conditions.some((c) => c.dim === dim && c.value === value);

/** The conditions with one applied, or removed when it already was. */
function toggled(conditions, dim, value) {
  return isApplied(conditions, dim, value)
    ? conditions.filter((c) => !(c.dim === dim && c.value === value))
    : [...conditions, { dim, value }];
}

/** The key that clears every condition from the menu, offered only when something is applied. */
export const CLEAR_KEY = "x";

/**
 * The menu takes every key: a letter applies its option, Shift with it
 * stays, x clears all; anything else closes it.
 */
function menuKey(filter, key) {
  const shifted = key?.startsWith("shift-");
  const letter = shifted ? key.slice("shift-".length) : key;
  if (letter === CLEAR_KEY) return emptyFilter();
  const option = OPTIONS.find((o) => o.key === letter);
  if (!option) return { ...filter, mode: "none" };
  return { conditions: toggled(filter.conditions, option.dim, option.value), mode: shifted ? "menu" : "none" };
}

/** The dimensions in the order each was first used: the pills' order. */
function usedDims(conditions) {
  return [...new Set(conditions.map((c) => c.dim))];
}

/** The conditions without any of one dimension. */
const without = (conditions, dim) => conditions.filter((c) => c.dim !== dim);

/**
 * The Filter after one event, and the query after it.
 */
export function filterStep(filter, event, { query = "", category = "all" } = {}) {
  const taken = (next, q = query) => ({ filter: next, query: q, taken: true });
  if (filter.mode === "menu" && event.type === "key") return taken(menuKey(filter, event.key));
  const onAll = category === "all";
  const { conditions } = filter;
  if (event.type === "key") {
    if (event.action === "filter" && onAll) return taken({ ...filter, mode: "menu" });
    // First the query, then every condition.
    if (event.action === "clear" && query) return taken(filter, "");
    if (event.action === "clear" && onAll && conditions.length) return taken(emptyFilter());
    // The pill next to the cursor, whole.
    if (event.action === "backspace" && !query && onAll && conditions.length) {
      return taken({ ...filter, conditions: without(conditions, usedDims(conditions).pop()) });
    }
  }
  if (event.type === "click") {
    if (event.on === "option") return taken({ conditions: toggled(conditions, event.dim, event.value), mode: "none" });
    if (event.on === "clear") return taken(emptyFilter());
    if (event.on === "pill") return taken({ ...filter, mode: "menu" });
    if (event.on === "remove") return taken({ ...filter, conditions: without(conditions, event.dim) });
  }
  return { filter, query, taken: false };
}

const DIM_LABEL = { status: "Status", kind: "Kind" };

/** A condition as the menu and the pills word it. */
function labelOf({ dim, value }) {
  return OPTIONS.find((o) => o.dim === dim && o.value === value)?.label ?? value;
}

/**
 * The pills the search field shows: one per dimension, in the order each
 * was first used, only on All. `text` is the value when there is one, else
 * the dimension and how many (`Status 3`); `tip` lists every value.
 */
export function pills(filter, category) {
  if (category !== "all") return [];
  return usedDims(filter.conditions).map((dim) => {
    const labels = filter.conditions.filter((c) => c.dim === dim).map(labelOf);
    return { dim, text: labels.length > 1 ? `${DIM_LABEL[dim]} ${labels.length}` : labels[0], tip: labels.join(", ") };
  });
}

/**
 * What the menu lists: a line per dimension, each option with its letter
 * and whether it is applied; `clear` when clear-all is offered.
 */
export function menu(filter) {
  const dims = Object.keys(DIM_LABEL).map((id) => ({
    id,
    label: DIM_LABEL[id],
    options: OPTIONS.filter((o) => o.dim === id).map((o) => ({ ...o, pressed: isApplied(filter.conditions, o.dim, o.value) })),
  }));
  return { dims, clear: filter.conditions.length > 0 };
}

/** What a row holds for a dimension. */
const VALUE_OF = {
  status: (item) => item.status,
  kind: (item) => item.kind,
};

/**
 * True when a row meets the conditions: any of them within a dimension,
 * every dimension that has one.
 */
export function passes(item, conditions) {
  return Object.entries(VALUE_OF).every(([dim, valueOf]) => {
    const values = conditions.filter((c) => c.dim === dim).map((c) => c.value);
    return !values.length || values.includes(valueOf(item));
  });
}
