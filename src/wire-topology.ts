import type {
  ControlPointRef,
  EmiProject,
  WireJunction,
} from "./model";
import { translateWirePoints } from "./wire-geometry";

export type TopologyResult =
  | {
      ok: true;
      project: EmiProject;
      selectedWireId: string;
      selectedPoint: number | null;
      message: string;
    }
  | {
      ok: false;
      message: string;
    };

const samePoint = (first: ControlPointRef, second: ControlPointRef): boolean =>
  first.wireId === second.wireId && first.pointIndex === second.pointIndex;

const pointExists = (
  project: EmiProject,
  reference: ControlPointRef,
): boolean => {
  const wire = project.wires.find(
    (candidate) => candidate.id === reference.wireId,
  );
  return Boolean(
    wire &&
      reference.pointIndex >= 0 &&
      reference.pointIndex < wire.points.length,
  );
};

export const junctionForPoint = (
  project: EmiProject,
  reference: ControlPointRef,
): WireJunction | undefined =>
  project.junctions.find((junction) =>
    junction.members.some((member) => samePoint(member, reference)),
  );

export const connectedWireIds = (
  project: EmiProject,
  initialWireId: string,
): Set<string> => {
  const connected = new Set([initialWireId]);
  let changed = true;

  while (changed) {
    changed = false;
    for (const junction of project.junctions) {
      if (!junction.members.some((member) => connected.has(member.wireId))) {
        continue;
      }
      for (const member of junction.members) {
        if (!connected.has(member.wireId)) {
          connected.add(member.wireId);
          changed = true;
        }
      }
    }
  }

  return connected;
};

export const joinControlPoints = (
  project: EmiProject,
  first: ControlPointRef,
  second: ControlPointRef,
  junctionId: string,
): TopologyResult => {
  if (samePoint(first, second)) {
    return { ok: false, message: "Select two different control points." };
  }
  if (first.wireId === second.wireId) {
    return {
      ok: false,
      message: "Join currently requires points on two different wires.",
    };
  }
  if (!pointExists(project, first) || !pointExists(project, second)) {
    return { ok: false, message: "One selected control point no longer exists." };
  }
  if (junctionForPoint(project, first) || junctionForPoint(project, second)) {
    return {
      ok: false,
      message: "Split an existing junction before joining that point again.",
    };
  }

  const firstWire = project.wires.find((wire) => wire.id === first.wireId)!;
  const secondWire = project.wires.find((wire) => wire.id === second.wireId)!;
  const movingWireIds = connectedWireIds(project, second.wireId);
  if (movingWireIds.has(first.wireId)) {
    return {
      ok: false,
      message: "These wires are already connected through another junction.",
    };
  }
  const firstPoint = firstWire.points[first.pointIndex];
  const secondPoint = secondWire.points[second.pointIndex];
  const delta = {
    x: firstPoint.x - secondPoint.x,
    y: firstPoint.y - secondPoint.y,
    z: firstPoint.z - secondPoint.z,
  };
  const junction: WireJunction = {
    id: junctionId,
    members: [{ ...first }, { ...second }],
  };

  return {
    ok: true,
    project: {
      ...project,
      wires: project.wires.map((wire) =>
        movingWireIds.has(wire.id)
          ? { ...wire, points: translateWirePoints(wire.points, delta) }
          : wire,
      ),
      junctions: [...project.junctions, junction],
    },
    selectedWireId: second.wireId,
    selectedPoint: second.pointIndex,
    message: "Two control points joined. Both wires remain separate.",
  };
};

export const splitControlPoint = (
  project: EmiProject,
  selection: ControlPointRef,
): TopologyResult => {
  const junction = junctionForPoint(project, selection);
  if (!junction) {
    return {
      ok: false,
      message: "The selected control point is not joined.",
    };
  }

  const members = junction.members.filter(
    (member) => !samePoint(member, selection),
  );
  return {
    ok: true,
    project: {
      ...project,
      junctions:
        members.length >= 2
          ? project.junctions.map((candidate) =>
              candidate.id === junction.id
                ? { ...candidate, members }
                : candidate,
            )
          : project.junctions.filter(
              (candidate) => candidate.id !== junction.id,
            ),
    },
    selectedWireId: selection.wireId,
    selectedPoint: selection.pointIndex,
    message: "Control point split from its junction; the wire was not divided.",
  };
};
