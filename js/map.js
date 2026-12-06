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
function updateCarouselIndicator(e) { const el = e.target; const total = el.children.length; if (total <= 1) return; document.getElementById('det-img-counter').innerText = `${Math.round(el.scrollLeft / el.clientWidth) + 1} / ${total}`; }
function applyMapTheme() { const el = document.getElementById('map'); if (el) el.classList.toggle('map-dark', mapTheme === 'dark'); }
function toggleMapTheme() { mapTheme = mapTheme === 'light' ? 'dark' : 'light'; localStorage.setItem('calismap_map_theme', mapTheme); applyMapTheme(); }
function toggleTheme() { const html = document.documentElement; if (html.classList.contains('dark')) { html.classList.remove('dark'); localStorage.setItem('theme', 'light'); document.getElementById('theme-icon-dark').classList.add('hidden'); document.getElementById('theme-icon-light').classList.remove('hidden'); } else { html.classList.add('dark'); localStorage.setItem('theme', 'dark'); document.getElementById('theme-icon-dark').classList.remove('hidden'); document.getElementById('theme-icon-light').classList.add('hidden'); } }
function initTheme() { if (localStorage.getItem('theme') === 'light') toggleTheme(); }

function initMap() {
    map = L.map('map').setView([-14.235, -51.925], 4);
    tileLayer = L.tileLayer(OSM_TILE_URL, { maxZoom: 19, attribution: OSM_ATTRIBUTION }).addTo(map);
    applyMapTheme();
    map.on('click', function (e) { if (!isSelectingLocation) return; triggerMapAddLocation(e.latlng); });
    map.on('contextmenu', function (e) { triggerMapAddLocation(e.latlng); });
    let pressTimer; map.on('mousedown touchstart', function (e) { pressTimer = setTimeout(() => { triggerMapAddLocation(e.latlng); }, 600); });
    map.on('mouseup mousemove touchmove touchend dragstart zoomstart', function () { clearTimeout(pressTimer); });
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
function toggleElement(id) { const el = document.getElementById(id); if (el.classList.contains('hidden')) el.classList.remove('hidden'); else el.classList.add('hidden'); }

