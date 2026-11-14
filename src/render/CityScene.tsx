import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { DemoWorld } from '../engine/demoWorld';
import { previewForTool, type PreviewResult, type TileCoord } from '../engine/preview';
import type { ClockState } from '../engine/clock';
import { clampTarget, clampTilt, clampZoom } from './camera';

const GREEN = 0x35c26a;
const RED = 0xe04949;

interface Props {
  world: DemoWorld;
  revision: number;
  armedTool: string | null;
  clock: ClockState;
  onPreview: (result: PreviewResult | null, x: number, y: number) => void;
  onTileClick: (tile: TileCoord) => void;
  onCancel: () => void;
}

interface CameraRig {
  targetX: number;
  targetZ: number;
  zoom: number;
  tilt: number;
  yaw: number;
}

interface SceneContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  buildings: THREE.Group;
  preview: THREE.Group;
  previewBase: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  previewHatch: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  raycaster: THREE.Raycaster;
  groundPlane: THREE.Plane;
  rig: CameraRig;
  keys: Set<string>;
  dragging: 'none' | 'rotate' | 'pan';
  lastPointer: { x: number; y: number };
  size: number;
}

function makeHatchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 7;
    for (let i = -64; i < 128; i += 22) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 64, 64);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

function disposeGroup(group: THREE.Group): void {
  for (const child of [...group.children]) {
    group.remove(child);
    child.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        const material = node.material;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material.dispose();
      }
    });
  }
}

export function CityScene({
  world,
  revision,
  armedTool,
  clock,
  onPreview,
  onTileClick,
  onCancel,
}: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ctxRef = useRef<SceneContext | null>(null);
  const rebuildRef = useRef<() => void>(() => undefined);
  const lightRef = useRef<(clock: ClockState) => void>(() => undefined);
  const propsRef = useRef({ world, armedTool, clock, onPreview, onTileClick, onCancel });
  propsRef.current = { world, armedTool, clock, onPreview, onTileClick, onCancel };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }

    const size = propsRef.current.world.size;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9fc4d6);
    scene.fog = new THREE.Fog(0x9fc4d6, size * 2.2, size * 6);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 5000);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xf3f7ff, 0x3a4a3a, 1.05);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.25);
    sun.position.set(-size, size * 1.6, size * 0.8);
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshStandardMaterial({ color: 0x7fae6a, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const grid = new THREE.GridHelper(size, size, 0x5c7f4d, 0x6f9960);
    grid.position.y = 0.01;
    scene.add(grid);

    const terrain = new THREE.Group();
    scene.add(terrain);
    for (let x = 0; x < size; x += 1) {
      for (let z = 0; z < size; z += 1) {
        const tile = propsRef.current.world.tile(x, z);
        if (tile?.terrain === 'water') {
          const water = new THREE.Mesh(
            new THREE.PlaneGeometry(1, 1),
            new THREE.MeshStandardMaterial({ color: 0x3f7fa8, roughness: 0.35, metalness: 0.15 }),
          );
          water.rotation.x = -Math.PI / 2;
          water.position.set(x - size / 2 + 0.5, 0.03, z - size / 2 + 0.5);
          terrain.add(water);
        }
      }
    }

    const buildings = new THREE.Group();
    scene.add(buildings);

    const hatch = makeHatchTexture();
    const preview = new THREE.Group();
    preview.visible = false;
    const previewBase = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.96),
      new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    previewBase.rotation.x = -Math.PI / 2;
    previewBase.position.y = 0.06;
    const previewHatch = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.96),
      new THREE.MeshBasicMaterial({ map: hatch, transparent: true, opacity: 0.7, depthWrite: false }),
    );
    previewHatch.rotation.x = -Math.PI / 2;
    previewHatch.position.y = 0.07;
    preview.add(previewBase, previewHatch);
    scene.add(preview);

    const rig: CameraRig = { targetX: 0, targetZ: 0, zoom: size * 1.7, tilt: 53, yaw: Math.PI * 0.22 };

    const context: SceneContext = {
      renderer,
      scene,
      camera,
      buildings,
      preview,
      previewBase,
      previewHatch,
      raycaster: new THREE.Raycaster(),
      groundPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
      rig,
      keys: new Set<string>(),
      dragging: 'none',
      lastPointer: { x: 0, y: 0 },
      size,
    };
    ctxRef.current = context;

    const applyRig = () => {
      const half = size / 2;
      rig.zoom = clampZoom(rig.zoom);
      rig.tilt = clampTilt(rig.tilt);
      rig.targetX = clampTarget(rig.targetX + half, size) - half;
      rig.targetZ = clampTarget(rig.targetZ + half, size) - half;
      const tiltRad = (rig.tilt * Math.PI) / 180;
      const horizontal = Math.cos(tiltRad) * rig.zoom;
      camera.position.set(
        rig.targetX + Math.sin(rig.yaw) * horizontal,
        Math.sin(tiltRad) * rig.zoom,
        rig.targetZ + Math.cos(rig.yaw) * horizontal,
      );
      camera.lookAt(rig.targetX, 0, rig.targetZ);
    };

    const resize = () => {
      const width = mount.clientWidth || 1;
      const height = mount.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();
    applyRig();

    const rebuild = () => {
      disposeGroup(buildings);
      const current = propsRef.current.world;
      for (const tile of current.buildings()) {
        const height = tile.height ?? 1;
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.86, height, 0.86),
          new THREE.MeshStandardMaterial({ color: tile.color ?? 0xcccccc, roughness: 0.85 }),
        );
        mesh.position.set(tile.x - size / 2 + 0.5, height / 2 + 0.02, tile.z - size / 2 + 0.5);
        buildings.add(mesh);
        if (tile.protected) {
          const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(mesh.geometry),
            new THREE.LineBasicMaterial({ color: 0xe6c15a }),
          );
          edges.position.copy(mesh.position);
          buildings.add(edges);
        }
      }
    };
    rebuildRef.current = rebuild;
    rebuild();

    lightRef.current = (current: ClockState) => {
      const preset = current.fixedPreset;
      const minute = current.minute;
      let dark = preset === 'night' || (!preset && (minute < 330 || minute >= 1230));
      let warm = preset === 'evening' || (!preset && minute >= 1080 && minute < 1230);
      if (!current.cycleOn && preset) {
        dark = preset === 'night';
        warm = preset === 'evening';
      }
      const color = dark ? 0x223046 : warm ? 0xd9a878 : 0x9fc4d6;
      (scene.background as THREE.Color).setHex(color);
      if (scene.fog) scene.fog.color.setHex(color);
      sun.intensity = dark ? 0.35 : warm ? 0.9 : 1.25;
      hemi.intensity = dark ? 0.5 : 1.05;
    };
    lightRef.current(clock);

    const tileAt = (event: PointerEvent): TileCoord | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      context.raycaster.setFromCamera(ndc, camera);
      const point = new THREE.Vector3();
      const hit = context.raycaster.ray.intersectPlane(context.groundPlane, point);
      if (!hit) return null;
      const x = Math.floor(point.x + size / 2);
      const z = Math.floor(point.z + size / 2);
      if (x < 0 || z < 0 || x >= size || z >= size) return null;
      return { x, z };
    };

    const updatePreview = (event: PointerEvent) => {
      const tool = propsRef.current.armedTool;
      if (!tool) {
        context.preview.visible = false;
        propsRef.current.onPreview(null, event.clientX, event.clientY);
        return;
      }
      const tile = tileAt(event);
      if (!tile) {
        context.preview.visible = false;
        propsRef.current.onPreview(null, event.clientX, event.clientY);
        return;
      }
      const result = previewForTool(tool, tile, propsRef.current.world);
      context.preview.visible = true;
      context.preview.position.set(tile.x - size / 2 + 0.5, 0, tile.z - size / 2 + 0.5);
      context.previewBase.material.color.setHex(result.allowed ? GREEN : RED);
      context.previewHatch.visible = !result.allowed;
      propsRef.current.onPreview(result, event.clientX, event.clientY);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (context.dragging === 'rotate') {
        const dx = event.clientX - context.lastPointer.x;
        const dy = event.clientY - context.lastPointer.y;
        rig.yaw -= dx * 0.005;
        rig.tilt = clampTilt(rig.tilt + dy * 0.2);
        context.lastPointer = { x: event.clientX, y: event.clientY };
        applyRig();
        return;
      }
      if (context.dragging === 'pan') {
        const dx = event.clientX - context.lastPointer.x;
        const dy = event.clientY - context.lastPointer.y;
        const factor = rig.zoom * 0.0018;
        rig.targetX -= (Math.cos(rig.yaw) * dx - Math.sin(rig.yaw) * dy) * factor;
        rig.targetZ -= (Math.sin(rig.yaw) * dx + Math.cos(rig.yaw) * dy) * factor;
        context.lastPointer = { x: event.clientX, y: event.clientY };
        applyRig();
        return;
      }
      updatePreview(event);
    };

    const onPointerDown = (event: PointerEvent) => {
      context.lastPointer = { x: event.clientX, y: event.clientY };
      if (event.button === 2) {
        context.dragging = 'rotate';
      } else if (event.button === 1 || (event.button === 0 && context.keys.has(' '))) {
        context.dragging = 'pan';
      }
      renderer.domElement.setPointerCapture(event.pointerId);
    };

    const onPointerUp = (event: PointerEvent) => {
      context.dragging = 'none';
      if (renderer.domElement.hasPointerCapture(event.pointerId)) {
        renderer.domElement.releasePointerCapture(event.pointerId);
      }
    };

    const onClick = (event: MouseEvent) => {
      const tool = propsRef.current.armedTool;
      if (!tool) return;
      const tile = tileAt(event as PointerEvent);
      if (tile) propsRef.current.onTileClick(tile);
    };

    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      propsRef.current.onCancel();
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      rig.zoom = clampZoom(rig.zoom * Math.exp(event.deltaY * 0.0012));
      applyRig();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      context.keys.add(event.key.toLowerCase());
    };
    const onKeyUp = (event: KeyboardEvent) => {
      context.keys.delete(event.key.toLowerCase());
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerUp);
    renderer.domElement.addEventListener('click', onClick);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let frame = 0;
    let previous = performance.now();
    const animate = () => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - previous) / 1000);
      previous = now;
      const keys = context.keys;
      const forward = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0);
      const strafe = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
      const rotate = (keys.has('q') ? 1 : 0) - (keys.has('e') ? 1 : 0);
      const tilt = (keys.has('r') ? 1 : 0) - (keys.has('f') ? 1 : 0);
      if (forward || strafe || rotate || tilt) {
        const speed = rig.zoom * 0.9 * dt;
        rig.targetX += (-Math.sin(rig.yaw) * forward + Math.cos(rig.yaw) * strafe) * speed;
        rig.targetZ += (-Math.cos(rig.yaw) * forward - Math.sin(rig.yaw) * strafe) * speed;
        rig.yaw += rotate * 1.1 * dt;
        rig.tilt = clampTilt(rig.tilt + tilt * 30 * dt);
        applyRig();
      }
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerUp);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      disposeGroup(buildings);
      disposeGroup(terrain);
      hatch.dispose();
      previewBase.geometry.dispose();
      previewBase.material.dispose();
      previewHatch.geometry.dispose();
      previewHatch.material.dispose();
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) mount.removeChild(renderer.domElement);
      ctxRef.current = null;
    };
    // The scene is created once; live props are read through propsRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    rebuildRef.current();
  }, [revision]);

  useEffect(() => {
    lightRef.current(clock);
  }, [clock]);

  useEffect(() => {
    if (armedTool) return;
    const ctx = ctxRef.current;
    if (ctx) ctx.preview.visible = false;
    propsRef.current.onPreview(null, 0, 0);
  }, [armedTool]);

  return <div className="city-canvas" ref={mountRef} data-testid="city-canvas" />;
}
