import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, SlidersHorizontal, Crosshair, PackageCheck } from 'lucide-react';
import { AdvancedDrawer } from './components/AdvancedDrawer';
import { EmotionPads } from './components/EmotionPads';
import { ExportModal } from './components/ExportModal';
import { KimiaStage } from './components/KimiaStage';
import { TimelineStrip } from './components/TimelineStrip';
import { EMOTION_MAP, lerpRig, mergeWithNeutral, NEUTRAL_RIG, clamp } from './data/presets';
import { useAudioVoiceLane } from './engine/useAudioVoiceLane';
import { useWebcamFaceLandmarker } from './engine/useWebcamFaceLandmarker';
import { EmotionBeat, EmotionId, RecordedFrame, RigParams } from './types/rig';

function interpolateRecordedFrames(frames: RecordedFrame[], timeSec: number): RigParams | null {
  if (frames.length === 0) return null;
  if (timeSec <= frames[0].timeSec) return frames[0].params;
  const last = frames[frames.length - 1];
  if (timeSec >= last.timeSec) return last.params;

  // Binary search for bracketing frames
  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].timeSec <= timeSec) lo = mid;
    else hi = mid;
  }
  const a = frames[lo];
  const b = frames[hi];
  const span = Math.max(0.0001, b.timeSec - a.timeSec);
  const t = (timeSec - a.timeSec) / span;
  return lerpRig(a.params, b.params, t);
}

export default function App() {
  const rigRef = useRef<RigParams>({ ...NEUTRAL_RIG });
  const [uiRig, setUiRig] = useState<RigParams>({ ...NEUTRAL_RIG });

  const [activeEmotion, setActiveEmotion] = useState<EmotionId | null>('neutral');
  const [selectedBeatEmotion, setSelectedBeatEmotion] = useState<EmotionId>('smile');
  const [showHandles, setShowHandles] = useState(false);
  const [coupleMimic, setCoupleMimic] = useState(true);
  const [liveMicroMotion, setLiveMicroMotion] = useState(true);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);

  // Timeline state
  const [bpm, setBpm] = useState(100);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecordingPerf, setIsRecordingPerf] = useState(false);
  const [beats, setBeats] = useState<EmotionBeat[]>([]);
  const [recordedFrames, setRecordedFrames] = useState<RecordedFrame[]>([]);

  // Ease transition state when tapping an emotion pad
  const transitionRef = useRef<{
    from: RigParams;
    to: RigParams;
    startMs: number;
    durationMs: number;
  } | null>(null);

  const lastUiSyncRef = useRef(0);
  const syncUiRig = useCallback((force = false) => {
    const now = performance.now();
    if (force || now - lastUiSyncRef.current > 36) {
      lastUiSyncRef.current = now;
      setUiRig({ ...rigRef.current });
    }
  }, []);

  const updateRig = useCallback(
    (patch: Partial<RigParams>, snapImmediately = true) => {
      if (snapImmediately) {
        transitionRef.current = null;
        setActiveEmotion(null);
      }
      rigRef.current = { ...rigRef.current, ...patch };
      syncUiRig(snapImmediately);
    },
    [syncUiRig]
  );

  const handleSelectEmotion = useCallback((id: EmotionId) => {
    const preset = EMOTION_MAP[id];
    const target = mergeWithNeutral(preset.params, rigRef.current.intensity);
    setActiveEmotion(id);
    if (id !== 'neutral') {
      setSelectedBeatEmotion(id);
    }
    transitionRef.current = {
      from: { ...rigRef.current },
      to: target,
      startMs: performance.now(),
      durationMs: 320,
    };
  }, []);

  const handleResetPose = useCallback(() => {
    handleSelectEmotion('neutral');
  }, [handleSelectEmotion]);

  // Audio Voice Lane
  const audioLane = useAudioVoiceLane();
  const durationSec = Math.max(12, Math.ceil(audioLane.audioTrack?.durationSec ?? 12));

  // Webcam MediaPipe Face Landmarker
  const webcam = useWebcamFaceLandmarker({
    onRigFrame: (patch) => {
      transitionRef.current = null;
      setActiveEmotion(null);
      rigRef.current = { ...rigRef.current, ...patch };
      syncUiRig(false);
    },
  });

  // Smooth emotion transition runner
  useEffect(() => {
    let raf = 0;
    const step = (now: number) => {
      const tr = transitionRef.current;
      if (tr) {
        const raw = Math.min(1, (now - tr.startMs) / tr.durationMs);
        const eased = 1 - Math.pow(1 - raw, 3);
        rigRef.current = lerpRig(tr.from, tr.to, eased);
        syncUiRig(raw >= 1);
        if (raw >= 1) {
          transitionRef.current = null;
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [syncUiRig]);

  // Timeline playback & performance recording loop
  const recAccumulatorRef = useRef<RecordedFrame[]>([]);
  const lastSampleTimeRef = useRef(-1);
  const lastTriggeredBeatRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isPlaying && !isRecordingPerf) return;

    let raf = 0;
    let prevNow = performance.now();
    let localTime = currentTimeSec;

    if (isRecordingPerf) {
      recAccumulatorRef.current = [];
      lastSampleTimeRef.current = -1;
    }

    const tick = (now: number) => {
      const dt = (now - prevNow) / 1000;
      prevNow = now;
      localTime += dt;

      if (localTime >= durationSec) {
        localTime = durationSec;
        setCurrentTimeSec(durationSec);
        if (isRecordingPerf) {
          setRecordedFrames([...recAccumulatorRef.current]);
          setIsRecordingPerf(false);
        }
        if (isPlaying) {
          setIsPlaying(false);
          audioLane.syncPause();
        }
        return;
      }

      setCurrentTimeSec(localTime);

      if (isRecordingPerf) {
        if (localTime - lastSampleTimeRef.current >= 1 / 30) {
          lastSampleTimeRef.current = localTime;
          recAccumulatorRef.current.push({
            timeSec: Number(localTime.toFixed(3)),
            params: { ...rigRef.current },
          });
        }
      } else if (isPlaying) {
        // 1. Apply recorded performance frames if available
        const sampled = interpolateRecordedFrames(recordedFrames, localTime);
        if (sampled) {
          rigRef.current = { ...sampled };
        }

        // 2. Trigger BPM emotion beats if crossed
        const hitBeat = beats.find(
          (b) => localTime >= b.timeSec && localTime - b.timeSec < 0.08 && lastTriggeredBeatRef.current !== b.id
        );
        if (hitBeat) {
          lastTriggeredBeatRef.current = hitBeat.id;
          const target = mergeWithNeutral(EMOTION_MAP[hitBeat.emotionId].params, rigRef.current.intensity);
          setActiveEmotion(hitBeat.emotionId);
          transitionRef.current = {
            from: { ...rigRef.current },
            to: target,
            startMs: now,
            durationMs: 240,
          };
        }

        // 3. Layer Voice Amplitude Jaw Preview (honestly labelled preview)
        const amp = audioLane.getAmplitudeAt(localTime);
        if (amp > 0.02) {
          rigRef.current = {
            ...rigRef.current,
            jawOpen: clamp(Math.max(rigRef.current.jawOpen, amp * 0.72), 0, 1),
            mouthWidth: clamp(rigRef.current.mouthWidth - amp * 0.08, -0.6, 0.6),
          };
        }
        syncUiRig(false);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, isRecordingPerf, durationSec, recordedFrames, beats, audioLane, syncUiRig]);

  const handleTogglePlay = () => {
    if (isRecordingPerf) {
      setRecordedFrames([...recAccumulatorRef.current]);
      setIsRecordingPerf(false);
    }
    if (isPlaying) {
      setIsPlaying(false);
      audioLane.syncPause();
    } else {
      const startAt = currentTimeSec >= durationSec - 0.05 ? 0 : currentTimeSec;
      if (startAt === 0) setCurrentTimeSec(0);
      lastTriggeredBeatRef.current = null;
      audioLane.syncPlay(startAt);
      setIsPlaying(true);
    }
  };

  const handleToggleRecordPerf = () => {
    if (isRecordingPerf) {
      setRecordedFrames([...recAccumulatorRef.current]);
      setIsRecordingPerf(false);
      audioLane.syncPause();
    } else {
      setIsPlaying(false);
      const startAt = currentTimeSec >= durationSec - 0.5 ? 0 : currentTimeSec;
      setCurrentTimeSec(startAt);
      audioLane.syncPlay(startAt);
      setIsRecordingPerf(true);
    }
  };

  const handleStopTimeline = () => {
    if (isRecordingPerf) {
      setRecordedFrames([...recAccumulatorRef.current]);
      setIsRecordingPerf(false);
    }
    setIsPlaying(false);
    audioLane.syncPause();
    setCurrentTimeSec(0);
    lastTriggeredBeatRef.current = null;
  };

  const handleSeek = (timeSec: number) => {
    setCurrentTimeSec(timeSec);
    if (isPlaying) {
      audioLane.syncPlay(timeSec);
    } else {
      const sampled = interpolateRecordedFrames(recordedFrames, timeSec);
      if (sampled) {
        rigRef.current = { ...sampled };
        syncUiRig(true);
      }
    }
  };

  const handleToggleBeatAt = (timeSec: number) => {
    const beatInterval = 60 / bpm;
    const existing = beats.find((b) => Math.abs(b.timeSec - timeSec) < beatInterval * 0.35);
    if (existing) {
      setBeats((prev) => prev.filter((b) => b.id !== existing.id));
    } else {
      setBeats((prev) =>
        [...prev, { id: `beat-${Date.now()}-${Math.random()}`, timeSec, emotionId: selectedBeatEmotion }].sort(
          (a, b) => a.timeSec - b.timeSec
        )
      );
    }
  };

  const handleStampCurrentBeat = () => {
    const beatInterval = 60 / bpm;
    const snapped = Math.round(currentTimeSec / beatInterval) * beatInterval;
    const clamped = Math.min(durationSec, Math.max(0, Number(snapped.toFixed(3))));
    setBeats((prev) => {
      const filtered = prev.filter((b) => Math.abs(b.timeSec - clamped) >= beatInterval * 0.35);
      return [
        ...filtered,
        { id: `beat-${Date.now()}`, timeSec: clamped, emotionId: selectedBeatEmotion },
      ].sort((a, b) => a.timeSec - b.timeSec);
    });
  };

  const handleClearTimeline = () => {
    handleStopTimeline();
    setRecordedFrames([]);
    setBeats([]);
  };

  return (
    <div className="h-[100dvh] w-screen overflow-hidden flex flex-col bg-[#0B0C0F] text-[#F2F0EC]">
      {/* Top Studio Bar (Strict 3-zone layout) */}
      <header className="h-14 shrink-0 px-4 sm:px-6 border-b border-white/10 bg-[#13151B] flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#F2F0EC] whitespace-nowrap shrink-0">
          استودیو کیمیا
        </h1>

        {/* Zone 2: Core Studio Mode Controls */}
        <nav className="flex items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => (webcam.isWebcamActive ? webcam.stopWebcam() : void webcam.startWebcam())}
            className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              webcam.isWebcamActive
                ? 'bg-[#E87A5D] text-black font-semibold'
                : 'text-[#F2F0EC] hover:bg-white/8'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>{webcam.isWebcamActive ? 'بستن وب‌کم' : 'وب‌کم زنده'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHandles((v) => !v)}
            className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              showHandles ? 'bg-white/14 text-white' : 'text-[#989BA6] hover:text-white hover:bg-white/8'
            }`}
          >
            <Crosshair className="w-4 h-4" />
            <span className="hidden sm:inline">نقاط کنترل</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAdvancedOpen(true)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium text-[#989BA6] hover:text-white hover:bg-white/8 flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">تنظیمات دقیق</span>
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <button
          type="button"
          onClick={() => setIsExportOpen(true)}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E87A5D] text-black text-xs font-semibold hover:brightness-110 flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
        >
          <PackageCheck className="w-4 h-4" />
          <span>خروجی پکیج</span>
        </button>
      </header>

      {/* Main One-Screen Workspace */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Center Stage (Kimia Live Deforming Portrait) */}
        <div className="flex-1 min-h-0 relative">
          <KimiaStage
            rigRef={rigRef}
            uiRig={uiRig}
            showHandles={showHandles}
            coupleMimic={coupleMimic}
            liveMicroMotion={liveMicroMotion && !webcam.isWebcamActive}
            onUpdateRig={updateRig}
            onResetPose={handleResetPose}
            webcamVideoRef={webcam.videoRef}
            isWebcamActive={webcam.isWebcamActive}
            isModelLoading={webcam.isModelLoading}
            faceDetected={webcam.faceDetected}
            webcamError={webcam.webcamError}
            isRecordingDriving={webcam.isRecordingDriving}
            drivingRecordSec={webcam.drivingRecordSec}
            onStartDrivingRecord={webcam.startDrivingRecording}
            onStopDrivingRecord={webcam.stopDrivingRecording}
          />
        </div>

        {/* Side Control Rail: 9 Emotion Pads + Voice Lane */}
        <EmotionPads
          activeEmotion={activeEmotion}
          onSelectEmotion={handleSelectEmotion}
          coupleMimic={coupleMimic}
          onToggleCoupleMimic={() => setCoupleMimic((v) => !v)}
          liveMicroMotion={liveMicroMotion}
          onToggleLiveMicroMotion={() => setLiveMicroMotion((v) => !v)}
          audioTrack={audioLane.audioTrack}
          isRecordingMic={audioLane.isRecordingMic}
          micError={audioLane.micError}
          audioPreviewEnabled={audioLane.audioPreviewEnabled}
          onToggleAudioPreview={() => audioLane.setAudioPreviewEnabled((v) => !v)}
          onStartMic={audioLane.startMicRecording}
          onStopMic={audioLane.stopMicRecording}
          onUploadAudio={audioLane.handleUploadFile}
          onClearAudio={audioLane.clearAudio}
        />
      </main>

      {/* Bottom Simple Timeline Strip */}
      <TimelineStrip
        durationSec={durationSec}
        currentTimeSec={currentTimeSec}
        isPlaying={isPlaying}
        isRecordingPerf={isRecordingPerf}
        bpm={bpm}
        beats={beats}
        frames={recordedFrames}
        audioTrack={audioLane.audioTrack}
        selectedEmotion={selectedBeatEmotion}
        onToggleRecordPerf={handleToggleRecordPerf}
        onTogglePlay={handleTogglePlay}
        onStop={handleStopTimeline}
        onSeek={handleSeek}
        onClearTimeline={handleClearTimeline}
        onChangeBpm={setBpm}
        onToggleBeatAt={handleToggleBeatAt}
        onStampCurrentBeat={handleStampCurrentBeat}
      />

      {/* Collapsed Advanced Sliders Drawer */}
      <AdvancedDrawer
        isOpen={isAdvancedOpen}
        onClose={() => setIsAdvancedOpen(false)}
        rig={uiRig}
        onChangeParam={(key, val) => updateRig({ [key]: val }, true)}
        onReset={handleResetPose}
      />

      {/* Export Package & Honest Colab Route Modal */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        bpm={bpm}
        durationSec={durationSec}
        beats={beats}
        frames={recordedFrames}
        audioTrack={audioLane.audioTrack}
        drivingVideo={webcam.drivingVideo}
      />
    </div>
  );
}
