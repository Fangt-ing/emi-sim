export type Vec3 = { x: number; y: number; z: number };
export type WirePathType = "polyline" | "smooth-spline" | "sinusoid";
export type WireEndpoint = "start" | "end";
export type ElectronAction = "push" | "pull";
export type PulseShape = "sine-lobe" | "square";
export type ReturnMode = "remote" | "explicit";

export const DEFAULT_WIRE_RADIUS = 0.01;

export interface WireModel {
  id: string;
  name: string;
  pathType: WirePathType;
  radius: number;
  points: Vec3[];
  color: string;
  simulationEnabled: boolean;
  visible: boolean;
  showControlPoints: boolean;
  showElectric: boolean;
  showMagnetic: boolean;
  showComponents: boolean;
  componentLinesPerUnit: number;
}

interface SourceBase {
  id: string;
  name: string;
  wireId: string;
  endpoint: WireEndpoint;
  enabled: boolean;
  visible: boolean;
  returnMode: ReturnMode;
  returnWireId?: string;
  returnEndpoint?: WireEndpoint;
  startTime: number;
}

export interface SteadySource extends SourceBase {
  mode: "steady";
  electronAction: ElectronAction;
  level: number;
}

export interface PulsePatternSource extends SourceBase {
  mode: "pulse-pattern";
  shape: PulseShape;
  pushCount: number;
  pullCount: number;
  pushLevel: number;
  pullLevel: number;
  frequency: number;
  phase: number;
}

export type SourceModel = SteadySource | PulsePatternSource;

export interface TimingSettings {
  time: number;
  propagationSpeed: number;
  playbackRate: number;
  timeWindow: number;
}

export interface ViewSettings {
  showElectric: boolean;
  showMagnetic: boolean;
  showComponents: boolean;
  showResultant: boolean;
  showCancellation: boolean;
  componentOpacity: number;
  componentLinesPerUnit: number;
  resultantLinesPerUnit: number;
  separateFieldPositions: boolean;
}

export interface ControlPointRef {
  wireId: string;
  pointIndex: number;
}

export interface WireJunction {
  id: string;
  members: ControlPointRef[];
}

export interface EmiProject {
  format: "emi-sim";
  version: 1;
  name: string;
  timing: TimingSettings;
  wires: WireModel[];
  sources: SourceModel[];
  junctions: WireJunction[];
  view: ViewSettings;
}

export type EditorTool =
  | "select"
  | "draw"
  | "add-point"
  | "move"
  | "delete";

export const cloneProject = (project: EmiProject): EmiProject =>
  structuredClone(project);

export const makeId = (prefix: string): string =>
  `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

export const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.min(maximum, Math.max(minimum, value));
