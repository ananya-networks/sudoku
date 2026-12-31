# Classic Sudoku

Offline-first Classic Sudoku mobile app for iOS and Android built with **Expo SDK 58**, **React Native**, **Expo Router**, **Zustand**, **Expo SQLite**, and **Expo Audio**.

- **App Identifier:** `com.ananyanetworks.sudoku` (iOS `bundleIdentifier` and Android `package`)
- **Expo Project:** `baladharma/sudoku` (`extra.eas.projectId` configured in [`app.json`](./app.json))
- **Requirements & Architecture:** [`docs/design-document.md`](./docs/design-document.md)
- **Delivery Plan:** [`docs/plan.md`](./docs/plan.md)
- **Design System:** [`docs/design-system.md`](./docs/design-system.md)
- **Audio Spec:** [`docs/audio.md`](./docs/audio.md)
- **Puzzle Generator:** [`tools/puzzle-generator/README.md`](./tools/puzzle-generator/README.md)

---

## Prerequisites

- **Node.js** (LTS / v20+) and **npm** (this repo uses `package-lock.json` — use `npm` and `npx`)
- **Expo account** with access to the `baladharma` project
- **Apple Developer account** (for iOS builds and App Store submission)
- **Google Play Console account** (for Android Play Store submission)

---

## Local Development

Install dependencies and start the development server:

```bash
npm install
npx expo start
```

Target a specific platform:

```bash
npm run android   # Android emulator or connected device
npm run ios       # iOS simulator (macOS only)
npm run web       # Browser development preview
```

> **Note on native modules:** This project uses Continuous Native Generation (no committed `ios/` or `android/` folders) and includes native packages (`expo-sqlite`, `expo-audio`, `@sentry/react-native`). To test native features like `expo-audio` on a device, use an EAS **preview** or **development** build rather than Expo Go.

---

## Verification Checks (Before Building)

Run all quality checks before cutting a build:

```bash
npx expo lint
npx tsc --noEmit
npm run format:check
npm test -- --no-coverage --runInBand
npx expo-doctor
```

---

## EAS Build Configuration

Build profiles are defined in [`eas.json`](./eas.json) with `"appVersionSource": "remote"`:

| Profile | Purpose | Distribution | Key Settings |
| --- | --- | --- | --- |
| `development` | Custom dev client for live reload & debugging | Internal | `developmentClient: true` *(install `expo-dev-client` first)* |
| `preview` | Standalone QA / test builds on real devices | Internal | APK on Android; internal ad-hoc / registered devices on iOS |
| `production` | App Store / Google Play release binaries | Store | `autoIncrement: true` (remote build numbers) |

### Upload Size Optimization (`.easignore`) & Android APK Size

[`.easignore`](./.easignore) overrides `.gitignore` for EAS uploads and excludes non-build paths (`.git`, `/docs`, `/prompts`, `/tools`, `/.agents`, `/.claude`, `/assets/brand`) so the cloud build archive stays small (~6 MB instead of 150+ MB).

`expo-build-properties` in [`app.json`](./app.json) restricts Android `buildArchs` to `["arm64-v8a", "armeabi-v7a"]`, dropping `x86` and `x86_64` emulator `.so` libraries from universal APKs to roughly halve the APK size and speed up native builds. *(To target modern 64-bit devices only for an even smaller APK, set `buildArchs` to `["arm64-v8a"]`. Note: ARM-only APKs will not install on `x86_64` Android emulators. For Play Store `.aab` production builds, Google Play automatically delivers only the user's device ABI.)*

> **Important:** Any asset imported in app code (`require(...)`) must live outside ignored directories (e.g., `assets/*.webp`, `assets/icon.png`, `assets/gold-cup.png`, `assets/audio/*.wav`).

---

## Building with EAS

Log in once with EAS CLI:

```bash
npx eas-cli@latest login
```

### 1. Preview / Internal Test Builds (Recommended First)

Standalone binaries you can install directly on real phones without running Metro:

```bash
# Android (APK)
npx eas-cli@latest build --platform android --profile preview

# iOS (internal distribution)
npx eas-cli@latest build --platform ios --profile preview

# Both platforms
npx eas-cli@latest build --platform all --profile preview
```

### 2. Development Build (Optional — for live reload / Maestro E2E)

`expo-dev-client` is not installed by default. Install it first if you need a custom dev client:

```bash
npx expo install expo-dev-client
npx eas-cli@latest build --platform android --profile development
npx eas-cli@latest build --platform ios --profile development
```

### 3. Production Builds (Store Release)

```bash
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform ios --profile production

# Both platforms
npx eas-cli@latest build --platform all --profile production
```

EAS manages remote `versionCode` (Android) and `buildNumber` (iOS) automatically via `autoIncrement: true`.

---

## Environment Variables (Optional Sentry)

Telemetry is optional, privacy-scrubbed, and disabled when no DSN is set.

- `EXPO_PUBLIC_SENTRY_DSN` — enables best-effort JS error diagnostics (set via EAS environment variables, never hardcoded in git).
- `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` — optional build-time Sentry metadata (`disableAutoUpload: true` is configured in [`app.json`](./app.json)).

---

## Submitting to App Stores

After a successful `production` build:

```bash
# Google Play Store
npx eas-cli@latest submit --platform android --profile production

# Apple App Store
npx eas-cli@latest submit --platform ios --profile production
```

First-time submission requirements:
- **Google Play Console:** Create the app with package `com.ananyanetworks.sudoku`, upload the first `.aab` manually if required by Play Console, then configure a service account key for automated `eas submit`.
- **App Store Connect:** Create the app with bundle ID `com.ananyanetworks.sudoku`, prepare screenshots, privacy policy, and age rating (`7+`).

---

## Troubleshooting

- **Android AAPT `file failed to compile`:** Verify every file ending in `.png` is genuine PNG data (`file assets/*.png`), not WebP or JPEG renamed to `.png`. `assets/icon.png` must be a `1024 × 1024` opaque RGB PNG (no alpha channel) for iOS App Store compliance.
- **Asset not found on EAS Build:** Check [`.easignore`](./.easignore) to make sure the imported file isn't in an excluded folder like `/assets/brand`.
- **`expo-router/build/global-state/router-store` warning:** Harmless upstream warning from `@sentry/react-native` probing an older `expo-router` internal path inside a `try/catch`. It does not affect runtime behavior.
- **Schema changes after release:** Keep the Version 1 SQLite schema at version 1 until first production release. Once live users have installs, add explicit migrations in [`src/shared/data/database.ts`](./src/shared/data/database.ts) before changing any table.
