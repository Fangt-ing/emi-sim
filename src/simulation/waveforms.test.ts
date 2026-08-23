import { describe, expect, it } from "vitest";
import type { PulsePatternSource, SteadySource } from "../model";
import {
  patternDirectionalMean,
  samplePropagatedSource,
  sampleSource,
} from "./waveforms";

const steadyPush: SteadySource = {
  id: "s",
  name: "E1",
  wireId: "w",
  endpoint: "start",
  enabled: true,
  visible: true,
  returnMode: "remote",
  startTime: 0,
  mode: "steady",
  electronAction: "push",
  level: 2,
};

const pattern = (
  pushCount: number,
  pullCount: number,
): PulsePatternSource => ({
  id: "p",
  name: "E2",
  wireId: "w",
  endpoint: "start",
  enabled: true,
  visible: true,
  returnMode: "remote",
  startTime: 0,
  mode: "pulse-pattern",
  shape: "square",
  pushCount,
  pullCount,
  pushLevel: 1,
  pullLevel: 1,
  frequency: 1,
  phase: 0,
});

describe("source waveforms", () => {
  it("maps electron push opposite to conventional E/current direction", () => {
    expect(sampleSource(steadyPush, 1).signedConventionalLevel).toBe(-2);
  });

  it("delays a source state by path distance", () => {
    expect(samplePropagatedSource(steadyPush, 0.5, 1, 1).magnitude).toBe(0);
    expect(samplePropagatedSource(steadyPush, 1.5, 1, 1).magnitude).toBe(2);
  });

  it("gives a zero mean to an equal 1:1 pattern", () => {
    expect(patternDirectionalMean(pattern(1, 1))).toBe(0);
  });

  it("gives an equal-level 2:1 pattern a push bias", () => {
    expect(patternDirectionalMean(pattern(2, 1))).toBeCloseTo(-1 / 3);
  });
});
