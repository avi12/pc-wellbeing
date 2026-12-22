<script lang="ts">
  import { FontIcon, StackPanel, TextBlock } from "winui-svelte/components";
  import type { Snippet } from "svelte";
  import type { FluentGlyphName } from "winui-svelte/components";

  interface Props {
    glyph: FluentGlyphName;
    /** The words beside the icon */
    children: Snippet;
    /** Secondary text, as under a figure */
    isQuiet?: boolean;
    /** Whether the icon turns, as while something is being looked for */
    isSpinning?: boolean;
  }

  const props: Props = $props();
</script>

<StackPanel class="icon-text">
  {#if props.isQuiet}
    <FontIcon class="icon quiet-icon" glyph={props.glyph} />
    <TextBlock class="quiet">{@render props.children()}</TextBlock>
  {:else}
    {#if props.isSpinning}
      <FontIcon class="icon spinning" glyph={props.glyph} />
    {:else}
      <FontIcon class="icon" glyph={props.glyph} />
    {/if}
    <TextBlock>{@render props.children()}</TextBlock>
  {/if}
</StackPanel>

<style>
  .icon-text {
    flex-direction: row;
    gap: 8px;
  }

  .icon {
    align-self: center;
    font-size: 16px;
  }

  .spinning {
    animation: spin 900ms linear infinite;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }

  @keyframes spin {
    to {
      rotate: 360deg;
    }
  }
</style>
