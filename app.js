// ===== app.js — Core App Logic =====

// ---- Storage ----
const Store = {
  get(key, fallback = null) {
    try {
      const v = localStorage.getItem('wlt_' + key);
      return v !== null ? JSON.parse(v) : fallback;
    } catch { return fallback; }
  },
  set(key, val) {
    try { localStorage.setItem('wlt_' + key, JSON.stringify(val)); } catch(e) { console.warn('Storage error', e); }
  },
  remove(key) {
    try { localStorage.removeItem('wlt_' + key); } catch(e) {}
  }
};

// ---- Default Profile ----
const defaultProfile = {
  currentWeight: 185,
  targetWeight: 160,
  height: 70,
  age: 30,
  sex: 'male',
  activityLevel: 'moderate',
  dailyCalorieGoal: 1800,
  setupComplete: false,
  weightUnit: 'lbs'
};

// ---- App State ----
const App = {
  profile: Store.get('profile', defaultProfile),
  weightLog: Store.get('weightLog', []),
  bodyFatLog: Store.get('bodyFatLog', []),
  exerciseLog: Store.get('exerciseLog', []),
  nutritionLog: Store.get('nutritionLog', []),
  biometricsLog: Store.get('biometricsLog', []),
  vitamins: Store.get('vitamins', { vitaminD: 1000, vitaminC: 500, b12: 500, omega3: 1000, magnesium: 200, zinc: 10 }),
  streaks: Store.get('streaks', { currentStreak: 0, lastLogDate: null }),
  currentPage: 'dashboard',

  save() {
    Store.set('profile', this.profile);
    Store.set('weightLog', this.weightLog);
    Store.set('bodyFatLog', this.bodyFatLog);
    Store.set('exerciseLog', this.exerciseLog);
    Store.set('nutritionLog', this.nutritionLog);
    Store.set('biometricsLog', this.biometricsLog);
    Store.set('vitamins', this.vitamins);
    Store.set('streaks', this.streaks);
  }
};

// ---- Daily Health Facts ----
const FACTS = [
  "Drinking 500ml of water 30 minutes before meals can increase metabolism by 24-30% for up to 1.5 hours.",
  "Muscle burns about 6 calories/lb per day at rest, versus fat which burns only 2 calories/lb — building muscle pays off!",
  "The Stairmaster burns more calories per minute than most cardio machines due to its constant resistance against gravity.",
  "Sleeping 7-9 hours optimizes the release of growth hormone, which preserves muscle and burns fat during weight loss.",
  "Saunas at 176°F increase heart rate similarly to moderate cardio, burning 150-300 calories in 30 minutes.",
  "Protein has the highest thermic effect of food — your body burns 20-30% of protein calories just digesting it.",
  "A pound of fat contains roughly 3,500 calories. A 500-calorie daily deficit leads to ~1 lb/week of fat loss.",
  "Turmeric's curcumin compound has been shown to reduce exercise-induced inflammation and muscle soreness.",
  "Walking 10,000 steps burns approximately 400-500 calories for a 180 lb person — equivalent to a 45-min jog.",
  "Drinking coffee 30-60 minutes before exercise can improve performance by 11-12% and fat burning by up to 29%.",
  "High cortisol from chronic stress causes fat storage, particularly around the abdomen. Sauna sessions help lower cortisol.",
  "The 'afterburn' effect (EPOC) from intense exercise can elevate your metabolism for up to 38 hours post-workout.",
  "Body weight fluctuates 2-4 lbs daily from water, food, and bathroom habits — always weigh at the same time.",
  "Omega-3 fatty acids reduce inflammation and have been shown to help preserve muscle mass during calorie restriction.",
  "Intermittent fasting may enhance fat oxidation by depleting glycogen stores, forcing the body to use fat for fuel.",
  "Vitamin D deficiency is linked to higher body fat percentage — optimal levels support fat metabolism.",
  "Eating protein at breakfast (30g+) significantly reduces cravings and total calorie intake throughout the day.",
  "Green tea extract combined with exercise increases fat oxidation by 17% compared to exercise alone.",
  "High-intensity interval training (HIIT) can produce similar results to moderate cardio in 40% less time.",
  "Magnesium supports over 300 enzymatic reactions including those involved in glucose metabolism and energy production."
];

function getDailyFact() {
  const idx = new Date().getDate() % FACTS.length;
  return FACTS[idx];
}

// ---- BMR & TDEE Calculations ----
function calcBMR(profile) {
  const { currentWeight, height, age, sex } = profile;
  // Mifflin-St Jeor
  const w = currentWeight * 0.453592; // lbs to kg
  const h = height * 2.54; // in to cm
  if (sex === 'male') return 10 * w + 6.25 * h - 5 * age + 5;
  return 10 * w + 6.25 * h - 5 * age - 161;
}

function calcTDEE(bmr, activityLevel) {
  const multipliers = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, veryActive: 1.9 };
  return bmr * (multipliers[activityLevel] || 1.55);
}

function calcDailyDeficit(profile, exerciseCalories = 0, vitaminBonus = 0) {
  const bmr = calcBMR(profile);
  const tdee = calcTDEE(bmr, profile.activityLevel);
  const totalBurn = tdee + exerciseCalories + vitaminBonus;
  const intake = profile.dailyCalorieGoal;
  return totalBurn - intake; // positive = deficit (losing weight)
}

// ---- Projection ----
function calcProjection(profile, exerciseCalories = 0, vitaminBonus = 0, biometricBonus = 0) {
  const start = profile.currentWeight;
  const target = profile.targetWeight;
  const deficit = calcDailyDeficit(profile, exerciseCalories, vitaminBonus) + biometricBonus;

  if (deficit <= 0) return { weeks: Infinity, lbsPerWeek: 0, deficitPerDay: deficit, reachDate: null };

  const lbsPerDay = deficit / 3500;
  const lbsPerWeek = lbsPerDay * 7;
  const totalLbs = Math.abs(start - target);
  const days = totalLbs / lbsPerDay;
  const reachDate = new Date();
  reachDate.setDate(reachDate.getDate() + Math.round(days));

  return {
    weeks: Math.ceil(days / 7),
    lbsPerWeek: lbsPerWeek.toFixed(2),
    deficitPerDay: Math.round(deficit),
    reachDate: reachDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    totalDays: Math.round(days)
  };
}

// ---- Biometric Score ----
function calcBiometricScore(entry) {
  if (!entry) return 50;
  let score = 0;
  const { heartRate, steps, sleepHours } = entry;

  // Heart rate (resting) — optimal 50–70 bpm
  if (heartRate > 0) {
    if (heartRate < 60) score += 30;
    else if (heartRate <= 70) score += 25;
    else if (heartRate <= 80) score += 18;
    else score += 10;
  } else score += 20;

  // Steps — optimal 8000+
  if (steps > 0) {
    if (steps >= 10000) score += 40;
    else if (steps >= 8000) score += 32;
    else if (steps >= 5000) score += 20;
    else score += 10;
  } else score += 20;

  // Sleep — optimal 7–9 hours
  if (sleepHours > 0) {
    if (sleepHours >= 7 && sleepHours <= 9) score += 30;
    else if (sleepHours >= 6) score += 22;
    else score += 12;
  } else score += 20;

  return Math.min(100, score);
}

function biometricScoreToCalorieBonus(score) {
  // Score 50–100 → -50 to +150 calorie bonus (better score = more deficit)
  return Math.round((score - 50) * 4);
}

// ---- Average recent exercise ----
function getRecentExerciseCalories(log, days = 7) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const recent = log.filter(e => new Date(e.date) >= cutoff);
  if (!recent.length) return 0;
  const total = recent.reduce((s, e) => s + (e.caloriesBurned || 0), 0);
  return total / days; // average per day
}

// ---- Vitamin bonus ----
function calcVitaminBonus(vitamins) {
  let bonus = 0;
  if (vitamins.vitaminD >= 1000) bonus += 15;
  if (vitamins.omega3 >= 1000) bonus += 20;
  if (vitamins.b12 >= 500) bonus += 10;
  if (vitamins.magnesium >= 200) bonus += 10;
  return bonus;
}

// ---- Build Weight Projection Data ----
function buildProjectionData(profile, weekCount = 16, exerciseCal = 0, vitaminBonus = 0, biometricBonus = 0) {
  const labels = [];
  const weights = [];
  const deficit = calcDailyDeficit(profile, exerciseCal, vitaminBonus) + biometricBonus;
  const lbsPerWeek = (deficit / 3500) * 7;

  let w = profile.currentWeight;
  for (let i = 0; i <= weekCount; i++) {
    labels.push(`Wk ${i}`);
    weights.push(+w.toFixed(1));
    w = Math.max(profile.targetWeight - 2, w - lbsPerWeek);
  }
  return { labels, weights };
}

// ---- Streak Logic ----
function updateStreak() {
  const today = new Date().toDateString();
  const s = App.streaks;
  if (s.lastLogDate === today) return;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (s.lastLogDate === yesterday.toDateString()) s.currentStreak++;
  else if (s.lastLogDate !== today) s.currentStreak = 1;
  s.lastLogDate = today;
  App.save();
}

// ---- Toast Notification ----
function showToast(msg, emoji = '✅') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = emoji + '  ' + msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

// ---- Date Helpers ----
function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function todayStr() {
  return new Date().toISOString().split('T')[0];
}

function nowStr() {
  return new Date().toISOString();
}

// ---- Navigation ----
function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const pageEl = document.getElementById('page-' + page);
  const navEl = document.querySelector(`.nav-btn[data-page="${page}"]`);
  if (pageEl) pageEl.classList.add('active');
  if (navEl) navEl.classList.add('active');
  App.currentPage = page;
  renderPage(page);
}

function renderPage(page) {
  switch(page) {
    case 'dashboard': renderDashboard(); break;
    case 'exercise':  window.renderExercisePage && window.renderExercisePage(); break;
    case 'nutrition': window.renderNutritionPage && window.renderNutritionPage(); break;
    case 'biometrics': window.renderBiometricsPage && window.renderBiometricsPage(); break;
    case 'settings': renderSettingsPage(); break;
  }
}

// ---- Dashboard Charts ----
let dashWeightChart = null;
let dashProjectionChart = null;

function renderDashboard() {
  const p = App.profile;

  // Fact
  el('fact-text').textContent = getDailyFact();

  // Update date
  el('header-date').textContent = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  // Metrics
  const latestWeight = App.weightLog.length ? App.weightLog[App.weightLog.length - 1].weight : p.currentWeight;
  const prevWeight = App.weightLog.length > 1 ? App.weightLog[App.weightLog.length - 2].weight : latestWeight;
  const weightChange = latestWeight - prevWeight;

  el('dash-weight').textContent = latestWeight.toFixed(1);
  const wcEl = el('dash-weight-change');
  wcEl.textContent = (weightChange >= 0 ? '+' : '') + weightChange.toFixed(1) + ' lbs';
  wcEl.className = 'card-change ' + (weightChange <= 0 ? 'positive' : 'negative');

  // Goal progress
  const startW = p.currentWeight;
  const totalLoss = startW - p.targetWeight;
  const currentLoss = startW - latestWeight;
  const pct = totalLoss > 0 ? Math.min(100, Math.max(0, (currentLoss / totalLoss) * 100)) : 0;
  el('goal-progress-bar').style.width = pct.toFixed(0) + '%';
  el('goal-progress-pct').textContent = pct.toFixed(0) + '%';
  el('goal-target').textContent = p.targetWeight + ' lbs';
  el('goal-current-lbs').textContent = latestWeight.toFixed(1) + ' lbs';

  // Projection
  const exCal = getRecentExerciseCalories(App.exerciseLog);
  const vitBonus = calcVitaminBonus(App.vitamins);
  const latestBio = App.biometricsLog.length ? App.biometricsLog[App.biometricsLog.length - 1] : null;
  const bioScore = calcBiometricScore(latestBio);
  const bioBonus = biometricScoreToCalorieBonus(bioScore);
  const proj = calcProjection(p, exCal, vitBonus, bioBonus);

  el('proj-weeks').textContent = proj.weeks === Infinity ? '—' : proj.weeks;
  el('proj-date').textContent = proj.reachDate || '—';
  el('proj-deficit').textContent = proj.deficitPerDay > 0 ? proj.deficitPerDay : 0;
  el('proj-weekly').textContent = proj.lbsPerWeek > 0 ? proj.lbsPerWeek : '0.00';

  // Biometric score ring
  renderScoreRing('bio-score-ring', bioScore, '#7c5cbf');
  el('bio-score-val').textContent = bioScore;

  // Streak dots
  renderStreakDots();

  // Charts
  renderWeightChart();
  renderProjectionChart(proj, exCal, vitBonus, bioBonus);

  // Today's calories
  const todayNutrition = App.nutritionLog.filter(n => n.date === todayStr());
  const todayCals = todayNutrition.reduce((s, n) => s + (n.calories || 0), 0);
  el('today-cals').textContent = todayCals;
  el('cal-goal').textContent = p.dailyCalorieGoal;

  const calPct = Math.min(100, (todayCals / p.dailyCalorieGoal) * 100);
  el('cal-progress-bar').style.width = calPct + '%';
  el('cal-progress-bar').style.background = calPct > 110
    ? 'linear-gradient(90deg, #ef5350, #b71c1c)'
    : calPct > 90
    ? 'linear-gradient(90deg, #ff8a65, #e64a19)'
    : 'linear-gradient(90deg, var(--primary), var(--primary-l))';
}

function renderScoreRing(svgId, score, color) {
  const svg = el(svgId);
  if (!svg) return;
  const r = 36, c = 45;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  svg.innerHTML = `
    <svg width="90" height="90" viewBox="0 0 90 90">
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="8"/>
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${color}" stroke-width="8"
        stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}"
        stroke-linecap="round"
        style="transition: stroke-dasharray 0.8s cubic-bezier(0.4,0,0.2,1); transform: rotate(-90deg); transform-origin: center;"/>
    </svg>`;
}

function renderStreakDots() {
  const wrap = el('streak-dots');
  if (!wrap) return;
  const streak = App.streaks.currentStreak;
  wrap.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const d = document.createElement('div');
    d.className = 'streak-dot' + (i < streak ? ' done' : '');
    const day = ['S','M','T','W','T','F','S'][(new Date().getDay() - (6 - i) + 7) % 7];
    d.textContent = day;
    wrap.appendChild(d);
  }
}

function renderWeightChart() {
  const ctx = el('weight-chart');
  if (!ctx) return;
  const log = App.weightLog.slice(-14);

  if (dashWeightChart) { dashWeightChart.destroy(); dashWeightChart = null; }

  if (!log.length) {
    ctx.parentElement.innerHTML = '<div class="empty-state"><div class="empty-icon">📉</div><p>Log your weight to see the chart</p></div>';
    return;
  }

  const labels = log.map(e => fmtDate(e.date));
  const data = log.map(e => e.weight);

  dashWeightChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Weight (lbs)',
        data,
        borderColor: '#7c5cbf',
        backgroundColor: 'rgba(124,92,191,0.12)',
        borderWidth: 2.5,
        pointBackgroundColor: '#9b7dd4',
        pointRadius: 4,
        pointHoverRadius: 6,
        fill: true,
        tension: 0.4
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { backgroundColor: '#1a1a26', titleColor: '#e0e0e0', bodyColor: '#a0a0b8', borderColor: '#7c5cbf', borderWidth: 1 } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#606080', font: { family: 'Space Mono', size: 10 } } },
        y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#606080', font: { family: 'Space Mono', size: 10 } } }
      }
    }
  });
}

function renderProjectionChart(proj, exCal, vitBonus, bioBonus) {
  const ctx = el('projection-chart');
  if (!ctx) return;
  if (dashProjectionChart) { dashProjectionChart.destroy(); dashProjectionChart = null; }

  const pd = buildProjectionData(App.profile, 16, exCal, vitBonus, bioBonus);

  // Also build a "no-exercise" line
  const pdBase = buildProjectionData(App.profile, 16, 0, 0, 0);

  dashProjectionChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: pd.labels,
      datasets: [
        {
          label: 'With Exercise & Vitamins',
          data: pd.weights,
          borderColor: '#7c5cbf',
          backgroundColor: 'rgba(124,92,191,0.08)',
          borderWidth: 2.5,
          pointRadius: 2,
          fill: true,
          tension: 0.4
        },
        {
          label: 'Baseline',
          data: pdBase.weights,
          borderColor: '#ff8a65',
          borderWidth: 1.5,
          borderDash: [5, 5],
          pointRadius: 0,
          fill: false,
          tension: 0.4
        },
        {
          label: 'Target',
          data: Array(pd.labels.length).fill(App.profile.targetWeight),
          borderColor: '#81c784',
          borderWidth: 1,
          borderDash: [3, 3],
          pointRadius: 0,
          fill: false
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: true, labels: { color: '#a0a0b8', font: { family: 'Syne', size: 11 }, boxWidth: 12 } },
        tooltip: { backgroundColor: '#1a1a26', titleColor: '#e0e0e0', bodyColor: '#a0a0b8', borderColor: '#7c5cbf', borderWidth: 1 }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#606080', font: { family: 'Space Mono', size: 9 }, maxTicksLimit: 8 } },
        y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#606080', font: { family: 'Space Mono', size: 10 } } }
      }
    }
  });
}

// ---- Log Weight ----
function logWeight() {
  const input = el('input-weight');
  const val = parseFloat(input.value);
  if (!val || val < 50 || val > 700) { showToast('Enter a valid weight (50–700 lbs)', '⚠️'); return; }
  App.weightLog.push({ date: todayStr(), weight: val, ts: nowStr() });
  App.profile.currentWeight = val;
  App.save();
  updateStreak();
  input.value = '';
  renderDashboard();
  showToast('Weight logged: ' + val + ' lbs');
}

function logBodyFat() {
  const input = el('input-bf');
  const val = parseFloat(input.value);
  if (!val || val < 3 || val > 60) { showToast('Enter a valid body fat % (3–60)', '⚠️'); return; }
  App.bodyFatLog.push({ date: todayStr(), pct: val, ts: nowStr() });
  App.save();
  input.value = '';
  showToast('Body fat logged: ' + val + '%');
  el('current-bf').textContent = val.toFixed(1) + '%';
}

// ---- Settings Page ----
function renderSettingsPage() {
  const p = App.profile;
  const fields = ['set-weight','set-target','set-height','set-age','set-calories'];
  const keys   = ['currentWeight','targetWeight','height','age','dailyCalorieGoal'];
  fields.forEach((f, i) => { const el2 = el(f); if (el2) el2.value = p[keys[i]] || ''; });

  const sexEl = el('set-sex');
  if (sexEl) sexEl.value = p.sex || 'male';
  const actEl = el('set-activity');
  if (actEl) actEl.value = p.activityLevel || 'moderate';

  // Display BMR/TDEE
  const bmr = calcBMR(p);
  const tdee = calcTDEE(bmr, p.activityLevel);
  if (el('set-bmr')) el('set-bmr').textContent = Math.round(bmr) + ' kcal/day';
  if (el('set-tdee')) el('set-tdee').textContent = Math.round(tdee) + ' kcal/day';
}

function saveSettings() {
  const p = App.profile;
  p.currentWeight   = parseFloat(el('set-weight').value)   || p.currentWeight;
  p.targetWeight    = parseFloat(el('set-target').value)    || p.targetWeight;
  p.height          = parseFloat(el('set-height').value)    || p.height;
  p.age             = parseInt(el('set-age').value)         || p.age;
  p.dailyCalorieGoal= parseInt(el('set-calories').value)    || p.dailyCalorieGoal;
  p.sex             = el('set-sex').value;
  p.activityLevel   = el('set-activity').value;
  p.setupComplete   = true;
  App.save();
  showToast('Profile saved!');
  renderSettingsPage();
}

// ---- Reset ----
function resetAllData() {
  if (!confirm('Reset all data? This cannot be undone.')) return;
  ['profile','weightLog','bodyFatLog','exerciseLog','nutritionLog','biometricsLog','vitamins','streaks'].forEach(k => Store.remove(k));
  location.reload();
}

// ---- Helpers ----
function el(id) { return document.getElementById(id); }

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
  // Register service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js').catch(e => console.warn('SW error', e));
  }

  // Nav buttons
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.page));
  });

  // Log weight button
  const logBtn = el('btn-log-weight');
  if (logBtn) logBtn.addEventListener('click', logWeight);

  // Log BF button
  const bfBtn = el('btn-log-bf');
  if (bfBtn) bfBtn.addEventListener('click', logBodyFat);

  // Settings save
  const saveBtn = el('btn-save-settings');
  if (saveBtn) saveBtn.addEventListener('click', saveSettings);

  const resetBtn = el('btn-reset');
  if (resetBtn) resetBtn.addEventListener('click', resetAllData);

  // Initial render
  navigateTo('dashboard');
});
