import { ActivityType } from "discord.js";
import { describe, expect, it } from "vitest";
import { activityFor } from "../src/player/activity.js";

const song = { title: "Midnight City", author: "M83" };

describe("activityFor", () => {
  it("shows nothing when nothing plays", () => {
    expect(activityFor([])).toBeNull();
  });

  it("shows the title and artist of a single song", () => {
    expect(activityFor([song])).toEqual({ type: ActivityType.Listening, name: "Midnight City", state: "by M83" });
  });

  it("counts servers instead of naming songs when several play", () => {
    expect(activityFor([song, { title: "Other", author: "Someone" }])).toEqual({
      type: ActivityType.Listening,
      name: "music in 2 servers",
    });
  });

  it("keeps long titles and artists within Discord's limit", () => {
    const activity = activityFor([{ title: "a".repeat(200), author: "b".repeat(200) }]);
    expect(activity?.name).toHaveLength(128);
    expect(activity?.state).toHaveLength(128);
  });
});
