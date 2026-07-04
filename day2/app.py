import os
import json
import uuid
import requests
from flask import Flask, request, jsonify, Response, render_template

# Load environment variables from .env file if present
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

app = Flask(__name__)

# Path to local storage file
CONVERSATIONS_FILE = os.path.join(os.path.dirname(__file__), 'conversations.json')

def load_conversations():
    """Load conversations from local JSON file."""
    if not os.path.exists(CONVERSATIONS_FILE):
        return {}
    try:
        with open(CONVERSATIONS_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:
        app.logger.error(f"Error loading conversations: {e}")
        return {}

def save_conversations(conversations):
    """Save conversations to local JSON file."""
    try:
        with open(CONVERSATIONS_FILE, 'w', encoding='utf-8') as f:
            json.dump(conversations, f, indent=4, ensure_ascii=False)
    except Exception as e:
        app.logger.error(f"Error saving conversations: {e}")

@app.route('/')
def index():
    """Render the main chat application page."""
    return render_template('index.html')

@app.route('/api/conversations', methods=['GET'])
def get_conversations():
    """Retrieve metadata list of all conversations."""
    conversations = load_conversations()
    # Return sorted by createdAt descending, only metadata (no full message histories) to save bandwidth
    metadata = []
    for cid, chat in conversations.items():
        metadata.append({
            "id": cid,
            "title": chat.get("title", "New Chat"),
            "model": chat.get("model", ""),
            "createdAt": chat.get("createdAt", "")
        })
    metadata.sort(key=lambda x: x["createdAt"], reverse=True)
    return jsonify(metadata)

@app.route('/api/conversations/<conversation_id>', methods=['GET'])
def get_conversation_details(conversation_id):
    """Retrieve full conversation details for a specific ID."""
    conversations = load_conversations()
    chat = conversations.get(conversation_id)
    if not chat:
        return jsonify({"error": "Conversation not found"}), 404
    return jsonify(chat)

@app.route('/api/conversations', methods=['POST'])
def create_or_update_conversation():
    """Create a new conversation or update an existing one's metadata."""
    data = request.json or {}
    conversation_id = data.get("id")
    title = data.get("title")
    model = data.get("model")
    messages = data.get("messages", [])
    created_at = data.get("createdAt")

    conversations = load_conversations()
    
    if not conversation_id:
        conversation_id = str(uuid.uuid4())
        
    chat = conversations.get(conversation_id, {
        "id": conversation_id,
        "title": title or "New Chat",
        "model": model or "",
        "messages": [],
        "createdAt": created_at or ""
    })
    
    if title:
        chat["title"] = title
    if model:
        chat["model"] = model
    if messages:
        chat["messages"] = messages
        
    conversations[conversation_id] = chat
    save_conversations(conversations)
    
    return jsonify(chat)

@app.route('/api/conversations/<conversation_id>', methods=['DELETE'])
def delete_conversation(conversation_id):
    """Delete a conversation by ID."""
    conversations = load_conversations()
    if conversation_id in conversations:
        del conversations[conversation_id]
        save_conversations(conversations)
        return jsonify({"success": True})
    return jsonify({"error": "Conversation not found"}), 404

@app.route('/api/chat', methods=['POST'])
def chat():
    """Proxy endpoint to direct Chat Completion requests to model providers with SSE streaming."""
    data = request.json or {}
    conversation_id = data.get("conversationId")
    messages = data.get("messages", [])
    model = data.get("model", "Qwen/Qwen2.5-7B-Instruct")
    provider = data.get("provider", "huggingface")
    client_api_key = data.get("apiKey")
    system_prompt = data.get("systemPrompt")

    if not conversation_id:
        return jsonify({"error": "Missing conversationId"}), 400
    if not messages:
        return jsonify({"error": "Missing messages"}), 400

    # Determine endpoint, API key, and payload structure based on provider
    endpoint_url = ""
    headers = {"Content-Type": "application/json"}
    
    # 1. Hugging Face Provider
    if provider == "huggingface":
        # Check client-supplied key first, then environment variable
        api_key = client_api_key or os.environ.get("HF_TOKEN") or os.environ.get("HF_API_KEY")
        if not api_key:
            return jsonify({"error": "Hugging Face Token is missing. Provide it in Settings or backend .env file."}), 401
        
        # Hugging Face Serverless Inference OpenAI compatibility endpoint
        endpoint_url = "https://router.huggingface.co/v1/chat/completions"
        headers["Authorization"] = f"Bearer {api_key}"

    # 2. OpenRouter Provider
    elif provider == "openrouter":
        api_key = client_api_key or os.environ.get("OPENROUTER_API_KEY")
        if not api_key:
            return jsonify({"error": "OpenRouter API Key is missing. Provide it in Settings or backend .env file."}), 401
            
        endpoint_url = "https://openrouter.ai/api/v1/chat/completions"
        headers["Authorization"] = f"Bearer {api_key}"
        headers["HTTP-Referer"] = "http://localhost:5000"  # Required by OpenRouter
        headers["X-Title"] = "ChatGPT Clone"
        
    # 3. OpenAI Provider
    elif provider == "openai":
        api_key = client_api_key or os.environ.get("OPENAI_API_KEY")
        if not api_key:
            return jsonify({"error": "OpenAI API Key is missing. Provide it in Settings or backend .env file."}), 401
            
        endpoint_url = "https://api.openai.com/v1/chat/completions"
        headers["Authorization"] = f"Bearer {api_key}"
    
    else:
        return jsonify({"error": f"Unsupported provider: {provider}"}), 400

    # Build prompt with system prompt if provided
    formatted_messages = []
    if system_prompt:
        formatted_messages.append({"role": "system", "content": system_prompt})
    formatted_messages.extend(messages)

    # Save user message to server's conversation store immediately
    conversations = load_conversations()
    if conversation_id not in conversations:
        # Create a basic container if not exists
        conversations[conversation_id] = {
            "id": conversation_id,
            "title": messages[0]["content"][:30] + ("..." if len(messages[0]["content"]) > 30 else ""),
            "model": model,
            "messages": [],
            "createdAt": request.json.get("createdAt", "")
        }
    conversations[conversation_id]["messages"] = messages
    save_conversations(conversations)

    payload = {
        "model": model,
        "messages": formatted_messages,
        "stream": True,
        # Set some reasonable defaults
        "max_tokens": 4096,
        "temperature": 0.7
    }

    def generate():
        accumulated_content = []
        try:
            # Send streaming POST request to target API
            response = requests.post(endpoint_url, headers=headers, json=payload, stream=True, timeout=60)
            
            if response.status_code != 200:
                # Attempt to extract error message safely
                try:
                    err_json = response.json()
                    err_data = err_json.get("error")
                    if isinstance(err_data, dict):
                        err_msg = err_data.get("message", response.text)
                    else:
                        err_msg = str(err_data) if err_data else response.text
                except Exception:
                    err_msg = response.text or f"HTTP {response.status_code}"
                
                yield f"data: {json.dumps({'error': f'API Error ({response.status_code}): {err_msg}'})}\n\n"
                return

            for line in response.iter_lines():
                if not line:
                    continue
                
                decoded_line = line.decode('utf-8').strip()
                if decoded_line.startswith("data:"):
                    # Check if stream finished
                    if decoded_line == "data: [DONE]":
                        yield "data: [DONE]\n\n"
                        break
                    
                    # Pass the SSE data chunk directly to frontend
                    yield f"{decoded_line}\n\n"
                    
                    # Accumulate text for saving history
                    try:
                        content_json = json.loads(decoded_line[5:].strip())
                        choices = content_json.get("choices", [])
                        if choices:
                            delta = choices[0].get("delta", {})
                            content_chunk = delta.get("content")
                            if content_chunk:
                                accumulated_content.append(content_chunk)
                    except Exception:
                        pass
                else:
                    # Some APIs return raw JSON in case of mid-stream errors
                    try:
                        err_json = json.loads(decoded_line)
                        if "error" in err_json:
                            err_msg = err_json.get("error", {}).get("message", "Unknown API error")
                            yield f"data: {json.dumps({'error': err_msg})}\n\n"
                            return
                    except Exception:
                        pass

        except requests.exceptions.RequestException as e:
            app.logger.error(f"Request error connecting to API: {e}")
            yield f"data: {json.dumps({'error': f'Network error: {str(e)}'})}\n\n"
            return
        except Exception as e:
            app.logger.error(f"General error in stream generator: {e}")
            yield f"data: {json.dumps({'error': f'Internal server error: {str(e)}'})}\n\n"
            return
        finally:
            # Once stream is complete or interrupted, save the assistant's message to conversation history
            if accumulated_content:
                assistant_response = "".join(accumulated_content)
                conversations = load_conversations()
                if conversation_id in conversations:
                    # Verify we don't duplicate assistant response if client sends updates
                    chat_history = conversations[conversation_id]["messages"]
                    # Add assistant response to history
                    chat_history.append({"role": "assistant", "content": assistant_response})
                    conversations[conversation_id]["messages"] = chat_history
                    
                    # Auto-generate a title if the current title is default and we have messages
                    if conversations[conversation_id].get("title") == "New Chat" and len(chat_history) >= 1:
                        first_user_msg = ""
                        for msg in chat_history:
                            if msg["role"] == "user":
                                first_user_msg = msg["content"]
                                break
                        if first_user_msg:
                            title = first_user_msg[:30] + ("..." if len(first_user_msg) > 30 else "")
                            conversations[conversation_id]["title"] = title
                        
                    save_conversations(conversations)

    return Response(generate(), mimetype='text/event-stream')

if __name__ == '__main__':
    # Run the server on port 5001
    app.run(host='127.0.0.1', port=5001, debug=True)
