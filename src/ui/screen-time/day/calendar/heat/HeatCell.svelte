<script lang="ts">
  import { CellSize } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
  import HeatFill from "#src/ui/screen-time/day/calendar/heat/HeatFill.svelte";
  import HeatWords from "#src/ui/screen-time/day/calendar/heat/HeatWords.svelte";
  import type { CalendarCell } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
  import { Button, Grid } from "winui-svelte/components";

  interface Props {
    cell: CalendarCell;
    automationId: string;
    size: CellSize;
  }

  const props: Props = $props();
  const cell = $derived(props.cell);
  const isDay = $derived(props.size === CellSize.DAY);
</script>

{#snippet content()}
  <HeatFill level={cell.level} />
  <HeatWords {cell} />
{/snippet}

<!-- The face is the cell's size, less the selected ring's inset: the 2px ring plus a 2px gap -->
{#snippet face()}
  {#if cell.isSelected && isDay}
    <Grid class="face day selected-day">{@render content()}</Grid>
  {:else if cell.isSelected}
    <Grid class="face pick selected-pick">{@render content()}</Grid>
  {:else if isDay}
    <Grid class="face day">{@render content()}</Grid>
  {:else}
    <Grid class="face pick">{@render content()}</Grid>
  {/if}
{/snippet}

{#if cell.isSelected}
  <Button class="cell selected" automationId={props.automationId} automationName={cell.summary} isEnabled={cell.isEnabled} onclick={cell.onpick} toolTip={cell.summary}>{@render face()}</Button>
{:else}
  <Button class="cell" automationId={props.automationId} automationName={cell.summary} isEnabled={cell.isEnabled} onclick={cell.onpick} toolTip={cell.summary}>{@render face()}</Button>
{/if}

<style>
  /* Only the heat fills a cell: a disabled day shows its number on the flyout itself, no button plate */
  .cell {
    padding: 0;
    border-width: 0;
    background-color: transparent;

    &:disabled {
      background-color: transparent;
    }
  }

  /* An accent ring with a gap before the heat, so it shows on a hot cell too and never looks like the white focus ring */
  .selected {
    padding: 2px;
    border-color: var(--accent-text-fill-color-primary);
    border-width: 2px;
    border-radius: 6px;
  }

  .face {
    border-radius: 4px;
  }

  .day {
    width: 44px;
    height: 40px;
  }

  .pick {
    width: 100px;
    height: 56px;
  }

  .selected-day {
    width: 36px;
    height: 32px;
  }

  .selected-pick {
    width: 92px;
    height: 48px;
  }
</style>
