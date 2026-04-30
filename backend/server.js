import cors from "cors";
import dotenv from "dotenv";
import express from "express";

dotenv.config({ path: new URL("./.env", import.meta.url) });

const app = express();
const port = process.env.PORT || 3000;
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const geminiApiKey = process.env.GEMINI_API_KEY;
const geminiModel = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const geminiFallbackModel = process.env.GEMINI_FALLBACK_MODEL || "gemini-2.5-flash-lite";

app.use(
  cors({
    origin: clientOrigin,
  })
);
app.use(express.json());

if (!geminiApiKey) {
  console.warn("GEMINI_API_KEY is missing. Chat endpoint will return an error until it is configured.");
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

  const geminiResponse = await fetch(geminiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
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
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "election-assistant-api" });
});

app.post("/api/chat", async (req, res) => {
  const { message } = req.body ?? {};

  if (!message || typeof message !== "string") {
    return res.status(400).json({ error: "A valid message is required." });
  }

  if (!geminiApiKey) {
    return res.status(500).json({
      error: "Gemini API key is not configured on the backend yet.",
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
          const reply =
            geminiData?.candidates?.[0]?.content?.parts
              ?.map((part) => part?.text)
              .filter(Boolean)
              .join("\n") || "No reply received from Gemini.";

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
      error?.message ||
      "The AI assistant could not process the request right now.";

    return res.status(500).json({
      error: providerMessage,
    });
  }
});

app.listen(port, () => {
  console.log(`Election assistant backend running on http://localhost:${port}`);
});
