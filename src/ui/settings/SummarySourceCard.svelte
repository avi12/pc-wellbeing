<script lang="ts">
  import { SummarySource } from "#src/core/insights/summary-source.ts";
  import { newPickAt } from "#src/ui/shared/pick.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act } from "#src/ui/view.ts";
  import { ComboBox, ComboBoxItem, Image, StackPanel, TextBlock } from "winui-svelte/components";
  import { GEMMA_LOGO } from "#src/ui/settings/gemma-logo.ts";
  import { SettingsCard } from "winui-svelte/settings";

  const SOURCES = Object.values(SummarySource);
  // Copilot's logo ships with Windows, so it is read from there rather than bundled
  const COPILOT_LOGO = "C:\\Windows\\SystemApps\\MicrosoftWindows.Client.CBS_cw5n1h2txyewy\\Assets\\copilot.png";
  const LOGOS = {
    [SummarySource.LOCAL]: new TextEncoder().encode(GEMMA_LOGO),
    [SummarySource.COPILOT]: COPILOT_LOGO
  } satisfies Record<SummarySource, string | Uint8Array>;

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
        <StackPanel class="choice">
          <Image class="logo" source={LOGOS[source]} />
          <TextBlock>{labels[source]}</TextBlock>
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
