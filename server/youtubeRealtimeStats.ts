export interface YoutubeRealtimeStat {
  viewCount: number | null;
  publishedAt: string | null;
}

export interface YoutubeRealtimeStatsResponse {
  configured: boolean;
  stats: Record<string, YoutubeRealtimeStat>;
}

interface CacheEntry extends YoutubeRealtimeStat {
  fetchedAt: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 2_000;
const statsCache = new Map<string, CacheEntry>();

export function clearYoutubeRealtimeStatsCache() {
  statsCache.clear();
}

function pruneCacheIfNeeded() {
  if (statsCache.size <= MAX_CACHE_ENTRIES) return;
  const excess = statsCache.size - MAX_CACHE_ENTRIES;
  let removed = 0;
  for (const key of Array.from(statsCache.keys())) {
    statsCache.delete(key);
    removed++;
    if (removed >= excess) break;
  }
}

export async function fetchYoutubeRealtimeStats(
  rawIds: string[],
  options?: {
    apiKey?: string;
    fetchImpl?: typeof fetch;
    now?: number;
  }
): Promise<YoutubeRealtimeStatsResponse> {
  const apiKey = (options?.apiKey ?? process.env.YOUTUBE_API_KEY ?? "").trim();
  const uniqueIds = Array.from(new Set(rawIds.map((id) => id.trim()).filter((id) => /^[A-Za-z0-9_-]{11}$/.test(id)))).slice(0, 50);

  if (!apiKey) {
    return { configured: false, stats: {} };
  }
  if (uniqueIds.length === 0) {
    return { configured: true, stats: {} };
  }

  const now = options?.now ?? Date.now();
  const stats: Record<string, YoutubeRealtimeStat> = {};
  const missingIds: string[] = [];

  for (const id of uniqueIds) {
    const cached = statsCache.get(id);
    if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
      stats[id] = { viewCount: cached.viewCount, publishedAt: cached.publishedAt };
    } else {
      missingIds.push(id);
    }
  }

  if (missingIds.length === 0) {
    return { configured: true, stats };
  }

  const fetchImpl = options?.fetchImpl ?? fetch;
  try {
    const url =
      `https://www.googleapis.com/youtube/v3/videos` +
      `?part=statistics,snippet&fields=items(id,statistics/viewCount,snippet/publishedAt)` +
      `&id=${encodeURIComponent(missingIds.join(","))}` +
      `&key=${encodeURIComponent(apiKey)}`;

    const res = await fetchImpl(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6_000),
    });

    if (!res.ok) {
      return { configured: true, stats };
    }

    const payload = (await res.json()) as {
      items?: Array<{
        id?: string;
        statistics?: { viewCount?: string };
        snippet?: { publishedAt?: string };
      }>;
    };

    const returnedIds = new Set<string>();
    for (const item of payload.items ?? []) {
      const id = item.id?.trim();
      if (!id) continue;
      returnedIds.add(id);
      const rawViews = item.statistics?.viewCount;
      const parsedViews = rawViews !== undefined && rawViews !== null && rawViews !== "" ? Number(rawViews) : null;
      const viewCount = typeof parsedViews === "number" && Number.isFinite(parsedViews) && parsedViews >= 0 ? parsedViews : null;
      const publishedAt = item.snippet?.publishedAt?.trim() || null;

      const entry: CacheEntry = { viewCount, publishedAt, fetchedAt: now };
      statsCache.set(id, entry);
      stats[id] = { viewCount, publishedAt };
    }

    // Cache misses (e.g. private/deleted videos) briefly as null to avoid hammering the API
    for (const id of missingIds) {
      if (!returnedIds.has(id)) {
        statsCache.set(id, { viewCount: null, publishedAt: null, fetchedAt: now });
      }
    }

    pruneCacheIfNeeded();
  } catch {
    // Graceful degradation: never fail the video list if YouTube API is temporarily unreachable
  }

  return { configured: true, stats };
}
