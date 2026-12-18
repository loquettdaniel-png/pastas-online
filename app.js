/* Pastas Online — seus documentos organizados em pastas. Tudo fica salvo neste aparelho. */
'use strict';
(() => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const COLORS = ['#3d5afe', '#12b5a6', '#22c55e', '#f59f00', '#f97316', '#f0506e', '#ec4899', '#8b5cf6', '#0ea5e9', '#64748b'];
const ACCENTS = ['#3d5afe', '#12a594', '#e5484d', '#8b5cf6', '#f76b15', '#0c8ce9', '#d6409f', '#30a46c'];
const EMOJIS = ['', '💻', '🐍', '📚', '✏️', '📝', '💡', '🧠', '🎮', '🎵', '🎨', '📷', '🎬', '⚽', '🏋️', '🧪', '📐', '🌎', '🗣️', '❤️', '⭐', '🔒', '💰', '🛒', '🍳', '✈️', '🏠', '📅', '🧩', '🚀', '🌱', '🐾'];
const coll = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/* ---------- armazenamento (IndexedDB, com localStorage de reserva) ---------- */
let S = { items: {}, set: { theme: 'auto', acc: ACCENTS[0], sort: 'nome' } };
const idb = {
  db: null,
  open() { return new Promise((res, rej) => { try { const r = indexedDB.open('pastas-online', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(this.db = r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); },
  get(k) { return new Promise((res, rej) => { const q = this.db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  put(k, v) { return new Promise((res, rej) => { const t = this.db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
};
let saveT = null;
const persist = () => { clearTimeout(saveT); saveT = null; const json = JSON.stringify(S); if (idb.db) idb.put('S', JSON.parse(json)).catch(() => {}); try { localStorage.setItem('pastas-online', json); } catch (e) {} };
const save = () => { clearTimeout(saveT); saveT = setTimeout(persist, 300); };
async function load() {
  try { await idb.open(); const v = await idb.get('S'); if (v && v.items) S = v; } catch (e) {}
  if (!Object.keys(S.items).length) { try { const v = JSON.parse(localStorage.getItem('pastas-online') || 'null'); if (v && v.items) S = v; } catch (e) {} }
  S.set = Object.assign({ theme: 'auto', acc: ACCENTS[0], sort: 'nome' }, S.set || {});
  if (!S.seeded) seed();
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
}

/* ---------- itens ---------- */
const I = id => S.items[id];
const all = () => Object.values(S.items);
const alive = it => { for (let x = it; x; x = x.parent ? I(x.parent) : null) if (x.trashed) return false; return true; };
const kids = pid => all().filter(it => (it.parent || null) === (pid || null) && !it.trashed);
const sorted = list => list.slice().sort((a, b) => S.set.sort === 'recentes' ? b.updated - a.updated : coll.compare(a.name || 'Sem título', b.name || 'Sem título'));
const path = id => { const out = []; for (let x = I(id); x && x.parent; x = I(x.parent)) { const p = I(x.parent); if (!p) break; out.unshift(p); } return out; };
const desc = id => { const out = []; const st = [id]; while (st.length) { const c = st.pop(); for (const it of all()) if (it.parent === c) { out.push(it); st.push(it.id); } } return out; };
const counts = fid => { const k = kids(fid); return { f: k.filter(x => x.type === 'folder').length, d: k.filter(x => x.type === 'note').length }; };
const deepCount = fid => desc(fid).filter(x => x.type === 'note' && !x.trashed).length;
const nm = it => it.name || (it.type === 'note' ? 'Sem título' : 'Pasta sem nome');
const touch = it => { it.updated = Date.now(); };
const mk = (type, parent, extra = {}) => { const it = Object.assign({ id: uid(), type, name: '', parent: parent || null, created: Date.now(), updated: Date.now() }, type === 'folder' ? { color: COLORS[0], icon: '' } : { html: '', text: '' }, extra); S.items[it.id] = it; save(); return it; };
const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
const ctxt = c => [c.f && plural(c.f, 'pasta', 'pastas'), c.d && plural(c.d, 'documento', 'documentos')].filter(Boolean).join(' · ') || 'Vazia';

/* ---------- pastas com senha ---------- */
const LOCK = '🔒', U = new Set();
const needsLock = f => f && f.type === 'folder' && (f.lock || f.icon === LOCK);
// pasta trancada mais de fora que ainda não foi aberta com a senha (inclui o próprio item)
const lockOf = id => { let found = null; for (let x = id ? I(id) : null; x; x = x.parent ? I(x.parent) : null) if (needsLock(x) && !U.has(x.id)) found = x; return found; };
const hidden = it => !!(it && it.parent && lockOf(it.parent));
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function pinHash(pin, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 150000, hash: 'SHA-256' }, k, 256)); }
async function makeLock(pin) { const salt = hex(crypto.getRandomValues(new Uint8Array(16))); return { salt, hash: await pinHash(pin, salt) }; }
const weakPin = p => { const d = [...p].map(Number);
  if (d.every(x => x === d[0])) return 'Todos os números iguais é fácil de adivinhar.';
  if (d.every((x, i) => !i || x === d[i - 1] + 1) || d.every((x, i) => !i || x === d[i - 1] - 1)) return 'Sequência (tipo 1234) é fácil de adivinhar.';
  if (p[0] === p[2] && p[1] === p[3]) return 'Padrão repetido (tipo 1212) é fácil de adivinhar.';
  if (p[0] === p[1] && p[2] === p[3]) return 'Pares repetidos (tipo 1122) é fácil de adivinhar.';
  if (p[0] === p[3] && p[1] === p[2]) return 'Número espelhado (tipo 1221) é fácil de adivinhar.';
  if (+p >= 1950 && +p <= 2035) return 'Parece um ano. Anos são fáceis de adivinhar.';
  if (['2580', '0852', '1478', '3698', '1357', '2468', '1004', '6969', '1369', '7410', '0007', '1110', '1112', '0001'].includes(p)) return 'Essa senha é muito comum. Escolha outra.';
  return ''; };
const lockWait = () => { const f = S.lockFail || {}; return f.until && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0; };
const lockFailed = () => { const f = S.lockFail = S.lockFail || { n: 0 }; f.n++; if (f.n >= 5) { f.until = Date.now() + Math.min(300, 30 * 2 ** (f.n - 5)) * 1000; } save(); };
async function checkPin(f, pin) { if (lockWait()) return false; const ok = (await pinHash(pin, f.lock.salt)) === f.lock.hash; if (ok) { S.lockFail = { n: 0 }; save(); } else lockFailed(); return ok; }

// teclado de senha: mode 'open' (digitar a senha) ou 'new' (criar e repetir)
function pinPad(box, f, mode, done, cancel) {
  let pin = '', first = '', busy = false;
  const title = () => mode === 'open' ? 'Digite a senha' : first ? 'Repita a senha' : 'Crie uma senha';
  const sub0 = mode === 'open' ? `para abrir “${esc(nm(f))}”` : first ? 'Digite os mesmos 4 números de novo' : '4 números, nada fácil de adivinhar';
  box.innerHTML = `<div class="lockv"><div class="lk-ic">${fold(Object.assign({}, f, { icon: LOCK }), 70)}</div><h2></h2><p class="lk-sub"></p><div class="dots">${'<i></i>'.repeat(4)}</div><p class="lk-err"></p>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="x" class="pk-s">${cancel ? 'Cancelar' : ''}</button><button data-k="0">0</button><button data-k="b" aria-label="Apagar"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9.5l5 5M17 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
    <p class="lk-note">${mode === 'new' ? 'Anote a senha em um lugar seguro: se esquecer, não tem como recuperar.' : ''}</p></div>`;
  const $$ = q => box.querySelector(q), dots = box.querySelectorAll('.dots i');
  const paint = (err = '') => { $$('h2').textContent = mode === 'new' && first ? 'Repita a senha' : title(); $$('.lk-sub').innerHTML = mode === 'new' ? (first ? 'Digite os mesmos 4 números de novo' : '4 números, nada fácil de adivinhar') : sub0; dots.forEach((d, i) => d.classList.toggle('on', i < pin.length)); const w = mode === 'open' && lockWait(); $$('.lk-err').textContent = w ? `Muitas tentativas erradas. Espere ${w} s.` : err; };
  const shake = msg => { const d = $$('.dots'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); try { navigator.vibrate && navigator.vibrate([40, 40, 40]); } catch (e) {} pin = ''; paint(msg); };
  let tick = setInterval(() => { if (!box.isConnected) { clearInterval(tick); removeEventListener('keydown', kb); return; } if (mode === 'open' && !busy && (lockWait() || waiting)) { waiting = !!lockWait(); paint(); } }, 1000); let waiting = !!lockWait();
  const full = async () => {
    if (mode === 'open') { if (lockWait()) { shake(); return; } busy = true; const ok = await checkPin(f, pin); busy = false; if (ok) { U.add(f.id); clearInterval(tick); removeEventListener('keydown', kb); done(pin); } else shake(lockWait() ? '' : 'Senha errada. Tente de novo.'); return; }
    if (!first) { const w = weakPin(pin); if (w) return shake(w); first = pin; pin = ''; paint(); return; }
    if (pin !== first) { first = ''; return shake('As senhas não são iguais. Comece de novo.'); }
    busy = true; f.lock = await makeLock(pin); busy = false; U.add(f.id); save(); clearInterval(tick); removeEventListener('keydown', kb); done(pin);
  };
  const key = k => { if (busy) return; if (k === 'x') { if (cancel) { clearInterval(tick); removeEventListener('keydown', kb); cancel(); } return; } if (k === 'b') { pin = pin.slice(0, -1); paint(); return; } if (pin.length >= 4) return; pin += k; paint(); if (pin.length === 4) setTimeout(full, 120); };
  const kb = e => { if (!box.isConnected) return; if (/^[0-9]$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('b'); };
  addEventListener('keydown', kb);
  box.querySelector('.pad').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) key(b.dataset.k); });
  paint();
}
// pede a senha numa folha antes de fazer algo com uma pasta trancada
function withUnlock(id, fn) { const L = lockOf(id); if (!L) return fn(); sheet('<div class="pinbox"></div>', (sh, close) => { pinPad(sh.querySelector('.pinbox'), L, L.lock ? 'open' : 'new', () => { close(); withUnlock(id, fn); }, close); }); }
function viewLock(L) {
  bar(`<button class="ib" data-go="${upOf(L)}" aria-label="Voltar">${IC.back}</button><span class="bt">${esc(nm(L))}</span>`);
  $('#main').innerHTML = `${crumbs(path(L.id))}<div class="pinbox page"></div>`;
  pinPad($('.pinbox'), L, L.lock ? 'open' : 'new', () => render(), null);
}
addEventListener('visibilitychange', () => { if (document.hidden) { if (U.size) { U.clear(); relock = true; } } else if (relock) { relock = false; render(); } });
let relock = false;

function seed() {
  S.seeded = true;
  const prog = mk('folder', null, { name: 'Programação', color: '#3d5afe', icon: '💻' });
  const py = mk('folder', prog.id, { name: 'Python', color: '#22c55e', icon: '🐍' });
  mk('note', py.id, { name: 'Meu primeiro código', html: '<h2>Olá, mundo</h2><p>O primeiro programa em Python mostra uma mensagem na tela:</p><pre>print("Olá, mundo!")</pre><p>Para guardar um valor, use uma <b>variável</b>:</p><pre>nome = "Daniel"\nprint("Oi,", nome)</pre>' });
  mk('note', null, { name: 'Comece aqui ✨', html: '<p>Bem-vindo ao <b>Pastas Online</b>! Aqui você escreve o que quiser, organizado em pastas.</p><h2>Como usar</h2><ul class="todo"><li>Toque no botão <b>+</b> para criar uma pasta ou um documento</li><li>Abra uma pasta e crie outras pastas dentro dela</li><li>Toque nos <b>⋯</b> para renomear, mudar a cor, mover ou apagar</li><li>Use a barra de baixo para títulos, listas, checklist e código</li></ul><blockquote>Tudo fica salvo neste aparelho, sozinho. Em Ajustes dá para baixar um backup.</blockquote>' });
  for (const it of all()) it.text = toText(it.html || '');
  save();
}

/* ---------- utilidades ---------- */
const toText = html => { const d = document.createElement('div'); d.innerHTML = html; d.querySelectorAll('p,div,h1,h2,h3,li,pre,blockquote,br').forEach(e => e.after(' ')); return d.textContent.replace(/\s+/g, ' ').trim(); };
const ago = t => { const s = (Date.now() - t) / 1000; if (s < 50) return 'agora'; if (s < 3600) return `há ${Math.round(s / 60)} min`; if (s < 86400 && new Date(t).getDate() === new Date().getDate()) return `há ${Math.round(s / 3600)} h`; const d = new Date(t), y = new Date(); y.setDate(y.getDate() - 1); if (d.toDateString() === y.toDateString()) return 'ontem'; return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }).replace('.', ''); };
const words = t => (t.match(/\S+/g) || []).length;
const foldSVG = c => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 12a4 4 0 0 1 4-4h11.5l4 4H40a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="${c}" opacity=".5"/><path d="M4 18.5a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4V36a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="${c}"/><path d="M9 18h30" stroke="#fff" stroke-opacity=".38" stroke-width="2" stroke-linecap="round"/></svg>`;
const fold = (it, s = 46) => `<span class="fold" style="--c:${it.color};--s:${s}px;width:${s}px;height:${s}px">${foldSVG(it.color)}${it.icon ? `<em>${it.icon}</em>` : ''}</span>`;
const IC = {
  back: '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  more: '<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  gear: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  star: f => `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z" fill="${f ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  trash: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  home: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  chev: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  logo: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M3.5 8a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v1H3.5z" fill="#fff" opacity=".6"/><path d="M3.5 10.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" fill="#fff"/><rect x="6.5" y="12.2" width="7" height="1.6" rx=".8" fill="var(--acc)"/><rect x="6.5" y="15" width="10" height="1.6" rx=".8" fill="var(--acc)" opacity=".6"/></svg>'
};

/* ---------- tema ---------- */
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const t = S.set.theme === 'auto' ? (mq.matches ? 'dark' : 'light') : S.set.theme;
  document.documentElement.dataset.theme = t; document.documentElement.style.setProperty('--acc', S.set.acc);
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.setAttribute('content', t === 'dark' ? '#131417' : '#f5f3ee'));
}
mq.addEventListener && mq.addEventListener('change', applyTheme);

/* ---------- avisos ---------- */
let toastT;
function toast(msg, undo) { const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Desfazer</button>' : ''}`; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), undo ? 5000 : 2400); if (undo) t.querySelector('button').onclick = () => { undo(); t.classList.remove('on'); }; }

/* ---------- folhas ---------- */
function sheet(html, onReady) {
  const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = `<div class="sheet" role="dialog"><div class="grab"></div>${html}</div>`;
  const close = () => { ov.remove(); document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', key); $('#sheets').appendChild(ov); onReady && onReady(ov.querySelector('.sheet'), close); return close;
}
const act = (k, icon, label, sub = '', cls = '') => `<button class="act ${cls}" data-a="${k}"><span class="ai">${icon}</span><span>${label}${sub ? `<small>${sub}</small>` : ''}</span></button>`;

/* ---------- rotas ---------- */
const go = h => { if (location.hash !== '#' + h) location.hash = h; else render(); };
const R = () => { const [a = '', b = ''] = (location.hash.slice(1) || '/').split('/').filter(Boolean); return { a, b }; };
const ctxFolder = () => { const { a, b } = R(); if (a === 'f' && I(b)) return b; if (a === 'n' && I(b)) return I(b).parent || null; return null; };
let lastKey = '';

function render() {
  leaveNote();
  const r = R(), key = r.a + '/' + r.b; let it = r.b && I(r.b);
  if ((r.a === 'f' || r.a === 'n') && (!it || !alive(it) || (r.a === 'f') !== (it.type === 'folder'))) { history.replaceState(null, '', '#/'); return render(); }
  document.body.classList.toggle('editing', r.a === 'n');
  const m = $('#main'); const L = (r.a === 'f' || r.a === 'n') && lockOf(it.id);
  document.body.classList.toggle('locked', !!L);
  if (L) { document.body.classList.remove('editing'); viewLock(L); } else if (r.a === 'f') viewFolder(it); else if (r.a === 'n') viewNote(it); else if (r.a === 'buscar') viewSearch(); else if (r.a === 'lixeira') viewTrash(); else viewHome();
  if (key !== lastKey) { scrollTo(0, 0); m.classList.remove('fade'); void m.offsetWidth; m.classList.add('fade'); } lastKey = key;
  renderSide();
}
addEventListener('hashchange', render);
addEventListener('scroll', () => $('#bar').classList.toggle('sc', scrollY > 4), { passive: true });

const bar = html => { $('#bar').innerHTML = html; };
const upOf = it => it && it.parent && I(it.parent) ? '/f/' + it.parent : '/';

/* ---------- cartões ---------- */
const fcard = it => { const c = counts(it.id), L = lockOf(it.id); return `<div class="fcard" style="--c:${it.color}" data-open="${it.id}" role="button" tabindex="0">${fold(it)}<b>${esc(nm(it))}</b><small>${L ? (L.lock ? '🔒 Protegida com senha' : '🔒 Toque para criar a senha') : ctxt(c)}</small><button class="ib more" data-more="${it.id}" aria-label="Opções">${IC.more}</button>${it.fav ? '<span class="fstar">★</span>' : ''}</div>`; };
const dcard = (it, opt = {}) => { const p = path(it.id); const snip = opt.snip ?? esc((it.text || '').slice(0, 160));
  return `<div class="dcard" data-open="${it.id}" role="button" tabindex="0"><span class="dic"><i></i></span><span class="dt"><b>${opt.title ?? esc(nm(it))}${it.fav ? ' <span style="color:#f5a524">★</span>' : ''}</b>${snip ? `<p>${snip}</p>` : ''}<small><span>${ago(it.updated)}</span>${opt.path && p.length ? `<span>·</span><span class="pth">${esc(p.map(nm).join(' / '))}</span>` : ''}</small></span><button class="ib" data-more="${it.id}" aria-label="Opções">${IC.more}</button></div>`; };
const crumbs = (list, last) => `<nav class="crumbs"><a href="#/">${IC.home}</a>${list.map(p => `<span>${IC.chev}</span><a href="#/f/${p.id}">${p.icon ? p.icon + ' ' : ''}${esc(nm(p))}</a>`).join('')}${last ? `<span>${IC.chev}</span><a>${esc(last)}</a>` : ''}</nav>`;
const emptyBox = (big, h, p, btns = '') => `<div class="empty"><div class="big">${big}</div><h3>${h}</h3><p>${p}</p>${btns ? `<div class="row">${btns}</div>` : ''}</div>`;

/* ---------- telas ---------- */
function viewHome() {
  bar(`<div class="brand"><i>${IC.logo}</i><span class="bn">Pastas Online<small>Criado por Daniel Loquetti</small></span></div><span class="sp"></span><button class="ib bar-menu" data-go="/buscar" aria-label="Buscar">${IC.search}</button><button class="ib" data-a="settings" aria-label="Ajustes">${IC.gear}</button>`);
  const h = new Date().getHours(), hi = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const notes = all().filter(x => x.type === 'note' && alive(x) && !hidden(x)), folders = all().filter(x => x.type === 'folder' && alive(x) && !hidden(x));
  const favs = sorted(all().filter(x => x.fav && alive(x) && !hidden(x)));
  const rk = sorted(kids(null)), rf = rk.filter(x => x.type === 'folder'), rd = rk.filter(x => x.type === 'note');
  let o = `<div class="hero"><h1>${hi}! 👋</h1><p>${plural(folders.length, 'pasta', 'pastas')} · ${plural(notes.length, 'documento', 'documentos')}</p></div>
    <div class="search" data-go="/buscar">${IC.search}<input placeholder="Buscar nas suas pastas e textos" readonly tabindex="-1"></div>`;
  if (favs.length) o += `<section class="sec"><div class="sh"><h2>⭐ Favoritos</h2></div>${favs.some(x => x.type === 'folder') ? `<div class="fgrid">${favs.filter(x => x.type === 'folder').map(fcard).join('')}</div>` : ''}${favs.some(x => x.type === 'note') ? `<div class="dlist" style="margin-top:12px">${favs.filter(x => x.type === 'note').map(x => dcard(x, { path: true })).join('')}</div>` : ''}</section>`;
  o += `<section class="sec"><div class="sh"><h2>Minhas pastas</h2><button data-a="newfolder">+ Nova pasta</button></div>${rf.length ? `<div class="fgrid">${rf.map(fcard).join('')}</div>` : emptyBox('🗂️', 'Nenhuma pasta ainda', 'Crie uma pasta para cada assunto: escola, programação, ideias…', '<button class="btn" data-a="newfolder">Criar pasta</button>')}</section>`;
  if (rd.length) o += `<section class="sec"><div class="sh"><h2>Documentos soltos</h2></div><div class="dlist">${rd.map(x => dcard(x)).join('')}</div></section>`;
  o += `<p class="foot">Criado por Daniel Loquetti · Tudo salvo neste aparelho</p>`;
  $('#main').innerHTML = o;
}

function viewFolder(f) {
  const p = path(f.id);
  bar(`<button class="ib" data-go="${upOf(f)}" aria-label="Voltar">${IC.back}</button><span class="bt"></span>${path(f.id).concat(f).some(needsLock) ? '<button class="ib lockbtn" data-a="lockall" aria-label="Trancar agora" title="Trancar agora">🔒</button>' : ''}<button class="ib ${f.fav ? 'on' : ''}" data-a="fav" data-id="${f.id}" aria-label="Favorito">${IC.star(f.fav)}</button><button class="ib" data-more="${f.id}" aria-label="Opções">${IC.more}</button>`);
  const k = sorted(kids(f.id)), fs = k.filter(x => x.type === 'folder'), ds = k.filter(x => x.type === 'note');
  let o = crumbs(p) + `<div class="fh">${fold(f, 58)}<div><h1>${esc(nm(f))}</h1><p>${ctxt({ f: fs.length, d: ds.length })}</p></div></div>`;
  if (!k.length) o += emptyBox(f.icon || '📂', 'Pasta vazia', 'Crie aqui dentro outras pastas ou documentos.', '<button class="btn" data-a="newnote">📄 Novo documento</button><button class="btn soft" data-a="newfolder">📁 Nova pasta</button>');
  if (fs.length) o += `<section class="sec"><div class="sh"><h2>Pastas<span class="cnt">${fs.length}</span></h2><button data-a="newfolder">+ Nova</button></div><div class="fgrid">${fs.map(fcard).join('')}</div></section>`;
  if (ds.length) o += `<section class="sec"><div class="sh"><h2>Documentos<span class="cnt">${ds.length}</span></h2><button data-a="newnote">+ Novo</button></div><div class="dlist">${ds.map(x => dcard(x)).join('')}</div></section>`;
  $('#main').innerHTML = o;
  const io = new IntersectionObserver(([e]) => { const t = $('#bar .bt'); if (t) t.textContent = e.isIntersecting ? '' : nm(f); }); io.observe($('.fh h1'));
}

let q = '', qf = 'tudo';
function viewSearch() {
  bar(`<button class="ib" data-go="/" aria-label="Voltar">${IC.back}</button><span class="bt">Buscar</span>`);
  $('#main').innerHTML = `<div class="search" style="margin-top:8px">${IC.search}<input id="qin" placeholder="Digite para buscar…" value="${esc(q)}" autocomplete="off" enterkeyhint="search"></div>
    <div class="chipbar">${[['tudo', 'Tudo'], ['folder', 'Pastas'], ['note', 'Documentos']].map(([k, l]) => `<button class="chip" data-qf="${k}" aria-pressed="${qf === k}">${l}</button>`).join('')}</div><div id="qres"></div>`;
  const inp = $('#qin'); inp.oninput = () => { q = inp.value; results(); }; setTimeout(() => inp.focus(), 60); results();
}
function results() {
  const box = $('#qres'); if (!box) return; const t = q.trim().toLowerCase();
  if (!t) { box.innerHTML = emptyBox('🔎', 'O que você procura?', 'Busco no nome das pastas, no título e dentro do texto dos documentos.'); return; }
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), nt = norm(t);
  const hl = s => { const n = norm(s), i = n.indexOf(nt); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + t.length)) + '</mark>' + esc(s.slice(i + t.length)); };
  const hits = all().filter(x => alive(x) && !hidden(x) && (qf === 'tudo' || x.type === qf) && (norm(nm(x)).includes(nt) || (x.type === 'note' && norm(x.text || '').includes(nt))));
  hits.sort((a, b) => (norm(nm(b)).includes(nt) - norm(nm(a)).includes(nt)) || b.updated - a.updated);
  const fs = hits.filter(x => x.type === 'folder'), ds = hits.filter(x => x.type === 'note');
  let o = ''; if (!hits.length) o = emptyBox('🤔', 'Nada encontrado', `Não achei “${esc(q)}”. Tente outra palavra.`);
  if (fs.length) o += `<section class="sec"><div class="sh"><h2>Pastas<span class="cnt">${fs.length}</span></h2></div><div class="fgrid">${fs.map(fcard).join('')}</div></section>`;
  if (ds.length) o += `<section class="sec"><div class="sh"><h2>Documentos<span class="cnt">${ds.length}</span></h2></div><div class="dlist">${ds.map(x => { const tx = x.text || '', i = norm(tx).indexOf(nt); const sn = i >= 0 ? hl((i > 40 ? '…' : '') + tx.slice(Math.max(0, i - 40), i + 120)) : esc(tx.slice(0, 140)); return dcard(x, { path: true, title: hl(nm(x)), snip: sn }); }).join('')}</div></section>`;
  box.innerHTML = o;
}

function viewTrash() {
  bar(`<button class="ib" data-go="/" aria-label="Voltar">${IC.back}</button><span class="bt">Lixeira</span>`);
  const tr = all().filter(x => x.trashed && !hidden(x)).sort((a, b) => b.trashed - a.trashed);
  let o = `<div class="hero"><h1>Lixeira</h1><p>Itens apagados ficam aqui até você esvaziar.</p></div>`;
  if (!tr.length) o += emptyBox('🧺', 'A lixeira está vazia', 'Quando você apagar uma pasta ou documento, ele aparece aqui.');
  else o += `<div class="brow" style="margin:6px 0 4px"><button class="btn red" data-a="emptytrash">${IC.trash} Esvaziar lixeira</button></div><section class="sec"><div class="dlist">${tr.map(x => `<div class="dcard">${x.type === 'folder' ? fold(x, 40) : '<span class="dic"><i></i></span>'}<span class="dt"><b>${esc(nm(x))}</b><small>apagado ${ago(x.trashed)}${x.type === 'folder' ? ' · ' + plural(desc(x.id).length, 'item dentro', 'itens dentro') : ''}</small></span><button class="btn soft" style="height:38px;padding:0 12px;font-size:13.5px" data-a="restore" data-id="${x.id}">Restaurar</button><button class="ib" data-a="kill" data-id="${x.id}" aria-label="Apagar de vez" style="color:#e5484d">${IC.trash}</button></div>`).join('')}</div></section>`;
  $('#main').innerHTML = o;
}

/* ---------- editor ---------- */
let cur = null, edT = null;
const TOOLS = [['p', '<span style="font-family:var(--txt);font-size:17px">Aa</span>', 'Texto normal'], ['h1', 'T<small style="font-size:10px">1</small>', 'Título'], ['h2', 'T<small style="font-size:10px">2</small>', 'Subtítulo'], '|',
  ['b', '<b>B</b>', 'Negrito'], ['i', '<i style="font-family:var(--txt);font-size:18px">I</i>', 'Itálico'], ['u', '<u>U</u>', 'Sublinhado'], ['s', '<s>S</s>', 'Riscado'], ['mark', '<span style="background:rgba(250,204,21,.55);padding:0 4px;border-radius:4px">A</span>', 'Marca-texto'], '|',
  ['todo', '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="4" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4.5 7.5l1.5 1.5 3-3" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="14" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 7.5h8M13 17.5h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', 'Checklist'],
  ['ul', '<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="5" cy="7" r="1.6" fill="currentColor"/><circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="5" cy="17" r="1.6" fill="currentColor"/><path d="M10 7h10M10 12h10M10 17h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', 'Lista'],
  ['ol', '<svg viewBox="0 0 24 24" width="20" height="20"><text x="2.5" y="9" font-size="7" font-weight="800" fill="currentColor" font-family="sans-serif">1</text><text x="2.5" y="19" font-size="7" font-weight="800" fill="currentColor" font-family="sans-serif">2</text><path d="M10 7h10M10 17h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', 'Lista numerada'], '|',
  ['quote', '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M7 7h4v5c0 3-2 5-4 5M14 7h4v5c0 3-2 5-4 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', 'Citação'],
  ['code', '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>', 'Código'],
  ['hr', '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 12h18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>', 'Linha'], '|',
  ['undo', '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>', 'Desfazer'],
  ['redo', '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M15 7l5 5-5 5M20 12H9a5 5 0 0 0 0 10h2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>', 'Refazer']];

function viewNote(n) {
  cur = n; S.last = n.id;
  bar(`<button class="ib" data-go="${upOf(n)}" aria-label="Voltar">${IC.back}</button><span class="bt"></span>${path(n.id).some(needsLock) ? '<button class="ib lockbtn" data-a="lockall" aria-label="Trancar agora" title="Trancar agora">🔒</button>' : ''}<button class="ib ${n.fav ? 'on' : ''}" data-a="fav" data-id="${n.id}" aria-label="Favorito">${IC.star(n.fav)}</button><button class="ib" data-more="${n.id}" aria-label="Opções">${IC.more}</button>`);
  $('#main').innerHTML = `<div class="note">${crumbs(path(n.id))}<textarea class="ttl" rows="1" placeholder="Sem título" maxlength="200">${esc(n.name)}</textarea>
    <div class="meta"><span class="m-ed"></span><span class="dot"></span><span class="m-w"></span><span class="dot"></span><span class="m-s ok">Salvo</span></div>
    <div class="ed" contenteditable="true" spellcheck="true" data-ph="Comece a escrever aqui…">${n.html || ''}</div></div>`;
  const tl = document.createElement('div'); tl.id = 'tools'; tl.innerHTML = `<div class="tin">${TOOLS.map(t => t === '|' ? '<span class="tsep"></span>' : `<button class="tb" data-t="${t[0]}" title="${t[2]}" aria-label="${t[2]}">${t[1]}</button>`).join('')}</div>`; document.body.appendChild(tl);
  const ttl = $('.ttl'), ed = $('.ed'); tail(ed);
  const fit = () => { ttl.style.height = 'auto'; ttl.style.height = ttl.scrollHeight + 'px'; }; fit();
  const meta = (saving) => { $('.m-ed').textContent = 'Editado ' + ago(n.updated); $('.m-w').textContent = plural(words(n.text || ''), 'palavra', 'palavras'); const s = $('.m-s'); s.textContent = saving ? 'Salvando…' : 'Salvo'; s.classList.toggle('ok', !saving); };
  meta(false);
  const commit = () => { clearTimeout(edT); edT = null; if (!cur) return; cur.html = ed.innerHTML; cur.text = toText(cur.html); cur.name = ttl.value.trim(); touch(cur); save(); meta(false); };
  const dirty = () => { meta(true); clearTimeout(edT); edT = setTimeout(commit, 700); };
  n._commit = commit;
  ttl.addEventListener('input', () => { fit(); dirty(); const b = $('#bar .bt'); if (b && b.textContent) b.textContent = ttl.value || 'Sem título'; });
  ttl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ed.focus(); placeEnd(ed); } });
  ed.addEventListener('blur', () => { if (tail(ed)) dirty(); });
  ed.addEventListener('input', () => { unwrap(ed); ed.querySelectorAll('ul.todo li.ok').forEach(li => { if (!li.textContent.trim()) li.classList.remove('ok'); }); if (ed.childNodes.length === 1 && ed.firstChild.nodeName === 'BR') ed.innerHTML = ''; dirty(); });
  ed.addEventListener('paste', e => { const t = e.clipboardData && e.clipboardData.getData('text/plain'); if (t == null) return; e.preventDefault(); pasteText(ed, t); dirty(); });
  ed.addEventListener('beforeinput', e => { const t = e.inputType === 'insertFromPaste' ? (e.dataTransfer && e.dataTransfer.getData('text/plain')) : e.inputType === 'insertText' ? e.data : null; if (!t || !e.cancelable) return; if (e.inputType === 'insertText' && t.indexOf('\n') < 0 && t.length < 200) return; e.preventDefault(); pasteText(ed, t); dirty(); });
  ed.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { const pre = inside('pre'); if (pre && atEnd(pre) && /(^|\n)[ \t]*$/.test(textAround(pre)[0])) { e.preventDefault(); trimEnd(pre); exitAfter(pre); dirty(); return; } }
    if (e.key === 'Tab') { e.preventDefault(); if (inside('li') && !inside('pre')) document.execCommand(e.shiftKey ? 'outdent' : 'indent'); else document.execCommand('insertText', false, '    '); }
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); commit(); toast('Salvo'); } });
  ed.addEventListener('click', e => { const li = e.target.closest('ul.todo > li'); if (li && e.clientX - li.getBoundingClientRect().left < 28) { li.classList.toggle('ok'); dirty(); } });
  tl.addEventListener('pointerdown', e => { if (e.target.closest('.tb')) e.preventDefault(); });
  tl.addEventListener('click', e => { const b = e.target.closest('.tb'); if (!b) return; if (document.activeElement !== ed) { ed.focus(); placeEnd(ed); } fmt(b.dataset.t); unwrap(ed); dirty(); state(); });
  const io = new IntersectionObserver(([e]) => { const t = $('#bar .bt'); if (t) t.textContent = e.isIntersecting ? '' : (ttl.value || 'Sem título'); }); io.observe(ttl);
  if (!n.name && !n.html) setTimeout(() => ttl.focus(), 80);
}
const selNode = () => { const s = getSelection(); if (!s.rangeCount) return null; let n = s.anchorNode; return n && n.nodeType === 3 ? n.parentNode : n; };
const inside = sel => { const n = selNode(); const ed = $('.ed'); const x = n && n.closest && n.closest(sel); return x && ed && ed.contains(x) ? x : null; };
const unwrap = ed => { ed.querySelectorAll(':scope > p, :scope > div').forEach(p => { if (p.querySelector(':scope > ul, :scope > ol, :scope > pre, :scope > h1, :scope > h2, :scope > blockquote, :scope > p, :scope > div')) p.replaceWith(...p.childNodes); }); };
const tail = ed => { const l = ed.lastElementChild; if (l && /^(PRE|BLOCKQUOTE|UL|OL|HR|H1|H2)$/.test(l.tagName)) { const p = document.createElement('p'); p.innerHTML = '<br>'; ed.appendChild(p); return true; } return false; };
const textAround = el => { const s = getSelection(); if (!s.rangeCount) return ['', '']; const c = s.getRangeAt(0), out = [];
  for (const k of [0, 1]) { const r = document.createRange(); r.selectNodeContents(el); if (k) r.setStart(c.endContainer, c.endOffset); else r.setEnd(c.endContainer, c.endOffset); const d = document.createElement('div'); d.appendChild(r.cloneContents()); d.querySelectorAll('br').forEach(b => b.replaceWith('\n')); out.push(d.textContent); } return out; };
const atEnd = el => !textAround(el)[1].replace(/[\n ]+$/, '').length;
const trimEnd = el => { const junk = n => n && (n.nodeName === 'BR' || (n.nodeType === 3 && !n.textContent.replace(/[\n \t]/g, ''))); while (el.childNodes.length > 1 && junk(el.lastChild)) el.lastChild.remove(); const l = el.lastChild; if (l && l.nodeType === 3) l.textContent = l.textContent.replace(/\n+$/, ''); };
const exitAfter = el => { let n = el.nextElementSibling; if (!n || n.tagName !== 'P' || n.textContent.trim()) { n = document.createElement('p'); n.innerHTML = '<br>'; el.after(n); } const r = document.createRange(); r.setStart(n, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
const pasteText = (ed, t) => {
  t = t.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  const s = getSelection(); if (!s.rangeCount || !ed.contains(s.anchorNode)) { ed.focus(); placeEnd(ed); }
  const r = s.getRangeAt(0); r.deleteContents();
  const pre = inside('pre');
  if (pre || t.indexOf('\n') < 0) { const tn = document.createTextNode(t); r.insertNode(tn); r.setStartAfter(tn); r.collapse(true); s.removeAllRanges(); s.addRange(r); return; }
  const lines = t.split('\n'), frag = document.createDocumentFragment(), frag0 = []; let code = null, last = null;
  for (const ln of lines) {
    if (/^(\t| {2,})\S/.test(ln) && ln.trim()) { if (!code) { code = document.createElement('pre'); frag.appendChild(code); frag0.push(code); } else code.appendChild(document.createElement('br')); code.appendChild(document.createTextNode(ln)); last = code; continue; }
    code = null; if (!ln.trim()) continue;
    const p = document.createElement('p'); p.textContent = ln; frag.appendChild(p); last = p;
  }
  if (!last) return;
  // split current block at caret and insert blocks in between
  let blk = r.startContainer; while (blk && blk.parentNode !== ed) blk = blk.parentNode;
  if (blk && blk !== ed) { const r2 = document.createRange(); r2.setStart(r.startContainer, r.startOffset); r2.setEndAfter(blk); const after = r2.extractContents(); blk.after(frag); if (!blk.textContent.trim() && !blk.querySelector('img')) blk.remove(); const ab = after.firstElementChild; if (ab && ab.textContent.trim()) last.after(ab); }
  else ed.appendChild(frag);
  frag0.forEach(pr => { const ls = []; pr.childNodes.forEach(n => n.nodeType === 3 && ls.push(n)); const m = Math.min(...ls.map(n => n.textContent.match(/^[ \t]*/)[0].length)); if (m > 0) ls.forEach(n => n.textContent = n.textContent.slice(m)); });
  const nr = document.createRange(); if (last.tagName === 'PRE') { exitAfter(last); } else { nr.selectNodeContents(last); nr.collapse(false); s.removeAllRanges(); s.addRange(nr); }
  last.scrollIntoView({ block: 'center' });
};
const placeEnd = el => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
function fmt(t) {
  const X = (c, v) => document.execCommand(c, false, v);
  const pre = inside('pre'); if (pre && t !== 'code' && /^(p|h1|h2|quote|ul|ol|todo|hr)$/.test(t)) { trimEnd(pre); exitAfter(pre); if (t === 'p') return; }
  const block = tag => X('formatBlock', inside(tag) ? 'p' : tag);
  ({ p: () => X('formatBlock', 'p'), h1: () => block('h1'), h2: () => block('h2'), b: () => X('bold'), i: () => X('italic'), u: () => X('underline'), s: () => X('strikeThrough'),
    mark: () => { const v = document.queryCommandValue('backColor'); X('styleWithCSS', true); X('backColor', /rgba?\(0, 0, 0, 0\)|transparent|^$/.test(v) || !v ? 'rgba(250, 204, 21, 0.45)' : 'transparent'); X('styleWithCSS', false); },
    ul: () => { const u = inside('ul'); if (u && u.classList.contains('todo')) { u.classList.remove('todo'); return; } X('insertUnorderedList'); },
    ol: () => X('insertOrderedList'),
    todo: () => { const u = inside('ul'); if (u && u.classList.contains('todo')) { X('insertUnorderedList'); return; } if (!u) X('insertUnorderedList'); const n = inside('ul'); if (n) n.classList.add('todo'); },
    quote: () => block('blockquote'), code: () => block('pre'), hr: () => { X('insertHorizontalRule'); }, undo: () => X('undo'), redo: () => X('redo') })[t]();
}
function state() {
  const tl = $('#tools'); if (!tl) return;
  const q2 = c => { try { return document.queryCommandState(c); } catch (e) { return false; } };
  const on = { b: q2('bold'), i: q2('italic'), u: q2('underline'), s: q2('strikeThrough'), h1: !!inside('h1'), h2: !!inside('h2'), quote: !!inside('blockquote'), code: !!inside('pre'), ol: !!inside('ol'), todo: !!inside('ul.todo') };
  on.ul = !!inside('ul') && !on.todo;
  tl.querySelectorAll('.tb').forEach(b => b.classList.toggle('on', !!on[b.dataset.t]));
}
let stT = 0; document.addEventListener('selectionchange', () => { if (!cur || stT) return; stT = requestAnimationFrame(() => { stT = 0; state(); }); });
function leaveNote() {
  const t = $('#tools'); if (t) t.remove();
  if (!cur) return; const n = cur; if (n._commit) n._commit(); delete n._commit; cur = null;
  if (S.items[n.id] && !n.name && !(n.text || '').trim() && !/<(pre|hr|li)/.test(n.html || '')) { delete S.items[n.id]; save(); }
}
addEventListener('visibilitychange', () => { if (document.hidden) { if (cur && cur._commit) cur._commit(); persist(); } });
addEventListener('pagehide', () => { if (cur && cur._commit) cur._commit(); persist(); });

/* ---------- barra lateral (computador) ---------- */
const open = new Set();
function renderSide() {
  if (innerWidth < 980) { $('#side').innerHTML = ''; return; }
  const r = R(), curId = r.b, anc = new Set(curId && I(curId) ? path(curId).map(p => p.id) : []); anc.forEach(x => open.add(x)); if (r.a === 'f') open.add(curId);
  const tree = (pid, dep) => sorted(kids(pid).filter(x => x.type === 'folder')).map(f => { const has = !lockOf(f.id) && kids(f.id).some(x => x.type === 'folder'), op = open.has(f.id);
    return `<button class="nv ${curId === f.id ? 'cur' : ''}" data-go="/f/${f.id}" style="padding-left:${10 + dep * 16}px"><span class="tw ${op ? 'op' : ''}" data-tw="${f.id}" style="visibility:${has ? 'visible' : 'hidden'}">${IC.chev}</span>${fold(f, 22)}<span>${esc(nm(f))}</span></button>${has && op ? tree(f.id, dep + 1) : ''}`; }).join('');
  const tr = all().filter(x => x.trashed).length;
  $('#side').innerHTML = `<div class="brand"><i>${IC.logo}</i><span class="bn">Pastas Online<small>Criado por Daniel Loquetti</small></span></div><div class="nav"><button class="nv ${!r.a ? 'cur' : ''}" data-go="/">${IC.home}<span>Início</span></button><button class="nv ${r.a === 'buscar' ? 'cur' : ''}" data-go="/buscar">${IC.search}<span>Buscar</span></button><button class="nv ${r.a === 'lixeira' ? 'cur' : ''}" data-go="/lixeira">${IC.trash}<span>Lixeira${tr ? ` <span class="cnt">${tr}</span>` : ''}</span></button></div>
    <div class="side-h">Pastas</div><div class="nav">${tree(null, 0) || '<span style="padding:6px 12px;color:var(--ink3);font-size:13px;font-weight:600">Nenhuma pasta</span>'}</div><span class="sp"></span><button class="nv" data-a="settings">${IC.gear}<span>Ajustes</span></button>`;
}
addEventListener('resize', () => { clearTimeout(renderSide.t); renderSide.t = setTimeout(renderSide, 150); });

/* ---------- diálogos ---------- */
function folderDialog(f, parent) {
  const isNew = !f; let color = f ? f.color : COLORS[Math.floor(Math.random() * 4)], icon = f ? f.icon : '';
  const where = parent ? `dentro de “${esc(nm(I(parent)))}”` : 'no início';
  sheet(`<h3>${isNew ? 'Nova pasta' : 'Editar pasta'}</h3><p class="sub">${isNew ? where : 'Mude o nome, a cor ou o ícone'}</p>
    <div style="display:flex;gap:12px;align-items:center"><span class="pv"></span><input class="fld" maxlength="80" placeholder="Nome da pasta" value="${esc(f ? f.name : '')}" enterkeyhint="done"></div>
    <span class="lbl">Cor</span><div class="swatches">${COLORS.map(c => `<button class="sw" style="--c:${c}" data-c="${c}" aria-pressed="${c === color}"></button>`).join('')}</div>
    <span class="lbl">Ícone</span><div class="emojis">${EMOJIS.map(e => `<button data-e="${e}" aria-pressed="${e === icon}">${e || '<span style="font-size:12px;font-weight:800;color:var(--ink3)">nada</span>'}</button>`).join('')}</div>
    <div class="brow"><button class="btn ghost" data-close>Cancelar</button><button class="btn ok">${isNew ? 'Criar pasta' : 'Salvar'}</button></div>`, (sh, close) => {
    const inp = sh.querySelector('.fld'), pv = sh.querySelector('.pv'); const paint = () => { pv.innerHTML = fold({ color, icon }, 52); }; paint(); setTimeout(() => { inp.focus(); inp.select(); }, 120);
    sh.addEventListener('click', e => { const c = e.target.closest('[data-c]'), em = e.target.closest('[data-e]');
      if (c) { color = c.dataset.c; sh.querySelectorAll('[data-c]').forEach(x => x.setAttribute('aria-pressed', x === c)); paint(); }
      if (em) { icon = em.dataset.e; sh.querySelectorAll('[data-e]').forEach(x => x.setAttribute('aria-pressed', x === em)); paint(); } });
    const finish = () => { const name = inp.value.trim() || 'Nova pasta'; if (isNew) { const it = mk('folder', parent, { name, color, icon }); if (tmp.lock) { it.lock = tmp.lock; U.add(it.id); save(); } close(); toast(icon === LOCK ? 'Pasta protegida criada 🔒' : 'Pasta criada'); go('/f/' + it.id); } else { const had = !!f.lock; Object.assign(f, { name, color, icon }); if (tmp.lock) f.lock = tmp.lock; if (icon !== LOCK && f.lock) { delete f.lock; U.delete(f.id); } touch(f); save(); close(); if (had && !f.lock) toast('Senha removida da pasta'); else if (!had && f.lock) toast('Pasta protegida com senha 🔒'); render(); } };
    const tmp = { name: f ? f.name : '', type: 'folder', color };
    const ok = () => { if (icon === LOCK && !(f && f.lock) && !tmp.lock) { tmp.name = inp.value.trim() || 'Nova pasta'; tmp.color = color; sheet('<div class="pinbox"></div>', (s2, c2) => pinPad(s2.querySelector('.pinbox'), tmp, 'new', () => { c2(); finish(); }, c2)); return; } finish(); };
    sh.querySelector('.ok').onclick = ok; inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); }); });
}
function renameNote(n) {
  sheet(`<h3>Renomear documento</h3><p class="sub">&nbsp;</p><input class="fld" maxlength="200" placeholder="Sem título" value="${esc(n.name)}"><div class="brow"><button class="btn ghost" data-close>Cancelar</button><button class="btn ok">Salvar</button></div>`, (sh, close) => {
    const inp = sh.querySelector('.fld'); setTimeout(() => { inp.focus(); inp.select(); }, 120); const ok = () => { n.name = inp.value.trim(); touch(n); save(); close(); render(); }; sh.querySelector('.ok').onclick = ok; inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); }); });
}
function moveDialog(it) {
  const bad = new Set(it.type === 'folder' ? [it.id, ...desc(it.id).map(x => x.id)] : []);
  const tree = (pid, dep) => sorted(kids(pid).filter(x => x.type === 'folder')).map(f => `<button data-to="${f.id}" style="padding-left:${10 + dep * 22}px" ${bad.has(f.id) ? 'disabled' : ''} aria-pressed="${(it.parent || '') === f.id}">${fold(f, 28)}<span>${esc(nm(f))}</span></button>${lockOf(f.id) ? '' : tree(f.id, dep + 1)}`).join('');
  sheet(`<h3>Mover “${esc(nm(it))}”</h3><p class="sub">Escolha a pasta de destino</p><div class="tree"><button data-to="" aria-pressed="${!it.parent}"><span class="fold" style="width:28px;height:28px;display:grid;place-items:center;color:var(--ink2)">${IC.home}</span><span>Início</span></button>${tree(null, 1)}</div><div class="brow"><button class="btn ghost" data-close>Cancelar</button></div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (!b || b.disabled) return; const to = b.dataset.to || null; if ((it.parent || null) === to) { close(); return; } it.parent = to; touch(it); save(); close(); toast(`Movido para ${to ? nm(I(to)) : 'Início'}`); render(); }); });
}
function itemMenu(id) {
  const it = I(id); if (!it) return; const F = it.type === 'folder', c = F ? counts(id) : null;
  sheet(`<div style="display:flex;gap:14px;align-items:center;margin:2px 4px 6px">${F ? fold(it, 48) : '<span class="dic"><i></i></span>'}<div style="min-width:0"><h3 style="margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(nm(it))}</h3><p class="sub" style="margin:2px 0 0">${F ? ctxt(c) : 'Editado ' + ago(it.updated) + ' · ' + plural(words(it.text || ''), 'palavra', 'palavras')}</p></div></div>
    <div class="acts">${act('open', F ? '📂' : '📄', 'Abrir')}${act('edit', '✏️', F ? 'Nome, cor e ícone' : 'Renomear')}${act('fav', '⭐', it.fav ? 'Tirar dos favoritos' : 'Favoritar')}${act('move', '📦', 'Mover para…', path(id).map(nm).join(' / ') || 'Início')}${act('dup', '📑', 'Fazer uma cópia')}
    ${F ? '' : act('txt', '⬇️', 'Baixar como texto', 'Arquivo .txt') + (navigator.share ? act('share', '📤', 'Compartilhar') : '')}${act('del', '🗑️', 'Apagar', 'Vai para a lixeira', 'red')}</div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; close();
      if (a === 'open') go((F ? '/f/' : '/n/') + id);
      else if (a === 'edit') withUnlock(id, () => F ? folderDialog(it) : renameNote(it));
      else if (a === 'fav') toggleFav(it);
      else if (a === 'move') withUnlock(id, () => moveDialog(it));
      else if (a === 'dup') withUnlock(id, () => { const cp = dup(it, it.parent); toast('Cópia criada'); render(); if (!F) go('/n/' + cp.id); });
      else if (a === 'txt') download(`${nm(it)}.txt`, `${nm(it)}\n\n${htmlToPlain(it.html)}`, 'text/plain');
      else if (a === 'share') navigator.share({ title: nm(it), text: `${nm(it)}\n\n${htmlToPlain(it.html)}` }).catch(() => {});
      else if (a === 'del') withUnlock(id, () => del(it)); }); });
}
const toggleFav = it => { it.fav = !it.fav; save(); toast(it.fav ? 'Adicionado aos favoritos ⭐' : 'Removido dos favoritos'); render(); };
const dup = (it, parent) => { const cp = Object.assign({}, it, { id: uid(), parent, created: Date.now(), updated: Date.now(), fav: false, name: it.parent === parent ? nm(it) + ' (cópia)' : it.name }); delete cp._commit; S.items[cp.id] = cp; if (it.type === 'folder') kids(it.id).forEach(k => dup(k, cp.id)); save(); return cp; };
function del(it) {
  if (cur && cur.id === it.id) { cur._commit && cur._commit(); delete cur._commit; cur = null; }
  const back = upOf(it); it.trashed = Date.now(); save(); toast(`“${nm(it)}” foi para a lixeira`, () => { delete it.trashed; save(); render(); });
  const r = R(); if ((r.a === 'f' || r.a === 'n') && (r.b === it.id || path(r.b).some(p => p.id === it.id))) go(back); else render();
}
const htmlToPlain = html => { const d = document.createElement('div'); d.innerHTML = html || ''; d.querySelectorAll('br').forEach(b => b.replaceWith('\n')); d.querySelectorAll('ul.todo>li').forEach(li => li.prepend(li.classList.contains('ok') ? '[x] ' : '[ ] ')); d.querySelectorAll('ul:not(.todo)>li').forEach(li => li.prepend('• ')); d.querySelectorAll('ol').forEach(o => [...o.children].forEach((li, i) => li.prepend(`${i + 1}. `))); d.querySelectorAll('hr').forEach(h => h.replaceWith('\n———\n')); d.querySelectorAll('p,div,h1,h2,h3,li,pre,blockquote').forEach(e => e.append('\n')); return d.textContent.replace(/\n{3,}/g, '\n\n').trim(); };
const download = (name, data, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name.replace(/[\\/:*?"<>|]/g, '-'); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
function createMenu() {
  const p = ctxFolder(), where = p ? `em “${esc(nm(I(p)))}”` : 'no início';
  sheet(`<h3>Criar</h3><p class="sub">${where}</p><div class="big2"><button data-a="nf">${fold({ color: S.set.acc }, 40)}Nova pasta<small>Para organizar um assunto</small></button><button data-a="nn"><span class="dic" style="width:34px;height:42px"><i></i></span>Novo documento<small>Para escrever o que quiser</small></button></div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; close(); b.dataset.a === 'nf' ? folderDialog(null, p) : newNote(p); }); });
}
const newNote = p => { const n = mk('note', p); go('/n/' + n.id); };

/* ---------- ajustes e backup ---------- */
function settings() {
  const notes = all().filter(x => x.type === 'note' && !x.trashed).length, size = new Blob([JSON.stringify(S)]).size;
  sheet(`<h3>Ajustes</h3><p class="sub">Deixe o Pastas Online do seu jeito</p>
    <span class="lbl">Tema</span><div class="seg" data-g="theme">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([k, l]) => `<button data-v="${k}" aria-pressed="${S.set.theme === k}">${l}</button>`).join('')}</div>
    <span class="lbl">Cor principal</span><div class="swatches">${ACCENTS.map(c => `<button class="sw" style="--c:${c}" data-acc="${c}" aria-pressed="${c === S.set.acc}"></button>`).join('')}</div>
    <span class="lbl">Ordenar por</span><div class="seg" data-g="sort">${[['nome', 'Nome (A–Z)'], ['recentes', 'Mais recentes']].map(([k, l]) => `<button data-v="${k}" aria-pressed="${S.set.sort === k}">${l}</button>`).join('')}</div>
    <span class="lbl">Seus dados</span><div class="acts">${act('backup', '💾', 'Baixar backup', 'Guarde uma cópia de tudo em um arquivo')}${act('restore', '📥', 'Restaurar backup', 'Abrir um arquivo de backup do Pastas Online')}${act('trash', '🧺', 'Lixeira', plural(all().filter(x => x.trashed).length, 'item', 'itens'))}</div>
    <p class="sub" style="margin-top:12px">${plural(notes, 'documento', 'documentos')} · ${(size / 1024).toFixed(size > 10240 ? 0 : 1)} KB · salvo só neste aparelho</p>
    <p class="foot" style="margin-top:8px">Pastas Online · Criado por Daniel Loquetti</p><input type="file" accept=".json,application/json" hidden>`, (sh, close) => {
    sh.addEventListener('click', e => { const sg = e.target.closest('.seg button'); if (sg) { const g = sg.parentNode.dataset.g; S.set[g] = sg.dataset.v; sg.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === sg)); save(); applyTheme(); render(); return; }
      const ac = e.target.closest('[data-acc]'); if (ac) { S.set.acc = ac.dataset.acc; sh.querySelectorAll('[data-acc]').forEach(x => x.setAttribute('aria-pressed', x === ac)); save(); applyTheme(); return; }
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'backup') { const L = all().find(x => x.lock && !x.trashed && !U.has(x.id)); if (L) { close(); toast('Digite a senha das pastas protegidas para fazer o backup'); withUnlock(L.id, () => settings()); return; } const d = new Date(); download(`pastas-online-backup-${d.toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'pastas-online', v: 1, saved: Date.now(), items: S.items, set: S.set }), 'application/json'); toast('Backup baixado'); }
      if (b.dataset.a === 'restore') sh.querySelector('input[type=file]').click();
      if (b.dataset.a === 'trash') { close(); go('/lixeira'); } });
    sh.querySelector('input[type=file]').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if ((d.app !== 'pastas-online' && d.app !== 'gaveta') || !d.items) throw 0; close(); confirmBox('Restaurar backup?', `O backup tem ${Object.values(d.items).filter(x => x.type === 'note').length} documentos. Tudo o que está no Pastas Online agora será trocado por ele.`, 'Restaurar', () => { S.items = clean(d.items); S.set = Object.assign(S.set, d.set || {}); S.seeded = true; persist(); applyTheme(); go('/'); toast('Backup restaurado'); }); } catch (err) { toast('Esse arquivo não é um backup do Pastas Online'); } };
  });
}
function confirmBox(t, p, ok, fn, red = false) { sheet(`<h3>${t}</h3><p class="sub" style="font-size:15px;line-height:1.5">${p}</p><div class="brow"><button class="btn ghost" data-close>Cancelar</button><button class="btn ${red ? 'red' : ''} ok">${ok}</button></div>`, (sh, close) => { sh.querySelector('.ok').onclick = () => { close(); fn(); }; }); }
// limpa o HTML vindo de um arquivo de backup: só formatação simples, nada de scripts
const OKTAG = new Set(['P', 'DIV', 'BR', 'H1', 'H2', 'H3', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'HR', 'SPAN', 'MARK', 'A', 'FONT']);
function sanitize(html) {
  const d = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html').body;
  const walk = el => { [...el.children].forEach(c => { if (!OKTAG.has(c.tagName)) { if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|SVG|MATH|TEMPLATE|LINK|META)$/.test(c.tagName)) c.remove(); else { walk(c); c.replaceWith(...c.childNodes); } return; }
    [...c.attributes].forEach(a => { const n = a.name.toLowerCase(); if (n === 'class' && /^(todo|ok)( (todo|ok))?$/.test(a.value)) return; if (n === 'style') { const m = a.value.match(/background-color:\s*([^;]+)/i); if (m && /^[#\w(),.\s%]+$/.test(m[1])) { c.setAttribute('style', `background-color: ${m[1].trim()}`); return; } } if (n === 'href' && c.tagName === 'A' && /^https?:/i.test(a.value)) return; c.removeAttribute(a.name); }); walk(c); }); };
  walk(d); return d.innerHTML;
}
function clean(items) { const out = {}; for (const [k, v] of Object.entries(items)) { if (!v || typeof v !== 'object' || !/^(folder|note)$/.test(v.type)) continue; const it = { id: String(v.id || k), type: v.type, name: String(v.name || '').slice(0, 200), parent: v.parent ? String(v.parent) : null, created: +v.created || Date.now(), updated: +v.updated || Date.now(), fav: !!v.fav };
    if (v.trashed) it.trashed = +v.trashed || Date.now(); if (v.type === 'folder') { it.color = /^#[0-9a-f]{3,8}$/i.test(v.color) ? v.color : COLORS[0]; it.icon = EMOJIS.includes(v.icon) ? v.icon : ''; if (v.lock && /^[0-9a-f]{32}$/.test(v.lock.salt) && /^[0-9a-f]{64}$/.test(v.lock.hash)) it.lock = { salt: v.lock.salt, hash: v.lock.hash }; } else { it.html = sanitize(v.html); it.text = toText(it.html); } out[it.id] = it; }
  for (const it of Object.values(out)) if (it.parent && !out[it.parent]) it.parent = null; return out; }

/* ---------- cliques ---------- */
document.addEventListener('click', e => {
  const tw = e.target.closest('[data-tw]'); if (tw) { e.stopPropagation(); e.preventDefault(); const id = tw.dataset.tw; open.has(id) ? open.delete(id) : open.add(id); renderSide(); return; }
  const mo = e.target.closest('[data-more]'); if (mo) { e.stopPropagation(); itemMenu(mo.dataset.more); return; }
  const qfb = e.target.closest('[data-qf]'); if (qfb) { qf = qfb.dataset.qf; document.querySelectorAll('[data-qf]').forEach(x => x.setAttribute('aria-pressed', x === qfb)); results(); return; }
  if (e.target.closest('.ov')) return;
  const g = e.target.closest('[data-go]'); if (g) { go(g.dataset.go); return; }
  const o = e.target.closest('[data-open]'); if (o) { const it = I(o.dataset.open); if (it) go((it.type === 'folder' ? '/f/' : '/n/') + it.id); return; }
  const a = e.target.closest('[data-a]'); if (!a) return; const id = a.dataset.id;
  ({ lockall: () => { U.clear(); const r = R(); const it = I(r.b); const L = it && lockOf(it.id); go(L ? upOf(L) : '/'); toast('Pastas trancadas 🔒'); }, settings, newfolder: () => folderDialog(null, ctxFolder()), newnote: () => newNote(ctxFolder()), fav: () => toggleFav(I(id)),
    restore: () => { const it = I(id); delete it.trashed; if (it.parent && (!I(it.parent) || !alive(I(it.parent)))) it.parent = null; touch(it); save(); toast('Restaurado'); render(); },
    kill: () => { const it = I(id); confirmBox('Apagar de vez?', `“${esc(nm(it))}”${it.type === 'folder' ? ' e tudo dentro dela' : ''} será apagado para sempre.`, 'Apagar', () => { desc(id).forEach(x => delete S.items[x.id]); delete S.items[id]; save(); render(); }, true); },
    emptytrash: () => confirmBox('Esvaziar a lixeira?', 'Tudo que está na lixeira será apagado para sempre.', 'Esvaziar', () => { all().filter(x => x.trashed).forEach(x => { desc(x.id).forEach(y => delete S.items[y.id]); delete S.items[x.id]; }); save(); render(); toast('Lixeira esvaziada'); }, true) })[a.dataset.a]?.();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-open]')) e.target.click(); });
// segurar o dedo num cartão abre as opções
let pressT = null, pressed = false, px = 0, py = 0;
document.addEventListener('pointerdown', e => { pressed = false; const c = e.target.closest('[data-open]'); if (!c || e.target.closest('[data-more]')) return; px = e.clientX; py = e.clientY;
  pressT = setTimeout(() => { pressT = null; pressed = true; try { navigator.vibrate && navigator.vibrate(12); } catch (x) {} itemMenu(c.dataset.open); }, 520); });
document.addEventListener('pointermove', e => { if (pressT && Math.hypot(e.clientX - px, e.clientY - py) > 8) { clearTimeout(pressT); pressT = null; } });
['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, () => { clearTimeout(pressT); pressT = null; }));
document.addEventListener('click', e => { if (pressed) { pressed = false; e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-open]')) e.preventDefault(); });
$('#fab').addEventListener('click', createMenu);

/* ---------- início ---------- */
try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}
load().then(() => { applyTheme(); render(); });
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
