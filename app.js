/* ZAP Almoxarifado — Desenvolvido por Josué Silveira
   Ferramentas (bipar, empréstimos), Malas, PMOC, Demandas, Cobre e Cadastros. Dados no Supabase. */
'use strict';
const SB_URL = 'https://atskixaleaivwbsanpze.supabase.co';
const SB_KEY = 'sb_publishable_zUEhhGDnnUelmNeC8ZXXnQ_7qR5ree3';
const sb = supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
const TZ = 'America/Fortaleza';

/* ---------------- utilidades ---------------- */
const $ = s => document.querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
const fmtNum = n => String(Math.round(Number(n || 0) * 1000) / 1000).replace('.', ',');
const num = v => { const n = Number(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; };
function partes(d) {
  const p = {}; new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
    .formatToParts(d).forEach(x => p[x.type] = x.value);
  return p;
}
const hojeK = () => { const p = partes(new Date()); return `${p.year}-${p.month}-${p.day}`; };
const somaDiasK = (k, n) => { const d = new Date(k + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const kBR = k => k ? k.slice(8, 10) + '/' + k.slice(5, 7) + '/' + k.slice(0, 4) : '';
function dataBR(ts, hora) {
  if (!ts) return '';
  const p = partes(new Date(ts));
  return `${p.day}/${p.month}/${p.year}` + (hora ? ` ${p.hour}:${p.minute}` : '');
}
const tsK = ts => { if (!ts) return ''; const p = partes(new Date(ts)); return `${p.year}-${p.month}-${p.day}`; };
const difDias = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
function haQuanto(ts) {
  const min = Math.round((Date.now() - new Date(ts)) / 60000);
  if (min < 60) return min + ' min';
  const h = Math.round(min / 60); if (h < 24) return h + ' h';
  const d = Math.round(h / 24); return d + (d === 1 ? ' dia' : ' dias');
}
function carimbo() { const p = partes(new Date()); return `${p.year}${p.month}${p.day}-${p.hour}${p.minute}${p.second}`; }
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

async function q(p) { const { data, error } = await p; if (error) throw new Error(traduz(error.message)); return data; }
function traduz(m) {
  m = String(m || '');
  if (/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(m)) return 'Seu acesso ainda não foi liberado pelo administrador.';
  if (/already registered/i.test(m)) return 'Este e-mail já tem conta. Use Entrar.';
  if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
  if (/duplicate key/i.test(m)) return 'Já existe um cadastro com esse código.';
  if (/row-level security/i.test(m)) return 'Sem permissão para esta ação.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem internet. Tente de novo.';
  return m;
}
async function todos(tabela, sel, filtro) {
  let out = [], de = 0;
  for (;;) {
    let pq = sb.from(tabela).select(sel || '*').range(de, de + 999);
    if (filtro) pq = filtro(pq);
    const d = await q(pq); out = out.concat(d);
    if (d.length < 1000) return out; de += 1000;
  }
}

let toastT;
function toast(msg, erro) {
  const t = $('#toast'); t.textContent = msg; t.className = erro ? 'erro' : ''; clearTimeout(toastT);
  toastT = setTimeout(() => t.className = 'oculto', erro ? 5000 : 2800);
}
function vibrar(ms) { try { navigator.vibrate && navigator.vibrate(ms || 60); } catch (e) {} }

/* Janela (folha que sobe) */
function janela(titulo, html, aoAbrir) {
  const c = $('#janela-caixa');
  c.innerHTML = `<div class="cab"><h2>${esc(titulo)}</h2><button class="fechar" aria-label="Fechar"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${html}`;
  $('#janela').classList.remove('oculto');
  c.querySelector('.fechar').onclick = fecharJanela;
  c.scrollTop = 0;
  if (aoAbrir) aoAbrir(c);
  return c;
}
function fecharJanela() { $('#janela').classList.add('oculto'); $('#janela-caixa').innerHTML = ''; }
$('#janela').addEventListener('click', e => { if (e.target.id === 'janela') fecharJanela(); });
function confirmar(texto, sim) {
  return new Promise(ok => {
    janela('Confirmar', `<p>${esc(texto)}</p><div class="linha-btns"><button class="btn" data-n>Cancelar</button><button class="btn cheio" data-s>${esc(sim || 'Confirmar')}</button></div>`, c => {
      c.querySelector('[data-n]').onclick = () => { fecharJanela(); ok(false); };
      c.querySelector('[data-s]').onclick = () => { fecharJanela(); ok(true); };
    });
  });
}
async function ocupado(btn, fn) {
  const txt = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = 'Aguarde…'; }
  try { return await fn(); }
  catch (e) { toast(traduz(e.message || e), true); console.error(e); }
  finally { if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = txt; } }
}

/* Foto: reduz para no máximo 900 px e envia ao Storage */
async function enviarFoto(arquivo, pasta, nome) {
  const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = URL.createObjectURL(arquivo); });
  const f = Math.min(1, 900 / Math.max(img.width, img.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(img.width * f); cv.height = Math.round(img.height * f);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.82));
  const caminho = `${pasta}/${String(nome).replace(/[^\w-]+/g, '_')}-${Date.now()}.jpg`;
  await q(sb.storage.from('arquivos').upload(caminho, blob, { contentType: 'image/jpeg', upsert: true }));
  return sb.storage.from('arquivos').getPublicUrl(caminho).data.publicUrl;
}
async function enviarPdf(blob, caminho) {
  await q(sb.storage.from('arquivos').upload(caminho, blob, { contentType: 'application/pdf', upsert: true }));
  return sb.storage.from('arquivos').getPublicUrl(caminho).data.publicUrl;
}

/* Assinatura no dedo */
/* Assinatura: o campo vira um botão; ao tocar, abre em tela cheia para assinar com espaço */
function ligarAssinatura(cv) {
  const rotulo = ((cv.closest('label') || {}).querySelector ? (cv.closest('label').querySelector('span') || {}).textContent : '') || 'Assinatura';
  const titulo = String(rotulo).replace(/\s*\(.*\)\s*$/, '');
  const box = document.createElement('button');
  box.type = 'button'; box.className = 'assin-box';
  cv.replaceWith(box);
  let img = '';
  const desenharBox = () => {
    box.innerHTML = img ? `<img src="${img}" alt="Assinatura">` : `<svg class="i" viewBox="0 0 24 24"><path d="M3 17c3-1 4-6 6-6s1 5 3 5 2-3 4-3 2 2 5 2M4 21h16"/></svg><span>Toque para assinar</span>`;
    box.classList.toggle('feita', !!img);
  };
  desenharBox();
  box.onclick = e => { e.preventDefault(); abrirTelaAssinatura(titulo, r => { if (r !== null) { img = r; desenharBox(); } }); };
  return { limpar() { img = ''; desenharBox(); }, usado: () => !!img, png: () => img };
}
function abrirTelaAssinatura(rotulo, fim) {
  const tela = document.createElement('div');
  tela.className = 'assin-tela';
  tela.innerHTML = `<div class="assin-topo"><b>${esc(rotulo)}</b><span class="muted">Assine com o dedo. Vire o celular para ter mais espaço.</span></div>
    <div class="assin-area"><canvas></canvas><div class="assin-linha"></div></div>
    <div class="assin-botoes"><button class="btn" data-a="cancelar">Cancelar</button><button class="btn" data-a="limpar">Limpar</button><button class="btn cheio" data-a="ok">Confirmar assinatura</button></div>`;
  document.body.appendChild(tela);
  const cv = tela.querySelector('canvas'), area = tela.querySelector('.assin-area');
  let g, usado = false, des = false;
  const dimensionar = () => {
    const ant = usado ? cv.toDataURL() : null, dpr = window.devicePixelRatio || 1, r = area.getBoundingClientRect();
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#111';
    if (ant) { const i = new Image(); i.onload = () => g.drawImage(i, 0, 0, r.width, r.height); i.src = ant; }
  };
  requestAnimationFrame(dimensionar);
  window.addEventListener('resize', dimensionar);
  try { if (document.documentElement.requestFullscreen && matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) {}
  const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.onpointerdown = e => { des = true; usado = true; cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); g.lineTo(x + .1, y + .1); g.stroke(); };
  cv.onpointermove = e => { if (!des) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); };
  cv.onpointerup = cv.onpointercancel = () => des = false;
  const fechar = res => {
    window.removeEventListener('resize', dimensionar);
    try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (e) {}
    try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
    tela.remove(); fim(res);
  };
  tela.querySelector('[data-a="cancelar"]').onclick = () => fechar(null);
  tela.querySelector('[data-a="limpar"]').onclick = () => { g.clearRect(0, 0, cv.width, cv.height); usado = false; };
  tela.querySelector('[data-a="ok"]').onclick = () => {
    if (!usado) return toast('Faça a assinatura antes de confirmar.', true);
    fechar(recortarAssinatura(cv));
  };
}
/* Recorta o espaço em branco em volta da assinatura */
function recortarAssinatura(cv) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height, d = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0 || y1 <= y0) return cv.toDataURL('image/png');
  const m = 16; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w, x1 + m); y1 = Math.min(h, y1 + m);
  const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0;
  o.getContext('2d').drawImage(cv, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}

/* ---------------- PDF ---------------- */
let LOGO_PNG = '';
async function logoPng() {
  if (LOGO_PNG) return LOGO_PNG;
  try {
    const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = 'logo.svg'; });
    const cv = document.createElement('canvas'); cv.width = 520; cv.height = Math.round(520 * (img.height || 103) / (img.width || 167));
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); LOGO_PNG = cv.toDataURL('image/png');
  } catch (e) { LOGO_PNG = ''; }
  return LOGO_PNG;
}
async function gerarPdf({ titulo, subtitulo, info, head, body, texto, assinaturas }) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 14;
  const lg = await logoPng();
  doc.setFillColor(0, 152, 65); doc.rect(0, 0, W, 4, 'F');
  if (lg) doc.addImage(lg, 'PNG', M, 9, 38, 23.5);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(28, 28, 28);
  doc.text(titulo, W - M, 17, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(94, 102, 95);
  if (subtitulo) doc.text(subtitulo, W - M, 23, { align: 'right' });
  doc.text('Emitido em ' + dataBR(new Date(), true), W - M, 28.5, { align: 'right' });
  let y = 40;
  if (info && info.length) {
    doc.autoTable({ startY: y, margin: { left: M, right: M }, theme: 'plain', styles: { fontSize: 10, cellPadding: 1.4 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 42, textColor: [94, 102, 95] } }, body: info });
    y = doc.lastAutoTable.finalY + 4;
  }
  if (head && body) {
    doc.autoTable({ startY: y, margin: { left: M, right: M }, head: [head], body, theme: 'grid',
      headStyles: { fillColor: [0, 152, 65], textColor: 255, fontStyle: 'bold' }, styles: { fontSize: 9, cellPadding: 2 },
      alternateRowStyles: { fillColor: [244, 247, 242] } });
    y = doc.lastAutoTable.finalY + 6;
  }
  if (texto) {
    doc.setFontSize(9.5); doc.setTextColor(40, 40, 40);
    const l = doc.splitTextToSize(texto, W - 2 * M);
    if (y + l.length * 4.5 > 270) { doc.addPage(); y = 20; }
    doc.text(l, M, y); y += l.length * 4.5 + 4;
  }
  if (assinaturas && assinaturas.length) {
    if (y > 235) { doc.addPage(); y = 25; }
    const larg = (W - 2 * M - 10 * (assinaturas.length - 1)) / assinaturas.length;
    assinaturas.forEach((a, i) => {
      const x = M + i * (larg + 10);
      if (a.img) {
        const pr = doc.getImageProperties ? doc.getImageProperties(a.img) : { width: 3, height: 1 };
        const esc2 = Math.min((larg - 10) / pr.width, 26 / pr.height), iw = pr.width * esc2, ih = pr.height * esc2;
        doc.addImage(a.img, 'PNG', x + (larg - iw) / 2, y + 26 - ih, iw, ih);
      }
      doc.setDrawColor(120); doc.line(x, y + 28, x + larg, y + 28);
      doc.setFontSize(9); doc.setTextColor(60); doc.text(a.label, x + larg / 2, y + 33, { align: 'center' });
    });
  }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setFontSize(8); doc.setTextColor(140);
    doc.text('ZAP Climatização — Especialista em Climatização', M, 290);
    doc.text(`Página ${i} de ${n}`, W - M, 290, { align: 'right' });
  }
  return doc.output('blob');
}

/* ---------------- estado ---------------- */
const S = { user: null, eu: null, func: [], ferr: [], malas: [], equipes: [], bitolas: [], pecas: null };
const nomeEu = () => (S.eu && S.eu.nome) || (S.user && S.user.email) || '';
const funcDe = cod => S.func.find(f => f.codigo === cod);
const ferrDe = cod => S.ferr.find(f => f.codigo === cod);
async function carregarBase() {
  const [func, ferr, malas, equipes, bitolas] = await Promise.all([
    q(sb.from('funcionarios').select('*').order('nome')),
    q(sb.from('ferramentas').select('*').order('codigo')),
    q(sb.from('malas').select('*').order('numero')),
    q(sb.from('pmoc_equipes').select('*').order('ordem')),
    q(sb.from('cobre_bitolas').select('*').order('ordem'))
  ]);
  Object.assign(S, { func, ferr, malas, equipes, bitolas });
}
async function recarregarFerr() { S.ferr = await q(sb.from('ferramentas').select('*').order('codigo')); }
async function carregarPecas(forcar) {
  if (S.pecas && !forcar) return S.pecas;
  if (!forcar) { try { const c = JSON.parse(localStorage.getItem('pecas_cache') || 'null'); if (c && Date.now() - c.t < 864e5) { S.pecas = c.d; return S.pecas; } } catch (e) {} }
  S.pecas = await todos('pecas', 'codigo,nome,unid,apelidos,foto_url,ativo', p => p.order('nome'));
  try { localStorage.setItem('pecas_cache', JSON.stringify({ t: Date.now(), d: S.pecas })); } catch (e) {}
  return S.pecas;
}
function statusTag(st) {
  const c = { 'DISPONÍVEL': 'ok', 'EM USO': 'uso', 'FIXO': 'fixo', 'DEFEITO': 'ruim', 'MANUTENÇÃO': 'alerta', 'INATIVA': '' }[st] || '';
  return `<span class="tag ${c}">${esc(st)}</span>`;
}

/* ---------------- login ---------------- */
let modoCriar = false;
function mostrarLogin(msg) {
  $('#login').classList.remove('oculto');
  $('#topo').classList.add('oculto'); $('#main').classList.add('oculto'); $('#abertura').classList.remove('oculto');
  $('#lg-msg').textContent = msg || '';
}
$('#lg-trocar').onclick = () => {
  modoCriar = !modoCriar;
  $('#lg-nome').classList.toggle('oculto', !modoCriar);
  $('#lg-entrar').textContent = modoCriar ? 'Criar conta' : 'Entrar';
  $('#lg-trocar').textContent = modoCriar ? 'Já tenho conta. Entrar' : 'Primeiro acesso? Criar minha conta';
  $('#lg-senha').autocomplete = modoCriar ? 'new-password' : 'current-password';
  $('#lg-msg').textContent = modoCriar ? 'O primeiro a criar conta vira administrador. Depois, só e-mails liberados por ele conseguem entrar.' : '';
};
$('#login').onsubmit = async e => {
  e.preventDefault();
  const email = $('#lg-email').value.trim().toLowerCase(), senha = $('#lg-senha').value, nome = $('#lg-nome').value.trim();
  const btn = $('#lg-entrar'); btn.disabled = true; $('#lg-msg').textContent = 'Aguarde…';
  try {
    if (modoCriar) {
      if (!nome) throw new Error('Escreva seu nome.');
      const { error } = await sb.auth.signUp({ email, password: senha, options: { data: { nome } } });
      if (error && !/already registered/i.test(error.message)) throw error;
    }
    const { error } = await sb.auth.signInWithPassword({ email, password: senha });
    if (error) throw error;
    await iniciar();
  } catch (er) { $('#lg-msg').textContent = traduz(er.message); }
  finally { btn.disabled = false; }
};
async function sair() { await sb.auth.signOut(); location.hash = ''; location.reload(); }

async function iniciar() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return mostrarLogin();
  S.user = data.session.user;
  const lib = await sb.rpc('eh_liberado');
  if (lib.error) return mostrarLogin(traduz(lib.error.message));
  if (!lib.data) { await sb.auth.signOut(); return mostrarLogin('Seu e-mail (' + S.user.email + ') ainda não foi liberado. Peça ao administrador para liberar em Cadastros → Usuários.'); }
  try {
    S.eu = (await q(sb.from('usuarios').select('*').eq('email', S.user.email.toLowerCase()).maybeSingle())) || { email: S.user.email };
    if (!S.eu.nome && S.user.user_metadata && S.user.user_metadata.nome && S.eu.admin) {
      await sb.from('usuarios').update({ nome: S.user.user_metadata.nome }).eq('email', S.eu.email); S.eu.nome = S.user.user_metadata.nome;
    }
    await carregarBase();
  } catch (e) { return mostrarLogin(traduz(e.message)); }
  $('#abertura').classList.add('oculto'); $('#topo').classList.remove('oculto'); $('#main').classList.remove('oculto'); $('#nav').classList.remove('oculto');
  rotear();
}

/* ---------------- navegação ---------------- */
const TELAS = {};
function rota() { const h = decodeURIComponent(location.hash.replace(/^#/, '')); const p = h.split('/'); return { tela: p[0] || 'inicio', a: p[1] || '', b: p[2] || '' }; }
function ir(h) { location.hash = h; }
async function rotear() {
  if (!S.user) return;
  const r = rota(); const fn = TELAS[r.tela] || TELAS.inicio;
  $('#voltar').classList.toggle('oculto', r.tela === 'inicio');
  $$('#nav [data-nav]').forEach(b => b.classList.toggle('ativo', b.dataset.nav === r.tela));
  window.scrollTo(0, 0); fecharJanela(); fecharCamera();
  const m = $('#main'); m.innerHTML = '<div class="carregando">Carregando…</div>';
  try { await fn(m, r); }
  catch (e) { console.error(e); m.innerHTML = `<div class="cartao"><b>Não deu para abrir.</b><p class="muted">${esc(traduz(e.message))}</p><button class="btn" onclick="rotear()">Tentar de novo</button></div>`; }
}
function titulo(t) { $('#titulo').textContent = t; document.title = t + ' · ZAP'; }
window.addEventListener('hashchange', rotear);
$('#voltar').onclick = () => { const r = rota(); if (r.b) ir(r.tela + '/' + r.a); else if (r.a && !['ferr'].includes(r.tela)) ir(r.tela); else ir(''); };
$('#recarregar').onclick = async () => { await ocupado($('#recarregar'), async () => { await carregarBase(); S.pecas = null; await rotear(); toast('Atualizado'); }); };
function abas(lista, atual, base) {
  return `<div class="abas">${lista.map(([k, t]) => `<button class="${k === atual ? 'ativo' : ''}" onclick="ir('${base}/${k}')">${t}</button>`).join('')}</div>`;
}

/* ---------------- ícones ---------------- */
const SVG = d => `<svg class="i" viewBox="0 0 24 24">${d}</svg>`;
const ICO = {
  saida: SVG('<path d="M7 17L17 7M9 7h8v8"/>'), devol: SVG('<path d="M17 7L7 17M15 17H7V9"/>'),
  cam: SVG('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  ok: SVG('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>'), alerta: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>'),
  info: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.01"/>'), x: SVG('<path d="M6 6l12 12M18 6L6 18"/>'),
  doc: SVG('<path d="M7 3h7l5 5v13H7zM14 3v5h5"/>'), mais: SVG('<path d="M12 5v14M5 12h14"/>'),
  ferr: SVG('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'),
  troca: SVG('<path d="M4 8h13l-3-3M20 16H7l3 3"/>'), emp: SVG('<path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4"/>'),
  malas: SVG('<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 12.5h18"/>'),
  pmoc: SVG('<path d="M3 16V8h11v8M14 11h4l3 3v2h-7"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>'),
  dem: SVG('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 12l2 2 4-4"/>'),
  cobre: SVG('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>'),
  ctrl: SVG('<rect x="7" y="2.5" width="10" height="19" rx="3"/><path d="M10 7h4M10 11h1M13 11h1M10 14h1M13 14h1"/>'),
  cad: SVG('<path d="M4 7h16M4 12h16M4 17h10"/>'), sair: SVG('<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>')
};
const ICONES = ICO;
const setaMov = t => `<span class="seta ${t === 'SAÍDA' ? 's' : 'd'}">${t === 'SAÍDA' ? ICO.saida : ICO.devol}</span>`;
const respHtml = (tipo, txt) => `<div class="resp ${tipo}">${tipo === 'ok' ? ICO.ok : tipo === 'erro' ? ICO.alerta : ICO.info}<div>${txt}</div></div>`;

/* ---------------- início ---------------- */
TELAS.inicio = async m => {
  titulo('Almoxarifado');
  const hoje = hojeK(), mesK = hoje.slice(0, 7);
  const [emp, dem, mu, mp, rep] = await Promise.all([
    q(sb.from('emprestimos').select('id,tecnico,previsao,ferramentas').neq('situacao', 'Devolvido')),
    q(sb.from('demandas').select('*').neq('situacao', 'Feita').order('prazo')),
    q(sb.from('malas_ultima').select('mala,data')),
    q(sb.from('malas_pendentes').select('id')),
    q(sb.from('pmoc_conferencias').select('id').gt('repor', 0).eq('entregue', 'Não'))
  ]);
  const fora = S.ferr.filter(f => f.status === 'EM USO');
  const atras = emp.filter(e => e.previsao && tsK(e.previsao) < hoje);
  const demAtr = dem.filter(d => d.prazo && d.prazo <= hoje);
  const ultMala = {}; mu.forEach(x => ultMala[x.mala] = tsK(x.data));
  const faltaMala = S.malas.filter(x => x.ativa && (ultMala[x.numero] || '').slice(0, 7) !== mesK);
  const p = partes(new Date());
  const ola = Number(p.hour) < 12 ? 'Bom dia' : Number(p.hour) < 18 ? 'Boa tarde' : 'Boa noite';
  const semana = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, weekday: 'long' }).format(new Date());
  const avisos = [];
  atras.forEach(e => avisos.push(['v', `Empréstimo atrasado com <b>${esc(e.tecnico)}</b>: ${esc(String(e.ferramentas).split('\n')[0])}`, '#ferr/emp']));
  demAtr.forEach(d => avisos.push([d.prazo < hoje ? 'v' : '', `${d.prazo < hoje ? 'Demanda vencida' : 'Demanda para hoje'}: <b>${esc(d.descricao)}</b>`, '#dem']));
  fora.filter(f => f.desde && Date.now() - new Date(f.desde) > 2 * 864e5).forEach(f => avisos.push(['', `${esc(f.descricao)} (${esc(f.codigo)}) está com <b>${esc((funcDe(f.com_funcionario) || {}).nome || '?')}</b> há ${haQuanto(f.desde)}`, '#ferr/fora']));
  if (rep.length) avisos.push(['', `${rep.length} ${rep.length === 1 ? 'item para repor' : 'itens para repor'} nos carros da PMOC`, '#pmoc']);
  const nome = S.eu && S.eu.nome ? S.eu.nome.split(' ')[0] : '';
  m.innerHTML = `
    <section class="hero">
      <h2>${ola}${nome ? ', ' + esc(nome) : ''}</h2>
      <div class="data">${semana.charAt(0).toUpperCase() + semana.slice(1)}, ${Number(p.day)} de ${MESES[Number(p.month) - 1]}</div>
      <div class="numeros">
        <button onclick="ir('ferr/fora')"><b>${fora.length}</b><span>ferramentas com a equipe</span></button>
        <button class="${atras.length ? 'alerta' : ''}" onclick="ir('ferr/emp')"><b>${emp.length}</b><span>empréstimos abertos${atras.length ? `<br><em style="font-style:normal;color:#FFB4A6">${atras.length} ${atras.length === 1 ? 'atrasado' : 'atrasados'}</em>` : ''}</span></button>
        <button class="${demAtr.length ? 'alerta' : ''}" onclick="ir('dem')"><b>${dem.length}</b><span>demandas abertas</span></button>
      </div>
    </section>
    <div class="inicio-cols"><div>${avisos.length ? `<div class="titulo-sec">Precisa de atenção <small>${avisos.length}</small></div><div class="cartao">${avisos.slice(0, 10).map(a => `<div class="aviso" onclick="location.hash='${a[2]}'"><span class="pt ${a[0]}"></span><div>${a[1]}</div></div>`).join('')}</div>` : '<div class="titulo-sec">Tudo em dia</div><div class="cartao muted">Nenhum atraso ou pendência agora.</div>'}</div>
    <div><div class="titulo-sec">Atalhos</div>
    <div class="atalhos">
      <button onclick="ir('ferr/bipar')"><span class="chip">${ICO.troca}</span><span><b>Entregar / Devolver</b><small>${fora.length} fora agora</small></span></button>
      <button onclick="ir('ferr/emp')"><span class="chip">${ICO.emp}</span><span><b>Empréstimos</b><small>${emp.length} abertos</small></span></button>
      <button onclick="ir('malas')"><span class="chip">${ICO.malas}</span><span><b>Malas</b><small>${faltaMala.length} a conferir · ${mp.length} pendências</small></span></button>
      <button onclick="ir('pmoc')"><span class="chip">${ICO.pmoc}</span><span><b>PMOC</b><small>${rep.length} para repor</small></span></button>
      <button onclick="ir('ctrl')"><span class="chip">${ICO.ctrl}</span><span><b>Controles</b><small>onde está cada controle</small></span></button>
      <button onclick="ir('cobre')"><span class="chip">${ICO.cobre}</span><span><b>Cobre</b><small>kg em metros</small></span></button>
      <button onclick="ir('cad')"><span class="chip">${ICO.cad}</span><span><b>Cadastros</b><small>ferramentas, pessoas, peças</small></span></button>
    </div></div></div>
    <p class="rodape">ZAP Almoxarifado · Desenvolvido por Josué Silveira</p>`;
};

/* ================= FERRAMENTAS ================= */
TELAS.ferr = async (m, r) => {
  const aba = r.a || 'bipar';
  titulo('Ferramentas');
  const topo = abas([['bipar', 'Entregar / Devolver'], ['fora', 'Fora agora'], ['emp', 'Empréstimos'], ['cat', 'Catálogo']], aba, 'ferr');
  await recarregarFerr();
  if (aba === 'bipar') return telaBipar(m, topo);
  if (aba === 'fora') return telaFora(m, topo);
  if (aba === 'emp') return telaEmp(m, topo);
  if (aba === 'cat') return telaCatalogo(m, topo);
};

/* Entende o texto lido: códigos de ferramenta + funcionário (código, nome ou apelido) */
function interpretarBipe(txt) {
  const tokens = norm(txt).replace(/\*/g, ' ').split(/[\s,;]+/).filter(Boolean);
  const ferrs = [], resto = [];
  tokens.forEach(t => { if (ferrDe(t) && !ferrs.includes(t)) ferrs.push(t); else resto.push(t); });
  let func = null;
  if (resto.length) {
    const tudo = resto.join(' ');
    const ativos = S.func.filter(f => f.ativo);
    const casa = (f, s) => f.codigo === s || norm(f.nome) === s || String(f.apelidos || '').split(/[,;]/).map(norm).filter(Boolean).includes(s);
    func = ativos.find(f => casa(f, tudo)) || null;
    if (!func) for (const t of resto) { func = ativos.find(f => casa(f, t)); if (func) break; }
    if (!func) { const c = ativos.filter(f => norm(f.nome).startsWith(tudo)); if (c.length === 1) func = c[0]; }
  }
  return { ferrs, func, sobra: func ? [] : resto };
}

function telaBipar(m, topo) {
  m.innerHTML = topo + `<div class="duas-col"><div>
    <div class="cartao">
      <p class="dica">Para <b>entregar</b>: digite o código da ferramenta e o nome de quem vai levar (ex.: PAR3 BAHIA).<br>Para <b>devolver</b>: digite só o código da ferramenta (ex.: PAR3).</p>
      <form class="bipar-box" id="bp-form"><input id="bp-txt" placeholder="Ex.: PAR3 BAHIA" autocomplete="off" autocapitalize="characters" enterkeyhint="send"><button class="btn cheio" type="submit">OK</button></form>
      <div class="linha-btns" style="margin-top:10px"><button class="btn" id="bp-cam">${ICO.cam} Ler etiqueta com a câmera</button></div>
      <div id="bp-resp"></div>
    </div></div><div>
    <div class="titulo-sec">Últimas entregas e devoluções</div>
    <div class="lista" id="bp-hist" style="grid-template-columns:1fr"><div class="carregando">…</div></div></div></div>`;
  const inp = $('#bp-txt'), resp = $('#bp-resp');
  const mostrar = (html, tipo) => resp.innerHTML = respHtml(tipo, html);
  async function hist() {
    const h = await q(sb.from('ferr_movimentos').select('*').order('data', { ascending: false }).limit(25));
    $('#bp-hist').innerHTML = h.length ? h.map(x => `<div class="item" style="cursor:default">${setaMov(x.tipo)}<div class="tx"><b>${esc(x.descricao)} (${esc(x.ferramenta)})</b><small>${x.tipo === 'SAÍDA' ? 'Entregue a' : 'Devolvida por'} ${esc(x.nome || '?')} · ${dataBR(x.data, true)}${x.por ? ' · ' + esc(x.por) : ''}</small></div></div>`).join('') : '<div class="vazio">Nada ainda.</div>';
  }
  async function registrar(txt) {
    const it = interpretarBipe(txt);
    if (!it.ferrs.length) { vibrar(200); return mostrar(it.sobra.length ? `Não achei a ferramenta <b>${esc(it.sobra.join(' '))}</b>.` : 'Digite o código de uma ferramenta.', 'erro'); }
    if (!it.func && it.sobra.length) { vibrar(200); return mostrar(`Não achei o funcionário <b>${esc(it.sobra.join(' '))}</b>.`, 'erro'); }
    const linhas = []; let algumOk = false;
    for (const c of it.ferrs) {
      const { data, error } = await sb.rpc('ferr_bipar', { p_ferr: c, p_func: it.func ? it.func.codigo : null, p_obs: 'via app', p_por: nomeEu() });
      if (error) linhas.push(['erro', traduz(error.message)]);
      else { linhas.push([data.ok ? 'ok' : 'erro', data.msg]); if (data.ok) algumOk = true; }
    }
    vibrar(algumOk ? 60 : 200);
    resp.innerHTML = linhas.map(l => respHtml(l[0], esc(l[1]))).join('');
    inp.value = '';
    await recarregarFerr(); hist();
  }
  // Decide se já dá para registrar ou se falta o funcionário
  function talvezRegistrar() {
    const it = interpretarBipe(inp.value);
    if (!it.ferrs.length) return;
    if (it.func) return registrar(inp.value);
    const precisaFunc = it.ferrs.some(c => (ferrDe(c) || {}).status !== 'EM USO');
    if (!precisaFunc && !it.sobra.length) return registrar(inp.value);
    mostrar(`${it.ferrs.map(c => esc((ferrDe(c) || {}).descricao || c) + ' (' + esc(c) + ')').join(', ')} está disponível. Para entregar, digite também o <b>nome do funcionário</b>.`, 'info');
  }
  $('#bp-form').onsubmit = e => {
    e.preventDefault(); if (!inp.value.trim()) return;
    const it = interpretarBipe(inp.value);
    // Leitor de código (teclado): leu só a ferramenta disponível → espera o funcionário na próxima leitura
    if (it.ferrs.length && !it.func && !it.sobra.length && it.ferrs.some(c => (ferrDe(c) || {}).status === 'DISPONÍVEL')) {
      inp.value = inp.value.trim() + ' ';
      return mostrar(`${it.ferrs.map(c => esc((ferrDe(c) || {}).descricao || c) + ' (' + esc(c) + ')').join(', ')} está disponível. Para entregar, digite também o <b>nome do funcionário</b>.`, 'info');
    }
    ocupado(null, () => registrar(inp.value));
  };
  $('#bp-cam').onclick = () => lerCodigo(v => { inp.value = (inp.value + ' ' + v).trim(); talvezRegistrar(); });
  hist();
  if (!('ontouchstart' in window)) inp.focus();
}

function telaFora(m, topo) {
  const fora = S.ferr.filter(f => f.status === 'EM USO').sort((a, b) => new Date(a.desde || 0) - new Date(b.desde || 0));
  const grupos = {};
  fora.forEach(f => (grupos[f.com_funcionario || '?'] = grupos[f.com_funcionario || '?'] || []).push(f));
  const fx = S.ferr.filter(f => ['DEFEITO', 'MANUTENÇÃO'].includes(f.status));
  m.innerHTML = topo + (fora.length ? Object.keys(grupos).sort((a, b) => ((funcDe(a) || {}).nome || a).localeCompare((funcDe(b) || {}).nome || b)).map(k => `
    <div class="lista"><div class="grupo-tit"><span>${esc((funcDe(k) || {}).nome || k)}</span><span>${grupos[k].length}</span></div>
    ${grupos[k].map(f => `<div class="item" style="cursor:default"><div class="foto" style="${f.foto_url ? `background-image:url('${esc(f.foto_url)}')` : ''}">${f.foto_url ? '' : esc(f.codigo)}</div>
      <div class="tx"><b>${esc(f.descricao)}</b><small>${esc(f.codigo)} · há ${f.desde ? haQuanto(f.desde) : '?'}</small></div>
      <div class="dir"><button class="btn peq" data-dev="${esc(f.codigo)}">Devolver</button></div></div>`).join('')}</div>`).join('')
    : '<div class="cartao vazio">Todas as ferramentas estão no almoxarifado.</div>') +
    (fx.length ? `<div class="titulo-sec">Com defeito ou em manutenção</div><div class="lista">${fx.map(f => `<div class="item" onclick="editarFerramenta('${esc(f.codigo)}')"><div class="tx"><b>${esc(f.descricao)}</b><small>${esc(f.codigo)} · ${esc(f.local)}</small></div>${statusTag(f.status)}</div>`).join('')}</div>` : '');
  $$('[data-dev]', m).forEach(b => b.onclick = () => ocupado(b, async () => {
    const { data, error } = await sb.rpc('ferr_bipar', { p_ferr: b.dataset.dev, p_func: null, p_obs: 'via app (Fora agora)', p_por: nomeEu() });
    if (error) throw error; toast(data.msg, !data.ok); await recarregarFerr(); telaFora(m, topo);
  }));
}

/* ---------- Empréstimos ---------- */
async function telaEmp(m, topo) {
  const [abertos, dev] = await Promise.all([
    q(sb.from('emprestimos').select('*').neq('situacao', 'Devolvido').order('data', { ascending: false })),
    q(sb.from('emprestimos').select('*').eq('situacao', 'Devolvido').order('data', { ascending: false }).limit(20))
  ]);
  const hoje = hojeK();
  const card = e => {
    const atr = e.situacao !== 'Devolvido' && e.previsao && tsK(e.previsao) < hoje;
    return `<div class="item" data-emp="${esc(e.id)}"><div class="tx"><b>${esc(e.tecnico)}</b><small>${esc(String(e.ferramentas || '').split('\n').join(' · '))}</small>
      <small>${dataBR(e.data)}${e.previsao ? ' → devolver ' + dataBR(e.previsao) : ''}</small></div>
      <div class="dir">${e.situacao === 'Devolvido' ? '<span class="tag ok">Devolvido</span>' : atr ? '<span class="tag ruim">Atrasado</span>' : '<span class="tag uso">Emprestado</span>'}</div></div>`;
  };
  m.innerHTML = topo + `<button class="btn cheio larg" id="emp-novo">${ICO.mais} Novo empréstimo</button>
    <div class="titulo-sec">Em aberto (${abertos.length})</div><div class="lista">${abertos.map(card).join('') || '<div class="vazio">Nenhum empréstimo aberto.</div>'}</div>
    <div class="titulo-sec">Devolvidos recentes</div><div class="lista">${dev.map(card).join('') || '<div class="vazio">—</div>'}</div>`;
  $('#emp-novo').onclick = () => novoEmprestimo(() => telaEmp(m, topo));
  const todosE = abertos.concat(dev);
  $$('[data-emp]', m).forEach(el => el.onclick = () => verEmprestimo(todosE.find(x => x.id === el.dataset.emp), () => telaEmp(m, topo)));
}

function novoEmprestimo(depois) {
  const disp = S.ferr.filter(f => f.status === 'DISPONÍVEL');
  const amanha = somaDiasK(hojeK(), 1);
  janela('Novo empréstimo', `
    <label class="campo"><span>Funcionário</span><select id="ne-func"><option value="">Escolha…</option>${S.func.filter(f => f.ativo).map(f => `<option value="${esc(f.codigo)}">${esc(f.nome)} (${esc(f.codigo)})</option>`).join('')}</select></label>
    <label class="campo"><span>Ferramentas com código (só as disponíveis)</span><input class="busca" id="ne-busca" placeholder="Buscar…"></label>
    <div class="sel-lista" id="ne-lista">${disp.map(f => `<label data-t="${esc(norm(f.codigo + ' ' + f.descricao))}"><input type="checkbox" value="${esc(f.codigo)}"><span><b>${esc(f.codigo)}</b> ${esc(f.descricao)}</span></label>`).join('') || '<div class="vazio">Nenhuma disponível.</div>'}</div>
    <label class="campo"><span>Itens sem código (um por linha, ex.: 2x Capacete)</span><textarea id="ne-div" placeholder="2x Capacete&#10;1x Farda tamanho M"></textarea></label>
    <div class="grade2"><label class="campo"><span>Devolver até</span><input type="date" id="ne-prev" value="${amanha}"></label>
    <label class="campo"><span>Entregue por</span><input id="ne-por" value="${esc(nomeEu())}"></label></div>
    <label class="campo"><span>Motivo (opcional)</span><input id="ne-mot"></label>
    <div id="ne-assbox" class="oculto"><label class="campo"><span>Assinatura de quem recebe (só para ferramentas com código)</span><canvas class="assin" id="ne-ass"></canvas></label>
    <div class="linha-btns"><button class="btn peq" id="ne-limpa">Limpar assinatura</button></div></div>
    <p class="muted" id="ne-avulso">Empréstimo avulso (itens sem código) não pede assinatura nem gera termo.</p>
    <div class="linha-btns" style="margin-top:12px"><button class="btn cheio larg" id="ne-ok">Registrar empréstimo</button></div>`, c => {
    let ass = null;
    const atualizaAss = () => {
      const comCodigo = $$('#ne-lista input:checked', c).length > 0;
      c.querySelector('#ne-assbox').classList.toggle('oculto', !comCodigo);
      c.querySelector('#ne-avulso').classList.toggle('oculto', comCodigo);
      if (comCodigo && !ass) ass = ligarAssinatura(c.querySelector('#ne-ass'));
    };
    $$('#ne-lista input', c).forEach(i => i.onchange = atualizaAss);
    c.querySelector('#ne-limpa').onclick = () => ass && ass.limpar();
    c.querySelector('#ne-busca').oninput = e => { const t = norm(e.target.value); $$('#ne-lista label', c).forEach(l => l.style.display = l.dataset.t.includes(t) ? '' : 'none'); };
    c.querySelector('#ne-ok').onclick = e => ocupado(e.target, async () => {
      const func = funcDe(c.querySelector('#ne-func').value);
      if (!func) throw new Error('Escolha o funcionário.');
      const cods = $$('#ne-lista input:checked', c).map(i => i.value);
      const div = c.querySelector('#ne-div').value.split('\n').map(s => s.trim()).filter(Boolean);
      if (!cods.length && !div.length) throw new Error('Escolha pelo menos um item.');
      if (cods.length && !(ass && ass.usado())) throw new Error('Falta a assinatura de quem recebe.');
      const id = 'EMP-' + carimbo();
      const ok = [], erros = [];
      for (const cod of cods) {
        const { data, error } = await sb.rpc('ferr_bipar', { p_ferr: cod, p_func: func.codigo, p_obs: 'Empréstimo ' + id, p_por: nomeEu() });
        if (error || !data.ok) erros.push(error ? traduz(error.message) : data.msg); else ok.push(cod);
      }
      if (!ok.length && !div.length) throw new Error(erros.join(' '));
      const linhas = ok.map(cod => `${(ferrDe(cod) || {}).descricao || cod} (${cod})`).concat(div.map(d => d + ' (sem código)'));
      const prev = c.querySelector('#ne-prev').value;
      const reg = { id, tecnico: func.nome, func_codigo: func.codigo, ferramentas: linhas.join('\n'), itens: linhas.length, codigos: ok,
        motivo: c.querySelector('#ne-mot').value.trim(), previsao: prev ? prev + 'T12:00:00-03:00' : null, situacao: 'Emprestado', entregue_por: c.querySelector('#ne-por').value.trim() };
      await q(sb.from('emprestimos').insert(reg));
      if (ok.length) try {
        const blob = await gerarPdf({ titulo: 'Termo de empréstimo', subtitulo: id,
          info: [['Funcionário', `${func.nome} (${func.codigo})`], ['Data', dataBR(new Date(), true)], ['Devolver até', prev ? kBR(prev) : '-'], ['Motivo', reg.motivo || '-'], ['Entregue por', reg.entregue_por || '-']],
          head: ['#', 'Item'], body: linhas.map((l, i) => [i + 1, l]),
          texto: 'Declaro que recebi os itens acima em perfeito estado e me responsabilizo por sua guarda e devolução na data combinada, no mesmo estado em que os recebi.',
          assinaturas: [{ label: func.nome + ' (recebeu)', img: ass.png() }, { label: (reg.entregue_por || 'Almoxarifado') + ' (entregou)' }] });
        const url = await enviarPdf(blob, `emprestimos/${id}.pdf`);
        await q(sb.from('emprestimos').update({ pdf_url: url }).eq('id', id));
      } catch (er) { toast('Empréstimo salvo, mas o PDF falhou: ' + traduz(er.message), true); }
      await recarregarFerr(); fecharJanela();
      toast(erros.length ? 'Registrado, com avisos: ' + erros.join(' ') : 'Empréstimo registrado', !!erros.length);
      depois && depois();
    });
  });
}

function verEmprestimo(e, depois) {
  if (!e) return;
  const aberto = e.situacao !== 'Devolvido';
  janela('Empréstimo', `
    <p><b>${esc(e.tecnico)}</b><br><span class="muted">${esc(e.id)} · ${dataBR(e.data, true)}</span></p>
    <div class="cartao" style="box-shadow:none;border:1px solid var(--linha);background:var(--sup2)">${esc(e.ferramentas).replace(/\n/g, '<br>')}</div>
    <p class="muted">${e.motivo ? 'Motivo: ' + esc(e.motivo) + '<br>' : ''}Devolver até: ${e.previsao ? dataBR(e.previsao) : '-'}<br>Entregue por: ${esc(e.entregue_por || '-')}
    ${!aberto ? `<br>Devolvido em ${dataBR(e.devolvido_em, true)} · recebido por ${esc(e.recebido_por || '-')}${e.obs_devolucao ? '<br>' + esc(e.obs_devolucao) : ''}` : ''}</p>
    <div class="linha-btns">${e.pdf_url ? `<a class="btn" href="${esc(e.pdf_url)}" target="_blank">${ICO.doc} Termo assinado</a>` : ''}${e.pdf_devolucao_url ? `<a class="btn" href="${esc(e.pdf_devolucao_url)}" target="_blank">${ICO.doc} Comprovante de devolução</a>` : ''}</div>
    ${aberto ? `<div class="titulo-sec">Registrar devolução</div>
      <label class="campo"><span>Recebido por</span><input id="dv-por" value="${esc(nomeEu())}"></label>
      <label class="campo"><span>Observação (estado, faltas…)</span><input id="dv-obs"></label>
      ${(e.codigos || []).length ? '<label class="campo"><span>Assinatura de quem devolve (opcional)</span><canvas class="assin" id="dv-ass"></canvas></label>' : ''}
      <button class="btn cheio larg" id="dv-ok">Confirmar devolução</button>` : ''}`, c => {
    if (!aberto) return;
    const temCod = (e.codigos || []).length > 0;
    const ass = temCod ? ligarAssinatura(c.querySelector('#dv-ass')) : { png: () => '' };
    c.querySelector('#dv-ok').onclick = ev => ocupado(ev.target, async () => {
      for (const cod of (e.codigos || [])) {
        const f = ferrDe(cod);
        if (f && f.status === 'EM USO' && (!e.func_codigo || f.com_funcionario === e.func_codigo))
          await q(sb.rpc('ferr_bipar', { p_ferr: cod, p_func: null, p_obs: 'Devolução ' + e.id, p_por: nomeEu() }));
      }
      const por = c.querySelector('#dv-por').value.trim(), obs = c.querySelector('#dv-obs').value.trim();
      const upd = { situacao: 'Devolvido', devolvido_em: new Date().toISOString(), recebido_por: por, obs_devolucao: obs };
      if (temCod) try {
        const blob = await gerarPdf({ titulo: 'Devolução de empréstimo', subtitulo: e.id,
          info: [['Funcionário', e.tecnico], ['Emprestado em', dataBR(e.data, true)], ['Devolvido em', dataBR(new Date(), true)], ['Recebido por', por || '-'], ['Observação', obs || '-']],
          head: ['#', 'Item'], body: String(e.ferramentas || '').split('\n').map((l, i) => [i + 1, l]),
          assinaturas: [{ label: e.tecnico + ' (devolveu)', img: ass.png() }, { label: (por || 'Almoxarifado') + ' (recebeu)' }] });
        upd.pdf_devolucao_url = await enviarPdf(blob, `emprestimos/${e.id}-devolucao.pdf`);
      } catch (er) { toast('PDF da devolução falhou: ' + traduz(er.message), true); }
      await q(sb.from('emprestimos').update(upd).eq('id', e.id));
      await recarregarFerr(); fecharJanela(); toast('Devolução registrada'); depois && depois();
    });
  });
}

/* ---------- Catálogo ---------- */
let FILTRO_CAT = { t: '', st: '' };
function telaCatalogo(m, topo) {
  const sts = ['', 'DISPONÍVEL', 'EM USO', 'FIXO', 'DEFEITO', 'MANUTENÇÃO', 'INATIVA'];
  m.innerHTML = topo + `<input class="busca" id="ct-b" placeholder="Buscar por código, nome, local, marca…" value="${esc(FILTRO_CAT.t)}">
    <div class="abas" style="margin-top:12px">${sts.map(s => `<button data-st="${s}" class="${FILTRO_CAT.st === s ? 'ativo' : ''}">${s || 'Todas'}</button>`).join('')}</div>
    <button class="btn larg" id="ct-novo" style="margin-bottom:14px">${ICO.mais} Nova ferramenta</button>
    <div class="lista" id="ct-l"></div>`;
  const desenhar = () => {
    const t = norm(FILTRO_CAT.t);
    const l = S.ferr.filter(f => (!FILTRO_CAT.st ? f.status !== 'INATIVA' : f.status === FILTRO_CAT.st) && norm([f.codigo, f.descricao, f.local, f.marca, f.modelo, (funcDe(f.com_funcionario) || {}).nome].join(' ')).includes(t));
    $('#ct-l').innerHTML = l.map(f => `<div class="item" data-c="${esc(f.codigo)}"><div class="foto" style="${f.foto_url ? `background-image:url('${esc(f.foto_url)}')` : ''}">${f.foto_url ? '' : esc(f.codigo)}</div>
      <div class="tx"><b>${esc(f.descricao)}</b><small>${esc(f.codigo)}${f.marca ? ' · ' + esc(f.marca) : ''}${f.status === 'EM USO' ? ' · com ' + esc((funcDe(f.com_funcionario) || {}).nome || '?') : f.local ? ' · ' + esc(f.local) : ''}</small></div>${statusTag(f.status)}</div>`).join('') || '<div class="vazio">Nada encontrado.</div>';
    $$('[data-c]', m).forEach(el => el.onclick = () => editarFerramenta(el.dataset.c, () => telaCatalogo(m, topo)));
  };
  $('#ct-b').oninput = e => { FILTRO_CAT.t = e.target.value; desenhar(); };
  $$('[data-st]', m).forEach(b => b.onclick = () => { FILTRO_CAT.st = b.dataset.st; telaCatalogo(m, topo); });
  $('#ct-novo').onclick = () => editarFerramenta(null, () => telaCatalogo(m, topo));
  desenhar();
}

async function editarFerramenta(cod, depois) {
  const f = cod ? ferrDe(cod) : { codigo: '', descricao: '', status: 'DISPONÍVEL', local: 'ALMOX', marca: '', modelo: '', serie: '', foto_url: '', observacao: '' };
  if (!f) return;
  const emUso = f.status === 'EM USO';
  const locais = [...new Set(S.ferr.map(x => x.local).filter(Boolean))].sort();
  janela(cod ? 'Ferramenta ' + cod : 'Nova ferramenta', `
    <div style="display:flex;gap:12px;align-items:center"><div class="foto" id="ef-foto" style="width:84px;height:84px;border-radius:14px;background:var(--fundo) center/cover;${f.foto_url ? `background-image:url('${esc(f.foto_url)}')` : ''}"></div>
    <label class="btn peq">${ICO.cam} Trocar foto<input type="file" accept="image/*" id="ef-arq" hidden></label></div>
    <div class="grade2"><label class="campo"><span>Código</span><input id="ef-cod" value="${esc(f.codigo)}" style="text-transform:uppercase"></label>
    <label class="campo"><span>Situação</span><select id="ef-st" ${emUso ? 'disabled' : ''}>${['DISPONÍVEL', 'FIXO', 'DEFEITO', 'MANUTENÇÃO', 'INATIVA'].concat(emUso ? ['EM USO'] : []).map(s => `<option ${s === f.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
    ${emUso ? `<p class="resp info">Está com ${esc((funcDe(f.com_funcionario) || {}).nome || '?')} desde ${dataBR(f.desde, true)}. Para mudar a situação, registre a devolução.</p>` : ''}
    <label class="campo"><span>Descrição</span><input id="ef-desc" value="${esc(f.descricao)}"></label>
    <label class="campo"><span>Local (ALMOX, PMOC 1, HWA, ZAP…)</span><input id="ef-local" list="ef-locais" value="${esc(f.local)}"><datalist id="ef-locais">${locais.map(l => `<option value="${esc(l)}">`).join('')}</datalist></label>
    <div class="grade2"><label class="campo"><span>Marca</span><input id="ef-marca" value="${esc(f.marca)}"></label><label class="campo"><span>Modelo</span><input id="ef-mod" value="${esc(f.modelo)}"></label></div>
    <label class="campo"><span>Nº de série</span><input id="ef-serie" value="${esc(f.serie)}"></label>
    <label class="campo"><span>Observação</span><input id="ef-obs" value="${esc(f.observacao)}"></label>
    <button class="btn cheio larg" id="ef-ok">Salvar</button>
    ${cod ? '<div class="titulo-sec">Últimas movimentações</div><div id="ef-mov" class="muted">…</div>' : ''}`, async c => {
    let foto = f.foto_url;
    c.querySelector('#ef-arq').onchange = ev => ocupado(null, async () => {
      const a = ev.target.files[0]; if (!a) return;
      toast('Enviando foto…');
      foto = await enviarFoto(a, 'ferramentas', c.querySelector('#ef-cod').value || 'nova');
      c.querySelector('#ef-foto').style.backgroundImage = `url('${foto}')`; toast('Foto pronta. Toque em Salvar.');
    });
    c.querySelector('#ef-ok').onclick = ev => ocupado(ev.target, async () => {
      const novo = norm(c.querySelector('#ef-cod').value).replace(/\s+/g, '');
      if (!novo) throw new Error('Preencha o código.');
      const reg = { codigo: novo, descricao: c.querySelector('#ef-desc').value.trim().toUpperCase(), local: c.querySelector('#ef-local').value.trim().toUpperCase(),
        marca: c.querySelector('#ef-marca').value.trim(), modelo: c.querySelector('#ef-mod').value.trim(), serie: c.querySelector('#ef-serie').value.trim(),
        observacao: c.querySelector('#ef-obs').value.trim(), foto_url: foto || '', atualizado_em: new Date().toISOString() };
      if (!emUso) reg.status = c.querySelector('#ef-st').value;
      if (!reg.descricao) throw new Error('Preencha a descrição.');
      if (cod) await q(sb.from('ferramentas').update(reg).eq('codigo', cod));
      else await q(sb.from('ferramentas').insert(reg));
      await recarregarFerr(); fecharJanela(); toast('Ferramenta salva'); depois ? depois() : rotear();
    });
    if (cod) {
      const mv = await q(sb.from('ferr_movimentos').select('*').eq('ferramenta', cod).order('data', { ascending: false }).limit(8));
      const el = c.querySelector('#ef-mov');
      if (el) el.innerHTML = mv.map(x => `${x.tipo === 'SAÍDA' ? 'Entregue a' : 'Devolvida por'} ${esc(x.nome || '?')} em ${dataBR(x.data, true)}`).join('<br>') || 'Sem movimentações.';
    }
  });
}

/* ---------- Câmera: lê código de barras (Code 39/128) e QR ---------- */
let camStream = null, camLoop = null;
async function lerCodigo(aoLer) {
  const cam = $('#camera'), v = $('#cam-video');
  try { camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
  catch (e) { return toast('Não consegui abrir a câmera. Libere a permissão nas configurações do navegador.', true); }
  v.srcObject = camStream; await v.play(); cam.classList.remove('oculto');
  let det = null;
  if ('BarcodeDetector' in window) { try { det = new BarcodeDetector({ formats: ['code_39', 'code_128', 'qr_code', 'ean_13'] }); } catch (e) { det = null; } }
  $('#cam-msg').textContent = det ? 'Aponte para o código da etiqueta' : 'Aponte para o QR code da etiqueta';
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
  let fim = false;
  const terminar = val => {
    if (fim) return; fim = true; fecharCamera();
    if (val) { vibrar(80); aoLer(String(val).replace(/\*/g, '').trim()); }
  };
  $('#cam-fechar').onclick = () => terminar(null);
  const passo = async () => {
    if (fim) return;
    try {
      if (v.readyState >= 2) {
        if (det) { const r = await det.detect(v); if (r.length) return terminar(r[0].rawValue); }
        else if (window.jsQR) {
          cv.width = 480; cv.height = Math.round(480 * v.videoHeight / v.videoWidth) || 360;
          g.drawImage(v, 0, 0, cv.width, cv.height);
          const r = jsQR(g.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
          if (r && r.data) return terminar(r.data);
        }
      }
    } catch (e) {}
    camLoop = setTimeout(passo, 180);
  };
  passo();
}
function fecharCamera() {
  clearTimeout(camLoop); $('#camera').classList.add('oculto');
  if (camStream) camStream.getTracks().forEach(t => t.stop()); camStream = null;
}

/* ================= MALAS ================= */
TELAS.malas = async (m, r) => {
  if (r.a) return telaMala(m, r.a);
  titulo('Malas de ferramentas');
  const [ult, pend] = await Promise.all([q(sb.from('malas_ultima').select('*')), q(sb.from('malas_pendentes').select('mala'))]);
  const U = {}; ult.forEach(x => U[x.mala] = x);
  const P = {}; pend.forEach(x => P[x.mala] = (P[x.mala] || 0) + 1);
  const mesK = hojeK().slice(0, 7);
  const ativas = S.malas.filter(x => x.ativa), inativas = S.malas.filter(x => !x.ativa);
  const feitas = ativas.filter(x => U[x.numero] && tsK(U[x.numero].data).slice(0, 7) === mesK).length;
  const linha = x => {
    const u = U[x.numero], noMes = u && tsK(u.data).slice(0, 7) === mesK;
    return `<div class="item" onclick="ir('malas/${esc(x.numero)}')"><div class="foto" style="font-size:1rem;color:var(--tinta)">${esc(x.numero)}</div>
      <div class="tx"><b>${esc(x.tecnico)}</b><small>${u ? 'Última: ' + dataBR(u.data) : 'Nunca conferida'}${P[x.numero] ? ' · ' + P[x.numero] + ' pendência(s)' : ''}</small></div>
      <div class="dir">${!x.ativa ? '<span class="tag">Inativa</span>' : noMes ? '<span class="tag ok">Conferida</span>' : '<span class="tag alerta">Conferir</span>'}</div></div>`;
  };
  m.innerHTML = `<div class="cartao"><b>${feitas} de ${ativas.length}</b> malas conferidas em ${MESES[Number(mesK.slice(5)) - 1]}.
      <div class="progresso"><div style="width:${ativas.length ? Math.round(feitas / ativas.length * 100) : 0}%"></div></div></div>
    <div class="lista">${ativas.map(linha).join('')}</div>
    ${inativas.length ? `<div class="titulo-sec">Inativas</div><div class="lista">${inativas.map(linha).join('')}</div>` : ''}
    <p class="muted">Para criar mala nova, trocar técnico ou desativar: Cadastros → Malas.</p>`;
};

async function telaMala(m, num) {
  const mala = S.malas.find(x => x.numero === num);
  if (!mala) throw new Error('Mala ' + num + ' não encontrada.');
  titulo('Mala ' + num);
  const [hist, pend] = await Promise.all([
    q(sb.from('malas_historico').select('*').eq('mala', num).order('data', { ascending: false })),
    q(sb.from('malas_pendentes').select('*').eq('mala', num).order('item'))
  ]);
  m.innerHTML = `<div class="cartao"><h2>${esc(mala.tecnico)}</h2><p class="muted" style="margin:0">${esc(mala.tecnico_completo || '')}</p>
      <div class="linha-btns" style="margin-top:12px"><button class="btn cheio" id="ml-conf">Nova conferência</button></div></div>
    <div class="titulo-sec">Pendências (${pend.length})</div>
    <div class="lista">${pend.map(p => `<div class="item" style="cursor:default"><div class="tx"><b>${esc(p.item)}</b><small>${p.possui === false ? 'Faltando' : 'Trocar'}${p.observacao ? ' · ' + esc(p.observacao) : ''} · ${dataBR(p.data)}</small></div>
      <div class="dir"><button class="btn peq" data-res="${p.id}">Resolvido</button></div></div>`).join('') || '<div class="vazio">Sem pendências.</div>'}</div>
    <div class="titulo-sec">Histórico</div>
    <div class="lista">${hist.map(h => `<div class="item" style="cursor:default"><div class="tx"><b>${dataBR(h.data, true)}</b><small>${h.itens} itens · ${h.faltando} faltando · ${h.trocar} trocar${h.conferido_por ? ' · ' + esc(h.conferido_por) : ''}</small></div>
      <div class="dir">${h.pdf_url ? `<a class="btn peq" href="${esc(h.pdf_url)}" target="_blank">PDF</a>` : ''}</div></div>`).join('') || '<div class="vazio">Nenhuma conferência ainda.</div>'}</div>`;
  $$('[data-res]', m).forEach(b => b.onclick = () => ocupado(b, async () => {
    await q(sb.from('malas_conferencias').update({ resolvido: 'Sim' }).eq('id', b.dataset.res)); toast('Pendência resolvida'); telaMala(m, num);
  }));
  $('#ml-conf').onclick = () => ocupado($('#ml-conf'), () => conferirMala(m, mala, hist[0]));
}

async function conferirMala(m, mala, ultima) {
  const base = ultima ? (await q(sb.from('malas_conferencias').select('*').eq('conferencia', ultima.conferencia).order('id'))).filter(l => !/removido/i.test(l.situacao)) : [];
  const itens = base.map(l => ({ item: l.item, marca: l.marca, obsAnt: l.observacao, faltava: l.possui === false, possui: null, trocar: false, obs: '', remover: false }));
  titulo('Conferir mala ' + mala.numero);
  const desenhar = () => {
    const feitos = itens.filter(i => i.remover || i.possui !== null).length;
    m.innerHTML = `<div class="cartao"><b>Mala ${esc(mala.numero)} — ${esc(mala.tecnico)}</b><p class="muted" style="margin:4px 0 0">${feitos} de ${itens.length} itens marcados</p>
      <div class="linha-btns" style="margin-top:10px"><button class="btn peq" id="mc-todos">Marcar todos os não marcados como "Tem"</button></div></div>
      <div class="lista">${itens.map((i, k) => `<div class="conf-item ${i.remover ? 'removido' : ''}" data-k="${k}">
        <div class="nome">${esc(i.item)} ${i.marca ? `<span class="muted">· ${esc(i.marca)}</span>` : ''} ${i.faltava ? '<span class="tag ruim">faltava</span>' : ''} ${i.novo ? '<span class="tag uso">novo</span>' : ''}</div>
        ${i.obsAnt ? `<div class="muted">Antes: ${esc(i.obsAnt)}</div>` : ''}
        <div class="ctrl"><div class="seg"><button data-p="1" class="${i.possui === true ? 'sim' : ''}">Tem</button><button data-p="0" class="${i.possui === false ? 'nao' : ''}">Falta</button></div>
          <label class="chk"><input type="checkbox" data-tr ${i.trocar ? 'checked' : ''}> Trocar</label>
          <input class="obs" data-obs placeholder="Observação" value="${esc(i.obs)}">
          <button class="btn peq perigo" data-rm>${i.remover ? 'Voltar' : 'Remover'}</button></div></div>`).join('') || '<div class="vazio">Mala sem itens. Adicione abaixo.</div>'}</div>
      <div class="cartao"><b>Adicionar item</b><div class="grade2"><label class="campo"><span>Item</span><input id="mc-ni"></label><label class="campo"><span>Marca</span><input id="mc-nm"></label></div>
        <button class="btn larg" id="mc-add">${ICO.mais} Adicionar item</button></div>
      <div class="cartao"><label class="campo"><span>Conferido por</span><input id="mc-por" value="${esc(nomeEu())}"></label>
        <label class="campo"><span>Assinatura do técnico (opcional)</span><canvas class="assin" id="mc-ass"></canvas></label>
        <div class="linha-btns"><button class="btn" id="mc-cancel">Cancelar</button><button class="btn cheio" id="mc-fim">Finalizar conferência</button></div></div>`;
    const ass = ligarAssinatura($('#mc-ass'));
    $$('.conf-item', m).forEach(el => {
      const i = itens[el.dataset.k];
      $$('[data-p]', el).forEach(b => b.onclick = () => { i.possui = b.dataset.p === '1'; desenhar(); });
      el.querySelector('[data-tr]').onchange = e => i.trocar = e.target.checked;
      el.querySelector('[data-obs]').oninput = e => i.obs = e.target.value;
      el.querySelector('[data-rm]').onclick = () => { i.remover = !i.remover; desenhar(); };
    });
    $('#mc-todos').onclick = () => { itens.forEach(i => { if (!i.remover && i.possui === null) i.possui = true; }); desenhar(); };
    $('#mc-add').onclick = () => { const n = $('#mc-ni').value.trim(); if (!n) return; itens.push({ item: n, marca: $('#mc-nm').value.trim(), possui: true, trocar: false, obs: '', remover: false, novo: true }); desenhar(); };
    $('#mc-cancel').onclick = async () => { if (await confirmar('Sair sem salvar esta conferência?', 'Sair')) telaMala(m, mala.numero); };
    $('#mc-fim').onclick = e => ocupado(e.target, async () => {
      const falta = itens.filter(i => !i.remover && i.possui === null);
      if (falta.length) throw new Error(`Faltam ${falta.length} itens sem "Tem" ou "Falta" (ex.: ${falta[0].item}).`);
      const agora = new Date(), id = 'MALA' + mala.numero + '-' + carimbo(), por = $('#mc-por').value.trim();
      const linhas = itens.map(i => {
        const sit = i.remover ? 'Removido' : !i.possui ? 'Faltando' : i.trocar ? 'Trocar' : i.novo ? 'Novo' : 'Ok';
        return { conferencia: id, data: agora.toISOString(), mala: mala.numero, tecnico: mala.tecnico, tecnico_completo: mala.tecnico_completo, item: i.item, marca: i.marca || '',
          possui: i.remover ? true : i.possui, trocar: !i.remover && i.trocar, observacao: i.obs, situacao: sit, resolvido: (sit === 'Faltando' || sit === 'Trocar') ? 'Não' : '-', conferido_por: por };
      });
      await q(sb.from('malas_conferencias').insert(linhas));
      try {
        const blob = await gerarPdf({ titulo: 'Conferência de mala ' + mala.numero, subtitulo: id,
          info: [['Técnico', mala.tecnico_completo || mala.tecnico], ['Data', dataBR(agora, true)], ['Conferido por', por || '-'],
            ['Resumo', `${linhas.filter(l => l.situacao !== 'Removido').length} itens · ${linhas.filter(l => l.situacao === 'Faltando').length} faltando · ${linhas.filter(l => l.situacao === 'Trocar').length} trocar`]],
          head: ['Item', 'Marca', 'Situação', 'Observação'], body: linhas.map(l => [l.item, l.marca, l.situacao, l.observacao]),
          assinaturas: [{ label: (mala.tecnico_completo || mala.tecnico) + ' (técnico)', img: ass.png() }, { label: (por || 'Almoxarifado') + ' (conferiu)' }] });
        const url = await enviarPdf(blob, `malas/${id}.pdf`);
        await q(sb.from('malas_conferencias').update({ pdf_url: url }).eq('conferencia', id));
      } catch (er) { toast('Conferência salva, mas o PDF falhou: ' + traduz(er.message), true); }
      toast('Conferência da mala ' + mala.numero + ' salva'); telaMala(m, mala.numero);
    });
  };
  desenhar();
}

/* ================= PMOC ================= */
TELAS.pmoc = async (m, r) => {
  if (r.a) return telaEquipe(m, r.a, r.b || 'carro');
  titulo('PMOC');
  const [ult, rep, kit] = await Promise.all([q(sb.from('pmoc_ultima').select('*')), q(sb.from('pmoc_conferencias').select('equipe').gt('repor', 0).eq('entregue', 'Não')), q(sb.from('pmoc_kit').select('equipe').eq('situacao', 'Ativo'))]);
  const U = {}; ult.forEach(x => U[x.equipe] = x);
  const cont = (l, e) => l.filter(x => x.equipe === e).length;
  m.innerHTML = `<div class="lista">${S.equipes.filter(e => e.ativa).map(e => `<div class="item" onclick="ir('pmoc/${encodeURIComponent(e.nome)}')"><div class="foto" style="color:var(--verde)">${ICO.pmoc}</div>
    <div class="tx"><b>${esc(e.nome)}</b><small>${U[e.nome] ? 'Última conferência: ' + dataBR(U[e.nome].data) + ' (' + haQuanto(U[e.nome].data) + ')' : 'Nunca conferida'}</small></div>
    <div class="dir">${cont(rep, e.nome) ? `<span class="tag alerta">${cont(rep, e.nome)} repor</span>` : ''} ${cont(kit, e.nome) ? `<span class="tag uso">${cont(kit, e.nome)} no kit</span>` : ''}</div></div>`).join('') || '<div class="vazio">Nenhuma equipe. Cadastre em Cadastros → Equipes PMOC.</div>'}</div>`;
};

async function itensDoCarro(equipe) {
  const u = (await q(sb.from('pmoc_ultima').select('*').eq('equipe', equipe)))[0];
  const linhas = u ? await q(sb.from('pmoc_conferencias').select('*').eq('conferencia', u.conferencia).order('id')) : [];
  return { ultima: u, itens: linhas.filter(l => !/removido/i.test(l.situacao)) };
}

async function telaEquipe(m, equipe, aba) {
  equipe = decodeURIComponent(equipe);
  titulo(equipe);
  const base = 'pmoc/' + encodeURIComponent(equipe);
  const topo = abas([['carro', 'No carro'], ['repor', 'Repor'], ['kit', 'Kit'], ['hist', 'Histórico']], aba, base);
  if (aba === 'carro') {
    const { ultima, itens } = await itensDoCarro(equipe);
    m.innerHTML = topo + `<button class="btn cheio larg" id="pm-conf">Nova conferência</button>
      <p class="muted">${ultima ? 'Pela última conferência (' + dataBR(ultima.data, true) + ')' : 'Ainda sem conferência.'}</p>
      <div class="lista"><table class="tab"><tr><th>Item</th><th>Tipo</th><th style="text-align:right">Qtd</th></tr>${itens.map(i => `<tr><td>${esc(i.item)}${i.codigo ? ` <span class="muted">${esc(i.codigo)}</span>` : ''}</td><td>${esc(i.tipo)}</td><td style="text-align:right">${fmtNum(i.fica)} ${esc(i.unid)}</td></tr>`).join('')}</table></div>`;
    $('#pm-conf').onclick = () => ocupado($('#pm-conf'), () => conferirPmoc(m, equipe));
  } else if (aba === 'repor') {
    const rep = await q(sb.from('pmoc_conferencias').select('*').eq('equipe', equipe).gt('repor', 0).eq('entregue', 'Não').order('data', { ascending: false }));
    m.innerHTML = topo + `<p class="muted">Itens marcados para repor nas conferências e que ainda não foram entregues ao carro.</p>
      <div class="lista">${rep.map(x => `<div class="item" style="cursor:default"><div class="tx"><b>${esc(x.item)}</b><small>${fmtNum(x.repor)} ${esc(x.unid)} · ${dataBR(x.data)}${x.codigo ? ' · cód. ' + esc(x.codigo) : ''}</small></div>
        <div class="dir"><button class="btn peq" data-ent="${x.id}">Entregue</button></div></div>`).join('') || '<div class="vazio">Nada para repor.</div>'}</div>`;
    $$('[data-ent]', m).forEach(b => b.onclick = () => ocupado(b, async () => { await q(sb.from('pmoc_conferencias').update({ entregue: 'Sim' }).eq('id', b.dataset.ent)); toast('Marcado como entregue'); telaEquipe(m, equipe, 'repor'); }));
  } else if (aba === 'kit') {
    const kit = await q(sb.from('pmoc_kit').select('*').eq('equipe', equipe).eq('situacao', 'Ativo').order('data'));
    m.innerHTML = topo + `<p class="muted">Itens que você mandou para o carro depois da última conferência. Eles entram sozinhos na próxima conferência.</p>
      <button class="btn larg" id="kt-add" style="margin-bottom:14px">${ICO.mais} Incluir item no kit</button>
      <div class="lista">${kit.map(k => `<div class="item" style="cursor:default"><div class="tx"><b>${esc(k.item)}</b><small>${fmtNum(k.qtd)} ${esc(k.unid)} · ${esc(k.tipo)} · ${dataBR(k.data)}</small></div>
        <div class="dir"><button class="btn peq perigo" data-kd="${esc(k.id)}">Tirar</button></div></div>`).join('') || '<div class="vazio">Kit vazio.</div>'}</div>`;
    $('#kt-add').onclick = () => escolherItem(async it => {
      await q(sb.from('pmoc_kit').insert({ id: 'KIT-' + norm(equipe).replace(/\W/g, '') + '-' + carimbo() + '-' + Math.random().toString(36).slice(2, 6), equipe, codigo: it.codigo || '', item: it.item, unid: it.unid || '', qtd: it.qtd, tipo: it.tipo, incluido_por: nomeEu() }));
      toast('Incluído no kit'); telaEquipe(m, equipe, 'kit');
    }, true);
    $$('[data-kd]', m).forEach(b => b.onclick = () => ocupado(b, async () => { await q(sb.from('pmoc_kit').update({ situacao: 'Cancelado' }).eq('id', b.dataset.kd)); telaEquipe(m, equipe, 'kit'); }));
  } else {
    const h = await q(sb.from('pmoc_historico').select('*').eq('equipe', equipe).order('data', { ascending: false }));
    m.innerHTML = topo + `<div class="lista">${h.map(x => `<div class="item" style="cursor:default"><div class="tx"><b>${dataBR(x.data, true)}</b><small>${x.itens} itens · ${x.repor} repor · ${x.recolhido} recolhidos${x.conferido_por ? ' · ' + esc(x.conferido_por) : ''}</small></div>
      <div class="dir">${x.pdf_url ? `<a class="btn peq" href="${esc(x.pdf_url)}" target="_blank">PDF</a>` : ''}</div></div>`).join('') || '<div class="vazio">Sem conferências.</div>'}</div>`;
  }
}

/* Busca peça no catálogo ou digita item livre */
async function escolherItem(aoEscolher, comQtd) {
  const pecas = await carregarPecas();
  janela('Escolher item', `
    <div class="abas"><button class="ativo" data-tp="Peça">Peça</button><button data-tp="Ferramenta">Ferramenta</button></div>
    <label class="campo"><span>Buscar no catálogo de peças ou escrever o nome</span><input id="ei-b" autocomplete="off" placeholder="Código ou nome"></label>
    <div class="sugest oculto" id="ei-s"></div>
    <div class="grade2">${comQtd !== false ? '<label class="campo"><span>Quantidade</span><input id="ei-q" inputmode="decimal" value="1"></label>' : ''}<label class="campo"><span>Unidade</span><input id="ei-u" placeholder="Und"></label></div>
    <button class="btn cheio larg" id="ei-ok">Incluir</button>`, c => {
    let tipo = 'Peça', escolhida = null;
    $$('[data-tp]', c).forEach(b => b.onclick = () => { tipo = b.dataset.tp; $$('[data-tp]', c).forEach(x => x.classList.toggle('ativo', x === b)); });
    const inp = c.querySelector('#ei-b'), sug = c.querySelector('#ei-s');
    inp.oninput = () => {
      escolhida = null; const t = norm(inp.value);
      if (t.length < 2) return sug.classList.add('oculto');
      const l = pecas.filter(p => p.ativo && (p.codigo.replace(/^0+/, '') === t.replace(/^0+/, '') || norm(p.nome + ' ' + p.apelidos).includes(t))).slice(0, 30);
      sug.innerHTML = l.map((p, i) => `<div data-i="${i}"><b>${esc(p.codigo)}</b> ${esc(p.nome)} <span class="muted">${esc(p.unid)}</span></div>`).join('') || '<div class="muted">Nenhuma peça. Será incluído com o nome digitado.</div>';
      sug.classList.remove('oculto');
      $$('[data-i]', sug).forEach(d => d.onclick = () => { escolhida = l[d.dataset.i]; inp.value = escolhida.nome; c.querySelector('#ei-u').value = escolhida.unid; sug.classList.add('oculto'); });
    };
    c.querySelector('#ei-ok').onclick = e => ocupado(e.target, async () => {
      const nome = inp.value.trim(); if (!nome) throw new Error('Escolha ou escreva o item.');
      const qtd = c.querySelector('#ei-q') ? num(c.querySelector('#ei-q').value) : 1;
      if (comQtd !== false && qtd <= 0) throw new Error('Quantidade inválida.');
      const unid = c.querySelector('#ei-u').value.trim() || (escolhida ? escolhida.unid : '');
      const it = { codigo: escolhida ? escolhida.codigo : '', item: nome, unid, qtd, tipo };
      fecharJanela();
      await aoEscolher(it);
    });
    inp.focus();
  });
}

async function conferirPmoc(m, equipe) {
  const { itens: carro } = await itensDoCarro(equipe);
  const kit = await q(sb.from('pmoc_kit').select('*').eq('equipe', equipe).eq('situacao', 'Ativo'));
  const chave = i => (i.codigo ? 'C' + String(i.codigo).replace(/^0+/, '') : 'N' + norm(i.item));
  const L = [], idx = {};
  carro.forEach(i => { const k = chave(i); idx[k] = L.length; L.push({ codigo: i.codigo, item: i.item, unid: i.unid, tipo: i.tipo, tinha: num(i.fica), enc: num(i.fica), recolher: 0, repor: 0, remover: false }); });
  kit.forEach(i => { const k = chave(i); if (k in idx) { L[idx[k]].tinha += num(i.qtd); L[idx[k]].enc += num(i.qtd); } else { idx[k] = L.length; L.push({ codigo: i.codigo, item: i.item, unid: i.unid, tipo: i.tipo, tinha: num(i.qtd), enc: num(i.qtd), recolher: 0, repor: 0, remover: false, doKit: true }); } });
  titulo('Conferir ' + equipe);
  const desenhar = () => {
    m.innerHTML = `<div class="cartao"><b>${esc(equipe)}</b><p class="muted" style="margin:4px 0 0">Ajuste o que foi <b>encontrado</b>. Marque o que vai <b>recolher</b> ou <b>repor</b>.</p></div>
      <div class="lista">${L.map((i, k) => `<div class="conf-item ${i.remover ? 'removido' : ''}" data-k="${k}">
        <div class="nome">${esc(i.item)} <span class="muted">${i.codigo ? esc(i.codigo) + ' · ' : ''}${esc(i.tipo)}</span> ${i.doKit ? '<span class="tag uso">kit</span>' : ''} ${i.novo ? '<span class="tag uso">novo</span>' : ''}</div>
        <div class="ctrl"><span class="bloco-num"><span class="mini">Tinha</span><b>${fmtNum(i.tinha)}</b></span>
          <span class="bloco-num"><span class="mini">Encontrado</span><input class="num" data-f="enc" inputmode="decimal" value="${fmtNum(i.enc)}"></span>
          <span class="bloco-num"><span class="mini">Recolher</span><input class="num" data-f="recolher" inputmode="decimal" value="${fmtNum(i.recolher)}"></span>
          <span class="bloco-num"><span class="mini">Repor</span><input class="num" data-f="repor" inputmode="decimal" value="${fmtNum(i.repor)}"></span>
          <button class="btn peq perigo" data-rm>${i.remover ? 'Voltar' : 'Remover'}</button></div></div>`).join('') || '<div class="vazio">Carro sem itens. Adicione abaixo.</div>'}</div>
      <button class="btn larg" id="pc-add" style="margin-bottom:14px">${ICO.mais} Adicionar item</button>
      <div class="cartao"><label class="campo"><span>Conferido por</span><input id="pc-por" value="${esc(nomeEu())}"></label>
        <label class="campo"><span>Assinatura do responsável da equipe (opcional)</span><canvas class="assin" id="pc-ass"></canvas></label>
        <div class="linha-btns"><button class="btn" id="pc-cancel">Cancelar</button><button class="btn cheio" id="pc-fim">Finalizar conferência</button></div></div>`;
    const ass = ligarAssinatura($('#pc-ass'));
    $$('.conf-item', m).forEach(el => {
      const i = L[el.dataset.k];
      $$('[data-f]', el).forEach(inp => inp.oninput = () => i[inp.dataset.f] = Math.max(0, num(inp.value)));
      el.querySelector('[data-rm]').onclick = () => { i.remover = !i.remover; desenhar(); };
    });
    $('#pc-add').onclick = () => escolherItem(it => { L.push({ codigo: it.codigo, item: it.item, unid: it.unid, tipo: it.tipo, tinha: 0, enc: it.qtd, recolher: 0, repor: 0, remover: false, novo: true }); desenhar(); });
    $('#pc-cancel').onclick = async () => { if (await confirmar('Sair sem salvar esta conferência?', 'Sair')) telaEquipe(m, encodeURIComponent(equipe), 'carro'); };
    $('#pc-fim').onclick = e => ocupado(e.target, async () => {
      const agora = new Date(), id = norm(equipe).replace(/\W/g, '') + '-' + carimbo(), por = $('#pc-por').value.trim();
      const linhas = L.map(i => {
        const recolher = i.remover ? i.enc : Math.min(i.recolher, i.enc), repor = i.remover ? 0 : i.repor;
        const fica = Math.round((i.enc - recolher + repor) * 1000) / 1000;
        const p = []; if (!i.tinha) p.push('Novo'); if (i.enc < i.tinha) p.push('Faltou ' + fmtNum(i.tinha - i.enc)); if (recolher) p.push('Recolhido'); if (repor) p.push('Repor'); if (i.remover) p.push('Removido');
        return { conferencia: id, data: agora.toISOString(), equipe, codigo: i.codigo || '', item: i.item, unid: i.unid || '', tinha: i.tinha, encontrado: i.enc, fica: i.remover ? 0 : fica,
          repor, recolhido: recolher, situacao: p.join(' / ') || 'Ok', entregue: repor ? 'Não' : '-', tipo: i.tipo || 'Peça', conferido_por: por };
      });
      if (!linhas.length) throw new Error('A conferência está vazia.');
      await q(sb.from('pmoc_conferencias').insert(linhas));
      if (kit.length) await q(sb.from('pmoc_kit').update({ situacao: 'Conferido' }).in('id', kit.map(k => k.id)));
      try {
        const blob = await gerarPdf({ titulo: 'Conferência ' + equipe, subtitulo: id,
          info: [['Equipe', equipe], ['Data', dataBR(agora, true)], ['Conferido por', por || '-'],
            ['Resumo', `${linhas.length} itens · ${linhas.filter(l => l.repor).length} repor · ${linhas.filter(l => l.recolhido).length} recolher`]],
          head: ['Item', 'Tipo', 'Tinha', 'Encontr.', 'Recolher', 'Repor', 'Fica', 'Situação'],
          body: linhas.map(l => [l.item + (l.codigo ? ' (' + l.codigo + ')' : ''), l.tipo, fmtNum(l.tinha), fmtNum(l.encontrado), fmtNum(l.recolhido), fmtNum(l.repor), fmtNum(l.fica), l.situacao]),
          assinaturas: [{ label: 'Responsável da equipe', img: ass.png() }, { label: (por || 'Almoxarifado') + ' (conferiu)' }] });
        const url = await enviarPdf(blob, `pmoc/${id}.pdf`);
        await q(sb.from('pmoc_conferencias').update({ pdf_url: url }).eq('conferencia', id));
      } catch (er) { toast('Conferência salva, mas o PDF falhou: ' + traduz(er.message), true); }
      toast('Conferência salva'); ir('pmoc/' + encodeURIComponent(equipe) + '/repor');
    });
  };
  desenhar();
}

/* ================= DEMANDAS ================= */
TELAS.dem = async (m, r) => {
  titulo('Demandas');
  const aba = r.a || 'abertas';
  const topo = abas([['abertas', 'Abertas'], ['feitas', 'Feitas']], aba, 'dem');
  const hoje = hojeK();
  const l = aba === 'abertas'
    ? await q(sb.from('demandas').select('*').neq('situacao', 'Feita').order('prazo', { nullsFirst: false }).order('id'))
    : await q(sb.from('demandas').select('*').eq('situacao', 'Feita').order('concluida_em', { ascending: false }).limit(40));
  m.innerHTML = topo + (aba === 'abertas' ? `<form class="cartao" id="dm-form"><label class="campo" style="margin-top:0"><span>Nova demanda</span><input id="dm-desc" placeholder="O que precisa ser feito?"></label>
      <div class="grade2"><label class="campo"><span>Prazo</span><input type="date" id="dm-prazo" value="${hoje}"></label>
      <label class="campo"><span>Prioridade</span><select id="dm-pri"><option>Normal</option><option>Alta</option><option>Baixa</option></select></label></div>
      <button class="btn cheio larg" type="submit">Adicionar</button></form>` : '') +
    `<div class="lista">${l.map(d => {
      const atr = d.situacao !== 'Feita' && d.prazo && d.prazo < hoje, hj = d.prazo === hoje;
      return `<div class="item" data-d="${d.id}"><div class="tx"><b>${esc(d.descricao)}</b><small>#${d.id}${d.prazo ? ' · prazo ' + kBR(d.prazo) : ''}${d.concluida_em ? ' · feita ' + dataBR(d.concluida_em) : ''}</small></div>
        <div class="dir">${d.prioridade === 'Alta' ? '<span class="tag ruim">Alta</span> ' : ''}${d.situacao === 'Feita' ? '<span class="tag ok">Feita</span>' : atr ? '<span class="tag ruim">Atrasada</span>' : hj ? '<span class="tag alerta">Hoje</span>' : ''}</div></div>`;
    }).join('') || '<div class="vazio">Nenhuma demanda.</div>'}</div>`;
  if (aba === 'abertas') $('#dm-form').onsubmit = e => { e.preventDefault(); ocupado(e.submitter, async () => {
    const desc = $('#dm-desc').value.trim(); if (!desc) throw new Error('Escreva a demanda.');
    await q(sb.from('demandas').insert({ descricao: desc, prazo: $('#dm-prazo').value || null, prioridade: $('#dm-pri').value, origem: 'App' }));
    toast('Demanda adicionada'); rotear();
  }); };
  $$('[data-d]', m).forEach(el => el.onclick = () => editarDemanda(l.find(x => String(x.id) === el.dataset.d)));
};
function editarDemanda(d) {
  const aberta = d.situacao !== 'Feita';
  janela('Demanda #' + d.id, `
    <label class="campo"><span>Descrição</span><textarea id="ed-desc">${esc(d.descricao)}</textarea></label>
    <div class="grade2"><label class="campo"><span>Prazo</span><input type="date" id="ed-prazo" value="${esc(d.prazo || '')}"></label>
    <label class="campo"><span>Prioridade</span><select id="ed-pri">${['Normal', 'Alta', 'Baixa'].map(p => `<option ${p === d.prioridade ? 'selected' : ''}>${p}</option>`).join('')}</select></label></div>
    ${aberta ? `<div class="linha-btns" style="margin-bottom:10px"><button class="btn" data-ad="1">Amanhã</button><button class="btn" data-ad="2">+2 dias</button><button class="btn" data-ad="7">+1 semana</button></div>` : ''}
    <div class="linha-btns"><button class="btn" id="ed-salvar">Salvar</button>${aberta ? '<button class="btn cheio" id="ed-feita">✓ Concluir</button>' : '<button class="btn" id="ed-reabrir">Reabrir</button>'}</div>
    <div class="linha-btns" style="margin-top:10px"><button class="btn perigo" id="ed-apagar">Apagar</button></div>`, c => {
    const salvar = extra => q(sb.from('demandas').update(Object.assign({ descricao: c.querySelector('#ed-desc').value.trim(), prazo: c.querySelector('#ed-prazo').value || null, prioridade: c.querySelector('#ed-pri').value }, extra || {})).eq('id', d.id));
    c.querySelector('#ed-salvar').onclick = e => ocupado(e.target, async () => { await salvar(); fecharJanela(); toast('Salvo'); rotear(); });
    $$('[data-ad]', c).forEach(b => b.onclick = () => ocupado(b, async () => { c.querySelector('#ed-prazo').value = somaDiasK(hojeK(), Number(b.dataset.ad)); await salvar(); fecharJanela(); toast('Adiada'); rotear(); }));
    const f = c.querySelector('#ed-feita'); if (f) f.onclick = e => ocupado(e.target, async () => { await salvar({ situacao: 'Feita', concluida_em: new Date().toISOString() }); fecharJanela(); toast('Demanda concluída'); rotear(); });
    const ra = c.querySelector('#ed-reabrir'); if (ra) ra.onclick = e => ocupado(e.target, async () => { await salvar({ situacao: 'Aberta', concluida_em: null }); fecharJanela(); rotear(); });
    c.querySelector('#ed-apagar').onclick = async () => { if (await confirmar('Apagar a demanda "' + d.descricao + '"?', 'Apagar')) ocupado(null, async () => { await q(sb.from('demandas').delete().eq('id', d.id)); toast('Apagada'); rotear(); }); };
  });
}

/* ================= COBRE ================= */
TELAS.cobre = async m => {
  titulo('Cobre');
  const b = S.bitolas;
  m.innerHTML = `<div class="cartao"><h2>Calculadora de cobre</h2>
    <label class="campo"><span>Bitola</span><select id="cb-b">${b.map((x, i) => `<option value="${i}">${esc(x.bitola)}" — ${fmtNum(x.metros_por_kg)} m por kg</option>`).join('')}</select></label>
    <div class="grade2"><label class="campo"><span>Peso (kg)</span><input id="cb-kg" inputmode="decimal" placeholder="0,000"></label>
    <label class="campo"><span>Metros</span><input id="cb-m" inputmode="decimal" placeholder="0,00"></label></div>
    <div class="cobre-res" id="cb-res">—</div><p class="muted" style="text-align:center">Digite o peso para ver os metros, ou os metros para ver o peso.</p></div>
    <div class="titulo-sec">Tabela (1 kg rende)</div>
    <div class="lista"><table class="tab"><tr><th>Bitola</th><th style="text-align:right">Metros por kg</th><th style="text-align:right">kg por metro</th></tr>
    ${b.map(x => `<tr><td>${esc(x.bitola)}"</td><td style="text-align:right">${fmtNum(x.metros_por_kg)}</td><td style="text-align:right">${fmtNum(Math.round(1000 / x.metros_por_kg) / 1000)}</td></tr>`).join('')}</table></div>
    <p class="muted">Para mudar os valores: Cadastros → Bitolas do cobre.</p>`;
  const kg = $('#cb-kg'), mt = $('#cb-m'), res = $('#cb-res'), sel = $('#cb-b');
  const f = () => num((b[sel.value] || {}).metros_por_kg);
  kg.oninput = () => { mt.value = ''; const v = num(kg.value); res.textContent = v ? fmtNum(Math.round(v * f() * 100) / 100) + ' m' : '—'; };
  mt.oninput = () => { kg.value = ''; const v = num(mt.value); res.textContent = v ? fmtNum(Math.round(v / f() * 1000) / 1000) + ' kg' : '—'; };
  sel.onchange = () => kg.value ? kg.oninput() : mt.value ? mt.oninput() : null;
};

/* ================= CADASTROS ================= */
const CADS = {
  ferr: { nome: 'Ferramentas', especial: true },
  func: { nome: 'Funcionários', tabela: 'funcionarios', chave: 'codigo', ordem: 'nome',
    campos: [['codigo', 'Código (ex.: FUN030)', 'cod'], ['nome', 'Nome (como é digitado na entrega)', 'up'], ['apelidos', 'Apelidos (separados por vírgula)'], ['ativo', 'Ativo', 'bool']],
    linha: r => [r.nome, r.codigo + (r.apelidos ? ' · ' + r.apelidos : ''), r.ativo ? '' : '<span class="tag">Inativo</span>'],
    novoCod: l => 'FUN' + String(Math.max(0, ...l.map(x => Number(String(x.codigo).replace(/\D/g, '')) || 0)) + 1).padStart(3, '0') },
  malas: { nome: 'Malas', tabela: 'malas', chave: 'numero', ordem: 'numero',
    campos: [['numero', 'Número da mala (ex.: 22)', 'mala'], ['tecnico', 'Técnico (nome curto)'], ['tecnico_completo', 'Técnico (nome completo)'], ['ativa', 'Ativa', 'bool']],
    linha: r => ['Mala ' + r.numero + ' — ' + r.tecnico, r.tecnico_completo, r.ativa ? '' : '<span class="tag">Inativa</span>'] },
  pecas: { nome: 'Peças (lista da PMOC)', tabela: 'pecas', chave: 'codigo', ordem: 'nome', grande: true,
    campos: [['codigo', 'Código do Max', 'txt'], ['nome', 'Nome'], ['unid', 'Unidade (Und, m, kg…)'], ['apelidos', 'Apelidos para a busca'], ['foto_url', 'Foto', 'foto'], ['ativo', 'Ativa', 'bool']],
    linha: r => [r.nome, r.codigo + ' · ' + r.unid, r.ativo ? '' : '<span class="tag">Inativa</span>'] },
  equipes: { nome: 'Equipes PMOC', tabela: 'pmoc_equipes', chave: 'nome', ordem: 'ordem', apagar: true,
    campos: [['nome', 'Nome da equipe', 'up'], ['ordem', 'Ordem na lista', 'num'], ['ativa', 'Ativa', 'bool']],
    linha: r => [r.nome, 'Ordem ' + r.ordem, r.ativa ? '' : '<span class="tag">Inativa</span>'] },
  bitolas: { nome: 'Bitolas do cobre', tabela: 'cobre_bitolas', chave: 'bitola', ordem: 'ordem', apagar: true,
    campos: [['bitola', 'Bitola (ex.: 1/4)'], ['metros_por_kg', 'Metros por kg', 'num'], ['ordem', 'Ordem', 'num']],
    linha: r => [r.bitola + '"', fmtNum(r.metros_por_kg) + ' m por kg', ''] },
  usuarios: { nome: 'Usuários do app', tabela: 'usuarios', chave: 'email', ordem: 'email', apagar: true, admin: true,
    campos: [['email', 'E-mail', 'email'], ['nome', 'Nome'], ['admin', 'Administrador (pode liberar outros)', 'bool']],
    linha: r => [r.nome || r.email, r.email, r.admin ? '<span class="tag ok">Admin</span>' : ''] }
};
TELAS.cad = async (m, r) => {
  if (!r.a) {
    titulo('Cadastros');
    m.innerHTML = `<div class="lista">${Object.entries(CADS).filter(([, c]) => !c.admin || (S.eu && S.eu.admin)).map(([k, c]) => `<div class="item" onclick="ir('cad/${k}')"><div class="tx"><b>${esc(c.nome)}</b></div><svg class="i" viewBox="0 0 24 24" style="color:var(--suave)"><path d="M9 6l6 6-6 6"/></svg></div>`).join('')}</div>
      <div class="cartao"><b>Minha conta</b><p class="muted">${esc(S.user.email)}${S.eu && S.eu.admin ? ' · administrador' : ''}</p>
      <label class="campo"><span>Nova senha</span><input type="password" id="cd-senha" minlength="6" autocomplete="new-password"></label>
      <div class="linha-btns"><button class="btn" id="cd-trocar">Trocar senha</button><button class="btn perigo" onclick="sair()">Sair</button></div></div>`;
    $('#cd-trocar').onclick = e => ocupado(e.target, async () => {
      const s = $('#cd-senha').value; if (s.length < 6) throw new Error('A senha precisa de pelo menos 6 caracteres.');
      const { error } = await sb.auth.updateUser({ password: s }); if (error) throw error; $('#cd-senha').value = ''; toast('Senha trocada');
    });
    return;
  }
  const cfg = CADS[r.a]; if (!cfg) return ir('cad');
  titulo(cfg.nome);
  if (cfg.especial) { await recarregarFerr(); return telaCatalogo(m, '<p class="muted">Toque numa ferramenta para editar, trocar foto, local ou situação.</p>'); }
  const lista = cfg.grande ? await carregarPecas(true) : await q(sb.from(cfg.tabela).select('*').order(cfg.ordem));
  m.innerHTML = `<input class="busca" id="cd-b" placeholder="Buscar…"><button class="btn cheio larg" id="cd-novo" style="margin:12px 0 14px">${ICO.mais} Novo cadastro</button>
    <div class="lista" id="cd-l"></div>${cfg.grande ? '<p class="muted">Mostrando até 100. Use a busca.</p>' : ''}`;
  const desenhar = () => {
    const t = norm($('#cd-b').value);
    const l = lista.filter(x => !t || norm(Object.values(x).join(' ')).includes(t)).slice(0, cfg.grande ? 100 : 1000);
    $('#cd-l').innerHTML = l.map(x => { const [a, b, c] = cfg.linha(x); return `<div class="item" data-k="${esc(x[cfg.chave])}"><div class="tx"><b>${esc(a)}</b><small>${esc(b || '')}</small></div><div class="dir">${c || ''}</div></div>`; }).join('') || '<div class="vazio">Nada encontrado.</div>';
    $$('[data-k]', m).forEach(el => el.onclick = () => editarCadastro(cfg, lista.find(x => String(x[cfg.chave]) === el.dataset.k)));
  };
  $('#cd-b').oninput = desenhar;
  $('#cd-novo').onclick = () => { const novo = {}; cfg.campos.forEach(([k, , t]) => novo[k] = t === 'bool' ? true : t === 'num' ? 0 : ''); if (cfg.novoCod) novo[cfg.chave] = cfg.novoCod(lista); editarCadastro(cfg, novo, true); };
  desenhar();
};
function editarCadastro(cfg, reg, novo) {
  janela((novo ? 'Novo — ' : '') + cfg.nome, cfg.campos.map(([k, rot, t]) => {
    if (t === 'bool') return `<label class="chk" style="margin:10px 0;display:flex"><input type="checkbox" data-c="${k}" ${reg[k] ? 'checked' : ''}> ${esc(rot)}</label>`;
    if (t === 'foto') return `<div style="display:flex;gap:12px;align-items:center;margin:10px 0"><div class="foto" id="cf-foto" style="width:70px;height:70px;border-radius:12px;background:var(--fundo) center/cover;${reg[k] ? `background-image:url('${esc(reg[k])}')` : ''}"></div><label class="btn peq">${ICO.cam} Trocar foto<input type="file" accept="image/*" id="cf-arq" hidden></label><input type="hidden" data-c="${k}" value="${esc(reg[k] || '')}"></div>`;
    return `<label class="campo"><span>${esc(rot)}</span><input data-c="${k}" ${t === 'num' ? 'inputmode="decimal"' : t === 'email' ? 'type="email"' : ''} value="${esc(t === 'num' ? fmtNum(reg[k]) : reg[k] == null ? '' : reg[k])}" ${!novo && k === cfg.chave && cfg.tabela === 'usuarios' ? 'readonly' : ''}></label>`;
  }).join('') + `<div class="linha-btns" style="margin-top:12px">${!novo && cfg.apagar ? '<button class="btn perigo" id="cf-apagar">Apagar</button>' : ''}<button class="btn cheio" id="cf-ok">Salvar</button></div>
    ${cfg.tabela === 'usuarios' && novo ? '<p class="muted">Depois de liberar, a pessoa abre o app, toca em "Primeiro acesso" e cria a senha com este mesmo e-mail.</p>' : ''}`, c => {
    const arq = c.querySelector('#cf-arq');
    if (arq) arq.onchange = ev => ocupado(null, async () => {
      const a = ev.target.files[0]; if (!a) return; toast('Enviando foto…');
      const url = await enviarFoto(a, cfg.tabela, reg[cfg.chave] || 'novo');
      c.querySelector('[data-c="foto_url"]').value = url; c.querySelector('#cf-foto').style.backgroundImage = `url('${url}')`; toast('Foto pronta. Toque em Salvar.');
    });
    c.querySelector('#cf-ok').onclick = e => ocupado(e.target, async () => {
      const o = {};
      cfg.campos.forEach(([k, , t]) => {
        const el = c.querySelector(`[data-c="${k}"]`);
        let v = t === 'bool' ? el.checked : el.value.trim();
        if (t === 'num') v = num(v);
        if (t === 'up' || t === 'cod') v = String(v).toUpperCase();
        if (t === 'cod') v = v.replace(/\s+/g, '');
        if (t === 'mala') v = String(v).replace(/\D/g, '').padStart(2, '0');
        if (t === 'email') v = v.toLowerCase();
        o[k] = v;
      });
      if (!String(o[cfg.chave] || '').trim() || o[cfg.chave] === '00') throw new Error('Preencha ' + cfg.campos[0][1].toLowerCase() + '.');
      if (novo) await q(sb.from(cfg.tabela).insert(o));
      else await q(sb.from(cfg.tabela).update(o).eq(cfg.chave, reg[cfg.chave]));
      if (cfg.tabela === 'pecas') { S.pecas = null; localStorage.removeItem('pecas_cache'); }
      await carregarBase(); fecharJanela(); toast('Salvo'); rotear();
    });
    const ap = c.querySelector('#cf-apagar');
    if (ap) ap.onclick = async () => {
      if (cfg.tabela === 'usuarios' && reg.email === (S.user.email || '').toLowerCase()) return toast('Você não pode apagar o próprio acesso.', true);
      if (await confirmar('Apagar "' + reg[cfg.chave] + '"?', 'Apagar')) ocupado(null, async () => { await q(sb.from(cfg.tabela).delete().eq(cfg.chave, reg[cfg.chave])); await carregarBase(); toast('Apagado'); rotear(); });
    };
  });
}


/* ================= CONTROLES DE AR-CONDICIONADO ================= */
const SIT_CTRL = ['No almoxarifado', 'Com técnico', 'No cliente', 'Em manutenção', 'Defeito', 'Perdido', 'Inativo'];
const tagCtrl = s => `<span class="tag ${{ 'No almoxarifado': 'ok', 'Com técnico': 'uso', 'No cliente': 'fixo', 'Em manutenção': 'alerta', 'Defeito': 'ruim', 'Perdido': 'ruim', 'Inativo': '' }[s] || ''}">${esc(s)}</span>`;
const CTRL = { lista: [], tipos: [], busca: '', tipo: '', sit: '' };
const nomeCtrl = c => `${c.tipo} nº ${c.numero}`;
const modelosCtrl = () => [...new Set(CTRL.lista.map(c => c.modelo).filter(Boolean))].sort();
const normNum = v => String(v || '').trim().replace(/^0+(?=\d)/, '').toUpperCase();
/* Guarda número com 2 dígitos (01, 02…), igual às etiquetas */
const numCtrl = v => { const n = normNum(v); return /^\d$/.test(n) ? '0' + n : n; };

TELAS.ctrl = async m => {
  titulo('Controles');
  const [tipos, lista] = await Promise.all([
    q(sb.from('controles_tipos').select('*').order('ordem')),
    todos('controles', '*', p => p.order('tipo').order('numero'))
  ]);
  CTRL.tipos = tipos; CTRL.lista = lista;
  const ativos = tipos.filter(t => t.ativo);
  const resumo = [];
  ativos.forEach(t => {
    const doTipo = lista.filter(c => c.tipo === t.nome && c.situacao !== 'Inativo');
    const mods = [...new Set(doTipo.map(c => c.modelo || ''))].sort();
    (mods.length ? mods : ['']).forEach(md => {
      const l = doTipo.filter(c => (c.modelo || '') === md);
      resumo.push({ t: t.nome + (md ? ' · ' + md : ''), total: l.length, almox: l.filter(c => c.situacao === 'No almoxarifado').length, fora: l.filter(c => ['Com técnico', 'No cliente'].includes(c.situacao)).length });
    });
  });
  m.innerHTML = `
    <div class="duas-col"><div>
      <div class="cartao">
        <label class="campo" style="margin-top:0"><span>Número do controle</span>
          <div class="bipar-box"><input id="ct-num" inputmode="numeric" placeholder="Ex.: 25" autocomplete="off" value="${esc(CTRL.busca)}"><button class="btn cheio" id="ct-ir">Buscar</button></div></label>
        <div id="ct-res"></div>
      </div>
      <div class="linha-btns" style="margin-bottom:14px"><button class="btn" id="ct-novo">${ICO.mais} Novo controle</button><button class="btn" id="ct-lote">${ICO.mais} Cadastrar vários</button></div>
      <div class="titulo-sec">Resumo por tipo</div>
      <div class="lista" style="grid-template-columns:1fr"><table class="tab"><tr><th>Tipo</th><th style="text-align:right">Total</th><th style="text-align:right">No almox.</th><th style="text-align:right">Fora</th></tr>
        ${resumo.map(r => `<tr><td>${esc(r.t)}</td><td style="text-align:right"><b>${r.total}</b></td><td style="text-align:right">${r.almox}</td><td style="text-align:right">${r.fora}</td></tr>`).join('')}</table></div>
    </div><div>
      <div class="titulo-sec">Todos os controles <small id="ct-qtd"></small></div>
      <div class="abas">${[''].concat(ativos.map(t => t.nome)).map(t => `<button data-tp="${esc(t)}" class="${CTRL.tipo === t ? 'ativo' : ''}">${esc(t || 'Todos')}</button>`).join('')}</div>
      <label class="campo" style="margin-top:0"><select id="ct-sit"><option value="">Qualquer situação</option>${SIT_CTRL.map(s => `<option ${CTRL.sit === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <div class="lista" id="ct-l"></div>
    </div></div>`;

  const desenharLista = () => {
    const l = lista.filter(c => (!CTRL.tipo || c.tipo === CTRL.tipo) && (!CTRL.sit || c.situacao === CTRL.sit))
      .sort((a, b) => a.tipo.localeCompare(b.tipo) || (Number(a.numero) - Number(b.numero)) || a.numero.localeCompare(b.numero));
    $('#ct-qtd').textContent = l.length;
    $('#ct-l').innerHTML = l.slice(0, 400).map(c => `<div class="item" data-id="${c.id}"><div class="foto" style="color:var(--tinta)">${esc(c.numero)}</div>
      <div class="tx"><b>${esc(nomeCtrl(c))}</b><small>${c.modelo ? esc(c.modelo) + ' · ' : ''}${esc(c.onde || '-')} · ${['Com técnico', 'No cliente'].includes(c.situacao) ? 'saiu' : 'desde'} ${dataBR(c.desde)}</small></div>${tagCtrl(c.situacao)}</div>`).join('') || '<div class="vazio">Nenhum controle cadastrado com esse filtro.</div>';
    $$('#ct-l [data-id]').forEach(el => el.onclick = () => moverControle(lista.find(c => String(c.id) === el.dataset.id)));
  };
  const buscar = () => {
    const n = normNum($('#ct-num').value); CTRL.busca = $('#ct-num').value;
    const r = $('#ct-res');
    if (!n) { r.innerHTML = ''; return; }
    const achados = lista.filter(c => normNum(c.numero) === n);
    if (!achados.length) { r.innerHTML = respHtml('erro', `Nenhum controle com o número <b>${esc(n)}</b>. Confira o número ou cadastre em "Novo controle".`); return; }
    r.innerHTML = achados.map(c => `<div class="cartao" style="box-shadow:none;border:1px solid var(--linha);background:var(--sup2);margin:12px 0 0">
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><b style="font-size:1.05rem">${esc(nomeCtrl(c))}</b>${c.modelo ? `<div class="muted">Modelo ${esc(c.modelo)}</div>` : ''}
      <div style="font-size:1.25rem;font-weight:800;margin-top:6px;letter-spacing:-.01em">${esc(c.onde || '-')}</div>
      <div class="muted">${['Com técnico', 'No cliente'].includes(c.situacao) ? 'Saiu em ' + dataBR(c.desde) + ' (há ' + haQuanto(c.desde) + ')' : 'Desde ' + dataBR(c.desde)}${c.observacao ? ' · ' + esc(c.observacao) : ''}</div></div>${tagCtrl(c.situacao)}</div>
      <div class="linha-btns" style="margin-top:12px"><button class="btn cheio" data-mv="${c.id}">${c.situacao === 'No almoxarifado' ? 'Registrar saída' : 'Mudar local'}</button></div></div>`).join('');
    $$('[data-mv]', r).forEach(b => b.onclick = () => moverControle(lista.find(c => String(c.id) === b.dataset.mv)));
  };
  $('#ct-ir').onclick = buscar;
  $('#ct-num').onkeydown = e => { if (e.key === 'Enter') buscar(); };
  $('#ct-num').oninput = () => { if (!$('#ct-num').value.trim()) $('#ct-res').innerHTML = ''; };
  $$('[data-tp]', m).forEach(b => b.onclick = () => { CTRL.tipo = b.dataset.tp; $$('[data-tp]', m).forEach(x => x.classList.toggle('ativo', x === b)); desenharLista(); });
  $('#ct-sit').onchange = e => { CTRL.sit = e.target.value; desenharLista(); };
  $('#ct-novo').onclick = () => novoControle(false);
  $('#ct-lote').onclick = () => novoControle(true);
  desenharLista(); if (CTRL.busca) buscar();
};

/* Lugares já usados, para sugerir ao digitar */
function sugestoesOnde() {
  const s = new Set(['ALMOX']);
  CTRL.lista.forEach(c => c.onde && s.add(c.onde));
  S.func.filter(f => f.ativo).forEach(f => s.add(f.nome));
  return [...s].sort();
}

function novoControle(lote) {
  const tipos = CTRL.tipos.filter(t => t.ativo);
  janela(lote ? 'Cadastrar vários controles' : 'Novo controle', `
    <label class="campo"><span>Tipo</span><select id="nc-tipo">${tipos.map(t => `<option>${esc(t.nome)}</option>`).join('')}</select></label>
    ${lote ? `<div class="grade2"><label class="campo"><span>Do número</span><input id="nc-de" inputmode="numeric" placeholder="1"></label><label class="campo"><span>Até o número</span><input id="nc-ate" inputmode="numeric" placeholder="50"></label></div>`
      : `<label class="campo"><span>Número do controle</span><input id="nc-num" inputmode="numeric" placeholder="Ex.: 25"></label>`}
    <label class="campo"><span>Modelo (ex.: One Key, K-1028E)</span><input id="nc-mod" list="nc-mods"><datalist id="nc-mods">${modelosCtrl().map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
    <label class="campo"><span>Onde está agora</span><input id="nc-onde" list="nc-lugares" value="ALMOX"><datalist id="nc-lugares">${sugestoesOnde().map(l => `<option value="${esc(l)}">`).join('')}</datalist></label>
    <label class="campo"><span>Situação</span><select id="nc-sit">${SIT_CTRL.filter(s => s !== 'Inativo').map(s => `<option>${s}</option>`).join('')}</select></label>
    <button class="btn cheio larg" id="nc-ok">${lote ? 'Cadastrar controles' : 'Cadastrar controle'}</button>`, c => {
    c.querySelector('#nc-ok').onclick = e => ocupado(e.target, async () => {
      const modelo = c.querySelector('#nc-mod').value.trim();
      const tipo = c.querySelector('#nc-tipo').value, onde = c.querySelector('#nc-onde').value.trim() || 'ALMOX', situacao = c.querySelector('#nc-sit').value;
      let nums = [];
      if (lote) {
        const de = parseInt(c.querySelector('#nc-de').value, 10), ate = parseInt(c.querySelector('#nc-ate').value, 10);
        if (!(de > 0) || !(ate >= de)) throw new Error('Preencha "do número" e "até o número" (o segundo maior ou igual ao primeiro).');
        if (ate - de > 999) throw new Error('No máximo 1.000 controles por vez.');
        for (let i = de; i <= ate; i++) nums.push(numCtrl(i));
      } else {
        const n = numCtrl(c.querySelector('#nc-num').value); if (!n) throw new Error('Preencha o número do controle.'); nums = [n];
      }
      const ja = new Set(CTRL.lista.filter(x => x.tipo === tipo).map(x => normNum(x.numero)));
      const novos = nums.filter(n => !ja.has(normNum(n)));
      if (!novos.length) throw new Error(nums.length === 1 ? `O ${tipo} nº ${nums[0]} já está cadastrado.` : 'Todos esses números já estão cadastrados.');
      const agora = new Date().toISOString();
      const criados = [];
      for (let i = 0; i < novos.length; i += 500) {
        const d = await q(sb.from('controles').insert(novos.slice(i, i + 500).map(n => ({ tipo, numero: n, modelo, onde, situacao, desde: agora }))).select('id'));
        criados.push(...d);
      }
      await q(sb.from('controles_movimentos').insert(criados.map(x => ({ controle_id: x.id, situacao, onde, observacao: 'Cadastro', por: nomeEu() }))));
      fecharJanela();
      toast(novos.length === 1 ? 'Controle cadastrado' : `${novos.length} controles cadastrados${nums.length > novos.length ? ` (${nums.length - novos.length} já existiam)` : ''}`);
      rotear();
    });
  });
}

async function moverControle(ct) {
  if (!ct) return;
  const fora = s => ['Com técnico', 'No cliente'].includes(s);
  const sitInicial = ct.situacao === 'No almoxarifado' ? 'No cliente' : ct.situacao;
  const ondeInicial = ct.situacao === 'No almoxarifado' ? '' : (ct.onde || '');
  janela(nomeCtrl(ct) + (ct.modelo ? ' · ' + ct.modelo : ''), `
    <p style="margin:0 0 4px">Agora: <b>${esc(ct.onde || '-')}</b> ${tagCtrl(ct.situacao)}</p>
    <p class="muted" style="margin:0">${fora(ct.situacao) ? 'Saiu em' : 'Desde'} ${dataBR(ct.desde)}${fora(ct.situacao) && ct.desde ? ' (há ' + haQuanto(ct.desde) + ')' : ''}</p>
    <label class="campo"><span>Para onde vai</span><select id="mv-sit">${SIT_CTRL.map(s => `<option ${s === sitInicial ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <label class="campo"><span id="mv-onde-rot">Nome do cliente</span><input id="mv-onde" list="mv-lugares" value="${esc(ondeInicial)}" placeholder="Digite o nome" autocomplete="off"><datalist id="mv-lugares">${sugestoesOnde().map(l => `<option value="${esc(l)}">`).join('')}</datalist></label>
    <label class="campo"><span id="mv-data-rot">Data que saiu</span><input type="date" id="mv-data" value="${hojeK()}" max="${hojeK()}"></label>
    <label class="campo"><span>Observação (opcional)</span><input id="mv-obs" value="${esc(ct.observacao || '')}"></label>
    <div class="linha-btns">${ct.situacao !== 'No almoxarifado' ? '<button class="btn" id="mv-almox">Voltou para o almoxarifado</button>' : ''}<button class="btn cheio" id="mv-ok">Salvar</button></div>
    <details style="margin-top:14px"><summary class="muted" style="cursor:pointer">Corrigir tipo, número ou modelo</summary>
      <label class="campo"><span>Modelo</span><input id="mv-mod" list="mv-mods" value="${esc(ct.modelo || '')}"><datalist id="mv-mods">${modelosCtrl().map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
      <div class="grade2"><label class="campo"><span>Tipo</span><select id="mv-tipo">${CTRL.tipos.map(t => `<option ${t.nome === ct.tipo ? 'selected' : ''}>${esc(t.nome)}</option>`).join('')}</select></label>
      <label class="campo"><span>Número</span><input id="mv-num" value="${esc(ct.numero)}"></label></div></details>
    <div class="titulo-sec">Histórico</div><div id="mv-hist" class="muted">Carregando…</div>`, async c => {
    const sel = c.querySelector('#mv-sit'), onde = c.querySelector('#mv-onde');
    const ajustar = () => {
      const v = sel.value;
      c.querySelector('#mv-onde-rot').textContent = v === 'No cliente' ? 'Nome do cliente' : v === 'Com técnico' ? 'Nome do técnico' : 'Onde vai ficar';
      c.querySelector('#mv-data-rot').textContent = fora(v) ? 'Data que saiu' : 'Data';
      if (v === 'No almoxarifado' && !onde.value.trim()) onde.value = 'ALMOX';
      if (fora(v) && onde.value.trim() === 'ALMOX') onde.value = '';
    };
    sel.onchange = ajustar; ajustar();
    setTimeout(() => { if (!onde.value) onde.focus(); }, 250);
    const quando = () => { const d = c.querySelector('#mv-data').value; return !d || d === hojeK() ? new Date().toISOString() : d + 'T12:00:00-03:00'; };
    const salvar = async (situacao, lugar, obs) => {
      if (fora(situacao) && !lugar) throw new Error(situacao === 'No cliente' ? 'Digite o nome do cliente.' : 'Digite o nome do técnico.');
      const tipo = c.querySelector('#mv-tipo').value, numero = numCtrl(c.querySelector('#mv-num').value) || ct.numero;
      const mudouLugar = situacao !== ct.situacao || lugar !== (ct.onde || '');
      const upd = { situacao, onde: lugar, observacao: obs, tipo, numero, modelo: c.querySelector('#mv-mod').value.trim() };
      const dt = quando();
      if (mudouLugar) upd.desde = dt;
      await q(sb.from('controles').update(upd).eq('id', ct.id));
      if (mudouLugar) await q(sb.from('controles_movimentos').insert({ controle_id: ct.id, data: dt, situacao, onde: lugar, observacao: obs, por: nomeEu() }));
      fecharJanela(); toast(mudouLugar ? `Controle nº ${numero}: ${lugar || situacao}` : 'Salvo'); rotear();
    };
    c.querySelector('#mv-ok').onclick = e => ocupado(e.target, () => salvar(sel.value, onde.value.trim(), c.querySelector('#mv-obs').value.trim()));
    const va = c.querySelector('#mv-almox'); if (va) va.onclick = e => ocupado(e.target, () => salvar('No almoxarifado', 'ALMOX', ''));
    const h = await q(sb.from('controles_movimentos').select('*').eq('controle_id', ct.id).order('data', { ascending: false }).limit(15));
    const el = c.querySelector('#mv-hist');
    if (el) el.innerHTML = h.map(x => `${dataBR(x.data, true)}: <b style="color:var(--tinta)">${esc(x.onde || '-')}</b> (${esc(x.situacao)})${x.observacao ? ' · ' + esc(x.observacao) : ''}${x.por ? ' · ' + esc(x.por) : ''}`).join('<br>') || 'Sem histórico.';
  });
}

CADS.ctrltipos = { nome: 'Tipos de controle', tabela: 'controles_tipos', chave: 'nome', ordem: 'ordem', apagar: true,
  campos: [['nome', 'Nome do tipo (ex.: Universal KT901)'], ['ordem', 'Ordem na lista', 'num'], ['ativo', 'Ativo', 'bool']],
  linha: r => [r.nome, 'Ordem ' + r.ordem, r.ativo ? '' : '<span class="tag">Inativo</span>'] };
/* ================= início do app ================= */
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { S.user = null; } });
iniciar();
