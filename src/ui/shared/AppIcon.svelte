<script lang="ts">
  import type { AppView } from "#src/ui/view.ts";
  import { Border, Image, TextBlock } from "winui-svelte/components";

  type Props = Pick<AppView, "icon" | "name">;

  const props: Props = $props();
</script>

{#if props.icon}
  <Image class="icon" source={props.icon} />
{:else}
  <Border class="icon letter">
    <TextBlock class="initial">{props.name.charAt(0).toUpperCase()}</TextBlock>
  </Border>
{/if}

<style>
  .icon {
    align-self: center;
    width: 32px;
    height: 32px;
  }

  .letter {
    border-radius: 6px;
    background-color: var(--subtle-fill-color-secondary);
  }

  .initial {
    align-self: center;
    justify-self: center;
    font-weight: 600;
  }
</style>
