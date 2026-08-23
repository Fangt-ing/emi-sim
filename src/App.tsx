import { useEffect, useMemo, useState } from "react";
import { Header } from "./components/Header";
import { DisplaySettings } from "./components/DisplaySettings";
import { FloatingPanel } from "./components/FloatingPanel";
import { Inspector } from "./components/Inspector";
import { SceneCanvas } from "./components/SceneCanvas";
import { SourceMatrix } from "./components/SourceMatrix";
import { StatusBar } from "./components/StatusBar";
import { Timeline } from "./components/Timeline";
import { ToolRail } from "./components/ToolRail";
import { downloadProject, parseProject } from "./io/project-file";
import {
  DEFAULT_WIRE_RADIUS,
  makeId,
  type ControlPointRef,
  type EditorTool,
  type EmiProject,
  type SourceModel,
  type Vec3,
  type WireModel,
} from "./model";
import { createSeedProject } from "./seed";
import {
  appendUnitWirePoints,
  moveWirePoint,
  normalizeUnitWire,
  translateWirePoints,
} from "./wire-geometry";
import {
  connectedWireIds,
  joinControlPoints,
  junctionForPoint,
  splitControlPoint,
  type TopologyResult,
} from "./wire-topology";

const updateWireInProject = (
  project: EmiProject,
  wireId: string,
  update: (wire: WireModel) => WireModel,
): EmiProject => ({
  ...project,
  wires: project.wires.map((wire) =>
    wire.id === wireId ? update(wire) : wire,
  ),
});

const withoutWireJunctions = (
  project: EmiProject,
  wireId: string,
): EmiProject["junctions"] =>
  project.junctions.flatMap((junction) => {
    const members = junction.members.filter(
      (member) => member.wireId !== wireId,
    );
    return members.length >= 2 ? [{ ...junction, members }] : [];
  });

const withoutPointJunctions = (
  project: EmiProject,
  wireId: string,
  pointIndex: number,
): EmiProject["junctions"] =>
  project.junctions.flatMap((junction) => {
    const members = junction.members.flatMap((member) => {
      if (member.wireId !== wireId) return [member];
      if (member.pointIndex === pointIndex) return [];
      return [{
        ...member,
        pointIndex:
          member.pointIndex > pointIndex
            ? member.pointIndex - 1
            : member.pointIndex,
      }];
    });
    return members.length >= 2 ? [{ ...junction, members }] : [];
  });

const withoutWireSourceReferences = (
  sources: SourceModel[],
  wireId: string,
): SourceModel[] =>
  sources.flatMap((source) => {
    if (source.wireId === wireId) return [];
    if (source.returnMode === "explicit" && source.returnWireId === wireId) {
      return [{
        ...source,
        returnMode: "remote" as const,
        returnWireId: undefined,
        returnEndpoint: undefined,
      }];
    }
    return [source];
  });

export default function App() {
  const [project, setProject] = useState<EmiProject>(createSeedProject);
  const [selectedWireId, setSelectedWireId] = useState<string | null>("wire-1");
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(
    "source-1",
  );
  const [selectedPoint, setSelectedPoint] = useState<number | null>(null);
  const [selectedPoints, setSelectedPoints] = useState<ControlPointRef[]>([]);
  const [activeTool, setActiveTool] = useState<EditorTool>("select");
  const [playing, setPlaying] = useState(false);
  const [stopped, setStopped] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [uiScale, setUiScale] = useState(1);
  const [fontSize, setFontSize] = useState(10);
  const panelPositions = useMemo(() => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    return {
      project: { x: 14, y: 14 },
      sources: { x: Math.max(430, width / 2 - 230), y: 14 },
      tools: { x: 14, y: 174 },
      inspector: { x: Math.max(720, width - 310), y: 150 },
      playback: {
        x: Math.max(250, width / 2 - 450),
        y: Math.max(500, height - 116),
      },
      display: { x: 14, y: Math.max(500, height - 150) },
      status: {
        x: Math.max(720, width - 310),
        y: 14,
      },
    };
  }, []);

  const selectedWire = useMemo(
    () =>
      project.wires.find((wire) => wire.id === selectedWireId) ?? null,
    [project.wires, selectedWireId],
  );
  const selectedWireSourceCount = useMemo(
    () =>
      selectedWireId
        ? project.sources.filter(
            (source) => source.wireId === selectedWireId,
          ).length
        : 0,
    [project.sources, selectedWireId],
  );

  useEffect(() => {
    if (!playing) return undefined;
    let frame = 0;
    let previous = performance.now();
    let accumulated = 0;
    const update = (now: number) => {
      const elapsed = Math.min(0.1, (now - previous) / 1000);
      previous = now;
      accumulated += elapsed;
      if (accumulated >= 1 / 18) {
        const step = accumulated;
        accumulated = 0;
        setProject((current) => ({
          ...current,
          timing: {
            ...current.timing,
            time:
              (current.timing.time +
                step * current.timing.playbackRate) %
              current.timing.timeWindow,
          },
        }));
      }
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const newProject = () => {
    const next = createSeedProject();
    setProject(next);
    setSelectedWireId(next.wires[0]?.id ?? null);
    setSelectedSourceId(next.sources[0]?.id ?? null);
    setSelectedPoint(null);
    setSelectedPoints([]);
    setActiveTool("select");
    setPlaying(false);
    setStopped(true);
    setNotice("New relational field study created.");
  };

  const openProject = async (file: File) => {
    try {
      const next = parseProject(await file.text());
      setProject(next);
      setSelectedWireId(next.wires[0]?.id ?? null);
      setSelectedSourceId(next.sources[0]?.id ?? null);
      setSelectedPoint(null);
      setSelectedPoints([]);
      setActiveTool("select");
      setPlaying(false);
      setStopped(true);
      setNotice(`${file.name} opened.`);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "The project could not be opened.",
      );
    }
  };

  const addWire = () => {
    const id = makeId("wire");
    const offset = project.wires.length * 0.28;
    const wire: WireModel = {
      id,
      name: `Wire ${project.wires.length + 1}`,
      pathType: "polyline",
      radius: DEFAULT_WIRE_RADIUS,
      color: "#f29b38",
      simulationEnabled: true,
      visible: true,
      showControlPoints: true,
      showElectric: true,
      showMagnetic: true,
      showComponents: true,
      componentLinesPerUnit: project.view.componentLinesPerUnit,
      points: normalizeUnitWire([
        { x: -0.5, y: 0, z: offset },
        { x: 0.5, y: 0, z: offset },
      ]),
    };
    setProject((current) => ({
      ...current,
      wires: [...current.wires, wire],
    }));
    setSelectedWireId(id);
    setSelectedPoint(null);
    setSelectedPoints([]);
    setActiveTool("draw");
    setNotice("Wire added. Click the grid to extend it.");
  };

  const addSource = (targetWireId?: string) => {
    const wireId =
      targetWireId ?? selectedWireId ?? project.wires[0]?.id;
    if (!wireId) {
      setNotice("Add a wire before adding an E source.");
      return;
    }
    const id = makeId("source");
    setProject((current) => {
      const nextNumber =
        current.sources.reduce((highest, source) => {
          const match = /^E(\d+)$/.exec(source.name);
          return match ? Math.max(highest, Number(match[1])) : highest;
        }, 0) + 1;
      const source: SourceModel = {
        id,
        name: `E${nextNumber}`,
        wireId,
        endpoint: "start",
        enabled: true,
        visible: true,
        returnMode: "remote",
        startTime: 0,
        mode: "steady",
        electronAction: "push",
        level: 1,
      };
      return {
        ...current,
        sources: [...current.sources, source],
      };
    });
    setSelectedSourceId(id);
    setNotice("E source and its remote return/reference attached.");
  };

  const setSelectedWireSourceAttached = (attached: boolean) => {
    if (!selectedWireId) return;
    if (attached) {
      if (selectedWireSourceCount === 0) addSource(selectedWireId);
      return;
    }

    const removedSourceIds = new Set(
      project.sources
        .filter((source) => source.wireId === selectedWireId)
        .map((source) => source.id),
    );
    setProject((current) => ({
      ...current,
      sources: current.sources.filter(
        (source) => source.wireId !== selectedWireId,
      ),
    }));
    if (selectedSourceId && removedSourceIds.has(selectedSourceId)) {
      setSelectedSourceId(
        project.sources.find(
          (source) => source.wireId !== selectedWireId,
        )?.id ?? null,
      );
    }
    setNotice("E source and return/reference removed; wire is now bare.");
  };

  const deleteSource = (id: string) => {
    const source = project.sources.find((candidate) => candidate.id === id);
    setProject((current) => ({
      ...current,
      sources: current.sources.filter((candidate) => candidate.id !== id),
    }));
    if (selectedSourceId === id) {
      setSelectedSourceId(
        project.sources.find((candidate) => candidate.id !== id)?.id ?? null,
      );
    }
    setNotice(`${source?.name ?? "E source"} and its return/reference removed.`);
  };

  const updateSource = (
    id: string,
    update: (source: SourceModel) => SourceModel,
  ) => {
    setProject((current) => ({
      ...current,
      sources: current.sources.map((source) =>
        source.id === id ? update(source) : source,
      ),
    }));
  };

  const updateSelectedWire = (update: (wire: WireModel) => WireModel) => {
    if (!selectedWireId) return;
    setProject((current) =>
      updateWireInProject(current, selectedWireId, update),
    );
  };

  const updatePoint = (wireId: string, pointIndex: number, point: Vec3) => {
    setProject((current) => {
      if (junctionForPoint(current, { wireId, pointIndex })) {
        setNotice("Split this joined control point before moving it.");
        return current;
      }
      return updateWireInProject(current, wireId, (wire) => ({
          ...wire,
          points: moveWirePoint(wire.points, pointIndex, point),
        }));
    });
    setSelectedPoint(pointIndex);
    setSelectedPoints([{ wireId, pointIndex }]);
  };

  const translateWire = (wireId: string, delta: Vec3) => {
    setProject((current) => {
      const connected = connectedWireIds(current, wireId);
      return {
        ...current,
        wires: current.wires.map((wire) =>
          connected.has(wire.id)
            ? { ...wire, points: translateWirePoints(wire.points, delta) }
            : wire,
        ),
      };
    });
  };

  const appendPoint = (wireId: string, point?: Vec3) => {
    setProject((current) =>
      updateWireInProject(current, wireId, (wire) => {
        const last = wire.points[wire.points.length - 1] ?? {
          x: 0,
          y: 0,
          z: 0,
        };
        const next = point ?? {
          x: last.x + 0.8,
          y: last.y,
          z: last.z,
        };
        const result = appendUnitWirePoints(wire.points, next);
        setSelectedPoint(result.selectedIndex);
        return { ...wire, points: result.points };
      }),
    );
  };

  const deleteSelection = () => {
    if (!selectedWireId) return;
    if (selectedPoint !== null && selectedWire && selectedWire.points.length > 2) {
      setProject((current) =>
        ({
          ...updateWireInProject(current, selectedWireId, (wire) => ({
            ...wire,
            points: normalizeUnitWire(
              wire.points.filter((_, index) => index !== selectedPoint),
            ),
          })),
          junctions: withoutPointJunctions(
            current,
            selectedWireId,
            selectedPoint,
          ),
        }),
      );
      setSelectedPoint(null);
      setSelectedPoints([]);
      return;
    }
    setProject((current) => ({
      ...current,
      wires: current.wires.filter((wire) => wire.id !== selectedWireId),
      sources: withoutWireSourceReferences(current.sources, selectedWireId),
      junctions: withoutWireJunctions(current, selectedWireId),
    }));
    const nextWire = project.wires.find((wire) => wire.id !== selectedWireId);
    setSelectedWireId(nextWire?.id ?? null);
    setSelectedPoint(null);
    setSelectedPoints([]);
  };

  const deleteSelectedWire = () => {
    if (!selectedWireId) return;
    setProject((current) => ({
      ...current,
      wires: current.wires.filter((wire) => wire.id !== selectedWireId),
      sources: withoutWireSourceReferences(current.sources, selectedWireId),
      junctions: withoutWireJunctions(current, selectedWireId),
    }));
    const nextWire = project.wires.find((wire) => wire.id !== selectedWireId);
    setSelectedWireId(nextWire?.id ?? null);
    setSelectedPoint(null);
    setSelectedPoints([]);
  };

  const applyTopologyResult = (result: TopologyResult) => {
    setNotice(result.message);
    if (!result.ok) return;
    setProject(result.project);
    setSelectedWireId(result.selectedWireId);
    setSelectedPoint(result.selectedPoint);
  };

  const splitSelectedPoint = () => {
    const selection =
      selectedPoints.length === 1
        ? selectedPoints[0]
        : selectedWireId && selectedPoint !== null
          ? { wireId: selectedWireId, pointIndex: selectedPoint }
          : null;
    if (!selection) {
      setNotice("Select one joined control point to split.");
      return;
    }
    const result = splitControlPoint(project, selection);
    applyTopologyResult(result);
    if (result.ok) setSelectedPoints([selection]);
  };

  const joinSelectedPoints = () => {
    if (selectedPoints.length !== 2) {
      setNotice("Hold Ctrl and select exactly two control points.");
      return;
    }
    const result = joinControlPoints(
      project,
      selectedPoints[0],
      selectedPoints[1],
      makeId("junction"),
    );
    applyTopologyResult(result);
    if (result.ok) setSelectedPoints([...selectedPoints]);
  };

  const selectControlPoint = (
    wireId: string,
    pointIndex: number,
    additive = false,
  ) => {
    const selection = { wireId, pointIndex };
    setSelectedWireId(wireId);
    setSelectedPoint(pointIndex);
    setSelectedPoints((current) => {
      if (!additive) return [selection];
      const exists = current.some(
        (point) =>
          point.wireId === selection.wireId &&
          point.pointIndex === selection.pointIndex,
      );
      if (exists) {
        return current.filter(
          (point) =>
            point.wireId !== selection.wireId ||
            point.pointIndex !== selection.pointIndex,
        );
      }
      return [...current, selection].slice(-2);
    });
    if (activeTool === "select") setActiveTool("move");
  };

  const changeTool = (tool: EditorTool) => {
    setActiveTool(tool);
  };

  return (
    <main className="app-shell">
      <section className="workspace">
        <SceneCanvas
          project={project}
          selectedWireId={selectedWireId}
          selectedPoint={selectedPoint}
          selectedPoints={selectedPoints}
          selectedSourceId={selectedSourceId}
          activeTool={activeTool}
          onSelectWire={(wireId) => {
            setSelectedWireId(wireId);
            setSelectedPoint(null);
            setSelectedPoints([]);
          }}
          onSelectPoint={selectControlPoint}
          onUpdatePoint={updatePoint}
          onTranslateWire={translateWire}
          onAppendPoint={appendPoint}
          onDeleteSelection={deleteSelection}
        />
      </section>

      <FloatingPanel
        title="EMI-Sim"
        initialPosition={panelPositions.project}
        uiScale={uiScale}
        fontSize={fontSize}
        className="floating-panel--project"
      >
        <Header
          projectName={project.name}
          onNew={newProject}
          onOpen={openProject}
          onSave={() => {
            downloadProject(project);
            setNotice("Project saved as a human-readable .emisim file.");
          }}
          onAddWire={addWire}
        />
      </FloatingPanel>

      <FloatingPanel
        title="E sources"
        initialPosition={panelPositions.sources}
        uiScale={uiScale}
        fontSize={fontSize}
        className="floating-panel--sources"
      >
        <SourceMatrix
          sources={project.sources}
          wires={project.wires}
          selectedSourceId={selectedSourceId}
          propagationSpeed={project.timing.propagationSpeed}
          onSelect={setSelectedSourceId}
          onAdd={() => addSource()}
          onDelete={deleteSource}
          onUpdate={updateSource}
          onPropagationSpeed={(propagationSpeed) =>
            setProject((current) => ({
              ...current,
              timing: { ...current.timing, propagationSpeed },
            }))
          }
        />
      </FloatingPanel>

      <FloatingPanel
        title="Wire tools"
        initialPosition={panelPositions.tools}
        uiScale={uiScale}
        fontSize={fontSize}
        className="floating-panel--tools"
      >
        <ToolRail
          activeTool={activeTool}
          joinEnabled={selectedPoints.length === 2}
          splitEnabled={Boolean(
            selectedWireId &&
              selectedPoint !== null &&
              junctionForPoint(project, {
                wireId: selectedWireId,
                pointIndex: selectedPoint,
              }),
          )}
          onChange={changeTool}
          onJoin={joinSelectedPoints}
          onSplit={splitSelectedPoint}
        />
      </FloatingPanel>

      <FloatingPanel
        title="Inspector"
        initialPosition={panelPositions.inspector}
        uiScale={uiScale}
        fontSize={fontSize}
        className="floating-panel--inspector"
      >
        <Inspector
          wire={selectedWire}
          sourceCount={selectedWireSourceCount}
          selectedPoint={selectedPoint}
          selectedPoints={selectedPoints}
          view={project.view}
          onSourceAttached={setSelectedWireSourceAttached}
          onSelectPoint={(index, additive) => {
            if (selectedWireId) {
              selectControlPoint(selectedWireId, index, additive);
            }
          }}
          onUpdateWire={updateSelectedWire}
          onUpdatePoint={(index, point) => {
            if (selectedWireId) updatePoint(selectedWireId, index, point);
          }}
          onTranslateWire={(delta) => {
            if (selectedWireId) translateWire(selectedWireId, delta);
          }}
          onAddPoint={() => {
            if (selectedWireId) appendPoint(selectedWireId);
          }}
          onDeleteWire={deleteSelectedWire}
          onView={(update) =>
            setProject((current) => ({
              ...current,
              view: { ...current.view, ...update },
            }))
          }
        />
      </FloatingPanel>

      <FloatingPanel
        title="Playback and fields"
        initialPosition={panelPositions.playback}
        uiScale={uiScale}
        fontSize={fontSize}
        className="floating-panel--playback"
      >
        <Timeline
          playing={playing}
          time={project.timing.time}
          timeWindow={project.timing.timeWindow}
          playbackRate={project.timing.playbackRate}
          view={project.view}
          onPlaying={(nextPlaying) => {
            setPlaying(nextPlaying);
            if (nextPlaying) setStopped(false);
          }}
          onStop={() => {
            setPlaying(false);
            setStopped(true);
            setProject((current) => ({
              ...current,
              timing: { ...current.timing, time: 0 },
            }));
          }}
          onTime={(time) =>
            setProject((current) => ({
              ...current,
              timing: { ...current.timing, time },
            }))
          }
          onPlaybackRate={(playbackRate) =>
            setProject((current) => ({
              ...current,
              timing: { ...current.timing, playbackRate },
            }))
          }
          onView={(update) =>
            setProject((current) => {
              const overallComponentDensity = update.componentLinesPerUnit;
              return {
                ...current,
                wires:
                  overallComponentDensity === undefined
                    ? current.wires
                    : current.wires.map((wire) => ({
                        ...wire,
                        componentLinesPerUnit: overallComponentDensity,
                      })),
                view: { ...current.view, ...update },
              };
            })
          }
        />
      </FloatingPanel>

      <FloatingPanel
        title="Display"
        initialPosition={panelPositions.display}
        uiScale={uiScale}
        fontSize={fontSize}
        className="floating-panel--display"
      >
        <DisplaySettings
          uiScale={uiScale}
          fontSize={fontSize}
          onUiScale={setUiScale}
          onFontSize={setFontSize}
        />
      </FloatingPanel>

      <FloatingPanel
        title="Status"
        initialPosition={panelPositions.status}
        uiScale={uiScale}
        fontSize={fontSize}
        className="floating-panel--status"
      >
        <StatusBar
          playing={playing}
          stopped={stopped}
          time={project.timing.time}
          playbackRate={project.timing.playbackRate}
          sources={project.sources}
          selectedSourceId={selectedSourceId}
          showResultant={project.view.showResultant}
        />
      </FloatingPanel>

      {notice && <div className="notice" role="status">{notice}</div>}
    </main>
  );
}
