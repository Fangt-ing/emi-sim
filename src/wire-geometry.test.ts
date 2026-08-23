import { describe, expect, it } from "vitest";
import {
  appendUnitWirePoints,
  isClosedWirePath,
  moveWirePoint,
  normalizeUnitWire,
  translateWirePoints,
  wireCentroid,
  updateUnitWirePoint,
  wireSegmentLength,
} from "./wire-geometry";

const expectUnitSegments = (
  points: Array<{ x: number; y: number; z: number }>,
) => {
  for (let index = 1; index < points.length; index += 1) {
    expect(wireSegmentLength(points[index - 1], points[index])).toBeCloseTo(
      1,
      8,
    );
  }
};

describe("unit-length wire geometry", () => {
  it("snaps an existing wire into one-unit control-point spans", () => {
    const points = normalizeUnitWire([
      { x: 0, y: 0, z: 0 },
      { x: 1.4, y: 0.4, z: 0 },
      { x: 2.6, y: -0.2, z: 0.3 },
    ]);
    expectUnitSegments(points);
  });

  it("inserts complete one-unit spans when an endpoint exceeds one unit", () => {
    const result = updateUnitWirePoint(
      [
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 0, z: 0 },
      ],
      1,
      { x: 2.2, y: 0, z: 0 },
    );
    expect(result.points).toHaveLength(4);
    expect(result.selectedIndex).toBe(3);
    expect(result.points[3]).toEqual({ x: 3, y: 0, z: 0 });
    expectUnitSegments(result.points);
  });

  it("appends only complete one-unit spans", () => {
    const result = appendUnitWirePoints(
      [{ x: 0, y: 0, z: 0 }],
      { x: 0, y: 2.1, z: 0 },
    );
    expect(result.points).toHaveLength(4);
    expect(result.selectedIndex).toBe(3);
    expectUnitSegments(result.points);
  });

  it("recognizes a path whose last control point closes on the first", () => {
    expect(
      isClosedWirePath([
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 0, z: 0 },
        { x: 0, y: 0, z: 0 },
      ]),
    ).toBe(true);
  });

  it("snaps a moved endpoint to exactly one unit from its fixed neighbor", () => {
    const points = [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    ];
    const moved = moveWirePoint(points, 1, { x: 3, y: 4, z: 0 });
    expect(moved[0]).toEqual(points[0]);
    expectUnitSegments(moved);
  });

  it("constrains an interior point while keeping both neighbors fixed", () => {
    const points = [
      { x: 0, y: 0, z: 0 },
      { x: 0.5, y: Math.sqrt(0.75), z: 0 },
      { x: 1, y: 0, z: 0 },
    ];
    const moved = moveWirePoint(points, 1, { x: 0.5, y: 0, z: 2 });
    expect(moved[0]).toEqual(points[0]);
    expect(moved[2]).toEqual(points[2]);
    expectUnitSegments(moved);
    expect(moved[1].z).toBeGreaterThan(0);
  });

  it("moves both stored copies of a closed-loop joint at unit distance", () => {
    const moved = moveWirePoint(
      [
        { x: 0.5, y: Math.sqrt(0.75), z: 0 },
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 0, z: 0 },
        { x: 0.5, y: Math.sqrt(0.75), z: 0 },
      ],
      0,
      { x: 0.5, y: 0, z: 2 },
    );
    expect(moved[0]).toEqual(moved[3]);
    expectUnitSegments(moved);
  });

  it("does not alter points outside the selected point's adjacent spans", () => {
    const points = [
      { x: 0, y: 0, z: 0 },
      { x: 0.5, y: Math.sqrt(0.75), z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 1.5, y: Math.sqrt(0.75), z: 0 },
    ];
    const moved = moveWirePoint(points, 1, { x: 0.5, y: 0, z: 2 });
    expect(moved).toEqual([
      points[0],
      moved[1],
      points[2],
      points[3],
    ]);
  });

  it("translates every point by the same spatial delta", () => {
    expect(
      translateWirePoints(
        [
          { x: 0, y: 1, z: 2 },
          { x: 1, y: 2, z: 3 },
        ],
        { x: 2, y: -1, z: 0.5 },
      ),
    ).toEqual([
      { x: 2, y: 0, z: 2.5 },
      { x: 3, y: 1, z: 3.5 },
    ]);
  });

  it("calculates a closed loop centre without counting its duplicate endpoint", () => {
    expect(
      wireCentroid([
        { x: 0, y: 0, z: 0 },
        { x: 2, y: 0, z: 0 },
        { x: 0, y: 0, z: 0 },
      ]),
    ).toEqual({ x: 1, y: 0, z: 0 });
  });
});
