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

        try { await enableIndexedDbPersistence(f_db); } catch (err) { }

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
                if (btnLogin) btnLogin.classList.add('hidden');
                if (userProfile) { userProfile.classList.remove('hidden'); userProfile.classList.add('flex'); }
                if (userAvatar) userAvatar.src = user.photoURL || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(user.displayName || 'User');
            } else {
                if (btnLogin) btnLogin.classList.remove('hidden');
                if (userProfile) { userProfile.classList.add('hidden'); userProfile.classList.remove('flex'); }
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
    } catch (e) { }
}

// --- PWA SETUP ---
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; const installBtn = document.getElementById('install-btn'); if (installBtn) installBtn.classList.remove('hidden'); });
function installApp() { if (!deferredPrompt) return; deferredPrompt.prompt(); deferredPrompt.userChoice.then((choiceResult) => { if (choiceResult.outcome === 'accepted') { document.getElementById('install-btn').classList.add('hidden'); } deferredPrompt = null; }); }

