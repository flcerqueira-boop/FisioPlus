// Avaliações dos módulos (Testes Funcionais, Marcha Lab) salvas na nuvem,
// ligadas a um paciente do cadastro único.
//
//   assessments/{id}: { profId, patientId, tipo "testes"|"marcha"|"dina",
//                       data "dd/mm/aaaa", resumo (texto curto), dados (mapa),
//                       createdAt (ISO), updatedAt (ISO) }
//
// Os dados clínicos ficam FORA do documento do paciente (que abre pelo link
// do MQ sem login): só o profissional dono lê esta coleção.
import {
  collection, doc, addDoc, setDoc, getDoc, getDocs, deleteDoc, query, where
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

function dataBr(s) {
  const m = String(s || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : 0;
}
// Mais recente primeiro (data da avaliação; empate → quando foi salva)
export const ordenarAvaliacoes = (l) => l.sort((a, b) =>
  (dataBr(b.data) - dataBr(a.data)) || String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

// true quando o erro é "regra ainda não publicada" (ou sem permissão)
export const semPermissao = (e) => !!e && (e.code === "permission-denied" || /permission/i.test(String(e.message || "")));

export function avaliacoesApi(db, uid) {
  const col = collection(db, "assessments");
  return {
    uid,
    // Cria (sem id) ou atualiza (com id). Devolve o id.
    async salvar({ id, patientId, tipo, data, resumo, dados }) {
      const agora = new Date().toISOString();
      const campos = {
        profId: uid, patientId: String(patientId || ""), tipo,
        data: String(data || "").slice(0, 20), resumo: String(resumo || "").slice(0, 500),
        dados: dados || {}, updatedAt: agora
      };
      if (id) {
        const atual = await getDoc(doc(db, "assessments", id)).catch(() => null);
        if (atual && atual.exists()) {
          await setDoc(doc(db, "assessments", id), { ...campos, createdAt: atual.data().createdAt || agora });
          return id;
        }
      }
      const ref = await addDoc(col, { ...campos, createdAt: agora });
      return ref.id;
    },
    async listar({ patientId, tipo } = {}) {
      const filtros = [where("profId", "==", uid)];
      if (patientId) filtros.push(where("patientId", "==", patientId));
      const snap = await getDocs(query(col, ...filtros));
      let l = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (tipo) l = l.filter((x) => x.tipo === tipo);
      return ordenarAvaliacoes(l);
    },
    async obter(id) {
      const d = await getDoc(doc(db, "assessments", id));
      return d.exists() ? { id: d.id, ...d.data() } : null;
    },
    async excluir(id) {
      await deleteDoc(doc(db, "assessments", id));
    }
  };
}
