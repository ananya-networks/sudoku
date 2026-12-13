---
name: mobile-ui-ux-design
description: Design and improve mobile app experiences for React Native and Expo, including interaction patterns, accessibility, and platform-specific behavior.
---

# Mobile UI and UX Design

## Objective
Shape a mobile task into a clear, accessible, thumb-friendly experience that behaves well on iOS and Android.

## Trigger conditions
Use for UX flows, interaction decisions, usability improvements, navigation patterns, or mobile accessibility. For implementation of an individual screen, pair with `mobile-screen-design` when available.

## Workflow
1. Identify the user, task, constraints, entry point, and successful end state. Inspect existing screens and conventions first.
2. Map the shortest understandable flow, including loading, empty, error, permission, offline, and success states where relevant.
3. Design for small screens and touch: readable hierarchy, reachable primary actions, forgiving targets, safe areas, keyboard behavior, and scrolling.
4. Account for iOS and Android conventions, localization, text scaling, reduced motion, and assistive technologies.
5. Describe or implement the chosen flow, then inspect it on representative device sizes and both platforms where possible.

## Development guidelines
- Prefer native-feeling controls and predictable back behavior; do not copy desktop patterns onto phones.
- Make state and action feedback visible. Do not rely on color, gestures, or sound alone.
- Use semantic labels, roles, state announcements, sufficient contrast, and scalable text.
- Respect safe areas, system bars, keyboard insets, and platform-specific permission prompts.
- Preserve user input across recoverable errors and make destructive actions clear and reversible when practical.
- Before Expo or React Native implementation, read the `expo` major from `package.json`, consult `https://docs.expo.dev/versions/v<major>.0.0/`, then use `https://docs.expo.dev/llms.txt` to locate specific current docs. Confirm other library APIs against their official docs and installed version.

## Implementation example
Use a named accessibility label and state rather than visual-only meaning:

```tsx
<Pressable
  accessibilityRole="button"
  accessibilityLabel="Show password"
  accessibilityState={{ selected: visible }}
  onPress={toggleVisibility}
>
  <Text>{visible ? 'Hide' : 'Show'}</Text>
</Pressable>
```

## Testing requirements
Walk the main flow and its failure states on narrow and larger screens. Verify screen reader labels/order, text scaling, keyboard dismissal/overlap, touch targets, safe areas, and platform differences. Use automated accessibility checks where available.

## Acceptance criteria
- The primary task and next action are apparent without explanation.
- Loading, empty, error, success, and permission states relevant to the flow are designed.
- Controls work with touch, assistive technology, and enlarged text.
- Layout remains usable on iOS and Android across supported sizes and orientations.
- Decisions respect existing app conventions and verified current APIs.
