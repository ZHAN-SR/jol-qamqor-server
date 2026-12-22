import express from "express";
import cors from "cors";

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Проверка статуса сервера (для индикатора в шапке)
app.get("/health", (req, res) => {
  res.json({
    ok: true,
    hasKey: Boolean(GEMINI_API_KEY),
    model: GEMINI_MODEL
  });
});

// Основной эндпоинт чата
app.post("/api/chat", async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: "На сервере не задан GEMINI_API_KEY" });
    }

    const { system, messages } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Поле messages должно быть непустым массивом" });
    }

    // Преобразуем формат чата в формат Gemini API
    const contents = messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.content || "") }]
    }));

    const payload = { contents };
    if (system) {
      payload.systemInstruction = {
        parts: [{ text: String(system) }]
      };
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      const msg = data?.error?.message || `Ошибка Gemini API (HTTP ${response.status})`;
      return res.status(response.status).json({ error: msg });
    }

    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || "")
      .join("\n")
      .trim();

    if (!reply) {
      return res.status(502).json({ error: "Пустой ответ от модели ИИ" });
    }

    res.json({ reply, model: GEMINI_MODEL });
  } catch (err) {
    res.status(500).json({ error: err?.message || "Внутренняя ошибка сервера" });
  }
});

app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});