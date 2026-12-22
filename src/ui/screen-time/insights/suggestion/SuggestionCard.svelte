<script lang="ts">
  import { AutomationHeadingLevel } from "winui-svelte/enums";
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { ScreenTimeId } from "#src/ui/screen-time/automation-ids.ts";
  import IconText from "#src/ui/shared/controls/IconText.svelte";
  import { suggestionFor } from "#src/ui/screen-time/insights/suggestion/suggestions.ts";
  import { Button, StackPanel, TextBlock } from "winui-svelte/components";
  import { launchUri } from "winui-svelte/data-transfer";
  import type { Period } from "#src/core/usage/span/period.ts";

  interface Props {
    period: Period;
    appName: string;
  }

  const props: Props = $props();
  const suggestion = $derived(
    suggestionFor({
      period: props.period,
      appName: props.appName
    })
  );
</script>

<StackPanel class="panel">
  <TextBlock class="quiet small strong">Suggestion</TextBlock>
  <TextBlock class="card-title" automationHeadingLevel={AutomationHeadingLevel.Level2}>{suggestion.text}</TextBlock>
  <StackPanel class="actions">
    <Button automationId={ScreenTimeId.SUGGESTION} automationName={suggestion.button} onclick={() => launchUri(suggestion.url)}><IconText glyph={Glyph.OPEN_ELSEWHERE}>{suggestion.button}</IconText></Button>
  </StackPanel>
</StackPanel>

<style>
  .actions {
    flex-direction: row;
  }
</style>
