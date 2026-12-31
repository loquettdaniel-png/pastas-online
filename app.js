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
  open() { return new Promise((res, rej) => { try { const r = indexedDB.open('pastas-online', 2); r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv'); if (!d.objectStoreNames.contains('ph')) d.createObjectStore('ph'); }; r.onsuccess = () => res(this.db = r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); },
  get(k) { return new Promise((res, rej) => { const q = this.db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  put(k, v) { return new Promise((res, rej) => { const t = this.db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); },
  del(k) { return new Promise(res => { const t = this.db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = res; t.onerror = res; }); }
};
let saveT = null;
let pq = Promise.resolve();
const persist = () => { clearTimeout(saveT); saveT = null; pq = pq.then(async () => { const data = await serialize(); const json = JSON.stringify(data); if (idb.db) await idb.put('S', JSON.parse(json)).catch(() => {}); try { if (json.length < 2500000) localStorage.setItem('pastas-online', json); else localStorage.removeItem('pastas-online'); } catch (e) {} }).catch(() => {}); return pq; };
const save = () => { clearTimeout(saveT); saveT = setTimeout(persist, 300); };
/* 🛟 Cópias automáticas: uma por dia (guarda os últimos 7 dias) dentro do aparelho, funcionam sem internet */
const dayKey = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
async function dailySnap(v) {
  try { const idx = (await idb.get('snaps')) || []; const k = dayKey(); if (idx.some(x => x.k === k)) return;
    const n = Object.values(v.items).filter(x => x.type === 'note' && !x.trashed).length; await idb.put('snap-' + k, { t: Date.now(), data: { app: 'pastas-online', items: v.items, set: v.set } });
    idx.push({ k, t: Date.now(), n }); while (idx.length > 7) { const o = idx.shift(); await idb.del('snap-' + o.k); } await idb.put('snaps', idx); } catch (e) {}
}
async function snapsMenu() {
  const idx = idb.db ? ((await idb.get('snaps').catch(() => null)) || []) : []; if (!idx.length) { toast('Ainda não tem cópias automáticas. A primeira é feita amanhã.'); return; }
  sheet(`<h3>Cópias automáticas</h3><p class="sub" style="font-size:15px;line-height:1.5">O app guarda sozinho uma cópia de tudo por dia, aqui no celular (funciona sem internet). Escolha um dia para pegar as coisas de volta.</p><div class="acts">${idx.slice().reverse().map(x => act('s' + x.k, '🗓️', new Date(x.t).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }), plural(x.n, 'documento', 'documentos') + ' · ' + new Date(x.t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))).join('')}</div>`, (sh, close) => {
    sh.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b) return; close(); const d = await idb.get('snap-' + b.dataset.a.slice(1)).catch(() => null); if (!d || !d.data) { toast('Não achei essa cópia'); return; } restoreFrom(d.data); }); });
}
/* 🕘 Histórico de cada página: guarda as versões anteriores (até 15) para você poder voltar */
const HMAX = 15;
function keepVersion(n, nh) {
  if (!n.html || n.html === nh || !toText(n.html).trim() || n.html.length > 400000) return;
  const h = n.hist || (n.hist = []), last = h[h.length - 1], was = toText(n.html).length, now = toText(nh).length;
  const big = now < was * 0.6 && was > 40; // muito texto sumiu de uma vez
  if (!last || big || Date.now() - (n._hv || 0) > 10 * 60000) { if (!last || last.html !== n.html) h.push({ html: n.html, t: n.updated || Date.now() }); n._hv = Date.now(); }
  else if (last) { last.html = n.html; last.t = n.updated || Date.now(); }
  while (h.length > HMAX) h.shift();
}
function histMenu(it) {
  const h = (it.hist || []).slice().reverse(); if (!h.length) { toast('Esta página ainda não tem versões anteriores'); return; }
  sheet(`<h3>Versões anteriores</h3><p class="sub" style="font-size:15px;line-height:1.5">Toque numa versão para ver e trazer de volta. A versão de agora também fica guardada.</p><div class="acts">${h.map((v, i) => { const tx = toText(v.html); return act('v' + i, '🕘', ago(v.t) + ' · ' + plural(words(tx), 'palavra', 'palavras'), esc(tx.slice(0, 70)) + (tx.length > 70 ? '…' : '')); }).join('')}</div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; close(); const v = h[+b.dataset.a.slice(1)];
      sheet(`<h3>Versão de ${esc(ago(v.t))}</h3><div class="ed edv" style="max-height:50dvh;overflow:auto;border:1px solid var(--line);border-radius:14px;padding:12px;margin:8px 0">${v.html}</div><div class="brow"><button class="btn ghost" data-close>Voltar</button><button class="btn ok">Trazer esta versão</button></div>`, (s2, c2) => {
        s2.querySelectorAll('pre').forEach(x => x.removeAttribute('contenteditable'));
        s2.querySelector('.ok').onclick = () => { c2(); withUnlock(it.id, () => { if (cur && cur.id === it.id) { cur._commit && cur._commit(); delete cur._commit; cur = null; }
          if (it.html && toText(it.html).trim()) { it.hist = (it.hist || []).filter(x => x !== v); it.hist.push({ html: it.html, t: Date.now() }); } else it.hist = (it.hist || []).filter(x => x !== v);
          it.html = v.html; it.text = toText(v.html); touch(it); save(); toast('Versão de volta ✅'); go('/n/' + it.id); render(); }); }; }); }); });
}
/* página pronta com o resumo do Módulo 1 de HTML (StudyCode) */
const HTML1 = "<p><i>Resumo do Módulo 1 do curso Criando sites. HTML é a linguagem que monta a página: diz o que tem nela (títulos, textos, listas, links, imagens).</i></p><hr><h2>As 3 linguagens de todo site</h2><p><i>Todo site é feito com 3 linguagens trabalhando juntas, como um boneco:</i></p><p><i><b>HTML</b> é o esqueleto: diz o que tem na página.</i></p><p><i><b>CSS</b> é a roupa: diz como fica (cor, tamanho, posição).</i></p><p><i><b>JavaScript</b> é o cérebro: faz as coisas acontecerem (contar pontos, abrir menu, salvar).</i></p><p><i>Um site só com HTML funciona, mas fica feio e parado. O CSS deixa bonito e o JavaScript dá vida.</i></p><hr><h2>Tags: abrir e fechar</h2><p><i>O HTML é feito de tags: palavras entre <b>&lt;</b> e <b>&gt;</b>. A tag abre, vem o conteúdo, e a tag fecha com uma barra.</i></p><pre data-fix=\"html\">&lt;h1&gt;Meu primeiro site&lt;/h1&gt;\n&lt;p&gt;Olá! Este é um parágrafo.&lt;/p&gt;</pre><p><i><b>&lt;h1&gt;</b> abre o título, <b>Meu primeiro site</b> é o que aparece na tela, e <b>&lt;/h1&gt;</b> fecha o título (repare na barra).</i></p><p><i><b>h1</b> vem de heading 1 (título nível 1) e <b>p</b> vem de paragraph (parágrafo).</i></p><hr><h2>Erros mais comuns nas tags</h2><p><i>Esqueceu a barra no fechamento: <b>&lt;h1&gt;Oi&lt;h1&gt;</b> errado, <b>&lt;h1&gt;Oi&lt;/h1&gt;</b> certo.</i></p><p><i>Abriu uma tag e fechou outra: <b>&lt;h1&gt;Oi&lt;/p&gt;</b> errado.</i></p><p><i>Espaço no nome da tag: <b>&lt;h 1&gt;</b> errado.</i></p><p><i>Quando você erra no HTML, o navegador não mostra erro, só tenta adivinhar. Por isso confira sempre se cada tag abriu e fechou.</i></p><hr><h2>Títulos do maior ao menor</h2><p><i>Existem 6 tamanhos de título, de <b>&lt;h1&gt;</b> (o maior) até <b>&lt;h6&gt;</b> (o menor).</i></p><pre data-fix=\"html\">&lt;h1&gt;Título principal&lt;/h1&gt;\n&lt;h2&gt;Um assunto&lt;/h2&gt;\n&lt;h3&gt;Uma parte do assunto&lt;/h3&gt;</pre><p><i>Pense numa redação: o <b>h1</b> é o título da redação, os <b>h2</b> são os assuntos e os <b>p</b> são os parágrafos. Normalmente a página tem só um <b>h1</b>.</i></p><hr><h2>Negrito, itálico e pular linha</h2><pre data-fix=\"html\">&lt;p&gt;Eu &lt;strong&gt;adoro&lt;/strong&gt; programar.&lt;/p&gt;\n&lt;p&gt;Isso é &lt;em&gt;muito&lt;/em&gt; legal!&lt;/p&gt;\n&lt;p&gt;Primeira linha&lt;br&gt;Segunda linha&lt;/p&gt;</pre><p><i><b>&lt;strong&gt;</b> deixa em negrito (strong = forte).</i></p><p><i><b>&lt;em&gt;</b> deixa em itálico (emphasis = ênfase).</i></p><p><i><b>&lt;br&gt;</b> pula para a linha de baixo (break = quebrar). Ele é uma tag sozinha: não tem conteúdo e não precisa fechar.</i></p><hr><h2>Uma tag dentro da outra</h2><p><i>As tags funcionam como caixas dentro de caixas. A regra de ouro: a última que abriu é a primeira que fecha.</i></p><pre data-fix=\"html\">&lt;p&gt;&lt;strong&gt;&lt;em&gt;aura demais slk&lt;/em&gt;&lt;/strong&gt;&lt;/p&gt;</pre><p><i>Abriu <b>p</b>, depois <b>strong</b>, depois <b>em</b>. Fecha ao contrário: <b>&lt;/em&gt;</b>, <b>&lt;/strong&gt;</b>, <b>&lt;/p&gt;</b>.</i></p><p><i>Errado: <b>&lt;p&gt;&lt;strong&gt;Oi&lt;/p&gt;&lt;/strong&gt;</b>. Certo: <b>&lt;p&gt;&lt;strong&gt;Oi&lt;/strong&gt;&lt;/p&gt;</b>.</i></p><hr><h2>Minha ficha do jogador</h2><p><i>O exercício que eu fiz: um <b>&lt;h1&gt;</b> com o nome, um <b>&lt;h2&gt;</b> escrito só <b>Poderes</b> e um <b>&lt;p&gt;</b> com negrito dentro.</i></p><pre data-fix=\"html\">&lt;h1&gt;Dragão&lt;/h1&gt;\n&lt;h2&gt;Poderes&lt;/h2&gt;\n&lt;p&gt;Soltar &lt;strong&gt;fogo&lt;/strong&gt;&lt;/p&gt;\n&lt;p&gt;&lt;strong&gt;&lt;em&gt;aura demais slk&lt;/em&gt;&lt;/strong&gt;&lt;/p&gt;</pre><p><i>O <b>&lt;h2&gt;</b> é só o título do assunto. A explicação do poder vai embaixo, num <b>&lt;p&gt;</b>.</i></p><p><i>Um <b>&lt;/p&gt;</b> sozinho, sem um <b>&lt;p&gt;</b> aberto antes, está errado: é como fechar uma porta que nem existe.</i></p><hr><h2>Espaços e Enter não funcionam no HTML</h2><p><i>Apertar Enter ou dar vários espaços no código não muda nada na tela. Tudo aparece numa linha só.</i></p><pre data-fix=\"html\">&lt;p&gt;Eu     dei     vários espaços\ne apertei Enter aqui&lt;/p&gt;</pre><p><i>Para pular linha use <b>&lt;br&gt;</b>. Para um bloco novo use outro <b>&lt;p&gt;</b>.</i></p><hr><h2>Listas</h2><pre data-fix=\"html\">&lt;h2&gt;Lista de compras&lt;/h2&gt;\n&lt;ul&gt;\n    &lt;li&gt;Arroz&lt;/li&gt;\n    &lt;li&gt;Feijão&lt;/li&gt;\n&lt;/ul&gt;\n\n&lt;h2&gt;Meus jogos favoritos&lt;/h2&gt;\n&lt;ol&gt;\n    &lt;li&gt;Minecraft&lt;/li&gt;\n    &lt;li&gt;Roblox&lt;/li&gt;\n    &lt;li&gt;Stardew Valley&lt;/li&gt;\n&lt;/ol&gt;</pre><p><i><b>&lt;ul&gt;</b> é a lista sem ordem, com bolinhas (unordered list).</i></p><p><i><b>&lt;ol&gt;</b> é a lista em ordem, com números 1, 2, 3 (ordered list). Use quando a ordem importa, como ranking ou passos de receita.</i></p><p><i><b>&lt;li&gt;</b> é cada item da lista (list item). Ele sempre fica dentro de um <b>&lt;ul&gt;</b> ou <b>&lt;ol&gt;</b>.</i></p><p><i>Os 4 espaços antes do <b>&lt;li&gt;</b> não mudam nada na tela. Eles servem para eu enxergar melhor o que está dentro do quê. Isso se chama indentação.</i></p><hr><h2>Atributos e links</h2><p><i>Atributos são informações extras dentro da tag que abre, sempre no formato <b>nome=&quot;valor&quot;</b>.</i></p><pre data-fix=\"html\">&lt;a href=&quot;https://www.youtube.com&quot;&gt;YouTube&lt;/a&gt;</pre><p><i><b>a</b> é a tag de link. <b>href</b> é o atributo com o endereço para onde o link vai. <b>YouTube</b> é o texto que a pessoa toca.</i></p><p><i>O endereço precisa das aspas e do <b>https://</b>. Sem o <b>href</b> não é link de verdade.</i></p><hr><h2>Imagens</h2><pre data-fix=\"html\">&lt;img src=&quot;https://picsum.photos/300/200&quot; alt=&quot;Foto de um gato&quot; width=&quot;300&quot;&gt;</pre><p><i><b>src</b> é o endereço da imagem (source = fonte).</i></p><p><i><b>alt</b> é a descrição: aparece se a imagem não carregar e ajuda quem não enxerga. Sempre coloque.</i></p><p><i><b>width</b> é a largura, em pixels.</i></p><p><i>O <b>&lt;img&gt;</b> é uma tag sozinha, igual ao <b>&lt;br&gt;</b>: não existe <b>&lt;/img&gt;</b>.</i></p><hr><h2>Link em outra aba e link na mesma página</h2><pre data-fix=\"html\">&lt;a href=&quot;https://www.youtube.com&quot; target=&quot;_blank&quot;&gt;YouTube (nova aba)&lt;/a&gt;\n&lt;a href=&quot;#contato&quot;&gt;Ir para o contato&lt;/a&gt;\n&lt;h2 id=&quot;contato&quot;&gt;Contato&lt;/h2&gt;</pre><p><i><b>target=&quot;_blank&quot;</b> abre o link numa aba nova.</i></p><p><i><b>href=&quot;#contato&quot;</b> pula para o elemento que tem <b>id=&quot;contato&quot;</b> na mesma página. Muito usado em menus.</i></p><hr><h2>O esqueleto de toda página</h2><p><i>Uma página completa tem sempre esta estrutura. Não precisa decorar: é só copiar sempre que começar um site.</i></p><pre data-fix=\"html\">&lt;!DOCTYPE html&gt;\n&lt;html lang=&quot;pt-BR&quot;&gt;\n&lt;head&gt;\n    &lt;meta charset=&quot;UTF-8&quot;&gt;\n    &lt;meta name=&quot;viewport&quot; content=&quot;width=device-width, initial-scale=1&quot;&gt;\n    &lt;title&gt;Meu site&lt;/title&gt;\n&lt;/head&gt;\n&lt;body&gt;\n    &lt;h1&gt;Olá!&lt;/h1&gt;\n    &lt;p&gt;Tudo o que aparece fica aqui no body.&lt;/p&gt;\n&lt;/body&gt;\n&lt;/html&gt;</pre><p><i><b>&lt;!DOCTYPE html&gt;</b> avisa que é uma página HTML moderna.</i></p><p><i><b>&lt;html lang=&quot;pt-BR&quot;&gt;</b> é a caixa de tudo. O <b>lang</b> diz que a página é em português.</i></p><p><i><b>&lt;head&gt;</b> é a cabeça: coisas que não aparecem na página.</i></p><p><i><b>&lt;meta charset=&quot;UTF-8&quot;&gt;</b> faz os acentos (ã, é, ç) aparecerem certinho.</i></p><p><i><b>&lt;meta name=&quot;viewport&quot; ...&gt;</b> faz o site ficar no tamanho certo no celular. Nunca esquecer.</i></p><p><i><b>&lt;title&gt;</b> é o nome que aparece na aba do navegador.</i></p><p><i><b>&lt;body&gt;</b> é o corpo: tudo o que aparece na tela.</i></p><hr><h2>div: a caixa que organiza tudo</h2><p><i>A <b>&lt;div&gt;</b> é uma caixinha invisível que ocupa a linha inteira. Sozinha não muda nada na tela, mas quando colocarmos o CSS vai ficar bem mais fácil pintar e decorar a caixa inteira.</i></p><pre data-fix=\"html\">&lt;div&gt;\n    &lt;h2&gt;Cartão do jogador&lt;/h2&gt;\n    &lt;p&gt;Nível 5&lt;/p&gt;\n&lt;/div&gt;\n&lt;div&gt;\n    &lt;h2&gt;Inventário&lt;/h2&gt;\n    &lt;p&gt;Espada, escudo&lt;/p&gt;\n&lt;/div&gt;</pre><p><i>Pense na <b>div</b> como uma caixa de sapato: você coloca coisas dentro para organizar.</i></p><p><i><b>&lt;span&gt;</b> é uma caixinha dentro de um texto: <b>&lt;p&gt;Vidas: &lt;span&gt;3&lt;/span&gt;&lt;/p&gt;</b>.</i></p><p><i><b>&lt;header&gt;</b>, <b>&lt;main&gt;</b> e <b>&lt;footer&gt;</b> são iguais à div, mas com nome que explica: topo, meio e rodapé.</i></p><hr><h2>Projeto: página sobre mim</h2><p><i>Antes de escrever, sempre planejar:</i></p><p><i>1. Qual é o título? Um <b>&lt;h1&gt;</b> com meu nome.</i></p><p><i>2. Quais assuntos? Um <b>&lt;h2&gt;</b> para cada (Sobre mim, Gostos).</i></p><p><i>3. O que vai em cada assunto? <b>&lt;p&gt;</b> e listas <b>&lt;ul&gt;</b>.</i></p><p><i>4. Tem algum link? <b>&lt;a href=&quot;...&quot;&gt;</b>.</i></p><pre data-fix=\"html\">&lt;!DOCTYPE html&gt;\n&lt;html lang=&quot;pt-BR&quot;&gt;\n&lt;head&gt;\n    &lt;meta charset=&quot;UTF-8&quot;&gt;\n    &lt;meta name=&quot;viewport&quot; content=&quot;width=device-width, initial-scale=1&quot;&gt;\n    &lt;title&gt;Sobre mim&lt;/title&gt;\n&lt;/head&gt;\n&lt;body&gt;\n    &lt;header&gt;\n        &lt;h1&gt;Daniel&lt;/h1&gt;\n    &lt;/header&gt;\n    &lt;main&gt;\n        &lt;div&gt;\n            &lt;h2&gt;Sobre mim&lt;/h2&gt;\n            &lt;p&gt;Estou aprendendo a &lt;strong&gt;criar sites&lt;/strong&gt;.&lt;/p&gt;\n        &lt;/div&gt;\n        &lt;div&gt;\n            &lt;h2&gt;Meus jogos favoritos&lt;/h2&gt;\n            &lt;ol&gt;\n                &lt;li&gt;Minecraft&lt;/li&gt;\n                &lt;li&gt;Roblox&lt;/li&gt;\n            &lt;/ol&gt;\n        &lt;/div&gt;\n        &lt;p&gt;&lt;a href=&quot;https://www.youtube.com&quot; target=&quot;_blank&quot;&gt;Meu canal favorito&lt;/a&gt;&lt;/p&gt;\n    &lt;/main&gt;\n    &lt;footer&gt;\n        &lt;p&gt;&lt;em&gt;Feito por mim&lt;/em&gt;&lt;/p&gt;\n    &lt;/footer&gt;\n&lt;/body&gt;\n&lt;/html&gt;</pre><p><i>Todo programador planeja antes. Sites grandes começam com um desenho no papel.</i></p>";
function addHtmlNotes() {
  const free = x => x && !x.trashed && !encLockOf(x) && !(x.type === 'folder' && x.lock);
  const fold = all().find(x => x.type === 'folder' && free(x) && /aprendizado\s*apps/i.test(x.name || ''));
  const old = fold && all().find(x => x.type === 'note' && x.parent === fold.id && !x.trashed && /apps\s*completos/i.test(x.name || '') && !toText(x.html || '').trim());
  if (old) { old.html = HTML1; old.text = toText(HTML1); touch(old); return; }
  mk('note', fold ? fold.id : null, { name: 'HTML: montando a página', html: HTML1, text: toText(HTML1), cz: 1 });
}
/* 📚 Resumos do StudyCode: cada aula que você termina lá chega aqui sozinha, na página do módulo */
const SITE1 = ['site-oque', 'site-tags', 'site-listas', 'site-links', 'site-estrutura', 'site-proj1'];
// todos os resumos entram no fim da página "Apps completos" (pasta Aprendizado apps)
function sumTarget(course) {
  const free = y => !y.trashed && !y.lock && !encLockOf(y);
  if (course === 'zelt') { // as aulas da Zelt vão para a página Zelt
    let f = all().find(y => y.type === 'folder' && free(y) && /aprendizado\s*apps/i.test(y.name || ''));
    let z = f ? all().find(y => y.type === 'note' && y.parent === f.id && free(y) && /^\s*zelt\s*$/i.test(y.name || '')) : null;
    if (!z) z = all().find(y => y.type === 'note' && free(y) && /^\s*zelt\s*$/i.test(y.name || ''));
    if (!z) { if (!f) f = mk('folder', null, { name: 'Aprendizado apps', icon: '📚' }); z = mk('note', f.id, { name: 'Zelt', html: '', text: '', cz: 1 }); }
    return z; }
  let fold = all().find(y => y.type === 'folder' && free(y) && /aprendizado\s*apps/i.test(y.name || ''));
  let n = fold ? all().find(y => y.type === 'note' && y.parent === fold.id && free(y) && /apps\s*completos/i.test(y.name || '')) : null;
  if (!n) n = all().find(y => y.type === 'note' && free(y) && /apps\s*completos/i.test(y.name || ''));
  if (!n) { if (!fold) fold = mk('folder', null, { name: 'Aprendizado apps', icon: '📚' }); n = mk('note', fold.id, { name: 'Apps completos', html: '', text: '', cz: 1 }); }
  return n;
}
const safeSum = txt => { const d = document.createElement('div'); d.innerHTML = txt; d.querySelectorAll('*').forEach(el => { if (!/^(P|I|B|HR|H1|H2|PRE|BR)$/.test(el.tagName)) el.replaceWith(...el.childNodes); else [...el.attributes].forEach(a => { if (!(el.tagName === 'PRE' && a.name === 'data-fix' && /^(py|js|html|css|zelt)$/.test(a.value))) el.removeAttribute(a.name); }); }); return d.innerHTML; };
// uma vez: o que era da Zelt e caiu em Apps completos vai para a página Zelt
function moveZelt() {
  if (S.set.zeltMoved) return false;
  const free = y => !y.trashed && !y.lock && !encLockOf(y);
  const ac = all().filter(y => y.type === 'note' && free(y) && /apps\s*completos/i.test(y.name || '') && /<h1[^>]*>\s*Linguagem Zelt/i.test(y.html || ''));
  if (!ac.length) { S.set.zeltMoved = 1; return true; }
  const z = sumTarget('zelt'); if (cur && (cur.id === z.id || ac.some(a => a.id === cur.id))) return false; // página aberta: faz quando sair
  let got = '';
  for (const a of ac) { const parts = (a.html || '').split(/(?=<hr[^>]*>\s*<h1[^>]*>)/i); const stay = [];
    for (const s of parts) { const h = (s.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || ''; if (/^\s*Linguagem Zelt/i.test(toText(h))) got += s.replace(/(<h1[^>]*>)\s*Linguagem Zelt\s*·\s*/i, '$1'); else stay.push(s); }
    a.html = stay.join('').replace(/^\s*<hr[^>]*>/i, ''); a.text = toText(a.html); touch(a); }
  if (got) { z.html = toText(z.html || '').trim() ? (z.html || '') + got : got.replace(/^\s*<hr[^>]*>/i, ''); z.text = toText(z.html); touch(z); toast('Aulas da Zelt foram para a página ' + nm(z) + ' ✅'); }
  S.set.zeltMoved = 1; return true;
}
function takeInbox(extra = []) {
  takeInbox.kept = extra.map(x => x && x.id); // se parar antes, nada é apagado da caixa
  S.set.sumDone = S.set.sumDone || Object.fromEntries(SITE1.map(x => ['site:' + x, 1])); S.set.sumMods = S.set.sumMods || { 'site:0': 1 };
  let changed = false;
  // páginas separadas da versão anterior: o texto vai para o fim de Apps completos e elas vão para a lixeira
  if (S.set.sumNotes) { const t = sumTarget(); if (cur && cur.id === t.id) return false;
    for (const id of Object.values(S.set.sumNotes)) { const o = I(id); if (!o || o.trashed || o.id === t.id) continue; if (cur && cur.id === o.id) return false;
      if (toText(o.html || '').trim()) { const head = '<hr><h1>' + esc(nm(o)) + '</h1>'; t.html = (t.html || '') + head + (o.html || '').replace(/^<hr>/, ''); t.text = toText(t.html); touch(t); }
      o.trashed = Date.now(); changed = true; }
    for (const k of Object.keys(S.set.sumNotes)) S.set.sumMods[k] = 1; delete S.set.sumNotes; }
  let box; try { box = JSON.parse(localStorage.getItem('po-inbox') || '[]'); } catch (e) { box = []; } const ids = new Set(box.map(x => x && x.id)); for (const x of extra) if (x && !ids.has(x.id)) { box.push(x); ids.add(x.id); }
  if (moveZelt()) changed = true;
  takeInbox.kept = []; if (!box.length) { if (changed) save(); return changed; }
  const keep = [];
  for (const x of box.sort((a, b) => a.t - b.t)) {
    if (!x || !x.id || typeof x.html !== 'string') continue;
    if (S.set.sumDone[x.id]) { changed = true; continue; }
    const t = sumTarget(x.course);
    if (cur && cur.id === t.id) { keep.push(x); continue; } // a página está aberta: entra quando você sair dela
    let add = safeSum(x.html);
    if (!S.set.sumMods[x.modKey]) { S.set.sumMods[x.modKey] = 1; const mt = x.course === 'site' || x.course === 'zelt' ? x.mod : (x.courseName || '') + ' · ' + x.mod; add = '<hr><h1>' + esc(mt) + '</h1>' + add.replace(/^<hr>/, ''); }
    t.html = toText(t.html || '').trim() ? (t.html || '') + add : add.replace(/^<hr>/, ''); t.text = toText(t.html); touch(t); S.set.sumDone[x.id] = 1; changed = true;
    toast('Resumo de “' + x.lesson + '” colocado no fim de ' + nm(t) + ' ✅');
  }
  takeInbox.kept = keep.map(x => x.id);
  try { if (keep.length) localStorage.setItem('po-inbox', JSON.stringify(keep)); else localStorage.removeItem('po-inbox'); } catch (e) {}
  if (changed) save(); return changed;
}
// lê também a caixa do IndexedDB (o StudyCode guarda lá quando o localStorage está cheio)
function inboxDB(mode, fn) { return new Promise(res => { try { const r = indexedDB.open('po-inbox', 1); r.onupgradeneeded = () => r.result.createObjectStore('box'); r.onsuccess = () => { const db = r.result; let out; const t = db.transaction('box', mode); out = fn(t.objectStore('box')); t.oncomplete = () => { db.close(); res(out && 'result' in out ? out.result : true); }; t.onerror = t.onabort = () => { db.close(); res(null); }; }; r.onerror = () => res(null); } catch (e) { res(null); } }); }
let pulling = null;
function pullInbox() {
  if (pulling) return pulling;
  pulling = inboxDB('readonly', o => o.getAll()).then(items => { items = Array.isArray(items) ? items : [];
    const ch = takeInbox(items); const kept = new Set(takeInbox.kept || []); const gone = items.filter(x => x && !kept.has(x.id)).map(x => x.id);
    return (gone.length ? inboxDB('readwrite', o => { gone.forEach(id => o.delete(id)); }) : Promise.resolve()).then(() => ch); }).catch(() => false).finally(() => { pulling = null; });
  return pulling;
}
async function load() {
  try { await idb.open(); const v = await idb.get('S'); if (v && v.items) S = v; } catch (e) {}
  if (!Object.keys(S.items).length) { try { const v = JSON.parse(localStorage.getItem('pastas-online') || 'null'); if (v && v.items) S = v; } catch (e) {} }
  S.set = Object.assign({ theme: 'auto', acc: ACCENTS[0], sort: 'nome', fs: 'm' }, S.set || {}); if (!S.set.firstUse) S.set.firstUse = Date.now();
  if (idb.db && Object.keys(S.items).length) await dailySnap(S);
  for (const x of Object.values(S.items)) if (x.enc) wipe(x);
  if (!S.seeded) seed();
  for (const x of Object.values(S.items)) if (x.bak) { x.hist = (x.hist || []).concat(x.bak).slice(-HMAX); delete x.bak; }
  try { await pullInbox(); } catch (e) {}
  if (!S.set.seedHtml1) { S.set.seedHtml1 = 1; try { addHtmlNotes(); } catch (e) {} save(); }
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
}

/* ---------- itens ---------- */
const I = id => S.items[id];
const all = () => Object.values(S.items);
const alive = it => { for (let x = it; x; x = x.parent ? I(x.parent) : null) if (x.trashed) return false; return true; };
const kids = pid => all().filter(it => (it.parent || null) === (pid || null) && !it.trashed);
const sorted = list => list.slice().sort((a, b) => (!!b.top - !!a.top) || S.set.sort === 'recentes' ? b.updated - a.updated : coll.compare(a.name || 'Sem título', b.name || 'Sem título'));
const path = id => { const out = []; for (let x = I(id); x && x.parent; x = I(x.parent)) { const p = I(x.parent); if (!p) break; out.unshift(p); } return out; };
const desc = id => { const out = []; const st = [id]; while (st.length) { const c = st.pop(); for (const it of all()) if (it.parent === c) { out.push(it); st.push(it.id); } } return out; };
const counts = fid => { const k = kids(fid); return { f: k.filter(x => x.type === 'folder').length, d: k.filter(x => x.type === 'note').length, p: k.filter(x => x.type === 'photo').length }; };
const deepCount = fid => desc(fid).filter(x => x.type === 'note' && !x.trashed).length;
const nm = it => it.name || (it.type === 'note' ? 'Sem título' : it.type === 'photo' ? 'Foto' : 'Pasta sem nome');
const touch = it => { it.updated = Date.now(); it._dirty = 1; };
const mk = (type, parent, extra = {}) => { const it = Object.assign({ id: uid(), type, name: '', parent: parent || null, created: Date.now(), updated: Date.now() }, type === 'folder' ? { color: COLORS[0], icon: '' } : { html: '', text: '' }, extra); S.items[it.id] = it; save(); return it; };
const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
const ctxt = c => [c.f && plural(c.f, 'pasta', 'pastas'), c.d && plural(c.d, 'documento', 'documentos'), c.p && plural(c.p, 'foto', 'fotos')].filter(Boolean).join(' · ') || 'Vazia';

/* ---------- criptografia das pastas com senha (AES-GCM, chave tirada da senha) ---------- */
const K = new Map();
const b64 = buf => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const encLockOf = x => { for (let p = x && x.parent ? I(x.parent) : null; p; p = p.parent ? I(p.parent) : null) if (p.type === 'folder' && p.lock) return p; return null; };
async function deriveKey(pin, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: new TextEncoder().encode('chave:' + salt), iterations: 150000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
async function sealBox(key, obj, salt) { const iv = crypto.getRandomValues(new Uint8Array(12)); const d = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))); return { s: salt, iv: b64(iv), d: b64(d) }; }
async function openBox(key, enc) { const d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(enc.iv) }, key, unb64(enc.d)); return JSON.parse(new TextDecoder().decode(d)); }
async function openKeys(f, pin) {
  const key = await deriveKey(pin, f.lock.salt); K.set(f.lock.salt, key);
  for (const x of all()) { const L = encLockOf(x); if (!x._sealed || !x.enc || !L || L.lock.salt !== f.lock.salt) continue;
    try { const o = await openBox(key, x.enc); x.name = o.name || ''; if (x.type === 'note') { x.html = o.html || ''; x.text = toText(x.html); } if (x.type === 'photo') x.thumb = o.thumb || ''; delete x._sealed; } catch (e) {} }
}
const wipe = x => { x._sealed = true; x.name = ''; delete x.hist; if (x.type === 'note') { x.html = ''; x.text = ''; } if (x.type === 'photo') x.thumb = ''; };
async function serialize() {
  try { await syncPhotos(); } catch (e) {}
  const items = {};
  for (const x of all()) {
    const L = encLockOf(x), o = {}; for (const k of Object.keys(x)) if (k[0] !== '_') o[k] = x[k];
    if (L) { const key = K.get(L.lock.salt);
      if (key && !x._sealed && (x._dirty || !x.enc || x.enc.s !== L.lock.salt)) { try { x.enc = await sealBox(key, { name: x.name || '', html: x.html || '', thumb: x.thumb || '' }, L.lock.salt); delete x._dirty; } catch (e) {} }
      delete o.hist; delete o.bak;
      if (x.enc) { o.enc = x.enc; o.name = ''; if (x.type === 'note') { o.html = ''; o.text = ''; } if (x.type === 'photo') o.thumb = ''; }
    } else if (x.enc && !x._sealed) { delete x.enc; delete o.enc; }
    items[x.id] = o;
  }
  const out = {}; for (const k of Object.keys(S)) if (k !== 'items') out[k] = S[k]; out.items = items; return out;
}
async function relockAll() {
  const c = cur, inLock = c && encLockOf(c);
  if (c && c._commit) c._commit();
  if (inLock) { delete c._commit; cur = null; const t = $('#tools'); if (t) t.remove(); $('#main').innerHTML = ''; }
  await persist();
  for (const x of all()) if (x.enc && encLockOf(x)) wipe(x);
  K.clear(); U.clear(); tagCache.clear(); phCache.clear(); if (phvClose) phvClose(true);
}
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
    if (mode === 'open') { if (lockWait()) { shake(); return; } busy = true; $$('.lk-sub').textContent = 'Conferindo…'; const ok = await checkPin(f, pin); if (ok) { $$('.lk-sub').textContent = 'Abrindo…'; await openKeys(f, pin); busy = false; U.add(f.id); clearInterval(tick); removeEventListener('keydown', kb); done(pin); } else { busy = false; paint(); } if (!ok) shake(lockWait() ? '' : 'Senha errada. Tente de novo.'); return; }
    if (!first) { const w = weakPin(pin); if (w) return shake(w); first = pin; pin = ''; paint(); return; }
    if (pin !== first) { first = ''; return shake('As senhas não são iguais. Comece de novo.'); }
    busy = true; $$('.lk-sub').textContent = 'Protegendo…'; f.lock = await makeLock(pin); await openKeys(f, pin); busy = false; U.add(f.id); save(); clearInterval(tick); removeEventListener('keydown', kb); done(pin);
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
addEventListener('visibilitychange', () => { if (document.hidden) { if (U.size && Date.now() > noRelock) { relock = true; relockAll(); } } else if (relock) { relock = false; pq.then(render); } });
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
  topics: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 6h11M9 12h11M9 18h11" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="4.5" cy="6" r="1.6" fill="currentColor"/><circle cx="4.5" cy="12" r="1.6" fill="currentColor"/><circle cx="4.5" cy="18" r="1.6" fill="currentColor"/></svg>',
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
  const t = S.set.theme === 'auto' ? (mq.matches ? 'dark' : 'light') : S.set.theme, h = document.documentElement;
  h.dataset.theme = t; h.classList.toggle('dk', DARKS.has(t)); h.style.setProperty('--acc', S.set.acc); h.style.setProperty('--edfs', FS[S.set.fs] || FS.m);
  const bg = getComputedStyle(h).getPropertyValue('--bg').trim() || '#f5f3ee'; document.querySelectorAll('meta[name=theme-color]').forEach(m => m.setAttribute('content', bg));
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
  if (L) { document.body.classList.remove('editing'); viewLock(L); } else if (r.a === 'f') viewFolder(it); else if (r.a === 'n') viewNote(it); else if (r.a === 'tag') viewTag(decodeURIComponent(r.b)); else if (r.a === 'buscar') viewSearch(); else if (r.a === 'lixeira') viewTrash(); else viewHome();
  if (key !== lastKey) { scrollTo(0, 0); m.classList.remove('fade'); void m.offsetWidth; m.classList.add('fade'); } lastKey = key;
  renderSide();
}
addEventListener('hashchange', render);
addEventListener('scroll', () => $('#bar').classList.toggle('sc', scrollY > 4), { passive: true });

const bar = html => { $('#bar').innerHTML = html; };
const upOf = it => it && it.parent && I(it.parent) ? '/f/' + it.parent : '/';

/* ---------- cartões ---------- */
const fcard = it => { const c = counts(it.id), L = lockOf(it.id); return `<div class="fcard${coverBg(it) ? ' hascov' : ''}" style="--c:${it.color}" data-open="${it.id}" data-drop="${it.id}" role="button" tabindex="0">${coverBg(it) ? `<span class="fcov" style="background:${coverBg(it)}"></span>` : ''}${it.top ? '<span class="fpin">📌</span>' : ''}${fold(it)}<b>${esc(nm(it))}</b><small>${L ? (L.lock ? '🔒 Protegida com senha' : '🔒 Toque para criar a senha') : ctxt(c)}</small><button class="ib more" data-more="${it.id}" aria-label="Opções">${IC.more}</button>${it.fav ? '<span class="fstar">★</span>' : ''}</div>`; };
const dcard = (it, opt = {}) => { const p = path(it.id); const snip = opt.snip ?? esc((it.text || '').slice(0, 160));
  return `<div class="dcard" data-open="${it.id}" role="button" tabindex="0"><span class="dic"><i></i></span><span class="dt"><b>${it.top ? '📌 ' : ''}${opt.title ?? esc(nm(it))}${it.fav ? ' <span style="color:#f5a524">★</span>' : ''}</b>${snip ? `<p>${snip}</p>` : ''}<small>${it.rem ? `<span class="remt">⏰ ${fmtWhen(it.rem)}</span><span>·</span>` : ''}<span>${ago(it.updated)}</span>${opt.path && p.length ? `<span>·</span><span class="pth">${esc(p.map(nm).join(' / '))}</span>` : ''}</small></span><button class="ib" data-more="${it.id}" aria-label="Opções">${IC.more}</button></div>`; };
const crumbs = (list, last) => `<nav class="crumbs"><a href="#/" data-drop="">${IC.home}</a>${list.map(p => `<span>${IC.chev}</span><a href="#/f/${p.id}" data-drop="${p.id}">${p.icon ? p.icon + ' ' : ''}${esc(nm(p))}</a>`).join('')}${last ? `<span>${IC.chev}</span><a>${esc(last)}</a>` : ''}</nav>`;
const emptyBox = (big, h, p, btns = '') => `<div class="empty"><div class="big">${big}</div><h3>${h}</h3><p>${p}</p>${btns ? `<div class="row">${btns}</div>` : ''}</div>`;

/* ---------- etiquetas ---------- */
const tagCache = new Map();
const tagsOf = it => { if (!it || it.type !== 'note' || !it.html) return []; const c = tagCache.get(it.id); if (c && c.h === it.html) return c.t;
  const d = document.createElement('div'); d.innerHTML = it.html; d.querySelectorAll('pre,code,a').forEach(x => x.remove()); d.querySelectorAll('p,div,li,h1,h2,h3,br,td,th,blockquote').forEach(x => x.after(' '));
  const t = [...new Set([...d.textContent.matchAll(/(^|[\s(,;])#([\p{L}\p{N}_-]{2,30})/gu)].map(m => m[2].toLowerCase()).filter(x => !/^\d+$/.test(x) && !/^([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(x)))];
  tagCache.set(it.id, { h: it.html, t }); return t; };
const visibleNotes = () => all().filter(x => x.type === 'note' && alive(x) && !hidden(x));
const allTags = () => { const m = new Map(); for (const n of visibleNotes()) for (const t of tagsOf(n)) m.set(t, (m.get(t) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1] || coll.compare(a[0], b[0])); };
function viewTag(t) {
  bar(`<button class="ib" data-go="/" aria-label="Voltar">${IC.back}</button><span class="bt">#${esc(t)}</span>`);
  const list = sorted(visibleNotes().filter(n => tagsOf(n).includes(t)));
  $('#main').innerHTML = `<div class="hero"><h1>🏷️ #${esc(t)}</h1><p>${plural(list.length, 'documento', 'documentos')} com esta etiqueta</p></div>` + (list.length ? `<div class="dlist">${list.map(x => dcard(x, { path: true })).join('')}</div>` : emptyBox('🏷️', 'Nenhum documento', `Escreva #${esc(t)} em qualquer documento para ele aparecer aqui.`));
}
/* ---------- lembretes ---------- */
const two = n => String(n).padStart(2, '0');
const fmtWhen = ts => { const d = new Date(ts), now = new Date(), tm = new Date(); tm.setDate(tm.getDate() + 1); const h = `${two(d.getHours())}:${two(d.getMinutes())}`;
  if (d.toDateString() === now.toDateString()) return 'hoje às ' + h; if (d.toDateString() === tm.toDateString()) return 'amanhã às ' + h;
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '') + ' às ' + h; };
const askNotif = () => { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {} };
function remDialog(it) {
  const now = new Date(), at = (dd, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + dd); d.setHours(h, m, 0, 0); return +d; };
  const sat = (6 - now.getDay() + 7) % 7 || 7;
  const quick = [['Daqui 1 hora', Date.now() + 3600e3], ['Hoje às 19h', at(0, 19)], ['Amanhã às 8h', at(1, 8)], ['Amanhã às 14h', at(1, 14)], ['Sábado às 10h', at(sat, 10)], ['Daqui 1 semana', at(7, 9)]].filter(q => q[1] > Date.now() + 60e3);
  const d = new Date(it.rem || Date.now() + 3600e3);
  sheet(`<h3>⏰ Lembrete</h3><p class="sub">${esc(nm(it))}${it.rem ? ' · marcado para ' + fmtWhen(it.rem) : ''}</p><div class="qchips">${quick.map(q => `<button class="chip" data-ts="${q[1]}">${q[0]}</button>`).join('')}</div>
    <span class="lbl">Ou escolha o dia e a hora</span><div class="dtrow"><input type="date" class="fld dd" value="${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}"><input type="time" class="fld tt" value="${two(d.getHours())}:${two(d.getMinutes())}"></div>
    <div class="brow">${it.rem ? '<button class="btn ghost rm">Tirar lembrete</button>' : '<button class="btn ghost" data-close>Cancelar</button>'}<button class="btn ok">Salvar</button></div>
    <p class="sub" style="margin-top:12px">O aviso aparece no celular se o app estiver aberto ou em segundo plano. Se estiver fechado, ele aparece assim que você abrir.</p>`, (sh, close) => {
    const set = ts => { if (!(ts > Date.now() + 20e3)) { toast('Escolha um horário no futuro'); return; } it.rem = ts; save(); close(); askNotif(); remCheck(); toast('⏰ Vou te lembrar ' + fmtWhen(ts)); render(); };
    sh.addEventListener('click', e => { const q = e.target.closest('[data-ts]'); if (q) set(+q.dataset.ts); });
    sh.querySelector('.ok').onclick = () => { const [y, mo, da] = sh.querySelector('.dd').value.split('-').map(Number), [h, mi] = sh.querySelector('.tt').value.split(':').map(Number); set(+new Date(y, mo - 1, da, h || 0, mi || 0)); };
    const rm = sh.querySelector('.rm'); if (rm) rm.onclick = () => { delete it.rem; save(); close(); toast('Lembrete tirado'); render(); }; });
}
let remT = 0;
function remCheck() {
  clearTimeout(remT); const now = Date.now(), list = all().filter(x => x.rem && !x.trashed);
  list.filter(x => x.rem <= now).forEach(fireRem);
  const next = list.filter(x => x.rem > now).map(x => x.rem).sort((a, b) => a - b)[0];
  if (next) remT = setTimeout(remCheck, Math.min(next - now + 300, 3600e3));
}
function fireRem(x) {
  const sec = !!lockOf(x.id), title = sec ? 'Lembrete de uma pasta protegida 🔒' : nm(x); delete x.rem; save();
  try { if ('Notification' in window && Notification.permission === 'granted') navigator.serviceWorker.getRegistration().then(r => r ? r.showNotification('⏰ ' + title, { body: 'Toque para abrir no Pastas Online', tag: x.id, data: { id: x.id }, icon: 'icons/icon-192.png', vibrate: [200, 100, 200] }) : new Notification('⏰ ' + title)).catch(() => {}); } catch (e) {}
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
  sheet(`<div style="text-align:center"><div style="font-size:52px;margin:6px 0">⏰</div><h3>Lembrete!</h3><p class="sub" style="font-size:16px">${esc(title)}</p></div><div class="brow"><button class="btn ghost snz">Daqui 10 min</button><button class="btn ok">Abrir</button></div>`, (sh, close) => {
    sh.querySelector('.ok').onclick = () => { close(); go('/n/' + x.id); };
    sh.querySelector('.snz').onclick = () => { x.rem = Date.now() + 600e3; save(); close(); remCheck(); toast('Te lembro daqui 10 minutos'); }; });
}
addEventListener('visibilitychange', () => { if (!document.hidden) { remCheck(); pullInbox().then(c => { if (c && !cur) render(); }); } });
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.open && I(e.data.open)) go('/n/' + e.data.open); });
/* ---------- arrastar e soltar ---------- */
let drag = null;
const dropOk = (id, to) => { const it = I(id); if (!it) return false; to = to || null; if ((it.parent || null) === to) return false; if (to && (to === id || (it.type === 'folder' && desc(id).some(x => x.id === to)))) return false; return true; };
function dragStart(e, card) {
  const r = card.getBoundingClientRect(), g = card.cloneNode(true); g.classList.add('dghost'); g.removeAttribute('data-open'); g.style.width = r.width + 'px'; g.style.left = r.left + 'px'; g.style.top = r.top + 'px'; document.body.appendChild(g);
  drag.g = g; drag.dx = e.clientX - r.left; drag.dy = e.clientY - r.top; drag.moving = true; card.classList.add('dsrc'); document.body.classList.add('dragging');
}
function dragMove(e) {
  const g = drag.g; g.style.left = e.clientX - drag.dx + 'px'; g.style.top = e.clientY - drag.dy + 'px';
  const el = document.elementFromPoint(e.clientX, e.clientY), t = el && el.closest('[data-drop]'), to = t ? t.dataset.drop : undefined;
  if (drag.t && drag.t !== t) drag.t.classList.remove('drop-on'); drag.t = t && dropOk(drag.id, to) ? t : null; if (drag.t) drag.t.classList.add('drop-on');
  if (e.clientY < 70) scrollBy(0, -12); else if (e.clientY > innerHeight - 70) scrollBy(0, 12);
}
function dragEnd(ok) {
  const d = drag; drag = null; document.body.classList.remove('dragging'); document.querySelectorAll('.dsrc,.lift').forEach(x => x.classList.remove('dsrc', 'lift'));
  if (d.g) d.g.remove(); if (d.t) d.t.classList.remove('drop-on');
  if (!ok) return; if (!d.moving) { itemMenu(d.id); return; }
  if (d.t) { const to = d.t.dataset.drop || null, it = I(d.id); const mv = () => { it.parent = to; touch(it); save(); toast(`📦 Movido para ${to ? nm(I(to)) : 'Início'}`); render(); }; to ? withUnlock(to, mv) : mv(); }
}
document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });

/* ---------- temas, letra, capas e backup ---------- */
const THEMES = [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro'], ['noite', 'Noite azul'], ['roxo', 'Roxo'], ['papel', 'Papel antigo'], ['menta', 'Menta']];
const DARKS = new Set(['dark', 'noite', 'roxo']);
const FS = { p: '16px', m: '18.5px', g: '21px', gg: '24px' };
const COVERS = [['', 'Nenhuma'], ['linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 35%,#12b5a6))', 'Degradê'], ['linear-gradient(135deg,#ff9a56,#ff5e7e 55%,#8b5cf6)', 'Pôr do sol'], ['linear-gradient(135deg,#0ea5e9,#12b5a6)', 'Oceano'],
  ['radial-gradient(circle at 3px 3px,rgba(255,255,255,.4) 2px,transparent 2.6px) 0 0/16px 16px,var(--c)', 'Bolinhas'], ['repeating-linear-gradient(45deg,color-mix(in srgb,var(--c) 78%,#fff) 0 10px,var(--c) 10px 20px)', 'Listras'],
  ['linear-gradient(rgba(255,255,255,.2) 1px,transparent 1px) 0 0/18px 18px,linear-gradient(90deg,rgba(255,255,255,.2) 1px,transparent 1px) 0 0/18px 18px,var(--c)', 'Quadriculado'],
  ['radial-gradient(1.6px 1.6px at 20% 30%,#fff,transparent),radial-gradient(1.2px 1.2px at 70% 60%,#fff,transparent),radial-gradient(1.6px 1.6px at 45% 80%,#fff,transparent),radial-gradient(1.2px 1.2px at 85% 20%,#fff,transparent),radial-gradient(1px 1px at 10% 75%,#fff,transparent),linear-gradient(135deg,#1e1b4b,#4338ca)', 'Noite'],
  ['linear-gradient(135deg,#14532d,#22c55e)', 'Floresta'], ['linear-gradient(135deg,#f59f00,#f97316,#e5484d)', 'Fogo']];
const coverBg = it => it && it.cover && COVERS[it.cover] ? COVERS[it.cover][0] : '';
const DAY = 864e5;
/* 📁 Backup automático: uma vez por dia, no primeiro toque no app, guarda um arquivo na pasta Downloads do celular.
   Fica fora do navegador, então se limpar os dados do Chrome ou trocar de celular, dá para restaurar. */
let autoBusy = false;
async function autoBackup() {
  if (S.set.autoDl === false || autoBusy) return; const day = dayKey(); if (S.set.autoDlDay === day) return;
  const last = S.set.autoDlAt || 0; if (!all().some(x => (x.updated || 0) > last)) { S.set.autoDlDay = day; save(); return; }
  if (needsSealing()) return; autoBusy = true;
  try { const json = await backupJSON(); download(backupName(), json, 'application/json'); S.set.autoDlDay = day; S.set.autoDlAt = Date.now(); S.set.lastBackup = Date.now(); save(); toast('Backup automático guardado em Downloads ✅'); } catch (e) {} autoBusy = false;
}
addEventListener('pointerdown', () => { setTimeout(autoBackup, 400); }, true);
async function backupJSON() { await persist(); const d = await serialize(), photos = {}; for (const x of Object.values(d.items)) if (x.type === 'photo' && idb.db) { const r = await ph.get(x.id).catch(() => null); if (r) photos[x.id] = r; } return JSON.stringify({ app: 'pastas-online', v: 3, saved: Date.now(), items: d.items, set: S.set, photos }); }
const backupName = () => `pastas-online-backup-${new Date().toISOString().slice(0, 10)}.json`;
// antes do backup, conteúdo antigo de pasta com senha que ainda não foi protegido precisa da senha
const needsSealing = () => { const x = all().find(y => !y.enc && encLockOf(y) && !K.has(encLockOf(y).lock.salt)); return x ? encLockOf(x) : null; };
async function doBackup(how) {
  const L = needsSealing(); if (L) { toast('Digite a senha da pasta “' + nm(L) + '” para proteger o backup'); withUnlock(L.id, () => doBackup(how)); return; }
  const json = await backupJSON(), name = backupName();
  if (how === 'drive') { const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { noRelock = Date.now() + 180000; try { await navigator.share({ files: [file], title: 'Backup do Pastas Online' }); S.set.lastBackup = Date.now(); save(); toast('Backup enviado ✅'); render(); } catch (e) { if (e.name !== 'AbortError') toast('Não consegui compartilhar'); } return; }
    toast('Aqui não dá para compartilhar arquivo: baixei o backup'); }
  download(name, json, 'application/json'); S.set.lastBackup = Date.now(); save(); toast('Backup baixado ✅'); render();
}
function restoreFrom(d) {
  const items = clean(d.items), n = Object.values(items).filter(x => x.type === 'note').length, np = Object.values(items).filter(x => x.type === 'photo').length;
  sheet(`<h3>Restaurar backup</h3><p class="sub" style="font-size:15px;line-height:1.5">O arquivo tem ${plural(n, 'documento', 'documentos')}${np ? ' e ' + plural(np, 'foto', 'fotos') : ''}. O que você quer fazer?</p><div class="acts">${act('merge', '🔀', 'Juntar com o que já tenho', 'Bom para passar de um aparelho para outro')}${act('swap', '♻️', 'Trocar tudo pelo backup', 'O que está aqui agora some', 'red')}</div>`, (sh, close) => {
    sh.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b) return; close(); await relockAll();
      const took = [];
      if (b.dataset.a === 'swap') { S.items = items; took.push(...Object.keys(items)); }
      else { let add = 0, upd = 0; for (const [id, it] of Object.entries(items)) { const cur0 = S.items[id]; if (!cur0) { S.items[id] = it; add++; took.push(id); } else if ((it.updated || 0) > (cur0.updated || 0) || (cur0.type === 'note' && it.type === 'note' && !cur0.enc && !it.enc && !toText(cur0.html || '').trim() && toText(it.html || '').trim())) { S.items[id] = it; upd++; took.push(id); } } toast(`Juntei: ${add} novos, ${upd} atualizados`); }
      if (d.photos && idb.db) for (const id of took) { const r = d.photos[id]; if (okRec(r) && S.items[id] && S.items[id].type === 'photo') { await ph.put(id, r.s ? { s: r.s, iv: r.iv, d: r.d } : { d: r.d }); phCache.delete(id); } }
      for (const x of all()) if (x.enc) wipe(x); if (d.set) S.set = Object.assign(S.set, d.set, { lastBackup: S.set.lastBackup }); S.seeded = true; await persist(); applyTheme(); go('/'); render(); if (b.dataset.a === 'swap') toast('Backup restaurado ✅'); }); });
}
function bkBanner() {
  if (S.set.bkRemind === false) return ''; const notes = all().filter(x => x.type === 'note' && !x.trashed).length; if (notes < 3) return '';
  const last = Math.max(S.set.lastBackup || 0, S.set.firstUse || Date.now()), snooze = S.set.bkSnooze || 0;
  if (Date.now() - last < 7 * DAY || Date.now() - snooze < 3 * DAY) return '';
  const days = Math.floor((Date.now() - (S.set.lastBackup || S.set.firstUse)) / DAY);
  return `<div class="bkban"><span>💾</span><div><b>${S.set.lastBackup ? `Faz ${days} dias sem backup` : 'Você ainda não fez backup'}</b><small>Guarde uma cópia no Google Drive para não perder nada.</small></div><button class="btn" data-a="drive">Salvar</button><button class="ib" data-a="bkno" aria-label="Depois">✕</button></div>`;
}

/* ---------- fotos ---------- */
const phCache = new Map();
const ph = {
  tx(mode) { return idb.db.transaction('ph', mode).objectStore('ph'); },
  get(id) { return new Promise((ok, no) => { const q = ph.tx('readonly').get(id); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); },
  put(id, v) { return new Promise((ok, no) => { const t = idb.db.transaction('ph', 'readwrite'); t.objectStore('ph').put(v, id); t.oncomplete = ok; t.onerror = () => no(t.error); }); },
  del(id) { return new Promise(ok => { const t = idb.db.transaction('ph', 'readwrite'); t.objectStore('ph').delete(id); t.oncomplete = ok; t.onerror = ok; }); },
  keys() { return new Promise(ok => { const q = ph.tx('readonly').getAllKeys(); q.onsuccess = () => ok(q.result || []); q.onerror = () => ok([]); }); }
};
const okRec = r => r && typeof r === 'object' && typeof r.d === 'string' && (r.s ? /^[0-9a-f]{32}$/.test(r.s) && typeof r.iv === 'string' : /^data:image\/(png|jpe?g|webp);base64,/.test(r.d));
async function sealPhoto(it, src) { const L = encLockOf(it), key = L && K.get(L.lock.salt);
  if (L && key) { const b = await sealBox(key, { src }, L.lock.salt); it.bs = L.lock.salt; return b; } it.bs = ''; return { d: src }; }
async function putPhoto(it, src) { phCache.set(it.id, src); await ph.put(it.id, await sealPhoto(it, src)); }
async function getPhoto(it) { if (phCache.has(it.id)) return phCache.get(it.id); const r = await ph.get(it.id).catch(() => null); if (!r) return it.thumb || '';
  let src = r.d; if (r.s) { const key = K.get(r.s); if (!key) return it.thumb || ''; try { src = (await openBox(key, r)).src; } catch (e) { return it.thumb || ''; } } phCache.set(it.id, src); return src; }
// deixa cada foto guardada com a proteção certa (com senha dentro de pasta trancada, sem senha fora)
async function syncPhotos() { if (!idb.db) return;
  for (const x of all()) { if (x.type !== 'photo') continue; const L = encLockOf(x), want = L ? L.lock.salt : ''; if ((x.bs || '') === want) continue;
    if (want && !K.get(want)) continue; const r = await ph.get(x.id).catch(() => null); if (!r) { x.bs = want; continue; }
    let src = r.d; if (r.s) { const k = K.get(r.s); if (!k) continue; try { src = (await openBox(k, r)).src; } catch (e) { continue; } }
    await ph.put(x.id, await sealPhoto(x, src)); } }
async function phGC() { if (!idb.db) return; for (const k of await ph.keys()) if (!S.items[k]) await ph.del(k); }
const shrinkTo = (f, M, q) => new Promise((ok, no) => { const u = URL.createObjectURL(f), im = new Image(); im.onerror = () => { URL.revokeObjectURL(u); no(new Error('img')); };
  im.onload = () => { const k = Math.min(1, M / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok({ src: c.toDataURL('image/jpeg', q), w: im.width, h: im.height }); }; im.src = u; });
function addPhotos(parent) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; noRelock = Date.now() + 300000;
  inp.onchange = async () => { noRelock = Date.now() + 5000; const fs = [...inp.files]; if (!fs.length) return; let n = 0;
    for (const f of fs) { toast(`📷 Adicionando ${n + 1} de ${fs.length}…`);
      try { const big = await shrinkTo(f, 2000, .85), th = await shrinkTo(f, 420, .72); const d = new Date(f.lastModified || Date.now());
        const it = mk('photo', parent, { name: (f.name || '').replace(/\.[^.]+$/, '').replace(/^(IMG|PXL|Screenshot)[-_]?/i, '').slice(0, 80) || 'Foto ' + d.toLocaleDateString('pt-BR'), thumb: th.src, w: big.w, h: big.h, taken: +d });
        await putPhoto(it, big.src); n++; } catch (e) {} }
    save(); render(); toast(n ? `📷 ${plural(n, 'foto adicionada', 'fotos adicionadas')}` : 'Não consegui abrir essas fotos'); };
  inp.click();
}
const pcard = it => `<div class="pcard" data-open="${it.id}" role="button" tabindex="0" aria-label="${esc(nm(it))}"><img src="${it.thumb || ''}" alt="" loading="lazy" draggable="false">${it.top ? '<span class="ppin">📌</span>' : ''}${it.fav ? '<span class="pfav">★</span>' : ''}</div>`;
const pgrid = list => `<div class="pgrid">${list.map(pcard).join('')}</div>`;
let phvClose = null;
function viewer(it) {
  if (phvClose) phvClose(true);
  const list = sorted(kids(it.parent || null).filter(x => x.type === 'photo')); let i = Math.max(0, list.findIndex(x => x.id === it.id));
  const ov = document.createElement('div'); ov.className = 'phv';
  ov.innerHTML = `<div class="phv-top"><button class="ib" data-v="x" aria-label="Fechar">${IC.back}</button><div class="phv-t"><b></b><small></small></div><button class="ib" data-v="share" aria-label="Compartilhar"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="ib" data-v="more" aria-label="Opções">${IC.more}</button></div>
    <div class="phv-stage"><img alt="" draggable="false"></div><button class="phv-nav l" data-v="prev" aria-label="Anterior">‹</button><button class="phv-nav r" data-v="next" aria-label="Próxima">›</button>`;
  document.body.appendChild(ov); history.pushState({ phv: 1 }, '', location.href);
  const img = ov.querySelector('img'), stage = ov.querySelector('.phv-stage');
  const show = async () => { const x = list[i]; ov.querySelector('.phv-t b').textContent = nm(x); ov.querySelector('.phv-t small').textContent = `${i + 1} de ${list.length}`;
    ov.querySelector('.l').hidden = i === 0; ov.querySelector('.r').hidden = i === list.length - 1; stage.classList.remove('zoom'); img.src = x.thumb || ''; const s = await getPhoto(x); if (list[i] === x) img.src = s; };
  const step = d => { const j = i + d; if (j < 0 || j >= list.length) return; i = j; show(); };
  const close = silent => { if (!ov.isConnected) return; ov.remove(); phvClose = null; removeEventListener('popstate', pop); removeEventListener('keydown', key); if (!silent && history.state && history.state.phv) history.back(); };
  const pop = () => close(true), key = e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); };
  addEventListener('popstate', pop); addEventListener('keydown', key); phvClose = close;
  ov.addEventListener('click', async e => { const b = e.target.closest('[data-v]'); if (!b) return; const v = b.dataset.v, x = list[i];
    if (v === 'x') close(); if (v === 'prev') step(-1); if (v === 'next') step(1); if (v === 'more') itemMenu(x.id); if (v === 'share') sharePhoto(x); });
  let sx = 0, sy = 0, t0 = 0, lastTap = 0;
  stage.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; t0 = Date.now(); });
  stage.addEventListener('pointerup', e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (stage.classList.contains('zoom')) { if (Date.now() - lastTap < 300) stage.classList.remove('zoom'); lastTap = Date.now(); return; }
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) { step(dx < 0 ? 1 : -1); return; } if (dy > 110 && Math.abs(dy) > Math.abs(dx)) { close(); return; }
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { if (Date.now() - lastTap < 300) { stage.classList.add('zoom'); const r = img.getBoundingClientRect(); requestAnimationFrame(() => { stage.scrollLeft = (e.clientX - r.left) * 2 - innerWidth / 2; stage.scrollTop = (e.clientY - r.top) * 2 - innerHeight / 2; }); } else ov.classList.toggle('bare'); lastTap = Date.now(); } });
  show();
}
async function sharePhoto(x) {
  const src = await getPhoto(x); try { const blob = await (await fetch(src)).blob(), file = new File([blob], nm(x).replace(/[\\/:*?"<>|]/g, '-') + '.jpg', { type: blob.type || 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { noRelock = Date.now() + 180000; await navigator.share({ files: [file], title: nm(x) }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  downloadPhoto(x);
}
async function downloadPhoto(x) { const a = document.createElement('a'); a.href = await getPhoto(x); a.download = nm(x).replace(/[\\/:*?"<>|]/g, '-') + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); toast('Foto baixada ⬇️'); }

/* ---------- telas ---------- */
function viewHome() {
  bar(`<div class="brand"><i>${IC.logo}</i><span class="bn">Pastas Online<small>Criado por Daniel Loquetti</small></span></div><span class="sp"></span><button class="ib bar-menu" data-go="/buscar" aria-label="Buscar">${IC.search}</button><button class="ib" data-a="settings" aria-label="Ajustes">${IC.gear}</button>`);
  const h = new Date().getHours(), hi = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const notes = all().filter(x => x.type === 'note' && alive(x) && !hidden(x)), folders = all().filter(x => x.type === 'folder' && alive(x) && !hidden(x));
  const favs = sorted(all().filter(x => x.fav && alive(x) && !hidden(x)));
  const rk = sorted(kids(null)), rf = rk.filter(x => x.type === 'folder'), rd = rk.filter(x => x.type === 'note'), rp = rk.filter(x => x.type === 'photo');
  const nph = all().filter(x => x.type === 'photo' && alive(x) && !hidden(x)).length;
  let o = `<div class="hero"><h1>${hi}! 👋</h1><p>${plural(folders.length, 'pasta', 'pastas')} · ${plural(notes.length, 'documento', 'documentos')}${nph ? ' · ' + plural(nph, 'foto', 'fotos') : ''}</p></div>
    <div class="search" data-go="/buscar">${IC.search}<input placeholder="Buscar nas suas pastas e textos" readonly tabindex="-1"></div>` + bkBanner();
  if (favs.length) o += `<section class="sec"><div class="sh"><h2>⭐ Favoritos</h2></div>${favs.some(x => x.type === 'folder') ? `<div class="fgrid">${favs.filter(x => x.type === 'folder').map(fcard).join('')}</div>` : ''}${favs.some(x => x.type === 'note') ? `<div class="dlist" style="margin-top:12px">${favs.filter(x => x.type === 'note').map(x => dcard(x, { path: true })).join('')}</div>` : ''}${favs.some(x => x.type === 'photo') ? `<div style="margin-top:12px">${pgrid(favs.filter(x => x.type === 'photo'))}</div>` : ''}</section>`;
  const rems = visibleNotes().filter(x => x.rem).sort((a, b) => a.rem - b.rem);
  if (rems.length) o += `<section class="sec"><div class="sh"><h2>⏰ Lembretes</h2></div><div class="dlist">${rems.map(x => dcard(x, { path: true })).join('')}</div></section>`;
  o += `<section class="sec"><div class="sh"><h2>Minhas pastas</h2><button data-a="newfolder">+ Nova pasta</button></div>${rf.length ? `<div class="fgrid">${rf.map(fcard).join('')}</div>` : emptyBox('🗂️', 'Nenhuma pasta ainda', 'Crie uma pasta para cada assunto: escola, programação, ideias…', '<button class="btn" data-a="newfolder">Criar pasta</button>')}</section>`;
  if (rd.length) o += `<section class="sec"><div class="sh"><h2>Documentos soltos</h2></div><div class="dlist">${rd.map(x => dcard(x)).join('')}</div></section>`;
  if (rp.length) o += `<section class="sec"><div class="sh"><h2>Fotos soltas<span class="cnt">${rp.length}</span></h2><button data-a="addphoto">+ Adicionar</button></div>${pgrid(rp)}</section>`;
  o += `<p class="foot">Criado por Daniel Loquetti · Tudo salvo neste aparelho</p>`;
  $('#main').innerHTML = o;
}

function viewFolder(f) {
  const p = path(f.id);
  bar(`<button class="ib" data-go="${upOf(f)}" aria-label="Voltar">${IC.back}</button><span class="bt"></span>${path(f.id).concat(f).some(needsLock) ? '<button class="ib lockbtn" data-a="lockall" aria-label="Trancar agora" title="Trancar agora">🔒</button>' : ''}<button class="ib ${f.fav ? 'on' : ''}" data-a="fav" data-id="${f.id}" aria-label="Favorito">${IC.star(f.fav)}</button><button class="ib" data-more="${f.id}" aria-label="Opções">${IC.more}</button>`);
  const k = sorted(kids(f.id)), fs = k.filter(x => x.type === 'folder'), ds = k.filter(x => x.type === 'note'), ps = k.filter(x => x.type === 'photo');
  let o = crumbs(p) + (coverBg(f) ? `<div class="cover" style="--c:${f.color};background:${coverBg(f)}"></div>` : '') + `<div class="fh${coverBg(f) ? ' oncov' : ''}">${fold(f, 58)}<div><h1>${esc(nm(f))}</h1><p>${ctxt({ f: fs.length, d: ds.length, p: ps.length })}</p></div></div>`;
  if (!k.length) o += emptyBox(f.icon || '📂', 'Pasta vazia', 'Crie aqui dentro outras pastas, documentos ou fotos.', '<button class="btn" data-a="newnote">📄 Novo documento</button><button class="btn soft" data-a="newfolder">📁 Nova pasta</button><button class="btn soft" data-a="addphoto">📷 Fotos</button>');
  if (fs.length) o += `<section class="sec"><div class="sh"><h2>Pastas<span class="cnt">${fs.length}</span></h2><button data-a="newfolder">+ Nova</button></div><div class="fgrid">${fs.map(fcard).join('')}</div></section>`;
  if (ds.length) o += `<section class="sec"><div class="sh"><h2>Documentos<span class="cnt">${ds.length}</span></h2><button data-a="newnote">+ Novo</button></div><div class="dlist">${ds.map(x => dcard(x)).join('')}</div></section>`;
  if (ps.length) o += `<section class="sec"><div class="sh"><h2>Fotos<span class="cnt">${ps.length}</span></h2><button data-a="addphoto">+ Adicionar</button></div>${pgrid(ps)}</section>`;
  $('#main').innerHTML = o;
  const io = new IntersectionObserver(([e]) => { const t = $('#bar .bt'); if (t) t.textContent = e.isIntersecting ? '' : nm(f); }); io.observe($('.fh h1'));
}

let q = '', qf = 'tudo';
function viewSearch() {
  bar(`<button class="ib" data-go="/" aria-label="Voltar">${IC.back}</button><span class="bt">Buscar</span>`);
  $('#main').innerHTML = `<div class="search" style="margin-top:8px">${IC.search}<input id="qin" placeholder="Digite para buscar…" value="${esc(q)}" autocomplete="off" enterkeyhint="search"></div>
    <div class="chipbar">${[['tudo', 'Tudo'], ['folder', 'Pastas'], ['note', 'Documentos'], ['photo', 'Fotos']].map(([k, l]) => `<button class="chip" data-qf="${k}" aria-pressed="${qf === k}">${l}</button>`).join('')}</div><div id="qres"></div>`;
  const inp = $('#qin'); inp.oninput = () => { q = inp.value; results(); }; setTimeout(() => inp.focus(), 60); results();
}
function results() {
  const box = $('#qres'); if (!box) return; const t = q.trim().toLowerCase();
  if (!t) { box.innerHTML = emptyBox('🔎', 'O que você procura?', 'Busco no nome das pastas, no título e dentro do texto dos documentos.'); return; }
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), nt = norm(t);
  const hl = s => { const n = norm(s), i = n.indexOf(nt); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + t.length)) + '</mark>' + esc(s.slice(i + t.length)); };
  const hits = all().filter(x => alive(x) && !hidden(x) && (qf === 'tudo' || x.type === qf) && (norm(nm(x)).includes(nt) || (x.type === 'note' && norm(x.text || '').includes(nt))));
  hits.sort((a, b) => (norm(nm(b)).includes(nt) - norm(nm(a)).includes(nt)) || b.updated - a.updated);
  const fs = hits.filter(x => x.type === 'folder'), ds = hits.filter(x => x.type === 'note'), hp = hits.filter(x => x.type === 'photo');
  let o = ''; if (!hits.length) o = emptyBox('🤔', 'Nada encontrado', `Não achei “${esc(q)}”. Tente outra palavra.`);
  if (fs.length) o += `<section class="sec"><div class="sh"><h2>Pastas<span class="cnt">${fs.length}</span></h2></div><div class="fgrid">${fs.map(fcard).join('')}</div></section>`;
  if (ds.length) o += `<section class="sec"><div class="sh"><h2>Documentos<span class="cnt">${ds.length}</span></h2></div><div class="dlist">${ds.map(x => { const tx = x.text || '', i = norm(tx).indexOf(nt); const sn = i >= 0 ? hl((i > 40 ? '…' : '') + tx.slice(Math.max(0, i - 40), i + 120)) : esc(tx.slice(0, 140)); return dcard(x, { path: true, title: hl(nm(x)), snip: sn }); }).join('')}</div></section>`;
  if (hp.length) o += `<section class="sec"><div class="sh"><h2>Fotos<span class="cnt">${hp.length}</span></h2></div>${pgrid(hp)}</section>`;
  box.innerHTML = o;
}

function viewTrash() {
  bar(`<button class="ib" data-go="/" aria-label="Voltar">${IC.back}</button><span class="bt">Lixeira</span>`);
  const tr = all().filter(x => x.trashed && !hidden(x)).sort((a, b) => b.trashed - a.trashed);
  let o = `<div class="hero"><h1>Lixeira</h1><p>Itens apagados ficam aqui até você esvaziar.</p></div>`;
  if (!tr.length) o += emptyBox('🧺', 'A lixeira está vazia', 'Quando você apagar uma pasta ou documento, ele aparece aqui.');
  else o += `<div class="brow" style="margin:6px 0 4px"><button class="btn red" data-a="emptytrash">${IC.trash} Esvaziar lixeira</button></div><section class="sec"><div class="dlist">${tr.map(x => `<div class="dcard">${x.type === 'folder' ? fold(x, 40) : x.type === 'photo' ? `<img class="tth" src="${x.thumb || ''}" alt="">` : '<span class="dic"><i></i></span>'}<span class="dt"><b>${esc(nm(x))}</b><small>apagado ${ago(x.trashed)}${x.type === 'folder' ? ' · ' + plural(desc(x.id).length, 'item dentro', 'itens dentro') : ''}</small></span><button class="btn soft" style="height:38px;padding:0 12px;font-size:13.5px" data-a="restore" data-id="${x.id}">Restaurar</button><button class="ib" data-a="kill" data-id="${x.id}" aria-label="Apagar de vez" style="color:#e5484d">${IC.trash}</button></div>`).join('')}</div></section>`;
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
  ['img', '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="4.5" width="18" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="10" r="1.8" fill="currentColor"/><path d="M4 18l5-5 4 4 3-3 4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>', 'Imagem'],
  ['table', '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="4.5" width="18" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 9.5h18M3 14.5h18M9.5 4.5v15M15 4.5v15" stroke="currentColor" stroke-width="1.6"/></svg>', 'Tabela'],
  ['link', '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', 'Link'],
  ['color', '<span class="cbtn">A<i></i></span>', 'Cores'],
  ['mic', '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', 'Ditado por voz'], '|',
  ['undo', '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>', 'Desfazer'],
  ['redo', '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M15 7l5 5-5 5M20 12H9a5 5 0 0 0 0 10h2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>', 'Refazer']];

/* ---------- código colorido ---------- */
const LN = { py: 'Python', js: 'JavaScript', html: 'HTML', css: 'CSS', zelt: 'Zelt' };
const words2set = t => new Set(t.split(' '));
const PYK = words2set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case');
const PYB = words2set('print input len range int str float bool list dict set tuple open type sum min max abs round sorted reversed enumerate zip map filter isinstance super self format help random math time');
const JSK = words2set('break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield async await of null undefined true false');
const JSB = words2set('console document window Math JSON Array Object String Number Boolean Promise Date alert prompt confirm fetch setTimeout setInterval clearInterval parseInt parseFloat localStorage');
const sp = (c, t) => `<span class="tk-${c}">${esc(t)}</span>`;
const scan = (src, re, fn) => { let o = '', i = 0, m; re.lastIndex = 0; while ((m = re.exec(src))) { if (!m[0]) { re.lastIndex++; continue; } o += esc(src.slice(i, m.index)) + fn(m, src, re.lastIndex); i = re.lastIndex; } return o + esc(src.slice(i)); };
const callNext = (src, at) => /^\s*\(/.test(src.slice(at, at + 40));
function hlPy(src) { let prev = '';
  return scan(src, /(#[^\n]*)|([rbfuRBFU]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?))|(\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(@?[A-Za-z_À-ÿ][\wÀ-ÿ]*)/g, (m, src, at) => {
    if (m[1]) return sp('c', m[1]); if (m[2]) return sp('s', m[2]); if (m[3]) return sp('n', m[3]);
    const w = m[4], p = prev; prev = w; if (w[0] === '@') return sp('f', w);
    if (PYK.has(w)) return sp('k', w); if (p === 'def' || p === 'class') return sp('f', w);
    if (callNext(src, at)) return sp(PYB.has(w) ? 'b' : 'f', w); return PYB.has(w) ? sp('b', w) : esc(w); }); }
function hlJs(src) { let prev = '';
  return scan(src, /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|`(?:\\.|[^`\\])*`?)|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_$À-ÿ][\w$À-ÿ]*)/g, (m, src, at) => {
    if (m[1]) return sp('c', m[1]); if (m[2]) return sp('s', m[2]); if (m[3]) return sp('n', m[3]);
    const w = m[4], p = prev; prev = w; if (JSK.has(w)) return sp('k', w); if (p === 'function' || p === 'class') return sp('f', w);
    if (callNext(src, at)) return sp('f', w); return JSB.has(w) ? sp('b', w) : esc(w); }); }
function hlCss(src) {
  return scan(src, /(\/\*[\s\S]*?(?:\*\/|$))|("[^"\n]*"?|'[^'\n]*'?)|(#[0-9a-fA-F]{3,8}\b)|(-?\d*\.?\d+(?:px|em|rem|%|vh|vw|s|ms|deg|fr)?\b)|([\w-]+)(?=\s*:(?![^{\n]*\{))|([^{};\n]+?)(?=\s*\{)|(@[\w-]+)/g, m =>
    m[1] ? sp('c', m[1]) : m[2] ? sp('s', m[2]) : m[3] || m[4] ? sp('n', m[0]) : m[5] ? sp('a', m[5]) : m[6] ? sp('t', m[6]) : sp('k', m[7])); }
function hlHtml(src) {
  let o = '', i = 0, m; const re = /<!--[\s\S]*?(?:-->|$)|<\/?[A-Za-z][^>]*>?/g;
  while ((m = re.exec(src))) { o += esc(src.slice(i, m.index)); const t = m[0]; i = re.lastIndex;
    if (t.startsWith('<!--')) { o += sp('c', t); continue; }
    const mm = t.match(/^(<\/?)([A-Za-z][\w-]*)([\s\S]*?)(\/?>)?$/);
    o += esc(mm[1]) + sp('t', mm[2]) + scan(mm[3] || '', /([^\s=>"']+)(\s*=\s*)?("[^"]*"?|'[^']*'?|[^\s"'>]+)?/g, x => sp('a', x[1]) + (x[2] ? esc(x[2]) : '') + (x[3] ? sp('s', x[3]) : '')) + (mm[4] ? esc(mm[4]) : '');
    const tag = mm[2].toLowerCase();
    if (mm[1] === '<' && (tag === 'script' || tag === 'style')) { const end = src.toLowerCase().indexOf('</' + tag, i); const body = src.slice(i, end < 0 ? src.length : end); o += tag === 'script' ? hlJs(body) : hlCss(body); i += body.length; re.lastIndex = i; } }
  return o + esc(src.slice(i)); }
function hlZelt(src) { const Z = window.Zelt; if (!Z) return esc(src); const pl = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return scan(src, /(\/\/[^\n]*)|("[^"\n]*"?)|(#[0-9a-fA-F]{3,8}\b|\d+(?:[.,]\d+)?%?)|([A-Za-zÀ-ÿ_][\wÀ-ÿ]*)/g, m => {
    if (m[1]) return sp('c', m[1]); if (m[2]) return sp('s', m[2]); if (m[3]) return sp('n', m[3]);
    const w = m[4], p = pl(w); if (Z.ELEM[p]) return sp('t', w); if (Z.PROPS.includes(p)) return sp('a', w); if (Z.KW.includes(p)) return sp('k', w);
    if (Z.CORES[p] || Z.FONTES[p] || Z.ANIMS[p] || Z.TAMS[p] != null || Z.SOMBRAS[p]) return sp('n', w); return sp('f', w); }); }
const HL = { py: hlPy, js: hlJs, css: hlCss, html: hlHtml, zelt: hlZelt };
let pageHint = '';
const hintOf = n => { const t = [...path(n.id), n].map(x => x.name || '').join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return /\bzelt\b/.test(t) ? 'zelt' : /java\s*script|\bjs\b|node/.test(t) ? 'js' : /p[iy]th?on|\bpy\b/.test(t) ? 'py' : /\bhtml\b/.test(t) ? 'html' : /\bcss\b/.test(t) ? 'css' : ''; };
const strongPy = t => /\b(def|elif|print|input|True|False|None)\b|^\s*(if|for|while|else|try|except)\b[^{\n]*:\s*$/m.test(t) && !/[{};]\s*$/m.test(t);
const strongJs = t => /\b(const|let|var|function|console\.\w+|document\.|alert)\b|=>|===|[{};]\s*$/m.test(t);
const langPick = pre => pre.dataset.fix || langOf(preText(pre));
const isZelt = t => /^\s*(pag|tit|sub|txt|bot|img|lnk|cx|lin|lst|cmp)\s*("|\{)/m.test(t) || (/^\s*[vc]\s+[A-Za-zÀ-ÿ_]\w*\s*=/m.test(t) && !/\b(const|let|var|function|def|print)\b/.test(t));
function langOf(t) {
  if (pageHint === 'zelt' || isZelt(t)) return 'zelt';
  if (/^\s*(<!--|<!doctype|<\/?[a-z][\w-]*[\s>\/])/i.test(t)) return 'html';
  if (pageHint === 'js' && !strongPy(t)) return 'js';
  if (pageHint === 'py' && !strongJs(t)) return 'py';
  if (/\b(def|elif|print|input|import|range|True|False|None)\b|:\s*$/m.test(t) && !/[{};]\s*$/m.test(t)) return 'py';
  if (/^\s*[^\n{()=]+\{\s*$|^\s*[^\n{()=]+\{[^}]*:[^}]*;/m.test(t) && /[\w-]+\s*:\s*[^;\n]+;/.test(t) && !/\b(function|const|let|var|def)\b|=>/.test(t)) return 'css';
  if (/\b(const|let|var|function|console\.\w+|document\.|alert)\b|=>|===|;\s*$/m.test(t)) return 'js';
  return 'py';
}
const preText = pre => { const c = pre.cloneNode(true); c.querySelectorAll('br').forEach(b => b.replaceWith('\n')); c.querySelectorAll('div,p').forEach(d => d.before('\n')); return c.textContent.replace(/\u200b/g, ''); };
const setCaretAt = (el, off) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, acc = 0; const r = document.createRange();
  while ((n = w.nextNode())) { if (acc + n.length >= off) { r.setStart(n, off - acc); break; } acc += n.length; }
  if (!n) { r.selectNodeContents(el); r.collapse(false); } else r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
function paintPre(pre, live) {
  let t = preText(pre); if (live && /\n$/.test(t)) return; const lang = pre.dataset.fix || langOf(t);
  const off = live ? textAround(pre)[0].length : -1; if (!live) t = t.replace(/\n+$/, '');
  const h = HL[lang](t) || '<br>'; pre.dataset.lang = lang; if (pre.innerHTML === h) return; pre.innerHTML = h; if (live) setCaretAt(pre, off);
}
// transforma linhas de código soltas (parágrafos) em blocos de código
const CODE_LINE = [/^(def|class)\s+\w+.*:\s*$/, /^(if|elif|for|while|with|try|except|else|finally)\b.*:\s*(#.*)?$/, /^(import|from)\s+[\w.]+(\s+import\s+[\w*, ]+)?(\s+as\s+\w+)?\s*$/,
  /^(return|break|continue|pass|raise|del|global)\b/, /^(print|input|len|range|int|str|float)\s*\(/, /^[A-Za-z_][\w.]*(\[[^\]]*\])?\s*([+\-*/%]|\/\/)?=\s*[^=\s].{0,100}$/, /^[A-Za-z_][\w.]*\(.*\)\s*;?$/,
  /^(const|let|var|function|async function|export|document\.|console\.|window\.)/, /^<\/?[a-zA-Z!][^>]*>?/, /^[.#]?[a-zA-Z][\w\-\s,.#:>*]*\{\s*$/, /^[a-z-]+\s*:\s*[^;]+;\s*$/, /^[\])}]+[;,)]*$/,
  /^(if|else|for|while|switch|try|catch|do)\b.*\{\s*$/, /^\}\s*(else\b.*|catch\b.*)?\{?\s*$/, /^[\w.$]+(\+\+|--)\s*;?$/, /=>\s*\{?\s*$/, /^(alert|prompt)\s*\(/];
const isCode = t => { t = t.trim(); if (!t || t.length > 160) return false; if (/^[A-ZÀ-Ú][a-zà-ú]+(\s+[a-zà-úA-ZÀ-Ú]+){5,}[.!?]?$/.test(t)) return false; return CODE_LINE.some(r => r.test(t)); };
function codeify(root) {
  const kids = [...root.children]; let changed = false;
  const f = kids.map(k => k.tagName === 'PRE' ? 2 : /^(P|DIV)$/.test(k.tagName) && !k.querySelector('img,table') && isCode(k.textContent) ? 1 : 0);
  for (let pass = 0; pass < 2; pass++) kids.forEach((k, i) => { if (!f[i] && k.tagName === 'P' && /^#\s\S|^(\/\/|<!--)/.test(k.textContent.trim()) && (f[i - 1] || f[i + 1])) f[i] = 1; });
  for (let i = 0; i < kids.length;) { if (!f[i]) { i++; continue; } let j = i; while (j < kids.length && f[j]) j++;
    if (f.slice(i, j).includes(1)) { const run = kids.slice(i, j), pre = document.createElement('pre'); pre.textContent = run.map(k => k.tagName === 'PRE' ? preText(k).replace(/\n+$/, '') : k.textContent.replace(/\u00a0/g, ' ')).join('\n'); run[0].before(pre); run.forEach(k => k.remove()); changed = true; }
    i = j; }
  return changed;
}
// barra de cada bloco de código: linguagem, rodar e copiar
/* Janelinha de código igual à do StudyCode: um campo de texto transparente por cima do bloco colorido.
   A cor aparece na hora em que você digita, e fecha ( ) [ ] { } " " sozinho. */
const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };
function paintCode(p, v) { const l = p.dataset.fix || langOf(v); p.dataset.lang = l; p.innerHTML = (HL[l](v) || '') + (v === '' || /\n$/.test(v) ? '\u200b' : ''); return l; }
// várias linhas selecionadas + botão < > = um bloco de código com todas elas
function manyToCode(ed) {
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return false; const r = s.getRangeAt(0);
  const top = n => { while (n && n.parentNode !== ed) n = n.parentNode; return n; };
  const a = top(r.startContainer), b = top(r.endContainer); if (!a || !b || a === b) return false;
  const run = []; for (let n = a; n; n = n.nextElementSibling) { run.push(n); if (n === b) break; }
  if (run.some(n => /^(TABLE|PRE|HR)$/.test(n.tagName) || (n.querySelector && n.querySelector('img,table')))) { toast('Selecione só linhas de texto'); return true; }
  const lines = []; run.forEach(n => { if (/^(UL|OL)$/.test(n.tagName)) n.querySelectorAll('li').forEach(li => lines.push(li.textContent)); else { const c = n.cloneNode(true); c.querySelectorAll('br').forEach(x => x.replaceWith('\n')); lines.push(c.textContent); } });
  const pre = document.createElement('pre'); pre.textContent = lines.join('\n').replace(/\u00a0/g, ' ').replace(/\n+$/, '');
  a.before(pre); run.forEach(n => n.remove()); exitAfter(pre); return true;
}
// código volta a ser texto comum (uma linha por parágrafo)
function codeToText(p) { const ls = preText(p).replace(/\s+$/, '').split('\n'); const ps = ls.filter(l => l.trim()).map(l => { const x = document.createElement('p'); x.textContent = keepIndent(l); return x; }); if (!ps.length) { const x = document.createElement('p'); x.innerHTML = '<br>'; ps.push(x); } p.replaceWith(...ps); return ps; }
function exitCode(ed, p) { const ta = document.activeElement; if (ta && ta.classList.contains('cta')) ta.blur(); ed.focus({ preventScroll: true }); exitAfter(p); const s = getSelection(); const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode); n && n.scrollIntoView && n.scrollIntoView({ block: 'nearest' }); }
function codeUI(ed, onChange) {
  const note = ed.parentNode; let layer = note.querySelector('.codeui'); if (layer) layer.remove(); layer = document.createElement('div'); layer.className = 'codeui'; note.appendChild(layer);
  const W = new Map(); let raf = 0; const changed = () => onChange && onChange();
  const place = (p, w) => {
    const cs = getComputedStyle(p), l = p.dataset.fix || p.dataset.lang || langOf(preText(p));
    const top = p.offsetTop + 'px', left = p.offsetLeft + 'px', wd = p.offsetWidth + 'px';
    Object.assign(w.bar.style, { top, left, width: wd });
    Object.assign(w.ta.style, { top, left, width: wd, height: p.offsetHeight + 'px', fontFamily: cs.fontFamily, fontSize: cs.fontSize, lineHeight: cs.lineHeight, letterSpacing: cs.letterSpacing, tabSize: cs.tabSize, paddingTop: cs.paddingTop, paddingRight: cs.paddingRight, paddingBottom: cs.paddingBottom, paddingLeft: cs.paddingLeft, borderRadius: cs.borderRadius });
    const lb = LN[l] + ' ▾'; if (w.lg.textContent !== lb) w.lg.textContent = lb; w.run.hidden = l === 'css';
    if (document.activeElement !== w.ta) { const t = preText(p); if (w.ta.value !== t) w.ta.value = t; }
  };
  const make = p => {
    const ta = document.createElement('textarea'); ta.className = 'cta'; ta.spellcheck = false; ta.setAttribute('autocapitalize', 'off'); ta.setAttribute('autocomplete', 'off'); ta.setAttribute('autocorrect', 'off'); ta.setAttribute('aria-label', 'Código');
    ta.value = preText(p);
    const bar = document.createElement('div'); bar.className = 'cbar';
    bar.innerHTML = '<button class="clang" data-a="lg" aria-label="Trocar linguagem"></button><span class="sp"></span><button data-a="run">▶ Rodar</button><button data-a="txt" class="cdel ctxt" aria-label="Virar texto comum">Aa</button><button data-a="copy" class="cdel" aria-label="Copiar código">📋</button><button data-a="del" class="cdel" aria-label="Apagar este código">🗑️</button>';
    const w = { ta, bar, lg: bar.querySelector('.clang'), run: bar.querySelector('[data-a=run]') }; ta._pre = p;
    layer.append(ta, bar);
    const ins = t => { if (!document.execCommand('insertText', false, t)) { const a = ta.selectionStart; ta.setRangeText(t, a, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } };
    const sync = () => { paintCode(p, ta.value); place(p, w); upd(); changed(); };
    ta.addEventListener('input', sync);
    ta.addEventListener('focus', () => { p.classList.add('editing'); state(); });
    ta.addEventListener('blur', () => { setTimeout(state, 0); p.classList.remove('editing'); paintCode(p, ta.value.replace(/\s+$/, '')); upd(); changed(); });
    ta.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); ins('    '); } });
    ta.addEventListener('beforeinput', e => {
      const t = e.inputType, a = ta.selectionStart, b = ta.selectionEnd, v = ta.value;
      if (t === 'insertLineBreak' || t === 'insertParagraph') {
        e.preventDefault();
        const ls = v.lastIndexOf('\n', a - 1) + 1, line = v.slice(ls, a), ind = line.match(/^[ \t]*/)[0];
        // Enter numa linha vazia no fim do código = sair da janelinha
        if (a === b && !line.trim() && !v.slice(a).trim() && (ls > 0 || !v.trim())) { ta.setSelectionRange(Math.max(0, ls - 1), v.length); if (ta.selectionStart !== ta.selectionEnd) document.execCommand('delete') || ta.setRangeText(''); paintCode(p, ta.value); exitCode(ed, p); changed(); return; }
        const open = /[{(\[:]\s*$/.test(line), nx = v[a];
        if (open && nx && ')]}'.includes(nx)) { ins('\n' + ind + '    ' + '\n' + ind); const c = a + 1 + ind.length + 4; ta.setSelectionRange(c, c); }
        else ins('\n' + ind + (open ? '    ' : ''));
        return;
      }
      if (t === 'insertText' && e.data && e.data.length === 1) {
        const c = e.data, nx = v[a];
        if (a === b && nx === c && ')]}"\'`'.includes(c)) { e.preventDefault(); ta.setSelectionRange(a + 1, a + 1); return; }
        if (PAIRS[c]) {
          if ('"\'`'.includes(c) && /[\wÀ-ÿ]/.test(v[a - 1] || '')) return;
          if (a === b && nx && !/[\s)\]};,:]/.test(nx)) return;
          e.preventDefault(); const sel = v.slice(a, b); ins(c + sel + PAIRS[c]); ta.setSelectionRange(a + 1, a + 1 + sel.length);
        }
        return;
      }
      if (t === 'deleteContentBackward' && a === b && a > 0 && PAIRS[v[a - 1]] && PAIRS[v[a - 1]] === v[a]) { e.preventDefault(); ta.setSelectionRange(a - 1, a + 1); document.execCommand('delete') || (ta.setRangeText(''), ta.dispatchEvent(new Event('input'))); }
    });
    bar.addEventListener('pointerdown', e => e.preventDefault());
    bar.addEventListener('click', e => { const bt = e.target.closest('[data-a]'); if (!bt) return; const k = bt.dataset.a;
      if (k === 'copy') copyText(ta.value.replace(/\s+$/, '')).then(() => toast('Código copiado ✅'));
      if (k === 'run') runCode(p);
      if (k === 'lg') langMenu(p, () => { paintCode(p, ta.value); upd(); changed(); });
      if (k === 'txt') { const ps = codeToText(p); upd(); changed(); toast('Virou texto comum', () => { ps[0].before(p); ps.forEach(x => x.remove()); upd(); changed(); }); }
      if (k === 'del') { const par = p.parentNode, nx = p.nextSibling; p.remove(); upd(); changed();
        toast('Código apagado', () => { par.insertBefore(p, nx && nx.parentNode === par ? nx : null); upd(); changed(); }); }
    });
    return w;
  };
  const lay = () => { raf = 0; if (!ed.isConnected) return; const pres = [...ed.querySelectorAll('pre')];
    for (const [p, w] of W) if (!pres.includes(p)) { w.ta.remove(); w.bar.remove(); W.delete(p); }
    pres.forEach(p => { if (p.getAttribute('contenteditable') !== 'false') p.setAttribute('contenteditable', 'false'); let w = W.get(p); if (!w) { w = make(p); W.set(p, w); } place(p, w); }); };
  const upd = () => { if (!raf) raf = requestAnimationFrame(lay); };
  upd.now = lay;
  upd.focus = (p, atEnd = true) => { lay(); const w = W.get(p); if (!w) return; w.ta.focus({ preventScroll: true }); if (atEnd) { const n = w.ta.value.length; w.ta.setSelectionRange(n, n); } p.scrollIntoView({ block: 'nearest' }); };
  try { new ResizeObserver(upd).observe(ed); } catch (e) {} addEventListener('resize', upd); upd(); return upd;
}
// salva o código limpo (sem os detalhes da janelinha)
function cleanHtml(ed) {
  const c = ed.cloneNode(true);
  c.querySelectorAll('pre').forEach(x => { x.removeAttribute('contenteditable'); x.classList.remove('editing'); if (!x.getAttribute('class')) x.removeAttribute('class'); const t = preText(x).replace(/\s+$/, ''); const l = x.dataset.fix || langOf(t); x.dataset.lang = l; x.innerHTML = HL[l](t) || ''; });
  return c.innerHTML;
}
function langMenu(pre, done) {
  const curL = pre.dataset.fix || '';
  const opts = [['', '✨', 'Automático', 'Eu descubro sozinho pela página e pelo código'], ['js', '🟨', 'JavaScript', 'console.log, let, const, function…'], ['py', '🐍', 'Python', 'print, input, def, if…:'], ['html', '🌐', 'HTML', '<h1>, <p>, <button>…'], ['css', '🎨', 'CSS', 'cores e estilos'], ['zelt', '🔥', 'Zelt', 'tit, txt, bot, { cor azul }…']];
  sheet(`<h3>Linguagem deste código</h3><p class="sub">As cores e o ▶ Rodar mudam conforme a linguagem</p><div class="acts">${opts.map(([k, e, n, d]) => `<button class="act" data-l="${k}" aria-pressed="${k === curL}"><span class="ai">${e}</span><span>${n}${k === curL ? ' ✓' : ''}<small>${esc(d)}</small></span></button>`).join('')}</div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (!b) return; close(); if (b.dataset.l) pre.dataset.fix = b.dataset.l; else delete pre.dataset.fix; paintPre(pre); done(); toast('Agora é ' + (b.dataset.l ? LN[b.dataset.l] : 'automático')); }); });
}
const copyText = t => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(() => { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); });
function runCode(pre) {
  const code = preText(pre).replace(/\n+$/, ''); let lang = pre.dataset.lang || langOf(code);
  if (pre.dataset.fix) lang = pre.dataset.fix;
  if (lang === 'py') return runPy(code);
  let doc = '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
  if (lang === 'zelt') { const r = window.Zelt ? Zelt.compile(code) : { ok: false, error: { line: 0, t: 'A Zelt não carregou', x: 'Feche e abra o app de novo.' } };
    if (r.ok) doc = r.html; else { const q = s => esc(String(s)).replace(/`([^`]+)`/g, '<b>$1</b>'); doc += `<style>body{font:16px/1.5 system-ui,sans-serif;margin:16px;color:#222}.b{background:#fee2e2;border:1px solid #fca5a5;border-radius:12px;padding:14px}</style><div class="b"><b>Erro na linha ${r.error.line}:</b> ${q(r.error.t)}<p>${q(r.error.x || '')}</p></div>`; } }
  else if (lang === 'html') doc += code;
  else doc += `<style>body{font:15px/1.5 ui-monospace,Menlo,monospace;margin:12px;color:#222}.e{color:#d12}.w{color:#b60}.l{border-bottom:1px solid #eee;padding:3px 0;white-space:pre-wrap}</style><div id="o"></div><script>(()=>{const o=document.getElementById('o');const f=x=>typeof x==='object'&&x!==null?JSON.stringify(x):String(x);const w=c=>(...a)=>{const d=document.createElement('div');d.className='l '+c;d.textContent=a.map(f).join(' ');o.appendChild(d)};console.log=w('');console.info=w('');console.warn=w('w');console.error=w('e');addEventListener('error',e=>w('e')('Erro: '+e.message+(e.lineno?' (linha '+e.lineno+')':'')))})()<\/script><script>${code.replace(/<\/script/gi, '<\\/script')}<\/script>`;
  sheet(`<div class="runh"><h3>▶ ${LN[lang]}</h3><span class="sp"></span><button class="btn soft again">↻ De novo</button><button class="ib" data-close aria-label="Fechar">✕</button></div><iframe class="runf" sandbox="allow-scripts allow-modals allow-forms allow-popups"></iframe>`, sh => {
    sh.classList.add('tall'); const f = sh.querySelector('iframe'); const go = () => { f.srcdoc = doc + `<!--${Date.now()}-->`; }; go(); sh.querySelector('.again').onclick = go; });
}
let pyP = null;
const loadPy = () => { if (pyP) return pyP; pyP = new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js'; sc.onload = () => loadPyodide().then(ok, no); sc.onerror = () => { sc.remove(); no(new Error('rede')); }; document.head.appendChild(sc); }); pyP.catch(() => { pyP = null; }); return pyP; };
const PY_DICAS = [[/NameError: name '(.+?)' is not defined/, n => `💡 O nome “${n}” não existe. Confira se escreveu certo ou se criou a variável antes.`], [/IndentationError/, () => '💡 Problema de espaço no começo da linha (indentação). Linhas dentro de if, for, def… precisam do mesmo recuo.'], [/SyntaxError/, () => '💡 Erro de escrita: confira parênteses, aspas e os dois-pontos “:” no fim do if/for/def.'], [/ZeroDivisionError/, () => '💡 Divisão por zero não existe.'], [/TypeError: can only concatenate str/, () => '💡 Para juntar texto com número use str(numero) ou uma f-string.'], [/ValueError: invalid literal for int/, () => '💡 int() recebeu algo que não é número.'], [/EOFError/, () => '💡 O input() ficou sem resposta.']];
const PY_RUN = `import sys, _relogio
_n = [0]
def _tr(f, e, a):
    _n[0] += 1
    if _n[0] % 3000 == 0 and _relogio.passou():
        raise KeyboardInterrupt('demorou demais')
    return _tr
_g = {'__name__': '__main__'}
sys.settrace(_tr)
try:
    exec(compile(__codigo, 'seu código', 'exec'), _g)
finally:
    sys.settrace(None)
`;
function runPy(code) {
  sheet(`<div class="runh"><h3>▶ Python</h3><span class="sp"></span><button class="btn soft again">↻ De novo</button><button class="ib" data-close aria-label="Fechar">✕</button></div><pre class="pyout"></pre>`, (sh) => {
    sh.classList.add('tall'); const out = sh.querySelector('.pyout'); let busy = false;
    const add = (t, c) => { const e = document.createElement('span'); if (c) e.className = c; e.textContent = t; out.appendChild(e); out.scrollTop = out.scrollHeight; };
    const go = async () => { if (busy) return; busy = true; out.textContent = ''; add('Carregando o Python… (a primeira vez demora um pouquinho)', 'dim');
      let py; try { py = await loadPy(); } catch (e) { out.textContent = ''; add('Não consegui carregar o Python. Ele precisa de internet na primeira vez. Tente de novo.', 'err'); busy = false; return; }
      out.textContent = ''; let line = '', fim = Date.now() + 10000; const dec = new TextDecoder();
      py.setStdout({ write: b => { const t = dec.decode(b, { stream: true }); add(t); line = (line + t).split('\n').pop(); return b.length; } });
      py.setStderr({ batched: t => add(t + '\n', 'err') });
      py.setStdin({ stdin: () => { const r = prompt(line.trim() || 'Digite:'); add((r ?? '') + '\n', 'inp'); line = ''; fim = Date.now() + 10000; return r ? r : '\n'; } });
      py.registerJsModule('_relogio', { passou: () => Date.now() > fim });
      py.globals.set('__codigo', code);
      try { await py.runPythonAsync(PY_RUN); add('\n✔ Terminou', 'dim'); }
      catch (e) { const msg = String(e.message || e); if (/KeyboardInterrupt/.test(msg)) add('\n⏱ Parei o código: passou de 10 segundos. Será que tem um loop infinito (while True)?', 'err');
        else { const ls = msg.split('\n'), k = ls.findIndex(l => l.includes('"seu código"')); const tb = (k >= 0 ? ls.slice(k) : ls.slice(-3)).join('\n').replace(/File "seu código", line (\d+)(, in <module>)?/g, 'Linha $1'); add('\n' + tb.trim() + '\n', 'err'); const d = PY_DICAS.find(([r]) => r.test(msg)); if (d) add(d[1](...(msg.match(d[0]) || []).slice(1)), 'tip'); } }
      busy = false; };
    sh.querySelector('.again').onclick = go; go(); });
}

/* ---------- imagens, tabelas, links, cores e voz ---------- */
const saveSel = () => { const s = getSelection(); return s.rangeCount ? s.getRangeAt(0).cloneRange() : null; };
const restoreSel = r => { const ed = $('.ed'); if (!ed) return; ed.focus({ preventScroll: true }); if (r && ed.contains(r.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); } else placeEnd(ed); };
const afterEdit = () => { const ed = $('.ed'); if (ed) ed.dispatchEvent(new Event('input')); };
let noRelock = 0;
const shrink = f => new Promise((ok, no) => { const rd = new FileReader(); rd.onerror = no; rd.onload = () => { const im = new Image(); im.onerror = no; im.onload = () => {
  const M = 1400, k = Math.min(1, M / Math.max(im.width, im.height)); if (k === 1 && f.size < 350000 && /png|jpe?g|webp|gif/.test(f.type)) return ok(rd.result);
  const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .82)); }; im.src = rd.result; }; rd.readAsDataURL(f); });
function pickImage() {
  const r = saveSel(), inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; noRelock = Date.now() + 120000;
  inp.onchange = async () => { noRelock = Date.now() + 3000; const f = inp.files[0]; if (!f) return; try { const url = await shrink(f); restoreSel(r); document.execCommand('insertHTML', false, `<img src="${url}" alt="">`); afterEdit(); toast('Imagem adicionada 🖼️'); } catch (e) { toast('Não consegui abrir essa imagem'); } };
  inp.click();
}
function imageMenu(img) {
  sheet(`<img src="${img.src}" style="width:100%;max-height:40dvh;object-fit:contain;border-radius:14px;background:var(--bg2)"><div class="acts" style="margin-top:12px">${act('full', '🔍', 'Ver em tela cheia')}${act('down', '⬇️', 'Baixar imagem')}${act('rm', '🗑️', 'Apagar imagem', '', 'red')}</div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; close(); const a = b.dataset.a;
      if (a === 'rm') { img.remove(); afterEdit(); toast('Imagem apagada'); }
      if (a === 'down') { const l = document.createElement('a'); l.href = img.src; l.download = 'imagem.' + (/png/.test(img.src.slice(0, 30)) ? 'png' : 'jpg'); l.click(); }
      if (a === 'full') { const ov = document.createElement('div'); ov.className = 'imgfull'; ov.innerHTML = `<img src="${img.src}">`; ov.onclick = () => ov.remove(); document.body.appendChild(ov); } }); });
}
const cellRow = n => '<tr>' + '<td><br></td>'.repeat(n) + '</tr>';
function insertTable() { document.execCommand('insertHTML', false, `<table><tbody>${cellRow(3).repeat(3)}</tbody></table><p><br></p>`); const t = [...$('.ed').querySelectorAll('table')].pop(); if (t) { const c = t.querySelector('td'); const r = document.createRange(); r.setStart(c, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } afterEdit(); }
function tableOp(op) {
  const cell = inside('td,th'); if (!cell) return; const tr = cell.parentNode, tb = cell.closest('table'), ix = cell.cellIndex, cols = tr.cells.length;
  const put = c => { const r = document.createRange(); r.selectNodeContents(c); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
  if (op === 'row+') { const n = document.createElement('tr'); n.innerHTML = '<td><br></td>'.repeat(cols); tr.after(n); put(n.cells[ix] || n.cells[0]); }
  if (op === 'col+') { tb.querySelectorAll('tr').forEach(r => { const c = document.createElement('td'); c.innerHTML = '<br>'; (r.cells[ix] ? r.cells[ix].after(c) : r.appendChild(c)); }); put(tr.cells[ix + 1]); }
  if (op === 'row-') { if (tb.rows.length < 2) return tableOp('del'); const nx = tr.nextElementSibling || tr.previousElementSibling; tr.remove(); put(nx.cells[Math.min(ix, nx.cells.length - 1)]); }
  if (op === 'col-') { if (cols < 2) return tableOp('del'); tb.querySelectorAll('tr').forEach(r => r.cells[ix] && r.cells[ix].remove()); put(tr.cells[Math.max(0, ix - 1)]); }
  if (op === 'del') { const p = document.createElement('p'); p.innerHTML = '<br>'; tb.replaceWith(p); put(p); }
  afterEdit();
}
function linkDialog(a) {
  const r = saveSel(); a = a || inside('a'); const selText = r ? r.toString() : '';
  sheet(`<h3>${a ? 'Editar link' : 'Inserir link'}</h3><p class="sub">Endereço de um site</p><input class="fld lu" placeholder="https://..." inputmode="url" autocomplete="off" value="${esc(a ? a.getAttribute('href') : '')}"><input class="fld lt" style="margin-top:10px" placeholder="Texto do link (opcional)" value="${esc(a ? a.textContent : selText)}">
    <div class="brow">${a ? '<button class="btn ghost rm">Remover link</button>' : '<button class="btn ghost" data-close>Cancelar</button>'}<button class="btn ok">Salvar</button></div>`, (sh, close) => {
    const lu = sh.querySelector('.lu'), lt = sh.querySelector('.lt'); setTimeout(() => lu.focus(), 120);
    const ok = () => { let u = lu.value.trim(); if (!u) { lu.focus(); return; } if (!/^(https?:|mailto:)/i.test(u)) u = (/@/.test(u) && !/\//.test(u) ? 'mailto:' : 'https://') + u; const t = lt.value.trim() || u.replace(/^https?:\/\//, ''); close(); restoreSel(r);
      if (a) { a.setAttribute('href', u); a.textContent = t; } else document.execCommand('insertHTML', false, `<a href="${esc(u)}">${esc(t)}</a>&nbsp;`); afterEdit(); };
    sh.querySelector('.ok').onclick = ok; lu.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    const rm = sh.querySelector('.rm'); if (rm) rm.onclick = () => { close(); a.replaceWith(...a.childNodes); afterEdit(); }; });
}
function linkMenu(a) {
  sheet(`<h3 style="word-break:break-all">${esc(a.textContent)}</h3><p class="sub" style="word-break:break-all">${esc(a.getAttribute('href'))}</p><div class="acts">${act('open', '🌐', 'Abrir link')}${act('edit', '✏️', 'Editar link')}${act('copy', '📋', 'Copiar endereço')}${act('rm', '🔗', 'Tirar o link', 'O texto continua', 'red')}</div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; close(); const k = b.dataset.a;
      if (k === 'open') window.open(a.href, '_blank', 'noopener'); if (k === 'copy') copyText(a.getAttribute('href')).then(() => toast('Endereço copiado'));
      if (k === 'edit') { const r = document.createRange(); r.selectNodeContents(a); const s = getSelection(); s.removeAllRanges(); s.addRange(r); linkDialog(a); }
      if (k === 'rm') { a.replaceWith(...a.childNodes); afterEdit(); } }); });
}
const TXTC = [['', 'Padrão'], ['#e5484d', 'Vermelho'], ['#f76b15', 'Laranja'], ['#c99a06', 'Amarelo'], ['#30a46c', 'Verde'], ['#0c8ce9', 'Azul'], ['#8b5cf6', 'Roxo'], ['#d6409f', 'Rosa'], ['#8b8d98', 'Cinza']];
const BGC = [['', 'Nenhum'], ['rgba(250, 204, 21, 0.45)', 'Amarelo'], ['rgba(34, 197, 94, 0.32)', 'Verde'], ['rgba(59, 130, 246, 0.3)', 'Azul'], ['rgba(236, 72, 153, 0.3)', 'Rosa'], ['rgba(249, 115, 22, 0.35)', 'Laranja'], ['rgba(139, 92, 246, 0.3)', 'Roxo']];
function colorDialog() {
  const r = saveSel();
  sheet(`<h3>Cores</h3><p class="sub">Selecione o texto antes, ou escolha e continue escrevendo</p><span class="lbl">Cor da letra</span><div class="swatches cl">${TXTC.map(([c, n]) => `<button class="sw tc" data-fc="${c}" title="${n}" aria-label="${n}" style="--c:${c || 'var(--ink)'}">${c ? 'A' : '<s>A</s>'}</button>`).join('')}</div>
    <span class="lbl">Marca-texto</span><div class="swatches cl">${BGC.map(([c, n]) => `<button class="sw bc" data-bc="${c}" title="${n}" aria-label="${n}" style="--c:${c || 'transparent'}">${c ? '' : '✕'}</button>`).join('')}</div>`, (sh, close) => {
    sh.addEventListener('click', e => { const f = e.target.closest('[data-fc]'), bk = e.target.closest('[data-bc]'); if (!f && !bk) return; close(); restoreSel(r); const X = (c, v) => document.execCommand(c, false, v); X('styleWithCSS', true);
      if (f) { const c = f.dataset.fc; if (c) X('foreColor', c); else { X('foreColor', 'rgb(1, 2, 3)'); $('.ed').querySelectorAll('[style*="rgb(1, 2, 3)"],font[color="#010203"]').forEach(el => { el.style.removeProperty('color'); el.removeAttribute('color'); if (!el.getAttribute('style')) el.removeAttribute('style'); if (/^(SPAN|FONT)$/.test(el.tagName) && !el.attributes.length) el.replaceWith(...el.childNodes); }); } }
      if (bk) X('hiliteColor', bk.dataset.bc || 'transparent');
      X('styleWithCSS', false); afterEdit(); }); });
}
let voiceOn = false, recog = null;
function voice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, btn = document.querySelector('[data-t=mic]');
  if (!SR) { toast('Este navegador não tem ditado por voz'); return; }
  if (voiceOn) { voiceOn = false; recog && recog.stop(); return; }
  voiceOn = true; let base = saveSel(); btn && btn.classList.add('rec');
  const bub = document.createElement('div'); bub.className = 'vbub'; bub.innerHTML = '<i></i><span>Ouvindo… pode falar</span><button>Parar</button>'; document.body.appendChild(bub);
  bub.querySelector('button').onclick = () => { voiceOn = false; recog && recog.stop(); };
  const end = () => { bub.remove(); btn && btn.classList.remove('rec'); recog = null; };
  const start = () => { const rc = recog = new SR(); rc.lang = 'pt-BR'; rc.interimResults = true; rc.continuous = false; rc.maxAlternatives = 1;
    rc.onresult = e => { let fin = '', tmp = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t; else tmp += t; }
      bub.querySelector('span').textContent = tmp || 'Ouvindo… pode falar';
      if (fin.trim()) { restoreSel(base); const s = getSelection(), rg = s.getRangeAt(0), pre = rg.startContainer.nodeType === 3 ? rg.startContainer.textContent.slice(0, rg.startOffset) : '';
        let t = fin.trim(); if (!pre.trim() || /[.!?]\s*$/.test(pre)) t = t[0].toUpperCase() + t.slice(1); if (pre && !/\s$/.test(pre)) t = ' ' + t;
        document.execCommand('insertText', false, t); base = saveSel(); afterEdit(); } };
    rc.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { voiceOn = false; toast('Permita o microfone para usar o ditado'); } else if (e.error === 'network') { voiceOn = false; toast('O ditado precisa de internet'); } };
    rc.onend = () => { if (voiceOn && $('.ed')) { try { start(); } catch (x) { voiceOn = false; end(); } } else { voiceOn = false; end(); } };
    rc.start(); };
  try { start(); } catch (e) { voiceOn = false; end(); toast('Não consegui ligar o microfone'); }
}
/* ---------- modelos ---------- */
const E0 = '<br>';
const TEMPLATES = [
  ['📚', 'Resumo de matéria', 'Para estudar para a prova', () => `<p><b>Matéria:</b> ${E0}</p><p><b>Data:</b> ${new Date().toLocaleDateString('pt-BR')}</p><h2>Assunto principal</h2><p>${E0}</p><h2>Pontos importantes</h2><ul><li>${E0}</li><li>${E0}</li></ul><h2>Palavras-chave</h2><p>${E0}</p><h2>Dúvidas para perguntar</h2><ul class="todo"><li>${E0}</li></ul>`],
  ['✅', 'Lista de tarefas', 'Hoje, esta semana e feito', () => `<h2>Hoje</h2><ul class="todo"><li>${E0}</li><li>${E0}</li></ul><h2>Esta semana</h2><ul class="todo"><li>${E0}</li></ul><h2>Um dia</h2><ul class="todo"><li>${E0}</li></ul>`],
  ['📔', 'Diário', 'Como foi o seu dia', () => `<p><b>${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</b></p><h2>O que aconteceu hoje</h2><p>${E0}</p><h2>Algo bom 😊</h2><p>${E0}</p><h2>O que eu aprendi</h2><p>${E0}</p><h2>Amanhã eu quero…</h2><ul class="todo"><li>${E0}</li></ul>`],
  ['🎬', 'Roteiro de vídeo', 'Gancho, partes e final', () => `<p><b>Título:</b> ${E0}</p><p><b>Ideia em uma frase:</b> ${E0}</p><h2>Gancho (primeiros 5 segundos)</h2><p>${E0}</p><h2>Partes do vídeo</h2><ol><li>${E0}</li><li>${E0}</li><li>${E0}</li></ol><h2>Final e chamada</h2><p>${E0}</p><h2>Preciso de</h2><ul class="todo"><li>${E0}</li></ul>`],
  ['💻', 'Guia de programação', 'Explicação, exemplo e exercício', () => `<h2>O que é</h2><p>${E0}</p><h2>Exemplo</h2><pre>print("Olá, mundo!")</pre><h2>Como funciona</h2><ul><li>${E0}</li></ul><h2>Exercício</h2><ul class="todo"><li>${E0}</li></ul>`],
  ['🧑‍💻', 'O que eu aprendi (programação)', 'Um tópico para cada aula, fácil de achar', () => `<p><b>Linguagem:</b> ${E0}</p><h2>Aula 1: ${E0}</h2><p><b>O que aprendi:</b> ${E0}</p><pre>// meu exemplo</pre><p><b>Dúvidas:</b> ${E0}</p><h2>Aula 2: ${E0}</h2><p><b>O que aprendi:</b> ${E0}</p><pre>// meu exemplo</pre><p><b>Dúvidas:</b> ${E0}</p><p>💡 Toque no botão 📑 lá em cima para ver todas as aulas pelo nome e criar uma nova.</p>`],
  ['💡', 'Ideias', 'Anote tudo sem filtro', () => `<h2>Ideias</h2><ul><li>${E0}</li><li>${E0}</li><li>${E0}</li></ul><h2>A melhor ideia</h2><p>${E0}</p><h2>Próximo passo</h2><ul class="todo"><li>${E0}</li></ul>`],
  ['📅', 'Planejamento da semana', 'Um espaço para cada dia', () => ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'].map(d => `<h2>${d}</h2><ul class="todo"><li>${E0}</li></ul>`).join('')],
  ['🍳', 'Receita', 'Ingredientes e modo de preparo', () => `<p><b>Tempo:</b> ${E0}</p><p><b>Porções:</b> ${E0}</p><h2>Ingredientes</h2><ul class="todo"><li>${E0}</li><li>${E0}</li></ul><h2>Modo de preparo</h2><ol><li>${E0}</li><li>${E0}</li></ol>`],
  ['📖', 'Leitura de livro', 'Personagens, resumo e nota', () => `<p><b>Livro:</b> ${E0}</p><p><b>Autor:</b> ${E0}</p><h2>Personagens</h2><ul><li>${E0}</li></ul><h2>Resumo</h2><p>${E0}</p><h2>O que eu achei</h2><p>${E0}</p><p><b>Nota:</b> ⭐⭐⭐⭐⭐</p>`]];
function templateMenu(p) {
  sheet(`<h3>Modelos prontos</h3><p class="sub">Escolha um e é só preencher</p><div class="acts">${TEMPLATES.map((t, i) => `<button class="act" data-tp="${i}"><span class="ai">${t[0]}</span><span>${t[1]}<small>${t[2]}</small></span></button>`).join('')}</div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-tp]'); if (!b) return; close(); const t = TEMPLATES[b.dataset.tp]; const n = mk('note', p, { name: t[1], html: t[3](), cz: 1 }); n.text = toText(n.html); save(); go('/n/' + n.id); }); });
}

function viewNote(n) {
  cur = n; S.last = n.id; pageHint = hintOf(n);
  bar(`<button class="ib" data-go="${upOf(n)}" aria-label="Voltar">${IC.back}</button><span class="bt"></span>${path(n.id).some(needsLock) ? '<button class="ib lockbtn" data-a="lockall" aria-label="Trancar agora" title="Trancar agora">🔒</button>' : ''}<button class="ib" id="topicsBtn" aria-label="Tópicos e páginas" title="Tópicos e páginas">${IC.topics}</button><button class="ib ${n.fav ? 'on' : ''}" data-a="fav" data-id="${n.id}" aria-label="Favorito">${IC.star(n.fav)}</button><button class="ib" data-more="${n.id}" aria-label="Opções">${IC.more}</button>`);
  $('#main').innerHTML = `<div class="note">${crumbs(path(n.id))}<textarea class="ttl" rows="1" placeholder="Sem título" maxlength="200">${esc(n.name)}</textarea>
    <div class="meta"><span class="m-ed"></span><span class="dot"></span><span class="m-w"></span><span class="dot"></span><span class="m-s ok">Salvo</span></div>
    <div class="ed" contenteditable="true" spellcheck="true" data-ph="Comece a escrever aqui…">${n.html || ''}</div></div>`;
  const tl = document.createElement('div'); tl.id = 'tools'; tl.innerHTML = `<div class="trow" hidden><span>Tabela</span><button data-tt="row+">+ Linha</button><button data-tt="col+">+ Coluna</button><button data-tt="row-">− Linha</button><button data-tt="col-">− Coluna</button><button data-tt="del" class="red">Apagar</button></div><div class="krow" hidden></div><div class="tin">${TOOLS.map(t => t === '|' ? '<span class="tsep"></span>' : `<button class="tb" data-t="${t[0]}" title="${t[2]}" aria-label="${t[2]}">${t[1]}</button>`).join('')}</div>`; document.body.appendChild(tl);
  const ttl = $('.ttl'), ed = $('.ed');
  if (fixLines(ed)) { n.html = ed.innerHTML; n.text = toText(n.html); save(); }
  if (!n.cz) { if (codeify(ed)) { n.html = ed.innerHTML; n.text = toText(n.html); } n.cz = 1; save(); }
  tail(ed); ed.querySelectorAll('pre').forEach(p => paintPre(p)); const cui = codeUI(ed, () => dirty()); let comp = false, pT = 0;
  const live = () => { clearTimeout(pT); pT = setTimeout(() => { const pr = inside('pre'); if (pr && !comp) { paintPre(pr, true); cui(); } }, 380); };
  ed.addEventListener('compositionstart', () => { comp = true; }); ed.addEventListener('compositionend', () => { comp = false; live(); });
  const fit = () => { ttl.style.height = 'auto'; ttl.style.height = ttl.scrollHeight + 'px'; }; fit();
  const meta = (saving) => { $('.m-ed').textContent = 'Editado ' + ago(n.updated); $('.m-w').textContent = plural(words(n.text || ''), 'palavra', 'palavras'); const s = $('.m-s'); s.textContent = saving ? 'Salvando…' : 'Salvo'; s.classList.toggle('ok', !saving); };
  meta(false);
  const commit = () => { clearTimeout(edT); edT = null; if (!cur) return; const nh = cleanHtml(ed); if (typeof nh !== 'string') return;
    keepVersion(cur, nh);
    cur.html = nh; cur.text = toText(cur.html); cur.name = ttl.value.trim(); touch(cur); save(); meta(false); };
  const dirty = () => { meta(true); clearTimeout(edT); edT = setTimeout(commit, 700); };
  n._commit = commit;
  ttl.addEventListener('input', () => { fit(); dirty(); const b = $('#bar .bt'); if (b && b.textContent) b.textContent = ttl.value || 'Sem título'; });
  ttl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ed.focus(); placeEnd(ed); } });
  ed.addEventListener('blur', () => { if (tail(ed)) dirty(); });
  ed.addEventListener('input', () => { unwrap(ed); ed.querySelectorAll('ul.todo li.ok').forEach(li => { if (!li.textContent.trim()) li.classList.remove('ok'); }); if (ed.childNodes.length === 1 && ed.firstChild.nodeName === 'BR') ed.innerHTML = ''; if (inside('pre')) live(); cui(); dirty(); });
  // escrever --- (ou ___) e apertar Enter vira uma linha
  ed.addEventListener('beforeinput', e => { if (e.inputType !== 'insertParagraph' && e.inputType !== 'insertLineBreak') return; const sl = getSelection(); let b = sl.anchorNode; while (b && b.parentNode !== ed) b = b.parentNode;
    if (!b || b === ed || b.nodeType !== 1 || !/^(P|DIV)$/.test(b.tagName) || !/^\s*(-{3,}|_{3,}|—{2,}|={3,})\s*$/.test(b.textContent)) return;
    e.preventDefault(); b.innerHTML = '<br>'; const r = document.createRange(); r.setStart(b, 0); r.collapse(true); sl.removeAllRanges(); sl.addRange(r); insertLine(); dirty(); }, true);
  ed.addEventListener('paste', e => { const t = e.clipboardData && e.clipboardData.getData('text/plain'); if (t == null) return; e.preventDefault(); pasteText(ed, t, e.clipboardData.getData('text/html')); dirty(); });
  ed.addEventListener('beforeinput', e => { const t = e.inputType === 'insertFromPaste' ? (e.dataTransfer && e.dataTransfer.getData('text/plain')) : e.inputType === 'insertText' ? e.data : null; if (!t || !e.cancelable) return; if (e.inputType === 'insertText' && t.indexOf('\n') < 0 && t.length < 200) return; e.preventDefault(); pasteText(ed, t, e.inputType === 'insertFromPaste' && e.dataTransfer ? e.dataTransfer.getData('text/html') : ''); dirty(); });
  ed.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { const pre = inside('pre'); if (pre && atEnd(pre) && /(^|\n)[ \t]*$/.test(textAround(pre)[0])) { e.preventDefault(); trimEnd(pre); exitAfter(pre); dirty(); return; } }
    if (e.key === 'Tab') { e.preventDefault(); if (inside('li') && !inside('pre')) document.execCommand(e.shiftKey ? 'outdent' : 'indent'); else document.execCommand('insertText', false, '    '); }
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); commit(); toast('Salvo'); } });
  ed.addEventListener('click', e => { if (e.target.tagName === 'IMG') { imageMenu(e.target); return; } const lk = e.target.closest('a'); if (lk) { e.preventDefault(); linkMenu(lk); return; } const li = e.target.closest('ul.todo > li'); if (li && e.clientX - li.getBoundingClientRect().left < 28) { li.classList.toggle('ok'); dirty(); } });
  tl.addEventListener('pointerdown', e => { if (e.target.closest('.tb,[data-tt],[data-k]')) e.preventDefault(); });
  tl.addEventListener('click', e => { const k = e.target.closest('[data-k]'); if (!k) return; const ta = document.activeElement; if (!ta || !ta.classList.contains('cta')) return; if (k.dataset.k === 'out') { exitCode(ed, ta._pre); state(); return; } typeKey(ta, KEYS[k.dataset.l][+k.dataset.k]); });
  tl.addEventListener('click', e => { const tt = e.target.closest('[data-tt]'); if (tt) { tableOp(tt.dataset.tt); state(); return; } const b = e.target.closest('.tb'); if (!b) return; const t = b.dataset.t, ae = document.activeElement;
    if (ae && ae.classList.contains('cta')) { if (/^(undo|redo)$/.test(t)) { document.execCommand(t); return; } exitCode(ed, ae._pre); if (t === 'code') { state(); return; } }
    else if (document.activeElement !== ed) { ed.focus(); placeEnd(ed); }
    if (t === 'code' && !inside('pre') && manyToCode(ed)) { dirty(); state(); return; }
    if (t === 'code') { const blk = inside('pre'); if (!blk) { fmt('code'); unwrap(ed); const np = inside('pre'); if (np) { const txt = preText(np).replace(/\n$/, ''); np.textContent = txt; cui.focus(np); } } dirty(); state(); return; }
    fmt(t); unwrap(ed); dirty(); state(); cui(); });
  const io = new IntersectionObserver(([e]) => { const t = $('#bar .bt'); if (t) t.textContent = e.isIntersecting ? '' : (ttl.value || 'Sem título'); }); io.observe(ttl);
  if (!n.name && !n.html) setTimeout(() => ttl.focus(), 80);
  $('#topicsBtn').onclick = () => topicsMenu(n, ed, dirty);
}

/* 📑 Tópicos: acha cada assunto da página pelo nome, cria tópicos novos e pula para outras páginas da pasta */
const fold0 = x => (x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function topicsMenu(n, ed, dirty) {
  let tab = 'top';
  const heads = () => [...ed.querySelectorAll('h1, h2, h3')].filter(h => h.textContent.trim());
  sheet(`<h3>📑 Tópicos</h3><p class="sub">Ache cada assunto pelo nome e toque para ir até ele</p>
    <div class="tp-tabs"><button data-tpt="top" aria-pressed="true">Nesta página</button><button data-tpt="pg" aria-pressed="false">Outras páginas</button></div>
    <div class="tp-new"><input class="fld" id="tpName" maxlength="120" placeholder="Ex.: Aula 5: Funções" enterkeyhint="done"><button class="btn" id="tpAdd">＋ Criar</button></div>
    <div class="tp-search"><span>${IC.search}</span><input id="tpQ" placeholder="Procurar pelo nome…" aria-label="Procurar"></div><div id="tpList"></div>`, (sh, close) => {
    const L = sh.querySelector('#tpList'), Q = sh.querySelector('#tpQ'), NW = sh.querySelector('.tp-new');
    const draw = () => {
      const q = fold0(Q.value); NW.hidden = tab !== 'top';
      if (tab === 'top') {
        const hs = heads(); let n1 = 0, n2 = 0;
        const rows = hs.map((h, i) => { const lv = h.tagName === 'H1' ? 1 : 2; if (lv === 1) { n1++; n2 = 0; } else n2++; return { h, i, lv, num: lv === 1 ? `${n1}` : n1 ? `${n1}.${n2}` : `${n2}` }; }).filter(r => !q || fold0(r.num + ' ' + r.h.textContent).includes(q));
        L.innerHTML = rows.length ? rows.map(r => `<button class="tp-it lv${r.lv}" data-h="${r.i}"><span class="tp-n">${r.num}</span><span class="tp-t">${esc(r.h.textContent.trim())}</span><span class="tp-x">›</span></button>`).join('')
          : `<div class="tp-empty">${hs.length ? 'Nenhum tópico com esse nome.' : 'Esta página ainda não tem tópicos.<br>Escreva um nome ali em cima e toque em <b>＋ Criar</b>. Cada tópico vira um título na página e aparece nesta lista.'}</div>`;
      } else {
        const sib = sorted(kids(n.parent).filter(x => x.type === 'note')).filter(x => !q || fold0(nm(x) + ' ' + (x.text || '')).includes(q));
        L.innerHTML = sib.length ? sib.map(x => `<button class="tp-it lv1 ${x.id === n.id ? 'here' : ''}" data-pg="${x.id}"><span class="tp-n">📝</span><span class="tp-t">${esc(nm(x))}${x.id === n.id ? ' <small>(você está aqui)</small>' : ''}</span><span class="tp-x">›</span></button>`).join('') : '<div class="tp-empty">Nenhuma página com esse nome.</div>';
      }
    };
    sh.querySelectorAll('[data-tpt]').forEach(b => b.onclick = () => { tab = b.dataset.tpt; sh.querySelectorAll('[data-tpt]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
    Q.oninput = draw;
    L.addEventListener('click', e => {
      const b = e.target.closest('[data-h],[data-pg]'); if (!b) return; close();
      if (b.dataset.pg) { if (b.dataset.pg !== n.id) go('/n/' + b.dataset.pg); return; }
      const h = heads()[+b.dataset.h]; if (!h) return;
      h.scrollIntoView({ block: 'start', behavior: 'smooth' }); h.classList.remove('tp-flash'); void h.offsetWidth; h.classList.add('tp-flash');
    });
    const add = () => {
      const name = sh.querySelector('#tpName').value.trim(); if (!name) { sh.querySelector('#tpName').focus(); return; }
      close(); tail(ed);
      const h = document.createElement('h2'); h.textContent = name; const pa = document.createElement('p'); pa.innerHTML = '<br>';
      const last = ed.lastElementChild; if (last && last.tagName === 'P' && !last.textContent.trim() && !last.querySelector('img')) last.before(h); else ed.appendChild(h);
      h.after(pa); ed.focus(); const r = document.createRange(); r.setStart(pa, 0); r.collapse(true); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r);
      setTimeout(() => h.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); dirty(); toast('Tópico criado: ' + name);
    };
    sh.querySelector('#tpAdd').onclick = add; sh.querySelector('#tpName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    draw();
  });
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
/* 🎨 Estilo ao colar: o texto colado fica com o estilo de onde você cola (negrito, itálico, cor...)
   ou, se vier de outro lugar já com estilo, mantém o estilo de lá */
const INL = /^(B|STRONG|I|EM|U|S|STRIKE|DEL|SPAN|FONT|MARK)$/;
function caretStyle(ed) {
  const s = getSelection(); if (!s.rangeCount) return []; let n = s.anchorNode; let blk = n; while (blk && blk.parentNode !== ed) blk = blk.parentNode;
  if (!blk || blk === ed) return [];
  // linha vazia: usa o estilo do fim da linha de cima
  if (!blk.textContent.trim()) { let pv = blk.previousElementSibling; if (!pv || !/^(P|DIV|H1|H2|BLOCKQUOTE)$/.test(pv.tagName) || !pv.textContent.trim()) return []; const w = document.createTreeWalker(pv, NodeFilter.SHOW_TEXT); let lt = null; while (w.nextNode()) if (w.currentNode.textContent.trim()) lt = w.currentNode; if (!lt) return []; n = lt; blk = pv; }
  const chain = []; for (let x = n.nodeType === 3 ? n.parentNode : n; x && x !== blk && x !== ed; x = x.parentNode) if (INL.test(x.tagName)) chain.unshift(x.cloneNode(false));
  return chain;
}
const wrapStyle = (chain, kids) => { if (!chain.length) return kids; let top = null, inner = null; for (const c of chain) { const k = c.cloneNode(false); if (inner) inner.appendChild(k); else top = k; inner = k; } kids.forEach(k => inner.appendChild(k)); return [top]; };
const rgbOf = v => { const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(v || ''); return m ? [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]] : null; };
const colorful = v => { const c = rgbOf(v); if (!c) return /^#|^[a-z]+$/i.test(v || '') && !/^(inherit|initial|transparent|currentcolor|black|white|gr[ae]y|unset)$/i.test(v); if (c[3] < 0.15) return false; return Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) > 40; };
function pasteHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'); doc.querySelectorAll('script,style,meta,link,title,head,svg,img,button,input,textarea,select').forEach(x => x.remove());
  const out = []; let cur = null, styled = false;
  const flush = () => { if (cur && cur.textContent.trim()) out.push(cur); cur = null; };
  const need = () => { if (!cur) cur = document.createElement('p'); return cur; };
  const BLK = /^(P|DIV|LI|TR|BLOCKQUOTE|PRE|SECTION|ARTICLE|HEADER|FOOTER|MAIN|ASIDE|NAV|UL|OL|TABLE|TBODY|THEAD|H[1-6]|DT|DD|FIGURE)$/;
  // into = null quer dizer "a linha atual" (que muda quando aparece um bloco)
  const inl = (node, into) => {
    const T = () => into || need();
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { const t = c.textContent.replace(/[\n\r\t ]+/g, ' '); if (t && (t.trim() || into || cur)) T().appendChild(document.createTextNode(t)); continue; }
      if (c.nodeType !== 1) continue; const tg = c.tagName;
      if (tg === 'BR') { if (!into) flush(); else into.appendChild(document.createTextNode(' ')); continue; }
      if (BLK.test(tg)) {
        if (into) { inl(c, into); into.appendChild(document.createTextNode(' ')); continue; }
        flush();
        if (tg === 'PRE') { c.textContent.split('\n').forEach(l => { if (l.trim()) { const p = document.createElement('p'); p.textContent = keepIndent(l); out.push(p); } }); continue; }
        if (/^H[1-6]$/.test(tg)) { cur = document.createElement(+tg[1] <= 1 ? 'h1' : 'h2'); styled = true; }
        inl(c, null); flush(); continue; }
      if (tg === 'TD' || tg === 'TH') { inl(c, into); T().appendChild(document.createTextNode('  ')); continue; }
      const st = c.style || {}; const w = [];
      if (/^(B|STRONG)$/.test(tg) || +st.fontWeight >= 600 || st.fontWeight === 'bold') w.push('b');
      if (/^(I|EM)$/.test(tg) || st.fontStyle === 'italic') w.push('i');
      if (tg === 'U' || /underline/.test(st.textDecoration || st.textDecorationLine || '')) w.push('u');
      if (/^(S|STRIKE|DEL)$/.test(tg) || /line-through/.test(st.textDecoration || st.textDecorationLine || '')) w.push('s');
      const col = st.color || c.getAttribute('color'), bg = st.backgroundColor || (tg === 'MARK' ? 'rgba(250, 204, 21, 0.45)' : '');
      let host = null, top = null; const add = el => { if (top) host.appendChild(el); else top = el; host = el; };
      for (const t of w) add(document.createElement(t));
      if (colorful(col) || colorful(bg)) { const sp = document.createElement('span'); if (colorful(col)) sp.style.color = col; if (colorful(bg)) sp.style.backgroundColor = bg; add(sp); }
      if (tg === 'A' && /^https?:/i.test(c.getAttribute('href') || '')) { const a = document.createElement('a'); a.href = c.getAttribute('href'); add(a); }
      if (top && c.textContent.trim() && !c.querySelector('p,div,li,h1,h2,h3,h4,h5,h6,tr,pre,br')) { styled = true; T().appendChild(top); inl(c, host); } else inl(c, into);
    }
  };
  inl(doc.body, null); flush();
  out.forEach(p => { p.normalize(); const f = p.firstChild; if (f && f.nodeType === 3) f.textContent = f.textContent.replace(/^ +/, ''); const l = p.lastChild; if (l && l.nodeType === 3) l.textContent = l.textContent.replace(/ +$/, ''); });
  return styled ? out : null;
}
const pasteText = (ed, t, html) => {
  t = t.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  const s = getSelection(); if (!s.rangeCount || !ed.contains(s.anchorNode)) { ed.focus(); placeEnd(ed); }
  const r = s.getRangeAt(0); r.deleteContents();
  const pre = inside('pre');
  if (pre) { const tn = document.createTextNode(t); r.insertNode(tn); r.setStartAfter(tn); r.collapse(true); s.removeAllRanges(); s.addRange(r); return; }
  if (t.indexOf('\n') < 0) { // uma linha só: entra no meio do texto, com o estilo de lá (ou o que veio junto)
    let rich1 = null; try { rich1 = html && html.length < 400000 ? pasteHtml(html) : null; } catch (e) {}
    let blk = r.startContainer; while (blk && blk.parentNode !== ed) blk = blk.parentNode; const empty = !blk || blk === ed || !blk.textContent.trim();
    const kids = rich1 && rich1.length === 1 && !/^H/.test(rich1[0].tagName) ? (empty ? wrapStyle(caretStyle(ed), [...rich1[0].childNodes]) : [...rich1[0].childNodes]) : empty ? wrapStyle(caretStyle(ed), [document.createTextNode(t)]) : [document.createTextNode(t)];
    const f = document.createDocumentFragment(); kids.forEach(k => f.appendChild(k)); const lastK = kids[kids.length - 1]; r.insertNode(f); r.setStartAfter(lastK); r.collapse(true); s.removeAllRanges(); s.addRange(r); return; }
  // colar = sempre texto comum. Só vira código quando você aperta o botão < >
  const frag = document.createDocumentFragment(); let last = null; let rich = null;
  try { rich = html && html.length < 400000 ? pasteHtml(html) : null; } catch (e) { rich = null; }
  const chain = caretStyle(ed);
  if (rich && rich.length) rich.forEach(p => { if (p.tagName === 'P') { const ks = wrapStyle(chain, [...p.childNodes]); ks.forEach(k => p.appendChild(k)); } frag.appendChild(p); last = p; });
  else {
    for (const ln of t.split('\n')) { if (!ln.trim()) continue; const p = document.createElement('p'); wrapStyle(chain, [document.createTextNode(keepIndent(ln))]).forEach(k => p.appendChild(k)); frag.appendChild(p); last = p; } }
  if (!last) return;
  // split current block at caret and insert blocks in between
  let blk = r.startContainer; while (blk && blk.parentNode !== ed) blk = blk.parentNode;
  if (blk && blk !== ed) { const r2 = document.createRange(); r2.setStart(r.startContainer, r.startOffset); r2.setEndAfter(blk); const after = r2.extractContents(); blk.after(frag); if (!blk.textContent.trim() && !blk.querySelector('img')) blk.remove(); const ab = after.firstElementChild; if (ab && ab.textContent.trim()) last.after(ab); }
  else ed.appendChild(frag);
  const nr = document.createRange(); if (last.tagName === 'PRE') { exitAfter(last); } else { nr.selectNodeContents(last); nr.collapse(false); s.removeAllRanges(); s.addRange(nr); }
  last.scrollIntoView({ block: 'center' });
};
const keepIndent = ln => ln.replace(/^[ \t]+/, m => m.replace(/\t/g, '    ').replace(/ /g, '\u00a0'));
const placeEnd = el => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
// linha que separa os assuntos: entra no lugar onde você está e o cursor já vai para baixo dela
function insertLine() {
  const ed = $('.ed'); if (!ed) return; const s = getSelection();
  if (!s.rangeCount || !ed.contains(s.anchorNode)) { ed.focus(); placeEnd(ed); }
  let blk = s.anchorNode; while (blk && blk.parentNode !== ed) blk = blk.parentNode;
  const hr = document.createElement('hr'), p = document.createElement('p'); p.innerHTML = '<br>';
  if (!blk || blk === ed) { ed.append(hr, p); }
  else if (!blk.textContent.trim() && !(blk.querySelector && blk.querySelector('img,pre,table'))) { blk.replaceWith(hr); hr.after(p); }
  else { blk.after(hr); hr.after(p); }
  const r = document.createRange(); r.setStart(p, 0); r.collapse(true); s.removeAllRanges(); s.addRange(r); p.scrollIntoView({ block: 'nearest' });
}
// "linhas feitas à mão" (____ , ---- ou espaços sublinhados) viram uma linha de verdade
const isHandLine = el => { if (!/^(P|DIV)$/.test(el.tagName) || el.querySelector('img,pre,table')) return false; const t = el.textContent.replace(/\u00a0/g, ' ');
  if (/^\s*([_\-—–=─]\s*){5,}$/.test(t)) return true; return t.length >= 8 && !t.trim() && !!el.querySelector('u'); };
function fixLines(ed) { let ch = false; [...ed.children].forEach(el => { if (isHandLine(el)) { const hr = document.createElement('hr'); el.replaceWith(hr); ch = true; } }); return ch; }
function fmt(t) {
  const X = (c, v) => document.execCommand(c, false, v);
  const pre = inside('pre'); if (pre && t !== 'code' && /^(p|h1|h2|quote|ul|ol|todo|hr|img|table)$/.test(t)) { trimEnd(pre); exitAfter(pre); if (t === 'p') return; }
  const block = tag => X('formatBlock', inside(tag) ? 'p' : tag);
  ({ p: () => X('formatBlock', 'p'), h1: () => block('h1'), h2: () => block('h2'), b: () => X('bold'), i: () => X('italic'), u: () => X('underline'), s: () => X('strikeThrough'),
    mark: () => { const v = document.queryCommandValue('backColor'); X('styleWithCSS', true); X('backColor', /rgba?\(0, 0, 0, 0\)|transparent|^$/.test(v) || !v ? 'rgba(250, 204, 21, 0.45)' : 'transparent'); X('styleWithCSS', false); },
    ul: () => { const u = inside('ul'); if (u && u.classList.contains('todo')) { u.classList.remove('todo'); return; } X('insertUnorderedList'); },
    ol: () => X('insertOrderedList'),
    todo: () => { const u = inside('ul'); if (u && u.classList.contains('todo')) { X('insertUnorderedList'); return; } if (!u) X('insertUnorderedList'); const n = inside('ul'); if (n) n.classList.add('todo'); },
    quote: () => block('blockquote'), code: () => block('pre'), hr: () => insertLine(), img: pickImage, table: () => inside('table') ? toast('Use a barra da tabela para mudar linhas e colunas') : insertTable(), link: () => linkDialog(), color: colorDialog, mic: voice, undo: () => X('undo'), redo: () => X('redo') })[t]();
}
/* ⌨️ Barra de símbolos: aparece quando você escreve dentro de um código */
const KEYS = {
  js: [['⇥', '    ', 0, 'Tab'], ['>=', ' >= ', 0, 'maior ou igual'], ['!==', ' !== ', 0, 'diferente?'], ['<=', ' <= ', 0, 'menor ou igual'], ['===', ' === ', 0, 'é igual?'], ['>', ' > ', 0, 'maior'], ['<', ' < ', 0, 'menor'], ['=', ' = ', 0, 'guardar'], ['( )', '()', 1], ['{ }', '{}', 1], ['[ ]', '[]', 1], ['" "', '""', 1], ['` `', '``', 1, 'crase'], ['${ }', '${}', 1, 'encaixar'], ['&&', ' && ', 0, 'E'], ['||', ' || ', 0, 'OU'], ['!', '!', 0, 'NÃO'], ['+', ' + '], ['-', ' - '], ['*', ' * ', 0, 'vezes'], ['/', ' / ', 0, 'dividir'], ['%', ' % ', 0, 'resto'], [';', ';'], ['.', '.'], [',', ', '], ['=>', ' => ', 0, 'seta'], ['//', '// ', 0, 'comentário'], ['log', 'console.log()', 1, 'mostrar']],
  py: [['⇥', '    ', 0, 'Tab'], ['>=', ' >= ', 0, 'maior ou igual'], ['!=', ' != ', 0, 'diferente?'], ['<=', ' <= ', 0, 'menor ou igual'], ['==', ' == ', 0, 'é igual?'], ['>', ' > ', 0, 'maior'], ['<', ' < ', 0, 'menor'], ['=', ' = ', 0, 'guardar'], ['( )', '()', 1], ['" "', '""', 1], ['f" "', 'f""', 1, 'f-string'], ['{ }', '{}', 1], ['[ ]', '[]', 1], [':', ':'], ['and', ' and ', 0, 'E'], ['or', ' or ', 0, 'OU'], ['not', 'not ', 0, 'NÃO'], ['+', ' + '], ['-', ' - '], ['*', ' * ', 0, 'vezes'], ['/', ' / ', 0, 'dividir'], ['//', ' // ', 0, 'divisão inteira'], ['%', ' % ', 0, 'resto'], ['**', ' ** ', 0, 'potência'], ['.', '.'], [',', ', '], ['#', '# ', 0, 'comentário'], ['print', 'print()', 1, 'mostrar']],
  html: [['⇥', '    ', 0, 'Tab'], ['< >', '<>', 1], ['</ >', '</>', 1, 'fechar'], ['" "', '""', 1], ['=', '='], ['/', '/'], ['{ }', '{}', 1], ['( )', '()', 1], [':', ': '], [';', ';'], ['.', '.'], ['#', '#']],
  zelt: [['⇥', '    ', 0, 'Tab'], ['{ }', '{}', 1], ['" "', '""', 1], [';', '; '], ['#', '#'], ['[ ]', '[]', 1], ['=', ' = ', 0, 'guardar'], ['+', ' + '], ['-', ' - '], ['>', ' > ', 0, 'maior'], ['<', ' < ', 0, 'menor'], ['!=', ' != ', 0, 'diferente'], ['//', '// ', 0, 'comentário']],
  css: [['⇥', '    ', 0, 'Tab'], ['{ }', '{}', 1], [':', ': '], [';', ';'], ['.', '.'], ['#', '#'], ['px', 'px'], ['%', '%'], ['( )', '()', 1], ['" "', '""', 1], [',', ', '], ['-', '-']]
};
function typeKey(ta, k) {
  let t = k[1]; const a = ta.selectionStart, prev = ta.value[a - 1];
  if (t[0] === ' ' && (a === 0 || prev === ' ' || prev === '\n' || prev === '(')) t = t.slice(1);
  if (!document.execCommand('insertText', false, t)) { ta.setRangeText(t, a, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); }
  if (k[2]) { const c = ta.selectionStart - k[2]; ta.setSelectionRange(c, c); }
}
let kLang = '';
function keysFor(tl) {
  const kr = tl.querySelector('.krow'), tin = tl.querySelector('.tin'); if (!kr) return;
  const ta = document.activeElement && document.activeElement.classList.contains('cta') ? document.activeElement : null;
  kr.hidden = !ta; tin.hidden = !!ta; if (!ta) { kLang = ''; return; }
  const p = ta._pre, l = (p && (p.dataset.fix || p.dataset.lang || langOf(preText(p)))) || 'js', L = KEYS[l] ? l : 'js';
  if (kLang === L) return; kLang = L;
  kr.innerHTML = `<button class="kb kout" data-k="out" aria-label="Sair do código">Aa<small>texto</small></button>` + KEYS[L].map((k, i) => `<button class="kb" data-l="${L}" data-k="${i}" aria-label="${esc(k[3] || k[0])}">${esc(k[0])}${k[3] ? `<small>${esc(k[3])}</small>` : ''}</button>`).join('');
  kr.scrollLeft = 0;
}
function state() {
  const tl = $('#tools'); if (!tl) return; keysFor(tl);
  const q2 = c => { try { return document.queryCommandState(c); } catch (e) { return false; } };
  const on = { b: q2('bold'), i: q2('italic'), u: q2('underline'), s: q2('strikeThrough'), h1: !!inside('h1'), h2: !!inside('h2'), quote: !!inside('blockquote'), code: !!inside('pre') || !!(document.activeElement && document.activeElement.classList.contains('cta')), ol: !!inside('ol'), todo: !!inside('ul.todo') };
  on.ul = !!inside('ul') && !on.todo;
  tl.querySelectorAll('.tb').forEach(b => b.classList.toggle('on', !!on[b.dataset.t])); const tr = tl.querySelector('.trow'); if (tr) tr.hidden = !inside('td,th');
}
let stT = 0, lastPre = null; document.addEventListener('selectionchange', () => { if (!cur || stT) return; stT = requestAnimationFrame(() => { stT = 0; state(); const p = inside('pre'); if (lastPre && lastPre !== p && lastPre.isConnected) { paintPre(lastPre); dispatchEvent(new Event('resize')); } lastPre = p; }); });
function leaveNote() {
  const t = $('#tools'); if (t) t.remove(); if (voiceOn) { voiceOn = false; recog && recog.stop(); }
  if (!cur) return; const n = cur; if (n._commit) n._commit(); delete n._commit; cur = null; setTimeout(() => { pullInbox().then(c => { if (c && !cur) render(); }); }, 0);
  if (S.items[n.id] && !n._sealed && !n.enc && !n.name && !(n.text || '').trim() && !/<(pre|hr|li|img|table)/.test(n.html || '')) { delete S.items[n.id]; save(); }
}
addEventListener('visibilitychange', () => { if (document.hidden) { if (cur && cur._commit) cur._commit(); persist(); } });
addEventListener('pagehide', () => { if (cur && cur._commit) cur._commit(); persist(); });

/* ---------- barra lateral (computador) ---------- */
const open = new Set();
function renderSide() {
  if (innerWidth < 980) { $('#side').innerHTML = ''; return; }
  const r = R(), curId = r.b, anc = new Set(curId && I(curId) ? path(curId).map(p => p.id) : []); anc.forEach(x => open.add(x)); if (r.a === 'f') open.add(curId);
  const tree = (pid, dep) => sorted(kids(pid).filter(x => x.type === 'folder')).map(f => { const has = !lockOf(f.id) && kids(f.id).some(x => x.type === 'folder'), op = open.has(f.id);
    return `<button class="nv ${curId === f.id ? 'cur' : ''}" data-go="/f/${f.id}" data-drop="${f.id}" style="padding-left:${10 + dep * 16}px"><span class="tw ${op ? 'op' : ''}" data-tw="${f.id}" style="visibility:${has ? 'visible' : 'hidden'}">${IC.chev}</span>${fold(f, 22)}<span>${esc(nm(f))}</span></button>${has && op ? tree(f.id, dep + 1) : ''}`; }).join('');
  const tr = all().filter(x => x.trashed).length;
  $('#side').innerHTML = `<div class="brand"><i>${IC.logo}</i><span class="bn">Pastas Online<small>Criado por Daniel Loquetti</small></span></div><div class="nav"><button class="nv ${!r.a ? 'cur' : ''}" data-go="/" data-drop="">${IC.home}<span>Início</span></button><button class="nv ${r.a === 'buscar' ? 'cur' : ''}" data-go="/buscar">${IC.search}<span>Buscar</span></button><button class="nv ${r.a === 'lixeira' ? 'cur' : ''}" data-go="/lixeira">${IC.trash}<span>Lixeira${tr ? ` <span class="cnt">${tr}</span>` : ''}</span></button></div>
    <div class="side-h">Pastas</div><div class="nav">${tree(null, 0) || '<span style="padding:6px 12px;color:var(--ink3);font-size:13px;font-weight:600">Nenhuma pasta</span>'}</div><span class="sp"></span><button class="nv" data-a="settings">${IC.gear}<span>Ajustes</span></button>`;
}
addEventListener('resize', () => { clearTimeout(renderSide.t); renderSide.t = setTimeout(renderSide, 150); });

/* ---------- diálogos ---------- */
function folderDialog(f, parent) {
  const isNew = !f; let color = f ? f.color : COLORS[Math.floor(Math.random() * 4)], icon = f ? f.icon : '', cover = f && f.cover || 0;
  const where = parent ? `dentro de “${esc(nm(I(parent)))}”` : 'no início';
  sheet(`<h3>${isNew ? 'Nova pasta' : 'Editar pasta'}</h3><p class="sub">${isNew ? where : 'Mude o nome, a cor ou o ícone'}</p>
    <div style="display:flex;gap:12px;align-items:center"><span class="pv"></span><input class="fld" maxlength="80" placeholder="Nome da pasta" value="${esc(f ? f.name : '')}" enterkeyhint="done"></div>
    <span class="lbl">Cor</span><div class="swatches">${COLORS.map(c => `<button class="sw" style="--c:${c}" data-c="${c}" aria-pressed="${c === color}"></button>`).join('')}</div>
    <span class="lbl">Capa</span><div class="covers">${COVERS.map(([bg, n], i) => `<button class="cov" data-cv="${i}" title="${n}" aria-label="${n}" aria-pressed="${(f && f.cover || 0) === i}" style="--c:${color};background:${bg || 'var(--bg2)'}">${i ? '' : '✕'}</button>`).join('')}</div>
    <span class="lbl">Ícone</span><div class="emojis">${EMOJIS.map(e => `<button data-e="${e}" aria-pressed="${e === icon}">${e || '<span style="font-size:12px;font-weight:800;color:var(--ink3)">nada</span>'}</button>`).join('')}</div>
    <div class="brow"><button class="btn ghost" data-close>Cancelar</button><button class="btn ok">${isNew ? 'Criar pasta' : 'Salvar'}</button></div>`, (sh, close) => {
    const inp = sh.querySelector('.fld'), pv = sh.querySelector('.pv'); const paint = () => { pv.innerHTML = fold({ color, icon }, 52); }; paint(); setTimeout(() => { inp.focus(); inp.select(); }, 120);
    sh.addEventListener('click', e => { const c = e.target.closest('[data-c]'), em = e.target.closest('[data-e]');
      if (c) { color = c.dataset.c; sh.querySelectorAll('[data-c]').forEach(x => x.setAttribute('aria-pressed', x === c)); sh.querySelectorAll('.cov').forEach(x => x.style.setProperty('--c', color)); paint(); }
      const cv = e.target.closest('[data-cv]'); if (cv) { cover = +cv.dataset.cv; sh.querySelectorAll('[data-cv]').forEach(x => x.setAttribute('aria-pressed', x === cv)); }
      if (em) { icon = em.dataset.e; sh.querySelectorAll('[data-e]').forEach(x => x.setAttribute('aria-pressed', x === em)); paint(); } });
    const finish = () => { const name = inp.value.trim() || 'Nova pasta'; if (isNew) { const it = mk('folder', parent, { name, color, icon }); if (cover) it.cover = cover; if (tmp.lock) { it.lock = tmp.lock; U.add(it.id); save(); } close(); toast(icon === LOCK ? 'Pasta protegida criada 🔒' : 'Pasta criada'); go('/f/' + it.id); } else { const had = !!f.lock; Object.assign(f, { name, color, icon }); if (cover) f.cover = cover; else delete f.cover; if (tmp.lock) f.lock = tmp.lock; if (icon !== LOCK && f.lock) { delete f.lock; U.delete(f.id); } touch(f); save(); close(); if (had && !f.lock) toast('Senha removida da pasta'); else if (!had && f.lock) toast('Pasta protegida com senha 🔒'); render(); } };
    const tmp = { name: f ? f.name : '', type: 'folder', color };
    const ok = () => { if (icon === LOCK && !(f && f.lock) && !tmp.lock) { tmp.name = inp.value.trim() || 'Nova pasta'; tmp.color = color; sheet('<div class="pinbox"></div>', (s2, c2) => pinPad(s2.querySelector('.pinbox'), tmp, 'new', () => { c2(); finish(); }, c2)); return; } finish(); };
    sh.querySelector('.ok').onclick = ok; inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); }); });
}
function renameNote(n) {
  sheet(`<h3>${n.type === 'photo' ? 'Renomear foto' : 'Renomear documento'}</h3><p class="sub">&nbsp;</p><input class="fld" maxlength="200" placeholder="Sem título" value="${esc(n.name)}"><div class="brow"><button class="btn ghost" data-close>Cancelar</button><button class="btn ok">Salvar</button></div>`, (sh, close) => {
    const inp = sh.querySelector('.fld'); setTimeout(() => { inp.focus(); inp.select(); }, 120); const ok = () => { n.name = inp.value.trim(); touch(n); save(); close(); render(); }; sh.querySelector('.ok').onclick = ok; inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); }); });
}
function moveDialog(it) {
  const bad = new Set(it.type === 'folder' ? [it.id, ...desc(it.id).map(x => x.id)] : []);
  const tree = (pid, dep) => sorted(kids(pid).filter(x => x.type === 'folder')).map(f => `<button data-to="${f.id}" style="padding-left:${10 + dep * 22}px" ${bad.has(f.id) ? 'disabled' : ''} aria-pressed="${(it.parent || '') === f.id}">${fold(f, 28)}<span>${esc(nm(f))}</span></button>${lockOf(f.id) ? '' : tree(f.id, dep + 1)}`).join('');
  sheet(`<h3>Mover “${esc(nm(it))}”</h3><p class="sub">Escolha a pasta de destino</p><div class="tree"><button data-to="" aria-pressed="${!it.parent}"><span class="fold" style="width:28px;height:28px;display:grid;place-items:center;color:var(--ink2)">${IC.home}</span><span>Início</span></button>${tree(null, 1)}</div><div class="brow"><button class="btn ghost" data-close>Cancelar</button></div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (!b || b.disabled) return; const to = b.dataset.to || null; if ((it.parent || null) === to) { close(); return; } close(); const mv = () => { it.parent = to; touch(it); save(); toast(`📦 Movido para ${to ? nm(I(to)) : 'Início'}`); render(); }; to ? withUnlock(to, mv) : mv(); }); });
}
function itemMenu(id) {
  const it = I(id); if (!it) return; const F = it.type === 'folder', P = it.type === 'photo', c = F ? counts(id) : null;
  if (P) return photoMenu(it);
  sheet(`<div style="display:flex;gap:14px;align-items:center;margin:2px 4px 6px">${F ? fold(it, 48) : '<span class="dic"><i></i></span>'}<div style="min-width:0"><h3 style="margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(nm(it))}</h3><p class="sub" style="margin:2px 0 0">${F ? ctxt(c) : 'Editado ' + ago(it.updated) + ' · ' + plural(words(it.text || ''), 'palavra', 'palavras')}</p></div></div>
    <div class="acts">${act('open', F ? '📂' : '📄', 'Abrir')}${act('edit', '✏️', F ? 'Nome, cor e ícone' : 'Renomear')}${act('fav', '⭐', it.fav ? 'Tirar dos favoritos' : 'Favoritar')}${act('top', '📌', it.top ? 'Desafixar do topo' : 'Fixar no topo', 'Fica sempre em primeiro')}${F ? '' : act('rem', '⏰', it.rem ? 'Mudar lembrete' : 'Criar lembrete', it.rem ? fmtWhen(it.rem) : 'Te aviso no dia e hora')}${act('move', '📦', 'Mover para…', path(id).map(nm).join(' / ') || 'Início')}${act('dup', '📑', 'Fazer uma cópia')}
    ${F ? '' : act('hist', '🕘', 'Versões anteriores', it.hist && it.hist.length ? plural(it.hist.length, 'versão guardada', 'versões guardadas') : 'Ainda nenhuma')}${F ? '' : act('txt', '⬇️', 'Baixar como texto', 'Arquivo .txt') + (navigator.share ? act('share', '📤', 'Compartilhar') : '')}${act('del', '🗑️', 'Apagar', 'Vai para a lixeira', 'red')}</div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; close();
      if (a === 'open') go((F ? '/f/' : '/n/') + id);
      else if (a === 'edit') withUnlock(id, () => F ? folderDialog(it) : renameNote(it));
      else if (a === 'fav') toggleFav(it);
      else if (a === 'top') { it.top = !it.top; save(); toast(it.top ? '📌 Fixado no topo' : 'Desafixado'); render(); }
      else if (a === 'rem') remDialog(it);
      else if (a === 'move') withUnlock(id, () => moveDialog(it));
      else if (a === 'dup') withUnlock(id, () => { const cp = dup(it, it.parent); toast('Cópia criada'); render(); if (!F) go('/n/' + cp.id); });
      else if (a === 'hist') withUnlock(id, () => histMenu(it));
      else if (a === 'txt') download(`${nm(it)}.txt`, `${nm(it)}\n\n${htmlToPlain(it.html)}`, 'text/plain');
      else if (a === 'share') navigator.share({ title: nm(it), text: `${nm(it)}\n\n${htmlToPlain(it.html)}` }).catch(() => {});
      else if (a === 'del') withUnlock(id, () => del(it)); }); });
}
function photoMenu(it) {
  const id = it.id;
  sheet(`<div style="display:flex;gap:14px;align-items:center;margin:2px 4px 6px"><img class="tth big" src="${it.thumb || ''}" alt=""><div style="min-width:0"><h3 style="margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(nm(it))}</h3><p class="sub" style="margin:2px 0 0">Foto${it.w ? ` · ${it.w}×${it.h}` : ''} · ${new Date(it.taken || it.created).toLocaleDateString('pt-BR')}</p></div></div>
    <div class="acts">${phvClose ? '' : act('open', '🖼️', 'Ver foto')}${act('edit', '✏️', 'Renomear')}${act('fav', '⭐', it.fav ? 'Tirar dos favoritos' : 'Favoritar')}${act('top', '📌', it.top ? 'Desafixar do topo' : 'Fixar no topo')}${act('move', '📦', 'Mover para…', path(id).map(nm).join(' / ') || 'Início')}${act('down', '⬇️', 'Baixar foto')}${act('share', '📤', 'Compartilhar')}${act('del', '🗑️', 'Apagar', 'Vai para a lixeira', 'red')}</div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; close();
      if (a === 'open') withUnlock(id, () => viewer(it));
      else if (a === 'edit') withUnlock(id, () => renameNote(it));
      else if (a === 'fav') { it.fav = !it.fav; save(); toast(it.fav ? 'Adicionado aos favoritos ⭐' : 'Removido dos favoritos'); if (!phvClose) render(); }
      else if (a === 'top') { it.top = !it.top; save(); toast(it.top ? '📌 Fixado no topo' : 'Desafixado'); if (!phvClose) render(); }
      else if (a === 'move') withUnlock(id, () => { if (phvClose) phvClose(); moveDialog(it); });
      else if (a === 'down') downloadPhoto(it);
      else if (a === 'share') sharePhoto(it);
      else if (a === 'del') withUnlock(id, () => { if (phvClose) phvClose(); del(it); }); }); });
}
const toggleFav = it => { it.fav = !it.fav; save(); toast(it.fav ? 'Adicionado aos favoritos ⭐' : 'Removido dos favoritos'); render(); };
const dup = (it, parent) => { const cp = Object.assign({}, it, { id: uid(), parent, created: Date.now(), updated: Date.now(), fav: false, name: it.parent === parent ? nm(it) + ' (cópia)' : it.name }); delete cp._commit; S.items[cp.id] = cp; if (it.type === 'photo' && idb.db) ph.get(it.id).then(r => r && ph.put(cp.id, r)).catch(() => {}); if (it.type === 'folder') kids(it.id).forEach(k => dup(k, cp.id)); save(); return cp; };
function del(it) {
  if (cur && cur.id === it.id) { cur._commit && cur._commit(); delete cur._commit; cur = null; }
  const back = upOf(it); it.trashed = Date.now(); save(); toast(`“${nm(it)}” foi para a lixeira`, () => { delete it.trashed; save(); render(); });
  const r = R(); if ((r.a === 'f' || r.a === 'n') && (r.b === it.id || path(r.b).some(p => p.id === it.id))) go(back); else render();
}
const htmlToPlain = html => { const d = document.createElement('div'); d.innerHTML = html || ''; d.querySelectorAll('br').forEach(b => b.replaceWith('\n')); d.querySelectorAll('ul.todo>li').forEach(li => li.prepend(li.classList.contains('ok') ? '[x] ' : '[ ] ')); d.querySelectorAll('ul:not(.todo)>li').forEach(li => li.prepend('• ')); d.querySelectorAll('ol').forEach(o => [...o.children].forEach((li, i) => li.prepend(`${i + 1}. `))); d.querySelectorAll('hr').forEach(h => h.replaceWith('\n———\n')); d.querySelectorAll('p,div,h1,h2,h3,li,pre,blockquote').forEach(e => e.append('\n')); return d.textContent.replace(/\n{3,}/g, '\n\n').trim(); };
const download = (name, data, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name.replace(/[\\/:*?"<>|]/g, '-'); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
function createMenu() {
  const p = ctxFolder(), where = p ? `em “${esc(nm(I(p)))}”` : 'no início';
  sheet(`<h3>Criar</h3><p class="sub">${where}</p><div class="big2"><button data-a="nf">${fold({ color: S.set.acc }, 40)}Nova pasta<small>Para organizar um assunto</small></button><button data-a="nn"><span class="dic" style="width:34px;height:42px"><i></i></span>Novo documento<small>Para escrever o que quiser</small></button><button data-a="ph"><span style="font-size:30px;line-height:1">📷</span>Fotos<small>Da galeria ou da câmera</small></button><button data-a="tp"><span style="font-size:30px;line-height:1">📋</span>Usar um modelo<small>Resumo, diário, roteiro…</small></button></div>`, (sh, close) => {
    sh.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; close(); b.dataset.a === 'nf' ? folderDialog(null, p) : b.dataset.a === 'tp' ? templateMenu(p) : b.dataset.a === 'ph' ? addPhotos(p) : newNote(p); }); });
}
const newNote = p => { const n = mk('note', p); go('/n/' + n.id); };

/* ---------- ajustes e backup ---------- */
function settings() {
  const notes = all().filter(x => x.type === 'note' && !x.trashed).length, size = new Blob([JSON.stringify(S)]).size;
  const tile = ([k, l]) => `<button class="thm" data-th="${k}" data-pv="${k === 'auto' ? (mq.matches ? 'dark' : 'light') : k}" aria-pressed="${S.set.theme === k}"><span class="tp"><i></i><i></i><i></i></span>${l}</button>`;
  sheet(`<h3>Ajustes</h3><p class="sub">Deixe o Pastas Online do seu jeito</p>
    <span class="lbl">Tema</span><div class="thgrid">${THEMES.map(tile).join('')}</div>
    <span class="lbl">Cor principal</span><div class="swatches">${ACCENTS.map(c => `<button class="sw" style="--c:${c}" data-acc="${c}" aria-pressed="${c === S.set.acc}"></button>`).join('')}</div>
    <span class="lbl">Tamanho da letra dos documentos</span><div class="seg" data-g="fs">${[['p', 'P', 13], ['m', 'M', 16], ['g', 'G', 19], ['gg', 'GG', 22]].map(([k, l, z]) => `<button data-v="${k}" aria-pressed="${(S.set.fs || 'm') === k}"><span style="font-family:var(--txt);font-size:${z}px">Aa</span> <small>${l}</small></button>`).join('')}</div>
    <span class="lbl">Ordenar por</span><div class="seg" data-g="sort">${[['nome', 'Nome (A–Z)'], ['recentes', 'Mais recentes']].map(([k, l]) => `<button data-v="${k}" aria-pressed="${S.set.sort === k}">${l}</button>`).join('')}</div>
    <span class="lbl">Backup e outros aparelhos</span><div class="acts">${act('drive', '☁️', 'Salvar no Google Drive', 'Escolha “Drive” na lista que abrir')}${act('autodl', '📁', 'Backup automático', S.set.autoDl === false ? 'Desligado' : 'Ligado: 1 arquivo por dia na pasta Downloads')}${act('backup', '💾', 'Baixar backup', 'Guarda um arquivo no celular')}${act('snaps', '🛟', 'Cópias automáticas', 'Uma por dia, guardada no celular')}${act('restore', '📥', 'Restaurar ou juntar backup', 'Também serve para passar para outro aparelho')}${act('bkrem', '🔔', 'Lembrar de fazer backup', S.set.bkRemind === false ? 'Desligado' : 'Ligado: aviso depois de 7 dias')}${act('trash', '🧺', 'Lixeira', plural(all().filter(x => x.trashed).length, 'item', 'itens'))}</div>
    <p class="sub" style="margin-top:12px">${plural(notes, 'documento', 'documentos')} · ${(size / 1024).toFixed(size > 10240 ? 0 : 1)} KB · ${S.set.lastBackup ? 'último backup ' + ago(S.set.lastBackup) : 'nenhum backup ainda'}</p>
    <p class="foot" style="margin-top:8px">Pastas Online · Criado por Daniel Loquetti</p><input type="file" accept=".json,application/json" hidden>`, (sh, close) => {
    sh.addEventListener('click', e => {
      const th = e.target.closest('[data-th]'); if (th) { S.set.theme = th.dataset.th; sh.querySelectorAll('[data-th]').forEach(x => x.setAttribute('aria-pressed', x === th)); save(); applyTheme(); return; }
      const sg = e.target.closest('.seg button'); if (sg) { const g = sg.parentNode.dataset.g; S.set[g] = sg.dataset.v; sg.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === sg)); save(); applyTheme(); render(); return; }
      const ac = e.target.closest('[data-acc]'); if (ac) { S.set.acc = ac.dataset.acc; sh.querySelectorAll('[data-acc]').forEach(x => x.setAttribute('aria-pressed', x === ac)); save(); applyTheme(); return; }
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'drive' || a === 'backup') { close(); doBackup(a); }
      if (a === 'restore') { noRelock = Date.now() + 120000; sh.querySelector('input[type=file]').click(); }
      if (a === 'autodl') { S.set.autoDl = S.set.autoDl === false; save(); b.querySelector('small').textContent = S.set.autoDl ? 'Ligado: 1 arquivo por dia na pasta Downloads' : 'Desligado'; return; }
      if (a === 'bkrem') { S.set.bkRemind = S.set.bkRemind === false; save(); b.querySelector('small').textContent = S.set.bkRemind ? 'Ligado: aviso depois de 7 dias' : 'Desligado'; render(); }
      if (a === 'snaps') { close(); snapsMenu(); }
      if (a === 'trash') { close(); go('/lixeira'); } });
    sh.querySelector('input[type=file]').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if ((d.app !== 'pastas-online' && d.app !== 'gaveta') || !d.items) throw 0; close(); restoreFrom(d); } catch (err) { toast('Esse arquivo não é um backup do Pastas Online'); } };
  });
}
function confirmBox(t, p, ok, fn, red = false) { sheet(`<h3>${t}</h3><p class="sub" style="font-size:15px;line-height:1.5">${p}</p><div class="brow"><button class="btn ghost" data-close>Cancelar</button><button class="btn ${red ? 'red' : ''} ok">${ok}</button></div>`, (sh, close) => { sh.querySelector('.ok').onclick = () => { close(); fn(); }; }); }
// limpa o HTML vindo de um arquivo de backup: só formatação simples, nada de scripts
const OKTAG = new Set(['P', 'DIV', 'BR', 'H1', 'H2', 'H3', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'HR', 'SPAN', 'MARK', 'A', 'FONT', 'IMG', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH']);
const okColor = v => /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|transparent|[a-z]{3,20})$/i.test(v.trim());
function sanitize(html) {
  const d = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html').body;
  const walk = el => { [...el.children].forEach(c => { if (!OKTAG.has(c.tagName)) { if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|SVG|MATH|TEMPLATE|LINK|META)$/.test(c.tagName)) c.remove(); else { walk(c); c.replaceWith(...c.childNodes); } return; }
    if (c.tagName === 'IMG' && !/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(c.getAttribute('src') || '')) { c.remove(); return; }
    [...c.attributes].forEach(a => { const n = a.name.toLowerCase(), v = a.value;
      if (n === 'class' && (/^(todo|ok)( (todo|ok))?$/.test(v) || (c.tagName === 'SPAN' && /^tk-[a-z]$/.test(v)))) return;
      if ((n === 'data-lang' || n === 'data-fix') && c.tagName === 'PRE' && /^(py|js|html|css|zelt)$/.test(v)) return;
      if (n === 'src' && c.tagName === 'IMG') return;
      if (n === 'color' && c.tagName === 'FONT' && okColor(v)) return;
      if (n === 'style') { const out = []; for (const k of ['color', 'background-color']) { const m = v.match(new RegExp('(?:^|;)\\s*' + k + ':\\s*([^;]+)', 'i')); if (m && okColor(m[1])) out.push(`${k}: ${m[1].trim()}`); } if (out.length) { c.setAttribute('style', out.join('; ')); return; } }
      if (n === 'href' && c.tagName === 'A' && /^(https?:|mailto:)/i.test(v)) return; c.removeAttribute(a.name); }); walk(c); }); };
  walk(d); return d.innerHTML;
}
function clean(items) { const out = {}; for (const [k, v] of Object.entries(items)) { if (!v || typeof v !== 'object' || !/^(folder|note|photo)$/.test(v.type)) continue; const it = { id: String(v.id || k), type: v.type, name: String(v.name || '').slice(0, 200), parent: v.parent ? String(v.parent) : null, created: +v.created || Date.now(), updated: +v.updated || Date.now(), fav: !!v.fav }; if (v.top) it.top = true; if (+v.rem > 0) it.rem = +v.rem; if (v.cz) it.cz = 1; const okEnc = e => e && typeof e === 'object' && /^[0-9a-f]{32}$/.test(e.s) && /^[A-Za-z0-9+/=]{8,40}$/.test(e.iv) && /^[A-Za-z0-9+/=]+$/.test(e.d); if (okEnc(v.enc)) it.enc = { s: v.enc.s, iv: v.enc.iv, d: v.enc.d };
    if (v.trashed) it.trashed = +v.trashed || Date.now(); if (v.type === 'folder') { it.color = /^#[0-9a-f]{3,8}$/i.test(v.color) ? v.color : COLORS[0]; it.icon = EMOJIS.includes(v.icon) ? v.icon : ''; if (+v.cover > 0 && +v.cover < COVERS.length) it.cover = +v.cover; if (v.lock && /^[0-9a-f]{32}$/.test(v.lock.salt) && /^[0-9a-f]{64}$/.test(v.lock.hash)) it.lock = { salt: v.lock.salt, hash: v.lock.hash }; } else if (v.type === 'photo') { it.thumb = !it.enc && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v.thumb || '') ? v.thumb : ''; it.w = +v.w || 0; it.h = +v.h || 0; if (+v.taken) it.taken = +v.taken; it.bs = /^[0-9a-f]{32}$/.test(v.bs || '') ? v.bs : ''; } else { it.html = it.enc ? '' : sanitize(v.html); it.text = toText(it.html); } if (it.enc) it.name = ''; out[it.id] = it; }
  for (const it of Object.values(out)) if (it.parent && !out[it.parent]) it.parent = null; return out; }

/* ---------- cliques ---------- */
document.addEventListener('click', e => {
  const tw = e.target.closest('[data-tw]'); if (tw) { e.stopPropagation(); e.preventDefault(); const id = tw.dataset.tw; open.has(id) ? open.delete(id) : open.add(id); renderSide(); return; }
  const mo = e.target.closest('[data-more]'); if (mo) { e.stopPropagation(); itemMenu(mo.dataset.more); return; }
  const qfb = e.target.closest('[data-qf]'); if (qfb) { qf = qfb.dataset.qf; document.querySelectorAll('[data-qf]').forEach(x => x.setAttribute('aria-pressed', x === qfb)); results(); return; }
  if (e.target.closest('.ov')) return;
  const g = e.target.closest('[data-go]'); if (g) { go(g.dataset.go); return; }
  const o = e.target.closest('[data-open]'); if (o) { const it = I(o.dataset.open); if (it) it.type === 'photo' ? viewer(it) : go((it.type === 'folder' ? '/f/' : '/n/') + it.id); return; }
  const a = e.target.closest('[data-a]'); if (!a) return; const id = a.dataset.id;
  ({ addphoto: () => addPhotos(ctxFolder()), drive: () => doBackup('drive'), bkno: () => { S.set.bkSnooze = Date.now(); save(); render(); }, lockall: () => { const r = R(); const it = I(r.b); relockAll().then(() => { const L = it && lockOf(it.id); go(L ? upOf(L) : '/'); render(); toast('Pastas trancadas 🔒'); }); }, settings, newfolder: () => folderDialog(null, ctxFolder()), newnote: () => newNote(ctxFolder()), fav: () => toggleFav(I(id)),
    restore: () => { const it = I(id); delete it.trashed; if (it.parent && (!I(it.parent) || !alive(I(it.parent)))) it.parent = null; touch(it); save(); toast('Restaurado'); render(); },
    kill: () => { const it = I(id); confirmBox('Apagar de vez?', `“${esc(nm(it))}”${it.type === 'folder' ? ' e tudo dentro dela' : ''} será apagado para sempre.`, 'Apagar', () => { desc(id).forEach(x => delete S.items[x.id]); delete S.items[id]; save(); render(); phGC(); }, true); },
    emptytrash: () => confirmBox('Esvaziar a lixeira?', 'Tudo que está na lixeira será apagado para sempre.', 'Esvaziar', () => { all().filter(x => x.trashed).forEach(x => { desc(x.id).forEach(y => delete S.items[y.id]); delete S.items[x.id]; }); save(); render(); phGC(); toast('Lixeira esvaziada'); }, true) })[a.dataset.a]?.();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-open]')) e.target.click(); });
// segurar o dedo num cartão: solta parado = opções; arrasta = mover para outra pasta
let pressT = null, pressed = false, px = 0, py = 0;
document.addEventListener('pointerdown', e => { pressed = false; const c = e.target.closest('[data-open]'); if (!c || e.target.closest('[data-more]') || e.button > 0) return; px = e.clientX; py = e.clientY;
  pressT = setTimeout(() => { pressT = null; pressed = true; try { navigator.vibrate && navigator.vibrate(14); } catch (x) {} c.classList.add('lift'); drag = { id: c.dataset.open, card: c, moving: false }; }, 450); });
document.addEventListener('pointermove', e => { if (pressT && Math.hypot(e.clientX - px, e.clientY - py) > 8) { clearTimeout(pressT); pressT = null; }
  if (drag) { if (!drag.moving && Math.hypot(e.clientX - px, e.clientY - py) > 10) dragStart(e, drag.card); if (drag.moving) dragMove(e); } });
document.addEventListener('pointerup', () => { clearTimeout(pressT); pressT = null; if (drag) dragEnd(true); });
document.addEventListener('pointercancel', () => { clearTimeout(pressT); pressT = null; if (drag) dragEnd(false); });
document.addEventListener('click', e => { if (pressed) { pressed = false; e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-open]')) e.preventDefault(); });
$('#fab').addEventListener('click', createMenu);

/* ---------- início ---------- */
try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}
load().then(() => { applyTheme(); render(); setTimeout(remCheck, 600); setTimeout(() => phGC().catch(() => {}), 4000); });
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(reg => {
  // procura versão nova toda vez que você volta para o app, e troca sozinho (depois de salvar)
  addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
}).catch(() => {}));
if (navigator.serviceWorker) { let had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) { had = true; return; } if (cur && cur._commit) cur._commit(); persist().then(() => location.reload()); }); }
})();
