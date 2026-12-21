/** "1 open", "3 opens" */
export function countLabel({ count, unit }: { count: number; unit: string }) {
  const isOne = count === 1;
  return `${count} ${unit}${isOne ? "" : "s"}`;
}
