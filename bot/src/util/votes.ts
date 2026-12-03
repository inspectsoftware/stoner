export function votesNeeded(listeners: number, percent: number): number {
  return Math.max(1, Math.ceil((listeners * percent) / 100));
}
