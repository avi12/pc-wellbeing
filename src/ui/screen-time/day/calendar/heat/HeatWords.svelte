<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import type { CalendarCell } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
  import { Border, FontIcon, StackPanel, TextBlock } from "winui-svelte/components";

  interface Props {
    cell: CalendarCell;
  }

  const props: Props = $props();
  const cell = $derived(props.cell);
</script>

<!-- A cell's number with its marks, on the accent's text colour when the heat is high -->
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

<style>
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
