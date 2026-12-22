/** How wide a chart's bars are drawn: an hour of a day, a narrow day of a month, or a wide month of a year; the widths live in the charts' styles */
export const BarSize = {
  HOUR: "hour",
  NARROW: "narrow",
  WIDE: "wide"
} as const;

export type BarSize = (typeof BarSize)[keyof typeof BarSize];

/** Each size labels every this many bars, from the first */
export const LABEL_EVERY = {
  [BarSize.HOUR]: 6,
  [BarSize.NARROW]: 5,
  [BarSize.WIDE]: 1
} as const satisfies Record<BarSize, number>;
