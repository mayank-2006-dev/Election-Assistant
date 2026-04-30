import cors from "cors";
import dotenv from "dotenv";
import express from "express";

const envPaths = [
  new URL("./.env", import.meta.url),
  new URL("../.env", import.meta.url),
];

for (const path of envPaths) {
  dotenv.config({ path, override: false });
}

function readEnv(name, fallback = "") {
  const value = process.env[name];

  if (typeof value !== "string") {
    return fallback;
  }

  const trimmed = value.trim();
  return trimmed || fallback;
}

function isPlaceholderApiKey(value) {
  if (!value) {
    return true;
  }

  return ["api_key", "your_api_key_here", "replace_me"].includes(
    value.toLowerCase()
  );
}

const app = express();
const port = Number(readEnv("PORT", "3000"));
const clientOrigin = readEnv("CLIENT_ORIGIN", "http://localhost:5173");
const geminiApiKey = readEnv("GEMINI_API_KEY");
const hasValidGeminiApiKey = !isPlaceholderApiKey(geminiApiKey);
const geminiModel = readEnv("GEMINI_MODEL", "gemini-2.5-flash");
const geminiFallbackModel = readEnv("GEMINI_FALLBACK_MODEL", "gemini-2.5-flash-lite");
const allowedOrigins = clientOrigin
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin) {
    return true;
  }

  const normalizedOrigin = origin.replace(/\/$/, "");

  if (allowedOrigins.includes(normalizedOrigin)) {
    return true;
  }

  if (/^https:\/\/.*\.vercel\.app$/i.test(normalizedOrigin)) {
    return true;
  }

  if (/^http:\/\/localhost:\d+$/i.test(normalizedOrigin)) {
    return true;
  }

  return false;
}

const corsOptions = {
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`CORS origin not allowed: ${origin}`));
  },
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(express.json());

if (!hasValidGeminiApiKey) {
  console.warn(
    "GEMINI_API_KEY is missing or still using a placeholder value. Chat endpoint will return an error until it is configured."
  );
}

const systemPrompt = `
You are an AI Election Assistant for a hackathon demo.
Your job is to explain election concepts in a clear, neutral, and easy-to-follow style.
Keep answers concise, practical, and beginner-friendly.
If a rule depends on country, state, or election type, say that official local election sources should be verified.
Do not persuade users how to vote or express political preference.
Return answers in a clear, readable format:
- For "how", "steps", or "process" questions, use 3 to 5 numbered steps.
- For normal questions, use 3 to 5 short bullet points.
- Keep each point to one short sentence.
- Only add an "Official check:" line if the answer depends on location, law, deadline, or election type.
- Do not write long paragraphs.
- Do not add filler introductions or conclusions.
`;

function formatReply(reply) {
  const cleaned = reply.replace(/\r/g, "").trim();

  if (!cleaned) {
    return "No reply received from Gemini.";
  }

  const normalized = cleaned.replace(/[ \t]+/g, " ").replace(/\n+/g, "\n").trim();
  const lines = normalized
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const formattedLines = lines.filter((line) => /^(\d+\.\s|[-*]\s|Official check:)/i.test(line));
  if (formattedLines.length > 0) {
    return formattedLines.slice(0, 6).join("\n");
  }

  const sentences = normalized
    .replace(/^[-*]\s*/gm, "")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const shortSentences = sentences.slice(0, 4);

  if (shortSentences.length === 0) {
    return `- ${normalized}`;
  }

  return shortSentences.map((sentence) => `- ${sentence}`).join("\n");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGemini(model, message) {
  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const geminiResponse = await fetch(geminiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        generationConfig: {
          temperature: 0.3,
          topP: 0.8,
          maxOutputTokens: 160,
        },
        contents: [
          {
            parts: [
              {
                text: `${systemPrompt}\n\nUser question: ${message}\n\nRemember: respond with short bullets or short numbered steps only.`,
              },
            ],
          },
        ],
      }),
    });

    const geminiData = await geminiResponse.json();

    return { geminiResponse, geminiData };
  } finally {
    clearTimeout(timeoutId);
  }
}

function extractReply(geminiData) {
  const texts =
    geminiData?.candidates?.[0]?.content?.parts
      ?.map((part) => (typeof part?.text === "string" ? part.text.trim() : ""))
      .filter(Boolean) || [];

  if (texts.length > 0) {
    return texts.join("\n");
  }

  const finishReason = geminiData?.candidates?.[0]?.finishReason;
  if (finishReason && finishReason !== "STOP") {
    return `Gemini returned no usable text. Finish reason: ${finishReason}.`;
  }

  return "";
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "election-assistant-api",
    aiConfigured: hasValidGeminiApiKey,
    model: geminiModel,
  });
});

app.post("/api/chat", async (req, res) => {
  const { message } = req.body ?? {};

  if (!message || typeof message !== "string") {
    return res.status(400).json({ error: "A valid message is required." });
  }

  if (!hasValidGeminiApiKey) {
    return res.status(500).json({
      error: "Gemini API key is not configured on the backend yet. Set GEMINI_API_KEY in backend/.env or the repo root .env.",
    });
  }

  try {
    const modelsToTry = [geminiModel, geminiFallbackModel].filter(
      (model, index, models) => model && models.indexOf(model) === index
    );

    let lastErrorStatus = 500;
    let lastErrorMessage = "The AI assistant could not process the request right now.";

    for (const model of modelsToTry) {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const { geminiResponse, geminiData } = await callGemini(model, message);

        if (geminiResponse.ok) {
          const reply = extractReply(geminiData);

          if (!reply) {
            lastErrorStatus = 502;
            lastErrorMessage =
              geminiData?.promptFeedback?.blockReason
                ? `Gemini blocked the response: ${geminiData.promptFeedback.blockReason}.`
                : "Gemini returned an empty response.";
            break;
          }

          return res.json({ reply: formatReply(reply), model });
        }

        lastErrorStatus = geminiResponse.status;
        lastErrorMessage =
          geminiData?.error?.message ||
          `Gemini request failed with status ${geminiResponse.status}.`;

        const shouldRetry =
          geminiResponse.status === 429 || geminiResponse.status === 503;

        if (!shouldRetry) {
          break;
        }

        if (attempt < 2) {
          await sleep(800 * (attempt + 1));
        }
      }
    }

    return res.status(lastErrorStatus).json({
      error: lastErrorMessage,
    });
  } catch (error) {
    console.error("Gemini request failed:", error);
    const providerMessage =
      error?.name === "AbortError"
        ? "Gemini request timed out. Please try again."
        : error?.message || "The AI assistant could not process the request right now.";

    return res.status(500).json({
      error: providerMessage,
    });
  }
});

app.listen(port, () => {
  console.log(`Election assistant backend running on http://localhost:${port}`);
});
