<script lang="ts">
  import type { Snippet } from "svelte";
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { CalendarId } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
  import { Button, FontIcon, Grid, StackPanel, TextBlock } from "winui-svelte/components";

  interface Props {
    /** The title, which zooms out when it can */
    children: Snippet;
    /** The title in words, for screen readers */
    title: string;
    /** What the title zooms out to, or null when it cannot zoom out further */
    zoomLabel: string | null;
    previousLabel: string;
    nextLabel: string;
    canGoBack: boolean;
    canGoOn: boolean;
    onstep(count: number): void;
    onzoom(): void;
  }

  const props: Props = $props();
  const canZoom = $derived(props.zoomLabel !== null);
</script>

<Grid class="header">
  <Button
    automationId={CalendarId.PREVIOUS} automationName={props.previousLabel} isEnabled={props.canGoBack} onclick={() => {
      if (props.canGoBack) {
        props.onstep(-1);
      }
    }} toolTip={props.previousLabel}>
    <FontIcon class="step-icon" glyph={Glyph.STEP_BACK} />
  </Button>
  {#if canZoom}
    <Button class="title-button" automationHelpText={props.zoomLabel ?? ""} automationId={CalendarId.TITLE} automationName={props.title} onclick={props.onzoom} toolTip={props.zoomLabel ?? ""}>
      <StackPanel class="title-words">
        <TextBlock class="title">{@render props.children()}</TextBlock>
        <FontIcon class="zoom-icon" glyph={Glyph.ZOOM_OUT} />
      </StackPanel>
    </Button>
  {:else}
    <TextBlock class="title title-text" automationId={CalendarId.TITLE}>{@render props.children()}</TextBlock>
  {/if}
  <Button
    style:grid-column={3} automationId={CalendarId.NEXT} automationName={props.nextLabel} isEnabled={props.canGoOn} onclick={() => {
      if (props.canGoOn) {
        props.onstep(1);
      }
    }} toolTip={props.nextLabel}>
    <FontIcon class="step-icon" glyph={Glyph.STEP_ON} />
  </Button>
</Grid>

<style>
  .header {
    grid-template-columns: auto 1fr auto;
    column-gap: 8px;
  }

  .title-button,
  .title-text {
    grid-column: 2;
    align-self: center;
    justify-self: center;
  }

  .title-button {
    border-width: 0;
    background-color: transparent;
  }

  .title-words {
    flex-direction: row;
    gap: 8px;
  }

  .title {
    font-weight: 600;
    font-size: 16px;
  }

  .zoom-icon {
    align-self: center;
    font-size: 10px;
  }

  .step-icon {
    font-size: 12px;
  }
</style>
