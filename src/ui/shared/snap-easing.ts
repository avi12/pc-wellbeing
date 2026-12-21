const BISECTION_STEPS = 24;
const CUBIC_FACTOR = 3;
const POINT_ONE_X = 0.16;
const POINT_ONE_Y = 1;
const POINT_TWO_X = 0.3;
const POINT_TWO_Y = 1;
const STYLE_DECIMALS = 3;

function bezierAxis({ time, firstPoint, secondPoint }: { time: number; firstPoint: number; secondPoint: number }) {
  const remaining = 1 - time;
  const firstTerm = CUBIC_FACTOR * remaining * remaining * time * firstPoint;
  const secondTerm = CUBIC_FACTOR * remaining * time * time * secondPoint;
  return firstTerm + secondTerm + time ** CUBIC_FACTOR;
}

/** A tween settles on values like 9.9e-7, and WinUI styles reject exponent notation */
export function styleNumber(value: number) {
  return Number(value.toFixed(STYLE_DECIMALS));
}

/** The house easing, cubic-bezier(0.16, 1, 0.3, 1), for tweens: fast out, a soft landing */
export function snapEasing(progress: number) {
  let low = 0;
  let high = 1;
  for (let step = 0; step < BISECTION_STEPS; step++) {
    const middle = (low + high) / 2;
    const isBeforeProgress =
      bezierAxis({
        time: middle,
        firstPoint: POINT_ONE_X,
        secondPoint: POINT_TWO_X
      }) < progress;
    if (isBeforeProgress) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return bezierAxis({
    time: (low + high) / 2,
    firstPoint: POINT_ONE_Y,
    secondPoint: POINT_TWO_Y
  });
}
