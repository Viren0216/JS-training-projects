// script.js - improved normalizer and UI control
const input = document.querySelector('#userInput');
const button = document.querySelector('#normalizeBtn');
const clearBtn = document.querySelector('#clearBtn');
const logEl = document.querySelector('#log');
const preview = document.querySelector('#preview');
const copyAllBtn = document.querySelector('#copyAllBtn');
const clearHistoryBtn = document.querySelector('#clearHistoryBtn');
const themeToggle = document.querySelector('#themeToggle');

const STORAGE_KEY = 'input_normalizer_history_v1';

// UTIL: safe JSON parse
function tryJSONParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

// Attempt to detect ISO-like date
function looksLikeDate(v) {
  // simple heuristic: Date.parse should produce a finite number and string length reasonable
  const n = Date.parse(v);
  return Number.isFinite(n) && v.length >= 6 && /[0-9]{4}/.test(v);
}

function isHexColor(v) {
  return /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v);
}

// Normalization logic - expanded
function normalizeInput(value) {
  const trimmed = String(value ?? '').trim();

  if (trimmed === '') return { type: 'empty', value: null };

  // booleans (case-insensitive)
  if (/^(true|false)$/i.test(trimmed)) {
    return { type: 'boolean', value: /^true$/i.test(trimmed) };
  }

  // JSON object/array
  const json = tryJSONParse(trimmed);
  if (json !== null) {
    return { type: Array.isArray(json) ? 'array' : 'object', value: json };
  }

  // hex colors
  if (isHexColor(trimmed)) {
    return { type: 'hex', value: trimmed };
  }

  // numbers
  // Use Number() but ensure not scientific pitfalls: allow leading +/-
  const num = Number(trimmed);
  if (Number.isFinite(num)) {
    if (Number.isInteger(num)) return { type: 'int', value: num };
    return { type: 'float', value: num };
  }

  // date heuristic
  if (looksLikeDate(trimmed)) {
    const parsed = new Date(trimmed);
    if (!isNaN(parsed)) {
      return { type: 'date', value: parsed.toISOString() };
    }
  }

  // fallback string
  return { type: 'string', value: trimmed };
}

// Renders a preview area
function renderPreview(result) {
  preview.innerHTML = '';
  const wrapper = document.createElement('div');
  wrapper.className = 'result-chip';

  const left = document.createElement('div');
  left.className = 'result-left';

  const badge = document.createElement('div');
  badge.className = 'type-badge';
  badge.textContent = result.type.toUpperCase();

  const value = document.createElement('div');
  value.className = 'value-wrap';

  // pretty value display (strings truncated)
  let shown;
  if (result.type === 'object' || result.type === 'array') {
    shown = JSON.stringify(result.value);
  } else if (result.type === 'date') {
    shown = result.value;
  } else {
    shown = String(result.value);
  }

  value.textContent = shown;

  left.appendChild(badge);
  left.appendChild(value);

  const actions = document.createElement('div');
  actions.className = 'result-actions';

  const copyBtn = document.createElement('button');
  copyBtn.className = 'action-btn';
  copyBtn.title = 'Copy result';
  copyBtn.textContent = 'Copy';
  copyBtn.addEventListener('click', async () => {
    await copyToClipboard(result);
    copyBtn.textContent = 'Copied ✓';
    setTimeout(()=>copyBtn.textContent = 'Copy', 1200);
  });

  actions.appendChild(copyBtn);

  wrapper.appendChild(left);
  wrapper.appendChild(actions);
  preview.appendChild(wrapper);
}

// Copy a normalized result to clipboard in a sensible format
async function copyToClipboard(result) {
  let text;
  if (result.type === 'object' || result.type === 'array') {
    text = JSON.stringify(result.value, null, 2);
  } else if (result.type === 'string') {
    text = result.value;
  } else {
    text = String(result.value);
  }

  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    // fallback: select a temporary textarea
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch {}
    document.body.removeChild(ta);
    return false;
  }
}

// Add to history (and persist)
function pushHistory(result, raw) {
  const item = {
    id: Date.now() + '-' + Math.random().toString(36).slice(2,8),
    ts: new Date().toISOString(),
    raw,
    result
  };

  const arr = loadHistory();
  arr.unshift(item);
  // keep last 50
  const truncated = arr.slice(0, 50);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(truncated));
  renderHistory();
}

// Load history from localStorage
function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

// render history list
function renderHistory() {
  logEl.innerHTML = '';
  const items = loadHistory();
  if (items.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'No history yet — normalize something to get started.';
    logEl.appendChild(li);
    return;
  }

  for (const it of items) {
    const li = document.createElement('li');
    const left = document.createElement('div');
    left.style.display = 'flex';
    left.style.flexDirection = 'column';
    left.style.gap = '6px';

    const topRow = document.createElement('div');
    topRow.style.display = 'flex';
    topRow.style.justifyContent = 'space-between';
    topRow.style.gap = '12px';

    const raw = document.createElement('div');
    raw.className = 'small-value';
    raw.textContent = it.raw.length > 60 ? it.raw.slice(0,60) + '…' : it.raw;

    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = new Date(it.ts).toLocaleString();

    topRow.appendChild(raw);
    topRow.appendChild(meta);

    const bottomRow = document.createElement('div');
    bottomRow.style.display = 'flex';
    bottomRow.style.alignItems = 'center';
    bottomRow.style.justifyContent = 'space-between';
    bottomRow.style.gap = '12px';

    const type = document.createElement('div');
    type.className = 'type-badge';
    type.textContent = it.result.type;

    const pretty = document.createElement('div');
    pretty.className = 'small-value';
    pretty.style.color = '#e8e8ff';
    if (['object','array'].includes(it.result.type)) {
      pretty.textContent = JSON.stringify(it.result.value);
    } else {
      pretty.textContent = String(it.result.value);
    }
    pretty.style.overflow = 'hidden';
    pretty.style.textOverflow = 'ellipsis';
    pretty.style.whiteSpace = 'nowrap';

    bottomRow.appendChild(type);
    bottomRow.appendChild(pretty);

    left.appendChild(topRow);
    left.appendChild(bottomRow);

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = '8px';

    const copyBtn = document.createElement('button');
    copyBtn.className = 'action-btn';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', async () => {
      await copyToClipboard(it.result);
      copyBtn.textContent = 'Copied ✓';
      setTimeout(()=>copyBtn.textContent = 'Copy', 1200);
    });

    const reRun = document.createElement('button');
    reRun.className = 'action-btn';
    reRun.textContent = 'Reuse';
    reRun.addEventListener('click', () => {
      input.value = it.raw;
      refreshPreview();
      input.focus();
    });

    actions.appendChild(reRun);
    actions.appendChild(copyBtn);

    li.appendChild(left);
    li.appendChild(actions);
    logEl.appendChild(li);
  }
}

// refresh live preview based on input value
function refreshPreview() {
  const raw = input.value;
  const res = normalizeInput(raw);
  renderPreview(res);
}

// main normalize handler
async function handleNormalize() {
  const raw = input.value;
  const res = normalizeInput(raw);
  renderPreview(res);
  pushHistory(res, raw);
}

// copy all history as JSON array to clipboard
async function copyAllHistory() {
  const arr = loadHistory();
  if (arr.length === 0) return alert('No history to copy.');
  const json = JSON.stringify(arr.map(i => ({ ts: i.ts, raw: i.raw, result: i.result })), null, 2);
  await navigator.clipboard.writeText(json);
  copyAllBtn.textContent = 'Copied ✓';
  setTimeout(()=>copyAllBtn.textContent = 'Copy All', 1400);
}

// clear history
function clearHistory() {
  if (!confirm('Clear normalization history?')) return;
  localStorage.removeItem(STORAGE_KEY);
  renderHistory();
}

// UI wiring
button.addEventListener('click', handleNormalize);
clearBtn.addEventListener('click', () => { input.value = ''; refreshPreview(); input.focus(); });
input.addEventListener('input', refreshPreview);
input.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') {
    ev.preventDefault();
    handleNormalize();
  } else if (ev.key === 'Escape') {
    input.value = '';
    refreshPreview();
  }
});

copyAllBtn.addEventListener('click', copyAllHistory);
clearHistoryBtn.addEventListener('click', clearHistory);

// theme toggle: simple swap (can be expanded)
let dark = true;
themeToggle.addEventListener('click', () => {
  dark = !dark;
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  themeToggle.setAttribute('aria-pressed', String(!dark));
  // quick visual hint; in a bigger app you'd change CSS variables
  themeToggle.style.transform = 'rotate(20deg)';
  setTimeout(()=>themeToggle.style.transform = '', 220);
});

// startup
(function init(){
  renderHistory();
  refreshPreview();
})();
