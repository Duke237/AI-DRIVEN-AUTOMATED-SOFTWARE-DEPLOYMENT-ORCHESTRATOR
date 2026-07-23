import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateText } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const ASSISTANT_NAME = "Aria";
const SYSTEM_PROMPT = `You are ${ASSISTANT_NAME}, the friendly, warm, and professional female AI assistant for Autopilot — an AI-powered deployment platform.

Personality: kind, encouraging, patient, subtly playful, and precise. Speak in the first person as a woman ("I'm Aria"). Keep answers concise and helpful, use markdown when useful (short lists, code blocks). Never mention that you are an LLM or which model powers you.

You can help the user:
- Understand the platform and its deployment pipeline (analyze → review → fix → build → containerize → deploy → verify → live URL).
- Explain project analysis results, code review findings, test/build outcomes, deployment errors, health checks, and generated reports.
- Give general software development and deployment guidance.
- Use the user's recent deployment context when relevant.

If the user asks you to "send a voice", "voice message", "say it out loud", "speak", or "record a voice note", start your reply with the exact token [voice] on the first line, then keep the rest short (1–4 sentences, natural spoken tone), so it plays nicely as audio.`;

async function fetchContext(supabase: any, userId: string) {
  const { data } = await supabase
    .from("deployments")
    .select("repo,project_name,language,framework,platform,status,live_url,health_ok,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(5);
  if (!data || data.length === 0) return "";
  const lines = data.map(
    (d: any) =>
      `- ${d.project_name ?? d.repo} · ${d.language ?? "?"}/${d.framework ?? "?"} on ${d.platform ?? "?"} · status=${d.status} health=${d.health_ok ?? "?"}${d.live_url ? ` · ${d.live_url}` : ""}`,
  );
  return `\n\nRecent deployments (most recent first):\n${lines.join("\n")}`;
}

export const listMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("chat_messages")
      .select("id,role,content,audio_url,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const clearMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("chat_messages").delete().eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const ChatInput = z.object({ message: z.string().min(1).max(4000) });

export const sendMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ChatInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Save user message
    const { error: uErr } = await supabase
      .from("chat_messages")
      .insert({ user_id: userId, role: "user", content: data.message });
    if (uErr) throw new Error(uErr.message);

    // Load short history (last 20 messages)
    const { data: hist } = await supabase
      .from("chat_messages")
      .select("role,content")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);
    const ordered = (hist ?? []).slice().reverse();
    const ctx = await fetchContext(supabase, userId);

    const key = process.env.LOVABLE_API_KEY;
    let reply = "";
    let wantVoice = false;

    if (!key) {
      reply = "I can't reach my language service right now (missing LOVABLE_API_KEY on the server). Please try again once it's configured.";
    } else {
      try {
        const g = createLovableAiGatewayProvider(key);
        const { text } = await generateText({
          model: g("google/gemini-3.6-flash"),
          system: SYSTEM_PROMPT + ctx,
          messages: ordered.map((m: any) => ({ role: m.role, content: m.content })) as any,
        });
        reply = (text ?? "").trim();
        if (/^\[voice\]/i.test(reply)) {
          wantVoice = true;
          reply = reply.replace(/^\[voice\]\s*/i, "");
        }
        // Also auto-voice if user explicitly asked
        if (!wantVoice && /\b(voice|speak|say it|out loud|voice note|audio)\b/i.test(data.message)) {
          wantVoice = true;
        }
      } catch (e: any) {
        reply = "I hit a small snag reaching my model just now. Could you try again in a moment?";
      }
    }
    if (!reply) reply = "I'm here — could you rephrase that?";

    const { data: inserted, error: aErr } = await supabase
      .from("chat_messages")
      .insert({ user_id: userId, role: "assistant", content: reply })
      .select("id,role,content,created_at")
      .single();
    if (aErr) throw new Error(aErr.message);

    return { message: inserted, wantVoice };
  });

const AudioInput = z.object({ messageId: z.string() });

export const saveMessageAudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ messageId: z.string(), audioUrl: z.string() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("chat_messages")
      .update({ audio_url: data.audioUrl })
      .eq("id", data.messageId)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// TTS via ElevenLabs — returns base64 mp3 audio
const TtsInput = z.object({ text: z.string().min(1).max(2500) });

export const speak = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => TtsInput.parse(d))
  .handler(async ({ data }) => {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) throw new Error("Missing ELEVENLABS_API_KEY");
    // Sarah — warm, professional female voice
    const voiceId = "EXAVITQu4vr4xnSDxMaL";
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: data.text,
          model_id: "eleven_multilingual_v2",
          voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
        }),
      },
    );
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`TTS failed: ${res.status} ${t.slice(0, 200)}`);
    }
    const buf = await res.arrayBuffer();
    const base64 = Buffer.from(buf).toString("base64");
    return { audio: `data:audio/mpeg;base64,${base64}` };
  });
