import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface ChatTurn {
  role: 'customer' | 'player';
  text: string;
}

const app = express();
app.use(express.json({ limit: '12mb' }));

function formatGeminiError(err: unknown, fallback: string): { status: number; message: string } {
  const anyErr = err as { status?: number; statusCode?: number; message?: string; name?: string } | null;
  const rawMsg = anyErr?.message || (err instanceof Error ? err.message : fallback);
  const lower = rawMsg.toLowerCase();
  const isRateLimit =
    anyErr?.status === 429 ||
    anyErr?.statusCode === 429 ||
    anyErr?.name === 'RateLimitError' ||
    lower.includes('429') ||
    lower.includes('rate limit') ||
    lower.includes('too_many_requests') ||
    lower.includes('resource_exhausted');

  if (isRateLimit) {
    return {
      status: 429,
      message:
        'AI so‘rovlar limiti tugadi (429). Biroz kutib qayta urinib ko‘ring yoki Settings > Secrets bo‘limida yuqori limitli API kalitni tanlang.',
    };
  }

  if (anyErr?.status === 403 || anyErr?.statusCode === 403 || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return {
      status: 403,
      message: 'API kalit bilan muammo bor. Settings > Secrets bo‘limini tekshiring.',
    };
  }

  return {
    status: 500,
    message: rawMsg || fallback,
  };
}

// AI Customer Uzbek conversation endpoint
app.post('/api/customer/reply', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY serverda sozlanmagan. Iltimos Settings > Secrets bo‘limini tekshiring.',
      });
      return;
    }

    const {
      customerName = 'Mijoz',
      phoneName = 'smartfon',
      problemDescription = '',
      actualFaults = [],
      history = [],
      playerMessage = '',
      isGreeting = false,
      mood = 'normal',
    } = req.body as {
      customerName?: string;
      phoneName?: string;
      problemDescription?: string;
      actualFaults?: string[];
      history?: ChatTurn[];
      playerMessage?: string;
      isGreeting?: boolean;
      mood?: 'normal' | 'happy' | 'unhappy';
    };

    const systemInstruction = `Sen telefon ta'mirlash ustaxonasiga kirgan haqiqiy o'zbek mijozisan.
Isming: ${customerName}.
Telefoning modeli: ${phoneName}.
Telefoningdagi asosiy belgi (sen biladigan holat): ${problemDescription}.
Ichki texnik nosozliklar (bularni faqat usta so'rasa alomat sifatida ayt, aniq texnik termin bilan darrov oshkor qilma): ${actualFaults.join(', ')}.
Kayfiyating: ${mood === 'happy' ? 'xursand va minnatdor' : mood === 'unhappy' ? 'biroz xafa, telefon tuzalmagan' : 'muloyim, biroz xavotirda'}.

Qoidalar:
- FAQAT tabiiy, jonli, samimiy O'ZBEK tilida (lotin alifbosida) javob ber.
- Qisqa va tabiiy gapir (1–3 qisqa jumla, xuddi do'konda odam gaplashgandek).
- Usta narx, vaqt, qanday buzilgani, suv tushgani yoki yiqilgani haqida so'rasa, mantiqan javob ber.
- Agar bu salomlashuv bo'lsa ("isGreeting"), ustaxonaga kirib salom ber, telefoning modelini va muammosini qisqacha aytib ustaga uzat.
- Hech qachon qavs ichida harakat yoki izoh yozma (masalan "(telefonni uzataman)" yozma) — faqat ovoz chiqarib aytiladigan gapni yoz.
- Hech qachon AI ekanligingni aytma, har doim mijoz rolida qol.`;

    const transcript = Array.isArray(history) && history.length > 0
      ? history
          .slice(-8)
          .map((t) => `${t.role === 'player' ? 'Usta' : customerName}: ${t.text}`)
          .join('\n')
      : '';

    const prompt = isGreeting
      ? `Hozirgina telefon ta'mirlash ustaxonasiga kirding. Ustaga salom ber, qo'lingdagi ${phoneName} telefonini uzatib muammosini tabiiy o'zbekcha aytib ber.`
      : `${transcript ? `Oldingi suhbat:\n${transcript}\n\n` : ''}Usta senga hozir shunday dedi: "${playerMessage}"\nMijoz sifatida tabiiy va qisqa o'zbekcha javob ber.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const rawReply = (interaction.output_text ?? '').trim();
    const reply = rawReply.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    if (!reply) {
      res.status(502).json({ error: 'AI javob bo‘sh qaytdi.' });
      return;
    }

    res.json({ reply });
  } catch (err: unknown) {
    const formatted = formatGeminiError(err, 'Server xatoligi');
    console.error(`Customer reply error (${formatted.status}):`, formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Speech-to-text Uzbek microphone transcription endpoint
app.post('/api/customer/transcribe', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY topilmadi.',
      });
      return;
    }

    const { audioBase64, mimeType = 'audio/webm' } = req.body as {
      audioBase64?: string;
      mimeType?: string;
    };

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Audio ma’lumot yuborilmadi.' });
      return;
    }

    const cleanMime = mimeType.split(';')[0] || 'audio/webm';

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: cleanMime,
        },
        {
          type: 'text',
          text: "Ushbu audiodagi nutqni aniq o'zbek tilida (lotin alifbosida) matnga aylantirib ber. Faqat eshitilgan gapni yoz.",
        },
      ],
      store: false,
    });

    const text = (interaction.output_text ?? '').trim();
    res.json({ text });
  } catch (err: unknown) {
    const formatted = formatGeminiError(err, 'Audio matnga aylantirilmadi');
    console.error(`Transcribe error (${formatted.status}):`, formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Bounded in-memory cache so replaying lines consumes zero extra TTS quota
const TTS_ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'] as const);
type TtsVoice = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
const TTS_CACHE_MAX = 60;
const LITE_TTS_COOLDOWN_MS = 10 * 60 * 1000;
const ttsCache = new Map<string, { audioBase64: string; mimeType: string }>();
let liteTtsCooldownUntil = 0;

function setTtsCache(key: string, val: { audioBase64: string; mimeType: string }) {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  } else if (ttsCache.size >= TTS_CACHE_MAX) {
    const oldest = ttsCache.keys().next().value;
    if (oldest !== undefined) ttsCache.delete(oldest);
  }
  ttsCache.set(key, val);
}

// Text-to-speech Uzbek customer voice endpoint
app.post('/api/customer/tts', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY topilmadi.' });
      return;
    }

    const { text, voice = 'Puck' } = req.body as {
      text?: string;
      voice?: string;
    };

    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'Matn berilmadi.' });
      return;
    }

    const cleanText = text.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().slice(0, 400);
    if (!cleanText) {
      res.status(400).json({ error: 'Matn bo‘sh.' });
      return;
    }

    const safeVoice: TtsVoice = TTS_ALLOWED_VOICES.has(voice as TtsVoice) ? (voice as TtsVoice) : 'Puck';
    const cacheKey = `${safeVoice}:${cleanText}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      // Refresh LRU order
      setTtsCache(cacheKey, cached);
      res.json(cached);
      return;
    }

    const callTts = (model: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts') =>
      audioAi.interactions.create({
        model,
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Natural, warm, conversational Uzbek speaking style',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'uz-UZ',
              voice: safeVoice,
            },
          ],
        },
        store: false,
      });

    let audioOut: { data?: string; mime_type?: string } | undefined;
    if (Date.now() >= liteTtsCooldownUntil) {
      try {
        const interaction = await callTts('gemini-3.8-flash-lite-tts');
        audioOut = interaction.output_audio;
      } catch (primaryErr: unknown) {
        const formattedPrimary = formatGeminiError(primaryErr, 'Ovoz sintezida xatolik');
        if (formattedPrimary.status !== 429) {
          throw primaryErr;
        }
        liteTtsCooldownUntil = Date.now() + LITE_TTS_COOLDOWN_MS;
        const fallbackInteraction = await callTts('gemini-3.8-flash-tts');
        audioOut = fallbackInteraction.output_audio;
      }
    } else {
      const fallbackInteraction = await callTts('gemini-3.8-flash-tts');
      audioOut = fallbackInteraction.output_audio;
    }

    if (!audioOut?.data) {
      res.status(502).json({ error: 'TTS audio qaytmadi.' });
      return;
    }

    const payload = {
      audioBase64: audioOut.data,
      mimeType: audioOut.mime_type || 'audio/wav',
    };
    setTtsCache(cacheKey, payload);
    res.json(payload);
  } catch (err: unknown) {
    const formatted = formatGeminiError(err, 'Ovoz sintezida xatolik');
    console.error(`TTS error (${formatted.status}):`, formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' || (fs.existsSync(distPath) && !process.env.VITE_DEV);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (isProd) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
