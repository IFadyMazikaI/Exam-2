

export function createElementFromHTML(html) {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    return template.content.firstChild;
}

export function loadingOverlay(show = true) {
    const el = document.getElementById('app-loading-overlay');
    if (!el) return;
    if (show) el.classList.remove('hidden'), el.style.display = 'flex';
    else el.style.display = 'none';
}

export function spinnerHTML(size = 12) {
    return `
        <div class="flex items-center justify-center py-12">
            <div class="animate-spin rounded-full" style="height:${size}px; width:${size}px; border-bottom-width:2px; border-color:rgba(16,185,129,1)"></div>
        </div>
    `;
}

export function emptyStateHTML(message = 'No items found', sub = '') {
    return `
        <div class="flex flex-col items-center justify-center py-12 text-center empty-state">
            <div class="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <i class="fa-solid fa-circle-xmark text-gray-400 text-2xl"></i>
            </div>
            <p class="text-gray-500 text-lg">${message}</p>
            ${sub ? `<p class="text-gray-400 text-sm mt-2">${sub}</p>` : ''}
        </div>
    `;
}

function imgOnErrorAttr(fallback = './src/images/favicon.png') {
   
    return `onerror="if(!this.dataset._fallbacked){this.dataset._fallbacked='1';this.src='${fallback}';}"`;
}

export function createCategoryElement(category) {
    const thumb = category.strCategoryThumb || './src/images/favicon.png';
    const html = `
        <button class="category-card bg-white rounded-xl p-3 flex flex-col items-center justify-center text-center cursor-pointer hover:shadow-lg transition" data-category="${escapeHtml(category.strCategory)}">
            <img src="${thumb}" alt="${escapeHtml(category.strCategory)}" class="w-20 h-20 object-cover rounded-lg mb-2" ${imgOnErrorAttr()} />
            <span class="text-sm font-medium text-gray-700">${escapeHtml(category.strCategory)}</span>
        </button>
    `;
    const el = createElementFromHTML(html);
    const img = el.querySelector('img');
    if (img && !img.dataset._listenerAdded) {
        img.dataset._listenerAdded = '1';
        img.addEventListener('error', () => { if (!img.dataset._fallbacked) img.dataset._fallbacked = '1', img.src = './src/images/favicon.png'; });
    }
    return el;
}

export function createRecipeCard(meal) {
  
    const thumb = meal.strMealThumb || './src/images/favicon.png';
    const html = `
        <article class="recipe-card bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition cursor-pointer" data-meal-id="${meal.idMeal}">
            <div class="relative h-44 overflow-hidden">
                <img src="${thumb}" alt="${escapeHtml(meal.strMeal)}" class="w-full h-full object-cover" ${imgOnErrorAttr()} />
            </div>
            <div class="p-3">
                <h4 class="text-sm font-semibold text-gray-900 truncate">${escapeHtml(meal.strMeal)}</h4>
                <div class="mt-2 flex items-center justify-between">
                    <button class="text-emerald-600 text-sm fav-btn" data-meal-id="${meal.idMeal}"><i class="fa-regular fa-heart"></i></button>
                    <span class="text-xs text-gray-500">ID: ${meal.idMeal}</span>
                </div>
            </div>
        </article>
    `;
    const el = createElementFromHTML(html);
   
    const img = el.querySelector('img');
    if (img) img.addEventListener('error', () => { if (!img.dataset._fallbacked) { img.dataset._fallbacked = '1'; img.src = './src/images/favicon.png'; } });
    return el;
}

export function createMealDetailsHTML(meal) {
  
    const ingredients = [];
    for (let i = 1; i <= 20; i++) {
        const ing = meal[`strIngredient${i}`];
        const qty = meal[`strMeasure${i}`];
        if (ing && ing.trim()) {
            ingredients.push(`<li class="py-1 border-b border-gray-100">${escapeHtml((qty || '') + ' ' + ing)}</li>`);
        }
    }

    const thumb = meal.strMealThumb || './src/images/favicon.png';

    return `
        <div class="bg-white rounded-2xl shadow-lg overflow-hidden">
            <div class="relative h-72 md:h-96">
                <img src="${thumb}" alt="${escapeHtml(meal.strMeal)}" class="w-full h-full object-cover" ${imgOnErrorAttr()} />
            </div>
            <div class="p-6">
                <!-- Persistent Log button (main.js will attach a handler) -->
                <div class="mb-4">
                    <button class="log-meal-btn bg-emerald-600 text-white px-4 py-2 rounded-md" data-meal-id="${meal.idMeal}">🍽 Log This Meal</button>
                </div>

                <h2 class="text-2xl font-bold mb-2">${escapeHtml(meal.strMeal)}</h2>
                <p class="text-sm text-gray-500 mb-4">${escapeHtml(meal.strCategory || '')} • ${escapeHtml(meal.strArea || '')}</p>
                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div class="lg:col-span-2">
                        <h3 class="font-semibold mb-2">Instructions</h3>
                        <p class="text-sm text-gray-700 whitespace-pre-line">${escapeHtml(meal.strInstructions || '').replace(/\n/g, '<br/>')}</p>
                    </div>
                    <aside>
                        <h3 class="font-semibold mb-2">Ingredients</h3>
                        <ul class="text-sm text-gray-700 bg-gray-50 rounded-lg p-3">
                            ${ingredients.join('')}
                        </ul>
                    </aside>
                </div>
            </div>
        </div>
    `;
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

export function createProductCard(product) {
  
    const imgSrc = product.image || './src/images/favicon.png';
    const html = `
        <article class="product-card bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition cursor-pointer p-4" data-product-id="${product.id}">
            <div class="flex items-center gap-4">
                <img src="${imgSrc}" alt="${escapeHtml(product.name)}" class="w-20 h-20 object-cover rounded-lg" ${imgOnErrorAttr()} />
                <div class="flex-1">
                    <h4 class="text-sm font-semibold text-gray-900">${escapeHtml(product.name)}</h4>
                    <div class="text-xs text-gray-500">Barcode: ${escapeHtml(product.barcode)}</div>
                    <div class="mt-2 flex items-center gap-2">
                        <span class="px-2 py-1 rounded-md text-xs font-medium bg-gray-100">NutriScore: ${escapeHtml(product.nutriScore)}</span>
                        <span class="text-xs text-gray-500">${product.calories} kcal</span>
                    </div>
                </div>
                <div class="flex flex-col items-end gap-2">
                    <button class="log-product-btn bg-emerald-600 text-white px-3 py-1 rounded text-sm">Log</button>
                </div>
            </div>
        </article>
    `;
    const el = createElementFromHTML(html);
    const img = el.querySelector('img');
    if (img) img.addEventListener('error', () => { if (!img.dataset._fallbacked) { img.dataset._fallbacked = '1'; img.src = './src/images/favicon.png'; } });
    return el;
}

export function createProductDetailsHTML(product) {
   
    const imgSrc = product.image || './src/images/favicon.png';
    const html = `
        <div class="product-modal fixed inset-0 z-50 flex items-center justify-center">
            <div class="absolute inset-0 bg-black/40 modal-backdrop"></div>
            <div class="relative bg-white rounded-2xl shadow-lg w-full max-w-2xl mx-4 overflow-hidden">
                <div class="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div class="md:col-span-1 flex items-center justify-center">
                        <img src="${imgSrc}" alt="${escapeHtml(product.name)}" class="w-36 h-36 object-cover rounded-lg" ${imgOnErrorAttr()} />
                    </div>
                    <div class="md:col-span-2">
                        <h3 class="text-lg font-bold mb-1">${escapeHtml(product.name)}</h3>
                        <div class="text-xs text-gray-500 mb-3">Barcode: ${escapeHtml(product.barcode)} • NutriScore: ${escapeHtml(product.nutriScore)}</div>
                        <div class="grid grid-cols-2 gap-2 mb-3">
                            <div class="text-sm">Calories</div>
                            <div class="text-sm font-semibold">${product.calories} kcal</div>
                            <div class="text-sm">Protein</div>
                            <div class="text-sm font-semibold">${product.protein} g</div>
                            <div class="text-sm">Carbs</div>
                            <div class="text-sm font-semibold">${product.carbs} g</div>
                            <div class="text-sm">Fat</div>
                            <div class="text-sm font-semibold">${product.fat} g</div>
                        </div>

                        <div class="mb-3">
                            <label class="text-sm text-gray-600">Quantity multiplier</label>
                            <div class="mt-2 flex items-center gap-2">
                                <input type="number" min="0.1" step="0.1" value="1" class="product-qty border rounded px-3 py-2 w-24 text-sm" />
                                <div class="text-sm text-gray-500">× serving</div>
                            </div>
                        </div>

                        <div class="flex items-center gap-3">
                            <button class="add-product-log-btn bg-emerald-600 text-white px-4 py-2 rounded">Add to Food Log</button>
                            <button class="close-product-modal text-sm text-gray-600">Cancel</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    const el = createElementFromHTML(html);
    const img = el.querySelector('img');
    if (img) img.addEventListener('error', () => { if (!img.dataset._fallbacked) { img.dataset._fallbacked = '1'; img.src = './src/images/favicon.png'; } });
    return el;
}

export function createFoodLogEntryHTML(entry) {
  
    const html = `
        <div class="foodlog-entry flex items-center justify-between py-2">
            <div>
                <div class="text-sm font-medium">${escapeHtml(entry.name)}</div>
                <div class="text-xs text-gray-500">${entry.calories} kcal • ${entry.protein}g P</div>
            </div>
            <div class="text-xs text-gray-400">${new Date(entry.time).toLocaleTimeString()}</div>
        </div>
    `;
    return createElementFromHTML(html);
}
