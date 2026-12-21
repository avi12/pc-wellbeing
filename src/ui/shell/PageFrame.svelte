<script lang="ts">
  import type { Snippet } from "svelte";
  import { Grid, ScrollViewer, StackPanel } from "winui-svelte/components";
  import { ScrollBarVisibility, ScrollMode } from "winui-svelte/enums";

  interface Props {
    /** Whether the whole page scrolls; otherwise it fills the window and scrolls only its own list */
    isScrolling: boolean;
    children: Snippet;
  }

  const props: Props = $props();
</script>

{#if props.isScrolling}
  <ScrollViewer horizontalScrollBarVisibility={ScrollBarVisibility.Disabled} horizontalScrollMode={ScrollMode.Disabled}>
    <StackPanel class="page enter">{@render props.children()}</StackPanel>
  </ScrollViewer>
{:else}
  <Grid class="page filled enter">{@render props.children()}</Grid>
{/if}

<style>
  .page {
    max-width: 920px;
    padding: 24px 32px;
    padding-bottom: 32px;
  }

  .filled {
    grid-template-rows: 1fr;
  }
</style>
