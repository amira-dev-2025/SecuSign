import { describe, expect, it } from "vitest";

function isQrWindowActive(launchedAtIso, nowMs) {
  if (!launchedAtIso) return false;
  const startMs = new Date(launchedAtIso).getTime();
  const fifteenMinMs = 15 * 60 * 1000;
  return nowMs >= startMs && nowMs < startMs + fifteenMinMs;
}

describe("Règles de fenêtre d'émargement (15 min)", () => {
  it("est actif juste après le lancement", () => {
    const launchedAt = "2026-12-16T08:00:00.000Z";
    const now = new Date("2026-12-16T08:05:00.000Z").getTime();
    expect(isQrWindowActive(launchedAt, now)).toBe(true);
  });

  it("expire une fois les 15 minutes écoulées", () => {
    const launchedAt = "2026-12-16T08:00:00.000Z";
    const now = new Date("2026-12-16T08:15:00.000Z").getTime();
    expect(isQrWindowActive(launchedAt, now)).toBe(false);
  });
});