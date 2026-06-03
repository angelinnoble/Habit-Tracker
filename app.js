/* ═══════════════════════════════════════════════════════
   HABITUM — Full App Logic
   ═══════════════════════════════════════════════════════ */

// ─── State ───────────────────────────────────────────────
let state = {
  user: null,
  habits: [],
  completions: {}, // { "YYYY-MM-DD": Set([habitId, ...]) }
  journalEntries: [],
  selectedMood: null,
  selectedColor: '#c9a96e',
  selectedIcon: '⭐',
  settings: {
    theme: 'dark',
    accent: '#c9a96e',
    accent2: '#a8824a',
  }
};

const COLORS = ['#c9a96e','#6ea8c9','#a96ec9','#6ec9a3','#c96e6e','#c9b86e','#6ec9c9','#c96ea9'];
const ICONS  = ['⭐','🌿','💪','🧠','📚','🎨','🏃','🧘','💧','☀️','🌙','🎯','⚡','🤝','✍️','🎵','🌱','🔥','💎','⚙️'];

const QUOTES = [
  { text: "We are what we repeatedly do. Excellence, then, is not an act but a habit.", author: "Aristotle" },
  { text: "Motivation is what gets you started. Habit is what keeps you going.", author: "Jim Ryun" },
  { text: "The secret of your future is hidden in your daily routine.", author: "Mike Murdock" },
  { text: "Small daily improvements over time lead to stunning results.", author: "Robin Sharma" },
  { text: "You do not rise to the level of your goals. You fall to the level of your systems.", author: "James Clear" },
  { text: "First forget inspiration. Habit is more dependable. Habit will sustain you whether you're inspired or not.", author: "Octavia Butler" },
  { text: "The chains of habit are too light to be felt until they are too heavy to be broken.", author: "Samuel Johnson" },
  { text: "Habits are the compound interest of self-improvement.", author: "James Clear" },
];

// ─── Helpers ──────────────────────────────────────────────
const $ = id => document.getElementById(id);
const todayStr = () => new Date().toISOString().slice(0, 10);
const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function loadState() {
  try {
    const s = localStorage.getItem('habitum_state');
    if (s) {
      const parsed = JSON.parse(s);
      // Re-hydrate Sets for completions
      const comp = {};
      Object.entries(parsed.completions || {}).forEach(([d, arr]) => {
        comp[d] = new Set(Array.isArray(arr) ? arr : []);
      });
      state = { ...state, ...parsed, completions: comp };
    }
  } catch {}
}

function saveState() {
  try {
    const toSave = {
      ...state,
      completions: Object.fromEntries(
        Object.entries(state.completions).map(([d, s]) => [d, [...s]])
      )
    };
    localStorage.setItem('habitum_state', JSON.stringify(toSave));
  } catch {}
}

function getCompletions(dateStr) {
  if (!state.completions[dateStr]) state.completions[dateStr] = new Set();
  return state.completions[dateStr];
}

function isCompleted(habitId, dateStr = todayStr()) {
  return getCompletions(dateStr).has(habitId);
}

function toggleCompletion(habitId, dateStr = todayStr()) {
  const set = getCompletions(dateStr);
  if (set.has(habitId)) {
    set.delete(habitId);
  } else {
    set.add(habitId);
    // Trigger confetti if all habits done today
    const due = getHabitsDueToday();
    if (due.length > 0 && due.every(h => set.has(h.id))) {
      launchConfetti();
      showToast('🎉 All habits complete! Amazing!', 'success');
    }
  }
  saveState();
}

function getHabitsDueToday() {
  const day = new Date().getDay(); // 0=Sun … 6=Sat
  return state.habits.filter(h => {
    if (h.frequency === 'daily') return true;
    if (h.frequency === 'weekdays') return day >= 1 && day <= 5;
    if (h.frequency === 'weekends') return day === 0 || day === 6;
    if (h.frequency === '3x') {
      // Mon, Wed, Fri
      return [1, 3, 5].includes(day);
    }
    return true;
  });
}

function calcStreak() {
  if (!state.habits.length) return 0;
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    const comp = getCompletions(ds);
    const due = state.habits.filter(h => h.frequency === 'daily');
    if (!due.length) break;
    if (due.some(h => comp.has(h.id))) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }
  return streak;
}

function calcWeeklyRate() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  if (!state.habits.length) return 0;
  let total = 0, done = 0;
  days.forEach(ds => {
    const comp = getCompletions(ds);
    state.habits.forEach(h => {
      total++;
      if (comp.has(h.id)) done++;
    });
  });
  return total ? Math.round((done / total) * 100) : 0;
}

function calcHabitStreak(habit) {
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    if (getCompletions(ds).has(habit.id)) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }
  return streak;
}

function calcHabitCompletion30(habit) {
  let done = 0;
  for (let i = 0; i < 30; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    if (getCompletions(d.toISOString().slice(0, 10)).has(habit.id)) done++;
  }
  return Math.round((done / 30) * 100);
}

// ─── AUTH ─────────────────────────────────────────────────
function switchTab(tab) {
  $('tab-login').classList.toggle('hidden', tab !== 'login');
  $('tab-register').classList.toggle('hidden', tab !== 'register');
  document.querySelectorAll('.tab-btn').forEach((b, i) => {
    b.classList.toggle('active', (i === 0 && tab === 'login') || (i === 1 && tab === 'register'));
  });
}

function doLogin() {
  const email = $('login-email').value.trim();
  const pass  = $('login-password').value;
  if (!email || pass.length < 6) {
    $('login-error').textContent = 'Enter a valid email and password (6+ chars).';
    return;
  }
  const users = JSON.parse(localStorage.getItem('habitum_users') || '{}');
  if (!users[email]) {
    $('login-error').textContent = 'No account found. Please register first.';
    return;
  }
  if (users[email].password !== pass) {
    $('login-error').textContent = 'Incorrect password.';
    return;
  }
  state.user = users[email];
  saveState();
  enterApp();
}

function doRegister() {
  const name  = $('reg-name').value.trim();
  const email = $('reg-email').value.trim();
  const pass  = $('reg-password').value;
  if (!name || !email || pass.length < 6) {
    $('reg-error').textContent = 'All fields required. Password min 6 chars.';
    return;
  }
  const users = JSON.parse(localStorage.getItem('habitum_users') || '{}');
  if (users[email]) {
    $('reg-error').textContent = 'Account already exists. Please sign in.';
    return;
  }
  users[email] = { name, email, password: pass };
  localStorage.setItem('habitum_users', JSON.stringify(users));
  state.user = users[email];
  saveState();
  enterApp();
}

function doLogout() {
  showConfirm('Sign Out', 'Are you sure you want to sign out?', () => {
    state.user = null;
    saveState();
    $('page-app').classList.remove('active');
    $('page-login').classList.add('active');
    $('login-email').value = '';
    $('login-password').value = '';
    $('login-error').textContent = '';
  });
}

function enterApp() {
  $('page-login').classList.remove('active');
  $('page-app').classList.add('active');
  applySettings();
  refreshAll();
}

// ─── NAVIGATION ───────────────────────────────────────────
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  $(`section-${name}`).classList.add('active');
  document.querySelector(`[onclick="showSection('${name}')"]`)?.classList.add('active');
  $('page-title').textContent = name.charAt(0).toUpperCase() + name.slice(1);

  if (name === 'analytics')  renderAnalytics();
  if (name === 'journal')    renderJournal();
  if (name === 'settings')   populateSettings();
  if (name === 'habits')     renderHabitsList();
  if (name === 'dashboard')  renderDashboard();
}

function toggleSidebar() {
  $('sidebar').classList.toggle('collapsed');
}

// ─── RENDER ALL ───────────────────────────────────────────
function refreshAll() {
  renderDashboard();
  updateNavUser();
  updateTopbarDate();
}

function updateTopbarDate() {
  const now = new Date();
  $('today-date').textContent = now.toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' });
  $('journal-date-display').textContent = now.toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' });
}

function updateNavUser() {
  if (!state.user) return;
  const initial = (state.user.name || 'U')[0].toUpperCase();
  $('nav-avatar').textContent = initial;
  $('topbar-avatar').textContent = initial;
  $('nav-username').textContent = state.user.name;
  $('nav-streak').textContent = `🔥 ${calcStreak()} day streak`;
}

// ─── DASHBOARD ────────────────────────────────────────────
function renderDashboard() {
  const today = todayStr();
  const due = getHabitsDueToday();
  const comp = getCompletions(today);
  const doneCount = due.filter(h => comp.has(h.id)).length;
  const streak = calcStreak();
  const weekRate = calcWeeklyRate();

  $('stat-streak').textContent = streak;
  $('stat-today').textContent = `${doneCount}/${due.length}`;
  $('stat-completion').textContent = weekRate + '%';
  $('stat-total').textContent = state.habits.length;
  $('nav-streak').textContent = `🔥 ${streak} day streak`;

  // Progress bar
  const pct = due.length ? Math.round((doneCount / due.length) * 100) : 0;
  $('daily-progress-bar').style.width = pct + '%';
  $('daily-progress-text').textContent = `${doneCount} of ${due.length} complete`;

  // Today habits list
  const list = $('today-habits-list');
  if (!due.length) {
    list.innerHTML = `<div class="empty-state">
      <div class="empty-icon">◈</div>
      <p>No habits yet. Add your first ritual!</p>
      <button class="btn-secondary" onclick="openModal('add-habit-modal')">Add Habit</button>
    </div>`;
  } else {
    list.innerHTML = due.map(h => `
      <div class="habit-item-today ${comp.has(h.id) ? 'completed' : ''}" onclick="handleTodayCheck('${h.id}')">
        <div class="habit-check ${comp.has(h.id) ? 'done' : ''}"></div>
        <span class="habit-item-icon">${h.icon}</span>
        <span class="habit-item-name">${h.name}</span>
        <span class="habit-item-meta">${h.target || h.frequency}</span>
      </div>
    `).join('');
  }

  // Week heatmap
  renderWeekHeatmap();

  // Quote
  const q = QUOTES[new Date().getDay() % QUOTES.length];
  $('daily-quote').textContent = q.text;
  $('daily-quote-author').textContent = '— ' + q.author;
}

function handleTodayCheck(id) {
  toggleCompletion(id);
  renderDashboard();
  // Animate check
  setTimeout(() => renderDashboard(), 50);
}

function renderWeekHeatmap() {
  const wrap = $('week-heatmap');
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const cells = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    const comp = getCompletions(ds);
    const due = state.habits.filter(h => h.frequency === 'daily');
    const rate = due.length ? comp.size / due.length : 0;
    const cls = rate >= 0.8 ? 'rate-high' : rate >= 0.5 ? 'rate-mid' : rate > 0 ? 'rate-low' : '';
    const isToday = i === 0;
    cells.push(`
      <div class="heatmap-day">
        <div class="heatmap-day-label">${days[d.getDay()]}</div>
        <div class="heatmap-day-box ${cls} ${isToday ? 'today' : ''}">${comp.size || ''}</div>
      </div>
    `);
  }
  wrap.innerHTML = cells.join('');
}

// ─── HABITS LIST ──────────────────────────────────────────
function renderHabitsList() {
  const query  = ($('habit-search')?.value || '').toLowerCase();
  const filter = $('habit-filter')?.value || 'all';
  const grid = $('habits-grid');

  let habits = state.habits;
  if (query) habits = habits.filter(h => h.name.toLowerCase().includes(query));
  if (filter !== 'all') habits = habits.filter(h => h.category === filter);

  if (!habits.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <div class="empty-icon">◈</div>
      <p>${state.habits.length ? 'No habits match your search.' : 'No habits yet. Build your first ritual!'}</p>
      <button class="btn-secondary" onclick="openModal('add-habit-modal')">Add Habit</button>
    </div>`;
    return;
  }

  grid.innerHTML = habits.map(h => {
    const streak = calcHabitStreak(h);
    const rate = calcHabitCompletion30(h);
    return `
      <div class="habit-card" style="--card-color:${h.color}" onclick="openHabitDetail('${h.id}')">
        <div class="habit-card-top">
          <div class="habit-card-icon">${h.icon}</div>
          <div class="habit-card-actions">
            <button class="habit-action-btn" onclick="editHabit(event,'${h.id}')">✎</button>
            <button class="habit-action-btn danger" onclick="deleteHabit(event,'${h.id}')">✕</button>
          </div>
        </div>
        <div class="habit-card-name">${h.name}</div>
        <div class="habit-card-meta">
          <span class="habit-tag">${h.category}</span>
          ${h.target ? `<span class="habit-tag">${h.target}</span>` : ''}
          <span class="habit-tag">${h.frequency}</span>
        </div>
        <div class="habit-card-streak">
          <span class="streak-badge">🔥 ${streak} day streak</span>
          <div>
            <div class="mini-bar-wrap"><div class="mini-bar" style="width:${rate}%"></div></div>
            <div style="font-size:0.7rem;color:var(--text2);text-align:right;margin-top:2px">${rate}%</div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ─── ANALYTICS ────────────────────────────────────────────
function renderAnalytics() {
  // 30-day heatmap
  const grid = $('heatmap-grid');
  const cells = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    const comp = getCompletions(ds);
    const n = state.habits.length;
    const rate = n ? comp.size / n : 0;
    const lvl = rate >= 0.8 ? 'c4' : rate >= 0.6 ? 'c3' : rate >= 0.3 ? 'c2' : rate > 0 ? 'c1' : 'c0';
    cells.push(`<div class="heatmap-cell ${lvl}" title="${ds}: ${comp.size}/${n} habits"></div>`);
  }
  grid.innerHTML = cells.join('');

  // Habit bars
  const bars = $('habit-bars');
  if (!state.habits.length) {
    bars.innerHTML = '<div class="empty-state"><p>No habits yet.</p></div>';
  } else {
    bars.innerHTML = state.habits.map(h => {
      const rate = calcHabitCompletion30(h);
      return `
        <div class="habit-bar-item">
          <div class="habit-bar-label"><span>${h.icon} ${h.name}</span><span>${rate}%</span></div>
          <div class="habit-bar-bg"><div class="habit-bar-fill" style="width:${rate}%;background:${h.color}"></div></div>
        </div>
      `;
    }).join('');
  }

  // Weekly chart
  const chart = $('weekly-chart');
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const weekData = [];
  const maxVal = state.habits.length || 1;
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    const comp = getCompletions(ds);
    weekData.push({ day: days[d.getDay()], val: comp.size, pct: Math.round((comp.size / maxVal) * 100) });
  }
  chart.innerHTML = weekData.map(wd => `
    <div class="chart-bar-wrap">
      <div class="chart-bar" style="height:${Math.max(4, wd.pct)}%" data-val="${wd.val}"></div>
      <div class="chart-day-label">${wd.day}</div>
    </div>
  `).join('');
}

// ─── JOURNAL ──────────────────────────────────────────────
function renderJournal() {
  const entries = $('journal-entries-list');
  if (!state.journalEntries.length) {
    entries.innerHTML = `<div class="empty-state"><div class="empty-icon">◇</div><p>No entries yet.</p></div>`;
    return;
  }
  const moods = ['','😞','😔','😐','🙂','😄'];
  entries.innerHTML = [...state.journalEntries].reverse().map(e => `
    <div class="journal-entry">
      <div class="journal-entry-header">
        <span class="journal-entry-date">${e.date}</span>
        <span class="journal-entry-mood">${moods[e.mood] || ''}</span>
      </div>
      <div class="journal-entry-preview">${e.text.slice(0, 120)}${e.text.length > 120 ? '…' : ''}</div>
    </div>
  `).join('');
}

function selectMood(n) {
  state.selectedMood = n;
  document.querySelectorAll('.mood-btn').forEach(b => {
    b.classList.toggle('selected', parseInt(b.dataset.mood) === n);
  });
}

function saveJournalEntry() {
  const text = $('journal-text').value.trim();
  if (!text) { showToast('Write something first.', 'error'); return; }
  state.journalEntries.push({
    id: genId(),
    date: new Date().toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric', year:'numeric' }),
    text,
    mood: state.selectedMood || 3
  });
  $('journal-text').value = '';
  state.selectedMood = null;
  document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
  saveState();
  renderJournal();
  showToast('Entry saved ✓', 'success');
}

// ─── HABIT DETAIL ─────────────────────────────────────────
function openHabitDetail(id) {
  const h = state.habits.find(h => h.id === id);
  if (!h) return;
  const streak = calcHabitStreak(h);
  const rate = calcHabitCompletion30(h);
  let totalDone = 0;
  Object.values(state.completions).forEach(s => { if (s.has && s.has(id)) totalDone++; });

  // Build 28-day calendar
  const calCells = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    const done = getCompletions(ds).has(id);
    const isToday = i === 0;
    calCells.push(`<div class="cal-day ${done?'done':''} ${isToday?'today':''}" title="${ds}">${d.getDate()}</div>`);
  }

  $('detail-habit-name').textContent = `${h.icon} ${h.name}`;
  $('habit-detail-body').innerHTML = `
    <div class="detail-header">
      <div class="detail-icon">${h.icon}</div>
      <div>
        <div style="font-size:1.3rem;font-weight:600">${h.name}</div>
        <div style="color:var(--text2);font-size:0.85rem;margin-top:4px">${h.category} · ${h.frequency}${h.target ? ' · ' + h.target : ''}</div>
      </div>
    </div>
    <div class="detail-stats">
      <div class="detail-stat">
        <div class="detail-stat-val">${streak}</div>
        <div class="detail-stat-label">Day Streak</div>
      </div>
      <div class="detail-stat">
        <div class="detail-stat-val">${rate}%</div>
        <div class="detail-stat-label">30-Day Rate</div>
      </div>
      <div class="detail-stat">
        <div class="detail-stat-val">${totalDone}</div>
        <div class="detail-stat-label">Total Done</div>
      </div>
    </div>
    <div style="margin-bottom:0.8rem;font-size:0.82rem;color:var(--text2);text-transform:uppercase;letter-spacing:0.06em">Last 28 Days</div>
    <div class="detail-calendar">${calCells.join('')}</div>
  `;
  openModal('habit-detail-modal');
}

// ─── ADD / EDIT HABIT ─────────────────────────────────────
function initHabitModal() {
  // Color swatches
  const cs = $('color-swatches');
  cs.innerHTML = COLORS.map(c => `
    <div class="color-swatch-option ${c === state.selectedColor ? 'selected' : ''}"
         style="background:${c}" onclick="selectHabitColor('${c}')"></div>
  `).join('');

  // Icon grid
  const ig = $('icon-grid');
  ig.innerHTML = ICONS.map(i => `
    <div class="icon-option ${i === state.selectedIcon ? 'selected' : ''}"
         onclick="selectHabitIcon('${i}')">${i}</div>
  `).join('');
}

function selectHabitColor(c) {
  state.selectedColor = c;
  document.querySelectorAll('.color-swatch-option').forEach(el => {
    el.classList.toggle('selected', el.style.background === c || el.style.backgroundColor === c);
  });
}

function selectHabitIcon(i) {
  state.selectedIcon = i;
  document.querySelectorAll('.icon-option').forEach(el => {
    el.classList.toggle('selected', el.textContent === i);
  });
}

function saveHabit() {
  const name = $('habit-name').value.trim();
  if (!name) { showToast('Give your habit a name.', 'error'); return; }

  const editId = $('habit-edit-id').value;
  const habit = {
    id: editId || genId(),
    name,
    category: $('habit-category').value,
    frequency: $('habit-frequency').value,
    target: $('habit-target').value.trim(),
    color: state.selectedColor,
    icon: state.selectedIcon,
    reminder: $('habit-reminder').value,
    createdAt: editId ? state.habits.find(h => h.id === editId)?.createdAt : new Date().toISOString()
  };

  if (editId) {
    state.habits = state.habits.map(h => h.id === editId ? habit : h);
    showToast('Habit updated ✓', 'success');
  } else {
    state.habits.push(habit);
    showToast('Ritual created 🌟', 'success');
  }

  saveState();
  closeModal('add-habit-modal');
  renderDashboard();
  renderHabitsList();
}

function editHabit(e, id) {
  e.stopPropagation();
  const h = state.habits.find(h => h.id === id);
  if (!h) return;
  state.selectedColor = h.color;
  state.selectedIcon  = h.icon;
  openModal('add-habit-modal');
  $('habit-modal-title').textContent = 'Edit Ritual';
  $('habit-edit-id').value = id;
  $('habit-name').value = h.name;
  $('habit-category').value = h.category;
  $('habit-frequency').value = h.frequency;
  $('habit-target').value = h.target || '';
  $('habit-reminder').value = h.reminder || '07:00';
  initHabitModal();
}

function deleteHabit(e, id) {
  e.stopPropagation();
  showConfirm('Delete Habit', 'This will permanently delete this habit and all its data.', () => {
    state.habits = state.habits.filter(h => h.id !== id);
    saveState();
    renderDashboard();
    renderHabitsList();
    showToast('Habit deleted.', 'error');
  });
}

// ─── SETTINGS ─────────────────────────────────────────────
function populateSettings() {
  if (!state.user) return;
  $('settings-avatar').textContent = (state.user.name || 'U')[0].toUpperCase();
  $('settings-username-display').textContent = state.user.name;
  $('settings-email-display').textContent = state.user.email;
  $('settings-name').value = state.user.name;
  $('settings-email').value = state.user.email;
  $('theme-toggle').checked = state.settings.theme === 'light';
}

function saveProfile() {
  const name  = $('settings-name').value.trim();
  const email = $('settings-email').value.trim();
  if (!name || !email) { showToast('Fill in all fields.', 'error'); return; }
  state.user.name  = name;
  state.user.email = email;
  // update stored users
  const users = JSON.parse(localStorage.getItem('habitum_users') || '{}');
  if (users[state.user.email]) {
    users[state.user.email].name = name;
    localStorage.setItem('habitum_users', JSON.stringify(users));
  }
  saveState();
  updateNavUser();
  populateSettings();
  showToast('Profile saved ✓', 'success');
}

function toggleTheme(el) {
  const theme = el.checked ? 'light' : 'dark';
  state.settings.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  saveState();
}

function setAccent(a, a2) {
  state.settings.accent  = a;
  state.settings.accent2 = a2;
  document.documentElement.style.setProperty('--accent',  a);
  document.documentElement.style.setProperty('--accent2', a2);
  document.documentElement.style.setProperty('--gold',    a);
  document.documentElement.style.setProperty('--gold2',   a2);
  saveState();
  showToast('Accent updated ✓', 'success');
}

function applySettings() {
  if (state.settings.theme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
    $('theme-toggle') && ($('theme-toggle').checked = true);
  }
  if (state.settings.accent) {
    document.documentElement.style.setProperty('--accent',  state.settings.accent);
    document.documentElement.style.setProperty('--accent2', state.settings.accent2);
  }
}

function exportData() {
  const data = {
    user: { name: state.user?.name, email: state.user?.email },
    habits: state.habits,
    completions: Object.fromEntries(
      Object.entries(state.completions).map(([d, s]) => [d, [...s]])
    ),
    journalEntries: state.journalEntries,
    exportedAt: new Date().toISOString()
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `habitum-export-${todayStr()}.json`;
  a.click();
  showToast('Data exported ✓', 'success');
}

function confirmClear() {
  showConfirm('Clear All Data', 'This will delete ALL habits, completions, and journal entries. This cannot be undone.', () => {
    state.habits = [];
    state.completions = {};
    state.journalEntries = [];
    saveState();
    renderDashboard();
    renderHabitsList();
    showToast('All data cleared.', 'error');
  });
}

// ─── MODALS ───────────────────────────────────────────────
function openModal(id) {
  if (id === 'add-habit-modal') {
    const editId = $('habit-edit-id').value;
    if (!editId) {
      $('habit-modal-title').textContent = 'New Ritual';
      $('habit-edit-id').value = '';
      $('habit-name').value = '';
      $('habit-target').value = '';
      $('habit-reminder').value = '07:00';
      state.selectedColor = COLORS[0];
      state.selectedIcon  = ICONS[0];
    }
    initHabitModal();
  }
  $(id).classList.add('open');
}

function closeModal(id) {
  $(id).classList.remove('open');
  if (id === 'add-habit-modal') $('habit-edit-id').value = '';
}

function closeModalOutside(e, id) {
  if (e.target.id === id) closeModal(id);
}

function showConfirm(title, msg, onOk) {
  $('confirm-title').textContent = title;
  $('confirm-message').textContent = msg;
  $('confirm-ok-btn').onclick = () => { onOk(); closeModal('confirm-modal'); };
  openModal('confirm-modal');
}

// ─── TOAST ────────────────────────────────────────────────
let toastTimer;
function showToast(msg, type = '') {
  const t = $('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.classList.remove('show');
  }, 2800);
}

// ─── CONFETTI ─────────────────────────────────────────────
function launchConfetti() {
  const canvas = $('confetti-canvas');
  canvas.style.display = 'block';
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  const ctx = canvas.getContext('2d');

  const pieces = Array.from({ length: 120 }, () => ({
    x: Math.random() * canvas.width,
    y: -20,
    r: Math.random() * 6 + 3,
    d: Math.random() * 80 + 20,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    tilt: Math.random() * 10 - 5,
    tiltAngle: 0,
    tiltAngleInc: Math.random() * 0.1 + 0.04,
    vx: Math.random() * 4 - 2,
    vy: Math.random() * 3 + 2,
  }));

  let frame = 0;
  const animate = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(p => {
      ctx.beginPath();
      ctx.fillStyle = p.color;
      p.tiltAngle += p.tiltAngleInc;
      p.x += p.vx + Math.sin(frame * 0.02 + p.d) * 0.5;
      p.y += p.vy;
      p.tilt = Math.sin(p.tiltAngle) * 15;
      ctx.ellipse(p.x, p.y, p.r, p.r * 0.5, p.tilt * Math.PI / 180, 0, 2 * Math.PI);
      ctx.fill();
    });
    frame++;
    if (frame < 180) {
      requestAnimationFrame(animate);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.style.display = 'none';
    }
  };
  requestAnimationFrame(animate);
}

// ─── KEYBOARD SHORTCUTS ──────────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
    e.preventDefault();
    openModal('add-habit-modal');
  }
});

// ─── INIT ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  if (state.user) {
    $('page-login').classList.remove('active');
    $('page-app').classList.add('active');
    applySettings();
    refreshAll();
  }
  updateTopbarDate();
});