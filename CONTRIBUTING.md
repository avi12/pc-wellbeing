# Contributing

Thanks for helping. Set up the project as in [Build from source](README.md#build-from-source), then run `bun run hooks:install` once so the pre-commit check runs.

## Tools

- [Bun](https://bun.sh) for installs and scripts (`bun.lock` is the only lockfile); Node.js 26 runs the app and the tests
- `bun run dev` keeps the app running and swaps changed files in place; there is no need to rebuild or restart it

## Before a commit

All of these must pass:

```sh
bun run lint:verify   # avi12-lint, type check, svelte-check and fallow
bun run test          # node:test over test/**
```

`bun run lint` fixes what it can first. Fix code to satisfy a rule; don't turn the rule off.

## Code

- Logic goes in `src/core` with a test in `test/` beside the same path; the outside world goes in `src/host`; wiring in `src/app`; pages in `src/ui` (see [How it is built](README.md#how-it-is-built))
- Functions with two or more parameters take one destructured object
- Name compound conditions in a boolean (`isReady`, `hasLimit`) before the `if`
- Numbers and strings with a meaning get a named constant
- Exported symbols get a one-line JSDoc
- Validate data from outside (files, the command line, the network) with zod, imported from `src/core/zod.ts`

## Commits

- One self-contained change per commit, with a message that says what changed and why
- Branch from `main` and open a pull request against it
