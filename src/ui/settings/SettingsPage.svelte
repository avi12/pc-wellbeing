<script lang="ts">
  import { CHOICE_FLY, CHOICE_FLY_OUT, ROW_SLIDE } from "#src/ui/shared/motion.ts";
  import { untrack } from "svelte";
  import { fly, slide } from "svelte/transition";
  import { localModelOf } from "#src/core/model-status.ts";
  import { SummarySource } from "#src/core/insights/summary-source.ts";
  import { PRODUCT_NAME } from "#src/core/product.ts";
  import ModelCard from "#src/ui/settings/ModelCard.svelte";
  import SummarySourceCard from "#src/ui/settings/SummarySourceCard.svelte";
  import { Page, PAGE_DETAILS } from "#src/ui/shell/pages.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, ViewState } from "#src/ui/view.ts";
  import type { FluentGlyphName } from "winui-svelte/components";
  import { Border, Button, Grid, StackPanel, TextBlock, ToggleSwitch } from "winui-svelte/components";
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
  const isLocalPicked = $derived(props.view.summarySource === SummarySource.LOCAL);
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
  <SettingsCard description={toggle.description} header={toggle.header} headerIcon={toggle.glyph}>
    <ToggleSwitch automationId={toggle.automationId} automationName={toggle.header} bind:isOn={() => toggle.isOn, toggle.onchange} />
  </SettingsCard>
{/snippet}

<StackPanel class="groups">
  <TextBlock class="page-title">{PAGE_DETAILS[Page.SETTINGS].label}</TextBlock>
  <StackPanel class="group">
    {@render toggleCard({
      header: "Make a report every week",
      description: "A look back at your week, with a quiet notification when it is ready",
      glyph: "CalendarWeek",
      automationId: "insights",
      isOn: props.view.weekly.isEnabled,
      onchange: isEnabled =>
        void props.act({
          kind: ActionKind.SET_INSIGHTS,
          isEnabled
        })
    })}
    {@render toggleCard({
      header: "Start with Windows",
      description: "Time is measured only while the app runs, so without this some days stay empty",
      glyph: "PowerButton",
      automationId: "autostart",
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
      headerIcon="Robot"
      bind:isExpanded={() => isAiOpen, isOpen => (isAiOpen = isOpen)}
    >
      <ToggleSwitch
        automationId="ai-summaries"
        automationName={AI_HEADER}
        bind:isOn={() => props.view.isAiSummaryOn, setAiSummaries}
      />
      {#snippet items()}
        <StackPanel class="nested">
          <!-- One cell, so the old card slides out over the new one sliding in, with no empty frame between -->
          <Grid>
            {#key props.view.summarySource}
              <border in:fly={CHOICE_FLY} out:fly={CHOICE_FLY_OUT}>
                <SummarySourceCard act={props.act} {localName} source={props.view.summarySource} />
              </border>
            {/key}
          </Grid>
          {#if isLocalPicked}
            <border transition:slide={ROW_SLIDE}>
              <StackPanel>
                <Border class="divider" />
                <ModelCard act={props.act} model={props.view.model} />
              </StackPanel>
            </border>
          {/if}
        </StackPanel>
      {/snippet}
    </SettingsExpander>
  </StackPanel>

  <StackPanel class="group">
    <TextBlock class="quiet">
      Only which app was in front and when, unlocks, and when notifications came are kept, on this PC.
      Window titles, web addresses and the text of notifications are never read.
      Closing this window keeps measuring; quitting stops it.
    </TextBlock>
    <StackPanel class="quit">
      <Button
        automationId="quit"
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
  /* Rows inside an expander sit under its header's text, a thin line apart, as in Windows Settings */
  .nested {
    padding-left: 40px;
  }

  .divider {
    height: 1px;
    background-color: var(--card-stroke-color-default);
  }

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
