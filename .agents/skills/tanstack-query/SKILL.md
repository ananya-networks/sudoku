---
name: tanstack-query
description: Model remote data fetching, caching, mutations, and invalidation with TanStack Query in React Native and Expo apps.
---

# TanStack Query

## Objective
Manage server state with explicit query identity, freshness, loading/error behavior, and mutation consistency.

## Trigger conditions
Use for TanStack Query client setup, remote data hooks, pagination, mutations, invalidation, retries, or cache behavior. Confirm the project uses a compatible TanStack Query package/version before implementation.

## Workflow
1. Inspect installed package/version and current API client, query client setup, and cache conventions.
2. Define stable query keys from every input that changes returned data.
3. Implement typed query functions and decide freshness, retry, cancellation, and offline behavior for the feature.
4. Implement mutations with deliberate invalidation or optimistic updates and rollback behavior.
5. Test cache identity, state transitions, errors, and mutation consistency.

## Development guidelines
- Follow the installed major version’s official TanStack Query docs; do not mix v4/v5 APIs.
- In React Native, ensure the QueryClientProvider is mounted once at the app root and configure app focus/connectivity integration only as documented for the chosen version.
- Keep query functions independent of components and return typed data or throw meaningful errors.
- Include all result-affecting params in query keys; centralize key factories when that improves consistency.
- Treat `staleTime`, `gcTime` (or the version-specific equivalent), retries, and refetch triggers as product decisions.
- Prefer invalidation for straightforward consistency. Use optimistic writes only when rollback and concurrent updates are handled.
- Do not duplicate query results into Zustand or local state without a specific editing/workflow need.

## Current references
- [TanStack Query React Native guide](https://tanstack.com/query/latest/docs/framework/react/react-native)
- [TanStack Query React documentation](https://tanstack.com/query/latest/docs/framework/react/overview)

## Implementation example

```ts
const todoKeys = {
  all: ['todos'] as const,
  detail: (id: string) => ['todos', 'detail', id] as const,
};

function useTodo(id: string) {
  return useQuery({ queryKey: todoKeys.detail(id), queryFn: () => api.getTodo(id) });
}
```

Verify hook and provider signatures against the installed version.

## Testing requirements
Use the supported query testing setup to isolate a fresh client per test. Cover success, loading, empty, error, retry/invalidation as relevant, and mutation rollback or cache update. Test offline/focus behavior on device when configured.

## Acceptance criteria
- Query keys uniquely represent their data inputs.
- Errors and loading/empty states are handled at the UI boundary.
- Mutations leave cache consistent under success and failure.
- React Native focus/connectivity behavior and all APIs match installed documentation.
