# Recall

Recall is a switcher for the Herdr app: it lists where you have been in Herdr, most recent first, and takes you back. Typing narrows that list by fuzzy match: rows where each typed word appears unbroken come first and the rest follow, both still most recent first.

## Language

**Category**:
One of the lists the switcher offers on its left, such as Spaces, Tabs, Panes or Agents; you switch between them, and only one shows at a time.
_Avoid_: tab (a Herdr tab is something else), section

**All**:
The category that lists every space, tab, pane and agent together, so one search covers them all. Its title reads "Find Anywhere".
_Avoid_: Others

**Filter**:
The conditions on Status, Kind and Space that limit what All lists before the query.
_Avoid_: facet, scope

**condition**:
One value in one dimension of the Filter: a status, a kind or a space.
_Avoid_: criterion, tag

**Clues**:
The category that finds panes by their clues rather than by their names.
_Avoid_: Others, Find, All (its old meaning)

**Clue**:
A fact about a pane that leads to it: a command it runs, the host it is ssh'd into, a file it has open, text it printed, a port it listens on or a process it started.
_Avoid_: source, other, match

**Location**:
Where something sits: a pane or agent in its space and tab, a tab in its space, a space on its machine ("This computer" for this one).
_Avoid_: place (Herdr's word for a space), where

**Previous place**:
The row Enter goes back to: the first row of a category's untyped, unfiltered order that is not where you are. It is tagged `previous`, and on All a Filter that leaves it out still lists it first (ADR 0003). The one use of "place" Recall accepts, as a whole term: it names a row, never a space.
_Avoid_: previous location, last place

**Tag**:
The small outlined word after a row's name that says what the row is to you: `previous` on the previous place, `current` on every row for where you are now. A tag marks a row; it never limits the list, so it is no condition.
_Avoid_: badge (the space's letter at the row's end), label

**Tab name**:
What Herdr calls a tab, and so what Recall calls it: the name someone gave it, else its position in its space ("1").
_Avoid_: tab label, tab title, tab number

**Pane name**:
What Recall calls a pane, the same in every category, since Herdr names none: its agent's title, else the title its program gave it, else its program ("zsh"). A title counts without the status mark in front of it, and not at all when it is only a folder, the program's own name, or a shell's user@host prompt.
_Avoid_: pane label, pane title
