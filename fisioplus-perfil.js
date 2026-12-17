/* ════════════════════════════════════════════════════════════════════════
   Fisio+ — perfil do profissional nos relatórios e na página do paciente
   Um único lugar para montar cabeçalho, rodapé e links (WhatsApp etc.),
   usado pelo app principal, Testes Funcionais e Marcha Lab.

   O perfil público fica em profiles/{uid} (só o que o profissional marcou
   para aparecer). Guardamos uma cópia no aparelho para funcionar offline.
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  const CACHE_KEY = "fp_perfil_publico_v1";

  const esc = (v) => String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  // Só aceita logo como imagem embutida (gerada pelo próprio app).
  const safeLogo = (src) =>
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(String(src || "")) ? src : "";

  // WhatsApp: só dígitos; número brasileiro sem DDI ganha o 55.
  function waNumber(v) {
    let d = String(v || "").replace(/\D/g, "");
    if (!d) return "";
    if (d.length === 10 || d.length === 11) d = "55" + d;
    return d.length >= 12 && d.length <= 15 ? d : "";
  }
  function waLink(v, text) {
    const n = waNumber(v);
    if (!n) return "";
    return `https://wa.me/${n}${text ? "?text=" + encodeURIComponent(text) : ""}`;
  }
  // Exibição: (79) 99999-9999
  function phoneLabel(v) {
    let d = String(v || "").replace(/\D/g, "");
    if (d.startsWith("55") && (d.length === 12 || d.length === 13)) d = d.slice(2);
    if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return String(v || "");
  }
  function instaHandle(v) {
    let s = String(v || "").trim();
    s = s.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
    return /^[A-Za-z0-9._]{1,30}$/.test(s) ? s : "";
  }
  function siteUrl(v) {
    let s = String(v || "").trim();
    if (!s) return "";
    if (!/^https?:\/\//i.test(s)) s = "https://" + s;
    try { const u = new URL(s); return u.protocol === "https:" || u.protocol === "http:" ? u.href : ""; } catch (_) { return ""; }
  }
  const siteLabel = (v) => String(v || "").replace(/^https?:\/\//i, "").replace(/\/$/, "");
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());

  function hasAny(p) {
    return !!(p && (p.displayName || p.clinicName || p.logo || p.crefito));
  }

  // Lista de contatos (só os preenchidos e válidos).
  function contacts(p) {
    const out = [];
    if (!p) return out;
    if (waNumber(p.whatsapp)) out.push({ k: "whatsapp", label: phoneLabel(p.whatsapp), href: waLink(p.whatsapp) });
    if (emailOk(p.email)) out.push({ k: "email", label: p.email.trim(), href: "mailto:" + p.email.trim() });
    if (instaHandle(p.instagram)) out.push({ k: "instagram", label: "@" + instaHandle(p.instagram), href: "https://instagram.com/" + instaHandle(p.instagram) });
    if (siteUrl(p.site)) out.push({ k: "site", label: siteLabel(p.site), href: siteUrl(p.site) });
    return out;
  }

  /* ─── Cabeçalho de relatório ─────────────────────────────────────────── */
  function headerHtml(p) {
    if (!hasAny(p)) return "";
    const logo = safeLogo(p.logo);
    const title = p.clinicName || p.displayName || "";
    const sub = p.clinicName ? [p.displayName, p.specialty].filter(Boolean).join(" · ") : (p.specialty || "");
    return `<div class="fp-rep-head">
      ${logo ? `<div class="fp-rep-logo"><img src="${logo}" alt="Logomarca"></div>` : ""}
      <div class="fp-rep-id">
        ${title ? `<div class="fp-rep-title">${esc(title)}</div>` : ""}
        ${sub ? `<div class="fp-rep-sub">${esc(sub)}</div>` : ""}
      </div>
    </div>`;
  }

  /* ─── Rodapé de relatório (com linha para assinar à mão) ─────────────── */
  function footerHtml(p) {
    if (!hasAny(p)) return "";
    const c = contacts(p);
    const addr = p.address ? `<div class="fp-rep-addr">${esc(p.address)}</div>` : "";
    return `<div class="fp-rep-foot">
      <div class="fp-rep-sign">
        <div class="fp-rep-line"></div>
        <div class="fp-rep-signname">${esc(p.displayName || "")}</div>
        ${p.crefito ? `<div class="fp-rep-crefito">CREFITO ${esc(p.crefito)}</div>` : ""}
        ${p.specialty ? `<div class="fp-rep-crefito">${esc(p.specialty)}</div>` : ""}
      </div>
      <div class="fp-rep-contacts">
        ${p.clinicName ? `<div><b>${esc(p.clinicName)}</b></div>` : ""}
        ${addr}
        ${c.map((x) => `<div><a href="${esc(x.href)}" target="_blank" rel="noopener">${esc(x.label)}</a></div>`).join("")}
      </div>
    </div>`;
  }

  /* ─── Enviar o plano pelo WhatsApp (o profissional escolhe o contato) ── */
  // Sem número: abre o WhatsApp com a mensagem pronta e o profissional
  // escolhe o contato. Com o telefone do paciente, ver whatsUrl em fp-pacientes.js.
  function planMessage(patientName, link, profName) {
    const first = String(patientName || "").trim().split(/\s+/)[0] || "";
    return `Olá${first ? ", " + first : ""}! 👋\n\nSeu plano de exercícios domiciliares está pronto. É só abrir o link:\n${link}\n\nToque em cada exercício para ver a foto e como fazer. Qualquer dúvida, me chame.` +
      (profName ? `\n\n${profName}` : "");
  }
  function shareWhatsUrl(text) {
    return "https://wa.me/?text=" + encodeURIComponent(text);
  }

  /* ─── Cartão do profissional na página do paciente ───────────────────── */
  function patientCardHtml(p, patientName) {
    if (!hasAny(p)) return "";
    const logo = safeLogo(p.logo);
    const msg = `Olá${p.displayName ? ", " + p.displayName : ""}! Sou ${patientName || "seu paciente"} e estou com o meu plano de exercícios do Fisio+.`;
    const wa = waLink(p.whatsapp, msg);
    const others = contacts(p).filter((x) => x.k !== "whatsapp");
    return `<div class="fp-pro-card">
      ${logo ? `<div class="fp-rep-logo"><img src="${logo}" alt="Logomarca"></div>` : ""}
      <div class="fp-pro-info">
        ${p.clinicName ? `<div class="fp-pro-clinic">${esc(p.clinicName)}</div>` : ""}
        <div class="fp-pro-name">${esc(p.displayName || "")}${p.crefito ? ` <span>· CREFITO ${esc(p.crefito)}</span>` : ""}</div>
        ${p.specialty ? `<div class="fp-pro-spec">${esc(p.specialty)}</div>` : ""}
        ${p.address ? `<div class="fp-pro-spec">📍 ${esc(p.address)}</div>` : ""}
        ${others.length ? `<div class="fp-pro-links">${others.map((x) => `<a href="${esc(x.href)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join("")}</div>` : ""}
      </div>
      ${wa ? `<a class="fp-wa-btn" href="${esc(wa)}" target="_blank" rel="noopener"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z"/></svg>Falar no WhatsApp</a>` : ""}
    </div>`;
  }

  /* ─── Estilos (injetados uma vez) ────────────────────────────────────── */
  const CSS = `
  .fp-rep-head{display:flex;align-items:center;gap:14px;padding:14px 0 16px;margin-bottom:6px;border-bottom:1px solid var(--fp-border,#30363d)}
  .fp-rep-logo{flex:0 0 auto;background:#fff;border-radius:10px;padding:6px;display:flex;align-items:center;justify-content:center;max-width:120px;height:64px}
  .fp-rep-logo img{max-width:108px;max-height:52px;object-fit:contain;display:block}
  .fp-rep-title{font-family:"Syne","DM Sans",sans-serif;font-weight:800;font-size:1.1rem;line-height:1.2}
  .fp-rep-sub{color:var(--fp-text-muted,#8b949e);font-size:.88rem;margin-top:2px}
  .fp-rep-foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:18px;margin-top:28px;padding-top:16px;border-top:1px solid var(--fp-border,#30363d);font-size:.86rem;break-inside:avoid}
  .fp-rep-sign{min-width:220px}
  .fp-rep-line{border-bottom:1px solid currentColor;opacity:.6;height:34px;margin-bottom:6px;width:240px;max-width:100%}
  .fp-rep-signname{font-weight:700}
  .fp-rep-crefito{color:var(--fp-text-muted,#8b949e);font-size:.82rem}
  .fp-rep-contacts{text-align:right;color:var(--fp-text-muted,#8b949e);line-height:1.5}
  .fp-rep-contacts b{color:var(--fp-text,#e6edf3)}
  .fp-rep-contacts a{color:inherit;text-decoration:none}
  .fp-rep-addr{max-width:260px;margin-left:auto}
  .fp-pro-card{display:flex;flex-wrap:wrap;align-items:center;gap:14px;background:var(--fp-surface,#161b22);border:1px solid var(--fp-border,#30363d);border-radius:16px;padding:16px;margin:0 0 24px}
  .fp-pro-info{flex:1;min-width:180px}
  .fp-pro-clinic{font-family:"Syne","DM Sans",sans-serif;font-weight:800;font-size:1.05rem}
  .fp-pro-name{font-weight:600;font-size:.95rem}
  .fp-pro-name span{font-weight:400;color:var(--fp-text-muted,#8b949e);font-size:.85rem}
  .fp-pro-spec{color:var(--fp-text-muted,#8b949e);font-size:.85rem}
  .fp-pro-links{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:6px;font-size:.85rem}
  .fp-pro-links a{color:var(--fp-accent,#f97316);text-decoration:none}
  .fp-wa-btn{display:inline-flex;align-items:center;gap:8px;background:#25D366;color:#06371b;font-weight:700;text-decoration:none;padding:11px 16px;border-radius:10px;font-size:.92rem;white-space:nowrap}
  .fp-wa-btn:hover{filter:brightness(1.05)}
  @media (max-width:520px){.fp-rep-contacts{text-align:left}.fp-rep-addr{margin-left:0}.fp-wa-btn{width:100%;justify-content:center}}
  @media print{.fp-rep-head,.fp-rep-foot{border-color:#999}.fp-rep-contacts b{color:#000}.fp-rep-contacts,.fp-rep-crefito,.fp-rep-sub{color:#333}}
  `;
  function injectCss() {
    if (document.getElementById("fp-perfil-css")) return;
    const s = document.createElement("style");
    s.id = "fp-perfil-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ─── Carregar o perfil (Firestore compat ou cache local) ────────────── */
  function cached(uid) {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      return c && c.uid === uid ? c.profile : null;
    } catch (_) { return null; }
  }
  function remember(uid, profile) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ uid, profile })); } catch (_) {}
  }
  // db: instância compat (firebase.firestore()). Devolve o perfil ou null.
  async function loadCompat(db, uid) {
    if (!uid) return null;
    const local = cached(uid);
    if (!db) return local;
    try {
      const d = await db.collection("profiles").doc(uid).get();
      const p = d.exists ? d.data() : null;
      remember(uid, p);
      return p;
    } catch (_) {
      return local;
    }
  }

  injectCss();
  window.FPPerfil = { esc, safeLogo, waNumber, waLink, phoneLabel, instaHandle, siteUrl, emailOk, contacts, hasAny,
    headerHtml, footerHtml, patientCardHtml, loadCompat, remember, cached, planMessage, shareWhatsUrl };
})();

/* ─── Sessão em cache (abre o hub e os módulos na hora) ──────────────────
   Guarda no aparelho só o necessário para desenhar a tela (nome, papel,
   status, perfil). A conferência real com o Firebase continua acontecendo
   em segundo plano; se a sessão não valer mais, a tela volta ao login.
   É apagada ao sair da conta. */
(function () {
  const KEY = "fp_sessao_v1";
  const FIELDS = ["name", "email", "role", "status", "tipo", "crefito", "profile"];
  function get() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "null");
      return s && s.uid && s.data ? s : null;
    } catch (_) { return null; }
  }
  function set(uid, data) {
    if (!uid || !data) return;
    const d = {};
    FIELDS.forEach((k) => { if (data[k] !== undefined) d[k] = data[k]; });
    try { localStorage.setItem(KEY, JSON.stringify({ uid, data: d, at: Date.now() })); } catch (_) {}
  }
  function clear() { try { localStorage.removeItem(KEY); } catch (_) {} }
  function liberado(data) { return !!data && (data.status === "approved" || data.role === "admin"); }
  window.FPSessao = { get, set, clear, liberado };
})();
