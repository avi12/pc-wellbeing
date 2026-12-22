import { UpdateStatus } from "#src/core/release/update-status.ts";
import type { UpdateState } from "#src/core/release/update-status.ts";
import { reportTimeLabel } from "#src/ui/text/dates.ts";

/** "Next check Wednesday 05:50", or that there is none unless the user asks */
function nextCheckOf({ isOn, nextCheckAt }: UpdateState) {
  if (!isOn) {
    return ["It checks again only when you ask"];
  }

  return nextCheckAt === null ? [] : [`Next check ${reportTimeLabel(nextCheckAt)}`];
}

/** `news`, then when it checked last and checks next */
function withCheckTimes({ news, state }: { news: string; state: UpdateState }) {
  const { checkedAt } = state;
  const lastCheck = checkedAt === null ? [] : [`Last checked ${reportTimeLabel(checkedAt)}`];
  return [news, ...lastCheck, ...nextCheckOf(state)].join(". ");
}

/** What the card of the running version says in each status, under that version's name */
const UPDATE_STATUS_WORDS = {
  [UpdateStatus.OFF]: () => "It checks for new versions only when you ask",
  [UpdateStatus.CURRENT]: state =>
    withCheckTimes({
      news: "This is the latest version",
      state
    }),
  [UpdateStatus.CHECKING]: () => "Checking for a new version",
  [UpdateStatus.AVAILABLE]: state =>
    withCheckTimes({
      news: `${state.latest} is out. Only an installed copy updates itself`,
      state
    }),
  [UpdateStatus.DOWNLOADING]: ({ latest }) => `Downloading ${latest}`,
  [UpdateStatus.READY]: ({ latest }) =>
    `${latest} is ready. Restart to finish updating; your usage and settings stay as they are`,
  [UpdateStatus.FAILED]: state =>
    withCheckTimes({
      news: `The update stopped: ${state.message}`,
      state
    })
} as const satisfies Record<UpdateStatus, (state: UpdateState) => string>;

/** What the card of the running version says about `state` */
export function updateDescriptionOf(state: UpdateState) {
  return UPDATE_STATUS_WORDS[state.status](state);
}
