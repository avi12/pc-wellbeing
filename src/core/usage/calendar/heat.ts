/** The share of the longest cell each heat level reaches up to, from the faintest to the busiest; heat.css in the calendar draws each level at its share */
export const HEAT_STOPS = [0.3, 0.48, 0.65, 0.82, 1] as const;

/** Above this share a cell is dark enough that its words go on the accent's text colour */
const HIGH_HEAT_SHARE = 0.65;
/** The least a used cell shows, so a little use still reads as some */
const HEAT_FLOOR = 0.22;
/** Below one, the ramp lifts small amounts, so a calendar with one huge day is not all blank */
const HEAT_RAMP_POWER = 0.55;

/**
 * How hot a calendar cell is beside the longest one on screen: a level from 0 (no use) to the number of stops,
 * and whether it is high enough for its words to go on the accent
 */
export function heatOf({ amount, longest }: { amount: number; longest: number }) {
  const isUsed = amount > 0 && longest > 0;
  if (!isUsed) {
    return {
      level: 0,
      isHighHeat: false
    };
  }

  const share = Math.max(HEAT_FLOOR, (Math.min(amount, longest) / longest) ** HEAT_RAMP_POWER);
  const iStop = HEAT_STOPS.findIndex(stop => share <= stop);
  return {
    level: iStop + 1,
    isHighHeat: share > HIGH_HEAT_SHARE
  };
}
