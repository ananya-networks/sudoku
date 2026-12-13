---
name: zustand-state-management
description: Design and implement focused client-side state stores with Zustand in React Native and Expo applications.
---

# Zustand State Management

## Objective
Use Zustand for shared client state with a small, typed API and predictable updates.

## Trigger conditions
Use when adding or refactoring Zustand stores, selectors, actions, persistence, or store tests. Do not introduce Zustand solely because it is listed here; use the project’s existing state approach unless there is a concrete need.

## Workflow
1. Inspect installed Zustand version and current state ownership.
2. Separate ephemeral component state, shared client state, and server cache; keep each datum owned in one place.
3. Define typed state and actions, immutable updates, selectors, and persistence requirements.
4. Implement the store and small hooks/selectors without coupling screen components to internal shape unnecessarily.
5. Test transitions, persistence hydration, and subscribed UI behavior.

## Development guidelines
- Verify API shapes against the installed Zustand version and official documentation before using middleware or store APIs.
- Prefer `create` for a React-bound store and `createStore` when a vanilla store is needed; confirm signatures for the project version.
- Select the smallest state slice needed by a component to limit unnecessary renders.
- Keep actions colocated with state when that makes transitions discoverable; use pure helpers for complex domain rules.
- Use persistence only for state that should survive restart. Version and migrate persisted data; handle hydration safely and avoid storing secrets.
- Keep server responses and request lifecycle in the query/cache layer when one exists.
- Avoid a single global store that becomes a dumping ground, and do not mutate state outside the store API.

## Current references
- [Zustand API reference](https://zustand.docs.pmnd.rs/reference/index.html)
- [Zustand React `create`](https://zustand.docs.pmnd.rs/reference/apis/create.html)
- [Zustand persistence](https://zustand.docs.pmnd.rs/reference/middlewares/persist.html)

## Implementation example

```ts
type CounterState = { count: number; increment: () => void };

const useCounter = create<CounterState>((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));
```

Confirm the import and middleware API against the installed Zustand package.

## Testing requirements
Test state transitions independently and verify components update for selected values. For persisted stores, test hydration, migration, corrupted or missing data, and platform storage behavior. Mock storage at its boundary rather than internals.

## Acceptance criteria
- Store owns only appropriate shared client state.
- State/actions are typed and updates are immutable.
- Components subscribe narrowly and avoid irrelevant re-renders.
- Persistence is intentional, safe, and tested when used.
