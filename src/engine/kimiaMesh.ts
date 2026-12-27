import { RigParams } from '../types/rig';

/**
 * Calibrated UV landmark anchors for /assets/aistudio/Kimia-Source_94041341.jpg (684x1340).
 * U: 0 (left of image) -> 1 (right of image)
 * V: 0 (top of image)  -> 1 (bottom of image)
 */
export const KIMIA_UV = {
  // Crop window inside Kimia-Source.jpg for optimal studio portrait framing
  cropTop: 0.035,
  cropBottom: 0.935,

  // Anatomical anchors (normalized to full source texture 0..1)
  headPivot: { u: 0.5, v: 0.505 },
  neckAnchor: { u: 0.5, v: 0.805 },

  eyeL: { u: 0.338, v: 0.415, rx: 0.072, ry: 0.022 }, // Viewer's left (Kimia's right)
  eyeR: { u: 0.662, v: 0.415, rx: 0.072, ry: 0.022 }, // Viewer's right (Kimia's left)

  browL: { u: 0.332, v: 0.352 },
  browR: { u: 0.668, v: 0.352 },
  browCenter: { u: 0.5, v: 0.356 },

  noseBridge: { u: 0.5, v: 0.445 },
  noseTip: { u: 0.5, v: 0.522 },

  cheekL: { u: 0.295, v: 0.528 },
  cheekR: { u: 0.705, v: 0.528 },

  mouthCenter: { u: 0.5, v: 0.618 },
  mouthL: { u: 0.388, v: 0.616 },
  mouthR: { u: 0.612, v: 0.616 },
  upperLip: { u: 0.5, v: 0.598 },
  lowerLip: { u: 0.5, v: 0.638 },
  chin: { u: 0.5, v: 0.712 },
} as const;

export const GRID_COLS = 52;
export const GRID_ROWS = 76;

export interface MeshGridData {
  baseUvs: Float32Array;   // Rest texture UVs (length: vertexCount * 2)
  positions: Float32Array; // Deformed clip-space or normalized coords (length: vertexCount * 2)
  indices: Uint16Array;    // Triangle indices
  vertexCount: number;
  indexCount: number;
}

export function createKimiaMeshGrid(): MeshGridData {
  const vertexCount = (GRID_COLS + 1) * (GRID_ROWS + 1);
  const baseUvs = new Float32Array(vertexCount * 2);
  const positions = new Float32Array(vertexCount * 2);

  let ptr = 0;
  for (let r = 0; r <= GRID_ROWS; r++) {
    const ty = r / GRID_ROWS; // 0 top .. 1 bottom
    const v = KIMIA_UV.cropTop + ty * (KIMIA_UV.cropBottom - KIMIA_UV.cropTop);
    for (let c = 0; c <= GRID_COLS; c++) {
      const tx = c / GRID_COLS; // 0 left .. 1 right
      baseUvs[ptr] = tx;
      baseUvs[ptr + 1] = v;
      positions[ptr] = tx * 2 - 1;
      positions[ptr + 1] = 1 - ty * 2;
      ptr += 2;
    }
  }

  const indexCount = GRID_COLS * GRID_ROWS * 6;
  const indices = new Uint16Array(indexCount);
  let iPtr = 0;
  const stride = GRID_COLS + 1;
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const tl = r * stride + c;
      const tr = tl + 1;
      const bl = tl + stride;
      const br = bl + 1;
      indices[iPtr++] = tl;
      indices[iPtr++] = bl;
      indices[iPtr++] = tr;
      indices[iPtr++] = tr;
      indices[iPtr++] = bl;
      indices[iPtr++] = br;
    }
  }

  return { baseUvs, positions, indices, vertexCount, indexCount };
}

function gaussian(dx: number, dy: number, sx: number, sy: number): number {
  const nx = dx / sx;
  const ny = dy / sy;
  return Math.exp(-(nx * nx + ny * ny));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deforms all mesh vertices in place based on live RigParams + breathing micro-motion.
 * Separates torso/turtleneck anchor, facial core, and hair/head parallax for 2.5D depth.
 */
export function deformKimiaMesh(
  mesh: MeshGridData,
  rig: RigParams,
  breathPhase: number,
  aspectRatio: number // texture width / cropped height (~ 684 / (1340 * 0.9) ≈ 0.567)
): void {
  const { baseUvs, positions, vertexCount } = mesh;
  const k = rig.intensity;

  const yaw = rig.headYaw;
  const pitch = rig.headPitch;
  const roll = rig.headRoll;

  const cosR = Math.cos(roll * 0.34);
  const sinR = Math.sin(roll * 0.34);

  // Subtle organic breathing on shoulders & chest
  const breathY = Math.sin(breathPhase) * 0.0045;

  const eyeDeltaL = (rig.eyeOpenL - 1) * k;
  const eyeDeltaR = (rig.eyeOpenR - 1) * k;
  const squintL = rig.squintL * k;
  const squintR = rig.squintR * k;

  const browL = rig.browL * k;
  const browR = rig.browR * k;
  const furrow = rig.browFurrow * k;

  const smileL = (rig.smileL + rig.smirk * 0.35) * k;
  const smileR = (rig.smileR - rig.smirk * 0.35) * k;
  const jawOpen = Math.max(0, rig.jawOpen * k);
  const mouthWidth = rig.mouthWidth * k;
  const noseScrunch = rig.noseScrunch * k;
  const cheekL = rig.cheekL * k;
  const cheekR = rig.cheekR * k;

  const vSpan = KIMIA_UV.cropBottom - KIMIA_UV.cropTop;

  for (let i = 0; i < vertexCount; i++) {
    const idx = i * 2;
    const u0 = baseUvs[idx];
    const v0 = baseUvs[idx + 1];

    // Weight controlling how strongly this vertex belongs to the moving head vs anchored torso/bg
    // Soft mask around head/face/bob hair, fading out before image edges & turtleneck shoulders
    const headDistX = Math.abs(u0 - 0.5) / 0.44;
    const headMaskSide = 1 - smoothstep(0.65, 1.05, headDistX);
    const headMaskTop = smoothstep(0.05, 0.14, v0);
    const headMaskBottom = 1 - smoothstep(0.66, 0.84, v0);
    const headWeight = headMaskSide * headMaskTop * headMaskBottom;

    // Hair / outer crown parallax weight (slightly stronger horizontal shift on outer hair/bangs)
    const isHairZone =
      (1 - smoothstep(0.28, 0.44, Math.abs(u0 - 0.5))) * 0.0 +
      smoothstep(0.24, 0.4, Math.abs(u0 - 0.5)) * (1 - smoothstep(0.72, 0.85, v0));
    const crownMask = (1 - smoothstep(0.28, 0.36, v0)) * smoothstep(0.06, 0.14, v0);
    const hairDepth = Math.min(1, isHairZone + crownMask) * headMaskSide;

    // Torso breathing weight (turtleneck area)
    const torsoWeight = smoothstep(0.73, 0.9, v0) * (1 - smoothstep(0.88, 1.0, Math.abs(u0 - 0.5) * 2));

    let u = u0;
    let v = v0;

    // 1. Facial expression displacements (before head rotation so expressions stay locked to head)
    // --- Brows L/R ---
    const wBrowL = gaussian(u0 - KIMIA_UV.browL.u, v0 - KIMIA_UV.browL.v, 0.085, 0.036);
    const wBrowR = gaussian(u0 - KIMIA_UV.browR.u, v0 - KIMIA_UV.browR.v, 0.085, 0.036);
    v -= wBrowL * browL * 0.022;
    v -= wBrowR * browR * 0.022;

    // Inner brow furrow (draw together and slightly down)
    const wInnerBrowL = gaussian(u0 - 0.415, v0 - 0.362, 0.055, 0.032);
    const wInnerBrowR = gaussian(u0 - 0.585, v0 - 0.362, 0.055, 0.032);
    u += wInnerBrowL * furrow * 0.014;
    u -= wInnerBrowR * furrow * 0.014;
    v += (wInnerBrowL + wInnerBrowR) * furrow * 0.012;

    // --- Eyelids L/R (upper lid drops on blink/wink, lifts slightly on surprise) ---
    const wUpperLidL = gaussian(u0 - KIMIA_UV.eyeL.u, v0 - (KIMIA_UV.eyeL.v - 0.012), 0.068, 0.02);
    const wUpperLidR = gaussian(u0 - KIMIA_UV.eyeR.u, v0 - (KIMIA_UV.eyeR.v - 0.012), 0.068, 0.02);
    // When eyeDelta < 0 (closing), upper lid moves down (+v); when > 0 (wide), moves up (-v)
    const lidShiftL = eyeDeltaL < 0 ? -eyeDeltaL * 0.022 : -eyeDeltaL * 0.012;
    const lidShiftR = eyeDeltaR < 0 ? -eyeDeltaR * 0.022 : -eyeDeltaR * 0.012;
    v += wUpperLidL * lidShiftL;
    v += wUpperLidR * lidShiftR;

    // Lower lid squint / cheek raise into lower eye
    const wLowerLidL = gaussian(u0 - KIMIA_UV.eyeL.u, v0 - (KIMIA_UV.eyeL.v + 0.024), 0.072, 0.022);
    const wLowerLidR = gaussian(u0 - KIMIA_UV.eyeR.u, v0 - (KIMIA_UV.eyeR.v + 0.024), 0.072, 0.022);
    v -= wLowerLidL * (squintL * 0.013 + Math.max(0, -eyeDeltaL) * 0.005);
    v -= wLowerLidR * (squintR * 0.013 + Math.max(0, -eyeDeltaR) * 0.005);

    // --- Nose scrunch ---
    const wNoseWingL = gaussian(u0 - 0.445, v0 - 0.515, 0.05, 0.035);
    const wNoseWingR = gaussian(u0 - 0.555, v0 - 0.515, 0.05, 0.035);
    v -= (wNoseWingL + wNoseWingR) * noseScrunch * 0.014;
    u -= wNoseWingL * noseScrunch * 0.005;
    u += wNoseWingR * noseScrunch * 0.005;

    // --- Cheeks ---
    const wCheekL = gaussian(u0 - KIMIA_UV.cheekL.u, v0 - KIMIA_UV.cheekL.v, 0.105, 0.065);
    const wCheekR = gaussian(u0 - KIMIA_UV.cheekR.u, v0 - KIMIA_UV.cheekR.v, 0.105, 0.065);
    v -= wCheekL * cheekL * 0.018;
    v -= wCheekR * cheekR * 0.018;
    u -= wCheekL * cheekL * 0.008;
    u += wCheekR * cheekR * 0.008;

    // --- Mouth corners L/R (smile / frown / smirk / width) ---
    const wMouthL = gaussian(u0 - KIMIA_UV.mouthL.u, v0 - KIMIA_UV.mouthL.v, 0.078, 0.042);
    const wMouthR = gaussian(u0 - KIMIA_UV.mouthR.u, v0 - KIMIA_UV.mouthR.v, 0.078, 0.042);
    v -= wMouthL * smileL * 0.022;
    v -= wMouthR * smileR * 0.022;
    u -= wMouthL * (Math.max(0, smileL) * 0.02 + mouthWidth * 0.024);
    u += wMouthR * (Math.max(0, smileR) * 0.02 + mouthWidth * 0.024);

    // Upper lip subtle lift when smiling/laughing/jaw open
    const wUpperLip = gaussian(u0 - KIMIA_UV.upperLip.u, v0 - KIMIA_UV.upperLip.v, 0.09, 0.024);
    v -= wUpperLip * (jawOpen * 0.011 + Math.max(0, (smileL + smileR) * 0.5) * 0.007);

    // Lower lip + chin drop on jawOpen
    const wLowerLip = gaussian(u0 - KIMIA_UV.lowerLip.u, v0 - (KIMIA_UV.lowerLip.v + 0.012), 0.105, 0.048);
    const wChin = gaussian(u0 - KIMIA_UV.chin.u, v0 - KIMIA_UV.chin.v, 0.145, 0.065);
    v += (wLowerLip * 0.044 + wChin * 0.032) * jawOpen;

    // Subtle narrowing of jaw/cheeks when jaw opens wide
    if (jawOpen > 0.05) {
      const wJawSideL = gaussian(u0 - 0.30, v0 - 0.66, 0.09, 0.06);
      const wJawSideR = gaussian(u0 - 0.70, v0 - 0.66, 0.09, 0.06);
      u += wJawSideL * jawOpen * 0.008;
      u -= wJawSideR * jawOpen * 0.008;
    }

    // 2. 2.5D Head Pose (Yaw, Pitch, Roll) with Depth Parallax
    const px = u - KIMIA_UV.headPivot.u;
    const py = (v - KIMIA_UV.headPivot.v) / aspectRatio;

    // 3D-like spherical surface bulge at center of face (nose/eyes closer to camera than ears/hair)
    const radialFace = Math.exp(-(px * px * 5.2 + py * py * 4.0));
    const depthZ = radialFace * 0.42 - hairDepth * 0.16;

    // Apply roll around head pivot (in aspect-corrected space)
    const rx = px * cosR - py * sinR;
    const ry = px * sinR + py * cosR;

    // Apply yaw & pitch foreshortening + parallax offset
    const yawShift = yaw * (0.068 + depthZ * 0.048);
    const pitchShift = -pitch * (0.045 + depthZ * 0.035);

    // Perspective scale modulation on left vs right side during yaw
    const perspYaw = 1 + px * yaw * 0.22;
    const perspPitch = 1 - py * pitch * 0.16;

    const posedU = KIMIA_UV.headPivot.u + rx * perspYaw + yawShift;
    const posedV = KIMIA_UV.headPivot.v + ry * aspectRatio * perspPitch + pitchShift;

    u = u + (posedU - u) * headWeight;
    v = v + (posedV - v) * headWeight;

    // Subtle torso breathing & counter-sway
    v -= torsoWeight * breathY;
    u -= torsoWeight * yaw * 0.006;

    // Map deformed (u, v) into clip space [-1, 1]
    const clipX = u * 2 - 1;
    const ty = (v - KIMIA_UV.cropTop) / vSpan;
    const clipY = 1 - ty * 2;

    positions[idx] = clipX;
    positions[idx + 1] = clipY;
  }
}
