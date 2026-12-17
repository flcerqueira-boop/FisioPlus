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

// Para outros scripts da página (ex.: cadastro de pacientes):
//   import { db, usuarioPronto } from "/fp-modulo-auth.js";
//   const { uid } = await usuarioPronto;   // resolve quando o login é confirmado
export let db = null;
let _pronto;
export const usuarioPronto = new Promise((res) => { _pronto = res; });

try {
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence]
  });
  db = getFirestore(app);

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
      const offlineOk = !!s && s.uid === u.uid && FPSessao.liberado(s.data);
      emit("fp-auth", { estado: offlineOk ? "ok" : "erro", uid: u.uid });
      if (offlineOk) _pronto({ uid: u.uid });
      return;
    }
    const ok = window.FPSessao ? FPSessao.liberado(dados) : !!dados && dados.status === "approved";
    if (dados) window.FPSessao?.set(u.uid, dados);
    emit("fp-auth", { estado: ok ? "ok" : "pendente", uid: u.uid });
    if (ok) _pronto({ uid: u.uid });
    if (!ok) return;
    // Pacientes do MQ antigo → cadastro único (uma vez por aparelho)
    import("/fp-migrar-mq.js").then((m) => m.migrarMQ(db, u.uid)).catch(() => {});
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

// Avaliações salvas na nuvem (carregado só quando usado):
//   await FPAvaliacoes.salvar({ id?, patientId, tipo, data, resumo, dados }) → id
//   await FPAvaliacoes.listar({ patientId, tipo }) / obter(id) / excluir(id)
//   FPAvaliacoes.semPermissao(erro) → true se a regra ainda não foi publicada
let _avMod = null;
const _av = async () => {
  try {
    const [m, u] = await Promise.all([_avMod || (_avMod = import("/fp-avaliacoes.js")), usuarioPronto]);
    return m.avaliacoesApi(db, u.uid);
  } catch (e) { _avMod = null; throw e; }
};
window.FPAvaliacoes = {
  salvar: async (a) => (await _av()).salvar(a),
  listar: async (f) => (await _av()).listar(f),
  obter: async (id) => (await _av()).obter(id),
  excluir: async (id) => (await _av()).excluir(id),
  semPermissao: (e) => !!e && (e.code === "permission-denied" || /permission/i.test(String(e.message || "")))
};

// Cadastro único de pacientes nos módulos (carregado só quando usado):
//   FPPacientes.abrir({ modo: "gerenciar" })
//   FPPacientes.abrir({ modo: "escolher", onEscolher: (p) => ... })  // p.iniciais pronto
let _pacMod = null;
window.FPPacientes = {
  async obter(id) {
    const [m, u] = await Promise.all([_pacMod || (_pacMod = import("/fp-pacientes.js")), usuarioPronto]);
    return m.pacientesApi(db, u.uid).obter(id);
  },
  async abrir(opts = {}) {
    try {
      const [m, u] = await Promise.all([_pacMod || (_pacMod = import("/fp-pacientes.js")), usuarioPronto]);
      const escolher = opts.onEscolher;
      return m.abrirPainel({
        ...opts,
        api: m.pacientesApi(db, u.uid),
        onEscolher: escolher ? (p) => escolher({ ...p, iniciais: m.iniciais(p.name) }) : undefined
      });
    } catch (e) {
      _pacMod = null;
      console.error(e);
      alert("Não foi possível abrir os pacientes. Verifique a internet e tente de novo.");
    }
  }
};
