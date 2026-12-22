/** Long enough for the window to draw what is built before more is */
const NEXT_STAGE_MS = 16;

/**
 * How many of a long list's items to build by now: the first few at once, then a few more each frame, so the list
 * shows without holding the window up. Once built they stay, whatever the list then holds
 */
export function createStagedCount({ total, stage }: { total(): number; stage: number }) {
  let count = $state(stage);

  $effect(() => {
    const isComplete = count >= total();
    if (isComplete) {
      return;
    }

    const timer = setTimeout(() => {
      count += stage;
    }, NEXT_STAGE_MS);
    return () => {
      clearTimeout(timer);
    };
  });

  return {
    get current() {
      return count;
    }
  };
}
