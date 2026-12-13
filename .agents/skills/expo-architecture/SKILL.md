---
name: expo-architecture
description: Plan and implement Expo app structure, SDK integrations, native configuration, and Continuous Native Generation workflows.
---

# Expo Architecture

## Objective
Use Expo’s current SDK and services to build a maintainable cross-platform app with predictable native configuration.

## Trigger conditions
Use for Expo SDK decisions, Expo modules, app config, config plugins, CNG, development builds, upgrades, or Expo service integration.

## Workflow
1. Read the installed `expo` major version from `package.json`.
2. Consult `https://docs.expo.dev/versions/v<major>.0.0/` and `https://docs.expo.dev/llms.txt`, following links to exact current API documentation.
3. Inspect app config, lockfile, plugins, generated-native-directory status, and build profiles.
4. Prefer an Expo-supported module and compatible installation path; determine whether a development build is needed.
5. Implement configuration through app config/config plugins where possible, then validate config and build behavior.

## Development guidelines
- Treat Expo as a production React Native framework; do not describe workflows using the removed `expo eject` or obsolete managed/bare split.
- Use Continuous Native Generation: native directories may be generated. Never hand-edit generated `ios/` or `android/` files when the project follows CNG.
- Install Expo packages with `npx expo install <package>` (or `bunx expo install` for Bun projects), not a generic package add command.
- Expo Go only contains its bundled native modules. New native code or unsupported modules require a compatible development build.
- Use local project CLI commands (`npx expo ...` or Bun equivalent) and pin/configure behavior according to current docs.
- Keep secrets out of public client environment variables; distinguish build-time config from runtime user data.

## Implementation example
For a native Expo package, check compatibility and use Expo’s installer, then configure its plugin only as documented by the installed SDK. Avoid copying config-plugin snippets from a different SDK version.

## Testing requirements
Check app config resolution, package compatibility, development build behavior when native modules change, and a production-like build for build/config changes. Verify iOS and Android where the integration is cross-platform.

## Acceptance criteria
- API and configuration match the project’s Expo SDK.
- Native changes use supported config/plugin or module mechanisms.
- Required build type and platform limitations are documented.
- No generated native project is edited manually in a CNG workflow.
