---
name: expo-eas-build
description: Configure and operate Expo Application Services builds, credentials, profiles, submissions, and updates for Expo apps.
---

# Expo EAS Build

## Objective
Produce reproducible development, preview, or production builds for an Expo app using compatible EAS configuration.

## Trigger conditions
Use for `eas.json`, EAS Build profiles, credentials, build troubleshooting, app submission preparation, or OTA update configuration.

## Workflow
1. Read Expo SDK and EAS CLI/package versions, app config, `eas.json`, native-directory status, and project instructions.
2. Consult the SDK-matched Expo docs, `https://docs.expo.dev/llms.txt`, and exact current EAS docs for the requested operation.
3. Identify platform, profile, distribution target, runtime version, credentials, and whether the change needs a native rebuild.
4. Make the smallest configuration change; preserve secrets and existing profile behavior.
5. Validate configuration and use an appropriate development/preview build before production-sensitive actions.

## Development guidelines
- Use `bunx eas-cli <command>` when the project uses Bun; otherwise use `npx eas-cli@latest <command>` as instructed by the repository.
- Keep `eas.json` profiles explicit and separate development, internal preview, and store production use cases.
- Never expose signing credentials, access tokens, or private environment values in app code, logs, or committed config.
- Confirm native changes, config plugins, or native dependencies require a new build; JavaScript-only changes may be eligible for an update only when runtime compatibility permits.
- Match update runtime/channel policy to the binary. Never send an update to a population that cannot safely load it.
- Use config plugins and app config for CNG projects. Do not hand-edit generated native directories.
- Treat credential changes, store submission, production builds, and production updates as externally consequential; prepare and validate config before executing them.

## Current references
- [Expo EAS Build](https://docs.expo.dev/build/introduction/)
- [Expo app distribution](https://docs.expo.dev/deploy/build-project/)
- [Expo EAS services and naming](https://docs.expo.dev/eas-to-expo/)

## Implementation example
A profile is project-specific; verify supported fields in the current EAS schema before editing:

```json
{
  "build": {
    "preview": { "distribution": "internal" },
    "production": {}
  }
}
```

## Testing requirements
Run config validation and build the intended platform/profile. For native/config changes, verify a development build on each affected platform. For OTA changes, check runtime compatibility, channel/branch mapping, and rollback readiness before rollout.

## Acceptance criteria
- Profile and target platform match the intended audience.
- Configuration and commands match current Expo/EAS docs and project package manager.
- Secrets and credentials remain protected.
- Required rebuild/update compatibility is clear and the result is validated at the appropriate level.
