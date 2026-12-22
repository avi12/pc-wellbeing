<script lang="ts">
  import { AutomationHeadingLevel, LivePriority } from "winui-svelte/enums";
  import { liveRegion } from "winui-svelte/accessibility";
  import { longestOf } from "#src/ui/shared/app-bars.ts";
  import AppIcon from "#src/ui/shared/AppIcon.svelte";
  import { ROW_FADE, ROW_GLIDE } from "#src/ui/shared/motion.ts";
  import type { AppView } from "#src/ui/view.ts";
  import type { Snippet } from "svelte";
  import { flip } from "svelte/animate";
  import { fade } from "svelte/transition";
  import { Grid, ProgressBar, ScrollViewer, StackPanel, TextBlock } from "winui-svelte/components";

  interface Bar extends Pick<AppView, "icon" | "id" | "name"> {
    amount: number;
    label: string;
  }

  interface Props {
    /** The small line above the title */
    caption: Snippet;
    title: Snippet;
    bars: readonly Bar[];
    /** Its place when two cards share a row */
    column?: number;
    /** The row of a parent grid it sits in */
    row?: number;
    /** The amount a full bar stands for; the longest bar by default, so a filtered list keeps its scale when given */
    maximum?: number;
    /** A control beside the title, such as a search box */
    action?: Snippet;
    /** What shows when there are no bars */
    empty?: Snippet;
  }

  const props: Props = $props();
  const longest = $derived(props.maximum ?? longestOf(props.bars.map(bar => bar.amount)));
</script>

<Grid style:grid-column={props.column ?? 1} style:grid-row={props.row ?? 1} class="panel card">
  <TextBlock class="quiet small strong">{@render props.caption()}</TextBlock>
  <Grid class="title-row">
    <TextBlock class="card-title" {@attach liveRegion({ priority: LivePriority.POLITE })} automationHeadingLevel={AutomationHeadingLevel.Level2}>{@render props.title()}</TextBlock>
    {#if props.action}
      <StackPanel class="action">{@render props.action()}</StackPanel>
    {/if}
  </Grid>
  <!-- Only the bars scroll, when the card is given less height than they need -->
  <ScrollViewer class="bars" horizontalScrollBarVisibility="Disabled" horizontalScrollMode="Disabled">
    <StackPanel class="bar-list">
      {#each props.bars as bar (bar.id)}
        <border transition:fade={ROW_FADE} animate:flip={ROW_GLIDE}>
          <Grid class="bar">
            <AppIcon name={bar.name} icon={bar.icon} />
            <StackPanel class="bar-body">
              <Grid class="bar-words">
                <TextBlock class="bar-name">{bar.name}</TextBlock>
                <TextBlock class="quiet bar-amount tabular">{bar.label}</TextBlock>
              </Grid>
              <ProgressBar automationName="{bar.name}: {bar.label}" maximum={longest} value={bar.amount} />
            </StackPanel>
          </Grid>
        </border>
      {:else}
        {@render props.empty?.()}
      {/each}
    </StackPanel>
  </ScrollViewer>
</Grid>

<style>
  .card {
    grid-template-rows: auto auto 1fr;
  }

  .title-row {
    grid-template-columns: 1fr auto;
    grid-row: 2;
  }

  .action {
    grid-column: 2;
    align-self: center;
  }

  /* The scroll bar sits in the card's right padding, so it never covers the amounts */
  .bars {
    grid-row: 3;
    margin-right: -16px;
  }

  .bar-list {
    gap: 16px;
    padding-right: 16px;
  }

  .bar {
    grid-template-columns: auto 1fr;
    column-gap: 12px;
  }

  .bar-body {
    grid-column: 2;
    gap: 6px;
    align-self: center;
  }

  .bar-words {
    grid-template-columns: 1fr auto;
    column-gap: 8px;
  }

  .bar-name {
    text-wrap: nowrap;
    text-overflow: ellipsis;
  }

  .bar-amount {
    grid-column: 2;
  }
</style>
