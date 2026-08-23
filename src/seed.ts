import {
  DEFAULT_WIRE_RADIUS,
  type EmiProject,
  type Vec3,
} from "./model";
import { normalizeUnitWire } from "./wire-geometry";

const createClosedSinusoidalLoopPoints = (): Vec3[] => {
  const segmentCount = 10;
  const verticalStepScale = 0.28;
  const points: Vec3[] = [{ x: 0, y: 0, z: 0 }];

  for (let index = 0; index < segmentCount; index += 1) {
    const angle = (Math.PI * 2 * index) / segmentCount;
    const y = verticalStepScale * Math.cos(angle);
    const horizontal = Math.sqrt(1 - y ** 2);
    const heading = angle + Math.PI / 2;
    const previous = points[points.length - 1];
    points.push({
      x: previous.x + horizontal * Math.cos(heading),
      y: previous.y + y,
      z: previous.z + horizontal * Math.sin(heading),
    });
  }

  const uniquePoints = points.slice(0, -1);
  const centre = uniquePoints.reduce(
    (sum, point) => ({
      x: sum.x + point.x / segmentCount,
      y: sum.y + point.y / segmentCount,
      z: sum.z + point.z / segmentCount,
    }),
    { x: 0, y: 0, z: 0 },
  );
  const offset = { x: 0.35, y: -0.75, z: -1.35 };
  const translated = uniquePoints.map((point) => ({
    x: point.x - centre.x + offset.x,
    y: point.y - centre.y + offset.y,
    z: point.z - centre.z + offset.z,
  }));
  return [...translated, { ...translated[0] }];
};

export const createSeedProject = (): EmiProject => ({
  format: "emi-sim",
  version: 1,
  name: "Untitled field study",
  timing: {
    time: 0,
    propagationSpeed: 1,
    playbackRate: 1,
    timeWindow: 8,
  },
  wires: [
    {
      id: "wire-1",
      name: "Wire 1",
      pathType: "polyline",
      radius: DEFAULT_WIRE_RADIUS,
      color: "#f29b38",
      simulationEnabled: true,
      visible: true,
      showControlPoints: true,
      showElectric: true,
      showMagnetic: true,
      showComponents: true,
      componentLinesPerUnit: 10,
      points: normalizeUnitWire([
        { x: -0.5, y: 0, z: 0 },
        { x: 0.5, y: 0, z: 0 },
      ]),
    },
    {
      id: "wire-2",
      name: "Wire 2",
      pathType: "sinusoid",
      radius: DEFAULT_WIRE_RADIUS,
      color: "#f29b38",
      simulationEnabled: true,
      visible: true,
      showControlPoints: true,
      showElectric: true,
      showMagnetic: true,
      showComponents: true,
      componentLinesPerUnit: 10,
      points: createClosedSinusoidalLoopPoints(),
    },
  ],
  sources: [
    {
      id: "source-1",
      name: "E1",
      wireId: "wire-1",
      endpoint: "start",
      enabled: true,
      visible: true,
      returnMode: "remote",
      startTime: 0,
      mode: "pulse-pattern",
      shape: "sine-lobe",
      pushCount: 1,
      pullCount: 1,
      pushLevel: 1,
      pullLevel: 1,
      frequency: 0.34,
      phase: 0,
    },
  ],
  junctions: [],
  view: {
    showElectric: true,
    showMagnetic: true,
    showComponents: true,
    showResultant: true,
    showCancellation: true,
    componentOpacity: 0.5,
    componentLinesPerUnit: 10,
    resultantLinesPerUnit: 10,
    separateFieldPositions: true,
  },
});
