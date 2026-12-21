<script lang="ts">
  import { sizeLabelOf } from "#src/core/local-models.ts";
  import { isUpdateOffered, localModelOf, ModelStatus } from "#src/core/model-status.ts";
  import type { ModelState } from "#src/core/model-status.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act } from "#src/ui/view.ts";
  import { Button, ProgressBar, StackPanel, TextBlock } from "winui-svelte/components";
  import { SettingsCard } from "winui-svelte/settings";

  interface Props {
    model: ModelState;
    /** Who writes the summary: with Copilot, the model on this PC only stands in for it */
    act: Act;
  }

  const props: Props = $props();
  const shown = $derived(localModelOf(props.model));
  const latestName = $derived(props.model.latest.name);
  const size = $derived(sizeLabelOf(props.model.latest.bytes));
  const isUpdate = $derived(isUpdateOffered(props.model));
  const hasFailed = $derived(props.model.message !== null);
  const isUpdateFailed = $derived(isUpdate && hasFailed);
  const installLabel = $derived.by(() => {
    if (isUpdate) {
      return `Update to ${latestName}`;
    }

    if (props.model.status === ModelStatus.FAILED) {
      return "Try again";
    }

    return "Download";
  });
  const description = $derived.by(() => {
    if (isUpdateFailed) {
      return `The update stopped: ${props.model.message}`;
    }

    if (isUpdate) {
      return `${latestName} is out. Downloads it once, ${size}, to take the place of ${shown.name}, which writes until then`;
    }

    switch (props.model.status) {
      case ModelStatus.READY:
        return `${shown.description}. Writes the summary on this PC, so nothing about your usage is sent anywhere`;
      case ModelStatus.FAILED:
        return `The download stopped: ${props.model.message}`;
      default:
        return `Downloads ${latestName} once, ${size}. It then runs on this PC, so your usage is sent nowhere`;
    }
  });
  const isReadyAsIs = $derived(props.model.status === ModelStatus.READY && !isUpdate);
</script>

<SettingsCard {description} header={shown.name} headerIcon="Download">
  {#if isReadyAsIs}
    <TextBlock class="quiet">Ready</TextBlock>
  {:else if props.model.status === ModelStatus.DOWNLOADING}
    <StackPanel class="download">
      <ProgressBar class="progress" automationName="Download" value={props.model.percent} />
      <TextBlock class="quiet percent tabular">{props.model.percent}%</TextBlock>
      <Button automationId="cancel-model" onclick={() => props.act({ kind: ActionKind.CANCEL_INSTALL })}>Stop</Button>
    </StackPanel>
  {:else}
    <Button automationId="install-model" onclick={() => props.act({ kind: ActionKind.INSTALL_MODEL })}>
      {installLabel}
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
</style>
