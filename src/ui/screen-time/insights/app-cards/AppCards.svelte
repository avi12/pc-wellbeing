<script lang="ts">
  import type { Report } from "#src/core/report/report.ts";
  import { opensCard, timeCard } from "#src/ui/screen-time/insights/app-cards/app-cards.ts";
  import type { ReportBar } from "#src/ui/screen-time/insights/app-cards/app-cards.ts";
  import type { AppsById } from "#src/ui/shared/app-bars.ts";
  import BarCard from "#src/ui/shared/controls/BarCard.svelte";
  import { spanUnit } from "#src/ui/text/periods.ts";
  import { focusLabel } from "#src/ui/text/report-labels.ts";
  import { Grid, TextBlock } from "winui-svelte/components";

  interface Props {
    report: Report;
    /** The bar the cards are narrowed to, or null for the whole period */
    bar: ReportBar | null;
    appsById: AppsById;
  }

  const props: Props = $props();
  const time = $derived(timeCard(props));
  const opens = $derived(opensCard(props));
  const focus = $derived(focusLabel(props.report.focus));
  const hasFocus = $derived(props.report.focus.length > 0);
  const hasCards = $derived(time !== null || opens !== null);
  const quietBar = $derived.by(() => {
    const isQuiet = hasFocus && !hasCards;
    if (!isQuiet) {
      return null;
    }

    return props.bar;
  });
</script>

{#snippet opensBars(card: NonNullable<typeof opens>)}
  <BarCard bars={card.bars}>
    {#snippet caption()}App opens · {focus}{/snippet}
    {#snippet title()}{card.title}{/snippet}
  </BarCard>
{/snippet}

{#if hasCards}
  <Grid class="pair">
    {#if time}
      <BarCard bars={time.bars}>
        {#snippet caption()}App time · {focus}{/snippet}
        {#snippet title()}{time.title}{/snippet}
      </BarCard>
    {/if}
    {#if opens && time}
      <Grid class="second">{@render opensBars(opens)}</Grid>
    {:else if opens}
      {@render opensBars(opens)}
    {/if}
  </Grid>
{:else if quietBar}
  <TextBlock class="quiet">No time in {focus} that {spanUnit(quietBar.span)}</TextBlock>
{/if}

<style>
  .pair {
    grid-template-columns: 1fr 1fr;
    column-gap: 16px;
  }

  /* The opens card sits beside the time card when both show */
  .second {
    grid-column: 2;
  }
</style>
