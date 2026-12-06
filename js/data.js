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
    if (filterHiddenOnly) { restoreBtn.classList.remove('hidden'); }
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
    if (e) e.stopPropagation();
    if (hiddenLocations.has(id)) hiddenLocations.delete(id);
    else hiddenLocations.add(id);
    localStorage.setItem('calismap_hidden', JSON.stringify([...hiddenLocations]));
    renderCatalog();
    if (selectedLocationId === id && !document.getElementById('detailsModal').classList.contains('hidden')) {
        openDetails(id);
    }
}

function toggleHideFromDetails() {
    if (!selectedLocationId) return;
    toggleHide(selectedLocationId);
}

function cloneToLocal() {
    if (!selectedLocationId) return;
    const loc = cloudLocations.find(l => l.id === selectedLocationId) || onlineLocations.find(l => l.id === selectedLocationId);
    if (!loc) return;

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
    if (!selectedLocationId) return;
    const reason = prompt(t('reportReason'));
    if (!reason) return;

    const loc = locations.find(l => l.id === selectedLocationId) || onlineLocations.find(l => l.id === selectedLocationId);
    if (!loc) return;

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
        } catch (e) {
            alert("Erro ao enviar denúncia.");
        }
    }
}

async function viewReports() {
    if (!isAdmin() || !f_db) return;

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

        if (!reportsHtml) reportsHtml = `<p class="text-gray-500 text-sm">${t('noReports')}</p>`;

        document.getElementById('reports-container').innerHTML = reportsHtml;
        openModal('reportsModal');
        closeDbModal();
    } catch (e) {
        alert("Erro ao buscar denúncias: " + e.message);
    }
}

async function deleteReport(reportId) {
    if (!isAdmin() || !f_db) return;
    try {
        const docRef = window.f_doc(f_db, 'artifacts', f_appId, 'public', 'data', 'reports', reportId);
        await window.f_deleteDoc(docRef);
        const el = document.getElementById('rep-' + reportId);
        if (el) el.remove();
    } catch (e) { alert("Erro ao deletar denúncia"); }
}

async function deleteLocationAdmin(locId) {
    if (!isAdmin() || !f_db) return;
    if (confirm(t('confirmDelete'))) {
        try {
            const docRef = window.f_doc(f_db, 'artifacts', f_appId, 'public', 'data', 'locations', locId);
            await window.f_deleteDoc(docRef);
            alert("Local excluído com sucesso.");
            closeModal('reportsModal');
        } catch (e) { alert("Erro: " + e.message); }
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
    if (dataArray.length === 0) { alert(t('alertInvalidFile')); return; }
    const dataStr = JSON.stringify(dataArray, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `${filenamePrefix}_${new Date().toISOString().split('T')[0]}.json`; a.click(); URL.revokeObjectURL(url);
}

function exportData() { exportSpecificData(locations, 'calismap_db_completo'); }
function exportFavorites() { exportSpecificData(locations.filter(l => l.isFavorite), 'calismap_favs'); }
function exportSingleLocation() { const loc = locations.find(l => l.id === selectedLocationId); if (loc) exportSpecificData([loc], `calismap_loc_${loc.name.replace(/\s+/g, '_')}`); }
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

    reader.onload = async function (e) {
        try {
            const imported = JSON.parse(e.target.result);
            if (Array.isArray(imported)) {
                closeDbModal();
                let count = 0;
                for (let loc of imported) {
                    loc.ownerId = f_currentUser.uid;
                    loc.ownerName = f_currentUser.displayName || 'Administrador';
                    loc.ownerIsAdmin = true;
                    if (!loc.id) loc.id = 'loc_' + Date.now() + '_' + count;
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
    if (!selectedLocationId) return;

    const locIndex = localLocations.findIndex(l => l.id === selectedLocationId);
    if (locIndex === -1) return; // Não é um local privado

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
    } catch (e) {
        alert("Erro ao publicar: " + e.message);
        const btn = document.getElementById('det-btn-publish');
        btn.innerHTML = `<i data-lucide="cloud-upload" class="w-4 h-4"></i> <span data-i18n="btnPublishCloud">${t('btnPublishCloud')}</span>`;
        lucide.createIcons();
    }
}

// Importações locais antigas
function mergeData(event) {
    const file = event.target.files[0]; if (!file) return; const reader = new FileReader();
    reader.onload = function (e) {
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
    reader.onload = function (e) {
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
    reader.onload = function (e) {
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
        if (inQuotes) { if (c === '"') { if (i + 1 < text.length && text[i + 1] === '"') { val += '"'; i++; } else { inQuotes = false; } } else { val += c; } } else {
            if (c === '"') { inQuotes = true; } else if (c === ',') { row.push(val); val = ''; } else if (c === '\n' || c === '\r') { row.push(val); val = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; if (c === '\r' && i + 1 < text.length && text[i + 1] === '\n') i++; } else { val += c; }
        }
    }
    if (val !== '' || row.length > 0) { row.push(val); rows.push(row); } return rows;
}

async function importCSV(event) {
    const file = event.target.files[0]; if (!file) return; const reader = new FileReader();
    reader.onload = async function (e) {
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
                try { const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`); const data = await res.json(); if (data && data.length > 0) { lat = parseFloat(data[0].lat); lng = parseFloat(data[0].lon); } else continue; } catch (err) { continue; }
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
    if (actionType === 'clear') { btn = btnClear; textSpan = textClear; btn.classList.remove('hidden'); } else if (actionType === 'replace') { btn = btnReplace; textSpan = textReplace; btn.classList.remove('hidden'); }
    btn.classList.add('opacity-50', 'cursor-not-allowed'); btn.classList.remove('hover:bg-red-700', 'hover:bg-orange-700', 'cursor-pointer');
    if (inputReplace) inputReplace.disabled = true; textSpan.innerText = `${t('btnConfirmWait')} (${seconds}s)`;
    clearInterval(dbCountdownInterval);
    dbCountdownInterval = setInterval(() => {
        seconds--;
        if (seconds <= 0) {
            clearInterval(dbCountdownInterval); btn.classList.remove('opacity-50', 'cursor-not-allowed');
            if (actionType === 'clear') { textSpan.innerText = t('btnConfirmClear'); btn.classList.add('hover:bg-red-700'); } else { textSpan.innerText = t('btnConfirmReplace'); btn.classList.add('hover:bg-orange-700', 'cursor-pointer'); if (inputReplace) inputReplace.disabled = false; }
        } else { textSpan.innerText = `${t('btnConfirmWait')} (${seconds}s)`; }
    }, 1000);
}
function cancelDbAction() { clearInterval(dbCountdownInterval); document.getElementById('db-confirm').classList.add('hidden'); document.getElementById('db-confirm').classList.remove('flex'); document.getElementById('db-menu').classList.remove('hidden'); document.getElementById('db-menu').classList.add('flex'); }

