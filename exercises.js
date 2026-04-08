// ===== exercises.js — Stairmaster & Sauna Tracking =====

// Calorie burn formulas
function calcStairmasterCalories(durationMin, level, weightLbs) {
  // MET value scales with level (level 1–20)
  const met = 4 + (level / 20) * 7; // 4–11 MET
  const weightKg = (weightLbs || 185) * 0.453592;
  return Math.round((met * weightKg * (durationMin / 60)));
}

function calcSaunaCalories(durationMin, tempF) {
  // Base 8 cal/min, higher temp increases burn
  const base = 8;
  const tempBonus = Math.max(0, (tempF - 160) / 40); // bonus for temps 160–200F
  return Math.round(durationMin * (base + tempBonus * 2));
}

// ---- Render Exercise Page ----
function renderExercisePage() {
  renderExerciseLog();
  renderExerciseStats();
}

function renderExerciseLog() {
  const log = App.exerciseLog;
  const listEl = el('exercise-list');
  if (!listEl) return;

  if (!log.length) {
    listEl.innerHTML = '<div class="empty-state"><div class="empty-icon">🏃</div><p>No exercises logged yet. Add your first session!</p></div>';
    return;
  }

  const sorted = [...log].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 20);
  listEl.innerHTML = sorted.map(e => `
    <div class="entry-item">
      <span class="entry-date">${fmtDate(e.date)}</span>
      <div>
        <div class="entry-main">${e.type === 'stairmaster' ? '🪜' : '🧖'} ${e.type === 'stairmaster' ? 'Stairmaster' : 'Sauna'} — ${e.duration} min ${e.type === 'stairmaster' ? `· Lvl ${e.level}` : `· ${e.temperature}°F`}</div>
        <div class="entry-sub text-accent">${e.caloriesBurned} cal burned${e.notes ? ' · ' + e.notes : ''}</div>
      </div>
      <button class="entry-del" onclick="deleteExercise('${e.id}')">✕</button>
    </div>`).join('');
}

function renderExerciseStats() {
  const log = App.exerciseLog;

  // Weekly totals
  const cutoff7 = new Date(); cutoff7.setDate(cutoff7.getDate() - 7);
  const week = log.filter(e => new Date(e.date) >= cutoff7);
  const weekCals = week.reduce((s, e) => s + e.caloriesBurned, 0);
  const weekMins = week.reduce((s, e) => s + e.duration, 0);
  const stairmasterSessions = week.filter(e => e.type === 'stairmaster').length;
  const saunaSessions = week.filter(e => e.type === 'sauna').length;

  if (el('ex-week-cals')) el('ex-week-cals').textContent = weekCals;
  if (el('ex-week-mins')) el('ex-week-mins').textContent = weekMins;
  if (el('ex-stairmaster-sessions')) el('ex-stairmaster-sessions').textContent = stairmasterSessions;
  if (el('ex-sauna-sessions')) el('ex-sauna-sessions').textContent = saunaSessions;

  renderExerciseChart();
}

let exerciseChart = null;

function renderExerciseChart() {
  const ctx = el('exercise-chart');
  if (!ctx) return;
  if (exerciseChart) { exerciseChart.destroy(); exerciseChart = null; }

  const log = App.exerciseLog;
  if (!log.length) return;

  // Build last 14 days
  const days = [];
  const cals = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().split('T')[0];
    const dayLog = log.filter(e => e.date === ds);
    days.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
    cals.push(dayLog.reduce((s, e) => s + e.caloriesBurned, 0));
  }

  exerciseChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: days,
      datasets: [{
        label: 'Calories Burned',
        data: cals,
        backgroundColor: cals.map(c => c > 0 ? 'rgba(124,92,191,0.7)' : 'rgba(255,255,255,0.04)'),
        borderColor: cals.map(c => c > 0 ? '#7c5cbf' : 'transparent'),
        borderWidth: 1,
        borderRadius: 6
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { backgroundColor: '#1a1a26', titleColor: '#e0e0e0', bodyColor: '#ff8a65', borderColor: '#7c5cbf', borderWidth: 1 } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#606080', font: { family: 'Space Mono', size: 9 }, maxTicksLimit: 7 } },
        y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#606080', font: { family: 'Space Mono', size: 10 } } }
      }
    }
  });
}

// ---- Log Stairmaster ----
function logStairmaster() {
  const dur = parseInt(el('sm-duration').value);
  const lvl = parseInt(el('sm-level').value);
  const notes = el('sm-notes').value.trim();

  if (!dur || dur < 1 || dur > 180) { showToast('Enter duration 1–180 min', '⚠️'); return; }
  if (!lvl || lvl < 1 || lvl > 20) { showToast('Enter level 1–20', '⚠️'); return; }

  const cals = calcStairmasterCalories(dur, lvl, App.profile.currentWeight);

  App.exerciseLog.push({
    id: 'e' + Date.now(),
    date: todayStr(),
    type: 'stairmaster',
    duration: dur,
    level: lvl,
    caloriesBurned: cals,
    notes,
    ts: nowStr()
  });
  App.save();
  updateStreak();

  el('sm-duration').value = '';
  el('sm-notes').value = '';
  showToast(`Stairmaster logged: ${cals} cal burned 🔥`);
  renderExercisePage();
}

// ---- Log Sauna ----
function logSauna() {
  const dur = parseInt(el('sauna-duration').value);
  const temp = parseInt(el('sauna-temp').value) || 180;
  const notes = el('sauna-notes').value.trim();

  if (!dur || dur < 1 || dur > 60) { showToast('Enter sauna duration 1–60 min', '⚠️'); return; }

  const cals = calcSaunaCalories(dur, temp);

  App.exerciseLog.push({
    id: 'e' + Date.now(),
    date: todayStr(),
    type: 'sauna',
    duration: dur,
    temperature: temp,
    caloriesBurned: cals,
    notes,
    ts: nowStr()
  });
  App.save();

  el('sauna-duration').value = '';
  el('sauna-notes').value = '';
  showToast(`Sauna session logged: ${cals} cal burned 🧖`);
  renderExercisePage();
}

// ---- Delete Exercise ----
function deleteExercise(id) {
  App.exerciseLog = App.exerciseLog.filter(e => e.id !== id);
  App.save();
  renderExercisePage();
  showToast('Entry deleted', '🗑️');
}

// ---- Live calorie preview ----
function updateSmCalPreview() {
  const dur = parseInt(el('sm-duration')?.value) || 0;
  const lvl = parseInt(el('sm-level')?.value) || 8;
  const preview = el('sm-cal-preview');
  if (!preview) return;
  if (dur > 0) {
    const c = calcStairmasterCalories(dur, lvl, App.profile.currentWeight);
    preview.textContent = `≈ ${c} calories`;
    preview.style.color = 'var(--accent)';
  } else {
    preview.textContent = '';
  }
}

function updateSaunaCalPreview() {
  const dur = parseInt(el('sauna-duration')?.value) || 0;
  const temp = parseInt(el('sauna-temp')?.value) || 180;
  const preview = el('sauna-cal-preview');
  if (!preview) return;
  if (dur > 0) {
    const c = calcSaunaCalories(dur, temp);
    preview.textContent = `≈ ${c} calories`;
    preview.style.color = 'var(--accent)';
  } else {
    preview.textContent = '';
  }
}

// Attach live preview listeners after DOM loads
document.addEventListener('DOMContentLoaded', () => {
  ['sm-duration','sm-level'].forEach(id => {
    const el2 = el(id); if (el2) el2.addEventListener('input', updateSmCalPreview);
  });
  ['sauna-duration','sauna-temp'].forEach(id => {
    const el2 = el(id); if (el2) el2.addEventListener('input', updateSaunaCalPreview);
  });
});

window.renderExercisePage = renderExercisePage;
