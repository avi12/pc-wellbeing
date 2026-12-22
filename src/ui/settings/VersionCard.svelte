<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { SettingsId } from "#src/ui/settings/automation-ids.ts";
  import IconText from "#src/ui/shared/IconText.svelte";
  import { PRODUCT_NAME } from "#src/core/release/product.ts";
  import { UPDATE_STATUSES, UpdateStatus } from "#src/core/release/update-status.ts";
  import type { UpdateState } from "#src/core/release/update-status.ts";
  import { updateDescriptionOf } from "#src/ui/text/kinds/update-status-words.ts";
  import { createSpin } from "#src/ui/shared/spin.svelte.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act } from "#src/ui/view.ts";
  import { Button, ProgressBar, StackPanel, TextBlock } from "winui-svelte/components";
  import { SettingsCard } from "winui-svelte/settings";

  interface Props {
    update: UpdateState;
    act: Act;
  }

  const CHECK_LABEL = "Check for updates";

  const props: Props = $props();
  const status = $derived(UPDATE_STATUSES[props.update.status]);
  const description = $derived(updateDescriptionOf(props.update));

  const spin = createSpin(() => props.update.status === UpdateStatus.CHECKING);

  // The host quits once it has the request; the button stays off so it is pressed once
  let isRestarting = $state(false);
</script>

<SettingsCard {description} header="{PRODUCT_NAME} {props.update.current}" headerIcon={Glyph.VERSION}>
  {#if status.isDownloading}
    <StackPanel class="download">
      <ProgressBar class="progress" automationName="Download" value={props.update.percent} />
      <TextBlock class="quiet percent tabular">{props.update.percent}%</TextBlock>
    </StackPanel>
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
  {:else}
    <!-- Stays enabled while it checks: a focused button that turns off hands the focus to whatever comes next -->
    <Button
      automationId={SettingsId.CHECK_FOR_UPDATE}
      automationName={CHECK_LABEL}
      onclick={() => {
        if (!status.canCheck) {
          return;
        }

        void props.act({ kind: ActionKind.CHECK_FOR_UPDATE });
      }}
    >
      <IconText glyph={Glyph.CHECK_FOR_UPDATE} isSpinning={spin.isSpinning}>{CHECK_LABEL}</IconText>
    </Button>
  {/if}
</SettingsCard>

<style>
  .download {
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
