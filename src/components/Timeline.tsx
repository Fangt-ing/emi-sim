import type { ViewSettings } from "../model";
import { Icon } from "./Icon";
import type { ReactNode } from "react";

interface TimelineProps {
  playing: boolean;
  time: number;
  timeWindow: number;
  playbackRate: number;
  view: ViewSettings;
  onPlaying: (playing: boolean) => void;
  onStop: () => void;
  onTime: (time: number) => void;
  onPlaybackRate: (rate: number) => void;
  onView: (update: Partial<ViewSettings>) => void;
}

const Toggle = ({
  active,
  label,
  children,
  onClick,
}: {
  active: boolean;
  label: string;
  children: ReactNode;
  onClick: () => void;
}) => (
  <div className="timeline-control">
    <span>{label}</span>
    <button
      type="button"
      className={`square-toggle ${active ? "is-active" : ""}`}
      aria-pressed={active}
      aria-label={`Toggle ${label}`}
      onClick={onClick}
    >
      {children}
    </button>
  </div>
);

const FieldLayerControl = ({
  label,
  active,
  value,
  lineStyle,
  onToggle,
  onChange,
}: {
  label: string;
  active: boolean;
  value: number;
  lineStyle: "dotted" | "solid";
  onToggle: () => void;
  onChange: (value: number) => void;
}) => {
  const updateValue = (nextValue: number) => {
    onChange(Math.min(100, Math.max(1, Math.round(nextValue))));
  };

  return (
    <div className="field-layer-control">
      <span>{label} / L*</span>
      <div className="field-layer-row">
        <button
          type="button"
          className={`layer-line-toggle ${active ? "is-active" : ""}`}
          aria-label={`Toggle ${label}`}
          aria-pressed={active}
          onClick={onToggle}
        >
          <span
            className={
              lineStyle === "dotted" ? "dotted-symbol" : "solid-symbol"
            }
          />
        </button>
        <input
          type="range"
          min={1}
          max={100}
          step={1}
          value={value}
          aria-label={`Overall ${label.toLowerCase()} per L*`}
          onChange={(event) =>
            updateValue(Number(event.currentTarget.value))
          }
        />
        <input
          className="density-number"
          type="number"
          min={1}
          max={100}
          step={1}
          value={value}
          aria-label={`Overall ${label.toLowerCase()} per L* value`}
          onChange={(event) =>
            updateValue(Number(event.currentTarget.value))
          }
        />
      </div>
    </div>
  );
};

export const Timeline = ({
  playing,
  time,
  timeWindow,
  playbackRate,
  view,
  onPlaying,
  onStop,
  onTime,
  onPlaybackRate,
  onView,
}: TimelineProps) => (
  <section className="timeline" aria-label="Simulation playback">
    <div className="transport">
      <button
        type="button"
        className="transport-button is-primary"
        onClick={() => onPlaying(!playing)}
        title={playing ? "Pause" : "Play"}
      >
        <Icon name={playing ? "pause" : "play"} />
      </button>
      <button
        type="button"
        className="transport-button"
        onClick={onStop}
        title="Stop and reset time"
      >
        <Icon name="stop" />
      </button>
    </div>

    <div className="time-scrubber">
      <div className="time-readout">
        <span>Time τ</span>
        <strong>{time.toFixed(3)} τ</strong>
      </div>
      <input
        type="range"
        min={0}
        max={timeWindow}
        step={0.005}
        value={time}
        aria-label="Normalized simulation time"
        onChange={(event) => onTime(Number(event.currentTarget.value))}
      />
      <div className="scrubber-labels">
        <span>0</span>
        <span>{(timeWindow / 2).toFixed(1)}</span>
        <span>{timeWindow.toFixed(1)}</span>
      </div>
    </div>

    <label className="rate-control">
      <span>Rate q</span>
      <select
        value={playbackRate}
        aria-label="Playback rate"
        onChange={(event) =>
          onPlaybackRate(Number(event.currentTarget.value))
        }
      >
        <option value={0.25}>0.25×</option>
        <option value={0.5}>0.50×</option>
        <option value={1}>1.00×</option>
        <option value={2}>2.00×</option>
        <option value={4}>4.00×</option>
      </select>
    </label>

    <Toggle
      label="E*"
      active={view.showElectric}
      onClick={() => onView({ showElectric: !view.showElectric })}
    >
      <Icon name="eye" />
    </Toggle>
    <Toggle
      label="B*"
      active={view.showMagnetic}
      onClick={() => onView({ showMagnetic: !view.showMagnetic })}
    >
      <Icon name="eye" />
    </Toggle>
    <FieldLayerControl
      label="Components"
      active={view.showComponents}
      value={view.componentLinesPerUnit}
      lineStyle="dotted"
      onToggle={() => onView({ showComponents: !view.showComponents })}
      onChange={(componentLinesPerUnit) =>
        onView({ componentLinesPerUnit })
      }
    />
    <FieldLayerControl
      label="Resultant"
      active={view.showResultant}
      value={view.resultantLinesPerUnit}
      lineStyle="solid"
      onToggle={() => onView({ showResultant: !view.showResultant })}
      onChange={(resultantLinesPerUnit) =>
        onView({ resultantLinesPerUnit })
      }
    />
    <Toggle
      label="Separate positions"
      active={view.separateFieldPositions}
      onClick={() =>
        onView({
          separateFieldPositions: !view.separateFieldPositions,
        })
      }
    >
      <Icon name="move" />
    </Toggle>

    <div className="normalized-units">
      <span>Normalized units</span>
      <strong>L*, τ, E*, B*</strong>
    </div>
  </section>
);
