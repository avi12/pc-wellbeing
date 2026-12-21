<script lang="ts">
  import { SummarySource } from "#src/core/insights/summary-source.ts";
  import { newPickAt } from "#src/ui/shared/pick.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act } from "#src/ui/view.ts";
  import { ComboBox, ComboBoxItem } from "winui-svelte/components";
  import IconText from "#src/ui/shared/IconText.svelte";
  import type { FluentGlyphName } from "winui-svelte/components";
  import { SettingsCard } from "winui-svelte/settings";

  const SOURCES = Object.values(SummarySource);
  const GLYPHS = {
    [SummarySource.LOCAL]: "LaptopSecure",
    [SummarySource.COPILOT]: "ChatSparkle"
  } as const satisfies Record<SummarySource, FluentGlyphName>;

  interface Props {
    source: SummarySource;
    /** The product name of the model on this PC, such as "Gemma 4" */
    localName: string;
    act: Act;
  }

  const props: Props = $props();
  const labels = $derived({
    [SummarySource.LOCAL]: `${props.localName}, on this PC`,
    [SummarySource.COPILOT]: "Microsoft Copilot"
  } satisfies Record<SummarySource, string>);
  const descriptions = $derived({
    [SummarySource.LOCAL]: `${props.localName} writes the summary on this PC, so your usage is sent nowhere`,
    [SummarySource.COPILOT]: `Copilot writes it as the Microsoft account Windows is signed in to: the week's figures go to Microsoft, and each summary leaves a chat in your Copilot history. When Copilot can't answer, ${props.localName} writes it, if it is on this PC`
  } satisfies Record<SummarySource, string>);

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

<SettingsCard description={descriptions[props.source]} header="Written by" headerIcon="Edit">
  <ComboBox
    class="source"
    automationId="summary-source"
    automationName="Who writes the summary"
    bind:selectedIndex={() => SOURCES.indexOf(props.source), pick}
  >
    {#each SOURCES as source (source)}
      <ComboBoxItem automationName={labels[source]}>
        <IconText glyph={GLYPHS[source]} text={labels[source]} />
      </ComboBoxItem>
    {/each}
  </ComboBox>
</SettingsCard>

<style>
  .source {
    min-width: 220px;
  }
</style>
