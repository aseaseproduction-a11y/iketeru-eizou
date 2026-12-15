import { useEffect, useMemo, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import type { Video } from "@/lib/types";

export interface YoutubeRealtimeStatItem {
  viewCount: number | null;
  publishedAt: string | null;
}

interface CachedEntry extends YoutubeRealtimeStatItem {
  fetchedAt: number;
}

const CLIENT_TTL_MS = 10 * 60 * 1000; // 10 minutes
const BATCH_SIZE = 50;
const clientCache = new Map<string, CachedEntry>();
const inflightIds = new Set<string>();
const listeners = new Set<() => void>();

let apiDisabled = false;

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function notifyAllListeners() {
  listeners.forEach((listener) => listener());
}

/**
 * Fetches realtime YouTube view counts (and fallback publishedAt) for the currently visible cards.
 * Uses a 10-minute client cache and batches requests in chunks of up to 50 IDs to keep quota usage minimal.
 * Immune to React StrictMode / re-render effect cleanups: whenever any batch resolves into clientCache,
 * all mounted subscribers re-render immediately.
 */
export function useYoutubeRealtimeStats(visibleVideos: Video[]): Record<string, YoutubeRealtimeStatItem> {
  const utils = trpc.useUtils();
  const utilsRef = useRef(utils);
  utilsRef.current = utils;

  const [version, setVersion] = useState(0);

  useEffect(() => {
    const onUpdate = () => setVersion((v) => v + 1);
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const visibleYtIds = useMemo(() => {
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const v of visibleVideos) {
      if (v.platform === "youtube" && YT_ID_RE.test(v.id) && !seen.has(v.id)) {
        seen.add(v.id);
        ids.push(v.id);
      }
    }
    return ids;
  }, [visibleVideos]);

  const idsKey = visibleYtIds.join(",");

  useEffect(() => {
    if (apiDisabled || visibleYtIds.length === 0) return;

    const now = Date.now();
    const missing = visibleYtIds.filter((id) => {
      if (inflightIds.has(id)) return false;
      const cached = clientCache.get(id);
      return !cached || now - cached.fetchedAt >= CLIENT_TTL_MS;
    });

    if (missing.length === 0) return;

    missing.forEach((id) => inflightIds.add(id));

    (async () => {
      for (let i = 0; i < missing.length; i += BATCH_SIZE) {
        const batch = missing.slice(i, i + BATCH_SIZE);
        try {
          const res = await utilsRef.current.videos.youtubeStats.fetch(
            { ids: batch },
            { staleTime: CLIENT_TTL_MS },
          );
          if (!res.configured) {
            apiDisabled = true;
            break;
          }
          const fetchedAt = Date.now();
          for (const id of batch) {
            const stat = res.stats[id];
            clientCache.set(id, {
              viewCount: stat?.viewCount ?? null,
              publishedAt: stat?.publishedAt ?? null,
              fetchedAt,
            });
          }
          notifyAllListeners();
        } catch {
          // Graceful fallback: keep UI smooth even if YouTube API request fails
        } finally {
          batch.forEach((id) => inflightIds.delete(id));
        }
      }
    })();
  }, [idsKey]);

  return useMemo(() => {
    void version;
    const out: Record<string, YoutubeRealtimeStatItem> = {};
    for (const id of visibleYtIds) {
      const cached = clientCache.get(id);
      if (cached) {
        out[id] = { viewCount: cached.viewCount, publishedAt: cached.publishedAt };
      }
    }
    return out;
  }, [idsKey, version]);
}
