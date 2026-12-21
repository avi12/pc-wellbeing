<script lang="ts">
  import type { DayKey } from "#src/core/usage/week.ts";
  import AppCards from "#src/ui/report/app-cards/AppCards.svelte";
  import SuggestionCard from "#src/ui/report/suggestion/SuggestionCard.svelte";
  import SummaryCard from "#src/ui/report/SummaryCard.svelte";
  import { appName, appsByIdOf } from "#src/ui/shared/app-bars.ts";
  import FilterChip from "#src/ui/shared/FilterChip.svelte";
  import { newPickAt } from "#src/ui/shared/pick.ts";
  import { Page, PAGE_DETAILS } from "#src/ui/shell/pages.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, ViewState, WeekChoice } from "#src/ui/view.ts";
  import { dateLabel, weekLabel } from "#src/ui/text/dates.ts";
  import {
    ComboBox,
    ComboBoxItem,
    Grid,
    StackPanel,
    TextBlock
  } from "winui-svelte/components";

  /** A day picked on the chart, with the week it was picked in */
  interface PickedDay {
    weekKey: string;
    day: DayKey;
  }

  interface Props {
    view: ViewState;
    act: Act;
    openSettings(): void;
  }

  const props: Props = $props();
  const weekly = $derived(props.view.weekly);
  const report = $derived(weekly.report);
  const appsById = $derived(appsByIdOf(props.view.apps));
  const suggestedApp = $derived(report.topByTime.at(0) ?? report.topByOpens.at(0));
  const selectedIndex = $derived(
    weekly.weeks.findIndex(week =>
      week.weekStart === report.weekStart && week.isCurrent === weekly.isCurrentWeek
    )
  );
  /** The week on screen; a day picked in another week does not carry over */
  const weekKey = $derived(
    weekKeyOf({
      weekStart: report.weekStart,
      isCurrent: weekly.isCurrentWeek
    })
  );
  let picked = $state<PickedDay | null>(null);
  const selectedDay = $derived(report.days.find(day => isPicked(day.day)) ?? null);

  /** Tells weeks apart: the current week starts on the same day as the last full one before the report is out */
  function weekKeyOf({ weekStart, isCurrent }: WeekChoice) {
    return `${weekStart} ${isCurrent}`;
  }

  function isPicked(day: DayKey) {
    const isThisWeek = picked?.weekKey === weekKey;
    return isThisWeek && picked?.day === day;
  }

  /** Narrows the app cards to a day, or back to the week when it is picked again */
  function pickDay(day: DayKey) {
    if (selectedDay?.day === day) {
      picked = null;
      return;
    }

    picked = {
      weekKey,
      day
    };
  }

  function pickWeek(iWeek: number) {
    const week = newPickAt({
      options: weekly.weeks,
      iPicked: iWeek,
      current: weekly.weeks[selectedIndex]
    });
    const isNewPick = week !== undefined;
    if (!isNewPick) {
      return;
    }

    void props.act({
      kind: ActionKind.SELECT_WEEK,
      weekStart: week.weekStart
    });
  }
</script>

<StackPanel class="cards">
  <Grid class="header">
    <TextBlock class="page-title">{PAGE_DETAILS[Page.WEEK].label}</TextBlock>
    <ComboBox class="weeks" automationId="week" automationName="Week" bind:selectedIndex={() => selectedIndex, pickWeek}>
      {#each weekly.weeks as week (weekKeyOf(week))}
        <ComboBoxItem content={weekLabel(week)} />
      {/each}
    </ComboBox>
  </Grid>
  <SummaryCard
    act={props.act}
    model={props.view.model}
    onpickday={pickDay}
    openSettings={props.openSettings}
    selectedDay={selectedDay?.day ?? null}
    {weekly}
  />
  {#if selectedDay}
    <StackPanel class="filter">
      <FilterChip automationId="clear-day" onclear={() => (picked = null)} text={dateLabel(selectedDay.day)} />
    </StackPanel>
  {/if}
  <AppCards {appsById} day={selectedDay} {report} />
  {#if suggestedApp}
    <SuggestionCard
      appName={appName({
        appsById,
        appId: suggestedApp.appId
      })}
      weekStart={report.weekStart}
    />
  {/if}
</StackPanel>

<style>
  .cards {
    gap: 16px;
  }

  .header {
    grid-template-columns: 1fr auto;
  }

  .weeks {
    grid-column: 2;
    align-self: center;
  }

  .filter {
    flex-direction: row;
  }
</style>
