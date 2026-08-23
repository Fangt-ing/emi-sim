import { describe, expect, it } from "vitest";
import type { EmiProject, SourceModel, WireModel } from "./model";
import { createSeedProject } from "./seed";
import {
  connectedWireIds,
  joinControlPoints,
  splitControlPoint,
} from "./wire-topology";

const openWire = (
  id: string,
  name: string,
  points: WireModel["points"],
): WireModel => ({
  ...createSeedProject().wires[0],
  id,
  name,
  points,
});

const projectWith = (
  wires: WireModel[],
  sources: SourceModel[] = [],
): EmiProject => ({
  ...createSeedProject(),
  wires,
  sources,
});

describe("wire topology", () => {
  it("joins two control points without merging either wire", () => {
    const first = openWire("wire-a", "Wire A", [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    ]);
    const second = openWire("wire-b", "Wire B", [
      { x: 8, y: 2, z: 0 },
      { x: 9, y: 2, z: 0 },
    ]);
    const result = joinControlPoints(
      projectWith([first, second]),
      { wireId: first.id, pointIndex: 1 },
      { wireId: second.id, pointIndex: 0 },
      "junction-1",
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.project.wires).toHaveLength(2);
    expect(result.project.wires[0].points).toEqual([
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    ]);
    expect(result.project.wires[1].points).toEqual([
      { x: 1, y: 0, z: 0 },
      { x: 2, y: 0, z: 0 },
    ]);
    expect(result.project.junctions).toEqual([
      {
        id: "junction-1",
        members: [
          { wireId: "wire-a", pointIndex: 1 },
          { wireId: "wire-b", pointIndex: 0 },
        ],
      },
    ]);
  });

  it("splits only the selected junction point and leaves wires intact", () => {
    const first = openWire("wire-a", "Wire A", [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    ]);
    const second = openWire("wire-b", "Wire B", [
      { x: 1, y: 0, z: 0 },
      { x: 2, y: 0, z: 0 },
    ]);
    const project = {
      ...projectWith([first, second]),
      junctions: [{
        id: "junction-1",
        members: [
          { wireId: first.id, pointIndex: 1 },
          { wireId: second.id, pointIndex: 0 },
        ],
      }],
    };
    const result = splitControlPoint(project, {
      wireId: second.id,
      pointIndex: 0,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.project.wires).toEqual(project.wires);
    expect(result.project.junctions).toEqual([]);
  });

  it("rejects points on the same wire and points already in a junction", () => {
    const first = openWire("wire-a", "Wire A", [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    ]);
    const second = openWire("wire-b", "Wire B", [
      { x: 2, y: 0, z: 0 },
      { x: 3, y: 0, z: 0 },
    ]);
    expect(joinControlPoints(
      projectWith([first, second]),
      { wireId: first.id, pointIndex: 0 },
      { wireId: first.id, pointIndex: 1 },
      "junction-1",
    )).toEqual({
      ok: false,
      message: "Join currently requires points on two different wires.",
    });

    const joined = {
      ...projectWith([first, second]),
      junctions: [{
        id: "junction-existing",
        members: [
          { wireId: first.id, pointIndex: 1 },
          { wireId: second.id, pointIndex: 0 },
        ],
      }],
    };
    expect(joinControlPoints(
      joined,
      { wireId: first.id, pointIndex: 1 },
      { wireId: second.id, pointIndex: 1 },
      "junction-2",
    )).toEqual({
      ok: false,
      message: "Split an existing junction before joining that point again.",
    });
  });

  it("finds every wire connected through junctions", () => {
    const project = {
      ...projectWith([
        openWire("wire-a", "Wire A", [{ x: 0, y: 0, z: 0 }]),
        openWire("wire-b", "Wire B", [{ x: 0, y: 0, z: 0 }]),
        openWire("wire-c", "Wire C", [{ x: 0, y: 0, z: 0 }]),
      ]),
      junctions: [
        {
          id: "junction-1",
          members: [
            { wireId: "wire-a", pointIndex: 0 },
            { wireId: "wire-b", pointIndex: 0 },
          ],
        },
        {
          id: "junction-2",
          members: [
            { wireId: "wire-b", pointIndex: 0 },
            { wireId: "wire-c", pointIndex: 0 },
          ],
        },
      ],
    };
    expect([...connectedWireIds(project, "wire-a")].sort()).toEqual([
      "wire-a",
      "wire-b",
      "wire-c",
    ]);
  });
});
