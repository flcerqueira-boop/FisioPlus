// ════════════════════════════════════════════════════════════════════════
//  Fisio+ — cadastro ÚNICO de pacientes (o mesmo em todas as ferramentas)
//
//  Usa a coleção "patients" do Firestore, a MESMA do MQ: os pacientes que
//  já existem no MQ aparecem aqui sem migração, e quem for cadastrado aqui
//  aparece no MQ. Formato (compatível com o MQ):
//    { name, age (número), gender ("F"|"M"), condition, profId, evals: [],
//      createdAt (texto ISO), archived (true/false), updatedAt }
//
//  Atenção (LGPD): o link de questionário do MQ abre o registro do paciente
//  pelo ID. Por isso aqui só ficam dados de identificação simples — nada de
//  telefone, endereço ou evolução clínica.
//  Telefone e e-mail (opcionais) ficam em OUTRA coleção, "contacts", que só
//  o profissional dono lê (contatosApi, abaixo).
//
//  Uso:
//    import { pacientesApi, abrirPainel, montarPainel } from "/fp-pacientes.js";
//    const api = pacientesApi(db, uid);
//    abrirPainel({ api, modo: "escolher", onEscolher: (p) => ... });
// ════════════════════════════════════════════════════════════════════════
import {
  collection, doc, getDocs, addDoc, updateDoc, setDoc, deleteDoc, query, where
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ─── utilidades ──────────────────────────────────────────────────────────
export function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
// "José  da Silva" → "jose da silva" (sem acento, minúsculo, espaços simples)
export function normalizar(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}
const PARTICULAS = new Set(["da", "de", "do", "das", "dos", "e", "di", "du"]);
// "Maria da Silva Souza" → "M.S.S."
export function iniciais(nome) {
  return normalizar(nome).split(" ").filter((w) => w && !PARTICULAS.has(w))
    .map((w) => w[0].toUpperCase() + ".").join("").slice(0, 12);
}
// O nome digitado num plano antigo "bate" com o paciente? (todas as palavras
// do nome do plano aparecem no nome do paciente: "João Silva" ↔ "João Pedro Silva")
export function nomeCombina(nomePlano, nomePaciente) {
  const a = normalizar(nomePlano).split(" ").filter((w) => w && !PARTICULAS.has(w));
  const b = new Set(normalizar(nomePaciente).split(" "));
  return a.length > 0 && a.every((w) => b.has(w));
}
export function resumo(p) {
  const partes = [];
  if (p.age) partes.push(`${p.age} anos`);
  if (p.gender === "F") partes.push("Feminino"); else if (p.gender === "M") partes.push("Masculino");
  if (p.condition) partes.push(p.condition);
  return partes.join(" · ");
}

// ─── contato (telefone / e-mail) ─────────────────────────────────────────
// Só dígitos. Aceita com DDD (10–11 dígitos) ou com DDI (12–15).
export function telefoneLimpo(v) { return String(v || "").replace(/\D/g, ""); }
export function telefoneOk(v) { const d = telefoneLimpo(v); return !d || (d.length >= 10 && d.length <= 15); }
export function emailOk(v) { const t = String(v || "").trim(); return !t || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t); }
export function telefoneLabel(v) {
  const d = telefoneLimpo(v);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}
// Link do WhatsApp: com número abre direto a conversa; sem número, o
// profissional escolhe o contato na agenda.
export function whatsUrl(telefone, texto) {
  let d = telefoneLimpo(telefone);
  if (d.length === 10 || d.length === 11) d = "55" + d;
  const n = d.length >= 12 && d.length <= 15 ? d : "";
  return `https://wa.me/${n}?text=${encodeURIComponent(texto || "")}`;
}
export function emailUrl(email, assunto, texto) {
  return `mailto:${encodeURIComponent(String(email || "").trim())}?subject=${encodeURIComponent(assunto || "")}&body=${encodeURIComponent(texto || "")}`;
}

const CCACHE = new Map(); // uid → Map(id → contato)
export function contatosApi(db, uid) {
  const col = collection(db, "contacts");
  const idPac = (pid) => `${uid}_${pid}`;
  const idPlano = (planId) => `${uid}_plano_${planId}`;
  async function gravar(id, extra, dados) {
    const mapa = await api.todos();
    const phone = telefoneLimpo(dados.phone), email = String(dados.email || "").trim();
    if (!phone && !email) {
      if (mapa.has(id)) { await deleteDoc(doc(db, "contacts", id)); mapa.delete(id); }
      return null;
    }
    const c = { profId: uid, ...extra, phone, email, updatedAt: new Date().toISOString() };
    await setDoc(doc(db, "contacts", id), c);
    mapa.set(id, c);
    return c;
  }
  const api = {
    // Todos os contatos do profissional (uma leitura, guardada na memória).
    async todos(forcar = false) {
      if (!forcar && CCACHE.has(uid)) return CCACHE.get(uid);
      let mapa = new Map();
      try {
        const snap = await getDocs(query(col, where("profId", "==", uid)));
        snap.docs.forEach((d) => mapa.set(d.id, d.data()));
      } catch (e) { console.warn("contatos:", e.code || e); }
      CCACHE.set(uid, mapa);
      return mapa;
    },
    // Já carregado (para abrir o WhatsApp no mesmo toque, sem esperar).
    jaCarregado(pid, planId) {
      const m = CCACHE.get(uid); if (!m) return null;
      return (pid && m.get(idPac(pid))) || (planId && m.get(idPlano(planId))) || null;
    },
    async doPaciente(pid) { return (await api.todos()).get(idPac(pid)) || null; },
    async doPlano(planId, pid) { await api.todos(); return api.jaCarregado(pid, planId); },
    salvarDoPaciente: (pid, dados) => gravar(idPac(pid), { patientId: pid }, dados),
    salvarDoPlano: (planId, dados) => gravar(idPlano(planId), { planId }, dados),
    async excluirDoPlano(planId) {
      const m = await api.todos(), id = idPlano(planId);
      if (m.has(id)) { await deleteDoc(doc(db, "contacts", id)); m.delete(id); }
    }
  };
  return api;
}

// ─── dados ───────────────────────────────────────────────────────────────
const CACHE = new Map(); // uid → { lista, at }
const TTL = 2 * 60 * 1000;
// Pacientes trazidos do MQ antigo: recarrega a lista na próxima vez.
window.addEventListener("fp-mq-migrado", () => CACHE.clear());

export function pacientesApi(db, uid) {
  const col = collection(db, "patients");
  const guardar = (lista) => { CACHE.set(uid, { lista, at: Date.now() }); return lista; };
  const ordenar = (l) => l.sort((x, y) => normalizar(x.name).localeCompare(normalizar(y.name)));
  return {
    uid,
    contatos: contatosApi(db, uid),
    async listar(forcar = false) {
      const c = CACHE.get(uid);
      if (!forcar && c && Date.now() - c.at < TTL) return c.lista;
      const snap = await getDocs(query(col, where("profId", "==", uid)));
      return guardar(ordenar(snap.docs.map((d) => ({ id: d.id, ...d.data(), evals: d.data().evals || [] }))));
    },
    async obter(id) {
      const l = await this.listar();
      return l.find((p) => p.id === id) || null;
    },
    async criar(dados) {
      const agora = new Date().toISOString();
      const novo = {
        name: dados.name.trim(), age: parseInt(dados.age, 10) || 0, gender: dados.gender === "M" ? "M" : "F",
        condition: (dados.condition || "").trim(), profId: uid, evals: [], archived: false,
        createdAt: agora, updatedAt: agora
      };
      const ref = await addDoc(col, novo);
      const p = { id: ref.id, ...novo };
      const c = CACHE.get(uid);
      if (c) { c.lista.push(p); ordenar(c.lista); }
      return p;
    },
    async atualizar(id, dados) {
      const campos = { updatedAt: new Date().toISOString() };
      if ("name" in dados) campos.name = dados.name.trim();
      if ("age" in dados) campos.age = parseInt(dados.age, 10) || 0;
      if ("gender" in dados) campos.gender = dados.gender === "M" ? "M" : "F";
      if ("condition" in dados) campos.condition = (dados.condition || "").trim();
      if ("archived" in dados) campos.archived = !!dados.archived;
      await updateDoc(doc(db, "patients", id), campos);
      const c = CACHE.get(uid);
      const p = c?.lista.find((x) => x.id === id);
      if (p) { Object.assign(p, campos); ordenar(c.lista); }
      return p;
    }
  };
}

// ─── estilo (injetado uma vez; usa as cores do Fisio+) ───────────────────
const CSS = `
.fpp-overlay{position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center}
@media(min-width:700px){.fpp-overlay{align-items:center}}
.fpp-sheet{background:#0d1117;border:1px solid #30363d;border-radius:16px 16px 0 0;width:100%;max-width:560px;max-height:92vh;display:flex;flex-direction:column;color:#e6edf3;font-family:"DM Sans",system-ui,sans-serif;box-shadow:0 4px 24px rgba(0,0,0,.4)}
@media(min-width:700px){.fpp-sheet{border-radius:16px;max-height:86vh}}
.fpp-page{color:#e6edf3;font-family:"DM Sans",system-ui,sans-serif}
.fpp-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 18px;border-bottom:1px solid #30363d}
.fpp-title{font-family:"Syne","DM Sans",sans-serif;font-weight:700;font-size:16px}
.fpp-x{background:none;border:0;color:#8b949e;font-size:20px;cursor:pointer;padding:4px 8px}
.fpp-body{padding:14px 18px 18px;overflow:auto}
.fpp-tools{display:flex;gap:8px;margin-bottom:10px}
.fpp-input,.fpp-select{width:100%;box-sizing:border-box;background:#161b22;border:1px solid #30363d;border-radius:10px;color:#e6edf3;padding:11px 12px;font-size:14px;font-family:inherit;outline:none}
.fpp-input:focus,.fpp-select:focus{border-color:#f97316}
.fpp-chips{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}
.fpp-chip{background:#161b22;border:1px solid #30363d;color:#8b949e;border-radius:20px;padding:6px 12px;font-size:12px;cursor:pointer;font-family:inherit}
.fpp-chip.on{border-color:#f97316;color:#f97316;background:rgba(249,115,22,.12)}
.fpp-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:#f97316;color:#fff;border:0;border-radius:10px;padding:11px 16px;font-family:"Syne","DM Sans",sans-serif;font-weight:700;font-size:13px;cursor:pointer;white-space:nowrap;text-decoration:none}
.fpp-btn:hover{background:#ea6c0a}
.fpp-btn.sec{background:#161b22;border:1px solid #30363d;color:#e6edf3}
.fpp-btn.sec:hover{border-color:#f97316;color:#f97316}
.fpp-btn.danger{background:none;border:1px solid rgba(248,81,73,.5);color:#f85149}
.fpp-btn.sm{padding:7px 11px;font-size:12px}
.fpp-list{display:flex;flex-direction:column;gap:8px}
.fpp-row{display:flex;align-items:center;gap:12px;background:#161b22;border:1px solid #30363d;border-radius:12px;padding:12px 14px;cursor:pointer;text-align:left;width:100%;color:inherit;font-family:inherit}
.fpp-row:hover{border-color:#f97316}
.fpp-av{width:38px;height:38px;border-radius:50%;background:rgba(249,115,22,.12);color:#f97316;display:flex;align-items:center;justify-content:center;font-family:"Syne",sans-serif;font-weight:700;font-size:13px;flex-shrink:0}
.fpp-row .n{font-weight:600;font-size:14px}
.fpp-row .s{font-size:12px;color:#8b949e;margin-top:2px}
.fpp-tag{font-size:10px;border-radius:10px;padding:2px 8px;margin-left:6px;vertical-align:middle;border:1px solid #30363d;color:#8b949e}
.fpp-empty{text-align:center;color:#8b949e;font-size:13px;padding:28px 10px;line-height:1.6}
.fpp-note{font-size:12px;color:#8b949e;line-height:1.5;margin-top:14px}
.fpp-form{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.fpp-form .full{grid-column:1/-1}
.fpp-form label{display:block;font-size:12px;color:#8b949e;margin-bottom:6px;font-weight:600}
.fpp-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.fpp-err{background:rgba(248,81,73,.14);color:#f85149;border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:12px}
.fpp-ok{background:rgba(63,185,80,.14);color:#3fb950;border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:12px}
.fpp-back{background:none;border:0;color:#8b949e;cursor:pointer;font-size:13px;padding:0;margin-bottom:12px;font-family:inherit}
.fpp-back:hover{color:#f97316}
.fpp-spin{width:26px;height:26px;border:3px solid #30363d;border-top-color:#f97316;border-radius:50%;animation:fppspin .8s linear infinite;margin:24px auto}
@keyframes fppspin{to{transform:rotate(360deg)}}
`;
function injetarCss() {
  if (document.getElementById("fpp-css")) return;
  const s = document.createElement("style");
  s.id = "fpp-css"; s.textContent = CSS;
  document.head.appendChild(s);
}

// ─── painel (lista + cadastro + edição) ──────────────────────────────────
// opts: { api, modo: "gerenciar"|"escolher", titulo, onEscolher(p),
//         renderDetalhe(p, elemento) → conteúdo extra no detalhe (ex.: linha
//         do tempo), linkLinhaDoTempo (padrão true), aoMudar() }
export function montarPainel(container, opts) {
  injetarCss();
  const { api } = opts;
  const modo = opts.modo || "gerenciar";
  const st = { filtro: "ativos", busca: "", tela: "lista", atual: null, msg: "" };
  let lista = null, erro = "";

  async function carregar(forcar) {
    try { lista = await api.listar(forcar); erro = ""; }
    catch (e) { console.error(e); erro = "Não foi possível carregar os pacientes. Verifique a internet e tente de novo."; }
    render();
  }

  function filtrados() {
    const q = normalizar(st.busca);
    return (lista || []).filter((p) => {
      if (st.filtro === "ativos" && p.archived) return false;
      if (st.filtro === "arquivados" && !p.archived) return false;
      return !q || normalizar(p.name).includes(q) || normalizar(p.condition).includes(q);
    });
  }

  function htmlLista() {
    if (erro) return `<div class="fpp-err">${esc(erro)}</div><button class="fpp-btn sec" data-a="recarregar">Tentar de novo</button>`;
    if (!lista) return `<div class="fpp-spin"></div>`;
    const l = filtrados();
    const n = (f) => (lista || []).filter((p) => (f === "ativos" ? !p.archived : f === "arquivados" ? p.archived : true)).length;
    const chip = (f, r) => `<button class="fpp-chip ${st.filtro === f ? "on" : ""}" data-f="${f}">${r} (${n(f)})</button>`;
    const vazio = !lista.length
      ? `Nenhum paciente cadastrado ainda.<br>Cadastre aqui ou pelo MQ — o cadastro vale para todas as ferramentas.`
      : `Nenhum paciente encontrado${st.busca ? ` para “${esc(st.busca)}”` : ""}.`;
    return `
      ${st.msg ? `<div class="fpp-ok">${esc(st.msg)}</div>` : ""}
      <div class="fpp-tools">
        <input class="fpp-input" data-busca placeholder="Buscar por nome ou condição" value="${esc(st.busca)}" autocomplete="off">
        <button class="fpp-btn" data-a="novo">+ Novo</button>
      </div>
      <div class="fpp-chips">${chip("ativos", "Ativos")}${chip("arquivados", "Arquivados")}${chip("todos", "Todos")}</div>
      <div class="fpp-list">${l.length ? l.map((p) => `
        <button class="fpp-row" data-id="${esc(p.id)}">
          <div class="fpp-av">${esc(iniciais(p.name).replace(/\./g, "").slice(0, 2) || "?")}</div>
          <div style="flex:1;min-width:0">
            <div class="n">${esc(p.name)}${p.archived ? `<span class="fpp-tag">arquivado</span>` : ""}</div>
            <div class="s">${esc(resumo(p) || "Sem detalhes")}${p.evals?.length ? ` · ${p.evals.length} questionário(s)` : ""}</div>
          </div>
          <div style="color:#8b949e">›</div>
        </button>`).join("") : `<div class="fpp-empty">${vazio}</div>`}</div>
      <div class="fpp-note">Os pacientes são os mesmos em todas as ferramentas do Fisio+, inclusive no MQ. Arquivar só esconde da lista: nada é apagado.</div>`;
  }

  function htmlForm(p) {
    const v = p || { name: "", age: "", gender: "F", condition: "" };
    const ct = st.contato || {};
    return `
      <button class="fpp-back" data-a="voltar">‹ Voltar à lista</button>
      <div class="fpp-err" data-err hidden></div>
      <div class="fpp-form">
        <div class="full"><label>Nome do paciente *</label><input class="fpp-input" data-c="name" maxlength="120" value="${esc(v.name)}" placeholder="Nome completo"></div>
        <div><label>Idade</label><input class="fpp-input" data-c="age" type="number" min="0" max="120" inputmode="numeric" value="${v.age ? esc(v.age) : ""}"></div>
        <div><label>Sexo</label><select class="fpp-select" data-c="gender">
          <option value="F" ${v.gender !== "M" ? "selected" : ""}>Feminino</option>
          <option value="M" ${v.gender === "M" ? "selected" : ""}>Masculino</option></select></div>
        <div class="full"><label>Condição / queixa principal</label><input class="fpp-input" data-c="condition" maxlength="120" value="${esc(v.condition)}" placeholder="Ex.: LCA E — 6 meses PO"></div>
        <div><label>WhatsApp / telefone</label><input class="fpp-input" data-c="phone" type="tel" inputmode="tel" maxlength="20" value="${esc(telefoneLabel(ct.phone))}" placeholder="(79) 99999-9999"></div>
        <div><label>E-mail</label><input class="fpp-input" data-c="email" type="email" inputmode="email" maxlength="120" value="${esc(ct.email || "")}" placeholder="opcional"></div>
      </div>
      <div class="fpp-note" style="margin-top:8px">🔒 Telefone e e-mail são opcionais e protegidos: só você vê. Não aparecem no link do paciente nem no questionário.</div>
      <div class="fpp-note" style="margin-top:8px">Guarde aqui só a identificação. Evolução e dados clínicos ficam nas ferramentas.</div>
      <div class="fpp-actions">
        <button class="fpp-btn" data-a="salvar">${p ? "Salvar alterações" : (modo === "escolher" ? "Cadastrar e usar" : "Cadastrar paciente")}</button>
        ${p && modo === "escolher" ? `<button class="fpp-btn sec" data-a="usar">Usar este paciente</button>` : ""}
        ${p ? `<button class="fpp-btn ${p.archived ? "sec" : "danger"}" data-a="arquivar">${p.archived ? "Reativar" : "Arquivar"}</button>` : ""}
        ${p && opts.linkLinhaDoTempo !== false ? `<a class="fpp-btn sec" href="/pacientes/app.html#${encodeURIComponent(p.id)}">Linha do tempo ›</a>` : ""}
      </div>
      ${p && opts.renderDetalhe ? `<div data-detalhe style="margin-top:22px"></div>` : ""}`;
  }

  function render() {
    const foco = document.activeElement?.hasAttribute?.("data-busca") && container.contains(document.activeElement);
    container.innerHTML = st.tela === "lista" ? htmlLista() : htmlForm(st.atual);
    if (foco) { const i = container.querySelector("[data-busca]"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
    if (st.tela === "form" && st.atual && opts.renderDetalhe) opts.renderDetalhe(st.atual, container.querySelector("[data-detalhe]"));
  }

  function lerForm() {
    const g = (c) => container.querySelector(`[data-c="${c}"]`).value;
    return { name: g("name"), age: g("age"), gender: g("gender"), condition: g("condition"), phone: g("phone").trim(), email: g("email").trim() };
  }
  function mostrarErro(m) { const e = container.querySelector("[data-err]"); e.textContent = m; e.hidden = false; }

  async function abrirDetalhe(p) {
    st.contato = null;
    try { st.contato = p && api.contatos ? await api.contatos.doPaciente(p.id) : null; } catch (e) {}
    st.tela = "form"; st.atual = p; st.msg = ""; render(); container.scrollTop = 0;
  }
  function abrirLista(msg) { st.tela = "lista"; st.atual = null; st.contato = null; st.msg = msg || ""; render(); }
  // Grava telefone/e-mail só se mudou. Devolve "" ou um aviso.
  async function salvarContato(pid, d) {
    if (!api.contatos) return "";
    const antes = st.contato || {};
    if (telefoneLimpo(antes.phone) === telefoneLimpo(d.phone) && (antes.email || "") === d.email) return "";
    try { await api.contatos.salvarDoPaciente(pid, d); return ""; }
    catch (e) { console.error(e); return " Atenção: o telefone/e-mail não foi salvo."; }
  }

  container.addEventListener("input", (e) => {
    if (e.target.hasAttribute("data-busca")) { st.busca = e.target.value; st.msg = ""; render(); }
  });
  container.addEventListener("click", async (e) => {
    const f = e.target.closest("[data-f]");
    if (f) { st.filtro = f.dataset.f; st.msg = ""; render(); return; }
    const row = e.target.closest(".fpp-row");
    if (row) {
      const p = lista.find((x) => x.id === row.dataset.id);
      if (modo === "escolher" && p && !p.archived) { opts.onEscolher?.(p); return; }
      abrirDetalhe(p); return;
    }
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (!a) return;
    if (a === "recarregar") { lista = null; render(); carregar(true); }
    if (a === "novo") { st.tela = "form"; st.atual = null; st.contato = null; render(); container.querySelector('[data-c="name"]').value = st.busca; container.querySelector('[data-c="name"]').focus(); }
    if (a === "voltar") abrirLista();
    if (a === "usar") opts.onEscolher?.(st.atual);
    if (a === "salvar") {
      const d = lerForm();
      if (!d.name.trim()) return mostrarErro("Informe o nome do paciente.");
      if (!telefoneOk(d.phone)) return mostrarErro("Telefone inválido. Use o DDD, por exemplo (79) 99999-9999.");
      if (!emailOk(d.email)) return mostrarErro("E-mail inválido.");
      const btn = e.target.closest("button"); btn.disabled = true;
      try {
        if (st.atual) {
          const { phone, email, ...ident } = d;
          await api.atualizar(st.atual.id, ident);
          const aviso = await salvarContato(st.atual.id, d);
          lista = await api.listar();
          opts.aoMudar?.();
          abrirLista("Paciente atualizado." + aviso);
        } else {
          const p = await api.criar(d);
          const aviso = await salvarContato(p.id, d);
          lista = await api.listar();
          opts.aoMudar?.();
          if (modo === "escolher") { opts.onEscolher?.(p); return; }
          st.busca = ""; abrirLista(`${p.name} cadastrado(a).` + aviso);
        }
      } catch (err) { console.error(err); btn.disabled = false; mostrarErro("Não foi possível salvar. Verifique a internet e tente de novo."); }
    }
    if (a === "arquivar") {
      const p = st.atual, arq = !p.archived;
      if (arq && !confirm(`Arquivar ${p.name}? O paciente sai da lista de ativos, mas nada é apagado — dá para reativar quando quiser.`)) return;
      try { await api.atualizar(p.id, { archived: arq }); lista = await api.listar(); opts.aoMudar?.(); abrirLista(arq ? `${p.name} arquivado(a).` : `${p.name} reativado(a).`); }
      catch (err) { console.error(err); mostrarErro("Não foi possível salvar. Verifique a internet e tente de novo."); }
    }
  });

  render();
  carregar(false);
  return {
    abrirDetalhePorId: async (id) => { if (!lista) await carregar(false); const p = (lista || []).find((x) => x.id === id); if (p) abrirDetalhe(p); return !!p; },
    recarregar: () => carregar(true),
    render
  };
}

// Abre o painel como uma janela por cima da tela. Devolve { fechar }.
export function abrirPainel(opts) {
  injetarCss();
  const ov = document.createElement("div");
  ov.className = "fpp-overlay";
  ov.innerHTML = `<div class="fpp-sheet" role="dialog" aria-modal="true" aria-label="Pacientes">
    <div class="fpp-head"><div class="fpp-title">👥 ${esc(opts.titulo || (opts.modo === "escolher" ? "Escolher paciente" : "Pacientes"))}</div>
    <button class="fpp-x" aria-label="Fechar">✕</button></div>
    <div class="fpp-body"></div></div>`;
  document.body.appendChild(ov);
  const fechar = () => { ov.remove(); document.removeEventListener("keydown", tecla); opts.aoFechar?.(); };
  const tecla = (e) => { if (e.key === "Escape") fechar(); };
  document.addEventListener("keydown", tecla);
  ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest(".fpp-x")) fechar(); });
  const escolher = opts.onEscolher;
  const painel = montarPainel(ov.querySelector(".fpp-body"), {
    ...opts,
    onEscolher: escolher ? (p) => { fechar(); escolher(p); } : undefined
  });
  return { fechar, painel };
}
