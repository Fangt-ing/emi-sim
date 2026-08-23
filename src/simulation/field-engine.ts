import type {
  EmiProject,
  SourceModel,
  Vec3,
  WireEndpoint,
  WireModel,
} from "../model";
import { isClosedWirePath } from "../wire-geometry";
import { samplePropagatedSource } from "./waveforms";

const EPSILON = 1e-8;

export interface PathSample {
  position: Vec3;
  tangent: Vec3;
  distance: number;
  fraction: number;
}

export interface PreparedWire {
  wire: WireModel;
  samples: PathSample[];
  totalLength: number;
}

export interface PreparedField {
  project: EmiProject;
  wires: PreparedWire[];
  sourcePaths: PreparedSourcePath[];
  sourcesByWire: Map<string, PreparedSourcePath[]>;
}

export interface PreparedSourcePath {
  source: SourceModel;
  wireId: string;
  endpoint: WireEndpoint;
  role: "driven" | "return";
}

export interface VectorContribution {
  sourceId: string;
  vector: Vec3;
  magnitude: number;
}

export interface VectorEvaluation {
  vector: Vec3;
  magnitude: number;
  cancellation: number;
  contributions: VectorContribution[];
}

export interface ElectricSample {
  position: Vec3;
  tangent: Vec3;
  vector: Vec3;
  magnitude: number;
  cancellation: number;
  contributions: VectorContribution[];
}

const add = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.x + b.x,
  y: a.y + b.y,
  z: a.z + b.z,
});

const subtract = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.x - b.x,
  y: a.y - b.y,
  z: a.z - b.z,
});

const scale = (value: Vec3, scalar: number): Vec3 => ({
  x: value.x * scalar,
  y: value.y * scalar,
  z: value.z * scalar,
});

const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

export const magnitude = (value: Vec3): number =>
  Math.hypot(value.x, value.y, value.z);

export const normalize = (value: Vec3): Vec3 => {
  const length = magnitude(value);
  return length <= EPSILON
    ? { x: 0, y: 0, z: 0 }
    : scale(value, 1 / length);
};

export const evenlySpacedFractions = (
  count: number,
  phase = 0.5,
): number[] => {
  const safeCount = Math.max(1, Math.floor(count));
  const safePhase = Math.max(0.01, Math.min(0.99, phase));
  return Array.from(
    { length: safeCount },
    (_, index) => (index + safePhase) / safeCount,
  );
};

export const fieldLineCount = (
  wireLength: number,
  linesPerUnit: number,
): number =>
  Math.max(
    1,
    Math.round(
      Math.max(0, wireLength) *
        Math.max(1, Math.min(100, Math.round(linesPerUnit))),
    ),
  );

export const magneticLoopRadius = (
  fieldMagnitude: number,
  wireRadius: number,
): number =>
  Math.max(0.01, wireRadius) +
  0.13 +
  Math.min(0.72, Math.log1p(Math.max(0, fieldMagnitude)) * 0.24);

const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

const catmullRom = (
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  t: number,
): Vec3 => {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      ((2 * p1.x) +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      ((2 * p1.y) +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    z:
      0.5 *
      ((2 * p1.z) +
        (-p0.z + p2.z) * t +
        (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
        (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
  };
};

const sampleControlPath = (
  wire: WireModel,
  subdivisionsPerSpan: number,
): Vec3[] => {
  if (wire.points.length < 2) return [...wire.points];
  const closed = isClosedWirePath(wire.points);
  const controlPoints = closed ? wire.points.slice(0, -1) : wire.points;
  const spanCount = closed
    ? controlPoints.length
    : controlPoints.length - 1;
  const positions: Vec3[] = [];

  for (let index = 0; index < spanCount; index += 1) {
    const lastIndex = controlPoints.length - 1;
    const p0 = closed
      ? controlPoints[(index - 1 + controlPoints.length) % controlPoints.length]
      : controlPoints[Math.max(0, index - 1)];
    const p1 = controlPoints[index];
    const p2 = closed
      ? controlPoints[(index + 1) % controlPoints.length]
      : controlPoints[index + 1];
    const p3 = closed
      ? controlPoints[(index + 2) % controlPoints.length]
      : controlPoints[Math.min(lastIndex, index + 2)];

    for (let step = 0; step < subdivisionsPerSpan; step += 1) {
      const t = step / subdivisionsPerSpan;
      positions.push(
        wire.pathType === "polyline"
          ? lerp(p1, p2, t)
          : catmullRom(p0, p1, p2, p3, t),
      );
    }
  }

  positions.push(closed ? controlPoints[0] : controlPoints.at(-1)!);
  return positions;
};

export const prepareWire = (
  wire: WireModel,
  subdivisionsPerSpan = 8,
): PreparedWire => {
  const positions = sampleControlPath(wire, subdivisionsPerSpan);
  let distance = 0;
  const distances = positions.map((position, index) => {
    if (index > 0) {
      distance += magnitude(subtract(position, positions[index - 1]));
    }
    return distance;
  });
  const totalLength = Math.max(distance, EPSILON);
  const closed = isClosedWirePath(positions);
  const samples = positions.map((position, index): PathSample => {
    const atClosure = closed && (index === 0 || index === positions.length - 1);
    const before = atClosure
      ? positions[positions.length - 2]
      : positions[Math.max(0, index - 1)];
    const after = atClosure
      ? positions[1]
      : positions[Math.min(positions.length - 1, index + 1)];
    return {
      position,
      tangent: normalize(subtract(after, before)),
      distance: distances[index],
      fraction: distances[index] / totalLength,
    };
  });

  return { wire, samples, totalLength };
};

export const prepareField = (project: EmiProject): PreparedField => {
  const sourcesByWire = new Map<string, PreparedSourcePath[]>();
  const sourcePaths: PreparedSourcePath[] = [];
  const wireById = new Map(project.wires.map((wire) => [wire.id, wire]));
  const addSourcePath = (path: PreparedSourcePath) => {
    sourcePaths.push(path);
    const paths = sourcesByWire.get(path.wireId) ?? [];
    paths.push(path);
    sourcesByWire.set(path.wireId, paths);
  };

  project.sources.forEach((source) => {
    const drivenWire = wireById.get(source.wireId);
    if (!drivenWire?.simulationEnabled) return;
    addSourcePath({
      source,
      wireId: source.wireId,
      endpoint: source.endpoint,
      role: "driven",
    });
    if (
      source.returnMode === "explicit" &&
      source.returnWireId &&
      source.returnWireId !== source.wireId &&
      wireById.get(source.returnWireId)?.simulationEnabled
    ) {
      addSourcePath({
        source,
        wireId: source.returnWireId,
        endpoint: source.returnEndpoint ?? "start",
        role: "return",
      });
    }
  });

  return {
    project,
    wires: project.wires.map((wire) => prepareWire(wire)),
    sourcePaths,
    sourcesByWire,
  };
};

const sumContributions = (
  contributions: VectorContribution[],
): VectorEvaluation => {
  const vector = contributions.reduce<Vec3>(
    (sum, contribution) => add(sum, contribution.vector),
    { x: 0, y: 0, z: 0 },
  );
  const totalMagnitude = contributions.reduce(
    (sum, contribution) => sum + contribution.magnitude,
    0,
  );
  const resultMagnitude = magnitude(vector);
  return {
    vector,
    magnitude: resultMagnitude,
    cancellation:
      totalMagnitude <= EPSILON
        ? 0
        : Math.max(0, Math.min(1, 1 - resultMagnitude / totalMagnitude)),
    contributions,
  };
};

export const evaluateElectricOnWire = (
  prepared: PreparedField,
  preparedWire: PreparedWire,
  sample: PathSample,
  time: number,
): ElectricSample => {
  const contributions = (prepared.sourcesByWire.get(preparedWire.wire.id) ?? [])
    .map((path): VectorContribution => {
      const distanceFromSource =
        path.endpoint === "start"
          ? sample.distance
          : preparedWire.totalLength - sample.distance;
      const sourceSample = samplePropagatedSource(
        path.source,
        time,
        distanceFromSource,
        prepared.project.timing.propagationSpeed,
      );
      const pathDirection = path.endpoint === "start" ? 1 : -1;
      const vector = scale(
        sample.tangent,
        sourceSample.signedConventionalLevel * pathDirection,
      );
      return {
        sourceId: path.source.id,
        vector,
        magnitude: magnitude(vector),
      };
    })
    .filter((contribution) => contribution.magnitude > EPSILON);
  const result = sumContributions(contributions);

  return {
    position: sample.position,
    tangent: sample.tangent,
    ...result,
  };
};

const evaluateSourceMagnetic = (
  prepared: PreparedField,
  path: PreparedSourcePath,
  point: Vec3,
  time: number,
): Vec3 => {
  const preparedWire = prepared.wires.find(
    (candidate) => candidate.wire.id === path.wireId,
  );
  if (!preparedWire) return { x: 0, y: 0, z: 0 };

  let field: Vec3 = { x: 0, y: 0, z: 0 };
  for (let index = 0; index < preparedWire.samples.length - 1; index += 1) {
    const start = preparedWire.samples[index];
    const end = preparedWire.samples[index + 1];
    const midpoint = lerp(start.position, end.position, 0.5);
    const midpointDistance = (start.distance + end.distance) / 2;
    const distanceFromSource =
      path.endpoint === "start"
        ? midpointDistance
        : preparedWire.totalLength - midpointDistance;
    const sourceSample = samplePropagatedSource(
      path.source,
      time,
      distanceFromSource,
      prepared.project.timing.propagationSpeed,
    );
    if (sourceSample.magnitude <= EPSILON) continue;

    const pathDirection = path.endpoint === "start" ? 1 : -1;
    const current =
      sourceSample.signedConventionalLevel * pathDirection;
    const dl = subtract(end.position, start.position);
    const displacement = subtract(point, midpoint);
    const distanceSquared =
      displacement.x * displacement.x +
      displacement.y * displacement.y +
      displacement.z * displacement.z;
    const softenedDistance =
      distanceSquared + preparedWire.wire.radius * preparedWire.wire.radius;
    const denominator = Math.pow(softenedDistance, 1.5);
    if (denominator <= EPSILON) continue;
    field = add(
      field,
      scale(cross(dl, displacement), current / denominator),
    );
  }
  return field;
};

export const evaluateMagneticAt = (
  prepared: PreparedField,
  point: Vec3,
  time: number,
  onlySourceId?: string,
): VectorEvaluation => {
  const contributions = prepared.sourcePaths
    .filter(
      (path) =>
        path.source.enabled &&
        (!onlySourceId || path.source.id === onlySourceId),
    )
    .map((path): VectorContribution => {
      const vector = evaluateSourceMagnetic(prepared, path, point, time);
      return {
        sourceId: path.source.id,
        vector,
        magnitude: magnitude(vector),
      };
    })
    .filter((contribution) => contribution.magnitude > EPSILON);
  return sumContributions(contributions);
};

const insideBounds = (point: Vec3): boolean =>
  Math.abs(point.x) <= 8 && Math.abs(point.y) <= 6 && Math.abs(point.z) <= 8;

const integrateDirection = (
  prepared: PreparedField,
  seed: Vec3,
  time: number,
  direction: number,
  stepSize: number,
  steps: number,
  onlySourceId?: string,
): Vec3[] => {
  const points: Vec3[] = [seed];
  let current = seed;
  for (let index = 0; index < steps; index += 1) {
    const first = evaluateMagneticAt(
      prepared,
      current,
      time,
      onlySourceId,
    );
    if (first.magnitude <= 1e-5) break;
    const midpoint = add(
      current,
      scale(normalize(first.vector), direction * stepSize * 0.5),
    );
    const second = evaluateMagneticAt(
      prepared,
      midpoint,
      time,
      onlySourceId,
    );
    if (second.magnitude <= 1e-5) break;
    const next = add(
      current,
      scale(normalize(second.vector), direction * stepSize),
    );
    if (!insideBounds(next)) break;
    points.push(next);
    current = next;
  }
  return points;
};

export const traceMagneticLine = (
  prepared: PreparedField,
  seed: Vec3,
  time: number,
  options?: {
    onlySourceId?: string;
    stepSize?: number;
    steps?: number;
  },
): Vec3[] => {
  const stepSize = options?.stepSize ?? 0.16;
  const steps = options?.steps ?? 34;
  const backward = integrateDirection(
    prepared,
    seed,
    time,
    -1,
    stepSize,
    steps,
    options?.onlySourceId,
  ).reverse();
  const forward = integrateDirection(
    prepared,
    seed,
    time,
    1,
    stepSize,
    steps,
    options?.onlySourceId,
  );
  return [...backward.slice(0, -1), ...forward];
};

export const vectorMath = {
  add,
  cross,
  lerp,
  normalize,
  scale,
  subtract,
};
