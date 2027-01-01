# Recall

Recall is recent + fuzzy. One key lists every space, tab, pane and agent you've been in, most recently focused first, and opens on the one you were in just before this one, so Enter takes you back. Typing narrows the list by fuzzy match, close matches first, with the recent order kept within them. Each row shows where it lives, its folder, its branch and whether an agent there needs you. The All list has every space, tab, pane and agent in one place, and a Filter narrows it by status, kind and space before you type, remembered between opens. A Clues list finds a pane by what it runs, its ssh host, port, process or the text it printed. This is a dialog you add to your current layout, not a layout of its own.

![Recall](preview.png)

This file is the brief: enough to build Recall from an empty folder. The files next to it are one build of it. If they don't work on your Herdr, or you want it different, build it again from here.

## What you see

- A dialog in the middle of the window, 74% of its width and 70% of its height, on the theme's popover background. Text is 13px in the theme's foreground. Every size below is as designed for that text; the dialog draws them all to scale when its text size differs (see Text size and font).
- **Header**, 48px high with a bottom border: the category's title on the left (150px, 14px semibold: "Find Anywhere", "Recent Spaces", "Recent Tabs", "Recent Panes", "Agents", "Find by Clue"), then a search field filling the rest (30px high, radius 8, a search icon, the row count on the right as `7` or `3/7` while searching; its border is the accent color while you type). On Agents, a segmented control follows: Recent, Priority, Grouped. "Esc" sits at the far right, drawn as a hint you can click (see Mouse).
  - **Pills.** On All, the Filter shows in the search field, after the icon: one pill per dimension, in the order each dimension was first used (20px high, radius 6, 11.5px, on the selected background). One value reads as the value (`needs you`, `agent`), and a space as `in` and its name (`in payments-api`, or `in here (storefront)` for here); several read as the dimension and how many (`Status 3`, `Space 6`). A pill's tooltip lists its values, and a × at its end removes the dimension. While a Filter is applied the empty field reads "Type to search these" instead of "Type to search". No pills show on any other category.
  - **The Filter menu.** `⌃F` on All opens it under the header, over the top of the list, from the rail's edge to the dialog's: the chrome background, a bottom border and a shadow. A line per dimension, its name in dim 10.5px semibold in a 54px box (Status, Kind, Space), then its options, each a 22px chip with its letter in a key cap and its name: Status `n` needs you, `f` finished, `w` working, `i` idle; Kind `a` agent, `p` pane, `t` tab, `s` space; Space `h` here, named after the space you are in (`here (storefront)`), then every space applied, by its name and with no key cap (spaces have no letters of their own; there are too many), in Herdr's order, then `/` by name…. An applied option looks pressed: the selected background, an accent border, its key cap filled with the accent. The options wrap onto more lines when a line is full. When something is applied, a last line offers `x` clear all. A dim line under them says what the keys do.
  - **The space picker.** `/` in the menu puts the picker where the menu was: one line led by "Space", then every space Herdr lists, in its order, as a 22px chip with its name at 12px (8px padding a side, 6px apart), the letters the name matched in the accent. An applied space has the selected background; the framed one, which Enter takes, has an accent border. The chips run on in lines as wide as the panel leaves them (the list's width, less the panel's 12px padding a side and the 54px label box and its 6px gap), each line after the first under the first's chips; the navigator works out where each chip falls (see Watch out) and draws the lines itself. With no space by the name typed, the line reads "No space by that name". A dim line under it says what the keys do. Meanwhile the search field reads "Space name" when empty, an italic `in…` pill follows the pills, and the count reads the spaces listed over all spaces (`2/12`).
  - **The expanded view.** `←` with nothing typed, on All with a Filter applied, puts every condition where the menu was, each as its own chip, so `Space 6` shows which six. A line per dimension that has a condition, always in the order Status, Kind, Space (not the pills' order), led by its name in the menu's dim 54px box; then its conditions in the order they were added, each a 22px chip with its value at 12px as the picker draws its spaces (`needs you`, `agent`, `payments-api`, `here (storefront)`), on the selected background, as everything applied is. The framed chip, which `⌫` takes, has an accent border. A dimension's chips run on in lines as wide as the picker's and wrap there, the next dimension starting a line of its own; the navigator works out where each chip falls, as for the picker, and draws the lines itself. A dim line under them says what the keys do. The search field's pills stay as they are, one per dimension.
- **Rail** on the left, 60px wide with a right border: one 48×46 entry per category (All, Spaces, Tabs, Panes, Agents, Clues), a 16px icon over a 9.5px label. All's icon is four small squares; Clues' is the search glass. The current one has the selected background and an accent icon.
- **Table** filling the rest:
  - A 26px column head in 10.5px semibold capitals: NAME, LOCATION (CONTENTS on Spaces, and no such column on All), FOLDER, BRANCH, STATUS. A 1px divider sits left of every head but NAME.
  - Rows 30px high, radius 6. The selected row has the theme's selection background; any other row under the pointer has the theme's hover background, as a rail entry does, and the pointer is a hand over every row. Neither applies while a column is being dragged. Left to right:
    - the status glyph;
    - the program's icon in a 30px column (the tab icon on All's tab rows; on Clues, a colored clue label instead: `cmd`, `ssh`, `file`, `term`, `port`, `pid`);
    - the name, with matched letters in the accent color and semibold, and the row you are in now semibold. On All the name is led by its path in dim: `space › tab › ` for a pane or agent, `space › ` for a tab, nothing for a space, the tab by its Tab name (`storefront › 1 › zsh`); matched letters light up in the path too. An agent's last message follows in dim 12px. An unnamed tab's row, on Tabs and All, follows its name with its panes' Pane names in Herdr's order, joined by ` · `, in dim 12px (`1  fix cart rounding · zsh`), with matched letters lit as in the name; a named tab's row shows its name alone;
    - right after the name, before any pane list or last message, a small outlined tag (10.5px, radius 5, 16px high): `previous` on the row Enter goes back to, in the accent color with its outline at 55%; `current` on every row for where you are now, in the working color at 75% with its outline at 30% and a 6% fill, so it stays quiet. `previous` shows only while nothing is typed, on the row the list opens on, and on no row when every row is where you are; `current` shows typed or not, and on All that is the pane or agent, its tab's row and its space's row when they are listed. Clues' rows carry neither;
    - location ("space › tab", the tab by its Tab name) in muted 12px, folder and branch in dim 12px;
    - "needs you" (blocked color) or "finished" (done color) right-aligned in STATUS;
    - a 16px space badge: the space's first letter, white and bold, on the space's color.
  - **The pinned row.** On All, when the Filter leaves out the place Enter goes back to and nothing is typed, that row sits first anyway (see The Filter under How it behaves). Its name is in the muted color, where the other rows' are in the foreground, and never semibold; its path stays dim and its `previous` tag stays in the accent color. A 1px rule in the border color runs along its bottom edge, inset 8px from each end, drawn over the row so the row keeps its 30px.
  - **Column widths.** LOCATION, FOLDER, BRANCH and STATUS are each as wide as their longest value needs, and the name takes the rest.
    - The longest value is looked for in every row the category lists, whatever is typed, so the columns hold still while typing. Clues has rows only from its search, so there it is the rows found.
    - A column is never narrower than its own head, nor wider than 520px.
    - A row's name needs its indent, its path and itself, and a clue's reason. An agent's last message, an unnamed tab's pane list and the `previous` and `current` tags don't count: they show in what room is left.
    - When they can't all fit, the name comes first: it asks for what it needs, at most half the list's width. Then the folder gives way, down to its head, then the location, then the branch. STATUS never gives way to them, so its words stay whole.
    - A folder too long for its column is cut at its start (`…/payments-api/feat/webhook-retry`), since what tells two paths apart is at their end. Every other cell is cut at its end.
    - On a dialog too narrow even for the heads, LOCATION, FOLDER and BRANCH narrow in proportion to leave the name 200px, or what it asked for if that is less.
  - A linked worktree's space sits indented under its main checkout and reads "repo ⎇ branch".
  - Empty states read "Reading panes…", "Nothing matches" or "Nothing here yet". The exception is All with a query nothing matches, when Clues is one of the visible categories: it shows one selected row, a search glass and `Search Clues for "<query>"`; opening it (Enter or click) switches to Clues and leaves the query in the search field. Otherwise All shows "Nothing matches". Under a Filter, All offers no Clues row: it reads "Nothing matches under these conditions" with a query, and "Nothing under these conditions" without one when there is no pinned row either.
- **Footer**, 28px high on the chrome background with a top border: the keys worth knowing now as small key chips with dim labels (`⏎ open`, `↑↓ move`, `⇥ category`, `⌃S sort` on Agents, `esc close` at the right, which can be clicked like the header's "Esc" while it reads close, not while it reads `esc clear`; the other chips are plain labels). On All, `⌃F filter` joins them, and with a Filter applied and nothing typed, `← edit`, `⌫ remove` and `⌃U clear all` too (in vim-style navigation, `← edit` shows with a query typed as well). While the menu is open they read `a–z apply`, `⇧a–z apply, stay`, `/ space by name`, `x clear all` when something is applied, and `esc back`, a plain chip. While picking spaces they read `type space name`, `←→↑↓ move`, `⏎ apply, next` and `esc done`, a plain chip. While expanded they read `←→↑↓ move`, `⌫ remove`, `⇧⌫ remove line`, `⌃F add`, `/ space by name` and `esc back`, a plain chip. In vim-style navigation, `/ search` joins them, and the empty search field reads "/ to search". A broken `recall.json` shows its error here in the blocked color.

## How it behaves

- **Opening.** It opens on the category asked for, else the one used last, else the first. The selection starts on the first row that isn't where you are now, so Enter goes back; Clues' reason rows ("not in any pane", "nothing listening") are skipped too. When every row is where you are, the first is selected. The same rule picks the row again each time the query changes. It keeps aiming there until you move, because focus can settle after the first frame. Pressing the open key again closes it.
- **Tab name.** A tab goes by what Herdr calls it, in every Location and on its own row: the name someone gave it (by hand or by a mod), else its position in its space (`1`). A one-tab space still shows `1`, and a Tab name equal to a Pane name is shown as is. The pane a tab is about (its agent's, else its focused, else its first) gives a tab row its icon, folder and branch, not its name.
- **Pane name.** A pane has the same name in every category, agent rows included: its agent's title, else the title its program set, else its program's name (`zsh` for a bare shell), else its folder's last segment (only when Herdr doesn't know its program), else, for a mod's pane, the mod.
  - A title counts without the status mark in front of it: a leading run of characters that are neither letters, digits nor whitespace goes, along with the whitespace after it, but only when whitespace does follow. `⠐ Fix cart rounding` reads `Fix cart rounding` and `🚀 deploy` reads `deploy`; `[WIP] fix cart`, `#123 fix`, `⠐Fix` and `~/code` stay as they are.
  - A cleaned title is not used, and the next name in line is, when it is empty, only the terminal's address, path-like (starting with `~` or `/`, or a drive letter followed by `:\`), equal to the program's name or key in any letter case, or, when the program is a shell or an agent, shaped like a shell prompt (`user@host:` and then a path starting with `~`, `/` or `.`, the shape Clues reads as a shell back at its prompt). So an agent titled `~/code/payments-api` reads `Claude Code`, a zsh titled `user@host: ~/code/x` reads `zsh`, an agent whose pane was left titled `me@mac: ~/code/x` reads `Claude Code`, a zsh titled `git commit -m "fix a@b"` keeps its title, and an ssh pane titled `deploy@db1: ~` keeps its title too, since ssh is neither a shell nor an agent and the host tells two ssh panes apart. This follows Herdr's own agents list, except that Herdr drops every leading non-letter (`[WIP] fix` becomes `WIP] fix`) and rejects `@` in any title (every ssh pane becomes `ssh`).
  - An agent's row uses its pane's Pane name and hidden titles when its pane is listed, so one pane never reads two ways; it works its own out only when Herdr doesn't list the pane.
  - Clues tells an editor from a terminal by the title Herdr reports, not by the Pane name (a pane titled `nvim` is named `Neovim` and still reads as a file).
- **Keys.**

  | Key | Action |
  | --- | --- |
  | Enter | Go to the row: `space.select`, `tab.select` + `pane.focus`, or `agent.focus` |
  | Up / Down, Ctrl+P / Ctrl+N | Move, wrapping around |
  | Tab / Shift+Tab | Next / previous category |
  | Ctrl+S | Agents only: cycle Recent, Priority, Grouped |
  | Ctrl+F | All only: open the Filter menu |
  | Ctrl+U | Clear the search; with nothing typed, on All, clear the Filter |
  | Backspace | With nothing typed, on All: remove the last pill, its whole dimension |
  | Left | With nothing typed, on All with a Filter applied: expand the pills (below) |
  | Escape | Clear the search, then close; the Filter stays |
  | Ctrl+C | Close |

  Typing searches. Binding a movement key to a letter in `recall.json` turns on vim-style input: `j` `k` move, `h` `l` switch categories, `/` starts searching, and Escape leaves the search first. Ctrl+F, Ctrl+U and Backspace on an empty search work in its navigation mode too, and so does Left, which there expands whenever a Filter is applied, typed or not: navigation has no cursor.

  Left expands from the start of the search field, and Recall takes the start to be an empty query. Herdr's search field reports where its cursor is only from Herdr 0.1.16 (`selected_range`), older Herdrs in CI's range cannot, and the field takes Left before the dialog hears it, so expanding at the cursor's start with a query typed would mean taking every Left from the field and moving its cursor by hand. With a query typed, Left moves the cursor as usual.

  In the Filter menu, which takes every key while it is open:

  | Key | Action |
  | --- | --- |
  | `n` `f` `w` `i` | Status: needs you, finished, working, idle. Apply it, or remove it when applied, and close the menu |
  | `a` `p` `t` `s` | Kind: agent, pane, tab, space, the same way |
  | `h` | Space: here, the space you are in, the same way |
  | Shift + one of those letters | The same, and the menu stays open for the next |
  | `/` | Pick spaces by name (below) |
  | `x` | Clear every condition and close; offered only when something is applied |
  | Escape, any other key | Close the menu and change nothing |

  The letters are fixed. Nothing the menu takes types into the search or switches category, so its `h` and `l` are not vim-style keys.

  While picking spaces, the search field asks for a space's name: the query is set aside, and typing narrows the spaces listed under it by Recall's fuzzy match (the query syntax below, on the name), the ones where the name appears unbroken first, each group in Herdr's order. Each new letter frames the first space listed. The picker takes every key that does not type the name:

  | Key | Action |
  | --- | --- |
  | Enter | Apply the framed space, or remove it when applied, and frame the next one; at the last the frame stays, so Enter again removes it |
  | Right / Left, Ctrl+N / Ctrl+P | Frame the next / previous space, wrapping around |
  | Down / Up | Frame the space on the line below / above as drawn whose middle is nearest the framed one's; nothing when there is no such line |
  | Escape, or Backspace on an empty name | End picking and put the query back as it was; the spaces applied stay |
  | Any other key that types nothing | Nothing |

  It is the same in vim-style input: the name is typed into the field, so `j` and `k` type there.

  Expanded, the view takes every key but one that types. It starts with the frame on the last chip, the one nearest the search field as drawn, and walks the chips line by line, Status, Kind, Space:

  | Key | Action |
  | --- | --- |
  | Left / Right | Frame the previous / next chip, across lines; Left on the first does nothing, Right past the last returns to the search field |
  | Down / Up | Frame the chip on the line below / above as drawn whose middle is nearest the framed one's; nothing when there is no such line (the picker's rule) |
  | Backspace, Delete | Remove the framed condition; the frame stays in place, on the chip that took its place, or the one before when it was the last. Removing the last condition returns to the search field |
  | Shift+Backspace, Shift+Delete | Remove every condition on the framed chip's line, its whole dimension; the frame goes to the line that took its place. Nothing left returns to the search field |
  | Ctrl+F | Open the menu, to add |
  | `/` | Pick spaces by name, to add |
  | Escape, Enter | Return to the search field |
  | A key that types | Return to the search field and type it into the query |
  | Any other key | Nothing: Tab, Ctrl+U, Ctrl+C and the rest are the view's while it shows |

  In vim-style navigation a key that types returns to the list and is then the navigation's own: `j` moves, `h` switches category.
- **Mouse.**
  - Click a row to go there, or a rail entry to switch category.
  - Click an option in the Filter menu to do what its letter does (and close the menu): an applied space is removed, `/` starts picking, and `x` clear all clears. Click a space in the picker to apply it, or remove it when applied, and end picking, the query back as it was. Click a pill to open the menu, or its × to remove its dimension (while expanded, the view stays, as Shift+Backspace leaves it). Click a chip in the expanded view to remove its condition and return to the search field. Each option, each space in the picker, each chip in the expanded view, each pill and each × has its own element `id`, and a click on them goes no further: not to the pill under a ×, nor to a row under the menu, the picker or the expanded view.
  - Click "Esc" in the header, or the `esc close` chip in the footer, to close the dialog the way Ctrl+C does: at once, even with a query typed, and without Escape's clear-the-search-first step. Both look like the Esc hint of Herdr's own picker: a little padding and rounding in dim text, and under the pointer the theme's hover background with foreground text and a hand pointer. Each has its own element `id`. The header's "Esc" always closes. The footer's chip takes a click only while it reads `esc close`: with a query typed it reads `esc clear` and is a plain chip, and while the search field is being edited its tail chip is Ctrl+C's and takes none. No other footer chip takes a click.
  - Drag the divider left of a head to set that column's width, between its head's width and 520px. A press that doesn't move sideways changes nothing. Double-click the divider to let the column fit its content again.
    - The columns are first fitted as if nothing had been dragged; a dragged column is then drawn at its width, and the name gives or takes the difference, so the divider stays under the pointer and the other columns stay as they were.
    - The name gives down to 200px, or to what it asked for if that is less. Past that, the columns that weren't dragged give way, the folder first, and a dragged column narrows only after them, never past its head. While that happens a dragged divider may not sit under the pointer.
    - Dragged widths are kept for next time, for the columns dragged only, as designed-size px, so a kept width scales with the text.
- **Text size and font.** The dialog follows Herdr's interface text size (`settings().ui_font_size`, 13px today) and interface font. In `recall.json`, `font_size` gives it a size of its own (the size of a row's name, in px at zoom 1) and `font` a family of its own. Everything in the dialog is drawn at that size ÷ 13 of its design: text, rows, icons, column widths and spacing. The 1px borders and the dialog's own size stay. The scale is held between 0.5 and 3, the range of Herdr's zoom, which still multiplies on top as it does for every mod. A `font_size` that isn't a positive number, or a `font` the machine doesn't have, is ignored without an error.
- **All.** One row per destination:
  - every agent, standing for the pane it runs in;
  - every pane without an agent;
  - every tab with more than one pane;
  - every space with more than one tab, and no space rows at all when there is only one space.

  With nothing typed, agents and panes come first, then tabs, then spaces. Within each, the focused rows come first, most recently focused first, then the never-focused ones by status: blocked, done, working, idle, none, ties in Herdr's order. Typing narrows that same list, so it only shrinks, and the count reads `n/total` with the untyped total.
- **The Filter.** All's Filter is a set of conditions on three dimensions, Status, Kind and Space, that limit what All lists before the query.
  - **It is remembered between opens.** The conditions are kept each time they change, and the next open applies them from its first frame, whichever category it opens on; only the conditions are kept, never the menu, picking or the query, so every open starts with the query empty and the menu closed. On open a kept space that no longer exists is dropped, here is kept as here, and a value that is not a known status, kind or space is dropped; the rest apply in the order they were kept. There is no setting for a default Filter and none to turn remembering off: clearing the Filter is how to forget it.
  - A Status condition keeps a row by its own status (a tab or a space by its own, not its panes'); a row with no status passes none. A Kind condition keeps a row by its kind: agent, pane, tab or space. A Space condition keeps the rows that live in that space, its own row included; a linked worktree is a space of its own, so its main checkout's condition does not keep it.
  - Here is kept as here, not as a space: it is the space you are in each time the list is built, so the same condition follows you from space to space.
  - Conditions in one dimension keep a row that meets any of them; conditions in different dimensions must all be met.
  - The query then searches only the rows the Filter leaves, in the same two tiers and the same untyped order (ADR 0002). The total is the rows the Filter leaves and the count the matches among them, so `n/total` reads against that total.
  - **The previous place stays first** (ADR 0003). `⌘E` `⏎` is pressed without looking, so a Filter left applied must not send it somewhere else. The previous place is the first row of All's untyped, unfiltered order that is not where you are. When a Filter is applied, nothing is typed and the previous place does not pass, that row is listed first anyway, pinned: it carries its `previous` tag, it is the row selected on open, it is drawn apart from the rows the Filter leaves (see The pinned row), and it is outside the count and the total. Opening it goes there, as any row does.
    - Typing removes it, since a query shows only what the Filter and the query leave; clearing the query brings it back.
    - When the previous place passes the Filter there is no pinned row: it is already the first row that is not where you are, and the list opens on it as it would without the Filter.
    - When there is no previous place (every row is where you are), there is no pinned row.
    - When the Filter leaves nothing else, the pinned row is the only row and the count reads `0`.
  - The columns fit what All lists without the Filter, so applying one does not move them.
  - Every other category lists what it does without one, and `⌃F` does nothing there.
- **Agent status.**
  - working: a spinner in the working color;
  - blocked: a ● in the blocked color, plus "needs you";
  - done: a ● in the done color, plus "finished";
  - idle: a ○.

  In every category, Recent puts the focused rows first, most recently focused first, then the never-focused ones by status (blocked, done, working, idle, none), ties in Herdr's order; a linked worktree space still nests under its main checkout. Agents sort by Recent (that rule), Priority (blocked, done, working, idle; latest change first within each) or Grouped (Herdr's own space, tab and pane order).
- **Search.** fzf's extended-search syntax (see Query syntax below), every term matching some field:
  - spaces by name, folder, branch, machine and status word;
  - tabs by Tab name, what they run, their space, folder, their panes' Pane names (a named tab too, though it doesn't show them), branch and status word, and by the titles Herdr reported for their panes when those aren't the names shown (as for panes, next), after the fields the row draws;
  - panes and agents by name, "space › tab", folder, program, branch and status word, and by the title Herdr reported when that isn't the name shown (`~/code/payments-api`, `user@host: ~`, `⠐ Fix cart rounding`), so a cleaner name costs no search results. The field comes after the ones a row draws, so a term found in both lights the name.

  The status word is what the STATUS column shows: "needs you" for blocked, "finished" for done. An agent's last message is not searched. Matching a branch, status word, machine or a title that isn't the name highlights nothing; letters light up only in the name, the path and a tab's pane list.

  All searches each row as its own category does. Typing sorts the matches into two tiers (ADR 0002):
  - first the rows where every term appears unbroken (as one run of letters, smart case) in some field, then the rest;
  - each tier keeps the order the list had with nothing typed: All's resting order, recency, or on Agents the chosen sort (Recent, Priority or Grouped). So one more letter never swaps two rows that stay in one tier;
  - the fuzzy score orders nothing, and the name gets no bonus. It only places highlights: a term that appears unbroken lights that run (the best-placed one, at a word start if there is one), else its best fuzzy alignment; when fields tie, the name wins.

  Query syntax, as fzf 0.73's extended-search mode, which is the reference for edge cases:
  - terms split on whitespace and all must match; `\ ` is a literal space;
  - `'abc` matches `abc` unbroken; `'abc'` matches it with both ends at word boundaries (next to the field's edge or a character that is neither a letter nor a digit, `_` included), so `'api'` matches `payments-api` and not `rapid`;
  - `^abc` and `abc$` anchor to the start or end of any one field (fzf has one line, a row has several); `^abc$` matches a field that is `abc`;
  - `!abc` drops rows where `abc` appears unbroken in any field; `!^abc`, `!abc$` and `!'abc'` negate those kinds, and `!'abc` negates a fuzzy match, as in fzf;
  - `|` between terms means OR, binding tighter than the spaces between groups; a `|` with no term before it is a term, and one at the end is ignored;
  - an operator with nothing after it (`!`, `'`, `^`) filters nothing yet;
  - smart case: a term with an uppercase letter matches case exactly.

  With the tiers: exact and anchored terms count as unbroken, negated terms don't count, and in an OR group the alternative that matched decides (one that appears unbroken, if several match). Negated terms highlight nothing.

  Clues keeps its own order. On Clues:
  - a plain query also finds text panes printed;
  - a prefix and one space narrows it: `cmd`, `ssh`, `file`, `term`, `port`, `pid`;
  - `.` searches only printed text;
  - the text after a prefix uses the query syntax: on commands and ssh hosts as anywhere, and on printed text line by line, where a plain term must appear as typed (as if quoted), every term must hold in the same line, and `^` and `$` hold at the line's ends. A line over 1,000 characters counts as several of that length: a word or two terms on both sides of a cut aren't found together, and `^` and `$` hold at the cut too. The row shows the first such line, around the first term that matched; `port` and `pid` take a number;
  - `ws`, `tab` and `pane` are plain text, not list switches, and a pane's folder is no clue (All and Panes search it);
  - with nothing typed it lists each pane's command and ssh clues;
  - a command shows on one line, its line breaks read as spaces (an agent can be started with a whole prompt), and is listed and searched by its first 300 characters.

  Clues re-reads what panes run every 10 s and the buffers of new panes every 30 s while it shows. A round still running is not started again, the two kept apart, but only until it has run 30 s: `hc` has no timeout, so a call that never settles must not freeze Clues, and the next due tick then starts a new round. What a round it replaced brings back late is dropped, never written over the newer round's data. A round that fails (a program hangs past its 5 s, can't start, or exits with an error) keeps what the last good round found. The process table and the listener list are kept apart: `ps` answering replaces the table and `lsof` answering replaces the listeners, and each keeps its last good value when its own program fails, or stays empty when there is none. A tick with no round due starts nothing.
- **Jumping back without the dialog.** `recall.previous-tab`, `-pane`, `-agent` and `-space` go to the most recently focused one that still exists and isn't where you are, across spaces.

## Built from

CI checks Recall with `herdr-app check` on the five latest Herdr releases from 0.1.10 on; the Done when list was last walked through by hand on Herdr 0.1.15; the install script checks no version.

- **One mod**, `mods/recall/`:
  - `mod.json`: `{ "place": "none", "title": "Recall", "overlay": { "kind": "dialog", "width": 0.74, "height": 0.7 } }`;
  - `main.js`: the view and its state;
  - `ui.js`: the drawing, tested by the command below against a stand-in for Herdr's runtime (`tests/herdr-runtime.mjs`);
  - `lib/`: pure functions, tested with `node --test 'tests/*.test.mjs'`:
    - `listview.js` for what a category shows: its rows with their highlights, the total, the opening selection and which row is previous, All's under its Filter with the previous place pinned when the Filter leaves it out;
    - `filter.js` for the Filter: which rows its conditions keep, what each key and click does to it (a reducer from a state, `{ conditions, mode }`, with the name typed and the framed space while picking, or the framed condition while expanded, and an event to the next state), its pills, its menu, the spaces the picker lists, the expanded view's lines, the conditions kept from last time read against the spaces that exist, moving a frame a line up or down among wrapped chips, and what the dialog says of the Filter (the search field's placeholder and count, an empty list's text, the line under the panel, the footer's keys), so the mod and the site's demo say the same;
    - `chipflow.js` for where wrapped chips fall in the panel under the header, the picker's and the expanded view's: each one's line and horizontal middle, from the widths textwidth.js works out;
    - `items.js` for the rows of each category, All's included;
    - `clues.js` and `clue-extract.js` for Clues;
    - `clues-refresh.js` for Clues' data refresh (the pane-state and buffer rounds), run with Herdr's `exec` and `hc` handed in;
    - `fuzzy.js` for search;
    - `mru.js` for recency;
    - `config.js` for `recall.json`, and how the footer names a key;
    - `columns.js` for location text, the room each column needs, how wide the list is and how wide each column is drawn;
    - `textwidth.js` for how wide a text is drawn;
    - `look.js` for the text scale, the font and the tags' faded colors;
    - `tracker.js` for the tracker's window;
    - `worktrees.js` for worktree grouping;
  - `icons/`: `spaces`, `tabs`, `panes`, `agents`, `all` and `search` SVGs (`search` is Clues' icon and the search field's).
- **Two roles of one mod**, told apart by `props().role`:
  - **The tracker** is a kept, frameless window, 2px a side (`key: "recall-tracker"`, `keep: true`). It carries its size in its props; a tracker kept at another size reopens itself at this one. Its render records every focus change, as space, tab, pane and agent, into shared `recall.history`. It answers `recall.open`, `recall.open-<category>`, `recall.open-agents-<sort>` and `recall.previous-*` from `nextCommand()`.
  - **The navigator** is the dialog. Opening it opens the tracker, so one open starts tracking.
- **A `keys.json` snippet**, merged into the person's keys:

  ```json
  { "global": { "cmd-e": "mod.open:recall" } }
  ```

- **`herdr` functions:** `spaces`, `panes`, `agents`, `terminals`, `focused`, `theme`, `settings`, `fonts`, `props`, `run`, `shared`, `setShared`, `openOverlay`, `closeOverlay`, `nextCommand`, `home`, `appHome`, `readTextFile`, `exec` (with a `timeout`), `hc`.
- **Commands run:** `space.select`, `tab.select`, `pane.focus`, `agent.focus`.
- **Shared state:**
  - `recall.history`: recency;
  - `recall.open`: the open dialog's heartbeat, every 1.5 s;
  - `recall.last`: the last category;
  - `recall.filter`: All's Filter, its conditions as `[{ dim, value }]` in the order they were added (here as `@here`), or null when there are none; written when they change;
  - `recall.widths`: the widths of the columns the person dragged;
  - `recall.look`: the font and size `recall.json` asked for last time;
  - it reads `space.colors`, as Herdr's own mods keep it, so badges match the sidebar.
- **Programs run** (all local; nothing reaches the network):
  - `git -C <folder> rev-parse --path-format=absolute --show-toplevel --git-common-dir` for each local space, to find worktrees, given 5 000 ms (a space whose probe fails is left ungrouped);
  - for Clues: `hc get <t> --json` and `hc read <t> --lines 3000` for each terminal (`hc` has no timeout option), `ps -eo pid=,ppid=,command=`, and `lsof -nP -iTCP -sTCP:LISTEN -F pn` (else `/usr/sbin/lsof`: both are tried until an lsof has answered in this dialog, whatever its exit code, and then only that one is; Herdr's error doesn't tell a timeout from a program that can't start, so an lsof that only ever times out is still followed by the other each round), each of `ps` and `lsof` given 5 000 ms.
- **Settings:** `~/.config/herdr-app/recall.json`, optional:
  - `categories`: which categories show, in order: `all`, `spaces`, `tabs`, `panes`, `agents`, `clues` by default, with `workspaces`, `workspace` and `ws` read as `spaces`, `others` read as `clues` (as are `recall.open-others` and `recall.open-clues`), unknown names dropped, the first of a duplicate kept and an empty list showing only All; `tabs`, the earlier name, is read only when `categories` is absent;
  - `keybindings`: `next_category`, `previous_category`, `move_up`, `move_down`, `select`, `dismiss`, `force_quit`, `backspace`, `filter` (open the Filter menu, `ctrl-f` by default) and `clear` (clear the search, then the Filter, `ctrl-u` by default), each a list of keys in Herdr's spelling or `C-p` / `S-Tab` style; each action defaults on its own, except that `filter` and `clear` left out do not take a default key that another action given in `recall.json` already has (a `move_up: ["ctrl-u"]` keeps `ctrl-u`, and `clear` has no key until it is given one), and a malformed table falls back to every default;
  - `font_size` and `font`: the dialog's own text size and font family (see Text size and font).
- **Art:** the six icons above, and the spinner from the shipped `mods/workspace-chrome/spinner.svg`.

## Watch out

- **Install by copying the folder, not symlinking it.** Herdr before 0.1.15 loads no icons from a linked mod folder. Whether Herdr reloads a linked folder when a file is saved is unverified. The agent install route copies anyway.
- **Copies of a mod share the top of the file, not their instances.** The top of a mod's file runs once and is shared by its copies, and each copy has its own instance. The dialog and the tracker are separate instances, and a crash loses module state, so the dialog still announces itself in shared `recall.open` with a heartbeat. A second open within 4 s is a toggle, and a crash leaves nothing stuck.
- **The search field takes keys before `on_key_down` does,** and so does Tab focus traversal. Bind the category, close, Filter-menu and clear keys with `cx.bind_keys` in both `RecallNavigator` and `RecallNavigator > Input`, and handle them with `on_action`. Printable keys stay with `on_key_down`, since whether they type or move depends on the mode.
  - Backspace and Left on an empty query are the field's too, and they delete nothing and move the cursor nowhere. While the field shows pills and the query is empty, give the search field a key context of its own (`RecallPills`) and bind Backspace and Left under `RecallPills > Input`; everywhere else the field keeps them and deletes and moves its cursor as usual.
  - While the Filter menu is open, move the keyboard to the dialog's own focus handle, so letters reach `on_key_down` instead of typing, and send every bound action (Escape, Tab, Ctrl+C, the menu key itself) to the menu first, which closes it. Move the keyboard back to the field when the menu closes.
  - Expanded, do the same: the keyboard on the dialog's handle, so Left, Right, Backspace, Delete, Enter and `/` reach `on_key_down`, and every bound action goes to the view first. A key that types then reaches `on_key_down` and not the field: put the character it types (the event's `key_char`, else the keystroke's own) at the end of the query, move the keyboard back to the field, and put the field's cursor at the end (`set_selected_range`), so the next key types after it.
  - While picking spaces the keyboard stays in the field, which types the name, and the field takes Left, Right and Enter first (Up and Down reach `on_key_down`). Give the field a key context of its own while picking (`RecallPicking`, or `RecallPickingEmpty` while the name is empty) and bind Left and Right under both `… > Input`, and Backspace under `RecallPickingEmpty > Input` only, so with letters typed it deletes one. Enter arrives as the field's `submit`: hand it to the picker first. On Herdr 0.1.18 that same Enter reaches `on_key_down` as well, so ignore it there while picking, or one press applies the framed space and the next one too. Every other bound action goes to the picker first too, which takes it and does nothing but on Escape.
- **An input's placeholder is set when the input is made, and only then.** Make one search field per placeholder ("Type to search", "Type to search these", "Space name") in `init`, draw the one the Filter calls for, and hand it the query, or while picking the name, and the keyboard when it changes. Only the drawn one's edits count, and while picking they are the name's, so the query waits untouched for picking to end.
- **Focus the search field again 250 ms after opening.** The first focus can be lost.
- **Use `v_virtual_list` with the row's height (30px, to scale) and `track_scroll`, not `uniform_list`.** A `uniform_list` ignores `track_scroll` (`herdr-app check` warns about it), so `scroll_to_item` does nothing and a selection moved past the visible rows goes off screen.
- **Give every element with a `hover` style an `id`, each row its own.** Herdr draws a frame for a pointer that crosses onto an element only when the element has one. Without it the hover background still shows, but only on the next frame something else asks for (the search field's cursor blinks about twice a second), so the light trails the pointer by up to half a second.
- **Keep Clues' search inside Herdr's render limit.** Herdr interrupts a render after about 50 ms, drawing included, and the dialog then shows "This view could not be re-rendered" for as long as the query stays. Search pane by pane for about 12 ms a frame, and a long buffer in steps of about 2,000 characters, since one pane can take longer than a render on its own. Cut a line longer than 1,000 characters into pieces, each searched as a line. Take at least one step each frame, and draw again while anything is left, also after a frame that was interrupted. Keep a pane's matching line until the query or its text changes, whatever its title and status do meanwhile, since an agent's title can change several times a second. Should a step be interrupted all the same, count that pane's text as searched, so the next frame doesn't fail on it again. Node is many times faster than Herdr's engine, so time this in `herdr-app check`.
- **The dialog only hears pointer moves while the pointer is over it.** A column resize ends when the pointer leaves the dialog.
- **The tracker only records from its first open.** Recency starts empty after installing.
- **Give the tracker's window a size above 1.** Herdr reads an overlay's width or height of 1 or less as a share of its own window, and a window overlay keeps the scrolls and presses over it. At 1 × 1 the tracker covers the whole window, unseen: clicks on spaces and panes do nothing, the wheel doesn't scroll terminals, and any drag moves the tracker instead.
- **The dialog's size is fixed by `mod.json`.** Larger text, or a higher zoom, leaves fewer rows and less width. Give the name column its minimum width and let LOCATION, FOLDER and BRANCH shrink, or they squeeze the name out on a small window.
- **Herdr gives a mod no way to measure text.** Work a text's width out from its characters: sum Geist's widths per character, as Herdr lays them out (measure them by drawing each one ten times in a box and reading a screenshot), and add 2% and 1px, since the sums come out up to 1.5% under what is drawn. Semibold is as wide as regular. When the dialog is drawn in another font, count each letter as 0.62 of the text size and a CJK character as the text size.
  - The space picker and the expanded view wrap their chips by the same widths, so Up and Down know which line each chip is on: lay the chips out left to right in the panel's room (a chip that does not fit after the others starts the next line; one wider than the room sits alone), and draw each line as its own row rather than letting Herdr wrap them, so the lines drawn are the lines worked out. The expanded view lays each dimension's chips out on its own, from a new line, and numbers the lines down the whole view. The room is the list's width as designed (see the next item), less the panel's 1px left edge, 12px padding a side, and the 54px label box and its 6px gap.
- **Fit the columns to the list's width as Herdr measures it.** Give the table beside the rail an id and `on_size_change`, and draw again only when what it reports changes. It reports the window's px: divide by Herdr's zoom (the zoom enlarges what is in the window, not the window) and by the dialog's scale. The report comes after the frame it was laid out in, so draw the first frame from `window.viewport_size().width`: the dialog's 74% of it, divided by the zoom, less 2px of border, divided by the dialog's scale, less the 60px rail. Do the same in a frame whose window width, zoom or scale differs from the last report's, or that frame is drawn at the old width. On Herdr 0.1.15 the two agree within 1px. A row then spends 24px on its ends, 56px on its status glyph, icon and badge, and 8px on each gap.
- **`recall.json` is read after the first frame.** Keep the font and size it asked for in shared `recall.look` and draw the first frame from that, or the dialog opens at Herdr's size and jumps.
- **Disclose before installing:** the mod runs programs (`exec`, `hc`) and reads terminal buffers. It reads nothing outside the app home besides what those programs report.

## Done when

- `node --test 'tests/*.test.mjs'` passes, and CI's `herdr-app check` passes on every Herdr version in the range.
- The Herdr version named as walked through by hand (here, in both READMEs and on the site) is the one this list was last walked through on, in the running app.
- After the first `⌘E`, going from tab A to tab B and pressing `⌘E` opens with A's row selected, and Enter returns to A. Pressing `⌘E` twice closes the dialog.
- In Spaces, Tabs, Panes, Agents and All, with nothing typed, the selected row's name is followed by `previous` in the accent color and no other row's is; typing hides it and clearing the query brings it back. Every row for where you are reads `current` in a faint yellow, typed or not (on All, the pane or agent, its tab and its space). Clues' rows carry neither, and neither tag moves the columns.
- With the tracker running, a click on a space still switches to it and the wheel still scrolls a terminal; `windows.json` keeps `recall-tracker` at 2 × 2.
- `recall.previous-tab` jumps back to the previous tab even when it is in another space.
- On Agents, a blocked agent reads "needs you" and Ctrl+S cycles Recent, Priority and Grouped.
- Clicking a column head changes nothing: no sort, no ▲ or ▼.
- Clicking "Esc" in the header, or `esc close` in the footer, closes the dialog (the footer one only while it reads close, so not with a query typed; the header one always), and the next `⌘E` opens as usual. Both light up under the pointer; the other footer chips do nothing when clicked.
- With nothing dragged, a category whose longest values fit beside the name shows every one of them whole, and typing doesn't move the columns.
- Dragging LOCATION's divider widens it; the width is still there after reopening, and a double-click lets it fit its content again.
- With `"font_size": 19.5` in `recall.json`, the dialog draws everything one and a half times as large, from its first frame once it has been opened before; without it, the dialog looks as it does at 13px.
- On a window too narrow for every column, or at a high zoom, the name still shows, the folder is cut at its start before the location or the branch narrow, every column is lined up under its head, and "needs you" is whole.
- All lists each pane or agent once, led by its `space › tab › ` path, with no LOCATION column; a tab with one pane and a space with one tab have no row of their own.
- In an unnamed tab, All reads `space › 1 › …` and LOCATION `space › 1`, as Herdr's tab bar numbers it; a named tab reads its name there. On Tabs, an unnamed tab's row reads `1` with its panes' names after it in dim, and typing a pane's name lights those letters; a named tab's row shows its name alone.
- An agent titled `⠐ Fix cart rounding` reads `Fix cart rounding` on Panes, Agents and All, and in its tab's pane list; one titled `~/code/payments-api` reads `Claude Code`, a zsh titled `user@host: ~/code/x` reads `zsh`, an ssh pane titled `deploy@db1: ~` keeps its title, and `[WIP] fix cart` is kept whole. Typing `payments` still finds the agent titled `~/code/payments-api` and lights nothing, and on Tabs it finds the tab holding that pane and lights nothing. A zsh titled `git commit -m "fix a@b"` keeps its title, and an agent whose pane was left titled `me@mac: ~/code/x` reads `Claude Code`.
- In Clues, `port <n>` for a running dev server lists the pane that started it.
- While Clues is still filling in rows, moving the selection keeps it on the pane chosen, also when rows come in above it.
- With dozens of panes holding long output, typing a word in Clues fills the rows in without "could not be re-rendered", and so does Tab around the categories and back with the query left in the field.
- Typing puts rows where the term appears unbroken above rows that match by scattered letters, each group in its untyped order, and the selection skips the row you are on unless it is the only match.
- On All, `^pay` finds the rows located in a space named `payments-api`, `'api'` doesn't find a pane titled `rapid`, and `!zsh` drops the shell panes and the tabs holding one.
- On All, `⌃F` `n` leaves only the rows that need you, a `needs you` pill shows in the search field, the count reads their number, and typing searches only them; the columns don't move. `⌃F` `⇧N` `f` leaves needs you and finished under one `Status 2` pill, whose tooltip names both. `⌃F` then `j`, `l` or Escape closes the menu and changes nothing, and types nothing.
- With a Filter applied and nothing typed, Backspace removes the last pill whole, in the default input and in vim-style navigation alike; with a query typed it deletes a letter. `⌃U` clears the query, then the Filter. Escape clears the query, then closes, and the Filter stays.
- On All, `⌃F` `n` `⌃F` `h`, type `cart`, close and reopen: the dialog opens with the `needs you` and `in here (<its name>)` pills from its first frame, in that order, the query empty and the menu closed. Reopening from another space, here is that space. Apply a space by name, close that space, and reopen: its condition is gone and the rest still apply. `⌃U` with nothing typed, close and reopen: no Filter.
- Clicking a menu option applies it and closes the menu; clicking a pill opens the menu; clicking a pill's × removes it, without opening the menu. Each menu option and each × lights up under the pointer at once; the pill itself does not light.
- On Spaces, Tabs, Panes, Agents and Clues, `⌃F` does nothing and no pills show.
- On All, `⌃F` `h` leaves the rows of the space you are in, under an `in here (<its name>)` pill; going to another space and reopening, the same pill leaves that space's rows. A linked worktree's rows are not its main checkout's.
- On All with `cart` typed, `⌃F` `/` empties the field to "Space name" and lists every space in Herdr's order, the count reading `n/n`; typing `api` lists the spaces holding those letters, the ones with `api` unbroken first, and the count reads matches over spaces. Enter applies the framed space, that one only, and frames the next; Enter again applies that one too. Left, Right, Up and Down move the frame, Up and Down by the lines as drawn, also on a narrow window and at a high zoom. Escape, or Backspace with the name empty, ends picking with `cart` back in the field, and the menu (`⌃F`) then shows both spaces pressed. Clicking a space applies it and ends picking. Each space lights up under the pointer at once.
- On All with `⌃F` `⇧N` `⇧F` `a` and two spaces picked, nothing typed: `←` puts a Status line (`needs you`, `finished`), a Kind line (`agent`) and a Space line (both spaces) under the header, the last space framed, while the search field still shows its three pills. Left, Right, Up and Down move the frame, Up and Down by the lines as drawn; Right past the last chip returns to the field. Backspace removes the framed one and frames the chip that took its place; Shift+Backspace on `finished` removes the Status line. `⌃F` opens the menu and `/` starts picking. Escape or Enter returns to the field, and typing `c` returns with `c` in the field, the cursor after it. Clicking a chip removes it. Each chip lights up under the pointer at once. With `cart` typed, `←` moves the cursor; in vim-style navigation it expands, `cart` typed or not.
- On All, go from a shell pane to an agent, then `⌃F` `a`: the shell pane's row sits first, selected, tagged `previous`, its name dimmer than the agents' with a rule under it, and the count reads only the agents. Enter goes back to the shell pane. Typing removes the row, and clearing the query brings it back. With `⌃F` `p` instead, the shell pane passes, and the list opens on it with no rule.
