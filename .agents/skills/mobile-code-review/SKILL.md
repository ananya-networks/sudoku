---
name: mobile-code-review
description: Review React Native and Expo changes for correctness, regressions, accessibility, performance, and platform-specific risks.
---

# Mobile Code Review

## Objective
Find actionable defects in mobile application changes and explain their impact with precise file and line references.

## Trigger conditions
Use when asked to review or audit a React Native/Expo change, pull request, or implementation before release.

## Workflow
1. Read the diff and relevant surrounding code; identify intended behavior and supported platforms.
2. Inspect project instructions, package versions, app config, and tests.
3. Check data flow, async lifecycle, routing, platform APIs, accessibility, rendering cost, security/privacy, and failure states relevant to the diff.
4. Verify uncertain Expo/React Native/library APIs against installed versions and current official docs.
5. Report only concrete findings, ordered by severity, with reproduction conditions and focused recommendations.

## Development guidelines
- Findings should describe a real bug or material risk introduced by the change, not style preferences.
- Check mounted/unmounted async behavior, stale closures, duplicate requests, and app background/foreground behavior when relevant.
- Check Android and iOS differences around permissions, safe areas, keyboard, back handling, links, and native modules.
- Assess accessible names, roles, state, focus/order, dynamic text, and color-independent communication.
- Review lists and frequent renders for avoidable main-thread/JS-thread work without calling theoretical concerns defects.
- Do not trust remembered Expo APIs: read the Expo package major, matching versioned docs, and the Expo docs index.

## Implementation example
A useful finding format:

```text
High — [path/to/file.tsx:42](...)
When the screen is reopened while the request is pending, this callback updates the previous selection. Capture the request identity or cancel/ignore stale results.
```

## Testing requirements
Run or inspect focused checks when available and relevant. Do not claim runtime verification without running it. If no findings exist, state that and mention meaningful unverified platform or test gaps.

## Acceptance criteria
- Each finding is actionable, evidence-based, and tied to changed code.
- Severity reflects user impact and likelihood.
- Platform and API concerns are verified where possible.
- Review summary distinguishes confirmed findings from coverage gaps.
