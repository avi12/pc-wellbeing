<script lang="ts">
  import { KeyboardNavigationMode, XYFocusKeyboardNavigationMode } from "winui-svelte/enums";
  import { automationIdOf } from "#src/ui/shared/automation-id.ts";
  import { CellSize } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
  import type { CalendarCell } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
  import HeatCell from "#src/ui/screen-time/day/calendar/heat/HeatCell.svelte";
  import { Grid } from "winui-svelte/components";

  const COLUMNS = 3;

  interface Props {
    /** Twelve months or twelve years */
    cells: readonly CalendarCell[];
    /** What each cell's automation id starts with */
    idPrefix: string;
  }

  const props: Props = $props();
</script>

<Grid class="picker" tabFocusNavigation={KeyboardNavigationMode.Once} xYFocusKeyboardNavigation={XYFocusKeyboardNavigationMode.Enabled}>
  {#each props.cells as cell, iCell (cell.key)}
    <Grid style:grid-column={(iCell % COLUMNS) + 1} style:grid-row={Math.floor(iCell / COLUMNS) + 1}>
      <HeatCell automationId={automationIdOf({ prefix: props.idPrefix, key: iCell })} {cell} size={CellSize.PICK} />
    </Grid>
  {/each}
</Grid>

<style>
  .picker {
    grid-template-rows: auto auto auto auto;
    grid-template-columns: 1fr 1fr 1fr;
    row-gap: 8px;
    column-gap: 8px;
  }
</style>
