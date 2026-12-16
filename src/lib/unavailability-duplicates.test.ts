import { describe, expect, it } from "vitest";
import { dropCoveredUnavailabilities } from "./unavailability-duplicates";

const off = (id: string, start: string, end: string, extra: Record<string, unknown> = {}) => ({ id, start, end, practitioner: "Peggy", unavailability: true, ...extra });

describe("absences en double (Peggy, samedi 19/12/2026)", () => {
  it("n'affiche qu'une absence pour deux OFF identiques et une OFF incluse", () => {
    const rows = [
      off("a", "2026-12-19T09:00:00+01:00", "2026-12-19T18:00:00+01:00"),
      off("b", "2026-12-19T09:00:00+01:00", "2026-12-19T18:00:00+01:00"),
      off("c", "2026-12-19T10:00:00+01:00", "2026-12-19T11:00:00+01:00"),
      { id: "horan", start: "2026-12-19T15:30:00+01:00", end: "2026-12-19T16:30:00+01:00", practitioner: "Peggy" },
    ];
    expect(dropCoveredUnavailabilities(rows).map((r) => r.id)).toEqual(["a", "horan"]);
  });
  it("garde les absences de praticiennes différentes et celles qui ne se recouvrent pas entièrement", () => {
    const rows = [
      off("p", "2026-12-23T09:00:00+01:00", "2026-12-23T13:00:00+01:00"),
      off("p2", "2026-12-23T12:00:00+01:00", "2026-12-23T18:00:00+01:00"),
      off("l", "2026-12-23T09:00:00+01:00", "2026-12-23T13:00:00+01:00", { practitioner: "Lucie" }),
    ];
    expect(dropCoveredUnavailabilities(rows).map((r) => r.id)).toEqual(["p", "p2", "l"]);
  });
});
