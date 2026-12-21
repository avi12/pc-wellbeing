<script lang="ts">
  import type { Report } from "#src/core/report/report.ts";
  import type { AppId } from "#src/core/usage/app-id.ts";
  import { opensCard, timeCard } from "#src/ui/report/app-cards/app-cards.ts";
  import type { ReportDay } from "#src/ui/report/app-cards/app-cards.ts";
  import BarCard from "#src/ui/shared/BarCard.svelte";
  import type { AppView } from "#src/ui/view.ts";
  import { focusLabel } from "#src/ui/text/report-labels.ts";
  import { Grid, TextBlock } from "winui-svelte/components";

  interface Props {
    report: Report;
    /** The day the cards are narrowed to, or null for the whole week */
    day: ReportDay | null;
    appsById: ReadonlyMap<AppId, AppView>;
  }

  const props: Props = $props();
  const time = $derived(timeCard(props));
  const opens = $derived(opensCard(props));
  const opensColumn = $derived.by(() => {
    const isBesideTime = time !== null;
    return isBesideTime ? 2 : 1;
  });
  const focus = $derived(focusLabel(props.report.focus));
  const hasFocus = $derived(props.report.focus.length > 0);
  const hasCards = $derived(time !== null || opens !== null);
  const isQuietDay = $derived(props.day !== null && hasFocus && !hasCards);
</script>

{#if hasCards}
  <Grid class="pair">
    {#if time}
      <BarCard bars={time.bars} caption={`App time · ${focus}`} title={time.title} />
    {/if}
    {#if opens}
      <BarCard bars={opens.bars} caption={`App opens · ${focus}`} column={opensColumn} title={opens.title} />
    {/if}
  </Grid>
{:else if isQuietDay}
  <TextBlock class="quiet">{`No time in ${focus} that day`}</TextBlock>
{/if}

<style>
  .pair {
    grid-template-columns: 1fr 1fr;
    column-gap: 16px;
  }
</style>
