<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { SettingsId } from "#src/ui/settings/automation-ids.ts";
  import { SummarySource } from "#src/core/insights/summary-source.ts";
  import { newPickAt } from "#src/ui/shared/pick.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act } from "#src/ui/view.ts";
  import { ComboBox, ComboBoxItem, Image, StackPanel, TextBlock } from "winui-svelte/components";
  import { SUMMARY_SOURCE_LOOKS } from "#src/ui/settings/summary-sources.ts";
  import { SettingsCard } from "winui-svelte/settings";

  const SOURCES = Object.values(SummarySource);

  interface Props {
    source: SummarySource;
    /** The product name of the model on this PC, such as "Gemma 4" */
    localName: string;
    act: Act;
  }

  const props: Props = $props();

  function pick(iSource: number) {
    const source = newPickAt({
      options: SOURCES,
      iPicked: iSource,
      current: props.source
    });
    const isNewPick = source !== undefined;
    if (!isNewPick) {
      return;
    }

    void props.act({
      kind: ActionKind.SET_SUMMARY_SOURCE,
      source
    });
  }
</script>

<SettingsCard description={SUMMARY_SOURCE_LOOKS[props.source].description} header="Written by" headerIcon={Glyph.WRITER}>
  <ComboBox
    class="source"
    automationId={SettingsId.SUMMARY_SOURCE}
    automationName="Who writes the summary"
    bind:selectedIndex={() => SOURCES.indexOf(props.source), pick}
  >
    {#each SOURCES as source (source)}
      {@const look = SUMMARY_SOURCE_LOOKS[source]}
      <ComboBoxItem automationName={look.label(props.localName)}>
        <StackPanel class="choice">
          <Image class="logo" source={look.logo} />
          <TextBlock>{look.label(props.localName)}</TextBlock>
        </StackPanel>
      </ComboBoxItem>
    {/each}
  </ComboBox>
</SettingsCard>

<style>
  .choice {
    flex-direction: row;
    gap: 8px;
  }

  .logo {
    align-self: center;
    width: 16px;
    height: 16px;
  }

  .source {
    min-width: 220px;
  }
</style>
