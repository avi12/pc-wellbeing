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

Where code goes, the code style, how to add a span, category or setting, and how to work on the running app are in [AGENTS.md](AGENTS.md), the one guide for people and coding agents alike. `src/ui` and `src/host` each add a short guide of their own.

## Commits

- One self-contained change per commit, with a message that says what changed and why
- Branch from `main` and open a pull request against it
