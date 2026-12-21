<script lang="ts">
  import { localModelOf } from "#src/core/model-status.ts";
  import { PRODUCT_NAME } from "#src/core/product.ts";
  import ModelCard from "#src/ui/settings/ModelCard.svelte";
  import SummarySourceCard from "#src/ui/settings/SummarySourceCard.svelte";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, ViewState } from "#src/ui/view.ts";
  import { Button, StackPanel, TextBlock, ToggleSwitch } from "winui-svelte/components";
  import { SettingsCard } from "winui-svelte/settings";
  import { exitApplication } from "winui-svelte/window";

  interface Props {
    view: ViewState;
    act: Act;
  }

  const props: Props = $props();
  const localName = $derived(localModelOf(props.view.model).name);
</script>

<StackPanel class="groups">
  <TextBlock class="page-title">Settings</TextBlock>
  <StackPanel class="group">
    <SettingsCard
      description="A look back at your week, with a quiet notification when it is ready"
      header="Make a report every week"
      headerIcon="CalendarWeek"
    >
      <ToggleSwitch
        automationId="insights"
        automationName="Make a report every week"
        bind:isOn={() => props.view.weekly.isEnabled, isEnabled => props.act({
          kind: ActionKind.SET_INSIGHTS,
          isEnabled
        })}
      />
    </SettingsCard>
    <SettingsCard
      description="Time is measured only while the app runs, so without this some days stay empty"
      header="Start with Windows"
      headerIcon="PowerButton"
    >
      <ToggleSwitch
        automationId="autostart"
        automationName="Start with Windows"
        bind:isOn={() => props.view.isAutostartEnabled, isEnabled => props.act({
          kind: ActionKind.SET_AUTOSTART,
          isEnabled
        })}
      />
    </SettingsCard>
    <SettingsCard
      description="A few plain sentences about your week, written by the AI you pick. Off until you turn it on"
      header="AI summaries"
      headerIcon="Robot"
    >
      <ToggleSwitch
        automationId="ai-summaries"
        automationName="AI summaries"
        bind:isOn={() => props.view.isAiSummaryOn, isOn => props.act({
          kind: ActionKind.SET_AI_SUMMARIES,
          isOn
        })}
      />
    </SettingsCard>
    {#if props.view.isAiSummaryOn}
      <SummarySourceCard act={props.act} {localName} source={props.view.summarySource} />
      <ModelCard act={props.act} model={props.view.model} source={props.view.summarySource} />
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

  .group {
    gap: 4px;
  }

  .quit {
    flex-direction: row;
    margin-top: 8px;
  }
</style>
