import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowUp,
  Check,
  Loader2,
  Mic,
  Paperclip,
  RotateCcw,
  Square,
  Upload,
  X,
} from "lucide-react";
import type { AiLanguageCode } from "@hear-me/shared";

import { AiApiClientError, transcribeVoiceInput } from "../aiApi";
import {
  extensionForAudioMime,
  pickSupportedRecordingMimeType,
  prepareAudioForTranscription,
} from "../audioFormat";
import { useLanguage } from "../LanguageContext";

type RecordingPhase =
  | "idle"
  | "requesting"
  | "recording"
  | "recorded"
  | "transcribing"
  | "ready"
  | "error";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".mp3", ".wav", ".m4a", ".webm", ".ogg"];

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export interface VoiceRecorderInputProps {
  value: string;
  onChange: (nextText: string) => void;
  speechLanguage: AiLanguageCode;
  onSpeechLanguageChange: (lang: AiLanguageCode) => void;
  onDetectedLanguage?: (lang: string) => void;
  disabled?: boolean;
  textareaId: string;
  label: string;
  placeholder: string;
  /** Chat-style layout with the send action inside the composer. */
  variant?: "default" | "chat";
  onSend?: () => void;
  sendDisabled?: boolean;
  sending?: boolean;
  sendLabel?: string;
}

export default function VoiceRecorderInput({
  value,
  onChange,
  speechLanguage,
  onSpeechLanguageChange,
  onDetectedLanguage,
  disabled = false,
  textareaId,
  label,
  placeholder,
  variant = "default",
  onSend,
  sendDisabled = false,
  sending = false,
  sendLabel = "Send message",
}: VoiceRecorderInputProps) {
  const { t } = useLanguage();
  const [phase, setPhase] = useState<RecordingPhase>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [pendingAudio, setPendingAudio] = useState<{
    blob: Blob;
    filename: string;
    objectUrl: string | null;
  } | null>(null);
  const [transcriptNotice, setTranscriptNotice] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const objectUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const revokePreviewUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopMediaTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      stopTimer();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      stopMediaTracks();
      revokePreviewUrl();
    };
  }, []);

  const discardPendingAudio = () => {
    revokePreviewUrl();
    setPendingAudio(null);
    setErrorMessage("");
    setTranscriptNotice("");
    setPhase("idle");
  };

  const startRecording = async () => {
    setErrorMessage("");
    setTranscriptNotice("");
    revokePreviewUrl();
    setPendingAudio(null);
    cancelledRef.current = false;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setPhase("error");
      setErrorMessage(
        t("Microphone recording is not supported in this browser. You can upload an audio file or type below."),
      );
      return;
    }

    setPhase("requesting");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedRecordingMimeType();
      let recorder: MediaRecorder;
      if (mimeType) {
        try {
          recorder = new MediaRecorder(stream, { mimeType });
        } catch {
          recorder = new MediaRecorder(stream);
        }
      } else {
        recorder = new MediaRecorder(stream);
      }

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        stopTimer();
        stopMediaTracks();
        chunksRef.current = [];
        setPhase("error");
        setErrorMessage(
          t("An error occurred while recording audio. You can retry or type manually."),
        );
      };

      recorder.onstop = () => {
        stopTimer();
        stopMediaTracks();
        if (cancelledRef.current) {
          chunksRef.current = [];
          return;
        }
        const actualMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: actualMime });
        chunksRef.current = [];

        if (blob.size < 16) {
          setPhase("error");
          setErrorMessage(
            t("No audio was captured. Try recording again or type your message below."),
          );
          return;
        }
        if (blob.size > MAX_AUDIO_BYTES) {
          setPhase("error");
          setErrorMessage(t("Audio recording exceeds the 10 MB size limit."));
          return;
        }

        const previewUrl = URL.createObjectURL(blob);
        objectUrlRef.current = previewUrl;
        setPendingAudio({
          blob,
          filename: `voice-note${extensionForAudioMime(actualMime)}`,
          objectUrl: previewUrl,
        });
        setPhase("recorded");
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setElapsedSeconds(0);
      setPhase("recording");
      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } catch (error) {
      stopMediaTracks();
      setPhase("error");
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setErrorMessage(
          t("Microphone permission was denied. You can enable microphone access in browser settings or type your report manually below."),
        );
      } else if (name === "NotFoundError") {
        setErrorMessage(
          t("No microphone was found on this device. You can upload an audio file or type manually below."),
        );
      } else {
        setErrorMessage(
          t("Could not start microphone recording. You can upload an audio file or type manually below."),
        );
      }
    }
  };

  const stopRecording = () => {
    cancelledRef.current = false;
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    cancelledRef.current = true;
    stopTimer();
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
    } else {
      stopMediaTracks();
    }
    chunksRef.current = [];
    discardPendingAudio();
  };

  const transcribePendingAudio = async () => {
    if (!pendingAudio) return;

    setPhase("transcribing");
    setErrorMessage("");
    setTranscriptNotice("");

    try {
      const prepared = await prepareAudioForTranscription(
        pendingAudio.blob,
        pendingAudio.filename,
      );
      const result = await transcribeVoiceInput({
        audioBlob: prepared.blob,
        filename: prepared.filename,
        sourceLanguage: speechLanguage,
        consent: true,
      });

      // The mock provider returns a canned sentence. Never present that as a
      // real transcript or append it to the person's report.
      if (result.provider === "mock") {
        setPhase("error");
        setErrorMessage(
          t("Live speech-to-text is not configured on this server, so this recording was not transcribed. Ask the administrator to configure a live speech-to-text provider in the server .env file, then retry. You can also type your message below."),
        );
        return;
      }

      const merged = value.trim()
        ? `${value.trim()}\n${result.transcription}`
        : result.transcription;
      onChange(merged);

      if (onDetectedLanguage && result.detectedLanguage) {
        onDetectedLanguage(result.detectedLanguage);
      }

      revokePreviewUrl();
      setPendingAudio(null);
      setPhase("ready");
      setTranscriptNotice(t("Transcription added below. Review and edit the text before submitting."));
    } catch (error) {
      setPhase("error");
      setErrorMessage(
        error instanceof AiApiClientError
          ? error.message
          : t("Speech-to-text failed. You can retry or type manually below."),
      );
    }
  };

  const handleFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext),
    );
    if (!hasAllowedExt) {
      setPhase("error");
      setErrorMessage(
        t("Unsupported audio file format. Choose MP3, WAV, M4A, WebM, or OGG."),
      );
      return;
    }
    if (file.size < 16) {
      setPhase("error");
      setErrorMessage(t("Selected audio file appears empty."));
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setPhase("error");
      setErrorMessage(t("Selected audio file exceeds the 10 MB limit."));
      return;
    }

    revokePreviewUrl();
    const previewUrl = URL.createObjectURL(file);
    objectUrlRef.current = previewUrl;
    setErrorMessage("");
    setTranscriptNotice("");
    setPendingAudio({
      blob: file,
      filename: file.name,
      objectUrl: previewUrl,
    });
    setPhase("recorded");
  };

  const isBusy =
    phase === "requesting" ||
    phase === "recording" ||
    phase === "transcribing";
  const canSend =
    variant === "chat" &&
    Boolean(onSend) &&
    value.trim().length > 0 &&
    !disabled &&
    !sendDisabled &&
    !sending &&
    phase !== "transcribing";

  const handleSend = () => {
    if (canSend) onSend?.();
  };

  const micButton = (
    <button
      type="button"
      className="voice-mic-btn"
      onClick={() => void startRecording()}
      disabled={
        disabled || phase === "requesting" || phase === "transcribing"
      }
      aria-label={t("Record voice message")}
      title={t("Record voice message")}
    >
      <Mic size={18} aria-hidden="true" />
    </button>
  );

  const uploadButton = (
    <button
      type="button"
      className="voice-upload-btn"
      onClick={() => fileInputRef.current?.click()}
      disabled={disabled || phase === "transcribing"}
      aria-label={t(variant === "chat" ? "Attach an audio file" : "Upload audio file")}
      title={t(
        variant === "chat"
          ? "Attach an audio file (.mp3, .wav, .m4a, .webm, .ogg)"
          : "Upload audio file (.mp3, .wav, .m4a, .webm, .ogg)"
      )}
    >
      {variant === "chat" ? (
        <Paperclip size={17} aria-hidden="true" />
      ) : (
        <Upload size={16} aria-hidden="true" />
      )}
    </button>
  );

  return (
    <div
      className={`voice-input-box ${
        variant === "chat" ? "voice-input-box--chat" : ""
      }`}
    >
      <label
        className={
          variant === "chat" ? "field-label visually-hidden" : "field-label"
        }
        htmlFor={textareaId}
      >
        {label}
      </label>

      <div className="voice-composer">
        <textarea
          id={textareaId}
          value={value}
          maxLength={2000}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (
              variant === "chat" &&
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              handleSend();
            }
          }}
          placeholder={placeholder}
          rows={variant === "chat" ? 2 : 4}
          disabled={disabled}
        />

        <div className="voice-composer-bar">
          <div className="voice-composer-left">
            <label
              className="visually-hidden"
              htmlFor={`${textareaId}-speech-lang`}
            >
              {t("Spoken language")}
            </label>
            <select
              id={`${textareaId}-speech-lang`}
              className="voice-lang-compact"
              value={speechLanguage}
              onChange={(event) =>
                onSpeechLanguageChange(event.target.value as AiLanguageCode)
              }
              disabled={disabled || isBusy}
              aria-label={t("Spoken language for voice transcription")}
            >
              <option value="amh">{t("Amharic (amh)")}</option>
              <option value="eng">{t("English (eng)")}</option>
              <option value="orm">Afaan Oromoo (orm)</option>
              <option value="tir">Tigrinya (tir)</option>
            </select>

            {variant === "chat" && phase !== "recording" && (
              <>
                {micButton}
                {uploadButton}
              </>
            )}

            {phase === "recording" && (
              <span
                className="voice-recording-pill"
                role="status"
                aria-live="polite"
              >
                <span className="recording-dot" aria-hidden="true" />
                <span>{t("Recording")} {formatDuration(elapsedSeconds)}</span>
              </span>
            )}

            {phase === "requesting" && (
              <span
                className="voice-transcribing-pill"
                role="status"
                aria-live="polite"
              >
                <Loader2 size={14} className="spin-icon" aria-hidden="true" />
                <span>{t("Waiting for microphone permission…")}</span>
              </span>
            )}

            {phase === "transcribing" && (
              <span className="voice-transcribing-pill" role="status" aria-live="polite">
                <Loader2 size={14} className="spin-icon" aria-hidden="true" />
                <span>{t("Transcribing audio…")}</span>
              </span>
            )}
          </div>

          <div className="voice-composer-actions">
            {phase !== "recording" ? (
              <>
                {variant !== "chat" && (
                  <>
                    {micButton}
                    {uploadButton}
                  </>
                )}
                {variant === "chat" && onSend && (
                  <button
                    type="button"
                    className="voice-send-btn"
                    onClick={handleSend}
                    disabled={!canSend}
                    aria-label={sendLabel}
                    title={sendLabel}
                  >
                    {sending ? (
                      <Loader2
                        size={17}
                        className="spin-icon"
                        aria-hidden="true"
                      />
                    ) : (
                      <ArrowUp size={18} aria-hidden="true" />
                    )}
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="button button--danger button--small"
                  onClick={stopRecording}
                >
                  <Square size={13} aria-hidden="true" />
                  {t("Stop")}
                </button>
                <button
                  type="button"
                  className="button button--secondary button--small"
                  onClick={cancelRecording}
                >
                  <X size={14} aria-hidden="true" />
                  {t("Cancel")}
                </button>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".mp3,.wav,.m4a,.webm,.ogg,audio/*"
              className="visually-hidden"
              onChange={handleFileUpload}
              aria-label={t("Upload audio recording")}
            />
          </div>
        </div>
      </div>

      {phase === "recorded" && pendingAudio && (
        <div className="voice-pending-card" role="status" aria-live="polite">
          <div className="voice-pending-info">
            <strong>{t("Recording ready")}</strong>
            <p className="note">
              {t("Your audio stays in your browser until you click Transcribe. Clicking Transcribe sends this audio to the configured speech-to-text provider.")}
            </p>
            {pendingAudio.objectUrl && (
              <audio
                controls
                preload="metadata"
                src={pendingAudio.objectUrl}
                className="voice-audio-preview"
              />
            )}
          </div>
          <div className="voice-pending-actions">
            <button
              type="button"
              className="button button--primary button--small"
              onClick={() => void transcribePendingAudio()}
              disabled={disabled}
            >
              <Check size={14} aria-hidden="true" />
              {t("Transcribe")}
            </button>
            <button
              type="button"
              className="button button--outline button--small"
              onClick={discardPendingAudio}
              disabled={disabled}
            >
              <X size={14} aria-hidden="true" />
              {t("Cancel")}
            </button>
          </div>
        </div>
      )}

      {phase === "ready" && transcriptNotice && (
        <p className="voice-success-note" role="status" aria-live="polite">
          {transcriptNotice}
        </p>
      )}

      {phase === "error" && errorMessage && (
        <div className="message error voice-error" role="alert">
          <span>{errorMessage}</span>
          <div className="voice-error-actions">
            {pendingAudio && (
              <button
                type="button"
                className="button button--outline button--small"
                onClick={() => void transcribePendingAudio()}
              >
                <RotateCcw size={14} aria-hidden="true" />
                {t("Retry transcription")}
              </button>
            )}
            {pendingAudio && (
              <button
                type="button"
                className="button button--secondary button--small"
                onClick={discardPendingAudio}
              >
                {t("Discard")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
