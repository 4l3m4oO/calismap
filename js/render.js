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
    const condOptions = Object.keys(CONDITIONS).sort((a, b) => b - a).map(k => `<option value="${k}" ${k == 0 ? 'selected' : ''}>${k == 0 ? t('state') + ': ' : ''}${t('cond' + k)}</option>`).join('');
    const renderEq = (eqId) => { return `<div class="border border-gray-200 dark:border-gray-700 rounded-lg p-2 bg-gray-50 dark:bg-gray-800/50"><label class="flex items-center gap-2 cursor-pointer font-medium"><input type="checkbox" id="cb-eq-${eqId}" value="${eqId}" onchange="toggleEqForm('${eqId}')" class="form-eq-cb text-indigo-600 rounded focus:ring-indigo-500 bg-gray-200 border-gray-300"> ${t(eqId)}</label><div id="eq-details-${eqId}" class="hidden mt-2 pl-6 flex flex-col gap-2 border-l-2 border-indigo-200 dark:border-indigo-900 ml-1.5"><select id="eq-cond-${eqId}" class="w-full text-sm bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded p-1.5 focus:ring-1 focus:ring-indigo-500 outline-none text-gray-700 dark:text-gray-300">${condOptions}</select></div></div>`; };
    CORE_EQUIPS.forEach(eqId => html += renderEq(eqId));
    html += `<button type="button" id="btn-expand-eq" onclick="toggleExtraEqs()" class="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 hover:text-indigo-800 dark:hover:text-indigo-300 transition w-max my-1"><i data-lucide="chevron-down" class="w-4 h-4" id="icon-expand-eq"></i> <span id="text-expand-eq">${t('expandEq')}</span></button><div id="extra-eq-container" class="hidden flex-col gap-2">`;
    EXTRA_EQUIPS.forEach(eqId => html += renderEq(eqId));
    html += `</div><div id="custom-eq-container" class="flex flex-col gap-2 empty:hidden mt-1 border-t border-gray-200 dark:border-gray-700 pt-2"></div><button type="button" onclick="addCustomEq()" class="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 hover:text-emerald-800 dark:hover:text-emerald-300 transition w-max mt-1"><i data-lucide="plus-circle" class="w-4 h-4"></i> <span>${t('addOtherEq')}</span></button></div>`;
    container.innerHTML = html;
}

function toggleExtraEqs(forceState = null) {
    const container = document.getElementById('extra-eq-container'); if (!container) return; const icon = document.getElementById('icon-expand-eq'); const text = document.getElementById('text-expand-eq');
    let willShow = container.classList.contains('hidden'); if (forceState === true) willShow = true; if (forceState === false) willShow = false;
    if (willShow) { container.classList.remove('hidden'); container.classList.add('flex'); icon.setAttribute('data-lucide', 'chevron-up'); text.innerText = t('collapseEq'); } else { container.classList.add('hidden'); container.classList.remove('flex'); icon.setAttribute('data-lucide', 'chevron-down'); text.innerText = t('expandEq'); } lucide.createIcons();
}

let customEqCounter = 0;
function addCustomEq(existingDesc = '', existingCond = 0) {
    const container = document.getElementById('custom-eq-container'); if (container.children.length >= 15) { alert(t('alertMaxCustomEq')); return; }
    const eqId = 'custom_' + Date.now() + '_' + customEqCounter++; const condOptions = Object.keys(CONDITIONS).sort((a, b) => b - a).map(k => `<option value="${k}" ${k == existingCond ? 'selected' : ''}>${k == 0 ? t('state') + ': ' : ''}${t('cond' + k)}</option>`).join('');
    const html = `<div id="wrapper-${eqId}" class="border border-emerald-200 dark:border-emerald-900/50 rounded-lg p-2 bg-emerald-50 dark:bg-emerald-900/10 relative mt-1"><button type="button" onclick="document.getElementById('wrapper-${eqId}').remove()" class="absolute top-2 right-2 text-red-500 hover:text-red-700 transition" title="Remover"><i data-lucide="trash-2" class="w-4 h-4"></i></button><div class="flex flex-col gap-2 pr-6"><input type="text" id="name-${eqId}" value="${esc(existingDesc)}" placeholder="${t('customEqNamePlaceholder')}" required class="w-full text-sm bg-white dark:bg-gray-900 border border-emerald-300 dark:border-emerald-700 rounded p-1.5 focus:ring-1 focus:ring-emerald-500 outline-none"><select id="cond-${eqId}" class="w-full text-sm bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded p-1.5 focus:ring-1 focus:ring-emerald-500 outline-none text-gray-700 dark:text-gray-300">${condOptions}</select></div></div>`;
    container.insertAdjacentHTML('beforeend', html); lucide.createIcons();
}

function toggleEqForm(id) { const details = document.getElementById(`eq-details-${id}`); if (details) { if (document.getElementById(`cb-eq-${id}`).checked) details.classList.remove('hidden'); else details.classList.add('hidden'); } }
function toggleFilter(eqId) { if (filterEquips.has(eqId)) filterEquips.delete(eqId); else filterEquips.add(eqId); renderCatalog(); }
function toggleCondFilter(condId) { if (filterConditions.has(condId)) filterConditions.delete(condId); else filterConditions.add(condId); renderCatalog(); }
function togglePriceFilter(priceId) { if (filterPrices.has(priceId)) filterPrices.delete(priceId); else filterPrices.add(priceId); renderCatalog(); }

function clearFilters() { filterEquips.clear(); filterConditions.clear(); filterPrices.clear(); document.querySelectorAll('.eq-filter-cb, .cond-filter-cb, .price-filter-cb').forEach(cb => cb.checked = false); filterFavOnly = false; if (document.getElementById('filter-fav-cb')) document.getElementById('filter-fav-cb').checked = false; filterHiddenOnly = false; if (document.getElementById('filter-hidden-cb')) document.getElementById('filter-hidden-cb').checked = false; document.getElementById('btn-restore-hidden').classList.add('hidden'); searchTerm = ''; if (document.getElementById('main-search-input')) document.getElementById('main-search-input').value = ''; renderCatalog(); }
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
            if (userLocation) url += `&lat=${userLocation.lat}&lon=${userLocation.lng}`;
            const res = await fetch(url); const data = await res.json();
            onlineLocations = data.map(item => ({ id: 'online_' + item.place_id, name: item.name || item.display_name.split(',')[0], desc: item.display_name, lat: parseFloat(item.lat), lng: parseFloat(item.lon), equipments: [], photos: [], links: [], price: 0, currency: 'BRL', isFavorite: false, isOnline: true }));
        } catch (e) { onlineLocations = []; }
    } else { onlineLocations = []; }
    renderCatalog();
}

function toggleFavFilter() { filterFavOnly = document.getElementById('filter-fav-cb') ? document.getElementById('filter-fav-cb').checked : false; renderCatalog(); }

function toggleFavorite() {
    if (!selectedLocationId) return;
    let loc = localLocations.find(l => l.id === selectedLocationId);
    let isCloudFav = false;

    if (!loc) { loc = cloudLocations.find(l => l.id === selectedLocationId); isCloudFav = true; }

    if (loc) {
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
        if (loc.isFavorite) { favIcon.classList.add('fill-pink-500', 'text-pink-500'); favIcon.classList.remove('text-gray-300'); }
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
    } catch (e) { currentRouteLayer = L.polyline([[userLocation.lat, userLocation.lng], [destLat, destLng]], { color: '#6366f1', weight: 4, opacity: 0.5, dashArray: '5, 10' }).addTo(map); }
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
                if (!hasAll) return false;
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

        let photoHTML = ''; if (locPhotos.length > 0) { photoHTML = `<div class="w-full h-24 overflow-hidden rounded mt-1 border border-gray-200 dark:border-gray-700"><img src="${safeSrc(locPhotos[0])}" class="w-full h-full object-cover"></div>`; }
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

    document.getElementById('catalog-stats').innerHTML = `<span>${t('statsDisplaying')}: ${combined.length} | ${t('statsFavs')}: ${combined.filter(l => l.isFavorite).length}</span> <span class="flex gap-1"><i data-lucide="cloud" class="w-3.5 h-3.5 text-blue-500" title="Nuvem"></i>${combined.filter(l => l.isCloud).length} <i data-lucide="smartphone" class="w-3.5 h-3.5 text-gray-500 ml-1" title="Local"></i>${combined.filter(l => !l.isCloud && !l.isOnline).length}</span>`;

    // Work on copies: tempDist is a display-only value and must never leak into the
    // stored location objects (they are persisted to localStorage and Firestore).
    combined = combined.map(loc => ({ ...loc, tempDist: userLocation ? calculateDistance(userLocation.lat, userLocation.lng, loc.lat, loc.lng) : 99999 }));

    const sortBy = document.getElementById('sort-select').value;
    if (sortBy === 'distance') combined.sort((a, b) => a.tempDist - b.tempDist);
    else if (sortBy === 'recent') combined.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    else if (sortBy === 'oldest') combined.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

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

        const eqNames = eqs.map(eq => { let name = t(eq.id); if (eq.id === 'outros' && eq.desc) name += ` (${esc(eq.desc)})`; return name; }).slice(0, 3).join(', ') + ((eqs.length > 3) ? '...' : '');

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
                const badge = CONDITIONS[eq.condition || 0].badge;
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
    try {
        const urlObj = new URL(url); const host = urlObj.hostname.toLowerCase();
        if (host.includes('youtube.com') || host.includes('youtu.be')) return 'YouTube'; if (host.includes('facebook.com') || host.includes('fb.com') || host.includes('fb.watch')) return 'Facebook'; if (host.includes('instagram.com')) return 'Instagram'; if (host.includes('twitter.com') || host.includes('x.com')) return 'X'; if (host.includes('photos.google.com') || host.includes('photos.app.goo.gl')) return 'Google Photos'; return null;
    } catch (e) { return null; }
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
function copyPix() { const pixKey = "a56a02fa-df00-42b8-a747-c5ba99f166d0"; const showCopiedMsg = () => { const msg = document.getElementById('pix-copied-msg'); msg.classList.remove('opacity-0'); setTimeout(() => { msg.classList.add('opacity-0'); }, 2500); }; if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(pixKey).then(showCopiedMsg); } else { let textArea = document.createElement("textarea"); textArea.value = pixKey; textArea.style.position = "fixed"; textArea.style.left = "-999999px"; document.body.appendChild(textArea); textArea.focus(); textArea.select(); try { document.execCommand('copy'); showCopiedMsg(); } catch (err) { } document.body.removeChild(textArea); } }
function copyProtectedPhone(b64Phone) { const phone = atob(b64Phone); if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(phone).then(() => alert(t('phoneCopied'))); } else { let textArea = document.createElement("textarea"); textArea.value = phone; textArea.style.position = "fixed"; textArea.style.left = "-999999px"; document.body.appendChild(textArea); textArea.focus(); textArea.select(); try { document.execCommand('copy'); alert(t('phoneCopied')); } catch (err) { } document.body.removeChild(textArea); } }

// --- MATH & UTILS ---
function calculateDistance(lat1, lon1, lat2, lon2) { const R = 6371; const dLat = (lat2 - lat1) * Math.PI / 180; const dLon = (lon2 - lon1) * Math.PI / 180; const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2); const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); return R * c; }
function formatDistance(distKm) { if (distKm < 1) return Math.round(distKm * 1000) + ' m'; return distKm.toFixed(1) + ' km'; }
function getETAString(minutes) { if (minutes < 60) return `${Math.round(minutes)} min`; const h = Math.floor(minutes / 60); const m = Math.round(minutes % 60); return `${h}h${m.toString().padStart(2, '0')}`; }
function getArrivalTime(minutes) { const now = new Date(); now.setMinutes(now.getMinutes() + minutes); return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

