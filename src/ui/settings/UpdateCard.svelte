<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { SettingsId } from "#src/ui/settings/automation-ids.ts";
  import Switch from "#src/ui/shared/Switch.svelte";
  import { UPDATE_STATUSES, UpdateStatus } from "#src/core/release/update-status.ts";
  import type { UpdateState } from "#src/core/release/update-status.ts";
  import { updateDescriptionOf } from "#src/ui/text/kinds/update-status-words.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act } from "#src/ui/view.ts";
  import { Button, ProgressBar, StackPanel, TextBlock } from "winui-svelte/components";
  import { SettingsCard } from "winui-svelte/settings";

  const HEADER = "Update automatically";

  interface Props {
    update: UpdateState;
    act: Act;
  }

  const props: Props = $props();
  const status = $derived(UPDATE_STATUSES[props.update.status]);
  const description = $derived(updateDescriptionOf(props.update));
  const isInstalled = $derived(props.update.status !== UpdateStatus.UNAVAILABLE);

  // The host quits once it has the request; the button stays off so it is pressed once
  let isRestarting = $state(false);
</script>

<SettingsCard {description} header={HEADER} headerIcon={Glyph.UPDATE} isAlignedWithExpanders>
  {#if isInstalled}
    <StackPanel class="controls">
      {#if status.isDownloading}
        <ProgressBar class="progress" automationName="Download" value={props.update.percent} />
        <TextBlock class="quiet percent tabular">{props.update.percent}%</TextBlock>
      {:else if status.canRestart}
        <Button
          class="accent"
          automationId={SettingsId.RESTART_TO_UPDATE}
          isEnabled={!isRestarting}
          onclick={() => {
            if (isRestarting) {
              return;
            }

            isRestarting = true;
            void props.act({ kind: ActionKind.RESTART_TO_UPDATE });
          }}
        >
          Restart to update
        </Button>
      {:else if props.update.isOn}
        <Button
          automationId={SettingsId.CHECK_FOR_UPDATE}
          isEnabled={status.canCheck}
          onclick={() => {
            if (!status.canCheck) {
              return;
            }

            void props.act({ kind: ActionKind.CHECK_FOR_UPDATE });
          }}
        >
          Check now
        </Button>
      {/if}
      <Switch
        automationId={SettingsId.AUTO_UPDATE}
        automationName={HEADER}
        isOn={props.update.isOn}
        onchange={isOn =>
          void props.act({
            kind: ActionKind.SET_AUTO_UPDATE,
            isOn
          })}
      />
    </StackPanel>
  {/if}
</SettingsCard>

<style>
  .controls {
    flex-direction: row;
    gap: 12px;
  }

  .progress {
    align-self: center;
    width: 160px;
  }

  .percent {
    align-self: center;
  }

  .accent {
    -winui-based-on: AccentButtonStyle;
  }
</style>
