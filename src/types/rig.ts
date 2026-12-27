export type EmotionId =
  | 'neutral'
  | 'smile'
  | 'grin'
  | 'wink'
  | 'surprise'
  | 'sad'
  | 'angry'
  | 'smirk'
  | 'laugh';

export interface RigParams {
  // Head pose (degrees / normalized -1..1)
  headYaw: number;   // -1 (left) to +1 (right) ~ +/- 28 deg
  headPitch: number; // -1 (down) to +1 (up) ~ +/- 20 deg
  headRoll: number;  // -1 (CCW) to +1 (CW) ~ +/- 24 deg

  // Eye gaze
  gazeX: number;     // -1 to +1
  gazeY: number;     // -1 to +1

  // Eyes L/R (screen-left / screen-right, 0 = closed blink, 1 = normal open, 1.4 = wide)
  eyeOpenL: number;
  eyeOpenR: number;
  squintL: number;   // 0 to 1
  squintR: number;   // 0 to 1

  // Brows L/R (-1 down/angry to +1 raised)
  browL: number;
  browR: number;
  browFurrow: number; // 0 to 1 (inner draw together)

  // Mouth & cheeks (asymmetric)
  smileL: number;     // -1 (frown) to +1 (smile)
  smileR: number;     // -1 (frown) to +1 (smile)
  jawOpen: number;    // 0 (closed) to 1 (wide open)
  mouthWidth: number; // -0.6 (pucker) to +0.6 (wide)
  smirk: number;      // -1 to +1 asymmetric curl
  noseScrunch: number;// 0 to 1
  cheekL: number;     // 0 to 1
  cheekR: number;     // 0 to 1

  // Global expression multiplier
  intensity: number;  // 0.2 to 1.8 (default 1.0)
}

export interface EmotionPreset {
  id: EmotionId;
  labelFa: string;
  shortHint: string;
  params: Partial<RigParams>;
}

export interface EmotionBeat {
  id: string;
  timeSec: number;
  emotionId: EmotionId;
}

export interface RecordedFrame {
  timeSec: number;
  params: RigParams;
}

export interface AudioTrackData {
  name: string;
  durationSec: number;
  blob: Blob;
  url: string;
  mimeType: string;
  peaks: Float32Array;
  envelope: Float32Array; // 60Hz amplitude envelope 0..1
}

export interface DrivingVideoData {
  blob: Blob;
  url: string;
  mimeType: string;
  durationSec: number;
  source: 'webcam' | 'stage-preview';
}

export type DragZone =
  | 'head'
  | 'browL'
  | 'browR'
  | 'eyeL'
  | 'eyeR'
  | 'mouthL'
  | 'mouthR'
  | 'jaw'
  | 'cheekNose';
