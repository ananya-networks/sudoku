---
name: react-native-ui-development
description: Implement reusable, performant React Native UI components with native behavior, accessibility, and cross-platform styling.
---

# React Native UI Development

## Objective
Build responsive, accessible UI components using React Native primitives and the app’s established design system.

## Trigger conditions
Use for components, screen UI, interactive controls, responsive styling, list performance, or platform-specific presentation.

## Workflow
1. Inspect existing components, theme, RN version, and screen usage.
2. Define the component contract, states, accessibility semantics, and platform differences.
3. Implement with native primitives and stable props; keep business logic separate when it grows beyond presentation.
4. Test interactions and rendering on realistic device dimensions and platforms.

## Development guidelines
- Verify React Native APIs against the installed version; do not assume web DOM, CSS, or browser event behavior.
- Use `Pressable` for custom press interactions and expose appropriate accessibility role, label, state, and hint.
- Use `FlatList` or another suitable virtualized list for large datasets; provide stable keys and avoid recreating expensive render work.
- Keep state close to where it is used, memoizing only when measurement or stable prop identity warrants it.
- Support safe areas, text scaling, keyboard behavior, reduced motion, and RTL/localization where applicable.
- Avoid touch targets that are too small, color-only status, and platform-specific styling hacks without fallback.
- Use Expo’s versioned docs and `llms.txt` before Expo APIs; install SDK packages with Expo’s compatible installer.

## Implementation example

```tsx
<Pressable
  accessibilityRole="button"
  accessibilityState={{ disabled }}
  disabled={disabled}
  onPress={onPress}
>
  <Text>{label}</Text>
</Pressable>
```

## Testing requirements
Test user-visible behavior, disabled/pressed states, screen reader semantics, dynamic type, keyboard/safe-area behavior, and representative iOS/Android layouts. Profile only when there is a performance concern or list/rendering hotspot.

## Acceptance criteria
- Component is typed, reusable where warranted, and consistent with the design system.
- Accessibility and interaction states are explicit.
- Layout survives supported devices, text scaling, and platform differences.
- No avoidable rendering or list performance issue is introduced.
