const form = document.getElementById("form");
const input = document.getElementById("input");
const submitBtn = document.getElementById("submitBtn");
const messagesEl = document.getElementById("messages");

if (window.location.protocol === "file:") {
  const empty = document.querySelector(".empty-state");
  if (empty) {
    empty.classList.remove("hidden");
    empty.classList.add("file-notice");
    const icon = empty.querySelector(".empty-icon");
    const title = empty.querySelector(".empty-title");
    const desc = empty.querySelector(".empty-desc");
    if (icon) icon.innerHTML = "<span style='font-size:2.5rem'>⚠️</span>";
    if (title) title.textContent = "Откройте через сервер";
    if (desc) desc.innerHTML = "Выполните <strong>npm start</strong>, затем в браузере откройте <strong>http://localhost:3000</strong>. Не открывайте index.html как файл.";
  }
  form.querySelector('button[type="submit"]').disabled = true;
  input.disabled = true;
  input.placeholder = "Запустите сервер";
}

let messages = [];

function addMessage(role, content, isLoading = false) {
  const empty = document.querySelector(".empty-state");
  if (empty) empty.classList.add("hidden");

  const div = document.createElement("div");
  div.className = `msg ${role}${isLoading ? " loading" : ""}`;
  div.innerHTML = `
    <div class="role">${role === "user" ? "Вы" : "Ассистент"}</div>
    <div class="content">${escapeHtml(content)}</div>
  `;
  messagesEl.appendChild(div);
  scrollToBottom();
  return div;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function updateMessage(el, content, stopLoading = false) {
  const contentEl = el.querySelector(".content");
  contentEl.textContent = content;
  if (stopLoading) el.classList.remove("loading");
  scrollToBottom();
}

function scrollToBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function setLoading(loading) {
  submitBtn.disabled = loading;
  input.disabled = loading;
}

function showError(message) {
  const err = document.createElement("div");
  err.className = "error";
  err.textContent = message;
  messagesEl.appendChild(err);
  scrollToBottom();
  setTimeout(() => err.remove(), 5000);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;

  input.value = "";
  input.style.height = "auto";

  messages.push({ role: "user", content: text });
  addMessage("user", text);

  const assistantBlock = addMessage("assistant", "", true);
  setLoading(true);

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || `Ошибка ${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let full = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split("\n");
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const data = line.slice(6);
          if (data === "[DONE]") continue;
          try {
            const parsed = JSON.parse(data);
            if (parsed.content) {
              full += parsed.content;
              updateMessage(assistantBlock, full);
            }
          } catch (_) {}
        }
      }
    }

    updateMessage(assistantBlock, full, true);
    messages.push({ role: "assistant", content: full });
  } catch (err) {
    assistantBlock.remove();
    showError(err.message);
    messages.pop();
  } finally {
    setLoading(false);
  }
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 160) + "px";
});

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    form.requestSubmit();
  }
});
