<script lang="ts">
  import { AutomationHeadingLevel, LivePriority } from "winui-svelte/enums";
  import { liveRegion } from "winui-svelte/accessibility";
  import { longestOf } from "#src/ui/shared/app-bars.ts";
  import { automationIdOf } from "#src/ui/shared/automation-id.ts";
  import { SUBTLE_HOVER } from "#src/ui/shared/hover.ts";
  import AppIcon from "#src/ui/shared/AppIcon.svelte";
  import DatedTitle from "#src/ui/shared/DatedTitle.svelte";
  import { ROW_FADE, ROW_GLIDE } from "#src/ui/shared/motion.ts";
  import type { DatedWords } from "#src/ui/text/periods.ts";
  import type { AppView } from "#src/ui/view.ts";
  import type { Snippet } from "svelte";
  import { flip } from "svelte/animate";
  import { fade } from "svelte/transition";
  import { Border, Button, Grid, ProgressBar, ScrollViewer, StackPanel, TextBlock } from "winui-svelte/components";

  interface Bar extends Pick<AppView, "icon" | "id" | "name"> {
    amount: number;
    label: string;
  }

  /** What makes each bar a button that opens its app somewhere else */
  interface BarOpener {
    /** The start of each bar button's automation id, before the app's id */
    idPrefix: string;
    /** What a bar button says to screen readers, such as "Open Discord in Apps and limits" */
    name(appName: string): string;
    open(appId: Bar["id"]): void;
  }

  interface Props {
    /** The small line above the title */
    caption: Snippet;
    title: string;
    bars: readonly Bar[];
    /** The amount a full bar stands for; the longest bar by default, so a filtered list keeps its scale when given */
    maximum?: number;
    /** The title's last words when they stand for a date, such as "yesterday": hovering them tells it */
    titleEnd?: DatedWords | null;
    /** A control beside the title, such as a search box */
    action?: Snippet;
    /** What shows when there are no bars */
    empty?: Snippet;
    /** Turns each bar into a button that opens its app; plain bars without it */
    opener?: BarOpener;
  }

  const props: Props = $props();
  const longest = $derived(props.maximum ?? longestOf(props.bars.map(bar => bar.amount)));
</script>

<Grid class="panel card">
  <Grid class="hold-span">
    <Grid class="head">
      <Border class="head-ground" />
      {@render headWords()}
    </Grid>
    <!-- Only the bars scroll, when the card is given less height than they need -->
    <ScrollViewer class="bars" horizontalScrollMode="Disabled">
      <StackPanel class="bar-list">
        {#each props.bars as bar (bar.id)}
          <border transition:fade={ROW_FADE} animate:flip={ROW_GLIDE}>
            {#if props.opener}
              {@const opener = props.opener}
              <Button
                class="bar-button"
                automationId={automationIdOf({ prefix: opener.idPrefix, key: bar.id })}
                automationName={opener.name(bar.name)}
                onclick={() => opener.open(bar.id)}
                resources={SUBTLE_HOVER}
                toolTip={opener.name(bar.name)}
              >
                {@render barRow(bar)}
              </Button>
            {:else}
              {@render barRow(bar)}
            {/if}
          </border>
        {:else}
          {@render props.empty?.()}
        {/each}
      </StackPanel>
    </ScrollViewer>
  </Grid>
</Grid>

{#snippet headWords()}
  <StackPanel class="head-words">
    <TextBlock class="quiet small strong">{@render props.caption()}</TextBlock>
    <Grid class="title-row">
      {#if props.titleEnd}
        <DatedTitle dated={props.titleEnd} title={props.title} />
      {:else}
        <TextBlock class="card-title" {@attach liveRegion({ priority: LivePriority.POLITE })} automationHeadingLevel={AutomationHeadingLevel.Level2}>{props.title}</TextBlock>
      {/if}
      {#if props.action}
        <StackPanel class="action">{@render props.action()}</StackPanel>
      {/if}
    </Grid>
  </StackPanel>
{/snippet}

{#snippet barRow(bar: Bar)}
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
{/snippet}

<style>
  /*
   * A held header travels no further than its parent's box. That box ends one row short of the list, so the
   * header steps aside with the card while the last row is still in view instead of covering it, and a list of
   * one row never holds its header at all. The bars reach back over that row's height to draw in full.
   */
  .hold-span {
    grid-template-rows: auto 1fr;
    margin-bottom: 48px;
  }

  /* Reaches over the card's padding, so nothing scrolls past above or beside a held header */
  .head {
    container-type: scroll-state;
    position: sticky;
    top: 0;
    margin-top: -24px;
    margin-inline: -24px;
  }

  /* At rest the card shows through; while the header is held the rows pass under WinUI's in-app acrylic, frosted yet dense enough to read the title over */
  .head-ground {
    border-radius: 8px 8px 0 0;
    background-color: transparent;
  }

  @container scroll-state(stuck: top) {
    .head-ground {
      background-color: var(--acrylic-in-app-fill-color-default);
    }
  }

  /* The space under the title belongs to the header, so a held header keeps it above the rows passing under */
  .head-words {
    gap: 16px;
    padding-block: 24px;
    padding-inline: 24px;
  }

  .title-row {
    grid-template-columns: 1fr auto;
  }

  .action {
    grid-column: 2;
    align-self: center;
  }

  /* The scroll bar sits in the card's right padding, so it never covers the amounts */
  .bars {
    grid-row: 2;
    overflow-x: hidden;
    margin-right: -16px;
    margin-bottom: -48px;
  }

  .bar-list {
    gap: 16px;
    padding-right: 16px;
  }

  /* A flat button the width of the card, its row drawn as a plain bar's; the negative margin keeps the row where a plain one sits */
  .bar-button {
    justify-content: stretch;
    justify-self: stretch;
    margin: -6px -8px;
    padding: 6px 8px;
    border-width: 0;
    background-color: transparent;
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
