import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, getDoc, getDocs, getDocFromServer, getDocsFromCache, setDoc, addDoc, getCountFromServer,
  updateDoc, deleteDoc, query, where, orderBy, serverTimestamp,
  terminate, clearIndexedDbPersistence
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ─── CONFIG ───────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyDe_7GdbVfwcVeG19lj_4ZkL0zKZaLP68o",
  authDomain: "fisioplus-cd92b.firebaseapp.com",
  projectId: "fisioplus-cd92b",
  storageBucket: "fisioplus-cd92b.firebasestorage.app",
  messagingSenderId: "137208430197",
  appId: "1:137208430197:web:6be479df7f7bc7fb31023c"
};

const ADMIN_EMAIL = "suporte@ortoflix.com";

// ─── EMAILJS CONFIG ───────────────────────────────────────────────────────
const EMAILJS_SERVICE_ID = "service_tm0udfi";
const EMAILJS_TEMPLATE_ID = "template_ilgu5zq";
const EMAILJS_PUBLIC_KEY = "Vr9itk38fpBYXI3E4";

async function sendApprovalEmail(userName, userEmail) {
  try {
    await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
      to_name: userName,
      email: userEmail
    }, EMAILJS_PUBLIC_KEY);
  } catch (e) { console.error("Erro ao enviar e-mail:", e); }
}

const app = initializeApp(firebaseConfig);
// initializeAuth em vez de getAuth: o app só usa e-mail e senha, então não
// carrega o módulo de login com Google (popup/redirect). Em celular, esse
// módulo baixava scripts e um iframe do Google a CADA abertura de página e
// o login esperava por eles — era a maior causa da lentidão ao trocar de tela.
// As sessões já salvas continuam valendo (mesma persistência do getAuth).
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence]
});
auth.languageCode = "pt-BR"; // e-mails do Firebase (ex.: redefinição de senha) em português
// Cache local do Firestore (IndexedDB): o que já foi aberto continua
// disponível sem internet e as leituras repetidas saem do aparelho.
let db;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
} catch (e) {
  console.warn("Cache offline indisponível, seguindo sem ele:", e);
  db = getFirestore(app);
}

window.trackCardClick = (card) => {
  try {
    const uid = auth.currentUser ? auth.currentUser.uid : null;
    addDoc(collection(db, "card_clicks"), {
      card, uid, createdAt: serverTimestamp()
    }).catch(() => {});
  } catch (e) {}
};

// ─── STATE ────────────────────────────────────────────────────────────────
let currentUser = null;
let currentUserData = null;
let allExercises = [];
let favorites = new Set();
let selectedForPlan = []; // cada item: { ...exercise, customSets, customFrequency }
let currentPage = "dashboard";
let editingExerciseId = null;
let currentDetailExercise = null;
let editingPlanId = null; // plano em edição (null = criando um novo)
let planPatient = null;   // paciente do cadastro ligado ao plano em montagem: { id, name }
let usersById = {};       // cache da lista de usuários (admin)
let plansCache = {};      // planos da página Planos (id → dados)

// ─── HELPERS ──────────────────────────────────────────────────────────────
function show(id) { document.getElementById(id)?.classList.remove("hidden"); }
function hide(id) { document.getElementById(id)?.classList.add("hidden"); }
function el(id) { return document.getElementById(id); }

// Escapa texto antes de inserir via innerHTML (evita XSS com nomes,
// sugestões etc. digitados por usuários).
function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
// Só aceita imagens embutidas (data:image/...) ou https como src.
function safeImg(src) {
  const s = String(src || "");
  return /^data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+$/i.test(s) || /^https:\/\//i.test(s) ? esc(s) : "";
}
// IDs do Firestore usados em onclick="...('id')": só caracteres seguros.
function sid(v) { return String(v ?? "").replace(/[^A-Za-z0-9_-]/g, ""); }
function showError(id, msg) { const e = el(id); e.textContent = msg; e.classList.remove("hidden"); }
function hideError(id) { el(id)?.classList.add("hidden"); }

function formatDate(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString("pt-BR");
}

// ─── AUTH STATE ───────────────────────────────────────────────────────────
const _patientPlanId = new URLSearchParams(window.location.search).get("plan");

// Resolve quando o Firebase confirma quem está logado (currentUser pronto).
let _authReadyResolve;
const authReady = new Promise((res) => { _authReadyResolve = res; });
// Resolve quando os dados do usuário já foram conferidos e a tela certa está aberta.
let _userReadyResolve;
const userReady = new Promise((res) => { _userReadyResolve = res; });

// Abertura instantânea: se este aparelho já tem uma sessão salva, mostra o
// hub na hora com os dados guardados e confere com o Firebase em segundo plano.
let _bootFromCache = false;
if (!_patientPlanId && window.FPSessao) {
  const s = FPSessao.get();
  if (s && s.data.status !== "pending" && s.data.status !== "rejected") {
    currentUserData = s.data;
    _bootFromCache = true;
    showApp();
  }
}
if (_patientPlanId) {
  showPatientView(_patientPlanId);
} else {
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      currentUser = user;
      _authReadyResolve(user);
      await loadUserData(user);
    } else {
      currentUser = null;
      currentUserData = null;
      _bootFromCache = false;
      window.FPSessao?.clear();
      showAuthScreen();
    }
  });
}

// Quando a página é restaurada do cache do navegador (ex: botão/gesto
// "voltar"), o Firebase já resolveu a sessão antes — não precisa esperar
// de novo. Reaplica a tela certa direto, em vez de arriscar mostrar o
// login por um instante (ou ficar preso nele).
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  if (currentUser && currentUserData) {
    if (currentUserData.status === "pending") showPendingScreen(false);
    else if (currentUserData.status === "rejected") showPendingScreen(true);
    else if (!el("app").classList.contains("hidden")) { /* já estava dentro do ME, mantém */ hide("loading-screen-root"); }
    else showHub();
  } else if (!_patientPlanId) {
    showAuthScreen();
  }
});

async function loadUserData(user) {
  try {
    const userDoc = await getDoc(doc(db, "users", user.uid));
    if (!userDoc.exists()) {
      if (user.email === ADMIN_EMAIL) {
        await setDoc(doc(db, "users", user.uid), {
          name: "Admin", email: user.email,
          role: "admin", status: "approved",
          createdAt: serverTimestamp()
        });
        currentUserData = { name: "Admin", role: "admin", status: "approved" };
      } else {
        showAuthScreen();
        return;
      }
    } else {
      currentUserData = userDoc.data();
    }
    window.FPSessao?.set(user.uid, currentUserData);
    if (currentUserData.status === "pending") { _bootFromCache = false; showPendingScreen(false); return; }
    if (currentUserData.status === "rejected") { _bootFromCache = false; showPendingScreen(true); return; }
    if (_bootFromCache && inAppScreens()) {
      // Já está no hub/módulo (aberto pelo cache): só atualiza os dados na tela,
      // sem tirar a pessoa de onde ela está.
      _bootFromCache = false;
      updateHubGreeting();
      updateProfileNudge();
      if (!el("app").classList.contains("hidden")) applyRoleUI();
      _userReadyResolve();
      return;
    }
    showApp();
    _userReadyResolve();
  } catch (e) {
    console.error(e);
    // Sem internet, mas com sessão salva: continua usando o que já está na tela.
    if (_bootFromCache && inAppScreens()) return;
    showAuthScreen();
  }
}

function inAppScreens() {
  return !el("hub-screen").classList.contains("hidden") || !el("app").classList.contains("hidden");
}

// ─── AUTH SCREENS ─────────────────────────────────────────────────────────
function showAuthScreen() {
  hide("loading-screen-root");
  hide("app"); hide("pending-screen"); hide("patient-view"); hide("hub-screen");
  show("auth-screen");
}
function showPendingScreen(rejected = false) {
  hide("loading-screen-root");
  hide("app"); hide("auth-screen"); hide("patient-view"); hide("hub-screen");
  show("pending-screen");
  if (rejected) {
    el("pending-icon").textContent = "❌";
    el("pending-title").textContent = "Cadastro Não Aprovado";
    el("pending-text").textContent = "Infelizmente seu cadastro não foi aprovado. Entre em contato com o administrador para mais informações.";
  } else {
    el("pending-icon").textContent = "⏳";
    el("pending-title").textContent = "Cadastro em Análise";
    el("pending-text").textContent = "Sua solicitação foi recebida! O administrador irá revisar e aprovar seu acesso em breve. Você receberá uma notificação quando seu cadastro for liberado.";
  }
}
function showHub() {
  hide("loading-screen-root");
  hide("auth-screen"); hide("pending-screen"); hide("patient-view"); hide("app");
  show("hub-screen");
  updateHubGreeting();
  updateProfileNudge();
  checkPromo();
}

function updateHubGreeting() {
  const greeting = document.getElementById("hub-greeting");
  if (!greeting || !currentUserData) return;
  const name = currentUserData.profile?.displayName || currentUserData.name || "Profissional";
  const parts = name.trim().split(" ");
  const titles = ["dr.", "dra.", "prof.", "prof", "dr", "dra", "me.", "me"];
  const hasTitle = titles.includes(parts[0].toLowerCase());
  const nameParts = hasTitle ? parts.slice(1) : parts;
  const displayName = nameParts.length >= 2
    ? `${nameParts[0]} ${nameParts[nameParts.length - 1]}`
    : nameParts[0] || name;
  // Mantém o título que a própria pessoa digitou (Dr., Dra., Prof.);
  // não impõe "Dr." a estudantes nem a quem não usou título.
  const fullDisplay = hasTitle ? `${parts[0]} ${displayName}` : displayName;
  const hour = new Date().getHours();
  const period = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  greeting.innerHTML = `👋 ${period}, <strong style="color:var(--text);">${esc(fullDisplay)}</strong>! Boas-vindas ao seu portal clínico.`;
}

// ─── CAMPANHA PROMOCIONAL ────────────────────────────────────────────────
async function checkPromo() {
  try {
    const snap = await getDoc(doc(db, "config", "promo"));
    if (!snap.exists()) return;
    const promo = snap.data();
    if (!promo.active) return;
    const version = promo.version || 1;
    const seenKey = `promo_seen_v${version}`;
    if (promo.always) {
      // Modo "sempre": aparece a cada acesso (uma vez por carregamento da página)
      if (window.__promoShownThisLoad) return;
      window.__promoShownThisLoad = true;
    } else if (localStorage.getItem(seenKey)) return;
    el("promo-title").textContent = promo.title || "";
    el("promo-message").textContent = promo.message || "";
    el("promo-cta").textContent = promo.cta || "";
    if (promo.cta) show("promo-cta-box"); else hide("promo-cta-box");
    const linkBtn = el("promo-link-btn");
    const url = (promo.btnUrl || "").trim();
    if (/^https?:\/\//i.test(url)) {
      linkBtn.href = url;
      linkBtn.textContent = promo.btnText || "Saiba mais";
      linkBtn.classList.remove("hidden");
    } else {
      linkBtn.classList.add("hidden");
    }
    show("promo-modal");
    window.__promoAlways = !!promo.always;
    window.__promoSeenKey = seenKey;
  } catch (e) {
    // Silencioso — não deve atrapalhar o carregamento do hub
  }
}

window.promoLinkClicked = () => {
  try { trackCardClick("PROMO"); } catch (e) {}
  setTimeout(closePromoModal, 300);
};

window.closePromoModal = () => {
  hide("promo-modal");
  if (window.__promoSeenKey && !window.__promoAlways) {
    localStorage.setItem(window.__promoSeenKey, "1");
  }
};

window.enterApp = async () => {
  if (!currentUser) {
    // Aberto pelo cache: espera o Firebase confirmar o login (normalmente <1s).
    hide("hub-screen");
    show("loading-screen-root");
    await authReady;
    hide("loading-screen-root");
  }
  hide("hub-screen");
  show("app");
  applyRoleUI();
  navigateTo("dashboard");
};

function showApp() {
  hide("auth-screen"); hide("pending-screen"); hide("patient-view");
  showHub();
}

function applyRoleUI() {
  // Admin e profissional veem a MESMA tela (decisão do dono, 17/12/2026).
  // A administração fica no painel admin (link "DESENVOLVIDO POR…" do hub).
  // Única diferença: o admin tem o botão "Adicionar exercício" e pode
  // editar/excluir um exercício pela janela de detalhes.
  const isAdmin = currentUserData.role === "admin";
  el("header-role-badge").classList.add("hidden");
  hide("admin-nav");
  hide("admin-quick");
  el("stat-users-card").style.display = "none";
  el("stat-pending-card").style.display = "none";
  el("stat-suggestions-card").style.display = "none";
  el("stat-exercises-card").style.display = "flex";
  el("stat-plans-card").style.display = "flex";
  el("stat-favorites-card").style.display = "flex";
  el("dashboard-pro-actions").style.display = "grid";
  el("bottom-nav-pro")?.classList.add("visible");
  el("bottom-nav-admin")?.classList.remove("visible");
  el("btn-admin-add-ex")?.classList.toggle("hidden", !isAdmin);
  loadFavorites();
}

// ─── AUTH TABS ────────────────────────────────────────────────────────────
window.switchAuthTab = (tab) => {
  el("login-form").classList.toggle("hidden", tab !== "login");
  el("register-form").classList.toggle("hidden", tab !== "register");
  document.querySelectorAll(".auth-tab").forEach((t, i) => {
    t.classList.toggle("active", (i === 0 && tab === "login") || (i === 1 && tab === "register"));
  });
};

// ─── LOGIN ────────────────────────────────────────────────────────────────
window.doLogin = async () => {
  hideError("login-error");
  hide("login-info");
  const email = el("login-email").value.trim();
  const password = el("login-password").value;
  if (!email || !password) { showError("login-error", "Preencha todos os campos."); return; }
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (e) {
    const msgs = {
      "auth/user-not-found": "Usuário não encontrado.",
      "auth/wrong-password": "Senha incorreta.",
      "auth/invalid-credential": "E-mail ou senha inválidos.",
      "auth/too-many-requests": "Muitas tentativas. Tente mais tarde."
    };
    showError("login-error", msgs[e.code] || "Erro ao entrar.");
  }
};

// ─── ESQUECI MINHA SENHA ──────────────────────────────────────────────────
// Usa o e-mail de redefinição gratuito do Firebase. A mensagem é a mesma
// exista ou não a conta, para não revelar quais e-mails estão cadastrados.
window.doPasswordReset = async () => {
  hideError("login-error");
  hide("login-info");
  const email = el("login-email").value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showError("login-error", "Digite seu e-mail no campo acima e toque em \"Esqueci minha senha\" de novo.");
    el("login-email").focus();
    return;
  }
  const btn = el("forgot-btn");
  btn.disabled = true;
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (e) {
    if (e.code === "auth/invalid-email") { showError("login-error", "E-mail inválido."); btn.disabled = false; return; }
    if (e.code === "auth/too-many-requests") { showError("login-error", "Muitas tentativas. Tente de novo em alguns minutos."); btn.disabled = false; return; }
    if (e.code === "auth/network-request-failed") { showError("login-error", "Sem conexão. Verifique a internet e tente de novo."); btn.disabled = false; return; }
    // auth/user-not-found e outros: segue com a mesma mensagem neutra.
  }
  const info = el("login-info");
  info.textContent = `Se houver uma conta com ${email}, enviamos um link para criar uma nova senha. Confira a caixa de entrada e o spam.`;
  info.classList.remove("hidden");
  setTimeout(() => { btn.disabled = false; }, 30000);
};

// ─── REGISTER ────────────────────────────────────────────────────────────
window.doRegister = async () => {
  hideError("register-error");
  hide("register-success");
  const name = el("reg-name").value.trim();
  const tipo = el("reg-tipo").value;
  const email = el("reg-email").value.trim();
  const password = el("reg-password").value;
  if (!name || !email || !password || !tipo) { showError("register-error", "Preencha todos os campos, incluindo se você é profissional ou estudante."); return; }
  if (password.length < 6) { showError("register-error", "Senha mínima de 6 caracteres."); return; }
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, "users", cred.user.uid), {
      name, tipo, email, role: "professional",
      status: "approved", createdAt: serverTimestamp()
    });
    // Cadastro aprovado automaticamente: entra direto no hub
    currentUser = cred.user;
    await loadUserData(cred.user);
    // Avisa o admin via Ntfy (informativo, não precisa aprovar)
    // O tópico do ntfy é público: não enviar nome nem e-mail.
    sendPushNotification(
      "🏥 Novo cadastro no Fisio+",
      `Novo ${tipo === "estudante" ? "estudante" : "profissional"} cadastrado. Veja no painel.`
    ).catch(() => {});
  } catch (e) {
    const msgs = {
      "auth/email-already-in-use": "Este e-mail já está cadastrado.",
      "auth/invalid-email": "E-mail inválido."
    };
    showError("register-error", msgs[e.code] || "Erro ao cadastrar.");
  }
};

// ─── LOGOUT ───────────────────────────────────────────────────────────────
window.doLogout = async () => {
  window.FPSessao?.clear();
  try { localStorage.removeItem("fp_perfil_publico_v1"); } catch (_) {}
  await signOut(auth);
  selectedForPlan = [];
  favorites.clear();
  // Apaga do aparelho a cópia offline do banco (pacientes, planos…), para
  // ninguém ver esses dados num aparelho compartilhado depois de sair.
  try {
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch (e) { console.warn("Não foi possível limpar o cache offline:", e); }
  window.location.replace("/");
};

// ─── NAVIGATION ──────────────────────────────────────────────────────────
window.navigateTo = (page) => {
  currentPage = page;
  document.querySelectorAll("[id^='page-']").forEach(p => p.classList.add("hidden"));
  show(`page-${page}`);
  // Sidebar (desktop)
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  el(`nav-${page}`)?.classList.add("active");
  // Bottom nav (mobile)
  document.querySelectorAll(".bottom-nav-item").forEach(n => n.classList.remove("active"));
  el(`bnav-${page}`)?.classList.add("active");
  // Admin bottom nav
  el(`bnav-admin-dashboard`)?.classList.remove("active");
  el(`bnav-admin-manage`)?.classList.remove("active");
  el(`bnav-admin-plans`)?.classList.remove("active");
  el(`bnav-admin-users`)?.classList.remove("active");
  el(`bnav-admin-suggestions`)?.classList.remove("active");
  if (page === "dashboard") el("bnav-admin-dashboard")?.classList.add("active");
  else if (page === "manage-exercises") el("bnav-admin-manage")?.classList.add("active");
  else if (page === "plans") el("bnav-admin-plans")?.classList.add("active");
  else if (page === "users") el("bnav-admin-users")?.classList.add("active");
  else if (page === "suggestions") el("bnav-admin-suggestions")?.classList.add("active");
  if (page === "dashboard") loadDashboard();
  else if (page === "exercises") loadExercisesPage();
  else if (page === "favorites") loadFavoritesPage();
  else if (page === "plans") loadPlansPage();
  else if (page === "manage-exercises") loadManageExercises();
  else if (page === "users") loadUsers();
  else if (page === "suggestions") loadSuggestions();
};

// ─── DASHBOARD ───────────────────────────────────────────────────────────
async function loadDashboard() {
  try {
    const count = async (q) => (await getCountFromServer(q)).data().count;
    el("stat-exercises").textContent = allExercises.length || await count(collection(db, "exercises"));
    // Planos e favoritos — visíveis tanto pra admin quanto profissional
    el("stat-plans").textContent = await count(query(collection(db, "plans"), where("createdBy", "==", currentUser.uid)));
    el("stat-favorites").textContent = favorites.size;
  } catch (e) { console.error(e); }
}

// ─── NTFY PUSH NOTIFICATION ──────────────────────────────────────────────
async function sendPushNotification(title, message) {
  try {
    const fullMessage = `${title}: ${message}`;
    // Usar beacon API — não tem bloqueio de CORS
    const blob = new Blob([fullMessage], { type: "text/plain" });
    navigator.sendBeacon(`https://ntfy.sh/fisioplus-ortoflix`, blob);
  } catch (e) { console.error("Erro ao enviar notificação:", e); }
}

// ─── BADGE / NOTIFICAÇÕES ────────────────────────────────────────────────
async function checkPendingBadge() {
  if (currentUserData.role !== "admin") return;
  try {
    const count = (await getCountFromServer(query(collection(db, "users"), where("status", "==", "pending")))).data().count;
    // Badge no ícone do PWA
    if ("setAppBadge" in navigator) {
      if (count > 0) navigator.setAppBadge(count);
      else navigator.clearAppBadge();
    }
    // Badge bottom nav
    const badgeNav = el("badge-pending");
    if (badgeNav) {
      badgeNav.textContent = count;
      if (count > 0) {
        badgeNav.classList.remove("hidden");
        badgeNav.style.display = "flex";
      } else {
        badgeNav.classList.add("hidden");
      }
    }
    // Badge dashboard usuários
    const badgeDash = el("badge-pending-dash");
    if (badgeDash) {
      badgeDash.textContent = count;
      if (count > 0) {
        badgeDash.classList.remove("hidden");
        badgeDash.style.display = "inline-flex";
      } else {
        badgeDash.classList.add("hidden");
      }
    }

    // Card de cadastros pendentes no dashboard
    el("stat-pending").textContent = count;
    const badgePendingIcon = el("badge-pending-icon");
    if (badgePendingIcon) {
      badgePendingIcon.textContent = count;
      if (count > 0) {
        badgePendingIcon.classList.remove("hidden");
      } else {
        badgePendingIcon.classList.add("hidden");
      }
    }

    // Badge sugestões pendentes
    const sugCount = (await getCountFromServer(query(collection(db, "suggestions"), where("status", "==", "pending")))).data().count;
    el("stat-suggestions").textContent = sugCount;
    const badgeSug = el("badge-suggestions-icon");
    if (badgeSug) {
      badgeSug.textContent = sugCount;
      if (sugCount > 0) {
        badgeSug.classList.remove("hidden");
        badgeSug.style.display = "flex";
      } else {
        badgeSug.classList.add("hidden");
      }
    }
  } catch (e) { console.error(e); }
}

// ─── LOAD EXERCISES ───────────────────────────────────────────────────────
// A biblioteca (com as fotos) é pesada. Ela fica guardada no aparelho (cache
// do Firestore) e só é baixada de novo quando muda: o admin, ao salvar ou
// excluir um exercício, troca config/exercicios.versao. Ao abrir, o app mostra
// a cópia do aparelho na hora e confere a versão em segundo plano.
let exercisesLoadedAt = 0;
const EXERCISES_TTL = 10 * 60 * 1000; // 10 min
const EX_LOCAL = "fp_ex_cache_v1";     // { versao, total }
const exQuery = () => query(collection(db, "exercises"), orderBy("name"));
const exLocal = () => { try { return JSON.parse(localStorage.getItem(EX_LOCAL) || "null"); } catch (_) { return null; } };
async function versaoExercicios() {
  const d = await getDocFromServer(doc(db, "config", "exercicios"));
  return d.exists() ? String(d.data().versao ?? "0") : "0";
}
async function baixarExercicios() {
  const [snap, versao] = await Promise.all([getDocs(exQuery()), versaoExercicios().catch(() => null)]);
  allExercises = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  exercisesLoadedAt = Date.now();
  if (versao != null && !snap.metadata.fromCache) {
    try { localStorage.setItem(EX_LOCAL, JSON.stringify({ versao, total: allExercises.length })); } catch (_) {}
  }
  return allExercises;
}
let _conferindo = null;
function conferirVersaoExercicios() {
  if (_conferindo) return _conferindo;
  return _conferindo = (async () => {
    try {
      const versao = await versaoExercicios();
      if (versao === exLocal()?.versao) return;
      await baixarExercicios();
      // A biblioteca mudou: atualiza a tela que estiver aberta
      if (currentPage === "exercises") { buildTagFilters(); filterExercises(); }
      else if (currentPage === "favorites") loadFavoritesPage();
    } catch (e) { /* sem rede: segue com a cópia do aparelho */ }
    finally { _conferindo = null; }
  })();
}
async function loadExercisesFromDB(force = false) {
  if (!force && allExercises.length && Date.now() - exercisesLoadedAt < EXERCISES_TTL) {
    return allExercises;
  }
  const local = exLocal();
  if (!force && local) {
    try {
      const snap = await getDocsFromCache(exQuery());
      if (snap.size === local.total && snap.size) {
        allExercises = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        exercisesLoadedAt = Date.now();
        conferirVersaoExercicios();
        return allExercises;
      }
    } catch (_) { /* sem cópia no aparelho: baixa */ }
  }
  return baixarExercicios();
}
// Admin: avisa todos os aparelhos que a biblioteca mudou.
async function marcarExerciciosMudaram() {
  try { await setDoc(doc(db, "config", "exercicios"), { versao: Date.now() }, { merge: true }); }
  catch (e) { console.warn("versão da biblioteca não atualizada:", e); }
}

async function loadFavorites() {
  try {
    const favDoc = await getDoc(doc(db, "favorites", currentUser.uid));
    if (favDoc.exists()) favorites = new Set(favDoc.data().exerciseIds || []);
  } catch (e) { console.error(e); }
}

async function saveFavorites() {
  await setDoc(doc(db, "favorites", currentUser.uid), {
    exerciseIds: [...favorites], userId: currentUser.uid
  });
}

// ─── EXERCISES PAGE ──────────────────────────────────────────────────────
async function loadExercisesPage() {
  el("plan-count").textContent = selectedForPlan.length;
  el("exercises-grid").innerHTML = `<div class="loading-center"><div class="spinner"></div><span class="text-muted">Carregando...</span></div>`;
  await loadExercisesFromDB();
  buildTagFilters();
  renderExercisesGrid(allExercises);
}

function buildTagFilters() {
  const allTags = new Set();
  allExercises.forEach(ex => (ex.tags || []).forEach(t => allTags.add(t)));
  const wrap = el("tag-filters");
  wrap.innerHTML = `<span class="filter-tag active" data-tag="all" onclick="selectTag(this,'all')">Todos</span>`;
  [...allTags].sort().forEach(tag => {
    const span = document.createElement("span");
    span.className = "filter-tag";
    span.dataset.tag = tag;
    span.textContent = tag;
    span.onclick = () => selectTag(span, tag);
    wrap.appendChild(span);
  });
}

window.selectTag = (el_tag, tag) => {
  document.querySelectorAll(".filter-tag").forEach(t => t.classList.remove("active"));
  el_tag.classList.add("active");
  filterExercises();
};

window.filterExercises = () => {
  const search = el("search-input").value.toLowerCase();
  const activeTag = document.querySelector(".filter-tag.active")?.dataset.tag || "all";
  const filtered = allExercises.filter(ex => {
    const matchSearch = !search ||
      ex.name.toLowerCase().includes(search) ||
      (ex.description || "").toLowerCase().includes(search) ||
      (ex.tags || []).some(t => t.toLowerCase().includes(search));
    const matchTag = activeTag === "all" || (ex.tags || []).includes(activeTag);
    return matchSearch && matchTag;
  });
  renderExercisesGrid(filtered);
};

function renderExercisesGrid(exercises) {
  const grid = el("exercises-grid");
  if (!exercises.length) {
    grid.innerHTML = `<div class="loading-center" style="grid-column:1/-1;"><p class="text-muted">Nenhum exercício encontrado.</p></div>`;
    return;
  }
  grid.innerHTML = exercises.map(ex => renderExerciseCard(ex)).join("");
  observarFotos(grid);
}

// As fotos vêm embutidas no exercício (texto base64 grande). Em vez de colocar
// tudo no HTML de uma vez, cada foto só entra quando o cartão chega perto da tela.
const _exPorId = (id) => allExercises.find(e => sid(e.id) === id);
let _fotoObs = null;
function observarFotos(container) {
  const imgs = container.querySelectorAll("img[data-foto]");
  const porFoto = (img) => { const ex = _exPorId(img.dataset.foto); const s = ex && safeImg(ex.imageData); if (s) img.src = ex.imageData; img.removeAttribute("data-foto"); };
  if (!("IntersectionObserver" in window)) { imgs.forEach(porFoto); return; }
  if (!_fotoObs) _fotoObs = new IntersectionObserver((entradas) => {
    entradas.forEach((en) => { if (en.isIntersecting) { _fotoObs.unobserve(en.target); porFoto(en.target); } });
  }, { rootMargin: "400px 0px" });
  imgs.forEach((img) => _fotoObs.observe(img));
}

function renderExerciseCard(ex) {
  const isFav = favorites.has(ex.id);
  const isSelected = selectedForPlan.find(s => s.id === ex.id);
  const id = sid(ex.id);
  const imgContent = safeImg(ex.imageData)
    ? `<img data-foto="${id}" alt="${esc(ex.name)}" decoding="async" />`
    : `<span>🏋️</span>`;
  return `
    <div class="exercise-card ${isSelected ? 'selected' : ''}" id="excard-${id}">
      <div class="exercise-img" onclick="openDetailModal('${id}')">${imgContent}</div>
      <button class="fav-btn" onclick="toggleFavorite(event,'${id}')" title="${isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}">
        ${isFav ? "⭐" : "☆"}
      </button>
      ${isSelected ? `<div class="select-check">✅</div>` : ""}
      <div class="exercise-body" onclick="openDetailModal('${id}')">
        <div class="exercise-name">${esc(ex.name)}</div>
        <div class="exercise-desc">${esc(ex.description)}</div>
        <div class="tags-wrap">${(ex.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>
      </div>
      <div class="exercise-actions">
        <button class="btn btn-secondary btn-sm w-full" onclick="togglePlanSelect(event,'${id}')">
          ${isSelected ? "✅ Selecionado" : "➕ Adicionar ao Plano"}
        </button>
      </div>
    </div>`;
}

// ─── FAVORITES PAGE ──────────────────────────────────────────────────────
async function loadFavoritesPage() {
  el("favorites-grid").innerHTML = `<div class="loading-center"><div class="spinner"></div></div>`;
  await loadExercisesFromDB();
  const favExercises = allExercises.filter(ex => favorites.has(ex.id));
  const grid = el("favorites-grid");
  if (!favExercises.length) {
    grid.innerHTML = `<div class="loading-center" style="grid-column:1/-1;"><p class="text-muted">Você ainda não tem favoritos.<br>Explore os exercícios e marque com ⭐</p></div>`;
    return;
  }
  grid.innerHTML = favExercises.map(ex => renderExerciseCard(ex)).join("");
  observarFotos(grid);
}

// ─── TOGGLE FAVORITE ─────────────────────────────────────────────────────
window.toggleFavorite = async (e, exId) => {
  e.stopPropagation();
  if (favorites.has(exId)) favorites.delete(exId);
  else favorites.add(exId);
  await saveFavorites();
  if (currentPage === "exercises") filterExercises();
  else if (currentPage === "favorites") loadFavoritesPage();
};

// ─── PLAN SELECTION ───────────────────────────────────────────────────────
window.togglePlanSelect = (e, exId) => {
  e.stopPropagation();
  const ex = allExercises.find(x => x.id === exId);
  if (!ex) return;
  const idx = selectedForPlan.findIndex(x => x.id === exId);
  if (idx >= 0) selectedForPlan.splice(idx, 1);
  else selectedForPlan.push({ ...ex, customSets: ex.sets || "", customFrequency: ex.frequency || "" });
  el("plan-count").textContent = selectedForPlan.length;
  filterExercises();
  if (el("plan-panel").classList.contains("open")) renderPlanPanel();
};

// ─── PLAN PANEL ───────────────────────────────────────────────────────────
window.openPlanPanel = () => {
  el("plan-panel").classList.add("open");
  el("main").classList.add("plan-open");
  hide("plan-link-result");
  renderPlanPanel();
  renderPlanPatientLink();
};
window.closePlanPanel = () => {
  el("plan-panel").classList.remove("open");
  el("main").classList.remove("plan-open");
  // Se estava editando e fechou sem salvar, descarta a edição. Assim o
  // próximo plano montado gera um link NOVO e não sobrescreve o antigo.
  if (editingPlanId) exitPlanEditMode();
};

function planActionButton() {
  return el("plan-panel").querySelector("button.btn-primary");
}

function exitPlanEditMode() {
  editingPlanId = null;
  selectedForPlan = [];
  el("plan-patient-name").value = "";
  setPlanPatient(null);
  el("plan-patient-phone").value = "";
  el("plan-count").textContent = 0;
  planActionButton().textContent = "🔗 Gerar Link para Paciente";
  if (currentPage === "exercises" && allExercises.length) filterExercises();
}

function renderPlanPanel() {
  const list = el("plan-exercises-list");
  if (!selectedForPlan.length) {
    list.innerHTML = `<p class="text-muted" style="font-size:13px;text-align:center;padding:20px 0;">Selecione exercícios na biblioteca.</p>`;
    return;
  }
  list.innerHTML = selectedForPlan.map((ex, i) => `
    <div style="background:var(--surface2);border-radius:8px;margin-bottom:10px;overflow:hidden;">
      <div style="display:flex;align-items:center;gap:10px;padding:10px;">
        <div style="width:28px;height:28px;background:var(--accent-soft);color:var(--accent);border-radius:6px;display:flex;align-items:center;justify-content:center;font-family:'Syne',sans-serif;font-weight:700;font-size:12px;flex-shrink:0;">${i + 1}</div>
        <div style="flex:1;font-size:13px;font-weight:500;line-height:1.3;">${esc(ex.name)}</div>
        <button onclick="removePlanItem('${sid(ex.id)}')" style="background:none;border:none;cursor:pointer;color:var(--text-muted);font-size:14px;flex-shrink:0;">✕</button>
      </div>
      <div style="padding:0 10px 10px;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <div>
          <div style="font-size:10px;font-weight:700;color:var(--accent);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">Séries/Rep</div>
          <input
            type="text"
            value="${esc(ex.customSets)}"
            oninput="updatePlanExField('${sid(ex.id)}','customSets',this.value)"
            style="width:100%;padding:6px 8px;background:var(--surface);border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:11px;outline:none;"
            placeholder="${esc(ex.sets || 'Ex: 3x15')}"
          />
        </div>
        <div>
          <div style="font-size:10px;font-weight:700;color:var(--accent);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">Frequência</div>
          <input
            type="text"
            value="${esc(ex.customFrequency)}"
            oninput="updatePlanExField('${sid(ex.id)}','customFrequency',this.value)"
            style="width:100%;padding:6px 8px;background:var(--surface);border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:11px;outline:none;"
            placeholder="${esc(ex.frequency || 'Ex: 2x ao dia')}"
          />
        </div>
      </div>
    </div>
  `).join("");
}

window.updatePlanExField = (exId, field, value) => {
  const item = selectedForPlan.find(x => x.id === exId);
  if (item) item[field] = value;
};

window.removePlanItem = (exId) => {
  selectedForPlan = selectedForPlan.filter(x => x.id !== exId);
  el("plan-count").textContent = selectedForPlan.length;
  renderPlanPanel();
  filterExercises();
};

// ─── GENERATE PLAN LINK ───────────────────────────────────────────────────
window.generatePlanLink = async () => {
  const patientName = el("plan-patient-name").value.trim();
  if (!selectedForPlan.length) { alert("Selecione ao menos um exercício."); return; }
  if (!patientName) { alert("Informe o nome do paciente."); return; }
  const m = await pacientesMod();
  const phone = el("plan-patient-phone").value.trim();
  if (!m.telefoneOk(phone)) { alert("WhatsApp inválido. Use o DDD, por exemplo (79) 99999-9999."); return; }
  if (editingPlanId) return savePlanEdits(patientName);
  try {
    const planRef = await addDoc(collection(db, "plans"), {
      patientName,
      ...(planPatient ? { patientId: planPatient.id } : {}),
      exercises: selectedForPlan.map(ex => ({
        id: ex.id,
        customSets: ex.customSets || ex.sets || "",
        customFrequency: ex.customFrequency || ex.frequency || ""
      })),
      // manter retrocompatibilidade
      exerciseIds: selectedForPlan.map(ex => ex.id),
      createdBy: currentUser.uid,
      createdByName: currentUserData.profile?.displayName || currentUserData.name,
      createdAt: serverTimestamp()
    });
    const link = `${window.location.origin}${window.location.pathname}?plan=${planRef.id}`;
    el("plan-link-input").value = link;
    const ct = await salvarTelefoneDoPlano(planRef.id, phone);
    const texto = FPPerfil.planMessage(patientName, link, myDisplayName());
    el("plan-whats-btn").href = m.whatsUrl(phone, texto);
    const eb = el("plan-email-btn");
    eb.classList.toggle("hidden", !ct?.email);
    if (ct?.email) eb.href = m.emailUrl(ct.email, "Seu plano de exercícios", texto);
    show("plan-link-result");
  } catch (e) { alert("Erro ao gerar link: " + e.message); }
};

async function savePlanEdits(patientName) {
  const planId = editingPlanId;
  try {
    await salvarTelefoneDoPlano(planId, el("plan-patient-phone").value.trim());
    await updateDoc(doc(db, "plans", planId), {
      patientName,
      patientId: planPatient ? planPatient.id : null,
      exercises: selectedForPlan.map(ex => ({
        id: ex.id,
        customSets: ex.customSets || ex.sets || "",
        customFrequency: ex.customFrequency || ex.frequency || ""
      })),
      exerciseIds: selectedForPlan.map(ex => ex.id)
    });
    closePlanPanel(); // sai do modo edição e limpa a seleção
    alert("Plano atualizado com sucesso! O link enviado ao paciente continua o mesmo.");
    navigateTo("plans");
  } catch (e) { alert("Erro ao salvar: " + e.message); }
}

// Telefone do plano: vai para o contato do paciente do cadastro (se o plano
// estiver ligado a um) ou para o contato do próprio plano (uso rápido).
// Nunca para o documento do plano, que abre pelo link sem login.
async function salvarTelefoneDoPlano(planId, phone) {
  try {
    const c = (await pacientesApi()).contatos;
    const m = await pacientesMod();
    if (planPatient) {
      const atual = (await c.doPaciente(planPatient.id)) || {};
      if (m.telefoneLimpo(atual.phone) !== m.telefoneLimpo(phone)) await c.salvarDoPaciente(planPatient.id, { phone, email: atual.email || "" });
      return (await c.doPaciente(planPatient.id)) || null;
    }
    const atual = (await c.doPlano(planId, null)) || {};
    if (m.telefoneLimpo(atual.phone) !== m.telefoneLimpo(phone)) await c.salvarDoPlano(planId, { phone, email: "" });
    return phone ? { phone } : null;
  } catch (e) {
    console.error(e);
    if (phone) alert("O plano foi salvo, mas o WhatsApp do paciente não. Verifique a internet e tente de novo.");
    return phone ? { phone } : null;
  }
}
// Preenche o WhatsApp do painel do plano com o que já está guardado.
async function preencherTelefoneDoPlano(planId, pid) {
  const campo = el("plan-patient-phone");
  try {
    const m = await pacientesMod();
    const ct = await (await pacientesApi()).contatos.doPlano(planId, pid);
    if (ct?.phone && !campo.value.trim()) campo.value = m.telefoneLabel(ct.phone);
  } catch (e) { console.warn(e); }
}

window.copyPlanLink = () => {
  el("plan-link-input").select();
  navigator.clipboard.writeText(el("plan-link-input").value);
  el("plan-link-input").blur();
  alert("Link copiado!");
};

// ─── EXPORTAR MEUS DADOS (LGPD: acesso e portabilidade) ───────────────────
function csvCell(v) {
  let t = String(v ?? "");
  if (/^[=+\-@]/.test(t)) t = "'" + t; // evita fórmulas ao abrir no Excel
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
function toCsv(header, rows) {
  // ";" e BOM: o Excel em português abre com acentos e colunas certas.
  return "\ufeff" + [header, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n");
}
function downloadFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const isoDate = (ts) => { const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null; return d && !isNaN(d) ? d.toLocaleDateString("pt-BR") : ""; };

window.exportMyData = async (tipo) => {
  const msg = el("pf-export-msg");
  msg.textContent = "Preparando…";
  try {
    if (!currentUser) await authReady;
    const uid = currentUser.uid;
    const hoje = new Date().toISOString().slice(0, 10);
    const [pacientes, planosSnap] = await Promise.all([
      (await pacientesApi()).listar(true),
      getDocs(query(collection(db, "plans"), where("createdBy", "==", uid), orderBy("createdAt", "desc")))
    ]);
    const planos = planosSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const nomePac = Object.fromEntries(pacientes.map((p) => [p.id, p.name]));
    const contatos = (await pacientesApi()).contatos;
    await contatos.todos(true);
    const ctPac = (id) => contatos.jaCarregado(id, null) || {};
    if (!allExercises.length) await loadExercisesFromDB();
    const nomeEx = Object.fromEntries(allExercises.map((e) => [e.id, e.name]));
    const itens = (p) => (p.exercises && p.exercises.length ? p.exercises : (p.exerciseIds || []).map((id) => ({ id })));

    if (tipo === "pacientes") {
      const rows = pacientes.map((p) => [
        p.name, p.age || "", p.gender === "M" ? "Masculino" : p.gender === "F" ? "Feminino" : "", p.condition || "",
        ctPac(p.id).phone || "", ctPac(p.id).email || "",
        p.archived ? "Arquivado" : "Ativo", isoDate(p.createdAt),
        planos.filter((x) => x.patientId === p.id).length,
        (p.evals || []).map((e) => `${e.date || ""} ${e.q || ""}: ${e.score || ""}`.trim()).join(" | ")
      ]);
      downloadFile(`fisioplus-pacientes-${hoje}.csv`, toCsv(["Nome", "Idade", "Sexo", "Condição", "Telefone", "E-mail", "Situação", "Cadastrado em", "Planos vinculados", "Questionários (data, nome: escore)"], rows), "text/csv;charset=utf-8");
      msg.textContent = `${pacientes.length} paciente(s) exportado(s).`;
    } else if (tipo === "planos") {
      const rows = planos.map((p) => [
        p.patientName || "", p.patientId ? (nomePac[p.patientId] || "") : "", isoDate(p.createdAt), itens(p).length,
        itens(p).map((e) => [nomeEx[e.id] || "(exercício removido)", e.customSets, e.customFrequency].filter(Boolean).join(" — ")).join(" | "),
        planLink(p.id)
      ]);
      downloadFile(`fisioplus-planos-${hoje}.csv`, toCsv(["Paciente (nome no plano)", "Paciente do cadastro", "Criado em", "Nº de exercícios", "Exercícios (séries — frequência)", "Link"], rows), "text/csv;charset=utf-8");
      msg.textContent = `${planos.length} plano(s) exportado(s).`;
    } else {
      const limpo = (o) => JSON.parse(JSON.stringify(o, (k, v) => (v && typeof v.toDate === "function" ? v.toDate().toISOString() : v)));
      // Avaliações dos módulos (Testes Funcionais etc.); vazio se a regra ainda não foi publicada
      let avaliacoes = [];
      try {
        const sa = await getDocs(query(collection(db, "assessments"), where("profId", "==", uid)));
        avaliacoes = sa.docs.map((d) => ({ id: d.id, ...d.data(), pacienteNome: nomePac[d.data().patientId] || null }));
      } catch (e) { console.warn("avaliações:", e.code || e); }
      const dados = {
        exportadoEm: new Date().toISOString(),
        conta: limpo({ name: currentUserData?.name, email: currentUser.email, tipo: currentUserData?.tipo, crefito: currentUserData?.crefito, profile: currentUserData?.profile || null }),
        pacientes: limpo(pacientes.map((p) => ({ ...p, telefone: ctPac(p.id).phone || "", email: ctPac(p.id).email || "" }))),
        planos: limpo(planos.map((p) => ({ ...p, link: planLink(p.id), exerciciosNomes: itens(p).map((e) => nomeEx[e.id] || null),
          ...(!p.patientId && contatos.jaCarregado(null, p.id)?.phone ? { telefone: contatos.jaCarregado(null, p.id).phone } : {}) }))),
        avaliacoes: limpo(avaliacoes)
      };
      downloadFile(`fisioplus-copia-${hoje}.json`, JSON.stringify(dados, null, 2), "application/json");
      msg.textContent = `Cópia completa: ${pacientes.length} paciente(s), ${planos.length} plano(s)${avaliacoes.length ? ` e ${avaliacoes.length} avaliação(ões)` : ""}.`;
    }
  } catch (e) {
    console.error(e);
    msg.textContent = "Não foi possível exportar. Verifique a internet e tente de novo.";
  }
};

// ─── PACIENTES (cadastro único, o mesmo do MQ e dos módulos) ──────────────
let _pacMod = null;
async function pacientesMod() {
  if (!_pacMod) _pacMod = await import("/fp-pacientes.js");
  return _pacMod;
}
async function pacientesApi() {
  if (!currentUser) await authReady;
  return (await pacientesMod()).pacientesApi(db, currentUser.uid);
}
async function abrirPacientes(opts) {
  const [m, api] = await Promise.all([pacientesMod(), pacientesApi()]);
  return m.abrirPainel({ api, ...opts });
}

window.openPatients = () => abrirPacientes({ modo: "gerenciar" })
  .catch((e) => { console.error(e); alert("Não foi possível abrir os pacientes. Verifique a internet."); });

function setPlanPatient(p) {
  planPatient = p ? { id: p.id, name: p.name } : null;
  renderPlanPatientLink();
}
function renderPlanPatientLink() {
  const box = el("plan-patient-link");
  if (!box) return;
  box.innerHTML = planPatient
    ? `<div style="display:flex;align-items:center;gap:8px;background:var(--accent-soft);border:1px solid rgba(249,115,22,0.3);border-radius:8px;padding:6px 10px;font-size:12px;">
         <span style="flex:1;">👤 Ligado ao cadastro: <strong>${esc(planPatient.name)}</strong></span>
         <button onclick="clearPlanPatient()" title="Desligar do cadastro" style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:13px;">✕</button></div>`
    : `<button class="btn btn-secondary btn-sm" onclick="choosePlanPatient()" style="font-size:12px;">👥 Escolher do cadastro de pacientes</button>
       <span style="font-size:11px;color:var(--text-muted);margin-left:4px;">ou só digite o nome</span>`;
}
window.clearPlanPatient = () => setPlanPatient(null);
window.choosePlanPatient = () => abrirPacientes({
  modo: "escolher",
  onEscolher: (p) => { setPlanPatient(p); el("plan-patient-name").value = p.name; el("plan-patient-phone").value = ""; preencherTelefoneDoPlano(null, p.id); }
}).catch((e) => { console.error(e); alert("Não foi possível abrir os pacientes. Verifique a internet."); });

// Planos antigos (feitos só com o nome): liga a um paciente do cadastro.
window.linkPlanToPatient = (planId) => abrirPacientes({
  modo: "escolher",
  titulo: "Vincular plano a um paciente",
  onEscolher: async (p) => {
    try {
      await updateDoc(doc(db, "plans", planId), { patientId: p.id });
      loadPlansPage();
    } catch (e) { alert("Erro ao vincular: " + e.message); }
  }
}).catch((e) => { console.error(e); alert("Não foi possível abrir os pacientes. Verifique a internet."); });

// Link "Novo plano para Fulano" (vem da linha do tempo): /?novoPlano=<id do paciente>
const _novoPlanoPara = new URLSearchParams(window.location.search).get("novoPlano");
if (_novoPlanoPara && !_patientPlanId) {
  history.replaceState(null, "", window.location.pathname);
  userReady.then(async () => {
    if (!currentUserData || currentUserData.status === "pending" || currentUserData.status === "rejected") return;
    await enterApp();
    navigateTo("exercises");
    try {
      const p = await (await pacientesApi()).obter(_novoPlanoPara);
      if (p) { setPlanPatient(p); el("plan-patient-name").value = p.name; preencherTelefoneDoPlano(null, p.id); }
    } catch (e) { console.error(e); }
    openPlanPanel();
  });
}

// Pacientes do MQ antigo (outro banco) → cadastro único do Fisio+. Uma vez
// por aparelho, em segundo plano, sem atrasar a abertura.
if (!_patientPlanId) userReady.then(() => setTimeout(() => {
  const d = currentUserData;
  if (!currentUser || !d || (d.status !== "approved" && d.role !== "admin")) return;
  import("/fp-migrar-mq.js").then((m) => m.migrarMQ(db, currentUser.uid)).catch((e) => console.warn(e));
}, 1500));

// ─── PLANS PAGE ───────────────────────────────────────────────────────────
async function loadPlansPage() {
  const tbody = el("plans-table-body");
  tbody.innerHTML = `<tr><td colspan="5" class="text-center"><div class="spinner" style="margin:20px auto;"></div></td></tr>`;
  try {
    const [snap] = await Promise.all([
      getDocs(query(
        collection(db, "plans"),
        where("createdBy", "==", currentUser.uid),
        orderBy("createdAt", "desc")
      )),
      pacientesApi().then(async (api) => { await api.contatos.todos(true); _contatosLista = api.contatos; }).catch((e) => console.warn(e))
    ]);
    if (snap.empty) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding:32px;">Nenhum plano criado ainda.</td></tr>`;
      return;
    }
    plansCache = {};
    snap.docs.forEach((d) => { plansCache[d.id] = d.data(); });
    tbody.innerHTML = snap.docs.map(d => {
      const p = d.data();
      const count = (p.exercises || p.exerciseIds || []).length;
      const id = sid(d.id);
      return `
        <tr>
          <td><strong>${esc(p.patientName)}</strong><div style="margin-top:4px;">${p.patientId
            ? `<a href="/pacientes/app.html#${encodeURIComponent(p.patientId)}" style="font-size:11px;color:var(--accent);text-decoration:none;">👤 Linha do tempo</a>`
            : `<button onclick="linkPlanToPatient('${id}')" title="Vincular a um paciente do cadastro" style="background:none;border:none;padding:0;cursor:pointer;font-size:11px;color:var(--text-muted);text-decoration:underline;text-underline-offset:2px;white-space:nowrap;">🔗 Vincular paciente</button>`}</div></td>
          <td>${count} exercício(s)</td>
          <td>${formatDate(p.createdAt)}</td>
          <td><div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-secondary btn-sm" onclick="copyLink('${id}')" title="Copiar link">📋 Copiar</button>
            <button class="btn btn-secondary btn-sm" onclick="sendPlanWhatsApp('${id}')" title="${contatoDoPlanoNaLista(d.id)?.phone ? "Enviar no WhatsApp do paciente" : "Enviar pelo WhatsApp"}" style="color:#3fb950;">🟢 WhatsApp</button>
            ${contatoDoPlanoNaLista(d.id)?.email ? `<button class="btn btn-secondary btn-sm" onclick="sendPlanEmail('${id}')" title="Enviar por e-mail">✉️ E-mail</button>` : ""}
            <button class="btn btn-secondary btn-sm" onclick="printPlan('${id}')" title="Imprimir ou salvar em PDF">🖨️ PDF</button>
          </div></td>
          <td>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-secondary btn-sm" onclick="editPlan('${id}')">✏️</button>
              <button class="btn btn-danger btn-sm" onclick="deletePlan('${id}')">🗑</button>
            </div>
          </td>
        </tr>`;
    }).join("");
  } catch (e) { tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted">Erro ao carregar.</td></tr>`; }
}

// ─── EDIT PLAN ────────────────────────────────────────────────────────────
window.editPlan = async (planId) => {
  if (!allExercises.length) await loadExercisesFromDB();
  const planDoc = await getDoc(doc(db, "plans", planId));
  if (!planDoc.exists()) return;
  const plan = planDoc.data();

  el("plan-patient-name").value = plan.patientName || "";
  setPlanPatient(plan.patientId ? { id: plan.patientId, name: plan.patientName || "" } : null);
  el("plan-patient-phone").value = "";
  preencherTelefoneDoPlano(planId, plan.patientId);
  if (plan.patientId) pacientesApi().then((api) => api.obter(plan.patientId)).then((pac) => {
    if (pac && planPatient?.id === pac.id) setPlanPatient({ id: pac.id, name: pac.name });
  }).catch(() => {});

  // Suporte a formato novo (exercises[]) e antigo (exerciseIds[])
  if (plan.exercises && plan.exercises.length) {
    selectedForPlan = plan.exercises.map(pe => {
      const ex = allExercises.find(x => x.id === pe.id);
      return ex ? { ...ex, customSets: pe.customSets || ex.sets || "", customFrequency: pe.customFrequency || ex.frequency || "" } : null;
    }).filter(Boolean);
  } else {
    selectedForPlan = (plan.exerciseIds || []).map(id => {
      const ex = allExercises.find(x => x.id === id);
      return ex ? { ...ex, customSets: ex.sets || "", customFrequency: ex.frequency || "" } : null;
    }).filter(Boolean);
  }

  editingPlanId = planId;
  el("plan-count").textContent = selectedForPlan.length;
  el("plan-panel").classList.add("open");
  el("main").classList.add("plan-open");
  hide("plan-link-result");
  renderPlanPanel();
  planActionButton().textContent = "💾 Salvar Alterações";
  navigateTo("exercises");
};

// ─── ENVIAR PELO WHATSAPP / IMPRIMIR ──────────────────────────────────────
function planLink(planId) {
  return `${window.location.origin}/?plan=${sid(planId)}`;
}
function myDisplayName() {
  return currentUserData?.profile?.displayName || currentUserData?.name || "";
}
function planWhatsUrl(planId, patientName) {
  return FPPerfil.shareWhatsUrl(FPPerfil.planMessage(patientName, planLink(planId), myDisplayName()));
}
// Contatos já carregados junto com a lista (o WhatsApp abre no mesmo toque).
let _contatosLista = null;
function contatoDoPlanoNaLista(planId) {
  const p = plansCache[planId];
  return _contatosLista?.jaCarregado(p?.patientId, planId) || null;
}
window.sendPlanWhatsApp = (planId) => {
  const nome = plansCache[planId]?.patientName || "";
  const ct = contatoDoPlanoNaLista(planId);
  const texto = FPPerfil.planMessage(nome, planLink(planId), myDisplayName());
  const url = ct?.phone && _pacMod ? _pacMod.whatsUrl(ct.phone, texto) : planWhatsUrl(planId, nome);
  window.open(url, "_blank", "noopener");
};
window.sendPlanEmail = (planId) => {
  const ct = contatoDoPlanoNaLista(planId);
  if (!ct?.email || !_pacMod) return;
  const texto = FPPerfil.planMessage(plansCache[planId]?.patientName || "", planLink(planId), myDisplayName());
  window.location.href = _pacMod.emailUrl(ct.email, "Seu plano de exercícios", texto);
};
window.printPlan = (planId) => {
  window.open(`${planLink(planId)}&imprimir=1`, "_blank", "noopener");
};

window.copyLink = (planId) => {
  const link = `${window.location.origin}${window.location.pathname}?plan=${sid(planId)}`;
  navigator.clipboard.writeText(link);
  alert("Link copiado!");
};
window.deletePlan = async (id) => {
  if (!confirm("Excluir este plano?")) return;
  await deleteDoc(doc(db, "plans", id));
  try { await (await pacientesApi()).contatos.excluirDoPlano(id); } catch (e) { console.warn(e); }
  loadPlansPage();
};

// ─── DETAIL MODAL ────────────────────────────────────────────────────────
window.openDetailModal = (exId) => {
  const ex = allExercises.find(x => x.id === exId);
  if (!ex) return;
  currentDetailExercise = ex;
  el("detail-modal-title").textContent = ex.name;
  el("detail-desc").textContent = ex.description || "—";
  el("detail-instructions").textContent = ex.instructions || "—";
  el("detail-sets").textContent = ex.sets || "—";
  el("detail-frequency").textContent = ex.frequency || "—";
  const imgWrap = el("detail-img-wrap");
  const img = safeImg(ex.imageData);
  imgWrap.innerHTML = img
    ? `<img src="${img}" style="width:100%;max-height:300px;object-fit:cover;border-radius:var(--radius);" />`
    : "";
  el("detail-tags-wrap").innerHTML = (ex.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join(" ");
  const isSelected = selectedForPlan.find(s => s.id === exId);
  const addBtn = el("detail-add-plan-btn");
  addBtn.textContent = isSelected ? "✅ Já no Plano" : "➕ Adicionar ao Plano";
  addBtn.onclick = () => { togglePlanSelect(new Event("click"), exId); closeDetailModal(); };
  const editBtn = el("detail-edit-btn");
  if (editBtn) {
    editBtn.classList.toggle("hidden", currentUserData.role !== "admin");
    editBtn.onclick = () => { closeDetailModal(); openExerciseModal(exId); };
  }
  show("detail-modal");
};
window.closeDetailModal = () => hide("detail-modal");

// ─── MANAGE EXERCISES (Admin) ─────────────────────────────────────────────
async function loadManageExercises() {
  const tbody = el("manage-exercises-tbody");
  tbody.innerHTML = `<tr><td colspan="4" class="text-center"><div class="spinner" style="margin:20px auto;"></div></td></tr>`;
  await loadExercisesFromDB(true);
  if (!allExercises.length) {
    tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted" style="padding:32px;">Nenhum exercício cadastrado.</td></tr>`;
    return;
  }
  tbody.innerHTML = allExercises.map(ex => `
    <tr>
      <td>${safeImg(ex.imageData)
        ? `<img data-foto="${sid(ex.id)}" alt="" style="width:52px;height:52px;object-fit:cover;border-radius:8px;" />`
        : `<div style="width:52px;height:52px;background:var(--surface2);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:20px;">🏋️</div>`}
      </td>
      <td><strong>${esc(ex.name)}</strong></td>
      <td><div class="tags-wrap">${(ex.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div></td>
      <td>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-secondary btn-sm" onclick="openExerciseModal('${sid(ex.id)}')">✏️ Editar</button>
          <button class="btn btn-danger btn-sm" onclick="deleteExercise('${sid(ex.id)}')">🗑</button>
        </div>
      </td>
    </tr>`).join("");
  observarFotos(tbody);
}

// ─── EXERCISE MODAL ───────────────────────────────────────────────────────
window.openExerciseModal = (exId = null) => {
  editingExerciseId = exId;
  el("exercise-modal-title").textContent = exId ? "Editar Exercício" : "Novo Exercício";
  el("exercise-edit-id").value = exId || "";
  el("ex-delete-btn")?.classList.toggle("hidden", !exId);
  ["ex-name","ex-desc","ex-instructions","ex-sets","ex-frequency","ex-tags","ex-img-data"].forEach(id => el(id).value = "");
  el("ex-img-preview").classList.add("hidden");
  el("upload-placeholder").classList.remove("hidden");
  if (exId) {
    const ex = allExercises.find(x => x.id === exId);
    if (ex) {
      el("ex-name").value = ex.name || "";
      el("ex-desc").value = ex.description || "";
      el("ex-instructions").value = ex.instructions || "";
      el("ex-sets").value = ex.sets || "";
      el("ex-frequency").value = ex.frequency || "";
      el("ex-tags").value = (ex.tags || []).join(", ");
      if (ex.imageData) {
        el("ex-img-data").value = ex.imageData;
        el("ex-img-preview").src = ex.imageData;
        el("ex-img-preview").classList.remove("hidden");
        el("upload-placeholder").classList.add("hidden");
      }
    }
  }
  show("exercise-modal");
};
window.closeExerciseModal = () => hide("exercise-modal");
window.editingExerciseIdAtual = () => editingExerciseId;

// Depois de salvar/excluir: atualiza a lista de onde o admin estiver.
async function recarregarExerciciosAdmin() {
  if (currentPage === "manage-exercises") return loadManageExercises();
  await loadExercisesFromDB(true);
  if (currentPage === "exercises") { buildTagFilters(); filterExercises(); }
  else if (currentPage === "favorites") loadFavoritesPage();
}

// Reduz e comprime a imagem no próprio aparelho antes de salvar.
// O Firestore aceita no máximo ~1 MB por documento; mirando ~300 KB a
// imagem salva sempre, a biblioteca carrega mais rápido e gasta menos
// cota gratuita. Funciona com fotos grandes de celular.
const IMG_MAX_SIDE = 1200;
const IMG_MAX_CHARS = 400 * 1024; // tamanho do texto base64

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Não foi possível ler a imagem.")); };
    img.src = url;
  });
}

async function compressImage(file) {
  const img = await loadImageFromFile(file);
  let side = IMG_MAX_SIDE;
  let out = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff"; // PNG transparente vira fundo branco no JPEG
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    for (const q of [0.82, 0.7, 0.6]) {
      out = canvas.toDataURL("image/jpeg", q);
      if (out.length <= IMG_MAX_CHARS) return out;
    }
    side = Math.round(side * 0.75);
  }
  return out;
}

window.previewImage = async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) { alert("Escolha um arquivo de imagem."); return; }
  try {
    const data = file.type === "image/gif" && file.size <= IMG_MAX_CHARS * 0.7
      ? await new Promise((res) => { const r = new FileReader(); r.onload = (e) => res(e.target.result); r.readAsDataURL(file); })
      : await compressImage(file);
    el("ex-img-data").value = data;
    el("ex-img-preview").src = data;
    el("ex-img-preview").classList.remove("hidden");
    el("upload-placeholder").classList.add("hidden");
  } catch (e) {
    alert(e.message || "Erro ao processar a imagem.");
  } finally {
    event.target.value = ""; // permite escolher o mesmo arquivo de novo
  }
};

window.saveExercise = async () => {
  const name = el("ex-name").value.trim();
  if (!name) { alert("Informe o nome do exercício."); return; }
  const data = {
    name,
    description: el("ex-desc").value.trim(),
    instructions: el("ex-instructions").value.trim(),
    sets: el("ex-sets").value.trim(),
    frequency: el("ex-frequency").value.trim(),
    tags: el("ex-tags").value.trim().split(",").map(t => t.trim()).filter(Boolean),
    imageData: el("ex-img-data").value,
    updatedAt: serverTimestamp()
  };
  try {
    if (editingExerciseId) {
      await updateDoc(doc(db, "exercises", editingExerciseId), data);
    } else {
      data.createdAt = serverTimestamp();
      await addDoc(collection(db, "exercises"), data);
    }
    await marcarExerciciosMudaram();
    closeExerciseModal();
    recarregarExerciciosAdmin(); // recarrega do servidor e atualiza o cache
  } catch (e) { alert("Erro ao salvar: " + e.message); }
};

window.deleteExercise = async (id) => {
  if (!id || !confirm("Excluir este exercício?")) return;
  try {
    await deleteDoc(doc(db, "exercises", id));
    await marcarExerciciosMudaram();
    closeExerciseModal();
    recarregarExerciciosAdmin();
  } catch (e) { alert("Erro ao excluir: " + e.message); }
};

// ─── USERS (Admin) ────────────────────────────────────────────────────────
async function loadUsers() {
  const tbody = el("users-tbody");
  tbody.innerHTML = `<tr><td colspan="5" class="text-center"><div class="spinner" style="margin:20px auto;"></div></td></tr>`;
  try {
    const snap = await getDocs(query(collection(db, "users"), orderBy("createdAt", "desc")));
    if (snap.empty) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding:32px;">Nenhum usuário.</td></tr>`;
      return;
    }
    usersById = {};
    snap.docs.forEach(d => { usersById[d.id] = d.data(); });
    tbody.innerHTML = snap.docs.map(d => {
      const u = d.data();
      const uid = sid(d.id);
      const isAdmin = u.role === "admin";
      const statusBadge = isAdmin
        ? `<span class="badge badge-admin">Admin</span>`
        : u.status === "approved"
          ? `<span class="badge badge-approved">✅ Ativo</span>`
          : u.status === "rejected"
            ? `<span class="badge" style="background:rgba(248,81,73,0.15);color:#f85149;">❌ Rejeitado</span>`
            : `<span class="badge badge-pending">⏳ Pendente</span>`;
      const actions = isAdmin
        ? `<button class="btn btn-secondary btn-sm" onclick="demoteAdmin('${uid}')">Remover admin</button>`
        : u.status === "pending"
        ? `<div style="display:flex;gap:6px;">
            <button class="btn btn-primary btn-sm" onclick="approveUser('${uid}')">✅ Aprovar</button>
            <button class="btn btn-danger btn-sm" onclick="rejectUser('${uid}')">❌ Rejeitar</button>
           </div>`
        : u.status === "rejected"
          ? `<button class="btn btn-secondary btn-sm" onclick="approveUser('${uid}')">✅ Aprovar assim mesmo</button>`
          : `<div style="display:flex;gap:6px;">
              <button class="btn btn-danger btn-sm" onclick="revokeUser('${uid}')">🚫 Revogar</button>
              <button class="btn btn-secondary btn-sm" onclick="promoteAdmin('${uid}')">⭐ Tornar admin</button>
             </div>`;
      return `<tr>
        <td><strong>${esc(u.name || "—")}</strong></td>
        <td>${esc(u.email)}</td>
        <td>${u.tipo === "estudante" ? "Estudante" : u.tipo === "profissional" ? "Profissional" : esc(u.crefito || "—")}</td>
        <td>${statusBadge}</td>
        <td>${actions}</td>
      </tr>`;
    }).join("");
  } catch (e) { tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted">Erro ao carregar.</td></tr>`; }
}

window.approveUser = async (uid) => {
  await updateDoc(doc(db, "users", uid), { status: "approved" });
  const userDoc = await getDoc(doc(db, "users", uid));
  if (userDoc.exists()) {
    const u = userDoc.data();
    await sendApprovalEmail(u.name || "Profissional", u.email);
  }
  checkPendingBadge();
  loadUsers();
};
const userEmail = (uid) => usersById[uid]?.email || "este usuário";

window.rejectUser = async (uid) => {
  if (!confirm(`Rejeitar o cadastro de ${userEmail(uid)}?`)) return;
  await updateDoc(doc(db, "users", uid), { status: "rejected" });
  checkPendingBadge();
  loadUsers();
};

window.revokeUser = async (uid) => {
  if (!confirm("Revogar acesso deste usuário?")) return;
  await updateDoc(doc(db, "users", uid), { status: "pending" });
  loadUsers();
};

window.promoteAdmin = async (uid) => {
  if (!confirm(`Tornar ${userEmail(uid)} administrador? Isso dá acesso total ao painel e à gestão de usuários.`)) return;
  await updateDoc(doc(db, "users", uid), { role: "admin" });
  loadUsers();
};

window.demoteAdmin = async (uid) => {
  if (!confirm(`Remover privilégio de admin de ${userEmail(uid)}?`)) return;
  await updateDoc(doc(db, "users", uid), { role: "professional" });
  loadUsers();
};

// ─── MEU PERFIL ───────────────────────────────────────────────────────────
// Privado: users/{uid}.profile (tudo o que foi digitado + o que mostrar).
// Público: profiles/{uid} (só o que o profissional marcou para aparecer),
// lido pelos relatórios e pela página do plano do paciente.
const PROFILE_FIELDS = ["displayName", "crefito", "specialty", "clinicName", "address", "whatsapp", "email", "instagram", "site"];
const PROFILE_CONTACTS = ["address", "whatsapp", "email", "instagram", "site"];
const PF_INPUT = { displayName: "pf-name", crefito: "pf-crefito", specialty: "pf-specialty", clinicName: "pf-clinic",
  address: "pf-address", whatsapp: "pf-whatsapp", email: "pf-email", instagram: "pf-instagram", site: "pf-site" };
let profileLogo = "";

function updateProfileNudge() {
  const pr = currentUserData?.profile;
  const done = pr && pr.displayName && (pr.crefito || pr.clinicName || pr.specialty);
  el("profile-nudge")?.classList.toggle("hidden", !!done);
}

window.openProfileModal = async () => {
  if (!currentUser) await authReady;
  hide("pf-error"); hide("pf-success");
  const pr = currentUserData?.profile || {};
  const vis = pr.show || { whatsapp: true };
  PROFILE_FIELDS.forEach((k) => { el(PF_INPUT[k]).value = pr[k] || ""; });
  if (!pr.displayName) el("pf-name").value = currentUserData?.name || "";
  if (!pr.email) el("pf-email").value = currentUser?.email || "";
  PROFILE_CONTACTS.forEach((k) => { el(`pf-show-${k}`).checked = !!vis[k]; });
  profileLogo = "";
  try {
    const pub = await getDoc(doc(db, "profiles", currentUser.uid));
    if (pub.exists()) profileLogo = pub.data().logo || "";
  } catch (e) { /* sem conexão: segue sem a logo */ }
  renderLogoBox();
  renderProfilePreview();
  show("profile-modal");
};
window.closeProfileModal = () => hide("profile-modal");

function readProfileForm() {
  const data = {};
  PROFILE_FIELDS.forEach((k) => { data[k] = el(PF_INPUT[k]).value.trim(); });
  data.show = {};
  PROFILE_CONTACTS.forEach((k) => { data.show[k] = el(`pf-show-${k}`).checked; });
  return data;
}

// O que vai para o perfil público: contatos desmarcados ficam de fora.
function publicProfile(data) {
  const pub = { displayName: data.displayName, crefito: data.crefito, specialty: data.specialty, clinicName: data.clinicName, logo: profileLogo || "" };
  PROFILE_CONTACTS.forEach((k) => { pub[k] = data.show[k] ? data[k] : ""; });
  return pub;
}

window.renderProfilePreview = () => {
  if (!window.FPPerfil) return;
  const pub = publicProfile(readProfileForm());
  const sample = `<div style="padding:18px 0;color:#555;font-size:13px;text-align:center;border-bottom:1px dashed #ddd;">… conteúdo do relatório …</div>`;
  el("pf-preview-report").innerHTML = FPPerfil.hasAny(pub)
    ? FPPerfil.headerHtml(pub) + sample + FPPerfil.footerHtml(pub)
    : `<div style="padding:16px 0;color:#777;font-size:13px;">Preencha o nome para ver a prévia.</div>`;
  el("pf-preview-patient").innerHTML = FPPerfil.patientCardHtml(pub, "Paciente") || "";
};

function renderLogoBox() {
  const box = el("pf-logo-box");
  const src = safeImg(profileLogo);
  box.innerHTML = src ? `<img src="${src}" alt="Logomarca" style="max-width:108px;max-height:52px;object-fit:contain;" />` : "sem logo";
  el("pf-logo-remove").classList.toggle("hidden", !src);
}

// Reduz a logo no aparelho, preservando a transparência quando possível.
async function compressLogo(file) {
  const img = await loadImageFromFile(file);
  const MAX = 120 * 1024; // tamanho máximo do texto da imagem
  const draw = (side, bg) => {
    const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext("2d");
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  };
  for (const side of [480, 360, 280, 200]) {
    const c = draw(side);
    const png = c.toDataURL("image/png");
    if (png.length <= MAX) return png;
    const webp = c.toDataURL("image/webp", 0.9);
    if (webp.startsWith("data:image/webp") && webp.length <= MAX) return webp;
  }
  for (const q of [0.85, 0.7, 0.55]) {
    const jpg = draw(240, "#ffffff").toDataURL("image/jpeg", q);
    if (jpg.length <= MAX) return jpg;
  }
  throw new Error("Não foi possível reduzir esta imagem. Tente um arquivo menor.");
}

window.handleLogoFile = async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { alert("Use uma imagem PNG, JPG ou WEBP."); return; }
  try {
    profileLogo = await compressLogo(file);
    renderLogoBox();
    renderProfilePreview();
  } catch (e) { alert(e.message || "Erro ao processar a logo."); }
};
window.removeLogo = () => { profileLogo = ""; renderLogoBox(); renderProfilePreview(); };

window.saveProfile = async () => {
  hide("pf-error"); hide("pf-success");
  const data = readProfileForm();
  if (!data.displayName) { el("pf-error").textContent = "Informe o nome como deve aparecer."; show("pf-error"); return; }
  if (data.show.whatsapp && data.whatsapp && !FPPerfil.waNumber(data.whatsapp)) {
    el("pf-error").textContent = "WhatsApp inválido. Use o DDD, por exemplo (79) 99999-9999."; show("pf-error"); return;
  }
  if (data.show.email && data.email && !FPPerfil.emailOk(data.email)) {
    el("pf-error").textContent = "E-mail de contato inválido."; show("pf-error"); return;
  }
  const btn = el("pf-save-btn");
  btn.disabled = true;
  try {
    const pub = publicProfile(data);
    await setDoc(doc(db, "profiles", currentUser.uid), { ...pub, updatedAt: serverTimestamp() });
    await updateDoc(doc(db, "users", currentUser.uid), { profile: data });
    currentUserData.profile = data;
    FPPerfil.remember(currentUser.uid, pub);
    window.FPSessao?.set(currentUser.uid, currentUserData);
    updateHubGreeting();
    updateProfileNudge();
    el("pf-success").textContent = "Perfil salvo! Ele já aparece nos relatórios e nos planos enviados aos pacientes.";
    show("pf-success");
    setTimeout(closeProfileModal, 1400);
  } catch (e) {
    el("pf-error").textContent = "Erro ao salvar: " + e.message;
    show("pf-error");
  } finally { btn.disabled = false; }
};

// ─── SOBRE / INSTALAR APP ───────────────────────────────────────────────
window.openAboutModal = () => show("about-modal");
window.closeAboutModal = () => hide("about-modal");

window.openInstallModal = () => {
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  showInstallTab(isIOS ? "ios" : "android");
  show("install-modal");
};
window.closeInstallModal = () => hide("install-modal");

window.showInstallTab = (platform) => {
  const iosTab = el("install-tab-ios");
  const androidTab = el("install-tab-android");
  const iosSteps = el("install-steps-ios");
  const androidSteps = el("install-steps-android");
  if (platform === "ios") {
    iosSteps.style.display = "block";
    androidSteps.style.display = "none";
    iosTab.style.background = "var(--accent)";
    iosTab.style.color = "#fff";
    androidTab.style.background = "transparent";
    androidTab.style.color = "var(--text-muted)";
  } else {
    iosSteps.style.display = "none";
    androidSteps.style.display = "block";
    androidTab.style.background = "var(--accent)";
    androidTab.style.color = "#fff";
    iosTab.style.background = "transparent";
    iosTab.style.color = "var(--text-muted)";
  }
};

// ─── SUGGESTIONS ──────────────────────────────────────────────────────────
window.openSuggestionModal = () => {
  el("sug-name").value = "";
  el("sug-region").value = "";
  el("sug-details").value = "";
  hide("sug-error");
  hide("sug-success");
  show("suggestion-modal");
};
window.closeSuggestionModal = () => hide("suggestion-modal");

window.submitSuggestion = async () => {
  const name = el("sug-name").value.trim();
  const region = el("sug-region").value.trim();
  const details = el("sug-details").value.trim();
  hide("sug-error"); hide("sug-success");
  if (!name) {
    el("sug-error").textContent = "Informe o nome do exercício.";
    show("sug-error"); return;
  }
  try {
    await addDoc(collection(db, "suggestions"), {
      exerciseName: name, region, details,
      submittedBy: currentUserData.name || currentUser.email,
      submittedByEmail: currentUser.email,
      status: "pending", createdAt: serverTimestamp()
    });
    show("sug-success");
    el("sug-success").textContent = "Sugestão enviada com sucesso! Obrigado 🎉";
    el("sug-name").value = ""; el("sug-region").value = ""; el("sug-details").value = "";
    setTimeout(() => closeSuggestionModal(), 2000);
  } catch (e) {
    el("sug-error").textContent = "Erro ao enviar: " + e.message;
    show("sug-error");
  }
};

async function loadSuggestions() {
  const tbody = el("suggestions-tbody");
  tbody.innerHTML = `<tr><td colspan="5" class="text-center"><div class="spinner" style="margin:20px auto;"></div></td></tr>`;
  try {
    const snap = await getDocs(query(collection(db, "suggestions"), orderBy("createdAt", "desc")));
    if (snap.empty) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding:32px;">Nenhuma sugestão recebida ainda.</td></tr>`;
      return;
    }
    tbody.innerHTML = snap.docs.map(d => {
      const s = d.data();
      const badge = s.status === "done"
        ? `<span class="badge badge-approved">✅ Adicionado</span>`
        : `<span class="badge badge-pending">⏳ Pendente</span>`;
      return `<tr>
        <td><strong>${esc(s.submittedBy || "—")}</strong><br><span style="font-size:12px;color:var(--text-muted);">${esc(s.submittedByEmail)}</span></td>
        <td><strong>${esc(s.exerciseName)}</strong>${s.region ? `<br><span style="font-size:12px;color:var(--text-muted);">${esc(s.region)}</span>` : ""}</td>
        <td style="font-size:13px;color:var(--text-muted);max-width:200px;">${esc(s.details || "—")}</td>
        <td>${formatDate(s.createdAt)}</td>
        <td><div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${badge}
          ${s.status !== "done" ? `<button class="btn btn-primary btn-sm" onclick="markSuggestionDone('${sid(d.id)}')">✅</button>` : ""}
          <button class="btn btn-danger btn-sm" onclick="deleteSuggestion('${sid(d.id)}')">🗑</button>
        </div></td>
      </tr>`;
    }).join("");
  } catch (e) { tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted">Erro ao carregar.</td></tr>`; }
}

window.markSuggestionDone = async (id) => {
  await updateDoc(doc(db, "suggestions", id), { status: "done" });
  loadSuggestions();
};
window.deleteSuggestion = async (id) => {
  if (!confirm("Excluir esta sugestão?")) return;
  await deleteDoc(doc(db, "suggestions", id));
  loadSuggestions();
};

// ─── PATIENT VIEW ─────────────────────────────────────────────────────────
async function showPatientView(planId) {
  hide("loading-screen-root");
  hide("auth-screen"); hide("app"); hide("pending-screen");
  show("patient-view");

  let planDoc;
  try {
    planDoc = await getDoc(doc(db, "plans", sid(planId)));
  } catch (e) {
    el("patient-exercises-list").innerHTML = `<div class="alert alert-danger">Não foi possível carregar o plano. Verifique sua conexão e tente novamente.</div>`;
    return;
  }
  if (!planDoc.exists()) {
    el("patient-exercises-list").innerHTML = `<div class="alert alert-danger">Plano não encontrado ou expirado.</div>`;
    return;
  }
  const plan = planDoc.data();
  _patientPlanName = plan.patientName || "";
  el("patient-plan-title").textContent = `Plano de Exercícios — ${plan.patientName}`;
  el("patient-plan-subtitle").textContent = `Prescrito por ${plan.createdByName || "seu fisioterapeuta"} • ${formatDate(plan.createdAt)}`;
  // Cartão com logo e contatos do profissional (perfil público), se houver.
  if (plan.createdBy && window.FPPerfil) {
    getDoc(doc(db, "profiles", sid(plan.createdBy))).then((pd) => {
      if (!pd.exists()) return;
      const pr = pd.data();
      _patientPro = pr;
      el("patient-pro-card").innerHTML = FPPerfil.patientCardHtml(pr, plan.patientName);
      if (pr.displayName) el("patient-plan-subtitle").textContent = `Prescrito por ${pr.displayName} • ${formatDate(plan.createdAt)}`;
    }).catch(() => {});
  }

  // Suporte ao formato novo (exercises[]) e antigo (exerciseIds[])
  const planExercises = plan.exercises && plan.exercises.length
    ? plan.exercises
    : (plan.exerciseIds || []).map(id => ({ id, customSets: "", customFrequency: "" }));

  const exercises = await Promise.all(planExercises.map(async (pe) => {
    let d;
    try { d = await getDoc(doc(db, "exercises", sid(pe.id))); } catch (e) { return null; }
    if (!d.exists()) return null;
    return {
      ...d.data(),
      id: d.id,
      displaySets: pe.customSets || d.data().sets || "",
      displayFrequency: pe.customFrequency || d.data().frequency || ""
    };
  }));

  const container = el("patient-exercises-list");
  container.innerHTML = exercises.filter(Boolean).map((ex, i) => `
    <div class="patient-exercise">
      <div class="patient-exercise-header" onclick="togglePatientExercise('pex-${i}')">
        <div class="patient-exercise-num">${i + 1}</div>
        <div class="patient-exercise-info">
          <div class="patient-exercise-name">${esc(ex.name)}</div>
          <div style="font-size:12px;color:var(--text-muted);">${esc((ex.tags || []).join(" • "))}</div>
        </div>
        <span id="pex-arrow-${i}" style="color:var(--text-muted);font-size:18px;">▼</span>
      </div>
      <div id="pex-${i}" class="patient-exercise-body hidden">
        ${safeImg(ex.imageData) ? `<img src="${safeImg(ex.imageData)}" loading="lazy" style="display:block;width:100%;max-width:600px;object-fit:contain;border-radius:10px;margin:16px auto;" />` : ""}
        <div class="mb-4">
          <div class="section-label">Descrição</div>
          <div class="exercise-detail-text">${esc(ex.description || "—")}</div>
        </div>
        <div class="mb-4">
          <div class="section-label">Como Executar</div>
          <div class="exercise-detail-text" style="white-space:pre-line;">${esc(ex.instructions || "—")}</div>
        </div>
        ${ex.displaySets || ex.displayFrequency ? `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
          ${ex.displaySets ? `<div><div class="section-label">Séries / Repetições</div><div class="exercise-detail-text">${esc(ex.displaySets)}</div></div>` : ""}
          ${ex.displayFrequency ? `<div><div class="section-label">Frequência</div><div class="exercise-detail-text">${esc(ex.displayFrequency)}</div></div>` : ""}
        </div>` : ""}
      </div>
    </div>`).join("");
  // Aberto pelo botão "PDF" do profissional (/?plan=...&imprimir=1)
  if (new URLSearchParams(window.location.search).get("imprimir") === "1") {
    history.replaceState(null, "", `${window.location.pathname}?plan=${sid(planId)}`);
    setTimeout(() => printPatientPlan(), 600); // dá tempo de chegar a logo do perfil
  }
}

let _patientPro = null, _patientPlanName = "";
// Imprime (ou salva em PDF) o plano com todos os exercícios abertos,
// a logo e os contatos do profissional.
window.printPatientPlan = async () => {
  const pr = _patientPro;
  el("patient-print-head").innerHTML = pr && window.FPPerfil ? FPPerfil.headerHtml(pr) : "";
  el("patient-print-foot").innerHTML = (pr && window.FPPerfil ? FPPerfil.footerHtml(pr) : "") +
    `<div class="print-date">Fisio+ by OrtoFlix · impresso em ${new Date().toLocaleDateString("pt-BR")}</div>`;
  // Imagens com loading="lazy" não aparecem na impressão se ainda não carregaram.
  const imgs = [...document.querySelectorAll("#patient-exercises-list img")];
  imgs.forEach((i) => { i.loading = "eager"; });
  await Promise.all(imgs.map((i) => i.complete ? null : new Promise((ok) => { i.onload = i.onerror = ok; setTimeout(ok, 4000); })));
  // Só a página do plano vai para o papel (esconde painéis fixos do app).
  document.body.classList.add("printing-plan");
  window.print();
};

window.togglePatientExercise = (id) => {
  const body = el(id);
  const idx = id.replace("pex-", "");
  const arrow = el(`pex-arrow-${idx}`);
  const isHidden = body.classList.contains("hidden");
  body.classList.toggle("hidden", !isHidden);
  arrow.textContent = isHidden ? "▲" : "▼";
};
