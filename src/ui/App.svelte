<script lang="ts">
  import { PRODUCT_NAME } from "#src/core/product.ts";
  import { WINDOW_SIZE } from "#src/ui/window-size.ts";
  import WellbeingView from "#src/ui/WellbeingView.svelte";
  import { Window } from "winui-svelte/components";
  import type { WindowHandle } from "winui-svelte/components";
  import { Backdrop } from "winui-svelte/enums";
  import type { HostChannel } from "winui-svelte/state";
  import { exitApplication } from "winui-svelte/window";

  // The built window: its frame, and the view inside it. Under `bun run dev`
  // the dev server opens the frame itself (src/window/window-dev.ts)

  interface Props {
    channel: HostChannel;
  }

  const props: Props = $props();
  let handle: WindowHandle | undefined = $state();
</script>

<Window
  backdrop={Backdrop.acrylic}
  height={WINDOW_SIZE.height}
  onclosed={exitApplication}
  title={PRODUCT_NAME}
  width={WINDOW_SIZE.width}
  bind:handle
>
  <WellbeingView bringToFront={() => handle?.bringToFront()} channel={props.channel} />
</Window>
