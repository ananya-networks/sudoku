---
name: react-native-reanimated
description: Design and implement smooth, responsive animations in Expo and React Native with Reanimated, including board feedback, transitions, and celebratory motion.
---

# React Native Reanimated

## Objective
Build purposeful animations that stay responsive during normal React Native rendering and keep animation state separate from Sudoku and app state.

## Trigger conditions
Use for Reanimated shared values, animated styles, entering/exiting or layout transitions, animated gestures, board-cell feedback, and celebration effects. Use Expo Audio guidance separately for sound playback.

## Workflow
1. Inspect the installed Expo, React Native, Reanimated, and Worklets versions and the existing animation patterns.
2. For Expo work, read the matching versioned Expo docs and `https://docs.expo.dev/llms.txt`; follow the SDK-specific Reanimated and Worklets documentation. Do not assume an API from another SDK or Reanimated major version.
3. Define the user-visible state change and choose whether it needs an animation. Keep the behavior understandable when motion is reduced or unavailable.
4. Use React state or the domain store for semantic game state, and Reanimated shared values for frame-by-frame animation values.
5. Implement the smallest animation that communicates the state change, then verify it on supported platforms and representative devices.

## Development guidelines
- Install Expo-compatible versions with `npx expo install react-native-reanimated react-native-worklets` (or `bunx expo install` when the repository uses Bun). Recheck the installed SDK documentation before adding or changing configuration.
- Prefer Reanimated for transitions, sequences, cell selection/entry feedback, conflict emphasis, progress changes, and celebration motion. Do not add a second animation framework for the same interactions without a concrete need.
- Keep animation callbacks and style calculations focused. Do not set React state on every frame or make animation completion a prerequisite for accepting a move, updating score, or completing a puzzle.
- In a Sudoku grid, animate only cells whose visible state changed; avoid starting animations across all 81 cells for one move.
- Respect reduced-motion preferences and preserve clear non-animated selected, invalid, disabled, and success states.
- Keep gestures separate from animation choice. Add Gesture Handler only when the interaction requires custom gestures; ordinary board taps do not need it.
- Follow current Reanimated threading and worklet APIs. Do not copy legacy `runOnJS`, Babel-plugin, or worklet examples without verifying them against the installed version.
- Keep animation failure or cancellation from changing game correctness or persistence.

## Testing requirements
- Verify that selection, valid/invalid entry feedback, transitions, and win celebrations respond to the intended state exactly once.
- Check rapid repeated input, screen changes during an animation, reduced-motion behavior, and iOS/Android rendering.
- Use the project's existing test setup for behavior tests when the task calls for tests; do not create a new test framework solely for an animation.

## Acceptance criteria
- Motion communicates a real state change and never blocks Sudoku input or game completion.
- Animation APIs and configuration match the installed Expo SDK and Reanimated version.
- The game remains clear and usable when motion is reduced or omitted.
