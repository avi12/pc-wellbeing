# PC Wellbeing: contributor guide

Digital wellbeing for Windows, modelled on Android's Digital Wellbeing: screen time by app, a weekly report with an AI summary, app timers and focus mode. Everything stays on the PC unless the user picks Microsoft Copilot to write the summary.

This guide is for anyone changing the code, people and coding agents alike. Two folders have a short guide of their own, read it before editing there: [`src/ui/AGENTS.md`](src/ui/AGENTS.md) (Svelte and winui-svelte) and [`src/host/AGENTS.md`](src/host/AGENTS.md) (adapters and the database).

## Stack

- Bun for installs and scripts (`bun.lock`; never add another lockfile)
- Node 26 runs the app and the tests (Temporal and `node:sqlite` are built in)
- winui-svelte: Svelte 5 components rendered as native WinUI 3 controls (API in `node_modules/winui-svelte/API.md`)
- TypeScript, zod 4, Temporal for every date and time (no `Date`)

## How it runs

Two processes:

- **Host** (`entrypoints/background.ts`, then `src/app/host/host.ts`): runs all day in the tray. It tracks the app in front, writes events to SQLite, guards app timers and focus mode, makes the reports, and publishes one `ViewState` to the window
- **Window** (`src/window/`, then `src/ui/shell/`): exists only while the window is open. It renders `ViewState` and sends `Action`s back over stdio. `src/ui/view.ts` holds both schemas: it is the contract between the two

## Where code goes

| Folder       | Holds                                                                            | Never                      |
| ------------ | -------------------------------------------------------------------------------- | -------------------------- |
| `src/core`   | Pure logic and types: usage maths, reports, insights, limits, categories         | I/O, Win32, SQLite, timers |
| `src/host`   | Adapters to the outside: SQLite stores, Win32 tracking, system state, AI writers | Product decisions          |
| `src/app`    | Wiring and policy: what the host does with core and host pieces                  | Win32 calls directly       |
| `src/ui`     | Svelte pages and components, the window's words                                  | Business maths (ask core)  |
| `src/window` | Starting the window process, and swapping it during development                  | UI                         |

Dependencies point one way: `core` is used by `host`, both by `app`. The UI imports `core` and `src/ui/view.ts` only; `view.ts` itself borrows a few view types from `src/app`, and `src/app` reads `view.ts` for the action kinds.

A new feature usually touches, in order: a core function with a test, a host adapter if it needs the outside world, app wiring plus a `ViewState` field or `Action`, then the UI.

### Adding a span, category, notice kind or setting

Each closed set has one table, and everything that differs between members is read from it. Add a member by adding its entry; never add an `if` or `switch` on a member's name elsewhere. Tables are typed `satisfies Record<Member, ...>`, so `bun run check` lists every table still missing the new entry.

| To add        | Start at                                                               | Then fill in                                                                                                                                         |
| ------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| A span        | `Span` and `SPANS` in `src/core/usage/span/spans.ts`                   | `src/ui/text/periods.ts`, `src/core/insights/period-words.ts`, `src/app/report/report-notice.ts`                                                     |
| A category    | `Category` and `CATEGORY_DETAILS` in `src/core/categories/category.ts` | `src/ui/text/kinds/category-words.ts`; known apps in `src/core/categories/app-catalog.ts`                                                            |
| A notice kind | `NoticeKind` and `NoticeFields` in `src/core/limits/verdict.ts`        | the tray's words in `src/app/limits/notice-text.ts`                                                                                                  |
| A setting     | `SettingName` and the store in `src/host/storage/settings-store.ts`    | a `ViewState` field and an `ActionKind` in `src/ui/view.ts`, its handler in `src/app/wellbeing/action-handler.ts`, the control in `src/ui/settings/` |

A feature only some members have is a flag on their entry (`isBrowsable` on a span), not a check by name.

## Working on the running app

`bun run dev` is always running, and Avi uses the app it runs. It swaps every saved file into the running host and window in place.

- Never start, restart or build the app to see a change, and never close or reload its window
- If a change does not show up, say so; don't restart anything to force it
- A few things are built once, when the host starts, and need a restart to take effect: the database schema and its migrations (`src/host/storage/database.ts`), which parts exist and how they are connected (`src/app/host/wiring.ts`), `entrypoints/background.ts`, `winui.config.ts`, and dependencies. Only Avi restarts the app: name what is waiting for one

## Checking a change

- `bun run test`: every test (`node:test` over `test/**`)
- One test file: `node --test test/core/usage/week.test.ts` (add `--test-name-pattern "<words>"` for one test)
- `bun run check`: winui-svelte's config check, `tsc` and `svelte-check`
- `bunx avi12-lint`: formatting and lint over the whole repo; `bunx avi12-lint --staged` checks only what is staged (the pre-commit hook runs it)
- `bunx fallow`: unused code and duplication. After removing or rewiring code, deal by hand with what it newly reports
- `bun run lint` fixes what it can, then runs the rest; `bun run lint:verify` only checks

All four (`avi12-lint`, `check`, `test`, `fallow`) must be clean before a commit. To see a UI change, see [Seeing the window](#seeing-the-window-tools-for-agents).

## Code style

- Let TypeScript infer return types; don't write them
- Early returns and little nesting; no nested `try`/`catch` (flatten with early returns or extracted functions)
- `for-of` rather than `.forEach`; a plain loop rather than `.reduce()`
- A function with two or more parameters takes one object: `periodOf({ span, day, rules })`. Positional parameters only where a library fixes the signature (`.map` callbacks, event handlers, snippets)
- Name a condition before testing it: `const isOverLimit = used >= limit; if (isOverLimit) ...`
- Inline a value used once, unless naming it explains a magic value or an opaque expression
- Say it with a name, not a comment: when a comment explains what a value or block is, extract a well-named constant, boolean or function instead. Keep comments for a why no name can carry (a platform quirk, an outside protocol, a deliberate trade-off)
- Exported functions and types get a one-line JSDoc that adds to the name rather than repeating it (lint asks for it)
- No em dashes in code, comments or copy
- Import through `#src/...`, never `../`; same-folder `./x` is fine
- One source of truth: a value shown or acted on in two places comes from one helper or constant

### Data and zod

Anything loose (stdio messages, files, the network, stored settings) is validated with zod, never with hand-written checks. Import `z` only from `src/core/zod.ts`. A value with a meaning of its own gets a brand, and its type comes from the schema:

```ts
export const dayKeySchema = z.iso.date().brand("DayKey");
export type DayKey = z.infer<typeof dayKeySchema>;

const day = dayKeySchema.parse(text); // never `text as DayKey`
```

- No `as` assertions
- A `safeParse` result that is read is named `parsed`; when only validity matters, use `.success` inline or name it as an `is` boolean
- Hot reads from our own `STRICT` SQLite tables may use a type guard that falls back to zod on a miss (`src/host/storage/event-store.ts`)

## Naming

- Variables and functions in `camelCase`, full words of at least 3 characters (`i`, `j`, `x`, `y`, `id`, `to`, `on`, `ok` excepted)
- Module constants in `SCREAMING_SNAKE_CASE`; a closed set is an `as const` object with `UPPER_CASE` members and a type of the same name (see `Span`)
- Booleans start with `is`, `has`, `can` or `should`, phrased positively (`isEnabled`, never `isDisabled`)
- Loop indices `i`, or `iThing` when named
- An event handler's first parameter is `event`
- No magic strings or numbers: an enum member or a named constant

## Words

- The window's words live in `src/ui/text/`, dates and times included (they follow the region the host reports). The tray's notices are written in `src/app/limits/notice-text.ts` and `src/app/report/report-notice.ts`
- Plain, informal and short; no full stop at the end of a one-sentence message

## Tests

- A test sits in `test/`, at the path of the `src/` file it covers (`src/core/usage/week.ts` is tested by `test/core/usage/week.test.ts`)
- Each test's name states the rule it checks, so a test file reads as the module's spec
- Shared fixtures live in `test/support/`

## Files and folders

- A file over about 400 lines is split by concern; a folder over about 8 to 10 files is grouped into subfolders by concern
- Under `bun run dev`, moving a Svelte component or renaming its classes can leave the open window without its styles (seen on `BarCard`'s sticky header). Check with `bun run verify:shot` and put it back if it breaks; ask Avi before moving components

## Git

- Branch `main`. Each commit is one self-contained change, with a message saying what and why
- Stage explicit paths only; never `git add -A` while other work is in the tree

## Seeing the window (tools for agents)

Avi works while you test. Never bring the app's window to the front, click in it, or send it keys. The scripts in `scripts/verify/` find the window `bun run dev` keeps open and work without focus:

- `bun run verify:shot -- [steps] [-Out <png>]` takes a screenshot (PrintWindow) once the window stops moving; it defaults to `.verify/shot.png`, which git ignores
- `bun run verify:uia -- <steps>` drives the window through UI Automation; the steps are listed at the top of `scripts/verify/uia.ps1`

A step names a control by its automation id: `select:page-apps`, `span-week` (a bare id selects), `value:screen-time` (prints its text). The ids are the `as const` objects in `src/ui/*/automation-ids.ts`; a control that repeats (one per app, day or page) gets `automationIdOf({ prefix, key })` from `src/ui/shared/automation-id.ts`, such as `limit-discord`.

Moving between pages and spans is safe. `invoke`, `toggle` and `set` change Avi's real settings and limits: use them only on the control your task is about, and put it back afterwards.

If the window is closed, the scripts say so. Don't open or restart the app; ask Avi.
