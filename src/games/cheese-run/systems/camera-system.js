import { config } from '../config.js';
import { clamp, lerp } from '../../../shared/math-utils.js';

/**
 * Creates a camera that follows the player with smooth scrolling.
 */
// Frame short stages between the HUD and thumb controls. On tall courses,
// follow only near the upper edge so small hops do not bob the whole scene.
function verticalTarget(y, height) {
  const inset = clamp(config.height - height - 36, 0, 88);
  return Math.min(-inset, Math.max(-128, y - 165));
}

export function createCamera(targetY = 0, height = 0) {
  return {
    x: 0,
    y: height ? verticalTarget(targetY, height) : 0,
    shakeX: 0,
    shakeY: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
  };
}

/**
 * Updates camera position to follow target, clamped to level bounds.
 */
export function updateCamera(cam, targetX, targetY, levelWidth, levelHeight, dt) {
  const halfW = config.width / 2;

  // Smooth follow
  const goalX = targetX - halfW;
  const goalY = levelHeight <= config.height ? verticalTarget(targetY, levelHeight) : targetY - config.height / 2;
  cam.x = lerp(cam.x, goalX, 1 - Math.pow(0.001, dt));
  cam.y = lerp(cam.y, goalY, 1 - Math.pow(0.001, dt));

  // Clamp to level bounds
  cam.x = clamp(cam.x, 0, Math.max(0, levelWidth - config.width));
  if (levelHeight > config.height) cam.y = clamp(cam.y, 0, levelHeight - config.height);

  // Screen shake
  if (cam.shakeTimer > 0) {
    cam.shakeTimer -= dt;
    const intensity = cam.shakeIntensity * (cam.shakeTimer / 0.3);
    cam.shakeX = (Math.random() - 0.5) * intensity * 2;
    cam.shakeY = (Math.random() - 0.5) * intensity * 2;
  } else {
    cam.shakeX = 0;
    cam.shakeY = 0;
  }
}

/**
 * Triggers screen shake.
 */
export function shakeCamera(cam, intensity) {
  cam.shakeTimer = 0.3;
  cam.shakeIntensity = intensity;
}

/**
 * Returns the camera offset for rendering (including shake).
 */
export function getCameraOffset(cam) {
  return {
    x: -Math.round(cam.x + cam.shakeX),
    y: -Math.round(cam.y + cam.shakeY),
  };
}
