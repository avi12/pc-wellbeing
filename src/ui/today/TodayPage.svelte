<script lang="ts">
  import { Category } from "#src/core/categories/category.ts";
  import { shortDuration } from "#src/core/duration.ts";
  import { addDays } from "#src/core/usage/week.ts";
  import type { DayKey } from "#src/core/usage/week.ts";
  import BarCard from "#src/ui/shared/BarCard.svelte";
  import MonthCalendar from "#src/ui/today/calendar/MonthCalendar.svelte";
  import { searchApps } from "#src/ui/shared/search/app-search.ts";
  import AppSearchBox from "#src/ui/shared/search/AppSearchBox.svelte";
  import FilterChip from "#src/ui/shared/FilterChip.svelte";
  import IconText from "#src/ui/shared/IconText.svelte";
  import { hourSpanLabel } from "#src/ui/today/hours/clock-hour.ts";
  import type { ClockHour } from "#src/ui/today/hours/clock-hour.ts";
  import HourChart from "#src/ui/today/hours/HourChart.svelte";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, ViewState } from "#src/ui/view.ts";
  import { countLabel } from "#src/ui/text/amounts.ts";
  import { dateLabel, dayLabel } from "#src/ui/text/dates.ts";
  import { Button, Grid, StackPanel, TextBlock } from "winui-svelte/components";

  const LISTED_APPS = 12;

  interface Props {
    view: ViewState;
    act: Act;
  }

  const props: Props = $props();
  const day = $derived(props.view.day);
  let query = $state("");
  // The hour belongs to the day it was picked on, so another day shows all its hours again
  let picked = $state<{
    day: DayKey;
    hour: ClockHour;
  } | null>(null);
  const pickedHour = $derived.by(() => {
    const pick = picked;
    const isPickedToday = pick !== null && pick.day === day.day;
    if (!isPickedToday) {
      return null;
    }

    return pick.hour;
  });
  const previousDay = $derived(
    addDays({
      dayKey: day.day,
      count: -1
    })
  );
  const nextDay = $derived(
    addDays({
      dayKey: day.day,
      count: 1
    })
  );
  const isToday = $derived(day.day === props.view.today);
  // From today, the day before has a name of its own
  const previousLabel = $derived.by(() => (isToday ? "Yesterday" : "Previous day"));
  const appsById = $derived(new Map(props.view.apps.map(app => [app.id, app])));
  const listedApps = $derived.by(() => {
    const isNarrowed = pickedHour !== null;
    return isNarrowed ? (day.hourApps[pickedHour] ?? []) : day.apps;
  });
  const allBars = $derived(
    listedApps.map(({ appId, milliseconds, opens }) => ({
      id: appId,
      name: appsById.get(appId)?.name ?? appId,
      icon: appsById.get(appId)?.icon ?? null,
      category: appsById.get(appId)?.category ?? Category.UNKNOWN,
      amount: milliseconds,
      label: `${shortDuration(milliseconds)} · ${countLabel({
        count: opens,
        unit: "open"
      })}`
    }))
  );
  const bars = $derived(
    searchApps({
      apps: allBars,
      query,
      limit: LISTED_APPS
    })
  );
  const longest = $derived(Math.max(...allBars.map(bar => bar.amount), 1));

  function select(dayKey: DayKey) {
    return props.act({
      kind: ActionKind.SELECT_DAY,
      day: dayKey
    });
  }

  /** Narrows the app list to an hour, or back to the whole day when it is picked again */
  function pickHour(hour: ClockHour) {
    const isPickedAgain = hour === pickedHour;
    if (isPickedAgain) {
      picked = null;
      return;
    }

    picked = {
      day: day.day,
      hour
    };
  }
</script>

<Grid class="day">
  <Grid class="header">
    <TextBlock class="page-title" automationId="day">{dayLabel({
      day: day.day,
      today: props.view.today
    })}</TextBlock>
    <StackPanel class="steps">
      <Button automationId="previous-day" isEnabled={day.day > props.view.firstDay} onclick={() => select(previousDay)} toolTip={dateLabel(previousDay)}><IconText glyph="ChevronLeft" text={previousLabel} /></Button>
      <Button automationId="go-today" isEnabled={!isToday} onclick={() => select(props.view.today)}><IconText glyph="CalendarDay" text="Today" /></Button>
      <Button automationId="next-day" isEnabled={!isToday} onclick={() => select(nextDay)} toolTip={dateLabel(nextDay)}><IconText glyph="ChevronRight" text="Next day" /></Button>
      <MonthCalendar act={props.act} day={day.day} {select} view={props.view} />
    </StackPanel>
  </Grid>

  {#key day.day}
    <Grid class="day-body enter">
      <StackPanel class="panel">
        <StackPanel class="figures">
          <StackPanel>
            <TextBlock class="figure tabular" automationId="screen-time">{shortDuration(day.milliseconds)}</TextBlock>
            <IconText glyph="Clock" isQuiet text="screen time" />
          </StackPanel>
          <StackPanel>
            <TextBlock class="figure tabular" automationId="unlocks">{day.unlocks}</TextBlock>
            <IconText glyph="Unlock" isQuiet text="unlocks" />
          </StackPanel>
          <StackPanel>
            <TextBlock class="figure tabular" automationId="notifications">{day.notifications}</TextBlock>
            <IconText glyph="Ringer" isQuiet text="notifications" />
          </StackPanel>
        </StackPanel>
        <HourChart hours={day.hours} onpick={pickHour} {pickedHour} />
      </StackPanel>

      {#if day.apps.length > 0}
        <BarCard {bars} caption="Apps" maximum={longest} row={2} title="Where the time went">
          {#snippet action()}
            <StackPanel class="filters">
              {#if pickedHour !== null}
                <FilterChip automationId="clear-hour" onclear={() => (picked = null)} text={hourSpanLabel(pickedHour)} />
              {/if}
              <AppSearchBox automationId="day-app-search" bind:query />
            </StackPanel>
          {/snippet}
          {#snippet empty()}
            <TextBlock class="quiet" automationId="no-day-apps">No app matches “{query}”</TextBlock>
          {/snippet}
        </BarCard>
      {/if}
    </Grid>
  {/key}
</Grid>

<style>
  /* The header and the day's figures stay put; only the app list scrolls */
  .day {
    grid-template-rows: auto 1fr;
    row-gap: 16px;
  }

  .day-body {
    grid-template-rows: auto 1fr;
    grid-row: 2;
    row-gap: 16px;
  }

  .header {
    grid-template-columns: 1fr auto;
  }

  .steps {
    flex-direction: row;
    grid-column: 2;
    gap: 8px;
    align-self: center;
  }

  .filters {
    flex-direction: row;
    gap: 8px;
  }

  .figures {
    flex-direction: row;
    gap: 40px;
  }

  .figure {
    font-weight: 600;
    font-size: 32px;
  }
</style>
