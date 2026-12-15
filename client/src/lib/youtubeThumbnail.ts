const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_THUMB_HOST_RE = /^https?:\/\/(?:img\.youtube\.com|i\.ytimg\.com)\/vi\/([A-Za-z0-9_-]{11})\/([^/?#]+)/i;

export const YOUTUBE_THUMBNAIL_VARIANTS = [
  "maxresdefault.jpg",
  "sddefault.jpg",
  "hqdefault.jpg",
  "mqdefault.jpg",
  "0.jpg",
] as const;

export function extractYouTubeVideoId(videoId?: string | null, thumbnailUrl?: string | null): string | null {
  const trimmedId = (videoId || "").trim();
  if (YOUTUBE_ID_RE.test(trimmedId)) {
    return trimmedId;
  }
  const match = (thumbnailUrl || "").trim().match(YOUTUBE_THUMB_HOST_RE);
  return match ? match[1] : null;
}

export function getYouTubeThumbnailFallbacks(videoId: string): string[] {
  return YOUTUBE_THUMBNAIL_VARIANTS.map((variant) => `https://img.youtube.com/vi/${videoId}/${variant}`);
}

export function getInitialThumbnailUrl(
  platform: string | undefined,
  videoId: string | undefined,
  thumbnail?: string | null,
): string {
  const trimmed = (thumbnail || "").trim();
  if (trimmed) return trimmed;
  if (platform === "youtube") {
    const ytId = extractYouTubeVideoId(videoId, trimmed);
    if (ytId) return getYouTubeThumbnailFallbacks(ytId)[0];
  }
  return "";
}

/**
 * YouTube returns a 120x90 grey placeholder JPEG (often with HTTP 404) when
 * maxresdefault.jpg or sddefault.jpg does not exist for older SD videos.
 */
export function isYouTubePlaceholderDimensions(
  naturalWidth: number,
  naturalHeight: number,
  src?: string | null,
): boolean {
  if (naturalWidth <= 0 || naturalHeight <= 0) return false;
  if (naturalWidth > 120 || naturalHeight > 90) return false;
  const match = (src || "").trim().match(YOUTUBE_THUMB_HOST_RE);
  if (!match) return false;
  const variant = match[2].toLowerCase();
  // default.jpg is legitimately 120x90; higher-res variants returning 120x90 are placeholders.
  return variant !== "default.jpg";
}

/**
 * Given the currently attempted thumbnail URL, returns the next YouTube fallback URL
 * in descending quality order, or null when no further fallbacks remain.
 */
export function getNextYouTubeThumbnailFallback(
  currentSrc: string | null | undefined,
  videoId?: string | null,
  platform?: string | null,
): string | null {
  const trimmedSrc = (currentSrc || "").trim();
  const isYouTube = platform === "youtube" || YOUTUBE_THUMB_HOST_RE.test(trimmedSrc);
  if (!isYouTube) return null;

  const ytId = extractYouTubeVideoId(videoId, trimmedSrc);
  if (!ytId) return null;

  const fallbacks = getYouTubeThumbnailFallbacks(ytId);
  const match = trimmedSrc.match(YOUTUBE_THUMB_HOST_RE);
  if (match) {
    const currentVariant = match[2].toLowerCase();
    const idx = YOUTUBE_THUMBNAIL_VARIANTS.findIndex((v) => v === currentVariant);
    if (idx >= 0) {
      return idx + 1 < fallbacks.length ? fallbacks[idx + 1] : null;
    }
    // Non-standard variant (e.g. hq1.jpg / custom) -> jump straight to hqdefault.jpg
    return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
  }

  // Custom / non-YouTube thumbnail URL failed on a YouTube video -> start fallback chain
  return fallbacks[0];
}
