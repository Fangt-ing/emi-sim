import type { EditorTool } from "../model";
import { Icon, type IconName } from "./Icon";

const tools: { id: EditorTool; label: string; icon: IconName }[] = [
  { id: "select", label: "Select", icon: "select" },
  { id: "draw", label: "Draw wire", icon: "draw" },
  { id: "add-point", label: "Add point", icon: "add-point" },
  { id: "move", label: "Move", icon: "move" },
  { id: "delete", label: "Delete", icon: "delete" },
];

export const ToolRail = ({
  activeTool,
  joinEnabled,
  splitEnabled,
  onChange,
  onJoin,
  onSplit,
}: {
  activeTool: EditorTool;
  joinEnabled: boolean;
  splitEnabled: boolean;
  onChange: (tool: EditorTool) => void;
  onJoin: () => void;
  onSplit: () => void;
}) => (
  <nav className="tool-rail" aria-label="Wire editing tools">
    {tools.map((tool) => (
      <button
        key={tool.id}
        className={`tool-button ${activeTool === tool.id ? "is-active" : ""}`}
        type="button"
        aria-pressed={activeTool === tool.id}
        onClick={() => onChange(tool.id)}
      >
        <Icon name={tool.icon} />
        <span>{tool.label}</span>
      </button>
    ))}
    <button
      className="tool-button"
      type="button"
      disabled={!joinEnabled}
      title="Hold Ctrl and select two control points"
      onClick={onJoin}
    >
      <Icon name="join" />
      <span>Join points</span>
    </button>
    <button
      className="tool-button"
      type="button"
      disabled={!splitEnabled}
      title="Remove the selected point from its junction"
      onClick={onSplit}
    >
      <Icon name="split" />
      <span>Split point</span>
    </button>
  </nav>
);
