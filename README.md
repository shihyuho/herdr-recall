<p align="center">
  <a href="https://shihyuho.github.io/herdr-recall/">
    <img src="assets/icon.svg" alt="herdr-recall" width="120" />
  </a>
</p>

<h1 align="center">herdr-recall</h1>

<p align="center"><strong>Which tab was that agent in again?</strong></p>

<p align="center">
  <a href="https://github.com/shihyuho/herdr-recall/actions/workflows/herdr-check.yml"><img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fshihyuho.github.io%2Fherdr-recall%2Fbadge.json" alt="Herdr mod, the Herdr versions CI checks it on"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <a href="https://shihyuho.github.io/herdr-recall/"><img src="https://img.shields.io/badge/live_demo-df372b" alt="Live demo"></a>
</p>

<p align="center">
  <b>English</b> ·
  <a href="README.zh-TW.md">繁體中文</a>
</p>

A recent + fuzzy switcher for the [Herdr](https://herdr.dev/) app, in the spirit of IntelliJ's "Recent", searched with [fzf](https://github.com/junegunn/fzf)'s syntax. Press `⌘E`, then `⏎`, and you're back where you were a moment ago.

![Recall's Agents list filtered by "red": "Plan the Redis upgrade" matches unbroken and comes first, then the rows that match only by scattered letters](preview.png)

- **Back in two keys.** `⌘E` lists every space, tab, pane and agent, most recent first, and opens on the one you were in just before this one, so `⏎` takes you back.
- **Agents that need you stand out.** Each row shows where it lives, its folder, its branch, and whether an agent there needs you or has finished. Rows you have never been to follow the ones you have, those that need you first.
- **Fuzzy search, fzf syntax.** Type to narrow any list by anything a row shows: its name, where it lives, folder, branch, "needs you" or "finished", a remote space's machine. `'exact`, `'whole-word'`, `^start`, `end$`, `!exclude` and `this | that` work as in fzf (see **Search syntax** below). Rows where every term appears unbroken come first, and both groups keep the list's own order, so rows don't trade places as you type.
- **Filter before you type.** On All, `⌃F` `n` keeps only what needs you, `⌃F` `a` only agents, `⌃F` `h` only the space you are in, and `⌃F` `/` picks spaces by name; typing then searches inside what is left. The Filter stays until you clear it, and `⌘E` `⏎` still takes you back (see **The Filter** below).
- **Find a pane by what it's doing.** In Clues, `port 5173` finds the pane that started your dev server. It also finds a pane by the command it runs, the host it is ssh'd into, the file it has open or the text it printed. To do that, Recall runs `git`, `ps` and `lsof` and reads pane buffers on your machine; nothing leaves it.

## Install

Recall needs the Herdr app, with `herdr-app` on your `PATH`. CI loads it with `herdr-app check` on the five latest Herdr releases, the ones the badge above names; [RECIPE.md's Done when list](RECIPE.md#done-when) was last walked through by hand on **Herdr 0.1.15**. The install script checks no version.

**With your agent.** Ask your agent in Herdr to add the mod at `github.com/shihyuho/herdr-recall`. It copies `mods/recall/` into place, adds the `⌘E` key from [`keys.json`](keys.json) to yours (asking first if you already use it), and runs `herdr-app check`.

**With the script.** It needs `rsync`.

```bash
git clone https://github.com/shihyuho/herdr-recall.git
cd herdr-recall
./install.sh
```

Then bind a key in `~/.config/herdr-app/keys.json`:

```json
{
  "global": {
    "cmd-e": "mod.open:recall"
  }
}
```

`cmd-e` is `⌘E` on macOS; elsewhere, pick a key you don't use yet.

**Then, either way,** press that key once. It starts Recall's tracker, which records every focus change from then on and comes back each time Herdr starts.

**To update,** pull the repo (or clone it again) and re-run `./install.sh`. It replaces `mods/recall/` and keeps your history and the column widths you dragged, which Herdr stores outside that folder. If you installed with your agent, ask it to do those two steps: Herdr tells agents never to overwrite a mod, so asking it to add Recall again gives you a second, renamed copy instead of an update.

To remove Recall, delete `~/.config/herdr-app/mods/recall` and the keys you bound to it.

<details>
<summary><strong>Lists and order</strong></summary>

Six lists sit on the left, in this order: All, Spaces, Tabs, Panes, Agents and Clues (`categories` under **Settings** picks which show).

**With nothing typed,** each list puts the rows you have been to first, most recently focused first. Rows you have never been to follow, those that need you first: blocked, then done, working, idle. In Agents, `⌃S` switches this Recent order to Priority (by status, latest change first) or Grouped (as Herdr lists them).

**Typing** sorts the matches into two tiers: first the rows where every term you typed appears unbroken, then the ones that match only by scattered letters. Each tier keeps the order the list had with nothing typed (in Agents, the sort you chose), so rows don't trade places as you type.

**The selection** starts on the first row that isn't where you are now, typed or not, so `⏎` takes you somewhere else; when the row you are on is the only match, it is selected.

**All** has every space, tab, pane and agent in one place, so you can find something without knowing what kind it is. Each name is led by its path (`payments-api › refunds › nvim ledger.go`), and each destination appears once: an agent stands for its pane, a tab gets its own row only when it has several panes, and a space only when it has several tabs. Agents and panes come first, then tabs, then spaces, each in the order above. When nothing in All matches, no Filter is applied and Clues is one of your categories, it offers one row, `Search Clues for "<query>"`; opening it switches to Clues with the same query. Without Clues, and in the other lists, it just says "Nothing matches".

**Clues** puts the most recently focused pane first, and typing there doesn't use the tiers; see **Searching Clues** below.

**Tags.** With nothing typed, the row `⏎` takes you back to reads `previous` after its name, and every row for where you are now reads `current`, typed or not (on All, the pane or agent, its tab and its space). Clues' rows carry neither.

</details>

<details>
<summary><strong>The Filter</strong></summary>

All lists everything, and with a dozen spaces that is a long list. The Filter narrows it by Status, Kind and Space before you type, so "only what needs you", "only agents" or "only these three spaces" is two keys, set once, instead of the same words typed on every open. The query then searches only the rows the Filter leaves, in the same order and tiers as without one.

**Setting one.** `⌃F` on All opens a menu that shows every option with its letter. A letter applies its option and returns you to typing; `⇧` with the letter applies it and keeps the menu open for the next. A letter for an option already applied removes it. Esc, or any key that is not an option, closes the menu and changes nothing.

| In the menu | Does |
| --- | --- |
| `n` `f` `w` `i` | Status: needs you, finished, working, idle |
| `a` `p` `t` `s` | Kind: agent, pane, tab, space |
| `h` | Space: here, the space you are in whenever the list is built, so it follows you |
| `/` | Space: pick spaces by name |
| `x` | Clear every condition (offered when something is applied) |

Spaces have no letters of their own; there are too many. After `/`, type part of a space's name: `⏎` applies the framed space and frames the next, so `⏎` again picks its neighbor; `←` `→` `↑` `↓` move the frame; `⏎` on an applied space removes it. Esc returns you to your query as you left it.

Conditions in one dimension keep a row that meets any of them, and conditions in different dimensions must all be met: `n` `f` and two spaces keep what needs you or has finished, in either space. A row passes Status by its own status, so a tab or space row counts by its own and not its panes'.

**Reading it.** The search field shows one pill per dimension: the value when there is one (`needs you`, `agent`, `in payments-api`), else the dimension and how many (`Status 2`, `Space 6`). A pill's tooltip lists its values, and clicking it opens the menu, which shows every applied option pressed. The count reads matches over the rows the Filter leaves, the empty field reads "Type to search these", and an empty list says "Nothing under these conditions".

**Clearing it.** With nothing typed, `⌫` removes the last pill whole, and `⌃U` clears the whole Filter (with a query typed, `⌃U` clears the query first). A pill's `×` removes its dimension, and `x` in the menu clears everything. To drop a single condition, press `←` with nothing typed: the pills expand into one chip per condition, a line each for Status, Kind and Space.

| Expanded | Does |
| --- | --- |
| `←` `→` `↑` `↓` | Move between the chips |
| `⌫` | Remove the framed condition |
| `⇧⌫` | Remove the framed chip's whole line |
| `⌃F`, `/` | Add more, from the menu or by name |
| `Esc`, `⏎`, typing, `→` past the last | Return to the search field |

**It stays.** The Filter is kept when you close Recall and applied when you open it again, while the query starts empty each time. A condition for a space that no longer exists is dropped. There is no setting for it: clearing the Filter is how to forget it. The Filter is All's; `⌃F` does nothing on the other lists.

**`⌘E` `⏎` still goes back.** When the Filter leaves out the place you were in just before, that row is listed first anyway, tagged `previous`, dimmer and above a rule, and outside the count, so a Filter set days ago never sends a blind `⌘E` `⏎` somewhere else. Typing removes it; clearing the query brings it back.

</details>

<details>
<summary><strong>Keys and mouse</strong></summary>

| Key | Does |
| --- | --- |
| `⏎` | Go to the row |
| `↑` `↓`, `⌃P` `⌃N` | Move |
| `⇥` `⇧⇥` | Next / previous category |
| `⌃S` | Agents: sort by recent, priority or grouped |
| `⌃F` | All: open the Filter menu |
| `⌃U` | Clear the search; with nothing typed, on All, clear the Filter |
| `⌫` | With nothing typed, on All: remove the last Filter pill |
| `←` | With nothing typed, on All: expand the Filter's pills to remove single conditions |
| `Esc` | Clear the search, then close; the Filter stays |
| `⌃C` | Close |

The Filter's menu, space picker and expanded view have keys of their own; see **The Filter** above. In vim-style input (see **Settings**), `⌃F`, `⌃U` and `⌫` work in navigation too, and `←` there expands the pills whenever a Filter is applied, typed or not.

| Mouse | Does |
| --- | --- |
| Click a row | Go to it |
| Click a category on the left | Switch to it |
| Click a Filter pill, or its `×` | Open the Filter menu, or remove that dimension |
| Click an option in the Filter menu, or a space in the picker | Apply it, or remove it when applied |
| Click a chip in the expanded view | Remove that condition |
| Click `Esc` (header, or footer while it reads `close`) | Close |
| Drag the line left of a column head | Set that column's width; double-click the line to let it fit its content again |

Pressing the open key again closes the switcher, or switches to the category that key opens.

Each column is as wide as its longest value in the category you are in, so the columns hold still while you type. Clues has rows only from its search, so there they fit the rows found. When they can't all fit, the name comes first, up to half the list. Then the folder narrows, cut at its start so its end still shows, then the location, then the branch. The status column doesn't give way to them. A column you dragged stays at that width, taking the room from the name or giving it back, and the width is kept.

</details>

<details>
<summary><strong>Commands to bind</strong></summary>

| Command | Does |
| --- | --- |
| `recall.open` | Open on the last category used |
| `recall.open-<category>` | Open on `all`, `spaces`, `tabs`, `panes`, `agents` or `clues` (`others` opens Clues too) |
| `recall.open-agents-<sort>` | Open on agents sorted by `recent`, `priority` or `grouped` |
| `recall.previous-tab` | Jump back to the previous tab, across spaces |
| `recall.previous-pane` | Jump back to the previous pane |
| `recall.previous-agent` | Jump back to the previous agent |
| `recall.previous-space` | Jump back to the previous space |

Bind them in `keys.json` like `mod.open:recall` above. They work once the tracker runs, so after the first time you open the switcher.

</details>

<details>
<summary><strong>Search syntax</strong></summary>

Queries follow fzf's extended-search mode, in every list. Terms are separated by spaces, and every term must match, each in any one field of a row (its name, where it lives, its folder and so on).

| Term | Keeps rows where |
| --- | --- |
| `abc` | a field has a, b and c in that order (fuzzy) |
| `'abc` | a field has `abc` unbroken |
| `'abc'` | a field has `abc` as a whole word, so `'api'` finds `payments-api` but not `rapid` |
| `^abc` | a field starts with `abc` |
| `abc$` | a field ends with `abc` |
| `^abc$` | a field is `abc` |
| `!abc` | no field has `abc` unbroken; `!^abc`, `!abc$` and `!'abc'` exclude those matches, and `!'abc` excludes fuzzy ones |
| `abc \| def` | either term matches |

`\ ` stands for a space inside a term. A lowercase term ignores case; one with an uppercase letter matches case exactly. Where fzf matches one line, a row here has several fields, so `^` and `$` hold at the start or end of any one of them: `^pay` finds the rows located in `payments-api`, and `refunds$` the ones in its `refunds` tab.

Exact and anchored terms count as unbroken, so they put their rows in the upper tier. Negated terms don't change the tier and highlight nothing. In an OR group, the term that matched decides; when several match, one that appears unbroken wins.

</details>

<details>
<summary><strong>Searching Clues</strong></summary>

A plain query matches anything a pane runs and what it printed. With nothing typed, Clues lists each pane's command and ssh clues. A pane's folder is not a clue; search it in All or Panes. Only the first 300 characters of a command are listed and searched. A prefix followed by one space narrows it:

| Prefix | Finds panes by |
| --- | --- |
| `cmd ` | The command running in them |
| `ssh ` | The host they are ssh'd into |
| `file ` | Text in panes running an editor; alone, the file each has open |
| `term ` | Text in panes that are plain terminals |
| `port ` | A port their shell's processes listen on |
| `pid ` | The process ID of something their shell started |
| `.` | Only the text they printed |

The text after a prefix uses the search syntax above: `cmd !nvim` lists the commands that aren't nvim, `cmd ^npm` the ones that start with npm. In printed text, each term must appear as typed (never by scattered letters), all in one line (a line over 1,000 characters counts as several of that length): `.FAIL !flaky` finds a line with FAIL and without flaky, and `^` and `$` hold at the line's start and end. `port ` and `pid ` take a number.

To switch lists, use the categories (`⇥` / `⇧⇥`); `ws `, `tab ` and `pane ` are searched as plain text.

</details>

<details>
<summary><strong>Settings</strong></summary>

Every key in `~/.config/herdr-app/recall.json` is optional:

```json
{
  "categories": ["all", "spaces", "tabs", "panes", "agents", "clues"],
  "keybindings": {
    "move_up": ["k", "up"],
    "move_down": ["j", "down"]
  },
  "font": "JetBrains Mono",
  "font_size": 15
}
```

- `categories`: which categories show, in this order. The switcher opens on the one used last, else the first. An empty list shows only All; unknown names are dropped and the first of a duplicate is kept. `workspaces`, `workspace` and `ws` mean `spaces`, and `others`, herdr-recent-navigator's name, means `clues`. `tabs`, the earlier name, is still read when `categories` is absent.
- `keybindings`: `next_category`, `previous_category`, `move_up`, `move_down`, `select`, `dismiss`, `force_quit`, `backspace`, `filter` (open the Filter menu, `ctrl-f` by default) and `clear` (clear the search, then the Filter, `ctrl-u` by default), each a list of keys. A default `ctrl-f` or `ctrl-u` you already bind to another action stays that action's, and `filter` or `clear` then has no key until you give it one. The Filter menu's letters are fixed. Binding a movement key to a letter, as above, turns on vim-style input: `j` `k` move, `h` `l` switch categories, `/` starts searching.
- Keys use Herdr's spelling (`ctrl-p`, `shift-tab`) or herdr-recent-navigator's (`C-p`, `S-Tab`), so a config from there works as it is.
- `font_size`: the size of a row's name, in px at Herdr's zoom 1. Rows, icons, columns and spacing scale with it. Left out, the switcher follows Herdr's interface text size, 13 today. A size below 6.5 or above 39 is held there, and anything that isn't a positive number is ignored.
- `font`: a font family on this machine. Left out, or naming a font the machine doesn't have, the switcher uses Herdr's interface font.

Herdr's zoom still scales the switcher along with everything else. The switcher's own size stays a share of the window, so larger text leaves fewer rows and less room for the columns, which then give way as they do on a small window: the folder first, then the location, then the branch.

</details>

## Support

If herdr-recall helps you, you can support its maintenance through [Buy Me a Coffee](https://buymeacoffee.com/methodho).

## License

[MIT](LICENSE) © Shihyu Ho
