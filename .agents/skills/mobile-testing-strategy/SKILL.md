---
name: mobile-testing-strategy
description: Choose a practical unit, component, integration, and device testing plan for React Native and Expo changes.
---

# Mobile Testing Strategy

## Objective
Build confidence in user-visible mobile behavior by testing at the lowest level that can prove each requirement.

## Trigger conditions
Use when planning test coverage, deciding test layers, investigating flaky mobile behavior, or defining release verification.

## Workflow
1. Identify critical user journeys, failure modes, supported platforms, and risk of the change.
2. Map pure rules to unit tests, component interactions to component tests, integration boundaries to integration tests, and cross-screen flows to device automation.
3. Use existing repository tooling and inspect versions before selecting new packages.
4. Keep tests deterministic: control network, time, storage, permissions, and device state at boundaries.
5. Run the smallest relevant suite, then expand to platform/device verification according to risk.

## Development guidelines
- Prefer observable behavior over implementation details, snapshots, or private state assertions.
- Use realistic accessibility roles, labels, and text when finding controls.
- Cover loading, empty, error, permission-denied, offline/reconnect, and recovery states where relevant.
- Test both iOS and Android when system behavior, native modules, permissions, or layout differ.
- Keep test data representative but minimal; do not use production credentials or user data.
- Avoid adding test tools until compatibility with Expo SDK, React Native version, and current runner is confirmed.
- Expo docs: consult the SDK-matched version and `https://docs.expo.dev/llms.txt`; testing setup is at `https://docs.expo.dev/develop/unit-testing/`.

## Implementation example
For a UI journey, assert the user-visible outcome:

```tsx
expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
await user.press(screen.getByRole('button', { name: 'Save changes' }));
expect(await screen.findByText('Changes saved')).toBeOnTheScreen();
```

Match helpers to the installed testing-library version.

## Testing requirements
For a product change, specify and run relevant checks rather than blindly running every suite. Include typecheck/lint when required by repository instructions. For release-sensitive work, verify a development or production-like build and at least one real/simulated device per target OS.

## Acceptance criteria
- Each critical requirement maps to an appropriate test layer.
- Tests assert user-visible behavior and meaningful edge cases.
- Platform-specific behavior is exercised on each affected OS.
- Tooling versions and remaining coverage gaps are stated clearly.
