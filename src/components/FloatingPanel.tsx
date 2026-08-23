import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";

export interface PanelPosition {
  x: number;
  y: number;
}

interface FloatingPanelProps {
  title: string;
  initialPosition: PanelPosition;
  uiScale: number;
  fontSize: number;
  className?: string;
  children: ReactNode;
}

let topPanelLayer = 20;

export const FloatingPanel = ({
  title,
  initialPosition,
  uiScale,
  fontSize,
  className = "",
  children,
}: FloatingPanelProps) => {
  const [position, setPosition] = useState(initialPosition);
  const [zIndex, setZIndex] = useState(() => {
    topPanelLayer += 1;
    return topPanelLayer;
  });
  const panelRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panelX: number;
    panelY: number;
  } | null>(null);

  const clampToViewport = (x: number, y: number): PanelPosition => {
    const bounds = panelRef.current?.getBoundingClientRect();
    const maximumX = Math.max(0, window.innerWidth - (bounds?.width ?? 72));
    const maximumY = Math.max(0, window.innerHeight - (bounds?.height ?? 28));
    return {
      x: Math.max(0, Math.min(maximumX, x)),
      y: Math.max(0, Math.min(maximumY, y)),
    };
  };

  useEffect(() => {
    const keepPanelInsideViewport = () => {
      setPosition((current) => {
        const next = clampToViewport(current.x, current.y);
        return next.x === current.x && next.y === current.y ? current : next;
      });
    };

    keepPanelInsideViewport();
    window.addEventListener("resize", keepPanelInsideViewport);
    return () => window.removeEventListener("resize", keepPanelInsideViewport);
  }, [fontSize, uiScale]);

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      panelX: position.x,
      panelY: position.y,
    };
    topPanelLayer += 1;
    setZIndex(topPanelLayer);
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const nextX = drag.panelX + event.clientX - drag.startX;
    const nextY = drag.panelY + event.clientY - drag.startY;
    setPosition(clampToViewport(nextX, nextY));
  };

  const stopDragging = (event: PointerEvent<HTMLButtonElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const frameStyle = {
    "--panel-scale": uiScale,
    "--panel-font-size": `${fontSize}px`,
  } as CSSProperties;

  return (
    <section
      ref={panelRef}
      className={`floating-panel ${className}`}
      style={{ left: position.x, top: position.y, zIndex }}
      aria-label={`${title} panel`}
    >
      <div className="floating-panel-frame" style={frameStyle}>
        <button
          type="button"
          className="floating-panel-handle"
          aria-label={`Drag ${title} panel`}
          title={`Drag ${title} panel`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={stopDragging}
          onPointerCancel={stopDragging}
        >
          <span className="drag-dots" aria-hidden="true" />
          <strong>{title}</strong>
        </button>
        <div className="floating-panel-content">{children}</div>
      </div>
    </section>
  );
};
