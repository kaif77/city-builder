import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildStyleBlock } from '../render/styleBlock';
import type { BlockLayout, StyleDef } from '../styleTest/styles';

interface Props {
  style: StyleDef;
  block: BlockLayout;
}

function disposeGroup(group: THREE.Group): void {
  group.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose();
      const material = node.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material.dispose();
    }
  });
}

export function StyleScene({ style, block }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(style.palette.sky);
    scene.fog = new THREE.Fog(style.palette.sky, block.size * 3, block.size * 7);

    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    scene.add(new THREE.AmbientLight(0xffffff, 0.62));
    const hemi = new THREE.HemisphereLight(0xffffff, 0x8f8674, 0.85);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff2da, 1.05);
    sun.position.set(block.size * 1.4, block.size * 1.9, block.size * 1.4);
    scene.add(sun);

    const built = buildStyleBlock(style, block);
    scene.add(built.group);

    const angle = Math.PI * 0.22;

    const fit = () => {
      const width = mount.clientWidth || 1;
      const height = mount.clientHeight || 1;
      const aspect = width / height;
      const radius = (block.size * 1.6) / Math.min(1, aspect);
      camera.position.set(Math.sin(angle) * radius, block.size * 1.35, Math.cos(angle) * radius);
      camera.lookAt(0, block.size * 0.06, 0);
      renderer.setSize(width, height, false);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };

    const observer = new ResizeObserver(fit);
    observer.observe(mount);
    fit();

    return () => {
      observer.disconnect();
      disposeGroup(built.group);
      scene.remove(built.group);
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) mount.removeChild(renderer.domElement);
    };
  }, [style, block]);

  return <div className="style-scene" ref={mountRef} data-testid={`style-scene-${style.id}`} />;
}
