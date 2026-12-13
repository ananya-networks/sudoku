---
name: expo-router-navigation
description: Create and maintain file-based navigation, layouts, deep links, and typed route flows with Expo Router.
---

# Expo Router Navigation

## Objective
Implement predictable file-based navigation and deep-link behavior that fits the app’s route tree.

## Trigger conditions
Use when adding or changing routes, layouts, tabs/stacks, navigation actions, route params, linking, or redirects in an Expo app.

## Workflow
1. Read the installed Expo and `expo-router` versions and inspect the current route tree and layout nesting.
2. Consult the matching Expo SDK Router docs and the exact linked API pages; do not assume APIs from another SDK.
3. Decide route ownership, URL shape, params, modal/stack behavior, and back behavior.
4. Implement route files in the configured routes directory and keep non-route code outside it.
5. Test direct URL entry, navigation, back behavior, and invalid/missing params.

## Development guidelines
- Follow the project’s configured Expo Router directory; in this workspace convention it is `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router` where appropriate.
- Parse and validate route params at runtime; URL params are not trusted merely because they are typed.
- Prefer declarative `Link` for link-like UI and imperative router actions for event-driven transitions.
- Keep `_layout.tsx` focused on navigator composition and screen options; do not place unrelated feature UI there.
- Design deep links to produce a coherent screen even when opened cold or with incomplete state.
- Check current docs at `https://docs.expo.dev/versions/v<major>.0.0/sdk/router.md` plus the Expo docs index.

## Implementation example

```tsx
import { Link, useLocalSearchParams } from 'expo-router';

export default function ItemRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const itemId = typeof id === 'string' ? id : undefined;
  if (!itemId) return <Text>Item unavailable</Text>;
  return <Link href="/items">Back to items</Link>;
}
```

Confirm the route path and API shape against the installed Router version.

## Testing requirements
Verify route resolution, nested layout behavior, deep links/cold starts, back navigation, invalid params, and platform-specific presentation. Add navigation tests for critical paths.

## Acceptance criteria
- URL, route file, and navigator behavior agree.
- Route params are validated and missing states handled.
- Back, modal, and cold-start behavior are intentional.
- APIs and route conventions match the installed Expo Router version.
