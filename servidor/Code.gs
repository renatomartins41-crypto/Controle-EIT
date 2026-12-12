/**
 * Controle E&I — servidor da equipe (versão 7: integrantes, perfis e várias obras).
 * Cada obra fica numa aba própria (registros = Cluster 8; registros_<obra> = demais). A aba Obras lista as obras.
 *
 * Instalação: Planilha Google > Extensões > Apps Script > cole este código > Salvar >
 * Implantar > Nova implantação > App da Web (Executar como: Eu · Quem pode acessar: Qualquer pessoa).
 *
 * Integrantes: aba "Integrantes" (criada sozinha). O PRIMEIRO acesso pelo app, com a aba vazia,
 * vira o Administrador com o código que ele digitar. Depois, só o administrador adiciona pessoas
 * (pelo app, em Ajustes > Integrantes, ou digitando linhas na aba).
 * Perfis: Administrador (tudo) · Técnico (cadastra e dá avanço, não exclui) · Consulta (só vê e tira relatórios).
 * Ativo = "Não" bloqueia a pessoa na próxima sincronização.
 */
const ABA = 'registros';
const ABA_INT = 'Integrantes';
const PERFIS = ['Administrador', 'Técnico', 'Consulta'];

function doGet() {
  return saida({ ok: true, msg: 'Servidor do Controle E&I ativo' });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const p = JSON.parse(e.postData.contents);
    const shI = abaInt();
    let eu = acharIntegrante(shI, p.codigo);
    if (!eu && p.action === 'login' && lerInt(shI).length === 0) eu = primeiroAdmin(shI, p.codigo, p.nome);
    if (!eu) return saida({ ok: false, acesso: false, erro: 'Código de acesso não encontrado' });
    if (!eu.ativo) return saida({ ok: false, acesso: false, erro: 'Acesso desativado pelo administrador' });
    const voce = { nome: eu.nome, perfil: eu.perfil };
    const obras = listarObras();
    if (p.action === 'login') return saida({ ok: true, eu: voce, obras: obras });
    if (p.action === 'obras') return saida({ ok: true, eu: voce, obras: obras });
    if (p.action === 'obra') {
      if (eu.perfil !== 'Administrador') return saida({ ok: false, erro: 'Só o administrador cria obras', eu: voce });
      const o = p.nova || {};
      if (!/^[a-z0-9-]{2,40}$/.test(String(o.id || ''))) return saida({ ok: false, erro: 'Identificação da obra inválida' });
      if (!obras.some(x => x.id === o.id)) abaObras().appendRow([o.id, String(o.nome || o.id).trim(), new Date(), eu.nome]);
      return saida({ ok: true, eu: voce, obras: listarObras() });
    }
    if (p.action === 'pull') return saida(Object.assign(pull(abaReg(p.obra), Number(p.since) || 0), { eu: voce, obras: obras }));
    if (p.action === 'push') {
      if (eu.perfil === 'Consulta') return saida({ ok: false, erro: 'Seu perfil é de consulta: não envia alterações', eu: voce });
      return saida(Object.assign(push(abaReg(p.obra), p.records || [], eu), { eu: voce }));
    }
    if (p.action === 'membros' || p.action === 'membro') {
      if (eu.perfil !== 'Administrador') return saida({ ok: false, erro: 'Só o administrador gerencia integrantes', eu: voce });
      if (p.action === 'membro') salvarMembro(shI, p.membro || {}, eu);
      return saida({ ok: true, eu: voce, membros: lerInt(shI).map(m => ({ nome: m.nome, codigo: m.codigo, perfil: m.perfil, ativo: m.ativo })) });
    }
    return saida({ ok: false, erro: 'Ação desconhecida' });
  } catch (err) {
    return saida({ ok: false, erro: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Integrantes ---------- */
function abaInt() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ABA_INT);
  if (!sh) {
    sh = ss.insertSheet(ABA_INT, 0);
    sh.appendRow(['Nome', 'Código de acesso', 'Perfil', 'Ativo', 'Incluído em', 'Incluído por']);
    sh.setFrozenRows(1);
    sh.getRange('C2:C500').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(PERFIS).build());
    sh.getRange('D2:D500').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Sim', 'Não']).build());
    sh.getRange('B2:B500').setNumberFormat('@');
  }
  return sh;
}
function lerInt(sh) {
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 4).getValues().map((v, i) => ({
    linha: i + 2, nome: String(v[0]).trim(), codigo: String(v[1]).trim().toUpperCase(),
    perfil: PERFIS.indexOf(String(v[2]).trim()) >= 0 ? String(v[2]).trim() : 'Consulta',
    ativo: String(v[3]).trim().toLowerCase() !== 'não' && String(v[3]).trim().toLowerCase() !== 'nao'
  })).filter(m => m.codigo);
}
function acharIntegrante(sh, codigo) {
  const c = String(codigo || '').trim().toUpperCase();
  if (!c) return null;
  return lerInt(sh).filter(m => m.codigo === c)[0] || null;
}
function primeiroAdmin(sh, codigo, nome) {
  const c = String(codigo || '').trim().toUpperCase();
  if (c.length < 4) return null;
  sh.appendRow([String(nome || 'Administrador').trim(), c, 'Administrador', 'Sim', new Date(), 'primeiro acesso']);
  return { nome: String(nome || 'Administrador').trim(), codigo: c, perfil: 'Administrador', ativo: true };
}
function novoCodigo(sh) {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', usados = lerInt(sh).map(m => m.codigo);
  let c;
  do { c = ''; for (let i = 0; i < 6; i++) c += letras.charAt(Math.floor(Math.random() * letras.length)); } while (usados.indexOf(c) >= 0);
  return c;
}
function salvarMembro(sh, m, admin) {
  const perfil = PERFIS.indexOf(m.perfil) >= 0 ? m.perfil : 'Técnico';
  const nome = String(m.nome || '').trim();
  const atual = m.codigo ? acharIntegrante(sh, m.codigo) : null;
  if (atual) {
    if (atual.codigo === admin.codigo && (perfil !== 'Administrador' || m.ativo === false)) throw new Error('Você não pode rebaixar ou desativar o próprio acesso');
    sh.getRange(atual.linha, 1, 1, 4).setValues([[nome || atual.nome, atual.codigo, perfil, m.ativo === false ? 'Não' : 'Sim']]);
  } else {
    if (!nome) throw new Error('Informe o nome');
    sh.appendRow([nome, novoCodigo(sh), perfil, 'Sim', new Date(), admin.nome]);
  }
}

/* ---------- Obras ---------- */
function abaObras() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Obras');
  if (!sh) { sh = ss.insertSheet('Obras'); sh.appendRow(['id', 'Nome da obra', 'Criada em', 'Criada por']); sh.appendRow(['cluster-8', 'Cluster 8', new Date(), 'padrão']); sh.setFrozenRows(1); }
  return sh;
}
function listarObras() {
  const sh = abaObras(), n = sh.getLastRow();
  return n < 2 ? [] : sh.getRange(2, 1, n - 1, 2).getValues().filter(v => v[0]).map(v => ({ id: String(v[0]).trim(), nome: String(v[1] || v[0]).trim() }));
}

/* ---------- Registros ---------- */
function abaReg(obra) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const nome = !obra || obra === 'cluster-8' ? ABA : ABA + '_' + String(obra).replace(/[^a-z0-9-]/g, '').slice(0, 40);
  let sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.appendRow(['id', 'modulo', 'tag', 'srv', 'atualizado_por', 'atualizado_em', 'json']);
    sh.setFrozenRows(1);
  }
  return sh;
}
function ler(sh) {
  const n = sh.getLastRow();
  return n > 1 ? sh.getRange(2, 1, n - 1, 7).getValues() : [];
}
function push(sh, recs, eu) {
  const vals = ler(sh), idx = {}, now = Date.now();
  vals.forEach((v, i) => { idx[v[0]] = i; });
  recs.forEach(r => {
    const i = idx[r.id];
    const velho = i === undefined ? null : JSON.parse(vals[i][6]);
    // Nome de quem fez: vem do código de acesso, não do que foi digitado no aparelho
    Object.keys(r.et || {}).forEach(k => {
      const x = velho && velho.et ? velho.et[k] : null;
      if (!x || (r.et[k].at || 0) > (x.at || 0)) r.et[k].by = eu.nome;
    });
    // Técnico não exclui: a exclusão é desfeita e o cadastro do servidor volta para o aparelho
    if (eu.perfil !== 'Administrador' && r.ref && r.ref._del && !(velho && velho.ref && velho.ref._del)) {
      r.ref = velho ? velho.ref : Object.assign({}, r.ref, { _del: undefined });
      delete r.ref._del;
      r.refAt = now;
    }
    const m = velho ? merge(velho, r) : r;
    m.srv = now;
    delete m.dirty;
    const row = [m.id, m.mod, (m.ref && m.ref.tag) || '', now, eu.nome, new Date(now), JSON.stringify(m)];
    if (i === undefined) { idx[m.id] = vals.length; vals.push(row); } else vals[i] = row;
  });
  if (vals.length) sh.getRange(2, 1, vals.length, 7).setValues(vals);
  return { ok: true, n: recs.length, now: now };
}
function pull(sh, since) {
  const now = Date.now();
  return { ok: true, now: now, records: ler(sh).filter(v => Number(v[3]) > since).map(v => JSON.parse(v[6])) };
}

/* Mesma regra do app: cadastro e cada etapa ficam com a versão mais recente. */
function merge(a, b) {
  if (!a) return b; if (!b) return a;
  const r = { id: a.id, mod: a.mod, ref: a.ref, refAt: a.refAt || 0, et: {}, upd: Math.max(a.upd || 0, b.upd || 0) };
  if (a.ex || b.ex) r.ex = 1;
  if ((b.refAt || 0) > (a.refAt || 0)) { r.ref = b.ref; r.refAt = b.refAt; }
  const ea = a.et || {}, eb = b.et || {};
  Object.keys(Object.assign({}, ea, eb)).forEach(k => {
    const x = ea[k], y = eb[k];
    r.et[k] = !x ? y : !y ? x : ((y.at || 0) > (x.at || 0) ? y : x);
  });
  return r;
}

function saida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
