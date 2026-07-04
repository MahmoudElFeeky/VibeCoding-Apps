# ChatGPT Clone (Day 2)

A clean, responsive ChatGPT clone powered by Hugging Face Serverless Inference APIs (or OpenAI/OpenRouter), built with **Flask (Python)** and **Vanilla CSS/JS**.

## Features
- **SSE Streaming:** Real-time generation chunk-by-chunk.
- **Deep Reasoning (o1-style):** Renders collapsible `<think>` blocks with a timer when using reasoning models.
- **Chat History:** Persistent list of conversations stored locally.
- **Markdown & Code Sandbox:** Supports syntax highlighting and click-to-copy buttons.

---

## How to Run

1. **Install requirements:**
   ```bash
   pip install -r requirements.txt
   ```
2. **Add your API Key:**
   Create a `.env` file in this directory and write:
   ```env
   HF_TOKEN=hf_your_token_here
   ```
   *(Or click **Settings & API Keys** in the web interface to configure tokens directly).*
3. **Start the server:**
   ```bash
   python app.py
   ```
4. **Open in browser:**
   Go to **[http://127.0.0.1:5001](http://127.0.0.1:5001)**.

---