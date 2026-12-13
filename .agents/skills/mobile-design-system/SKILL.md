---
name: mobile-design-system
description: Establish or evolve reusable React Native design tokens and UI components with accessible, cross-platform states and theming.
---

# Mobile Design System

## Objective
Create a coherent, reusable visual language and component foundation for an Expo and React Native app.

## Trigger conditions
Use when creating or reconciling design tokens, themes, component APIs, shared UI primitives, or design system documentation.

## Workflow
1. Inventory existing styles, components, dependencies, and app requirements before proposing a system.
2. Define semantic tokens for color, spacing, type, radii, elevation, motion, and density; include light/dark or brand modes only when needed.
3. Identify high reuse primitives and define variants, states, accessibility behavior, and platform differences.
4. Implement a small coherent slice, migrate callers when requested, and document token and component usage.
5. Validate representative combinations and check visual consistency across screens.

## Development guidelines
- Keep tokens semantic (`textPrimary`, `surface`, `danger`) and avoid scattering raw values.
- Use typed theme contracts and explicit variant props; avoid boolean-prop combinations that permit invalid states.
- Keep platform-specific behavior behind a shared interface only when the behavior is genuinely equivalent.
- Support disabled, pressed, focused, selected, loading, and error states where applicable.
- Do not add a styling or UI dependency without checking project compatibility and user constraints. Expo packages must be installed with `npx expo install` (or `bunx expo install` in Bun projects).
- Verify Expo/React Native APIs using the installed SDK’s versioned docs and official library docs; APIs can change between releases.

## Implementation example

```ts
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export type SpacingToken = keyof typeof spacing;

export type ButtonVariant = 'primary' | 'secondary' | 'destructive';
```

Components should consume semantic tokens rather than duplicate these numbers.

## Testing requirements
Typecheck token and component contracts. Verify theme switching, all meaningful variants and states, accessibility labels/roles, dynamic text, and representative iOS/Android rendering. Add or update component tests for behavior-bearing primitives.

## Acceptance criteria
- Tokens express intent and are consistently consumed.
- Components have documented, typed variants and accessible states.
- Theme and platform behavior are predictable, with no accidental visual regressions in representative screens.
- Dependencies and APIs are compatible with the project’s actual Expo and React Native versions.
