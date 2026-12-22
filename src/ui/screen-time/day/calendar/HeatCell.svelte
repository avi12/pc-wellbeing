<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { HEAT_STOPS } from "#src/core/usage/calendar/heat.ts";
  import type { CalendarCell } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
  import { Border, Button, FontIcon, Grid, StackPanel, TextBlock } from "winui-svelte/components";

  interface Props {
    cell: CalendarCell;
    automationId: string;
    width: number;
    height: number;
  }

  /** How far the selected cell's face sits inside its button: the 2px ring plus a 2px gap */
  const SELECTED_INSET = 4;

  const props: Props = $props();
  const cell = $derived(props.cell);
  // The accent drawn at the cell's heat; no heat draws nothing
  const fill = $derived(HEAT_STOPS[cell.level - 1] ?? 0);
</script>

{#snippet face(inset: number)}
  <Grid style:width="{props.width - inset * 2}px" style:height="{props.height - inset * 2}px" class="face">
    <Border style:opacity={fill} class="heat" />
    <StackPanel class="words">
      {#if cell.isHighHeat}
        <TextBlock class="label on-accent tabular">{cell.label}</TextBlock>
      {:else}
        <TextBlock class="label tabular">{cell.label}</TextBlock>
      {/if}
      <StackPanel class="markers">
        {#if cell.isCurrent && cell.isHighHeat}
          <Border class="today-bar on-accent-fill" />
        {:else if cell.isCurrent}
          <Border class="today-bar" />
        {/if}
        {#if cell.isLongest && cell.isHighHeat}
          <FontIcon class="star on-accent" glyph={Glyph.BUSIEST} />
        {:else if cell.isLongest}
          <FontIcon class="star" glyph={Glyph.BUSIEST} />
        {/if}
      </StackPanel>
    </StackPanel>
  </Grid>
{/snippet}

{#if cell.isSelected}
  <Button class="cell selected" automationId={props.automationId} automationName={cell.summary} isEnabled={cell.isEnabled} onclick={cell.onpick} toolTip={cell.summary}>{@render face(SELECTED_INSET)}</Button>
{:else}
  <Button class="cell" automationId={props.automationId} automationName={cell.summary} isEnabled={cell.isEnabled} onclick={cell.onpick} toolTip={cell.summary}>{@render face(0)}</Button>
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

  .heat {
    border-radius: 4px;
    background-color: var(--accent-fill-color-default);
    transition: opacity 160ms;

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }

  .words {
    gap: 2px;
    align-self: center;
    justify-self: center;
  }

  .label {
    text-align: center;
  }

  .on-accent {
    color: var(--text-on-accent-fill-color-primary);
  }

  .markers {
    flex-direction: row;
    gap: 3px;
    justify-self: center;
    min-height: 6px;
  }

  /* Today is a bar and the busiest day a star, so the two never read as the same mark */
  .today-bar {
    align-self: center;
    width: 12px;
    height: 2px;
    border-radius: 1px;
    background-color: var(--text-fill-color-primary);
  }

  .on-accent-fill {
    background-color: var(--text-on-accent-fill-color-primary);
  }

  .star {
    font-size: 8px;
  }
</style>
