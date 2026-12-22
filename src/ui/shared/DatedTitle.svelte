<script lang="ts">
  import { AutomationHeadingLevel, LivePriority } from "winui-svelte/enums";
  import { liveRegion } from "winui-svelte/accessibility";
  import type { DatedWords } from "#src/ui/text/periods.ts";
  import { Canvas, Grid, InlineUIContainer, Line, Paragraph, RichTextBlock, Run, TextBlock } from "winui-svelte/components";

  // A card title whose last words, such as "yesterday", stand for a date: dots under them say there is more, and
  // hovering them, not the rest of the title, tells it
  interface Props {
    /** The whole title, ending in the dated words */
    title: string;
    dated: DatedWords;
  }

  /** Wider than any dated words, "the previous day" the longest of them, in a title */
  const LONGEST_WORDS = 400;

  const props: Props = $props();
  const start = $derived(props.title.slice(0, -props.dated.words.length));
</script>

<RichTextBlock
  class="card-title"
  {@attach liveRegion({ priority: LivePriority.POLITE })}
  automationHeadingLevel={AutomationHeadingLevel.Level2}
  automationHelpText={props.dated.date}
  automationName={props.title}
>
  <Paragraph>
    <!-- Side by side: a space between the tags would be one more space in the title -->
    <Run text={start} /><InlineUIContainer>
      <Grid class="dated" toolTip={props.dated.date}>
        <TextBlock class="card-title">{props.dated.words}</TextBlock>
        <Canvas class="dots">
          <Line class="dot-line" x2={LONGEST_WORDS} y1={1} y2={1} />
        </Canvas>
      </Grid>
    </InlineUIContainer>
  </Paragraph>
</RichTextBlock>

<style>
  /* An element in a line of text stands on the baseline: this lowers it until its own words share that baseline */
  .dated {
    grid-template-columns: auto;
    justify-self: start;
    margin-bottom: -5px;
    background-color: transparent;
    clip-path: inset(0);
    cursor: help;
  }

  /* A canvas asks for no width of its own, so the dots run as far as the words and are cut there */
  .dots {
    align-self: end;
    height: 2px;
  }

  .dot-line {
    stroke: var(--text-fill-color-secondary);
    stroke-dasharray: 2px 4px;
    stroke-width: 2px;
  }
</style>
