// Zelt nova (teste) — transforma código .zelt em uma página HTML
(function () {
  const ELEM = { tit: 'h1', sub: 'h2', txt: 'p', bot: 'button', img: 'img', lnk: 'a', cx: 'div', lin: 'div', lst: 'ul', item: 'li', pag: 'section' };
  const KIDS = new Set(['cx', 'lin', 'lst', 'pag']);
  const PROPS = ['cor', 'fdo', 'grad', 'tam', 'neg', 'ita', 'cen', 'brd', 'esp', 'mrg', 'lar', 'alt', 'bor', 'som', 'fnt', 'opa', 'subir', 'anim'];
  const KW = ['site', 'nome', 'icone', 'v', 'c', 'se', 'sen', 'clicar', 'passar', 'msg', 'ir', 'esconder', 'mostrar', 'perg', 'cmp', 'dica', 'tipo', 'rep', 'e', 'ou'];
  const CORES = { branco: '#ffffff', preto: '#000000', cinza: '#9ca3af', vermelho: '#ef4444', verde: '#22c55e', azul: '#3b82f6', amarelo: '#facc15', laranja: '#f97316', roxo: '#8b5cf6', rosa: '#ec4899', marrom: '#92400e', ciano: '#06b6d4', dourado: '#d4a017', escuro: '#111827', claro: '#f3f4f6', transparente: 'transparent' };
  const FONTES = { moderna: 'system-ui, sans-serif', classica: 'Georgia, serif', mono: 'monospace', divertida: '"Comic Sans MS", "Comic Neue", cursive', grossa: 'Impact, sans-serif' };
  const SOMBRAS = { leve: '0 2px 8px rgba(0,0,0,0.15)', forte: '0 10px 30px rgba(0,0,0,0.35)', brilho: '0 0 20px rgba(255,255,255,0.7)', neon: '0 0 18px currentColor' };
  const ANIMS = { pular: ['0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}', '0.8s infinite'], girar: ['to{transform:rotate(360deg)}', '2s linear infinite'], tremer: ['0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}', '0.4s'], pulsar: ['0%,100%{transform:scale(1)}50%{transform:scale(1.08)}', '1s infinite'], surgir: ['from{opacity:0}to{opacity:1}', '0.8s'], deslizar: ['from{transform:translateX(-40px);opacity:0}to{transform:none;opacity:1}', '0.6s'], piscar: ['50%{opacity:0.2}', '1s infinite'] };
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
    // primeiro: acha todos os #nomes e variáveis
    (function scan(list) { for (const s of list) { for (let i = 1; i < s.toks.length; i++) if (s.toks[i].t === 'hash' && ELEM[s.toks[0].v] && !/^(ir)$/.test(s.toks[0].v)) { const n = s.toks[i].v; if (ids.has(n)) throw err(s.line, `Já existe um elemento com o nome \`#${n}\``, 'Cada nome com `#` só pode ser usado em um elemento.'); ids.add(n); if (s.toks[0].v === 'pag') pags.push(n); } if (s.body && ELEM[s.toks[0] && s.toks[0].v]) scan(s.body); } })(prog);

    const color = (t, L) => { if (!t) throw err(L, 'Faltou a cor', 'Exemplo: `cor azul`'); if (t.t === 'hash' && /^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(t.v)) return '#' + t.v; if (t.t === 'w' && CORES[t.v]) return CORES[t.v]; throw err(L, `Não conheço a cor \`${t.raw || t.v}\``, 'Cores: ' + Object.keys(CORES).join(', ') + ', ou um código tipo `#8b5cf6`.'); };
    const num = (t, L, w) => { if (!t || t.t !== 'num') throw err(L, `Faltou o número do \`${w}\``, `Exemplo: \`${w} 20\``); return t.v.endsWith('%') ? t.v : t.v + 'px'; };
    function style(st) { // uma linha de estilo → [[prop css, valor]]
      const [k, a, b] = st.toks, w = k.v, L = st.line;
      switch (w) {
        case 'cor': return [['color', color(a, L)]];
        case 'fdo': return [['background', color(a, L)]];
        case 'grad': return [['background', `linear-gradient(135deg, ${color(a, L)}, ${color(b, L)})`]];
        case 'tam': return [['font-size', num(a, L, w)]];
        case 'neg': return [['font-weight', 'bold']];
        case 'ita': return [['font-style', 'italic']];
        case 'cen': return [['text-align', 'center'], ['justify-content', 'center']];
        case 'subir': return [['transform', `translateY(-${num(a, L, w)})`]];
        case 'brd': return [['border-radius', num(a, L, w)]];
        case 'esp': return [['padding', num(a, L, w)]];
        case 'mrg': return [['margin', num(a, L, w)]];
        case 'lar': return [['width', num(a, L, w)]];
        case 'alt': return [['height', num(a, L, w)]];
        case 'bor': return [['border', `${num(a, L, w)} solid ${b ? color(b, L) : 'currentColor'}`]];
        case 'opa': return [['opacity', a && a.t === 'num' ? String(parseFloat(a.v) / 100) : (() => { throw err(L, 'Faltou o número do `opa`', 'De 0 (some) a 100 (normal). Exemplo: `opa 50`'); })()]];
        case 'som': if (!a || !SOMBRAS[a.v]) throw err(L, 'Escolha uma sombra', 'Sombras: ' + Object.keys(SOMBRAS).join(', ')); return [['box-shadow', SOMBRAS[a.v]]];
        case 'fnt': if (!a || !FONTES[a.v]) throw err(L, 'Escolha uma fonte', 'Fontes: ' + Object.keys(FONTES).join(', ')); return [['font-family', FONTES[a.v]]];
        case 'anim': if (!a || !ANIMS[a.v]) throw err(L, 'Escolha uma animação', 'Animações: ' + Object.keys(ANIMS).join(', ')); anims.add(a.v); return [['animation', `${a.v} ${ANIMS[a.v][1]}`]];
      }
    }
    const cssOf = list => list.map(([p, v]) => `    ${p}: ${v};`).join('\n');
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
        const id = 'z' + (++uid); if (st.length) css += `#${id} {\n${cssOf(st)}\n}\n`;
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
      let text = null, id = null; const cls = [], st = [], hov = []; let click = '', href = null;
      if (w === 'lin') cls.push('linha'); if (w === 'pag') cls.push('pag');
      for (const t of r) { if (t.t === 'str' && text === null) text = t.v; else if (t.t === 'hash') id = t.v; else if (t.t === 'cls') { if (!classes.has(t.v)) throw err(L, `Não achei o estilo \`.${t.v}\``, `Crie ele antes: \`.${t.v} { cor azul }\``); cls.push(t.v); } else throw err(L, `Tem coisa demais na linha do \`${w}\``, `Os estilos vão dentro das chaves: \`${w} "texto" { cor azul }\``); }
      if (w === 'pag' && !id) throw err(L, 'A página precisa de um nome', 'Exemplo: `pag #inicio { ... }`');
      if (w === 'img' && text === null) throw err(L, 'Faltou o link da imagem', 'Exemplo: `img "https://..."`');
      let inner = '';
      for (const b of s.body || []) {
        const bk = b.toks[0]; if (!bk) continue; const bw = bk.v;
        if (bk.t === 'w' && PROPS.includes(bw)) { st.push(...style(b)); continue; }
        if (bw === 'clicar') { if (!b.body) throw err(b.line, 'Faltou a chave `{` do `clicar`', 'Exemplo: `clicar { msg "Oi" }`'); click += actions(b.body, 1, true); continue; }
        if (bw === 'passar') { if (!b.body) throw err(b.line, 'Faltou a chave `{` do `passar`', 'Exemplo: `passar { fdo rosa }`'); for (const x of b.body) hov.push(...style(x)); continue; }
        if (bw === 'ir' && (w === 'lnk' || w === 'bot')) { const a = b.toks[1]; if (a && a.t === 'str') { if (w === 'lnk') href = a.v; else click += `    window.open(${JSON.stringify(a.v)}, "_blank");\n`; } else if (a && a.t === 'hash') { if (!ids.has(a.v)) throw err(b.line, `Não achei \`#${a.v}\``); needIr = true; click += `    zIr("${a.v}");\n`; } else throw err(b.line, 'Para onde?', 'Exemplo: `ir #fotos`'); continue; }
        if (bk.t === 'w' && (bw === 'v' || bw === 'c')) { if (!KIDS.has(w)) throw err(b.line, `Não dá pra criar variável dentro de \`${w}\``); inner += variable(b, depth + 1); continue; }
        if (bk.t === 'w' && ELEM[bw]) { if (!KIDS.has(w)) throw err(b.line, `Não dá pra colocar um \`${bw}\` dentro de \`${w}\``, 'Coisas dentro de outras só em `cx`, `lin`, `lst` e `pag`.'); if (bw === 'pag') throw err(b.line, 'Uma `pag` não vai dentro de outra coisa'); inner += element(b, depth + 1, w); continue; }
        if (bk.t === 'w' && (PROPS.includes(bw) || ['se', 'msg'].includes(bw))) throw err(b.line, `\`${bw}\` vai dentro de um \`clicar { }\``);
        const g = bk.t === 'w' && guess(bw);
        throw err(b.line, `Não conheço \`${bk.raw || bk.v}\``, g ? `Será que você quis escrever \`${g}\`?` : '');
      }
      const dyn = text !== null && /\[[^\]]+\]/.test(text);
      if (!id && (st.length || hov.length || click || dyn)) id = 'z' + (++uid);
      if (st.length) css += `#${id} {\n${cssOf(st)}\n}\n`;
      if (hov.length) css += `#${id}:hover {\n${cssOf(hov)}\n}\n`;
      if (click) js.push(`document.getElementById("${id}").addEventListener("click", (e) => {\n${/\beu\b/.test(click) ? '    const eu = e.currentTarget;\n' : ''}${click}    zRender();\n});`);
      if (dyn) binds.push(`    document.getElementById("${id}").textContent = ${textJs(text, L)};`);
      const at = (id ? ` id="${id}"` : '') + (cls.length ? ` class="${cls.join(' ')}"` : '') + (w === 'pag' && pags[0] !== id ? ' hidden' : '');
      if (w === 'img') return `${pad}<img${at} src="${esc(text)}" alt="">\n`;
      const body = dyn ? '' : esc(text || '');
      const open = w === 'lnk' ? `<a${at} href="${esc(href || '#')}"${href ? ' target="_blank"' : ''}>` : `<${tag}${at}>`;
      return inner ? `${pad}${open}${body}\n${inner}${pad}</${tag}>\n` : `${pad}${open}${body}</${tag}>\n`;
    }

    // ---------- arquivo ----------
    prog.forEach((s, i) => { const k = s.toks[0]; if (k && k.t === 'cls') classes.add(k.v); });
    for (const [i, s] of prog.entries()) {
      const k = s.toks[0]; if (!k) throw err(s.line, 'Chave `{` sem nada antes', 'Antes da chave vem o elemento. Exemplo: `cx { ... }`');
      if (k.t === 'w' && k.v === 'site') { if (i !== 0) throw err(s.line, 'O `site` fica no começo do arquivo', 'Coloque o bloco `site { }` na primeira linha.');
        for (const b of s.body || []) { const w = b.toks[0] && b.toks[0].v; if (w === 'nome') site.nome = b.toks[1] ? b.toks[1].v : site.nome; else if (w === 'icone') site.icone = b.toks[1] ? b.toks[1].v : null; else if (PROPS.includes(w)) site.st.push(...style(b)); else throw err(b.line, `No \`site\` pode usar: \`nome\`, \`icone\` e estilos (\`fdo\`, \`cor\`, \`fnt\`...)`, ''); }
        continue; }
      if (k.t === 'cls') { const st = [], hov = []; for (const b of s.body || []) { const w = b.toks[0] && b.toks[0].v; if (w === 'passar') { for (const x of b.body || []) hov.push(...style(x)); } else if (PROPS.includes(w)) st.push(...style(b)); else throw err(b.line, `Num estilo \`.${k.v}\` só vão estilos`, 'Exemplo: `.roxo { fdo roxo; brd 10 }`'); }
        css = `.${k.v} {\n${cssOf(st)}\n}\n` + (hov.length ? `.${k.v}:hover {\n${cssOf(hov)}\n}\n` : '') + css; continue; }
      if (k.t === 'w' && (k.v === 'v' || k.v === 'c')) { html += variable(s, 1); continue; }
      if (k.t === 'w' && ELEM[k.v]) { html += element(s, 1, null); continue; }
      if (k.t === 'w' && ['clicar', 'passar'].includes(k.v)) throw err(s.line, `\`${k.v}\` vai dentro de um elemento`, `Exemplo: \`bot "Oi" { ${k.v} { ... } }\``);
      if (k.t === 'w' && ['msg', 'se'].includes(k.v)) throw err(s.line, `\`${k.v}\` vai dentro de um \`clicar { }\``, `Exemplo: \`bot "Oi" { clicar { ${k.v === 'msg' ? 'msg "Olá"' : 'se pontos = 10 { msg "Oba" }'} } }\``);
      if (k.t === 'w' && PROPS.includes(k.v)) throw err(s.line, `\`${k.v}\` vai dentro das chaves de um elemento`, `Exemplo: \`tit "Oi" { ${k.v} ... }\`, ou no \`site { }\` para valer pra página toda.`);
      const g = k.t === 'w' && guess(k.v);
      throw err(s.line, `Não conheço \`${k.raw || k.v}\``, g ? `Será que você quis escrever \`${g}\`?` : 'Comece a linha com um elemento (`tit`, `txt`, `bot`...), `v`, `c` ou um estilo `.nome`.');
    }

    // ---------- página final ----------
    let base = `body {\n    margin: 0;\n    padding: 20px;\n    font-family: system-ui, sans-serif;\n${cssOf(site.st)}\n}\nbutton {\n    font: inherit;\n    padding: 10px 18px;\n    border: 0;\n    border-radius: 8px;\n    cursor: pointer;\n    transition: 0.2s;\n}\ninput {\n    font: inherit;\n    padding: 10px 12px;\n    border-radius: 8px;\n    border: 1px solid #ccc;\n    margin: 4px 0;\n}\nimg {\n    max-width: 100%;\n}\n.linha {\n    display: flex;\n    gap: 10px;\n    flex-wrap: wrap;\n    align-items: center;\n}\n`;
    if (site.st.some(([p]) => p === 'text-align')) base += `div {\n    margin-left: auto;\n    margin-right: auto;\n}\n.linha {\n    justify-content: center;\n}\n`;
    if (needMsg) base += `.zelt-msg {\n    position: fixed;\n    left: 50%;\n    top: 20px;\n    transform: translateX(-50%);\n    background: #111827;\n    color: white;\n    padding: 14px 22px;\n    border-radius: 14px;\n    box-shadow: 0 10px 30px rgba(0,0,0,0.3);\n    z-index: 99;\n}\n`;
    anims.forEach(a => { base += `@keyframes ${a} {\n    ${ANIMS[a][0]}\n}\n`; });
    const helpers = [];
    helpers.push(`function zPerg(q) {\n    const r = prompt(q) ?? "";\n    return r.trim() !== "" && !isNaN(r) ? Number(r) : r;\n}`);
    if (needMsg) helpers.push(`function zMsg(t) {\n    const d = document.createElement("div");\n    d.className = "zelt-msg";\n    d.textContent = t;\n    document.body.appendChild(d);\n    setTimeout(() => d.remove(), 2200);\n}`);
    if (needIr) helpers.push(`function zIr(n) {\n    const el = document.getElementById(n);\n    if (el.classList.contains("pag")) {\n        document.querySelectorAll(".pag").forEach(p => p.hidden = p !== el);\n        scrollTo(0, 0);\n    } else el.scrollIntoView({ behavior: "smooth" });\n}`);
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
      if (CORES[l] || FONTES[l] || SOMBRAS[l] || ANIMS[l] || TIPOS[l] || ['esconder', 'mostrar'].includes(l)) return `<span class="k-lit">${w}</span>`;
      return w;
    });
  }

  const Z = { compile, hl, ELEM, PROPS, KW };
  if (typeof module !== 'undefined') module.exports = Z; else window.Zelt = Z;
})();
