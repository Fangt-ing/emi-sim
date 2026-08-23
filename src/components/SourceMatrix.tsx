import type {
  ElectronAction,
  SourceModel,
  WireEndpoint,
  WireModel,
} from "../model";
import { Icon } from "./Icon";

interface SourceMatrixProps {
  sources: SourceModel[];
  wires: WireModel[];
  selectedSourceId: string | null;
  propagationSpeed: number;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, update: (source: SourceModel) => SourceModel) => void;
  onPropagationSpeed: (value: number) => void;
}

const NumberInput = ({
  value,
  min = 0,
  step = 0.05,
  ariaLabel,
  onChange,
}: {
  value: number;
  min?: number;
  step?: number;
  ariaLabel: string;
  onChange: (value: number) => void;
}) => (
  <input
    className="matrix-number"
    type="number"
    value={Number(value.toFixed(3))}
    min={min}
    step={step}
    aria-label={ariaLabel}
    onChange={(event) => onChange(Number(event.currentTarget.value))}
  />
);

const updateAction = (
  source: SourceModel,
  electronAction: ElectronAction,
): SourceModel =>
  source.mode === "steady"
    ? { ...source, electronAction }
    : source;

export const SourceMatrix = ({
  sources,
  wires,
  selectedSourceId,
  propagationSpeed,
  onSelect,
  onAdd,
  onDelete,
  onUpdate,
  onPropagationSpeed,
}: SourceMatrixProps) => {
  const renderCell = (
    source: SourceModel,
    row:
      | "enabled"
      | "visible"
      | "wire"
      | "return"
      | "return-direction"
      | "direction"
      | "mode"
      | "action"
      | "shape"
      | "pattern"
      | "levels"
      | "frequency"
      | "period"
      | "speed",
  ) => {
    switch (row) {
      case "enabled":
        return (
          <input
            type="checkbox"
            checked={source.enabled}
            aria-label={`${source.name} enabled`}
            onChange={(event) => {
              const enabled = event.currentTarget.checked;
              onUpdate(source.id, (current) => ({
                ...current,
                enabled,
              }));
            }}
          />
        );
      case "visible":
        return (
          <input
            type="checkbox"
            checked={source.visible}
            aria-label={`${source.name} visible`}
            onChange={(event) => {
              const visible = event.currentTarget.checked;
              onUpdate(source.id, (current) => ({
                ...current,
                visible,
              }));
            }}
          />
        );
      case "wire":
        return (
          <div className="matrix-pair">
            <select
              value={source.wireId}
              aria-label={`${source.name} wire`}
              onChange={(event) => {
                const wireId = event.currentTarget.value;
                onUpdate(source.id, (current) =>
                  current.returnMode === "explicit" &&
                  current.returnWireId === wireId
                    ? {
                        ...current,
                        wireId,
                        returnMode: "remote",
                        returnWireId: undefined,
                        returnEndpoint: undefined,
                      }
                    : { ...current, wireId },
                );
              }}
            >
              {wires.map((wire) => (
                <option key={wire.id} value={wire.id}>
                  {wire.name}
                </option>
              ))}
            </select>
            <select
              value={source.endpoint}
              aria-label={`${source.name} endpoint`}
              onChange={(event) => {
                const endpoint = event.currentTarget.value as WireEndpoint;
                onUpdate(source.id, (current) => ({
                  ...current,
                  endpoint,
                }));
              }}
            >
              <option value="start">Start</option>
              <option value="end">End</option>
            </select>
          </div>
        );
      case "return":
        return (
          <select
            value={
              source.returnMode === "explicit"
                ? source.returnWireId ?? ""
                : ""
            }
            aria-label={`${source.name} return path`}
            onChange={(event) => {
              const returnWireId = event.currentTarget.value;
              onUpdate(source.id, (current) =>
                returnWireId
                  ? {
                      ...current,
                      returnMode: "explicit",
                      returnWireId,
                      returnEndpoint: current.returnEndpoint ?? "start",
                    }
                  : {
                      ...current,
                      returnMode: "remote",
                      returnWireId: undefined,
                      returnEndpoint: undefined,
                    },
              );
            }}
          >
            <option value="">Remote (no field)</option>
            {wires
              .filter((wire) => wire.id !== source.wireId)
              .map((wire) => (
                <option key={wire.id} value={wire.id}>
                  {wire.name}
                </option>
              ))}
          </select>
        );
      case "return-direction":
        return source.returnMode === "explicit" ? (
          <select
            value={source.returnEndpoint ?? "start"}
            aria-label={`${source.name} return entry endpoint`}
            onChange={(event) => {
              const returnEndpoint = event.currentTarget.value as WireEndpoint;
              onUpdate(source.id, (current) => ({
                ...current,
                returnEndpoint,
              }));
            }}
          >
            <option value="start">Enters at Start</option>
            <option value="end">Enters at End</option>
          </select>
        ) : (
          <span className="matrix-muted">Far away</span>
        );
      case "direction":
        return (
          <span className="direction-readout">
            {source.endpoint === "start" ? "Start → End" : "End → Start"}
          </span>
        );
      case "mode":
        return (
          <select
            value={source.mode}
            aria-label={`${source.name} source mode`}
            onChange={(event) => {
              const mode = event.currentTarget.value;
              onUpdate(source.id, (current) => {
                if (mode === current.mode) return current;
                if (mode === "steady") {
                  return {
                    id: current.id,
                    name: current.name,
                    wireId: current.wireId,
                    endpoint: current.endpoint,
                    enabled: current.enabled,
                    visible: current.visible,
                    returnMode: current.returnMode,
                    returnWireId: current.returnWireId,
                    returnEndpoint: current.returnEndpoint,
                    startTime: current.startTime,
                    mode: "steady",
                    electronAction: "push",
                    level:
                      current.mode === "pulse-pattern"
                        ? current.pushLevel
                        : current.level,
                  };
                }
                return {
                  id: current.id,
                  name: current.name,
                  wireId: current.wireId,
                  endpoint: current.endpoint,
                  enabled: current.enabled,
                  visible: current.visible,
                  returnMode: current.returnMode,
                  returnWireId: current.returnWireId,
                  returnEndpoint: current.returnEndpoint,
                  startTime: current.startTime,
                  mode: "pulse-pattern",
                  shape: "sine-lobe",
                  pushCount: 1,
                  pullCount: 1,
                  pushLevel:
                    current.mode === "steady" ? current.level : 1,
                  pullLevel:
                    current.mode === "steady" ? current.level : 1,
                  frequency: 0.5,
                  phase: 0,
                };
              });
            }}
          >
            <option value="steady">Steady</option>
            <option value="pulse-pattern">Pulse pattern</option>
          </select>
        );
      case "action":
        return source.mode === "steady" ? (
          <select
            value={source.electronAction}
            aria-label={`${source.name} electron action`}
            onChange={(event) => {
              const electronAction = event.currentTarget
                .value as ElectronAction;
              onUpdate(source.id, (current) =>
                updateAction(current, electronAction),
              );
            }}
          >
            <option value="push">Push</option>
            <option value="pull">Pull</option>
          </select>
        ) : (
          <span className="matrix-muted">Pattern controlled</span>
        );
      case "shape":
        return source.mode === "pulse-pattern" ? (
          <select
            value={source.shape}
            aria-label={`${source.name} pulse shape`}
            onChange={(event) => {
              const shape = event.currentTarget.value as
                | "sine-lobe"
                | "square";
              onUpdate(source.id, (current) =>
                current.mode === "pulse-pattern"
                  ? {
                      ...current,
                      shape,
                    }
                  : current,
              );
            }}
          >
            <option value="sine-lobe">Sine lobe</option>
            <option value="square">Square</option>
          </select>
        ) : (
          <span className="matrix-muted">—</span>
        );
      case "pattern":
        return source.mode === "pulse-pattern" ? (
          <div className="pattern-inputs">
            <NumberInput
              value={source.pushCount}
              min={1}
              step={1}
              ariaLabel={`${source.name} push pulse count`}
              onChange={(value) =>
                onUpdate(source.id, (current) =>
                  current.mode === "pulse-pattern"
                    ? { ...current, pushCount: Math.max(1, Math.round(value)) }
                    : current,
                )
              }
            />
            <span>:</span>
            <NumberInput
              value={source.pullCount}
              min={1}
              step={1}
              ariaLabel={`${source.name} pull pulse count`}
              onChange={(value) =>
                onUpdate(source.id, (current) =>
                  current.mode === "pulse-pattern"
                    ? { ...current, pullCount: Math.max(1, Math.round(value)) }
                    : current,
                )
              }
            />
          </div>
        ) : (
          <strong className={`action-label is-${source.electronAction}`}>
            {source.electronAction === "push" ? "Push" : "Pull"}
          </strong>
        );
      case "levels":
        return source.mode === "steady" ? (
          <NumberInput
            value={source.level}
            ariaLabel={`${source.name} level`}
            onChange={(level) =>
              onUpdate(source.id, (current) =>
                current.mode === "steady" ? { ...current, level } : current,
              )
            }
          />
        ) : (
          <div className="level-pair">
            <label>
              P
              <NumberInput
                value={source.pushLevel}
                ariaLabel={`${source.name} push level`}
                onChange={(pushLevel) =>
                  onUpdate(source.id, (current) =>
                    current.mode === "pulse-pattern"
                      ? { ...current, pushLevel }
                      : current,
                  )
                }
              />
            </label>
            <label>
              L
              <NumberInput
                value={source.pullLevel}
                ariaLabel={`${source.name} pull level`}
                onChange={(pullLevel) =>
                  onUpdate(source.id, (current) =>
                    current.mode === "pulse-pattern"
                      ? { ...current, pullLevel }
                      : current,
                  )
                }
              />
            </label>
          </div>
        );
      case "frequency":
        return source.mode === "pulse-pattern" ? (
          <NumberInput
            value={source.frequency}
            min={0.01}
            step={0.01}
            ariaLabel={`${source.name} frequency`}
            onChange={(frequency) =>
              onUpdate(source.id, (current) =>
                current.mode === "pulse-pattern"
                  ? { ...current, frequency: Math.max(0.01, frequency) }
                  : current,
              )
            }
          />
        ) : (
          <span className="matrix-muted">—</span>
        );
      case "period":
        return (
          <span className="period-readout">
            {source.mode === "pulse-pattern"
              ? `${(1 / source.frequency).toFixed(3)} τ`
              : "—"}
          </span>
        );
      case "speed":
        return (
          <NumberInput
            value={propagationSpeed}
            min={0.05}
            ariaLabel="Propagation speed"
            onChange={(value) => onPropagationSpeed(Math.max(0.05, value))}
          />
        );
    }
  };

  const rows = [
    ["enabled", "Simulation"],
    ["visible", "Visual"],
    ["wire", "Wire end"],
    ["return", "Return path"],
    ["return-direction", "Return direction"],
    ["direction", "State propagation"],
    ["mode", "Source mode"],
    ["action", "Electron action"],
    ["shape", "Pulse shape"],
    ["pattern", "Push / Pull"],
    ["levels", "Level(s)"],
    ["frequency", "Frequency"],
    ["period", "Period"],
    ["speed", "Propagation speed"],
  ] as const;

  return (
    <section className="source-matrix" aria-label="E sources">
      <div className="matrix-scroll">
        <table>
          <thead>
            <tr>
              <th className="matrix-corner">
                <span>E sources</span>
                <button
                  type="button"
                  className="icon-button"
                  onClick={onAdd}
                  title="Add E source"
                >
                  <Icon name="add" />
                </button>
              </th>
              {sources.map((source) => (
                <th
                  key={source.id}
                  className={
                    selectedSourceId === source.id ? "is-selected" : ""
                  }
                  onClick={() => onSelect(source.id)}
                >
                  <span className="source-column-heading">
                    <span>
                      <span className="source-symbol" aria-hidden="true">
                        E
                      </span>
                      {source.name}
                    </span>
                    <button
                      type="button"
                      className="source-delete-button"
                      aria-label={`Delete ${source.name}`}
                      title={`Delete ${source.name}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onDelete(source.id);
                      }}
                    >
                      <Icon name="delete" />
                    </button>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([row, label]) => (
              <tr key={row}>
                <th scope="row">{label}</th>
                {sources.map((source) => (
                  <td
                    key={source.id}
                    className={
                      selectedSourceId === source.id ? "is-selected" : ""
                    }
                    onClick={() => onSelect(source.id)}
                  >
                    {renderCell(source, row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
