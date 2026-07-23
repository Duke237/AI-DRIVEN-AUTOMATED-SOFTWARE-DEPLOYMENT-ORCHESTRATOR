import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Send, Trash2, Mic, Loader2, Volume2, Square } from "lucide-react";
import {
  listMessages,
  sendMessage as sendMessageFn,
  clearMessages,
  speak,
  saveMessageAudio,
} from "@/lib/chatbot.functions";

const ASSISTANT_AVATAR =
  "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=256&h=256&fit=crop&crop=faces&auto=format&q=80";
const ASSISTANT_NAME = "Aria";

export const Route = createFileRoute("/_authenticated/chatbot")({
  component: ChatbotPage,
  head: () => ({
    meta: [
      { title: `${ASSISTANT_NAME} · Autopilot AI Assistant` },
      {
        name: "description",
        content:
          "Chat with Aria, Autopilot's AI assistant. Ask about the deployment pipeline, project analysis, build results, deployment errors, or general dev help.",
      },
    ],
  }),
});

type Msg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  audio_url?: string | null;
  created_at?: string;
};

function ChatbotPage() {
  const qc = useQueryClient();
  const fnList = useServerFn(listMessages);
  const fnSend = useServerFn(sendMessageFn);
  const fnClear = useServerFn(clearMessages);
  const fnSpeak = useServerFn(speak);
  const fnSaveAudio = useServerFn(saveMessageAudio);

  const { data: history = [], isLoading } = useQuery({
    queryKey: ["chatbot", "messages"],
    queryFn: () => fnList(),
  });

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [audioCache, setAudioCache] = useState<Record<string, string>>({});
  const [loadingAudio, setLoadingAudio] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const messages: Msg[] = (history as any[]) as Msg[];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, sending]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function play(messageId: string, text: string, existingUrl?: string | null) {
    try {
      setLoadingAudio(messageId);
      audioRef.current?.pause();
      let url = audioCache[messageId] ?? existingUrl ?? "";
      if (!url) {
        const { audio } = await fnSpeak({ data: { text } });
        url = audio;
        setAudioCache((c) => ({ ...c, [messageId]: url }));
        fnSaveAudio({ data: { messageId, audioUrl: url } }).catch(() => {});
      }
      const a = new Audio(url);
      audioRef.current = a;
      a.onended = () => setPlayingId(null);
      a.onerror = () => setPlayingId(null);
      setPlayingId(messageId);
      await a.play();
    } catch (e: any) {
      setErr(e?.message ?? "Failed to play voice");
      setPlayingId(null);
    } finally {
      setLoadingAudio(null);
    }
  }

  function stopPlayback() {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlayingId(null);
  }

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setErr(null);
    setInput("");
    try {
      const res = await fnSend({ data: { message: text } });
      await qc.invalidateQueries({ queryKey: ["chatbot", "messages"] });
      const msg = (res as any).message as Msg;
      if ((res as any).wantVoice && msg?.id) {
        // fire and forget — will populate cache and play
        play(msg.id, msg.content).catch(() => {});
      }
    } catch (e: any) {
      setErr(e?.message ?? "Failed to send");
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  async function clearAll() {
    if (!confirm("Clear the whole conversation with Aria?")) return;
    stopPlayback();
    await fnClear();
    setAudioCache({});
    qc.invalidateQueries({ queryKey: ["chatbot", "messages"] });
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-3.5rem)] max-w-4xl flex-col p-4 md:h-[calc(100vh-3.25rem)] md:p-6">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={ASSISTANT_AVATAR}
            alt={ASSISTANT_NAME}
            className="h-11 w-11 rounded-full border border-border object-cover shadow-sm"
          />
          <div>
            <h1 className="font-display text-xl font-bold leading-none">{ASSISTANT_NAME}</h1>
            <div className="mono-label mt-1 flex items-center gap-1.5 leading-none">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> online · autopilot ai assistant
            </div>
          </div>
        </div>
        <button
          onClick={clearAll}
          disabled={sending || messages.length === 0}
          className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </button>
      </header>

      <div
        ref={scrollRef}
        className="blueprint-panel min-h-0 flex-1 space-y-3 overflow-y-auto rounded-lg p-4 md:p-5"
      >
        {isLoading ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
          </div>
        ) : messages.length === 0 ? (
          <EmptyState onPrompt={(p) => setInput(p)} />
        ) : (
          messages.map((m) => (
            <MessageBubble
              key={m.id}
              msg={m}
              onPlay={() => play(m.id, m.content, m.audio_url)}
              onStop={stopPlayback}
              playing={playingId === m.id}
              loading={loadingAudio === m.id}
            />
          ))
        )}
        {sending && <TypingBubble />}
      </div>

      {err && (
        <div className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {err}
        </div>
      )}

      <form onSubmit={submit} className="mt-3 flex items-end gap-2">
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          placeholder={`Message ${ASSISTANT_NAME}… (Shift+Enter for a new line, ask for a "voice message" to hear her)`}
          className="max-h-40 min-h-[44px] flex-1 resize-none rounded-md border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          disabled={sending}
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 font-display text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}

function MessageBubble({
  msg,
  onPlay,
  onStop,
  playing,
  loading,
}: {
  msg: Msg;
  onPlay: () => void;
  onStop: () => void;
  playing: boolean;
  loading: boolean;
}) {
  const isUser = msg.role === "user";
  return (
    <div className={`fade-in-up flex gap-2.5 ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser && (
        <img
          src={ASSISTANT_AVATAR}
          alt=""
          className="mt-0.5 h-8 w-8 shrink-0 rounded-full border border-border object-cover"
        />
      )}
      <div
        className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
          isUser
            ? "rounded-br-sm bg-primary text-primary-foreground"
            : "rounded-bl-sm border border-border bg-card"
        }`}
      >
        <div className="whitespace-pre-wrap">{msg.content}</div>
        {!isUser && (
          <div className="mt-2 flex items-center gap-2">
            <button
              onClick={playing ? onStop : onPlay}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/60 px-2.5 py-1 text-[11px] font-medium hover:bg-muted disabled:opacity-50"
              title={playing ? "Stop voice" : "Play as voice"}
            >
              {loading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : playing ? (
                <Square className="h-3 w-3" />
              ) : (
                <Volume2 className="h-3 w-3" />
              )}
              {loading ? "Loading…" : playing ? "Stop" : "Voice"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="fade-in-up flex items-end gap-2.5">
      <img
        src={ASSISTANT_AVATAR}
        alt=""
        className="mt-0.5 h-8 w-8 shrink-0 rounded-full border border-border object-cover"
      />
      <div className="rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-3 shadow-sm">
        <div className="flex items-center gap-1">
          <span className="typing-dot" />
          <span className="typing-dot" style={{ animationDelay: "0.15s" }} />
          <span className="typing-dot" style={{ animationDelay: "0.3s" }} />
        </div>
      </div>
    </div>
  );
}

function EmptyState({ onPrompt }: { onPrompt: (p: string) => void }) {
  const suggestions = [
    "Walk me through the Autopilot pipeline.",
    "How do I fix a failing deployment on Render?",
    "Explain my most recent project's build results.",
    "Send me a voice message introducing yourself.",
  ];
  return (
    <div className="fade-in-up flex h-full flex-col items-center justify-center text-center">
      <img
        src={ASSISTANT_AVATAR}
        alt={ASSISTANT_NAME}
        className="mb-4 h-20 w-20 rounded-full border border-border object-cover shadow-md"
      />
      <div className="font-display text-xl font-semibold">Hi, I'm {ASSISTANT_NAME} 👋</div>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Your Autopilot assistant. Ask me anything about your projects, deployments, build errors, or
        general dev advice. I can even reply with a voice message.
      </p>
      <div className="mt-6 grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
        {suggestions.map((s) => (
          <button
            key={s}
            onClick={() => onPrompt(s)}
            className="rounded-md border border-border bg-card px-3 py-2 text-left text-xs hover:bg-muted"
          >
            <Mic className="mr-1.5 -mt-0.5 inline h-3 w-3 opacity-60" />
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
