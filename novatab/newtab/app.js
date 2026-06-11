const STORAGE_KEY = 'novatab_data';

const DEFAULT_LINKS = [
  { name: 'Gmail', url: 'https://mail.google.com', icon: '📧' },
  { name: 'Calendar', url: 'https://calendar.google.com', icon: '📅' },
  { name: 'Drive', url: 'https://drive.google.com', icon: '📁' },
  { name: 'GitHub', url: 'https://github.com', icon: '💻' },
  { name: 'YouTube', url: 'https://youtube.com', icon: '▶️' },
  { name: 'Notion', url: 'https://notion.so', icon: '📝' },
];

const QUOTES = [
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'Focus on being productive instead of busy.', author: 'Tim Ferriss' },
  { text: 'Done is better than perfect.', author: 'Sheryl Sandberg' },
  { text: 'The way to get started is to quit talking and begin doing.', author: 'Walt Disney' },
  { text: 'Small daily improvements are the key to staggering long-term results.', author: 'Unknown' },
  { text: 'Your time is limited, don\'t waste it living someone else\'s life.', author: 'Steve Jobs' },
  { text: 'It always seems impossible until it\'s done.', author: 'Nelson Mandela' },
  { text: 'The future depends on what you do today.', author: 'Mahatma Gandhi' },
  { text: 'Simplicity is the ultimate sophistication.', author: 'Leonardo da Vinci' },
  { text: 'Action is the foundational key to all success.', author: 'Pablo Picasso' },
  { text: 'You don\'t have to be great to start, but you have to start to be great.', author: 'Zig Ziglar' },
  { text: 'The only way to do great work is to love what you do.', author: 'Steve Jobs' },
];

let state = {
  name: '',
  theme: 'auto',
  links: [...DEFAULT_LINKS],
  tasks: [],
  note: '',
  quoteIndex: Math.floor(Math.random() * QUOTES.length),
  newsCache: null,
  newsCategory: 'all',
};

const NEWS_CACHE_TTL = 60 * 60 * 1000;

const AI_KEYWORDS = /ai\b|artificial intelligence|machine learning|llm|gpt|claude|gemini|openai|anthropic|neural|deep learning|chatbot|copilot/i;
const CODING_KEYWORDS = /javascript|python|rust|golang|react|vue|angular|typescript|docker|kubernetes|api|framework|developer|programming|code|github|npm|database|frontend|backend|devops/i;

let pomodoro = {
  minutes: 25,
  secondsLeft: 25 * 60,
  running: false,
  interval: null,
};

// ── Storage ──────────────────────────────────────────────

function loadState() {
  return new Promise((resolve) => {
    chrome.storage.local.get(STORAGE_KEY, (data) => {
      if (data[STORAGE_KEY]) {
        state = { ...state, ...data[STORAGE_KEY] };
        resetTasksIfNewDay();
      }
      resolve();
    });
  });
}

function saveState() {
  chrome.storage.local.set({ [STORAGE_KEY]: state });
}

function resetTasksIfNewDay() {
  const today = new Date().toDateString();
  if (state.taskDate !== today) {
    state.tasks = [];
    state.taskDate = today;
    saveState();
  }
}

// ── Clock & Greeting ─────────────────────────────────────

const TIMEZONES = {
  india: { tz: 'Asia/Kolkata', abbr: 'IST' },
  uae: { tz: 'Asia/Dubai', abbr: 'GST' },
};

function formatTimeInZone(tz) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour}:${minute}`;
}

function getHourInZone(tz) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(new Date());

  return parseInt(parts.find((p) => p.type === 'hour')?.value ?? '0', 10);
}

function updateClock() {
  const indiaTime = formatTimeInZone(TIMEZONES.india.tz);
  const uaeTime = formatTimeInZone(TIMEZONES.uae.tz);

  document.getElementById('clock').textContent = indiaTime;
  document.getElementById('tz-india').textContent = indiaTime;
  document.getElementById('tz-uae').textContent = uaeTime;

  const dateOptions = { weekday: 'long', month: 'long', day: 'numeric', timeZone: TIMEZONES.india.tz };
  document.getElementById('date').textContent = new Date().toLocaleDateString('en-US', dateOptions);

  const h = getHourInZone(TIMEZONES.india.tz);
  let greeting = 'Good evening';
  if (h < 12) greeting = 'Good morning';
  else if (h < 17) greeting = 'Good afternoon';

  const name = state.name ? `, ${state.name}` : '';
  document.getElementById('greeting').textContent = greeting + name;
}

function getAutoTheme() {
  const h = getHourInZone(TIMEZONES.india.tz);
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

function applyTheme() {
  const theme = state.theme === 'auto' ? getAutoTheme() : state.theme;
  const mesh = document.getElementById('bg-mesh');
  mesh.className = 'bg-mesh theme-' + theme;
}

// ── Quick Links ──────────────────────────────────────────

function renderLinks() {
  const container = document.getElementById('quick-links');
  container.innerHTML = state.links.map((link) => `
    <a class="quick-link" href="${escapeAttr(link.url)}" title="${escapeAttr(link.name)}">
      <div class="quick-link-icon">${link.icon || '🔗'}</div>
      <span class="quick-link-label">${escapeHtml(link.name)}</span>
    </a>
  `).join('');
}

function parseLinks(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim());
      return {
        name: parts[0] || 'Link',
        url: parts[1] || '#',
        icon: parts[2] || '🔗',
      };
    });
}

function linksToText(links) {
  return links.map((l) => `${l.name} | ${l.url} | ${l.icon}`).join('\n');
}

// ── Tasks ────────────────────────────────────────────────

function renderTasks() {
  const list = document.getElementById('task-list');
  const done = state.tasks.filter((t) => t.done).length;
  document.getElementById('task-count').textContent = `${done}/${state.tasks.length}`;

  if (!state.tasks.length) {
    list.innerHTML = '<li style="color:var(--text-muted);font-size:12px;padding:8px 0">No tasks yet — add your top 3 priorities</li>';
    return;
  }

  list.innerHTML = state.tasks.map((task, i) => `
    <li class="task-item${task.done ? ' done' : ''}" data-index="${i}">
      <div class="task-check${task.done ? ' checked' : ''}" data-index="${i}">
        ${task.done ? '✓' : ''}
      </div>
      <span class="task-text">${escapeHtml(task.text)}</span>
      <button class="task-delete" data-index="${i}">✕</button>
    </li>
  `).join('');

  list.querySelectorAll('.task-check').forEach((el) => {
    el.addEventListener('click', () => toggleTask(+el.dataset.index));
  });
  list.querySelectorAll('.task-delete').forEach((el) => {
    el.addEventListener('click', () => deleteTask(+el.dataset.index));
  });
}

function addTask(text) {
  if (!text.trim() || state.tasks.length >= 5) return;
  state.tasks.push({ text: text.trim(), done: false });
  state.taskDate = new Date().toDateString();
  saveState();
  renderTasks();
}

function toggleTask(index) {
  if (state.tasks[index]) {
    state.tasks[index].done = !state.tasks[index].done;
    saveState();
    renderTasks();
  }
}

function deleteTask(index) {
  state.tasks.splice(index, 1);
  saveState();
  renderTasks();
}

// ── Quotes ───────────────────────────────────────────────

function showQuote(index) {
  const q = QUOTES[index % QUOTES.length];
  document.getElementById('quote-text').textContent = `"${q.text}"`;
  document.getElementById('quote-author').textContent = `— ${q.author}`;
}

function nextQuote() {
  state.quoteIndex = (state.quoteIndex + 1) % QUOTES.length;
  showQuote(state.quoteIndex);
  saveState();
}

// ── Pomodoro ─────────────────────────────────────────────

function getPomodoroModeName() {
  if (pomodoro.minutes === 25) return 'Focus';
  if (pomodoro.minutes === 5) return 'Break';
  return 'Long break';
}

function playTimerSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = freq;
      osc.type = 'sine';
      const start = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.28, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  } catch {
    /* audio unavailable */
  }
}

async function showTimerNotification() {
  const mode = getPomodoroModeName();
  const title = "⏰ Time's up!";
  const body = `Your ${mode} session is complete. Great work!`;

  if ('Notification' in window) {
    if (Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    if (Notification.permission === 'granted') {
      new Notification(title, {
        body,
        icon: chrome.runtime.getURL('icons/icon128.png'),
        silent: true,
      });
      return;
    }
  }

  if (chrome?.notifications) {
    chrome.notifications.create(`pomo-${Date.now()}`, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title,
      message: body,
      priority: 2,
    });
  }
}

function onTimerComplete() {
  clearInterval(pomodoro.interval);
  pomodoro.running = false;
  document.getElementById('pomo-start').textContent = 'Start';

  const display = document.getElementById('pomodoro-display');
  display.classList.add('complete');
  setTimeout(() => display.classList.remove('complete'), 3000);

  document.title = `⏰ Time's up! — NovaTab`;
  setTimeout(() => { document.title = 'NovaTab'; }, 5000);

  playTimerSound();
  showTimerNotification();
}

function formatPomodoroTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function updatePomodoroDisplay() {
  const el = document.getElementById('pomodoro-display');
  el.textContent = formatPomodoroTime(pomodoro.secondsLeft);
  el.classList.toggle('running', pomodoro.running);
}

function startPomodoro() {
  if (pomodoro.running) {
    clearInterval(pomodoro.interval);
    pomodoro.running = false;
    document.getElementById('pomo-start').textContent = 'Start';
    updatePomodoroDisplay();
    return;
  }

  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }

  pomodoro.running = true;
  document.getElementById('pomo-start').textContent = 'Pause';

  pomodoro.interval = setInterval(() => {
    pomodoro.secondsLeft--;
    updatePomodoroDisplay();

    if (pomodoro.secondsLeft <= 0) {
      onTimerComplete();
    }
  }, 1000);
}

function resetPomodoro() {
  clearInterval(pomodoro.interval);
  pomodoro.running = false;
  pomodoro.secondsLeft = pomodoro.minutes * 60;
  document.getElementById('pomo-start').textContent = 'Start';
  updatePomodoroDisplay();
}

function setPomodoroMode(minutes) {
  pomodoro.minutes = minutes;
  resetPomodoro();
  document.querySelectorAll('.pomo-mode').forEach((btn) => {
    btn.classList.toggle('active', +btn.dataset.minutes === minutes);
  });
}

// ── Settings ─────────────────────────────────────────────

function openSettings() {
  document.getElementById('setting-name').value = state.name;
  document.getElementById('setting-links').value = linksToText(state.links);
  document.getElementById('setting-theme').value = state.theme;
  document.getElementById('settings-modal').showModal();
}

function saveSettings() {
  state.name = document.getElementById('setting-name').value.trim();
  state.theme = document.getElementById('setting-theme').value;
  const parsed = parseLinks(document.getElementById('setting-links').value);
  if (parsed.length) state.links = parsed;

  saveState();
  applyTheme();
  updateClock();
  renderLinks();
  document.getElementById('settings-modal').close();
}

// ── Helpers ──────────────────────────────────────────────

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function escapeAttr(str) {
  return str.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ── Tech News ────────────────────────────────────────────

async function fetchDevToArticles(tag, category) {
  const res = await fetch(`https://dev.to/api/articles?tag=${tag}&per_page=6`);
  if (!res.ok) throw new Error('Dev.to fetch failed');
  const articles = await res.json();
  return articles.map((a) => ({
    title: a.title,
    url: a.url,
    source: 'Dev.to',
    tag: category,
    time: a.published_at,
  }));
}

async function fetchHNStories() {
  const idsRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
  if (!idsRes.ok) throw new Error('HN fetch failed');
  const ids = (await idsRes.json()).slice(0, 20);

  const stories = await Promise.all(
    ids.map((id) =>
      fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`)
        .then((r) => r.json())
        .catch(() => null)
    )
  );

  return stories
    .filter((s) => s?.title)
    .map((s) => {
      const text = `${s.title} ${s.url || ''}`;
      let tag = 'tech';
      if (AI_KEYWORDS.test(text)) tag = 'ai';
      else if (CODING_KEYWORDS.test(text)) tag = 'coding';

      return {
        title: s.title,
        url: s.url || `https://news.ycombinator.com/item?id=${s.id}`,
        source: 'Hacker News',
        tag,
        time: new Date(s.time * 1000).toISOString(),
        score: s.score,
      };
    });
}

async function fetchAllNews(force = false) {
  const now = Date.now();
  if (!force && state.newsCache && now - state.newsCache.fetchedAt < NEWS_CACHE_TTL) {
    return state.newsCache.items;
  }

  const [aiArticles, codingArticles, hnStories] = await Promise.all([
    fetchDevToArticles('ai', 'ai').catch(() => []),
    fetchDevToArticles('programming', 'coding').catch(() => []),
    fetchHNStories().catch(() => []),
  ]);

  const seen = new Set();
  const items = [...aiArticles, ...codingArticles, ...hnStories]
    .filter((item) => {
      const key = item.title.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => new Date(b.time) - new Date(a.time));

  state.newsCache = { items, fetchedAt: now };
  saveState();
  return items;
}

function filterNews(items, category) {
  if (category === 'all') return items.slice(0, 12);
  return items.filter((item) => item.tag === category).slice(0, 12);
}

function renderNews(items) {
  const list = document.getElementById('news-list');
  const filtered = filterNews(items, state.newsCategory);

  if (!filtered.length) {
    list.innerHTML = '<p class="news-empty">No articles in this category right now.</p>';
    return;
  }

  list.innerHTML = filtered.map((item) => `
    <a class="news-item" href="${escapeAttr(item.url)}" target="_blank" rel="noopener">
      <div class="news-item-title">${escapeHtml(item.title)}</div>
      <div class="news-item-meta">
        <span class="news-tag ${item.tag}">${item.tag === 'ai' ? 'AI' : item.tag === 'coding' ? 'Code' : 'Tech'}</span>
        <span class="news-source">${escapeHtml(item.source)}</span>
      </div>
    </a>
  `).join('');
}

async function loadNews(force = false) {
  const list = document.getElementById('news-list');
  list.innerHTML = '<div class="news-loading">Loading today\'s updates...</div>';

  try {
    const items = await fetchAllNews(force);
    renderNews(items);
  } catch {
    list.innerHTML = '<p class="news-error">Could not load news.<br>Check your connection and click ↻ to retry.</p>';
  }
}

function bindNewsEvents() {
  document.querySelectorAll('.news-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.newsCategory = tab.dataset.category;
      document.querySelectorAll('.news-tab').forEach((t) => {
        t.classList.toggle('active', t.dataset.category === state.newsCategory);
      });
      if (state.newsCache?.items) renderNews(state.newsCache.items);
    });
  });

  document.getElementById('news-refresh').addEventListener('click', () => loadNews(true));
}

// ── Init ─────────────────────────────────────────────────

async function init() {
  await loadState();
  applyTheme();
  updateClock();
  setInterval(updateClock, 1000);
  setInterval(applyTheme, 60000);

  renderLinks();
  renderTasks();
  showQuote(state.quoteIndex);
  updatePomodoroDisplay();

  document.getElementById('search-input').focus();

  document.getElementById('task-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('task-input');
    addTask(input.value);
    input.value = '';
  });

  document.getElementById('quote-refresh').addEventListener('click', nextQuote);

  document.getElementById('pomo-start').addEventListener('click', startPomodoro);
  document.getElementById('pomo-reset').addEventListener('click', resetPomodoro);
  document.querySelectorAll('.pomo-mode').forEach((btn) => {
    btn.addEventListener('click', () => setPomodoroMode(+btn.dataset.minutes));
  });

  const noteEl = document.getElementById('quick-note');
  noteEl.value = state.note || '';
  let noteTimer;
  noteEl.addEventListener('input', () => {
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      state.note = noteEl.value;
      saveState();
    }, 500);
  });

  document.getElementById('settings-btn').addEventListener('click', openSettings);
  document.getElementById('modal-close').addEventListener('click', () => {
    document.getElementById('settings-modal').close();
  });
  document.getElementById('save-settings').addEventListener('click', saveSettings);

  bindNewsEvents();
  loadNews();

  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      e.preventDefault();
      document.getElementById('search-input').focus();
    }
  });
}

init();
