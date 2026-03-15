# GPTasis — веб ИИ-ассистент

Чат-интерфейс на **Yandex GPT** (API Yandex Cloud).

## Установка

```bash
npm install
```

## Настройка

1. Скопируйте `.env.example` в `.env`:
   ```bash
   cp .env.example .env
   ```
2. Укажите в `.env`:
   - **YC_IAM_TOKEN** — IAM-токен (получить: `yc iam create-token` или в консоли Yandex Cloud)
   - или **YC_API_KEY** — API-ключ сервисного аккаунта
   - **YANDEX_MODEL_URI** — URI модели, например `gpt://<folder_id>/yandexgpt-lite/rc`

## Запуск

```bash
npm start
```

Откройте в браузере: **http://localhost:3000** (или порт из вывода в консоли).

Режим разработки (автоперезапуск):

```bash
npm run dev
```

## Стек

- **Backend:** Node.js, Express, Yandex Cloud LLM API
- **Frontend:** HTML, CSS, JavaScript (SSE)
