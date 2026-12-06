// ==========================================
// 👑 CONFIGURAÇÃO DE ADMINISTRADOR (NUVEM):
// ==========================================
const ADMIN_EMAILS = ['4l3m4o.sh@gmail.com'];

let currentLang = localStorage.getItem('calismap_lang') || 'pt';
function t(key) { return (i18n[currentLang] && i18n[currentLang][key]) ? i18n[currentLang][key] : key; }

// --- SECURITY HELPERS ---
// Everything that comes from users (names, descriptions, links, photos...) must go through these
// before being interpolated into an HTML string.
function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
// Safe JS string literal for use inside an inline handler attribute, e.g. onclick="fn(${jsArg(id)})"
function jsArg(value) { return esc(JSON.stringify(String(value ?? ''))); }
// Attribute-safe image source: only data:image/* or http(s) URLs are allowed.
function safeSrc(value) { const v = String(value ?? ''); return /^(data:image\/|https?:\/\/)/i.test(v) ? esc(v) : ''; }
// Attribute-safe link target: only http(s) URLs are allowed (blocks javascript: and friends).
function safeHref(value) { const v = String(value ?? ''); return /^https?:\/\//i.test(v) ? esc(v) : '#'; }

function applyTranslations() {
    document.querySelectorAll('[data-i18n]').forEach(el => { el.innerHTML = t(el.getAttribute('data-i18n')); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.getAttribute('data-i18n-placeholder')); });
    document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.getAttribute('data-i18n-title')); });

    renderEquipmentFilters(); renderConditionFilters(); renderEquipmentForm(); renderCatalog(); updatePricePreview();
    if (selectedLocationId && !document.getElementById('detailsModal').classList.contains('hidden')) openDetails(selectedLocationId);
}

function toggleLanguageCheckbox(event) {
    currentLang = event.target.checked ? 'en' : 'pt';
    localStorage.setItem('calismap_lang', currentLang);
    applyTranslations();
}

function isAdmin() {
    return f_currentUser && f_currentUser.email && ADMIN_EMAILS.includes(f_currentUser.email.toLowerCase());
}

function toggleAdminPanels() {
    const adminSec = document.getElementById('admin-db-section');
    if (isAdmin()) {
        if (adminSec) { adminSec.classList.remove('hidden'); adminSec.classList.add('flex'); }
    } else {
        if (adminSec) { adminSec.classList.add('hidden'); adminSec.classList.remove('flex'); }
    }
}

// --- CONSTANTS & CONFIG ---
const DB_KEY = 'calisthenics_db';
const EQUIPMENTS = ['pullup_all', 'pullup_high', 'pullup_med', 'pullup_low', 'parallel_bars', 'push_up_bar', 'monkey_bar', 'rings', 'ladder', 'ab_bench', 'outros'];
const CORE_EQUIPS = ['pullup_high', 'monkey_bar', 'parallel_bars', 'ab_bench'];
const EXTRA_EQUIPS = ['pullup_all', 'pullup_med', 'pullup_low', 'push_up_bar', 'rings', 'ladder'];

const CONDITIONS = {
    6: { bg: 'bg-emerald-500', border: 'border-emerald-500', badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
    5: { bg: 'bg-green-500', border: 'border-green-500', badge: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' },
    4: { bg: 'bg-teal-500', border: 'border-teal-500', badge: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300' },
    3: { bg: 'bg-yellow-500', border: 'border-yellow-500', badge: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300' },
    2: { bg: 'bg-orange-500', border: 'border-orange-500', badge: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300' },
    1: { bg: 'bg-red-500', border: 'border-red-500', badge: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300' },
    0: { bg: 'bg-gray-400', border: 'border-gray-200 dark:border-gray-800', badge: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300' }
};

