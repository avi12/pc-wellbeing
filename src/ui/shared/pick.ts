/** The option a combo box was moved to, or undefined when it is the one already picked */
export function newPickAt<Option>({
  options,
  iPicked,
  current
}: {
  options: readonly Option[];
  iPicked: number;
  current: Option | undefined;
}) {
  const option = options[iPicked];
  const isNewPick = option !== undefined && option !== current;
  if (!isNewPick) {
    return undefined;
  }

  return option;
}
