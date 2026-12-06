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
            if(selectedLocationId && !document.getElementById('detailsModal').classList.contains('hidden')) openDetails(selectedLocationId);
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
                if(adminSec) { adminSec.classList.remove('hidden'); adminSec.classList.add('flex'); }
            } else {
                if(adminSec) { adminSec.classList.add('hidden'); adminSec.classList.remove('flex'); }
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

        // --- STATE ---
        let map;
        let userLocation = null;
        let markerMap = {}; 
        
        let localLocations = [];
        let cloudLocations = [];
        let locations = []; 
        let onlineLocations = []; 
        
        let hiddenLocations = new Set(JSON.parse(localStorage.getItem('calismap_hidden') || '[]'));
        let filterHiddenOnly = false;
        
        let filterEquips = new Set();
        let filterConditions = new Set();
        let filterPrices = new Set();
        let currentPhotosBase64 = [];
        let currentLinks = [];
        let currentDetailPhotos = [];
        let currentFsIndex = 0;
        let selectedLocationId = null;
        let tempLocation = null;
        let isSelectingLocation = false;
        let tileLayer;
        let mapTheme = localStorage.getItem('calismap_map_theme') || 'light';
        let dbCountdownInterval = null;
        let searchTimeout = null;
        let searchTerm = '';
        let filterFavOnly = false;
        let currentRouteLayer = null;
        let viewMode = 'list'; 
        let autoRouteEnabled = true;
        let isMapFitted = false;
        let previousMapState = null;
        
        let usdToBrlRate = parseFloat(localStorage.getItem('calismap_exchange_rate')) || null;

        // --- FIREBASE STATE ---
        let f_db = null;
        let f_auth = null;
        let f_currentUser = null;
        let f_appId = 'calismap-default-id';
        let unsubscribeCloud = null;

        // Free, key-less OpenStreetMap raster tiles. CARTO basemaps now require an API key.
        // OSM has no free dark basemap, so the "dark" map theme is produced with a CSS filter
        // over these same tiles (see .map-dark .leaflet-tile in the stylesheet).
        const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
        const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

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

        // --- FIREBASE CORE ---
        async function initFirebase() {
            try {
                // ==========================================
                // 🔴 COLE SUA CONFIGURAÇÃO DO FIREBASE AQUI:
                // ==========================================
                const YOUR_FIREBASE_CONFIG = {
                    apiKey: "AIzaSyD-F-J1KdRcCGdTkwHKusl74X7Zik9fgfw",
                    authDomain: "calismap-b8de2.firebaseapp.com",
                    projectId: "calismap-b8de2",
                    storageBucket: "calismap-b8de2.firebasestorage.app",
                    messagingSenderId: "486605068920",
                    appId: "1:486605068920:web:f8c1c5fe0bcb5be66e6b8d",
                    measurementId: "G-EGKF2M4Y32"
                };

                const firebaseConfigStr = typeof __firebase_config !== 'undefined' ? __firebase_config : (YOUR_FIREBASE_CONFIG ? JSON.stringify(YOUR_FIREBASE_CONFIG) : null);
                f_appId = typeof __app_id !== 'undefined' ? __app_id : 'calismap-default-id';
                
                if (!firebaseConfigStr) {
                    console.warn("Firebase não configurado no ambiente. A rodar apenas offline/local.");
                    return;
                }

                const { initializeApp } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js');
                const { getAuth, signInWithCustomToken, signInAnonymously, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut, signInWithRedirect, getRedirectResult } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
                const { getFirestore, enableIndexedDbPersistence, collection, doc, setDoc, deleteDoc, onSnapshot, getDocs } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
                
                window.f_collection = collection; window.f_doc = doc; window.f_setDoc = setDoc; window.f_deleteDoc = deleteDoc; window.f_onSnapshot = onSnapshot; window.f_getDocs = getDocs;
                window.f_GoogleAuthProvider = GoogleAuthProvider; window.f_signInWithPopup = signInWithPopup; window.f_signOut = signOut; window.f_signInWithRedirect = signInWithRedirect; window.f_getRedirectResult = getRedirectResult;

                const firebaseConfig = JSON.parse(firebaseConfigStr);
                const app = initializeApp(firebaseConfig);
                f_auth = getAuth(app);
                f_db = getFirestore(app);

                try { await enableIndexedDbPersistence(f_db); } catch (err) {}

                let returnedFromRedirect = false;
                try {
                    const redirectResult = await window.f_getRedirectResult(f_auth);
                    if (redirectResult && redirectResult.user) { returnedFromRedirect = true; }
                } catch (redirectErr) { console.error("Erro no retorno", redirectErr); }

                const initToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;
                if (initToken) { await signInWithCustomToken(f_auth, initToken); } 
                else { 
                    await new Promise(r => setTimeout(r, 500));
                    if (!f_auth.currentUser && !returnedFromRedirect) await signInAnonymously(f_auth); 
                }

                onAuthStateChanged(f_auth, (user) => {
                    f_currentUser = user;
                    
                    const btnLogin = document.getElementById('btn-login');
                    const userProfile = document.getElementById('user-profile');
                    const userAvatar = document.getElementById('user-avatar');
                    
                    if (user && !user.isAnonymous) {
                        if(btnLogin) btnLogin.classList.add('hidden');
                        if(userProfile) { userProfile.classList.remove('hidden'); userProfile.classList.add('flex'); }
                        if(userAvatar) userAvatar.src = user.photoURL || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(user.displayName || 'User');
                    } else {
                        if(btnLogin) btnLogin.classList.remove('hidden');
                        if(userProfile) { userProfile.classList.add('hidden'); userProfile.classList.remove('flex'); }
                    }

                    toggleAdminPanels(); 
                });

                listenToCloudDatabase();

            } catch (err) {
                console.error("Falha ao inicializar Firebase", err);
            }
        }

        // --- AUTH FUNCTIONS ---
        async function loginWithGoogle() {
            if (!f_auth) return alert("Firebase não configurado.");
            const provider = new window.f_GoogleAuthProvider();
            try { await window.f_signInWithPopup(f_auth, provider); } catch (error) {
                if (error.code === 'auth/unauthorized-domain') {
                    alert("⚠️ ERRO DE DOMÍNIO: O Google bloqueou o acesso.\n\nO domínio ainda não foi reconhecido.\nSe você acabou de adicionar lá no Painel do Firebase, aguarde uns 10 minutinhos para os servidores atualizarem!");
                } else if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/popup-blocked') {
                    alert("Seu navegador ou celular bloqueou a janelinha de login!\nRedirecionando a página inteira agora...");
                    window.f_signInWithRedirect(f_auth, provider);
                } else { alert("Erro inesperado do Firebase:\n" + error.code + "\n" + error.message); }
            }
        }

        async function logout() {
            if (!f_auth) return;
            try {
                await window.f_signOut(f_auth);
                const { signInAnonymously } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
                await signInAnonymously(f_auth);
                document.getElementById('user-menu').classList.add('hidden');
            } catch (error) { console.error("Erro ao sair", error); }
        }
        function toggleUserMenu() { document.getElementById('user-menu').classList.toggle('hidden'); }

        function listenToCloudDatabase() {
            if (!f_db) return; 
            if (unsubscribeCloud) unsubscribeCloud();

            const colRef = window.f_collection(f_db, 'artifacts', f_appId, 'public', 'data', 'locations');
            
            unsubscribeCloud = window.f_onSnapshot(colRef, (snapshot) => {
                const cloudData = [];
                snapshot.forEach(docSnapshot => {
                    const data = docSnapshot.data();
                    data.isCloud = true;
                    cloudData.push(data);
                });
                cloudLocations = cloudData;
                updateCombinedDB(); 
            }, (error) => {
                console.error("Erro ao escutar Nuvem: ", error);
            });
        }

        async function fetchExchangeRate() {
            try {
                const res = await fetch('https://open.er-api.com/v6/latest/USD');
                const data = await res.json();
                if (data && data.rates && data.rates.BRL) { usdToBrlRate = data.rates.BRL; localStorage.setItem('calismap_exchange_rate', usdToBrlRate); renderCatalog(); updatePricePreview(); }
            } catch (e) {}
        }

        // --- PWA SETUP ---
        let deferredPrompt;
        window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; const installBtn = document.getElementById('install-btn'); if (installBtn) installBtn.classList.remove('hidden'); });
        function installApp() { if (!deferredPrompt) return; deferredPrompt.prompt(); deferredPrompt.userChoice.then((choiceResult) => { if (choiceResult.outcome === 'accepted') { document.getElementById('install-btn').classList.add('hidden'); } deferredPrompt = null; }); }

        // --- MAP & UI BASIC ---
        function toggleFiltersPanel() { document.getElementById('filters-panel').classList.toggle('hidden'); }
        function toggleViewMode() { if (viewMode === 'list') viewMode = 'grid'; else if (viewMode === 'grid') viewMode = 'detailed'; else viewMode = 'list'; localStorage.setItem('viewMode', viewMode); updateViewModeIcons(); renderCatalog(); }
        function updateViewModeIcons() { document.getElementById('view-icon-list').classList.toggle('hidden', viewMode !== 'list'); document.getElementById('view-icon-grid').classList.toggle('hidden', viewMode !== 'grid'); document.getElementById('view-icon-detailed').classList.toggle('hidden', viewMode !== 'detailed'); }
        function toggleAutoRoute() { autoRouteEnabled = document.getElementById('auto-route-cb').checked; localStorage.setItem('autoRouteEnabled', autoRouteEnabled); if (!autoRouteEnabled) clearRoute(); }
        function recenterMap() { clearRoute(); if (userLocation && map) { map.flyTo([userLocation.lat, userLocation.lng], 14, { duration: 0.5 }); } }
        function toggleMapFit() {
            if (!isMapFitted) {
                const combined = getCombinedLocations();
                if (combined.length === 0) return;
                previousMapState = { center: map.getCenter(), zoom: map.getZoom() };
                map.flyToBounds(L.latLngBounds(combined.map(loc => [loc.lat, loc.lng])), { padding: [40, 40], duration: 0.5 });
                isMapFitted = true; document.getElementById('map-fit-icon').setAttribute('data-lucide', 'shrink');
            } else {
                if (previousMapState) map.flyTo(previousMapState.center, previousMapState.zoom, { duration: 0.5 });
                isMapFitted = false; document.getElementById('map-fit-icon').setAttribute('data-lucide', 'expand');
            }
            lucide.createIcons();
        }
        function updateCarouselIndicator(e) { const el = e.target; const total = el.children.length; if(total <= 1) return; document.getElementById('det-img-counter').innerText = `${Math.round(el.scrollLeft / el.clientWidth) + 1} / ${total}`; }
        function applyMapTheme() { const el = document.getElementById('map'); if (el) el.classList.toggle('map-dark', mapTheme === 'dark'); }
        function toggleMapTheme() { mapTheme = mapTheme === 'light' ? 'dark' : 'light'; localStorage.setItem('calismap_map_theme', mapTheme); applyMapTheme(); }
        function toggleTheme() { const html = document.documentElement; if (html.classList.contains('dark')) { html.classList.remove('dark'); localStorage.setItem('theme', 'light'); document.getElementById('theme-icon-dark').classList.add('hidden'); document.getElementById('theme-icon-light').classList.remove('hidden'); } else { html.classList.add('dark'); localStorage.setItem('theme', 'dark'); document.getElementById('theme-icon-dark').classList.remove('hidden'); document.getElementById('theme-icon-light').classList.add('hidden'); } }
        function initTheme() { if (localStorage.getItem('theme') === 'light') toggleTheme(); }

        function initMap() {
            map = L.map('map').setView([-14.235, -51.925], 4);
            tileLayer = L.tileLayer(OSM_TILE_URL, { maxZoom: 19, attribution: OSM_ATTRIBUTION }).addTo(map);
            applyMapTheme();
            map.on('click', function(e) { if (!isSelectingLocation) return; triggerMapAddLocation(e.latlng); });
            map.on('contextmenu', function(e) { triggerMapAddLocation(e.latlng); });
            let pressTimer; map.on('mousedown touchstart', function(e) { pressTimer = setTimeout(() => { triggerMapAddLocation(e.latlng); }, 600); });
            map.on('mouseup mousemove touchmove touchend dragstart zoomstart', function() { clearTimeout(pressTimer); });
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    (position) => {
                        userLocation = { lat: position.coords.latitude, lng: position.coords.longitude };
                        map.setView([userLocation.lat, userLocation.lng], 14);
                        const gpsMarker = L.circleMarker([userLocation.lat, userLocation.lng], { color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.6, radius: 8 }).addTo(map);
                        gpsMarker.on('click', () => { triggerMapAddLocation(userLocation); document.getElementById('loc-status').innerText = t('gpsCurrent'); });
                        renderCatalog(); refreshMapMarkers();
                    }, (error) => console.warn("Geolocalização negada."), { enableHighAccuracy: true }
                );
            }
        }

        // --- V30 Access Form Toggles ---
        function toggleAccessPanel() { const isDefault = document.getElementById('acc-default-cb').checked; const panel = document.getElementById('acc-custom-panel'); if (isDefault) { panel.classList.add('hidden'); panel.classList.remove('flex'); } else { panel.classList.remove('hidden'); panel.classList.add('flex'); } }
        function togglePriceInput() { const isPaid = document.querySelector('input[name="price_type"]:checked').value === 'paid'; const container = document.getElementById('price-input-container'); if (isPaid) { container.classList.remove('hidden'); container.classList.add('flex'); } else { container.classList.add('hidden'); container.classList.remove('flex'); document.getElementById('loc-price').value = ''; document.getElementById('price-preview').classList.add('hidden'); } }
        function toggleRestritoPanel() { const isChecked = document.getElementById('acc-restrito-cb').checked; const panel = document.getElementById('restrito-panel'); if (isChecked) { panel.classList.remove('hidden'); panel.classList.add('flex'); } else { panel.classList.add('hidden'); panel.classList.remove('flex'); } }
        function toggleIdadeInput() { const isChecked = document.getElementById('ignorar-idade-cb').checked; const container = document.getElementById('idade-input-container'); if (isChecked) { container.classList.add('hidden'); container.classList.remove('flex'); } else { container.classList.remove('hidden'); container.classList.add('flex'); } }
        function toggleHorarioInput() { const isChecked = document.getElementById('todos-dias-cb').checked; if (isChecked) { document.getElementById('loc-horario-fixo').classList.remove('hidden'); document.getElementById('loc-horario-detalhado').classList.add('hidden'); } else { document.getElementById('loc-horario-fixo').classList.add('hidden'); document.getElementById('loc-horario-detalhado').classList.remove('hidden'); } }
        function toggleParticularPanel() { const isChecked = document.getElementById('acc-particular-cb').checked; const panel = document.getElementById('particular-panel'); if (isChecked) { panel.classList.remove('hidden'); panel.classList.add('flex'); } else { panel.classList.add('hidden'); panel.classList.remove('flex'); } }
        function toggleElement(id) { const el = document.getElementById(id); if(el.classList.contains('hidden')) el.classList.remove('hidden'); else el.classList.add('hidden'); }

        // --- DATA HELPERS ---
        function normalizeEqs(eqs) { if (!eqs) return []; return eqs.map(eq => typeof eq === 'string' ? { id: eq, condition: 0 } : eq); }
        function getAverageCondition(eqs) { const valid = eqs.filter(e => e.condition > 0); if (valid.length === 0) return 0; return Math.round(valid.reduce((acc, curr) => acc + parseInt(curr.condition), 0) / valid.length); }
        function formatPrice(loc) {
            let basePrice = parseFloat(loc.price) || 0; let baseCurr = loc.currency || 'BRL'; 
            if (loc.accessData && !loc.accessData.isFree) { basePrice = parseFloat(loc.accessData.price) || 0; baseCurr = loc.accessData.currency || 'BRL'; } else if (loc.accessData && loc.accessData.isFree) { basePrice = 0; }
            if (basePrice === 0) return t('priceFree');
            const targetCurr = currentLang === 'en' ? 'USD' : 'BRL';
            if (baseCurr === targetCurr) { return targetCurr === 'BRL' ? `R$ ${basePrice.toFixed(2).replace('.', ',')}` : `$ ${basePrice.toFixed(2)}`; }
            if (!usdToBrlRate) { return baseCurr === 'BRL' ? `R$ ${basePrice.toFixed(2).replace('.', ',')}` : `$ ${basePrice.toFixed(2)}`; }
            if (targetCurr === 'BRL') { return `R$ ${(basePrice * usdToBrlRate).toFixed(2).replace('.', ',')}`; } else { return `$ ${(basePrice / usdToBrlRate).toFixed(2)}`; }
        }

        // --- VISIBILITY (OCULTAR) & CLONING ---
        function toggleHiddenFilter() {
            filterHiddenOnly = document.getElementById('filter-hidden-cb') ? document.getElementById('filter-hidden-cb').checked : false;
            const restoreBtn = document.getElementById('btn-restore-hidden');
            if(filterHiddenOnly) { restoreBtn.classList.remove('hidden'); } 
            else { restoreBtn.classList.add('hidden'); }
            renderCatalog();
        }

        function restoreAllHidden() {
            hiddenLocations.clear();
            localStorage.setItem('calismap_hidden', JSON.stringify([...hiddenLocations]));
            if (document.getElementById('filter-hidden-cb')) document.getElementById('filter-hidden-cb').checked = false;
            filterHiddenOnly = false;
            document.getElementById('btn-restore-hidden').classList.add('hidden');
            renderCatalog();
        }

        function toggleHide(id, e) {
            if(e) e.stopPropagation();
            if (hiddenLocations.has(id)) hiddenLocations.delete(id);
            else hiddenLocations.add(id);
            localStorage.setItem('calismap_hidden', JSON.stringify([...hiddenLocations]));
            renderCatalog();
            if (selectedLocationId === id && !document.getElementById('detailsModal').classList.contains('hidden')) {
                openDetails(id); 
            }
        }

        function toggleHideFromDetails() {
            if(!selectedLocationId) return;
            toggleHide(selectedLocationId);
        }

        function cloneToLocal() {
            if(!selectedLocationId) return;
            const loc = cloudLocations.find(l => l.id === selectedLocationId) || onlineLocations.find(l => l.id === selectedLocationId);
            if(!loc) return;
            
            const localCopy = JSON.parse(JSON.stringify(loc));
            localCopy.id = 'loc_copy_' + Date.now();
            localCopy.isCloud = false;
            localCopy.isOnline = false;
            localCopy.ownerId = f_currentUser ? f_currentUser.uid : 'local';
            localCopy.ownerName = f_currentUser ? (f_currentUser.displayName || 'Usuário') : 'Usuário';
            localCopy.ownerIsAdmin = false;
            localCopy.timestamp = Date.now();
            
            localLocations.push(localCopy);
            saveLocalDB();
            closeModal('detailsModal');
            alert(t('cloneSuccess'));
            openDetails(localCopy.id);
        }

        async function reportLocation() {
            if(!selectedLocationId) return;
            const reason = prompt(t('reportReason'));
            if(!reason) return;
            
            const loc = locations.find(l => l.id === selectedLocationId) || onlineLocations.find(l => l.id === selectedLocationId);
            if(!loc) return;

            if (f_db) {
                try {
                    const reportId = 'rep_' + Date.now();
                    const docRef = window.f_doc(f_db, 'artifacts', f_appId, 'public', 'data', 'reports', reportId);
                    await window.f_setDoc(docRef, {
                        reportId: reportId,
                        locationId: loc.id,
                        locationName: loc.name,
                        reason: reason,
                        reportedBy: f_currentUser ? f_currentUser.uid : 'anonymous',
                        timestamp: Date.now()
                    });
                    alert(t('reportSuccess'));
                } catch(e) {
                    alert("Erro ao enviar denúncia.");
                }
            }
        }

        async function viewReports() {
            if(!isAdmin() || !f_db) return;
            
            try {
                const colRef = window.f_collection(f_db, 'artifacts', f_appId, 'public', 'data', 'reports');
                const snapshot = await window.f_getDocs(colRef);
                let reportsHtml = '';
                
                snapshot.forEach(doc => {
                    const rep = doc.data();
                    const dateStr = new Date(rep.timestamp).toLocaleString('pt-BR');
                    reportsHtml += `
                        <div class="p-3 border border-red-200 bg-red-50 dark:bg-red-900/10 dark:border-red-800 rounded mb-2 text-sm" id="rep-${esc(rep.reportId)}">
                            <strong>Local:</strong> ${esc(rep.locationName)} <br>
                            <strong>Motivo:</strong> ${esc(rep.reason)} <br>
                            <span class="text-xs text-gray-500 dark:text-gray-400">${dateStr}</span>
                            <div class="mt-2 flex gap-2 flex-wrap">
                                <button onclick="openDetails(${jsArg(rep.locationId)}); closeModal('reportsModal');" class="bg-indigo-500 hover:bg-indigo-600 text-white px-3 py-1.5 rounded text-xs font-bold transition">${t('btnViewLoc')}</button>
                                <button onclick="deleteLocationAdmin(${jsArg(rep.locationId)})" class="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded text-xs font-bold transition">${t('btnDelLoc')}</button>
                                <button onclick="deleteReport(${jsArg(rep.reportId)})" class="bg-gray-500 hover:bg-gray-600 text-white px-3 py-1.5 rounded text-xs font-bold transition">${t('btnDiscard')}</button>
                            </div>
                        </div>
                    `;
                });
                
                if(!reportsHtml) reportsHtml = `<p class="text-gray-500 text-sm">${t('noReports')}</p>`;
                
                document.getElementById('reports-container').innerHTML = reportsHtml;
                openModal('reportsModal');
                closeDbModal();
            } catch(e) {
                alert("Erro ao buscar denúncias: " + e.message);
            }
        }

        async function deleteReport(reportId) {
            if(!isAdmin() || !f_db) return;
            try {
                const docRef = window.f_doc(f_db, 'artifacts', f_appId, 'public', 'data', 'reports', reportId);
                await window.f_deleteDoc(docRef);
                const el = document.getElementById('rep-'+reportId);
                if(el) el.remove();
            } catch(e) { alert("Erro ao deletar denúncia"); }
        }

        async function deleteLocationAdmin(locId) {
            if(!isAdmin() || !f_db) return;
            if(confirm(t('confirmDelete'))) {
                try {
                    const docRef = window.f_doc(f_db, 'artifacts', f_appId, 'public', 'data', 'locations', locId);
                    await window.f_deleteDoc(docRef);
                    alert("Local excluído com sucesso.");
                    closeModal('reportsModal');
                } catch(e) { alert("Erro: " + e.message); }
            }
        }

        // --- DATABASE LOGIC ---
        const defaultLocations = [];

        function updateCombinedDB() {
            locations = [...localLocations, ...cloudLocations];
            refreshMapMarkers();
            renderCatalog();
        }

        function loadLocalDB() {
            const data = localStorage.getItem(DB_KEY);
            if (data) {
                try { localLocations = JSON.parse(data); } catch (e) { localLocations = []; }
                updateCombinedDB();
            } else {
                if (defaultLocations && defaultLocations.length > 0) {
                    localLocations = JSON.parse(JSON.stringify(defaultLocations));
                    saveLocalDB();
                } else {
                    localLocations = [];
                    updateCombinedDB();
                }
            }
        }

        function saveLocalDB() {
            localStorage.setItem(DB_KEY, JSON.stringify(localLocations));
            updateCombinedDB();
        }

        function exportSpecificData(dataArray, filenamePrefix) {
            if(dataArray.length === 0) { alert(t('alertInvalidFile')); return; }
            const dataStr = JSON.stringify(dataArray, null, 2);
            const blob = new Blob([dataStr], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = `${filenamePrefix}_${new Date().toISOString().split('T')[0]}.json`; a.click(); URL.revokeObjectURL(url);
        }

        function exportData() { exportSpecificData(locations, 'calismap_db_completo'); }
        function exportFavorites() { exportSpecificData(locations.filter(l => l.isFavorite), 'calismap_favs'); }
        function exportSingleLocation() { const loc = locations.find(l => l.id === selectedLocationId); if(loc) exportSpecificData([loc], `calismap_loc_${loc.name.replace(/\s+/g, '_')}`); }
        function closeDbModal() { closeModal('dbModal'); cancelDbAction(); }

        // --- IMPORT/SYNC NUVEM E LOCAL ---

        async function syncLocalToCloud() {
            if (!isAdmin()) { alert(t('alertAdminOnly')); return; }
            if (localLocations.length === 0) return;
            if (!confirm(t('confirmSync'))) return;
            
            closeDbModal();
            let count = 0;
            try {
                for (let loc of localLocations) {
                    loc.ownerId = f_currentUser.uid;
                    loc.ownerName = f_currentUser.displayName || 'Administrador';
                    loc.ownerIsAdmin = true;
                    const docRef = window.f_doc(f_db, 'artifacts', f_appId, 'public', 'data', 'locations', loc.id);
                    await window.f_setDoc(docRef, loc);
                    count++;
                }
                alert(`Sucesso! ${count} locais foram copiados para a nuvem.`);
            } catch (err) {
                alert("Erro ao sincronizar com a nuvem: " + err.message);
            }
        }

        async function importJsonToCloud(event) {
            if (!isAdmin()) { alert(t('alertAdminOnly')); return; }
            const file = event.target.files[0]; if (!file) return; 
            const reader = new FileReader();
            
            reader.onload = async function(e) {
                try {
                    const imported = JSON.parse(e.target.result);
                    if (Array.isArray(imported)) {
                        closeDbModal();
                        let count = 0;
                        for(let loc of imported) {
                            loc.ownerId = f_currentUser.uid;
                            loc.ownerName = f_currentUser.displayName || 'Administrador';
                            loc.ownerIsAdmin = true;
                            if(!loc.id) loc.id = 'loc_' + Date.now() + '_' + count;
                            const docRef = window.f_doc(f_db, 'artifacts', f_appId, 'public', 'data', 'locations', loc.id);
                            await window.f_setDoc(docRef, loc);
                            count++;
                        }
                        alert(`Sucesso! ${count} locais foram salvos direto na Nuvem Pública.`);
                    } else alert(t('alertInvalidFile'));
                } catch (err) { alert(t('alertInvalidFile')); }
            }; 
            reader.readAsText(file); 
            event.target.value = '';
        }

        async function publishSingleToCloud() {
            if (!f_currentUser || f_currentUser.isAnonymous) {
                alert(t('reqLoginPublish'));
                return;
            }
            if(!selectedLocationId) return;
            
            const locIndex = localLocations.findIndex(l => l.id === selectedLocationId);
            if(locIndex === -1) return; // Não é um local privado

            const loc = localLocations[locIndex];
            loc.ownerId = f_currentUser.uid;
            loc.ownerName = f_currentUser.displayName || 'Usuário';
            loc.ownerIsAdmin = isAdmin();
            
            try {
                const btn = document.getElementById('det-btn-publish');
                btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Publicando...`;
                lucide.createIcons();
                
                // V39: Proximity validation before publishing to cloud
                const isDuplicate = cloudLocations.some(cLoc => {
                    return calculateDistance(loc.lat, loc.lng, cLoc.lat, cLoc.lng) <= 0.02; // 20m
                });
                
                if (isDuplicate) {
                    alert(t('errProximity'));
                    btn.innerHTML = `<i data-lucide="cloud-upload" class="w-4 h-4"></i> <span data-i18n="btnPublishCloud">${t('btnPublishCloud')}</span>`;
                    lucide.createIcons();
                    return;
                }

                const docRef = window.f_doc(f_db, 'artifacts', f_appId, 'public', 'data', 'locations', loc.id);
                await window.f_setDoc(docRef, loc);
                
                // Retira da base puramente local para evitar dor de cabeça com duplicatas
                localLocations.splice(locIndex, 1);
                saveLocalDB();
                
                closeModal('detailsModal');
                alert(t('alertPublishSuccess'));
            } catch(e) {
                alert("Erro ao publicar: " + e.message);
                const btn = document.getElementById('det-btn-publish');
                btn.innerHTML = `<i data-lucide="cloud-upload" class="w-4 h-4"></i> <span data-i18n="btnPublishCloud">${t('btnPublishCloud')}</span>`;
                lucide.createIcons();
            }
        }

        // Importações locais antigas
        function mergeData(event) {
            const file = event.target.files[0]; if (!file) return; const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const imported = JSON.parse(e.target.result);
                    if (Array.isArray(imported)) {
                        const existingIds = new Set(localLocations.map(l => l.id));
                        const newLocs = imported.filter(l => !existingIds.has(l.id));
                        localLocations = [...localLocations, ...newLocs];
                        saveLocalDB(); closeDbModal(); alert(`${t('alertMergeSuccess')} (${newLocs.length})`);
                    } else alert(t('alertInvalidFile'));
                } catch (err) { alert(t('alertInvalidFile')); }
            }; reader.readAsText(file); event.target.value = '';
        }

        function replaceData(event) {
            const file = event.target.files[0]; if (!file) return; const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const imported = JSON.parse(e.target.result);
                    if (Array.isArray(imported)) {
                        localLocations = imported;
                        saveLocalDB(); closeDbModal(); alert(t('alertDbReplaced'));
                    } else alert(t('alertInvalidFile'));
                } catch (err) { alert(t('alertInvalidFile')); }
            }; reader.readAsText(file); event.target.value = '';
        }

        function importTakeout(event) {
            const file = event.target.files[0]; if (!file) return; const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const imported = JSON.parse(e.target.result);
                    if (imported && imported.type === "FeatureCollection" && Array.isArray(imported.features)) {
                        const newLocs = []; let skipped = 0;
                        imported.features.forEach((feat, idx) => {
                            if (!feat.geometry || !feat.geometry.coordinates) return;
                            const lng = feat.geometry.coordinates[0]; const lat = feat.geometry.coordinates[1];
                            if (lat === 0 && lng === 0) { skipped++; return; }
                            const props = feat.properties || {};
                            let name = props.Title || props.name || (props.location && props.location.name) || 'Local Salvo (Google Maps)';
                            let descParts = [];
                            if (props.review_text_published) descParts.push(`Nota Google: ${props.five_star_rating_published} estrelas\nComentário: ${props.review_text_published}`);
                            if (props.location && props.location.address) descParts.push(props.location.address);
                            if (props.google_maps_url) descParts.push(props.google_maps_url);
                            if (props.Comment && !props.Comment.includes("Não há nenhuma informação")) descParts.push(`Nota: ${props.Comment}`);
                            newLocs.push({ id: 'loc_takeout_' + Date.now() + '_' + idx, name, desc: descParts.join('\n\n'), price: 0, currency: 'BRL', lat, lng, equipments: [], photos: [], links: [], isFavorite: true, isOnline: false, timestamp: (props.date ? new Date(props.date).getTime() : Date.now()) });
                        });
                        if (newLocs.length > 0) { localLocations = [...localLocations, ...newLocs]; saveLocalDB(); closeDbModal(); alert(`${t('alertTakeoutSuccess')} (${newLocs.length})`); } else alert(t('alertInvalidFile'));
                    } else alert(t('alertInvalidFile'));
                } catch (err) { alert(t('alertInvalidFile')); }
            }; reader.readAsText(file); event.target.value = '';
        }

        function importarPorURL() {
            const url = prompt(t('promptUrl')); if (!url) return;
            let lat = null, lng = null; const matchAt = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/); const matchSearch = url.match(/search\/(-?\d+\.\d+),(-?\d+\.\d+)/);
            if (matchAt) { lat = parseFloat(matchAt[1]); lng = parseFloat(matchAt[2]); } else if (matchSearch) { lat = parseFloat(matchSearch[1]); lng = parseFloat(matchSearch[2]); }
            if (lat !== null && lng !== null) {
                let name = "Local Importado"; const placeMatch = url.match(/place\/([^\/]+)/); if (placeMatch) name = decodeURIComponent(placeMatch[1].replace(/\+/g, ' '));
                localLocations.push({ id: 'loc_url_' + Date.now(), name: name, desc: "URL:\n" + url, price: 0, currency: 'BRL', lat: lat, lng: lng, equipments: [], photos: [], links: [], isFavorite: true, isOnline: false, timestamp: Date.now() });
                saveLocalDB(); closeDbModal(); alert(t('alertImportSuccess')); map.flyTo([lat, lng], 16);
            } else { alert(t('alertLinkFail')); }
        }

        // --- CSV PARSING & IMPORT ---
        function parseCSV(text) {
            const rows = []; let row = []; let inQuotes = false; let val = '';
            for (let i = 0; i < text.length; i++) {
                let c = text[i];
                if (inQuotes) { if (c === '"') { if (i + 1 < text.length && text[i+1] === '"') { val += '"'; i++; } else { inQuotes = false; } } else { val += c; } } else {
                    if (c === '"') { inQuotes = true; } else if (c === ',') { row.push(val); val = ''; } else if (c === '\n' || c === '\r') { row.push(val); val = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; if (c === '\r' && i + 1 < text.length && text[i+1] === '\n') i++; } else { val += c; }
                }
            }
            if (val !== '' || row.length > 0) { row.push(val); rows.push(row); } return rows;
        }

        async function importCSV(event) {
            const file = event.target.files[0]; if (!file) return; const reader = new FileReader();
            reader.onload = async function(e) {
                const rows = parseCSV(e.target.result); if (rows.length < 2) { alert(t('alertInvalidFile')); return; }
                document.getElementById('db-menu').classList.add('hidden'); document.getElementById('db-menu').classList.remove('flex'); document.getElementById('db-import-progress').classList.remove('hidden'); document.getElementById('db-import-progress').classList.add('flex');
                const dataRows = rows.slice(1); let importedCount = 0;
                for (let i = 0; i < dataRows.length; i++) {
                    const row = dataRows[i]; const title = row[0] ? row[0].trim() : ''; const nota = row[1] ? row[1].trim() : ''; const url = row[2] ? row[2].trim() : ''; const comentar = row[4] ? row[4].trim() : '';
                    if (!url && !title) continue;
                    document.getElementById('import-progress-text').innerText = `${t('processing')} ${i + 1} / ${dataRows.length}...`;
                    let lat = null, lng = null; let query = title; if (query === 'Alfinete inserido' || query.includes('°')) query = nota;
                    const searchMatch = url.match(/search\/(-?\d+\.\d+),(-?\d+\.\d+)/);
                    if (searchMatch) { lat = parseFloat(searchMatch[1]); lng = parseFloat(searchMatch[2]); } else {
                        if (!query) continue; await new Promise(r => setTimeout(r, 1100));
                        try { const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`); const data = await res.json(); if (data && data.length > 0) { lat = parseFloat(data[0].lat); lng = parseFloat(data[0].lon); } else continue; } catch(err) { continue; }
                    }
                    if (lat !== null && lng !== null) {
                        let descParts = []; if (nota && nota !== query) descParts.push(`Nota: ${nota}`); if (url) descParts.push(`URL Original: ${url}`); if (comentar) descParts.push(`Comentário: ${comentar}`);
                        let finalTitle = title; if (finalTitle === 'Alfinete inserido' || finalTitle.includes('°')) finalTitle = nota || 'Local Salvo (Google Maps)';
                        localLocations.push({ id: 'loc_csv_' + Date.now() + '_' + i, name: finalTitle, desc: descParts.join('\n\n'), price: 0, currency: 'BRL', lat: lat, lng: lng, equipments: [], photos: [], links: [], isFavorite: true, isOnline: false, timestamp: Date.now() });
                        importedCount++;
                    }
                }
                saveLocalDB(); document.getElementById('db-import-progress').classList.add('hidden'); document.getElementById('db-import-progress').classList.remove('flex'); document.getElementById('db-menu').classList.remove('hidden'); document.getElementById('db-menu').classList.add('flex'); closeDbModal(); alert(`${t('alertCsvSuccess')} (${importedCount})`); lucide.createIcons();
            }; reader.readAsText(file); event.target.value = '';
        }

        function executeClear() { localLocations = []; saveLocalDB(); closeDbModal(); alert(t('alertDbCleared')); }
        function confirmDbAction(actionType) {
            document.getElementById('db-menu').classList.add('hidden'); document.getElementById('db-menu').classList.remove('flex'); document.getElementById('db-confirm').classList.remove('hidden'); document.getElementById('db-confirm').classList.add('flex');
            const btnClear = document.getElementById('db-btn-clear'); const btnReplace = document.getElementById('db-btn-replace');
            const textClear = document.getElementById('text-btn-clear'); const textReplace = document.getElementById('text-btn-replace');
            const inputReplace = document.getElementById('db-input-replace');
            btnClear.classList.add('hidden'); btnReplace.classList.add('hidden');
            let btn, textSpan; let seconds = 15;
            if(actionType === 'clear') { btn = btnClear; textSpan = textClear; btn.classList.remove('hidden'); } else if (actionType === 'replace') { btn = btnReplace; textSpan = textReplace; btn.classList.remove('hidden'); }
            btn.classList.add('opacity-50', 'cursor-not-allowed'); btn.classList.remove('hover:bg-red-700', 'hover:bg-orange-700', 'cursor-pointer');
            if(inputReplace) inputReplace.disabled = true; textSpan.innerText = `${t('btnConfirmWait')} (${seconds}s)`;
            clearInterval(dbCountdownInterval);
            dbCountdownInterval = setInterval(() => {
                seconds--;
                if(seconds <= 0) {
                    clearInterval(dbCountdownInterval); btn.classList.remove('opacity-50', 'cursor-not-allowed');
                    if(actionType === 'clear') { textSpan.innerText = t('btnConfirmClear'); btn.classList.add('hover:bg-red-700'); } else { textSpan.innerText = t('btnConfirmReplace'); btn.classList.add('hover:bg-orange-700', 'cursor-pointer'); if(inputReplace) inputReplace.disabled = false; }
                } else { textSpan.innerText = `${t('btnConfirmWait')} (${seconds}s)`; }
            }, 1000);
        }
        function cancelDbAction() { clearInterval(dbCountdownInterval); document.getElementById('db-confirm').classList.add('hidden'); document.getElementById('db-confirm').classList.remove('flex'); document.getElementById('db-menu').classList.remove('hidden'); document.getElementById('db-menu').classList.add('flex'); }

        // --- UI & RENDER LOGIC ---
        function updatePricePreview() {
            const previewEl = document.getElementById('price-preview'); const price = parseFloat(document.getElementById('loc-price').value) || 0; const curr = document.getElementById('loc-currency').value;
            if (price === 0 || !usdToBrlRate) { previewEl.classList.add('hidden'); return; }
            previewEl.classList.remove('hidden'); let converted, symbol; const targetCurr = currentLang === 'en' ? 'USD' : 'BRL';
            if (curr === targetCurr) { if (curr === 'BRL') { converted = price / usdToBrlRate; symbol = '$'; } else { converted = price * usdToBrlRate; symbol = 'R$'; } } else { if (curr === 'BRL') { converted = price / usdToBrlRate; symbol = '$'; } else { converted = price * usdToBrlRate; symbol = 'R$'; } }
            previewEl.innerText = `${t('approx')} ${symbol} ${symbol === 'R$' ? converted.toFixed(2).replace('.', ',') : converted.toFixed(2)}`;
        }

        function renderEquipmentFilters() {
            const container = document.getElementById('filter-equipments'); let html = '';
            EQUIPMENTS.forEach(eqId => { html += `<label class="inline-flex items-center gap-1 cursor-pointer bg-gray-200 dark:bg-gray-800 px-2 py-1 rounded-full text-xs hover:bg-gray-300 dark:hover:bg-gray-700 transition"><input type="checkbox" value="${eqId}" onchange="toggleFilter('${eqId}')" class="eq-filter-cb hidden peer"><span class="w-3 h-3 rounded-full border border-gray-400 peer-checked:bg-indigo-500 peer-checked:border-indigo-500 transition-colors"></span> ${t(eqId)}</label>`; }); container.innerHTML = html;
        }

        function renderConditionFilters() {
            const container = document.getElementById('filter-conditions'); let html = '';
            [6, 5, 4, 3, 2, 1, 0].forEach(key => { const c = CONDITIONS[key]; html += `<label class="inline-flex items-center gap-1 cursor-pointer bg-gray-200 dark:bg-gray-800 px-2 py-1 rounded-full text-xs hover:bg-gray-300 dark:hover:bg-gray-700 transition"><input type="checkbox" value="${key}" onchange="toggleCondFilter('${key}')" class="cond-filter-cb hidden peer"><span class="w-2.5 h-2.5 rounded-full ${c.bg} border border-gray-400 peer-checked:ring-2 peer-checked:ring-offset-1 peer-checked:ring-indigo-500 transition-all"></span> ${t('cond' + key)}</label>`; }); container.innerHTML = html;
        }

        function renderEquipmentForm() {
            const container = document.getElementById('form-equipments'); let html = '<div class="flex flex-col gap-2">';
            const condOptions = Object.keys(CONDITIONS).sort((a,b)=>b-a).map(k => `<option value="${k}" ${k == 0 ? 'selected' : ''}>${k == 0 ? t('state') + ': ' : ''}${t('cond' + k)}</option>`).join('');
            const renderEq = (eqId) => { return `<div class="border border-gray-200 dark:border-gray-700 rounded-lg p-2 bg-gray-50 dark:bg-gray-800/50"><label class="flex items-center gap-2 cursor-pointer font-medium"><input type="checkbox" id="cb-eq-${eqId}" value="${eqId}" onchange="toggleEqForm('${eqId}')" class="form-eq-cb text-indigo-600 rounded focus:ring-indigo-500 bg-gray-200 border-gray-300"> ${t(eqId)}</label><div id="eq-details-${eqId}" class="hidden mt-2 pl-6 flex flex-col gap-2 border-l-2 border-indigo-200 dark:border-indigo-900 ml-1.5"><select id="eq-cond-${eqId}" class="w-full text-sm bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded p-1.5 focus:ring-1 focus:ring-indigo-500 outline-none text-gray-700 dark:text-gray-300">${condOptions}</select></div></div>`; };
            CORE_EQUIPS.forEach(eqId => html += renderEq(eqId));
            html += `<button type="button" id="btn-expand-eq" onclick="toggleExtraEqs()" class="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 hover:text-indigo-800 dark:hover:text-indigo-300 transition w-max my-1"><i data-lucide="chevron-down" class="w-4 h-4" id="icon-expand-eq"></i> <span id="text-expand-eq">${t('expandEq')}</span></button><div id="extra-eq-container" class="hidden flex-col gap-2">`;
            EXTRA_EQUIPS.forEach(eqId => html += renderEq(eqId));
            html += `</div><div id="custom-eq-container" class="flex flex-col gap-2 empty:hidden mt-1 border-t border-gray-200 dark:border-gray-700 pt-2"></div><button type="button" onclick="addCustomEq()" class="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 hover:text-emerald-800 dark:hover:text-emerald-300 transition w-max mt-1"><i data-lucide="plus-circle" class="w-4 h-4"></i> <span>${t('addOtherEq')}</span></button></div>`;
            container.innerHTML = html;
        }

        function toggleExtraEqs(forceState = null) {
            const container = document.getElementById('extra-eq-container'); if(!container) return; const icon = document.getElementById('icon-expand-eq'); const text = document.getElementById('text-expand-eq');
            let willShow = container.classList.contains('hidden'); if (forceState === true) willShow = true; if (forceState === false) willShow = false;
            if (willShow) { container.classList.remove('hidden'); container.classList.add('flex'); icon.setAttribute('data-lucide', 'chevron-up'); text.innerText = t('collapseEq'); } else { container.classList.add('hidden'); container.classList.remove('flex'); icon.setAttribute('data-lucide', 'chevron-down'); text.innerText = t('expandEq'); } lucide.createIcons();
        }

        let customEqCounter = 0;
        function addCustomEq(existingDesc = '', existingCond = 0) {
            const container = document.getElementById('custom-eq-container'); if (container.children.length >= 15) { alert(t('alertMaxCustomEq')); return; }
            const eqId = 'custom_' + Date.now() + '_' + customEqCounter++; const condOptions = Object.keys(CONDITIONS).sort((a,b)=>b-a).map(k => `<option value="${k}" ${k == existingCond ? 'selected' : ''}>${k == 0 ? t('state') + ': ' : ''}${t('cond' + k)}</option>`).join('');
            const html = `<div id="wrapper-${eqId}" class="border border-emerald-200 dark:border-emerald-900/50 rounded-lg p-2 bg-emerald-50 dark:bg-emerald-900/10 relative mt-1"><button type="button" onclick="document.getElementById('wrapper-${eqId}').remove()" class="absolute top-2 right-2 text-red-500 hover:text-red-700 transition" title="Remover"><i data-lucide="trash-2" class="w-4 h-4"></i></button><div class="flex flex-col gap-2 pr-6"><input type="text" id="name-${eqId}" value="${esc(existingDesc)}" placeholder="${t('customEqNamePlaceholder')}" required class="w-full text-sm bg-white dark:bg-gray-900 border border-emerald-300 dark:border-emerald-700 rounded p-1.5 focus:ring-1 focus:ring-emerald-500 outline-none"><select id="cond-${eqId}" class="w-full text-sm bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded p-1.5 focus:ring-1 focus:ring-emerald-500 outline-none text-gray-700 dark:text-gray-300">${condOptions}</select></div></div>`;
            container.insertAdjacentHTML('beforeend', html); lucide.createIcons();
        }

        function toggleEqForm(id) { const details = document.getElementById(`eq-details-${id}`); if(details) { if(document.getElementById(`cb-eq-${id}`).checked) details.classList.remove('hidden'); else details.classList.add('hidden'); } }
        function toggleFilter(eqId) { if (filterEquips.has(eqId)) filterEquips.delete(eqId); else filterEquips.add(eqId); renderCatalog(); }
        function toggleCondFilter(condId) { if (filterConditions.has(condId)) filterConditions.delete(condId); else filterConditions.add(condId); renderCatalog(); }
        function togglePriceFilter(priceId) { if (filterPrices.has(priceId)) filterPrices.delete(priceId); else filterPrices.add(priceId); renderCatalog(); }

        function clearFilters() { filterEquips.clear(); filterConditions.clear(); filterPrices.clear(); document.querySelectorAll('.eq-filter-cb, .cond-filter-cb, .price-filter-cb').forEach(cb => cb.checked = false); filterFavOnly = false; if(document.getElementById('filter-fav-cb')) document.getElementById('filter-fav-cb').checked = false; filterHiddenOnly = false; if(document.getElementById('filter-hidden-cb')) document.getElementById('filter-hidden-cb').checked = false; document.getElementById('btn-restore-hidden').classList.add('hidden'); searchTerm = ''; if(document.getElementById('main-search-input')) document.getElementById('main-search-input').value = ''; renderCatalog(); }
        function selectAllEquips() { EQUIPMENTS.forEach(eqId => filterEquips.add(eqId)); document.querySelectorAll('.eq-filter-cb').forEach(cb => cb.checked = true); renderCatalog(); }
        function showSearchScopes() { const scopes = document.getElementById('search-scopes'); if (scopes) { scopes.classList.remove('hidden'); scopes.classList.add('flex'); } }
        function hideSearchScopes() { const scopes = document.getElementById('search-scopes'); if (scopes) { scopes.classList.add('hidden'); scopes.classList.remove('flex'); } }
        function executeSearchManual() { hideSearchScopes(); performSearch(); document.getElementById('main-search-input').blur(); }
        function handleSearchKey(e) { if (e.key === 'Enter') { e.preventDefault(); executeSearchManual(); } }

        function openSearchBar() { document.getElementById('nav-actions').classList.add('hidden'); document.getElementById('nav-logo').classList.add('hidden'); const searchContainer = document.getElementById('nav-search-container'); searchContainer.classList.remove('hidden'); searchContainer.classList.add('flex'); showSearchScopes(); setTimeout(() => { document.getElementById('main-search-input').focus(); }, 50); }
        function closeSearchBar() { const searchContainer = document.getElementById('nav-search-container'); searchContainer.classList.add('hidden'); searchContainer.classList.remove('flex'); document.getElementById('nav-actions').classList.remove('hidden'); document.getElementById('nav-logo').classList.remove('hidden'); document.getElementById('main-search-input').value = ''; searchTerm = ''; performSearch(); }
        function handleSearch(e) { searchTerm = e.target.value.toLowerCase(); clearTimeout(searchTimeout); searchTimeout = setTimeout(() => { performSearch(); }, 600); }

        async function performSearch() {
            const doOnline = document.getElementById('search-online').checked;
            if (doOnline && searchTerm.length >= 3) {
                try {
                    let url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchTerm)}&limit=10`;
                    if(userLocation) url += `&lat=${userLocation.lat}&lon=${userLocation.lng}`; 
                    const res = await fetch(url); const data = await res.json();
                    onlineLocations = data.map(item => ({ id: 'online_' + item.place_id, name: item.name || item.display_name.split(',')[0], desc: item.display_name, lat: parseFloat(item.lat), lng: parseFloat(item.lon), equipments: [], photos: [], links: [], price: 0, currency: 'BRL', isFavorite: false, isOnline: true }));
                } catch(e) { onlineLocations = []; }
            } else { onlineLocations = []; }
            renderCatalog();
        }

        function toggleFavFilter() { filterFavOnly = document.getElementById('filter-fav-cb') ? document.getElementById('filter-fav-cb').checked : false; renderCatalog(); }

        function toggleFavorite() {
            if(!selectedLocationId) return;
            let loc = localLocations.find(l => l.id === selectedLocationId);
            let isCloudFav = false;
            
            if(!loc) { loc = cloudLocations.find(l => l.id === selectedLocationId); isCloudFav = true; }
            
            if(loc) {
                loc.isFavorite = !loc.isFavorite;
                
                if (isCloudFav) {
                    if (loc.isFavorite) {
                        const localCopy = JSON.parse(JSON.stringify(loc));
                        localCopy.id = 'loc_copy_' + loc.id;
                        localCopy.isCloud = false;
                        localLocations.push(localCopy);
                    }
                    saveLocalDB();
                } else {
                    saveLocalDB();
                }
                
                const favIcon = document.getElementById('det-fav-icon');
                if(loc.isFavorite) { favIcon.classList.add('fill-pink-500', 'text-pink-500'); favIcon.classList.remove('text-gray-300'); } 
                else { favIcon.classList.remove('fill-pink-500', 'text-pink-500'); favIcon.classList.add('text-gray-300'); }
            } else { alert(t('favHelpWeb')); }
        }

        async function drawRoute(destLat, destLng) {
            if (!userLocation) return; clearRoute();
            try {
                const url = `https://router.project-osrm.org/route/v1/foot/${userLocation.lng},${userLocation.lat};${destLng},${destLat}?geometries=geojson`;
                const response = await fetch(url); const data = await response.json();
                if (data.routes && data.routes[0]) {
                    const coords = data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
                    currentRouteLayer = L.polyline(coords, { color: '#6366f1', weight: 5, opacity: 0.6, dashArray: '8, 8', lineCap: 'round', lineJoin: 'round' }).addTo(map);
                } else throw new Error("No route");
            } catch(e) { currentRouteLayer = L.polyline([[userLocation.lat, userLocation.lng], [destLat, destLng]], { color: '#6366f1', weight: 4, opacity: 0.5, dashArray: '5, 10' }).addTo(map); }
        }
        function clearRoute() { if (currentRouteLayer) { map.removeLayer(currentRouteLayer); currentRouteLayer = null; } }

        function getCombinedLocations() {
            let combined = [];
            const doSearch = document.getElementById('search-local') ? document.getElementById('search-local').checked : true;
            const doOnline = document.getElementById('search-online') ? document.getElementById('search-online').checked : false;

            const showCloud = document.getElementById('filter-db-cloud') ? document.getElementById('filter-db-cloud').checked : true;
            const showLocal = document.getElementById('filter-db-local') ? document.getElementById('filter-db-local').checked : true;

            if (doSearch) {
                let baseLocations = [];
                if (showLocal) baseLocations = [...baseLocations, ...localLocations];
                if (showCloud) baseLocations = [...baseLocations, ...cloudLocations];

                const uniqueLocs = []; const mapIds = new Set();
                for (const item of baseLocations) {
                    if (!mapIds.has(item.id)) { mapIds.add(item.id); uniqueLocs.push(item); }
                }

                combined = uniqueLocs.filter(loc => {
                    if (filterHiddenOnly) { if (!hiddenLocations.has(loc.id)) return false; } 
                    else { if (hiddenLocations.has(loc.id)) return false; }

                    if (filterFavOnly && !loc.isFavorite) return false;
                    const eqs = normalizeEqs(loc.equipments);

                    if (searchTerm) {
                        const term = searchTerm.toLowerCase();
                        const nameMatch = (loc.name || '').toLowerCase().includes(term);
                        const descMatch = (loc.desc || '').toLowerCase().includes(term);
                        const eqMatch = eqs.some(eq => {
                            const label = t(eq.id).toLowerCase();
                            return label.includes(term) || (eq.desc || '').toLowerCase().includes(term);
                        });
                        if (!nameMatch && !descMatch && !eqMatch) return false;
                    }
                    
                    if (filterEquips.size > 0) {
                        const locEqIds = eqs.map(e => e.id); let hasAll = true;
                        for (let eq of filterEquips) { if (!locEqIds.includes(eq)) { hasAll = false; break; } }
                        if(!hasAll) return false;
                    }

                    if (filterConditions.size > 0 && !filterConditions.has(getAverageCondition(eqs).toString())) return false;

                    if (filterPrices.size > 0) {
                        let isFree = (parseFloat(loc.price) || 0) === 0;
                        if (loc.accessData && loc.accessData.isFree === false) isFree = false;
                        else if (loc.accessData && loc.accessData.isFree === true) isFree = true;
                        
                        if (filterPrices.has('free') && !filterPrices.has('paid') && !isFree) return false;
                        if (filterPrices.has('paid') && !filterPrices.has('free') && isFree) return false;
                    }

                    return true;
                });
            }

            if (doOnline && searchTerm.length >= 3) {
                if (filterEquips.size === 0 && filterConditions.size === 0 && filterPrices.size === 0 && !filterFavOnly && !filterHiddenOnly) {
                    combined = [...combined, ...onlineLocations];
                }
            }
            return combined;
        }

        function refreshMapMarkers() {
            Object.values(markerMap).forEach(m => map.removeLayer(m)); markerMap = {};
            const combined = getCombinedLocations();

            combined.forEach(loc => {
                const eqs = normalizeEqs(loc.equipments); const avgCond = getAverageCondition(eqs);
                const badgeClass = loc.isOnline ? 'bg-blue-500 border-blue-500' : CONDITIONS[avgCond].bg;
                
                let mainIconBg = 'bg-indigo-600';
                if (loc.isCloud) mainIconBg = 'bg-blue-500';
                if (loc.isOnline) mainIconBg = 'bg-emerald-600';
                if (userLocation && loc.lat === userLocation.lat && loc.lng === userLocation.lng) mainIconBg = 'bg-red-600';
                
                const mainIconStr = loc.isOnline ? 'globe' : (loc.isCloud ? 'cloud' : 'biceps-flexed');

                const iconHTML = `<div class="${mainIconBg} text-white rounded-full p-1 border-2 border-white shadow-lg flex items-center justify-center w-8 h-8 relative">
                    <i data-lucide="${mainIconStr}" class="w-4 h-4"></i>
                    ${!loc.isOnline ? `<div class="absolute -top-1 -right-1 w-3 h-3 rounded-full ${badgeClass} border border-white"></div>` : ''}
                </div>`;
                
                const customIcon = L.divIcon({ html: iconHTML, className: '', iconSize: [32, 32], iconAnchor: [16, 32], popupAnchor: [0, -32] });
                const distStr = userLocation ? formatDistance(calculateDistance(userLocation.lat, userLocation.lng, loc.lat, loc.lng)) : '';
                const locPhotos = loc.photos || (loc.photo ? [loc.photo] : []);
                const marker = L.marker([loc.lat, loc.lng], { icon: customIcon }).addTo(map);
                
                let photoHTML = ''; if(locPhotos.length > 0) { photoHTML = `<div class="w-full h-24 overflow-hidden rounded mt-1 border border-gray-200 dark:border-gray-700"><img src="${safeSrc(locPhotos[0])}" class="w-full h-full object-cover"></div>`; }
                const onlineTag = loc.isOnline ? `<span class="bg-emerald-100 text-emerald-700 text-[0.625rem] font-bold px-1.5 py-0.5 rounded uppercase mt-1">${t('internetLoc')}</span>` : '';
                const cloudTag = loc.isCloud ? `<span class="bg-blue-100 text-blue-700 text-[0.625rem] font-bold px-1.5 py-0.5 rounded uppercase mt-1"><i data-lucide="cloud" class="w-3 h-3 inline"></i> ${t('cloudBadge')}</span>` : '';

                marker.bindPopup(`
                    <div class="text-center flex flex-col items-center" style="width: 10rem;">
                        <h4 class="font-bold text-sm leading-tight truncate w-full">${esc(loc.name)}</h4>
                        <div class="flex gap-1 justify-center w-full">${onlineTag}${cloudTag}</div>
                        ${photoHTML}
                        ${distStr ? `<p class="text-[0.625rem] font-bold text-indigo-500 my-1">${distStr}</p>` : '<div class="my-1"></div>'}
                        <button onclick="openDetails(${jsArg(loc.id)})" class="text-xs bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 px-2 py-1.5 rounded w-full font-bold hover:bg-indigo-200 transition">Ver Detalhes</button>
                    </div>
                `, { maxWidth: 220, minWidth: 160 });
                markerMap[loc.id] = marker;
            });
            lucide.createIcons();
        }

        function renderCatalog() {
            const container = document.getElementById('catalog-list');
            let combined = getCombinedLocations();
            
            document.getElementById('catalog-stats').innerHTML = `<span>${t('statsDisplaying')}: ${combined.length} | ${t('statsFavs')}: ${combined.filter(l => l.isFavorite).length}</span> <span class="flex gap-1"><i data-lucide="cloud" class="w-3.5 h-3.5 text-blue-500" title="Nuvem"></i>${combined.filter(l=>l.isCloud).length} <i data-lucide="smartphone" class="w-3.5 h-3.5 text-gray-500 ml-1" title="Local"></i>${combined.filter(l=>!l.isCloud && !l.isOnline).length}</span>`;

            // Work on copies: tempDist is a display-only value and must never leak into the
            // stored location objects (they are persisted to localStorage and Firestore).
            combined = combined.map(loc => ({ ...loc, tempDist: userLocation ? calculateDistance(userLocation.lat, userLocation.lng, loc.lat, loc.lng) : 99999 }));

            const sortBy = document.getElementById('sort-select').value;
            if (sortBy === 'distance') combined.sort((a, b) => a.tempDist - b.tempDist);
            else if (sortBy === 'recent') combined.sort((a, b) => (b.timestamp||0) - (a.timestamp||0));
            else if (sortBy === 'oldest') combined.sort((a, b) => (a.timestamp||0) - (b.timestamp||0));

            if (combined.length === 0) {
                container.innerHTML = `
                    <div class="flex flex-col items-center justify-center text-center text-gray-400 dark:text-gray-500 mt-12 px-6 animate-fade-in">
                        <div class="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
                            <i data-lucide="map-pin-off" class="w-8 h-8 text-gray-400 dark:text-gray-500"></i>
                        </div>
                        <p class="text-sm font-medium text-gray-500 dark:text-gray-400 max-w-xs">${t('noLocations')}</p>
                    </div>`;
                lucide.createIcons();
                refreshMapMarkers(); return;
            }

            container.className = (viewMode === 'grid') ? 'flex-1 overflow-y-auto px-4 pb-4 pt-2 grid grid-cols-2 gap-3 content-start' : 'flex-1 overflow-y-auto px-4 pb-4 pt-2 flex flex-col space-y-4';

            let html = '';
            combined.forEach(loc => {
                const distStr = userLocation ? formatDistance(loc.tempDist) : '-- km';
                const locPhotos = loc.photos || (loc.photo ? [loc.photo] : []); const hasPhoto = locPhotos.length > 0;
                const photoCountBadge = locPhotos.length > 1 ? `<div class="absolute bottom-1 right-1 bg-black/70 text-white text-[0.625rem] px-1.5 py-0.5 rounded flex items-center gap-1 backdrop-blur-sm shadow-sm"><i data-lucide="layers" class="w-3 h-3"></i> ${locPhotos.length}</div>` : '';
                const eqs = normalizeEqs(loc.equipments); const avgCond = getAverageCondition(eqs); const condData = loc.isOnline ? null : CONDITIONS[avgCond];

                let isFree = (parseFloat(loc.price) || 0) === 0;
                if (loc.accessData && loc.accessData.isFree === false) isFree = false; else if (loc.accessData && loc.accessData.isFree === true) isFree = true;
                const priceStr = formatPrice(loc); const priceClass = isFree ? 'text-green-600 dark:text-green-400' : 'text-orange-600 dark:text-orange-400';
                
                const isHidden = hiddenLocations.has(loc.id);
                const hideHtml = isHidden ? `<i data-lucide="eye-off" class="w-4 h-4 text-indigo-500 fill-indigo-500 shrink-0 cursor-pointer" onclick="toggleHide(${jsArg(loc.id)}, event)" title="${t('unhideLoc')}"></i>` : `<i data-lucide="eye-off" class="w-4 h-4 text-gray-300 hover:text-gray-500 transition shrink-0 cursor-pointer" onclick="toggleHide(${jsArg(loc.id)}, event)" title="${t('hideLoc')}"></i>`;
                const favHtml = loc.isFavorite ? '<i data-lucide="heart" class="w-4 h-4 text-pink-500 fill-pink-500 shrink-0"></i>' : '';
                
                const onlineTag = loc.isOnline ? `<span class="text-[0.625rem] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800 shrink-0"><i data-lucide="globe" class="w-3 h-3 inline"></i> Online</span>` : '';
                const cloudTag = loc.isCloud ? `<span class="text-[0.625rem] px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 font-bold border border-blue-200 dark:border-blue-800 shrink-0" title="Nuvem (Comunidade)"><i data-lucide="cloud" class="w-3 h-3 inline"></i></span>` : `<span class="text-[0.625rem] px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300 font-bold border border-gray-300 dark:border-gray-700 shrink-0" title="Celular (Privado)"><i data-lucide="smartphone" class="w-3 h-3 inline"></i></span>`;

                const eqNames = eqs.map(eq => { let name = t(eq.id); if(eq.id === 'outros' && eq.desc) name += ` (${esc(eq.desc)})`; return name; }).slice(0, 3).join(', ') + ((eqs.length > 3) ? '...' : '');

                let borderClass = `border-l-4 ${condData ? condData.border : 'border-gray-300'}`;
                if (loc.isOnline) borderClass = 'border-l-4 border-emerald-500';
                else if (loc.isCloud) borderClass = 'border-l-4 border-blue-500'; 

                if (viewMode === 'list') {
                    html += `
                        <div onclick="openDetails(${jsArg(loc.id)})" class="bg-white dark:bg-darkcard ${borderClass} border-y border-r border-y-gray-200 border-r-gray-200 dark:border-y-gray-800 dark:border-r-gray-800 rounded-xl p-3 shadow-sm hover:shadow-md transition cursor-pointer flex gap-3">
                            <div class="w-20 h-20 bg-gray-200 dark:bg-gray-800 rounded-lg shrink-0 overflow-hidden relative">
                                ${hasPhoto ? `<img src="${safeSrc(locPhotos[0])}" class="w-full h-full object-cover">${photoCountBadge}` : `<div class="w-full h-full flex items-center justify-center text-gray-400"><i data-lucide="${loc.isOnline ? 'globe' : (loc.isCloud ? 'cloud' : 'image')}" class="w-8 h-8"></i></div>`}
                            </div>
                            <div class="flex-1 min-w-0 flex flex-col justify-center">
                                <div class="flex justify-between items-start">
                                    <div class="flex items-center gap-1.5 min-w-0">
                                        <h3 class="font-bold text-base truncate pr-2">${esc(loc.name)}</h3>
                                        ${hideHtml}
                                        ${favHtml}
                                    </div>
                                    <div class="flex flex-col items-end gap-1 shrink-0">
                                        <span class="text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 px-1.5 py-0.5 rounded">${distStr}</span>
                                        ${loc.isOnline ? '' : `<span class="text-[0.625rem] font-bold ${priceClass}">${priceStr}</span>`}
                                    </div>
                                </div>
                                <p class="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">${loc.desc ? esc(loc.desc) : t('noDesc')}</p>
                                <div class="flex items-center gap-2 mt-1.5 overflow-hidden">
                                    ${loc.isOnline ? onlineTag : cloudTag}
                                    ${!loc.isOnline ? `<p class="text-[0.625rem] text-gray-400 truncate"><span class="font-semibold">Eq:</span> ${eqNames || 'N/A'}</p>` : ''}
                                </div>
                            </div>
                        </div>
                    `;
                } else if (viewMode === 'grid') {
                    let borderTopClass = `border-t-4 ${condData ? condData.border : 'border-gray-300'}`;
                    if (loc.isOnline) borderTopClass = 'border-t-4 border-emerald-500';
                    else if (loc.isCloud) borderTopClass = 'border-t-4 border-blue-500';

                    html += `
                        <div onclick="openDetails(${jsArg(loc.id)})" class="bg-white dark:bg-darkcard ${borderTopClass} border-x border-b border-x-gray-200 border-b-gray-200 dark:border-x-gray-800 dark:border-b-gray-800 rounded-xl p-2 shadow-sm hover:shadow-md transition cursor-pointer flex flex-col gap-2 relative">
                            <div class="absolute top-3 left-3 z-10 flex flex-col gap-1.5">${favHtml}${hideHtml}</div>
                            <div class="w-full h-24 bg-gray-200 dark:bg-gray-800 rounded-lg shrink-0 overflow-hidden relative">
                                ${hasPhoto ? `<img src="${safeSrc(locPhotos[0])}" class="w-full h-full object-cover">${photoCountBadge}` : `<div class="w-full h-full flex items-center justify-center text-gray-400"><i data-lucide="${loc.isOnline ? 'globe' : (loc.isCloud ? 'cloud' : 'image')}" class="w-8 h-8"></i></div>`}
                                <div class="absolute top-1 right-1 bg-white/90 dark:bg-black/80 backdrop-blur-sm rounded px-1.5 py-0.5 flex flex-col items-center">
                                    <span class="text-[0.625rem] font-bold text-indigo-600 dark:text-indigo-400 leading-tight">${distStr}</span>
                                </div>
                            </div>
                            <div class="flex-1 min-w-0 flex flex-col">
                                <h3 class="font-bold text-sm truncate pr-1">${esc(loc.name)}</h3>
                                ${loc.isOnline ? onlineTag : `<div class="flex items-center gap-1 mt-0.5">${cloudTag}<span class="text-[0.625rem] font-bold ${priceClass}">${priceStr}</span></div><p class="text-[0.625rem] text-gray-400 mt-1 truncate"><span class="font-semibold">Eq:</span> ${eqNames || 'N/A'}</p>`}
                            </div>
                        </div>
                    `;
                } else {
                    html += `
                        <div onclick="openDetails(${jsArg(loc.id)})" class="bg-white dark:bg-darkcard border ${loc.isOnline ? 'border-emerald-500/50' : (loc.isCloud ? 'border-blue-500/50' : 'border-gray-200 dark:border-gray-800')} rounded-xl shadow-md hover:shadow-lg transition cursor-pointer flex flex-col overflow-hidden">
                            <div class="w-full h-40 bg-gray-200 dark:bg-gray-800 relative">
                                ${hasPhoto ? `<img src="${safeSrc(locPhotos[0])}" class="w-full h-full object-cover">${photoCountBadge}` : `<div class="w-full h-full flex items-center justify-center text-gray-400"><i data-lucide="${loc.isOnline ? 'globe' : (loc.isCloud ? 'cloud' : 'image')}" class="w-12 h-12"></i></div>`}
                                <div class="absolute top-2 right-2 bg-white/90 dark:bg-black/80 backdrop-blur-sm rounded px-2 py-1 flex items-center gap-1 shadow">
                                    <span class="text-xs font-bold text-indigo-600 dark:text-indigo-400">${distStr}</span>
                                </div>
                            </div>
                            <div class="p-4 flex flex-col">
                                <div class="flex justify-between items-start">
                                    <div class="flex items-center gap-2">
                                        <h3 class="font-bold text-lg pr-2">${esc(loc.name)}</h3>
                                        ${hideHtml}
                                        ${favHtml}
                                    </div>
                                    ${!loc.isOnline ? `<span class="text-xs font-bold ${priceClass} mt-1">${priceStr}</span>` : ''}
                                </div>
                                <p class="text-sm text-gray-600 dark:text-gray-300 mt-2">${loc.desc ? esc(loc.desc) : t('noDesc')}</p>
                                <div class="mt-3 flex flex-wrap gap-1.5 items-center">
                                    ${loc.isOnline ? onlineTag : cloudTag}
                                    ${!loc.isOnline ? eqs.map(eq => {
                                        const badge = CONDITIONS[eq.condition||0].badge;
                                        return `<span class="text-[0.625rem] px-2 py-0.5 rounded-full ${badge}">${t(eq.id)}</span>`;
                                    }).join('') : ''}
                                </div>
                            </div>
                        </div>
                    `;
                }
            });

            container.innerHTML = html; lucide.createIcons(); refreshMapMarkers();
        }

        // --- LINKS FUNCTIONS ---
        function detectPlatform(url) {
            try { const urlObj = new URL(url); const host = urlObj.hostname.toLowerCase();
                if (host.includes('youtube.com') || host.includes('youtu.be')) return 'YouTube'; if (host.includes('facebook.com') || host.includes('fb.com') || host.includes('fb.watch')) return 'Facebook'; if (host.includes('instagram.com')) return 'Instagram'; if (host.includes('twitter.com') || host.includes('x.com')) return 'X'; if (host.includes('photos.google.com') || host.includes('photos.app.goo.gl')) return 'Google Photos'; return null;
            } catch(e) { return null; }
        }
        function addExtraLink() {
            if (currentLinks.length >= 5) { alert(t('alertMaxLinks')); return; }
            const input = document.getElementById('new-link-url'); let url = input.value.trim(); if (!url) return; if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
            const platform = detectPlatform(url); if (!platform) { alert(t('alertInvalidLink')); return; }
            currentLinks.push({ url: url, platform: platform }); input.value = ''; renderLinkPreviews();
        }
        function removeLink(index) { currentLinks.splice(index, 1); renderLinkPreviews(); }
        function renderLinkPreviews() {
            const container = document.getElementById('links-preview-container'); container.innerHTML = '';
            currentLinks.forEach((link, idx) => { container.innerHTML += `<div class="flex items-center justify-between bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-2 rounded-lg text-xs shadow-sm"><div class="flex items-center gap-2 overflow-hidden flex-1"><span class="font-bold text-indigo-600 dark:text-indigo-400 shrink-0 w-24">${esc(link.platform)}</span><span class="text-gray-500 dark:text-gray-400 truncate">${esc(link.url)}</span></div><button type="button" onclick="removeLink(${idx})" class="text-red-500 hover:text-red-700 bg-red-50 dark:bg-red-900/30 p-1.5 rounded ml-2 shrink-0 transition"><i data-lucide="trash-2" class="w-4 h-4"></i></button></div>`; }); lucide.createIcons();
        }
        function copyPix() { const pixKey = "a56a02fa-df00-42b8-a747-c5ba99f166d0"; const showCopiedMsg = () => { const msg = document.getElementById('pix-copied-msg'); msg.classList.remove('opacity-0'); setTimeout(() => { msg.classList.add('opacity-0'); }, 2500); }; if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(pixKey).then(showCopiedMsg); } else { let textArea = document.createElement("textarea"); textArea.value = pixKey; textArea.style.position = "fixed"; textArea.style.left = "-999999px"; document.body.appendChild(textArea); textArea.focus(); textArea.select(); try { document.execCommand('copy'); showCopiedMsg(); } catch (err) {} document.body.removeChild(textArea); } }
        function copyProtectedPhone(b64Phone) { const phone = atob(b64Phone); if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(phone).then(() => alert(t('phoneCopied'))); } else { let textArea = document.createElement("textarea"); textArea.value = phone; textArea.style.position = "fixed"; textArea.style.left = "-999999px"; document.body.appendChild(textArea); textArea.focus(); textArea.select(); try { document.execCommand('copy'); alert(t('phoneCopied')); } catch (err) {} document.body.removeChild(textArea); } }

        // --- MATH & UTILS ---
        function calculateDistance(lat1, lon1, lat2, lon2) { const R = 6371; const dLat = (lat2 - lat1) * Math.PI / 180; const dLon = (lon2 - lon1) * Math.PI / 180; const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2); const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); return R * c; }
        function formatDistance(distKm) { if (distKm < 1) return Math.round(distKm * 1000) + ' m'; return distKm.toFixed(1) + ' km'; }
        function getETAString(minutes) { if (minutes < 60) return `${Math.round(minutes)} min`; const h = Math.floor(minutes / 60); const m = Math.round(minutes % 60); return `${h}h${m.toString().padStart(2,'0')}`; }
        function getArrivalTime(minutes) { const now = new Date(); now.setMinutes(now.getMinutes() + minutes); return now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}); }

        // --- ADD LOCATION ---
        function triggerMapAddLocation(latlng) {
            isSelectingLocation = false; document.getElementById('map-select-toast').classList.add('hidden');
            tempLocation = { lat: latlng.lat, lng: latlng.lng };
            setupAddModal();
        }

        function openAddModalBtn() {
            tempLocation = null;
            document.getElementById('loc-status').innerText = userLocation ? t('gpsCurrent') : t('mapCenter');
            setupAddModal();
        }

        function setupAddModal() {
            document.getElementById('addModalTitle').innerText = t('newLocation');
            document.getElementById('addModalBtnText').innerText = t('saveBtn');
            document.getElementById('add-form').removeAttribute('data-edit-id');
            document.getElementById('loc-currency').value = currentLang === 'en' ? 'USD' : 'BRL'; updatePricePreview();
            
            document.getElementById('acc-default-cb').checked = true; toggleAccessPanel();
            
            document.getElementById('save-destination-panel').classList.remove('hidden');
            
            const cloudRadio = document.querySelector('input[name="save_dest"][value="cloud"]');
            const localRadio = document.querySelector('input[name="save_dest"][value="local"]');
            const cloudLabel = document.getElementById('label-dest-cloud');
            const warningEl = document.getElementById('cloud-login-warning');

            if (f_currentUser && !f_currentUser.isAnonymous) {
                cloudRadio.disabled = false;
                cloudLabel.classList.remove('opacity-50', 'cursor-not-allowed');
                cloudLabel.classList.add('cursor-pointer');
                if (warningEl) warningEl.classList.add('hidden');
                cloudRadio.checked = true;
            } else {
                cloudRadio.disabled = true;
                cloudLabel.classList.add('opacity-50', 'cursor-not-allowed');
                cloudLabel.classList.remove('cursor-pointer');
                if (warningEl) warningEl.classList.remove('hidden');
                localRadio.checked = true;
            }

            const customContainer = document.getElementById('custom-eq-container');
            if (customContainer) customContainer.innerHTML = '';
            if (typeof toggleExtraEqs === 'function') toggleExtraEqs(false);

            currentPhotosBase64 = []; currentLinks = []; renderPhotoPreviews(); renderLinkPreviews(); document.getElementById('loc-fav').checked = false;
            openModal('addModal');
        }

        function startManualSelection() { document.getElementById('addModal').classList.add('hidden'); document.getElementById('addModal').classList.remove('flex'); isSelectingLocation = true; document.getElementById('map-select-toast').classList.remove('hidden'); }
        function cancelManualSelection() { isSelectingLocation = false; document.getElementById('map-select-toast').classList.add('hidden'); document.getElementById('addModal').classList.remove('hidden'); document.getElementById('addModal').classList.add('flex'); }
        function openModal(id) { const el = document.getElementById(id); el.classList.remove('hidden'); el.classList.add('flex'); el.classList.remove('modal-anim'); void el.offsetWidth; el.classList.add('modal-anim'); if(id === 'addModal' && !userLocation && !tempLocation) { alert(t('alertGps')); } }
        function closeModal(id) {
            document.getElementById(id).classList.add('hidden'); document.getElementById(id).classList.remove('flex'); document.getElementById(id).classList.remove('modal-anim');
            if(id === 'addModal') {
                document.getElementById('add-form').reset();
                currentPhotosBase64 = []; currentLinks = []; renderPhotoPreviews(); renderLinkPreviews(); document.getElementById('loc-fav').checked = false;
                document.querySelectorAll('[id^="eq-details-"]').forEach(el => el.classList.add('hidden')); document.getElementById('price-preview').classList.add('hidden');
                document.getElementById('acc-default-cb').checked = true; toggleAccessPanel();
                const customContainer = document.getElementById('custom-eq-container'); if (customContainer) customContainer.innerHTML = '';
                if (typeof toggleExtraEqs === 'function') toggleExtraEqs(false);
            }
        }

        function previewImages(event) {
            const files = Array.from(event.target.files); if (!files.length) return;
            let availableSlots = 5 - currentPhotosBase64.length; if (availableSlots <= 0) { event.target.value = ''; return; }
            const filesToProcess = files.slice(0, availableSlots);

            filesToProcess.forEach(file => {
                const reader = new FileReader();
                reader.onload = function(e) {
                    const img = new Image();
                    img.onload = function() {
                        const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d');
                        const maxW = 600; const maxH = 600; let width = img.width; let height = img.height;
                        if (width > height) { if (width > maxW) { height *= maxW / width; width = maxW; } } else { if (height > maxH) { width *= maxH / height; height = maxH; } }
                        canvas.width = width; canvas.height = height; ctx.drawImage(img, 0, 0, width, height);
                        currentPhotosBase64.push(canvas.toDataURL('image/jpeg', 0.5)); renderPhotoPreviews();
                    }
                    img.src = e.target.result;
                }
                reader.readAsDataURL(file);
            });
            event.target.value = '';
        }

        function renderPhotoPreviews() {
            const container = document.getElementById('photo-preview-container'); if (currentPhotosBase64.length === 0) { container.innerHTML = ''; container.classList.add('hidden'); return; }
            container.classList.remove('hidden'); let html = '';
            currentPhotosBase64.forEach((src, idx) => { html += `<div class="relative w-20 h-20 shrink-0"><img src="${safeSrc(src)}" class="w-full h-full object-cover rounded-lg border border-gray-300 dark:border-gray-600"><button type="button" onclick="removePhoto(${idx})" class="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 shadow-md"><i data-lucide="x" class="w-3 h-3"></i></button></div>`; }); container.innerHTML = html; lucide.createIcons();
        }
        function removePhoto(idx) { currentPhotosBase64.splice(idx, 1); renderPhotoPreviews(); }

        async function saveLocation(e) {
            e.preventDefault();
            
            const name = document.getElementById('loc-name').value;
            const desc = document.getElementById('loc-desc').value;
            const isFavorite = document.getElementById('loc-fav').checked;
            
            const destPanel = document.getElementById('save-destination-panel');
            let isCloudDest = false;
            if (!destPanel.classList.contains('hidden')) {
                const cloudRadio = document.querySelector('input[name="save_dest"][value="cloud"]');
                isCloudDest = cloudRadio && cloudRadio.checked;
            }

            const editId = document.getElementById('add-form').dataset.editId;

            // Anti-Duplicação para NOVOS locais na Nuvem
            if (isCloudDest && !editId) {
                let checkLat = tempLocation ? tempLocation.lat : (userLocation ? userLocation.lat : map.getCenter().lat);
                let checkLng = tempLocation ? tempLocation.lng : (userLocation ? userLocation.lng : map.getCenter().lng);
                
                const isDuplicate = cloudLocations.some(cLoc => {
                    return calculateDistance(checkLat, checkLng, cLoc.lat, cLoc.lng) <= 0.02; // 20m
                });
                
                if (isDuplicate) {
                    alert(t('errProximity'));
                    return; 
                }
            }
            
            const isDefault = document.getElementById('acc-default-cb').checked;
            let accessData = { isDefault: true, isFree: true, price: 0, currency: 'BRL', types: ['livre'], restrito: null, particular: null };
            if (!isDefault) {
                const isPaid = document.querySelector('input[name="price_type"]:checked').value === 'paid';
                if (isPaid) { accessData.price = parseFloat(document.getElementById('loc-price').value) || 0; accessData.currency = document.getElementById('loc-currency').value; accessData.isFree = false; } else { accessData.price = 0; accessData.currency = document.getElementById('loc-currency').value; }
                const isLivre = document.getElementById('acc-livre-cb').checked; const isRestrito = document.getElementById('acc-restrito-cb').checked; const isParticular = document.getElementById('acc-particular-cb').checked;
                if (!isLivre && !isRestrito && !isParticular && !isPaid) { if (confirm(t('confirmDefaultAccess'))) { accessData.isDefault = true; } else return; } else {
                    accessData.isDefault = false; accessData.types = [];
                    if (isLivre) accessData.types.push('livre');
                    if (isRestrito) {
                        accessData.types.push('restrito');
                        const ignoreAge = document.getElementById('ignorar-idade-cb').checked; const ageLimit = document.getElementById('loc-idade').value; const allDays = document.getElementById('todos-dias-cb').checked; const fixedSched = document.getElementById('loc-horario-fixo').value; const detSched = document.getElementById('loc-horario-detalhado').value;
                        if (!ignoreAge && !ageLimit && !fixedSched && !detSched) { alert(t('errRestricted')); return; }
                        accessData.restrito = { ignoreAge: ignoreAge, ageLimit: ignoreAge ? null : ageLimit, allDays: allDays, schedule: allDays ? fixedSched : detSched };
                    }
                    if (isParticular) { accessData.types.push('particular'); accessData.particular = { info: document.getElementById('loc-part-info').value, phonePrefix: document.getElementById('loc-phone-prefix').value, phone: document.getElementById('loc-phone').value }; }
                }
            }
            
            const selectedEqs = [];
            [...CORE_EQUIPS, ...EXTRA_EQUIPS].forEach(eqId => { const cb = document.getElementById(`cb-eq-${eqId}`); if(cb && cb.checked) { const cond = document.getElementById(`eq-cond-${eqId}`).value; const item = { id: eqId, condition: parseInt(cond) }; selectedEqs.push(item); } });
            const customContainer = document.getElementById('custom-eq-container');
            if (customContainer) {
                Array.from(customContainer.children).forEach(wrapper => {
                    const idStr = wrapper.id.replace('wrapper-', ''); const nameInput = document.getElementById(`name-${idStr}`); const condSelect = document.getElementById(`cond-${idStr}`);
                    if (nameInput && nameInput.value.trim() !== '') { selectedEqs.push({ id: 'outros', condition: parseInt(condSelect.value), desc: nameInput.value.trim() }); }
                });
            }

            let targetLoc = null;
            let targetList = '';

            if (editId && editId.startsWith('loc_')) {
                let idx = localLocations.findIndex(l => l.id === editId);
                if (idx !== -1) { targetLoc = localLocations[idx]; targetList = 'local'; }
                else {
                    idx = cloudLocations.findIndex(l => l.id === editId);
                    if (idx !== -1) { targetLoc = cloudLocations[idx]; targetList = 'cloud'; }
                }

                if (targetLoc) {
                    if (targetList === 'cloud' && f_currentUser && !f_currentUser.isAnonymous) {
                        if (targetLoc.ownerId !== f_currentUser.uid && !isAdmin()) {
                            alert("Segurança: Você não tem permissão para alterar locais de outros usuários.");
                            return;
                        }
                    }

                    targetLoc.name = name; targetLoc.desc = desc; targetLoc.isFavorite = isFavorite;
                    targetLoc.accessData = accessData; targetLoc.price = accessData.price; targetLoc.currency = accessData.currency;
                    targetLoc.equipments = selectedEqs; targetLoc.photos = [...currentPhotosBase64]; targetLoc.links = [...currentLinks];
                    targetLoc.editedAt = Date.now(); 
                    if (tempLocation) { targetLoc.lat = tempLocation.lat; targetLoc.lng = tempLocation.lng; }
                    
                    if (targetList === 'local') { saveLocalDB(); closeModal('addModal'); }
                    else if (targetList === 'cloud' && f_currentUser) {
                        try {
                            const docRef = window.f_doc(f_db, 'artifacts', f_appId, 'public', 'data', 'locations', targetLoc.id);
                            await window.f_setDoc(docRef, targetLoc);
                            closeModal('addModal');
                        } catch(e) { alert("Erro ao atualizar na nuvem."); }
                    }
                }
            } else {
                let lat, lng;
                if (tempLocation) { lat = tempLocation.lat; lng = tempLocation.lng; } else if (userLocation) { lat = userLocation.lat; lng = userLocation.lng; } else { const center = map.getCenter(); lat = center.lat; lng = center.lng; }
                const locId = 'loc_' + Date.now() + Math.floor(Math.random() * 1000);
                
                const newLoc = {
                    id: locId, name, desc, lat, lng, accessData: accessData, price: accessData.price, currency: accessData.currency,
                    equipments: selectedEqs, photos: [...currentPhotosBase64], links: [...currentLinks], isFavorite: isFavorite, timestamp: Date.now()
                };

                if (isCloudDest && f_currentUser && !f_currentUser.isAnonymous && f_db) {
                    newLoc.ownerId = f_currentUser.uid;
                    newLoc.ownerName = f_currentUser.displayName || 'Usuário';
                    newLoc.ownerIsAdmin = isAdmin();
                    
                    try {
                        const docRef = window.f_doc(f_db, 'artifacts', f_appId, 'public', 'data', 'locations', newLoc.id);
                        await window.f_setDoc(docRef, newLoc);
                        closeModal('addModal');
                    } catch(e) { alert("Erro ao salvar na nuvem (o local pode ter muitas fotos). Salvando offline..."); localLocations.push(newLoc); saveLocalDB(); closeModal('addModal'); }
                } else {
                    localLocations.push(newLoc);
                    saveLocalDB();
                    closeModal('addModal');
                }
            }
        }

        // --- DETAILS ---
        function openDetails(id) {
            const loc = locations.find(l => l.id === id) || onlineLocations.find(l => l.id === id);
            if (!loc) return;
            selectedLocationId = id;

            if(markerMap[id]) map.setView([loc.lat, loc.lng]);

            document.getElementById('det-title').innerText = loc.name;
            document.getElementById('det-desc').innerText = loc.desc || t('noDesc');
            
            const linksContainer = document.getElementById('det-links');
            if (loc.links && loc.links.length > 0) { const linksHtml = loc.links.map(l => `<a href="${safeHref(l.url)}" target="_blank" rel="noopener noreferrer" class="text-indigo-500 dark:text-indigo-400 hover:underline font-semibold">${esc(l.platform)}</a>`).join(', '); linksContainer.innerHTML = `<strong>${t('extraContent')}:</strong> ${linksHtml}`; linksContainer.classList.remove('hidden'); } else { linksContainer.innerHTML = ''; linksContainer.classList.add('hidden'); }
            
            const photoContainer = document.getElementById('det-img-container'); const noImgEl = document.getElementById('det-no-img'); const counterEl = document.getElementById('det-img-counter'); photoContainer.innerHTML = '';
            
            const favIcon = document.getElementById('det-fav-icon');
            if(loc.isFavorite && !loc.isOnline) { favIcon.classList.add('fill-pink-500', 'text-pink-500'); favIcon.classList.remove('text-gray-300'); } else { favIcon.classList.remove('fill-pink-500', 'text-pink-500'); favIcon.classList.add('text-gray-300'); }

            const hideIcon = document.getElementById('det-hide-icon');
            if(hiddenLocations.has(loc.id)) { hideIcon.classList.add('text-indigo-500'); hideIcon.classList.remove('text-gray-300'); } else { hideIcon.classList.remove('text-indigo-500'); hideIcon.classList.add('text-gray-300'); }

            const locPhotos = loc.photos || (loc.photo ? [loc.photo] : []); currentDetailPhotos = locPhotos;
            if (locPhotos.length > 0) {
                noImgEl.classList.add('hidden'); locPhotos.forEach((src, idx) => { photoContainer.innerHTML += `<img src="${safeSrc(src)}" onclick="openFullScreen(${idx})" class="w-full h-full object-cover shrink-0 snap-center cursor-pointer hover:opacity-90 transition" style="min-width: 100%;">`; });
                if(locPhotos.length > 1) { counterEl.classList.remove('hidden'); counterEl.innerText = `1 / ${locPhotos.length}`; } else counterEl.classList.add('hidden');
            } else { noImgEl.classList.remove('hidden'); counterEl.classList.add('hidden'); }

            const badgeContainer = document.getElementById('det-badges-container'); const extraInfoContainer = document.getElementById('det-extra-info'); const eqContainer = document.getElementById('det-equips');
            
            const actionOwner = document.getElementById('det-owner-actions');
            const actionWeb = document.getElementById('det-web-actions');
            const btnDel = document.getElementById('det-btn-del');
            const btnEdit = document.getElementById('det-btn-edit');
            const btnClone = document.getElementById('det-btn-clone');
            const btnPublish = document.getElementById('det-btn-publish');
            
            badgeContainer.innerHTML = ''; extraInfoContainer.innerHTML = ''; extraInfoContainer.classList.add('hidden');
            actionOwner.classList.add('hidden'); actionWeb.classList.add('hidden'); btnDel.classList.add('hidden'); btnPublish.classList.add('hidden');

            if (loc.isOnline) {
                badgeContainer.innerHTML = `<span class="inline-block text-[0.625rem] font-bold px-2 py-0.5 rounded uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-200"><i data-lucide="globe" class="w-3 h-3 inline"></i> ${t('internetLoc')}</span>`;
                eqContainer.innerHTML = `<span class="text-xs text-gray-400 italic">${t('internetEqMsg')}</span>`;
                actionWeb.classList.remove('hidden');
            } else {
                const eqs = normalizeEqs(loc.equipments); const avgCond = getAverageCondition(eqs); const avgData = CONDITIONS[avgCond];
                
                if (loc.isCloud) badgeContainer.innerHTML += `<span class="inline-block text-[0.625rem] font-bold px-2 py-0.5 rounded uppercase bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200" title="Nuvem Compartilhada"><i data-lucide="cloud" class="w-3 h-3 inline"></i> Nuvem</span>`;
                else badgeContainer.innerHTML += `<span class="inline-block text-[0.625rem] font-bold px-2 py-0.5 rounded uppercase bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border border-gray-300 dark:border-gray-700" title="Apenas seu Celular"><i data-lucide="smartphone" class="w-3 h-3 inline"></i> Celular</span>`;

                badgeContainer.innerHTML += `<span class="inline-block text-[0.625rem] font-bold px-2 py-0.5 rounded uppercase ${avgData.badge}">${t('state')}: ${t('cond'+avgCond)}</span>`;

                let isFree = true; if (loc.accessData && loc.accessData.isFree === false) isFree = false; else if (!loc.accessData && (parseFloat(loc.price) || 0) > 0) isFree = false;
                if (isFree) { badgeContainer.innerHTML += `<span class="inline-block text-[0.625rem] font-bold px-2 py-0.5 rounded uppercase bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300">${t('priceFree')}</span>`; } else { badgeContainer.innerHTML += `<span class="inline-block text-[0.625rem] font-bold px-2 py-0.5 rounded uppercase bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300">${formatPrice(loc)}</span>`; }

                if (loc.accessData && loc.accessData.types) {
                    if (loc.accessData.types.includes('livre')) badgeContainer.innerHTML += `<span class="inline-block text-[0.625rem] font-bold px-2 py-0.5 rounded uppercase bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">${t('accLivre')}</span>`;
                    if (loc.accessData.types.includes('restrito')) badgeContainer.innerHTML += `<span class="inline-block text-[0.625rem] font-bold px-2 py-0.5 rounded uppercase bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">${t('accRestrito')}</span>`;
                    if (loc.accessData.types.includes('particular')) badgeContainer.innerHTML += `<span class="inline-block text-[0.625rem] font-bold px-2 py-0.5 rounded uppercase bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300">${t('accParticular')}</span>`;
                    let extraHTML = '';
                    if (loc.accessData.restrito) { if (loc.accessData.restrito.ageLimit) extraHTML += `<p><span class="font-bold">Idade:</span> +${esc(loc.accessData.restrito.ageLimit)} anos</p>`; if (loc.accessData.restrito.schedule) extraHTML += `<p><span class="font-bold">Horário:</span> ${esc(loc.accessData.restrito.schedule)}</p>`; }
                    if (loc.accessData.particular) { if (loc.accessData.particular.info) extraHTML += `<p><span class="font-bold">Info:</span> ${esc(loc.accessData.particular.info)}</p>`; if (loc.accessData.particular.phone) { const fullPhone = `${loc.accessData.particular.phonePrefix} ${loc.accessData.particular.phone}`; const b64Phone = btoa(fullPhone); extraHTML += `<button onclick="copyProtectedPhone('${b64Phone}')" class="mt-1 bg-red-100 dark:bg-red-900/30 hover:bg-red-200 dark:hover:bg-red-900/50 text-red-700 dark:text-red-400 font-bold py-1.5 px-3 rounded text-[0.625rem] flex items-center justify-center gap-1 transition w-max"><i data-lucide="copy" class="w-3 h-3"></i> ${t('copyPhoneBtn')}</button>`; } }
                    if (extraHTML !== '') { extraInfoContainer.innerHTML = extraHTML; extraInfoContainer.classList.remove('hidden'); }
                }

                eqContainer.innerHTML = '';
                if (eqs.length > 0) {
                    eqs.forEach(eq => { const label = t(eq.id); const cData = CONDITIONS[eq.condition || 0]; const condLabel = t('cond' + (eq.condition || 0)); const extra = eq.desc ? `<span class="text-gray-500 dark:text-gray-400 italic text-[0.625rem] block mt-0.5">- ${esc(eq.desc)}</span>` : ''; eqContainer.innerHTML += `<div class="flex items-center justify-between bg-gray-50 dark:bg-gray-800 p-2 rounded border border-gray-100 dark:border-gray-700"><div class="flex flex-col"><span class="text-sm font-semibold">${label}</span>${extra}</div><span class="text-[0.625rem] px-1.5 py-0.5 font-bold rounded-full ${cData.badge}">${condLabel}</span></div>`; });
                } else { eqContainer.innerHTML = `<span class="text-xs text-gray-400">${t('noEq')}</span>`; }

                const authorInfoEl = document.getElementById('det-author-info');
                if (authorInfoEl) {
                    const dateStr = loc.timestamp ? new Date(loc.timestamp).toLocaleDateString('pt-BR') : '--/--/----';
                    const editStr = loc.editedAt ? `<br>Alterado em ${new Date(loc.editedAt).toLocaleDateString('pt-BR')}` : '';
                    
                    if (loc.isCloud && loc.ownerId) {
                        const totalCloud = cloudLocations.length;
                        const userTotal = cloudLocations.filter(l => l.ownerId === loc.ownerId).length;
                        
                        let isLocAdmin = loc.ownerIsAdmin;
                        let authorName = loc.ownerName || 'Usuário';
                        
                        if (f_currentUser && loc.ownerId === f_currentUser.uid && isAdmin()) {
                            isLocAdmin = true;
                            if (!loc.ownerName) authorName = f_currentUser.displayName || 'Administrador';
                        }
                        
                        const nameHtml = isLocAdmin 
                            ? `<span class="text-[#d4af37] font-bold tracking-wide" title="Administrador do Calismap">${esc(authorName)} <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="inline pb-0.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg></span>` 
                            : `<span class="font-semibold text-gray-600 dark:text-gray-300">${esc(authorName)}</span>`;

                        authorInfoEl.innerHTML = `Adicionado por ${nameHtml} <span class="opacity-70">(${userTotal} / ${totalCloud})</span> em ${dateStr}${editStr}`;
                        authorInfoEl.classList.remove('hidden');
                    } else if (!loc.isCloud && !loc.isOnline) {
                        authorInfoEl.innerHTML = `Salvo no seu celular em ${dateStr}${editStr}`;
                        authorInfoEl.classList.remove('hidden');
                    } else {
                        authorInfoEl.classList.add('hidden');
                    }
                }

                if (!loc.isCloud && !loc.isOnline) {
                    btnPublish.classList.remove('hidden');
                }

                const isOwner = loc.isCloud ? (f_currentUser && loc.ownerId === f_currentUser.uid) : true;
                actionOwner.classList.remove('hidden');
                
                if (isOwner || isAdmin()) { 
                    btnEdit.classList.remove('hidden');
                    btnDel.classList.remove('hidden');
                    btnClone.classList.add('hidden');
                    actionOwner.classList.remove('grid-cols-1');
                    actionOwner.classList.add('grid-cols-2');
                } else {
                    btnEdit.classList.add('hidden');
                    btnDel.classList.add('hidden');
                    btnClone.classList.remove('hidden');
                    actionOwner.classList.remove('grid-cols-1');
                    actionOwner.classList.add('grid-cols-2');
                }
            }

            let dist = 0; if (userLocation) {
                dist = calculateDistance(userLocation.lat, userLocation.lng, loc.lat, loc.lng); document.getElementById('det-dist').innerText = formatDistance(dist);
                const wMin = dist * 12; const rMin = dist * 7.5; const bMin = dist * 4; const cMin = dist * 1.5;
                document.getElementById('det-walk-time').innerText = getETAString(wMin); document.getElementById('det-walk-cal').innerText = Math.round(dist * 50) + ' kcal'; document.getElementById('det-walk-arr').innerText = `${t('arrival')}: ${getArrivalTime(wMin)}`;
                document.getElementById('det-run-time').innerText = getETAString(rMin); document.getElementById('det-run-cal').innerText = Math.round(dist * 70) + ' kcal'; document.getElementById('det-run-arr').innerText = `${t('arrival')}: ${getArrivalTime(rMin)}`;
                document.getElementById('det-bike-time').innerText = getETAString(bMin); document.getElementById('det-bike-cal').innerText = Math.round(dist * 30) + ' kcal'; document.getElementById('det-bike-arr').innerText = `${t('arrival')}: ${getArrivalTime(bMin)}`;
                document.getElementById('det-car-time').innerText = getETAString(cMin); document.getElementById('det-car-arr').innerText = `${t('arrival')}: ${getArrivalTime(cMin)}`;
                const gmapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${loc.lat},${loc.lng}&travelmode=walking`; document.getElementById('det-route-btn').href = gmapsUrl;
            } else {
                document.getElementById('det-dist').innerText = '? km'; ['walk', 'run', 'bike', 'car'].forEach(m => { document.getElementById(`det-${m}-time`).innerText = '--'; if(m !== 'car') document.getElementById(`det-${m}-cal`).innerText = '-- kcal'; document.getElementById(`det-${m}-arr`).innerText = `${t('arrival')}: --`; });
                const gmapsFallbackUrl = `https://www.google.com/maps/dir/?api=1&destination=${loc.lat},${loc.lng}`; document.getElementById('det-route-btn').href = gmapsFallbackUrl;
            }

            document.getElementById('det-route-btn').classList.remove('opacity-50', 'pointer-events-none');
            const wazeUrl = `https://waze.com/ul?ll=${loc.lat},${loc.lng}&navigate=yes`; document.getElementById('det-route-waze-btn').href = wazeUrl; document.getElementById('det-route-waze-btn').classList.remove('opacity-50', 'pointer-events-none');
            if (autoRouteEnabled) drawRoute(loc.lat, loc.lng); else clearRoute();

            lucide.createIcons(); openModal('detailsModal');
        }

        function editLocationBtn() {
            if(!selectedLocationId) return;
            closeModal('detailsModal');
            const loc = locations.find(l => l.id === selectedLocationId) || onlineLocations.find(l => l.id === selectedLocationId);
            if(!loc) return;
            
            document.getElementById('save-destination-panel').classList.add('hidden'); 

            document.getElementById('loc-name').value = loc.name;
            document.getElementById('loc-desc').value = loc.desc || '';
            document.getElementById('loc-fav').checked = loc.isFavorite || false;
            
            if (loc.accessData) {
                document.getElementById('acc-default-cb').checked = loc.accessData.isDefault; toggleAccessPanel();
                if (!loc.accessData.isDefault) {
                    if (loc.accessData.isFree === false) { document.querySelector('input[name="price_type"][value="paid"]').checked = true; document.getElementById('loc-price').value = loc.accessData.price || ''; } else { document.querySelector('input[name="price_type"][value="free"]').checked = true; }
                    togglePriceInput(); document.getElementById('loc-currency').value = loc.accessData.currency || 'BRL'; updatePricePreview();
                    document.getElementById('acc-livre-cb').checked = (loc.accessData.types && loc.accessData.types.includes('livre'));
                    document.getElementById('acc-restrito-cb').checked = (loc.accessData.types && loc.accessData.types.includes('restrito')); toggleRestritoPanel();
                    if (loc.accessData.restrito) { document.getElementById('ignorar-idade-cb').checked = loc.accessData.restrito.ignoreAge; toggleIdadeInput(); if (!loc.accessData.restrito.ignoreAge) document.getElementById('loc-idade').value = loc.accessData.restrito.ageLimit || ''; document.getElementById('todos-dias-cb').checked = loc.accessData.restrito.allDays; toggleHorarioInput(); if (loc.accessData.restrito.allDays) document.getElementById('loc-horario-fixo').value = loc.accessData.restrito.schedule || ''; else document.getElementById('loc-horario-detalhado').value = loc.accessData.restrito.schedule || ''; }
                    document.getElementById('acc-particular-cb').checked = (loc.accessData.types && loc.accessData.types.includes('particular')); toggleParticularPanel();
                    if (loc.accessData.particular) { document.getElementById('loc-part-info').value = loc.accessData.particular.info || ''; if (loc.accessData.particular.info) document.getElementById('part-info-container').classList.remove('hidden'); document.getElementById('loc-phone-prefix').value = loc.accessData.particular.phonePrefix || '+55'; document.getElementById('loc-phone').value = loc.accessData.particular.phone || ''; if (loc.accessData.particular.phone) document.getElementById('part-phone-container').classList.remove('hidden'); }
                }
            } else {
                document.getElementById('acc-default-cb').checked = true; toggleAccessPanel();
                if (loc.price > 0) { document.getElementById('acc-default-cb').checked = false; toggleAccessPanel(); document.querySelector('input[name="price_type"][value="paid"]').checked = true; togglePriceInput(); document.getElementById('loc-price').value = loc.price; document.getElementById('loc-currency').value = loc.currency || 'BRL'; updatePricePreview(); }
            }
            
            currentPhotosBase64 = [...(loc.photos || (loc.photo ? [loc.photo] : []))]; currentLinks = [...(loc.links || [])]; renderPhotoPreviews(); renderLinkPreviews();
            document.querySelectorAll('.form-eq-cb').forEach(cb => { cb.checked = false; toggleEqForm(cb.value); });
            const customContainer = document.getElementById('custom-eq-container'); if (customContainer) customContainer.innerHTML = ''; customEqCounter = 0; let hasExtraEq = false;
            
            if (!loc.isOnline) {
                const eqs = normalizeEqs(loc.equipments);
                eqs.forEach(eq => { if (eq.id === 'outros') { addCustomEq(eq.desc, eq.condition); } else { const cb = document.getElementById(`cb-eq-${eq.id}`); if(cb) { cb.checked = true; toggleEqForm(eq.id); document.getElementById(`eq-cond-${eq.id}`).value = eq.condition || 0; if (EXTRA_EQUIPS.includes(eq.id)) hasExtraEq = true; } } });
                toggleExtraEqs(hasExtraEq);
                document.getElementById('addModalTitle').innerText = t('editLocation'); document.getElementById('addModalBtnText').innerText = t('updateBtn'); document.getElementById('add-form').dataset.editId = loc.id;
            } else {
                document.getElementById('save-destination-panel').classList.remove('hidden');
                toggleExtraEqs(false); document.getElementById('addModalTitle').innerText = t('saveWebLocation'); document.getElementById('addModalBtnText').innerText = t('saveWebBtn'); document.getElementById('add-form').removeAttribute('data-edit-id'); 
            }
            
            tempLocation = { lat: loc.lat, lng: loc.lng }; document.getElementById('loc-status').innerText = t('keepOriginal'); openModal('addModal');
        }

        function viewOnMap() { if(!selectedLocationId) return; closeModal('detailsModal'); const loc = locations.find(l => l.id === selectedLocationId) || onlineLocations.find(l => l.id === selectedLocationId); if(loc && markerMap[selectedLocationId]) { map.flyTo([loc.lat, loc.lng], 16, { duration: 0.5 }); setTimeout(() => { markerMap[selectedLocationId].openPopup(); }, 550); if (!autoRouteEnabled) drawRoute(loc.lat, loc.lng); } }

        async function deleteLocation() {
            if(!selectedLocationId) return;
            if(confirm(t('confirmDelete'))) {
                const loc = locations.find(l => l.id === selectedLocationId);
                if (loc) {
                    if (loc.isCloud && f_db) {
                        try {
                            const docRef = window.f_doc(f_db, 'artifacts', f_appId, 'public', 'data', 'locations', loc.id);
                            await window.f_deleteDoc(docRef);
                        } catch (e) { alert("Falha ao excluir na nuvem."); }
                    } else {
                        localLocations = localLocations.filter(l => l.id !== selectedLocationId);
                        saveLocalDB();
                    }
                }
                closeModal('detailsModal'); 
            }
        }

        // --- FULLSCREEN IMAGE LOGIC ---
        function openFullScreen(index) { if (!currentDetailPhotos || currentDetailPhotos.length === 0) return; currentFsIndex = index; const modal = document.getElementById('fullscreenImgModal'); modal.classList.remove('hidden'); modal.classList.add('flex'); requestAnimationFrame(() => { modal.classList.remove('opacity-0'); document.getElementById('fs-img').classList.remove('scale-95'); document.getElementById('fs-img').classList.add('scale-100'); }); updateFullScreenView(); }
        function updateFullScreenView() { const img = document.getElementById('fs-img'); img.src = currentDetailPhotos[currentFsIndex]; document.getElementById('fs-counter').innerText = `${currentFsIndex + 1} / ${currentDetailPhotos.length}`; const prevBtn = document.getElementById('fs-prev-btn'); const nextBtn = document.getElementById('fs-next-btn'); if (currentDetailPhotos.length > 1) { prevBtn.classList.remove('hidden'); nextBtn.classList.remove('hidden'); } else { prevBtn.classList.add('hidden'); nextBtn.classList.add('hidden'); } lucide.createIcons(); }
        function closeFullScreen() { const modal = document.getElementById('fullscreenImgModal'); modal.classList.add('opacity-0'); document.getElementById('fs-img').classList.remove('scale-100'); document.getElementById('fs-img').classList.add('scale-95'); setTimeout(() => { modal.classList.add('hidden'); modal.classList.remove('flex'); document.getElementById('fs-img').src = ''; }, 300); }
        function prevFullScreen() { if (currentDetailPhotos.length <= 1) return; currentFsIndex = (currentFsIndex - 1 + currentDetailPhotos.length) % currentDetailPhotos.length; updateFullScreenView(); }
        function nextFullScreen() { if (currentDetailPhotos.length <= 1) return; currentFsIndex = (currentFsIndex + 1) % currentDetailPhotos.length; updateFullScreenView(); }
        document.addEventListener('keydown', (e) => { const fsModal = document.getElementById('fullscreenImgModal'); if (fsModal && !fsModal.classList.contains('hidden')) { if (e.key === 'Escape') closeFullScreen(); else if (e.key === 'ArrowRight') nextFullScreen(); else if (e.key === 'ArrowLeft') prevFullScreen(); } });



// --- Service worker registration ---
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js');
    });
  }
