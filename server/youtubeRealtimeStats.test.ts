import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearYoutubeRealtimeStatsCache, fetchYoutubeRealtimeStats } from "./youtubeRealtimeStats";

describe("fetchYoutubeRealtimeStats", () => {
  beforeEach(() => {
    clearYoutubeRealtimeStatsCache();
  });

  it("returns configured: false when API key is missing", async () => {
    const res = await fetchYoutubeRealtimeStats(["khwBi-fJ1Wo"], { apiKey: "" });
    expect(res).toEqual({ configured: false, stats: {} });
  });

  it("fetches realtime viewCount and publishedAt and caches results within TTL", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        items: [
          {
            id: "khwBi-fJ1Wo",
            statistics: { viewCount: "1234567" },
            snippet: { publishedAt: "2026-12-10T09:00:00Z" },
          },
        ],
      }),
    }) as unknown as typeof fetch;

    const first = await fetchYoutubeRealtimeStats(["khwBi-fJ1Wo", "invalid-id"], {
      apiKey: "test-key",
      fetchImpl: fetchMock,
      now: 1_000_000,
    });
    expect(first).toEqual({
      configured: true,
      stats: {
        "khwBi-fJ1Wo": { viewCount: 1234567, publishedAt: "2026-12-10T09:00:00Z" },
      },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Second call within 10m TTL should hit cache
    const second = await fetchYoutubeRealtimeStats(["khwBi-fJ1Wo"], {
      apiKey: "test-key",
      fetchImpl: fetchMock,
      now: 1_000_000 + 60_000,
    });
    expect(second.stats["khwBi-fJ1Wo"]?.viewCount).toBe(1234567);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("degrades gracefully on upstream HTTP failure", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 403 }) as unknown as typeof fetch;
    const res = await fetchYoutubeRealtimeStats(["khwBi-fJ1Wo"], {
      apiKey: "test-key",
      fetchImpl: fetchMock,
    });
    expect(res).toEqual({ configured: true, stats: {} });
  });
});
