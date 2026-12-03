export function formatMs(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function parseTime(input: string): number | null {
  const parts = input.trim().split(":");
  if (parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.reduce((acc, p) => acc * 60 + Number(p), 0) * 1000;
}

export function progressBar(position: number, duration: number, width = 16): string {
  const filled = duration > 0 ? Math.min(width - 1, Math.floor((position / duration) * width)) : 0;
  return "▬".repeat(filled) + "🔘" + "▬".repeat(width - 1 - filled);
}
