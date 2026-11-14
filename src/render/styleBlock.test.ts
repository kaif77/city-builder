import { describe, expect, it, vi } from 'vitest';
import type * as THREE from 'three';
import { buildStyleBlock } from './styleBlock';
import { blockLayout, getStyles, type StyleDef } from '../styleTest/styles';

function cloneStyle(style: StyleDef): StyleDef {
  return JSON.parse(JSON.stringify(style)) as StyleDef;
}

function meshes(group: THREE.Object3D): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  group.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) found.push(node as THREE.Mesh);
  });
  return found;
}

describe('low-poly style block builder', () => {
  it('builds the same full street block for every style without fallbacks', () => {
    for (const style of getStyles()) {
      const built = buildStyleBlock(style, blockLayout);
      expect(built.missing, style.id).toEqual([]);

      const buildings = built.group.getObjectByName('buildings') as THREE.Group;
      expect(buildings.children).toHaveLength(blockLayout.buildings.length);
      expect(buildings.children.map((child) => child.name)).toEqual(
        blockLayout.buildings.map((building) => `building:${building.id}`),
      );

      const furniture = built.group.getObjectByName('furniture') as THREE.Group;
      expect(furniture.children).toHaveLength(blockLayout.furniture.length);

      const landmarkKind = style.landmarks[0].kind;
      expect(built.group.getObjectByName(`landmark:${landmarkKind}`)).toBeTruthy();
      expect(built.group.getObjectByName('ground')).toBeTruthy();
      expect(built.group.getObjectByName('road')).toBeTruthy();
      expect(meshes(built.group).length).toBeGreaterThan(40);
    }
  });

  it('uses each style roof and wall colours', () => {
    for (const style of getStyles()) {
      const built = buildStyleBlock(style, blockLayout);
      const first = built.group.getObjectByName('buildings')?.children[0] as THREE.Group;
      const wall = first.getObjectByName('wall') as THREE.Mesh;
      const wallMaterial = wall.material as THREE.MeshStandardMaterial;
      const expectedWall = style.buildingDefs[0].wallColor ?? style.facadeKit.wallColor;
      expect(wallMaterial.color.getHexString()).toBe(expectedWall.replace('#', ''));

      const roof = first.getObjectByName(`roof:${style.buildingDefs[0].roofShape}`) as THREE.Group;
      expect(roof).toBeTruthy();
      const roofMesh = meshes(roof)[0];
      const roofMaterial = roofMesh.material as THREE.MeshStandardMaterial;
      const expectedRoof = style.buildingDefs[0].roofColor ?? style.roofKit.color;
      expect(roofMaterial.color.getHexString()).toBe(expectedRoof.replace('#', ''));
    }
  });

  it('gives each style its own landmark shape', () => {
    const kinds = getStyles().map((style) => {
      const built = buildStyleBlock(style, blockLayout);
      const landmark = built.group.children.find((child) => child.name.startsWith('landmark:'));
      return landmark?.name;
    });
    expect(kinds).toEqual(['landmark:waterTower', 'landmark:pavilion', 'landmark:fortTower', 'landmark:lighthouse']);
  });

  it('gives American Hometown clapboard siding, brick cornices and a water tower', () => {
    const style = getStyles().find((item) => item.id === 'american-hometown');
    expect(style).toBeTruthy();
    const built = buildStyleBlock(style!, blockLayout);
    const buildings = built.group.getObjectByName('buildings') as THREE.Group;
    const home = buildings.getObjectByName('building:home-a') as THREE.Group;
    expect(home.getObjectByName('siding')).toBeTruthy();
    expect(home.getObjectByName('porch')).toBeTruthy();
    const shop = buildings.getObjectByName('building:shop') as THREE.Group;
    expect(shop.getObjectByName('cornice')).toBeTruthy();
    expect(shop.getObjectByName('siding')).toBeFalsy();
    const tower = built.group.getObjectByName('landmark:waterTower') as THREE.Group;
    expect(tower.getObjectByName('tower-tank')).toBeTruthy();
    expect(tower.children.filter((child) => child.name === 'tower-leg')).toHaveLength(4);
  });

  it('falls back to a neutral block and reports missing models instead of crashing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const broken = cloneStyle(getStyles()[0]);
    broken.buildingDefs = [];
    broken.streetFurniture = [];
    const built = buildStyleBlock(broken, blockLayout);
    expect(built.missing).toEqual(
      expect.arrayContaining(['building:home-a', 'building:shop', 'furniture:lamp']),
    );
    const buildings = built.group.getObjectByName('buildings') as THREE.Group;
    expect(buildings.children).toHaveLength(blockLayout.buildings.length);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
