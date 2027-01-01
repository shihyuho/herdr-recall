<p align="center">
  <a href="https://shihyuho.github.io/herdr-recall/">
    <img src="assets/icon.svg" alt="herdr-recall" width="120" />
  </a>
</p>

<h1 align="center">herdr-recall</h1>

<p align="center"><strong>那個 agent 剛剛在哪個 tab？</strong></p>

<p align="center">
  <a href="https://github.com/shihyuho/herdr-recall/actions/workflows/herdr-check.yml"><img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fshihyuho.github.io%2Fherdr-recall%2Fbadge.json" alt="Herdr mod，CI 檢查過的 Herdr 版本"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <a href="https://shihyuho.github.io/herdr-recall/"><img src="https://img.shields.io/badge/live_demo-df372b" alt="Live demo"></a>
</p>

<p align="center">
  <a href="README.md">English</a> ·
  <b>繁體中文</b>
</p>

[Herdr](https://herdr.dev/) app 的 recent + fuzzy 切換器，承襲 IntelliJ「Recent」的做法，搜尋採用 [fzf](https://github.com/junegunn/fzf) 的語法。按 `⌘E` 再按 `⏎`，就回到剛剛待的地方。

![Recall 的 Agents 清單輸入「red」：「Plan the Redis upgrade」完整連續命中排最前，後面是只有零散字母對得上的列](preview.png)

- **兩個鍵回到剛剛的地方。** `⌘E` 列出每個 space、tab、pane 與 agent，最近的排最前面，並停在你上一個待過的位置，按 `⏎` 就回去了。
- **等你處理的 agent 一眼就看到。** 每一列都標出它在哪、所在資料夾、branch，以及那裡的 agent 是否在等你或已經完成。從沒去過的排在去過的後面，等你處理的排最前。
- **模糊搜尋，用 fzf 的語法。** 打字即可依列上顯示的一切縮小任何清單：名稱、位置、資料夾、branch、「needs you」或「finished」、遠端 space 的機器名稱。`'exact`、`'whole-word'`、`^start`、`end$`、`!exclude` 與 `this | that` 的用法和 fzf 一樣（見下方的 **搜尋語法**）。每個詞都完整連續出現的列排前面，兩群各自維持清單原本的順序，所以列不會隨著每次按鍵換來換去。
- **打字前先篩選。** 在 All 按 `⌃F` `n` 只留下等你處理的，`⌃F` `a` 只留下 agent，`⌃F` `h` 只留下你所在的 space，`⌃F` `/` 則用名稱挑 space；接著打字，就只在留下的列裡搜尋。Filter 會一直保留到你清掉為止，`⌘E` `⏎` 也照樣帶你回去（見下方的 **Filter 篩選**）。
- **用 pane 正在做的事找到它。** 在 Clues 輸入 `port 5173`，就能找到啟動 dev server 的那個 pane；也能用它正在跑的指令、ssh 連到的主機、開著的檔案或印出過的文字來找。為此 Recall 會在你的電腦上執行 `git`、`ps`、`lsof` 並讀取 pane 的內容，資料不會離開你的電腦。

## Install

Recall 需要 Herdr app，而且 `herdr-app` 要在 `PATH` 上。CI 會在 Herdr 最新的五個版本上用 `herdr-app check` 載入它，也就是上方徽章列出的那些版本；[RECIPE.md 的 Done when 清單](RECIPE.md#done-when)最近一次是在 **Herdr 0.1.15** 上親手逐項走過。安裝腳本不會檢查版本。

**請 agent 安裝。** 請 Herdr 裡的 agent 加入 `github.com/shihyuho/herdr-recall` 這個 mod。它會把 `mods/recall/` 複製到位、把 [`keys.json`](keys.json) 裡的 `⌘E` 加進你的按鍵設定（如果你已經在用這個鍵，會先問你），並執行 `herdr-app check`。

**用腳本安裝。** 需要 `rsync`。

```bash
git clone https://github.com/shihyuho/herdr-recall.git
cd herdr-recall
./install.sh
```

接著在 `~/.config/herdr-app/keys.json` 綁定按鍵：

```json
{
  "global": {
    "cmd-e": "mod.open:recall"
  }
}
```

`cmd-e` 在 macOS 上就是 `⌘E`；其他系統請挑一個還沒用到的鍵。

**不論用哪種方式，** 先按一次那個鍵。這會啟動 Recall 的 tracker，從此記錄每一次切換焦點，之後每次啟動 Herdr 都會自動帶起來。

**更新：** pull 這個 repo（或重新 clone），再重新執行 `./install.sh`。它會取代 `mods/recall/`，使用紀錄和你拖曳過的欄位寬度都會保留，因為 Herdr 把它們存在那個資料夾之外。用 agent 安裝的話，請 agent 幫你做這兩步：Herdr 規定 agent 不能覆蓋已經存在的 mod，所以再請它「加入這個 mod」只會多出一份改了名字的複本，不會更新。

要移除 Recall，刪掉 `~/.config/herdr-app/mods/recall`，再拿掉綁給它的按鍵。

<details>
<summary><strong>清單與順序</strong></summary>

左側有六個清單，依序是 All、Spaces、Tabs、Panes、Agents 與 Clues（要顯示哪些，由 **設定** 裡的 `categories` 決定）。

**沒打字時，** 每個清單都把你去過的列排前面，最近 focus 過的排最前。從沒去過的排在後面，等你處理的排最前：依序是 blocked、done、working、idle。在 Agents 裡，`⌃S` 可以把這個 Recent 順序換成 Priority（依狀態，同狀態內最近有變化的在前）或 Grouped（照 Herdr 列出的順序）。

**打字時，** 符合的列分成兩層：先是你輸入的每個詞都完整連續出現的列，再來是只有零散字母對得上的列。每一層都維持沒打字時的順序（在 Agents 裡就是你選的排序），所以列不會隨著每次按鍵換來換去。

**選取** 不論有沒有打字，都停在第一個不是你目前所在位置的列，讓 `⏎` 帶你去別的地方；如果你所在的那列是唯一的結果，就選它。

**All** 把所有 space、tab、pane 與 agent 放在一起，不必先知道要找的是哪一種。每個名稱前面都帶著它的路徑（`payments-api › refunds › nvim ledger.go`），每個目的地也只出現一次：agent 代表它所在的 pane，tab 要有好幾個 pane 才會有自己的一列，space 要有好幾個 tab 才會有。agent 與 pane 排最前面，接著是 tab，最後是 space，各自依上面的順序排列。如果 All 裡沒有任何符合的項目、沒有套用 Filter，而且 Clues 是你顯示的分類之一，它會給一列 `Search Clues for "<query>"`；開啟後會切到 Clues，並保留同一個查詢。其他情況與其他清單則顯示「Nothing matches」。

**Clues** 把最近 focus 過的 pane 排最前面，打字時不分兩層；用法見下方的 **在 Clues 裡搜尋**。

**標籤。** 沒打字時，`⏎` 會帶你回去的那一列，名稱後面標著 `previous`；你目前所在位置的每一列，不論有沒有打字都標著 `current`（在 All 裡就是那個 pane 或 agent、它的 tab 和它的 space）。Clues 的列兩種都不標。

</details>

<details>
<summary><strong>Filter 篩選</strong></summary>

All 什麼都列，space 一多就是一長串。Filter 讓你在打字前，先依 Status（狀態）、Kind（種類）與 Space 縮小清單，所以「只看等我處理的」、「只看 agent」或「只看這三個 space」只要設定一次、按兩個鍵，不必每次打開都重打同樣的字。接著輸入的查詢只會搜尋 Filter 留下的列，順序與分層都和沒有 Filter 時一樣。

**設定。** 在 All 按 `⌃F` 會打開選單，每個選項都標著它的字母。按字母會套用那個選項並回到打字；按住 `⇧` 再按字母，套用後選單會留著，方便接著選下一個。對已經套用的選項按它的字母，就會取消它。按 Esc 或任何不是選項的鍵，會關掉選單、什麼都不改。

| 選單裡 | 作用 |
| --- | --- |
| `n` `f` `w` `i` | Status：needs you、finished、working、idle |
| `a` `p` `t` `s` | Kind：agent、pane、tab、space |
| `h` | Space：here，也就是每次建立清單時你所在的 space，所以它會跟著你走 |
| `/` | Space：用名稱挑選 space |
| `x` | 清掉所有條件（有套用條件時才會出現） |

space 沒有自己的字母，因為數量太多。按 `/` 之後輸入 space 名稱的一部分：`⏎` 套用框起來的 space 並把框移到下一個，所以再按 `⏎` 就能挑它旁邊那個；`←` `→` `↑` `↓` 移動框；對已套用的 space 按 `⏎` 會取消它。按 Esc 回到你原本的查詢，內容不變。

同一個維度裡的條件，符合任一個就留下；不同維度的條件則要全部符合：`n` `f` 加上兩個 space，會留下在這兩個 space 之一、等你處理或已完成的列。Status 依每一列自己的狀態判斷，所以 tab 或 space 的列看的是它自己的狀態，不是底下 pane 的。

**讀懂目前的 Filter。** 搜尋欄裡每個維度有一顆 pill：只有一個值時顯示那個值（`needs you`、`agent`、`in payments-api`），有好幾個值時顯示維度和數量（`Status 2`、`Space 6`）。滑鼠停在 pill 上會列出它的所有值，點它會打開選單，已套用的選項會顯示成按下的樣子。計數是 Filter 留下的列裡符合查詢的數量，空白的搜尋欄會顯示「Type to search these」，清單空了則顯示「Nothing under these conditions」。

**清掉。** 沒打字時，`⌫` 會整顆拿掉最後一顆 pill，`⌃U` 會清掉整個 Filter（有打字時，`⌃U` 先清掉查詢）。pill 上的 `×` 會拿掉那個維度，選單裡的 `x` 會清掉全部。想只拿掉單一條件，就在沒打字時按 `←`：pill 會展開成每個條件一個 chip，Status、Kind、Space 各佔一行。

| 展開時 | 作用 |
| --- | --- |
| `←` `→` `↑` `↓` | 在 chip 之間移動 |
| `⌫` | 拿掉框起來的條件 |
| `⇧⌫` | 拿掉框起來那個 chip 所在的整行 |
| `⌃F`、`/` | 從選單或用名稱再加條件 |
| `Esc`、`⏎`、打字、在最後一個再按 `→` | 回到搜尋欄 |

**會被記住。** 關掉 Recall 時 Filter 會保留，下次打開時直接套用，查詢則每次都從空白開始。條件裡的 space 如果已經不存在，那個條件會被丟掉。這件事沒有設定可調：想忘掉它，清掉 Filter 就好。Filter 屬於 All；在其他清單按 `⌃F` 不會有任何作用。

**`⌘E` `⏎` 照樣回得去。** 如果 Filter 把你上一個待過的地方篩掉了，那一列還是會排在最前面，標著 `previous`，顏色較淡、下面有一條分隔線，而且不算進計數。所以就算 Filter 是好幾天前設的，閉著眼按 `⌘E` `⏎` 也不會被帶到別的地方。開始打字它就會消失，清掉查詢又會回來。

</details>

<details>
<summary><strong>按鍵與滑鼠</strong></summary>

| 按鍵 | 作用 |
| --- | --- |
| `⏎` | 前往這一列 |
| `↑` `↓`、`⌃P` `⌃N` | 移動 |
| `⇥` `⇧⇥` | 下一個／上一個分類 |
| `⌃S` | Agents：依最近、優先度或分組排序 |
| `⌃F` | All：打開 Filter 選單 |
| `⌃U` | 清掉搜尋；沒打字時，在 All 裡清掉 Filter |
| `⌫` | 沒打字時，在 All 裡：拿掉最後一顆 Filter pill |
| `←` | 沒打字時，在 All 裡：展開 Filter 的 pill，逐一拿掉條件 |
| `Esc` | 先清掉搜尋，再關閉；Filter 會保留 |
| `⌃C` | 關閉 |

Filter 的選單、space 挑選器和展開檢視各有自己的按鍵，見上方的 **Filter 篩選**。在 vim 式輸入（見 **設定**）的導覽模式下，`⌃F`、`⌃U` 與 `⌫` 一樣有效；`←` 則只要有套用 Filter 就會展開 pill，不論有沒有打字。

| 滑鼠 | 作用 |
| --- | --- |
| 點一列 | 前往那裡 |
| 點左側的分類 | 切換過去 |
| 點 Filter 的 pill，或它的 `×` | 打開 Filter 選單，或拿掉那個維度 |
| 點 Filter 選單裡的選項，或挑選器裡的 space | 套用它；已套用的話就取消 |
| 點展開檢視裡的 chip | 拿掉那個條件 |
| 點 `Esc`（標題列，或頁尾顯示 `close` 時） | 關閉 |
| 拖曳欄位標題左邊的分隔線 | 設定那一欄的寬度；在分隔線上雙擊，讓它回到依內容決定寬度 |

再按一次開啟的按鍵會關閉切換器；如果那個按鍵開的是別的分類，就切換過去。

每一欄的寬度，取目前分類裡最長那筆內容需要的寬度，所以打字搜尋時欄位不會移動。Clues 的列只來自搜尋，所以它的欄寬依找到的列決定。全部放不下時，名稱優先，最多佔清單寬度的一半。接著資料夾欄先變窄，並從開頭截斷，保留路徑的結尾；再來是位置欄，最後是 branch 欄。狀態欄不會為它們讓位。拖曳過的欄位會固定在那個寬度，多佔的空間由名稱讓出、少佔的還給名稱，寬度也會記住。

</details>

<details>
<summary><strong>可綁定的指令</strong></summary>

| 指令 | 作用 |
| --- | --- |
| `recall.open` | 開在上次用的分類 |
| `recall.open-<category>` | 開在 `all`、`spaces`、`tabs`、`panes`、`agents` 或 `clues`（`others` 也會開 Clues） |
| `recall.open-agents-<sort>` | 開在 agents，依 `recent`、`priority` 或 `grouped` 排序 |
| `recall.previous-tab` | 跳回上一個 tab，可跨 space |
| `recall.previous-pane` | 跳回上一個 pane |
| `recall.previous-agent` | 跳回上一個 agent |
| `recall.previous-space` | 跳回上一個 space |

綁定方式和上面的 `mod.open:recall` 一樣寫在 `keys.json`。這些指令要等 tracker 啟動後才有作用，也就是第一次打開切換器之後。

</details>

<details>
<summary><strong>搜尋語法</strong></summary>

每個清單的查詢都依循 fzf 的 extended-search mode。詞與詞以空格分開，每個詞都必須對上，各自對上列中的任一個欄位（名稱、位置、資料夾等等）。

| 詞 | 留下哪些列 |
| --- | --- |
| `abc` | 某個欄位依序含有 a、b、c（模糊比對） |
| `'abc` | 某個欄位含有完整連續的 `abc` |
| `'abc'` | 某個欄位含有完整單字 `abc`，所以 `'api'` 找得到 `payments-api`，找不到 `rapid` |
| `^abc` | 某個欄位以 `abc` 開頭 |
| `abc$` | 某個欄位以 `abc` 結尾 |
| `^abc$` | 某個欄位就是 `abc` |
| `!abc` | 沒有任何欄位含有完整連續的 `abc`；`!^abc`、`!abc$` 與 `!'abc'` 排除那些比對，`!'abc` 則排除模糊比對對上的 |
| `abc \| def` | 任一個詞對上即可 |

`\ ` 代表詞裡面的空格。全小寫的詞不分大小寫；含大寫字母的詞會精確比對大小寫。fzf 比對的是一整行，這裡的一列則有好幾個欄位，所以 `^` 與 `$` 對的是任一個欄位的開頭或結尾：`^pay` 找得到位在 `payments-api` 的列，`refunds$` 找得到它的 `refunds` tab 裡的列。

精確比對與錨定的詞都算完整連續，會讓它們的列排進上層。排除的詞不影響分層，也不會標亮任何字。在 OR 群組裡，由對上的那個詞決定分層；有好幾個詞對上時，以完整連續出現的那個為準。

</details>

<details>
<summary><strong>在 Clues 裡搜尋</strong></summary>

一般的搜尋會比對 pane 正在跑的東西，以及它印出過的文字。沒有輸入任何東西時，Clues 會列出每個 pane 的指令與 ssh 線索。pane 的工作目錄不是線索，請到 All 或 Panes 搜尋。指令只會列出並搜尋前 300 個字元。前綴加一個空格可以縮小範圍：

| 前綴 | 用什麼找 pane |
| --- | --- |
| `cmd ` | 正在執行的指令 |
| `ssh ` | ssh 連到的主機 |
| `file ` | 執行編輯器的 pane 裡的文字；單獨輸入時，列出各自開著的檔案 |
| `term ` | 一般終端機 pane 裡的文字 |
| `port ` | 它的 shell 底下的程序所監聽的 port |
| `pid ` | 它的 shell 所啟動的程序的 process ID |
| `.` | 只比對印出過的文字 |

前綴後面的文字使用上面的搜尋語法：`cmd !nvim` 列出不是 nvim 的指令，`cmd ^npm` 列出以 npm 開頭的指令。在印出過的文字裡，每個詞都要照打的樣子出現（不會用零散的字母比對），而且全部在同一行（超過 1,000 個字元的行，每 1,000 個字元算一行）：`.FAIL !flaky` 會找到含有 FAIL 但不含 flaky 的那一行，`^` 與 `$` 則對準該行的開頭與結尾。`port ` 與 `pid ` 後面接數字。

要切換清單請用分類（`⇥` / `⇧⇥`）；`ws `、`tab `、`pane ` 會當成一般文字搜尋。

</details>

<details>
<summary><strong>設定</strong></summary>

`~/.config/herdr-app/recall.json` 的每個欄位都可省略：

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

- `categories`：要顯示哪些分類，以及它們的順序。切換器會開在上次用的分類，沒有的話就是第一個。空清單只會顯示 All；不認得的名稱會被忽略，重複的名稱只留第一個。`workspaces`、`workspace`、`ws` 等同 `spaces`，`others` 是 herdr-recent-navigator 的叫法，等同 `clues`。舊的 `tabs` 在沒有 `categories` 時仍會被讀取。
- `keybindings`：`next_category`、`previous_category`、`move_up`、`move_down`、`select`、`dismiss`、`force_quit`、`backspace`、`filter`（打開 Filter 選單，預設 `ctrl-f`）與 `clear`（先清掉搜尋，再清掉 Filter，預設 `ctrl-u`），每個都是一串按鍵。如果你已經把預設的 `ctrl-f` 或 `ctrl-u` 綁給別的動作，它仍屬於那個動作，`filter` 或 `clear` 就沒有按鍵，直到你另外指定。Filter 選單裡的字母是固定的。像上面這樣把移動鍵綁成字母，就會切換成 vim 式輸入：`j` `k` 移動，`h` `l` 切換分類，`/` 開始搜尋。
- 按鍵可以用 Herdr 的寫法（`ctrl-p`、`shift-tab`），也可以用 herdr-recent-navigator 的寫法（`C-p`、`S-Tab`），所以那邊的設定可以直接搬過來用。
- `font_size`：每一列名稱的字級，單位是 Herdr zoom 為 1 時的 px。列高、圖示、欄寬與間距都會跟著等比縮放。沒設定時，切換器跟隨 Herdr 的介面字級，目前是 13。小於 6.5 或大於 39 的值會停在邊界，不是正數的值會被忽略。
- `font`：這台電腦上的字型名稱。沒設定，或這台電腦沒有該字型時，切換器使用 Herdr 的介面字型。

Herdr 的 zoom 仍會連同其他東西一起縮放切換器。切換器本身的大小固定是視窗的一個比例，所以字放大後能顯示的列數會變少，欄位的空間也會變小；這時欄位讓位的方式跟視窗太小時一樣：資料夾欄先變窄，再來是位置欄，最後是 branch 欄。

</details>

## Support

如果 herdr-recall 對你有幫助，可以透過 [Buy Me a Coffee](https://buymeacoffee.com/methodho) 支持它的維護。

## License

[MIT](LICENSE) © Shihyu Ho
