import { getSharedAudioContext } from './realtimeWs';

const TARGET_SAMPLE_RATE = 16000;

function encodeInt16Base64(samples: Float32Array, inputRate: number): string {
  const ratio = Math.max(1, inputRate / TARGET_SAMPLE_RATE);
  const outLen = Math.max(1, Math.floor(samples.length / ratio));
  const pcm = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcIdx = Math.min(samples.length - 1, Math.floor(i * ratio));
    const clamped = Math.max(-1, Math.min(1, samples[srcIdx]));
    pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(pcm.buffer);
  let binary = '';
  const chunk = 0x4000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function playRelayedAudioChunk(
  pcmBase64: string,
  sampleRate: number,
  nextTimeRef: { current: number }
): void {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  try {
    const binary = atob(pcmBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const pcm = new Int16Array(bytes.buffer);
    if (pcm.length === 0) return;

    const rate = Math.max(8000, Math.min(48000, sampleRate || TARGET_SAMPLE_RATE));
    const buffer = ctx.createBuffer(1, pcm.length, rate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) {
      channel[i] = pcm[i] / 0x8000;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    if (nextTimeRef.current < now || nextTimeRef.current > now + 0.35) {
      nextTimeRef.current = now + 0.03;
    }
    source.start(nextTimeRef.current);
    nextTimeRef.current += buffer.duration;
  } catch {
    // ignore malformed audio frame
  }
}

export function startMicRelayCapture(
  stream: MediaStream,
  mutedRef: { current: boolean },
  onChunk: (pcmBase64: string, sampleRate: number) => void
): () => void {
  const ctx = getSharedAudioContext();
  if (!ctx || stream.getAudioTracks().length === 0) return () => {};

  let stopped = false;
  const audioOnly = new MediaStream(stream.getAudioTracks());
  const source = ctx.createMediaStreamSource(audioOnly);
  const processor = ctx.createScriptProcessor(4096, 1, 1);
  // CRITICAL: zero-gain output ensures local microphone audio NEVER echoes back to local speakers
  const silentSink = ctx.createGain();
  silentSink.gain.value = 0;

  processor.onaudioprocess = (ev) => {
    if (stopped || mutedRef.current) return;
    const input = ev.inputBuffer.getChannelData(0);
    // Light voice activity gate to reduce background hiss while silent
    let energy = 0;
    for (let i = 0; i < input.length; i += 8) {
      energy += Math.abs(input[i]);
    }
    if (energy / (input.length / 8) < 0.0012) return;
    const base64 = encodeInt16Base64(input, ctx.sampleRate);
    onChunk(base64, TARGET_SAMPLE_RATE);
  };

  source.connect(processor);
  processor.connect(silentSink);
  silentSink.connect(ctx.destination);

  return () => {
    stopped = true;
    try {
      processor.disconnect();
      source.disconnect();
      silentSink.disconnect();
    } catch {
      // ignore cleanup error
    }
  };
}

export function startVideoRelayCapture(
  stream: MediaStream,
  cameraOffRef: { current: boolean },
  onFrame: (frameDataUrl: string) => void
): () => void {
  if (stream.getVideoTracks().length === 0 || typeof document === 'undefined') {
    return () => {};
  }

  let stopped = false;
  const videoEl = document.createElement('video');
  videoEl.muted = true;
  videoEl.playsInline = true;
  videoEl.autoplay = true;
  videoEl.srcObject = new MediaStream(stream.getVideoTracks());
  videoEl.play().catch(() => {});

  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');

  const timer = setInterval(() => {
    if (stopped || cameraOffRef.current || !ctx || videoEl.readyState < 2) return;
    try {
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.55);
      if (dataUrl.length <= 160000) {
        onFrame(dataUrl);
      }
    } catch {
      // ignore frame encode error
    }
  }, 115);

  return () => {
    stopped = true;
    clearInterval(timer);
    videoEl.srcObject = null;
  };
}
