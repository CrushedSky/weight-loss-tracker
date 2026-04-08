// ===== biometrics.js — Heart Rate, Steps, Sleep =====

let bioChart = null;

// ---- Render Biometrics Page ----
function renderBiometricsPage() {
  renderBioLog();
  renderBioCharts();
  renderBioScore();
  renderBioInsights();
}

// ---- Log Biometrics ----
function logBiometrics() {
  const hr = parseFloat(el('bio-hr').value) || 0;
  const steps = parseInt(el('bio-steps').value) || 0;
  const sleep = parseFloat(el('bio-sleep').value) || 0;

  if (!hr && !steps && !sleep) { showToast('Enter at least one biometric value', '⚠️'); return; }

  if (hr && (hr < 30 || hr > 220)) { showToast('Heart rate must be 30–220 bpm', '⚠️'); return; }
  if (sleep && (sleep < 0 || sleep > 24)) { showToast('Sleep must be 0–24 hours', '⚠️'); return; }

  App.biometricsLog.push({
    id: 'b' + Date.now(),
    date: todayStr(),
    heartRate: hr,
    steps,
    sleepHours: sleep,
    ts: nowStr()
  });
  App.save();
  updateStreak();

  el('bio-hr').value = '';
  el('bio-steps').value = '';
  el('bio-sleep').value = '';

  showToast('Biometrics logged 📊');
  renderBiometricsPage();
  if (App.currentPage === 'dashboard') renderDashboard();
}

// ---- Render Log ----
function renderBioLog() {
  const listEl = el('bio-log-list');
  if (!listEl) return;
  const log = [...App.biometricsLog].sort((a,b) => new Date(b.date)-new Date(a.date)).slice(0,14);

  if (!log.length) {
    listEl.innerHTML = '<div class="empty-state"><div class="empty-icon">📱</div><p>Sync data from your Galaxy Watch to get started</p></div>';
    return;
  }

  listEl.innerHTML = log.map(b => {
    const score = calcBiometricScore(b);
    const scoreColor = score >= 80 ? 'var(--accent3)' : score >= 60 ? 'var(--accent)' : 'var(--danger)';
    return `
    <div class="entry-item">
      <span class="entry-date">${fmtDate(b.date)}</span>
      <div>
        <div class="entry-main">
          ${b.heartRate ? `❤️ ${b.heartRate} bpm` : ''} ${b.steps ? `🦶 ${b.steps.toLocaleString()} steps` : ''} ${b.sleepHours ? `😴 ${b.sleepHours}h` : ''}
        </div>
        <div class="entry-sub" style="color:${scoreColor}">Score: ${score}/100</div>
      </div>
      <button class="entry-del" onclick="deleteBioEntry('${b.id}')">✕</button>
    </div>`;
  }).join('');
}

// ---- Score Display ----
function renderBioScore() {
  const latest = App.biometricsLog.length ? App.biometricsLog[App.biometricsLog.length - 1] : null;
  const score = calcBiometricScore(latest);
  const bonus = biometricScoreToCalorieBonus(score);

  renderScoreRing('bio-score-ring-big', score, score >= 80 ? '#81c784' : score >= 60 ? '#7c5cbf' : '#ef5350');
  if (el('bio-score-num-big')) el('bio-score-num-big').textContent = score;
  if (el('bio-bonus-label')) el('bio-bonus-label').textContent = (bonus >= 0 ? '+' : '') + bonus + ' cal/day';

  // Individual bars
  if (latest) {
    const hrPct = latest.heartRate ? Math.min(100, Math.max(0, (1 - (latest.heartRate - 50) / 80) * 100)) : 0;
    const stepsPct = latest.steps ? Math.min(100, (latest.steps / 10000) * 100) : 0;
    const sleepPct = latest.sleepHours ? Math.min(100, ((latest.sleepHours >= 7 && latest.sleepHours <= 9) ? 100 : (latest.sleepHours >= 6 ? 70 : 40))) : 0;

    setBarAndVal('hr-bar', 'hr-val', hrPct, latest.heartRate ? latest.heartRate + ' bpm' : '—');
    setBarAndVal('steps-bar', 'steps-val', stepsPct, latest.steps ? latest.steps.toLocaleString() : '—');
    setBarAndVal('sleep-bar', 'sleep-val', sleepPct, latest.sleepHours ? latest.sleepHours + 'h' : '—');
  }
}

function setBarAndVal(barId, valId, pct, label) {
  const bar = el(barId);
  const val = el(valId);
  if (bar) bar.style.width = pct + '%';
  if (val) val.textContent = label;
}

// ---- Insights ----
function renderBioInsights() {
  const insEl = el('bio-insights');
  if (!insEl) return;

  const latest = App.biometricsLog.length ? App.biometricsLog[App.biometricsLog.length - 1] : null;
  if (!latest) { insEl.innerHTML = '<p class="text-muted text-sm">Log biometrics to see personalized insights.</p>'; return; }

  const tips = [];
  if (latest.heartRate > 80) tips.push('💓 Your resting heart rate is elevated. Focus on recovery, deep breathing, or an easier workout today.');
  if (latest.heartRate > 0 && latest.heartRate < 60) tips.push('💚 Great resting heart rate! This indicates good cardiovascular fitness.');
  if (latest.steps < 5000 && latest.steps > 0) tips.push('🦶 You\'re low on steps today. A 20-minute walk could add 2,000–3,000 steps.');
  if (latest.steps >= 10000) tips.push('🏆 10,000+ steps! Excellent — this boosts your daily calorie burn significantly.');
  if (latest.sleepHours < 7 && latest.sleepHours > 0) tips.push('😴 Less than 7 hours of sleep increases hunger hormones (ghrelin). Prioritize rest for weight loss.');
  if (latest.sleepHours >= 7 && latest.sleepHours <= 9) tips.push('✨ Optimal sleep! Good sleep supports fat burning and muscle preservation.');
  if (!tips.length) tips.push('📊 Your biometrics look balanced. Keep logging daily for better projection accuracy.');

  insEl.innerHTML = tips.map(t => `<div class="fact-card" style="margin-bottom:10px"><div class="fact-text">${t}</div></div>`).join('');
}

// ---- Charts ----
function renderBioCharts() {
  renderHrChart();
  renderStepsChart();
  renderSleepChart();
}

let hrChart = null, stepsChart = null, sleepChart = null;

function renderHrChart() {
  const ctx = el('hr-chart');
  if (!ctx) return;
  if (hrChart) { hrChart.destroy(); hrChart = null; }
  const log = App.biometricsLog.filter(b => b.heartRate > 0).slice(-14);
  if (!log.length) return;
  hrChart = makeLineChart(ctx, log.map(b => fmtDate(b.date)), log.map(b => b.heartRate), '#ef5350', 'Heart Rate (bpm)');
}

function renderStepsChart() {
  const ctx = el('steps-chart');
  if (!ctx) return;
  if (stepsChart) { stepsChart.destroy(); stepsChart = null; }

  // Build last 14 days
  const days = [], vals = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().split('T')[0];
    const entry = App.biometricsLog.filter(b => b.date === ds && b.steps > 0).pop();
    days.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
    vals.push(entry ? entry.steps : 0);
  }

  stepsChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: days,
      datasets: [{
        label: 'Steps',
        data: vals,
        backgroundColor: vals.map(v => v >= 10000 ? 'rgba(129,199,132,0.7)' : v >= 7500 ? 'rgba(124,92,191,0.7)' : 'rgba(255,138,101,0.6)'),
        borderWidth: 0,
        borderRadius: 5
      }]
    },
    options: baseChartOpts('Steps')
  });
}

function renderSleepChart() {
  const ctx = el('sleep-chart');
  if (!ctx) return;
  if (sleepChart) { sleepChart.destroy(); sleepChart = null; }
  const log = App.biometricsLog.filter(b => b.sleepHours > 0).slice(-14);
  if (!log.length) return;
  sleepChart = makeLineChart(ctx, log.map(b => fmtDate(b.date)), log.map(b => b.sleepHours), '#64b5f6', 'Sleep (hours)', 0, 12);
}

function makeLineChart(ctx, labels, data, color, label, yMin, yMax) {
  return new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label,
        data,
        borderColor: color,
        backgroundColor: color + '18',
        borderWidth: 2,
        pointRadius: 3,
        pointBackgroundColor: color,
        fill: true,
        tension: 0.4
      }]
    },
    options: {
      ...baseChartOpts(label),
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#606080', font: { family: 'Space Mono', size: 9 }, maxTicksLimit: 7 } },
        y: { min: yMin, max: yMax, grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#606080', font: { family: 'Space Mono', size: 10 } } }
      }
    }
  });
}

function baseChartOpts(label) {
  return {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { backgroundColor: '#1a1a26', titleColor: '#e0e0e0', bodyColor: '#a0a0b8', borderColor: '#7c5cbf', borderWidth: 1 }
    },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#606080', font: { family: 'Space Mono', size: 9 }, maxTicksLimit: 7 } },
      y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#606080', font: { family: 'Space Mono', size: 10 } } }
    }
  };
}

// ---- Delete ----
function deleteBioEntry(id) {
  App.biometricsLog = App.biometricsLog.filter(b => b.id !== id);
  App.save();
  renderBiometricsPage();
  showToast('Entry deleted', '🗑️');
}

window.renderBiometricsPage = renderBiometricsPage;
