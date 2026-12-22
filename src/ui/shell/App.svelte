<script lang="ts">
  import { fileURLToPath } from "node:url";

  import { ICON_FILE, PRODUCT_NAME } from "#src/core/release/product.ts";
  import { WINDOW_SIZE } from "#src/ui/shell/window-size.ts";
  import WellbeingView from "#src/ui/shell/WellbeingView.svelte";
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

  // The build copies the icon beside the window's bundle; the title bar and the taskbar show it
  $effect(() => {
    handle?.appWindow.setIcon(fileURLToPath(new URL(ICON_FILE, import.meta.url)));
  });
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
