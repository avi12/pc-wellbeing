<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import IconText from "#src/ui/shared/controls/IconText.svelte";
  import { Button } from "winui-svelte/components";

  interface Props {
    /** What the list is narrowed to, such as "07:00 – 08:00" or "Monday" */
    text: string;
    automationId: string;
    onclear(): void;
  }

  const props: Props = $props();
</script>

<!-- Shows the time a list is narrowed to; pressing it shows the whole span again -->
<Button class="tabular" automationId={props.automationId} automationName="Show all, not only {props.text}" onclick={props.onclear}>
  <IconText glyph={Glyph.CLEAR}>{props.text}</IconText>
</Button>
