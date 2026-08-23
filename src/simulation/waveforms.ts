import type { ElectronAction, SourceModel } from "../model";

export interface SourceSample {
  action: ElectronAction;
  magnitude: number;
  signedConventionalLevel: number;
  slotIndex: number | null;
  slotCount: number;
}

const electronActionSign = (action: ElectronAction): number =>
  action === "push" ? -1 : 1;

export const sampleSource = (
  source: SourceModel,
  normalizedTime: number,
): SourceSample => {
  if (!source.enabled) {
    return {
      action: source.mode === "steady" ? source.electronAction : "push",
      magnitude: 0,
      signedConventionalLevel: 0,
      slotIndex: null,
      slotCount: source.mode === "pulse-pattern"
        ? source.pushCount + source.pullCount
        : 1,
    };
  }

  if (normalizedTime < source.startTime) {
    return {
      action: source.mode === "steady" ? source.electronAction : "push",
      magnitude: 0,
      signedConventionalLevel: 0,
      slotIndex: null,
      slotCount: source.mode === "pulse-pattern"
        ? source.pushCount + source.pullCount
        : 1,
    };
  }

  if (source.mode === "steady") {
    return {
      action: source.electronAction,
      magnitude: source.level,
      signedConventionalLevel:
        electronActionSign(source.electronAction) * source.level,
      slotIndex: null,
      slotCount: 1,
    };
  }

  if (source.frequency <= 0) {
    return {
      action: "push",
      magnitude: 0,
      signedConventionalLevel: 0,
      slotIndex: null,
      slotCount: source.pushCount + source.pullCount,
    };
  }

  const pushCount = Math.max(1, Math.floor(source.pushCount));
  const pullCount = Math.max(1, Math.floor(source.pullCount));
  const slotCount = pushCount + pullCount;
  const elapsedCycles =
    (normalizedTime - source.startTime) * source.frequency +
    source.phase / (Math.PI * 2);
  const cyclePosition =
    ((elapsedCycles % 1) + 1) % 1;
  const slotPosition = cyclePosition * slotCount;
  const slotIndex = Math.min(slotCount - 1, Math.floor(slotPosition));
  const localSlotTime = slotPosition - slotIndex;
  const action: ElectronAction =
    slotIndex < pushCount ? "push" : "pull";
  const level =
    action === "push" ? source.pushLevel : source.pullLevel;
  const envelope =
    source.shape === "sine-lobe"
      ? Math.sin(Math.PI * localSlotTime)
      : 1;
  const magnitude = level * envelope;

  return {
    action,
    magnitude,
    signedConventionalLevel: electronActionSign(action) * magnitude,
    slotIndex,
    slotCount,
  };
};

export const samplePropagatedSource = (
  source: SourceModel,
  normalizedTime: number,
  distanceFromSource: number,
  propagationSpeed: number,
): SourceSample => {
  if (propagationSpeed <= 0) {
    return {
      action: source.mode === "steady" ? source.electronAction : "push",
      magnitude: 0,
      signedConventionalLevel: 0,
      slotIndex: null,
      slotCount: source.mode === "pulse-pattern"
        ? source.pushCount + source.pullCount
        : 1,
    };
  }

  return sampleSource(
    source,
    normalizedTime - distanceFromSource / propagationSpeed,
  );
};

export const patternDirectionalMean = (
  source: Extract<SourceModel, { mode: "pulse-pattern" }>,
): number =>
  (
    source.pullCount * source.pullLevel -
    source.pushCount * source.pushLevel
  ) /
  (source.pushCount + source.pullCount);
