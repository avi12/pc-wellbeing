import type { IsoTime } from "#src/core/duration.ts";
import { PRODUCT_NAME } from "#src/core/release/product.ts";
import { UpdateStatus } from "#src/core/release/update-status.ts";
import type { UpdateState } from "#src/core/release/update-status.ts";
import { reportTimeLabel } from "#src/ui/text/dates.ts";

/** "Last looked Monday 9:00 AM", or nothing before the first look */
function lastLooked(checkedAt: IsoTime | null) {
  const hasLooked = checkedAt !== null;
  return hasLooked ? `. Last looked ${reportTimeLabel(checkedAt)}` : "";
}

/** What the update card says in each status */
const UPDATE_STATUS_WORDS = {
  [UpdateStatus.UNAVAILABLE]: () => `Only an installed ${PRODUCT_NAME} updates itself`,
  [UpdateStatus.OFF]: () => "Turned off. New versions are not downloaded",
  [UpdateStatus.CURRENT]: ({ current, checkedAt }) =>
    `${PRODUCT_NAME} ${current} is the latest${lastLooked(checkedAt)}`,
  [UpdateStatus.CHECKING]: () => "Looking for a new version",
  [UpdateStatus.DOWNLOADING]: ({ latest }) => `Downloading ${PRODUCT_NAME} ${latest}`,
  [UpdateStatus.READY]: ({ latest }) =>
    `${PRODUCT_NAME} ${latest} is ready. Restart to finish updating; your usage and settings stay as they are`,
  [UpdateStatus.FAILED]: ({ message }) => `The update stopped: ${message}. It tries again in a while`
} as const satisfies Record<UpdateStatus, (state: UpdateState) => string>;

/** What the update card says about `state` */
export function updateDescriptionOf(state: UpdateState) {
  return UPDATE_STATUS_WORDS[state.status](state);
}
