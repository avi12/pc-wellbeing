<script lang="ts">
  import { ScreenTimeId } from "#src/ui/screen-time/automation-ids.ts";
  import type { WeeklyView } from "#src/ui/view.ts";
  import { reportTimeLabel } from "#src/ui/text/dates.ts";
  import { ProgressRing, StackPanel, TextBlock } from "winui-svelte/components";

  interface Props {
    weekly: WeeklyView;
  }

  const props: Props = $props();
  const weekly = $derived(props.weekly);
  const isPastSummary = $derived(weekly.summary !== null && !weekly.isCurrentWeek);
</script>

{#if weekly.isWriting}
  <StackPanel class="writing">
    <ProgressRing class="ring" isActive />
    <TextBlock class="quiet">Writing your summary on this PC…</TextBlock>
  </StackPanel>
{:else if isPastSummary && weekly.summary}
  <StackPanel class="words">
    <TextBlock class="headline accent" automationId={ScreenTimeId.HEADLINE}>{weekly.summary.headline}</TextBlock>
    <TextBlock class="headline" automationId={ScreenTimeId.SUMMARY_TEXT}>{weekly.summary.text}</TextBlock>
  </StackPanel>
{:else if weekly.isCurrentWeek}
  <StackPanel class="words">
    <TextBlock class="headline">Your week is still being written</TextBlock>
    <TextBlock class="quiet">
      {#if weekly.isEnabled}
        The next report comes on {reportTimeLabel(weekly.nextReportTime)}
      {:else}
        Weekly reports are turned off. You can turn them on in the settings.
      {/if}
    </TextBlock>
  </StackPanel>
{:else}
  <TextBlock class="headline">A look back at your week</TextBlock>
{/if}

<style>
  .writing {
    flex-direction: row;
    gap: 8px;
  }

  .ring {
    width: 20px;
    height: 20px;
  }

  .words {
    gap: 4px;
  }

  .headline {
    font-weight: 600;
    font-size: 24px;
    text-wrap: wrap;
  }

  .accent {
    color: var(--accent-text-fill-color-primary);
  }
</style>
