// Zelt — linguagem criada por Daniel Loquetti: transforma código .zelt em uma página HTML
(function () {
  const ELEM = { tit: 'h1', sub: 'h2', txt: 'p', bot: 'button', img: 'img', lnk: 'a', cx: 'div', lin: 'div', lst: 'ul', item: 'li', pag: 'section', top: 'header', men: 'nav', car: 'div', gra: 'div', rod: 'footer', etq: 'span', vid: 'iframe' };
  const KIDS = new Set(['cx', 'lin', 'lst', 'pag', 'top', 'men', 'car', 'gra', 'rod']);
  const PROPS = ['cor', 'fdo', 'grad', 'tam', 'neg', 'ita', 'cen', 'brd', 'esp', 'mrg', 'lar', 'alt', 'bor', 'som', 'fnt', 'opa', 'subir', 'anim', 'esl', 'mai', 'trc', 'des', 'flu', 'jun'];
  const KW = ['site', 'nome', 'icone', 'v', 'c', 'se', 'sen', 'clicar', 'passar', 'msg', 'ir', 'esconder', 'mostrar', 'perg', 'cmp', 'dica', 'tipo', 'rep', 'e', 'ou', 'rol', 'ico', 'amp', 'auto', 'wpp'];
  const CORES = { branco: '#ffffff', preto: '#000000', cinza: '#9ca3af', vermelho: '#ef4444', verde: '#22c55e', azul: '#3b82f6', amarelo: '#facc15', laranja: '#f97316', roxo: '#8b5cf6', rosa: '#ec4899', marrom: '#92400e', ciano: '#06b6d4', dourado: '#d4a017', escuro: '#111827', claro: '#f3f4f6', transparente: 'transparent' };
  const FONTES = { moderna: 'system-ui, sans-serif', classica: 'Georgia, serif', mono: 'monospace', divertida: '"Comic Sans MS", "Comic Neue", cursive', grossa: 'Impact, sans-serif' };
  const SOMBRAS = { leve: '0 2px 8px rgba(0,0,0,0.15)', forte: '0 10px 30px rgba(0,0,0,0.35)', brilho: '0 0 20px rgba(255,255,255,0.7)', neon: '0 0 18px currentColor' };
  const ANIMS = { pular: ['0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}', '0.8s infinite'], girar: ['to{transform:rotate(360deg)}', '2s linear infinite'], tremer: ['0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}', '0.4s'], pulsar: ['0%,100%{transform:scale(1)}50%{transform:scale(1.08)}', '1s infinite'], surgir: ['from{opacity:0}to{opacity:1}', '0.8s'], deslizar: ['from{transform:translateX(-40px);opacity:0}to{transform:none;opacity:1}', '0.6s'], piscar: ['50%{opacity:0.2}', '1s infinite'], zoom: ['from{transform:scale(0.85);opacity:0}to{transform:none;opacity:1}', '0.6s'], subir: ['from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}', '0.7s'] };
  const ICONS = {
    whatsapp: '<path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.4z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z"/>',
    carrinho: '<path d="M3 4h2l2.4 11h11l2-8H6.2"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    chave: '<path d="M14.7 6.3a4 4 0 0 0 5 5L22 14l-8 8-2.3-2.3a4 4 0 0 0-5-5L3 11l8-8z"/>',
    telefone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    casa: '<path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/>',
    estrela: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
    coracao: '<path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20z"/>',
    local: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    play: '<path d="M7 4v16l13-8z"/>',
    fone: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/>'
  };
  const TIPOS = { texto: 'text', numero: 'number', email: 'email', senha: 'password', data: 'date', cor: 'color' };
  const ALL = [...Object.keys(ELEM), ...PROPS, ...KW];

  const err = (line, t, x) => { const e = new Error(t); e.zelt = { line, t, x: x || '' }; return e; };
  const dist = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  const guess = w => { let best = null, bd = 3; for (const k of ALL) { const dd = dist(w, k); if (dd < bd) { bd = dd; best = k; } } return best && bd <= (w.length >= 3 ? 2 : 1) ? best : null; };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ---------- palavras ----------
  function lex(src, line0) {
    const T = []; let i = 0, line = line0 || 1;
    while (i < src.length) {
      const ch = src[i];
      if (ch === '\n') { T.push({ t: 'nl', line }); line++; i++; continue; }
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (ch === '"' || ch === '“' || ch === '”') { let j = i + 1; while (j < src.length && !'"“”\n'.includes(src[j])) j++; if (src[j] !== '"' && src[j] !== '”' && src[j] !== '“') throw err(line, 'Faltou fechar as aspas', 'Todo texto começa e termina com `"`. Exemplo: `txt "Oi"`'); T.push({ t: 'str', v: src.slice(i + 1, j), line }); i = j + 1; continue; }
      let m;
      if ((m = /^\d+(?:[.,]\d+)?%?/.exec(src.slice(i)))) { T.push({ t: 'num', v: m[0].replace(',', '.'), line }); i += m[0].length; continue; }
      if ((m = /^#[\wÀ-ÿ-]+/.exec(src.slice(i)))) { T.push({ t: 'hash', v: m[0].slice(1), line }); i += m[0].length; continue; }
      if ((m = /^\.[A-Za-zÀ-ÿ_][\wÀ-ÿ-]*/.exec(src.slice(i)))) { T.push({ t: 'cls', v: m[0].slice(1), line }); i += m[0].length; continue; }
      if ((m = /^[A-Za-zÀ-ÿ_][\wÀ-ÿ]*/.exec(src.slice(i)))) { T.push({ t: 'w', v: m[0].toLowerCase(), raw: m[0], line }); i += m[0].length; continue; }
      if ((m = /^(>=|<=|!=|[{}();=+\-*/<>,%])/.exec(src.slice(i)))) { T.push({ t: m[0], v: m[0], line }); i += m[0].length; continue; }
      throw err(line, `Não entendi o sinal \`${ch}\``, 'Confira se não digitou sem querer.');
    }
    T.push({ t: 'eof', line }); return T;
  }

  // ---------- frases e blocos ----------
  function parse(T) {
    let p = 0;
    const skip = () => { while (T[p].t === 'nl' || T[p].t === ';') p++; };
    function block(top) {
      const out = [];
      for (;;) {
        skip();
        const k = T[p];
        if (k.t === 'eof') { if (!top) throw err(k.line, 'Faltou fechar uma chave `}`', 'Toda chave `{` que abre precisa de um `}` que fecha.'); return out; }
        if (k.t === '}') { if (top) throw err(k.line, 'Tem um `}` sobrando', 'Apague essa chave, ou confira se abriu com `{` antes.'); p++; return out; }
        const st = { line: k.line, toks: [], body: null, sen: null };
        while (!['nl', ';', '{', '}', 'eof'].includes(T[p].t)) st.toks.push(T[p++]);
        // vários estilos na mesma linha sem ";" (ex: tam 50 cen fnt grossa) viram linhas separadas
        if (T[p].t !== '{' && st.toks[0] && st.toks[0].t === 'w' && PROPS.includes(st.toks[0].v)) {
          let a = 0;
          for (let j = 1; j < st.toks.length; j++) {
            const t = st.toks[j];
            if (t.t === 'w' && PROPS.includes(t.v) && !(j === a + 1 && st.toks[a].v === 'anim')) { out.push({ line: st.line, toks: st.toks.slice(a, j), body: null, sen: null }); a = j; }
          }
          st.toks = st.toks.slice(a);
        }
        if (T[p].t === '{') {
          p++; st.body = block(false);
          let q = p; while (T[q].t === 'nl') q++;
          if (T[q].t === 'w' && T[q].v === 'sen') {
            p = q + 1; if (T[p].t === 'w' && T[p].v === 'se') { const sub = { line: T[p].line, toks: [], body: null, sen: null }; while (!['nl', ';', '{', '}', 'eof'].includes(T[p].t)) sub.toks.push(T[p++]); if (T[p].t !== '{') throw err(sub.line, 'Faltou a chave `{` do `se`'); p++; sub.body = block(false); st.sen = [sub]; let r = p; while (T[r].t === 'nl') r++; if (T[r].t === 'w' && T[r].v === 'sen') { p = r + 1; if (T[p].t !== '{') throw err(T[p].line, 'Faltou a chave `{` do `sen`'); p++; sub.sen = block(false); } }
            else { if (T[p].t !== '{') throw err(T[p].line, 'Faltou a chave `{` do `sen`', 'Exemplo: `sen { msg "Tente de novo" }`'); p++; st.sen = block(false); }
          }
        }
        if (st.toks.length || st.body) out.push(st);
      }
    }
    return block(true);
  }

  // ---------- transformar ----------
  function compile(src) {
    try { return { ok: true, html: build(parse(lex(src))) }; }
    catch (e) { if (e.zelt) return { ok: false, error: e.zelt }; throw e; }
  }

  function build(prog) {
    const vars = new Map(), ids = new Set(), pags = [], classes = new Set();
    let css = '', html = '', js = [], decls = [], binds = [], uid = 0, site = { nome: 'Meu site', icone: null, st: [] }, anims = new Set(), needMsg = false, needIr = false, inputs = [];
    const used = new Set(), grids = new Map(); let needDes = false, hasFull = false; const bigTam = [];
    // primeiro: acha todos os #nomes e variáveis
    (function scan(list) { for (const s of list) { for (let i = 1; i < s.toks.length; i++) if (s.toks[i].t === 'hash' && ELEM[s.toks[0].v] && !/^(ir)$/.test(s.toks[0].v)) { const n = s.toks[i].v; if (ids.has(n)) throw err(s.line, `Já existe um elemento com o nome \`#${n}\``, 'Cada nome com `#` só pode ser usado em um elemento.'); ids.add(n); if (s.toks[0].v === 'pag') pags.push(n); } if (s.body && ELEM[s.toks[0] && s.toks[0].v]) scan(s.body); } })(prog);

    const color = (t, L) => { if (!t) throw err(L, 'Faltou a cor', 'Exemplo: `cor azul`'); if (t.t === 'hash' && /^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(t.v)) return '#' + t.v; if (t.t === 'w' && CORES[t.v]) return CORES[t.v]; throw err(L, `Não conheço a cor \`${t.raw || t.v}\``, 'Cores: ' + Object.keys(CORES).join(', ') + ', ou um código tipo `#8b5cf6`.'); };
    const num = (t, L, w) => { if (!t || t.t !== 'num') throw err(L, `Faltou o número do \`${w}\``, `Exemplo: \`${w} 20\``); return t.v.endsWith('%') ? t.v : t.v + 'px'; };
    function style(st) { // uma linha de estilo → [[prop css, valor]]
      const [k, a, b] = st.toks, w = k.v, L = st.line;
      switch (w) {
        case 'cor': return [['color', color(a, L)]];
        case 'fdo': if (a && a.t === 'w' && a.v === 'img') { if (!b || b.t !== 'str') throw err(L, 'Faltou o link da imagem do fundo', 'Exemplo: `fdo img "https://..." escurecer`'); const dark = st.toks[3] && st.toks[3].v === 'escurecer'; return [['background', `${dark ? 'linear-gradient(rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.55)), ' : ''}url("${b.v.replace(/"/g, '%22')}") center / cover no-repeat`]]; }
          return [['background', color(a, L)]];
        case 'grad': return [['background', `linear-gradient(135deg, ${color(a, L)}, ${color(b, L)})`]];
        case 'tam': { const v = num(a, L, w), n = parseFloat(a.v); return !a.v.endsWith('%') && n >= 28 ? [['font-size', v], ['--tam', n]] : [['font-size', v]]; }
        case 'neg': return [['font-weight', 'bold']];
        case 'ita': return [['font-style', 'italic']];
        case 'cen': return [['text-align', 'center'], ['justify-content', 'center']];
        case 'subir': return [['transform', `translateY(-${num(a, L, w)})`]];
        case 'brd': return [['border-radius', num(a, L, w)]];
        case 'esp': return [['padding', num(a, L, w)]];
        case 'mrg': return [['margin', num(a, L, w)]];
        case 'lar': return [['width', num(a, L, w)]];
        case 'alt': if (a && a.t === 'w' && a.v === 'tela') return [['min-height', '100vh'], ['display', 'flex'], ['flex-direction', 'column'], ['justify-content', 'center'], ['align-items', 'flex-start'], ['--full', '1']]; return [['height', num(a, L, w)]];
        case 'esl': return [['letter-spacing', num(a, L, w)]];
        case 'mai': return [['text-transform', 'uppercase']];
        case 'trc': return [['--trc', a ? color(a, L) : 'currentColor']];
        case 'des': needDes = true; return [['--des', color(a, L)]];
        case 'flu': return [['position', 'fixed'], ['right', '20px'], ['bottom', '20px'], ['z-index', '50'], ['margin', '0']];
        case 'jun': return [['gap', '0']];
        case 'bor': return [['border', `${num(a, L, w)} solid ${b ? color(b, L) : 'currentColor'}`]];
        case 'opa': return [['opacity', a && a.t === 'num' ? String(parseFloat(a.v) / 100) : (() => { throw err(L, 'Faltou o número do `opa`', 'De 0 (some) a 100 (normal). Exemplo: `opa 50`'); })()]];
        case 'som': if (!a || !SOMBRAS[a.v]) throw err(L, 'Escolha uma sombra', 'Sombras: ' + Object.keys(SOMBRAS).join(', ')); return [['box-shadow', SOMBRAS[a.v]]];
        case 'fnt': if (!a || !FONTES[a.v]) throw err(L, 'Escolha uma fonte', 'Fontes: ' + Object.keys(FONTES).join(', ')); return [['font-family', FONTES[a.v]]];
        case 'anim': if (!a || !ANIMS[a.v]) throw err(L, 'Escolha uma animação', 'Animações: ' + Object.keys(ANIMS).join(', ')); anims.add(a.v); return [['animation', `${a.v} ${ANIMS[a.v][1]}`]];
      }
    }
    const cssOf = list => list.filter(([p]) => p !== '--full' && p !== '--tam').map(([p, v]) => `    ${p}: ${v};`).join('\n');
    function emit(sel, list) { // uma regra do CSS (e a linha embaixo do título, se tiver trc)
      if (!list.length) return ''; if (list.some(([p]) => p === '--full') && list.some(([p, v]) => p === 'text-align' && v === 'center')) list = [...list, ['align-items', 'center']];
      let o = `${sel} {\n${cssOf(list)}\n}\n`;
      for (const [p, v] of list) if (p === '--tam') bigTam.push(`    ${sel} {\n        font-size: clamp(${Math.round(v * 0.6)}px, ${+(v / 9).toFixed(2)}vw, ${v}px);\n    }`);
      if (list.some(([p, v]) => p === 'text-align' && v === 'center') && !sel.includes(':')) o += `${sel} .linha {\n    justify-content: center;\n}\n`;
      if (list.some(([p]) => p === '--trc')) { const cen = list.some(([p, v]) => p === 'text-align' && v === 'center'); o += `${sel}::after {\n    content: "";\n    display: block;\n    width: 64px;\n    height: 4px;\n    border-radius: 2px;\n    background: var(--trc);\n    margin: 14px ${cen ? 'auto' : '0'} 0;\n}\n`; }
      return o; }
    const desify = h => h.replace(/\*([^*]+)\*/g, '<span class="z-des">$1</span>');
    const icn = (n, L) => { if (!ICONS[n]) throw err(L, `Não conheço o ícone \`${n}\``, 'Ícones: ' + Object.keys(ICONS).join(', ')); return `<svg class="z-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`; };

    const jv = n => 'z_' + n;
    // conta / comparação → JavaScript
    function expr(toks, L, cond) {
      if (!toks.length) throw err(L, 'Faltou o valor', 'Exemplo: `pontos + 1`');
      return toks.map(t => {
        if (t.t === 'num') return t.v.replace('%', '');
        if (t.t === 'str') return JSON.stringify(t.v).replace(/\[([^\]]+)\]/g, (m, e) => '" + (' + expr(lex(e, L).filter(x => x.t !== 'eof' && x.t !== 'nl'), L) + ') + "');
        if (t.t === 'w') { if (t.v === 'e') return '&&'; if (t.v === 'ou') return '||'; if (!vars.has(t.v)) throw err(L, `Não achei a variável \`${t.raw}\``, `Crie ela antes com \`v ${t.raw} = 0\`.`); return jv(t.v); }
        if (t.t === '=') return cond ? '===' : '=';
        if (t.t === '!=') return '!==';
        if (['+', '-', '*', '/', '>', '<', '>=', '<=', '(', ')', '%'].includes(t.t)) return t.t;
        throw err(L, `Não entendi \`${t.v}\` aqui`, '');
      }).join(' ');
    }
    const textJs = (s, L) => JSON.stringify(s).replace(/\[([^\]]+)\]/g, (m, e) => '" + (' + expr(lex(e, L).filter(x => x.t !== 'eof' && x.t !== 'nl'), L) + ') + "');
    // ações (dentro do clicar)
    function change(el, toks, L, pad) { const a = toks[0];
      if (a.v === 'esconder') return `${pad}${el}.style.display = "none";\n`;
      if (a.v === 'mostrar') return `${pad}${el}.style.display = "";\n`;
      let o = ''; for (const [p, v] of style({ toks, line: L })) if (p !== 'animation') o += `${pad}${el}.style.setProperty("${p}", "${v}");\n`;
      if (a.v === 'anim') o += `${pad}${el}.style.animation = "none";\n${pad}void ${el}.offsetWidth;\n${pad}${el}.style.animation = "${toks[1].v} ${ANIMS[toks[1].v][1]}";\n`;
      return o; }
    function actions(list, d, self) {
      const pad = '    '.repeat(d); let o = '';
      for (const s of list) {
        const [k, ...r] = s.toks, L = s.line; if (!k) continue; const w = k.v;
        if (k.t === 'w' && w === 'msg') { needMsg = true; o += `${pad}zMsg(${expr(r, L)});\n`; continue; }
        if (k.t === 'w' && w === 'se') { if (!s.body) throw err(L, 'Faltou a chave `{` do `se`', 'Exemplo: `se pontos = 10 { msg "Ganhou!" }`'); o += `${pad}if (${expr(r, L, true)}) {\n${actions(s.body, d + 1, self)}${pad}}`; if (s.sen) o += ` else {\n${actions(s.sen, d + 1, self)}${pad}}`; o += '\n'; continue; }
        if (k.t === 'w' && w === 'rep') { if (!r[0] || r[0].t !== 'num' || !s.body) throw err(L, 'Use assim: `rep 5 { ... }`'); o += `${pad}for (let i = 0; i < ${r[0].v}; i++) {\n${actions(s.body, d + 1, self)}${pad}}\n`; continue; }
        if (k.t === 'w' && w === 'ir') { const a = r[0]; if (a && a.t === 'hash') { if (!ids.has(a.v)) throw err(L, `Não achei \`#${a.v}\``, 'Dê esse nome a uma página ou elemento.'); needIr = true; o += `${pad}zIr("${a.v}");\n`; } else if (a && a.t === 'str') o += `${pad}window.open(${JSON.stringify(a.v)}, "_blank");\n`; else throw err(L, 'Para onde?', 'Exemplo: `ir #fotos` ou `ir "https://..."`'); continue; }
        if (k.t === 'w' && (PROPS.includes(w) || w === 'esconder' || w === 'mostrar')) { if (!self) throw err(L, `Aqui não dá pra usar \`${w}\` sozinho`, `Diga em quem: \`#nome ${w} ...\``); o += change('eu', s.toks, L, pad); continue; }
        if (k.t === 'hash') { if (!ids.has(k.v)) throw err(L, `Não achei nenhum elemento com o nome \`#${k.v}\``, `Dê esse nome lá no elemento. Exemplo: \`txt "Oi" #${k.v}\``); const el = `document.getElementById("${k.v}")`, a = r[0];
          if (a && (a.v === 'esconder' || a.v === 'mostrar' || PROPS.includes(a.v))) o += change(el, r, L, pad);
          else throw err(L, `O que fazer com \`#${k.v}\`?`, `Exemplos: \`#${k.v} esconder\`, \`#${k.v} mostrar\`, \`#${k.v} cor azul\``);
          continue; }
        if (k.t === 'w' && vars.has(w)) { const op = r[0]; if (vars.get(w) === 'c') throw err(L, `\`${k.raw}\` foi criada com \`c\` e não pode mudar`, `Se ela precisa mudar, crie com \`v ${k.raw} = ...\``);
          if (!op || !['+', '-', '*', '/', '='].includes(op.t)) throw err(L, `O que fazer com \`${k.raw}\`?`, `Exemplos: \`${k.raw} + 1\`, \`${k.raw} - 1\`, \`${k.raw} = 0\``);
          o += `${pad}${jv(w)} ${op.t === '=' ? '=' : op.t + '='} ${expr(r.slice(1), L)};\n`; continue; }
        if (k.t === 'w' && ELEM[w]) throw err(L, `Não dá pra criar um \`${w}\` dentro do \`clicar\``, 'Crie ele fora, dê um nome com `#`, e use `esconder` e `mostrar`.');
        if (k.t === 'w' && w === 'v') throw err(L, 'Crie a variável fora do `clicar`', `Aqui dentro só muda o valor: \`${r[0] ? r[0].raw : 'pontos'} = ...\``);
        const g = k.t === 'w' && guess(w);
        throw err(L, `Não conheço \`${k.raw || k.v}\``, g ? `Será que você quis escrever \`${g}\`?` : 'Dentro do `clicar` pode usar: `msg`, `se`, `rep`, `ir`, `#nome esconder` e mudar variáveis (`pontos + 1`).');
      }
      return o;
    }
    // variável: v / c (com perg ou cmp)
    function variable(s, depth) {
      const [k, n, eq, ...r] = s.toks, L = s.line;
      if (!n || n.t !== 'w') throw err(L, 'Faltou o nome da variável', 'Exemplo: `v pontos = 0`');
      if ((ALL.includes(n.v) && !['nome', 'icone', 'dica', 'tipo'].includes(n.v)) || ELEM[n.v]) throw err(L, `\`${n.raw}\` é uma palavra da Zelt`, 'Escolha outro nome, tipo `pontos` ou `nome`.');
      if (vars.has(n.v)) throw err(L, `A variável \`${n.raw}\` já existe`, 'Para mudar o valor, use dentro de um `clicar`: `' + n.raw + ' = ...`');
      if (!eq || eq.t !== '=') throw err(L, 'Faltou o `=`', `Exemplo: \`v ${n.raw} = 0\``);
      vars.set(n.v, k.v);
      const decl = k.v === 'c' ? 'const' : 'let';
      if (r[0] && r[0].v === 'perg') { const q = r[1] && r[1].t === 'str' ? r[1].v : 'Digite:'; decls.push(`${decl} ${jv(n.v)} = zPerg(${JSON.stringify(q)});`); return ''; }
      if (r[0] && r[0].v === 'cmp') {
        if (k.v === 'c') throw err(L, 'Campo usa `v`', 'O valor do campo muda quando a pessoa digita.');
        let dica = '', tipo = 'text'; const st = [];
        for (const b of s.body || []) { const w = b.toks[0] && b.toks[0].v; if (w === 'dica') dica = b.toks[1] ? b.toks[1].v : ''; else if (w === 'tipo') { if (!b.toks[1] || !TIPOS[b.toks[1].v]) throw err(b.line, 'Tipo de campo', 'Tipos: ' + Object.keys(TIPOS).join(', ')); tipo = TIPOS[b.toks[1].v]; } else if (PROPS.includes(w)) st.push(...style(b)); else throw err(b.line, `No campo pode usar: \`dica\`, \`tipo\` e estilos`, ''); }
        const id = 'z' + (++uid); css += emit('#' + id, st);
        decls.push(`let ${jv(n.v)} = ${tipo === 'number' ? '0' : '""'};`);
        inputs.push(`document.getElementById("${id}").addEventListener("input", (e) => { ${jv(n.v)} = ${tipo === 'number' ? 'Number(e.target.value)' : 'e.target.value'}; zRender(); });`);
        return `${'  '.repeat(depth)}<input id="${id}" type="${tipo}"${dica ? ` placeholder="${esc(dica)}"` : ''}>\n`;
      }
      decls.push(`${decl} ${jv(n.v)} = ${expr(r, L)};`); return '';
    }
    // elemento
    function element(s, depth, parent) {
      const [k, ...r] = s.toks, w = k.v, L = s.line, tag = ELEM[w], pad = '  '.repeat(depth);
      if (w === 'item' && parent !== 'lst') throw err(L, '`item` vai dentro de uma `lst`', 'Exemplo: `lst { item "Arroz" }`');
      let text = null, id = null, cols = 0, ico = null, rol = null, amp = false, auto = false; const cls = [], st = [], hov = []; let click = '', href = null; used.add(w);
      if (w === 'lin') cls.push('linha'); if (w === 'pag') cls.push('pag');
      const ZC = { top: 'z-top', men: 'z-men', car: 'z-car', gra: 'z-gra', rod: 'z-rod', etq: 'z-etq', vid: 'z-vid' }; if (ZC[w]) cls.push(ZC[w]);
      for (const t of r) { if (t.t === 'str' && text === null) text = t.v; else if (t.t === 'hash') id = t.v; else if (t.t === 'num' && w === 'gra' && !cols) cols = Math.max(1, Math.min(6, parseInt(t.v))); else if (t.t === 'cls') { if (!classes.has(t.v)) throw err(L, `Não achei o estilo \`.${t.v}\``, `Crie ele antes: \`.${t.v} { cor azul }\``); cls.push(t.v); } else throw err(L, `Tem coisa demais na linha do \`${w}\``, `Os estilos vão dentro das chaves: \`${w} "texto" { cor azul }\``); }
      if (w === 'pag' && !id) throw err(L, 'A página precisa de um nome', 'Exemplo: `pag #inicio { ... }`');
      if (w === 'img' && text === null) throw err(L, 'Faltou o link da imagem', 'Exemplo: `img "https://..."`');
      if (w === 'vid' && text === null) throw err(L, 'Faltou o link do vídeo', 'Exemplo: `vid "https://youtube.com/watch?v=..."`');
      if (w === 'gra') { if (!cols) throw err(L, 'Quantas colunas?', 'Exemplo: `gra 3 { ... }`'); cls.push('z-gra-' + cols); grids.set(cols, true); }
      let inner = '';
      for (const b of s.body || []) {
        const bk = b.toks[0]; if (!bk) continue; const bw = bk.v;
        if (bk.t === 'w' && PROPS.includes(bw)) { st.push(...style(b)); continue; }
        if (bw === 'ico') { const a = b.toks[1]; if (!a) throw err(b.line, 'Qual ícone?', 'Exemplo: `ico whatsapp`'); ico = icn(a.v, b.line); cls.push('z-ci'); continue; }
        if (bw === 'rol') { const a = b.toks[1], n = a ? a.v : 'surgir'; if (!ANIMS[n]) throw err(b.line, 'Escolha uma animação', 'Animações: ' + Object.keys(ANIMS).join(', ')); rol = n; anims.add(n); continue; }
        if (bw === 'amp') { if (w !== 'img') throw err(b.line, '`amp` é só para imagens', 'Exemplo: `img "foto.jpg" { amp }`'); amp = true; continue; }
        if (bw === 'auto') { if (w !== 'car') throw err(b.line, '`auto` é só para o carrossel', 'Exemplo: `car { auto ... }`'); auto = true; continue; }
        if (bw === 'wpp') { const [, a, m] = b.toks; if (!a || (a.t !== 'str' && a.t !== 'num')) throw err(b.line, 'Faltou o número do WhatsApp', 'Exemplo: `wpp "11999999999" "Oi!"`'); let n = String(a.v).replace(/\D/g, ''); if (n.length <= 11) n = '55' + n; click += `    window.open("https://wa.me/${n}" + ${m && m.t === 'str' ? `"?text=" + encodeURIComponent(${textJs(m.v, b.line)})` : '""'}, "_blank");\n`; continue; }
        if (bw === 'clicar') { if (!b.body) throw err(b.line, 'Faltou a chave `{` do `clicar`', 'Exemplo: `clicar { msg "Oi" }`'); click += actions(b.body, 1, true); continue; }
        if (bw === 'passar') { if (!b.body) throw err(b.line, 'Faltou a chave `{` do `passar`', 'Exemplo: `passar { fdo rosa }`'); for (const x of b.body) hov.push(...style(x)); continue; }
        if (bw === 'ir' && (w === 'lnk' || w === 'bot')) { const a = b.toks[1]; if (a && a.t === 'str') { if (w === 'lnk') href = a.v; else click += `    window.open(${JSON.stringify(a.v)}, "_blank");\n`; } else if (a && a.t === 'hash') { if (!ids.has(a.v)) throw err(b.line, `Não achei \`#${a.v}\``); needIr = true; click += `    zIr("${a.v}");\n`; } else throw err(b.line, 'Para onde?', 'Exemplo: `ir #fotos`'); continue; }
        if (bk.t === 'w' && (bw === 'v' || bw === 'c')) { if (!KIDS.has(w)) throw err(b.line, `Não dá pra criar variável dentro de \`${w}\``); inner += variable(b, depth + 1); continue; }
        if (bk.t === 'w' && ELEM[bw]) { if (!KIDS.has(w)) throw err(b.line, `Não dá pra colocar um \`${bw}\` dentro de \`${w}\``, 'Coisas dentro de outras só em `cx`, `lin`, `lst`, `gra`, `car`, `top`, `men`, `rod` e `pag`.'); if (bw === 'pag') throw err(b.line, 'Uma `pag` não vai dentro de outra coisa'); inner += element(b, depth + 1, w); continue; }
        if (bk.t === 'w' && (PROPS.includes(bw) || ['se', 'msg'].includes(bw))) throw err(b.line, `\`${bw}\` vai dentro de um \`clicar { }\``);
        const g = bk.t === 'w' && guess(bw);
        throw err(b.line, `Não conheço \`${bk.raw || bk.v}\``, g ? `Será que você quis escrever \`${g}\`?` : '');
      }
      const dyn = text !== null && /\[[^\]]+\]/.test(text), star = text !== null && /\*[^*]+\*/.test(text);
      if (star) needDes = true;
      if (st.some(([p]) => p === '--full')) { cls.push('z-full'); hasFull = true; }
      if (rol) { cls.push('z-rol'); }
      if (amp) cls.push('z-amp');
      if (!id && (st.length || hov.length || click || dyn || w === 'car')) id = 'z' + (++uid);
      css += emit('#' + id, st) + emit(`#${id}:hover`, hov);
      if (click) js.push(`document.getElementById("${id}").addEventListener("click", (e) => {\n${w === 'lnk' && !href ? '    e.preventDefault();\n' : ''}${/\beu\b/.test(click) ? '    const eu = e.currentTarget;\n' : ''}${click}    zRender();\n});`);
      if (w === 'car') js.push(`zCar(document.getElementById("${id}"), ${auto});`);
      const tid = ico && dyn ? id + 't' : id;
      if (dyn) binds.push(`    document.getElementById("${tid}").${star ? 'innerHTML = zDes(' + textJs(text, L) + ')' : 'textContent = ' + textJs(text, L)};`);
      const at = (id ? ` id="${id}"` : '') + (cls.length ? ` class="${cls.join(' ')}"` : '') + (rol ? ` data-rol="${rol}"` : '') + (w === 'pag' && pags[0] !== id ? ' hidden' : '');
      if (w === 'img') return `${pad}<img${at} src="${esc(text)}" alt="">\n`;
      if (w === 'vid') { const yt = (text.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{6,})/) || [])[1]; if (yt) return `${pad}<div${at.replace('class="', 'class="z-yt ')} data-yt="${esc(yt)}"></div>\n`; return `${pad}<iframe${at} src="${esc(text)}" title="Vídeo" allowfullscreen></iframe>\n`; }
      let body = dyn ? '' : desify(esc(text || ''));
      if (ico) body = ico + (dyn ? `<span id="${tid}"></span>` : body);
      const open = w === 'lnk' ? `<a${at} href="${esc(href || '#')}"${href ? ' target="_blank"' : ''}>` : `<${tag}${at}>`;
      const ham = w === 'men' ? `${pad}<button class="z-ham" type="button" aria-label="Menu">${icn('menu')}</button>\n` : '';
      return ham + (inner ? `${pad}${open}${body}\n${inner}${pad}</${tag}>\n` : `${pad}${open}${body}</${tag}>\n`);
    }

    // ---------- arquivo ----------
    prog.forEach((s, i) => { const k = s.toks[0]; if (k && k.t === 'cls') classes.add(k.v); });
    for (const [i, s] of prog.entries()) {
      const k = s.toks[0]; if (!k) throw err(s.line, 'Chave `{` sem nada antes', 'Antes da chave vem o elemento. Exemplo: `cx { ... }`');
      if (k.t === 'w' && k.v === 'site') { if (i !== 0) throw err(s.line, 'O `site` fica no começo do arquivo', 'Coloque o bloco `site { }` na primeira linha.');
        for (const b of s.body || []) { const w = b.toks[0] && b.toks[0].v; if (w === 'nome') site.nome = b.toks[1] ? b.toks[1].v : site.nome; else if (w === 'icone') site.icone = b.toks[1] ? b.toks[1].v : null; else if (PROPS.includes(w)) site.st.push(...style(b)); else throw err(b.line, `No \`site\` pode usar: \`nome\`, \`icone\` e estilos (\`fdo\`, \`cor\`, \`fnt\`...)`, ''); }
        continue; }
      if (k.t === 'cls') { const st = [], hov = []; for (const b of s.body || []) { const w = b.toks[0] && b.toks[0].v; if (w === 'passar') { for (const x of b.body || []) hov.push(...style(x)); } else if (PROPS.includes(w)) st.push(...style(b)); else throw err(b.line, `Num estilo \`.${k.v}\` só vão estilos`, 'Exemplo: `.roxo { fdo roxo; brd 10 }`'); }
        css = emit('.' + k.v, st) + emit(`.${k.v}:hover`, hov) + css; continue; }
      if (k.t === 'w' && (k.v === 'v' || k.v === 'c')) { html += variable(s, 1); continue; }
      if (k.t === 'w' && ELEM[k.v]) { html += element(s, 1, null); continue; }
      if (k.t === 'w' && ['clicar', 'passar'].includes(k.v)) throw err(s.line, `\`${k.v}\` vai dentro de um elemento`, `Exemplo: \`bot "Oi" { ${k.v} { ... } }\``);
      if (k.t === 'w' && ['msg', 'se'].includes(k.v)) throw err(s.line, `\`${k.v}\` vai dentro de um \`clicar { }\``, `Exemplo: \`bot "Oi" { clicar { ${k.v === 'msg' ? 'msg "Olá"' : 'se pontos = 10 { msg "Oba" }'} } }\``);
      if (k.t === 'w' && PROPS.includes(k.v)) throw err(s.line, `\`${k.v}\` vai dentro das chaves de um elemento`, `Exemplo: \`tit "Oi" { ${k.v} ... }\`, ou no \`site { }\` para valer pra página toda.`);
      const g = k.t === 'w' && guess(k.v);
      throw err(s.line, `Não conheço \`${k.raw || k.v}\``, g ? `Será que você quis escrever \`${g}\`?` : 'Comece a linha com um elemento (`tit`, `txt`, `bot`...), `v`, `c` ou um estilo `.nome`.');
    }

    // ---------- página final ----------
    const siteMode = used.has('top') || used.has('rod') || hasFull;
    let base = `*, *::before, *::after {\n    box-sizing: border-box;\n}\nhtml {\n    min-height: 100%;\n}\nbody {\n    margin: 0;\n    padding: ${siteMode ? '0' : '20px'};\n    font-family: system-ui, sans-serif;\n${cssOf(site.st)}\n}\nbutton {\n    font: inherit;\n    padding: 10px 18px;\n    border: 0;\n    border-radius: 8px;\n    cursor: pointer;\n    transition: 0.2s;\n}\ninput {\n    font: inherit;\n    padding: 10px 12px;\n    border-radius: 8px;\n    border: 1px solid #ccc;\n    margin: 4px 0;\n    max-width: 100%;\n}\nimg {\n    max-width: 100%;\n}\n.linha {\n    display: flex;\n    gap: 10px;\n    flex-wrap: wrap;\n    align-items: center;\n}\n`;
    if (site.st.some(([p]) => p === 'text-align')) base += `div {\n    margin-left: auto;\n    margin-right: auto;\n}\n.linha {\n    justify-content: center;\n}\n`;
    const largura = 'max(20px, calc((100% - 1100px) / 2))';
    if (siteMode) base += `body > :not(header):not(footer):not(.z-full):not(.pag):not(script):not(.z-luz):not(.zelt-msg), .pag > :not(.z-full) {\n    margin-left: ${largura};\n    margin-right: ${largura};\n    max-width: calc(100% - 2 * ${largura});\n}\n.z-full {\n    padding: 40px ${largura};\n}\nhtml {\n    scroll-behavior: smooth;\n}\n`;
    if (used.has('top')) base += `[id] {\n    scroll-margin-top: 80px;\n}\n.z-top {\n    position: sticky;\n    top: 0;\n    z-index: 40;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    flex-wrap: wrap;\n    gap: 12px;\n    padding: 12px ${largura};\n    background: ${site.st.some(([p]) => p === 'background') ? 'inherit' : '#ffffff'};\n    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.12);\n}\n.z-top h1, .z-top h2, .z-top p {\n    margin: 0;\n}\n`;
    if (used.has('men')) base += `.z-men {\n    display: flex;\n    gap: 22px;\n    align-items: center;\n    flex-wrap: wrap;\n}\n.z-men a {\n    color: inherit;\n    text-decoration: none;\n    font-weight: 600;\n}\n.z-ham {\n    display: none;\n    background: none;\n    color: inherit;\n    padding: 6px;\n    font-size: 26px;\n}\n@media (max-width: 700px) {\n    .z-ham {\n        display: block;\n    }\n    .z-men {\n        display: none;\n        width: 100%;\n        flex-direction: column;\n        align-items: flex-start;\n        padding: 8px 0;\n    }\n    .z-men.aberto {\n        display: flex;\n    }\n}\n`;
    if (used.has('car')) base += `.z-car {\n    position: relative;\n    display: flex;\n    gap: 16px;\n    overflow-x: auto;\n    scroll-snap-type: x mandatory;\n    scrollbar-width: none;\n    padding: 4px 0;\n}\n.z-car::-webkit-scrollbar {\n    display: none;\n}\n.z-car > * {\n    flex: 0 0 85%;\n    scroll-snap-align: center;\n    margin: 0;\n}\n@media (min-width: 700px) {\n    .z-car > * {\n        flex-basis: 45%;\n    }\n}\n.z-car img, .z-gra > img {\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    display: block;\n}\n.z-dots {\n    display: flex;\n    justify-content: center;\n    gap: 8px;\n    margin: 14px auto;\n}\n.z-dots button {\n    width: 10px;\n    height: 10px;\n    padding: 0;\n    border-radius: 99px;\n    background: currentColor;\n    opacity: 0.3;\n}\n.z-dots button.ativo {\n    width: 28px;\n    opacity: 1;\n}\n`;
    if (grids.size) { base += `.z-gra {\n    display: grid;\n    gap: 20px;\n}\n.z-gra > img {\n    width: 100%;\n    object-fit: cover;\n    display: block;\n}\n`; [...grids.keys()].sort().forEach(n => { base += `.z-gra-${n} {\n    grid-template-columns: repeat(${n}, minmax(0, 1fr));\n}\n`; }); base += `@media (max-width: 700px) {\n${[...grids.keys()].filter(n => n > 1).map(n => `    .z-gra-${n} {\n        grid-template-columns: repeat(${n >= 4 ? 2 : 1}, minmax(0, 1fr));\n    }`).join('\n')}\n}\n`; }
    if (used.has('rod')) base += `.z-rod {\n    padding: 32px ${largura};\n    margin-top: 40px;\n}\n.z-rod a {\n    display: block;\n    margin: 8px 0;\n}\n`;
    if (used.has('etq')) base += `.z-etq {\n    display: inline-block;\n    font-size: 13px;\n    font-weight: 700;\n    text-transform: uppercase;\n    letter-spacing: 2px;\n    padding: 6px 14px;\n    border-radius: 99px;\n    background: rgba(127, 127, 127, 0.2);\n    margin-bottom: 12px;\n}\n`;
    if (used.has('vid')) base += `.z-vid {\n    width: 100%;\n    aspect-ratio: 16 / 9;\n    border: 0;\n    border-radius: 14px;\n    display: block;\n    overflow: hidden;\n    background: #000;\n}\n.z-vid iframe {\n    width: 100%;\n    height: 100%;\n    border: 0;\n    display: block;\n}\n.z-play {\n    position: relative;\n    display: block;\n    width: 100%;\n    height: 100%;\n    background: center / cover no-repeat;\n}\n.z-play::after {\n    content: "";\n    position: absolute;\n    left: 50%;\n    top: 50%;\n    width: 72px;\n    height: 50px;\n    transform: translate(-50%, -50%);\n    border-radius: 14px;\n    background: #ff0000 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M8 5v14l11-7z' fill='white'/%3E%3C/svg%3E") center / 30px no-repeat;\n}\n`;
    if (needDes) base += `.z-des {\n    color: var(--des, #facc15);\n}\n`;
    if (/z-ico/.test(html)) base += `.z-ico {\n    width: 1.2em;\n    height: 1.2em;\n    flex: none;\n}\n.z-ci {\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    gap: 0.45em;\n}\np.z-ci, h1.z-ci, h2.z-ci {\n    display: flex;\n    justify-content: flex-start;\n}\n`;
    if (/z-amp/.test(html)) base += `.z-amp {\n    cursor: zoom-in;\n}\n.z-luz {\n    position: fixed;\n    inset: 0;\n    z-index: 100;\n    background: rgba(0, 0, 0, 0.9);\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    padding: 20px;\n    cursor: zoom-out;\n}\n.z-luz img {\n    max-width: 100%;\n    max-height: 100%;\n    border-radius: 10px;\n}\n`;
    if (/z-rol/.test(html)) base += `.z-rol {\n    opacity: 0;\n}\n`;
    if (siteMode && bigTam.length) css += `@media (max-width: 700px) {\n${bigTam.join('\n')}\n}\n`;
    if (needMsg) base += `.zelt-msg {\n    position: fixed;\n    left: 50%;\n    top: 20px;\n    transform: translateX(-50%);\n    width: max-content;\n    max-width: 86vw;\n    max-width: 90%;\n    text-align: center;\n    animation: zelt-msg 0.25s ease-out;\n    background: #111827;\n    color: white;\n    padding: 14px 22px;\n    border-radius: 14px;\n    box-shadow: 0 10px 30px rgba(0,0,0,0.3);\n    z-index: 99;\n}\n@keyframes zelt-msg {\n    from { opacity: 0; transform: translate(-50%, -8px); }\n}\n`;
    anims.forEach(a => { base += `@keyframes ${a} {\n    ${ANIMS[a][0]}\n}\n`; });
    const helpers = [];
    helpers.push(`function zPerg(q) {\n    const r = prompt(q) ?? "";\n    return r.trim() !== "" && !isNaN(r) ? Number(r) : r;\n}`);
    if (needMsg) helpers.push(`var zUltimo = null;\ndocument.addEventListener("click", (e) => { zUltimo = e.target; }, true);\nfunction zMsg(t) {\n    const d = document.createElement("div");\n    d.className = "zelt-msg";\n    d.textContent = t;\n    document.body.appendChild(d);\n    // aparece logo embaixo do que foi clicado (ou em cima, se não couber)\n    if (zUltimo && zUltimo.getBoundingClientRect) {\n        const r = zUltimo.getBoundingClientRect(), h = d.offsetHeight, w = d.offsetWidth;\n        let y = r.bottom + 10;\n        if (y + h > innerHeight - 8 && r.top - h - 10 > 8) y = r.top - h - 10;\n        const x = Math.min(Math.max(r.left + r.width / 2, w / 2 + 8), innerWidth - w / 2 - 8);\n        d.style.top = y + "px";\n        d.style.left = x + "px";\n    }\n    setTimeout(() => d.remove(), 2200);\n}`);
    if (needIr) helpers.push(`function zIr(n) {\n    const el = document.getElementById(n);\n    if (el.classList.contains("pag")) {\n        document.querySelectorAll(".pag").forEach(p => p.hidden = p !== el);\n        scrollTo(0, 0);\n    } else el.scrollIntoView({ behavior: "smooth" });\n}`);
    if (needDes) helpers.push(`function zDes(t) {\n    return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\\*([^*]+)\\*/g, '<span class="z-des">$1</span>');\n}`);
    if (used.has('car')) helpers.push(`function zCar(el, auto) {\n    const kids = [...el.children];\n    const dots = document.createElement("div");\n    dots.className = "z-dots";\n    let atual = 0;\n    const ir = (i) => {\n        atual = (i + kids.length) % kids.length;\n        const k = kids[atual];\n        el.scrollTo({ left: k.offsetLeft - (el.clientWidth - k.clientWidth) / 2, behavior: "smooth" });\n    };\n    kids.forEach((k, i) => {\n        const b = document.createElement("button");\n        b.type = "button";\n        b.setAttribute("aria-label", "Ir para " + (i + 1));\n        b.onclick = () => ir(i);\n        dots.appendChild(b);\n    });\n    el.after(dots);\n    const marcar = () => {\n        let m = 0, d = Infinity;\n        kids.forEach((k, i) => {\n            const x = Math.abs(k.offsetLeft + k.clientWidth / 2 - el.scrollLeft - el.clientWidth / 2);\n            if (x < d) { d = x; m = i; }\n        });\n        atual = m;\n        [...dots.children].forEach((b, i) => b.classList.toggle("ativo", i === m));\n    };\n    el.addEventListener("scroll", marcar);\n    marcar();\n    if (auto) {\n        let parado = false;\n        el.addEventListener("pointerdown", () => parado = true);\n        setInterval(() => { if (!parado) ir(atual + 1); }, 4000);\n    }\n}`);
    if (/z-yt/.test(html)) js.push(`document.querySelectorAll(".z-yt").forEach((v) => {\n    const id = v.dataset.yt;\n    if (self.origin === "null") {\n        v.innerHTML = '<a class="z-play" target="_blank" aria-label="Ver o vídeo"></a>';\n        v.firstChild.href = "https://www.youtube.com/watch?v=" + id;\n        v.firstChild.style.backgroundImage = "url(https://i.ytimg.com/vi/" + id + "/hqdefault.jpg)";\n    } else v.innerHTML = '<iframe src="https://www.youtube.com/embed/' + id + '" title="Vídeo" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';\n});`);
    if (used.has('men')) js.push(`document.querySelectorAll(".z-ham").forEach((b) => {\n    const menu = b.nextElementSibling;\n    b.addEventListener("click", () => menu.classList.toggle("aberto"));\n    menu.addEventListener("click", (e) => { if (e.target.closest("a, button")) menu.classList.remove("aberto"); });\n});`);
    if (/z-amp/.test(html)) js.push(`document.querySelectorAll(".z-amp").forEach((img) => img.addEventListener("click", () => {\n    const luz = document.createElement("div");\n    luz.className = "z-luz";\n    luz.innerHTML = '<img alt="">';\n    luz.firstChild.src = img.src;\n    luz.onclick = () => luz.remove();\n    document.body.appendChild(luz);\n}));`);
    if (/z-rol/.test(html)) js.push(`const zVer = new IntersectionObserver((lista) => lista.forEach((x) => {\n    if (!x.isIntersecting) return;\n    const el = x.target, a = el.dataset.rol;\n    el.style.opacity = "1";\n    el.style.animation = a + " " + ({ ${[...anims].map(a => `${a}: "${ANIMS[a][1]}"`).join(', ')} })[a];\n    zVer.unobserve(el);\n}), { threshold: 0.15 });\ndocument.querySelectorAll(".z-rol").forEach((el) => zVer.observe(el));`);
    const script = [...helpers, ...decls, `function zRender() {\n${binds.join('\n')}\n}`, ...inputs, ...js, 'zRender();'].join('\n');
    const icon = site.icone ? `\n  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>${esc(site.icone)}</text></svg>">` : '';
    return `<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${esc(site.nome)}</title>${icon}\n  <style>\n${(base + css).trim()}\n  </style>\n</head>\n<body>\n${html}  <script>\n${script}\n  </script>\n</body>\n</html>\n`;
  }

  // cores para mostrar o código
  function hl(code) {
    let depth = 0;
    return code.replace(/(\/\/[^\n]*)|("[^"\n]*"?)|(#[\wÀ-ÿ-]+)|(\.[A-Za-zÀ-ÿ_][\wÀ-ÿ-]*)|(\d+%?)|([A-Za-zÀ-ÿ_][\wÀ-ÿ]*)|([&<>])|([{}])/g, (m, com, str, hash, cls, n, w, h, br) => {
      if (br) { if (br === '{') return `<span class="k-b${depth++ % 3}">{</span>`; depth = Math.max(0, depth - 1); return `<span class="k-b${depth % 3}">}</span>`; }
      if (com) return `<span class="k-com">${esc(com)}</span>`;
      if (str) return `<span class="k-str">${esc(str)}</span>`;
      if (hash) return `<span class="k-id">${esc(hash)}</span>`;
      if (cls) return `<span class="k-cls">${esc(cls)}</span>`;
      if (n) return `<span class="k-num">${n}</span>`;
      if (h) return esc(h);
      const l = w.toLowerCase();
      if (ELEM[l]) return `<span class="k-tag">${w}</span>`;
      if (PROPS.includes(l) || ['dica', 'tipo', 'nome', 'icone'].includes(l)) return `<span class="k-at">${w}</span>`;
      if (KW.includes(l)) return `<span class="k-kw">${w}</span>`;
      if (CORES[l] || FONTES[l] || SOMBRAS[l] || ANIMS[l] || TIPOS[l] || ICONS[l] || ['esconder', 'mostrar', 'escurecer', 'tela'].includes(l)) return `<span class="k-lit">${w}</span>`;
      return w;
    });
  }

  const Z = { compile, hl, ELEM, PROPS, KW, ICONS: Object.keys(ICONS) };
  if (typeof module !== 'undefined') module.exports = Z; else window.Zelt = Z;
})();
