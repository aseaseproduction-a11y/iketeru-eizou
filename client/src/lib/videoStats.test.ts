import { describe, expect, it } from "vitest";
import { formatPublishedDate, formatViewCount } from "./videoStats";

describe("videoStats formatters", () => {
  it("formats ISO and YYYY-MM-DD publishedAt dates to YYYY/MM/DD", () => {
    expect(formatPublishedDate("2026-10-07T02:00:08.000Z")).toBe("2026/10/07");
    expect(formatPublishedDate("2024-08-29")).toBe("2024/08/29");
    expect(formatPublishedDate("")).toBeNull();
    expect(formatPublishedDate(null)).toBeNull();
  });

  it("formats YouTube view counts into compact Japanese labels", () => {
    expect(formatViewCount(0)).toBe("0回");
    expect(formatViewCount(9876)).toBe("9,876回");
    expect(formatViewCount(12500)).toBe("1.3万回");
    expect(formatViewCount(100000)).toBe("10万回");
    expect(formatViewCount(1540000)).toBe("154万回");
    expect(formatViewCount(125000000)).toBe("1.3億回");
    expect(formatViewCount(null)).toBeNull();
  });
});
