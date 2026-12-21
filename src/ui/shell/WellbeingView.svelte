<script lang="ts">
  import "./theme.css";
  import AppsPage from "#src/ui/apps/AppsPage.svelte";
  import SettingsPage from "#src/ui/settings/SettingsPage.svelte";
  import { Page, PAGE_DETAILS } from "#src/ui/shell/pages.ts";
  import PageFrame from "#src/ui/shell/PageFrame.svelte";
  import ScreenTimePage from "#src/ui/screen-time/ScreenTimePage.svelte";
  import { VIEW_NAME } from "#src/ui/view.ts";
  import type { Action, ViewState } from "#src/ui/view.ts";
  import { displayLocale } from "#src/ui/text/display-locale.svelte.ts";
  import { untrack } from "svelte";
  import { unboxed } from "winui-svelte";
  import { FontIcon, Grid, NavigationView, NavigationViewItem } from "winui-svelte/components";
  import { hostState } from "winui-svelte/state";
  import type { HostChannel } from "winui-svelte/state";

  /** Pages that fill the window and scroll only their own part */
  const LIST_PAGES: ReadonlySet<Page> = new Set([Page.SCREEN_TIME, Page.APPS]);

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
  let page = $state<Page>(Page.SCREEN_TIME);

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
  let lastScreenTimeRequest = 0;

  // A clicked weekly report notice asks for the screen time page, which shows its week
  $effect(() => {
    const request = view?.screenTimeRequest ?? 0;
    const isNewRequest = request !== lastScreenTimeRequest;
    lastScreenTimeRequest = request;

    if (isNewRequest) {
      page = Page.SCREEN_TIME;
    }
  });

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
    {#each Object.values(Page) as id (id)}
      <NavigationViewItem
        automationId={`page-${id}`}
        content={PAGE_DETAILS[id].label}
        isSelected={page === id}
        tag={id}
      >
        {#snippet icon()}
          <FontIcon glyph={PAGE_DETAILS[id].glyph} />
        {/snippet}
      </NavigationViewItem>
    {/each}
  {/snippet}
  <Grid class="content">
    {#if view}
      {#key page}
        <PageFrame isScrolling={!LIST_PAGES.has(page)}>
          {#if page === Page.SCREEN_TIME}
            <ScreenTimePage {act} openSettings={() => (page = Page.SETTINGS)} {view} />
          {:else if page === Page.APPS}
            <AppsPage {act} apps={view.apps} focus={view.focus} />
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
