<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { ScreenTimeId } from "#src/ui/screen-time/automation-ids.ts";
  import { MODEL_STATUSES } from "#src/core/model-status.ts";
  import type { ModelState } from "#src/core/model-status.ts";
  import SummaryWords from "#src/ui/screen-time/week/SummaryWords.svelte";
  import IconText from "#src/ui/shared/IconText.svelte";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, WeeklyView } from "#src/ui/view.ts";
  import {
    Border,
    Button,
    StackPanel,
    TextBlock
  } from "winui-svelte/components";

  interface Props {
    weekly: WeeklyView;
    model: ModelState;
    act: Act;
    openSettings(): void;
  }

  const props: Props = $props();
  const weekly = $derived(props.weekly);
  const isModelReady = $derived(MODEL_STATUSES[props.model.status].canWrite);
  const hasSummary = $derived(weekly.summary !== null);
  const writeLabel = $derived.by(() => (hasSummary ? "Write it again" : "Write a summary"));
  const pill = $derived.by(() => {
    if (weekly.isCurrentWeek) {
      return "So far";
    }

    return hasSummary ? "AI summary" : "Weekly recap";
  });
  const isFinishedWeek = $derived(!weekly.isCurrentWeek && !weekly.isWriting);
</script>

<StackPanel class="panel" automationId={ScreenTimeId.SUMMARY}>
  <StackPanel class="pills">
    <Border class="pill"><TextBlock class="small strong pill-text">{pill}</TextBlock></Border>
  </StackPanel>

  <SummaryWords {weekly} />

  {#if isFinishedWeek}
    <StackPanel class="footer">
      {#if isModelReady}
        <Button automationId={ScreenTimeId.REWRITE} onclick={() => props.act({ kind: ActionKind.REWRITE_SUMMARY })}>
          <IconText glyph={Glyph.REWRITE}>{writeLabel}</IconText>
        </Button>
      {:else}
        <Button automationId={ScreenTimeId.GET_MODEL} onclick={props.openSettings}><IconText glyph={Glyph.DOWNLOAD}>Get AI summaries</IconText></Button>
      {/if}
      <TextBlock class="quiet small footer-note">
        {#if weekly.hasWriteFailed}
          The summary could not be written. Try again.
        {:else if hasSummary}
          Written on this PC. AI can make mistakes.
        {/if}
      </TextBlock>
    </StackPanel>
  {/if}
</StackPanel>

<style>
  .pills,
  .footer {
    flex-direction: row;
    gap: 8px;
  }

  .pill {
    padding: 4px 10px;
    border-radius: 12px;
    background-color: var(--accent-fill-color-default);
  }

  .pill-text {
    color: var(--text-on-accent-fill-color-primary);
  }

  .footer-note {
    align-self: center;
  }
</style>
