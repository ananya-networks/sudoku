---
name: mobile-screen-design
description: Plan and build a single mobile screen or focused screen flow in React Native with responsive layout, complete UI states, and accessibility.
---

# Mobile Screen Design

## Objective
Deliver a polished, implementation-ready screen that fits the app’s visual language and works across mobile devices.

## Trigger conditions
Use for a new screen, a screen redesign, or a focused screen flow in an Expo/React Native application.

## Workflow
1. Inspect the app’s route structure, adjacent screens, shared components, tokens, and assets.
2. Define the screen’s purpose, primary action, content hierarchy, and required states.
3. Build layout from reusable pieces, accounting for safe areas, scrolling, keyboard, device dimensions, and text growth.
4. Add interaction and accessibility semantics, then inspect rendered results on representative platforms/sizes.
5. Summarize touched files and any unverified device behavior.

## Development guidelines
- Keep route files focused on route composition; place reusable UI outside the route directory.
- Prefer React Native primitives and established project components; avoid web-only CSS assumptions.
- Use `ScrollView` for short bounded content and virtualized lists for long collections.
- Handle loading, empty, error, disabled, and success states where the screen needs them.
- Use stable keys, avoid unnecessary state duplication, and keep rendering work proportional to visible content.
- Apply safe-area and system-bar APIs only after checking current Expo SDK documentation. Do not manually edit generated `ios/` or `android/` projects in a CNG app.
- Follow the app’s existing router and design system; do not add navigation or UI libraries just for one screen without a clear need.

## Implementation example

```tsx
<Pressable
  accessibilityRole="button"
  accessibilityLabel="Continue"
  onPress={onContinue}
  style={({ pressed }) => [styles.button, pressed && styles.pressed]}
>
  <Text style={styles.buttonLabel}>Continue</Text>
</Pressable>
```

## Testing requirements
Check primary interactions, all designed states, narrow-device layout, large text, safe areas, keyboard overlap, and screen reader semantics. Run the project’s lint and typecheck commands when implementation changes are made.

## Acceptance criteria
- Screen hierarchy and primary action are clear.
- Content adapts to device size and text scaling without clipping.
- Interactive and accessibility states are complete.
- Screen matches neighboring app conventions and uses compatible current APIs.
