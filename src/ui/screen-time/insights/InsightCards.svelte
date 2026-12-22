<script lang="ts">
  import AppCards from "#src/ui/screen-time/insights/app-cards/AppCards.svelte";
  import SuggestionCard from "#src/ui/screen-time/insights/suggestion/SuggestionCard.svelte";
  import { appName } from "#src/ui/shared/app-bars.ts";
  import type { AppsById } from "#src/ui/shared/app-bars.ts";
  import type { InsightsView } from "#src/ui/view.ts";
  import type { Period } from "#src/core/usage/span/period.ts";
  import { StackPanel } from "winui-svelte/components";

  interface Props {
    insights: InsightsView;
    appsById: AppsById;
    /** The bar of the period's chart that is picked, or null */
    pickedBar: number | null;
    /** Whether the period holds today */
    isCurrent: boolean;
    /** The period the report is set against */
    previous: Period;
  }

  const props: Props = $props();
  const report = $derived(props.insights.report);
  const suggestedApp = $derived(report.topByTime.at(0) ?? report.topByOpens.at(0));
  const bar = $derived.by(() => {
    const { pickedBar } = props;
    if (pickedBar === null) {
      return null;
    }

    return report.bars[pickedBar] ?? null;
  });
</script>

<StackPanel class="cards">
  <AppCards appsById={props.appsById} {bar} isCurrent={props.isCurrent} previous={props.previous} {report} />
  {#if suggestedApp}
    <SuggestionCard
      appName={appName({
        appsById: props.appsById,
        appId: suggestedApp.appId
      })}
      period={report.period}
    />
  {/if}
</StackPanel>

<style>
  .cards {
    gap: 16px;
  }
</style>
