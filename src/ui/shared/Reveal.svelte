<script lang="ts">
  import { REVEAL } from "#src/ui/shared/motion.ts";
  import { snapEasing, styleNumber } from "#src/ui/shared/snap-easing.ts";
  import type { Snippet } from "svelte";
  import { Tween } from "svelte/motion";
  import { Border, ScrollViewer, StackPanel } from "winui-svelte/components";
  import { mediaQuery } from "winui-svelte/window";

  const COLLAPSED_HEIGHT = 0;

  interface Props {
    isShown: boolean;
    /** Its place among rows revealed together, which staggers their entrances */
    index?: number;
    children: Snippet;
  }

  const props: Props = $props();
  let bodyHeight = $state(0);
  const isMotionReduced = mediaQuery("(prefers-reduced-motion: reduce)");
  const height = new Tween(COLLAPSED_HEIGHT, { easing: snapEasing });
  const fade = new Tween(0, { easing: snapEasing });
  const drop = new Tween<number>(REVEAL.offsetPixels, { easing: snapEasing });
  const isHidden = $derived(!props.isShown && height.current === COLLAPSED_HEIGHT);

  // The room opens and closes with a clipped height; the row inside fades in and drops into place
  $effect(() => {
    const duration = isMotionReduced.matches ? 0 : REVEAL.layoutMilliseconds;
    void height.set(props.isShown ? bodyHeight : COLLAPSED_HEIGHT, { duration });
  });

  $effect(() => {
    const isShowing = props.isShown;
    const isStill = isMotionReduced.matches;
    const delay = isStill ? 0 : (props.index ?? 0) * REVEAL.staggerMilliseconds;
    const duration = isStill ? 0 : REVEAL.milliseconds;
    const options = isShowing ? {
      delay,
      duration 
    } : { duration };
    void fade.set(isShowing ? 1 : 0, options);
    void drop.set(isShowing ? 0 : REVEAL.offsetPixels, options);
  });
</script>

<ScrollViewer style:height="{styleNumber(height.current)}px" style:display={isHidden ? "none" : undefined} class="clip">
  <StackPanel
    class="body"
    onsizechanged={sender => {
      bodyHeight = sender.actualHeight;
    }}
  >
    <Border style:opacity={styleNumber(fade.current)} style:translate="0px {styleNumber(drop.current)}px" class="row">
      {@render props.children()}
    </Border>
  </StackPanel>
</ScrollViewer>

<style>
  .clip {
    justify-self: stretch;
    overflow: hidden;
  }

  .body,
  .row {
    justify-self: stretch;
  }
</style>
