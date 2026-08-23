import {
  DEFAULT_WIRE_RADIUS,
  type ControlPointRef,
  type Vec3,
  type ViewSettings,
  type WireModel,
  type WirePathType,
} from "../model";
import { wireCentroid } from "../wire-geometry";
import { Icon } from "./Icon";

interface InspectorProps {
  wire: WireModel | null;
  sourceCount: number;
  selectedPoint: number | null;
  selectedPoints: ControlPointRef[];
  view: ViewSettings;
  onSourceAttached: (attached: boolean) => void;
  onSelectPoint: (index: number, additive: boolean) => void;
  onUpdateWire: (update: (wire: WireModel) => WireModel) => void;
  onUpdatePoint: (index: number, point: Vec3) => void;
  onTranslateWire: (delta: Vec3) => void;
  onAddPoint: () => void;
  onDeleteWire: () => void;
  onView: (update: Partial<ViewSettings>) => void;
}

const NumericField = ({
  value,
  step = 0.05,
  onChange,
  ariaLabel,
}: {
  value: number;
  step?: number;
  onChange: (value: number) => void;
  ariaLabel: string;
}) => (
  <input
    type="number"
    value={Number(value.toFixed(3))}
    step={step}
    aria-label={ariaLabel}
    onChange={(event) => {
      const nextValue = event.currentTarget.value;
      if (nextValue === "") return;
      onChange(Number(nextValue));
    }}
  />
);

const VisibilityRow = ({
  checked,
  label,
  color,
  onChange,
}: {
  checked: boolean;
  label: string;
  color: string;
  onChange: (checked: boolean) => void;
}) => (
  <label className="visibility-row">
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.currentTarget.checked)}
    />
    <span>{label}</span>
    <span className="visibility-swatch" style={{ background: color }} />
    <Icon name="eye" />
  </label>
);

export const Inspector = ({
  wire,
  sourceCount,
  selectedPoint,
  selectedPoints,
  view,
  onSourceAttached,
  onSelectPoint,
  onUpdateWire,
  onUpdatePoint,
  onTranslateWire,
  onAddPoint,
  onDeleteWire,
  onView,
}: InspectorProps) => {
  const centre = wire ? wireCentroid(wire.points) : { x: 0, y: 0, z: 0 };
  return (
    <aside className="inspector">
    {wire ? (
      <>
        <div className="inspector-title">
          <h2>{wire.name}</h2>
          <button
            type="button"
            className="icon-button danger"
            title="Delete selected wire"
            onClick={onDeleteWire}
          >
            <Icon name="delete" />
          </button>
        </div>

        <div className="property-grid">
          <label htmlFor="wire-name">Name</label>
          <input
            id="wire-name"
            value={wire.name}
            onChange={(event) => {
              const name = event.currentTarget.value;
              onUpdateWire((current) => ({
                ...current,
                name,
              }));
            }}
          />
          <label htmlFor="wire-path">Path</label>
          <select
            id="wire-path"
            value={wire.pathType}
            onChange={(event) => {
              const pathType = event.currentTarget.value as WirePathType;
              onUpdateWire((current) => ({
                ...current,
                pathType,
              }));
            }}
          >
            <option value="polyline">Polyline</option>
            <option value="smooth-spline">Smooth spline</option>
            <option value="sinusoid">Sinusoid</option>
          </select>
          <label htmlFor={`wire-source-${wire.id}`}>E source</label>
          <label className="source-attachment-field">
            <input
              id={`wire-source-${wire.id}`}
              type="checkbox"
              checked={sourceCount > 0}
              aria-label="E source and return attached"
              onChange={(event) =>
                onSourceAttached(event.currentTarget.checked)
              }
            />
            <span>
              {sourceCount > 0
                ? `Attached (${sourceCount}) + return`
                : "None — bare wire"}
            </span>
          </label>
          <label htmlFor="wire-radius">Radius</label>
          <div className="unit-field">
            <NumericField
              ariaLabel="Wire radius"
              value={wire.radius}
              step={0.01}
              onChange={(radius) =>
                onUpdateWire((current) => ({
                  ...current,
                  radius: Math.max(DEFAULT_WIRE_RADIUS, radius),
                }))
              }
            />
            <span>L*</span>
          </div>
          <label>Center</label>
          <div className="wire-centre-field">
            {(["x", "y", "z"] as const).map((axis) => (
              <label key={axis}>
                <span>{axis.toUpperCase()}</span>
                <NumericField
                  ariaLabel={`Wire center ${axis.toUpperCase()}`}
                  value={centre[axis]}
                  onChange={(value) =>
                    onTranslateWire({
                      x: axis === "x" ? value - centre.x : 0,
                      y: axis === "y" ? value - centre.y : 0,
                      z: axis === "z" ? value - centre.z : 0,
                    })
                  }
                />
              </label>
            ))}
          </div>
          <label htmlFor={`wire-component-density-${wire.id}`}>
            Components / L*
          </label>
          <div className="wire-density-field">
            <input
              id={`wire-component-density-${wire.id}`}
              type="range"
              min={1}
              max={100}
              step={1}
              value={wire.componentLinesPerUnit}
              aria-label="Wire components per L*"
              onChange={(event) => {
                const componentLinesPerUnit = Number(
                  event.currentTarget.value,
                );
                onUpdateWire((current) => ({
                  ...current,
                  componentLinesPerUnit,
                }));
              }}
            />
            <NumericField
              ariaLabel="Wire components per L* value"
              value={wire.componentLinesPerUnit}
              step={1}
              onChange={(componentLinesPerUnit) =>
                onUpdateWire((current) => ({
                  ...current,
                  componentLinesPerUnit: Math.min(
                    100,
                    Math.max(1, Math.round(componentLinesPerUnit)),
                  ),
                }))
              }
            />
          </div>
        </div>

        <div className="inspector-section-title">
          <h3>Control points ({wire.points.length})</h3>
          <button
            type="button"
            className="icon-button"
            title="Add control point"
            onClick={onAddPoint}
          >
            <Icon name="add" />
          </button>
        </div>

        <div className="point-table-wrap">
          <table className="point-table">
            <thead>
              <tr>
                <th>#</th>
                <th>X (L*)</th>
                <th>Y (L*)</th>
                <th>Z (L*)</th>
              </tr>
            </thead>
            <tbody>
              {wire.points.map((point, index) => (
                <tr
                  key={index}
                  className={[
                    selectedPoint === index ? "is-selected" : "",
                    selectedPoints.some(
                      (selection) =>
                        selection.wireId === wire.id &&
                        selection.pointIndex === index,
                    )
                      ? "is-pair-selected"
                      : "",
                  ].join(" ")}
                  onClick={(event) => onSelectPoint(index, event.ctrlKey)}
                >
                  <th>{index}</th>
                  {(["x", "y", "z"] as const).map((axis) => (
                    <td key={axis}>
                      <NumericField
                        ariaLabel={`Point ${index} ${axis.toUpperCase()}`}
                        value={point[axis]}
                        onChange={(value) =>
                          onUpdatePoint(index, { ...point, [axis]: value })
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="inspector-section-title">
          <h3>Visibility</h3>
        </div>
        <div className="visibility-list">
          <VisibilityRow
            checked={wire.simulationEnabled}
            label="Simulation"
            color="#f29b38"
            onChange={(simulationEnabled) =>
              onUpdateWire((current) => ({
                ...current,
                simulationEnabled,
              }))
            }
          />
          <VisibilityRow
            checked={wire.visible}
            label="Visual"
            color={wire.color}
            onChange={(visible) =>
              onUpdateWire((current) => ({ ...current, visible }))
            }
          />
          <VisibilityRow
            checked={wire.showControlPoints}
            label="Control points"
            color="#f3aa58"
            onChange={(showControlPoints) =>
              onUpdateWire((current) => ({
                ...current,
                showControlPoints,
              }))
            }
          />
          <VisibilityRow
            checked={wire.showElectric}
            label="E* (wire)"
            color="#f6d64a"
            onChange={(showElectric) =>
              onUpdateWire((current) => ({ ...current, showElectric }))
            }
          />
          <VisibilityRow
            checked={wire.showMagnetic}
            label="B* (wire)"
            color="#27e0c1"
            onChange={(showMagnetic) =>
              onUpdateWire((current) => ({ ...current, showMagnetic }))
            }
          />
          <VisibilityRow
            checked={wire.showComponents}
            label="Components (wire)"
            color="#d25bea"
            onChange={(showComponents) =>
              onUpdateWire((current) => ({ ...current, showComponents }))
            }
          />
          <VisibilityRow
            checked={view.showCancellation}
            label="Cancellation"
            color="#8a98a5"
            onChange={(showCancellation) => onView({ showCancellation })}
          />
        </div>
      </>
    ) : (
      <div className="empty-inspector">
        <Icon name="select" />
        <h2>No wire selected</h2>
        <p>Select a wire in the canvas or add a new wire.</p>
      </div>
    )}
    </aside>
  );
};
