# Scribelith project instructions

## Scope and constraints

Build a local-first note-taking application for the owner and a small invited group. Support Windows, macOS, Android phones, Android tablets and web browsers. Use PLAN.md for milestones and decision records.

Prioritize handwriting quality on Samsung tablets with an S Pen. Phase 0 sets up the foundation. Phase 1 is the ink gate: test latency, pressure, palm rejection, erasing and persistence on the intended tablet. Stop after each phase until the owner reviews the results.

Ship one installed PWA for all platforms. Do not add native shells (PLAN.md section 1).

Keep the vault end-to-end encrypted. Never send plaintext note content, titles, folder names or file bytes to the server. Only `shared/crypto` touches keys.

Keep reading and editing available offline. Save locally before sync. Preserve concurrent edits and recover from interruptions. Prevent silent overwrites and accidental data loss.

Keep Markdown portable and handwriting editable as vectors. Export the complete vault, including attachments, drawings and folder structure. Protect stable identifiers across moves and renames.

Keep Google Drive optional. Use it for one-way portable backup and recovery. Keep local editing and primary sync independent.

Target zero recurring operating costs for the owner and the invited group. Avoid paid APIs and subscription-dependent services. Preserve ownership of all vault data.

Keep the MVP free of real-time collaboration, AI features, handwriting recognition, graph views and plugin systems. Keep the interface responsive, quiet and touch-friendly.

## Engineering principles

1. Write the minimum code that satisfies the requirements.
2. Prefer simple, explicit and predictable code.
3. Avoid premature optimization and unnecessary abstractions.
4. Minimize variables, functions, hooks, components and dependencies while preserving readability and correctness.
5. Organize code so a junior developer can follow the execution flow.
6. Keep related logic together. Avoid unnecessary fragmentation.
7. Follow established naming and project conventions.
8. Keep important application flows easy to represent with flowcharts.
9. Prioritize long-term maintainability and low cognitive complexity.
10. Keep the architecture appropriate for one owner.
11. Build only for concrete requirements.
12. Use established libraries for complex functionality when they reduce implementation risk.
13. Preserve data integrity in every implementation decision.
14. Justify each architectural decision and dependency.
15. Introduce utilities, wrappers and service layers only for concrete requirements.

The decisions in PLAN.md section 1 are locked. Change one only through a dated entry in the PLAN.md decision log (section 15). Present options and trade-offs before any decision the plan does not cover. Deliver each phase independently. Verify each phase before proceeding.

## Frontend architecture

Use Feature-Sliced Design with a pages-first approach. Keep page-specific UI and logic in the Notes page. Move code to a lower layer when a second caller needs it.

Import across slices through their public APIs. Import only from lower layers. Keep startup and navigation in `app`, vault records and transactions in `entities/vault`, and reusable controls in `shared`.

Apply these boundaries from Phase 0. Steiger enforces them. Consult the relevant sections of the official guide for layer, slice and import decisions. [Feature-Sliced Design documentation](https://feature-sliced.design/llms-full.txt)

## Mandatory workflow

Leave changes in the working tree for review. The owner commits and pushes.

### Map first

- If graphify-out/ exists, use it as the code graph. Never edit it by hand.
- Read docs/ai/features/INDEX.md if it exists. Open only matching files.
- Read docs/ai/conventions/INDEX.md if it exists. Open only the topic that matches the task.
- When the graph and CLI exist, start recon with one of these commands.
  - `graphify query "<question>"`
  - `graphify explain "<symbol>"`
  - `graphify path "<A>" "<B>"`
- Otherwise, use focused source searches. Treat EXTRACTED edges as facts. Verify INFERRED edges in source.
- Read only recon files, planned files and the reference file. Ask before reading more than eight files.
- With a graph, run `graphify update .` once after code edits or when stale. Use the incremental update.
- The Git hook also updates the graph after each commit when installed.

### Phases

1. **RECON.** Find the files to change, the reference file and reusable code.
2. **PLAN.** State the goal in one sentence. List changed paths, new files, mirror, reuse, assumptions, questions and verification commands. Default to no new files. Justify every addition. Include a diagram only for three or more files or unclear flow. Limit it to 12 nodes. Stop and wait for “approved”. Skip only this gate when the user says “no plan”.
3. **IMPLEMENT.** Touch only planned files. Match the reference naming and structure. Keep the diff minimal. Avoid extra helpers, comments and refactors. Limit complexity to 15 per function. Do not split functions below that limit. Stop and ask if the plan changes.
4. **VERIFY.** Run lint, build and relevant tests. Fix failures caused by the change. Never weaken tests.
5. **SELF-REVIEW.** Compare the diff with project style anchors. Check unplanned files or functions, naming, complexity, unrelated edits and dead code. Fix issues first.
6. **REPORT.** List changed files, commands, results, deviations and unverified items. Use one line per changed file. Include snippets only for one or two key changes.

Ask one batched question when design is ambiguous, a reference pattern is missing, or a new dependency is needed.

## Response style

Use Simplified Technical English. Use active voice and simple present tense. Write imperative steps. Keep articles and use one term per concept.

Limit steps to 20 words and descriptions to 25 words. Keep one idea per sentence. Use exact code names. Exempt code, identifiers, error text and standard technical terms.

Avoid idioms, filler, praise and task restatements. Limit plans to 15 lines and reports to 10 lines. Prefer snippets of up to 15 lines with the file path. Never paste unchanged code or full files.

Use Mermaid in Markdown viewers. Use ASCII diagrams in terminals.
