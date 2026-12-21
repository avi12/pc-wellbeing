<script lang="ts">
  import "./theme.css";
  import AppsPage from "#src/ui/apps/AppsPage.svelte";
  import ReportPage from "#src/ui/report/ReportPage.svelte";
  import SettingsPage from "#src/ui/settings/SettingsPage.svelte";
  import PageFrame from "#src/ui/shell/PageFrame.svelte";
  import TodayPage from "#src/ui/today/TodayPage.svelte";
  import { VIEW_NAME } from "#src/ui/view.ts";
  import type { Action, ViewState } from "#src/ui/view.ts";
  import { displayLocale } from "#src/ui/text/display-locale.svelte.ts";
  import { untrack } from "svelte";
  import { unboxed } from "winui-svelte";
  import { FontIcon, Grid, NavigationView, NavigationViewItem } from "winui-svelte/components";
  import type { FluentGlyphName } from "winui-svelte/components";
  import { hostState } from "winui-svelte/state";
  import type { HostChannel } from "winui-svelte/state";

  const Page = {
    TODAY: "today",
    WEEK: "week",
    APPS: "apps",
    SETTINGS: "settings"
  } as const;
  type Page = (typeof Page)[keyof typeof Page];

  /** Pages that fill the window and scroll only their app list */
  const LIST_PAGES: ReadonlySet<Page> = new Set([Page.TODAY, Page.APPS]);

  const PAGE_LABELS: ReadonlyMap<
    Page,
    {
      label: string;
      glyph: FluentGlyphName;
    }
  > = new Map([
    [
      Page.TODAY,
      {
        label: "Today",
        glyph: "CalendarDay"
      }
    ],
    [
      Page.WEEK,
      {
        label: "Weekly insights",
        glyph: "AreaChart"
      }
    ],
    [
      Page.APPS,
      {
        label: "Apps and limits",
        glyph: "AllApps"
      }
    ],
    [
      Page.SETTINGS,
      {
        label: "Settings",
        glyph: "Settings"
      }
    ]
  ]);

  interface Props {
    channel: HostChannel;
    /** Brings the window to the front when the host asks; the dev window has no way to */
    bringToFront?: () => void;
  }

  const props: Props = $props();
  const channel = untrack(() => props.channel);
  const host = hostState<ViewState>({
    channel,
    name: VIEW_NAME
  });
  let page = $state<Page>(Page.TODAY);

  const view = $derived(host.current);

  // The labels made from the locale follow it the moment the host sends a new one
  $effect.pre(() => {
    const hasView = view !== undefined;
    if (hasView) {
      displayLocale.name = view.locale;
    }
  });

  async function act(action: Action) {
    await channel.send(action);
  }

  let lastFocusRequest = 0;

  $effect(() => {
    const request = view?.focusRequest ?? 0;
    const isNewRequest = request !== lastFocusRequest;
    lastFocusRequest = request;

    if (isNewRequest) {
      props.bringToFront?.();
    }
  });
</script>

<NavigationView
  class="shell"
  isBackButtonVisible="Collapsed"
  isSettingsVisible={false}
  onselectionchanged={(_sender, args) => {
    page = Object.values(Page).find(id => id === unboxed(args.selectedItemContainer?.tag)) ?? page;
  }}
  openPaneLength={220}
>
  {#snippet menuItems()}
    {#each PAGE_LABELS as [id, { label, glyph }] (id)}
      <NavigationViewItem
        automationId={`page-${id}`}
        content={label}
        isSelected={page === id}
        tag={id}
      >
        {#snippet icon()}
          <FontIcon {glyph} />
        {/snippet}
      </NavigationViewItem>
    {/each}
  {/snippet}
  <Grid class="content">
    {#if view}
      {#key page}
        <PageFrame isScrolling={!LIST_PAGES.has(page)}>
          {#if page === Page.TODAY}
            <TodayPage {act} {view} />
          {:else if page === Page.APPS}
            <AppsPage {act} apps={view.apps} focus={view.focus} />
          {:else if page === Page.WEEK}
            <ReportPage {act} openSettings={() => (page = Page.SETTINGS)} {view} />
          {:else}
            <SettingsPage {act} {view} />
          {/if}
        </PageFrame>
      {/key}
    {/if}
  </Grid>
</NavigationView>

<style>
  .content {
    grid-template-rows: 1fr;
  }
</style>
