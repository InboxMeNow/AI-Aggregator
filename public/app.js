// ═══════════════════════════════════════════════════════
//  Multi-AI Aggregator — Frontend Application
// ═══════════════════════════════════════════════════════

const MODEL_INFO = {
  chatgpt:    { name: 'ChatGPT',    icon: '🤖', color: '#10a37f' },
  gemini:     { name: 'Gemini',     icon: '💎', color: '#8b5cf6' },
  claude:     { name: 'Claude',     icon: '🧠', color: '#f97316' },
  grok:       { name: 'Grok',       icon: '⚡', color: '#ef4444' },
  perplexity: { name: 'Perplexity', icon: '🔍', color: '#06b6d4' },
};

// ── State ────────────────────────────────────────────────

let isQuerying = false;
let totalModels = 0;
let completedModels = 0;
let newChatMode = true; // Start with new chat by default

// ── DOM Elements ─────────────────────────────────────────

const promptInput    = document.getElementById('promptInput');
const btnSend        = document.getElementById('btnSend');
const btnSettings    = document.getElementById('btnSettings');
const btnNewChat     = document.getElementById('btnNewChat');
const settingsPanel  = document.getElementById('settingsPanel');
const modelToggles   = document.getElementById('modelToggles');
const synthSelect    = document.getElementById('synthesizerSelect');
const resultsSection = document.getElementById('resultsSection');
const emptyState     = document.getElementById('emptyState');
const modelCards     = document.getElementById('modelCards');
const responseCounter = document.getElementById('responseCounter');
const synthesisSection = document.getElementById('synthesisSection');
const synthesisCard    = document.getElementById('synthesisCard');
const synthesisBadge   = document.getElementById('synthesisBadge');
const synthesisBody    = document.getElementById('synthesisBody');
const synthesisFooter  = document.getElementById('synthesisFooter');
const btnCopySynthesis = document.getElementById('btnCopySynthesis');
const activeModelsDiv  = document.getElementById('activeModels');

// ── Initialize ───────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  initParticles();
  initEventListeners();
  loadSettings();
  updateActiveModelChips();

  // Configure marked
  if (typeof marked !== 'undefined') {
    marked.setOptions({
      breaks: true,
      gfm: true,
    });
  }
});

function initEventListeners() {
  // Send button
  btnSend.addEventListener('click', handleSend);

  // Ctrl+Enter to send
  promptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSend();
    }
  });

  // Auto-resize textarea
  promptInput.addEventListener('input', () => {
    promptInput.style.height = 'auto';
    promptInput.style.height = Math.min(promptInput.scrollHeight, 200) + 'px';
  });

  // Settings toggle
  btnSettings.addEventListener('click', () => {
    settingsPanel.classList.toggle('open');
  });

  // Model toggles in settings
  modelToggles.addEventListener('change', () => {
    saveSettings();
    updateActiveModelChips();
  });

  // Clickable model chips in prompt area
  activeModelsDiv.querySelectorAll('.model-chip').forEach(chip => {
    chip.style.cursor = 'pointer';
    chip.addEventListener('click', () => {
      const modelKey = [...chip.classList].find(c => MODEL_INFO[c]);
      if (!modelKey) return;
      // Toggle the corresponding settings checkbox
      const toggle = modelToggles.querySelector(`[data-model="${modelKey}"] input`);
      if (toggle) {
        toggle.checked = !toggle.checked;
        saveSettings();
        updateActiveModelChips();
      }
    });
  });

  // Synthesizer select
  synthSelect.addEventListener('change', saveSettings);

  // New Chat button
  btnNewChat.addEventListener('click', () => {
    newChatMode = true;
    btnNewChat.classList.add('active-new');
    // Clear UI
    resultsSection.style.display = 'none';
    synthesisSection.style.display = 'none';
    emptyState.style.display = 'block';
    modelCards.innerHTML = '';
    promptInput.value = '';
    promptInput.focus();
  });

  // Copy synthesis
  btnCopySynthesis.addEventListener('click', () => {
    const text = synthesisBody.innerText;
    copyToClipboard(text, btnCopySynthesis);
  });
}

// ── Background Particles ─────────────────────────────────

function initParticles() {
  const container = document.getElementById('bgParticles');
  for (let i = 0; i < 20; i++) {
    const particle = document.createElement('div');
    particle.className = 'bg-particle';
    const size = Math.random() * 4 + 2;
    particle.style.width = size + 'px';
    particle.style.height = size + 'px';
    particle.style.left = Math.random() * 100 + '%';
    particle.style.animationDuration = (Math.random() * 20 + 15) + 's';
    particle.style.animationDelay = (Math.random() * 15) + 's';
    container.appendChild(particle);
  }
}

// ── Settings ─────────────────────────────────────────────

function getEnabledModels() {
  const toggles = modelToggles.querySelectorAll('.toggle-item');
  const enabled = [];
  toggles.forEach(t => {
    if (t.querySelector('input').checked) {
      enabled.push(t.dataset.model);
    }
  });
  return enabled;
}

function saveSettings() {
  const settings = {
    models: getEnabledModels(),
    synthesizer: synthSelect.value,
  };
  localStorage.setItem('ai-aggregator-settings', JSON.stringify(settings));
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('ai-aggregator-settings'));
    if (saved) {
      // Apply model toggles
      if (saved.models) {
        const toggles = modelToggles.querySelectorAll('.toggle-item');
        toggles.forEach(t => {
          const input = t.querySelector('input');
          input.checked = saved.models.includes(t.dataset.model);
        });
      }
      // Apply synthesizer
      if (saved.synthesizer) {
        synthSelect.value = saved.synthesizer;
      }
    }
  } catch (e) { /* ignore */ }
}

function updateActiveModelChips() {
  const enabled = getEnabledModels();
  activeModelsDiv.querySelectorAll('.model-chip').forEach(chip => {
    const model = [...chip.classList].find(c => MODEL_INFO[c]);
    if (model) {
      const isEnabled = enabled.includes(model);
      chip.classList.toggle('active', isEnabled);
      chip.classList.toggle('disabled', !isEnabled);
      chip.title = isEnabled ? `Click to disable ${MODEL_INFO[model].name}` : `Click to enable ${MODEL_INFO[model].name}`;
    }
  });
}

// ── Send Query ───────────────────────────────────────────

async function handleSend() {
  const prompt = promptInput.value.trim();
  if (!prompt || isQuerying) return;

  const services = getEnabledModels();
  if (services.length === 0) {
    alert('Please enable at least one AI model in Settings.');
    return;
  }

  isQuerying = true;
  totalModels = services.length;
  completedModels = 0;
  btnSend.disabled = true;

  // Show results area, hide empty state
  emptyState.style.display = 'none';
  resultsSection.style.display = 'block';
  synthesisSection.style.display = 'none';

  // Clear previous results
  modelCards.innerHTML = '';
  updateCounter();

  // Create placeholder cards for each model
  services.forEach((modelKey, i) => {
    createModelCard(modelKey, i);
  });

  // Send request via SSE
  try {
    const response = await fetch('/api/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        services,
        synthesizer: synthSelect.value,
        newChat: newChatMode,
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Server error');
    }

    // Read SSE stream
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Parse SSE events from buffer
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // Keep incomplete line

      let eventType = '';
      for (const line of lines) {
        if (line.startsWith('event: ')) {
          eventType = line.slice(7).trim();
        } else if (line.startsWith('data: ')) {
          const data = line.slice(6).trim();
          if (eventType && data) {
            try {
              handleSSEEvent(eventType, JSON.parse(data));
            } catch (e) { /* ignore parse errors */ }
          }
          eventType = '';
        }
      }
    }
  } catch (error) {
    console.error('Query error:', error);
    showGlobalError(error.message);
  } finally {
    isQuerying = false;
    btnSend.disabled = false;
    // After first send, switch to continue mode
    newChatMode = false;
    btnNewChat.classList.remove('active-new');
  }
}

// ── SSE Event Handler ────────────────────────────────────

function handleSSEEvent(event, data) {
  switch (event) {
    case 'model_start':
      updateCardStatus(data.model, 'loading', 'Querying...');
      break;

    case 'model_done':
      completedModels++;
      updateCardWithResponse(data);
      updateCounter();
      break;

    case 'model_error':
      completedModels++;
      updateCardWithError(data);
      updateCounter();
      break;

    case 'synthesis_start':
      showSynthesisLoading(data.synthesizer);
      break;

    case 'synthesis_done':
      showSynthesisResult(data);
      break;

    case 'synthesis_error':
      showSynthesisError(data.error);
      break;

    case 'done':
      console.log(`Query complete in ${data.totalTime}s`);
      break;

    case 'error':
      showGlobalError(data.message);
      break;
  }
}

// ── Model Cards ──────────────────────────────────────────

function createModelCard(modelKey, index) {
  const info = MODEL_INFO[modelKey] || { name: modelKey, icon: '🤖', color: '#888' };

  const card = document.createElement('div');
  card.className = 'model-card';
  card.dataset.model = modelKey;
  card.id = `card-${modelKey}`;
  card.style.animationDelay = `${index * 0.1}s`;

  card.innerHTML = `
    <div class="model-card-header">
      <div class="model-card-title">
        <span class="model-card-icon">${info.icon}</span>
        <span class="model-card-name">${info.name}</span>
      </div>
      <div class="model-card-status" id="status-${modelKey}">
        <span class="status-dot loading"></span>
        <span>Waiting...</span>
      </div>
    </div>
    <div class="model-card-body" id="body-${modelKey}">
      <div class="skeleton-line"></div>
      <div class="skeleton-line"></div>
      <div class="skeleton-line"></div>
    </div>
    <div class="model-card-footer" id="footer-${modelKey}" style="display:none;">
      <span class="model-time" id="time-${modelKey}"></span>
      <div style="display:flex;gap:6px;">
        <button class="btn-expand" id="expand-${modelKey}" onclick="toggleExpand('${modelKey}')">Expand ▼</button>
        <button class="btn-copy" id="copy-${modelKey}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          Copy
        </button>
      </div>
    </div>
  `;

  modelCards.appendChild(card);
}

function updateCardStatus(modelKey, status, text) {
  const statusEl = document.getElementById(`status-${modelKey}`);
  if (!statusEl) return;

  const dotClass = status === 'loading' ? 'loading' : status === 'success' ? 'success' : 'error';
  statusEl.innerHTML = `<span class="status-dot ${dotClass}"></span><span>${text}</span>`;
}

function updateCardWithResponse(data) {
  const modelKey = getModelKey(data.model);
  if (!modelKey) return;

  // Update status
  updateCardStatus(modelKey, 'success', `Done · ${data.time}s`);

  // Update body with markdown
  const bodyEl = document.getElementById(`body-${modelKey}`);
  if (bodyEl) {
    bodyEl.classList.add('collapsed');
    bodyEl.innerHTML = `<div class="markdown-content">${renderMarkdown(data.text)}</div>`;
  }

  // Show footer
  const footerEl = document.getElementById(`footer-${modelKey}`);
  if (footerEl) {
    footerEl.style.display = 'flex';
  }

  const timeEl = document.getElementById(`time-${modelKey}`);
  if (timeEl) timeEl.textContent = `⏱️ ${data.time}s`;

  // Copy button
  const copyBtn = document.getElementById(`copy-${modelKey}`);
  if (copyBtn) {
    copyBtn.addEventListener('click', () => copyToClipboard(data.text, copyBtn));
  }
}

function updateCardWithError(data) {
  const modelKey = getModelKey(data.model);
  if (!modelKey) return;

  updateCardStatus(modelKey, 'error', 'Error');

  const bodyEl = document.getElementById(`body-${modelKey}`);
  if (bodyEl) {
    bodyEl.innerHTML = `<div class="error-message">❌ ${data.error || 'Unknown error'}</div>`;
  }
}

function toggleExpand(modelKey) {
  const bodyEl = document.getElementById(`body-${modelKey}`);
  const btnEl = document.getElementById(`expand-${modelKey}`);
  if (!bodyEl || !btnEl) return;

  const isCollapsed = bodyEl.classList.contains('collapsed');
  bodyEl.classList.toggle('collapsed');
  btnEl.textContent = isCollapsed ? 'Collapse ▲' : 'Expand ▼';
}

// Make toggleExpand global
window.toggleExpand = toggleExpand;

function updateCounter() {
  responseCounter.textContent = `${completedModels}/${totalModels} complete`;
}

// ── Synthesis ────────────────────────────────────────────

function showSynthesisLoading(synthesizerName) {
  synthesisSection.style.display = 'block';
  synthesisBadge.textContent = `Synthesizing with ${MODEL_INFO[synthesizerName]?.name || synthesizerName}...`;
  synthesisBody.innerHTML = '<div class="loading-dots"><span></span><span></span><span></span></div>';
  synthesisFooter.style.display = 'none';

  // Scroll to synthesis
  synthesisSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showSynthesisResult(data) {
  const modelName = data.model || 'AI';
  const time = data.time || '?';
  synthesisBadge.innerHTML = `🏆 <span style="color:var(--accent)">${modelName}</span> · ${time}s`;
  synthesisBody.innerHTML = `<div class="markdown-content synthesis-content">${renderMarkdown(data.text)}</div>`;
  synthesisFooter.style.display = 'flex';

  // Update copy button
  btnCopySynthesis.onclick = () => copyToClipboard(data.text, btnCopySynthesis);
}

function showSynthesisError(error) {
  synthesisBadge.textContent = '❌ Synthesis Failed';
  synthesisBody.innerHTML = `<div class="error-message">❌ ${error}</div>`;
}

// ── Global Error ─────────────────────────────────────────

function showGlobalError(message) {
  // Show error in all pending cards
  const cards = modelCards.querySelectorAll('.model-card');
  cards.forEach(card => {
    const bodyEl = card.querySelector('.model-card-body');
    if (bodyEl && bodyEl.querySelector('.skeleton-line')) {
      bodyEl.innerHTML = `<div class="error-message">❌ ${message}</div>`;
    }
  });
}

// ── Helpers ──────────────────────────────────────────────

function getModelKey(modelName) {
  const name = modelName.toLowerCase();
  for (const key of Object.keys(MODEL_INFO)) {
    if (name.includes(key) || name.includes(MODEL_INFO[key].name.toLowerCase())) {
      return key;
    }
  }
  return null;
}

function renderMarkdown(text) {
  if (!text) return '<em>No response</em>';
  try {
    if (typeof marked !== 'undefined') {
      return marked.parse(text);
    }
  } catch (e) { /* fallback */ }
  // Fallback: escape HTML and preserve newlines
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
}

async function copyToClipboard(text, btnEl) {
  try {
    await navigator.clipboard.writeText(text);
    const original = btnEl.innerHTML;
    btnEl.classList.add('copied');
    btnEl.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> Copied!`;
    setTimeout(() => {
      btnEl.innerHTML = original;
      btnEl.classList.remove('copied');
    }, 2000);
  } catch (e) {
    console.error('Copy failed:', e);
  }
}
