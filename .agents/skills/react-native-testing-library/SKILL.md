---
name: react-native-testing-library
description: Write maintainable React Native component tests with React Native Testing Library and Jest-compatible Expo tooling.
---

# React Native Testing Library

## Objective
Test rendered component behavior through accessible, user-facing interactions.

## Trigger conditions
Use when creating or maintaining React Native Testing Library tests, test helpers, or component test setup in an Expo app.

## Workflow
1. Inspect Expo SDK, React Native, test runner, and `@testing-library/react-native` versions.
2. Consult current Expo unit-testing docs and official library docs for version-matched setup and APIs.
3. Identify the behavior and public UI contract to test; render the smallest meaningful unit.
4. Query by role/label/text, perform realistic interactions, and assert resulting output or accessibility state.
5. Mock native or network boundaries only when needed, then run the relevant tests.

## Development guidelines
- Prefer semantic queries such as `getByRole`, `getByLabelText`, and `findByText`; avoid test IDs unless no user-facing query is appropriate.
- Use async queries for updates that occur asynchronously; do not add arbitrary sleeps.
- Test user-observable states rather than component internals or implementation-specific hook calls.
- Mock at module/platform boundaries and preserve the behavior of code under test.
- Keep each test isolated; reset singleton state, fake timers, storage, and query caches as necessary.
- Match user-event APIs and assertion matchers to installed versions; do not copy snippets from a different major release.
- Follow Expo’s Jest preset and setup instructions for the actual SDK; do not improvise Babel/native mocks.
- For Expo SDK 58 and later, Expo Router testing requires `@testing-library/react-native` 14 or later; use the current Router migration guide when upgrading an existing setup.

## Current references
- [React Native Testing Library documentation](https://oss.callstack.com/react-native-testing-library/)
- [Expo unit testing](https://docs.expo.dev/develop/unit-testing/)
- [Expo Router testing](https://docs.expo.dev/router/reference/testing/)

## Implementation example

```tsx
render(<SettingsScreen />);
const save = screen.getByRole('button', { name: 'Save changes' });
await user.press(save);
expect(await screen.findByText('Changes saved')).toBeOnTheScreen();
```

Use the installed library’s supported `userEvent` setup and matcher packages.

## Testing requirements
Cover initial, interactive, disabled, loading, and error states as applicable. Ensure async work is awaited and tests run independently. Run the targeted test file plus relevant typecheck/lint checks when implementation changes require them.

## Acceptance criteria
- Tests interact through accessible semantics.
- Assertions describe user-visible outcomes.
- Async work and mocks are deterministic and version-compatible.
- Tests pass without relying on private component implementation.
