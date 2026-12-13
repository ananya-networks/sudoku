---
name: react-native-architecture
description: Structure and evolve React Native application code for maintainability, performance, and reliable native and web behavior.
---

# React Native Architecture

## Objective
Choose boundaries and data flow that keep a React Native app understandable, testable, and efficient as it grows.

## Trigger conditions
Use for architecture decisions, feature/module organization, refactors spanning boundaries, native integration planning, or performance structure.

## Workflow
1. Map current entry points, routes, features, shared modules, data sources, and platform-specific code.
2. State the change’s constraints and select the smallest architecture that solves them.
3. Keep feature behavior close to its owning feature; extract shared code only after real reuse or clear ownership emerges.
4. Define boundaries between UI, domain rules, server data, local state, and native capabilities.
5. Validate dependency direction, failure handling, render cost, and the changed user flows.

## Development guidelines
- Treat React Native as a native UI runtime: account for JS work, native lifecycle, app backgrounding, connectivity, and platform capabilities.
- Keep route components thin and business rules testable without rendering where practical.
- Use platform files or small platform adapters for real OS differences; do not fork whole features unnecessarily.
- Keep network/server cache out of unrelated UI state stores; assign one clear source of truth per datum.
- Avoid premature abstraction and broad rewrites. Preserve existing conventions unless they create a concrete problem.
- For Expo work, inspect package versions and follow the matching versioned docs plus `llms.txt`; use CNG/config plugins for native configuration and avoid editing generated native directories by hand.

## Implementation example
Organize by feature when it improves ownership:

```text
src/
  app/                 # Expo Router routes and layouts
  features/profile/    # feature UI, hooks, domain rules
  shared/ui/           # cross-feature primitives
  shared/api/          # transport and API contracts
```

Adapt to the repository instead of imposing this layout mechanically.

## Testing requirements
Test domain rules without UI, component behavior at feature boundaries, and critical end-to-end journeys. Inspect memory/render hot paths for large lists or frequently updated screens. Check each supported platform when platform adapters change.

## Acceptance criteria
- Ownership of state and behavior is clear.
- New dependencies flow in one understandable direction.
- Platform-specific behavior is isolated and covered.
- The change is sized to the actual need and preserves project conventions.
