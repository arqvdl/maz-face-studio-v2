import React, { useEffect, useRef, useState } from 'react';
import { Camera, RotateCcw, Video, Square } from 'lucide-react';
import { clamp, computeHeadMimicCoupling } from '../data/presets';
import { KIMIA_UV } from '../engine/kimiaMesh';
import { KimiaWebGLRenderer } from '../engine/KimiaWebGLRenderer';
import { DragZone, RigParams } from '../types/rig';
import { MannequinController } from './MannequinController';

interface KimiaStageProps {
  rigRef: React.MutableRefObject<RigParams>;
  uiRig: RigParams;
  showHandles: boolean;
  coupleMimic: boolean;
  liveMicroMotion: boolean;
  onUpdateRig: (patch: Partial<RigParams>, snapImmediately?: boolean) => void;
  onResetPose: () => void;
  // Webcam props
  webcamVideoRef: React.RefObject<HTMLVideoElement | null>;
  isWebcamActive: boolean;
  isModelLoading: boolean;
  faceDetected: boolean;
  webcamError: string | null;
  isRecordingDriving: boolean;
  drivingRecordSec: number;
  onStartDrivingRecord: () => void;
  onStopDrivingRecord: () => void;
}

function toStagePct(u: number, v: number): { left: string; top: string } {
  const ty = (v - KIMIA_UV.cropTop) / (KIMIA_UV.cropBottom - KIMIA_UV.cropTop);
  return {
    left: `${(u * 100).toFixed(2)}%`,
    top: `${(ty * 100).toFixed(2)}%`,
  };
}

export const KimiaStage: React.FC<KimiaStageProps> = ({
  rigRef,
  uiRig,
  showHandles,
  coupleMimic,
  liveMicroMotion,
  onUpdateRig,
  onResetPose,
  webcamVideoRef,
  isWebcamActive,
  isModelLoading,
  faceDetected,
  webcamError,
  isRecordingDriving,
  drivingRecordSec,
  onStartDrivingRecord,
  onStopDrivingRecord,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<KimiaWebGLRenderer | null>(null);
  const [imageReady, setImageReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [activeZone, setActiveZone] = useState<DragZone | null>(null);
  const [intensityToast, setIntensityToast] = useState(false);

  const dragStateRef = useRef<{
    zone: DragZone;
    startX: number;
    startY: number;
    startRig: RigParams;
    isRoll: boolean;
  } | null>(null);

  // Initialize WebGL2 mesh renderer & run 60fps animation loop with organic micro-motion
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new KimiaWebGLRenderer(
      canvas,
      '/assets/aistudio/Kimia-Source_94041341.jpg',
      () => setImageReady(true),
      () => setWebglError(true)
    );
    rendererRef.current = renderer;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    let rafId = 0;
    let nextBlinkAt = performance.now() + 2600 + Math.random() * 2200;
    let blinkStart = -1;

    const tick = (now: number) => {
      if (renderer.isReady()) {
        const base = rigRef.current;
        const t = now * 0.001;
        let renderRig = base;

        if (liveMicroMotion) {
          // Gentle organic breathing, subtle head float, and natural micro-blinks
          let blinkFactor = 1;
          if (now >= nextBlinkAt && blinkStart < 0) {
            blinkStart = now;
          }
          if (blinkStart >= 0) {
            const dt = now - blinkStart;
            const blinkDur = 175;
            if (dt < blinkDur) {
              const p = dt / blinkDur;
              blinkFactor = 1 - Math.sin(p * Math.PI) * 0.92;
            } else {
              blinkStart = -1;
              nextBlinkAt = now + 3100 + Math.random() * 3400;
            }
          }

          renderRig = {
            ...base,
            headYaw: base.headYaw + Math.sin(t * 0.65) * 0.018,
            headPitch: base.headPitch + Math.sin(t * 0.95 + 1.2) * 0.015,
            headRoll: base.headRoll + Math.cos(t * 0.55) * 0.012,
            gazeX: base.gazeX + Math.sin(t * 1.4) * 0.025,
            eyeOpenL: base.eyeOpenL > 0.4 ? base.eyeOpenL * blinkFactor : base.eyeOpenL,
            eyeOpenR: base.eyeOpenR > 0.4 ? base.eyeOpenR * blinkFactor : base.eyeOpenR,
          };
        }

        renderer.render(renderRig, t * 1.55);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.dispose();
    };
  }, [rigRef, liveMicroMotion]);

  // Direct hit-test on Kimia's face normalized coordinates
  const detectZoneFromPointer = (clientX: number, clientY: number): DragZone => {
    const canvas = canvasRef.current;
    if (!canvas) return 'head';
    const rect = canvas.getBoundingClientRect();
    const u = (clientX - rect.left) / rect.width;
    const ty = (clientY - rect.top) / rect.height;
    const v = KIMIA_UV.cropTop + ty * (KIMIA_UV.cropBottom - KIMIA_UV.cropTop);

    const dist = (au: number, av: number) => Math.hypot(u - au, (v - av) * 1.75);

    if (dist(KIMIA_UV.browL.u, KIMIA_UV.browL.v) < 0.07) return 'browL';
    if (dist(KIMIA_UV.browR.u, KIMIA_UV.browR.v) < 0.07) return 'browR';
    if (dist(KIMIA_UV.eyeL.u, KIMIA_UV.eyeL.v) < 0.072) return 'eyeL';
    if (dist(KIMIA_UV.eyeR.u, KIMIA_UV.eyeR.v) < 0.072) return 'eyeR';
    if (dist(KIMIA_UV.mouthL.u, KIMIA_UV.mouthL.v) < 0.068) return 'mouthL';
    if (dist(KIMIA_UV.mouthR.u, KIMIA_UV.mouthR.v) < 0.068) return 'mouthR';
    if (dist(KIMIA_UV.chin.u, KIMIA_UV.chin.v - 0.025) < 0.088) return 'jaw';
    if (dist(KIMIA_UV.noseTip.u, KIMIA_UV.noseTip.v) < 0.065) return 'cheekNose';
    return 'head';
  };

  const startZoneDrag = (zone: DragZone, e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setActiveZone(zone);
    dragStateRef.current = {
      zone,
      startX: e.clientX,
      startY: e.clientY,
      startRig: { ...rigRef.current },
      isRoll: e.shiftKey || e.button === 2,
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const zone = detectZoneFromPointer(e.clientX, e.clientY);
    startZoneDrag(zone, e);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragStateRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / 110;
    const dy = (e.clientY - d.startY) / 110;
    const s = d.startRig;

    switch (d.zone) {
      case 'head': {
        if (d.isRoll) {
          const nextRoll = clamp(s.headRoll + dx * 1.4, -1, 1);
          const mimic = coupleMimic ? computeHeadMimicCoupling(s.headYaw, s.headPitch, nextRoll) : {};
          onUpdateRig({ headRoll: nextRoll, ...mimic }, true);
        } else {
          const nextYaw = clamp(s.headYaw + dx * 1.4, -1, 1);
          const nextPitch = clamp(s.headPitch - dy * 1.4, -1, 1);
          const nextRoll = clamp(s.headRoll + dx * 0.25, -1, 1);
          const mimic = coupleMimic ? computeHeadMimicCoupling(nextYaw, nextPitch, nextRoll) : {};
          onUpdateRig({ headYaw: nextYaw, headPitch: nextPitch, headRoll: nextRoll, ...mimic }, true);
        }
        break;
      }
      case 'browL':
        onUpdateRig(
          {
            browL: clamp(s.browL - dy * 2.2, -1, 1),
            browFurrow: clamp(s.browFurrow + dx * 1.4, 0, 1),
          },
          true
        );
        break;
      case 'browR':
        onUpdateRig(
          {
            browR: clamp(s.browR - dy * 2.2, -1, 1),
            browFurrow: clamp(s.browFurrow - dx * 1.4, 0, 1),
          },
          true
        );
        break;
      case 'eyeL':
        onUpdateRig(
          {
            eyeOpenL: clamp(s.eyeOpenL - dy * 2.2, 0.02, 1.38),
            gazeX: clamp(s.gazeX + dx * 1.8, -1, 1),
          },
          true
        );
        break;
      case 'eyeR':
        onUpdateRig(
          {
            eyeOpenR: clamp(s.eyeOpenR - dy * 2.2, 0.02, 1.38),
            gazeX: clamp(s.gazeX + dx * 1.8, -1, 1),
          },
          true
        );
        break;
      case 'mouthL':
        onUpdateRig(
          {
            smileL: clamp(s.smileL - dy * 2.2, -1, 1),
            mouthWidth: clamp(s.mouthWidth - dx * 1.4, -0.6, 0.6),
            cheekL: clamp(s.cheekL - dy * 0.9, 0, 1),
          },
          true
        );
        break;
      case 'mouthR':
        onUpdateRig(
          {
            smileR: clamp(s.smileR - dy * 2.2, -1, 1),
            mouthWidth: clamp(s.mouthWidth + dx * 1.4, -0.6, 0.6),
            cheekR: clamp(s.cheekR - dy * 0.9, 0, 1),
          },
          true
        );
        break;
      case 'jaw':
        onUpdateRig(
          {
            jawOpen: clamp(s.jawOpen + dy * 2.1, 0, 1),
            mouthWidth: clamp(s.mouthWidth + dx * 1.1, -0.6, 0.6),
          },
          true
        );
        break;
      case 'cheekNose':
        onUpdateRig(
          {
            noseScrunch: clamp(s.noseScrunch - dy * 2.0, 0, 1),
            cheekL: clamp(s.cheekL - dy * 1.2, 0, 1),
            cheekR: clamp(s.cheekR - dy * 1.2, 0, 1),
          },
          true
        );
        break;
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    setActiveZone(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const pinchRef = useRef<{ dist: number; intensity: number } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showIntensityFlash = () => {
    setIntensityToast(true);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setIntensityToast(false), 1200);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = -Math.sign(e.deltaY) * 0.08;
    const nextIntensity = clamp(rigRef.current.intensity + delta, 0.2, 1.8);
    onUpdateRig({ intensity: nextIntensity }, true);
    showIntensityFlash();
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      dragStateRef.current = null;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = { dist: Math.hypot(dx, dy), intensity: rigRef.current.intensity };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scale = dist / Math.max(1, pinchRef.current.dist);
      const nextIntensity = clamp(pinchRef.current.intensity * scale, 0.2, 1.8);
      onUpdateRig({ intensity: nextIntensity }, true);
      showIntensityFlash();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) pinchRef.current = null;
  };

  const handleMarkers: { zone: DragZone; label: string; u: number; v: number }[] = [
    { zone: 'browL', label: 'ابرو راست', u: KIMIA_UV.browL.u, v: KIMIA_UV.browL.v },
    { zone: 'browR', label: 'ابرو چپ', u: KIMIA_UV.browR.u, v: KIMIA_UV.browR.v },
    { zone: 'eyeL', label: 'چشم راست', u: KIMIA_UV.eyeL.u, v: KIMIA_UV.eyeL.v },
    { zone: 'eyeR', label: 'چشم چپ', u: KIMIA_UV.eyeR.u, v: KIMIA_UV.eyeR.v },
    { zone: 'cheekNose', label: 'بینی', u: KIMIA_UV.noseTip.u, v: KIMIA_UV.noseTip.v },
    { zone: 'mouthL', label: 'گوشه لب', u: KIMIA_UV.mouthL.u, v: KIMIA_UV.mouthL.v },
    { zone: 'mouthR', label: 'گوشه لب', u: KIMIA_UV.mouthR.u, v: KIMIA_UV.mouthR.v },
    { zone: 'jaw', label: 'فک', u: KIMIA_UV.chin.u, v: KIMIA_UV.chin.v - 0.02 },
  ];

  return (
    <div
      className="relative w-full h-full flex items-center justify-center bg-[#0B0C0F] overflow-hidden select-none"
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Portrait Container (aspect matches cropped Kimia portrait 684 x 1206 -> 0.567) */}
      <div
        className="relative h-full max-h-full aspect-[684/1206] max-w-full rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-[#13151B] touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
      >
        <canvas
          ref={canvasRef}
          width={684}
          height={1206}
          className="w-full h-full block"
        />

        {/* Fallback image if WebGL fails or still loading */}
        {(!imageReady || webglError) && (
          <img
            src="/assets/aistudio/Kimia-Source_94041341.jpg"
            alt="کیمیا"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        {/* Direct Manipulation Landmark Handles */}
        {showHandles && (
          <div className="absolute inset-0 pointer-events-none">
            {handleMarkers.map((m) => {
              const pos = toStagePct(m.u, m.v);
              const isAct = activeZone === m.zone;
              return (
                <button
                  key={m.zone}
                  type="button"
                  title={m.label}
                  onPointerDown={(e) => startZoneDrag(m.zone, e)}
                  style={{ left: pos.left, top: pos.top }}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border transition-transform ${
                    isAct
                      ? 'bg-[#E87A5D] border-white scale-125'
                      : 'bg-black/45 border-white/60 hover:border-[#E87A5D] hover:scale-110'
                  }`}
                />
              );
            })}
          </div>
        )}

        {/* Top-Right Compact Hint & Intensity Readout */}
        <div className="absolute top-3 right-3 flex items-center gap-2 pointer-events-none">
          <div className="px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-sm text-[11px] text-[#E6E4DF]/90">
            <span>کیمیا</span>
            <span className="mx-1.5 text-white/30">·</span>
            <span className="font-mono-tabular">شدت {uiRig.intensity.toFixed(1)}×</span>
          </div>
          {intensityToast && (
            <div className="px-2.5 py-1 rounded-lg bg-[#E87A5D] text-black text-[11px] font-semibold font-mono-tabular">
              {uiRig.intensity.toFixed(1)}×
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Left Synced Mannequin Controller */}
      <div className="absolute bottom-3 left-3 z-20">
        <MannequinController
          rig={uiRig}
          coupleMimic={coupleMimic}
          onUpdateRig={(patch) => onUpdateRig(patch, true)}
          onResetPose={onResetPose}
        />
      </div>

      {/* Top-Left Quick Reset + Webcam PiP */}
      <div className="absolute top-3 left-3 z-20 flex flex-col items-start gap-2">
        <button
          type="button"
          onClick={onResetPose}
          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#13151B]/90 backdrop-blur-md border border-white/10 text-xs text-[#F2F0EC] hover:border-white/25 flex items-center gap-1.5 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#E87A5D]" />
          <span>حالت خنثی</span>
        </button>

        {(isWebcamActive || isModelLoading || webcamError) && (
          <div className="w-40 sm:w-48 rounded-xl overflow-hidden bg-[#13151B]/95 border border-white/15 shadow-2xl">
            <div className="relative aspect-[4/3] bg-black">
              <video
                ref={webcamVideoRef}
                muted
                playsInline
                className="w-full h-full object-cover -scale-x-100"
              />
              {isModelLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-[11px] text-[#F2F0EC] px-2 text-center">
                  بارگذاری مدل چهره...
                </div>
              )}
              {webcamError && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-[11px] text-rose-300 px-2 text-center">
                  {webcamError}
                </div>
              )}
              {isWebcamActive && (
                <div className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded bg-black/65 text-[10px] text-[#F2F0EC] flex items-center gap-1">
                  <Camera className="w-3 h-3 text-[#E87A5D]" />
                  <span>{faceDetected ? 'چهره متصل' : 'جستجوی چهره'}</span>
                </div>
              )}
            </div>

            {isWebcamActive && (
              <div className="p-2 flex items-center justify-between gap-2 border-t border-white/10">
                {!isRecordingDriving ? (
                  <button
                    type="button"
                    onClick={onStartDrivingRecord}
                    className="w-full min-h-[36px] px-2.5 py-1 rounded-lg bg-[#E87A5D] text-black font-semibold text-[11px] flex items-center justify-center gap-1.5 hover:brightness-110 transition"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>ضبط ویدیو درایور</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStopDrivingRecord}
                    className="w-full min-h-[36px] px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold text-[11px] flex items-center justify-center gap-1.5"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span className="font-mono-tabular">توقف ({drivingRecordSec.toFixed(1)}s)</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom-Right Subtle Direct Manipulation Guide */}
      <div className="hidden md:block absolute bottom-3 right-3 px-3 py-2 rounded-xl bg-[#13151B]/80 backdrop-blur-sm border border-white/10 text-[11px] text-[#989BA6] pointer-events-none">
        کشیدن روی سر: چرخش · کشیدن ابرو، چشم یا گوشه لب: میمیک · اسکرول: شدت حالت
      </div>
    </div>
  );
};
