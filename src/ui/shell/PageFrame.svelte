<script lang="ts">
  import type { Snippet } from "svelte";
  import { Grid, ScrollViewer, StackPanel } from "winui-svelte/components";
  import { ScrollMode, Visibility } from "winui-svelte/enums";

  interface Props {
    /** Whether the whole page scrolls; otherwise it fills the window and scrolls only its own list */
    isScrolling: boolean;
    /** Whether it is the page on screen; one that is not stays built, so going back to it only shows it */
    isShown: boolean;
    children: Snippet;
  }

  const props: Props = $props();
  const visibility = $derived(props.isShown ? Visibility.Visible : Visibility.Collapsed);
</script>

{#if props.isScrolling}
  <ScrollViewer class="page-scroll" horizontalScrollMode={ScrollMode.Disabled} {visibility}>
    <StackPanel class="page enter">{@render props.children()}</StackPanel>
  </ScrollViewer>
{:else}
  <Grid class="page filled enter" {visibility}>{@render props.children()}</Grid>
{/if}

<style>
  .page-scroll {
    overflow-x: hidden;
  }

  .page {
    max-width: 920px;
    padding: 24px 32px;
    padding-bottom: 32px;
  }

  .filled {
    grid-template-rows: 1fr;
  }
</style>
