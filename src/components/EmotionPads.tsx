import React, { useRef } from 'react';
import { Mic, Square, Upload, Trash2, Volume2, VolumeX } from 'lucide-react';
import { EMOTION_PRESETS } from '../data/presets';
import { AudioTrackData, EmotionId } from '../types/rig';

interface EmotionPadsProps {
  activeEmotion: EmotionId | null;
  onSelectEmotion: (id: EmotionId) => void;
  coupleMimic: boolean;
  onToggleCoupleMimic: () => void;
  liveMicroMotion: boolean;
  onToggleLiveMicroMotion: () => void;
  // Voice lane props
  audioTrack: AudioTrackData | null;
  isRecordingMic: boolean;
  micError: string | null;
  audioPreviewEnabled: boolean;
  onToggleAudioPreview: () => void;
  onStartMic: () => void;
  onStopMic: () => void;
  onUploadAudio: (file: File) => void;
  onClearAudio: () => void;
}

export const EmotionPads: React.FC<EmotionPadsProps> = ({
  activeEmotion,
  onSelectEmotion,
  coupleMimic,
  onToggleCoupleMimic,
  liveMicroMotion,
  onToggleLiveMicroMotion,
  audioTrack,
  isRecordingMic,
  micError,
  audioPreviewEnabled,
  onToggleAudioPreview,
  onStartMic,
  onStopMic,
  onUploadAudio,
  onClearAudio,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <aside className="w-full max-h-[36dvh] lg:max-h-none lg:w-[340px] xl:w-[360px] shrink-0 bg-[#13151B] border-t lg:border-t-0 lg:border-r border-white/10 p-4 flex flex-col gap-4 overflow-y-auto">
      {/* Section 1: 9 Big Emotion Pads */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F2F0EC]">پدهای احساس کیمیا</h2>
          <span className="text-[11px] text-[#989BA6]">لمس برای تغییر حالت</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {EMOTION_PRESETS.map((preset) => {
            const isSelected = activeEmotion === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectEmotion(preset.id)}
                className={`min-h-[56px] px-2.5 py-2 rounded-xl border text-right flex flex-col justify-center transition-all active:scale-[0.97] ${
                  isSelected
                    ? 'bg-[#E87A5D] text-black border-[#E87A5D] shadow-lg shadow-[#E87A5D]/15'
                    : 'bg-[#1A1D25] text-[#F2F0EC] border-white/8 hover:border-white/20 hover:bg-[#212530]'
                }`}
              >
                <span className="text-sm font-semibold leading-tight truncate">{preset.labelFa}</span>
                <span
                  className={`text-[10px] mt-0.5 truncate ${
                    isSelected ? 'text-black/75' : 'text-[#989BA6]'
                  }`}
                >
                  {preset.shortHint}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="h-px bg-white/8" />

      {/* Section 2: Natural Rig Behavior Toggles */}
      <section className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onToggleCoupleMimic}
          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#1A1D25] border border-white/8 hover:border-white/20 flex items-center justify-between gap-2 text-right transition-colors"
        >
          <div>
            <div className="text-xs font-medium text-[#F2F0EC]">همراهی میمیک با سر</div>
            <div className="text-[10px] text-[#989BA6]">تکان دادن سر حالت چشم و ابرو را تغییر می‌دهد</div>
          </div>
          <span
            className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
              coupleMimic ? 'bg-[#E87A5D] justify-start' : 'bg-white/15 justify-end'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white shadow" />
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleLiveMicroMotion}
          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#1A1D25] border border-white/8 hover:border-white/20 flex items-center justify-between gap-2 text-right transition-colors"
        >
          <div>
            <div className="text-xs font-medium text-[#F2F0EC]">حرکت زنده طبیعی</div>
            <div className="text-[10px] text-[#989BA6]">تنفس، پلک خودکار و حرکت ریز</div>
          </div>
          <span
            className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
              liveMicroMotion ? 'bg-[#E87A5D] justify-start' : 'bg-white/15 justify-end'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white shadow" />
          </span>
        </button>
      </section>

      <div className="h-px bg-white/8" />

      {/* Section 3: Voice Lane (Upload / Record + Honest Amplitude Preview Notice) */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F2F0EC]">لاین صدا</h2>
          {audioTrack && (
            <button
              type="button"
              onClick={onToggleAudioPreview}
              className="text-[11px] text-[#989BA6] hover:text-white flex items-center gap-1"
            >
              {audioPreviewEnabled ? <Volume2 className="w-3.5 h-3.5 text-[#E87A5D]" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{audioPreviewEnabled ? 'پیش‌نمایش فک فعال' : 'پیش‌نمایش فک خاموش'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {!isRecordingMic ? (
            <button
              type="button"
              onClick={onStartMic}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#1A1D25] border border-white/10 hover:border-[#E87A5D]/60 text-xs font-medium text-[#F2F0EC] flex items-center justify-center gap-1.5 transition"
            >
              <Mic className="w-4 h-4 text-[#E87A5D]" />
              <span>ضبط صدا</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStopMic}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>توقف ضبط</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#1A1D25] border border-white/10 hover:border-white/25 text-xs font-medium text-[#F2F0EC] flex items-center justify-center gap-1.5 transition"
          >
            <Upload className="w-4 h-4 text-[#989BA6]" />
            <span>آپلود صدا</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadAudio(f);
              e.currentTarget.value = '';
            }}
          />
        </div>

        {micError && <p className="text-[11px] text-rose-400">{micError}</p>}

        {audioTrack ? (
          <div className="px-3 py-2 rounded-xl bg-[#1A1D25] border border-white/8 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#F2F0EC] truncate">{audioTrack.name}</div>
              <div className="text-[10px] text-[#989BA6] font-mono-tabular">
                {audioTrack.durationSec.toFixed(1)} ثانیه
              </div>
            </div>
            <button
              type="button"
              onClick={onClearAudio}
              title="حذف صدا"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#989BA6] hover:text-rose-400 hover:bg-white/5 shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <p className="text-[11px] text-[#989BA6] leading-relaxed">
            برای زمان‌بندی دهان یک فایل صوتی اضافه یا ضبط کنید.
          </p>
        )}

        <p className="text-[10px] text-amber-300/80 leading-relaxed">
          پیش‌نمایش بر اساس بلندی صدا است و لب‌خوانی دقیق نهایی نیست (لب‌خوانی نهایی با MuseTalk یا LatentSync در کولب انجام می‌شود).
        </p>
      </section>
    </aside>
  );
};
