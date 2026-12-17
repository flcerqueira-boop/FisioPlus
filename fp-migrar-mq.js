// Cópia única dos dados do MQ antigo para o banco do Fisio+.
//
// Até 12/2026 o MQ gravava num projeto Firebase separado (fisioq-b2c0a).
// Agora ele usa o mesmo banco do Fisio+ (fisioplus-cd92b), e cada
// profissional tem os SEUS pacientes (com o histórico de questionários) e as
// SUAS avaliações copiados para cá, com o MESMO id (os links de questionário
// já enviados continuam valendo). O banco antigo não é alterado nem apagado.
//
// Roda uma vez por aparelho e usuário (marca no localStorage). É seguro rodar
// de novo: só cria o que ainda não existe aqui. Avisa com o evento
// "fp-mq-migrado" (detail: { pacientes, avaliacoes }).
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { initializeAuth, inMemoryPersistence, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore, collection, query, where, getDocs, getDoc, doc, setDoc
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export const FISIOQ_CONFIG = {
  apiKey: "AIzaSyAfRmWEYBpw1vv6RFnjD8ne5X3PRgqFQfE",
  authDomain: "fisioq-b2c0a.firebaseapp.com",
  projectId: "fisioq-b2c0a",
  storageBucket: "fisioq-b2c0a.firebasestorage.app",
  messagingSenderId: "144943233360",
  appId: "1:144943233360:web:f500ded7fb0d9d7b9a9455"
};

const chave = (uid) => "fp_mq_migrado_" + uid;

// Depois que o admin traz TUDO do banco antigo (painel), ele marca
// config/mq.migradoTudo e o banco antigo é fechado: ninguém mais lê de lá.
export async function bancoAntigoFechado(db) {
  try { if (localStorage.getItem("fp_mq_fechado")) return true; } catch (_) {}
  try {
    const d = await getDoc(doc(db, "config", "mq"));
    const ok = d.exists() && d.data().migradoTudo === true;
    if (ok) try { localStorage.setItem("fp_mq_fechado", "1"); } catch (_) {}
    return ok;
  } catch (_) { return false; }
}
export const jaMigrado = (uid) => { try { return !!localStorage.getItem(chave(uid)); } catch (_) { return false; } };

let antigo = null; // { auth, db } do projeto antigo (um por página)
function bancoAntigo() {
  if (!antigo) {
    const app = getApps().find((a) => a.name === "fisioq") || initializeApp(FISIOQ_CONFIG, "fisioq");
    // Em memória: não mexe no login do Fisio+ salvo no aparelho.
    antigo = { auth: initializeAuth(app, { persistence: inMemoryPersistence }), db: getFirestore(app) };
  }
  return antigo;
}

let emAndamento = null;
export function migrarMQ(db, uid) {
  if (!uid || jaMigrado(uid)) return Promise.resolve({ pulou: true });
  return emAndamento || (emAndamento = (async () => {
    try {
      if (await bancoAntigoFechado(db)) {
        try { localStorage.setItem(chave(uid), "fechado"); } catch (_) {}
        return { pulou: true };
      }
      const old = bancoAntigo();
      try { if (!old.auth.currentUser) await signInAnonymously(old.auth); } catch (_) { /* regras abertas não exigem */ }

      const [velhos, novos] = await Promise.all([
        getDocs(query(collection(old.db, "patients"), where("profId", "==", uid))),
        getDocs(query(collection(db, "patients"), where("profId", "==", uid)))
      ]);
      const existentes = new Set(novos.docs.map((d) => d.id));
      let pacientes = 0;
      for (const d of velhos.docs) {
        if (existentes.has(d.id)) continue;
        const p = d.data();
        await setDoc(doc(db, "patients", d.id), { ...p, profId: uid, evals: Array.isArray(p.evals) ? p.evals : [], migradoDoMQ: true });
        pacientes++;
      }

      // Avaliações aplicadas pelo profissional (as do link já estão no
      // histórico "evals" de cada paciente). Se o banco antigo não deixar
      // ler, segue sem elas.
      let avaliacoes = 0;
      try {
        const [ev, evNovas] = await Promise.all([
          getDocs(query(collection(old.db, "evaluations"), where("profId", "==", uid))),
          getDocs(query(collection(db, "evaluations"), where("profId", "==", uid)))
        ]);
        const ja = new Set(evNovas.docs.map((d) => d.id));
        for (const d of ev.docs) {
          if (ja.has(d.id)) continue;
          await setDoc(doc(db, "evaluations", d.id), { ...d.data(), profId: uid });
          avaliacoes++;
        }
      } catch (e) { console.warn("MQ: avaliações antigas não copiadas:", e.code || e); }

      try { localStorage.setItem(chave(uid), new Date().toISOString()); } catch (_) {}
      if (pacientes || avaliacoes) window.dispatchEvent(new CustomEvent("fp-mq-migrado", { detail: { pacientes, avaliacoes } }));
      return { pacientes, avaliacoes };
    } catch (e) {
      console.warn("MQ: cópia dos dados antigos não concluída (tenta de novo depois):", e.code || e);
      return { erro: true };
    } finally {
      emAndamento = null;
    }
  })());
}

// ─── Admin: traz TODOS os dados do banco antigo de uma vez (painel) ─────────
// Cria aqui só o que ainda não existe (mesmo id); não altera nem apaga nada
// do banco antigo. No fim marca config/mq.migradoTudo.
export async function migrarTudoMQ(db, progresso = () => {}) {
  const old = bancoAntigo();
  try { if (!old.auth.currentUser) await signInAnonymously(old.auth); } catch (_) { /* regras abertas não exigem */ }
  progresso("Lendo o banco antigo do MQ…");
  const [pOld, eOld, pNew, eNew] = await Promise.all([
    getDocs(collection(old.db, "patients")), getDocs(collection(old.db, "evaluations")),
    getDocs(collection(db, "patients")), getDocs(collection(db, "evaluations"))
  ]);
  const temP = new Set(pNew.docs.map((d) => d.id)), temE = new Set(eNew.docs.map((d) => d.id));
  const novosP = pOld.docs.filter((d) => !temP.has(d.id));
  const novosE = eOld.docs.filter((d) => !temE.has(d.id));
  const ops = [
    ...novosP.map((d) => [doc(db, "patients", d.id), { ...d.data(), evals: Array.isArray(d.data().evals) ? d.data().evals : [], migradoDoMQ: true }]),
    ...novosE.map((d) => [doc(db, "evaluations", d.id), { ...d.data(), migradoDoMQ: true }])
  ];
  // Gravações individuais (20 por vez): cada uma passa pelas regras sozinha.
  for (let i = 0; i < ops.length; i += 20) {
    progresso(`Copiando… ${Math.min(i + 20, ops.length)} de ${ops.length}`);
    await Promise.all(ops.slice(i, i + 20).map(([ref, dados]) => setDoc(ref, dados)));
  }
  const res = {
    pacientesAntigo: pOld.size, avaliacoesAntigo: eOld.size,
    pacientesCopiados: novosP.length, avaliacoesCopiadas: novosE.length
  };
  await setDoc(doc(db, "config", "mq"), { migradoTudo: true, em: new Date().toISOString(), ...res });
  try { localStorage.setItem("fp_mq_fechado", "1"); } catch (_) {}
  return res;
}
