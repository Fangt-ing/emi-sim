import type { Vec3 } from "./model";

const EPSILON = 1e-6;
export const WIRE_SEGMENT_LENGTH = 1;

const subtract = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.x - b.x,
  y: a.y - b.y,
  z: a.z - b.z,
});

const add = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.x + b.x,
  y: a.y + b.y,
  z: a.z + b.z,
});

const scale = (value: Vec3, factor: number): Vec3 => ({
  x: value.x * factor,
  y: value.y * factor,
  z: value.z * factor,
});

const dot = (a: Vec3, b: Vec3): number =>
  a.x * b.x + a.y * b.y + a.z * b.z;

const length = (value: Vec3): number =>
  Math.hypot(value.x, value.y, value.z);

const directionFrom = (
  start: Vec3,
  target: Vec3,
  fallback: Vec3 = { x: 1, y: 0, z: 0 },
): Vec3 => {
  const delta = subtract(target, start);
  const deltaLength = length(delta);
  if (deltaLength > EPSILON) {
    return {
      x: delta.x / deltaLength,
      y: delta.y / deltaLength,
      z: delta.z / deltaLength,
    };
  }

  const fallbackLength = length(fallback);
  if (fallbackLength > EPSILON) {
    return {
      x: fallback.x / fallbackLength,
      y: fallback.y / fallbackLength,
      z: fallback.z / fallbackLength,
    };
  }
  return { x: 1, y: 0, z: 0 };
};

const stepFrom = (start: Vec3, direction: Vec3): Vec3 => ({
  x: start.x + direction.x * WIRE_SEGMENT_LENGTH,
  y: start.y + direction.y * WIRE_SEGMENT_LENGTH,
  z: start.z + direction.z * WIRE_SEGMENT_LENGTH,
});

export const wireSegmentLength = (start: Vec3, end: Vec3): number =>
  length(subtract(end, start));

export const isClosedWirePath = (points: Vec3[]): boolean =>
  points.length > 2 &&
  wireSegmentLength(points[0], points[points.length - 1]) <= EPSILON;

export const moveWirePoint = (
  points: Vec3[],
  pointIndex: number,
  requestedPoint: Vec3,
): Vec3[] => {
  if (pointIndex < 0 || pointIndex >= points.length) {
    return points.map((point) => ({ ...point }));
  }

  const closed = isClosedWirePath(points);
  const logicalIndex =
    closed && pointIndex === points.length - 1 ? 0 : pointIndex;
  const previous =
    closed && logicalIndex === 0
      ? points[points.length - 2]
      : logicalIndex > 0
        ? points[logicalIndex - 1]
        : null;
  const next =
    closed && logicalIndex === 0
      ? points[1]
      : logicalIndex < points.length - 1
        ? points[logicalIndex + 1]
        : null;
  const original = points[logicalIndex];

  let snapped: Vec3;
  if (!previous || !next) {
    const neighbor = previous ?? next;
    if (!neighbor) return points.map((point) => ({ ...point }));
    snapped = stepFrom(
      neighbor,
      directionFrom(neighbor, requestedPoint, subtract(original, neighbor)),
    );
  } else {
    const centers = subtract(next, previous);
    const centerDistance = length(centers);
    if (centerDistance <= EPSILON) {
      snapped = stepFrom(
        previous,
        directionFrom(previous, requestedPoint, subtract(original, previous)),
      );
    } else if (centerDistance > 2 * WIRE_SEGMENT_LENGTH + EPSILON) {
      return normalizeUnitWire(
        points.map((point, index) =>
          index === logicalIndex ||
          (closed && index === points.length - 1)
            ? { ...requestedPoint }
            : { ...point },
        ),
      );
    } else {
      const axis = scale(centers, 1 / centerDistance);
      const midpoint = scale(add(previous, next), 0.5);
      const circleRadius = Math.sqrt(
        Math.max(
          0,
          WIRE_SEGMENT_LENGTH ** 2 - (centerDistance / 2) ** 2,
        ),
      );
      const requestedOffset = subtract(requestedPoint, midpoint);
      const requestedPerpendicular = subtract(
        requestedOffset,
        scale(axis, dot(requestedOffset, axis)),
      );
      const originalOffset = subtract(original, midpoint);
      const originalPerpendicular = subtract(
        originalOffset,
        scale(axis, dot(originalOffset, axis)),
      );
      let radial = directionFrom(
        { x: 0, y: 0, z: 0 },
        requestedPerpendicular,
        originalPerpendicular,
      );
      if (
        length(requestedPerpendicular) <= EPSILON &&
        length(originalPerpendicular) <= EPSILON
      ) {
        const basis =
          Math.abs(axis.x) < 0.8
            ? { x: 1, y: 0, z: 0 }
            : { x: 0, y: 1, z: 0 };
        radial = directionFrom(
          { x: 0, y: 0, z: 0 },
          subtract(basis, scale(axis, dot(basis, axis))),
        );
      }
      snapped = add(midpoint, scale(radial, circleRadius));
    }
  }

  return points.map((point, index) =>
    index === logicalIndex || (closed && index === points.length - 1)
      ? { ...snapped }
      : { ...point },
  );
};

export const translateWirePoints = (
  points: Vec3[],
  delta: Vec3,
): Vec3[] =>
  points.map((point) => ({
    x: point.x + delta.x,
    y: point.y + delta.y,
    z: point.z + delta.z,
  }));

export const wireCentroid = (points: Vec3[]): Vec3 => {
  if (points.length === 0) return { x: 0, y: 0, z: 0 };
  const centroidPoints = isClosedWirePath(points)
    ? points.slice(0, -1)
    : points;
  return centroidPoints.reduce(
    (sum, point) => ({
      x: sum.x + point.x / centroidPoints.length,
      y: sum.y + point.y / centroidPoints.length,
      z: sum.z + point.z / centroidPoints.length,
    }),
    { x: 0, y: 0, z: 0 },
  );
};

export const hasUnitWireSegments = (points: Vec3[]): boolean =>
  points.length < 2 ||
  points.every(
    (point, index) =>
      index === 0 ||
      Math.abs(wireSegmentLength(points[index - 1], point) - 1) <= EPSILON,
  );

export const normalizeUnitWire = (points: Vec3[]): Vec3[] => {
  if (points.length < 2) return points.map((point) => ({ ...point }));

  const normalized: Vec3[] = [{ ...points[0] }];
  for (let index = 1; index < points.length; index += 1) {
    const previous = normalized[normalized.length - 1];
    const originalDirection = subtract(points[index], points[index - 1]);
    normalized.push(
      stepFrom(
        previous,
        directionFrom(previous, points[index], originalDirection),
      ),
    );
  }
  return normalized;
};

export interface UnitPointUpdate {
  points: Vec3[];
  selectedIndex: number;
}

export const updateUnitWirePoint = (
  points: Vec3[],
  pointIndex: number,
  requestedPoint: Vec3,
): UnitPointUpdate => {
  if (points.length === 0 || pointIndex < 0 || pointIndex >= points.length) {
    return {
      points: points.map((point) => ({ ...point })),
      selectedIndex: Math.max(0, Math.min(pointIndex, points.length - 1)),
    };
  }

  if (pointIndex === 0) {
    return {
      points: normalizeUnitWire([
        requestedPoint,
        ...points.slice(1),
      ]),
      selectedIndex: 0,
    };
  }

  const nextPoints = points
    .slice(0, pointIndex)
    .map((point) => ({ ...point }));
  const previous = nextPoints[nextPoints.length - 1];
  const requestedDistance = wireSegmentLength(previous, requestedPoint);
  const segmentCount = Math.max(
    1,
    Math.ceil(requestedDistance - EPSILON),
  );
  const fallback = subtract(points[pointIndex], points[pointIndex - 1]);
  const direction = directionFrom(previous, requestedPoint, fallback);

  let anchor = previous;
  for (let segment = 0; segment < segmentCount; segment += 1) {
    anchor = stepFrom(anchor, direction);
    nextPoints.push(anchor);
  }
  const selectedIndex = nextPoints.length - 1;

  for (let index = pointIndex + 1; index < points.length; index += 1) {
    const originalDirection = subtract(points[index], points[index - 1]);
    anchor = stepFrom(
      anchor,
      directionFrom(anchor, points[index], originalDirection),
    );
    nextPoints.push(anchor);
  }

  return { points: nextPoints, selectedIndex };
};

export const appendUnitWirePoints = (
  points: Vec3[],
  requestedPoint: Vec3,
): UnitPointUpdate => {
  if (points.length === 0) {
    return { points: [{ ...requestedPoint }], selectedIndex: 0 };
  }

  const nextPoints = points.map((point) => ({ ...point }));
  const previous = nextPoints[nextPoints.length - 1];
  const requestedDistance = wireSegmentLength(previous, requestedPoint);
  const segmentCount = Math.max(
    1,
    Math.ceil(requestedDistance - EPSILON),
  );
  const direction = directionFrom(previous, requestedPoint);
  let anchor = previous;

  for (let segment = 0; segment < segmentCount; segment += 1) {
    anchor = stepFrom(anchor, direction);
    nextPoints.push(anchor);
  }

  return { points: nextPoints, selectedIndex: nextPoints.length - 1 };
};
