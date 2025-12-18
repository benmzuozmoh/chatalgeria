// --- 1. IMPORTS & CONFIG ---
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
    getAuth,
    signInWithPopup,
    GoogleAuthProvider,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
    getFirestore,
    collection,
    addDoc,
    doc,
    getDoc,
    setDoc,
    query,
    orderBy,
    limitToLast,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import { GoogleGenerativeAI } from "https://esm.run/@google/generative-ai";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app-check.js";

// ✅ APP CHECK DEBUG TOKEN (Must be before initialization)
self.FIREBASE_APPCHECK_DEBUG_TOKEN = "0328CE70-52C9-4C5E-A195-9C38DE8FB1B8";

const firebaseConfig = {
    apiKey: "AIzaSyBm8c-GJhwnzV2m0gmInPWXIh3x0fIKE1Y",
    authDomain: "rizonxa.firebaseapp.com",
    projectId: "rizonxa",
    storageBucket: "rizonxa.firebasestorage.app",
    messagingSenderId: "741835588298",
    appId: "1:741835588298:web:15564a786f2c050ca9aa33",
    measurementId: "G-P43WS6X6KH"
};

// --- GEMINI CONFIG ---
// ⚠️ IMPORTANT: Replace this with your valid API Key from aistudio.google.com if needed
// user didn't provide one in text, so using a placeholder or if they have one env variable 
// For now, I'll use a placeholder variable that they can edit.
const GEMINI_API_KEY = "Your-Gemini-API-Key-Here";
let genAI = null;
try {
    genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
    console.log("Gemini SDK Loaded");
} catch (e) { console.error("Gemini Init Fail", e); }

// Initialize
let app, auth, db;
const isFileProtocol = window.location.protocol === 'file:';

try {
    app = initializeApp(firebaseConfig);

    // Initialize App Check (Required because you enabled it in Console)
    // We use a placeholder site-key because Debug Token takes priority in localhost
    initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider('6Lc_____________________________________'),
        isTokenAutoRefreshEnabled: true
    });

    auth = getAuth(app);
    db = getFirestore(app);

    // Check for File Protocol
    if (isFileProtocol) {
        alert("⚠️ تنبيه هام \n\nأنت تفتح الموقع كملف (file://).\nخدمات Google Auth لا تعمل بهذه الطريقة.\nيجب تشغيل الموقع عبر سيرفر محلي (Live Server) أو Localhost.");
    }
} catch (e) {
    console.error("Firebase Init Error", e);
    document.body.innerHTML = `<h2 style="color:white;text-align:center;margin-top:20%">Firebase Error: ${e.message}</h2>`;
}

const CONFIG = {
    DEFAULT_AVATAR: "https://ui-avatars.com/api/?background=random&color=fff&name=",
    COLLECTION_USERS: 'users',
    COLLECTION_MSGS: 'messages',
    TOAST_DURATION: 4000
};

const STATE = {
    currentUser: null,
    profile: null,
    lang: 'ar',
    theme: 'dark',
    unsubMessages: null
};

// --- 2. TRANSLATIONS & STATE ---
const I18N = {
    ar: {
        welcome: "مرحباً بيك",
        login_subtitle: "ادخل باش تكمل",
        login_google: "ادخل بـ Google",
        status_online: "كونيكتي",
        loading: "أصبر دقيقة...",
        input_placeholder: "كتب ميساج هنا...",
        settings_title: "البارامتر",
        label_name: "الاسم",
        label_email: "الإيمايل",
        label_dob: "تاريخ الزيادة",
        save: "سوفڤاردي",
        logout: "اخرج",
        success_save: "صايي، تخباو المعلومات",
        you: "نتا",
        or: "ولا",
        btn_login: "دخول",
        btn_signup: "فتح كونت جديد",
        error_email_pass: "كتب الإيمايل والمودباس تعيش",
        onboarding_title: "ريقل بروفايلك",
        onboarding_subtitle: "واش راك؟ عرفنا بروحك",
        btn_start: "ابدأ تقصر",
        error_incomplete: "لازم تعمر كلش (الاسم وتاريخ الزيادة)",
        image_selected: "يعطيك الصحة! تصويرة شابة بزاف ✨"
    },
    en: {
        welcome: "Welcome",
        login_subtitle: "Sign in to continue",
        login_google: "Sign in with Google",
        status_online: "Online",
        loading: "Connecting...",
        input_placeholder: "Type a message...",
        settings_title: "Settings",
        label_name: "Display Name",
        label_email: "Email Address",
        label_dob: "Date of Birth",
        save: "Save",
        logout: "Logout",
        // error_connection removed, using raw errors
        success_save: "Profile Updated",
        you: "You",
        or: "OR",
        btn_login: "Login",
        btn_signup: "Sign Up",
        error_email_pass: "Enter Email & Password",
        onboarding_title: "Setup Profile",
        onboarding_subtitle: "Welcome! Who are you?",
        btn_start: "Start Chatting",
        error_incomplete: "Please fill everything (Name & DOB)",
        image_selected: "Great choice! Nice picture ✨"
    }
};

// --- 3. DOM ELEMENTS ---
const elements = {
    authScreen: document.getElementById('auth-screen'),
    app: document.getElementById('app'),
    toast: document.getElementById('toast-container'),

    googleBtn: document.getElementById('google-login-btn'),
    langAuth: document.getElementById('lang-toggle-auth'),

    themeToggle: document.getElementById('theme-toggle'),
    langMain: document.getElementById('lang-toggle-main'),
    profileTrigger: document.getElementById('profile-trigger'),
    headerAvatar: document.getElementById('header-avatar'),
    headerName: document.getElementById('header-name'),

    feed: document.getElementById('chat-feed'),
    form: document.getElementById('msg-form'),
    input: document.getElementById('msg-input'),
    sendBtn: document.getElementById('send-btn'),

    modal: document.getElementById('settings-modal'),
    closeModal: document.getElementById('close-settings'),
    saveModal: document.getElementById('save-settings'),
    logoutBtn: document.getElementById('logout-btn'),

    onboardModal: document.getElementById('onboarding-modal'),
    onboardBtn: document.getElementById('complete-onboarding-btn'),
    onboardName: document.getElementById('onboard-name'),
    // onboardAge replaced by DOB inputs
    dobDay: document.getElementById('dob-day'),
    dobMonth: document.getElementById('dob-month'),
    dobYear: document.getElementById('dob-year'),

    onboardAvatarInput: document.getElementById('onboard-avatar-input'),
    onboardAvatarPreview: document.getElementById('onboard-avatar-preview'),

    setName: document.getElementById('settings-name'),
    setEmail: document.getElementById('settings-email'),
    setAvatarInput: document.getElementById('settings-avatar-input'),
    setAvatarPreview: document.getElementById('settings-avatar-preview')
};

// --- 4. INIT & LISTENERS ---

function init() {
    const storedLang = localStorage.getItem('chat_lang') || 'ar';
    setLanguage(storedLang);

    const storedTheme = localStorage.getItem('chat_theme') || 'dark';
    setTheme(storedTheme);

    populateDOB(); // Populate dropdowns

    onAuthStateChanged(auth, handleAuthState);

    setupListeners();
}

function populateDOB() {
    // Days
    const d = elements.dobDay;
    d.innerHTML = `<option value="" disabled selected>${STATE.lang == 'ar' ? 'النهار' : 'Day'}</option>`;
    for (let i = 1; i <= 31; i++) d.innerHTML += `<option value="${i}">${i}</option>`;

    // Months
    const m = elements.dobMonth;
    const monthsAr = ["جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان", "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
    const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    m.innerHTML = `<option value="" disabled selected>${STATE.lang == 'ar' ? 'الشهر' : 'Month'}</option>`;

    const months = STATE.lang == 'ar' ? monthsAr : monthsEn;
    months.forEach((mon, i) => m.innerHTML += `<option value="${i + 1}">${mon}</option>`);

    // Years (12 years old limit to 100 years old)
    const y = elements.dobYear;
    y.innerHTML = `<option value="" disabled selected>${STATE.lang == 'ar' ? 'العام' : 'Year'}</option>`;
    const currentY = new Date().getFullYear();
    for (let i = currentY - 12; i >= currentY - 100; i--) y.innerHTML += `<option value="${i}">${i}</option>`;
}

function calculateAge(day, month, year) {
    const today = new Date();
    let age = today.getFullYear() - year;
    const m = today.getMonth() + 1 - month;
    if (m < 0 || (m === 0 && today.getDate() < day)) {
        age--;
    }
    return age;
}

function setupListeners() {
    // Google Auth
    elements.googleBtn.addEventListener('click', async () => {
        try {
            await signInWithPopup(auth, new GoogleAuthProvider());
        } catch (e) {
            console.error("Auth Fail", e);
            let msg = `Login Error: ${e.code}`;
            if (e.code === 'auth/unauthorized-domain') msg = "هذا الدومين غير مصرح به في الفايربيس (راجع ملف FIREBASE_ERRORS.md)";

            showToast(msg, 'error');
        }
    });

    elements.langAuth.addEventListener('click', () => {
        toggleLanguage();
        populateDOB();
    });

    // Email Auth
    document.getElementById('email-login-btn')?.addEventListener('click', async () => {
        const email = document.getElementById('auth-email').value;
        const pass = document.getElementById('auth-password').value;
        if (!email || !pass) return showToast(I18N[STATE.lang].error_email_pass, 'error');

        try {
            await signInWithEmailAndPassword(auth, email, pass);
        } catch (e) {
            console.error("Login Error:", e.code, e.message);
            let msg = e.message;
            if (e.code === 'auth/invalid-credential' || e.code === 'auth/user-not-found' || e.code === 'auth/wrong-password') {
                msg = "معلومات غالطة، أو ماعندكش كونت؟ جرب 'فتح كونت جديد'";
            } else if (e.code === 'auth/invalid-email') {
                msg = "الإيمايل ماشي صحيح";
            }
            showToast(msg, 'error');
        }
    });

    document.getElementById('email-signup-btn')?.addEventListener('click', async () => {
        const email = document.getElementById('auth-email').value;
        const pass = document.getElementById('auth-password').value;
        if (!email || !pass) return showToast(I18N[STATE.lang].error_email_pass, 'error');

        try {
            await createUserWithEmailAndPassword(auth, email, pass);
        } catch (e) {
            let msg = e.message;
            if (e.code === 'auth/email-already-in-use') msg = "هاد الإيمايل كاين ديجا";
            else if (e.code === 'auth/weak-password') msg = "المودباس ضعيف بزاف";

            showToast(msg, 'error');
        }
    });

    elements.themeToggle.addEventListener('click', toggleTheme);
    elements.langMain.addEventListener('click', () => {
        toggleLanguage();
        populateDOB(); // Update dropdown language
    });

    elements.profileTrigger.addEventListener('click', () => {
        populateSettings();
        elements.modal.showModal();
    });
    elements.closeModal.addEventListener('click', () => elements.modal.close());
    elements.logoutBtn.addEventListener('click', () => {
        signOut(auth);
        elements.modal.close();
        elements.onboardModal.close();
    });

    elements.setAvatarInput.addEventListener('change', (e) => handleImageUpload(e, elements.setAvatarPreview, (data) => STATE.profile.avatar = data));
    elements.saveModal.addEventListener('click', saveSettings);

    elements.onboardAvatarInput.addEventListener('change', (e) => handleImageUpload(e, elements.onboardAvatarPreview, (data) => {
        elements.onboardAvatarPreview.dataset.tempSrc = data;
    }));
    elements.onboardBtn.addEventListener('click', completeOnboarding);

    elements.form.addEventListener('submit', (e) => {
        e.preventDefault();
        sendMessage();
    });
    elements.input.addEventListener('input', () => {
        elements.sendBtn.disabled = !elements.input.value.trim();
    });

    // Image Upload
    const imgBtn = document.getElementById('img-btn');
    const msgImgInput = document.getElementById('msg-image-input');
    if (imgBtn && msgImgInput) {
        imgBtn.addEventListener('click', () => msgImgInput.click());
        msgImgInput.addEventListener('change', handleChatImageUpload);
    }

    // Dev Modal
    const devBtn = document.getElementById('dev-btn');
    const devModal = document.getElementById('dev-modal');
    const closeDev = document.getElementById('close-dev');
    if (devBtn) {
        devBtn.addEventListener('click', () => devModal.showModal());
        closeDev.addEventListener('click', () => devModal.close());
    }
}

// --- 5. LOGIC FLOW ---

async function handleAuthState(user) {
    if (user) {
        STATE.currentUser = user;
        const isComplete = await checkProfileStatus();

        if (isComplete) {
            showApp();
            startChatStream();
        } else {
            elements.authScreen.style.display = 'none';
            elements.onboardModal.showModal();
            elements.onboardName.value = user.displayName || '';
        }
    } else {
        STATE.currentUser = null;
        showAuth();
        if (STATE.unsubMessages) STATE.unsubMessages();
        elements.onboardModal.close();
    }
}

async function checkProfileStatus() {
    if (!STATE.currentUser) return false;
    try {
        const docRef = doc(db, CONFIG.COLLECTION_USERS, STATE.currentUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            const data = docSnap.data();
            STATE.profile = data;
            if (data.name && data.age) return true;
        }
        return false;
    } catch (e) {
        console.error("Profile Check Error", e);
        showToast("DB Error: " + e.message, 'error');
        return false;
    }
}

async function completeOnboarding() {
    const name = elements.onboardName.value.trim();
    const d = elements.dobDay.value;
    const m = elements.dobMonth.value;
    const y = elements.dobYear.value;
    const avatar = elements.onboardAvatarPreview.dataset.tempSrc || elements.onboardAvatarPreview.src;

    if (!name || !d || !m || !y) return showToast(I18N[STATE.lang].error_incomplete, 'error');

    const age = calculateAge(parseInt(d), parseInt(m), parseInt(y));

    try {
        elements.onboardBtn.textContent = "...";
        STATE.profile = {
            name,
            age,
            dob: `${d}/${m}/${y}`, // Store formatted DOB
            email: STATE.currentUser.email || '',
            avatar: avatar,
            joinedAt: serverTimestamp()
        };

        await setDoc(doc(db, CONFIG.COLLECTION_USERS, STATE.currentUser.uid), STATE.profile);
        updateHeaderUI();
        elements.onboardModal.close();
        showApp();
        startChatStream();
    } catch (e) {
        showToast("Save Error: " + e.message, 'error');
    } finally {
        elements.onboardBtn.textContent = I18N[STATE.lang].btn_start;
    }
}

function startChatStream() {
    if (STATE.unsubMessages) STATE.unsubMessages();

    const q = query(
        collection(db, CONFIG.COLLECTION_MSGS),
        orderBy('timestamp', 'asc'),
        limitToLast(100)
    );

    STATE.unsubMessages = onSnapshot(q, (snapshot) => {
        const msgs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        renderMessages(msgs);
    }, (err) => {
        console.error("Stream Error", err);
        showToast("Sync Error: " + err.message, 'error');
    });
}

async function sendMessage() {
    const text = elements.input.value.trim();
    if (!text) return;

    elements.input.value = '';
    elements.sendBtn.disabled = true;

    try {
        await addDoc(collection(db, CONFIG.COLLECTION_MSGS), {
            text,
            senderId: STATE.currentUser.uid,
            senderName: STATE.profile.name,
            senderAvatar: STATE.profile.avatar,
            timestamp: serverTimestamp()
        });

        // AI Trigger Check
        if (text.includes("ياجيمنويا") || text.includes("جيمنويا")) {
            handleAIResponse(text);
        }

    } catch (e) {
        console.error("Send Error", e);
        showToast("Send Failed: " + e.message, 'error');
        elements.input.value = text;
    }
}

async function handleAIResponse(userText) {
    if (!genAI) return;
    if (GEMINI_API_KEY === "Your-Gemini-API-Key-Here") {
        // Only show toast to the user who triggered it locally to warn them
        showToast("AI Key missing! Edit script.js to add it.", 'error');
        return;
    }

    try {
        const model = genAI.getGenerativeModel({ model: "gemini-pro" });
        const prompt = `You are Geminoya, a helpful and funny AI assistant in a chat group. The user said: "${userText}". Reply in Algerian Darja or Arabic comfortably and keep it short.`;

        const result = await model.generateContent(prompt);
        const response = result.response;
        const aiText = response.text();

        await addDoc(collection(db, CONFIG.COLLECTION_MSGS), {
            text: aiText,
            senderId: 'ai-bot',
            senderName: 'جيمنويا 🤖',
            senderAvatar: 'https://ui-avatars.com/api/?name=G&background=6366f1&color=fff&size=128', // Bot Avatar
            timestamp: serverTimestamp(),
            type: 'ai'
        });
    } catch (e) {
        console.error("AI Error", e);
        // Fail silently or log
    }
}

async function handleChatImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const btn = document.getElementById('img-btn');
    const originalIcon = btn.innerHTML;
    btn.innerHTML = `<div class="spinner" style="width:16px;height:16px;border-width:2px;"></div>`;

    handleImageUpload(e, null, async (base64) => {
        try {
            await addDoc(collection(db, CONFIG.COLLECTION_MSGS), {
                text: '',
                image: base64,
                type: 'image',
                senderId: STATE.currentUser.uid,
                senderName: STATE.profile.name,
                senderAvatar: STATE.profile.avatar,
                timestamp: serverTimestamp()
            });
        } catch (err) {
            showToast("Upload Error: " + err.message, 'error');
        } finally {
            btn.innerHTML = originalIcon;
            e.target.value = '';
        }
    });
}

async function saveSettings() {
    STATE.profile.name = elements.setName.value;
    STATE.profile.email = elements.setEmail.value;

    try {
        elements.saveModal.innerText = "...";
        await setDoc(doc(db, CONFIG.COLLECTION_USERS, STATE.currentUser.uid), STATE.profile, { merge: true });
        updateHeaderUI();
        elements.modal.close();
        showToast(I18N[STATE.lang].success_save, 'success');
    } catch (e) {
        showToast(e.message, 'error');
    } finally {
        elements.saveModal.innerText = I18N[STATE.lang].save;
    }
}

// --- 6. RENDER & HELPERS ---

function renderMessages(msgs) {
    const feed = elements.feed;
    const wasAtBottom = feed.scrollTop + feed.clientHeight >= feed.scrollHeight - 50;

    feed.innerHTML = '';

    if (msgs.length === 0) {
        feed.innerHTML = `<div style="text-align:center; margin-top:50%; opacity:0.5;">No messages yet</div>`;
        return;
    }

    msgs.forEach(msg => {
        const isSelf = msg.senderId === STATE.currentUser.uid;
        const isAI = msg.senderId === 'ai-bot';

        const row = document.createElement('div');
        row.className = `message-row ${isSelf ? 'self' : (isAI ? 'other ai' : 'other')}`;

        const avatar = msg.senderAvatar || CONFIG.DEFAULT_AVATAR + 'User';

        let contentHtml = '';
        if (msg.type === 'image' && msg.image) {
            contentHtml = `<img src="${msg.image}" class="message-image" alt="Image">`;
        } else {
            contentHtml = `<div class="message-bubble">${escapeHtml(msg.text)}</div>`;
        }

        row.innerHTML = `
            <img class="message-avatar" src="${avatar}" loading="lazy">
            <div class="message-content">
                ${!isSelf ? `<span class="sender-name">${msg.senderName}</span>` : ''}
                ${contentHtml}
            </div>
        `;

        feed.appendChild(row);
    });

    if (wasAtBottom || msgs.length < 5) scrollToBottom();
}

function updateHeaderUI() {
    elements.headerName.innerText = STATE.profile.name;
    elements.headerAvatar.src = STATE.profile.avatar;
}

function populateSettings() {
    elements.setName.value = STATE.profile.name || '';
    elements.setEmail.value = STATE.profile.email || '';
    elements.setAvatarPreview.src = STATE.profile.avatar;
}

function handleImageUpload(e, previewElement, callback) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const MAX = 600; // Limit size
            let w = img.width, h = img.height;
            if (w > h) { if (w > MAX) { h *= MAX / w; w = MAX; } }
            else { if (h > MAX) { w *= MAX / h; h = MAX; } }

            canvas.width = w; canvas.height = h;
            ctx.drawImage(img, 0, 0, w, h);

            const data = canvas.toDataURL('image/jpeg', 0.7);
            if (previewElement) {
                previewElement.src = data;
                // Add success effect
                previewElement.parentElement.classList.remove('avatar-success');
                void previewElement.parentElement.offsetWidth; // trigger reflow
                previewElement.parentElement.classList.add('avatar-success');

                // Show polite toast in Darja
                showToast(I18N[STATE.lang].image_selected || "يعطيك الصحة! تصويرة شابة", 'success');
            }
            if (callback) callback(data);
        };
        img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
}

// Visuals (Same as before)
function setLanguage(lang) {
    STATE.lang = lang;
    localStorage.setItem('chat_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (I18N[lang][key]) el.innerText = I18N[lang][key];
    });
    elements.input.placeholder = I18N[lang].input_placeholder;
    elements.langAuth.innerText = lang === 'ar' ? 'English' : 'العربية';
    if (elements.langMain) elements.langMain.querySelector('span').innerText = lang === 'ar' ? 'EN' : 'AR';
}
function toggleLanguage() { setLanguage(STATE.lang === 'ar' ? 'en' : 'ar'); }
function setTheme(theme) {
    STATE.theme = theme;
    localStorage.setItem('chat_theme', theme);
    document.body.className = `theme-${theme}`;
    if (theme === 'dark') {
        document.querySelector('.sun-icon').style.display = 'block';
        document.querySelector('.moon-icon').style.display = 'none';
    } else {
        document.querySelector('.sun-icon').style.display = 'none';
        document.querySelector('.moon-icon').style.display = 'block';
    }
}
function toggleTheme() { setTheme(STATE.theme === 'dark' ? 'light' : 'dark'); }
function showAuth() {
    elements.authScreen.style.display = 'flex';
    elements.app.classList.add('hidden');
}
function showApp() {
    elements.authScreen.style.display = 'none';
    elements.app.classList.remove('hidden');
    scrollToBottom();
}
function showToast(msg, type = 'info') {
    const div = document.createElement('div');
    div.className = `toast toast-${type}`;
    div.innerText = msg;
    div.style.cssText = `
        position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
        background: var(--glass-bg); border: 1px solid var(--glass-border);
        color: var(--text); padding: 10px 24px;
        border-radius: 50px; animation: fadeUp 0.3s; z-index: 9999;
        box-shadow: 0 4px 12px rgba(0,0,0,0.5); font-size: 0.9rem;
    `;
    elements.toast.appendChild(div);
    setTimeout(() => div.remove(), CONFIG.TOAST_DURATION);
}
function scrollToBottom() { elements.feed.scrollTop = elements.feed.scrollHeight; }
function escapeHtml(text) {
    if (!text) return '';
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return text.replace(/[&<>"']/g, function (m) { return map[m]; });
}

// Start
init();
