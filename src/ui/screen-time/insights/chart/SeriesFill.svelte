<script lang="ts">
  import { Border } from "winui-svelte/components";

  interface Props {
    /** Place in the palette; null for everything outside the top categories */
    series: number | null;
  }

  const props: Props = $props();
</script>

<!-- One branch a color: the theme's colors are resolved for classes the build can see, not for computed ones -->
{#if props.series === 0}
  <Border class="fill first" />
{:else if props.series === 1}
  <Border class="fill second" />
{:else if props.series === 2}
  <Border class="fill third" />
{:else}
  <Border class="fill rest" />
{/if}

<style>
  /* The chart's colors, told apart by color-blind readers in both themes */
  :root {
    --chart-first: #257de0;
    --chart-second: #f47230;
    --chart-third: #00b894;
    --chart-rest: #b4b4b4;
  }

  @media (prefers-color-scheme: dark) {
    :root {
      --chart-first: #338ced;
      --chart-second: #e76624;
      --chart-third: #00a888;
      --chart-rest: #6e6e6e;
    }
  }

  .fill {
    border-radius: 2px;
  }

  .first {
    background-color: var(--chart-first);
  }

  .second {
    background-color: var(--chart-second);
  }

  .third {
    background-color: var(--chart-third);
  }

  .rest {
    background-color: var(--chart-rest);
  }

  /* A contrast theme keeps only its own colors: the series take them, and the legend and each column's name still tell them apart */
  @media (forced-colors: active) {
    .first {
      background-color: var(--accent-fill-color-default);
    }

    .second {
      background-color: var(--text-fill-color-primary);
    }

    .third {
      background-color: var(--text-fill-color-secondary);
    }

    .rest {
      background-color: var(--text-fill-color-disabled);
    }
  }
</style>
