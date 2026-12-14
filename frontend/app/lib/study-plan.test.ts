import { describe, expect, it } from "vitest";
import { StudySessionStatus, type StudyPlanItem } from "@/app/services/motqin";
import { completedSessionHours, completedSessionMinutes } from "@/app/lib/study-plan";

const item = (statuses: number[]) =>
  ({
    studySessions: statuses.map((status) => ({ status, durationInMinutes: 30 })),
  }) as unknown as StudyPlanItem;

describe("completedSessionMinutes", () => {
  it("counts Completed and ManuallyCompleted sessions", () => {
    const items = [
      item([StudySessionStatus.Completed, StudySessionStatus.ManuallyCompleted]),
      item([StudySessionStatus.Missed, StudySessionStatus.Upcoming]),
    ];
    expect(completedSessionMinutes(items)).toBe(60);
    expect(completedSessionHours(items)).toBe(1);
  });

  it("is 0 with no finished sessions", () => {
    expect(completedSessionMinutes([item([StudySessionStatus.Missed])])).toBe(0);
  });
});
