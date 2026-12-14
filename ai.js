
import {
  pipeline,
  env
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2";

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;

let generator = null;
let busy = false;

const status = document.getElementById("status");
const sendButton = document.querySelector("footer button");

status.textContent = "AI起動待機中";

async function loadAI() {
  if (generator) return generator;

  status.textContent = "AIモデルを読み込み中...";

  generator = await pipeline(
    "text-generation",
    "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA",
    {
      device: "webgpu",
      dtype: "q4",
      progress_callback: (p) => {
        if (p.status === "progress") {
          status.textContent =
            "ダウンロード中 " +
            Math.round(p.progress || 0) + "%";
        }
      }
    }
  );

  status.textContent = "LOCAL AI ONLINE";
  status.style.color = "#65d98b";

  return generator;
}

window.send = async function () {
  if (busy) return;

  const text = input.value.trim();
  if (!text) return;

  busy = true;
  sendButton.disabled = true;
  input.value = "";

  addMessage("user", text);

  try {
    await loadAI();

    status.textContent = "考え中...";

    const messages = [
      {
        role: "system",
        content:
          "あなたの名前は" + config.name +
          "です。必ず日本語で回答してください。" +
          config.personality
      },
      ...history
        .filter(m =>
          m.role === "user" ||
          m.role === "ai"
        )
        .slice(-6)
        .map(m => ({
          role: m.role === "ai"
            ? "assistant"
            : "user",
          content: m.text.slice(0, 500)
        }))
    ];

    const result = await generator(messages, {
      max_new_tokens: 64,
      do_sample: true,
      temperature: 0.7,
      top_p: 0.9,
      repetition_penalty: 1.1,
      return_full_text: false
    });

    let answer = result[0].generated_text;

    if (Array.isArray(answer)) {
      answer = answer[answer.length - 1].content;
    }

    addMessage("ai", String(answer));
    status.textContent = "LOCAL AI ONLINE";

  } catch (error) {
    status.textContent = "AI起動エラー";

    addMessage(
      "ai",
      "エラーが発生しました。\n" +
      error.message
    );

  } finally {
    busy = false;
    sendButton.disabled = false;
  }
};
