import "dotenv/config";
import express from "express";
import cors from "cors";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();

const YANDEX_LLM_URL = "https://llm.api.cloud.yandex.net/foundationModels/v1/completion";

function getAuth() {
  const apiKey = process.env.YC_API_KEY?.trim();
  const iam = process.env.YC_IAM_TOKEN?.trim();
  if (apiKey) return { type: "Api-Key", value: apiKey };
  if (iam) return { type: "Bearer", value: iam };
  return null;
}

function getModelUri() {
  return process.env.YANDEX_MODEL_URI?.trim() || "gpt://b1gaue235t235bb9gngg/yandexgpt-lite/rc";
}

app.use(cors());
app.use(express.json());
app.use(express.static(join(__dirname, "public")));

app.post("/api/chat", async (req, res) => {
  const { messages } = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "Требуется массив messages" });
  }

  const auth = getAuth();
  if (!auth) {
    return res.status(500).json({
      error: "YC_API_KEY или YC_IAM_TOKEN не задан. Добавьте в .env",
    });
  }

  const yandexMessages = messages.map((m) => ({
    role: m.role === "assistant" ? "assistant" : "user",
    text: typeof m.content === "string" ? m.content : "",
  }));

  const body = {
    modelUri: getModelUri(),
    completionOptions: {
      stream: false,
      temperature: parseFloat(process.env.YANDEX_TEMPERATURE || "0.6"),
      maxTokens: parseInt(process.env.YANDEX_MAX_TOKENS || "2000", 10),
    },
    messages: yandexMessages,
  };

  try {
    const response = await fetch(YANDEX_LLM_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `${auth.type} ${auth.value}`,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errMsg =
        data.error?.message || data.message || data.error || `HTTP ${response.status}`;
      const code = data.error?.code || data.code;
      const message =
        code === "UNAUTHENTICATED" || response.status === 401
          ? "Неверный API-ключ или IAM-токен. Проверьте YC_API_KEY или YC_IAM_TOKEN в .env"
          : response.status === 403
            ? "Доступ запрещён. Проверьте права сервисного аккаунта (ai.languageModels.user)."
            : errMsg;
      return res.status(response.status).json({ error: message });
    }

    const text =
      data.result?.alternatives?.[0]?.message?.text ??
      data.alternatives?.[0]?.message?.text ??
      "";

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    console.error("Yandex GPT error:", err);
    res.status(500).json({
      error: err.message || "Ошибка при обращении к Yandex GPT",
    });
  }
});

const basePort = Number(process.env.PORT) || 3000;
const maxPort = basePort + 10;

function tryListen(p) {
  const server = app.listen(p, () => {
    console.log(`Сервер: http://localhost:${server.address().port}`);
    if (!getAuth()) {
      console.warn("Предупреждение: YC_API_KEY или YC_IAM_TOKEN не задан. Добавьте в .env");
    }
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE" && p < maxPort) {
      server.close(() => tryListen(p + 1));
    } else if (err.code === "EADDRINUSE") {
      console.error(`Порты ${basePort}-${maxPort} заняты. Завершите процесс: kill $(lsof -i :${basePort} -t)`);
      process.exit(1);
    } else {
      console.error(err);
      process.exit(1);
    }
  });
}

tryListen(basePort);
