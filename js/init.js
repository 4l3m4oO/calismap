// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    viewMode = localStorage.getItem('viewMode') || 'list';
    autoRouteEnabled = localStorage.getItem('autoRouteEnabled') !== 'false';
    document.getElementById('auto-route-cb').checked = autoRouteEnabled;
    document.getElementById('translate-en-cb').checked = (currentLang === 'en');
    updateViewModeIcons();
    initTheme();
    initMap();
    loadLocalDB();
    applyTranslations();
    fetchExchangeRate();

    initFirebase();

    document.addEventListener('click', (e) => {
        const searchInput = document.getElementById('main-search-input');
        const searchScopes = document.getElementById('search-scopes');
        const searchIconBtn = document.getElementById('search-icon-btn');
        if (searchScopes && !searchScopes.classList.contains('hidden')) {
            if (e.target && !searchInput.contains(e.target) && !searchScopes.contains(e.target) && (!searchIconBtn || !searchIconBtn.contains(e.target))) {
                hideSearchScopes();
            }
        }

        const userProfile = document.getElementById('user-profile');
        const userMenu = document.getElementById('user-menu');
        if (userProfile && !userProfile.contains(e.target) && userMenu && !userMenu.classList.contains('hidden')) {
            userMenu.classList.add('hidden');
        }
    });
});

