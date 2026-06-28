import { describe, it, expect, vi, afterEach } from "vitest";
import { timeAgo } from "./timeAgo";

describe("timeAgo", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 'just now' for timestamps less than a minute old", () => {
    const now = new Date("2026-06-27T12:00:00Z");
    vi.useFakeTimers();
    vi.setSystemTime(now);
    expect(timeAgo(new Date(now.getTime() - 30_000).toISOString())).toBe("just now");
  });

  it("returns minutes for timestamps under an hour old", () => {
    const now = new Date("2026-06-27T12:00:00Z");
    vi.useFakeTimers();
    vi.setSystemTime(now);
    expect(timeAgo(new Date(now.getTime() - 5 * 60_000).toISOString())).toBe("5 min ago");
  });

  it("returns singular hour correctly", () => {
    const now = new Date("2026-06-27T12:00:00Z");
    vi.useFakeTimers();
    vi.setSystemTime(now);
    expect(timeAgo(new Date(now.getTime() - 60 * 60_000).toISOString())).toBe("1 hour ago");
  });

  it("returns plural hours correctly", () => {
    const now = new Date("2026-06-27T12:00:00Z");
    vi.useFakeTimers();
    vi.setSystemTime(now);
    expect(timeAgo(new Date(now.getTime() - 3 * 60 * 60_000).toISOString())).toBe("3 hours ago");
  });

  it("returns days for timestamps over 24 hours old", () => {
    const now = new Date("2026-06-27T12:00:00Z");
    vi.useFakeTimers();
    vi.setSystemTime(now);
    expect(timeAgo(new Date(now.getTime() - 2 * 24 * 60 * 60_000).toISOString())).toBe("2 days ago");
  });
});
