---
name: maestro-mobile-testing
description: Create and run reliable Maestro end-to-end flows for mobile apps built with React Native and Expo.
---

# Maestro Mobile Testing

## Objective
Automate critical mobile user journeys on simulators or devices using readable, stable Maestro flows.

## Trigger conditions
Use when writing, debugging, or organizing Maestro UI flows, setup, test data, or CI execution for a mobile app.

## Workflow
1. Inspect existing `.maestro` flows, Maestro CLI version, app identifiers, and build/install workflow.
2. Consult current Maestro documentation for flow syntax, commands, and CLI options; do not assume a command from an older release.
3. Choose one critical user journey and define deterministic preconditions, actions, and visible outcomes.
4. Use accessible text/labels and stable app state; keep setup data repeatable and isolated.
5. Run on the target app build and OS, inspect failure screenshots/logs, and report coverage limitations.

## Development guidelines
- Prefer readable YAML flows with a single purpose, meaningful step names, and assertions after consequential actions.
- Avoid coordinate taps and brittle timing; use visible element selectors and synchronization supported by current Maestro syntax.
- Keep secrets and real user data out of flow files. Use safe test accounts and resettable fixtures.
- Make tests resilient to network variability through controlled environments or explicit state handling, not long fixed sleeps.
- Validate deep links, permissions, keyboards, and native dialogs with the current documented Maestro commands.
- Expo app tests must target the correct development/preview/production build. Expo Go is not a substitute when native modules/config differ.

## Current references
- [Maestro flow syntax](https://docs.maestro.dev/maestro-flows)
- [Maestro commands](https://docs.maestro.dev/reference/commands-available)
- [Expo end-to-end testing with Maestro](https://docs.expo.dev/eas/workflows/examples/e2e-tests/)

## Implementation example

```yaml
appId: com.example.app
---
- launchApp
- tapOn:
    text: "Sign in"
- assertVisible:
    text: "Welcome back"
```

This is illustrative: confirm selectors, app ID, and YAML syntax with the installed Maestro release and app.

## Testing requirements
Run each changed flow on its intended OS/device and app build. Verify clean launch, repeatability, expected final state, and useful diagnostics on failure. Keep destructive or account-mutating flows isolated to dedicated test data.

## Acceptance criteria
- Flow models a real critical user journey with visible assertions.
- Selectors and waits are stable and current-version compatible.
- Test data is safe and repeatable.
- Run results, device/build, and known gaps are recorded.
