/** An automation id of one of many alike controls: its set's prefix and its own key, such as "limit-discord" */
export function automationIdOf({ prefix, key }: { prefix: string; key: string | number }) {
  return `${prefix}-${key}`;
}
