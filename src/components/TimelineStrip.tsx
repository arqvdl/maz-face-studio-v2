import React, { useRef } from 'react';
import { Circle, Play, Pause, Square, Trash2, Plus } from 'lucide-react';
import { EMOTION_MAP } from '../data/presets';
import { AudioTrackData, EmotionBeat, EmotionId, RecordedFrame } from '../types/rig';

interface TimelineStripProps {
  durationSec: number;
  currentTimeSec: number;
  isPlaying: boolean;
  isRecordingPerf: boolean;
  bpm: number;
  beats: EmotionBeat[];
  frames: RecordedFrame[];
  audioTrack: AudioTrackData | null;
  selectedEmotion: EmotionId;
  onToggleRecordPerf: () => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onSeek: (timeSec: number) => void;
  onClearTimeline: () => void;
  onChangeBpm: (bpm: number) => void;
  onToggleBeatAt: (timeSec: number) => void;
  onStampCurrentBeat: () => void;
}

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

export const TimelineStrip: React.FC<TimelineStripProps> = ({
  durationSec,
  currentTimeSec,
  isPlaying,
  isRecordingPerf,
  bpm,
  beats,
  frames,
  audioTrack,
  selectedEmotion,
  onToggleRecordPerf,
  onTogglePlay,
  onStop,
  onSeek,
  onClearTimeline,
  onChangeBpm,
  onToggleBeatAt,
  onStampCurrentBeat,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const beatIntervalSec = 60 / bpm;
  const totalBeats = Math.floor(durationSec / beatIntervalSec);
  const beatSlots: number[] = [];
  for (let i = 0; i <= totalBeats; i++) {
    beatSlots.push(Number((i * beatIntervalSec).toFixed(3)));
  }

  const scrubFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    // Note: in RTL, left=0 is still visual left; keep timeline L->R for universal audio/video editing intuition
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(ratio * durationSec);
  };

  const progressPct = Math.max(0, Math.min(100, (currentTimeSec / durationSec) * 100));

  return (
    <footer className="w-full shrink-0 bg-[#13151B] border-t border-white/10 px-3 sm:px-5 py-2.5 flex flex-col gap-2">
      {/* Transport & BPM Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {/* Record Performance */}
          <button
            type="button"
            onClick={onToggleRecordPerf}
            className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
              isRecordingPerf
                ? 'bg-rose-600 text-white'
                : 'bg-[#1A1D25] border border-white/10 text-[#F2F0EC] hover:border-[#E87A5D]'
            }`}
          >
            <Circle className={`w-3.5 h-3.5 ${isRecordingPerf ? 'fill-white' : 'fill-[#E87A5D] text-[#E87A5D]'}`} />
            <span>{isRecordingPerf ? 'توقف ضبط اجرا' : 'ضبط اجرا'}</span>
          </button>

          {/* Play / Pause */}
          <button
            type="button"
            onClick={onTogglePlay}
            className="min-h-[40px] min-w-[44px] px-3 py-1.5 rounded-xl bg-[#E87A5D] text-black text-xs font-semibold flex items-center justify-center gap-1.5 hover:brightness-110 transition whitespace-nowrap"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
            <span>{isPlaying ? 'توقف' : 'پخش'}</span>
          </button>

          {/* Stop / Rewind */}
          <button
            type="button"
            onClick={onStop}
            title="بازگشت به ابتدا"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1A1D25] border border-white/10 text-[#989BA6] hover:text-white flex items-center justify-center"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>

          {/* Stamp Beat */}
          <button
            type="button"
            onClick={onStampCurrentBeat}
            className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[#1A1D25] border border-white/10 hover:border-white/25 text-xs text-[#F2F0EC] flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#E87A5D]" />
            <span>ثبت ضرب ({EMOTION_MAP[selectedEmotion].labelFa})</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#989BA6]">
          <div className="flex items-center gap-1.5">
            <span>BPM</span>
            <select
              value={bpm}
              onChange={(e) => onChangeBpm(Number(e.target.value))}
              className="bg-[#1A1D25] border border-white/10 rounded-lg px-2 py-1 text-xs text-[#F2F0EC] font-mono-tabular outline-none"
            >
              {[80, 90, 100, 110, 120, 130, 140].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <span className="text-white/20">·</span>

          <span className="font-mono-tabular text-[#F2F0EC]">
            {formatTime(currentTimeSec)} / {formatTime(durationSec)}
          </span>

          {frames.length > 0 && (
            <>
              <span className="text-white/20 hidden sm:inline">·</span>
              <span className="hidden sm:inline font-mono-tabular">
                {frames.length} فریم
              </span>
            </>
          )}

          <button
            type="button"
            onClick={onClearTimeline}
            title="پاک کردن تایم‌لاین"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#989BA6] hover:text-rose-400 hover:bg-white/5"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Visual Scrubbing Track (LTR direction for standard audio/video timeline progression) */}
      <div
        ref={trackRef}
        dir="ltr"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          scrubFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) scrubFromClientX(e.clientX);
        }}
        className="relative h-14 w-full rounded-xl bg-[#0B0C0F] border border-white/10 overflow-hidden cursor-pointer select-none"
      >
        {/* Audio Waveform Bars */}
        {audioTrack && (
          <div className="absolute inset-x-0 bottom-0 h-8 flex items-end gap-px px-0.5 opacity-60 pointer-events-none">
            {Array.from(audioTrack.peaks).map((p, idx) => (
              <div
                key={idx}
                className="flex-1 bg-[#E87A5D]/65 rounded-t-[1px]"
                style={{ height: `${Math.max(8, p * 100)}%` }}
              />
            ))}
          </div>
        )}

        {/* Recorded Performance Coverage Highlight */}
        {frames.length > 1 && (
          <div
            className="absolute top-0 h-1.5 bg-emerald-400/75 pointer-events-none"
            style={{
              left: `${(frames[0].timeSec / durationSec) * 100}%`,
              width: `${Math.max(1, ((frames[frames.length - 1].timeSec - frames[0].timeSec) / durationSec) * 100)}%`,
            }}
          />
        )}

        {/* BPM Beat Grid & Interactive Beat Slots */}
        {beatSlots.map((slotTime, idx) => {
          const leftPct = (slotTime / durationSec) * 100;
          const existingBeat = beats.find((b) => Math.abs(b.timeSec - slotTime) < beatIntervalSec * 0.35);
          return (
            <div
              key={idx}
              style={{ left: `${leftPct}%` }}
              className="absolute inset-y-0 w-px bg-white/10"
            >
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleBeatAt(slotTime);
                }}
                title={existingBeat ? `حذف ضرب ${EMOTION_MAP[existingBeat.emotionId].labelFa}` : 'افزودن ضرب احساس'}
                className={`absolute top-2 -translate-x-1/2 px-1.5 py-0.5 rounded text-[10px] font-medium transition whitespace-nowrap ${
                  existingBeat
                    ? 'bg-[#E87A5D] text-black shadow'
                    : 'w-3 h-3 rounded-full bg-white/15 hover:bg-[#E87A5D]/70 p-0 top-3'
                }`}
              >
                {existingBeat ? EMOTION_MAP[existingBeat.emotionId].labelFa : ''}
              </button>
            </div>
          );
        })}

        {/* Playhead */}
        <div
          style={{ left: `${progressPct}%` }}
          className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)] pointer-events-none"
        >
          <div className="w-2.5 h-2.5 -translate-x-[4px] bg-white rounded-full" />
        </div>
      </div>
    </footer>
  );
};
