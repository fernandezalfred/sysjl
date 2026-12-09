import { describe, expect, it } from "vitest";
import { resolveGrainCosts } from "@/lib/grain-costs";

const LAST = { MAIZ_CASCARA: 30.62, MAIZ_PELADO: 26.25, HABA: null };

describe("resolveGrainCosts", () => {
  it("falls back to the last purchase cost when no price is set", () => {
    expect(resolveGrainCosts(null, LAST)).toEqual(LAST);
  });

  it("prefers the company's set price, field by field", () => {
    expect(resolveGrainCosts({ haba: 45, maizPelado: null }, LAST)).toEqual({
      MAIZ_CASCARA: 30.62,
      MAIZ_PELADO: 26.25,
      HABA: 45,
    });
  });

  it("keeps a price of 0", () => {
    expect(resolveGrainCosts({ maizCascara: 0 }, LAST).MAIZ_CASCARA).toBe(0);
  });
});
