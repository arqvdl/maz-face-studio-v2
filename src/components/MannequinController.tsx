import React, { useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { clamp, computeHeadMimicCoupling } from '../data/presets';
import { RigParams } from '../types/rig';

interface MannequinControllerProps {
  rig: RigParams;
  coupleMimic: boolean;
  onUpdateRig: (patch: Partial<RigParams>) => void;
  onResetPose: () => void;
}

/**
 * Corner 2.5D Mannequin Head Controller ("آدمک هم‌گام").
 * Synced bidirectionally with Kimia's face:
 * - Dragging this mannequin rotates Kimia's head pose AND drives coupled facial mimic live.
 * - Dragging Kimia's face or tapping emotion pads updates this mannequin head in real time.
 */
export const MannequinController: React.FC<MannequinControllerProps> = ({
  rig,
  coupleMimic,
  onUpdateRig,
  onResetPose,
}) => {
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; y: number; yaw: number; pitch: number; roll: number; isRoll: boolean }>({
    x: 0,
    y: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    isRoll: false,
  });

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    startRef.current = {
      x: e.clientX,
      y: e.clientY,
      yaw: rig.headYaw,
      pitch: rig.headPitch,
      roll: rig.headRoll,
      isRoll: e.shiftKey || e.button === 2,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const dx = (e.clientX - startRef.current.x) / 56;
    const dy = (e.clientY - startRef.current.y) / 56;

    let nextYaw = startRef.current.yaw;
    let nextPitch = startRef.current.pitch;
    let nextRoll = startRef.current.roll;

    if (startRef.current.isRoll) {
      nextRoll = clamp(startRef.current.roll + dx, -1, 1);
    } else {
      nextYaw = clamp(startRef.current.yaw + dx, -1, 1);
      nextPitch = clamp(startRef.current.pitch - dy, -1, 1);
      // Slight natural roll when turning laterally
      nextRoll = clamp(startRef.current.roll + dx * 0.22, -1, 1);
    }

    if (coupleMimic) {
      const mimic = computeHeadMimicCoupling(nextYaw, nextPitch, nextRoll);
      onUpdateRig({
        headYaw: nextYaw,
        headPitch: nextPitch,
        headRoll: nextRoll,
        ...mimic,
      });
    } else {
      onUpdateRig({
        headYaw: nextYaw,
        headPitch: nextPitch,
        headRoll: nextRoll,
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // Visual 2.5D projection offsets for the mannequin SVG face
  const px = rig.headYaw * 15;
  const py = -rig.headPitch * 13;
  const rotDeg = rig.headRoll * 20;

  const eyeHeightL = Math.max(1.2, 6.2 * clamp(rig.eyeOpenL, 0.05, 1.35));
  const eyeHeightR = Math.max(1.2, 6.2 * clamp(rig.eyeOpenR, 0.05, 1.35));
  const browYL = 39 - rig.browL * 4.5 + rig.browFurrow * 2;
  const browYR = 39 - rig.browR * 4.5 + rig.browFurrow * 2;

  const mouthY = 67 + py * 0.25;
  const cornerLiftL = -rig.smileL * 5.5 - rig.smirk * 2.5;
  const cornerLiftR = -rig.smileR * 5.5 + rig.smirk * 2.5;
  const jawDrop = rig.jawOpen * 9.5;

  return (
    <div
      className="select-none rounded-2xl bg-[#13151B]/88 backdrop-blur-md border border-white/10 p-2.5 flex flex-col items-center gap-1.5 shadow-xl"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="w-full flex items-center justify-between gap-2 px-1">
        <span className="text-[11px] font-medium text-[#989BA6] whitespace-nowrap">آدمک هم‌گام</span>
        <button
          type="button"
          onClick={onResetPose}
          title="بازگشت سر به مرکز"
          className="w-6 h-6 rounded-md flex items-center justify-center text-[#989BA6] hover:text-white hover:bg-white/10 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      <svg
        viewBox="0 0 100 106"
        className={`w-24 h-24 sm:w-28 sm:h-28 touch-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {/* Subtle calibration ring */}
        <circle cx="50" cy="52" r="44" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.09)" strokeWidth="1" strokeDasharray="3 3" />

        {/* Neck */}
        <path d="M40 78 L40 98 L60 98 L60 78 Z" fill="#2A2D38" />

        {/* Head group */}
        <g transform={`translate(50 50) rotate(${rotDeg}) translate(-50 -50)`}>
          {/* Cranium silhouette */}
          <ellipse
            cx={50 + px * 0.35}
            cy={50 + py * 0.35}
            rx="27"
            ry="33"
            fill="#343846"
            stroke={dragging ? '#E87A5D' : 'rgba(255,255,255,0.22)'}
            strokeWidth="1.5"
          />

          {/* Facial plane features shifted by 2.5D yaw/pitch */}
          <g transform={`translate(${px * 0.72}, ${py * 0.72})`}>
            {/* Center axis cross */}
            <line x1="50" y1="23" x2="50" y2="78" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

            {/* Brows */}
            <path
              d={`M 32 ${browYL} Q 39 ${browYL - 2.5 - rig.browL * 2} 45 ${browYL + rig.browFurrow * 2.5}`}
              stroke="#E6E4DF"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={`M 55 ${browYR + rig.browFurrow * 2.5} Q 61 ${browYR - 2.5 - rig.browR * 2} 68 ${browYR}`}
              stroke="#E6E4DF"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />

            {/* Eyes + gaze */}
            <ellipse cx="38.5" cy="48" rx="5.2" ry={eyeHeightL} fill="#12141A" />
            {rig.eyeOpenL > 0.25 && (
              <circle cx={38.5 + rig.gazeX * 2.1} cy={48 - rig.gazeY * 1.8} r="2" fill="#E87A5D" />
            )}

            <ellipse cx="61.5" cy="48" rx="5.2" ry={eyeHeightR} fill="#12141A" />
            {rig.eyeOpenR > 0.25 && (
              <circle cx={61.5 + rig.gazeX * 2.1} cy={48 - rig.gazeY * 1.8} r="2" fill="#E87A5D" />
            )}

            {/* Nose */}
            <path d="M 50 47 L 48.5 57 L 51.5 57" stroke="rgba(255,255,255,0.38)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />

            {/* Mouth (live mimic) */}
            <path
              d={`M 40 ${mouthY + cornerLiftL} Q 50 ${mouthY + jawDrop * 0.9} 60 ${mouthY + cornerLiftR} Q 50 ${mouthY + jawDrop * 1.35 + (cornerLiftL + cornerLiftR) * 0.15} 40 ${mouthY + cornerLiftL}`}
              fill={jawDrop > 1.2 ? '#14151B' : 'none'}
              stroke="#E87A5D"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>
      </svg>

      <span className="text-[10px] text-[#989BA6] text-center leading-tight">
        بکشید: چرخش سر + میمیک
      </span>
    </div>
  );
};
