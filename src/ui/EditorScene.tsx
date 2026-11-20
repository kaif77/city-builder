import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { brushSize } from '../engine/terrainTools';
import type { TerrainWorld } from '../engine/world';
import type { MapEdgeKind, MapSide } from '../engine/mapEditor';
import { buildChunkMesh, buildSkirtMesh, buildWaterMesh, rayHitTerrain, type MeshData } from '../render/terrainMesh';

/**
 * The map editor's ground (`map-editor.md` §5, §12, §16).
 *
 * It draws the game's own terrain chunks — same builders, same lighting, same water — from the map's
 * arrays, plus the three things only the editor has: the start marker, the edge-link stubs, and the
 * green/red cell under the pointer. Nothing simulates; a stroke only marks chunks dirty.
 */

export interface EditorCell {
  x: number;
  z: number;
}

export interface EditorSceneProps {
  world: TerrainWorld;
  edges: Array<{ side: MapSide; cell: number; kind: MapEdgeKind }>;
  start: EditorCell;
  brushKey: string;
  cursor: EditorCell | null;
  /** null: a terrain tool, always allowed (the editor is free and unlocked). */
  allowed: boolean | null;
  onCursor: (cell: EditorCell | null) => void;
  onDown: (cell: EditorCell) => void;
  onTick: (cell: EditorCell) => void;
  onUp: () => void;
}

const SKY = 0xa9cfe0;

function geometryOf(data: MeshData): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
  return geometry;
}

export function EditorScene(props: EditorSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(props);
  stateRef.current = props;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const world = stateRef.current.world;
    const m = world.cellMeters;
    const mapMeters = world.size * m;
    const half = mapMeters / 2;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      // No WebGL (a test environment, or an old browser): the screen still works, the map is not drawn.
      mount.dataset.noWebgl = 'true';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.setAttribute('aria-label', 'map');
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(SKY);
    scene.fog = new THREE.Fog(SKY, mapMeters * 1.6, mapMeters * 4.2);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.5, mapMeters * 8);
    scene.add(new THREE.HemisphereLight(0xeef4ff, 0x4a5838, 0.85));
    const sun = new THREE.DirectionalLight(0xfff0d2, 2.4);
    sun.position.set(-0.7, 0.55, -0.45).multiplyScalar(1000);
    scene.add(sun);

    const groundMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    const waterMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      roughness: 0.62,
      metalness: 0,
      depthWrite: false,
    });
    const skirtMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    const groundGroup = new THREE.Group();
    const waterGroup = new THREE.Group();
    scene.add(groundGroup, waterGroup);

    const chunkCount = world.chunksPerSide * world.chunksPerSide;
    const groundMeshes: Array<THREE.Mesh | null> = new Array(chunkCount).fill(null);
    const waterMeshes: Array<THREE.Mesh | null> = new Array(chunkCount).fill(null);

    const disposeMesh = (mesh: THREE.Mesh | null) => {
      if (!mesh) return;
      mesh.geometry.dispose();
      mesh.removeFromParent();
    };

    const rebuildChunk = (index: number) => {
      const cx = index % world.chunksPerSide;
      const cz = Math.floor(index / world.chunksPerSide);
      disposeMesh(groundMeshes[index]);
      const ground = new THREE.Mesh(geometryOf(buildChunkMesh(world, cx, cz)), groundMaterial);
      groundGroup.add(ground);
      groundMeshes[index] = ground;
      disposeMesh(waterMeshes[index]);
      const waterData = buildWaterMesh(world, cx, cz);
      if (waterData) {
        const water = new THREE.Mesh(geometryOf(waterData), waterMaterial);
        water.renderOrder = 2;
        waterGroup.add(water);
        waterMeshes[index] = water;
      } else {
        waterMeshes[index] = null;
      }
    };

    for (let index = 0; index < chunkCount; index += 1) rebuildChunk(index);
    const skirt = new THREE.Mesh(geometryOf(buildSkirtMesh(world)), skirtMaterial);
    scene.add(skirt);

    // ---- Markers: the start flag and one stub per edge link --------------
    const markerGroup = new THREE.Group();
    scene.add(markerGroup);
    const flagMaterial = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.7 });
    const pennantMaterial = new THREE.MeshStandardMaterial({ color: 0xd9542f, roughness: 0.6 });
    const roadStubMaterial = new THREE.MeshStandardMaterial({ color: 0x5b5b58, roughness: 0.9 });
    const waterStubMaterial = new THREE.MeshStandardMaterial({ color: 0x3f7fa8, roughness: 0.4 });
    let markerSignature = '';

    const cellCenter = (x: number, z: number) => ({
      x: (x + 0.5) * m - half,
      z: (z + 0.5) * m - half,
      y: world.heightAt(x + 0.5, z + 0.5),
    });

    const rebuildMarkers = () => {
      markerSignature = JSON.stringify([stateRef.current.edges, stateRef.current.start]);
      for (const child of [...markerGroup.children]) {
        child.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            node.geometry.dispose();
          }
        });
        child.removeFromParent();
      }
      const { edges, start } = stateRef.current;
      const at = cellCenter(start.x, start.z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 26, 6), flagMaterial);
      pole.position.set(at.x, at.y + 13, at.z);
      const pennant = new THREE.Mesh(new THREE.ConeGeometry(6, 13, 4), pennantMaterial);
      pennant.rotation.z = -Math.PI / 2;
      pennant.position.set(at.x + 6, at.y + 23, at.z);
      markerGroup.add(pole, pennant);
      for (const edge of edges) {
        const along = (edge.cell + 0.5) * m;
        const x = edge.side === 'w' ? -half : edge.side === 'e' ? half : along - half;
        const z = edge.side === 'n' ? -half : edge.side === 's' ? half : along - half;
        const stub = new THREE.Mesh(
          new THREE.BoxGeometry(m * 0.9, 0.5, m * 0.9),
          edge.kind === 'road' ? roadStubMaterial : waterStubMaterial,
        );
        const ground = world.heightAt(
          Math.min(world.size - 0.5, Math.max(0.5, (x + half) / m)),
          Math.min(world.size - 0.5, Math.max(0.5, (z + half) / m)),
        );
        stub.position.set(x, ground + 0.3, z);
        markerGroup.add(stub);
      }
    };
    rebuildMarkers();

    // ---- The cell under the pointer --------------------------------------
    // A one-cell fill plus a brush-sized outline. A single big translucent quad used to read as an
    // unexplained pale rectangle against the far edge of the map (owner report 2026-11-19), so the
    // fill stays one cell and the brush is shown by its rim.
    const previewGroup = new THREE.Group();
    const previewMaterial = new THREE.MeshBasicMaterial({
      color: 0x2f8f46,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const outlineMaterial = new THREE.LineBasicMaterial({ color: 0x2f8f46, transparent: true, opacity: 0.9 });
    const previewFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), previewMaterial);
    const outlineGeometry = new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1));
    const previewOutline = new THREE.LineSegments(outlineGeometry, outlineMaterial);
    previewFill.rotation.x = -Math.PI / 2;
    previewOutline.rotation.x = -Math.PI / 2;
    previewFill.renderOrder = 3;
    previewOutline.renderOrder = 4;
    previewGroup.add(previewFill, previewOutline);
    previewGroup.visible = false;
    scene.add(previewGroup);
    const updatePreview = () => {
      const { cursor, allowed, brushKey } = stateRef.current;
      if (!cursor) {
        previewGroup.visible = false;
        return;
      }
      const cells = allowed === null ? Math.max(1, brushSize(brushKey).cells) : 1;
      const at = cellCenter(cursor.x, cursor.z);
      previewGroup.visible = true;
      previewGroup.position.set(at.x, at.y + 0.25, at.z);
      previewFill.scale.set(m * 0.94, m * 0.94, 1);
      previewOutline.scale.set(cells * m * 0.94, cells * m * 0.94, 1);
      const tint = allowed === false ? 0xb03a3a : allowed === true ? 0x2f8f46 : 0x2f8f46;
      previewMaterial.color.set(tint);
      previewMaterial.opacity = allowed === null ? 0.18 : 0.34;
      outlineMaterial.color.set(tint);
      outlineMaterial.opacity = allowed === null ? 0.55 : 0.95;
    };

    // ---- Camera ----------------------------------------------------------
    const rig = { x: 0, z: 0, dist: mapMeters * 1.75 };
    const tilt = 1.02;
    const applyCamera = () => {
      const height = rig.dist * Math.sin(tilt);
      camera.position.set(rig.x, height, rig.z + rig.dist * Math.cos(tilt));
      camera.lookAt(rig.x, 0, rig.z);
    };
    applyCamera();

    const resize = () => {
      const width = mount.clientWidth || 1;
      const height = mount.clientHeight || 1;
      renderer.setSize(width, height, true);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    observer?.observe(mount);

    // A test hook, like the game scene's `__terra`: where a cell lands on screen, and the ground itself.
    // A browser test cannot guess a cell from a pixel, so the editor hands its own mapping out.
    const debug = {
      world,
      size: world.size,
      project: (x: number, z: number) => {
        const at = cellCenter(x, z);
        camera.updateMatrixWorld();
        const point = new THREE.Vector3(at.x, at.y, at.z).project(camera);
        const rect = renderer.domElement.getBoundingClientRect();
        return {
          x: rect.left + ((point.x + 1) / 2) * rect.width,
          y: rect.top + ((1 - point.y) / 2) * rect.height,
        };
      },
      heightAt: (x: number, z: number) => world.heightAt(x + 0.5, z + 0.5),
      waterAt: (x: number, z: number) => world.waterLevels[z * world.size + x],
      start: () => ({ ...stateRef.current.start }),
    };
    (window as unknown as { __editor?: unknown }).__editor = debug;

    // ---- Pointer ---------------------------------------------------------
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pointer = { x: 0, y: 0, inside: false };
    let holding = false;
    let panning: { x: number; y: number } | null = null;
    const touches = new Map<number, { x: number; y: number }>();
    let pinchDistance = 0;

    const cellAt = (clientX: number, clientY: number): EditorCell | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = rayHitTerrain(world, raycaster.ray.origin, raycaster.ray.direction);
      if (!hit) return null;
      const x = Math.min(world.size - 1, Math.max(0, Math.floor(hit.x)));
      const z = Math.min(world.size - 1, Math.max(0, Math.floor(hit.z)));
      return { x, z };
    };

    let lastTick = performance.now();
    let tickCell: EditorCell | null = null;

    const onPointerMove = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.inside = true;
      if (event.pointerType === 'touch') {
        if (touches.has(event.pointerId)) touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touches.size >= 2) {
          const [a, b] = [...touches.values()];
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinchDistance > 0) {
            rig.dist = Math.min(mapMeters * 2.4, Math.max(mapMeters * 0.1, rig.dist * (pinchDistance / distance)));
          }
          pinchDistance = distance;
          holding = false;
          stateRef.current.onCursor(null);
          return;
        }
      }
      if (panning) {
        const dx = event.clientX - panning.x;
        const dy = event.clientY - panning.y;
        const scale = rig.dist * 0.0018;
        rig.x = Math.min(half, Math.max(-half, rig.x - dx * scale));
        rig.z = Math.min(half, Math.max(-half, rig.z - dy * scale));
        panning = { x: event.clientX, y: event.clientY };
        return;
      }
      const cell = cellAt(event.clientX, event.clientY);
      stateRef.current.onCursor(cell);
      if (holding && cell) {
        tickCell = cell;
        const now = performance.now();
        const dt = Math.min(0.25, (now - lastTick) / 1000);
        lastTick = now;
        stateRef.current.onTick(cell);
        void dt;
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      renderer.domElement.setPointerCapture(event.pointerId);
      if (event.pointerType === 'touch') {
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touches.size >= 2) {
          panning = null;
          holding = false;
          pinchDistance = 0;
          return;
        }
      }
      if (event.button === 1 || event.button === 2 || event.shiftKey) {
        panning = { x: event.clientX, y: event.clientY };
        return;
      }
      const cell = cellAt(event.clientX, event.clientY);
      if (!cell) return;
      holding = true;
      tickCell = cell;
      lastTick = performance.now();
      stateRef.current.onDown(cell);
    };

    const endStroke = (event?: PointerEvent) => {
      if (event && event.pointerType === 'touch') {
        touches.delete(event.pointerId);
        if (touches.size < 2) pinchDistance = 0;
      }
      panning = null;
      if (!holding) return;
      holding = false;
      tickCell = null;
      stateRef.current.onUp();
    };

    const onPointerLeave = () => {
      pointer.inside = false;
      stateRef.current.onCursor(null);
    };
    const onContextMenu = (event: Event) => event.preventDefault();

    const element = renderer.domElement;
    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointerup', endStroke);
    element.addEventListener('pointercancel', endStroke);
    element.addEventListener('pointerleave', onPointerLeave);
    element.addEventListener('contextmenu', onContextMenu);
    element.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        const factor = Math.exp(event.deltaY * 0.0012);
        rig.dist = Math.min(mapMeters * 2.4, Math.max(mapMeters * 0.1, rig.dist * factor));
      },
      { passive: false },
    );

    // ---- Frame loop ------------------------------------------------------
    let frame = 0;
    let stopped = false;
    const loop = () => {
      if (stopped) return;
      frame = requestAnimationFrame(loop);
      if (world.dirtyChunks.size > 0) {
        for (const index of world.dirtyChunks) rebuildChunk(index);
        world.dirtyChunks.clear();
      }
      if (JSON.stringify([stateRef.current.edges, stateRef.current.start]) !== markerSignature) rebuildMarkers();
      updatePreview();
      applyCamera();
      renderer.render(scene, camera);
    };
    loop();

    // A moving pointer over a held stroke must keep ticking even between pointer events.
    let tickTimer = 0;
    if (typeof window !== 'undefined') {
      tickTimer = window.setInterval(() => {
        if (holding && tickCell) stateRef.current.onTick(tickCell);
      }, 90);
    }

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.clearInterval(tickTimer);
      observer?.disconnect();
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointerup', endStroke);
      element.removeEventListener('pointercancel', endStroke);
      element.removeEventListener('pointerleave', onPointerLeave);
      element.removeEventListener('contextmenu', onContextMenu);
      for (let index = 0; index < chunkCount; index += 1) {
        disposeMesh(groundMeshes[index]);
        disposeMesh(waterMeshes[index]);
      }
      skirt.geometry.dispose();
      groundMaterial.dispose();
      waterMaterial.dispose();
      skirtMaterial.dispose();
      previewFill.geometry.dispose();
      outlineGeometry.dispose();
      previewMaterial.dispose();
      outlineMaterial.dispose();
      flagMaterial.dispose();
      pennantMaterial.dispose();
      roadStubMaterial.dispose();
      waterStubMaterial.dispose();
      const holder = window as unknown as { __editor?: unknown };
      if (holder.__editor === debug) delete holder.__editor;
      renderer.dispose();
      element.remove();
    };
  }, []);

  return <div className="editor-scene" ref={mountRef} data-testid="editor-scene" />;
}
