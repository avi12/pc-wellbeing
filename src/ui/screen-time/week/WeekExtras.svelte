<script lang="ts">
  import AppCards from "#src/ui/screen-time/week/app-cards/AppCards.svelte";
  import SuggestionCard from "#src/ui/screen-time/week/suggestion/SuggestionCard.svelte";
  import SummaryCard from "#src/ui/screen-time/week/SummaryCard.svelte";
  import { appName } from "#src/ui/shared/app-bars.ts";
  import type { AppsById } from "#src/ui/shared/app-bars.ts";
  import type { Act, ViewState, WeeklyView } from "#src/ui/view.ts";
  import { StackPanel } from "winui-svelte/components";

  interface Props {
    weekly: WeeklyView;
    view: ViewState;
    appsById: AppsById;
    /** The day of the week the chart has picked, or null */
    pickedDay: number | null;
    act: Act;
    openSettings(): void;
  }

  const props: Props = $props();
  const report = $derived(props.weekly.report);
  const suggestedApp = $derived(report.topByTime.at(0) ?? report.topByOpens.at(0));
  const day = $derived.by(() => {
    const { pickedDay } = props;
    if (pickedDay === null) {
      return null;
    }

    return report.days[pickedDay] ?? null;
  });
</script>

<!-- The weekly report's own cards, under the week's chart and apps -->
<StackPanel class="extras">
  <SummaryCard act={props.act} model={props.view.model} openSettings={props.openSettings} weekly={props.weekly} />
  <AppCards appsById={props.appsById} {day} {report} />
  {#if suggestedApp}
    <SuggestionCard
      appName={appName({
        appsById: props.appsById,
        appId: suggestedApp.appId
      })}
      weekStart={report.weekStart}
    />
  {/if}
</StackPanel>

<style>
  .extras {
    gap: 16px;
  }
</style>
