# Classic Sudoku — Open Repository Tickets

**Last reviewed:** 2026-12-30 (against `HEAD` `f71bacd`)  
**Verification baseline:** `npx tsc --noEmit` (0 errors), `npx eslint src metro.config.js` (0 errors, 0 warnings), `npm run format:check` (pass), `npx jest src/shared/ui --no-coverage` (**FAIL**: `WinOutcome.test.tsx` 7/7 failed — see `SUDOKU-059`; `LostOutcome.test.tsx` 1/4 timed out under parallel load — see `SUDOKU-077`).

---

## Summary

| Priority | Open Count | Notes |
| --- | ---: | --- |
| **High** | 0 | All High-severity tickets resolved |
| **Medium** | 32 | Release config, SQLite pre-release migration note, `ScorePopupItem` clipping/overflow/contrast, `Mistake → Undo` Perfect Win behavior, `parseCreditedStreakCellKeys`, stale `lastScoreFeedback`, `autoNotesGrid` / hydration / timer races, unapplied UI/contrast/layout fixes, and generator CLI/docs |
| **Low** | 45 | Defensive guards across domain/persistence/generator, `ScoreFeedback` polish & tests, minor a11y/UI polish, doc drift, and test harness |

*(Only items confirmed present on `HEAD` `f71bacd` are listed under **Recently Resolved** at the bottom.)*

---

## High

*No open High-severity tickets.*

---

## Medium

### SUDOKU-002 — Add `ios.bundleIdentifier` and `android.package` to `app.json`
- **Status:** Resolved (2026-12-30)
- **Area:** Config / EAS
- **Location:** [app.json](file:///home/kavitha/Documents/apps/sudoku/app.json#L10-L24), [eas.json](file:///home/kavitha/Documents/apps/sudoku/eas.json)
- **Resolution:** Added `com.ananyanetworks.sudoku` as `ios.bundleIdentifier` and `android.package` in `app.json`, and created `eas.json` with `development`, `preview`, and `production` (`autoIncrement: true`) build profiles plus `cli.appVersionSource: "remote"`.

### SUDOKU-003 — Add missing `solutionCount === 1` unit and catalog tests (Workstream 10 final task)
- **Status:** Open
- **Area:** Tests / Domain
- **Location:** [catalogLoading.test.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/catalogLoading.test.ts), [engine.test.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/engine.test.ts), [session.test.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.test.ts), [plan.md](file:///home/kavitha/Documents/apps/sudoku/docs/plan.md#L289)
- **Issue:** Workstream 10 is waiting on automated tests verifying the new `solutionCount: 1` metadata and fast-paths.
- **Acceptance criteria:**
  - Confirm `puzzle.solutionCount === 1` across all 4,500 bundled puzzles in `catalogLoading.test.ts`.
  - Confirm invalid moves (`enterValue`), `useSmartHint`, `isAutoCompleteEligible`, and `finishAutoComplete` skip `findCompatibleCompletion` when `solutionCount === 1` and `referenceSolution` is valid.
  - Confirm fallback to `findCompatibleCompletion` when `solutionCount !== 1` or `referenceSolution` is missing/invalid.
  - Mark Workstream 10 **Complete** in `docs/plan.md`.

### SUDOKU-004 — Wrap `loadSnapshot()` cleanup writes in a transaction
- **Status:** Open
- **Area:** Data / Persistence
- **Location:** [persistence.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/persistence.ts#L310), [persistence.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/persistence.ts#L384-L399)
- **Issue:** `loadSnapshot()` calls `clearActiveGame()` and `saveModeProgress(reconciled)` outside a transaction and outside `enqueue()`. A crash mid-hydration can leave `v1_active_game` deleted while `v1_mode_progress` is only partially reconciled.
- **Fix:** Group cleanup writes in `loadSnapshot()` inside a single transaction (and serialize via `enqueue()` if re-hydration is ever triggered at runtime).

### SUDOKU-005 — Fix `toggleAutoNote` returning `autoNotesMutated: true` when digit already present on invalid cell
- **Status:** Open
- **Area:** Domain / Auto Notes
- **Location:** [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L410-L422)
- **Issue:** On an invalid cell where `autoNotesGrid[cell]` already contains `digit` (`noteIndex >= 0`), `toggleAutoNote` leaves `digit` unchanged, clears the invalid entry, and still returns `autoNotesMutated: true`.
- **Fix:** Compute `const noteAdded = noteIndex < 0;`, avoid cloning when nothing changed, and return `autoNotesMutated: noteAdded`.

### SUDOKU-006 — Avoid double `isValidReferenceForGivens` validation on every move / hint
- **Status:** Open
- **Area:** Domain / Performance
- **Location:** [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L232-L234), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L601-L603), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L718-L720), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L889-L904)
- **Issue:** On misses (and every call to `enterValue`), `matchesReferenceSolution` calls `isValidReferenceForGivens` (which runs `isWinningBoard(referenceSolution)`), and `hasTrustedUniqueReference` calls it a second time. `puzzle.referenceSolution` is immutable for the life of the puzzle.
- **Fix:** Compute `isValidReferenceForGivens` once per call (or cache per `puzzle` via `WeakMap<SudokuBoard, boolean>`).

### SUDOKU-007 — Optimize `findCompatibleCompletion` for non-unique / fallback boards
- **Status:** Open
- **Area:** Domain / Performance
- **Location:** [engine.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/engine.ts#L236-L283)
- **Issue:** For unique catalog puzzles (`solutionCount === 1`), `findCompatibleCompletion` is now bypassed in normal play. However, for multi-solution or untagged boards, `solveBoard` still allocates arrays at every recursion node and has no propagation loop.
- **Fix:** Replace per-node `number[]` allocations with flat `Int8Array`/`Int32Array` bitmasks + trail-based naked-single propagation when time permits.

### SUDOKU-008 — Replace `Alert.alert` no-ops on web preview
- **Status:** Open
- **Area:** UI / Web Preview
- **Location:** [index.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/index.tsx#L58), [game.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/game.tsx#L162), [game.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/game.tsx#L269), [settings.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/settings.tsx#L30)
- **Issue:** `react-native-web` implements `Alert.alert` as a no-op, so replacing an active game, re-enabling the mistake limit past the limit, and recovering from an unavailable puzzle silently do nothing on `npm run web`.
- **Fix:** Add a small cross-platform confirm/alert helper (`window.confirm` / `window.alert` or in-app dialog on web).

### SUDOKU-009 — Enforce `RELAXED_MAX_EMPTY_BY_MODE` and honor `--extreme-min-empty` under `--relax-ranges`
- **Status:** Open
- **Area:** Generator
- **Location:** [generator.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/generator.ts#L203), [generator.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/generator.ts#L248), [rating.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/rating.ts#L118)
- **Issue:** `maxUsefulEmpty` uses `64` instead of `RELAXED_MAX_EMPTY_BY_MODE[mode]`, `--extreme-min-empty` is silently ignored when `--relax-ranges` is enabled, and `rating.ts` skips all empty-cell range checks under `allowRelaxedEmptyRange`.
- **Fix:** Use `RELAXED_MAX_EMPTY_BY_MODE[mode]` for `rangeMax`, enforce caps in `rating.ts`, and either reject or honor `--extreme-min-empty` with `--relax-ranges`.

### SUDOKU-010 — Harden `cli.mjs` `--exclude` loading and `--max-attempts` validation
- **Status:** Open
- **Area:** Generator / CLI
- **Location:** [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L54), [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L69)
- **Issue:** `loadSignaturesFromPath` silently returns an empty set on unrecognized JSON shapes, wrong directories, or `.JSON`/extensionless files, and crashes on malformed `givens`; `--max-attempts` is never validated (`abc` → `NaN`, `0`/`-5` stops immediately).
- **Fix:** Use `stat()` to distinguish files vs directories, throw on unrecognized shapes/empty directories, validate `givens` shape, and validate `maxAttempts` as a positive safe integer.

### SUDOKU-011 — Clarify non-monotonic `rating.score` across modes
- **Status:** Open
- **Area:** Generator / Docs
- **Location:** [rating.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/rating.ts#L151), [puzzle-rating.md](file:///home/kavitha/Documents/apps/sudoku/docs/puzzle-rating.md)
- **Issue:** `docs/puzzle-rating.md` describes `modeBase` as keeping mode tiers monotonic, but generated scores overlap across modes (`medium` max `3358` > `extreme` min `3038`; `hard` max `7920` > `expert` max `5791`).
- **Fix:** Either widen `MODE_BASE_RATING` spacing / cap effort terms, or document in `docs/puzzle-rating.md` that scores are only comparable within a mode.

### SUDOKU-012 — Run full Workstream 13 release checks & device verification
- **Status:** Open
- **Area:** Release / QA
- **Location:** [plan.md](file:///home/kavitha/Documents/apps/sudoku/docs/plan.md)
- **Issue:** `npx expo-doctor`, real `expo-sqlite` on iOS/Android/web OPFS, VoiceOver/TalkBack focus order, `adjustsFontSizeToFit`, `Switch` contrast, `SafeAreaView` inside Android `statusBarTranslucent` `Modal`, and 320px/Dynamic Type rendering have not yet been verified on physical devices or simulators.
- **Fix:** Complete Workstream 13 checks and record real results in `docs/plan.md` (and configure EAS build profiles once `SUDOKU-002` is set).

### SUDOKU-034 — `sanitizeDiagnosticText` bypasses for mixed/nested arrays, JS-style objects, and dotted URL paths
- **Status:** Open
- **Area:** Diagnostics / Sentry Privacy
- **Location:** [sentry.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/diagnostics/sentry.ts#L16-L52)
- **Issue:** Verified via Node against the exact regexes:
  - Mixed arrays like `[null,{"value":5,...},null,null,...]` leave `[null,[redacted],null,...]` and `[null,[redacted],null,3]` retains raw digits.
  - Single-pass replacement leaves outer wrapper brackets (`[[redacted]]`) on nested 2D/3D arrays.
  - Unquoted JS object literals (`{ value: 5, validity: "valid" }`) and `{"row":0,"entry":[redacted]}` pass through partially or completely.
  - `QUERY_STRING_PATTERN` excludes `.`, so `/game.html?mode=hard&puzzle=abc` and `/game.tsx?mode=hard&start=1` retain their query strings.
- **Fix:** Allow `.` in `QUERY_STRING_PATTERN` paths, iterate array/object collapsing in a bounded loop until stable (allowing `null`, digits, whitespace, and `[redacted]` inside arrays), and match optional quotes around object keys.

### SUDOKU-035 — `undo()` and erasing a valid entry leave `autoNotesGrid` stale when Auto Notes is ON
- **Status:** Open
- **Area:** State / Auto Notes
- **Location:** [gameStore.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/gameStore.ts#L847-L870)
- **Issue:** After placing a valid digit `d` (or using `smartHint`) with Auto Notes ON, `d` is cleared from the cell and all 20 peers. Pressing **Undo** (or **Erase** on that valid entry) leaves `d` missing from the cell and all 20 peers until Auto Notes is toggled off and back on.
- **Fix:** Recompute `autoNotesGrid` (or restore/re-add `d` on affected peers) on `undo()` / valid-entry erase while Auto Notes is ON, and keep `docs/design-document.md` Section 4.4 aligned.

### SUDOKU-036 — Unmount / StrictMode double-mount race in `hydrateFromPersistence`
- **Status:** Open
- **Area:** App Lifecycle / State
- **Location:** [_layout.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/_layout.tsx#L25), [gameStore.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/gameStore.ts#L97-L119)
- **Issue:** `RootLayout` checks `if (!active) return;` only *before* calling `hydrateFromPersistence(repository)`, not after `await repository.loadSnapshot(getModePool)`. Under React 19 StrictMode double-mount or unmount mid-read, two concurrent `loadSnapshot()` calls execute and the stale call still binds `persistenceRepository`, resets timer tracking, and calls `setState`.
- **Fix:** Deduplicate in-flight hydration with a module-level promise (or check a `shouldCommit()` callback after `await loadSnapshot()`).

### SUDOKU-037 — Periodic 15s elapsed-time persistence stalls after `restartActiveGame()`
- **Status:** Open
- **Area:** State / Timer
- **Location:** [game.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/game.tsx#L55-L61), [gameStore.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/gameStore.ts#L365)
- **Issue:** `lastPersistedCheckpoint` is captured once per `useEffect([activePuzzleId, isTimerRunning, ...])`. When `restartActiveGame()` resets elapsed seconds to `0` on the same `activePuzzleId`, the effect does not re-run, so `nextSeconds - lastPersistedCheckpoint >= 15` stays `false` until elapsed time exceeds `preRestartSeconds + 15`.
- **Fix:** Reset `lastPersistedCheckpoint` whenever `nextSeconds < lastPersistedCheckpoint`.

### SUDOKU-038 — Case-sensitive `.endsWith('.json')` and missing pre-generation `stat()` guard on standard CLI output path
- **Status:** Open
- **Area:** Generator / CLI
- **Location:** [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L255)
- **Issue:** Unlike `--flat-count` and `--append`, the standard output branch uses case-sensitive `outputPath.endsWith('.json')` and performs no pre-generation `stat()` check. Passing `--output out.JSON` creates a directory named `out.JSON/`, and `--output existing-dir.json` or `--output existing-file` fails only *after* generating all 4,500 puzzles.
- **Fix:** Normalize with `.toLowerCase().endsWith('.json')` and validate file vs. directory via `stat(outputPath)` before generating.

### SUDOKU-039 — `midnight` matched-note pill fails contrast on `selectedCell` / `matchingCell` / `peerCell`
- **Status:** Open
- **Area:** UI / Accessibility / Theme
- **Location:** [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L419), [tokens.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/theme/tokens.ts#L70-L80)
- **Issue:** `noteHighlight` uses `colors.accent` (`#1D74DF`) over cell fills: **1.35:1** on `selectedCell` (`#1E62B0`), **1.96:1** on `matchingCell` (`#184A84`), and **2.76:1** on `peerCell` (`#2F343A`) — all below 3:1 WCAG non-text contrast.
- **Fix:** Add a dedicated `noteHighlightBg` / border token for `midnight` matched notes with ≥ 3:1 contrast against `selectedCell` and `peerCell`.

### SUDOKU-040 — `midnight` `selectedKey.border` fails 3:1 contrast against `selectedKey.background`
- **Status:** Open
- **Area:** UI / Accessibility / Theme
- **Location:** [tokens.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/theme/tokens.ts#L111-L115)
- **Issue:** `#5AA4FA` border on `#1E5DA4` background is **2.57:1** (< 3:1 WCAG non-text contrast).
- **Fix:** Lighten `midnight.selectedKey.border` (e.g., `#74B5FF` / `#82BEFF`) or darken `selectedKey.background`.

### SUDOKU-041 — Unapplied UI fixes on `HEAD` (`21f910a`): `hintCount === 0` badge contrast & `Switch` `switchThumb` token
- **Status:** Open *(previously edited outside `HEAD` — confirmed missing on `21f910a`)*
- **Area:** UI / Accessibility / Theme
- **Location:** [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L674-L682), [SettingsComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/SettingsComponents.tsx#L81), [tokens.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/theme/tokens.ts)
- **Issue:**
  - `hintBadge` (`hintCount === 0`) renders `#FFFFFF` on `colors.disabled`: `default` **2.21:1**, `sage` **2.56:1**, `rose` **2.67:1**, `lavender` **2.70:1**, `warm-cream` **2.88:1** (`midnight` passes at **4.89:1**).
  - `Switch` uses `thumbColor={colors.surface}` vs `colors.border` OFF track across all 6 themes: `default` **1.50:1**, `warm-cream` **1.41:1**, `rose` **1.38:1**, `lavender` **1.38:1**, `midnight` **1.37:1**, `sage` **1.35:1**.
- **Fix:** Re-apply `backgroundColor: colors.border` + `color: colors.textPrimary` (or `peerCell`/`textSecondary`) for `hintCount === 0`, add `switchThumb: '#FFFFFF'` across themes, and wire `thumbColor={colors.switchThumb}`.

### SUDOKU-042 — Unapplied UI fixes on `HEAD` (`21f910a`): `GamePausedOverlay` fixed height & `SettingSegmentedRow` wrap
- **Status:** Open *(previously edited outside `HEAD` — confirmed missing on `21f910a`)*
- **Area:** UI / Layout
- **Location:** [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L727-L734), [SettingsComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/SettingsComponents.tsx#L109-L113), [game.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/game.tsx#L323-L332)
- **Issue:**
  - `GamePausedOverlay` uses fixed `height: boardWidth`, overflowing at `boardWidth = 280` (1.0×) and at `boardWidth = 312` (~1.2× Dynamic Type); also outside the `width < 288` horizontal `ScrollView`.
  - `SettingSegmentedRow` reuses `toggleTextColumn` (`minWidth: 0`), preventing `segmentedRow`'s `flexWrap: 'wrap'` from wrapping on 320px screens.
- **Fix:** Change `height: boardWidth` to `minHeight: boardWidth` (and wrap inside the `<288` `ScrollView` if keeping `<288px` support); add `segmentedTextColumn` (`minWidth: 150, flexBasis: 150`) and `flexWrap: 'wrap'` on `modeGroup`.

### SUDOKU-043 — Unapplied UI fixes on `HEAD` (`21f910a`): `maxFontSizeMultiplier` & 320px compact layout safeguards
- **Status:** Open *(previously edited outside `HEAD` — confirmed missing on `21f910a`)*
- **Area:** UI / Layout / Dynamic Type
- **Location:** [HomeComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/HomeComponents.tsx#L140-L147), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L356-L429), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L548-L572), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L800), [WinOutcome.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/WinOutcome.tsx#L96-L170)
- **Issue:** Missing `maxFontSizeMultiplier` caps and compact `<360px` font/padding adjustments across `DifficultyModeCard` (~72px text column on 320px), `ContinuePuzzleCard` `Resume` button, `SudokuBoardCell` (`cellValue`/`note`), `DigitKeypad` (`adjustsFontSizeToFit` no-op on web; `remainingText` lacks `minimumFontScale`), `InputModeGroup.modeRow` (no `flexWrap: 'wrap'`), `GameStatus` `statusEnd` squeezing `00:00` beside 48px pause target, and `WinOutcome` (`SCORE` / `"Hints Used"` / `152×152` `trophyWrap`).
- **Fix:** Re-apply `maxFontSizeMultiplier` caps and compact `<360px` sizing, add `flexWrap: 'wrap'` to `InputModeGroup.modeRow`, and scale `trophyWrap` / `primaryStatsCard` padding on short/narrow screens.

### SUDOKU-044 — Unapplied theme contrast fix on `HEAD` (`f71bacd`): `bonusBanner` highlight & `error` on gradient stops
- **Status:** Open *(confirmed missing on `f71bacd`)*
- **Area:** UI / Accessibility / Theme
- **Location:** [WinOutcome.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/WinOutcome.tsx#L171-L194), [tokens.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/theme/tokens.ts#L35), [tokens.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/theme/tokens.ts#L207)
- **Issue:**
  - `bonusHighlight` (`difficultyAccents.medium` over `${medium}1C` composited on upper gradient stops) fails 4.5:1 on all 5 light themes (`default`: `grad[0]` **3.30:1**, `grad[1]` **3.94:1**, `grad[2]` **4.44:1**; `warm-cream`: **3.68 / 4.22**; `sage`: **3.28 / 4.32**; `rose`: **3.04 / 3.69**; `lavender`: **3.11 / 3.68**).
  - `error` on `pageGradient[0]` fails 4.5:1 on 4 light themes (`default` **4.41:1**, `sage` **3.30:1** and `grad[1]` **4.40:1**, `rose` **4.00:1**, `lavender` **4.11:1**).
- **Fix:** Add an opaque `colors.surface` base under `bonusBanner`, darken `default.difficultyAccents.medium` (e.g., `#8A4B04`), darken `sage.error` (e.g., `#9C3128`), and avoid placing raw `error` text over `grad[0]`.

### SUDOKU-060 — Missing SQLite migration for 4 new `v1_active_game` columns (pre-release note)
- **Status:** Open *(deferred during local dev — clear DB to rerun; required before updating existing installs)*
- **Area:** Data / SQLite
- **Location:** [database.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/database.ts#L5), [database.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/database.ts#L58-L61), [database.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/database.ts#L73-L82)
- **Issue:** `f71bacd` added `bonus_score`, `streak_count`, `last_correct_elapsed_seconds`, and `credited_streak_cell_keys_json` to `initialSchemaSql` while keeping `schemaVersion = 1`. Existing pre-`f71bacd` databases fail `loadSnapshot()` with `no such column: bonus_score` (leaving `persistenceRepository = null`).
- **Fix:** Before releasing to existing installs, bump `schemaVersion` and add a transactional `ALTER TABLE v1_active_game ADD COLUMN ...` migration (plus a migration test).

### SUDOKU-061 — `ScorePopupItem` lacks horizontal clamping and clips on edge columns (`0`/`8`)
- **Status:** Open
- **Area:** UI / Layout
- **Location:** [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L13-L14), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L297-L300), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L333), [game.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/game.tsx#L321-L328)
- **Issue:** Fixed `SCORE_POPUP_WIDTH = 64` centered on `centerX` extends past the board/viewport on columns `0` and `8`: at `boardWidth = 280` (`-15.22px` / `+15.22px`, clipped by `horizontalBoardScroll`), at `312px` (`9.44px` past viewport), and at `352px` (`7.22px` past viewport). Row `8` bottom also extends `+1.32px` past a `280px` board.
- **Fix:** Clamp `left` to `[0, boardWidth - SCORE_POPUP_WIDTH]` (and `top` to `[0, boardWidth - SCORE_POPUP_HEIGHT]`).

### SUDOKU-062 — `ScorePopupItem` Dynamic Type wrapping, digit overlap, and low pill border contrast
- **Status:** Open
- **Area:** UI / Accessibility / Theme
- **Location:** [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L300), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L350), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L984-L1007)
- **Issue:**
  - `scorePopupText` (`fontSize: 14, lineHeight: 17`) has no `numberOfLines={1}` or `maxFontSizeMultiplier` inside a fixed `64×22` box (clips/wraps at Dynamic Type ≥ 1.3×).
  - `anchorTop` overlaps the placed digit on both `280px` phones and `620px` tablets as it drifts upward `-12px`.
  - `scorePopupPill` has no border, leaving `surface` vs `peerCell` contrast at **1.06–1.10:1** on light themes and **1.29:1** on `midnight`.
- **Fix:** Add `numberOfLines={1}` + `maxFontSizeMultiplier={1.2}`, adjust `anchorTop` / travel direction so the digit stays unobstructed, and add `borderWidth: borderWidths.hairline, borderColor: colors.border` on `scorePopupPill`.

### SUDOKU-063 — `midnight` `LostOutcomeModal` `progressFill` fails 3:1 contrast against `progressTrack`
- **Status:** Open
- **Area:** UI / Accessibility / Theme
- **Location:** [LostOutcome.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/LostOutcome.tsx#L48-L63), [tokens.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/theme/tokens.ts#L72-L75)
- **Issue:** On `midnight`, `colors.accent` (`#1D74DF`) over `colors.border` (`#32383F`) has **2.60:1** contrast (< 3:1 WCAG non-text contrast).
- **Fix:** Use `colors.highlightText` (`#5AA4FA`) for `midnight` progress fill (or adjust the track token).

### SUDOKU-064 — Tablet layout stretches game chrome up to 300px wider than the board
- **Status:** Open
- **Area:** UI / Layout
- **Location:** [AppScreen.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/AppScreen.tsx#L76), [game.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/game.tsx#L288)
- **Issue:** On tablets (768–1024px+), `AppScreen` caps content at `maxWidth: 920` while `GameRoute` caps `boardWidth` at `620`, leaving `GameHeader`, `GameStatus`, `GameControls`, `InputModeGroup`, and `DigitKeypad` up to 150px wider on each side than the centered board.
- **Fix:** Add a `contentMaxWidth` prop on `AppScreen` (or wrap the game column in `maxWidth: 620, width: '100%', alignSelf: 'center'`).

### SUDOKU-065 — `GameStatus` squeezes timer on 320px viewports and elevated Dynamic Type
- **Status:** Open
- **Area:** UI / Layout / Dynamic Type
- **Location:** [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L935-L955)
- **Issue:** On a 320px screen, `statusMiddle` (`Score: 1,250`, no `flexShrink`/`numberOfLines`/`maxFontSizeMultiplier`) leaves only ~40–46px for `00:00` beside the 48px `pauseTouchTarget`, causing wrapping/clipping at Dynamic Type ≥ 1.2× or 3-digit minutes.
- **Fix:** Allow `statusMiddle` to shrink (`flexShrink: 1`), add `numberOfLines={1}` + `maxFontSizeMultiplier`, and tighten `<360px` spacing/font sizes.

### SUDOKU-066 — `Mistake → Undo` awards Perfect Win bonus while keeping `-10` penalty and broken streak
- **Status:** Open *(confirm product intent)*
- **Area:** Domain / Scoring
- **Location:** [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L25-L30), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L573-L580), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L872-L879)
- **Issue:** Because `UndoFrame` restores `mistakes` to `0` while excluding `score`/`bonusScore`/`streakCount`, undoing a mistake lets the player finish with `isPerfectWin === true` (`+PERFECT_WIN_BONUS`, 100% accuracy, `perfectWins += 1`) despite a permanent `-10` deduction and reset streak.
- **Fix:** Either track irreversible `mistakesMade` for Perfect Win / accuracy, or explicitly document in `docs/scoring-streak.md` that undoing a mistake keeps `-10` and the streak reset while restoring Perfect Win eligibility.

### SUDOKU-067 — `parseCreditedStreakCellKeys` coerces empty/whitespace/signed/decimal strings into valid cell keys
- **Status:** Open
- **Area:** Data / Persistence
- **Location:** [persistence.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/persistence.ts#L523-L538)
- **Issue:** `Number(parts[0])` / `Number(parts[1])` turns `""` and `"   "` into `0`, `"1.0"` / `"+1"` into `1`, and `"00"` into `0`. A malformed payload like `[":", ":3", " 1 :2.0"]` produces valid-looking keys that lock uncredited cells out of score/combo credit after reload.
- **Fix:** Validate both parts against `/^(?:0|[1-9]\d*)$/` before calling `Number(...)`.

### SUDOKU-068 — `lastScoreFeedback` remains stale on several non-scoring action paths
- **Status:** Open
- **Area:** State / Domain
- **Location:** [gameStore.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/gameStore.ts#L653-L699), [gameStore.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/gameStore.ts#L753-L759), [gameStore.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/gameStore.ts#L830-L845), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L328-L331), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L404-L409), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L436-L441)
- **Issue:** `lastScoreFeedback` is not cleared on Cell First `tapDigit` (no `selectedCell` tooltip, given/valid cell, Pencil + Auto Notes empty cell toggle), Digit First completed digit tap, `eraseSelected` (Auto Notes empty cell / no target), duplicate-conflict note paths (`togglePencilNote`, `toggleAutoNote`), empty-stack `undo`, `!result.hint` `smartHint`, or `setInputMode`. *(Remount replay is guarded by `initialScoreFeedbackRef`, but stale feedback stays on `activeSession`.)*
- **Fix:** Clear `lastScoreFeedback: null` on mutating non-scoring paths (and conflict returns if the invariant is "any action clears `lastScoreFeedback`").

### SUDOKU-069 — Generator `--append` extensionless file bypass & `sudoku_generation_rules.md` `--relax-ranges` default drift
- **Status:** Open
- **Area:** Generator / Docs
- **Location:** [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L27), [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L221-L224), [sudoku_generation_rules.md](file:///home/kavitha/Documents/apps/sudoku/docs/sudoku_generation_rules.md#L9)
- **Issue:**
  - Passing `--append --output existing-file` (no `.json` suffix) bypasses the extension guard, generates all 4,500 puzzles, and only then fails at `mkdir(outputPath)` with `EEXIST`.
  - `docs/sudoku_generation_rules.md:9` states `--relax-ranges` is enabled by default, but `cli.mjs:27` defaults `relaxRanges: false`.
- **Fix:** Reject non-directory paths via `stat(outputPath)` before generating when `--append` is set (share with `SUDOKU-038`), and correct `docs/sudoku_generation_rules.md:9`.

---

## Low

### Domain
- **SUDOKU-013** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts): Check `conflictingPeers` *before* deep-cloning the notes grid in `togglePencilNote` / `toggleAutoNote`; fuse `clearCellNotes` + `removeDigitFromPeerNotes` into a single pass in `syncAutoNotesAfterValidEntry`, `enterValue`, and `useSmartHint`.
- **SUDOKU-014** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts): Bounds-check `autoNotesGrid` dimensions against `geometry.size` in `toggleAutoNote` before indexing `nextGrid[cell.row]![cell.column]`.
- **SUDOKU-015** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts): Align `invalid`-cell handling and `selectedCell` updates between `togglePencilNote` and `toggleAutoNote` (or explicitly document the intentional difference).
- **SUDOKU-016** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts): Optionally re-verify `isAutoCompleteEligible` inside `finishAutoComplete` before declaring a win.
- **SUDOKU-017** — [hints.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/hints.ts#L45), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts): Clamp `balance` and `winsTowardNextHint` in `recordWinForHints`, and reuse `MAX_HINT_BALANCE` instead of hardcoding `25` in `normalizeHintBalance`.
- **SUDOKU-018** — [status.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/status.ts#L38): Only update `bestTimeSeconds` when `Number.isFinite(rawElapsed) && rawElapsed >= 0`.
- **SUDOKU-019** — [progression.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/progression.ts#L40): Ensure `assignedPuzzleId` is present in `usedPuzzleIds` on the early return path in `assignNextPuzzle`.
- **SUDOKU-045** — [engine.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/engine.ts#L20-L23), [engine.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/engine.ts#L320-L334): Add `default: return null;` to `getSupportedBoxDimensions` and guard `Boolean(geometry.box)` in `validateBoard` so unsupported runtime `size` returns `{ isValid: false, ... }` instead of throwing `TypeError`.
- **SUDOKU-046** — [engine.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/engine.ts#L131-L158): Check `givens.length !== geometry.size` in `isValidReferenceForGivens` so extra rows in `givens` aren't silently ignored.
- **SUDOKU-047** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L325-L341): `togglePencilNote` clears an `invalid` entry even when *removing* an existing note (`noteIndex >= 0`); Section 4.4 specifies clearing only when *adding* a conflict-free note.
- **SUDOKU-048** — [engine.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/engine.ts#L285-L318): Guard `rowValue`/`columnValue`/`boxValue` with `Number.isInteger(v) && v >= 1 && v <= geometry.size` in `getCellCandidates` before shifting `1 << (v - 1)` (prevents mod-32 truncation masking valid digits on malformed boards).
- **SUDOKU-049** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L160-L170): Clear `lastConflict: null` on the `'lost'` transition inside `setMistakeLimit`.
- **SUDOKU-050** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L358), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L473), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L546): Use `!= null` / `== null` (or `?? null`) after optional chaining on `entries[r]?.[c]` in `getAutoNotesGrid`, `canEraseSelectedCell`, and `eraseCell` so `undefined` is not treated as occupied.

### Data / Sentry / Config
- **SUDOKU-020** — [database.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/database.ts#L70), [persistence.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/persistence.ts): Verify all 5 expected `v1_*` tables in `initializeDatabase` (not just `v1_active_game`), and consider upserts instead of `UPDATE` for singleton/keyed tables.
- **SUDOKU-021** — [persistence.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/persistence.ts#L440): Call `validateBoard(boardWithValid, puzzle.geometry).isValid` inside `restoreActiveSession` to reject corrupted rows with conflicting `validity: 'valid'` entries.
- **SUDOKU-022** — [persistence.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/persistence.ts#L311): Guard `typeof row.used_puzzle_ids_json === 'string'` before calling `.trim()`.
- **SUDOKU-023** — [gameStore.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/gameStore.ts#L365): Guard `restartActiveGame()` against `session.state.completion.status === 'won'`.
- **SUDOKU-024** — [sentry.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/diagnostics/sentry.ts): Defense-in-depth: strip `frame.vars` on exception stack frames, pass `context.code` through `sanitizeDiagnosticText`, and add `'gesture'` to `BLOCKED_BREADCRUMB_CATEGORIES`.
- **SUDOKU-025** — [DiagnosticErrorBoundary.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/diagnostics/DiagnosticErrorBoundary.tsx#L21): Deduplicate or cap repeated identical error captures when the user presses "Try again" on a deterministic render error.
- **SUDOKU-026** — [app.json](file:///home/kavitha/Documents/apps/sudoku/app.json#L9): Decide whether to switch `"userInterfaceStyle": "light"` to `"automatic"` so native alerts/keyboards match the dark `midnight` theme.
- **SUDOKU-051** — [persistence.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/persistence.ts#L190), [persistence.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/persistence.ts#L351): Only keep `best_time_seconds` when `typeof value === 'number' && Number.isFinite(value) && value >= 0`; otherwise store/return `null` (prevents non-numeric SQLite TEXT coercing to `0`).
- **SUDOKU-052** — [sqliteClient.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/sqliteClient.ts#L11-L16): Close the opened `SQLiteDatabase` handle (`database.closeAsync().catch(() => undefined)`) if `initializeDatabase(database)` throws before rethrowing.

### UI / Navigation / Accessibility / Perf
- **SUDOKU-027** — [AppScreen.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/AppScreen.tsx#L50): Use `edges={['top']}` when a `footer` is present and apply bottom safe-area inset padding inside `BottomNavigation` with `colors.surface` to avoid a seam beneath the tab bar.
- **SUDOKU-028** — [index.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/index.tsx#L51), [index.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/index.tsx#L88): Guard `beginMode` / `onResume` against rapid double-taps (prevents pushing duplicate `/game` routes and consuming an extra pool puzzle).
- **SUDOKU-029** — [game.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/game.tsx#L169): Check the boolean return value of `startNewGame('beginner')` on the `!session && !start` fallback instead of staying on `"Preparing a puzzle…"`.
- **SUDOKU-030** — [HomeComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/HomeComponents.tsx#L29), [WinOutcome.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/WinOutcome.tsx), [BottomNavigation.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/BottomNavigation.tsx), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx): Add `accessible={true}` on `bonusBanner` / `BrandLogoMark`, `accessibilityRole="tablist"` on `BottomNavigation`, and `AccessibilityInfo.announceForAccessibility` for `InputTooltipBanner` on iOS VoiceOver.
- **SUDOKU-053** — [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L177-L189), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L356-L407): Unapplied on `HEAD` — pass per-cell `matchedNoteDigit` instead of `matchingDigit` to keep unrelated note cells memoized, hoist static `NOTE_DIGITS = [1..9]`, and render givens bolder (`fontWeight: '700'`) than entered digits (`'500'`).
- **SUDOKU-054** — [game.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/game.tsx#L39-L52), [game.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/game.tsx#L82-L84), [gameStore.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/gameStore.ts#L318), [gameStore.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/gameStore.ts#L370): If `startNewGame`/`restartActiveGame` runs while `AppState.currentState !== 'active'`, `resetTimerTracking(0, true)` starts the store timer even though `ConnectedGameStatus` skips `startInterval()`. Also on Restart after loss (same `puzzle.id`), `timerDisplay` flashes pre-loss seconds for 1 frame before `useEffect` runs.
- **SUDOKU-055** — [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L138): Selecting an *invalid* entered digit currently highlights matching valid digits and notes (because `selectedValue` ignores `selectedEntry.validity`). Confirm intent or restrict to `selectedEntry?.validity === 'valid'`.
- **SUDOKU-056** — [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L470-L482): Align `InputModeGroup` accessibility semantics (`radiogroup` / `radio`) with `SettingSegmentedRow`.

### Generator / Docs / Test Harness
- **SUDOKU-031** — `tools/puzzle-generator/`:
  - Wrap Mulberry32 `state = (state + 0x6d2b79f5) >>> 0` in [generator.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/generator.ts).
  - Track `usedIds` for FNV-1a collisions in `--flat-count` ([cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs)) and dedup board signatures in `validateAndRatePools` ([rating.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/rating.ts)).
  - Document uniqueness precondition on `solveWithTechniques` (UR1) and clarify step counting for Hidden Pair/Triple/UR1 in [techniques.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/techniques.ts).
  - Fix heading typo `(Beginner–Medium)` → `(Beginner–Easy)` in [sudoku_generation_rules.md](file:///home/kavitha/Documents/apps/sudoku/docs/sudoku_generation_rules.md#L41).
  - Add dedicated unit tests for the 17 solving techniques and CLI flags (`--append`, `--exclude`, `--flat-count`, `--relax-ranges`).
  - Expand [verify.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/verify.mjs) to also check actual `countSolutions(givens) === 1`, `result.techniques` equality, `createStablePuzzleId`, `validateBoard(givens)`, `isWinningBoard(referenceSolution)`, `manifest.json` consistency, `daily`/`tournament` wrapper fields (`count`, `idPrefix`, `ratingMethod`, valid `difficulty`), `geometry`, expected pool counts, and `rating.score` recomputation.
  - Investigate Jest open-handle warning (`A worker process has failed to exit gracefully`) reported during multi-suite runs (`--detectOpenHandles`).
- **SUDOKU-057** — [export.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/export.ts#L41), [rating.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/rating.ts#L17-L29), [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L43-L55), [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L104-L106), [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L222), [catalog.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/catalog.ts#L4-L10):
  - Record `solutionCount: 1` on `PreRating` and assert it in `exportSinglePuzzle` instead of hardcoding `1`.
  - Validate unknown CLI flags before checking for a following value (`--bogus` currently reports `"Missing value for --bogus."`).
  - Only append `options.seed` to `manifest.seeds` when at least one new puzzle was added; declare optional `seeds?: readonly number[]` on `CatalogManifest`.
  - Require non-empty `typeof puzzle.id === 'string'` in `loadExistingCatalogPools` before comparing generated IDs.
- **SUDOKU-058** — [generator.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/generator.ts#L103-L104), [generator.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/generator.ts#L239), [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L131), [verify.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/verify.mjs#L17):
  - Guard `!== null && !== undefined` in `hasMinCluesPerUnit`.
  - Reconcile `generator.ts:239` skipping `solveWithTechniques` when `emptyCount < 30` with `--relax-ranges` help text.
  - Consider replacing `import.meta.dirname` in `verify.mjs` with `dirname(fileURLToPath(import.meta.url))` to match `cli.mjs`.

### Scoring / Popup / Persistence / Tests (`f71bacd` review)
- **SUDOKU-070** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L291-L302), [game.tsx](file:///home/kavitha/Documents/apps/sudoku/src/app/game.tsx#L275), [scoring-streak.md](file:///home/kavitha/Documents/apps/sudoku/docs/scoring-streak.md#L40-L43): Winning move computes `lastScoreFeedback` (including Perfect Win bonus, even if the final cell was already in `creditedStreakCellKeys`) right before `game.tsx` immediately unmounts `SudokuBoard9x9` for `WinOutcomeView`, so the popup is never shown. Either skip emitting on `won` or align doc wording.
- **SUDOKU-071** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L296): `ScoreFeedback.id` reads cleared `null` after `selectCell`/`togglePencil`/`pauseTimer`, resetting to `1` on almost every move (harmless in `GameComponents`, which uses `popupKeyRef`, but misleading if consumers treat `id` as globally monotonic).
- **SUDOKU-072** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L693-L707): `startAutoComplete` does not clear `lastScoreFeedback: null`.
- **SUDOKU-073** — [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L153), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L178-L192), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L269-L294): `reduceMotion` starts `false` until async `AccessibilityInfo.isReduceMotionEnabled()` resolves, causing an in-flight popup or conflict pulse to stop and restart a full static timer if reduced motion is enabled.
- **SUDOKU-074** — [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L148), [GameComponents.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.tsx#L297-L301), [GameComponents.test.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/GameComponents.test.tsx#L577-L629): Format `ScorePopupItem` label with `.toLocaleString()`, note minor ~0.55px border-box vs content-box drift on `620px` boards, and add popup tests for `onDone` unmount, `reduceMotion`, edge cols `0`/`8`, rapid consecutive popups, and hidden a11y attributes.
- **SUDOKU-075** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L38), [session.test.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.test.ts#L446-L521), [session.test.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.test.ts#L619), [plan.md](file:///home/kavitha/Documents/apps/sudoku/docs/plan.md#L366): Update stale comments (`creditedStreakCellKeys` "In-memory", `session.test.ts:619` "restore bonusScore/score", `plan.md:366` combo `bonusScore` persistence TODO now done) and add missing assertions (`bonusScore` in Perfect Win test, `lastScoreFeedback` after `selectCell` / on Perfect Win / on `finishAutoComplete`).
- **SUDOKU-076** — [gameStore.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/gameStore.ts#L790-L791), [persistence.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/persistence.ts#L488-L550), [persistence.test.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/persistence.test.ts#L545-L602): Call `getTimedSession(get)` in `autoNotes()`, clamp `bonusScore <= score` on corrupt persisted rows, and add malformed `credited_streak_cell_keys_json` tests.
- **SUDOKU-077** — [LostOutcome.test.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/LostOutcome.test.tsx#L31): First `it.each` case (`default` theme) timed out (>5000ms) under parallel Jest worker load.
- **SUDOKU-078** — [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L73-L81): `loadSignaturesFromPath` crashes on JSON `null`, non-array `pools` values, or `.json`-named directories.
- **SUDOKU-079** — [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L47-L58), [export.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/export.ts#L87): Reject whitespace-only `--seed "   "` / `--id-prefix "   "` and validate `--id-prefix` slug format (avoids `daily--beginner-...`).
- **SUDOKU-080** — [cli.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/cli.mjs#L96-L114), [generator.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/generator.ts#L85-L95), [export.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/export.ts#L25): Validate `difficulty === mode` and array shapes in `loadExistingCatalogPools`; verify `9×9` dimensions in `hasRotationalSymmetry`; reject negative `rating.score` in `exportSinglePuzzle`.
- **SUDOKU-081** — [verify.mjs](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/verify.mjs#L61-L75), [puzzle-rating.md](file:///home/kavitha/Documents/apps/sudoku/docs/puzzle-rating.md#L62-L68), [sudoku_generation_rules.md](file:///home/kavitha/Documents/apps/sudoku/docs/sudoku_generation_rules.md#L33), [generator.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/generator.ts#L264), [techniques.ts](file:///home/kavitha/Documents/apps/sudoku/tools/puzzle-generator/src/techniques.ts#L660): Verify empty-cell bounds & placed-digit soundness in `verify.mjs`, note `>= 30` floor & `solutionCount: 1` in `puzzle-rating.md`, update `"Forcing Chains"` → `"W-Wing"` in `sudoku_generation_rules.md:33`, and note minor perf optimizations in `generator.ts` / `techniques.ts`.

---

## Recently Resolved (verified on `HEAD` `f71bacd`)

- **SUDOKU-059** — Updated `WinOutcome.test.tsx` score/bonus expectations to derive from `CELL_SCORE.beginner` and `PERFECT_WIN_BONUS.beginner` (`100` / `50`).
- **Scoring & Streak overhaul (`e497742`, `2b5556c`, `f71bacd`)** — Started `score` at `0`, scaled `CELL_SCORE` (`50..300`), widened `STREAK_WINDOW_SECONDS` (`15..180s`), set mistake floor to `0`, kept Smart Hint at `+0`, scored uncredited `finishAutoComplete` cells, removed `score`/`bonusScore` from `UndoFrame` (fixing lost-points-on-Undo bug), persisted `bonus_score` / `streak_count` / `last_correct_elapsed_seconds` / `credited_streak_cell_keys_json` in SQLite `v1_active_game`, and added the static `GameStatus` + board-level floating `ScorePopupItem` (`{ id, cell, amount }`). *(Note: see `SUDOKU-060`–`SUDOKU-062` and `SUDOKU-066`–`SUDOKU-068` for follow-ups.)*

- **SUDOKU-032 & SUDOKU-033** — Set `enableNative: false` (pure JS transport through `beforeSend` / `beforeBreadcrumb`), omitted `tracesSampleRate`, and explicitly disabled `enableAutoPerformanceTracing`, `enableNativeFramesTracking`, `enableAppStartTracking`, and `enableStallTracking` (`sentry.ts`, `sentry.test.tsx`).
- **SUDOKU-001** — Prevented combo-score farming via Undo, Erase, and Smart Hint + Erase by tracking `creditedStreakCellKeys` per `GameSession` (now persisted in SQLite `v1_active_game` as of `f71bacd`; `session.ts`, `scoring-streak.md`, `persistence.ts`, `session.test.ts`).
- Hydration overwriting SQLite defaults when `loadSnapshot()` throws (`gameStore.ts`).
- Sentry `error.stack` sanitization and native crash handling flags disabled (`sentry.ts`).
- `app.json` `@sentry/react-native` `disableAutoUpload: true` and `expo-router` COEP/COOP headers for web.
- Cross-puzzle timer cleanup pause guard (`pauseTimer(expectedPuzzleId)` in `game.tsx` / `gameStore.ts`). *(Note: see `SUDOKU-037` and `SUDOKU-054` for Restart edge cases.)*
- `LostOutcomeModal` `<Modal>` wrapping, `accessibilityViewIsModal`, `accessibilityElementsHidden` / `importantForAccessibility`, `SafeAreaView`, `ScrollView`, and `accessibilityLabel="Current Progress"` (`LostOutcome.tsx`, `game.tsx`).
- Nested 48pt `Pressable` targets replacing clipped `hitSlop` on `GameStatus`, `InputModeGroup`, `SettingSegmentedRow`, and `ClassicModeStats` pills, with parent background/border removed on `InputModeGroup` and `SettingSegmentedRow`.
- `enterValue` digit range guard (`session.ts`).
- `setMistakeLimitEnabled(true)` clearing `autoNotesEnabled`, `autoNotesGrid`, `selectedDigit`, and `inputTooltip` on Game Over (`gameStore.ts`).
- `useSmartHint`, `enterValue`, `isAutoCompleteEligible`, and `finishAutoComplete` fast-paths for `solutionCount === 1` (`engine.ts`, `session.ts`).
- `solutionCount: 1` emitted in `export.ts`, verified in `verify.mjs`, and freshly regenerated across all 4,650 puzzles (independently confirmed 4,650/4,650 unique).
- CLI `--append` `.json` guard and `--flat-count` `.json` output validation (`cli.mjs`).
