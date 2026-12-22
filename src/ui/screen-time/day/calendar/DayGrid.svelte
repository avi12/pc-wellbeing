<script lang="ts">
  import { KeyboardNavigationMode, XYFocusKeyboardNavigationMode } from "winui-svelte/enums";
  import { automationIdOf } from "#src/ui/shared/automation-id.ts";
  import { CalendarIdPrefix } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
  import { DAYS_PER_WEEK } from "#src/core/usage/week.ts";
  import type { DayKey } from "#src/core/usage/week.ts";
  import type { CalendarCell } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
  import HeatCell from "#src/ui/screen-time/day/calendar/HeatCell.svelte";
  import { weekdayLabel } from "#src/ui/text/dates.ts";
  import { Grid, TextBlock } from "winui-svelte/components";

  /** The grid row of the first week, under the weekday names */
  const FIRST_WEEK_ROW = 2;
  const CELL_WIDTH = 44;
  const CELL_HEIGHT = 40;

  interface Props {
    /** The days of the month's whole weeks, in the region's week order */
    days: readonly DayKey[];
    /** The cells of the month's own days; the days around it that fill its weeks have none */
    cells: ReadonlyMap<DayKey, CalendarCell>;
  }

  const props: Props = $props();
  const firstWeek = $derived(props.days.slice(0, DAYS_PER_WEEK));
</script>

<Grid class="days" tabFocusNavigation={KeyboardNavigationMode.Once} xYFocusKeyboardNavigation={XYFocusKeyboardNavigationMode.Enabled}>
  {#each firstWeek as day, iDay (day)}
    <TextBlock style:grid-column={iDay + 1} class="weekday">{weekdayLabel(day)}</TextBlock>
  {/each}
  {#each props.days as day, iDay (day)}
    {@const cell = props.cells.get(day)}
    {#if cell}
      <Grid style:grid-column={(iDay % DAYS_PER_WEEK) + 1} style:grid-row={Math.floor(iDay / DAYS_PER_WEEK) + FIRST_WEEK_ROW}>
        <HeatCell automationId={automationIdOf({ prefix: CalendarIdPrefix.DAY, key: day })} {cell} height={CELL_HEIGHT} width={CELL_WIDTH} />
      </Grid>
    {/if}
  {/each}
</Grid>

<style>
  /* Every row is named, the weekday names and up to six weeks, so no cell lands in an implicit row */
  .days {
    grid-template-rows: auto auto auto auto auto auto auto;
    grid-template-columns: 44px 44px 44px 44px 44px 44px 44px;
    row-gap: 4px;
    column-gap: 4px;
  }

  .weekday {
    color: var(--text-fill-color-secondary);
    font-size: 12px;
    text-align: center;
  }
</style>
