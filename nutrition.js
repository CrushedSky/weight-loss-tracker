// ===== nutrition.js — Meal Planning, Calories, Vitamins =====

let allMeals = [];

// ---- Load meals ----
async function loadMeals() {
  try {
    const r = await fetch('./data/sample-meals.json');
    allMeals = await r.json();
  } catch(e) {
    allMeals = getBuiltinMeals();
  }
}

function getBuiltinMeals() {
  return [
    { id:'m1', name:'Protein Power Bowl', emoji:'🥗', type:'lunch', calories:480, protein:42, carbs:35, fat:18,
      ingredients:[{item:'Grilled chicken breast',amount:'180g',calories:220},{item:'Brown rice',amount:'100g',calories:130},{item:'Steamed broccoli',amount:'150g',calories:45},{item:'Cherry tomatoes',amount:'80g',calories:20},{item:'Olive oil',amount:'1 tbsp',calories:65}],
      spices:['Turmeric','Black pepper','Garlic powder','Cumin'],
      flavorNotes:'Earthy and warming with subtle heat. Turmeric adds anti-inflammatory benefits.',
      prepTime:20, bulk:true },
    { id:'m2', name:'Greek Yogurt Parfait', emoji:'🫙', type:'breakfast', calories:285, protein:22, carbs:38, fat:6,
      ingredients:[{item:'Greek yogurt (0% fat)',amount:'200g',calories:110},{item:'Mixed berries',amount:'100g',calories:55},{item:'Rolled oats',amount:'40g',calories:90},{item:'Honey',amount:'1 tsp',calories:21}],
      spices:['Cinnamon','Vanilla extract'],
      flavorNotes:'Sweet and creamy with tangy berry notes. Cinnamon helps regulate blood sugar.',
      prepTime:5, bulk:false },
    { id:'m3', name:'Turkey Veggie Stir-Fry', emoji:'🥘', type:'dinner', calories:520, protein:48, carbs:40, fat:16,
      ingredients:[{item:'Ground turkey 93% lean',amount:'200g',calories:240},{item:'Bell peppers',amount:'200g',calories:55},{item:'Quinoa',amount:'80g',calories:120}],
      spices:['Ginger','Garlic','Red pepper flakes'],
      flavorNotes:'Bold umami with Asian aromatics. Ginger aids digestion.',
      prepTime:25, bulk:true },
    { id:'m4', name:'Baked Salmon & Asparagus', emoji:'🐟', type:'dinner', calories:445, protein:46, carbs:12, fat:24,
      ingredients:[{item:'Salmon fillet',amount:'170g',calories:300},{item:'Asparagus',amount:'200g',calories:40},{item:'Lemon',amount:'1',calories:20},{item:'Olive oil',amount:'1 tbsp',calories:65}],
      spices:['Dill','Paprika','Lemon pepper','Rosemary'],
      flavorNotes:'Light, fresh, and herbaceous. Rich omega-3s support metabolism.',
      prepTime:30, bulk:false },
    { id:'m5', name:'Overnight Oats', emoji:'🌾', type:'breakfast', calories:340, protein:18, carbs:52, fat:8,
      ingredients:[{item:'Rolled oats',amount:'80g',calories:180},{item:'Almond milk',amount:'200ml',calories:30},{item:'Protein powder',amount:'25g',calories:100},{item:'Banana',amount:'1 medium',calories:90}],
      spices:['Cinnamon','Nutmeg','Cardamom'],
      flavorNotes:'Creamy and sweet. Cardamom adds exotic floral notes with banana.',
      prepTime:5, bulk:true },
    { id:'m6', name:'Chickpea Veggie Wrap', emoji:'🌯', type:'lunch', calories:390, protein:18, carbs:58, fat:10,
      ingredients:[{item:'Whole wheat tortilla',amount:'1 large',calories:130},{item:'Chickpeas',amount:'120g',calories:140},{item:'Spinach',amount:'60g',calories:15},{item:'Hummus',amount:'40g',calories:93}],
      spices:["Za'atar",'Sumac','Cumin','Lemon juice'],
      flavorNotes:"Mediterranean-inspired with tangy sumac and herby za'atar. High fiber.",
      prepTime:10, bulk:true }
  ];
}

// ---- Render Nutrition Page ----
async function renderNutritionPage() {
  if (!allMeals.length) await loadMeals();
  renderMealCards();
  renderNutritionLog();
  renderVitaminPanel();
  renderNutritionStats();
  renderGroceryList();
}

function renderMealCards() {
  const wrap = el('meal-cards');
  if (!wrap) return;

  const filter = el('meal-filter')?.value || 'all';
  const meals = filter === 'all' ? allMeals : allMeals.filter(m => m.type === filter || (filter === 'bulk' && m.bulk));

  wrap.innerHTML = meals.map(m => `
    <div class="meal-card" id="meal-${m.id}">
      <div class="meal-card-header" onclick="toggleMealCard('${m.id}')">
        <span class="meal-emoji">${m.emoji}</span>
        <div class="meal-info">
          <div class="meal-name">${m.name}</div>
          <div class="meal-cal">${m.calories} kcal · P${m.protein}g C${m.carbs}g F${m.fat}g · ${m.prepTime}min prep</div>
        </div>
        <span class="meal-expand-btn">▾</span>
      </div>
      <div class="meal-body">
        <div class="meal-body-inner">
          <div class="meal-ingredients">
            <strong>Ingredients:</strong><br>
            ${m.ingredients.map(i => `${i.item} <span class="text-muted">(${i.amount} · ${i.calories} cal)</span>`).join('<br>')}
          </div>
          ${m.spices?.length ? `
          <div class="spice-notes">
            <div class="spice-label">🌶️ Spices & Flavor</div>
            <strong>${m.spices.join(', ')}</strong><br>
            <span class="text-muted" style="font-size:0.8rem">${m.flavorNotes}</span>
          </div>` : ''}
          <div class="flex gap-8 mt-16">
            <button class="btn btn-primary btn-sm" onclick="logMealToday('${m.id}')">+ Log Today</button>
            ${m.bulk ? '<span class="badge badge-green">Bulk-friendly</span>' : ''}
            <span class="badge badge-blue">${m.type}</span>
          </div>
        </div>
      </div>
    </div>`).join('');
}

function toggleMealCard(id) {
  const card = el('meal-' + id);
  if (!card) return;
  card.classList.toggle('expanded');
}

function logMealToday(mealId) {
  const meal = allMeals.find(m => m.id === mealId);
  if (!meal) return;
  App.nutritionLog.push({
    id: 'n' + Date.now(),
    date: todayStr(),
    mealId,
    name: meal.name,
    emoji: meal.emoji,
    calories: meal.calories,
    protein: meal.protein,
    carbs: meal.carbs,
    fat: meal.fat,
    ts: nowStr()
  });
  App.save();
  showToast(`${meal.emoji} ${meal.name} logged — ${meal.calories} cal`);
  renderNutritionStats();
  renderNutritionLog();
  // Update dashboard if visible
  if (App.currentPage === 'dashboard') renderDashboard();
}

function renderNutritionLog() {
  const listEl = el('nutrition-log-list');
  if (!listEl) return;
  const todayLog = App.nutritionLog.filter(n => n.date === todayStr());
  if (!todayLog.length) {
    listEl.innerHTML = '<div class="empty-state" style="padding:20px"><div class="empty-icon">🍽️</div><p>No meals logged today</p></div>';
    return;
  }
  listEl.innerHTML = todayLog.map(n => `
    <div class="entry-item">
      <span style="font-size:1.3rem">${n.emoji}</span>
      <div>
        <div class="entry-main">${n.name}</div>
        <div class="entry-sub text-accent">${n.calories} cal · P${n.protein}g C${n.carbs}g F${n.fat}g</div>
      </div>
      <button class="entry-del" onclick="deleteMealLog('${n.id}')">✕</button>
    </div>`).join('');
}

function deleteMealLog(id) {
  App.nutritionLog = App.nutritionLog.filter(n => n.id !== id);
  App.save();
  renderNutritionStats();
  renderNutritionLog();
  showToast('Meal removed', '🗑️');
}

function renderNutritionStats() {
  const todayLog = App.nutritionLog.filter(n => n.date === todayStr());
  const totCal = todayLog.reduce((s,n) => s+n.calories, 0);
  const totProt = todayLog.reduce((s,n) => s+n.protein, 0);
  const totCarbs = todayLog.reduce((s,n) => s+n.carbs, 0);
  const totFat = todayLog.reduce((s,n) => s+n.fat, 0);

  if (el('nut-cals')) el('nut-cals').textContent = totCal;
  if (el('nut-protein')) el('nut-protein').textContent = totProt + 'g';
  if (el('nut-carbs')) el('nut-carbs').textContent = totCarbs + 'g';
  if (el('nut-fat')) el('nut-fat').textContent = totFat + 'g';

  const goal = App.profile.dailyCalorieGoal;
  const pct = Math.min(100, (totCal / goal) * 100);
  if (el('nut-cal-bar')) el('nut-cal-bar').style.width = pct + '%';
  if (el('nut-cal-goal')) el('nut-cal-goal').textContent = goal;
  if (el('nut-cal-remain')) el('nut-cal-remain').textContent = Math.max(0, goal - totCal);
}

// ---- Vitamins ----
const VITAMINS = [
  { key:'vitaminD', icon:'☀️', name:'Vitamin D', unit:'IU', max:4000, rda:600, benefit:'Supports fat metabolism and immune function' },
  { key:'vitaminC', icon:'🍊', name:'Vitamin C', unit:'mg', max:2000, rda:90, benefit:'Antioxidant; reduces exercise oxidative stress' },
  { key:'b12', icon:'⚡', name:'Vitamin B12', unit:'mcg', max:1000, rda:2.4, benefit:'Essential for energy metabolism and nerve function' },
  { key:'omega3', icon:'🐠', name:'Omega-3', unit:'mg', max:3000, rda:1000, benefit:'Reduces inflammation; preserves muscle during deficit' },
  { key:'magnesium', icon:'🔋', name:'Magnesium', unit:'mg', max:420, rda:400, benefit:'Supports 300+ enzyme reactions including glucose metabolism' },
  { key:'zinc', icon:'🛡️', name:'Zinc', unit:'mg', max:40, rda:11, benefit:'Immune support; important for testosterone and metabolism' }
];

function renderVitaminPanel() {
  const wrap = el('vitamin-list');
  if (!wrap) return;
  const v = App.vitamins;
  wrap.innerHTML = VITAMINS.map(vit => {
    const val = v[vit.key] || 0;
    const pct = Math.min(100, (val / vit.rda) * 100);
    const color = pct >= 100 ? 'var(--accent3)' : pct >= 50 ? 'var(--accent)' : 'var(--danger)';
    return `
    <div class="vitamin-row">
      <span class="vitamin-icon">${vit.icon}</span>
      <div class="vitamin-info">
        <div class="vitamin-name">${vit.name}</div>
        <div class="vitamin-amount">${val} ${vit.unit} / RDA: ${vit.rda} ${vit.unit}</div>
        <div class="progress-bar-wrap" style="margin-top:4px">
          <div class="progress-bar-fill" style="width:${pct}%; background: linear-gradient(90deg, ${color}, ${color}aa)"></div>
        </div>
      </div>
      <div style="font-size:0.75rem;color:var(--text2);text-align:right;max-width:55px;line-height:1.3">
        <input type="number" class="form-control" style="width:70px;padding:6px 8px;font-size:0.82rem;text-align:center"
          value="${val}" min="0" max="${vit.max}"
          onchange="updateVitamin('${vit.key}', this.value)"
          title="${vit.benefit}">
      </div>
    </div>`;
  }).join('');

  // Show vitamin bonus
  const bonus = calcVitaminBonus(v);
  if (el('vit-bonus')) el('vit-bonus').textContent = '+' + bonus + ' cal/day bonus';
}

function updateVitamin(key, val) {
  App.vitamins[key] = parseFloat(val) || 0;
  App.save();
  renderVitaminPanel();
  if (App.currentPage === 'dashboard') renderDashboard();
  showToast('Vitamin updated ✨');
}

// ---- Grocery List ----
function renderGroceryList() {
  const wrap = el('grocery-list');
  if (!wrap) return;

  // Aggregate from bulk meals
  const bulkMeals = allMeals.filter(m => m.bulk);
  const grocery = {};
  bulkMeals.forEach(m => {
    m.ingredients.forEach(ing => {
      const key = ing.item.toLowerCase();
      if (!grocery[key]) grocery[key] = { item: ing.item, amounts: [] };
      grocery[key].amounts.push(ing.amount);
    });
  });

  const items = Object.values(grocery);
  if (!items.length) { wrap.innerHTML = '<p class="text-muted text-sm">No bulk meals loaded.</p>'; return; }

  wrap.innerHTML = items.map(g => `
    <div class="entry-item" style="padding:8px 12px">
      <span style="font-size:1rem">🛒</span>
      <div>
        <div class="entry-main" style="font-size:0.88rem">${g.item}</div>
        <div class="entry-sub">${g.amounts.join(' + ')}</div>
      </div>
    </div>`).join('');
}

// ---- Meal filter ----
document.addEventListener('DOMContentLoaded', () => {
  const mf = el('meal-filter');
  if (mf) mf.addEventListener('change', renderMealCards);
});

window.renderNutritionPage = renderNutritionPage;
