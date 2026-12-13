---
name: typescript-development
description: Design and implement robust TypeScript for React Native and Expo apps, including types, API boundaries, and strict-safe refactors.
---

# TypeScript Development

## Objective
Use TypeScript to make application contracts explicit while keeping code readable and easy to evolve.

## Trigger conditions
Use for TypeScript feature work, type modeling, narrowing runtime data, generics, compiler errors, or type-safe refactoring.

## Workflow
1. Inspect `tsconfig.json`, package versions, lint rules, and local conventions.
2. Identify runtime trust boundaries and model data from those boundaries as `unknown` until validated.
3. Choose types that make valid states easy to express and invalid states difficult to represent.
4. Implement the narrowest change and run the project typecheck/lint when required by the task.
5. Review casts, optionality, and public API compatibility.

## Development guidelines
- Prefer inference for straightforward local values and explicit types for exported contracts and complex boundaries.
- Use discriminated unions for state machines; avoid loosely related booleans.
- Validate JSON, route params, storage, and native results at runtime; TypeScript types do not validate external data.
- Prefer `unknown` over `any`, narrow with guards, and avoid assertion chains that hide invalid data.
- Use `satisfies` when checking an object against a contract while retaining useful literal inference.
- Model null and absence deliberately; do not use non-null assertions to silence uncertainty.
- For React Native/Expo types and APIs, verify against the package versions actually installed and current official docs.

## Implementation example

```ts
type LoadState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
```

## Testing requirements
Run the repository typecheck after type-affecting changes. Add runtime tests for parsers/guards and edge cases; static types alone do not prove untrusted values are valid. Check supported TypeScript and React typings before using newer syntax or library generics.

## Acceptance criteria
- Public contracts reflect runtime behavior and meaningful nullability.
- Untrusted inputs are validated before use.
- No avoidable `any`, unsafe assertions, or compiler suppressions are introduced.
- Typecheck passes or remaining diagnostics are clearly reported.
