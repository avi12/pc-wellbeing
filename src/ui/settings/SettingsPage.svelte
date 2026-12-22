<script lang="ts">
  import { AutomationHeadingLevel } from "winui-svelte/enums";
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { SettingsId } from "#src/ui/settings/automation-ids.ts";
  import Switch from "#src/ui/shared/Switch.svelte";
  import { untrack } from "svelte";
  import { localModelOf } from "#src/core/ai-model/model-status.ts";
  import { SUMMARY_SOURCES } from "#src/core/insights/summary-source.ts";
  import { PRODUCT_NAME } from "#src/core/release/product.ts";
  import ModelCard from "#src/ui/settings/ModelCard.svelte";
  import UpdateCard from "#src/ui/settings/UpdateCard.svelte";
  import SummarySourceCard from "#src/ui/settings/SummarySourceCard.svelte";
  import { Page, PAGE_DETAILS } from "#src/ui/shell/pages.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, ViewState } from "#src/ui/view.ts";
  import type { FluentGlyphName } from "winui-svelte/components";
  import { Button, StackPanel, TextBlock } from "winui-svelte/components";
  import { SettingsCard, SettingsExpander } from "winui-svelte/settings";
  import { exitApplication } from "winui-svelte/window";

  const AI_HEADER = "AI summaries";

  interface Props {
    view: ViewState;
    act: Act;
  }

  /** A setting that is on or off */
  interface Toggle {
    header: string;
    description: string;
    glyph: FluentGlyphName;
    automationId: string;
    isOn: boolean;
    onchange(isOn: boolean): void;
  }

  const props: Props = $props();
  const localName = $derived(localModelOf(props.view.model).name);
  // Copilot uses a model already on this PC as its stand-in, but never offers to download one
  const isLocalPicked = $derived(SUMMARY_SOURCES[props.view.summarySource].isOnThisPc);
  // Open while summaries are on; the chevron can still fold it away
  let isAiOpen = $state(untrack(() => props.view.isAiSummaryOn));

  function setAiSummaries(isOn: boolean) {
    isAiOpen = isOn;
    void props.act({
      kind: ActionKind.SET_AI_SUMMARIES,
      isOn
    });
  }
</script>

{#snippet toggleCard(toggle: Toggle)}
  <SettingsCard description={toggle.description} header={toggle.header} headerIcon={toggle.glyph} isAlignedWithExpanders>
    <Switch automationId={toggle.automationId} automationName={toggle.header} isOn={toggle.isOn} onchange={toggle.onchange} />
  </SettingsCard>
{/snippet}

<StackPanel class="groups">
  <TextBlock class="page-title" automationHeadingLevel={AutomationHeadingLevel.Level1}>{PAGE_DETAILS[Page.SETTINGS].label}</TextBlock>
  <StackPanel class="group">
    {@render toggleCard({
      header: "Make a report every week",
      description: "A look back at your week, with a quiet notification when it is ready",
      glyph: Glyph.WEEKLY_REPORT,
      automationId: SettingsId.INSIGHTS,
      isOn: props.view.isWeeklyReportOn,
      onchange: isEnabled =>
        void props.act({
          kind: ActionKind.SET_INSIGHTS,
          isEnabled
        })
    })}
    {@render toggleCard({
      header: "Start with Windows",
      description: "Time is measured only while the app runs, so without this some days stay empty",
      glyph: Glyph.AUTOSTART,
      automationId: SettingsId.AUTOSTART,
      isOn: props.view.isAutostartEnabled,
      onchange: isEnabled =>
        void props.act({
          kind: ActionKind.SET_AUTOSTART,
          isEnabled
        })
    })}
    <SettingsExpander
      description="A few plain sentences about your week, written by the AI you pick. Off until you turn it on"
      header={AI_HEADER}
      headerIcon={Glyph.AI_SUMMARIES}
      bind:isExpanded={() => isAiOpen, isOpen => (isAiOpen = isOpen)}
    >
      <Switch automationId={SettingsId.AI_SUMMARIES} automationName={AI_HEADER} isOn={props.view.isAiSummaryOn} onchange={setAiSummaries} />
      {#snippet items()}
        <SummarySourceCard act={props.act} {localName} source={props.view.summarySource} />
        {#if isLocalPicked}
          <ModelCard act={props.act} model={props.view.model} />
        {/if}
      {/snippet}
    </SettingsExpander>
    <UpdateCard act={props.act} update={props.view.update} />
  </StackPanel>

  <StackPanel class="group">
    <TextBlock class="quiet">
      Only which app was in front and when, unlocks, and when notifications came are kept, on this PC.
      Window titles, web addresses and the text of notifications are never read.
      Closing this window keeps measuring; quitting stops it.
    </TextBlock>
    <StackPanel class="quit">
      <Button
        automationId={SettingsId.QUIT}
        onclick={async () => {
          await props.act({ kind: ActionKind.QUIT });
          exitApplication();
        }}
      >
        Quit {PRODUCT_NAME}
      </Button>
    </StackPanel>
  </StackPanel>
</StackPanel>

<style>
  .groups {
    gap: 20px;
  }

  .group {
    gap: 4px;
  }

  .quit {
    flex-direction: row;
    margin-top: 8px;
  }
</style>
