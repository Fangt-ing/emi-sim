import { describe, expect, it } from "vitest";
import { createSeedProject } from "../seed";
import {
  hasUnitWireSegments,
  isClosedWirePath,
} from "../wire-geometry";
import { parseProject, serializeProject } from "./project-file";

describe("EMI-Sim project files", () => {
  it("starts with one excited wire and one bare closed sinusoidal wire", () => {
    const project = createSeedProject();
    expect(project.timing.time).toBe(0);
    expect(project.wires.map((wire) => wire.radius)).toEqual([0.01, 0.01]);
    expect(project.wires[0].points).toEqual([
      { x: -0.5, y: 0, z: 0 },
      { x: 0.5, y: 0, z: 0 },
    ]);
    expect(project.sources.map((source) => source.wireId)).toEqual(["wire-1"]);
    expect(project.wires[1].name).toBe("Wire 2");
    expect(project.wires[1].pathType).toBe("sinusoid");
    expect(project.wires[1].showControlPoints).toBe(true);
    expect(project.wires[1].points).toHaveLength(11);
    expect(isClosedWirePath(project.wires[1].points)).toBe(true);
    expect(project.wires.every((wire) => hasUnitWireSegments(wire.points))).toBe(
      true,
    );
    const sharedProperties = (wire: (typeof project.wires)[number]) => ({
      radius: wire.radius,
      color: wire.color,
      simulationEnabled: wire.simulationEnabled,
      visible: wire.visible,
      showControlPoints: wire.showControlPoints,
      showElectric: wire.showElectric,
      showMagnetic: wire.showMagnetic,
      showComponents: wire.showComponents,
      componentLinesPerUnit: wire.componentLinesPerUnit,
    });
    expect(sharedProperties(project.wires[1])).toEqual(
      sharedProperties(project.wires[0]),
    );
  });

  it("round-trips a project through human-readable JSON", () => {
    const project = createSeedProject();
    const encoded = serializeProject(project);
    expect(encoded).toContain('"format": "emi-sim"');
    expect(parseProject(encoded)).toEqual(project);
  });

  it("rejects unsupported input", () => {
    expect(() => parseProject('{"format":"other"}')).toThrow(
      "not a supported EMI-Sim project",
    );
  });

  it("migrates legacy shared density and per-wire visibility defaults", () => {
    const project = createSeedProject();
    const legacy = {
      ...project,
      wires: project.wires.map((wire) => ({
        ...wire,
        simulationEnabled: undefined,
        showElectric: undefined,
        showMagnetic: undefined,
        showComponents: undefined,
        componentLinesPerUnit: undefined,
      })),
      view: {
        ...project.view,
        componentLinesPerUnit: undefined,
        resultantLinesPerUnit: undefined,
        separateFieldPositions: undefined,
        lineDensity: 0.5,
      },
    };
    const parsed = parseProject(JSON.stringify(legacy));
    expect(parsed.wires[0].componentLinesPerUnit).toBe(10);
    expect(parsed.wires[0].simulationEnabled).toBe(true);
    expect(parsed.wires[0].showElectric).toBe(true);
    expect(parsed.wires[0].showMagnetic).toBe(true);
    expect(parsed.wires[0].showComponents).toBe(true);
    expect(parsed.view.componentLinesPerUnit).toBe(10);
    expect(parsed.view.resultantLinesPerUnit).toBe(10);
    expect(parsed.view.separateFieldPositions).toBe(true);
  });

  it("migrates source visual and remote-return defaults", () => {
    const legacy = JSON.parse(JSON.stringify(createSeedProject()));
    delete legacy.sources[0].visible;
    delete legacy.sources[0].returnMode;
    const parsed = parseProject(JSON.stringify(legacy));
    expect(parsed.sources[0].visible).toBe(true);
    expect(parsed.sources[0].returnMode).toBe("remote");
  });

  it("migrates projects without junction data", () => {
    const legacy = JSON.parse(JSON.stringify(createSeedProject()));
    delete legacy.junctions;
    expect(parseProject(JSON.stringify(legacy)).junctions).toEqual([]);
  });
});
