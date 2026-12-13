"use client";

import { useState } from "react";

const POSITIONS = ["Web前端工程师", "Python数据工程师"];

async function requestInterviewer(position, messages) {
  let response;

  try {
    response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ position, messages }),
    });
  } catch (error) {
    throw new Error("网络错误，请确认服务已启动后重试。");
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "请求失败，请稍后再试。");
  }

  return { role: "assistant", content: data.reply };
}

export default function Home() {
  const [position, setPosition] = useState(POSITIONS[0]);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handlePositionChange(event) {
    setPosition(event.target.value);
    setMessages([]);
    setInput("");
    setStarted(false);
    setError("");
  }

  async function handleStart() {
    if (loading) {
      return;
    }

    setMessages([]);
    setInput("");
    setStarted(true);
    setError("");
    setLoading(true);

    try {
      const firstMessage = await requestInterviewer(position, []);
      setMessages([firstMessage]);
    } catch (requestError) {
      setStarted(false);
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSend() {
    const content = input.trim();

    if (!content || !started || loading) {
      return;
    }

    const nextMessages = [...messages, { role: "user", content }];

    setMessages(nextMessages);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const aiMessage = await requestInterviewer(position, nextMessages);
      setMessages([...nextMessages, aiMessage]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="interview-page">
      <header className="topbar">
        <h1>AI 模拟面试与能力提升平台</h1>

        <div className="controls">
          <label htmlFor="position">面试岗位</label>
          <select
            id="position"
            value={position}
            onChange={handlePositionChange}
            disabled={loading}
          >
            {POSITIONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <button className="start-button" onClick={handleStart} disabled={loading}>
            {loading ? "请稍候..." : started ? "重新开始面试" : "开始面试"}
          </button>
        </div>
      </header>

      <div className="chat-layout">
        <section className="messages" aria-label="面试对话记录" aria-live="polite">
          {messages.length === 0 && !loading && (
            <p className="empty">请选择面试岗位，然后点击“开始面试”。</p>
          )}

          {messages.map((message, index) => (
            <div key={index} className={`message ${message.role}`}>
              <strong>{message.role === "assistant" ? "AI 面试官" : "我"}</strong>
              <p>{message.content}</p>
            </div>
          ))}

          {loading && (
            <div className="message assistant">
              <strong>AI 面试官</strong>
              <p>正在思考...</p>
            </div>
          )}
        </section>

        <section className="composer" aria-label="回答区域">
          <h2>你的回答</h2>
          <textarea
            className="input"
            rows={12}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            disabled={!started}
            placeholder={started ? "请输入你的回答..." : "请先开始面试"}
          />
          <button
            className="send-button"
            onClick={handleSend}
            disabled={!started || loading || !input.trim()}
          >
            {loading ? "AI 思考中..." : "发送回答"}
          </button>
          {error && <p className="error">{error}</p>}
        </section>
      </div>
    </main>
  );
}
