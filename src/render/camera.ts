import balance from '../data/balance.json';

export const CAMERA_LIMITS = balance.camera;

export interface CameraState {
  targetX: number;
  targetZ: number;
  zoom: number;
  tilt: number;
  yaw: number;
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return CAMERA_LIMITS.minZoom;
  return Math.min(CAMERA_LIMITS.maxZoom, Math.max(CAMERA_LIMITS.minZoom, zoom));
}

export function clampTilt(tilt: number): number {
  if (!Number.isFinite(tilt)) return CAMERA_LIMITS.minTilt;
  return Math.min(CAMERA_LIMITS.maxTilt, Math.max(CAMERA_LIMITS.minTilt, tilt));
}

/** Keep the camera target on the map plus the allowed 200 m margin. */
export function clampTarget(value: number, mapSizeMeters: number): number {
  const min = -CAMERA_LIMITS.mapMarginMeters;
  const max = mapSizeMeters + CAMERA_LIMITS.mapMarginMeters;
  return Math.min(max, Math.max(min, value));
}

/**
 * A quick flick used to throw the map many times as far as the hand moved (play-test 29). The glide fades by
 * `glideFade` a second, so a start speed v travels v / glideFade metres: that may be at most `glideShare` of the drag.
 */
export function capGlide(velocity: { x: number; z: number }, dragged: number): { x: number; z: number } {
  const speed = Math.hypot(velocity.x, velocity.z);
  const most = Math.max(0, dragged) * CAMERA_LIMITS.glideShare * CAMERA_LIMITS.glideFade;
  if (speed <= most || speed === 0) return velocity;
  return { x: (velocity.x * most) / speed, z: (velocity.z * most) / speed };
}

export function clampHeight(height: number, terrainHeight: number): number {
  return Math.max(terrainHeight + CAMERA_LIMITS.minHeightAboveTerrainMeters, height);
}

export function applyCameraLimits(state: CameraState, mapSizeMeters: number): CameraState {
  return {
    targetX: clampTarget(state.targetX, mapSizeMeters),
    targetZ: clampTarget(state.targetZ, mapSizeMeters),
    zoom: clampZoom(state.zoom),
    tilt: clampTilt(state.tilt),
    yaw: Number.isFinite(state.yaw) ? state.yaw : 0,
  };
}

export function cameraHeight(state: CameraState): number {
  const radians = (state.tilt * Math.PI) / 180;
  return clampHeight(Math.sin(radians) * state.zoom, 0);
}
