import React, { useState } from 'react';
import JSZip from 'jszip';
import { X, Download, CheckCircle2, AlertTriangle, FileJson, Video, Music } from 'lucide-react';
import { AudioTrackData, DrivingVideoData, EmotionBeat, RecordedFrame } from '../types/rig';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  bpm: number;
  durationSec: number;
  beats: EmotionBeat[];
  frames: RecordedFrame[];
  audioTrack: AudioTrackData | null;
  drivingVideo: DrivingVideoData | null;
}

const COLAB_GUIDE_MD = `# راهنمای رندر نهایی کیمیا (Colab T4 — مسیر تست‌شده)

## ۱. انیمیشن چهره با LivePortrait (تایید شده ۲۰۲۶-۱۲-۱۶)
- تصویر مرجع (Source): Kimia-Source.jpg
- ویدیو درایور (Driving Video): فایل driving_video.webm (ضبط شده از چهره واقعی با وب‌کم)
- نوت‌بوک تست‌شده در درایو: Lili-LivePortrait-Colab-Test.ipynb (فقط عکس ورودی را به کیمیا تغییر دهید)

### هشدارهای فنی مهم LivePortrait:
1. دیتکتور چهره LivePortrait نیاز به ویدیوی **چهره واقعی** دارد؛ ویدیوی آدمک خاکستری تشخیص داده نمی‌شود.
2. LivePortrait خروجی بدون صدا می‌سازد و صدا را ورودی نمی‌گیرد.
3. فایل‌های .pkl آماده LivePortrait (wink/laugh/talking) با کد فعلی خطای KeyError: c_d_eyes_lst می‌دهند — حتماً از ویدیوی درایور استفاده کنید.
4. نصب سبک روی Colab T4 (نصب سنگین نسخه پین‌شده باعث SIGKILL می‌شود):
   pip install tyro pykalman onnxruntime-gpu ffmpeg-python lmdb onnx

## ۲. لب‌خوانی دقیق با صدا (Lip-Sync)
- ویدیو خروجی LivePortrait + فایل صدا (voice_audio.*) -> MuseTalk (سریع) یا LatentSync (کیفیت اصلی) روی Colab.
- نکته صادقانه: دقت لب‌خوانی زبان فارسی در MuseTalk/LatentSync هنوز تایید قطعی نشده و نیاز به تست نمونه دارد.

## ۳. مسیر آینده (Wan VACE / HappyWan)
- فایل kimia_performance.json شامل داده‌های کامل فریم‌به‌فریم سر و میمیک و ضرب‌آهنگ برای استفاده در رندرهای آینده نگهداری شده است.
`;

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  bpm,
  durationSec,
  beats,
  frames,
  audioTrack,
  drivingVideo,
}) => {
  const [isZipping, setIsZipping] = useState(false);

  if (!isOpen) return null;

  const hasTimelinePerf = frames.length > 0 || beats.length > 0;
  const hasRealDrivingVideo = Boolean(drivingVideo && drivingVideo.source === 'webcam');
  const hasAudio = Boolean(audioTrack);

  const buildPerformanceJson = () => {
    return JSON.stringify(
      {
        character: {
          id: 'kimia',
          sourcePortrait: 'Kimia-Source.jpg',
          sheetReference: 'Kimia-Sheet-6Angle-1.jpg',
          identityLocked: true,
        },
        timeline: {
          bpm,
          durationSec,
          emotionBeats: beats,
          recordedFrameCount: frames.length,
          frames,
        },
        media: {
          hasWebcamDrivingVideo: hasRealDrivingVideo,
          drivingVideoDurationSec: drivingVideo?.durationSec ?? 0,
          hasVoiceAudio: hasAudio,
          voiceFileName: audioTrack?.name ?? null,
          voiceDurationSec: audioTrack?.durationSec ?? 0,
        },
        renderRoute: {
          faceAnimation: 'LivePortrait on Colab T4 (use real-face webcam driving video, NOT .pkl templates)',
          lipSync: 'MuseTalk (fast) or LatentSync (hero) — Persian accuracy unverified until tested',
          futureRigRoute: 'Wan VACE / HappyWan (JSON rig data preserved)',
        },
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );
  };

  const handleDownloadZip = async () => {
    setIsZipping(true);
    try {
      const zip = new JSZip();
      zip.file('kimia_performance.json', buildPerformanceJson());
      zip.file('COLAB_RENDER_GUIDE.md', COLAB_GUIDE_MD);

      if (drivingVideo) {
        zip.file('driving_video.webm', drivingVideo.blob);
      }
      if (audioTrack) {
        const ext = audioTrack.name.split('.').pop() || 'webm';
        zip.file(`voice_audio.${ext}`, audioTrack.blob);
      }

      // Include Kimia's source portrait so the Colab bundle is self-contained
      try {
        const resp = await fetch('/assets/aistudio/Kimia-Source_94041341.jpg');
        if (resp.ok) {
          zip.file('Kimia-Source.jpg', await resp.blob());
        }
      } catch {
        // Optional if fetch fails
      }

      const content = await zip.generateAsync({ type: 'blob' });
      triggerDownload(content, `kimia-studio-package-${Date.now()}.zip`);
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-[#13151B] border border-white/12 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#F2F0EC]">خروجی پکیج و مسیر رندر کولب</h2>
            <p className="text-xs text-[#989BA6]">بررسی کیفیت قبل از دانلود فایل‌های آماده رندر</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1A1D25] text-[#989BA6] hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
          {/* QC Checklist */}
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold text-[#F2F0EC]">چک‌لیست کنترل کیفیت (QC)</h3>
            <div className="rounded-xl bg-[#0B0C0F] border border-white/8 divide-y divide-white/8 text-xs">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#F2F0EC]">کاراکتر قفل‌شده روی کیمیا (Kimia-Source.jpg)</span>
                <span className="flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>آماده</span>
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#F2F0EC]">داده تایم‌لاین (فریم ضبط‌شده یا ضرب احساس)</span>
                {hasTimelinePerf ? (
                  <span className="flex items-center gap-1 text-emerald-400 font-mono-tabular">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{frames.length} فریم · {beats.length} ضرب</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-amber-300">
                    <AlertTriangle className="w-4 h-4" />
                    <span>خالی (اختیاری)</span>
                  </span>
                )}
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#F2F0EC]">ویدیو درایور چهره واقعی (وب‌کم برای LivePortrait)</span>
                {hasRealDrivingVideo ? (
                  <span className="flex items-center gap-1 text-emerald-400 font-mono-tabular">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{drivingVideo!.durationSec.toFixed(1)}s</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-amber-300">
                    <AlertTriangle className="w-4 h-4" />
                    <span>ضبط نشده</span>
                  </span>
                )}
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#F2F0EC]">فایل صوتی (برای مرحله MuseTalk / LatentSync)</span>
                {hasAudio ? (
                  <span className="flex items-center gap-1 text-emerald-400 font-mono-tabular">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{audioTrack!.durationSec.toFixed(1)}s</span>
                  </span>
                ) : (
                  <span className="text-[#989BA6]">بدون صدا</span>
                )}
              </div>
            </div>
          </section>

          {/* Honest Colab Render Route */}
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold text-[#E87A5D]">مسیر واقعی رندر روی Colab T4 (بدون رندر جعلی)</h3>
            <div className="rounded-xl bg-[#1A1D25] border border-white/8 p-3.5 text-xs text-[#E6E4DF]/90 leading-relaxed flex flex-col gap-2">
              <p>
                <strong>۱. انیمیشن چهره (LivePortrait — تست‌شده روی Colab T4 رایگان):</strong> تصویر کیمیا + <strong>ویدیو درایور چهره واقعی</strong> (نوت‌بوک <span className="font-mono-tabular text-[#E87A5D]">Lili-LivePortrait-Colab-Test.ipynb</span> در درایو).
              </p>
              <p className="text-[#989BA6]">
                نکته مهم: LivePortrait صدا قبول نمی‌کند و ویدیوی آدمک خاکستری را هم تشخیص نمی‌دهد (دیتکتور چهره واقعی لازم دارد). فایل‌های <span className="font-mono-tabular">.pkl</span> آماده ناسازگار هستند (<span className="font-mono-tabular">KeyError: c_d_eyes_lst</span>). برای نصب روی کولب فقط پکیج‌های سبک نصب شود:
                <span className="block mt-1 px-2 py-1 rounded bg-black/40 font-mono-tabular text-[11px] text-[#F2F0EC]" dir="ltr">
                  pip install tyro pykalman onnxruntime-gpu ffmpeg-python lmdb onnx
                </span>
              </p>
              <p>
                <strong>۲. لب‌خوانی دقیق با صدا:</strong> خروجی ویدیو + فایل صدا ← <strong>MuseTalk</strong> (سریع) یا <strong>LatentSync</strong> (کیفیت اصلی) روی کولب. <span className="text-amber-300">دقت لب‌خوانی فارسی هنوز تایید قطعی نشده و نیاز به تست دارد.</span>
              </p>
            </div>
          </section>

          {/* Individual File Downloads */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  new Blob([buildPerformanceJson()], { type: 'application/json' }),
                  'kimia_performance.json'
                )
              }
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#1A1D25] border border-white/10 hover:border-white/25 text-xs text-[#F2F0EC] flex items-center justify-center gap-1.5"
            >
              <FileJson className="w-4 h-4 text-[#E87A5D]" />
              <span>دانلود JSON</span>
            </button>

            <button
              type="button"
              disabled={!drivingVideo}
              onClick={() => drivingVideo && triggerDownload(drivingVideo.blob, 'driving_video.webm')}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#1A1D25] border border-white/10 hover:border-white/25 disabled:opacity-40 disabled:pointer-events-none text-xs text-[#F2F0EC] flex items-center justify-center gap-1.5"
            >
              <Video className="w-4 h-4 text-[#E87A5D]" />
              <span>دانلود ویدیو درایور</span>
            </button>

            <button
              type="button"
              disabled={!audioTrack}
              onClick={() => {
                if (!audioTrack) return;
                const ext = audioTrack.name.split('.').pop() || 'webm';
                triggerDownload(audioTrack.blob, `voice_audio.${ext}`);
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#1A1D25] border border-white/10 hover:border-white/25 disabled:opacity-40 disabled:pointer-events-none text-xs text-[#F2F0EC] flex items-center justify-center gap-1.5"
            >
              <Music className="w-4 h-4 text-[#E87A5D]" />
              <span>دانلود فایل صدا</span>
            </button>
          </section>
        </div>

        <div className="px-5 py-4 border-t border-white/10 flex items-center justify-end gap-3 bg-[#0B0C0F]/60">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl text-xs text-[#989BA6] hover:text-white"
          >
            بستن
          </button>
          <button
            type="button"
            disabled={isZipping}
            onClick={handleDownloadZip}
            className="min-h-[44px] px-5 rounded-xl bg-[#E87A5D] text-black font-semibold text-xs flex items-center gap-2 hover:brightness-110 disabled:opacity-60 transition"
          >
            <Download className="w-4 h-4" />
            <span>{isZipping ? 'در حال آماده‌سازی...' : 'دانلود پکیج کامل (ZIP)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
