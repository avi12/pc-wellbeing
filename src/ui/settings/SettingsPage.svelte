<script lang="ts">
  import { localModelOf } from "#src/core/model-status.ts";
  import { PRODUCT_NAME } from "#src/core/product.ts";
  import ModelCard from "#src/ui/settings/ModelCard.svelte";
  import SummarySourceCard from "#src/ui/settings/SummarySourceCard.svelte";
  import { Page, PAGE_DETAILS } from "#src/ui/shell/pages.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, ViewState } from "#src/ui/view.ts";
  import type { FluentGlyphName } from "winui-svelte/components";
  import { Button, StackPanel, TextBlock, ToggleSwitch } from "winui-svelte/components";
  import { SECTION_SLIDE } from "#src/ui/shared/motion.ts";
  import { slide } from "svelte/transition";
  import { SettingsCard } from "winui-svelte/settings";
  import { exitApplication } from "winui-svelte/window";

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
    {@render toggleCard({
      header: "AI summaries",
      description: "A few plain sentences about your week, written by the AI you pick. Off until you turn it on",
      glyph: "Robot",
      automationId: "ai-summaries",
      isOn: props.view.isAiSummaryOn,
      onchange: isOn =>
        void props.act({
          kind: ActionKind.SET_AI_SUMMARIES,
          isOn
        })
    })}
    {#if props.view.isAiSummaryOn}
      <border transition:slide={SECTION_SLIDE}>
        <StackPanel class="cards">
          <SummarySourceCard act={props.act} {localName} source={props.view.summarySource} />
          <ModelCard act={props.act} model={props.view.model} source={props.view.summarySource} />
        </StackPanel>
      </border>
    {/if}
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
  .groups {
    gap: 20px;
  }

  .group,
  .cards {
    gap: 4px;
  }

  .quit {
    flex-direction: row;
    margin-top: 8px;
  }
</style>
