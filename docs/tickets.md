# Classic Sudoku — Open Repository Tickets

**Last reviewed:** 2026-12-30 (against `HEAD` `21f910a`)  
**Verification baseline:** `npx tsc --noEmit` (0 errors), `npx eslint src metro.config.js` (0 errors, 0 warnings), `npm run format:check` (pass), `npm --prefix tools/puzzle-generator test` (4,650 puzzles verified, 0 false eliminations; independent uniqueness check confirmed 4,650/4,650 unique solutions, 0 ID/technique/geometry mismatches).

---

## Summary

| Priority | Open Count | Notes |
| --- | ---: | --- |
| **High** | 1 | `SUDOKU-032` (Sentry silent event drop on native builds) |
| **Medium** | 23 | Release config, Sentry tracing/redaction, `autoNotesGrid` / hydration / timer races, unapplied UI/contrast/layout fixes, and generator CLI/range checks |
| **Low** | 33 | Defensive guards across domain/persistence/generator, minor a11y/UI polish, `verify.mjs` gaps, and test coverage |

*(Only items confirmed present on `HEAD` `21f910a` are listed under **Recently Resolved** at the bottom.)*

---

## High

### SUDOKU-032 — Sentry `enableNative: !inExpoGo` + `autoInitializeNativeSdk: false` silently drops events on native builds
- **Status:** Open
- **Area:** Diagnostics / Sentry
- **Location:** [sentry.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/diagnostics/sentry.ts#L209-L213)
- **Issue:** Verified in `@sentry/react-native@8.28.1` (`dist/js/sdk.js:116`, `transports/native.js:39-44`, `wrapper.js:135-141`): when `enableNative` is `true` on dev/release builds (`!inExpoGo`), the SDK selects `NativeTransport` (`RNSentry.captureEnvelope`), while `autoInitializeNativeSdk: false` skips calling `RNSentry.initNativeSdk(...)`. Because this CNG app has no manual native Sentry init, all JS events captured on iOS/Android builds are routed to an uninitialized native SDK and silently dropped.
- **Fix:** Set `enableNative: false` to use `makeFetchTransport` strictly inside the JS pipeline (keeping `enableNativeCrashHandling: false`, `enableNdk: false`, `enableWatchdogTerminationTracking: false`, `enableAutoSessionTracking: false`), or remove `autoInitializeNativeSdk: false` if native transport/offline caching is desired.

---

## Medium

### SUDOKU-002 — Add `ios.bundleIdentifier` and `android.package` to `app.json`
- **Status:** Open (Release Blocker)
- **Area:** Config / EAS
- **Location:** [app.json](file:///home/kavitha/Documents/apps/sudoku/app.json#L10-L24)
- **Issue:** `ios.bundleIdentifier` and `android.package` are missing. Both are required for `eas build`, native prebuild, and App Store / Google Play submission.
- **Fix:** Add the real reverse-DNS identifier for both iOS and Android before creating EAS build profiles in Workstream 12.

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
- **Location:** [persistence.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/data/persistence.ts#L296-L378)
- **Issue:** `loadSnapshot()` calls `clearActiveGame()` and `saveModeProgress(reconciled)` outside a transaction and outside `enqueue()`. A crash mid-hydration can leave `v1_active_game` deleted while `v1_mode_progress` is only partially reconciled.
- **Fix:** Group cleanup writes in `loadSnapshot()` inside a single transaction (and serialize via `enqueue()` if re-hydration is ever triggered at runtime).

### SUDOKU-005 — Fix `toggleAutoNote` returning `autoNotesMutated: true` when digit already present on invalid cell
- **Status:** Open
- **Area:** Domain / Auto Notes
- **Location:** [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L375-L386)
- **Issue:** On an invalid cell where `autoNotesGrid[cell]` already contains `digit` (`noteIndex >= 0`), `toggleAutoNote` leaves `digit` unchanged, clears the invalid entry, and still returns `autoNotesMutated: true`.
- **Fix:** Compute `const noteAdded = noteIndex < 0;`, avoid cloning when nothing changed, and return `autoNotesMutated: noteAdded`.

### SUDOKU-006 — Avoid double `isValidReferenceForGivens` validation on every move / hint
- **Status:** Open
- **Area:** Domain / Performance
- **Location:** [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L221-L223), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L566-L568), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L677-L679), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L833-L841)
- **Issue:** On misses (and every call to `enterValue`), `matchesReferenceSolution` calls `isValidReferenceForGivens` (which runs `isWinningBoard(referenceSolution)`), and `hasTrustedUniqueReference` calls it a second time. `puzzle.referenceSolution` is immutable for the life of the puzzle.
- **Fix:** Compute `isValidReferenceForGivens` once per call (or cache per `puzzle` via `WeakMap<SudokuBoard, boolean>`).

### SUDOKU-007 — Optimize `findCompatibleCompletion` for non-unique / fallback boards
- **Status:** Open
- **Area:** Domain / Performance
- **Location:** [engine.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/engine.ts#L168)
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

### SUDOKU-012 — Run full Workstream 12 release checks & device verification
- **Status:** Open
- **Area:** Release / QA
- **Location:** [plan.md](file:///home/kavitha/Documents/apps/sudoku/docs/plan.md)
- **Issue:** `npx expo-doctor`, real `expo-sqlite` on iOS/Android/web OPFS, VoiceOver/TalkBack focus order, `adjustsFontSizeToFit`, `Switch` contrast, `SafeAreaView` inside Android `statusBarTranslucent` `Modal`, and 320px/Dynamic Type rendering have not yet been verified on physical devices or simulators.
- **Fix:** Complete Workstream 12 checks and record real results in `docs/plan.md` (and configure EAS build profiles once `SUDOKU-002` is set).

### SUDOKU-033 — Sentry `tracesSampleRate: 0` still activates default tracing integrations & `expoRouterIntegration()` polling
- **Status:** Open
- **Area:** Diagnostics / Sentry
- **Location:** [sentry.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/diagnostics/sentry.ts#L203-L223)
- **Issue:** Verified in `@sentry/react-native@8.28.1` (`dist/js/integrations/default.js:70-105`): `hasTracingEnabled` checks `typeof options.tracesSampleRate === 'number'`, so `0` evaluates to `true`. Because `enableAutoPerformanceTracing` defaults to `true`, default integrations still attach `expoRouterIntegration()` (50ms/5s polling), `appStartIntegration`, `nativeFramesIntegration`, `stallTrackingIntegration`, `appRegistryIntegration`, `reactNativeTracingIntegration`, and `timeToDisplayIntegration`.
- **Fix:** Omit `tracesSampleRate` (leave `undefined`) when tracing is disabled and explicitly pass `enableAutoPerformanceTracing: false`, `enableNativeFramesTracking: false`, `enableAppStartTracking: false`, and `enableStallTracking: false`.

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
- **Location:** [gameStore.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/state/gameStore.ts#L845-L866)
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
  - `hintBadge` (`hintCount === 0`) renders `#FFFFFF` on `colors.disabled`: **2.21–2.88:1** across all 5 light themes.
  - `Switch` uses `thumbColor={colors.surface}`: **1.37:1** against `midnight` OFF track (`#32383F`) and **1.35–1.41:1** against light-theme OFF tracks (`colors.border`).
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

### SUDOKU-044 — Unapplied theme contrast fix on `HEAD` (`21f910a`): `bonusBanner` highlight & `sage.error`
- **Status:** Open *(confirmed missing on `21f910a`)*
- **Area:** UI / Accessibility / Theme
- **Location:** [WinOutcome.tsx](file:///home/kavitha/Documents/apps/sudoku/src/shared/ui/WinOutcome.tsx#L171-L194), [tokens.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/theme/tokens.ts#L35), [tokens.ts](file:///home/kavitha/Documents/apps/sudoku/src/shared/theme/tokens.ts#L219)
- **Issue:** `default.difficultyAccents.medium` (`#9C5705`) over `#9C57051C` composited onto `pageGradient[2]` (`#F2F7FD`) is **4.44:1** (< 4.5:1; **3.94:1** over `pageGradient[1]`). `sage.error` (`#AE3D32`) on `pageGradient[1]` (`#CDE2D7`) is **4.40:1**.
- **Fix:** Darken `default.difficultyAccents.medium` (e.g., `#8A4B04`), darken `sage.error` (e.g., `#9C3128`), and consider an opaque `colors.surface` base under `bonusBanner` tint.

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
- **SUDOKU-047** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L285-L304): `togglePencilNote` clears an `invalid` entry even when *removing* an existing note (`noteIndex >= 0`); Section 4.4 specifies clearing only when *adding* a conflict-free note.
- **SUDOKU-048** — [engine.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/engine.ts#L117-L123), [engine.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/engine.ts#L285-L318): Guard `rowValue`/`columnValue`/`boxValue` with `Number.isInteger(v) && v >= 1 && v <= geometry.size` in `getCellCandidates` before shifting `1 << (v - 1)` (prevents mod-32 truncation masking valid digits on malformed boards).
- **SUDOKU-049** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L151-L160): Clear `lastConflict: null` on the `'lost'` transition inside `setMistakeLimit`.
- **SUDOKU-050** — [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L322), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L425), [session.ts](file:///home/kavitha/Documents/apps/sudoku/src/domain/sudoku/session.ts#L497): Use `!= null` / `== null` (or `?? null`) after optional chaining on `entries[r]?.[c]` in `getAutoNotesGrid`, `canEraseSelectedCell`, and `eraseCell` so `undefined` is not treated as occupied.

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

---

## Recently Resolved (verified on `HEAD` `21f910a`)

- **SUDOKU-001** — Prevented combo-score farming via Undo, Erase, and Smart Hint + Erase by tracking in-memory `creditedStreakCellKeys` per `GameSession` (`session.ts`, `scoring-streak.md`, `session.test.ts`).
- Hydration overwriting SQLite defaults when `loadSnapshot()` throws (`gameStore.ts`).
- Sentry `error.stack` sanitization and native crash handling flags disabled (`sentry.ts`). *(Note: see `SUDOKU-032` for `enableNative: !inExpoGo` + `autoInitializeNativeSdk: false` transport conflict and `SUDOKU-033` for `tracesSampleRate: 0`.)*
- `app.json` `@sentry/react-native` `disableAutoUpload: true` and `expo-router` COEP/COOP headers for web.
- Cross-puzzle timer cleanup pause guard (`pauseTimer(expectedPuzzleId)` in `game.tsx` / `gameStore.ts`). *(Note: see `SUDOKU-037` and `SUDOKU-054` for Restart edge cases.)*
- `LostOutcomeModal` `<Modal>` wrapping, `accessibilityViewIsModal`, `accessibilityElementsHidden` / `importantForAccessibility`, `SafeAreaView`, `ScrollView`, and `accessibilityLabel="Current Progress"` (`LostOutcome.tsx`, `game.tsx`).
- Nested 48pt `Pressable` targets replacing clipped `hitSlop` on `GameStatus`, `InputModeGroup`, `SettingSegmentedRow`, and `ClassicModeStats` pills, with parent background/border removed on `InputModeGroup` and `SettingSegmentedRow`.
- `enterValue` digit range guard (`session.ts`).
- `setMistakeLimitEnabled(true)` clearing `autoNotesEnabled`, `autoNotesGrid`, `selectedDigit`, and `inputTooltip` on Game Over (`gameStore.ts`).
- `useSmartHint`, `enterValue`, `isAutoCompleteEligible`, and `finishAutoComplete` fast-paths for `solutionCount === 1` (`engine.ts`, `session.ts`).
- `solutionCount: 1` emitted in `export.ts`, verified in `verify.mjs`, and freshly regenerated across all 4,650 puzzles (independently confirmed 4,650/4,650 unique).
- CLI `--append` `.json` guard and `--flat-count` `.json` output validation (`cli.mjs`).
