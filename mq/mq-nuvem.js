// ════════════════════════════════════════════════════════════════════════
//  Fisio+ — MQ: leitura e gravação no banco (profissional logado)
//  Mesmo formato do MQ antigo (compatível com o que já está salvo):
//    evaluations/{id}: { profId, patientId, patientName, questionnaire,
//                        result, scoreStr, date "dd/mm/aaaa", createdAt ISO }
//    patients/{id}.evals: [{ date, q, score, v, at }, ...] (mais novo primeiro)
//  "v" (número principal) e "at" (ISO) são novos: servem para a evolução.
// ════════════════════════════════════════════════════════════════════════
import { db, usuarioPronto } from "/fp-modulo-auth.js";
import {
  collection, addDoc, doc, getDoc, updateDoc, getDocs, query, where
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

let _pac = null;
const pacMod = () => _pac || (_pac = import("/fp-pacientes.js"));
const hojeBr = () => new Date().toLocaleDateString("pt-BR");

window.MQNuvem = {
  // Avaliação feita no consultório: registro completo + linha na ficha.
  async salvar({ paciente, qid, result }) {
    const { uid } = await usuarioPronto;
    const scoreStr = MQ.resumo(qid, result), agora = new Date().toISOString(), date = hojeBr();
    await addDoc(collection(db, "evaluations"), {
      profId: uid, patientId: paciente.id, patientName: paciente.name || "",
      questionnaire: qid, ver: MQ.versao(qid), result, scoreStr, date, createdAt: agora
    });
    const ref = doc(db, "patients", paciente.id);
    const snap = await getDoc(ref);
    const evals = snap.exists() ? (snap.data().evals || []) : [];
    const item = { date, q: qid, score: scoreStr, v: MQ.principal(qid, result), at: agora, ver: MQ.versao(qid) };
    await updateDoc(ref, { evals: [item, ...evals] });
    return item;
  },
  // Paciente direto do banco (evals sempre atualizados).
  async paciente(pid) {
    await usuarioPronto;
    const snap = await getDoc(doc(db, "patients", pid));
    return snap.exists() ? { id: snap.id, ...snap.data(), evals: snap.data().evals || [] } : null;
  },
  // Avaliações completas (no consultório e pelo link): recuperam os
  // escores que o MQ antigo gravou como "[object Object]".
  async avaliacoes(pid) {
    const { uid } = await usuarioPronto;
    const col = collection(db, "evaluations");
    const [minhas, link] = await Promise.all([
      getDocs(query(col, where("profId", "==", uid), where("patientId", "==", pid))),
      // respondidas pelo paciente (precisa da regra de 18/12/2026; antes dela, ignora)
      getDocs(query(col, where("via", "==", "link"), where("patientId", "==", pid))).catch(() => ({ docs: [] }))
    ]);
    return [...minhas.docs, ...link.docs].map((d) => ({ id: d.id, ...d.data() }));
  },
  // Telefone/e-mail do cadastro (para enviar o link).
  async contato(pid) {
    const [{ uid }, m] = await Promise.all([usuarioPronto, pacMod()]);
    return (await m.contatosApi(db, uid).doPaciente(pid)) || {};
  },
  async util() { return pacMod(); }
};
window.dispatchEvent(new CustomEvent("mq-nuvem"));
