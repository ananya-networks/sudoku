# Classic Sudoku — Design System and UI Components

**Product requirements:** [`design-document.md`](./design-document.md)  
**Delivery tracking:** [`plan.md`](./plan.md)  
**Visual references:** [`docs/layout/`](./layout/README.md)

This document defines the Version 1 visual foundations, semantic theme tokens, typography and spacing scales, and reusable React Native component contracts. Where visual references under `docs/layout/` conflict with product behavior, [`design-document.md`](./design-document.md) takes precedence.

---

## 1. Visual Foundations

Version 1 supports six themes across all in-scope screens and outcome states: **Default** (light gray and blue), **Midnight** (matte charcoal and cobalt blue), **Warm Cream** (`warm-cream`, warm cream and amber-orange), **Sage** (pale sage and forest green), **Rose** (blush and berry), and **Lavender** (lilac and violet). Use the default Home and Game Board compositions as the visual starting point, applying each theme's palette consistently.

Use React Native `StyleSheet` with shared typed semantic theme tokens (`src/shared/theme/tokens.ts`) rather than repeating raw colors in screen or component styles. Keep game rules, scoring, and puzzle assignment outside presentation components.

### 1.1 Home and Navigation Visual Direction

- **Home greeting & branding:** Place the theme-aware logo mark immediately to the left of the greeting on the same row, with the circular Settings icon button on the right and no separate page header. Place the inspirational quote on the next line, left-aligned to the content and separated from the greeting by an `xs` gap.
- **Page background:** `AppScreen` applies each theme's 4-stop vertical page background gradient (`pageGradient` at `[0, 0.25, 0.55, 1]`) consistently across all routes (`Home`, `Game`, `Win`, `Settings`, `Profile`).
- **Continue card:** Use the two-column Continue card with `md` padding and `xs` detail gaps, showing an uppercase `CONTINUE PUZZLE` eyebrow, difficulty and level in `textPrimary`, and filled/remaining counts in the left column, plus a theme-gradient **Resume** button in the right column.
- **Difficulty cards:** Apply each mode's gradient (`difficultyCardGradients`) and soft mode-tinted border across all six cards, emphasizing the active/initial mode with a stronger `modeAccent` border (`1.5pt`). Keep card borders, soft elevation, and per-mode accents in theme tokens so switching themes updates the page and difficulty cards together.
- **Bottom navigation:** Use a solid `surface` bar with an icon above a small label and selected dot indicator for each tab; keep **Explore** disabled and non-navigable.

### 1.2 Theme Color Roles

#### Default palette

| Semantic role | Baseline value | Use |
| --- | --- | --- |
| `background` | `#F4F5F9` | Screen background |
| `surface` | `#FFFFFF` | Cards, sheets, and keypad surfaces |
| `textPrimary` | `#28303E` | Main content and given digits |
| `textSecondary` | `#435063` | Supporting copy and secondary labels |
| `accent` | `#1964EB` | Primary actions, selected emphasis, and valid entered digits (`highlightText` `#0E42B3`) |
| `border` | `#CCD3E0` | Card edges and board separators |
| `disabled` | `#A8AFBC` | Disabled controls and labels |

#### Theme variants

| Theme | `background` | `surface` | `textPrimary` | `textSecondary` | `accent` / `highlightText` | `border` | `disabled` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Midnight | `#14181B` | `#1D2124` | `#E2E7EC` | `#9AA4B0` | `#1D74DF` / `#5AA4FA` | `#32383F` | `#69727C` |
| Warm Cream (`warm-cream`) | `#FEF4E8` | `#FFFFFF` | `#1E2738` | `#544338` | `#9E3B00` / `#8A3200` | `#E9D6C5` | `#A6958A` |
| Sage | `#F3F4EE` | `#FFFFFF` | `#182A1F` | `#36493F` | `#175738` / `#144D31` | `#D5E1D5` | `#95A69A` |
| Rose | `#FDF2F5` | `#FFFFFF` | `#331D26` | `#604F56` | `#9F2B56` / `#7E254A` | `#DEDBDC` | `#A59CA0` |
| Lavender | `#F5F3FF` | `#FFFFFF` | `#231D38` | `#534F64` | `#5B3FD9` / `#4935B0` | `#DCDBDF` | `#9E9CA7` |

#### Board and selection highlight tokens

| Theme | `selectedCell` | `peerCell` | `matchingCell` |
| --- | --- | --- | --- |
| Default | `#ADCAFD` | `#F4F7FC` | `#C4D9FE` |
| Midnight | `#1E62B0` | `#2F343A` | `#184A84` |
| Warm Cream (`warm-cream`) | `#F6C076` | `#FEF8F0` | `#FAD7A3` |
| Sage | `#95CCA9` | `#F5F9F6` | `#B7DEC6` |
| Rose | `#E4C4D0` | `#F9F2F5` | `#EED9E1` |
| Lavender | `#D1C9F4` | `#F5F3FD` | `#E1DCF8` |

Additional semantic roles in `src/shared/theme/tokens.ts` cover `onAccent`, `highlightText`, `shadow`, `selectedCell`, `peerCell`, `matchingCell`, `selectedKey`, `onSelectedCell` (`given`, `entered`, `note`), `error`, `success`, `gridLine`, `boxLine`, `pageGradient` (4-stop screen gradient rendered by `AppScreen` across all routes), `primaryGradient` (shared gradient for primary CTA actions), per-mode `difficultyAccents`, `difficultyBadgeBackgrounds`, `difficultyCardGradients`, per-theme `win` outcome tokens (`headline`, `pillBg`), and per-theme `lost` popup tokens (`backdrop`, `message`). Distinguish errors and selection with more than color alone.

### 1.3 Typography

Use the platform system font stack for general app text via shared `typography` tokens in `src/shared/theme/tokens.ts`; board digits and notes scale proportionally from cell size so they fit within their cells.

| Token | Role | Size / line height | Weight |
| --- | --- | --- | --- |
| `display` | Greeting / display | 32 / 38 | 700 |
| `pageTitle` | Page title (`Personal`, `Settings`, `Game Over`) | 30 / 36 | 700 |
| `heroTitle` | Win hero headline | 28 / 34 | 800 |
| `statValue` | Win primary stat (`TIME`, `SCORE`) | 28 / 34 | 700 |
| `sectionTitle` | Section title / card title / game header | 20 / 26 | 700 |
| `body` / `bodyStrong` | Body copy / mode titles & links | 16 / 24 | 400 / 600 |
| `metricValue` | Compact stat metric (`Accuracy`, `Mistakes`, `Hints Used`) | 16 / 20 | 700 |
| `controlLabel` / `button` | Control label / primary CTA button | 15 / 20 | 600 / 700 |
| `caption` | Supporting copy / pill label | 13 / 18 | 500 |
| `eyebrow` / `meta` | Card eyebrow / status & control labels | 12 / 16 | 600 / 500 |
| `micro` / `badge` | Tab & keypad sublabels / count badges | 11 / 14 | 500 / 700 |
| `keypadDigit` | Digit keypad 1–9 | 30 / 34 | 500 |

Keep text scalable. Do not fix container heights around text; allow labels to wrap or layouts to scroll when system text size increases.

### 1.4 Spacing, Shape, and Sizing

- **Spacing scale:** `xxs = 2`, `xs = 4`, `sm = 8`, `md = 16`, `lg = 24`, `xl = 32` points (`md` for compact control/content gaps and standard card padding, `lg` for section separation and modal padding, `xl` for major section breaks).
- **Radii:** `modal = 28`, `card = 20`, `button = 16`, `control = 14`, `key = 12`, `board = 10`, `pill = 999` points.
- **Border widths & shadows:** `borderWidths` (`hairline`, `thin = 1`, `medium = 1.5`, `thick = 2`) and shared `shadows` (`card`, `modal`) in `src/shared/theme/tokens.ts`.
- **Content shell:** Center page content and cap width at `920` points (`AppScreen`); let cards and primary actions fill available content width.
- **Touch targets & button sizes:** `sizes` in `src/shared/theme/tokens.ts` standardizes `touchTarget = 48`, `button = 52` (full-width CTAs), `compactButton = 44` (with `hitSlop` to preserve `48` points), and `tabBarItem = 52`.
- **Shadows & elevation:** Apply `shadows.card` and `borderWidths.thin` consistently across `SurfaceCard`, `ContinuePuzzleCard`, `DifficultyModeCard`, and `WinOutcome` stat cards; apply `shadows.modal` on `LostOutcomeModal`.
- **Board geometry:** Keep the Sudoku board square and size cells evenly within the available width; tablet portrait/landscape placement and constraints are tracked in Section 4 TODOs.

### 1.5 Shared Component Guidance

- Use cards for grouped content with consistent padding, border, corner radius, and soft shadow; reserve accent emphasis for the primary action or selected state.
- Make primary and secondary actions visually distinct, with visible pressed, selected, and disabled states. Keep labels explicit (`Resume`, `Restart`, `Auto Notes`, `Cell First`, `Digit First`).
- Consume shared typography roles and semantic color tokens; never embed one theme's raw colors inside presentation components.
- Keep game rules out of presentation components; components render supplied domain state and dispatch user actions.
- Preserve readable contrast, communicate warning/selection states with non-color cues, respect reduced motion, and expose semantic accessibility roles, labels, and states across interactive controls, board cells, keypad keys, and navigation items.

---

## 2. Reusable UI Component Inventory

Build shared components from semantic theme tokens so they work across all supported themes, phone/tablet layouts, and color variations defined by the selected theme. Components expose only the states and behavior relevant to their role.

| Component group | Components | Reusable states / behavior |
| --- | --- | --- |
| Typography | Screen title, section title, subtitle, body text, caption, value label | Semantic text styles, theme colors |
| Surfaces | Card, stat card | Default, emphasized, empty |
| Actions | Button, icon button, game control, toggle/switch | Primary/secondary, pressed, selected, disabled, loading where needed |
| Navigation | Tab item, grouped buttons | Active, inactive, disabled; Cell First / Digit First selection |
| Feedback | Dialog, confirmation sheet, feedback banner, progress indicator | Confirmation, error, hint, win/loss, progress states |
| Sudoku board | Sudoku grid, board cell, digit keypad, digit key | Clue/value/note, selected, peer, matching digit, invalid, disabled and remaining count |
| Game status | Timer, score, mistake count, filled-cell progress | Current value and progress updates |
| Results | Congrats summary | Completed puzzle stats |

### 2.1 Home, Game Board, Outcome, Settings, and Profile Component Contracts

This pass defines component contracts for phone-portrait Home, Game Board, Win/Loss outcomes, Settings, and Profile. Tablet contracts are tracked in Section 4 TODOs.

| Component | Inputs and actions | States and behavior | Theme, sizing, and motion |
| --- | --- | --- | --- |
| Home branding and greeting | Brand mark, time-based greeting, quote, top-right Settings action | No separate Home header; logo mark sits inline before the greeting on the same row with the circular Settings button on the right, and the quote left-aligned below separated by an `xs` gap | Semantic text/surface/accent tokens and shared display/body styles; `48pt` Settings target |
| Continue puzzle card | Active puzzle difficulty, current level, filled/remaining editable-cell counts; Resume action | Hidden without an active puzzle. Displays difficulty, level, and filled/remaining counts in the left column, with a theme-gradient `Resume` Pressable and Lucide play icon in the right column. Resume restores state. | Compact `md` (16pt) card padding and `xs` detail gaps; 44pt action face with `hitSlop` for 48pt target; top-left-to-right gradient `Resume` button |
| Difficulty mode card | Mode (`beginner`–`extreme`), theme-aware Lucide icon, displayed level, select action | Six cards in a two-column grid; centered 28pt mode icon sits on the left alongside the mode name and `Lv` badge stacked on the right. Highlights active puzzle's difficulty or `beginner` when idle. Starts at `Lv 1`; informational only. | All six cards use `difficultyCardGradients` with subtle mode-tinted borders (`1pt`) and stronger `modeAccent` border (`1.5pt`) when selected; pill `Lv` badge, soft shadow/elevation, minimum 48pt target. |
| Primary navigation | `Home`, `Explore`, `Personal` destinations; selected destination | `Home` or `Personal` selected; `Explore` disabled and non-navigable | Active/inactive/disabled semantic colors; ≥48pt tab area; icon above label with active indicator dot |
| Game header | Selected difficulty, current level, left-arrow Home action, circular Settings icon action | Stable while puzzle is in progress; actions remain distinct | Active theme tokens; 48pt icon targets (`38×38` circular `surface`/`border` Settings badge); centered title (`20/26`, `700`); press feedback |
| Game status | Mistakes (left), score (middle), timer and pause/play toggle (end) | Updates from session state; grouped directly above the board inside `boardArea`; toggling pause hides the grid behind `GamePausedOverlay` and stops timer/board input; cell-count progress deferred to TODO | `12/16` subtle labels, `15/20` score in `highlightText`, tabular numerals, `24×24` pause button with `12pt` `hitSlop` |
| Game paused overlay (`GamePausedOverlay`) | `boardWidth`, `colors`, `onResume` | Replaces/covers the 9×9 grid container when paused so numbers cannot be viewed or edited while the timer is stopped; displays `"Game Paused"`, subtitle, and `"Resume"` primary CTA | `boardWidth × boardWidth` `surface` card (`radii.board`, `2pt` `boxLine`, `shadows.card`), `selectedCell` pause badge, `primaryGradient` / `onAccent` `"Resume"` button (`minHeight: 48pt`, `radii.button`) across Default, Midnight, Warm Cream, and Sage |
| Sudoku grid and cell | 9×9 givens, entries, notes, selected cell, peer/matching/conflict data; cell selection action | Clue, empty, valid entry, invalid entry, note, selected, peer, matching digit, conflict. Any selected cell shows row, column, and box peers; selected filled cells (or an active `selectedDigit` in Digit First) also highlight all valid matching digits. Clues are never editable. Invalid entries take visual precedence over selection (`error` fill, underlined `error` digit, and accessible invalid label, without an error border overlay, `!`, or blended selection colors). | Square 9×9 grid (`aspectRatio: 1`, `borderRadius: 10`, `2pt` outer/box borders, `1pt` cell borders); `selectedCell` fill highlight without an inner/overlapping selection border; `2pt`-inset 3×3 notes grid sized cleanly to each sub-slot (`tabular-nums`, `'600'` weight); centered with status inside `boardArea` (`xs` horizontal screen padding, `<288pt` horizontal scroll fallback) |
| Digit keypad and key | Digits 1–9, remaining correct placements, selected digit, optional `disabled` lock; digit selection action | Single horizontal 9-key row; available, selected (Digit First with Pencil off), and disabled at zero remaining or while paused / Auto Complete is running. Disabled takes precedence; invalid entries do not reduce remaining count. In Cell First (or whenever Pencil is active), pressing a digit without an eligible empty/editable cell selected shows a floating `"Select an empty cell first"` tooltip above the keypad without selecting a digit. | `minHeight: 62`; `30/34` (`500`) digit centered above `11/14` remaining count; fits available width cleanly; floating pill tooltip (`textPrimary` fill, `surface` text, `radii.pill`) |
| Cell First / Digit First group | Current choice and choice-change action | Positioned between game controls and keypad (`modeRow`): `Remaining` label on the left, compact `Cell First` / `Digit First` pill toggle on the right (`Cell First` default). In Digit First with no digit selected, tapping an empty cell selects it. | `13/18` label, `999` pill radius with `12/15` buttons (`12pt` horizontal / `4pt` vertical padding) and `13pt` vertical `hitSlop` (`≥48pt` touch target); `accent` / `onAccent` selected state |
| Game control | Undo, Erase, Pencil, Auto Notes (`PencilSparkles`), Smart Hint (with hint count badge); callback and availability from session state | Positioned directly below the board inside bottom-anchored `bottomControls` as a single 5-column row. Enabled/disabled and selected states; Auto Notes toggles an in-memory candidate overlay across empty editable cells (highlighted when active without modifying manual Pencil notes or pushing Undo); Undo, Pencil, Auto Notes, and Smart Hint disable while paused or while Auto Complete is running; Smart Hint shows the current hint balance badge. | `48×48` circular icon badges with `12/16` labels below (`selectedCell` fill + `highlightText` when selected; `disabled` tint at `0.5` opacity) |
| Win congrats screen | Completed puzzle difficulty, level, elapsed time, final score, total bonus (`+N PTS` / `Added to Score` callout when combo/Perfect Win bonuses > 0), accuracy, mistakes, hints used; `Next Puzzle` action and bottom tab navigation | Uses static `assets/gold-cup.png` hero trophy (without corner laurel branches or animations), dynamic headline/subtitle, mode/level pill, full-width `TIME` card with stopwatch icon, full-width `SCORE` card (Weekly Best omitted), 3-column `Accuracy` / `Mistakes` / `Hints Used` row, centered `+N PTS` / `Added to Score` callout below metrics when `bonusScore > 0`, `NEXT PUZZLE →` primary CTA, and `BottomNavigation` (`Home`, disabled `Explore`, `Personal`). Excludes worldwide percentile pill and global tournament ranking. | Uses root semantic tokens (`surface`, `border`, `textPrimary`, `textSecondary`, `primaryGradient`, `onAccent`, `difficultyAccents.medium`), `AppScreen`'s 4-stop `pageGradient`, and `theme.win` (`headline`, `pillBg`) across Default, Midnight, Warm Cream, and Sage; `≥48pt` CTA and tab targets; `tabular-nums` values |
| Game Over popup (Lost) | Completed-progress percentage (`getSessionProgressPercent`); `Restart`, `New Game`, and `Back to Home` actions | Centered modal card over a dimmed backdrop on the game board. Shows `MISTAKE LIMIT REACHED` eyebrow, `Game Over` title, `Current Progress` bar + percentage, encouraging message, primary `RESTART →` button, secondary `NEW GAME →` button, and `← Back to Home` action. | Uses root semantic tokens (`surface`, `border`, `background`, `textPrimary`, `textSecondary`, `accent`, `highlightText`, `primaryGradient`, `onAccent`, `peerCell`) and `theme.lost` (`backdrop`, `message`) across Default, Midnight, Warm Cream, and Sage (`docs/layout/*/lost.png`); `≥48pt` button targets; `tabular-nums` percentage |
| Settings icon button (`SettingsIconButton`) | `onPress` navigation action to `/settings`, `colors` | Shared circular Settings entry point used on Home, `GameHeader`, and `ProfileRoute` top-right header | `48×48` touch target wrapping a `38×38` circular `surface`/`border` badge with `20pt` Lucide `Settings` icon |
| Settings toggle row (`SettingToggleRow`) | `title`, `description`, `value`, `onValueChange`, `showDivider` | Used in Settings `Gameplay & Audio` card for Mistake Limit (default on at 5; prompts confirmation if re-enabling mid-game when `mistakes >= mistakeLimit`) and Sound Effects (default on) | `minHeight: 48` row with `bodyStrong`/`caption` labels and themed `Switch` (`accent` active track, `border` inactive track, `surface` thumb) |
| Settings segmented row (`SettingSegmentedRow`) | `title`, `description`, `mode`, `onChange`, `colors`, `showDivider` | Used in Settings `Gameplay & Audio` card for Input Mode (`Cell First` default or `Digit First`), synchronized with `gameStore` and `v1_settings` | `minHeight: 48` row with `bodyStrong`/`caption` labels and compact `999` pill toggle (`accent` / `onAccent` selected state; `hitSlop` for `≥48pt` targets) |
| Theme selector (`ThemeSelector`) | `selectedTheme`, `colors`, `onSelectTheme` | 2-column grid of `Default`, `Midnight`, `Warm Cream`, `Sage`, `Rose`, and `Lavender` preview cards inside Settings `Theme` card; updates active `gameStore` theme immediately | Each card previews its theme's `surface`, `textPrimary`, `textSecondary`, and 3-dot swatch (`pageGradient[0]`, `background`, `accent`), with `1.5pt` `accent` border and checkmark badge when selected; `≥48pt` target |
| Classic mode stats (`ClassicModeStats`) | `selectedMode`, `onSelectMode`, `statusByMode`, `colors` | `Classic Mode` underlined header, horizontal row of six Version 1 difficulty pills (`Beginner`–`Extreme`), and three stacked cards (`Games Won`, `Perfect Wins`, `Best Time`) with `--:--` and empty-state copy when `gamesWon === 0`. Excludes sign-in/sync, profile avatar, total time, `Daily Challenge`, and `Daily League` from `docs/layout/*/stats.png`. | Uses `surface`, `border`, `shadow`, `textPrimary`, `textSecondary`, `accent`, `onAccent`, `highlightText`, `selectedCell`, `win.pillBg`, and `difficultyAccents.medium` across Default, Midnight, Warm Cream, and Sage; `36pt` visual pills with `hitSlop` for `48pt` targets; `tabular-nums` stat values |

---

## 3. Open Design Work — Phone Portrait Game Board

Tracked in Workstream 5 in [`plan.md`](./plan.md):

- None remaining for Phone Portrait Game Board; conflict pulse/shake animation uses React Native `Animated` with an `AccessibilityInfo.isReduceMotionEnabled` static-highlight fallback.

---

## 4. TODO — Future Design & Implementation

These areas remain in Version 1 scope in [`design-document.md`](./design-document.md), and are marked TODO to be designed and implemented later:

- **Auto Complete UI:** Specify and implement the UI activation path and running feedback/animation on top of the existing engine and session-domain Auto Complete support without adding a standalone game-control button.
- **Smart Hint explanation detail & banner placement:** Compute the applied solving technique dynamically at runtime (do not pre-bake step hints into the bundled catalog) by extracting the single-step technique finder from `tools/puzzle-generator/src/techniques.ts` into `src/domain/sudoku/` shared with the generator; keep `findCompatibleCompletion` as fallback for stalled `logicSolved === false` Extreme puzzles or directly selected cells without a single-step deduction; specify elimination-step vs. run-until-placement UX, already-selected cell behavior, and the explanation banner placement/dismissal in the game board UI.
- **Tablet layouts (portrait & landscape):** Breakpoints, content width/gutters, and side-by-side board/control placement in tablet landscape across all four themes.
- **Audio (`expo-audio`):** Full SFX inventory, precedence rules, plugin config (`microphonePermission: false`, `recordAudioAndroid: false`, `enableBackgroundPlayback: false`, `enableBackgroundRecording: false`), silent-mode/mixing behavior, and testing checklist are documented in [`audio.md`](./audio.md).

---

## 5. Stack and Development Tooling

The following table records the Version 1 stack requirements and current repository evidence. Recheck versions before implementation because the Expo SDK and compatible package versions can change.

| Area | Baseline / plan | Current repository evidence |
| --- | --- | --- |
| Mobile framework | Expo SDK with React Native; iOS and Android mobile targets, plus web preview support. | `expo ~58.1.5`, `react-native 0.88.2`, `react-native-web ^0.21.4`, `react-dom 19.3.0`, and `expo-status-bar ~58.0.6` are declared. `app.json` enables iPad support (`requireFullScreen: true`), configures `web.favicon`, and locks orientation to `portrait`. |
| UI runtime | React Native with React. | `react 19.3.0` is declared. |
| Icons and gradients | Lucide icons (`lucide-react-native` with `react-native-svg`) and `expo-linear-gradient`. | `lucide-react-native ^1.94.0`, `react-native-svg 15.16.0`, and `expo-linear-gradient ~58.0.4` are installed and used in Home and Game Board UI. |
| Language | TypeScript for app, UI, and domain code. | `typescript ~6.0.3`, `@types/react ~19.3.0`, and a strict `tsconfig.json` are declared. |
| Navigation | Expo Router with its Expo SDK-compatible peers: `expo-router`, `react-native-safe-area-context`, `react-native-screens`, `expo-linking`, `expo-constants`, and `expo-status-bar`. Install with `npx expo install`. | Dependencies are installed; `package.json` uses `expo-router/entry`, `app.json` configures the Router plugin and typed routes, and route files live in `src/app/`. |
| Styling and themes | React Native `StyleSheet` plus shared typed semantic theme tokens. No external styling library is planned. | Shared tokens are in `src/shared/theme/tokens.ts`; reusable UI is outside the route directory. |
| Animation | React Native built-in `Animated` API for board feedback, transitions, and celebration motion; no external animation library (`react-native-reanimated` removed). | Uses React Native `Animated` API. |
| Sound effects | `expo-audio` for bundled local gameplay sound effects (see [`audio.md`](./audio.md)). | Installed and configured in `app.json` (`microphonePermission: false`, `recordAudioAndroid: false`, `enableBackgroundPlayback: false`, `enableBackgroundRecording: false`) with 6 synthesized `.wav` effects under `assets/audio/` (`153.4 KB` total) and `src/shared/audio/soundEffects.ts`. Real-device verification pending in Workstream 13. |
| Linting | ESLint with Expo's config; run `npx expo lint` and `npx tsc --noEmit` before implementation is considered complete. | `npm run lint` runs Expo lint and `npm run typecheck` runs TypeScript. ESLint 9 and Expo's config are installed. |
| Formatting | Prettier with a shared config and format/check scripts. | Prettier `3.10.2` is installed with `.prettierrc.json`, `npm run format`, and `npm run format:check`. |
| Package manager | npm / `npx` unless the repository adopts Bun. | `package-lock.json` exists; no Bun lockfile was found. |
| Local persistence | `expo-sqlite` for active saves, settings, game status, and per-mode puzzle progress. Keep the generated puzzle catalog as a bundled offline data asset. Install with `npx expo install expo-sqlite`. | Expo SQLite `~58.0.19` is installed; `metro.config.js` enables `.wasm` assets and COOP/COEP headers for web preview. `src/shared/data/database.ts` defines the `v1_*` schema (keeping schema version 1 with the `v1_` prefix until production release), and `src/shared/data/persistence.ts` handles hydration and saves. |
| Client state | Zustand for in-memory shared game/session state, with narrow selectors. SQLite remains the durable source of truth; do not duplicate persistent ownership in a Zustand persistence adapter. Install with `npm install zustand`. | Zustand `^5.1.0` is installed; `src/shared/state/gameStore.ts` manages active session, input mode, and theme state. |
| Sudoku rules and puzzle generation | Implement the engine and generator as project-owned TypeScript modules; do not add a third-party Sudoku rules package. | Implemented under `src/domain/sudoku/` and `tools/puzzle-generator/`; per-mode lazy-loaded catalog lives under `src/shared/data/catalog/` (`manifest.json` + `<mode>.json`). |
| Error diagnostics | Sentry for error/crash diagnostics only, best-effort and privacy-limited. | `@sentry/react-native ~8.28.1` is installed with its config plugin in `app.json` (org/project read from `SENTRY_ORG` / `SENTRY_PROJECT` / `SENTRY_AUTH_TOKEN` at build time) and `getSentryExpoConfig` in `metro.config.js` (`includeWebReplay: false`, `includeWebFeedback: false`, preserving `.wasm` and COOP/COEP headers). `src/shared/diagnostics/sentry.ts` and `DiagnosticErrorBoundary.tsx` initialize only when `EXPO_PUBLIC_SENTRY_DSN` is set, disable PII/screenshots/tracing/UI breadcrumbs, scrub puzzle/player payloads, and fail silently so gameplay is never blocked. Requires a development build for native Sentry crash handling. |
| Builds and distribution | Use EAS Build/Submit/Update for cloud builds, signing, submission, and OTA updates where applicable. | `eas.json` (`development`, `preview`, `production` with `appVersionSource: "remote"`) and `com.ananyanetworks.sudoku` (`ios.bundleIdentifier` / `android.package`) are configured. |
| Automated tests | Use Jest 30 with `jest-expo` for unit tests and React Native Testing Library 14 or later for component tests. Use Maestro for critical device flows if E2E coverage is implemented. | Jest `~30.5.2`, `jest-expo ~58.0.16`, React Native Testing Library `^14.1.1`, and `@react-native/jest-preset ^0.88.2` are installed; domain and catalog unit tests exist (`src/domain/sudoku/*.test.ts`, `src/shared/state/catalogLoading.test.ts`). |

Use the Expo version declared in `package.json` to consult matching Expo documentation before adding packages or using Expo, EAS, or React Native APIs. Prefer Expo-compatible modules, install them through `npx expo install`, and use config plugins for native configuration in this Continuous Native Generation project. The `ios/` and `android/` directories are absent and generated by Expo; do not create or edit them manually. Configure native behavior in `app.json` or config plugins. Installed runtime dependencies for this release include Expo Router, Expo SQLite, Zustand, Expo Linear Gradient, Lucide React Native, React Native SVG, and React Native Web (`react-dom`). Use React Native `StyleSheet` for styling; game rules and puzzle generation remain project-owned TypeScript. Install non-Expo packages with npm and verify peer compatibility before adding them. Primary product targets remain iOS and Android phones/tablets, with web configured for browser development preview.
