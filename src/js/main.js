

import {
    createElementFromHTML,
    loadingOverlay,
    spinnerHTML,
    emptyStateHTML,
    createCategoryElement,
    createRecipeCard,
    createMealDetailsHTML,
    createProductCard,
    createFoodLogEntryHTML,
    createProductDetailsHTML
} from './ui/components.js';


const API_BASE = 'https://www.themealdb.com/api/json/v1/1';
const OPENFOODFACTS_API = 'https://world.openfoodfacts.org/api/v0/product';


const escapeHtml = (str) => {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

const qs = (sel, root = document) => root.querySelector(sel);
const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const fetchJSON = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
    return res.json();
};

const safeSwal = (opts = {}) => {
    try { if (window.Swal?.fire) return Swal.fire(opts); } catch (e) {}
    const d = document.createElement('div');
    d.textContent = opts.title || opts.text || '';
    Object.assign(d.style, { position: 'fixed', right: '16px', top: '16px', background: 'rgba(0,0,0,0.8)', color: '#fff', padding: '10px 14px', borderRadius: '8px', zIndex: 99999, fontSize: '13px' });
    document.body.appendChild(d);
    setTimeout(() => d.remove(), opts.timer || 1200);
};

const showError = (err) => {
    console.error(err);
    safeSwal({ icon: 'error', title: 'Error', text: err?.message || String(err), timer: 3000 });
};


class AppState {
    constructor() {
        this.categories = [];
        this.meals = [];
        this.currentMeal = null;
        this.favorites = new Set(JSON.parse(localStorage.getItem('favorites') || '[]'));
        this.products = [];
        this.foodlog = JSON.parse(localStorage.getItem('foodlog') || '[]');
        this.productFilters = { query: '', nutriScore: null, category: null };
    }
    saveFavorites() { localStorage.setItem('favorites', JSON.stringify(Array.from(this.favorites))); }
    saveFoodLog() { localStorage.setItem('foodlog', JSON.stringify(this.foodlog)); }
    toggleFavorite(mealId) { if (this.favorites.has(mealId)) { this.favorites.delete(mealId); this.saveFavorites(); return false; } this.favorites.add(mealId); this.saveFavorites(); return true; }
}

const state = new AppState();


class MealService {
    static async getCategories() { const data = await fetchJSON(`${API_BASE}/categories.php`); return data.categories || []; }
    static async getMealsByCategory(category) { const data = await fetchJSON(`${API_BASE}/filter.php?c=${encodeURIComponent(category)}`); return data.meals || []; }
    static async searchMeals(term) { const data = await fetchJSON(`${API_BASE}/search.php?s=${encodeURIComponent(term)}`); return data.meals || []; }
    static async getMealDetail(mealId) { const data = await fetchJSON(`${API_BASE}/lookup.php?i=${mealId}`); return (data.meals && data.meals[0]) || null; }
}

class ProductService {
    static async lookupBarcode(barcode) {
        const data = await fetchJSON(`${OPENFOODFACTS_API}/${encodeURIComponent(barcode)}.json`);
        if (!data || data.status !== 1) return null;
        const prod = data.product || {};
        const nutriments = prod.nutriments || {};
        const calories = nutriments['energy-kcal_100g'] || 0;
        const protein = nutriments['proteins_100g'] || 0;
        const carbs = nutriments['carbohydrates_100g'] || 0;
        const fat = nutriments['fat_100g'] || 0;
        return {
            id: 'of_' + (prod.code || Date.now()),
            name: prod.product_name || prod.generic_name || 'Unknown',
            image: prod.image_small_url || prod.image_url || './src/images/favicon.png',
            barcode: prod.code || barcode,
            nutriScore: (prod.nutriscore_grade || 'N/A').toUpperCase(),
            calories: Number(calories) || 0,
            protein: Number(protein) || 0,
            carbs: Number(carbs) || 0,
            fat: Number(fat) || 0
        };
    }
    static getMockProducts() { return [{ id: 'p1', name: 'Organic Almond Milk', image: './src/images/favicon.png', barcode: '123', nutriScore: 'A', calories: 40, protein: 1, carbs: 3, fat: 3 }]; }
}


class UIManager {
    static renderCategories(categories) {
        const container = qs('#categories-grid'); if (!container) return;
        container.innerHTML = '';
        if (!categories || !categories.length) { container.innerHTML = emptyStateHTML('No categories'); return; }
        categories.forEach(c => container.appendChild(createCategoryElement(c)));
    }

    static renderMeals(meals) {
        const container = qs('#recipes-grid'); if (!container) return;
        container.innerHTML = '';
        if (!meals || !meals.length) { container.innerHTML = emptyStateHTML('No recipes found'); return; }
        meals.forEach(m => container.appendChild(createRecipeCard(m)));
    }

    static renderMealDetails(meal) {
        const container = qs('#meal-details'); if (!container) return;
        container.innerHTML = createMealDetailsHTML(meal);
    }

    static renderProducts(products) {
        const section = qs('#products-section'); if (!section) return;
        let list = qs('#products-list');
        if (!list) { list = document.createElement('div'); list.id = 'products-list'; section.appendChild(list); }
        list.innerHTML = '';
        if (!products || !products.length) { list.innerHTML = emptyStateHTML('No products'); return; }
        products.forEach(p => list.appendChild(createProductCard(p)));
    }

    static renderFoodLog() {
        const section = qs('#foodlog-today-section'); if (!section) return;
        let list = qs('#foodlog-entries'); if (!list) { list = document.createElement('div'); list.id = 'foodlog-entries'; section.appendChild(list); }
        list.innerHTML = '';
        const entries = state.foodlog.slice().reverse();
        if (!entries.length) { list.innerHTML = emptyStateHTML('No meals logged today', 'Add meals from Meals or scan products'); UIManager.renderFoodLogSummary(); return; }
        entries.forEach(e => list.appendChild(createFoodLogEntryHTML(e)));
        UIManager.renderFoodLogSummary();
    }

    static renderFoodLogSummary() {
        const totals = state.foodlog.reduce((acc, it) => ({
            calories: acc.calories + (Number(it.calories) || 0),
            protein: acc.protein + (Number(it.protein) || 0),
            carbs: acc.carbs + (Number(it.carbs) || 0),
            fat: acc.fat + (Number(it.fat) || 0),
        }), { calories: 0, protein: 0, carbs: 0, fat: 0 });

        let summary = qs('#foodlog-summary');
        if (!summary) {
            summary = document.createElement('div'); summary.id = 'foodlog-summary';
            const section = qs('#foodlog-today-section'); if (section) section.insertBefore(summary, section.firstChild);
        }
        summary.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center">
            <div>
                <div style="font-size:13px;color:#6b7280">Today's Nutrition</div>
                <div style="font-size:20px;font-weight:700;color:#059669">${totals.calories} kcal</div>
            </div>
            <div style="display:flex;gap:12px">
                <div style="text-align:center"><div style="font-weight:700;color:#059669">${totals.protein}g</div><div style="font-size:12px;color:#6b7280">Protein</div></div>
                <div style="text-align:center"><div style="font-weight:700;color:#f59e0b">${totals.carbs}g</div><div style="font-size:12px;color:#6b7280">Carbs</div></div>
                <div style="text-align:center"><div style="font-weight:700;color:#7c3aed">${totals.fat}g</div><div style="font-size:12px;color:#6b7280">Fat</div></div>
            </div>
        </div>`;
    }
}


const DAILY_TARGETS = { calories: 2000, protein: 150, carbs: 250, fat: 70 };
function progressBarHTML(value, max, color = '#059669') {
    const pct = Math.min(100, Math.round((value / Math.max(1, max)) * 100));
    return `<div style="width:160px;background:#f1f5f9;border-radius:999px;height:10px;overflow:hidden">
            <div style="width:${pct}%;height:100%;background:${color};"></div>
        </div><div style="font-size:12px;color:#6b7280;margin-left:8px">${pct}%</div>`;
}

UIManager.renderFoodLogSummary = function () {
    const totals = state.foodlog.reduce((acc, it) => ({
        calories: acc.calories + (Number(it.calories) || 0),
        protein: acc.protein + (Number(it.protein) || 0),
        carbs: acc.carbs + (Number(it.carbs) || 0),
        fat: acc.fat + (Number(it.fat) || 0),
    }), { calories: 0, protein: 0, carbs: 0, fat: 0 });

    let summary = qs('#foodlog-summary');
    if (!summary) {
        summary = document.createElement('div'); summary.id = 'foodlog-summary';
        const section = qs('#foodlog-today-section'); if (section) section.insertBefore(summary, section.firstChild);
    }

    summary.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:10px">
            <div style="display:flex;justify-content:space-between;align-items:center">
                <div>
                    <div style="font-size:13px;color:#6b7280">Today's Nutrition</div>
                    <div style="font-size:20px;font-weight:700;color:#059669">${totals.calories} kcal</div>
                </div>
                <div style="display:flex;gap:8px;align-items:center">
                    <button id="clear-foodlog-btn" style="background:#ef4444;color:#fff;border:none;padding:8px 10px;border-radius:8px">مسح السجل</button>
                </div>
            </div>

            <div style="display:flex;gap:12px;flex-wrap:wrap">
                <div style="display:flex;align-items:center;gap:8px">
                    <div style="font-size:12px;color:#6b7280;width:56px">Calories</div>
                    ${progressBarHTML(totals.calories, DAILY_TARGETS.calories, '#059669')}
                </div>
                <div style="display:flex;align-items:center;gap:8px">
                    <div style="font-size:12px;color:#6b7280;width:56px">Protein</div>
                    ${progressBarHTML(totals.protein, DAILY_TARGETS.protein, '#059669')}
                </div>
                <div style="display:flex;align-items:center;gap:8px">
                    <div style="font-size:12px;color:#6b7280;width:56px">Carbs</div>
                    ${progressBarHTML(totals.carbs, DAILY_TARGETS.carbs, '#f59e0b')}
                </div>
                <div style="display:flex;align-items:center;gap:8px">
                    <div style="font-size:12px;color:#6b7280;width:56px">Fat</div>
                    ${progressBarHTML(totals.fat, DAILY_TARGETS.fat, '#7c3aed')}
                </div>
            </div>
        </div>
    `;
};


class EventManager {
    static setupTabs() {
        function showTab(tab) {
            document.querySelectorAll('[data-panel]').forEach(p => p.style.display = (p.dataset.panel === tab) ? '' : 'none');
            document.querySelectorAll('a[data-tab]').forEach(a => { a.style.fontWeight = (a.dataset.tab === tab) ? '700' : '400'; });
        }

        document.addEventListener('click', (e) => {
            const a = e.target.closest('a[data-tab]');
            if (!a) return;
            e.preventDefault();
            const tab = a.dataset.tab;
            try {
                const pathname = tab === 'home' ? '/' : `/${tab}`;
                history.pushState({ tab }, '', pathname);
            } catch (err) {
                try { const url = new URL(window.location); url.searchParams.set('tab', tab); history.pushState({ tab }, '', url); } catch (_) {}
            }
            showTab(tab);
        });

        window.addEventListener('popstate', (ev) => {
            const path = window.location.pathname.replace(/\/+$/, '') || '/';
            const tabFromPath = (path === '/' ? 'home' : path.replace(/^\//, ''));
            const tab = (ev.state && ev.state.tab) || tabFromPath || new URL(window.location).searchParams.get('tab') || 'home';
            showTab(tab);
        });

        const pathInit = window.location.pathname.replace(/\/+$/, '') || '/';
        const initialTab = (pathInit === '/' ? 'home' : pathInit.replace(/^\//, '')) || new URL(window.location).searchParams.get('tab') || 'home';
        showTab(initialTab);
    }

    static setupCategories() {
        const container = qs('#categories-grid'); if (!container) return;
        container.addEventListener('click', async (ev) => {
            const btn = ev.target.closest('.category-card'); if (!btn) return;
            const category = btn.dataset.category; if (category) await handlers.loadMealsByCategory(category);
        });
    }

    static setupRecipes() {
        const container = qs('#recipes-grid'); if (!container) return;
        container.addEventListener('click', async (ev) => {
            const card = ev.target.closest('.recipe-card'); if (!card) return;
            const mealId = card.dataset.mealId; if (mealId) await handlers.loadMealDetails(mealId);
        });
    }

    static setupMealDetails() {
        document.addEventListener('click', async (ev) => {
            const btn = ev.target.closest('.log-meal-btn'); if (!btn) return;
            ev.preventDefault();
            const mealId = btn.dataset.mealId || state.currentMeal?.idMeal;
            if (!mealId) { safeSwal({ icon: 'info', title: 'No meal', text: 'No meal selected' }); return; }
            try {
                if (state.currentMeal && String(state.currentMeal.idMeal) === String(mealId)) { handlers.openMealLogModal(state.currentMeal); return; }
                const meal = await MealService.getMealDetail(mealId);
                if (meal) { state.currentMeal = meal; handlers.openMealLogModal(meal); }
            } catch (err) { showError(err); }
        }, true);
    }

    static setupProducts() {
        const section = qs('#products-section'); if (!section) return;
        const searchInput = section.querySelector('#product-search-input');
        if (searchInput) {
            let t;
            searchInput.addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { state.productFilters.query = e.target.value || ''; handlers.filterProducts(); }, 220); });
        }

        const barcodeInput = section.querySelector('#barcode-input');
        if (barcodeInput) barcodeInput.addEventListener('keydown', async (ev) => {
            if (ev.key === 'Enter') {
                const code = barcodeInput.value.trim(); if (!code) return;
                try { const product = await ProductService.lookupBarcode(code); if (product) { state.products.unshift(product); handlers.filterProducts(); barcodeInput.value = ''; } else safeSwal({ icon: 'info', title: 'Not Found', text: 'Barcode not found' }); } catch (err) { showError(err); }
            }
        });

        const scanBtn = section.querySelector('#barcode-scan-btn');
        if (scanBtn) scanBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            if (!('BarcodeDetector' in window)) { safeSwal({ icon: 'info', title: 'Scanner not supported', text: 'Your browser does not support BarcodeDetector' }); return; }
            try { await EventManager.startBarcodeScanner(); } catch (err) { showError(err); }
        });

        document.addEventListener('click', (ev) => {
            const card = ev.target.closest('.product-card'); if (!card) return;
            const prodId = card.dataset.productId; const product = state.products.find(p => p.id === prodId); if (product) handlers.openProductDetailsModal(product);
        });

        document.addEventListener('click', (ev) => {
            const btn = ev.target.closest('.log-product-btn'); if (!btn) return;
            const card = btn.closest('.product-card'); const prodId = card?.dataset?.productId; const product = state.products.find(p => p.id === prodId);
            if (product) handlers.addProductToFoodLog(product, 1);
        });
    }

    static setupFoodLog() {
        UIManager.renderFoodLog();

        document.addEventListener('click', (ev) => {
            const del = ev.target.closest('.delete-log-btn');
            if (del) {
                const id = del.dataset.entryId;
                if (id) handlers.removeFoodLogEntry(id);
                return;
            }
            const clearBtn = ev.target.closest('#clear-foodlog-btn');
            if (clearBtn) {
                handlers.clearFoodLog();
                return;
            }
        });
    }

    static setupGlobalErrorHandlers() {
        window.addEventListener('error', (ev) => {
            const t = ev?.target;
            if (t && t.tagName === 'IMG') { try { if (!t.dataset._fallbacked) { t.dataset._fallbacked = '1'; t.src = './src/images/favicon.png'; } } catch (e) {} return; }
            showError(ev.error || ev.message || ev);
        }, true);

        window.addEventListener('unhandledrejection', (ev) => { showError(ev.reason || ev); });
    }

    static async startBarcodeScanner() {
        if (EventManager._scannerActive) return;
        EventManager._scannerActive = true;

        const modal = document.createElement('div');
        modal.style.position = 'fixed'; modal.style.inset = '0'; modal.style.zIndex = '99999'; modal.style.display = 'flex'; modal.style.alignItems = 'center'; modal.style.justifyContent = 'center'; modal.style.background = 'rgba(0,0,0,0.5)';
        modal.innerHTML = `
            <div style="background:#fff;border-radius:8px;padding:12px;max-width:700px;width:92%">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <div style="font-weight:600">Scan Barcode</div>
                <button id="barcode-scan-cancel" style="padding:6px">Cancel</button>
              </div>
              <div style="height:360px;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden">
                <video id="barcode-video" autoplay playsinline style="width:100%;height:100%;object-fit:cover"></video>
              </div>
              <div style="margin-top:8px;color:#6b7280;font-size:13px">Point camera at barcode (EAN/UPC)</div>
            </div>
        `;
        document.body.appendChild(modal);

        const video = modal.querySelector('#barcode-video');
        const cancel = modal.querySelector('#barcode-scan-cancel');

        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
            video.srcObject = stream;
            await video.play();
        } catch (err) {
            modal.remove(); EventManager._scannerActive = false; throw new Error('Could not access camera.');
        }

        let detector;
        try { detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }); } catch (e) { modal.remove(); EventManager._scannerActive = false; throw new Error('BarcodeDetector not available.'); }

        let running = true;
        const loop = async () => {
            if (!running) return;
            try {
                const results = await detector.detect(video);
                if (results && results.length) {
                    const code = results[0].rawValue;
                    running = false;
                    EventManager.stopBarcodeScanner(stream, modal);
                    try {
                        const product = await ProductService.lookupBarcode(code);
                        if (product) { state.products.unshift(product); handlers.filterProducts(); safeSwal({ toast: true, icon: 'success', title: 'Product added', timer: 1200 }); }
                        else safeSwal({ icon: 'info', title: 'Not found', text: 'Barcode not found' });
                    } catch (err) { showError(err); }
                    return;
                }
            } catch (err) { /* ignore */ }
            EventManager._scanRaf = requestAnimationFrame(loop);
        };
        loop();

        const onCancel = () => { running = false; EventManager.stopBarcodeScanner(stream, modal); };
        cancel.addEventListener('click', onCancel);
    }

    static stopBarcodeScanner(stream, modal) {
        try { if (stream && stream.getTracks) stream.getTracks().forEach(t => t.stop()); } catch (e) {}
        try { if (EventManager._scanRaf) cancelAnimationFrame(EventManager._scanRaf); } catch (e) {}
        EventManager._scannerActive = false;
        modal?.remove();
    }
}


const handlers = {
    async loadCategories() {
        const container = qs('#categories-grid'); if (!container) return;
        container.innerHTML = spinnerHTML(40);
        try { state.categories = await MealService.getCategories(); UIManager.renderCategories(state.categories); } catch (err) { container.innerHTML = emptyStateHTML('Failed to load', err.message); showError(err); }
    },

    async loadMealsByCategory(category) {
        const container = qs('#recipes-grid'); if (!container) return;
        container.innerHTML = spinnerHTML(80);
        try {
            state.meals = await MealService.getMealsByCategory(category);
            UIManager.renderMeals(state.meals);
            const countEl = qs('#recipes-count'); if (countEl) countEl.textContent = state.meals.length ? `${state.meals.length} recipes` : 'No recipes';
        } catch (err) { container.innerHTML = emptyStateHTML('Failed to load', err.message); showError(err); }
    },

    async loadMealDetails(mealId) {
        const container = qs('#meal-details'); if (!container) return;
        container.innerHTML = spinnerHTML(60);
        try {
            const meal = await MealService.getMealDetail(mealId);
            if (!meal) { container.innerHTML = emptyStateHTML('Not found'); return; }
            state.currentMeal = meal;
            UIManager.renderMealDetails(meal);
            container.scrollIntoView({ behavior: 'smooth' });
        } catch (err) { container.innerHTML = emptyStateHTML('Failed to load', err.message); showError(err); }
    },

    async searchMeals(term) { const container = qs('#recipes-grid'); if (!container) return; term = (term||'').trim(); if (!term) return handlers.loadMealsByCategory('Beef'); container.innerHTML = spinnerHTML(80); try { state.meals = await MealService.searchMeals(term); UIManager.renderMeals(state.meals); } catch (err) { container.innerHTML = emptyStateHTML('Search failed', err.message); showError(err); } },

    openMealLogModal(meal) {
        if (!meal) return;
        const modal = document.createElement('div');
        modal.style.position = 'fixed'; modal.style.inset = '0'; modal.style.zIndex = '9999'; modal.style.display = 'flex'; modal.style.alignItems = 'center'; modal.style.justifyContent = 'center'; modal.style.background = 'rgba(0,0,0,0.4)';
        modal.innerHTML = `
            <div style="background:#fff;border-radius:12px;padding:16px;max-width:420px;width:92%">
              <div style="font-weight:700;margin-bottom:8px">Log This Meal</div>
              <div style="display:flex;gap:12px;align-items:center;margin-bottom:8px">
                <img src="${meal.strMealThumb || './src/images/favicon.png'}" style="width:56px;height:56px;border-radius:8px;object-fit:cover"/>
                <div style="flex:1"><div style="font-weight:600">${escapeHtml(meal.strMeal)}</div></div>
              </div>
              <div style="margin-bottom:8px">
                <label style="font-size:13px">Number of Servings</label>
                <div style="display:flex;gap:8px;margin-top:6px">
                  <button class="dec-servings" style="width:36px">−</button>
                  <input class="servings-input" type="number" min="0.1" step="0.1" value="1" style="width:64px;padding:6px"/>
                  <button class="inc-servings" style="width:36px">+</button>
                </div>
              </div>
              <div style="background:#f0fdf4;padding:8px;border-radius:8px;margin-bottom:8px">
                <div style="font-size:13px;color:#6b7280">Estimated per serving:</div>
                <div style="font-weight:700;color:#059669"><span class="per-calories">375</span> kcal</div>
              </div>
              <div style="display:flex;gap:8px">
                <button class="cancel-log" style="flex:1">Cancel</button>
                <button class="confirm-log" style="flex:1;background:#059669;color:#fff;border:none;padding:8px;border-radius:6px">Log Meal</button>
              </div>
            </div>
        `;
        document.body.appendChild(modal);

        const servingsInput = modal.querySelector('.servings-input');
        const perCaloriesEl = modal.querySelector('.per-calories');
        const decBtn = modal.querySelector('.dec-servings');
        const incBtn = modal.querySelector('.inc-servings');
        const confirmBtn = modal.querySelector('.confirm-log');
        const cancelBtn = modal.querySelector('.cancel-log');

        const perServingCalories = 375;
        const updateDisplay = () => {
            const servings = Number(servingsInput.value) || 1;
            const total = Math.round(perServingCalories * servings * 10) / 10;
            perCaloriesEl.textContent = total;
            confirmBtn.textContent = `Log Meal (${total} kcal)`;
        };

        decBtn.addEventListener('click', (e) => { e.preventDefault(); servingsInput.value = Math.max(0.1, Math.round((Number(servingsInput.value||1) - 0.5) * 10) / 10); updateDisplay(); });
        incBtn.addEventListener('click', (e) => { e.preventDefault(); servingsInput.value = Math.round((Number(servingsInput.value||1) + 0.5) * 10) / 10; updateDisplay(); });
        servingsInput.addEventListener('input', updateDisplay);
        cancelBtn.addEventListener('click', (e) => { e.preventDefault(); modal.remove(); });
        confirmBtn.addEventListener('click', (e) => { e.preventDefault(); handlers.addMealToFoodLog(meal, Number(servingsInput.value)||1, perServingCalories); modal.remove(); });
        updateDisplay();
    },

    addMealToFoodLog(meal, servings, perServingCalories) {
        const entry = { id: 'meal_' + Date.now(), mealId: meal.idMeal, name: meal.strMeal, calories: Number((perServingCalories * servings).toFixed(1)), protein: 0, carbs: 0, fat: 0, time: Date.now(), type: 'recipe' };
        state.foodlog.push(entry); state.saveFoodLog(); UIManager.renderFoodLog(); safeSwal({ icon: 'success', title: 'Logged!', text: `${meal.strMeal} added to your log. +${entry.calories} kcal`, timer: 1800 });
    },

    openProductDetailsModal(product) {
        const modal = createProductDetailsHTML(product);
        document.body.appendChild(modal);
        const closeBtn = modal.querySelector('.close-product-modal');
        const addBtn = modal.querySelector('.add-product-log-btn');
        const qtyInput = modal.querySelector('.product-qty');

        closeBtn?.addEventListener('click', (e) => { e.preventDefault(); modal.remove(); });
        addBtn?.addEventListener('click', (e) => { e.preventDefault(); handlers.addProductToFoodLog(product, Number(qtyInput.value) || 1); modal.remove(); });
    },

    addProductToFoodLog(product, multiplier) {
        const m = Number(multiplier) || 1;
        const entry = { id: 'e_' + Date.now(), productId: product.id, name: product.name, calories: Number((product.calories * m).toFixed(1)), protein: Number((product.protein * m).toFixed(1)), carbs: Number((product.carbs * m).toFixed(1)), fat: Number((product.fat * m).toFixed(1)), time: Date.now() };
        state.foodlog.push(entry); state.saveFoodLog(); UIManager.renderFoodLog(); safeSwal({ toast: true, position: 'top-end', icon: 'success', title: 'Added to Food Log!', timer: 1200 });
    },

    filterProducts() {
        let list = state.products.slice();
        const f = state.productFilters;
        if (f.query) { const q = String(f.query).toLowerCase(); list = list.filter(p => (p.name||'').toLowerCase().includes(q) || (p.barcode||'').includes(q)); }
        if (f.nutriScore) list = list.filter(p => String(p.nutriScore||'').toUpperCase() === String(f.nutriScore).toUpperCase());
        UIManager.renderProducts(list);
    },

    async initProducts() { state.products = ProductService.getMockProducts(); UIManager.renderProducts(state.products); },

    removeFoodLogEntry(entryId) {
        state.foodlog = state.foodlog.filter(e => e.id !== entryId);
        state.saveFoodLog();
        UIManager.renderFoodLog();
        safeSwal({ toast: true, title: 'حُذف', timer: 900 });
    },

    clearFoodLog() {
        if (!confirm('مسح كامل سجل الطعام؟')) return;
        state.foodlog = [];
        state.saveFoodLog();
        UIManager.renderFoodLog();
        safeSwal({ toast: true, title: 'تم المسح', timer: 900 });
    }
};


const init = async () => {
    loadingOverlay(true);
    try {
        EventManager.setupGlobalErrorHandlers();
        EventManager.setupTabs();
        
        try {
            const searchInput = qs('#search-input');
            if (searchInput) {
                let debounce;
                searchInput.addEventListener('input', (e) => { clearTimeout(debounce); debounce = setTimeout(() => handlers.searchMeals(e.target.value), 400); });
            }
        } catch (e) {}
        EventManager.setupCategories();
        EventManager.setupRecipes();
        EventManager.setupMealDetails();
        EventManager.setupProducts();
        EventManager.setupFoodLog();

        await handlers.loadCategories();
        await handlers.loadMealsByCategory('Beef');
        await handlers.initProducts();

        if (!document.getElementById('floating-fav-btn')) {
            const fb = document.createElement('button');
            fb.id = 'floating-fav-btn'; fb.textContent = '♥';
            Object.assign(fb.style, { position: 'fixed', right: '18px', bottom: '18px', width: '48px', height: '48px', borderRadius: '999px', background: '#059669', color: '#fff', border: 'none', boxShadow: '0 6px 18px rgba(0,0,0,0.15)', cursor: 'pointer', zIndex: 99998 });
            document.body.appendChild(fb);
            fb.addEventListener('click', () => safeSwal({ toast: true, title: 'Favorites coming soon' }));
        }
    } catch (err) { showError(err); } finally { loadingOverlay(false); }
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();