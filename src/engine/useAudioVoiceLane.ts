import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioTrackData } from '../types/rig';

function extractPeaksAndEnvelope(buffer: AudioBuffer, peakBins = 120): {
  peaks: Float32Array;
  envelope: Float32Array;
} {
  const channel = buffer.getChannelData(0);
  const totalSamples = channel.length;
  const peaks = new Float32Array(peakBins);
  const binSize = Math.max(1, Math.floor(totalSamples / peakBins));

  for (let i = 0; i < peakBins; i++) {
    let maxVal = 0;
    const start = i * binSize;
    const end = Math.min(totalSamples, start + binSize);
    for (let j = start; j < end; j++) {
      const a = Math.abs(channel[j]);
      if (a > maxVal) maxVal = a;
    }
    peaks[i] = maxVal;
  }

  // 60Hz RMS amplitude envelope for smooth jaw-open preview
  const envRate = 60;
  const envLen = Math.max(1, Math.ceil(buffer.duration * envRate));
  const envelope = new Float32Array(envLen);
  const samplesPerFrame = Math.max(1, Math.floor(buffer.sampleRate / envRate));

  let prev = 0;
  for (let f = 0; f < envLen; f++) {
    const start = f * samplesPerFrame;
    const end = Math.min(totalSamples, start + samplesPerFrame);
    let sumSq = 0;
    let count = 0;
    for (let s = start; s < end; s++) {
      const v = channel[s];
      sumSq += v * v;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    // Normalize speech RMS roughly into 0..1 and apply smooth attack/release
    const norm = Math.min(1, rms * 4.2);
    const smooth = norm > prev ? prev + (norm - prev) * 0.55 : prev + (norm - prev) * 0.25;
    envelope[f] = smooth;
    prev = smooth;
  }

  return { peaks, envelope };
}

export function useAudioVoiceLane() {
  const [audioTrack, setAudioTrack] = useState<AudioTrackData | null>(null);
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [audioPreviewEnabled, setAudioPreviewEnabled] = useState(true);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const getAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const loadAudioBlob = useCallback(
    async (blob: Blob, name: string) => {
      try {
        setMicError(null);
        const ctx = getAudioCtx();
        const arrayBuf = await blob.arrayBuffer();
        const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
        const { peaks, envelope } = extractPeaksAndEnvelope(audioBuf, 120);

        setAudioTrack((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return {
            name,
            durationSec: audioBuf.duration,
            blob,
            url: URL.createObjectURL(blob),
            mimeType: blob.type || 'audio/webm',
            peaks,
            envelope,
          };
        });
      } catch {
        setMicError('فرمت فایل صوتی قابل پردازش نبود.');
      }
    },
    [getAudioCtx]
  );

  const handleUploadFile = useCallback(
    async (file: File) => {
      await loadAudioBlob(file, file.name);
    },
    [loadAudioBlob]
  );

  const startMicRecording = useCallback(async () => {
    try {
      setMicError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const recordedBlob = new Blob(chunksRef.current, { type: mimeType });
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        await loadAudioBlob(recordedBlob, `voice-${new Date().toISOString().slice(11, 19).replace(/:/g, '-')}.webm`);
      };

      recorder.start(100);
      setIsRecordingMic(true);
    } catch {
      setMicError('دسترسی به میکروفون داده نشد.');
      setIsRecordingMic(false);
    }
  }, [loadAudioBlob]);

  const stopMicRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecordingMic(false);
  }, []);

  const clearAudio = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    setAudioTrack((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const syncPlay = useCallback(
    (timeSec: number) => {
      if (!audioTrack) return;
      if (!audioElRef.current || audioElRef.current.src !== audioTrack.url) {
        audioElRef.current = new Audio(audioTrack.url);
      }
      const el = audioElRef.current;
      if (timeSec < audioTrack.durationSec) {
        el.currentTime = Math.max(0, timeSec);
        void el.play().catch(() => {});
      }
    },
    [audioTrack]
  );

  const syncPause = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
  }, []);

  const getAmplitudeAt = useCallback(
    (timeSec: number): number => {
      if (!audioTrack || !audioPreviewEnabled) return 0;
      if (timeSec < 0 || timeSec > audioTrack.durationSec) return 0;
      const idx = Math.min(
        audioTrack.envelope.length - 1,
        Math.max(0, Math.floor(timeSec * 60))
      );
      return audioTrack.envelope[idx] ?? 0;
    },
    [audioTrack, audioPreviewEnabled]
  );

  useEffect(() => {
    return () => {
      if (audioElRef.current) audioElRef.current.pause();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return {
    audioTrack,
    isRecordingMic,
    micError,
    audioPreviewEnabled,
    setAudioPreviewEnabled,
    handleUploadFile,
    startMicRecording,
    stopMicRecording,
    clearAudio,
    syncPlay,
    syncPause,
    getAmplitudeAt,
  };
}
