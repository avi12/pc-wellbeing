import { ModelStatus } from "#src/core/ai-model/model-status.ts";

/** What a model card's words are made from */
interface ModelFacts {
  /** The model on this PC, or the one a download brings */
  shown: {
    name: string;
    description: string;
  };
  latestName: string;
  size: string;
  message: string | null;
}

function downloadOnce({ latestName, size }: ModelFacts) {
  return `Downloads ${latestName} once, ${size}. It then runs on this PC, so your usage is sent nowhere`;
}

/** Each status's install button and description, when no update is on offer */
const MODEL_STATUS_WORDS = {
  [ModelStatus.MISSING]: {
    install: "Download",
    describe: downloadOnce
  },
  [ModelStatus.WAITING]: {
    install: "Download now",
    describe: facts => `Waits for a connection that is not metered. ${downloadOnce(facts)}`
  },
  [ModelStatus.DOWNLOADING]: {
    install: "Download",
    describe: downloadOnce
  },
  [ModelStatus.READY]: {
    install: "Download",
    describe: ({ shown }) =>
      `${shown.description}. Writes the summary on this PC, so nothing about your usage is sent anywhere`
  },
  [ModelStatus.FAILED]: {
    install: "Try again",
    describe: ({ message }) => `The download stopped: ${message}`
  }
} as const satisfies Record<
  ModelStatus,
  {
    install: string;
    describe(facts: ModelFacts): string;
  }
>;

/** "Download", "Download now" or "Try again": the install button in `status` */
export function installLabelOf(status: ModelStatus) {
  return MODEL_STATUS_WORDS[status].install;
}

/** What the model card says in `status` */
export function modelDescriptionOf({ status, facts }: { status: ModelStatus; facts: ModelFacts }) {
  return MODEL_STATUS_WORDS[status].describe(facts);
}
