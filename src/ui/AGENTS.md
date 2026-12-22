# The window's UI

Svelte 5 pages rendered as native WinUI 3 controls by winui-svelte. Its CSS is translated to WinUI styles when the app is built, not read by a browser, so some web habits don't carry over. The rules below are the ones that bite; `bun run check` and the stylelint rule `winui-svelte/no-unsupported-css` catch most of the rest.

## Svelte

- Runes only. A `$derived` that would need a ternary uses `$derived.by`
- Inline a handler used once (`onclick={() => ...}`); put `@attach` functions in the script
- A button that can be disabled has both `isEnabled={condition}` and a guard in its handler

## Styling

- Class attributes are static strings. For two looks, write two branches with `{#if}`: a class expression breaks the selectors winui-svelte resolves at build time
- Presentational values (sizes, spacing, alignment, colour, opacity, scroll bars) go in the component's `<style>` block, never as control attributes or inline `style`. A value with a few known cases is one static class per case
- Inline `style:` is only for continuous data, such as a bar's height from its minutes, or a grid place counted from a list index. A custom property set at runtime (`style:--height`) is not read: `var()` is resolved when the app is built
- An attribute stays only where winui-svelte's CSS has no mapping (`horizontalScrollMode`, `openPaneLength`, the window's size)
- A global class sets only properties every control it lands on has: `text-wrap` on a `FontIcon` breaks its styling
- Layout, state and motion in CSS, never measured in JS. Native CSS nesting. `translate`, `rotate` and `scale`, never `transform`
- Every animation has a `prefers-reduced-motion` off switch
- Svelte transitions and `animate:` work only on raw `<border>` elements
- Numbers use the `tabular` class (`src/ui/shell/theme.css`)

## Words and ids

- Every word the window shows comes from `src/ui/text/`, which also formats dates and times for the user's region
- A control a test or script needs to find gets an automation id from its page's `automation-ids.ts`; repeating controls use `automationIdOf` from `src/ui/shared/automation-id.ts`

## Data

The UI shows what the host sends in `ViewState` and asks for changes with an `Action` (`src/ui/view.ts`). Sums, averages and decisions belong in `src/core`; if a page needs a number the view doesn't carry, add it to the view rather than working it out here.
