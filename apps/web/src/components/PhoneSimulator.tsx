import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Check,
  Delete,
  Loader2,
  Mic,
  Phone,
  PhoneOff,
  RotateCcw,
  Square,
  Voicemail,
} from "lucide-react";
import {
  COMPLAINT_CATEGORIES,
  type AiLanguageCode,
  type ComplaintCategoryId,
  type ComplaintCreatedResponse,
  type ComplaintCreateRequest,
} from "@hear-me/shared";

import {
  AiApiClientError,
  getAiStatus,
  transcribeVoiceInput,
} from "../aiApi";
import {
  extensionForAudioMime,
  pickSupportedRecordingMimeType,
  prepareAudioForTranscription,
} from "../audioFormat";
import { API_BASE_URL } from "../config";

type PhoneMode = "ussd" | "voicemail";

interface PhoneSimulatorProps {
  mode: PhoneMode;
  onTrack: (caseCode: string) => void;
  onOpenReceipt: (result: ComplaintCreatedResponse) => void;
}

interface UssdOption {
  value: string;
  label: string;
}

/* Minimal Web Speech API typings. The API is still prefixed in some browsers,
   so we look it up dynamically rather than relying on lib.dom. */
interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: { transcript: string; confidence: number };
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const speechWindow = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return (
    speechWindow.SpeechRecognition ??
    speechWindow.webkitSpeechRecognition ??
    null
  );
}

const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];

const CATEGORY_BY_USSD_TOKEN: Record<string, ComplaintCategoryId> = {
  "1": "sexual_harassment",
  "2": "verbal_harassment",
  "3": "threats",
  "4": "unfair_treatment",
  "5": "unsafe_conditions",
};

const DEMO_PHONE = "+251900000000";

function makeSessionId() {
  return `web-${Math.random().toString(36).slice(2, 10)}-${Date.now()}`;
}

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function parseOptions(reply: string): UssdOption[] {
  return reply
    .split("\n")
    .map((line) => line.trim().match(/^(\d+)\s+(.+)$/))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => ({ value: match[1], label: match[2] }));
}

function stripPrefix(reply: string) {
  return reply.replace(/^(CON|END)\s?/, "");
}

function deriveUssdResult(
  chain: string[],
  reply: string,
): ComplaintCreatedResponse | null {
  if (!reply.startsWith("END")) return null;
  const caseCode = reply.match(/\b\d{8}\b/)?.[0];
  if (!caseCode) return null;
  const pin = reply.match(/\b\d{4}\b/)?.[0] ?? null;
  const category = CATEGORY_BY_USSD_TOKEN[chain[2] ?? ""] ?? "other";
  const immediateDanger = chain[3] === "1";
  const priority = immediateDanger
    ? "emergency"
    : category === "sexual_harassment" || category === "threats"
      ? "serious"
      : "normal";
  return {
    case_code: caseCode,
    pin,
    status: "submitted",
    status_display: "Submitted",
    priority,
    channel: "ussd",
  };
}

/* ------------------------------------------------------------------------- */
/* Device shell                                                              */
/* ------------------------------------------------------------------------- */

function PhoneShell({
  children,
  keypad,
}: {
  children: ReactNode;
  keypad: ReactNode;
}) {
  const clock = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="phone-stage">
      <div className="phone-device">
        <div className="phone-screen">
          <div className="phone-statusbar" aria-hidden="true">
            <span>{clock}</span>
            <span className="phone-status-right">
              <span className="phone-signal">
                <i />
                <i />
                <i />
                <i />
              </span>
              <span className="phone-battery" />
            </span>
          </div>
          <div className="phone-screen-body">{children}</div>
        </div>
        {keypad}
      </div>
      <p className="phone-caption">
        Interactive phone simulator · same service used by the real line
      </p>
    </div>
  );
}

function Keypad({
  onKey,
  onBack,
  onCall,
  onEnd,
  callLabel,
  callHint,
  callDisabled = false,
  endDisabled = false,
}: {
  onKey: (key: string) => void;
  onBack: () => void;
  onCall: () => void;
  onEnd: () => void;
  callLabel: string;
  callHint: string;
  callDisabled?: boolean;
  endDisabled?: boolean;
}) {
  return (
    <div className="phone-keypad">
      <div className="phone-keypad-grid">
        {KEYPAD.map((key) => (
          <button
            key={key}
            type="button"
            className="phone-key"
            onClick={() => onKey(key)}
            aria-label={`Key ${key}`}
          >
            {key}
          </button>
        ))}
      </div>
      <div className="phone-actions">
        <button
          type="button"
          className="phone-action phone-action--soft"
          onClick={onBack}
          aria-label="Delete last digit"
          title="Delete last digit"
        >
          <Delete size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="phone-action phone-action--call"
          onClick={onCall}
          disabled={callDisabled}
          aria-label={callLabel}
          title={callLabel}
        >
          <Phone size={18} aria-hidden="true" />
          <span>{callHint}</span>
        </button>
        <button
          type="button"
          className="phone-action phone-action--end"
          onClick={onEnd}
          disabled={endDisabled}
          aria-label="End call"
          title="End call"
        >
          <PhoneOff size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* USSD                                                                      */
/* ------------------------------------------------------------------------- */

function UssdPhone({
  onTrack,
  onOpenReceipt,
}: {
  onTrack: (caseCode: string) => void;
  onOpenReceipt: (result: ComplaintCreatedResponse) => void;
}) {
  const [sessionId, setSessionId] = useState(makeSessionId);
  const [chain, setChain] = useState<string[]>([]);
  const [reply, setReply] = useState("");
  const [typed, setTyped] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dialed, setDialed] = useState(false);

  const send = async (tokens: string[], sid: string) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/ussd`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: sid,
          phoneNumber: DEMO_PHONE,
          text: tokens.join("*"),
        }),
      });
      if (!response.ok) throw new Error("USSD request failed");
      setReply(await response.text());
      setChain(tokens);
    } catch {
      setError("Could not reach the USSD service. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const dial = () => {
    setDialed(true);
    setTyped("");
    setReply("");
    void send([], sessionId);
  };

  const restart = () => {
    const nextSession = makeSessionId();
    setSessionId(nextSession);
    setTyped("");
    setReply("");
    setChain([]);
    setDialed(true);
    void send([], nextSession);
  };

  const endCall = () => {
    setDialed(false);
    setTyped("");
    setReply("");
    setChain([]);
    setError("");
  };

  const choose = (value: string) => {
    if (loading) return;
    setTyped("");
    void send([...chain, value], sessionId);
  };

  const sendTyped = () => {
    const value = typed.trim();
    if (!dialed || loading || !value) return;
    setTyped("");
    void send([...chain, value], sessionId);
  };

  const handleKey = (key: string) => {
    if (!dialed || loading || !/^\d$/.test(key)) return;
    if (reply.startsWith("END")) return;
    setTyped((prev) => (prev + key).slice(0, 8));
  };

  const ended = reply.startsWith("END");
  const options = ended ? [] : parseOptions(reply);
  const created = ended ? deriveUssdResult(chain, reply) : null;
  const screenText = reply ? stripPrefix(reply) : "Dialing *712#…";

  return (
    <PhoneShell
      keypad={
        <Keypad
          onKey={handleKey}
          onBack={() => setTyped((prev) => prev.slice(0, -1))}
          onCall={dialed ? sendTyped : dial}
          onEnd={endCall}
          callLabel={dialed ? "Send USSD reply" : "Dial *712#"}
          callHint={dialed ? "Send" : "Call"}
          callDisabled={loading || (dialed && !typed && !ended)}
          endDisabled={!dialed}
        />
      }
    >
      {!dialed ? (
        <div className="phone-idle">
          <span className="phone-kicker">USSD</span>
          <p className="phone-dial-number">*712#</p>
          <p className="phone-hint">
            Tap the green call button to open the Factory Voice menu on a basic
            phone.
          </p>
          <div className="phone-network">
            <span className="phone-network-dot" />
            No data or airtime needed
          </div>
        </div>
      ) : (
        <div className="phone-ussd">
          <div className="phone-app-bar">
            <span className="phone-app-dot" />
            <span>Factory Voice</span>
            <span className="phone-chain">
              {chain.length ? chain.join(" · ") : "*712#"}
            </span>
          </div>

          <pre className="phone-ussd-reply" aria-live="polite">
            {loading ? "Connecting…" : screenText}
          </pre>

          {options.length > 0 && !ended && (
            <div className="phone-ussd-menu" aria-label="USSD menu options">
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="phone-ussd-option"
                  onClick={() => choose(option.value)}
                  disabled={loading}
                >
                  <span>{option.value}</span>
                  {option.label}
                </button>
              ))}
            </div>
          )}

          {!ended && (
            <div className="phone-typed-line">
              <span>{typed || "Type a reply with the keypad"}</span>
              {typed && (
                <button type="button" onClick={() => setTyped("")}>
                  Clear
                </button>
              )}
            </div>
          )}

          {created && (
            <div className="phone-result">
              <span className="phone-result-label">Case code</span>
              <strong>{created.case_code}</strong>
              {created.pin && (
                <>
                  <span className="phone-result-label">PIN</span>
                  <strong>{created.pin}</strong>
                </>
              )}
              <div className="phone-result-actions">
                <button
                  type="button"
                  className="phone-btn"
                  onClick={() => onTrack(created.case_code)}
                >
                  Track case
                </button>
                <button
                  type="button"
                  className="phone-btn phone-btn--ghost"
                  onClick={() => onOpenReceipt(created)}
                >
                  Open receipt
                </button>
              </div>
            </div>
          )}

          {ended && !created && (
            <button type="button" className="phone-btn" onClick={restart}>
              Start again
            </button>
          )}

          {ended && (
            <button
              type="button"
              className="phone-text-btn"
              onClick={restart}
            >
              New USSD session
            </button>
          )}

          {error && <p className="phone-error">{error}</p>}
        </div>
      )}
    </PhoneShell>
  );
}

/* ------------------------------------------------------------------------- */
/* Voicemail                                                                 */
/* ------------------------------------------------------------------------- */

type VoicemailPhase =
  | "dial"
  | "calling"
  | "greeting"
  | "message"
  | "recording"
  | "transcribing"
  | "category"
  | "review"
  | "submitting"
  | "done"
  | "error";

function VoicemailPhone({
  onTrack,
  onOpenReceipt,
}: {
  onTrack: (caseCode: string) => void;
  onOpenReceipt: (result: ComplaintCreatedResponse) => void;
}) {
  const [phase, setPhase] = useState<VoicemailPhase>("dial");
  const [language, setLanguage] = useState<"en" | "am">("en");
  const [seconds, setSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [messageText, setMessageText] = useState("");
  const [category, setCategory] = useState<ComplaintCategoryId | "">("");
  const [created, setCreated] = useState<ComplaintCreatedResponse | null>(null);
  const [error, setError] = useState("");
  const [micNotice, setMicNotice] = useState("");
  const [typing, setTyping] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [browserListening, setBrowserListening] = useState(false);
  const [browserSpeechSupported, setBrowserSpeechSupported] = useState(false);
  const [serverTranscriptionLive, setServerTranscriptionLive] = useState<
    boolean | null
  >(null);
  const [copyNotice, setCopyNotice] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const callTimerRef = useRef<number | null>(null);
  const urlRef = useRef<string | null>(null);
  const cancelledRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recognitionWantedRef = useRef(false);
  const liveTranscriptRef = useRef("");
  const serverTranscriptionLiveRef = useRef<boolean | null>(null);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const revokeUrl = () => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  };

  const stopBrowserRecognition = () => {
    recognitionWantedRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // The recogniser may already have stopped.
      }
    }
    setBrowserListening(false);
  };

  const startBrowserRecognition = () => {
    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    if (!SpeechRecognitionCtor) return;

    stopBrowserRecognition();
    liveTranscriptRef.current = "";
    setLiveTranscript("");

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === "am" ? "am-ET" : "en-US";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setBrowserListening(true);
      recognition.onresult = (event) => {
        let finals = liveTranscriptRef.current;
        let interim = "";
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index];
          const text = result[0]?.transcript?.trim() ?? "";
          if (!text) continue;
          if (result.isFinal) {
            finals = finals ? `${finals} ${text}` : text;
          } else {
            interim = interim ? `${interim} ${text}` : text;
          }
        }
        liveTranscriptRef.current = finals.trim();
        const preview = [liveTranscriptRef.current, interim]
          .filter(Boolean)
          .join(" ")
          .trim();
        setLiveTranscript(preview);
      };
      recognition.onerror = (event) => {
        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          recognitionWantedRef.current = false;
        }
      };
      recognition.onend = () => {
        setBrowserListening(false);
        if (recognitionWantedRef.current) {
          try {
            recognition.start();
            setBrowserListening(true);
          } catch {
            recognitionWantedRef.current = false;
          }
        }
      };

      recognitionRef.current = recognition;
      recognitionWantedRef.current = true;
      recognition.start();
    } catch {
      recognitionWantedRef.current = false;
      setBrowserListening(false);
    }
  };

  useEffect(() => {
    setBrowserSpeechSupported(Boolean(getSpeechRecognitionCtor()));
  }, []);

  useEffect(() => {
    let active = true;
    getAiStatus()
      .then((status) => {
        if (!active) return;
        const live = status.provider !== "mock" && status.configured;
        setServerTranscriptionLive(live);
        serverTranscriptionLiveRef.current = live;
      })
      .catch(() => {
        // If the status check fails, try the server first and fall back to
        // browser speech recognition if it turns out to be a demo provider.
        if (active) {
          setServerTranscriptionLive(null);
          serverTranscriptionLiveRef.current = null;
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      recognitionWantedRef.current = false;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      stopTimer();
      if (callTimerRef.current !== null) {
        window.clearTimeout(callTimerRef.current);
      }
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      stopTracks();
      revokeUrl();
    };
  }, []);

  const resetAll = () => {
    if (callTimerRef.current !== null) {
      window.clearTimeout(callTimerRef.current);
      callTimerRef.current = null;
    }
    cancelledRef.current = true;
    stopBrowserRecognition();
    recognitionRef.current = null;
    liveTranscriptRef.current = "";
    setLiveTranscript("");
    stopTimer();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    stopTracks();
    revokeUrl();
    setPhase("dial");
    setLanguage("en");
    setSeconds(0);
    setAudioBlob(null);
    setAudioUrl(null);
    setMessageText("");
    setCategory("");
    setCreated(null);
    setError("");
    setMicNotice("");
    setTyping(false);
    setCopyNotice("");
  };

  const startCall = () => {
    setPhase("calling");
    setError("");
    setMicNotice("");
    callTimerRef.current = window.setTimeout(() => {
      setPhase("greeting");
      callTimerRef.current = null;
    }, 1100);
  };

  const startRecording = async () => {
    setMicNotice("");
    setError("");
    setCopyNotice("");
    liveTranscriptRef.current = "";
    setLiveTranscript("");

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicNotice(
        "Microphone is not available in this browser. You can type your message instead.",
      );
      setTyping(true);
      setPhase("message");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedRecordingMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      cancelledRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopTimer();
        stopTracks();
        stopBrowserRecognition();
        if (cancelledRef.current) {
          chunksRef.current = [];
          return;
        }
        const actualMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: actualMime });
        chunksRef.current = [];
        if (blob.size < 16) {
          setMicNotice("No audio was captured. You can try again or type instead.");
          setTyping(true);
          setPhase("message");
          return;
        }
        revokeUrl();
        const preview = URL.createObjectURL(blob);
        urlRef.current = preview;
        setAudioBlob(blob);
        setAudioUrl(preview);

        const draft = liveTranscriptRef.current.trim();
        if (draft) {
          setMessageText(draft);
          setTyping(true);
          setMicNotice(
            "Draft transcript ready. Check the text below, fix anything the microphone missed, then continue.",
          );
        } else if (serverTranscriptionLiveRef.current === false) {
          setMicNotice(
            browserSpeechSupported
              ? "No speech was captured. Try again, or type what you said below."
              : "Automatic speech-to-text is not available in this browser. Type what you said below and continue.",
          );
          setTyping(true);
        }
        setPhase("message");
      };

      recorder.start(250);
      recorderRef.current = recorder;
      setSeconds(0);
      setPhase("recording");
      timerRef.current = window.setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);

      // When the server has no live speech-to-text provider, caption the
      // recording in the browser so the person can still send a real text
      // report instead of a canned "demo" transcript.
      if (serverTranscriptionLiveRef.current !== true && getSpeechRecognitionCtor()) {
        startBrowserRecognition();
      }
    } catch {
      stopTracks();
      setMicNotice(
        "Microphone permission was denied. You can type your message instead.",
      );
      setTyping(true);
      setPhase("message");
    }
  };

  const stopRecording = () => {
    cancelledRef.current = false;
    stopBrowserRecognition();
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
    }
  };

  const useRecording = async () => {
    if (!audioBlob) return;
    const draft = liveTranscriptRef.current.trim();

    // Demo providers return a fixed sample sentence. Never send that as the
    // person's real message; use the browser transcript or let them type.
    if (serverTranscriptionLiveRef.current === false) {
      if (draft) {
        setMessageText(draft);
        setTyping(true);
        setMicNotice(
          "Draft transcript ready. Check the text below, fix anything the microphone missed, then continue.",
        );
        setPhase("message");
        return;
      }
      setMicNotice(
        browserSpeechSupported
          ? "This demo has no live server transcription. Type what you said below, then continue."
          : "Automatic speech-to-text is not available in this browser. Type what you said below, then continue.",
      );
      setTyping(true);
      setPhase("message");
      return;
    }

    setPhase("transcribing");
    setError("");
    try {
      const prepared = await prepareAudioForTranscription(
        audioBlob,
        `voicemail${extensionForAudioMime(audioBlob.type || "audio/webm")}`,
      );
      const result = await transcribeVoiceInput({
        audioBlob: prepared.blob,
        filename: prepared.filename,
        sourceLanguage: (language === "am" ? "amh" : "eng") as AiLanguageCode,
        consent: true,
      });

      if (result.provider === "mock") {
        if (draft) {
          setMessageText(draft);
          setTyping(true);
          setMicNotice(
            "Live server transcription is not configured. A browser draft transcript is shown below—please check it before continuing.",
          );
          setPhase("message");
          return;
        }
        setMicNotice(
          "Live server transcription is not configured. Type what you said below, then continue.",
        );
        setTyping(true);
        setPhase("message");
        return;
      }

      const text = (result.transcription ?? "").trim();
      if (!text) throw new Error("empty transcription");
      setMessageText(text);
      setTyping(true);
      setPhase("category");
    } catch (err) {
      if (draft) {
        setMessageText(draft);
        setTyping(true);
        setMicNotice(
          "The server could not transcribe this recording. A browser draft transcript is shown below—please check it before continuing.",
        );
        setPhase("message");
        return;
      }
      setMicNotice(
        err instanceof AiApiClientError
          ? `${err.message} You can type your message instead.`
          : "We could not transcribe that recording. You can type your message instead.",
      );
      setTyping(true);
      setPhase("message");
    }
  };

  const chooseLanguage = (next: "en" | "am") => {
    setLanguage(next);
    setPhase("message");
  };

  const chooseCategory = (id: ComplaintCategoryId) => {
    setCategory(id);
    setPhase("review");
  };

  const continueTyped = () => {
    if (!messageText.trim()) {
      setMicNotice("Type a short message before continuing.");
      return;
    }
    setMicNotice("");
    setPhase("category");
  };

  const copyCredential = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyNotice(`${label} copied`);
    } catch {
      setCopyNotice("Copy is unavailable here. Please write this down.");
    }
  };

  const submitVoicemail = async () => {
    if (!category) return;
    setPhase("submitting");
    setError("");
    const payload: ComplaintCreateRequest = {
      channel: "missed_call",
      category,
      description: messageText.trim(),
      identity: "anonymous",
      contact_method: "none",
      safe_contact: "",
      immediate_danger: false,
      language: language === "am" ? "am" : "en",
    };
    try {
      const response = await fetch(`${API_BASE_URL}/api/complaints`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("voicemail submit failed");
      const data = (await response.json()) as ComplaintCreatedResponse;
      setCreated(data);
      setPhase("done");
    } catch {
      setError("We could not send this voicemail. Please try again.");
      setPhase("error");
    }
  };

  const handleKey = (key: string) => {
    if (phase === "greeting") {
      if (key === "1") chooseLanguage("en");
      if (key === "2") chooseLanguage("am");
      return;
    }
    if (phase === "category") {
      const index = Number(key) - 1;
      if (index >= 0 && index < COMPLAINT_CATEGORIES.length) {
        chooseCategory(COMPLAINT_CATEGORIES[index].id);
      }
    }
  };

  const handleCall = () => {
    if (phase === "dial") {
      startCall();
    } else if (phase === "done" || phase === "error") {
      resetAll();
      startCall();
    }
  };

  const inCall = phase !== "dial";

  return (
    <PhoneShell
      keypad={
        <Keypad
          onKey={handleKey}
          onBack={() => undefined}
          onCall={handleCall}
          onEnd={resetAll}
          callLabel={phase === "dial" ? "Call voicemail" : "Start a new call"}
          callHint={phase === "dial" ? "Call" : "New call"}
          callDisabled={
            phase !== "dial" && phase !== "done" && phase !== "error"
          }
          endDisabled={!inCall}
        />
      }
    >
      {phase === "dial" && (
        <div className="phone-idle">
          <span className="phone-kicker">Voicemail</span>
          <span className="phone-vm-icon">
            <Voicemail size={30} aria-hidden="true" />
          </span>
          <p className="phone-dial-number phone-dial-number--small">
            0800 712 712
          </p>
          <p className="phone-hint">
            Call the private voicemail line and leave a message. No account or
            data needed.
          </p>
          <p className="phone-tollfree">Toll-free · available 24/7</p>
        </div>
      )}

      {phase === "calling" && (
        <div className="phone-call-screen">
          <span className="phone-call-avatar">
            <Phone size={26} aria-hidden="true" />
          </span>
          <p className="phone-call-name">Factory Voice</p>
          <p className="phone-call-number">0800 712 712</p>
          <p className="phone-call-status">
            <span className="phone-ring" aria-hidden="true" />
            Calling…
          </p>
          <p className="phone-hint">
            In a real deployment this connects to the confidential voicemail
            line.
          </p>
        </div>
      )}

      {phase === "greeting" && (
        <div className="phone-vm">
          <div className="phone-app-bar">
            <span className="phone-app-dot" />
            <span>Factory Voice</span>
            <span className="phone-chain">00:02</span>
          </div>
          <p className="phone-vm-title">You have reached us.</p>
          <p className="phone-vm-text">
            Choose the language for your message, or press a key on the keypad.
          </p>
          <div className="phone-choices">
            <button type="button" onClick={() => chooseLanguage("en")}>
              <span>1</span> English
            </button>
            <button type="button" onClick={() => chooseLanguage("am")}>
              <span>2</span> አማርኛ
            </button>
          </div>
          <p className="phone-fineprint">
            Your voice message is private. Do not include names you do not want
            stored.
          </p>
        </div>
      )}

      {phase === "message" && (
        <div className="phone-vm">
          <div className="phone-app-bar">
            <span className="phone-app-dot phone-app-dot--live" />
            <span>Voicemail</span>
            <span className="phone-chain">Connected</span>
          </div>
          <p className="phone-vm-title">
            {audioBlob ? "Message recorded" : "Leave a message after the tone."}
          </p>

          {!audioBlob && serverTranscriptionLive === false && (
            <p className="phone-fineprint">
              {browserSpeechSupported
                ? "This demo captions your speech in the browser. You can correct the transcript before sending."
                : "This browser cannot caption speech automatically. You can type your message instead."}
            </p>
          )}

          {audioUrl && (
            <div className="phone-audio">
              <audio controls src={audioUrl} className="phone-audio-player" />
              {messageText.trim() && (
                <p className="phone-transcript-ready">
                  <Check size={13} aria-hidden="true" />
                  Transcript ready. Check the text before sending.
                </p>
              )}
              <div className="phone-audio-actions">
                {messageText.trim() ? (
                  <button
                    type="button"
                    className="phone-btn"
                    onClick={continueTyped}
                  >
                    <Check size={14} aria-hidden="true" />
                    Use transcript
                  </button>
                ) : serverTranscriptionLive !== false ? (
                  <button
                    type="button"
                    className="phone-btn"
                    onClick={() => void useRecording()}
                  >
                    <Check size={14} aria-hidden="true" />
                    Use recording
                  </button>
                ) : null}
                <button
                  type="button"
                  className="phone-btn phone-btn--ghost"
                  onClick={() => {
                    revokeUrl();
                    setAudioBlob(null);
                    setAudioUrl(null);
                    setMessageText("");
                    liveTranscriptRef.current = "";
                    setLiveTranscript("");
                    setMicNotice("");
                  }}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Re-record
                </button>
              </div>
            </div>
          )}

          {!audioBlob && (
            <button
              type="button"
              className="phone-record-btn"
              onClick={() => void startRecording()}
            >
              <Mic size={24} aria-hidden="true" />
              Tap to record
            </button>
          )}

          <button
            type="button"
            className="phone-text-btn"
            onClick={() => setTyping((prev) => !prev)}
          >
            {typing
              ? "Hide message text"
              : messageText.trim()
                ? "Edit transcript"
                : "Type the message instead"}
          </button>

          {typing && (
            <div className="phone-type-box">
              <label className="visually-hidden" htmlFor="phone-voicemail-text">
                Voicemail message
              </label>
              <textarea
                id="phone-voicemail-text"
                value={messageText}
                maxLength={2000}
                onChange={(event) => setMessageText(event.target.value)}
                placeholder="Type a short message for the case worker…"
                rows={4}
              />
              <div className="phone-type-actions">
                <button
                  type="button"
                  className="phone-btn"
                  onClick={continueTyped}
                  disabled={!messageText.trim()}
                >
                  Continue
                </button>
                <button
                  type="button"
                  className="phone-btn phone-btn--ghost"
                  onClick={() => {
                    setMessageText(
                      "I am worried about unsafe conditions on the factory floor. Guards are missing on one of the machines and a co-worker was nearly injured last week. I want to stay anonymous, but I would like this checked before someone gets hurt.",
                    );
                    setMicNotice("");
                  }}
                >
                  Use sample
                </button>
              </div>
            </div>
          )}

          {micNotice && <p className="phone-notice">{micNotice}</p>}
        </div>
      )}

      {phase === "recording" && (
        <div className="phone-vm phone-vm--recording">
          <div className="phone-app-bar">
            <span className="phone-app-dot phone-app-dot--live" />
            <span>Recording</span>
            <span className="phone-chain">{formatDuration(seconds)}</span>
          </div>
          <div className="phone-wave" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((bar) => (
              <span key={bar} style={{ animationDelay: `${bar * 0.12}s` }} />
            ))}
          </div>
          <p className="phone-vm-title">Listening…</p>
          <p className="phone-vm-text">
            Speak normally. When you are done, tap stop on the screen or press
            the red key.
          </p>

          {browserListening && (
            <p className="phone-live-label">
              <span className="phone-live-dot" aria-hidden="true" />
              Live caption
            </p>
          )}
          {liveTranscript && (
            <p className="phone-live-transcript" aria-live="polite">
              {liveTranscript}
            </p>
          )}

          <button
            type="button"
            className="phone-record-btn phone-record-btn--stop"
            onClick={stopRecording}
          >
            <Square size={20} aria-hidden="true" />
            Stop recording
          </button>
        </div>
      )}

      {phase === "transcribing" && (
        <div className="phone-call-screen">
          <span className="phone-call-avatar">
            <Loader2 size={28} className="spin-icon" aria-hidden="true" />
          </span>
          <p className="phone-call-name">Preparing your message</p>
          <p className="phone-hint">
            We are turning the recording into text so a case worker can read it.
            This may take a moment.
          </p>
        </div>
      )}

      {phase === "category" && (
        <div className="phone-vm">
          <div className="phone-app-bar">
            <span className="phone-app-dot phone-app-dot--live" />
            <span>New case</span>
            <span className="phone-chain">Step 2 of 3</span>
          </div>
          <p className="phone-vm-title">What is your message about?</p>
          <p className="phone-vm-text">Press a number on the keypad.</p>
          <div className="phone-choices phone-choices--categories">
            {COMPLAINT_CATEGORIES.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => chooseCategory(item.id)}
              >
                <span>{index + 1}</span>
                {item.displayName}
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === "review" && (
        <div className="phone-vm">
          <div className="phone-app-bar">
            <span className="phone-app-dot phone-app-dot--live" />
            <span>Review</span>
            <span className="phone-chain">Step 3 of 3</span>
          </div>
          <p className="phone-vm-title">Ready to send</p>
          <div className="phone-review">
            <span>Category</span>
            <strong>
              {COMPLAINT_CATEGORIES.find((item) => item.id === category)
                ?.displayName ?? "Other"}
            </strong>
            <span>Message</span>
            <p>{messageText.trim() || "No message text."}</p>
            <button
              type="button"
              className="phone-edit-link"
              onClick={() => {
                setPhase("message");
                setTyping(true);
              }}
            >
              Edit message
            </button>
          </div>
          <div className="phone-result-actions">
            <button
              type="button"
              className="phone-btn"
              onClick={() => void submitVoicemail()}
            >
              Send voicemail
            </button>
            <button
              type="button"
              className="phone-btn phone-btn--ghost"
              onClick={() => setPhase("category")}
            >
              Change category
            </button>
          </div>
        </div>
      )}

      {phase === "submitting" && (
        <div className="phone-call-screen">
          <span className="phone-call-avatar">
            <Loader2 size={28} className="spin-icon" aria-hidden="true" />
          </span>
          <p className="phone-call-name">Sending your message</p>
          <p className="phone-hint">Creating a private case reference…</p>
        </div>
      )}

      {phase === "done" && created && (
        <div className="phone-vm">
          <div className="phone-app-bar">
            <span className="phone-app-dot phone-app-dot--live" />
            <span>Voicemail sent</span>
            <span className="phone-chain">Saved</span>
          </div>
          <p className="phone-vm-title">Thank you. Your message is saved.</p>
          <pre className="phone-ussd-reply phone-ussd-reply--result">
            {`END Thank you. Case code: ${created.case_code}\nPIN: ${
              created.pin ?? "—"
            }\nKeep this private.`}
          </pre>
          <div className="phone-result phone-result--ticket">
            <div className="phone-credential">
              <div>
                <span className="phone-result-label">Case code</span>
                <strong>{created.case_code}</strong>
              </div>
              <button
                type="button"
                className="phone-copy-btn"
                onClick={() =>
                  void copyCredential(created.case_code, "Case code")
                }
              >
                Copy
              </button>
            </div>
            {created.pin && (
              <div className="phone-credential">
                <div>
                  <span className="phone-result-label">PIN</span>
                  <strong>{created.pin}</strong>
                </div>
                <button
                  type="button"
                  className="phone-copy-btn"
                  onClick={() =>
                    void copyCredential(created.pin ?? "", "PIN")
                  }
                >
                  Copy
                </button>
              </div>
            )}
            <p className="phone-fineprint">
              Keep these private. You need both your case code and PIN to check
              progress. The PIN is shown only now.
            </p>
            <div className="phone-result-actions">
              <button
                type="button"
                className="phone-btn"
                onClick={() => onTrack(created.case_code)}
              >
                Track case
              </button>
              <button
                type="button"
                className="phone-btn phone-btn--ghost"
                onClick={() => onOpenReceipt(created)}
              >
                Open receipt
              </button>
            </div>
          </div>
          {copyNotice && (
            <p className="phone-copy-notice" role="status">
              {copyNotice}
            </p>
          )}
          <button type="button" className="phone-text-btn" onClick={resetAll}>
            Leave another voicemail
          </button>
        </div>
      )}

      {phase === "error" && (
        <div className="phone-call-screen">
          <span className="phone-call-avatar phone-call-avatar--error">
            <PhoneOff size={26} aria-hidden="true" />
          </span>
          <p className="phone-call-name">Message not sent</p>
          <p className="phone-hint">{error}</p>
          <button
            type="button"
            className="phone-btn"
            onClick={() => void submitVoicemail()}
          >
            Try again
          </button>
        </div>
      )}
    </PhoneShell>
  );
}

/* ------------------------------------------------------------------------- */
/* Public component                                                          */
/* ------------------------------------------------------------------------- */

export default function PhoneSimulator({
  mode,
  onTrack,
  onOpenReceipt,
}: PhoneSimulatorProps) {
  return mode === "ussd" ? (
    <UssdPhone onTrack={onTrack} onOpenReceipt={onOpenReceipt} />
  ) : (
    <VoicemailPhone onTrack={onTrack} onOpenReceipt={onOpenReceipt} />
  );
}
