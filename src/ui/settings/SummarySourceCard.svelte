<script lang="ts">
  import { SummarySource } from "#src/core/insights/summary-source.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act } from "#src/ui/view.ts";
  import { ComboBox, ComboBoxItem } from "winui-svelte/components";
  import { SettingsCard } from "winui-svelte/settings";

  const SOURCES = Object.values(SummarySource);
  const LABELS = {
    [SummarySource.GEMMA]: "Gemma 4, on this PC",
    [SummarySource.COPILOT]: "Microsoft Copilot"
  } as const satisfies Record<SummarySource, string>;
  const DESCRIPTIONS = {
    [SummarySource.GEMMA]: "Gemma 4 writes the summary on this PC, so your usage is sent nowhere",
    [SummarySource.COPILOT]:
      "Copilot writes it as the Microsoft account Windows is signed in to: the week's figures go to Microsoft, and each summary leaves a chat in your Copilot history. When Copilot can't answer, Gemma 4 writes it, if it is on this PC"
  } as const satisfies Record<SummarySource, string>;

  interface Props {
    source: SummarySource;
    act: Act;
  }

  const props: Props = $props();

  function pick(index: number) {
    const source = SOURCES[index];
    const isNewPick = source !== undefined && source !== props.source;
    if (isNewPick) {
      void props.act({
        kind: ActionKind.SET_SUMMARY_SOURCE,
        source
      });
    }
  }
</script>

<SettingsCard description={DESCRIPTIONS[props.source]} header="Written by" headerIcon="Edit">
  <ComboBox
    class="source"
    automationId="summary-source"
    automationName="Who writes the summary"
    bind:selectedIndex={() => SOURCES.indexOf(props.source), pick}
  >
    {#each SOURCES as source (source)}
      <ComboBoxItem content={LABELS[source]} />
    {/each}
  </ComboBox>
</SettingsCard>

<style>
  .source {
    min-width: 220px;
  }
</style>
