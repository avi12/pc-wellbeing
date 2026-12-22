<script lang="ts">
  import "./heat.css";
  import { MOST_TIME_LABEL } from "#src/ui/text/calendar-words.ts";
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { shortDuration } from "#src/core/duration.ts";
  import { Border, FontIcon, Grid, StackPanel, TextBlock } from "winui-svelte/components";

  interface Props {
    /** The longest cell on screen, which the darkest shade stands for */
    longest: number;
    /** What the current cell is called: today, this month or this year */
    currentLabel: string;
  }

  const props: Props = $props();
  const hasLongest = $derived(props.longest > 0);
</script>

<Grid class="legend">
  <StackPanel class="ramp">
    {#if hasLongest}
      <TextBlock class="quiet small tabular">{shortDuration(0)}</TextBlock>
    {/if}
    <!-- One swatch per level of heat.css -->
    <Border class="swatch heat-1" />
    <Border class="swatch heat-2" />
    <Border class="swatch heat-3" />
    <Border class="swatch heat-4" />
    <Border class="swatch heat-5" />
    {#if hasLongest}
      <TextBlock class="quiet small tabular">{shortDuration(props.longest)}</TextBlock>
    {/if}
  </StackPanel>
  <StackPanel class="markers">
    <StackPanel class="marker">
      <Border class="today-bar" />
      <TextBlock class="quiet small">{props.currentLabel}</TextBlock>
    </StackPanel>
    <StackPanel class="marker">
      <FontIcon class="star" glyph={Glyph.BUSIEST} />
      <TextBlock class="quiet small">{MOST_TIME_LABEL}</TextBlock>
    </StackPanel>
  </StackPanel>
</Grid>

<style>
  .legend {
    grid-template-columns: auto 1fr auto;
    padding-top: 10px;
    border-top: 1px solid var(--divider-stroke-color-default);
  }

  .ramp,
  .markers,
  .marker {
    flex-direction: row;
    gap: 6px;
  }

  .markers {
    grid-column: 3;
    gap: 12px;
  }

  .swatch {
    align-self: center;
    width: 12px;
    height: 12px;
    border-radius: 2px;
    background-color: var(--accent-fill-color-default);
  }

  .today-bar {
    align-self: center;
    width: 12px;
    height: 2px;
    border-radius: 1px;
    background-color: var(--text-fill-color-primary);
  }

  .star {
    align-self: center;
    font-size: 8px;
  }
</style>
