const ScaleControl = ({
  label,
  value,
  minimum,
  maximum,
  step,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  minimum: number;
  maximum: number;
  step: number;
  suffix: string;
  onChange: (value: number) => void;
}) => (
  <label className="display-scale-control">
    <span>{label}</span>
    <input
      type="range"
      min={minimum}
      max={maximum}
      step={step}
      value={value}
      aria-label={label}
      onChange={(event) => onChange(Number(event.currentTarget.value))}
    />
    <input
      className="display-scale-number"
      type="number"
      min={minimum}
      max={maximum}
      step={step}
      value={value}
      aria-label={`${label} value`}
      onChange={(event) => onChange(Number(event.currentTarget.value))}
    />
    <span className="display-scale-suffix">{suffix}</span>
  </label>
);

export const DisplaySettings = ({
  uiScale,
  fontSize,
  onUiScale,
  onFontSize,
}: {
  uiScale: number;
  fontSize: number;
  onUiScale: (value: number) => void;
  onFontSize: (value: number) => void;
}) => (
  <div className="display-settings">
    <ScaleControl
      label="UI scale"
      value={Math.round(uiScale * 100)}
      minimum={70}
      maximum={140}
      step={5}
      suffix="%"
      onChange={(value) => onUiScale(value / 100)}
    />
    <ScaleControl
      label="Font size"
      value={fontSize}
      minimum={8}
      maximum={16}
      step={1}
      suffix="px"
      onChange={onFontSize}
    />
  </div>
);
