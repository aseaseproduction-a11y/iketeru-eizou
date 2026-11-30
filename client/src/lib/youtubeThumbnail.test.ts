import { describe, expect, it } from "vitest";
import {
  extractYouTubeVideoId,
  getInitialThumbnailUrl,
  getNextYouTubeThumbnailFallback,
  getYouTubeThumbnailFallbacks,
  isYouTubePlaceholderDimensions,
} from "./youtubeThumbnail";

describe("youtubeThumbnail fallback helpers", () => {
  it("extracts valid 11-character YouTube IDs from videoId or thumbnail URL", () => {
    expect(extractYouTubeVideoId("_ve4M4UsJQo")).toBe("_ve4M4UsJQo");
    expect(
      extractYouTubeVideoId("custom-id", "https://i.ytimg.com/vi/_ve4M4UsJQo/maxresdefault.jpg"),
    ).toBe("_ve4M4UsJQo");
    expect(extractYouTubeVideoId("123456789", "https://i.vimeocdn.com/video/123.jpg")).toBeNull();
  });

  it("steps down maxresdefault -> sddefault -> hqdefault -> mqdefault -> 0 -> null for Honda The Cog", () => {
    const vid = "_ve4M4UsJQo";
    const fallbacks = getYouTubeThumbnailFallbacks(vid);
    expect(fallbacks).toEqual([
      `https://img.youtube.com/vi/${vid}/maxresdefault.jpg`,
      `https://img.youtube.com/vi/${vid}/sddefault.jpg`,
      `https://img.youtube.com/vi/${vid}/hqdefault.jpg`,
      `https://img.youtube.com/vi/${vid}/mqdefault.jpg`,
      `https://img.youtube.com/vi/${vid}/0.jpg`,
    ]);

    const step1 = getNextYouTubeThumbnailFallback(fallbacks[0], vid, "youtube");
    expect(step1).toBe(`https://img.youtube.com/vi/${vid}/sddefault.jpg`);

    const step2 = getNextYouTubeThumbnailFallback(step1, vid, "youtube");
    expect(step2).toBe(`https://img.youtube.com/vi/${vid}/hqdefault.jpg`);

    const step3 = getNextYouTubeThumbnailFallback(step2, vid, "youtube");
    expect(step3).toBe(`https://img.youtube.com/vi/${vid}/mqdefault.jpg`);

    const step4 = getNextYouTubeThumbnailFallback(step3, vid, "youtube");
    expect(step4).toBe(`https://img.youtube.com/vi/${vid}/0.jpg`);

    const step5 = getNextYouTubeThumbnailFallback(step4, vid, "youtube");
    expect(step5).toBeNull();
  });

  it("handles i.ytimg.com host and non-YouTube platforms safely", () => {
    expect(
      getNextYouTubeThumbnailFallback(
        "https://i.ytimg.com/vi/_ve4M4UsJQo/maxresdefault.jpg",
        "_ve4M4UsJQo",
        "youtube",
      ),
    ).toBe("https://img.youtube.com/vi/_ve4M4UsJQo/sddefault.jpg");

    expect(
      getNextYouTubeThumbnailFallback("https://i.vimeocdn.com/video/123.jpg", "123", "vimeo"),
    ).toBeNull();
  });

  it("detects YouTube 120x90 grey placeholder images on high-res variants without flagging default.jpg", () => {
    expect(
      isYouTubePlaceholderDimensions(120, 90, "https://img.youtube.com/vi/_ve4M4UsJQo/maxresdefault.jpg"),
    ).toBe(true);
    expect(
      isYouTubePlaceholderDimensions(120, 90, "https://img.youtube.com/vi/_ve4M4UsJQo/sddefault.jpg"),
    ).toBe(true);
    expect(
      isYouTubePlaceholderDimensions(480, 360, "https://img.youtube.com/vi/_ve4M4UsJQo/hqdefault.jpg"),
    ).toBe(false);
    expect(
      isYouTubePlaceholderDimensions(120, 90, "https://img.youtube.com/vi/_ve4M4UsJQo/default.jpg"),
    ).toBe(false);
    expect(
      isYouTubePlaceholderDimensions(120, 90, "https://i.vimeocdn.com/video/123.jpg"),
    ).toBe(false);
  });

  it("computes initial thumbnail URL when YouTube thumbnail field is empty", () => {
    expect(getInitialThumbnailUrl("youtube", "_ve4M4UsJQo", "")).toBe(
      "https://img.youtube.com/vi/_ve4M4UsJQo/maxresdefault.jpg",
    );
    expect(getInitialThumbnailUrl("vimeo", "123456", "")).toBe("");
  });
});
