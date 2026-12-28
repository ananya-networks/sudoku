# Manual Test Cases — `tapCell`, `tapDigit`, and `eraseSelected`

Covers board input, pencil notes, keypad selection, and erase rules defined in [`design-document.md`](./design-document.md) (Sections 4.3–4.5), implemented in [`src/shared/state/gameStore.ts`](../src/shared/state/gameStore.ts) and [`src/domain/sudoku/session.ts`](../src/domain/sudoku/session.ts).

## How to Mark Results

Update the **Status** column directly in this file as you test:

| Marker | Meaning |
| --- | --- |
| `PENDING` | Not tested yet (default) |
| `PASS` | Actual result matched expected result |
| `FAIL` | Actual result differed — describe what happened in **Notes** |
| `SKIP` | Blocked or not applicable for this test run — explain in **Notes** |

> Tip: In VS Code, use **Find** (`Ctrl+F`) for `FAIL` or `PENDING` to jump straight to remaining or broken cases. When you re-run after a fix, record the date/build in **Run Info** below.

### Run Info

- **Date:** YYYY-MM-DD
- **Tester:**
- **Device / OS:** (e.g., iOS Simulator / Android Emulator / Pixel / iPhone)
- **Branch / Commit:**
- **Summary:** Passed: 0 | Failed: 0 | Skipped: 0 | Pending: 52

---

## Test Setup Tips

- Start a **Beginner** or **Easy** puzzle so it is easy to create valid entries, invalid entries, and a completed digit (`remaining === 0`).
- Turn **Mistake Limit** off in Settings if you want to run multiple invalid-entry tests in one session without hitting Game Over.
- Watch: **Mistakes**, **Score**, **Remaining count** under each keypad digit, **Undo** (tap once to verify atomic steps), and **conflict shake/highlight animations**.

---

## 1. Cell First — Pencil Off

| ID | Precondition | Steps | Expected Result | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| CF-01 | Fresh board, no cell selected | Tap an available keypad digit (e.g., `5`). | Tooltip `"Select an empty cell first"` appears. No digit stays selected. Board unchanged. | PENDING | |
| CF-02 | Empty cell on board | Tap an empty cell. | Cell is selected; its row, column, and 3×3 box peers highlight. | PENDING | |
| CF-03 | Empty cell selected | Tap a **valid** digit for that cell. | Digit renders in accent color; `remaining` drops by 1; peer notes with that digit are removed; keypad digit is **not** kept selected. | PENDING | |
| CF-04 | Empty cell with manual notes selected | Tap a valid digit. | Cell's own notes clear; digit is placed; peer notes containing that digit are removed. | PENDING | |
| CF-05 | Empty cell selected | Tap an **invalid** digit that duplicates a peer. | Digit renders in error color; cell + conflicting peer(s) animate; Mistakes +1; Score −10 (min 50); `remaining` unchanged; peer notes retained; keypad digit not kept selected. | PENDING | |
| CF-06 | Empty cell selected | Tap an **invalid** digit with no peer duplicate (incompatible with solution). | Digit renders in error color; only the entered cell animates; Mistakes +1; Score −10. | PENDING | |
| CF-07 | Valid filled cell (given or valid entry) | Tap the cell. | Cell selects; peers and all matching valid digits on the board highlight. Nothing overwritten. | PENDING | |
| CF-08 | Valid filled cell selected | Tap any available keypad digit. | Silently ignored (no tooltip, no change, no mistake). | PENDING | |
| CF-09 | Invalid cell on board | Tap the invalid cell. | Invalid value stays in place (not auto-erased). Cell shows distinct selected cue + error styling, peers & matching valid digits highlight, and conflict animation plays. | PENDING | |
| CF-10 | Invalid cell selected | Tap the **same** digit as its invalid value. | Conflict animation re-triggers. Mistakes and Score do **not** change. No new Undo step added. | PENDING | |
| CF-11 | Invalid cell selected | Tap a **different** valid digit. | Replaces invalid value with valid value (accent color); `remaining` drops by 1; keypad digit not kept selected; previous mistake is **not** refunded. | PENDING | |
| CF-12 | Invalid cell selected | Tap a **different** invalid digit. | Replaces invalid value; Mistakes +1; Score −10; conflict animation plays. | PENDING | |
| CF-13 | A digit has `remaining === 0` | Look at keypad. | That digit is disabled and cannot be tapped. | PENDING | |

---

## 2. Cell First — Pencil On

| ID | Precondition | Steps | Expected Result | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| CFP-01 | Pencil ON, no cell selected | Tap an available keypad digit. | Tooltip `"Select an empty cell first"` appears. No digit selected. | PENDING | |
| CFP-02 | Pencil ON, valid filled cell selected | Tap an available keypad digit. | Silently ignored (no tooltip, no note added). | PENDING | |
| CFP-03 | Pencil ON, empty cell selected | Tap a digit with **no** given/valid peer duplicate. | Digit is added as a small note; keypad digit is not kept selected. | PENDING | |
| CFP-04 | Pencil ON, cell already has note `3` | Tap `3` again. | Note `3` is removed (always allowed). | PENDING | |
| CFP-05 | Pencil ON, empty cell selected | Tap a digit that **duplicates** a given or valid entry in its row/col/box. | Note is **not** added; target + conflicting peer(s) animate; Mistakes, Score, and Undo stack unchanged. | PENDING | |
| CFP-06 | Pencil ON, invalid cell selected | Tap a digit that **duplicates** a given/valid peer. | Invalid entry stays untouched; target + conflicting peer(s) animate; no mistake, no Undo step. | PENDING | |
| CFP-07 | Pencil ON, invalid cell selected | Tap a conflict-free digit. | Invalid entry is cleared and the note is added in **one** Undo step (press Undo once → invalid entry returns, note disappears). Mistake is not refunded. | PENDING | |
| CFP-08 | Pencil ON, a digit has `remaining === 0` | Look at keypad. | That digit stays disabled even with Pencil ON. | PENDING | |

---

## 3. Digit First — Pencil Off

Switch the toggle to **Digit First**.

| ID | Precondition | Steps | Expected Result | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| DF-01 | `selectedDigit === null` | Tap an available keypad digit (e.g., `4`). | `4` becomes selected; `selectedCell` clears; all valid `4`s on the board highlight. | PENDING | |
| DF-02 | `4` selected on keypad | Tap `4` again. | `4` stays selected (does **not** toggle off). | PENDING | |
| DF-03 | `selectedDigit === null` | Tap an empty cell or a cell with notes. | Cell selects and highlights peers. `selectedDigit` stays `null`. | PENDING | |
| DF-04 | `selectedDigit === null`, invalid cell exists | Tap the invalid cell. | Invalid value is **erased directly**; mistake/score not refunded; `selectedDigit` stays `null`. | PENDING | |
| DF-05 | `selectedDigit === null` | Tap a given/valid cell whose digit has `remaining > 0`. | Cell selects, highlights peers + matching valid digits, and sets `selectedDigit` to that cell's digit. | PENDING | |
| DF-06 | `selectedDigit === null` | Tap a given/valid cell whose digit has `remaining === 0`. | Cell selects and highlights matching valid digits, but `selectedDigit` stays `null`. | PENDING | |
| DF-07 | `selectedDigit` set (e.g., `4`, `remaining > 1`) | Tap an empty cell where `4` is valid. | Places `4`; `4` **stays selected** so you can place more `4`s. | PENDING | |
| DF-08 | `selectedDigit` set, `remaining === 1` | Tap the last valid empty cell for that digit. | Places digit; digit becomes disabled (`remaining === 0`); `selectedDigit` clears to `null`. | PENDING | |
| DF-09 | `selectedDigit` set (e.g., `4`) | Tap a given/valid cell holding `7` (`remaining > 0`). | Does **not** overwrite `7`; selects that cell and switches `selectedDigit` to `7`. | PENDING | |
| DF-10 | `selectedDigit` set (e.g., `4`) | Tap a given/valid cell holding a completed digit (`remaining === 0`). | Does **not** overwrite; selects that cell and clears `selectedDigit` to `null`. | PENDING | |
| DF-11 | `selectedDigit` is `6` | Tap an invalid cell currently holding `6`. | Invalid `6` is **erased directly**; `selectedDigit` clears to `null`. No mistake added or refunded. | PENDING | |
| DF-12 | `selectedDigit` is `4` | Tap an invalid cell currently holding `6`. | Replaces `6` with `4` directly. `4` stays selected unless that placed its 9th valid occurrence. | PENDING | |

---

## 4. Digit First — Pencil On

Keep **Digit First** selected and turn **Pencil** ON.

| ID | Precondition | Steps | Expected Result | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| DFP-01 | `4` selected, toggle Pencil ON | Observe keypad. | `4` remains selected after toggling Pencil ON (and stays selected when toggling OFF, as long as `remaining > 0`). | PENDING | |
| DFP-02 | Pencil ON, `4` selected | Tap empty cell with no peer `4`. | Adds note `4`; selects that cell; keeps `4` selected on keypad. | PENDING | |
| DFP-03 | Pencil ON, `4` selected | Tap cell that already has note `4`. | Removes note `4`; keeps `4` selected. | PENDING | |
| DFP-04 | Pencil ON, `4` selected | Tap empty cell that **conflicts** with a given/valid peer `4`. | Note not added; target + conflicting peer(s) animate; `selectedCell` unchanged; no mistake, no Undo step; `4` stays selected. | PENDING | |
| DFP-05 | Pencil ON, `4` selected, invalid cell exists | Tap invalid cell where `4` **conflicts** with a peer. | Invalid entry stays untouched; conflict animates; `selectedCell` unchanged; no mistake, no Undo step; `4` stays selected. | PENDING | |
| DFP-06 | Pencil ON, `4` selected, invalid cell exists | Tap invalid cell where `4` is **conflict-free**. | Clears invalid entry and adds note `4` in **one** Undo step; selects that cell; keeps `4` selected. | PENDING | |
| DFP-07 | Pencil ON, `4` selected | Tap a given/valid cell holding `7` (`remaining > 0` / `=== 0`). | Never overwrites; selects cell; sets `selectedDigit` to `7` if `remaining > 0`, else `null`. | PENDING | |

---

## 5. Erase (`eraseSelected`)

| ID | Mode & State | Steps | Expected Result | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| ER-01 | Cell First, valid player entry selected | Tap **Erase**. | Entry is cleared; `remaining` increments by 1; Undo restores it. | PENDING | |
| ER-02 | Cell First, invalid entry selected | Tap **Erase**. | Invalid entry is cleared; mistake/score not refunded; Undo restores it. | PENDING | |
| ER-03 | Cell First, cell with manual notes only selected | Tap **Erase**. | Manual notes are cleared; Undo restores them. | PENDING | |
| ER-04 | Cell First or Digit First, **given** cell selected | Tap **Erase**. | Nothing erased (given clues cannot be erased). | PENDING | |
| ER-05 | Cell First, no cell selected (or empty cell with no notes), invalid cell exists elsewhere | Tap **Erase**. | Nothing happens (fallback is **Digit First only**). | PENDING | |
| ER-06 | Digit First, Pencil OFF, no erasable cell selected, **2 invalid cells** entered (A then B) | Tap **Erase** once, then again. | First Erase clears **B** (most recently entered) and selects B. Second Erase clears **A** and selects A. | PENDING | |
| ER-07 | Digit First, Pencil ON, no erasable cell selected, invalid cell exists | Tap **Erase**. | Clears the most recently entered invalid cell and selects it. | PENDING | |
| ER-08 | Digit First, board has an invalid cell after app relaunch (Undo stack empty) | Resume game, tap **Erase** with no erasable cell selected. | Falls back to board order and clears the last invalid editable cell (bottom-rightmost). | PENDING | |

---

## 6. Cross-Cutting Edge Cases

| ID | Precondition | Steps | Expected Result | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| EC-01 | Digit First, digit selected | Switch input mode to **Cell First**. | `selectedDigit` clears and any tooltip clears. | PENDING | |
| EC-02 | Auto Notes ON | Turn **Pencil** ON. | Auto Notes turns OFF; manual Pencil notes remain intact. | PENDING | |
| EC-03 | One empty cell left (test in both Cell First and Digit First) | Enter the final valid digit. | Timer stops, congrats screen opens, `selectedDigit` clears, Next Puzzle starts fresh. | PENDING | |
| EC-04 | Valid and invalid entries exist, Digit First digit selected | Close/relaunch app, press **Resume**. | Board state is restored; `selectedDigit` is **not** restored; Undo history is **not** restored. | PENDING | |
