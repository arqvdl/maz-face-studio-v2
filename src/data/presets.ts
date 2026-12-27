import { EmotionId, EmotionPreset, RigParams } from '../types/rig';

export const NEUTRAL_RIG: RigParams = {
  headYaw: 0,
  headPitch: 0,
  headRoll: 0,
  gazeX: 0,
  gazeY: 0,
  eyeOpenL: 1,
  eyeOpenR: 1,
  squintL: 0,
  squintR: 0,
  browL: 0,
  browR: 0,
  browFurrow: 0,
  smileL: 0,
  smileR: 0,
  jawOpen: 0,
  mouthWidth: 0,
  smirk: 0,
  noseScrunch: 0,
  cheekL: 0,
  cheekR: 0,
  intensity: 1,
};

export const EMOTION_PRESETS: EmotionPreset[] = [
  {
    id: 'neutral',
    labelFa: 'خنثی',
    shortHint: 'حالت پایه',
    params: { ...NEUTRAL_RIG },
  },
  {
    id: 'smile',
    labelFa: 'لبخند',
    shortHint: 'ملایم و طبیعی',
    params: {
      smileL: 0.56,
      smileR: 0.62,
      cheekL: 0.34,
      cheekR: 0.38,
      squintL: 0.18,
      squintR: 0.22,
      browL: 0.1,
      browR: 0.14,
      jawOpen: 0.04,
      mouthWidth: 0.16,
      headPitch: 0.06,
      headRoll: 0.08,
    },
  },
  {
    id: 'grin',
    labelFa: 'خنده باز',
    shortHint: 'لبخند پرانرژی',
    params: {
      smileL: 0.88,
      smileR: 0.92,
      cheekL: 0.65,
      cheekR: 0.68,
      squintL: 0.42,
      squintR: 0.45,
      browL: 0.25,
      browR: 0.28,
      jawOpen: 0.34,
      mouthWidth: 0.34,
      headPitch: 0.12,
    },
  },
  {
    id: 'wink',
    labelFa: 'چشمک',
    shortHint: 'نامتقارن چپ',
    params: {
      eyeOpenL: 0.04,
      eyeOpenR: 1.06,
      squintL: 0.58,
      squintR: 0.1,
      browL: -0.18,
      browR: 0.32,
      smileL: 0.62,
      smileR: 0.24,
      cheekL: 0.5,
      cheekR: 0.15,
      smirk: 0.42,
      headRoll: -0.16,
      headYaw: 0.14,
    },
  },
  {
    id: 'surprise',
    labelFa: 'تعجب',
    shortHint: 'ابرو و دهان باز',
    params: {
      eyeOpenL: 1.32,
      eyeOpenR: 1.34,
      browL: 0.85,
      browR: 0.88,
      jawOpen: 0.56,
      mouthWidth: -0.22,
      smileL: -0.05,
      smileR: -0.05,
      headPitch: 0.18,
    },
  },
  {
    id: 'sad',
    labelFa: 'غمگین',
    shortHint: 'نگاه افتاده',
    params: {
      eyeOpenL: 0.78,
      eyeOpenR: 0.8,
      browL: 0.28,
      browR: 0.24,
      browFurrow: 0.55,
      smileL: -0.52,
      smileR: -0.48,
      mouthWidth: -0.15,
      jawOpen: 0.03,
      gazeY: -0.26,
      headPitch: -0.22,
      headRoll: -0.12,
    },
  },
  {
    id: 'angry',
    labelFa: 'اخم',
    shortHint: 'ابرو گره‌خورده',
    params: {
      eyeOpenL: 0.74,
      eyeOpenR: 0.76,
      squintL: 0.45,
      squintR: 0.42,
      browL: -0.68,
      browR: -0.62,
      browFurrow: 0.9,
      noseScrunch: 0.52,
      smileL: -0.45,
      smileR: -0.38,
      mouthWidth: -0.14,
      headPitch: -0.14,
      headYaw: -0.1,
    },
  },
  {
    id: 'smirk',
    labelFa: 'پوزخند',
    shortHint: 'گوشه لب نامتقارن',
    params: {
      eyeOpenL: 0.92,
      eyeOpenR: 0.82,
      squintR: 0.28,
      browL: 0.26,
      browR: -0.08,
      smileL: 0.08,
      smileR: 0.68,
      smirk: -0.65,
      cheekR: 0.44,
      gazeX: -0.22,
      headYaw: -0.18,
      headRoll: 0.14,
    },
  },
  {
    id: 'laugh',
    labelFa: 'قهقهه',
    shortHint: 'خنده پرصدا',
    params: {
      eyeOpenL: 0.55,
      eyeOpenR: 0.58,
      squintL: 0.72,
      squintR: 0.74,
      browL: 0.35,
      browR: 0.38,
      smileL: 0.92,
      smileR: 0.95,
      cheekL: 0.78,
      cheekR: 0.8,
      noseScrunch: 0.24,
      jawOpen: 0.68,
      mouthWidth: 0.36,
      headPitch: 0.2,
      headRoll: 0.1,
    },
  },
];

export const EMOTION_MAP: Record<EmotionId, EmotionPreset> = EMOTION_PRESETS.reduce(
  (acc, preset) => {
    acc[preset.id] = preset;
    return acc;
  },
  {} as Record<EmotionId, EmotionPreset>
);

export function mergeWithNeutral(partial: Partial<RigParams>, keepIntensity = 1): RigParams {
  return {
    ...NEUTRAL_RIG,
    ...partial,
    intensity: partial.intensity ?? keepIntensity,
  };
}

export function lerpRig(a: RigParams, b: RigParams, t: number): RigParams {
  const k = Math.max(0, Math.min(1, t));
  return {
    headYaw: a.headYaw + (b.headYaw - a.headYaw) * k,
    headPitch: a.headPitch + (b.headPitch - a.headPitch) * k,
    headRoll: a.headRoll + (b.headRoll - a.headRoll) * k,
    gazeX: a.gazeX + (b.gazeX - a.gazeX) * k,
    gazeY: a.gazeY + (b.gazeY - a.gazeY) * k,
    eyeOpenL: a.eyeOpenL + (b.eyeOpenL - a.eyeOpenL) * k,
    eyeOpenR: a.eyeOpenR + (b.eyeOpenR - a.eyeOpenR) * k,
    squintL: a.squintL + (b.squintL - a.squintL) * k,
    squintR: a.squintR + (b.squintR - a.squintR) * k,
    browL: a.browL + (b.browL - a.browL) * k,
    browR: a.browR + (b.browR - a.browR) * k,
    browFurrow: a.browFurrow + (b.browFurrow - a.browFurrow) * k,
    smileL: a.smileL + (b.smileL - a.smileL) * k,
    smileR: a.smileR + (b.smileR - a.smileR) * k,
    jawOpen: a.jawOpen + (b.jawOpen - a.jawOpen) * k,
    mouthWidth: a.mouthWidth + (b.mouthWidth - a.mouthWidth) * k,
    smirk: a.smirk + (b.smirk - a.smirk) * k,
    noseScrunch: a.noseScrunch + (b.noseScrunch - a.noseScrunch) * k,
    cheekL: a.cheekL + (b.cheekL - a.cheekL) * k,
    cheekR: a.cheekR + (b.cheekR - a.cheekR) * k,
    intensity: a.intensity + (b.intensity - a.intensity) * k,
  };
}

/**
 * Computes natural facial mimic deltas driven by head pose changes
 * so moving the mannequin head or dragging Kimia's head produces
 * lifelike coupled expression & gaze changes on her face.
 */
export function computeHeadMimicCoupling(
  yaw: number,
  pitch: number,
  roll: number
): Partial<RigParams> {
  const absYaw = Math.abs(yaw);
  const absRoll = Math.abs(roll);
  // Looking up lifts brows and widens eyes subtly; looking down softens lids & tucks mouth
  const browLift = pitch > 0 ? pitch * 0.38 : pitch * 0.22;
  const eyeAdjust = pitch > 0 ? pitch * 0.16 : pitch * 0.18;
  // Slight asymmetric brow & smirk nuance when tilting head (roll) or turning (yaw)
  const asymTilt = roll * 0.26;
  const yawGazeLead = clamp(yaw * 0.52, -0.75, 0.75);
  const pitchGazeLead = clamp(pitch * 0.45, -0.65, 0.65);

  return {
    gazeX: yawGazeLead,
    gazeY: pitchGazeLead,
    browL: clamp(browLift + asymTilt * 0.55 - absYaw * 0.04, -0.65, 0.75),
    browR: clamp(browLift - asymTilt * 0.55 - absYaw * 0.04, -0.65, 0.75),
    eyeOpenL: clamp(1 + eyeAdjust - absYaw * 0.06 + (roll < 0 ? roll * 0.12 : 0), 0.35, 1.32),
    eyeOpenR: clamp(1 + eyeAdjust - absYaw * 0.06 + (roll > 0 ? -roll * 0.12 : 0), 0.35, 1.32),
    smileL: clamp(absRoll * 0.16 + Math.max(0, pitch) * 0.12 + yaw * 0.1, -0.4, 0.55),
    smileR: clamp(absRoll * 0.16 + Math.max(0, pitch) * 0.12 - yaw * 0.1, -0.4, 0.55),
    smirk: clamp(roll * 0.24 + yaw * 0.14, -0.5, 0.5),
    cheekL: clamp(absRoll * 0.14 + Math.max(0, yaw) * 0.1, 0, 0.4),
    cheekR: clamp(absRoll * 0.14 + Math.max(0, -yaw) * 0.1, 0, 0.4),
  };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
