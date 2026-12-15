/**
 * Format video publishedAt date and YouTube viewCount for compact card display.
 */

export function formatPublishedDate(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Fast path for ISO / YYYY-MM-DD strings (e.g., "2026-10-07T02:00:08.000Z" or "2026-10-07")
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[1]}/${match[2]}/${match[3]}`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const y = parsed.getUTCFullYear();
  const m = String(parsed.getUTCMonth() + 1).padStart(2, "0");
  const d = String(parsed.getUTCDate()).padStart(2, "0");
  return `${y}/${m}/${d}`;
}

export function formatViewCount(raw?: number | null): string | null {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) return null;
  const count = Math.floor(raw);
  if (count >= 100_000_000) {
    const oku = count / 100_000_000;
    return `${oku >= 10 ? Math.floor(oku).toLocaleString("ja-JP") : oku.toFixed(1).replace(/\.0$/, "")}億回`;
  }
  if (count >= 10_000) {
    const man = count / 10_000;
    return `${man >= 100 ? Math.floor(man).toLocaleString("ja-JP") : man.toFixed(1).replace(/\.0$/, "")}万回`;
  }
  return `${count.toLocaleString("ja-JP")}回`;
}
