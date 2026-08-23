import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import type {
  ControlPointRef,
  EditorTool,
  EmiProject,
  Vec3,
} from "../model";
import {
  evenlySpacedFractions,
  evaluateElectricOnWire,
  evaluateMagneticAt,
  fieldLineCount,
  magneticLoopRadius,
  magnitude,
  normalize,
  prepareField,
  vectorMath,
  type PathSample,
  type PreparedWire,
} from "../simulation/field-engine";
import { imaginaryGroundEndpointsForWire } from "../simulation/terminal-visuals";
import { isClosedWirePath, wireCentroid } from "../wire-geometry";

interface SceneCanvasProps {
  project: EmiProject;
  selectedWireId: string | null;
  selectedPoint: number | null;
  selectedPoints: ControlPointRef[];
  selectedSourceId: string | null;
  activeTool: EditorTool;
  onSelectWire: (wireId: string) => void;
  onSelectPoint: (
    wireId: string,
    pointIndex: number,
    additive: boolean,
  ) => void;
  onUpdatePoint: (wireId: string, pointIndex: number, point: Vec3) => void;
  onTranslateWire: (wireId: string, delta: Vec3) => void;
  onAppendPoint: (wireId: string, point: Vec3) => void;
  onDeleteSelection: () => void;
}

interface SceneState {
  project: EmiProject;
  selectedWireId: string | null;
  selectedPoint: number | null;
  activeTool: EditorTool;
}

const toThree = (point: Vec3): THREE.Vector3 =>
  new THREE.Vector3(point.x, point.y, point.z);

const toModel = (point: THREE.Vector3): Vec3 => ({
  x: point.x,
  y: point.y,
  z: point.z,
});

const disposeObject = (object: THREE.Object3D): void => {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    mesh.geometry?.dispose();
    const material = mesh.material;
    if (Array.isArray(material)) {
      material.forEach((entry) => entry.dispose());
    } else {
      material?.dispose();
    }
  });
};

const sampleAtFraction = (
  wire: PreparedWire,
  fraction: number,
): PathSample => {
  const target = Math.max(0, Math.min(1, fraction));
  const index = wire.samples.findIndex((sample) => sample.fraction >= target);
  if (index <= 0) return wire.samples[0];
  if (index < 0) return wire.samples[wire.samples.length - 1];
  const before = wire.samples[index - 1];
  const after = wire.samples[index];
  const span = Math.max(1e-6, after.fraction - before.fraction);
  const local = (target - before.fraction) / span;
  return {
    position: vectorMath.lerp(before.position, after.position, local),
    tangent: normalize(
      vectorMath.lerp(before.tangent, after.tangent, local),
    ),
    distance:
      before.distance + (after.distance - before.distance) * local,
    fraction: target,
  };
};

const createFieldLineBatch = (
  paths: Vec3[][],
  color: string,
  style: "solid" | "dashed",
  opacity: number,
): THREE.LineSegments | null => {
  const vertices: THREE.Vector3[] = [];
  paths.forEach((points) => {
    for (let index = 0; index < points.length - 1; index += 1) {
      vertices.push(toThree(points[index]), toThree(points[index + 1]));
    }
  });
  if (vertices.length < 2) return null;
  const geometry = new THREE.BufferGeometry().setFromPoints(
    vertices,
  );
  const material =
    style === "solid"
      ? new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity,
        })
      : new THREE.LineDashedMaterial({
          color,
          transparent: true,
          opacity,
          dashSize: 0.11,
          gapSize: 0.075,
        });
  const line = new THREE.LineSegments(geometry, material);
  if (style !== "solid") line.computeLineDistances();
  return line;
};

const createDottedPathBatch = (
  paths: Vec3[][],
  color: string,
  opacity: number,
): THREE.Points | null => {
  const points = paths.flatMap((path) =>
    path.filter((_, index) => index % 2 === 0).map(toThree),
  );
  if (points.length === 0) return null;
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.PointsMaterial({
    color,
    size: 0.036,
    sizeAttenuation: true,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  return new THREE.Points(geometry, material);
};

const orthogonalBasis = (tangent: Vec3): [Vec3, Vec3] => {
  const reference =
    Math.abs(tangent.y) < 0.85
      ? { x: 0, y: 1, z: 0 }
      : { x: 1, y: 0, z: 0 };
  const first = normalize(vectorMath.cross(tangent, reference));
  return [first, normalize(vectorMath.cross(tangent, first))];
};

const createLoopPoints = (
  center: Vec3,
  tangent: Vec3,
  radius: number,
  segments = 44,
): Vec3[] => {
  const [basisA, basisB] = orthogonalBasis(tangent);
  return Array.from({ length: segments + 1 }, (_, index) => {
    const angle = (index / segments) * Math.PI * 2;
    const offset = vectorMath.add(
      vectorMath.scale(basisA, Math.cos(angle) * radius),
      vectorMath.scale(basisB, Math.sin(angle) * radius),
    );
    return vectorMath.add(center, offset);
  });
};

const createImaginaryGroundTerminal = (
  position: Vec3,
  outwardDirection: Vec3,
): THREE.Group => {
  const group = new THREE.Group();
  group.position.copy(toThree(position));
  group.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    toThree(outwardDirection).normalize(),
  );

  const material = () =>
    new THREE.MeshStandardMaterial({
      color: "#55d5cf",
      emissive: "#167d7b",
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.35,
    });

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.18, 10),
    material(),
  );
  stem.position.y = 0.13;
  group.add(stem);

  [
    { width: 0.28, y: 0.23 },
    { width: 0.19, y: 0.28 },
    { width: 0.1, y: 0.33 },
  ].forEach(({ width, y }) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.024, 0.028),
      material(),
    );
    bar.position.y = y;
    group.add(bar);
  });

  return group;
};

const cancellationSegments = (
  points: Vec3[],
  prepared: ReturnType<typeof prepareField>,
  time: number,
): Vec3[][] => {
  const segments: Vec3[][] = [];
  let current: Vec3[] = [];

  points.forEach((point) => {
    if (evaluateMagneticAt(prepared, point, time).cancellation > 0.22) {
      current.push(point);
      return;
    }
    if (current.length >= 2) segments.push(current);
    current = [];
  });
  if (current.length >= 2) segments.push(current);
  return segments;
};

export const SceneCanvas = ({
  project,
  selectedWireId,
  selectedPoint,
  selectedPoints,
  selectedSourceId,
  activeTool,
  onSelectWire,
  onSelectPoint,
  onUpdatePoint,
  onTranslateWire,
  onAppendPoint,
  onDeleteSelection,
}: SceneCanvasProps) => {
  const selectedPointIsJoined =
    selectedWireId !== null &&
    selectedPoint !== null &&
    project.junctions.some((junction) =>
      junction.members.some(
        (member) =>
          member.wireId === selectedWireId &&
          member.pointIndex === selectedPoint,
      ),
    );
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const dynamicRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const stateRef = useRef<SceneState>({
    project,
    selectedWireId,
    selectedPoint,
    activeTool,
  });
  const callbacksRef = useRef({
    onSelectWire,
    onSelectPoint,
    onUpdatePoint,
    onTranslateWire,
    onAppendPoint,
    onDeleteSelection,
  });

  stateRef.current = {
    project,
    selectedWireId,
    selectedPoint,
    activeTool,
  };
  callbacksRef.current = {
    onSelectWire,
    onSelectPoint,
    onUpdatePoint,
    onTranslateWire,
    onAppendPoint,
    onDeleteSelection,
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#061321");
    scene.fog = new THREE.Fog("#061321", 11, 19);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 50);
    camera.position.set(3.2, 2.4, 4);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.className = "scene-canvas";
    host.prepend(renderer.domElement);
    rendererRef.current = renderer;

    const ambient = new THREE.HemisphereLight("#8dc8e7", "#07101b", 1.35);
    scene.add(ambient);
    const key = new THREE.DirectionalLight("#e9f7ff", 2.3);
    key.position.set(4, 8, 7);
    scene.add(key);
    const warm = new THREE.DirectionalLight("#f2a24b", 1.1);
    warm.position.set(-6, 2, 4);
    scene.add(warm);

    const grid = new THREE.GridHelper(16, 32, "#24435d", "#112b42");
    grid.position.y = -1.65;
    const gridMaterials = Array.isArray(grid.material)
      ? grid.material
      : [grid.material];
    gridMaterials.forEach((material) => {
      material.transparent = true;
      material.opacity = 0.62;
    });
    scene.add(grid);

    const axes = new THREE.AxesHelper(1.1);
    axes.position.set(-4.25, -1.58, 1.7);
    scene.add(axes);

    const dynamic = new THREE.Group();
    dynamic.name = "dynamic-scene";
    scene.add(dynamic);
    dynamicRef.current = dynamic;

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.minDistance = 3;
    orbit.maxDistance = 22;
    orbit.target.set(0, -0.1, 0);

    const transform = new TransformControls(camera, renderer.domElement);
    scene.add(transform.getHelper());
    transformRef.current = transform;
    transform.addEventListener("dragging-changed", (event) => {
      orbit.enabled = !event.value;
    });
    transform.addEventListener("mouseUp", () => {
      const object = transform.object;
      if (!object) return;
      const wireId = object.userData.wireId as string | undefined;
      const pointIndex = object.userData.pointIndex as number | undefined;
      if (wireId !== undefined && pointIndex !== undefined) {
        callbacksRef.current.onUpdatePoint(
          wireId,
          pointIndex,
          toModel(object.position),
        );
        return;
      }
      if (wireId !== undefined && object.userData.kind === "wire-move-group") {
        const origin = object.userData.origin as THREE.Vector3 | undefined;
        if (!origin) return;
        callbacksRef.current.onTranslateWire(
          wireId,
          toModel(object.position.clone().sub(origin)),
        );
      }
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const drawingPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const planePoint = new THREE.Vector3();

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || transform.dragging) return;
      const bounds = renderer.domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      const state = stateRef.current;

      const sceneHits = raycaster.intersectObjects(dynamic.children, true);
      const controlPointHits = sceneHits.filter(
        (hit) => hit.object.userData.kind === "control-point",
      );
      if (controlPointHits.length > 0) {
        const object = controlPointHits[0].object;
        callbacksRef.current.onSelectPoint(
          object.userData.wireId as string,
          object.userData.pointIndex as number,
          event.ctrlKey,
        );
        return;
      }

      const wireHits = sceneHits.filter(
        (hit) => hit.object.userData.kind === "wire",
      );
      if (
        wireHits.length > 0 &&
        (state.activeTool === "select" || state.activeTool === "move")
      ) {
        callbacksRef.current.onSelectWire(
          wireHits[0].object.userData.wireId as string,
        );
        return;
      }

      if (
        (state.activeTool === "draw" ||
          state.activeTool === "add-point") &&
        state.selectedWireId &&
        raycaster.ray.intersectPlane(drawingPlane, planePoint)
      ) {
        callbacksRef.current.onAppendPoint(
          state.selectedWireId,
          toModel(planePoint),
        );
        return;
      }

      if (state.activeTool === "delete") {
        callbacksRef.current.onDeleteSelection();
      }
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);

    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    let animationFrame = 0;
    const render = () => {
      orbit.update();
      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(render);
    };
    render();

    return () => {
      cancelAnimationFrame(animationFrame);
      observer.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      orbit.dispose();
      transform.dispose();
      renderer.dispose();
      host.removeChild(renderer.domElement);
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      transformRef.current = null;
      dynamicRef.current = null;
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    const dynamic = dynamicRef.current;
    const transform = transformRef.current;
    if (!scene || !dynamic || !transform) return;

    transform.detach();
    disposeObject(dynamic);
    dynamic.clear();

    const prepared = prepareField(project);
    const time = project.timing.time;
    let selectedPointObject: THREE.Mesh | null = null;
    let selectedWireObject: THREE.Object3D | null = null;

    prepared.wires.forEach((preparedWire) => {
      const wire = preparedWire.wire;
      const closed = isClosedWirePath(wire.points);
      const pivot = toThree(wireCentroid(wire.points));
      const wireGroup = new THREE.Group();
      wireGroup.name = `wire-group-${wire.id}`;
      wireGroup.position.copy(pivot);
      wireGroup.userData = {
        kind: "wire-move-group",
        wireId: wire.id,
        origin: pivot.clone(),
      };
      const wireContent = new THREE.Group();
      wireContent.position.copy(pivot).multiplyScalar(-1);
      wireGroup.add(wireContent);
      dynamic.add(wireGroup);
      if (wire.id === selectedWireId && selectedPoint === null) {
        selectedWireObject = wireGroup;
      }
      const sampledPoints = preparedWire.samples.map((sample) =>
        toThree(sample.position),
      );
      const curvePoints = closed ? sampledPoints.slice(0, -1) : sampledPoints;
      const curve = new THREE.CatmullRomCurve3(
        curvePoints,
        closed,
        wire.pathType === "polyline" ? "chordal" : "centripetal",
      );
      const geometry = new THREE.TubeGeometry(
        curve,
        Math.max(24, curvePoints.length * 2),
        wire.radius,
        12,
        closed,
      );
      const selected = wire.id === selectedWireId;
      const material = new THREE.MeshStandardMaterial({
        color: wire.color,
        roughness: 0.34,
        metalness: 0.58,
        emissive: selected ? wire.color : "#000000",
        emissiveIntensity: selected ? 0.2 : 0,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData = { kind: "wire", wireId: wire.id };
      if (wire.visible) {
        wireContent.add(mesh);
        const selectionGeometry = new THREE.TubeGeometry(
          curve,
          Math.max(24, curvePoints.length * 2),
          Math.max(0.055, wire.radius),
          8,
          closed,
        );
        const selectionMesh = new THREE.Mesh(
          selectionGeometry,
          new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
        );
        selectionMesh.userData = { kind: "wire", wireId: wire.id };
        wireContent.add(selectionMesh);
      }

      if (wire.showControlPoints) {
        wire.points.forEach((point, pointIndex) => {
          const pointSelected = selectedPoints.some(
            (selection) =>
              selection.wireId === wire.id &&
              selection.pointIndex === pointIndex,
          );
          const pointPrimary =
            selected && selectedPoint === pointIndex;
          const pointMesh = new THREE.Mesh(
            new THREE.SphereGeometry(pointSelected ? 0.105 : 0.082, 18, 12),
            new THREE.MeshStandardMaterial({
              color: pointPrimary
                ? "#ffd074"
                : pointSelected
                  ? "#52e0ff"
                  : "#67b9b7",
              emissive: pointSelected ? "#f29b38" : "#102a35",
              emissiveIntensity: pointSelected ? 0.62 : 0.2,
              roughness: 0.28,
              metalness: 0.4,
            }),
          );
          pointMesh.position.copy(toThree(point));
          pointMesh.userData = {
            kind: "control-point",
            wireId: wire.id,
            pointIndex,
          };
          wireContent.add(pointMesh);
          if (pointPrimary) selectedPointObject = pointMesh;
        });
      }

      const wireSources = project.sources.filter(
        (source) => source.wireId === wire.id && source.visible,
      );
      imaginaryGroundEndpointsForWire(wire.id, project.sources).forEach(
        (endpoint) => {
          const terminal =
            endpoint === "start"
              ? preparedWire.samples[0]
              : preparedWire.samples[preparedWire.samples.length - 1];
          const outwardDirection =
            endpoint === "start"
              ? vectorMath.scale(terminal.tangent, -1)
              : terminal.tangent;
          const groundTerminal = createImaginaryGroundTerminal(
            terminal.position,
            outwardDirection,
          );
          groundTerminal.userData = {
            kind: "imaginary-ground-terminal",
            wireId: wire.id,
            endpoint,
          };
          wireContent.add(groundTerminal);
        },
      );

      wireSources.forEach((source) => {
        const terminal =
          source.endpoint === "start"
            ? preparedWire.samples[0]
            : preparedWire.samples[preparedWire.samples.length - 1];
        const tangent =
          source.endpoint === "start"
            ? terminal.tangent
            : vectorMath.scale(terminal.tangent, -1);
        const terminalGroup = new THREE.Group();
        terminalGroup.position.copy(toThree(terminal.position));
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.17, 0.025, 10, 28),
          new THREE.MeshStandardMaterial({
            color:
              source.id === selectedSourceId ? "#ffd269" : "#ef9f3b",
            emissive: "#f0952f",
            emissiveIntensity: 0.45,
          }),
        );
        ring.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          toThree(tangent).normalize(),
        );
        terminalGroup.add(ring);
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 14, 10),
          new THREE.MeshBasicMaterial({ color: "#ffe29a" }),
        );
        terminalGroup.add(core);
        wireContent.add(terminalGroup);
      });

      (prepared.sourcesByWire.get(wire.id) ?? [])
        .filter((path) => path.source.enabled)
        .forEach((path) => {
          const source = path.source;
          const elapsed = Math.max(0, time - source.startTime);
          const frontFraction = Math.min(
            1,
            (elapsed * project.timing.propagationSpeed) /
              preparedWire.totalLength,
          );
          if (
            project.view.showElectric &&
            wire.showElectric &&
            frontFraction < 1
          ) {
            const pathFraction =
              path.endpoint === "start"
                ? frontFraction
                : 1 - frontFraction;
            const front = sampleAtFraction(preparedWire, pathFraction);
            const marker = new THREE.Mesh(
              new THREE.TorusGeometry(
                wire.radius * 1.55,
                Math.max(0.012, wire.radius * 0.22),
                8,
                28,
              ),
              new THREE.MeshBasicMaterial({
                color: "#ffe45f",
                transparent: true,
                opacity: 0.9,
                depthWrite: false,
              }),
            );
            marker.position.copy(toThree(front.position));
            marker.quaternion.setFromUnitVectors(
              new THREE.Vector3(0, 0, 1),
              toThree(front.tangent).normalize(),
            );
            wireContent.add(marker);
          }
        });

      if (project.view.showElectric && wire.showElectric) {
        const step = Math.max(
          2,
          Math.floor(preparedWire.samples.length / 18),
        );
        for (
          let sampleIndex = 0;
          sampleIndex < preparedWire.samples.length;
          sampleIndex += step
        ) {
          const sample = preparedWire.samples[sampleIndex];
          const electric = evaluateElectricOnWire(
            prepared,
            preparedWire,
            sample,
            time,
          );
          if (electric.magnitude <= 0.015) continue;
          const direction = toThree(normalize(electric.vector));
          const intensity = Math.min(1, electric.magnitude);
          const color = new THREE.Color("#d98224").lerp(
            new THREE.Color("#ffe85a"),
            intensity,
          );
          const arrow = new THREE.ArrowHelper(
            direction,
            toThree(sample.position),
            0.18 + 0.15 * intensity,
            color.getHex(),
            0.07,
            0.045,
          );
          wireContent.add(arrow);
        }
      }
    });

    if (project.view.showMagnetic && prepared.wires.length > 0) {
      if (project.view.showResultant) {
        const resultantLoops: Vec3[][] = [];
        const cancellationArcs: Vec3[][] = [];
        prepared.wires
          .filter(
            (wire) =>
              wire.wire.simulationEnabled && wire.wire.showMagnetic,
          )
          .forEach((wire) => {
            const loopCount = fieldLineCount(
              wire.totalLength,
              project.view.resultantLinesPerUnit,
            );
            const anchorFractions = evenlySpacedFractions(
              loopCount,
              project.view.separateFieldPositions ? 0.75 : 0.5,
            );
            const loopSegments =
              loopCount > 300 ? 16 : loopCount > 120 ? 24 : 32;
            anchorFractions.forEach((fraction) => {
              const anchor = sampleAtFraction(wire, fraction);
              const [basisA] = orthogonalBasis(anchor.tangent);
              const probe = vectorMath.add(
                anchor.position,
                vectorMath.scale(basisA, wire.wire.radius + 0.22),
              );
              const evaluation = evaluateMagneticAt(prepared, probe, time);
              if (evaluation.magnitude <= 0.015) return;

              const points = createLoopPoints(
                anchor.position,
                anchor.tangent,
                magneticLoopRadius(
                  evaluation.magnitude,
                  wire.wire.radius,
                ),
                loopSegments,
              );
              resultantLoops.push(points);

              if (project.view.showCancellation) {
                cancellationArcs.push(
                  ...cancellationSegments(points, prepared, time),
                );
              }
            });
          });
        const resultantLine = createFieldLineBatch(
          resultantLoops,
          "#27e0c1",
          "solid",
          0.94,
        );
        if (resultantLine) dynamic.add(resultantLine);
        const cancellationLine = createFieldLineBatch(
          cancellationArcs,
          "#a7b0b9",
          "dashed",
          0.82,
        );
        if (cancellationLine) dynamic.add(cancellationLine);
      }

      if (project.view.showComponents) {
        prepared.sourcePaths
          .filter((path) => path.source.enabled)
          .forEach((path) => {
            const source = path.source;
            const wire = prepared.wires.find(
              (candidate) => candidate.wire.id === path.wireId,
            );
            if (
              !wire ||
              !wire.wire.showMagnetic ||
              !wire.wire.showComponents
            ) {
              return;
            }
            const loopCount = fieldLineCount(
              wire.totalLength,
              wire.wire.componentLinesPerUnit,
            );
            const anchorFractions = evenlySpacedFractions(
              loopCount,
              project.view.separateFieldPositions ? 0.25 : 0.5,
            );
            const loopSegments =
              loopCount > 300 ? 16 : loopCount > 120 ? 24 : 32;
            const componentLoops: Vec3[][] = [];
            anchorFractions.forEach((fraction) => {
              const anchor = sampleAtFraction(wire, fraction);
              const [basisA] = orthogonalBasis(anchor.tangent);
              const probe = vectorMath.add(
                anchor.position,
                vectorMath.scale(basisA, wire.wire.radius + 0.22),
              );
              const evaluation = evaluateMagneticAt(
                prepared,
                probe,
                time,
                source.id,
              );
              if (evaluation.magnitude <= 0.015) return;
              const points = createLoopPoints(
                anchor.position,
                anchor.tangent,
                magneticLoopRadius(
                  evaluation.magnitude,
                  wire.wire.radius,
                ),
                loopSegments,
              );
              componentLoops.push(points);
            });
            const line = createDottedPathBatch(
              componentLoops,
              source.id === selectedSourceId ? "#ee70ff" : "#a94fd6",
              source.id === selectedSourceId
                ? 0.98
                : project.view.componentOpacity,
            );
            if (line) dynamic.add(line);
          });
      }
    }

    if (
      selectedPointObject &&
      activeTool === "move" &&
      !selectedPointIsJoined
    ) {
      transform.attach(selectedPointObject);
      transform.setMode("translate");
      transform.setSize(0.72);
    } else if (selectedWireObject && activeTool === "move") {
      transform.attach(selectedWireObject);
      transform.setMode("translate");
      transform.setSize(0.82);
    }
  }, [
    activeTool,
    project,
    selectedPoint,
    selectedPoints,
    selectedPointIsJoined,
    selectedSourceId,
    selectedWireId,
  ]);

  return (
    <div className="scene-host" ref={hostRef}>
      <div className="canvas-hint">
        {activeTool === "draw" || activeTool === "add-point"
          ? "Click the grid to add a control point"
          : activeTool === "move"
            ? selectedPoint === null
              ? "Drag the selected wire's XYZ handles to move the whole wire"
              : selectedPointIsJoined
                ? "Split this junction before moving the point independently"
                : "Drag the point; adjacent spans remain 1 L*"
            : "Ctrl-click two points to join · Drag to orbit · Wheel to zoom"}
      </div>
      <div className="field-legend">
        <div>
          <span className="legend-line dotted" />
          Component (original)
        </div>
        <div>
          <span className="legend-line dashed" />
          Cancellation
        </div>
        <div>
          <span className="legend-line solid" />
          Resultant (vector sum)
        </div>
        <div className="strength-label">Relative B* strength</div>
        <div className="diameter-scale">
          <span>Low</span>
          <i className="diameter-circle is-small" />
          <span>→</span>
          <i className="diameter-circle is-large" />
          <span>High</span>
        </div>
      </div>
    </div>
  );
};
