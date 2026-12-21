import { defineMessaging } from "winui-svelte/messaging";
import { createStdioTransport, diff, MessageType } from "winui-svelte/state/host";
import type { StateProtocol, StdioStreams } from "winui-svelte/state/host";

import { z } from "#src/core/zod.ts";
import { actionSchema, VIEW_NAME } from "#src/ui/view.ts";
import type { Action, ViewState } from "#src/ui/view.ts";

const jsonSchema = z.json();

/** The host's end of the pipes to the window's process: the whole view first, then a patch per change; `handle` gets the window's actions */
export function createWindowLink({
  streams,
  view,
  handle,
  onError
}: {
  streams: StdioStreams;
  view: ViewState;
  handle(action: Action): void;
  onError(error: unknown): void;
}) {
  const messaging = defineMessaging<StateProtocol>({
    transport: createStdioTransport(streams),
    onError
  });
  let shown = jsonSchema.parse(view);
  messaging.onMessage(MessageType.action, message => {
    handle(actionSchema.parse(message.data));
  });
  messaging
    .sendMessage(MessageType.snapshot, {
      name: VIEW_NAME,
      value: shown
    })
    .catch(onError);

  return {
    publish(nextView: ViewState) {
      const next = jsonSchema.parse(nextView);
      messaging
        .sendMessage(MessageType.patch, {
          name: VIEW_NAME,
          ops: diff({
            previous: shown,
            next
          })
        })
        .catch(onError);
      shown = next;
    }
  };
}
