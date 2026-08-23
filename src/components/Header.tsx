import { useRef } from "react";
import { Icon } from "./Icon";

interface HeaderProps {
  projectName: string;
  onNew: () => void;
  onOpen: (file: File) => void;
  onSave: () => void;
  onAddWire: () => void;
}

export const Header = ({
  projectName,
  onNew,
  onOpen,
  onSave,
  onAddWire,
}: HeaderProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <header className="app-header">
      <div className="wordmark">EMI-Sim</div>
      <div className="header-divider" />
      <button className="header-button" type="button" onClick={onNew}>
        <Icon name="new" />
        New
      </button>
      <button
        className="header-button"
        type="button"
        onClick={() => inputRef.current?.click()}
      >
        <Icon name="folder" />
        Open
      </button>
      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        accept=".emisim,application/json,text/plain"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) onOpen(file);
          event.currentTarget.value = "";
        }}
      />
      <button className="header-button" type="button" onClick={onSave}>
        <Icon name="save" />
        Save
      </button>
      <button
        className="header-button header-button-primary"
        type="button"
        onClick={onAddWire}
      >
        <Icon name="add" />
        <Icon name="draw" className="button-overlay-icon" />
        Add wire
      </button>
      <div className="project-title" title={projectName}>
        {projectName}
      </div>
    </header>
  );
};
