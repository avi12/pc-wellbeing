<script lang="ts">
  import { FontIcon, StackPanel, TextBlock } from "winui-svelte/components";
  import type { FluentGlyphName } from "winui-svelte/components";

  interface Props {
    glyph: FluentGlyphName;
    text: string;
    /** Secondary text, as under a figure */
    isQuiet?: boolean;
  }

  const props: Props = $props();
</script>

<StackPanel class="icon-text">
  {#if props.isQuiet}
    <FontIcon class="icon quiet-icon" glyph={props.glyph} />
    <TextBlock class="quiet">{props.text}</TextBlock>
  {:else}
    <FontIcon class="icon" glyph={props.glyph} />
    <TextBlock>{props.text}</TextBlock>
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
</style>
