<script lang="ts">
  import { SummarySource } from "#src/core/insights/summary-source.ts";
  import { ModelStatus } from "#src/core/model-status.ts";
  import type { ModelState } from "#src/core/model-status.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act } from "#src/ui/view.ts";
  import { Button, ProgressBar, StackPanel, TextBlock } from "winui-svelte/components";
  import { SettingsCard } from "winui-svelte/settings";

  interface Props {
    model: ModelState;
    /** Who writes the summary: with Copilot, Gemma 4 only stands in for it */
    source: SummarySource;
    act: Act;
  }

  const props: Props = $props();
  const installLabel = $derived(props.model.status === ModelStatus.FAILED ? "Try again" : "Download");
  const isStandIn = $derived(props.source === SummarySource.COPILOT);
  const description = $derived.by(() => {
    switch (props.model.status) {
      case ModelStatus.READY:
        return isStandIn
          ? "Writes the summary when Copilot can't, on this PC"
          : "Writes the summary on this PC. Nothing about your usage is sent anywhere";
      case ModelStatus.FAILED:
        return `The download stopped: ${props.model.message}`;
      default:
        return isStandIn
          ? "Downloads Gemma 4 once, 3.4 GB, to write the summary on this PC when Copilot can't"
          : "Downloads Gemma 4 once, 3.4 GB. It then runs on this PC, so your usage is sent nowhere";
    }
  });
</script>

<SettingsCard {description} header="Gemma 4" headerIcon="Download">
  {#if props.model.status === ModelStatus.READY}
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
