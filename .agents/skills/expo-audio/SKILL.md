---
name: expo-audio
description: Implement cross-platform audio playback and recording with Expo Audio, including local sound effects and audio lifecycle behavior.
---

# Expo Audio

## Objective
Use Expo Audio for reliable, cross-platform sound playback in Expo apps, with permissions and native configuration limited to the features the product actually needs.

## Trigger conditions
Use for `expo-audio` setup, playback, recording, audio-mode behavior, sound settings, and audio lifecycle issues. For this Sudoku project, the in-scope need is a short local congratulatory sound effect when a puzzle is won.

## Workflow
1. Read the Expo major version from `package.json` and inspect the installed `expo-audio` version and app config.
2. Read the matching versioned Expo Audio documentation and `https://docs.expo.dev/llms.txt`; use the current SDK-specific API rather than examples from `expo-av` or older Expo Audio versions.
3. Confirm the sound's trigger, default setting, mute behavior, and whether the product needs playback, recording, or background audio.
4. Install the SDK-compatible package and any config plugin options only when required by the selected behavior.
5. Implement playback with a clear player lifecycle and ensure the app continues normally if sound cannot play.

## Development guidelines
- Install with `npx expo install expo-audio` (or `bunx expo install expo-audio` in Bun projects) so Expo selects a compatible version.
- Prefer bundled local audio assets for short, deterministic game effects; do not fetch a win sound from a network service.
- Use the documented `useAudioPlayer` lifecycle for component-owned playback. Reuse a player for a repeated effect when practical, and follow current docs for replay/seek behavior.
- Read the player's mute setting before playing. A missing asset, unavailable output device, or playback error must not block the win flow, save, or navigation.
- Keep sound-effect playback distinct from background music. Do not enable microphone permissions, recording, lock-screen controls, or background playback for a short win sound.
- Configure silent-mode and audio-interruption behavior to match the product requirements and verify the result on iOS and Android.
- Do not use deprecated `expo-av` audio APIs for new work. Recheck the installed SDK documentation because Expo Audio APIs can change between SDK releases.

## Testing requirements
- Verify that an enabled win sound plays once for a win and a disabled sound setting suppresses playback.
- Check repeated wins, route changes, app backgrounding, device silent mode, audio interruptions, and unavailable audio output.
- Confirm no microphone permission is requested for playback-only behavior.
- Use the project's existing test setup for sound-trigger behavior when the task calls for tests; validate actual audio on supported devices or a suitable development build.

## Acceptance criteria
- Sound uses the current SDK-compatible Expo Audio API and only the permissions/configuration needed for its purpose.
- User settings and operating-system audio behavior are respected.
- Audio failures never prevent core gameplay, win handling, or local persistence.
