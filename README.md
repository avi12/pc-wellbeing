<p align="center"><img src="assets/icon-256.png" width="96" alt="PC Wellbeing icon"></p>

# PC Wellbeing

How you use your PC: screen time by app, app timers, focus mode and a weekly report, all on the device.
A native Windows app (WinUI 3), written in Svelte 5 with [winui-svelte](https://github.com/avi12/winui-svelte).

![PC Wellbeing](docs/screenshot.png)

## What it is

Android phones come with Digital Wellbeing: a dashboard of screen time, timers that pause an app once its daily time is up, and a focus mode that keeps distracting apps away. Windows has nothing like it for desktop apps. PC Wellbeing brings the same ideas to the PC.

|                           | Android's Digital Wellbeing           | PC Wellbeing                                                          |
| ------------------------- | ------------------------------------- | --------------------------------------------------------------------- |
| Screen time               | Per app, per day                      | Per app, per day and per hour, from the app in front                  |
| Unlocks and notifications | Counted                               | Counted (when a notification came, never what it said)                |
| App timers                | Pause the app for the rest of the day | Minimize the app and say why, until the day ends                      |
| Focus mode                | Pauses chosen apps                    | Keeps chosen apps minimized while it is on                            |
| Weekly view               | A chart of the week                   | A weekly report with trends against the week before and an AI summary |
| Where data lives          | On the phone                          | On the PC, in one SQLite file                                         |

It is an independent project, not affiliated with Google or Microsoft.

## Features

- **Screen time by day, week, month or year**: totals, a daily average and a comparison with the period before, a chart to narrow the app list, and a heat-map calendar to jump to any day
- **Insights for every period**: the apps you spent the most time in and opened most, patterns such as spikes and streaks, and a suggestion; a weekly report notification
- **Apps and limits from anywhere**: click an app in Screen time to jump to its row in Apps and limits
- **AI summary, on by default**: a few sentences about each finished period, written on their own by a local Gemma model (downloaded automatically in the background, about 3.4 GB, never over a metered connection, and run with llama.cpp on your PC) or by Microsoft Copilot through the account Windows is signed in to. Turn it off in Settings
- **App timers**: a daily limit per app; when it is reached, the app is minimized with a notice
- **Focus mode**: chosen apps stay minimized while it is on, from the app or the tray
- **Locale aware**: dates, times and the first day of the week follow Windows' region settings, and follow a change while it runs
- **Accessible**: every control is named for screen readers, keyboard navigable, and follows high contrast and text scaling
- **Quiet**: it lives in the tray, can start with Windows, and the window is a separate process that only runs while open

## Privacy

Everything is recorded and kept on your PC, in `%LOCALAPPDATA%\PcWellbeing`. Nothing is sent anywhere unless you pick Copilot for the summary.

| Recorded                                     | Not recorded                              |
| -------------------------------------------- | ----------------------------------------- |
| Which app is in front, and from when to when | Window titles, page addresses, file names |
| The app's name and icon                      | Keystrokes, clicks, screenshots           |
| When the PC was unlocked                     | Anything while the PC is locked           |
| When a notification came                     | What a notification said                  |

- The local AI summary runs on your PC; the model and llama.cpp download automatically once (only the files come in, nothing about your usage goes out), and not while AI summaries are off or Copilot writes them
- With Copilot chosen, the week's numbers (app names and times) are sent to Microsoft to write the summary
- Uninstalling removes the app; the usage data stays in its folder until you delete it

## Install

Download `PcWellbeing-Setup-<version>.exe` from the [latest release](../../releases/latest) and run it. It installs for your Windows user only, with no administrator rights, into `%LOCALAPPDATA%\Programs\PcWellbeing`, and adds a Start menu entry. The setup is not code-signed yet, so SmartScreen may ask you to confirm.

Updates are automatic: the app checks at start and every 6 hours, downloads a new version in the background, checks its SHA-256, and starts it the next time it starts. "Restart to update" in Settings or the tray applies it at once; a version that fails to start is rolled back and skipped. Automatic updates can be turned off in Settings. Remove it from Settings > Apps > Installed apps.

Requires Windows 10 1809 or newer, or Windows 11, on x64.

## Build from source

You need [Bun](https://bun.sh) 1.4.5 or newer and [Node.js](https://nodejs.org) 26 (the app runs on Node, for Temporal and `node:sqlite`).

PC Wellbeing depends on [winui-svelte](https://github.com/avi12/winui-svelte), linked from a sibling folder (`link:../winui-svelte` in `package.json`), so clone both side by side and build winui-svelte first:

```sh
git clone https://github.com/avi12/winui-svelte
git clone <this repository> pc-wellbeing

cd winui-svelte
pnpm install
pnpm restore
pnpm build
pnpm build:native:x64

cd ../pc-wellbeing
bun install
bun run dev
```

| Command               | What it does                                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `bun run dev`         | Runs the app with hot swapping of the UI and the host                                                                               |
| `bun run start`       | Builds and runs the app                                                                                                             |
| `bun run demo`        | Runs it on three weeks of made-up usage, apart from your own                                                                        |
| `bun run test`        | Runs the tests                                                                                                                      |
| `bun run lint:verify` | Lint, type check and dead-code check                                                                                                |
| `bun run release`     | Builds the setup program, the update zip and `releases.json` into `release/upload` (`--dry-run` skips bundling the Windows App SDK) |

### Releasing

1. Set the GitHub repository in `SOURCE_REPOSITORY` in `src/core/product.ts`; the update feed is read from its releases
2. Bump `version` in `package.json` and commit
3. Push a tag `v<version>`; `.github/workflows/release.yml` builds and attaches the files to the release

## How it is built

Two processes:

- **Host** (`entrypoints/background.ts`, `src/app/host/`): runs all day in the tray. It follows the app in front, writes events to SQLite, guards app timers and focus mode, makes the weekly report, checks for updates and sends the window one view state
- **Window** (`src/window`, `src/ui/shell/App.svelte`): runs only while the window is open. It renders the view state with WinUI controls and sends actions back

| Folder       | Holds                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------- |
| `src/core`   | Pure logic and types: usage maths, reports, insights, limits, release layout                                  |
| `src/host`   | Adapters to the outside world: SQLite stores, Win32 tracking, system settings, AI writers, install and update |
| `src/app`    | Wiring and policy: what the host does with the core and host pieces                                           |
| `src/ui`     | Svelte pages and components, the view schema, the words                                                       |
| `src/window` | Starting the window process and swapping it during development                                                |

Dependencies point one way: `core` is used by `host`, both by `app`; the UI reads only `core` and `src/ui/view.ts`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

PC Wellbeing is free software under the [GNU General Public License v3.0 or later](LICENSE).

It uses [winui-svelte](https://github.com/avi12/winui-svelte) (Apache-2.0), [Svelte](https://svelte.dev) (MIT) and [zod](https://zod.dev) (MIT). The optional local summary downloads [llama.cpp](https://github.com/ggml-org/llama.cpp) (MIT) and a [Gemma](https://ai.google.dev/gemma) model, which is provided under Google's [Gemma Terms of Use](https://ai.google.dev/gemma/terms); it is fetched straight from its publisher onto your PC, and not redistributed here.
