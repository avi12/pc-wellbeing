# Host adapters

Everything here talks to the world outside the process: the SQLite database, Win32, Windows settings, the network and the AI writers. An adapter does what it is asked and reports what it finds; whether to do it, when and why is decided in `src/app`, and the maths lives in `src/core`.

## Rules

- No product decisions: no limits, thresholds or "should we notify" here. If an adapter needs a choice, take it as a parameter
- Validate whatever comes in from outside with zod (files, registry values, network replies, process output)
- Each adapter is a `create...` function returning an object; its type is `ReturnType<typeof createX>` (see `src/host/storage/settings-store.ts`)
- Win32 sizes and constants shared by several calls live in `src/host/system/win32.ts`

## The database

- Tables are `STRICT` and declared in `src/host/storage/database.ts`; each store in `src/host/storage/` owns its table's queries
- A schema change is a small migration function in `database.ts` that checks first and runs once (`addReportSource` is the pattern). Old data must keep working
- The schema is applied when the host starts, so a change waits for Avi to restart the app. Say so; don't restart it
- Tests get a fresh database in a temporary folder from `openTestDatabase` in `test/support/database.ts`
