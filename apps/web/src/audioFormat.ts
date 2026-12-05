const TRANSCRIBABLE_MIME_PREFIXES = [
  "audio/wav",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
];

/**
 * Hasab transcribes MP4/M4A reliably, but rejects many WebM/Opus recordings.
 * Prefer MP4 when the browser can record it and fall back to WebM/OGG.
 */
export function pickSupportedRecordingMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/mp4",
    "audio/mp4;codecs=mp4a.40.2",
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime));
}

export function extensionForAudioMime(mime: string): string {
  const base = mime.split(";")[0].toLowerCase();
  if (base.includes("ogg")) return ".ogg";
  if (base.includes("mp4") || base.includes("m4a")) return ".m4a";
  if (base.includes("wav")) return ".wav";
  if (base.includes("mpeg") || base.includes("mp3")) return ".mp3";
  return ".webm";
}

function writeAscii(view: DataView, offset: number, value: string) {
  for (let index = 0; index < value.length; index += 1) {
    view.setUint8(offset + index, value.charCodeAt(index));
  }
}

async function convertToWav(blob: Blob): Promise<Blob> {
  const AudioContextCtor =
    window.AudioContext ??
    (
      window as unknown as {
        webkitAudioContext?: typeof AudioContext;
      }
    ).webkitAudioContext;
  const OfflineContextCtor =
    window.OfflineAudioContext ??
    (
      window as unknown as {
        webkitOfflineAudioContext?: typeof OfflineAudioContext;
      }
    ).webkitOfflineAudioContext;

  if (!AudioContextCtor || !OfflineContextCtor) {
    throw new Error("Audio conversion is not supported in this browser.");
  }

  const decodeContext = new AudioContextCtor();
  let decoded: AudioBuffer;
  try {
    decoded = await decodeContext.decodeAudioData(await blob.arrayBuffer());
  } finally {
    await decodeContext.close().catch(() => undefined);
  }

  const sampleRate = 16000;
  const frameCount = Math.max(1, Math.ceil(decoded.duration * sampleRate));
  const offline = new OfflineContextCtor(1, frameCount, sampleRate);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();
  const samples = rendered.getChannelData(0);

  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, samples.length * 2, true);

  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index]));
    view.setInt16(
      44 + index * 2,
      sample < 0 ? sample * 0x8000 : sample * 0x7fff,
      true,
    );
  }

  return new Blob([buffer], { type: "audio/wav" });
}

/**
 * Make sure the upload uses a container Hasab can transcribe. MP3/WAV/M4A
 * pass through; WebM/OGG recordings are converted to 16 kHz mono WAV.
 */
export async function prepareAudioForTranscription(
  blob: Blob,
  filename: string,
): Promise<{ blob: Blob; filename: string }> {
  const type = (blob.type || "").toLowerCase();
  const isTranscribable = TRANSCRIBABLE_MIME_PREFIXES.some((prefix) =>
    type.startsWith(prefix),
  );

  if (isTranscribable) {
    return { blob, filename };
  }

  const wav = await convertToWav(blob);
  const baseName = filename.replace(/\.[^.]+$/, "") || "recording";
  return { blob: wav, filename: `${baseName}.wav` };
}
