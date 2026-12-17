// Login compartilhado dos módulos (Testes Funcionais, Marcha Lab).
// Usa os MESMOS arquivos do Firebase do app principal (já ficam no cache do
// navegador) e não carrega o login com Google — por isso abre bem mais rápido
// que o SDK "compat" usado antes. A página escuta os eventos:
//   "fp-auth"   → detail: { estado: "ok" | "pendente" | "login" | "erro", uid }
//   "fp-perfil" → detail: { uid, perfil }
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDe_7GdbVfwcVeG19lj_4ZkL0zKZaLP68o",
  authDomain: "fisioplus-cd92b.firebaseapp.com",
  projectId: "fisioplus-cd92b",
  storageBucket: "fisioplus-cd92b.firebasestorage.app",
  messagingSenderId: "137208430197",
  appId: "1:137208430197:web:6be479df7f7bc7fb31023c"
};

const emit = (nome, detail) => window.dispatchEvent(new CustomEvent(nome, { detail }));

try {
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence]
  });
  const db = getFirestore(app);

  onAuthStateChanged(auth, async (u) => {
    if (!u) { window.FPSessao?.clear(); emit("fp-auth", { estado: "login" }); return; }
    let dados = null, falhou = false;
    try {
      const d = await getDoc(doc(db, "users", u.uid));
      dados = d.exists() ? d.data() : null;
    } catch (_) { falhou = true; }
    if (falhou) {
      // Sem rede: confia na sessão salva no aparelho, se for deste usuário.
      const s = window.FPSessao?.get();
      emit("fp-auth", { estado: s && s.uid === u.uid && FPSessao.liberado(s.data) ? "ok" : "erro", uid: u.uid });
      return;
    }
    const ok = window.FPSessao ? FPSessao.liberado(dados) : !!dados && dados.status === "approved";
    if (dados) window.FPSessao?.set(u.uid, dados);
    emit("fp-auth", { estado: ok ? "ok" : "pendente", uid: u.uid });
    if (!ok) return;
    try {
      const p = await getDoc(doc(db, "profiles", u.uid));
      const perfil = p.exists() ? p.data() : null;
      window.FPPerfil?.remember(u.uid, perfil);
      emit("fp-perfil", { uid: u.uid, perfil });
    } catch (_) { /* mantém o perfil em cache */ }
  });
} catch (err) {
  console.warn("Firebase não iniciado:", err);
  emit("fp-auth", { estado: "erro" });
}
