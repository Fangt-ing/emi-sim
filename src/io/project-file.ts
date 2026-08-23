import type {
  ControlPointRef,
  EmiProject,
  WireJunction,
} from "../model";
import {
  hasUnitWireSegments,
  normalizeUnitWire,
} from "../wire-geometry";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const clampLineDensity = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(1, Math.min(100, Math.round(value)))
    : fallback;

export const isEmiProject = (value: unknown): value is EmiProject => {
  if (!isRecord(value)) return false;
  return (
    value.format === "emi-sim" &&
    value.version === 1 &&
    typeof value.name === "string" &&
    isRecord(value.timing) &&
    Array.isArray(value.wires) &&
    Array.isArray(value.sources) &&
    isRecord(value.view)
  );
};

export const parseProject = (text: string): EmiProject => {
  const value: unknown = JSON.parse(text);
  if (!isEmiProject(value)) {
    throw new Error("This file is not a supported EMI-Sim project.");
  }
  const view = value.view as unknown as Record<string, unknown>;
  const legacyDensity =
    typeof view.lineDensity === "number"
      ? Math.max(1, Math.min(100, Math.round(1 + view.lineDensity * 18)))
      : 10;
  const wires = value.wires.map((wire) => ({
    ...wire,
    simulationEnabled: wire.simulationEnabled !== false,
    showElectric: wire.showElectric !== false,
    showMagnetic: wire.showMagnetic !== false,
    showComponents: wire.showComponents !== false,
    componentLinesPerUnit: clampLineDensity(
      wire.componentLinesPerUnit,
      clampLineDensity(view.componentLinesPerUnit, legacyDensity),
    ),
    points: hasUnitWireSegments(wire.points)
      ? wire.points
      : normalizeUnitWire(wire.points),
  }));
  const wireIds = new Set(wires.map((wire) => wire.id));
  const sources = value.sources.map((source) => {
    const explicitReturnIsValid =
      source.returnMode === "explicit" &&
      typeof source.returnWireId === "string" &&
      wireIds.has(source.returnWireId) &&
      source.returnWireId !== source.wireId;
    return explicitReturnIsValid
      ? {
          ...source,
          visible: source.visible !== false,
          returnMode: "explicit" as const,
          returnEndpoint:
            source.returnEndpoint === "end"
              ? "end" as const
              : "start" as const,
        }
      : {
          ...source,
          visible: source.visible !== false,
          returnMode: "remote" as const,
          returnWireId: undefined,
          returnEndpoint: undefined,
        };
  });
  const wirePointCounts = new Map(
    wires.map((wire) => [wire.id, wire.points.length]),
  );
  const rawJunctions = (value as unknown as Record<string, unknown>).junctions;
  const junctions: WireJunction[] = Array.isArray(rawJunctions)
    ? rawJunctions.flatMap((candidate, junctionIndex) => {
        if (!isRecord(candidate) || !Array.isArray(candidate.members)) return [];
        const members = candidate.members.flatMap(
          (member): ControlPointRef[] => {
            if (
              !isRecord(member) ||
              typeof member.wireId !== "string" ||
              typeof member.pointIndex !== "number" ||
              !Number.isInteger(member.pointIndex)
            ) {
              return [];
            }
            const pointCount = wirePointCounts.get(member.wireId);
            return pointCount !== undefined &&
              member.pointIndex >= 0 &&
              member.pointIndex < pointCount
              ? [{ wireId: member.wireId, pointIndex: member.pointIndex }]
              : [];
          },
        );
        const uniqueMembers = members.filter(
          (member, index) =>
            members.findIndex(
              (candidateMember) =>
                candidateMember.wireId === member.wireId &&
                candidateMember.pointIndex === member.pointIndex,
            ) === index,
        );
        return uniqueMembers.length >= 2
          ? [{
              id:
                typeof candidate.id === "string"
                  ? candidate.id
                  : `junction-${junctionIndex + 1}`,
              members: uniqueMembers,
            }]
          : [];
      })
    : [];
  return {
    ...value,
    wires,
    sources,
    junctions,
    view: {
      showElectric: view.showElectric !== false,
      showMagnetic: view.showMagnetic !== false,
      showComponents: view.showComponents !== false,
      showResultant: view.showResultant !== false,
      showCancellation: view.showCancellation !== false,
      componentOpacity:
        typeof view.componentOpacity === "number"
          ? Math.max(0, Math.min(1, view.componentOpacity))
          : 0.5,
      componentLinesPerUnit: clampLineDensity(
        view.componentLinesPerUnit,
        legacyDensity,
      ),
      resultantLinesPerUnit: clampLineDensity(
        view.resultantLinesPerUnit,
        legacyDensity,
      ),
      separateFieldPositions: view.separateFieldPositions !== false,
    },
  };
};

export const serializeProject = (project: EmiProject): string =>
  `${JSON.stringify(project, null, 2)}\n`;

export const downloadProject = (project: EmiProject): void => {
  const blob = new Blob([serializeProject(project)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const safeName =
    project.name.trim().replace(/[^a-z0-9_-]+/gi, "-").replace(/^-|-$/g, "") ||
    "untitled";
  anchor.href = url;
  anchor.download = `${safeName}.emisim`;
  anchor.click();
  URL.revokeObjectURL(url);
};
