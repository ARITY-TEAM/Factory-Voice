import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { API_BASE_URL } from "../config";

interface UssdOption {
  value: string;
  label: string;
}

const DEMO_PHONE = "+251900000000";

function makeSessionId() {
  return `web-${Math.random().toString(36).slice(2, 10)}-${Date.now()}`;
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

export default function UssdCard() {
  const [sessionId, setSessionId] = useState(makeSessionId);
  const [chain, setChain] = useState<string[]>([]);
  const [reply, setReply] = useState("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const initialized = useRef(false);

  const send = useCallback(
    async (tokens: string[], sid: string) => {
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
    },
    [],
  );

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    void send([], sessionId);
  }, [send, sessionId]);

  const ended = reply.startsWith("END");
  const options = ended ? [] : parseOptions(reply);
  const screenText = reply ? stripPrefix(reply) : "Dialing *712#...";

  const choose = (value: string) => {
    if (loading) return;
    void send([...chain, value], sessionId);
  };

  const submitCustom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const token = input.replace(/\D/g, "");
    if (!token || loading) return;
    setInput("");
    void send([...chain, token], sessionId);
  };

  const restart = () => {
    const nextSession = makeSessionId();
    setSessionId(nextSession);
    setInput("");
    void send([], nextSession);
  };

  return (
    <section className="panel ussd-panel">
      <p className="eyebrow">Basic phone option</p>
      <h2>USSD reporting simulator</h2>
      <p>
        Walk through the same USSD menu a basic phone uses. This simulator calls
        the real callback endpoint, so reports you create here appear on the
        staff dashboard too.
      </p>

      <div className="ussd-simulator">
        <div className="ussd-screen" aria-live="polite" aria-busy={loading}>
          <div className="ussd-screen-top">
            <span>Factory Voice</span>
            <span className="ussd-chain">
              {chain.length ? chain.join(" * ") : "*712#"}
            </span>
          </div>
          <pre className="ussd-reply">{screenText}</pre>
          {loading && <p className="ussd-loading">Sending…</p>}
        </div>

        <div className="ussd-controls">
          {options.length > 0 && (
            <div className="ussd-options">
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="ussd-option"
                  onClick={() => choose(option.value)}
                  disabled={loading}
                >
                  <span className="ussd-option-key">{option.value}</span>
                  <span>{option.label}</span>
                </button>
              ))}
            </div>
          )}

          {!ended && (
            <form className="ussd-input" onSubmit={submitCustom}>
              <label className="visually-hidden" htmlFor="ussd-input">
                Type a menu number or case code
              </label>
              <input
                id="ussd-input"
                value={input}
                onChange={(event) =>
                  setInput(event.target.value.replace(/\D/g, "").slice(0, 8))
                }
                inputMode="numeric"
                placeholder="Type a number or 8-digit case code"
              />
              <button
                type="submit"
                className="button button--secondary button--small"
                disabled={!input || loading}
              >
                Send
              </button>
            </form>
          )}

          {error && (
            <p className="message error" role="alert">
              {error}
            </p>
          )}

          <button
            type="button"
            className="button button--text button--small"
            onClick={restart}
            disabled={loading}
          >
            {ended ? "Start a new session" : "Restart session"}
          </button>
        </div>
      </div>

      <p className="demo-notice">
        Live carrier dialing still needs a USSD provider account, callback URL,
        and service code. This demo uses the local callback only.
      </p>
    </section>
  );
}
