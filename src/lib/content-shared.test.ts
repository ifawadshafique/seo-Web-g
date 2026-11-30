import { expect, it } from "vitest";
import { jobApplicationLabel } from "./content-shared";

it("shows time left until the exact deadline, then marks the job expired", () => {
  const now = new Date("2026-11-30T12:00:00Z");
  const openJob = { jobStatus: "OPEN" };

  expect(
    jobApplicationLabel({ ...openJob, closingDate: null }, now),
  ).toBeNull();
  expect(
    jobApplicationLabel(
      { ...openJob, closingDate: "2026-12-02T12:00:00Z" },
      now,
    ),
  ).toBe("2 days left to apply");
  expect(
    jobApplicationLabel(
      { ...openJob, closingDate: "2026-12-01T12:00:00Z" },
      now,
    ),
  ).toBe("1 day left to apply");
  expect(
    jobApplicationLabel(
      { ...openJob, closingDate: "2026-11-30T12:00:01Z" },
      now,
    ),
  ).toBe("Less than 1 day left to apply");
  expect(jobApplicationLabel({ ...openJob, closingDate: now }, now)).toBe(
    "Expired",
  );
  expect(
    jobApplicationLabel({ jobStatus: "FILLED", closingDate: now }, now),
  ).toBe("Filled");
});
