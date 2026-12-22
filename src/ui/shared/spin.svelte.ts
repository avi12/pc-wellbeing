/** How long one turn of a spinning icon takes; `IconText`'s animation runs at the same pace */
const TURN_MS = 900;

/**
 * Whether an icon that spins while `isBusy` should spin now. It stops only at the end of a turn, so work that takes
 * a moment still shows, and the icon never jumps back
 */
export function createSpin(isBusy: () => boolean) {
  let isSpinning = $state(false);

  $effect(() => {
    if (!isBusy()) {
      return;
    }

    isSpinning = true;
    const startedAt = performance.now();
    return () => {
      const intoTurn = (performance.now() - startedAt) % TURN_MS;
      setTimeout(() => {
        isSpinning = isBusy();
      }, TURN_MS - intoTurn);
    };
  });

  return {
    get isSpinning() {
      return isSpinning;
    }
  };
}
