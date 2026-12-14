import { describe, expect, it } from "vitest";
import { checkGoalSplit, goalToPlanItem, splitNotes } from "./ai-goals";
import type { Goal } from "@/app/types/goal.types";

const goal = (patch: Partial<Goal> = {}): Goal => ({
  id: "g1",
  title: "Claude test goal",
  source: "regular",
  goalCategoryId: null,
  notes: "",
  estimatedHours: 3,
  breakdownCount: 3,
  priority: "high",
  rolloverToNextWeek: false,
  ...patch,
});

describe("checkGoalSplit", () => {
  it("split 1 allows up to 12 hours", () => {
    expect(checkGoalSplit(720, 1, 90)).toBeNull();
    expect(checkGoalSplit(721, 1, 90)).toBe("moreDays");
    expect(checkGoalSplit(10, 1, 90)).toBeNull();
  });

  it("split N needs one session a day and at most 12 h a day", () => {
    expect(checkGoalSplit(179, 2, 90)).toBe("fewerDays");
    expect(checkGoalSplit(180, 2, 90)).toBeNull();
    expect(checkGoalSplit(1440, 2, 90)).toBeNull();
    expect(checkGoalSplit(1441, 2, 90)).toBe("moreDays");
  });

  it("a missing session length uses the server's 25 minutes", () => {
    expect(checkGoalSplit(74, 3, 0)).toBe("fewerDays");
    expect(checkGoalSplit(75, 3, 0)).toBeNull();
  });
});

describe("goalToPlanItem", () => {
  it("sends one item with splitDays, minutes and notes", () => {
    const item = goalToPlanItem(goal({ notes: " a \n\n b ", subjectId: 4, lessonId: 9 }));
    expect(item).toEqual({
      subjectId: 4,
      lessonId: 9,
      goalCategoryId: null,
      importance: "high",
      userNotes: ["a", "b"],
      countsInPerformance: true,
      title: "Claude test goal",
      durationInMinutes: 180,
      splitDays: 3,
    });
  });

  it("keeps splitDays in 1..7 and passes the performance switch", () => {
    expect(goalToPlanItem(goal({ breakdownCount: 0 })).splitDays).toBe(1);
    expect(goalToPlanItem(goal({ breakdownCount: 9 })).splitDays).toBe(7);
    expect(goalToPlanItem(goal({ countsInPerformance: false })).countsInPerformance).toBe(false);
  });

  it("splitNotes drops empty lines", () => {
    expect(splitNotes("x\n \ny")).toEqual(["x", "y"]);
  });
});
