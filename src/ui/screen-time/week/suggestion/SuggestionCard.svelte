<script lang="ts">
  import IconText from "#src/ui/shared/IconText.svelte";
  import { suggestionFor } from "#src/ui/screen-time/week/suggestion/suggestions.ts";
  import { Button, StackPanel, TextBlock } from "winui-svelte/components";
  import { launchUri } from "winui-svelte/data-transfer";
  import type { DayKey } from "#src/core/usage/week.ts";

  interface Props {
    weekStart: DayKey;
    appName: string;
  }

  const props: Props = $props();
  const suggestion = $derived(
    suggestionFor({
      weekStart: props.weekStart,
      appName: props.appName
    })
  );
</script>

<StackPanel class="panel">
  <TextBlock class="quiet small strong">Suggestion</TextBlock>
  <TextBlock class="card-title">{suggestion.text}</TextBlock>
  <StackPanel class="actions">
    <Button automationId="suggestion" onclick={() => launchUri(suggestion.url)}><IconText glyph="OpenInNewWindow" text={suggestion.button} /></Button>
  </StackPanel>
</StackPanel>

<style>
  .actions {
    flex-direction: row;
  }
</style>
