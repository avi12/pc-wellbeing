<script lang="ts">
  import "./heat.css";
  import { Border } from "winui-svelte/components";

  interface Props {
    /** The cell's heat, from 0 (no use) to the number of levels in heat.css */
    level: number;
  }

  const props: Props = $props();
</script>

<!-- The accent drawn at a cell's heat, a level of heat.css; no heat draws nothing -->
{#if props.level === 1}
  <Border class="heat heat-1" />
{:else if props.level === 2}
  <Border class="heat heat-2" />
{:else if props.level === 3}
  <Border class="heat heat-3" />
{:else if props.level === 4}
  <Border class="heat heat-4" />
{:else if props.level === 5}
  <Border class="heat heat-5" />
{/if}

<style>
  .heat {
    border-radius: 4px;
    background-color: var(--accent-fill-color-default);
    transition: opacity 160ms;

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }
</style>
