import { describe, expect, it } from "vitest";
import type { EmiProject } from "../model";
import { createSeedProject } from "../seed";
import {
  evenlySpacedFractions,
  evaluateElectricOnWire,
  evaluateMagneticAt,
  fieldLineCount,
  magneticLoopRadius,
  prepareField,
} from "./field-engine";

const opposingProject = (): EmiProject => {
  const project = createSeedProject();
  project.wires = [
    {
      id: "wire",
      name: "Straight",
      pathType: "polyline",
      radius: 0.08,
      color: "#fff",
      simulationEnabled: true,
      visible: true,
      showControlPoints: true,
      showElectric: true,
      showMagnetic: true,
      showComponents: true,
      componentLinesPerUnit: 10,
      points: [
        { x: -1, y: 0, z: 0 },
        { x: 1, y: 0, z: 0 },
      ],
    },
  ];
  project.sources = [
    {
      id: "a",
      name: "E1",
      wireId: "wire",
      endpoint: "start",
      enabled: true,
      visible: true,
      returnMode: "remote",
      startTime: 0,
      mode: "steady",
      electronAction: "pull",
      level: 1,
    },
    {
      id: "b",
      name: "E2",
      wireId: "wire",
      endpoint: "end",
      enabled: true,
      visible: true,
      returnMode: "remote",
      startTime: 0,
      mode: "steady",
      electronAction: "pull",
      level: 1,
    },
  ];
  project.timing.propagationSpeed = 10;
  return project;
};

describe("relational field engine", () => {
  it("places display loops at even arc-length fractions", () => {
    const fractions = evenlySpacedFractions(5);
    expect(fractions).toEqual([0.1, 0.3, 0.5, 0.7, 0.9]);
    expect(evenlySpacedFractions(2, 0.25)).toEqual([0.125, 0.625]);
    expect(evenlySpacedFractions(2, 0.75)).toEqual([0.375, 0.875]);
  });

  it("converts lines per unit to a wire-specific line count", () => {
    expect(fieldLineCount(2.5, 10)).toBe(25);
    expect(fieldLineCount(2.5, 0)).toBe(3);
    expect(fieldLineCount(2.5, 200)).toBe(250);
  });

  it("maps stronger magnetic fields to larger loop radii", () => {
    const weak = magneticLoopRadius(0.25, 0.08);
    const strong = magneticLoopRadius(2, 0.08);
    expect(strong).toBeGreaterThan(weak);
    expect(magneticLoopRadius(2, 0.12)).toBeGreaterThan(strong);
  });

  it("cancels equal opposing terminal contributions inside one wire", () => {
    const field = prepareField(opposingProject());
    const wire = field.wires[0];
    const middle = wire.samples[Math.floor(wire.samples.length / 2)];
    const electric = evaluateElectricOnWire(field, wire, middle, 2);
    expect(electric.magnitude).toBeLessThan(1e-8);
    expect(electric.cancellation).toBeCloseTo(1);
  });

  it("cancels the corresponding magnetic contributions", () => {
    const field = prepareField(opposingProject());
    const magnetic = evaluateMagneticAt(
      field,
      { x: 0, y: 0.7, z: 0 },
      2,
    );
    expect(magnetic.magnitude).toBeLessThan(1e-8);
    expect(magnetic.cancellation).toBeCloseTo(1);
  });

  it("keeps a visually hidden wire in the simulation", () => {
    const project = opposingProject();
    project.sources = [project.sources[0]];
    project.wires[0].visible = false;
    const prepared = prepareField(project);
    expect(prepared.wires).toHaveLength(1);
    expect(
      evaluateMagneticAt(prepared, { x: 0, y: 0.7, z: 0 }, 2).magnitude,
    ).toBeGreaterThan(0);
  });

  it("removes a simulation-disabled wire from field contribution", () => {
    const project = opposingProject();
    project.sources = [project.sources[0]];
    project.wires[0].simulationEnabled = false;
    const prepared = prepareField(project);
    expect(prepared.wires).toHaveLength(1);
    expect(
      evaluateMagneticAt(prepared, { x: 0, y: 0.7, z: 0 }, 2).magnitude,
    ).toBe(0);
  });

  it("adds an explicit return wire but no remote-return field", () => {
    const remoteProject = opposingProject();
    remoteProject.sources = [remoteProject.sources[0]];
    remoteProject.wires.push({
      ...remoteProject.wires[0],
      id: "return",
      name: "Return",
      points: [
        { x: -1, y: 1, z: 0 },
        { x: 1, y: 1, z: 0 },
      ],
    });
    const remote = prepareField(remoteProject);
    expect(remote.sourcePaths).toHaveLength(1);

    remoteProject.sources[0] = {
      ...remoteProject.sources[0],
      returnMode: "explicit",
      returnWireId: "return",
      returnEndpoint: "end",
    };
    const explicit = prepareField(remoteProject);
    expect(explicit.sourcePaths).toHaveLength(2);
    expect(explicit.sourcesByWire.get("return")?.[0].role).toBe("return");
  });
});
