// Global state
let conversations = [];
let activeChatId = null;
let currentMessages = [];
let isGenerating = false;
let abortController = null;
let thinkingStartTime = null;
let thinkingTimerInterval = null;

// Settings state (loaded from LocalStorage or defaults)
const settings = {
    hfToken: localStorage.getItem('hf_token') || '',
    openrouterKey: localStorage.getItem('openrouter_key') || '',
    openaiKey: localStorage.getItem('openai_key') || '',
    systemPrompt: localStorage.getItem('system_prompt') || 'You are ChatGPT, a helpful, respectful, and honest assistant. Answer as concisely and accurately as possible.',
    customModelId: localStorage.getItem('custom_model_id') || '',
    customModelLabel: localStorage.getItem('custom_model_label') || ''
};

// Current active model
let currentModel = {
    id: 'Qwen/Qwen2.5-7B-Instruct',
    provider: 'huggingface',
    label: 'Qwen 2.5 7B Instruct'
};

// DOM Elements
const btnNewChat = document.getElementById('btn-new-chat');
const btnMobileNewChat = document.getElementById('mobile-new-chat');
const sidebar = document.getElementById('sidebar');
const mobileSidebarToggle = document.getElementById('mobile-sidebar-toggle');
const sidebarClose = document.getElementById('sidebar-close');
const sidebarOverlay = document.getElementById('sidebar-overlay');
const chatHistoryList = document.getElementById('chat-history-list');
const modelSelectorBtn = document.getElementById('model-selector-btn');
const currentModelDisplay = document.getElementById('current-model-display');
const modelDropdown = document.getElementById('model-dropdown');
const messagesContainer = document.getElementById('messages-container');
const messagesWrapper = document.getElementById('messages-wrapper');
const welcomeScreen = document.getElementById('welcome-screen');
const chatInput = document.getElementById('chat-input');
const btnSend = document.getElementById('btn-send');
const btnStopGeneration = document.getElementById('btn-stop-generation');
const btnSettings = document.getElementById('btn-settings');
const settingsModal = document.getElementById('settings-modal');
const btnCloseSettings = document.getElementById('btn-close-settings');
const btnSaveSettings = document.getElementById('btn-save-settings');
const btnResetSettings = document.getElementById('btn-reset-settings');
const modalTabs = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');
const scrollAnchor = document.getElementById('scroll-anchor');

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
    initSettingsForm();
    loadConversationsList();
    setupEventListeners();
    setupTextareaAutoResize();
    
    // Configure Marked.js options
    marked.setOptions({
        breaks: true,
        gfm: true
    });
});

// Configure Settings Modal Inputs
function initSettingsForm() {
    document.getElementById('input-hf-token').value = settings.hfToken;
    document.getElementById('input-openrouter-key').value = settings.openrouterKey;
    document.getElementById('input-openai-key').value = settings.openaiKey;
    document.getElementById('input-system-prompt').value = settings.systemPrompt;
    document.getElementById('input-custom-model-id').value = settings.customModelId;
    document.getElementById('input-custom-model-label').value = settings.customModelLabel;
}

// Setup all UI event listeners
function setupEventListeners() {
    // New Chat Action
    btnNewChat.addEventListener('click', startNewChat);
    btnMobileNewChat.addEventListener('click', startNewChat);

    // Sidebar Toggling for Mobile
    mobileSidebarToggle.addEventListener('click', () => {
        sidebar.classList.add('show');
    });
    sidebarClose.addEventListener('click', () => {
        sidebar.classList.remove('show');
    });
    sidebarOverlay.addEventListener('click', () => {
        sidebar.classList.remove('show');
    });

    // Model Selector Dropdown Toggling
    modelSelectorBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        modelDropdown.classList.toggle('show');
    });
    document.addEventListener('click', () => {
        modelDropdown.classList.remove('show');
    });

    // Model selection items
    modelDropdown.querySelectorAll('.dropdown-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.stopPropagation();
            modelDropdown.querySelectorAll('.dropdown-item').forEach(el => el.classList.remove('active'));
            
            if (item.dataset.custom === "true") {
                // Custom model mode
                if (!settings.customModelId) {
                    alert('Please configure a custom model ID in Settings first.');
                    openSettingsModal('custom-model');
                    modelDropdown.classList.remove('show');
                    return;
                }
                currentModel = {
                    id: settings.customModelId,
                    provider: 'huggingface',
                    label: settings.customModelLabel || settings.customModelId
                };
                item.classList.add('active');
            } else {
                currentModel = {
                    id: item.dataset.model,
                    provider: item.dataset.provider,
                    label: item.dataset.label
                };
                item.classList.add('active');
            }
            
            // Update display
            currentModelDisplay.innerHTML = `<i class="fa-solid fa-robot"></i> ${currentModel.label}`;
            modelDropdown.classList.remove('show');
            
            // Check if key is available for selected provider, warn if not
            verifyProviderKey(currentModel.provider);
        });
    });

    // Settings Modal
    btnSettings.addEventListener('click', () => openSettingsModal());
    btnCloseSettings.addEventListener('click', closeSettingsModal);
    
    // Tab switching inside settings
    modalTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            modalTabs.forEach(t => t.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            tab.classList.add('active');
            document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
        });
    });

    // Save Settings
    btnSaveSettings.addEventListener('click', saveSettings);
    // Reset Settings
    btnResetSettings.addEventListener('click', resetSettingsToDefaults);

    // Password fields show/hide toggles
    document.querySelectorAll('.toggle-password').forEach(btn => {
        btn.addEventListener('click', () => {
            const input = btn.previousElementSibling;
            if (input.type === 'password') {
                input.type = 'text';
                btn.innerHTML = '<i class="fa-solid fa-eye-slash"></i>';
            } else {
                input.type = 'password';
                btn.innerHTML = '<i class="fa-solid fa-eye"></i>';
            }
        });
    });

    // Chat sending controls
    btnSend.addEventListener('click', handleSendMessage);
    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    });

    // Stop generation
    btnStopGeneration.addEventListener('click', stopGenerating);
}

// Check if selected provider has API key set, prompt user if empty
function verifyProviderKey(provider) {
    if (provider === 'huggingface' && !settings.hfToken) {
        showKeyWarning('Hugging Face Access Token', 'api-keys');
    } else if (provider === 'openrouter' && !settings.openrouterKey) {
        showKeyWarning('OpenRouter API Key', 'api-keys');
    } else if (provider === 'openai' && !settings.openaiKey) {
        showKeyWarning('OpenAI API Key', 'api-keys');
    }
}

function showKeyWarning(name, tabId) {
    console.warn(`${name} is missing.`);
}

// Auto-resizing input box
function setupTextareaAutoResize() {
    chatInput.addEventListener('input', () => {
        chatInput.style.height = 'auto';
        chatInput.style.height = (chatInput.scrollHeight) + 'px';
    });
}

function setInputText(text) {
    chatInput.value = text;
    chatInput.dispatchEvent(new Event('input'));
    chatInput.focus();
}

// Modal Toggle Functions
function openSettingsModal(targetTab = 'api-keys') {
    settingsModal.classList.add('show');
    
    // Select specific tab if requested
    modalTabs.forEach(t => t.classList.remove('active'));
    tabContents.forEach(c => c.classList.remove('active'));
    
    const activeTab = Array.from(modalTabs).find(t => t.dataset.tab === targetTab) || modalTabs[0];
    activeTab.classList.add('active');
    document.getElementById(`tab-${activeTab.dataset.tab}`).classList.add('active');
}

// Close modal
function closeSettingsModal() {
    settingsModal.classList.remove('show');
}

function saveSettings() {
    const hfToken = document.getElementById('input-hf-token').value.trim();
    const openrouterKey = document.getElementById('input-openrouter-key').value.trim();
    const openaiKey = document.getElementById('input-openai-key').value.trim();
    const systemPrompt = document.getElementById('input-system-prompt').value.trim();
    const customModelId = document.getElementById('input-custom-model-id').value.trim();
    const customModelLabel = document.getElementById('input-custom-model-label').value.trim();

    // Update state
    settings.hfToken = hfToken;
    settings.openrouterKey = openrouterKey;
    settings.openaiKey = openaiKey;
    settings.systemPrompt = systemPrompt;
    settings.customModelId = customModelId;
    settings.customModelLabel = customModelLabel;

    // Save to LocalStorage
    localStorage.setItem('hf_token', hfToken);
    localStorage.setItem('openrouter_key', openrouterKey);
    localStorage.setItem('openai_key', openaiKey);
    localStorage.setItem('system_prompt', systemPrompt);
    localStorage.setItem('custom_model_id', customModelId);
    localStorage.setItem('custom_model_label', customModelLabel);

    closeSettingsModal();
}

function resetSettingsToDefaults() {
    if (confirm('Are you sure you want to reset all configurations to defaults?')) {
        localStorage.clear();
        settings.hfToken = '';
        settings.openrouterKey = '';
        settings.openaiKey = '';
        settings.systemPrompt = 'You are ChatGPT, a helpful, respectful, and honest assistant. Answer as concisely and accurately as possible.';
        settings.customModelId = '';
        settings.customModelLabel = '';
        
        initSettingsForm();
        closeSettingsModal();
    }
}

// Load List of Conversations from Backend API
async function loadConversationsList() {
    try {
        const response = await fetch('/api/conversations');
        if (!response.ok) throw new Error('Failed to load conversations list.');
        conversations = await response.ok ? await response.json() : [];
        renderChatHistory();
    } catch (e) {
        console.error('Error fetching chats:', e);
        chatHistoryList.innerHTML = `<div class="sidebar-loading text-danger"><i class="fa-solid fa-triangle-exclamation"></i> Error loading history</div>`;
    }
}

// Categorize and Render Conversations in Sidebar
function renderChatHistory() {
    if (conversations.length === 0) {
        chatHistoryList.innerHTML = `<div class="sidebar-loading"><i class="fa-regular fa-comment"></i> No active conversations</div>`;
        return;
    }

    chatHistoryList.innerHTML = '';
    
    // Group conversations by time period
    const groups = {
        "Today": [],
        "Yesterday": [],
        "Previous 7 Days": [],
        "Older": []
    };

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    conversations.forEach(chat => {
        if (!chat.createdAt) {
            groups["Older"].push(chat);
            return;
        }
        
        const chatDate = new Date(chat.createdAt);
        const chatDay = new Date(chatDate.getFullYear(), chatDate.getMonth(), chatDate.getDate());

        if (chatDay.getTime() === today.getTime()) {
            groups["Today"].push(chat);
        } else if (chatDay.getTime() === yesterday.getTime()) {
            groups["Yesterday"].push(chat);
        } else if (chatDay.getTime() >= sevenDaysAgo.getTime()) {
            groups["Previous 7 Days"].push(chat);
        } else {
            groups["Older"].push(chat);
        }
    });

    // Render each group
    for (const [groupName, chats] of Object.entries(groups)) {
        if (chats.length === 0) continue;

        const groupDiv = document.createElement('div');
        groupDiv.className = 'history-group';
        
        const groupTitle = document.createElement('div');
        groupTitle.className = 'history-group-title';
        groupTitle.textContent = groupName;
        groupDiv.appendChild(groupTitle);

        chats.forEach(chat => {
            const chatLink = document.createElement('a');
            chatLink.className = `history-item ${chat.id === activeChatId ? 'active' : ''}`;
            chatLink.href = `#${chat.id}`;
            chatLink.dataset.id = chat.id;
            
            chatLink.innerHTML = `
                <div class="history-item-left">
                    <i class="fa-regular fa-message"></i>
                    <span class="history-item-title">${escapeHtml(chat.title)}</span>
                </div>
                <div class="history-item-actions">
                    <button class="action-icon delete-btn" title="Delete conversation">
                        <i class="fa-regular fa-trash-can"></i>
                    </button>
                </div>
            `;

            // Action: select chat
            chatLink.addEventListener('click', (e) => {
                if (e.target.closest('.delete-btn')) {
                    e.preventDefault();
                    e.stopPropagation();
                    handleDeleteChat(chat.id);
                    return;
                }
                e.preventDefault();
                activeChatId = chat.id;
                loadActiveChat();
                // Close sidebar on mobile
                sidebar.classList.remove('show');
            });

            groupDiv.appendChild(chatLink);
        });

        chatHistoryList.appendChild(groupDiv);
    }
}

// Load Details of Selected Active Chat
async function loadActiveChat() {
    if (!activeChatId) {
        startNewChat();
        return;
    }

    try {
        const response = await fetch(`/api/conversations/${activeChatId}`);
        if (!response.ok) throw new Error('Conversation not found');
        const chat = await response.json();
        
        currentMessages = chat.messages || [];
        renderMessages();
        
        // Hide welcome screen
        welcomeScreen.style.display = 'none';
        
        // Match UI model
        if (chat.model) {
            const matchedItem = Array.from(modelDropdown.querySelectorAll('.dropdown-item'))
                .find(item => item.dataset.model === chat.model);
            if (matchedItem) {
                modelDropdown.querySelectorAll('.dropdown-item').forEach(el => el.classList.remove('active'));
                matchedItem.classList.add('active');
                currentModel = {
                    id: matchedItem.dataset.model,
                    provider: matchedItem.dataset.provider,
                    label: matchedItem.dataset.label
                };
                currentModelDisplay.innerHTML = `<i class="fa-solid fa-robot"></i> ${currentModel.label}`;
            }
        }

        // Highlight selected chat in history
        document.querySelectorAll('.history-item').forEach(item => {
            if (item.dataset.id === activeChatId) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });
        
        scrollChatToBottom();
    } catch (e) {
        console.error('Error loading chat:', e);
        startNewChat();
    }
}

// Start a New Empty Chat
function startNewChat() {
    activeChatId = null;
    currentMessages = [];
    messagesWrapper.innerHTML = '';
    welcomeScreen.style.display = 'block';
    chatInput.value = '';
    chatInput.style.height = 'auto';
    
    // Highlight none in sidebar
    document.querySelectorAll('.history-item').forEach(item => item.classList.remove('active'));
    
    // Focus input
    chatInput.focus();
}

// Delete Chat via API
async function handleDeleteChat(id) {
    if (!confirm('Are you sure you want to delete this conversation?')) return;
    
    try {
        const response = await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
        if (!response.ok) throw new Error('Delete failed');
        
        conversations = conversations.filter(c => c.id !== id);
        renderChatHistory();
        
        if (id === activeChatId) {
            startNewChat();
        }
    } catch (e) {
        alert('Could not delete conversation.');
    }
}

// Send Message Handler
async function handleSendMessage() {
    const text = chatInput.value.trim();
    if (!text || isGenerating) return;

    // Save text and reset input
    chatInput.value = '';
    chatInput.style.height = 'auto';

    // 1. If we are on welcome screen / new chat, initialize UUID on client
    let isNewChat = false;
    if (!activeChatId) {
        activeChatId = uuidv4();
        isNewChat = true;
        welcomeScreen.style.display = 'none';
    }

    // 2. Append User Message to UI & history
    const userMessage = { role: 'user', content: text };
    currentMessages.push(userMessage);
    appendMessageRow(userMessage);
    scrollChatToBottom();

    // 3. Set Generating state
    isGenerating = true;
    btnSend.style.display = 'none';
    btnStopGeneration.style.display = 'flex';
    
    // Place placeholder row for Assistant streaming
    const assistantRow = document.createElement('div');
    assistantRow.className = 'message-row assistant-row';
    assistantRow.innerHTML = `
        <div class="message-content-wrapper">
            <div class="message-avatar">AI</div>
            <div class="message-body" id="streaming-body">
                <div class="sidebar-loading"><i class="fa-solid fa-circle-notch fa-spin"></i> Connecting...</div>
            </div>
        </div>
    `;
    messagesWrapper.appendChild(assistantRow);
    scrollChatToBottom();

    const streamingBody = document.getElementById('streaming-body');
    let accumulatedText = "";
    
    // Initialize abort controller
    abortController = new AbortController();

    // Reset thinking timer vars
    thinkingStartTime = Date.now();
    let secondsElapsed = 0;
    
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                conversationId: activeChatId,
                messages: currentMessages,
                model: currentModel.id,
                provider: currentModel.provider,
                apiKey: settings[currentModel.provider + 'Key'] || settings.hfToken, // Fallback settings mapper
                systemPrompt: settings.systemPrompt,
                createdAt: new Date().toISOString()
            }),
            signal: abortController.signal
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || `Server responded with ${response.status}`);
        }

        // Start SSE Stream Reader
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = "";

        // Remove initial "connecting" spinner
        streamingBody.innerHTML = "";

        while (true) {
            const { value, done } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n\n');
            buffer = lines.pop(); // Hold remaining incomplete chunk in buffer

            for (const line of lines) {
                const cleanLine = line.trim();
                if (!cleanLine) continue;

                if (cleanLine.startsWith('data:')) {
                    const dataStr = cleanLine.substring(5).trim();
                    if (dataStr === '[DONE]') {
                        break;
                    }

                    try {
                        const parsed = jsonTryParse(dataStr);
                        if (parsed) {
                            if (parsed.error) {
                                throw new Error(parsed.error);
                            }
                            const choices = parsed.choices || [];
                            if (choices.length > 0) {
                                const delta = choices[0].delta || {};
                                if (delta.content) {
                                    accumulatedText += delta.content;
                                    renderAssistantMessage(accumulatedText, streamingBody, false);
                                }
                            }
                        }
                    } catch (e) {
                        console.error('Error parsing SSE event:', e);
                        throw e; // Rethrow to let the main handler display this error
                    }
                }
            }
        }

        // Final completion render
        renderAssistantMessage(accumulatedText, streamingBody, true);
        
        // Add final message to array
        currentMessages.push({ role: 'assistant', content: accumulatedText });

        // Refresh conversation history list
        await loadConversationsList();
        
        // Make sure newly created chat is active in UI
        if (isNewChat) {
            // Update URL hash without reload
            window.location.hash = activeChatId;
        }
        
    } catch (err) {
        if (err.name === 'AbortError') {
            console.log('Generation aborted.');
            streamingBody.innerHTML += `<div class="help-text text-muted" style="margin-top: 10px;"><i class="fa-solid fa-ban"></i> Stream stopped.</div>`;
            currentMessages.push({ role: 'assistant', content: accumulatedText + " [Generation Stopped]" });
            await loadConversationsList();
        } else {
            console.error('Streaming error:', err);
            streamingBody.innerHTML = `<span class="text-danger"><i class="fa-solid fa-triangle-exclamation"></i> Error: ${err.message}</span>`;
        }
    } finally {
        isGenerating = false;
        btnSend.style.display = 'flex';
        btnStopGeneration.style.display = 'none';
        
        // Remove stream ID tag so it becomes standard static row
        streamingBody.removeAttribute('id');
        
        // Final layout corrections
        scrollChatToBottom();
    }
}

// Stop generating active stream
function stopGenerating() {
    if (abortController) {
        abortController.abort();
    }
}

// Parse and render assistant message (handling reasoning blocks <think>)
function renderAssistantMessage(rawText, containerElement, isCompleted) {
    const thinkStart = rawText.indexOf('<think>');
    const thinkEnd = rawText.indexOf('</think>');
    
    let html = "";
    
    if (thinkStart !== -1) {
        const beforeThink = rawText.substring(0, thinkStart);
        
        if (beforeThink) {
            html += `<div class="pre-thought-content">${marked.parse(beforeThink)}</div>`;
        }
        
        let thinkingText = "";
        let isThinkingCompleted = false;
        let afterThink = "";
        
        if (thinkEnd !== -1) {
            thinkingText = rawText.substring(thinkStart + 7, thinkEnd);
            isThinkingCompleted = true;
            afterThink = rawText.substring(thinkEnd + 8);
        } else {
            thinkingText = rawText.substring(thinkStart + 7);
        }
        
        // Render thinking block
        const elapsedSeconds = Math.round((Date.now() - thinkingStartTime) / 1000);
        const thinkingLabel = isThinkingCompleted 
            ? `Thought for a few seconds` 
            : `Thinking... (${elapsedSeconds}s)`;
            
        html += `
            <div class="thought-block ${isThinkingCompleted ? 'completed' : ''}" id="current-thought-block">
                <div class="thought-header" onclick="toggleThoughtCollapse(this)">
                    <div class="thought-title-wrapper">
                        <i class="fa-solid ${isThinkingCompleted ? 'fa-check-double text-success' : 'fa-brain fa-spin'}"></i>
                        <span>${thinkingLabel}</span>
                    </div>
                    <i class="fa-solid fa-chevron-down"></i>
                </div>
                <div class="thought-body">${escapeHtml(thinkingText)}</div>
            </div>
        `;
        
        if (afterThink) {
            html += `<div class="post-thought-content">${marked.parse(afterThink)}</div>`;
        }
    } else {
        html = marked.parse(rawText);
    }
    
    containerElement.innerHTML = html;
    
    // Highlight code blocks
    Prism.highlightAllUnder(containerElement);
    
    // Setup Custom Copy Buttons for Code Blocks
    setupCodeBlockHeaders(containerElement);
    
    // Auto Scroll while generating if close to bottom
    scrollChatToBottom();
}

function toggleThoughtCollapse(headerElement) {
    const thoughtBlock = headerElement.closest('.thought-block');
    thoughtBlock.classList.toggle('collapsed');
}

// Add Copy Buttons and headers to all <pre> blocks
function setupCodeBlockHeaders(container) {
    container.querySelectorAll('pre').forEach(pre => {
        if (pre.dataset.hasHeader) return;
        pre.dataset.hasHeader = "true";
        
        // Find code language
        const code = pre.querySelector('code');
        let lang = "code";
        if (code) {
            const classes = code.className.split(' ');
            const langClass = classes.find(c => c.startsWith('language-'));
            if (langClass) {
                lang = langClass.replace('language-', '');
            }
        }
        
        // Create wrapper structure
        const codeHeader = document.createElement('div');
        codeHeader.className = 'code-header';
        codeHeader.innerHTML = `
            <span>${lang}</span>
            <button class="btn-copy-code"><i class="fa-regular fa-clipboard"></i> Copy</button>
        `;
        
        const copyBtn = codeHeader.querySelector('.btn-copy-code');
        copyBtn.addEventListener('click', () => {
            const codeText = code ? code.innerText : pre.innerText;
            navigator.clipboard.writeText(codeText).then(() => {
                copyBtn.innerHTML = `<i class="fa-solid fa-check text-success"></i> Copied!`;
                setTimeout(() => {
                    copyBtn.innerHTML = `<i class="fa-regular fa-clipboard"></i> Copy`;
                }, 2000);
            }).catch(err => {
                console.error('Failed to copy text: ', err);
            });
        });
        
        pre.insertBefore(codeHeader, pre.firstChild);
    });
}

// Append a standard message row statically (used for loading histories or user messages)
function appendMessageRow(msg) {
    const row = document.createElement('div');
    row.className = `message-row ${msg.role === 'user' ? 'user-row' : 'assistant-row'}`;
    
    const wrapper = document.createElement('div');
    wrapper.className = 'message-content-wrapper';
    
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = msg.role === 'user' ? 'U' : 'AI';
    
    const body = document.createElement('div');
    body.className = 'message-body';
    
    wrapper.appendChild(avatar);
    wrapper.appendChild(body);
    row.appendChild(wrapper);
    messagesWrapper.appendChild(row);
    
    // Render text with thinking block parser
    thinkingStartTime = Date.now(); // reset mock timer reference
    renderAssistantMessage(msg.content, body, true);
    
    // Remove spinner elements if formatting loaded message
    const spinner = body.querySelector('.fa-spin');
    if (spinner) spinner.remove();
}

// Render entire conversation message list
function renderMessages() {
    messagesWrapper.innerHTML = '';
    currentMessages.forEach(msg => appendMessageRow(msg));
}

// Scroll chat window to bottom
function scrollChatToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Helpers
function uuidv4() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

function escapeHtml(unsafe) {
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

function jsonTryParse(str) {
    try {
        return JSON.parse(str);
    } catch (e) {
        return null;
    }
}
