export function shuffled<T>(items: readonly T[], random = Math.random): T[] {
  const out = [...items];
  for (let n = out.length - 1; n > 0; n--) {
    const k = Math.floor(random() * (n + 1));
    [out[n], out[k]] = [out[k]!, out[n]!];
  }
  return out;
}
