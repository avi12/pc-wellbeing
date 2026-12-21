<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { AutoSuggestBox, FontIcon } from "winui-svelte/components";

  interface Props {
    /** What is typed in the box */
    query: string;
    automationId: string;
  }

  let { query = $bindable(), automationId }: Props = $props();
</script>

<AutoSuggestBox
  class="search"
  {automationId}
  automationName="Search apps"
  placeholderText="Search apps or categories"
  bind:text={query}
>
  {#snippet queryIcon()}
    <FontIcon glyph={Glyph.SEARCH} />
  {/snippet}
</AutoSuggestBox>

<style>
  .search {
    width: 280px;
  }
</style>
