export const roomRatio = 1.48;
export const roomAngle = 22;
export const roomZoom = 1.55;
export const livingAngles = [-24, -16, -8, 0, 8, 16, 24];
export const livingCaptureFov = 56;
export const roomLights = ['daylight', 'overcast', 'evening'];

export function livingFrameKey(angle, light) {
  return 'living-' + (angle < 0 ? 'm' + Math.abs(angle) : 'p' + angle) + (light ? '-' + light : '');
}

export function interiorCamera(degrees, close) {
  const angle = degrees * Math.PI / 180;
  return {
    eye: close
      ? [3.11 * Math.sin(angle), 1.92, 3.27 - Math.abs(angle) * .32]
      : [5.75 * Math.sin(angle), 1.77, 5.95 - Math.abs(angle) * .43],
    aim: close ? [0, 1.91, .03] : [0, 1.57, .55],
    verticalFov: 48,
  };
}
