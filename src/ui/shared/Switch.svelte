<script lang="ts">
  import { ToggleSwitch } from "winui-svelte/components";

  // A switch whose truth lives in the host. It shows the user's flip at once and follows the host from
  // then on: binding straight to the host's value snapped it back for a frame until the host replied
  interface Props {
    automationId: string;
    automationName: string;
    isOn: boolean;
    onchange(isOn: boolean): void;
  }

  const props: Props = $props();
  let isShownOn = $derived(props.isOn);
</script>

<ToggleSwitch
  automationId={props.automationId}
  automationName={props.automationName}
  bind:isOn={() => isShownOn, isOn => {
    isShownOn = isOn;
    props.onchange(isOn);
  }}
/>
