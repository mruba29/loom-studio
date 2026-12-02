import { describe, expect, it } from "vitest";
import { mergeVideoClips, reorderClips, type MergeClip } from "@/lib/video-merger";

describe("Video Merge Utility", () => {
  it("reorders clips accurately for drag-and-drop sequence management", () => {
    const clips: MergeClip[] = [
      { uid: "1", title: "Intro", src: "blob:1", durationSec: 10, sourceType: "cms" },
      { uid: "2", title: "Demo", src: "blob:2", durationSec: 20, sourceType: "local" },
      { uid: "3", title: "Outro", src: "blob:3", durationSec: 5, sourceType: "cms" },
    ];

    const reordered = reorderClips(clips, 0, 2);
    expect(reordered.map((c) => c.uid)).toEqual(["2", "3", "1"]);

    const unchanged = reorderClips(clips, -1, 2);
    expect(unchanged.map((c) => c.uid)).toEqual(["1", "2", "3"]);
  });

  it("rejects merging fewer than 2 clips with a clear validation error", async () => {
    await expect(
      mergeVideoClips({
        clips: [{ uid: "1", title: "Solo", src: "blob:1", durationSec: 10, sourceType: "cms" }],
      }),
    ).rejects.toThrow("Please select at least 2 videos to merge.");
  });
});
