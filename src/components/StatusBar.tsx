import type { SourceModel } from "../model";
import { sampleSource } from "../simulation/waveforms";
import { Icon } from "./Icon";

export const StatusBar = ({
  playing,
  stopped,
  time,
  playbackRate,
  sources,
  selectedSourceId,
  showResultant,
}: {
  playing: boolean;
  stopped: boolean;
  time: number;
  playbackRate: number;
  sources: SourceModel[];
  selectedSourceId: string | null;
  showResultant: boolean;
}) => {
  const selected =
    sources.find((source) => source.id === selectedSourceId) ?? sources[0];
  const sample = selected ? sampleSource(selected, time) : null;
  const stateLabel = stopped ? "Stopped" : playing ? "Running" : "Paused";

  return (
    <footer className="status-bar">
      <span className={`run-state ${playing ? "is-running" : ""}`}>
        <Icon name={stopped ? "stop" : playing ? "play" : "pause"} />
        {stateLabel}
        {!stopped &&
          sample &&
          ` (${sample.action === "push" ? "Push" : "Pull"})`}
      </span>
      {selected && (
        <span>
          <strong>{selected.name}:</strong>{" "}
          {selected.mode === "steady"
            ? `${selected.electronAction} · steady`
            : `${sample?.action} · ${selected.shape} · ${selected.pushCount}:${selected.pullCount}`}
        </span>
      )}
      <span>τ = {time.toFixed(3)}</span>
      <span>q = {playbackRate.toFixed(2)}×</span>
      <span className="status-accent">
        B* display: {showResultant ? "Resultant" : "Components"}
      </span>
    </footer>
  );
};
