import { useCallback, useEffect, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { clamp } from '../data/presets';
import { DrivingVideoData, RigParams } from '../types/rig';

interface WebcamFaceOptions {
  onRigFrame: (rigUpdate: Partial<RigParams>) => void;
}

export function useWebcamFaceLandmarker({ onRigFrame }: WebcamFaceOptions) {
  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [faceDetected, setFaceDetected] = useState(false);
  const [isRecordingDriving, setIsRecordingDriving] = useState(false);
  const [drivingRecordSec, setDrivingRecordSec] = useState(0);
  const [drivingVideo, setDrivingVideo] = useState<DrivingVideoData | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const smoothedRef = useRef<Partial<RigParams>>({});
  const onRigFrameRef = useRef(onRigFrame);
  onRigFrameRef.current = onRigFrame;

  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<BlobPart[]>([]);
  const recordStartRef = useRef<number>(0);
  const recordTimerRef = useRef<number | null>(null);

  const smoothVal = (key: keyof RigParams, target: number, alpha = 0.42): number => {
    const prev = (smoothedRef.current[key] as number | undefined) ?? target;
    const next = prev + (target - prev) * alpha;
    smoothedRef.current[key] = next;
    return next;
  };

  const ensureLandmarker = useCallback(async () => {
    if (landmarkerRef.current) return landmarkerRef.current;
    const fileset = await FilesetResolver.forVisionTasks('/mediapipe-wasm');
    try {
      landmarkerRef.current = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
        numFaces: 1,
      });
    } catch {
      landmarkerRef.current = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
        numFaces: 1,
      });
    }
    return landmarkerRef.current;
  }, []);

  const stopWebcam = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsRecordingDriving(false);
    setIsWebcamActive(false);
    setFaceDetected(false);
  }, []);

  const startWebcam = useCallback(async () => {
    try {
      setWebcamError(null);
      setIsModelLoading(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;

      const landmarker = await ensureLandmarker();
      setIsModelLoading(false);
      setIsWebcamActive(true);

      // Wait a tick for video element mount
      requestAnimationFrame(async () => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play().catch(() => {});

        const loop = () => {
          if (!streamRef.current || !videoRef.current) return;
          const v = videoRef.current;
          if (v.readyState >= 2 && v.currentTime !== lastVideoTimeRef.current) {
            lastVideoTimeRef.current = v.currentTime;
            const res = landmarker.detectForVideo(v, performance.now());

            const bs = res.faceBlendshapes?.[0]?.categories;
            const mat = res.facialTransformationMatrixes?.[0]?.data;

            if (bs && bs.length > 0) {
              setFaceDetected(true);
              const map: Record<string, number> = {};
              for (const c of bs) {
                map[c.categoryName] = c.score;
              }

              let rawYaw = 0;
              let rawPitch = 0;
              let rawRoll = 0;
              if (mat && mat.length >= 16) {
                // Column-major 4x4 matrix -> extract Euler pose
                const r00 = mat[0], r10 = mat[1], r20 = mat[2];
                const r11 = mat[5], r12 = mat[9], r22 = mat[10];
                const r02 = mat[8];
                rawYaw = clamp(Math.atan2(r20, r22) * 1.85, -1, 1);
                rawPitch = clamp(Math.atan2(-r12, Math.sqrt(r02 * r02 + r22 * r22)) * 2.1, -1, 1);
                rawRoll = clamp(Math.atan2(r10, r11) * 1.8, -1, 1);
              }

              // Mirrored webcam mapping: user's right side appears on screen-right (R)
              const blinkL = map.eyeBlinkRight ?? 0;
              const blinkR = map.eyeBlinkLeft ?? 0;
              const wideL = map.eyeWideRight ?? 0;
              const wideR = map.eyeWideLeft ?? 0;
              const squintL = map.eyeSquintRight ?? 0;
              const squintR = map.eyeSquintLeft ?? 0;

              const gazeLookOutL = map.eyeLookOutRight ?? 0;
              const gazeLookInL = map.eyeLookInRight ?? 0;
              const gazeLookOutR = map.eyeLookOutLeft ?? 0;
              const gazeLookInR = map.eyeLookInLeft ?? 0;
              const gazeUp = ((map.eyeLookUpLeft ?? 0) + (map.eyeLookUpRight ?? 0)) * 0.5;
              const gazeDown = ((map.eyeLookDownLeft ?? 0) + (map.eyeLookDownRight ?? 0)) * 0.5;

              const browInner = map.browInnerUp ?? 0;
              const browDownL = map.browDownRight ?? 0;
              const browDownR = map.browDownLeft ?? 0;
              const browOutL = map.browOuterUpRight ?? 0;
              const browOutR = map.browOuterUpLeft ?? 0;

              const smileL = (map.mouthSmileRight ?? 0) - (map.mouthFrownRight ?? 0) * 0.8;
              const smileR = (map.mouthSmileLeft ?? 0) - (map.mouthFrownLeft ?? 0) * 0.8;
              const jawOpen = clamp((map.jawOpen ?? 0) * 1.25, 0, 1);
              const mouthWidth = (map.mouthStretchLeft ?? 0) * 0.35 + (map.mouthStretchRight ?? 0) * 0.35 - (map.mouthPucker ?? 0) * 0.7;
              const noseScrunch = ((map.noseSneerLeft ?? 0) + (map.noseSneerRight ?? 0)) * 0.65;
              const cheekL = map.cheekSquintRight ?? 0;
              const cheekR = map.cheekSquintLeft ?? 0;

              onRigFrameRef.current({
                headYaw: smoothVal('headYaw', -rawYaw),
                headPitch: smoothVal('headPitch', rawPitch),
                headRoll: smoothVal('headRoll', -rawRoll),
                eyeOpenL: smoothVal('eyeOpenL', clamp(1 - blinkL * 1.1 + wideL * 0.45, 0.02, 1.38)),
                eyeOpenR: smoothVal('eyeOpenR', clamp(1 - blinkR * 1.1 + wideR * 0.45, 0.02, 1.38)),
                squintL: smoothVal('squintL', clamp(squintL * 1.15, 0, 1)),
                squintR: smoothVal('squintR', clamp(squintR * 1.15, 0, 1)),
                gazeX: smoothVal('gazeX', clamp((gazeLookInL - gazeLookOutL + gazeLookOutR - gazeLookInR) * 0.75, -1, 1)),
                gazeY: smoothVal('gazeY', clamp((gazeUp - gazeDown) * 1.2, -1, 1)),
                browL: smoothVal('browL', clamp(browInner * 0.7 + browOutL * 0.6 - browDownL * 0.9, -1, 1)),
                browR: smoothVal('browR', clamp(browInner * 0.7 + browOutR * 0.6 - browDownR * 0.9, -1, 1)),
                browFurrow: smoothVal('browFurrow', clamp((browDownL + browDownR) * 0.65, 0, 1)),
                smileL: smoothVal('smileL', clamp(smileL * 1.15, -1, 1)),
                smileR: smoothVal('smileR', clamp(smileR * 1.15, -1, 1)),
                jawOpen: smoothVal('jawOpen', jawOpen),
                mouthWidth: smoothVal('mouthWidth', clamp(mouthWidth, -0.6, 0.6)),
                noseScrunch: smoothVal('noseScrunch', clamp(noseScrunch, 0, 1)),
                cheekL: smoothVal('cheekL', clamp(cheekL * 1.2, 0, 1)),
                cheekR: smoothVal('cheekR', clamp(cheekR * 1.2, 0, 1)),
              });
            } else {
              setFaceDetected(false);
            }
          }
          rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
      });
    } catch {
      setIsModelLoading(false);
      setIsWebcamActive(false);
      setWebcamError('اجازه دوربین داده نشد یا مدل مدیاپایپ بارگذاری نشد.');
    }
  }, [ensureLandmarker]);

  const startDrivingRecording = useCallback(() => {
    if (!streamRef.current) return;
    recordChunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const rec = new MediaRecorder(streamRef.current, { mimeType });
    recorderRef.current = rec;
    recordStartRef.current = performance.now();
    setDrivingRecordSec(0);

    rec.ondataavailable = (ev) => {
      if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
    };
    rec.onstop = () => {
      const durationSec = (performance.now() - recordStartRef.current) / 1000;
      const blob = new Blob(recordChunksRef.current, { type: mimeType });
      setDrivingVideo((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return {
          blob,
          url: URL.createObjectURL(blob),
          mimeType,
          durationSec,
          source: 'webcam',
        };
      });
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      setIsRecordingDriving(false);
    };

    rec.start(150);
    setIsRecordingDriving(true);
    recordTimerRef.current = window.setInterval(() => {
      setDrivingRecordSec((performance.now() - recordStartRef.current) / 1000);
    }, 100);
  }, []);

  const stopDrivingRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  }, []);

  const clearDrivingVideo = useCallback(() => {
    setDrivingVideo((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      stopWebcam();
      landmarkerRef.current?.close();
    };
  }, [stopWebcam]);

  return {
    videoRef,
    isWebcamActive,
    isModelLoading,
    webcamError,
    faceDetected,
    isRecordingDriving,
    drivingRecordSec,
    drivingVideo,
    startWebcam,
    stopWebcam,
    startDrivingRecording,
    stopDrivingRecording,
    clearDrivingVideo,
  };
}
