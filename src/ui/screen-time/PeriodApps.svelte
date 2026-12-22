<script lang="ts">
  import { ScreenTimeId, ScreenTimeIdPrefix } from "#src/ui/screen-time/automation-ids.ts";
  import { Page, PAGE_DETAILS } from "#src/ui/shell/pages.ts";
  import type { PageTarget } from "#src/ui/shell/pages.ts";
  import { shortDuration } from "#src/core/duration.ts";
  import type { DayApp } from "#src/core/usage/week-usage.ts";
  import { appBar, longestOf } from "#src/ui/shared/app-bars.ts";
  import type { AppsById } from "#src/ui/shared/app-bars.ts";
  import BarCard from "#src/ui/shared/controls/BarCard.svelte";
  import FilterChip from "#src/ui/shared/controls/FilterChip.svelte";
  import { noMatchLabel, searchApps } from "#src/ui/shared/search/app-search.ts";
  import AppSearchBox from "#src/ui/shared/search/AppSearchBox.svelte";
  import { opensLabel } from "#src/ui/text/amounts.ts";
  import { Grid, StackPanel, TextBlock } from "winui-svelte/components";

  const LISTED_APPS = 12;

  interface Props {
    apps: readonly DayApp[];
    appsById: AppsById;
    /** The bar the list is narrowed to, by name, or null for the whole period */
    narrowedTo: string | null;
    onclear(): void;
    /** Goes to another page; an app's bar opens its row in Apps and limits */
    open(target: PageTarget): void;
  }

  const props: Props = $props();
  let query = $state("");
  const allBars = $derived(
    props.apps.map(({ appId, milliseconds, opens }) =>
      appBar({
        appsById: props.appsById,
        appId,
        amount: milliseconds,
        label: `${shortDuration(milliseconds)} · ${opensLabel(opens)}`
      })
    )
  );
  const bars = $derived(
    searchApps({
      apps: allBars,
      query,
      limit: LISTED_APPS
    })
  );
  const longest = $derived(longestOf(allBars.map(bar => bar.amount)));
  const opener = {
    idPrefix: ScreenTimeIdPrefix.OPEN_APP,
    name: (appName: string) => `Open ${appName} in ${PAGE_DETAILS[Page.APPS].label}`,
    open: (appId: string) => props.open({
      page: Page.APPS,
      itemId: appId
    })
  };
</script>

<!-- The list fills the page's second row when the page does not scroll -->
<Grid class="apps">
  <BarCard {bars} maximum={longest} {opener}>
    {#snippet caption()}Apps{/snippet}
    {#snippet title()}Where the time went{/snippet}
    {#snippet action()}
      <StackPanel class="filters">
        {#if props.narrowedTo !== null}
          <FilterChip automationId={ScreenTimeId.CLEAR_BAR} onclear={props.onclear} text={props.narrowedTo} />
        {/if}
        <AppSearchBox automationId={ScreenTimeId.PERIOD_APP_SEARCH} bind:query />
      </StackPanel>
    {/snippet}
    {#snippet empty()}
      <TextBlock class="quiet" automationId={ScreenTimeId.NO_PERIOD_APPS}>{noMatchLabel(query)}</TextBlock>
    {/snippet}
  </BarCard>
</Grid>

<style>
  .apps {
    grid-row: 2;
  }

  .filters {
    flex-direction: row;
    gap: 8px;
  }
</style>
