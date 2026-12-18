// ════════════════════════════════════════════════════════════════════════
//  Fisio+ — MQ: envio das respostas pelo PACIENTE (link, sem login)
//  Só o Firebase App + Firestore (leve, sem a parte de login).
//  Regras: evaluations com via "link" e sem profId; em patients/{id} só
//  pode ACRESCENTAR um item no fim de "evals" — e não pode LER a ficha.
// ════════════════════════════════════════════════════════════════════════
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore, collection, addDoc, doc, updateDoc, arrayUnion
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const app = initializeApp({
  apiKey: "AIzaSyDe_7GdbVfwcVeG19lj_4ZkL0zKZaLP68o",
  authDomain: "fisioplus-cd92b.firebaseapp.com",
  projectId: "fisioplus-cd92b",
  storageBucket: "fisioplus-cd92b.firebasestorage.app",
  messagingSenderId: "137208430197",
  appId: "1:137208430197:web:6be479df7f7bc7fb31023c"
});
const db = getFirestore(app);

window.MQLink = {
  async enviar({ pid, nome, qid, result }) {
    const scoreStr = MQ.resumo(qid, result), agora = new Date().toISOString();
    const date = new Date().toLocaleDateString("pt-BR");
    await addDoc(collection(db, "evaluations"), {
      patientId: pid || "", patientName: nome || "", questionnaire: qid, ver: MQ.versao(qid), result, scoreStr,
      via: "link", date, createdAt: agora
    });
    if (!pid) return;
    // Acrescenta ao histórico SEM ler a ficha (o paciente não tem acesso a ela).
    const item = { date, q: qid, score: scoreStr, v: MQ.principal(qid, result), at: agora, ver: MQ.versao(qid) };
    await updateDoc(doc(db, "patients", pid), { evals: arrayUnion(item) });
  }
};
window.dispatchEvent(new CustomEvent("mq-link"));
