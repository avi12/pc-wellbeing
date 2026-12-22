<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { SettingsId } from "#src/ui/settings/automation-ids.ts";
  import { sizeLabelOf } from "#src/core/ai-model/local-models.ts";
  import { isUpdateOffered, localModelOf, MODEL_STATUSES } from "#src/core/ai-model/model-status.ts";
  import type { ModelState } from "#src/core/ai-model/model-status.ts";
  import { installLabelOf, modelDescriptionOf } from "#src/ui/text/kinds/model-status-words.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act } from "#src/ui/view.ts";
  import { Button, ProgressBar, StackPanel, TextBlock } from "winui-svelte/components";
  import { SettingsCard } from "winui-svelte/settings";

  interface Props {
    model: ModelState;
    act: Act;
  }

  const props: Props = $props();
  const shown = $derived(localModelOf(props.model));
  const latestName = $derived(props.model.latest.name);
  const size = $derived(sizeLabelOf(props.model.latest.bytes));
  const isUpdate = $derived(isUpdateOffered(props.model));
  const hasFailed = $derived(props.model.message !== null);
  const isUpdateFailed = $derived(isUpdate && hasFailed);
  const status = $derived(MODEL_STATUSES[props.model.status]);
  const installLabel = $derived.by(() => {
    if (isUpdate) {
      return `Update to ${latestName}`;
    }

    return installLabelOf(props.model.status);
  });
  const description = $derived.by(() => {
    if (isUpdateFailed) {
      return `The update stopped: ${props.model.message}`;
    }

    if (isUpdate) {
      return `${latestName} is out. Downloads it once, ${size}, to take the place of ${shown.name}, which writes until then`;
    }

    return modelDescriptionOf({
      status: props.model.status,
      facts: {
        shown,
        latestName,
        size,
        message: props.model.message
      }
    });
  });
  const isReadyAsIs = $derived(status.canWrite && !isUpdate);
</script>

<SettingsCard {description} header={shown.name} headerIcon={Glyph.DOWNLOAD}>
  {#if isReadyAsIs}
    <TextBlock class="quiet">Ready</TextBlock>
  {:else if status.isDownloading}
    <StackPanel class="download">
      <ProgressBar class="progress" automationName="Download" value={props.model.percent} />
      <TextBlock class="quiet percent tabular">{props.model.percent}%</TextBlock>
      <Button automationId={SettingsId.CANCEL_MODEL} onclick={() => props.act({ kind: ActionKind.CANCEL_INSTALL })}>Stop</Button>
    </StackPanel>
  {:else}
    <Button automationId={SettingsId.INSTALL_MODEL} onclick={() => props.act({ kind: ActionKind.INSTALL_MODEL })}>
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
