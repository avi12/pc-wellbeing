# PC Wellbeing: guide for agents

Digital wellbeing for Windows, modelled on Android's Digital Wellbeing: screen time by app, a weekly report with an AI summary, app timers and focus mode. Everything stays on the PC unless the user picks Microsoft Copilot to write the summary.

## Stack

- Bun for installs and scripts (`bun.lock`; never add another lockfile)
- Node 26 runs the app (Temporal and `node:sqlite` are built in)
- winui-svelte: Svelte 5 components rendered as native WinUI 3 controls (API in `winui-svelte/API.md`)
- TypeScript, zod 4, Temporal for every date and time (no `Date` outside the WinUI date-picker boundary)

## How it runs

Two processes:

- **Host** (`entrypoints/background.ts` -> `src/app/host/host.ts`): runs all day in the tray. It tracks the foreground app, writes events to sqlite, guards app timers and focus mode, schedules the weekly report, and publishes one `ViewState` to the window.
- **Window** (`src/window/*` -> `src/ui/shell/App.svelte`): exists only while the window is open. It renders `ViewState` and sends `Action`s back over stdio (`src/ui/view.ts` holds both schemas).

## Where code goes

Dependencies point one way: `core` <- `host` <- `app`; `ui` reads `core` and `src/ui/view.ts` only.

| Folder       | Holds                                                                            | Never                      |
| ------------ | -------------------------------------------------------------------------------- | -------------------------- |
| `src/core`   | Pure logic and types: usage maths, reports, insights, limits, categories         | I/O, Win32, sqlite, timers |
| `src/host`   | Adapters to the outside: sqlite stores, Win32 tracking, system state, AI writers | Product decisions          |
| `src/app`    | Wiring and policy: what the host does with core and host pieces                  | Win32 calls directly       |
| `src/ui`     | Svelte pages and components, view schema, words                                  | Business maths (ask core)  |
| `src/window` | Starting and swapping the window process                                         | UI                         |

A new feature usually touches, in order: a core function with a test, a host adapter if it needs the outside world, app wiring plus a `ViewState` field or `Action`, then the UI.

## Commands

- `bun run dev`: the dev server; always running, hot swaps UI and host modules. Never build to test a change and never restart it to pick one up
- `bun run test`: node:test over `test/**`
- `bun run lint`: fixes, then type-checks and runs fallow. `bun run lint:verify` is the read-only gate
- `bun run demo`: builds and opens the app on seeded demo data

Gates before a commit: `bunx avi12-lint`, `bun run check`, `bun run test`, `bunx fallow`, all clean. After anything that removes or rewires code, act on what fallow flags as newly unused, by hand.

## Code style

- Let TypeScript infer return types; never write them
- Early returns; minimal indentation; no nested try/catch (flatten with early returns or extracted functions)
- `for-of`, not `.forEach`; a plain `for` loop, not `.reduce()`
- Functions with 2+ parameters take one destructured object (`f({ day, rules })`). Positional only where a runtime or library dictates the signature (callbacks of `.map`/`.filter`/`.sort`, event handlers, Svelte snippets)
- An `if`/ternary/guard condition is a named `is`/`has`/`can`/`should` boolean first
- Inline a one-off variable unless it names a magic value or explains an opaque expression
- Comments only where a name can't carry the meaning. Exported symbols get a one-line JSDoc (lint requires it)
- No em dashes in code, comments or copy
- Imports through `#src/...`, never `../`; same-folder `./x` is fine
- Validate loose data (stdio messages, files, network, settings) with zod. Hot reads from our own STRICT sqlite tables may use a type guard that falls back to zod on a miss (`src/host/storage/event-store.ts`)
- Otherwise validate, never hand-rolled checks. `z` only from `src/core/zod.ts`; brands via `.brand()`; types via `z.infer`; no `as` assertions. A `safeParse` result that is read is named `parsed`; a validity check collapses to `.success` inline or an `is` boolean
- One source of truth: a value shown or acted on in two places resolves through one helper or constant
- Generalize, never special-case: code works on the general shape (a period, a bar, a span) and reads what differs from one table per closed set. Adding a member (a new span, category or limit kind) is one entry in that table, never a new `if`/`switch` on a member name elsewhere. A feature only some members have is a flag or field on their entry, not a check by name

## Naming

- Variables and functions `camelCase`, full words, at least 3 characters (`i`, `j`, `x`, `y`, `id`, `to`, `on`, `ok` excepted)
- Module constants `SCREAMING_SNAKE_CASE`; closed sets are `as const` objects with `UPPER_CASE` members and a matching type
- Booleans `is`/`has`/`can`/`should`, phrased positively (`isEnabled`, never `isDisabled`)
- Index variables `i`, or `iThing` when named
- Event handler first parameter is `event`
- No magic strings or numbers: an enum member or a named constant

## Svelte and winui-svelte

- Runes only. Never a ternary inside `$derived`; use `$derived.by`
- Inline a handler used once (`onclick={() => ...}`); extract `@attach` functions to the script
- A gated button has both `isEnabled={condition}` and a guard in its handler
- Class attributes are static strings. Branch with `{#if}` per look; a class expression breaks winui-svelte's build-time selectors
- A global class must only set properties every control it lands on has (`text-wrap` on a `FontIcon` breaks styling)
- Svelte transitions and `animate:` work only on raw `<border>` elements
- Presentational values (sizes, spacing, alignment, colour, opacity, scroll bars and the like) go in the component's `<style>` block, never as control attributes or inline `style`. A value that varies among a few known cases is a static class per case, picked with `{#if}`. Only continuous data (a bar's height from minutes) or a grid place counted from a list index stays inline, as the smallest `style:` directive: winui-svelte reads no runtime custom property, so a `style:--x` bridge is not available. An attribute stays only where winui-svelte's CSS has no mapping (`horizontalScrollMode`, `openPaneLength`, a window's size)
- Layout, state and motion in CSS, never measured in JS. Native CSS nesting. Individual `translate`/`rotate`/`scale`, never `transform`. Every animation has a `prefers-reduced-motion` off switch (the library also flattens Svelte transitions)
- Numbers in UI use the `tabular` class
- Dates and times format through `src/ui/text/`, which follows the region the host reports

## UI copy

- Plain, informal, short; no full stop at the end of a single-sentence message

## Files and folders

- Over ~400 lines, split a file by concern. Over ~8-10 files, group a folder into subfolders by concern
- A test sits in `test/` mirroring the `src/` folder it covers

## Git

- Branch `main`. Each commit is one self-contained change with a message saying what and why
- Stage explicit paths only; never `git add -A` while other work is in the tree
