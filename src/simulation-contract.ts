/**
 * P-00 domain contract.
 *
 * This module contains no renderer or user-interface dependency. It records
 * agreed simulation semantics and exposes the data structures required by
 * later phases.
 */

export type NormalizedScalar = number;
export type WireEndpoint = "start" | "end";
export type ElectronAction = "push" | "pull";
export type PulseShape = "sine-lobe" | "square";

export interface Vector3 {
  readonly x: NormalizedScalar;
  readonly y: NormalizedScalar;
  readonly z: NormalizedScalar;
}

export interface DirectionalPulsePattern {
  readonly shape: PulseShape;
  readonly pushCount: number;
  readonly pullCount: number;
  readonly frequency: NormalizedScalar;
  readonly phase?: NormalizedScalar;
}

export interface ElectricSourceBase {
  readonly id: string;
  readonly wireId: string;
  readonly endpoint: WireEndpoint;
  readonly enabled: boolean;
  readonly startTime: NormalizedScalar;
}

export interface SteadyElectricSource extends ElectricSourceBase {
  readonly mode: "steady";
  readonly electronAction: ElectronAction;
  readonly level: NormalizedScalar;
}

export interface PatternElectricSource extends ElectricSourceBase {
  readonly mode: "pulse-pattern";
  readonly pushLevel: NormalizedScalar;
  readonly pullLevel: NormalizedScalar;
  readonly pattern: DirectionalPulsePattern;
}

export type ElectricSource = SteadyElectricSource | PatternElectricSource;

export interface Wire {
  readonly id: string;
  readonly radius: NormalizedScalar;
  readonly path: readonly Vector3[];
  readonly sourceIds: readonly string[];
}

export interface SimulationScene {
  readonly timing: {
    readonly time: NormalizedScalar;
    readonly propagationSpeed: NormalizedScalar;
    readonly playbackRate: NormalizedScalar;
  };
  readonly wires: readonly Wire[];
  readonly sources: readonly ElectricSource[];
}

export interface FieldContribution {
  readonly sourceId: string;
  readonly electric: Vector3;
  readonly magneticFluxDensity: Vector3;
}

export interface FieldComposition {
  readonly contributions: readonly FieldContribution[];
  readonly resultantElectric: Vector3;
  readonly resultantMagneticFluxDensity: Vector3;
  readonly electricCancellation: NormalizedScalar;
  readonly magneticCancellation: NormalizedScalar;
}

/**
 * Machine-readable record of the current P-00 decisions.
 *
 * P-01 must implement these semantics without replacing them with
 * renderer-specific behaviour.
 */
export const P00_SIMULATION_CONTRACT = {
  contractVersion: 1,
  status: "complete",

  units: {
    system: "normalized",
    length: "L*",
    time: "tau",
    sourceLevel: "E_s*",
    electricField: "E*",
    magneticFluxDensity: "B*",
    propagationSpeed: "v_p*",
    playbackRate: "q",
    siCalibration: false,
  },

  wire: {
    pathDimension: 3,
    crossSection: "circle",
    radiusUnit: "L*",
    minimumPathPoints: 2,
  },

  electricField: {
    model: "terminal-excitation",
    sourcePresence: "optional-per-wire",
    sourceAttachment: "wire-endpoint",
    pairedReferenceTerminal:
      "automatically-derived-remote-or-explicit-return-per-source",
    statePropagationDirection: "attached-endpoint-to-opposite-endpoint",
    electronActions: ["push", "pull"],
    electricAndCurrentDirection: "opposite-to-electron-drift",
    spatialDomain: "wire-interior-only",
    externalFieldCalculated: false,
    returnPathModes: [
      "remote-return-with-zero-spatial-field",
      "explicit-editable-wire-with-spatial-field",
    ],
    bareWireTerminalState: "none",
    bareWireDirectFieldContribution: "zero",
    passiveMutualInduction: "deferred",
    referenceTerminalElectricalEffect: "none",
    dcSteadyState: "static-after-complete-wire-fill",
    fillTiming: "progressive-over-normalized-time",
    localStateExpression: "E_s*(tau - pathDistance / v_p*)",
    opposingTerminalSourceInteraction: "independent-vector-sum",
    sourceChangeOrDisableResponse: "replacement-state-propagates-from-terminal",
  },

  elementParticipation: {
    simulationOff: "excluded-from-field-calculation-but-retained-in-project",
    visualOff: "hidden-from-rendering-but-retained-in-field-calculation",
  },

  sourceModes: {
    steady: "continuous-push-or-pull",
    pulsePattern: {
      shapes: ["sine-lobe", "square"],
      slotOrder: "all-push-slots-then-all-pull-slots",
      slotDuration: "complete-pattern-period-divided-by-total-slot-count",
      patternPeriod: "1 / patternFrequency",
      zeroMeanCondition: "pushCount * pushLevel = pullCount * pullLevel",
      equalLevelOneToOne: "zero-mean-alternating-waveform",
      equalLevelTwoToOne: "alternating-waveform-with-dc-bias",
    },
  },

  timing: {
    propagationSpeed: "adjustable-and-affects-arrival-phase-and-interference",
    playbackRate: "adjustable-display-rate-only",
    initialState: "stopped-at-zero",
  },

  wireGeometry: {
    controlPointSpacing: 1,
    creationAndTopologySpansUseUnitLength: true,
    freePointMovePreservesOtherPoints: true,
    freePointMovePreservesAdjacentSpanLength: true,
    wholeWireMovePreservesRelativeGeometry: true,
    normalizedUnit: "L*",
    defaultShape: "straight-polyline",
    defaultLength: 1,
    defaultRadius: 0.01,
    supportedExamples: [
      "straight",
      "irregular-3d",
      "sinusoid",
      "closed-sinusoidal-loop",
      "coil",
    ],
    editingRule: "unit-constrained-selected-point-or-rigid-wire-assembly",
    topologyRule: "ctrl-select-two-points-create-junction;split-removes-junction",
  },

  magneticField: {
    quantity: "relative-magnetic-flux-density",
    symbol: "B*",
    sourceProxy: "E_s*",
    directionBasis: "conventional-current-opposite-to-electron-drift",
    nearWireModel: "finite-radius-uniform-distribution",
    progression: "follows-arrival-of-each-source-state",
    steadyDcResponse: "static-while-steady-source-remains-active",
    sourceRemovalResponse: "removed-when-zero-state-reaches-position",
    materialResponse: "deferred",
  },

  composition: {
    operation: "vector-sum",
    electricAndMagneticCalculatedSeparately: true,
    componentLines: "dotted",
    cancellingComponentPortions: "dashed",
    resultantLines: "solid",
    exactCancellationHasResultantLine: false,
    componentColor: "violet",
    resultantColor: "teal",
    strengthEncoding: "loop-diameter",
    lineDensityEncodesStrength: false,
    componentLinesPerUnit: {
      scope: ["per-wire", "overall-apply-to-all-wires"],
      default: 10,
      range: [1, 100],
    },
    resultantLinesPerUnit: { default: 10, range: [1, 100] },
    separateComponentAndResultantPositionsByDefault: true,
    layerVisibility: {
      overall: ["E*", "B*", "components"],
      perWire: ["E*", "B*", "components"],
      combinedDensityVisibilityControls: ["components", "resultant"],
    },
  },

  cancellation: {
    range: [0, 1],
    expression: "1 - magnitude(vectorSum) / sum(magnitudes)",
  },

  implementation: {
    language: "TypeScript",
    target: "web-application",
    rendererDependency: "none",
    recommendedRendererForP01: "Three.js WebGLRenderer",
    workspaceLayout: "full-canvas-with-draggable-floating-control-panels",
    displayScaling: {
      userInterfacePercent: [70, 140],
      fontPixels: [8, 16],
    },
  },

  openDecisions: [],
} as const;

export type P00SimulationContract = typeof P00_SIMULATION_CONTRACT;
