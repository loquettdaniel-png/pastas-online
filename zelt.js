/* StudyCode · Linguagem Zelt: tradutor (Zelt → HTML + CSS + JS) e cores do editor
   Criado por Daniel Loquetti */
(function () {
  const ELEM = { pag: 'página', tit: 'título', sub: 'subtítulo', txt: 'texto', bot: 'botão', img: 'imagem', lnk: 'link', cx: 'caixa', lin: 'linha', lst: 'lista', item: 'item da lista', cmp: 'campo' };
  const TAG = { tit: 'h1', sub: 'h2', txt: 'p', bot: 'button', img: 'img', lnk: 'a', cx: 'div', lin: 'div', lst: 'ul', item: 'li', cmp: 'input' };
  const PROPS = ['cor', 'fdo', 'grad', 'opa', 'tam', 'neg', 'ita', 'fnt', 'cen', 'lar', 'alt', 'esp', 'mrg', 'brd', 'bor', 'som', 'subir', 'anim', 'ir', 'dica', 'tipo', 'esconder', 'mostrar'];
  const KW = ['v', 'c', 'se', 'senao', 'senão', 'rep', 'msg', 'passar', 'clicar', 'e', 'ou'];
  const CORES = { branco: '#ffffff', preto: '#000000', cinza: '#9ca3af', vermelho: '#ef4444', verde: '#22c55e', azul: '#3b82f6', amarelo: '#facc15', laranja: '#f97316', roxo: '#8b5cf6', rosa: '#ec4899', marrom: '#92400e', ciano: '#06b6d4', dourado: '#eab308', escuro: '#0f172a', claro: '#f1f5f9', transparente: 'transparent' };
  const FONTES = { moderna: 'system-ui, sans-serif', classica: 'Georgia, serif', 'clássica': 'Georgia, serif', mono: 'monospace', divertida: '"Comic Sans MS", cursive', grossa: 'Impact, sans-serif' };
  const TAMS = { pequeno: 14, normal: 16, medio: 20, 'médio': 20, grande: 32, enorme: 48, gigante: 64 };
  const SOMBRAS = { leve: '0 2px 8px rgba(0,0,0,0.15)', forte: '0 10px 30px rgba(0,0,0,0.35)', brilho: '0 0 20px rgba(255,255,255,0.7)', neon: '0 0 18px currentColor' };
  const ANIMS = {
    surgir: ['from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; }', '0.8s ease both'],
    pular: ['0%, 100% { transform: translateY(0); } 50% { transform: translateY(-14px); }', '0.9s ease-in-out infinite'],
    girar: ['from { transform: rotate(0deg); } to { transform: rotate(360deg); }', '1.2s linear infinite'],
    tremer: ['0%, 100% { transform: translateX(0); } 20%, 60% { transform: translateX(-8px); } 40%, 80% { transform: translateX(8px); }', '0.4s ease'],
    pulsar: ['0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); }', '1s ease-in-out infinite'],
    deslizar: ['from { opacity: 0; transform: translateX(-60px); } to { opacity: 1; transform: none; }', '0.7s ease both'],
    piscar: ['0%, 100% { opacity: 1; } 50% { opacity: 0.2; }', '1s ease-in-out infinite']
  };
  const JSRES = new Set('break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield await enum null true false document window alert eval arguments'.split(' '));
  const ALL = [...Object.keys(ELEM), ...PROPS, ...KW];
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  /* ---------- pedaços do código (tokens) ---------- */
  function lex(src) {
    const T = []; let i = 0, line = 1; const n = src.length;
    while (i < n) {
      const ch = src[i];
      if (ch === '\n') { T.push({ t: 'nl', line }); line++; i++; continue; }
      if (ch === ' ' || ch === '\t' || ch === '\r') { i++; continue; }
      if (ch === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (ch === '"' || ch === '“' || ch === '”') {
        let j = i + 1, s = '';
        while (j < n && src[j] !== '"' && src[j] !== '”' && src[j] !== '“' && src[j] !== '\n') s += src[j++];
        if (j >= n || src[j] === '\n') throw err(line, 'Faltou fechar as aspas', 'Todo texto começa e termina com aspas: `"assim"`.');
        T.push({ t: 'str', v: s, line }); i = j + 1; continue;
      }
      if (ch === '#') { const m = src.slice(i).match(/^#[0-9a-fA-F]{3,8}\b/); if (m) { T.push({ t: 'hex', v: m[0], line }); i += m[0].length; continue; } }
      const num = src.slice(i).match(/^\d+(?:[.,]\d+)?%?/);
      if (num) { T.push({ t: 'num', v: num[0].replace(',', '.'), line }); i += num[0].length; continue; }
      const w = src.slice(i).match(/^[A-Za-zÀ-ÿ_][\wÀ-ÿ]*/);
      if (w) { T.push({ t: 'w', v: w[0], line }); i += w[0].length; continue; }
      const op = src.slice(i).match(/^(!=|>=|<=|[{};=><+\-*/()\[\]])/);
      if (op) { T.push({ t: op[0], v: op[0], line }); i += op[0].length; continue; }
      throw err(line, `Não entendi o sinal \`${ch}\``, 'Confira se escreveu certinho.');
    }
    T.push({ t: 'nl', line }); T.push({ t: 'eof', line });
    return T;
  }
  function err(line, t, x) { const e = new Error(t); e.zelt = { line, t, x: x || '' }; return e; }

  /* ---------- árvore: cada linha vira um "comando", com bloco { } opcional ---------- */
  function parse(T) {
    let p = 0; const opens = [];
    function block(top) {
      const list = [];
      for (;;) {
        const k = T[p];
        if (k.t === 'eof') { if (!top) { const o = opens[opens.length - 1]; throw err(o, `Faltou fechar a chave \`}\` que abriu na linha ${o}`, 'Toda chave `{` que abre precisa de uma `}` que fecha.'); } return list; }
        if (k.t === '}') { if (top) throw err(k.line, 'Tem uma chave `}` sobrando', 'Essa chave está fechando algo que não abriu. Apague ela ou confira as chaves de cima.'); p++; opens.pop(); return list; }
        if (k.t === 'nl' || k.t === ';') { p++; continue; }
        const st = { toks: [], line: k.line };
        while (!['nl', ';', '}', '{', 'eof'].includes(T[p].t)) st.toks.push(T[p++]);
        if (T[p].t === '{') { opens.push(T[p].line); p++; st.body = block(false); }
        // senao { } depois de se { }
        if (st.toks[0] && st.toks[0].t === 'w' && plain(st.toks[0].v) === 'se' && st.body) {
          let q = p; while (T[q].t === 'nl') q++;
          if (T[q].t === 'w' && plain(T[q].v) === 'senao') { p = q + 1; if (T[p].t !== '{') throw err(T[q].line, 'Depois do `senao` vem uma chave `{`', 'Escreva assim: `senao { ... }`'); opens.push(T[p].line); p++; st.els = block(false); }
        }
        list.push(st);
      }
    }
    return block(true);
  }

  /* ---------- sugestão de palavra parecida ---------- */
  function lev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
  function guess(w) { let best = null, bd = 3; for (const k of ALL) { const d = lev(plain(w), k); if (d < bd) { bd = d; best = k; } } return best && bd <= (w.length <= 3 ? 1 : 2) ? best : null; }

  /* ---------- tradutor ---------- */
  function compile(src) {
    const ids = {}, vars = new Map(); // nome → { k: 'v'|'c', js }
    let css = '', usedAnims = new Set(), needMsg = false, needAnim = false;
    const elems = []; // { id, tpl } textos com [variável]
    const binds = [];
    const js = [];
    const page = { title: 'Meu site Zelt', st: {}, cen: false };
    const jsName = n => { const b = plain(n).replace(/[^\w]/g, '_'); return JSRES.has(b) ? b + '_' : b; };
    const newId = k => { ids[k] = (ids[k] || 0) + 1; return k + ids[k]; };
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const jsStr = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
    const hasVar = s => /\[[^\]]+\]/.test(s);
    function tplJs(s, line) { return '`' + s.replace(/[`\\]/g, '\\$&').replace(/\$\{/g, '\\${').replace(/\[([^\]]+)\]/g, (a, n) => { const v = vars.get(plain(n.trim())); if (!v) throw err(line, `A variável \`${n.trim()}\` não existe`, `Crie ela antes, lá em cima: \`v ${n.trim()} = 0\``); return '${' + v.js + '}'; }) + '`'; }
    function tplNow(s, line) { return s.replace(/\[([^\]]+)\]/g, (a, n) => { const v = vars.get(plain(n.trim())); if (!v) throw err(line, `A variável \`${n.trim()}\` não existe`, `Crie ela antes, lá em cima: \`v ${n.trim()} = 0\``); return v.init != null ? v.init : ''; }); }

    function color(tok, line) {
      if (!tok) throw err(line, 'Faltou dizer a cor', 'Exemplo: `cor azul` ou `cor #ff0000`');
      if (tok.t === 'hex') return tok.v;
      const c = CORES[plain(tok.v)]; if (c) return c;
      throw err(line, `Não conheço a cor \`${tok.v}\``, 'Cores que existem: ' + Object.keys(CORES).map(x => '`' + x + '`').join(', ') + '. Ou use um código, tipo `#8b5cf6`.');
    }
    function size(tok, line, what) {
      if (!tok) throw err(line, `Faltou o número do ${what}`, `Exemplo: \`${what} 20\``);
      if (tok.t === 'num') return /%$/.test(tok.v) ? tok.v : tok.v + 'px';
      if (tok.t === 'w' && TAMS[plain(tok.v)] != null) return TAMS[plain(tok.v)] + 'px';
      throw err(line, `\`${what}\` precisa de um número`, `Exemplo: \`${what} 20\``);
    }
    // estilo → lista de [propriedade CSS, valor]; usado nos elementos, no passar e no clicar
    function style(st, words) {
      const [k, ...a] = st.toks, w = plain(k.v), L = st.line, out = [];
      switch (w) {
        case 'cor': out.push(['color', color(a[0], L)]); break;
        case 'fdo': if (a[0] && plain(a[0].v || '') === 'grad') out.push(['background', `linear-gradient(135deg, ${color(a[1], L)}, ${color(a[2], L)})`]); else out.push(['background', color(a[0], L)]); break;
        case 'grad': out.push(['background', `linear-gradient(135deg, ${color(a[0], L)}, ${color(a[1], L)})`]); break;
        case 'opa': { if (!a[0] || a[0].t !== 'num') throw err(L, '`opa` precisa de um número', 'De 0 (invisível) até 100 (normal). Exemplo: `opa 50`'); const v = parseFloat(a[0].v); out.push(['opacity', String(v > 1 ? v / 100 : v)]); break; }
        case 'tam': out.push(['font-size', size(a[0], L, 'tam')]); break;
        case 'neg': out.push(['font-weight', 'bold']); break;
        case 'ita': out.push(['font-style', 'italic']); break;
        case 'fnt': { const f = a[0] && FONTES[plain(a[0].v)]; if (!f) throw err(L, 'Não conheço essa fonte', 'Fontes: ' + Object.keys(FONTES).filter(x => x !== 'clássica').map(x => '`' + x + '`').join(', ')); out.push(['font-family', f]); break; }
        case 'cen': out.push(['text-align', 'center']); break;
        case 'lar': out.push(['width', size(a[0], L, 'lar')]); break;
        case 'alt': out.push(['height', size(a[0], L, 'alt')]); break;
        case 'esp': out.push(['padding', size(a[0], L, 'esp')]); break;
        case 'mrg': out.push(['margin', size(a[0], L, 'mrg')]); break;
        case 'brd': out.push(['border-radius', size(a[0], L, 'brd')]); break;
        case 'bor': out.push(['border', `${size(a[0], L, 'bor')} solid ${a[1] ? color(a[1], L) : 'currentColor'}`]); break;
        case 'som': { const s = a[0] ? SOMBRAS[plain(a[0].v)] : SOMBRAS.leve; if (!s) throw err(L, 'Não conheço essa sombra', 'Sombras: `som leve`, `som forte`, `som brilho`, `som neon`'); out.push(['box-shadow', s]); break; }
        case 'subir': out.push(['transform', `translateY(-${parseFloat(a[0] && a[0].v) || 5}px)`]); break;
        case 'esconder': out.push(['display', 'none']); break;
        case 'mostrar': out.push(['display', '']); break;
        default: return null;
      }
      return out;
    }
    const cssOf = list => list.map(([p, v]) => `    ${p}: ${v};`).join('\n');
    const animCss = (name, L) => { const a = ANIMS[plain(name || '')]; if (!a) throw err(L, `Não conheço a animação \`${name || ''}\``, 'Animações: ' + Object.keys(ANIMS).map(x => '`' + x + '`').join(', ')); usedAnims.add(plain(name)); return a; };

    // expressão (contas e comparações) → JavaScript
    function expr(toks, L, cond) {
      if (!toks.length) throw err(L, 'Faltou um valor aqui', 'Exemplo: `pontos = 0`');
      return toks.map(t => {
        if (t.t === 'num') { if (/%$/.test(t.v)) throw err(L, 'Porcentagem só funciona em tamanhos', ''); return t.v; }
        if (t.t === 'str') return hasVar(t.v) ? tplJs(t.v, L) : jsStr(t.v);
        if (t.t === 'w') { const p = plain(t.v); if (p === 'e') return '&&'; if (p === 'ou') return '||'; if (p === 'verdadeiro' || p === 'sim') return 'true'; if (p === 'falso' || p === 'nao') return 'false'; const v = vars.get(p); if (v) return v.js; const g = guess(t.v); throw err(L, `A variável \`${t.v}\` não existe`, g && !vars.get(g) && ALL.includes(g) ? `Será que você quis escrever \`${g}\`?` : `Crie ela antes: \`v ${t.v} = 0\``); }
        if (t.t === '=') return cond ? '===' : '=';
        if (t.t === '!=') return '!==';
        if (['>', '<', '>=', '<=', '+', '-', '*', '/', '(', ')'].includes(t.t)) return t.t;
        throw err(L, `Não entendi o \`${t.v}\` aqui`, '');
      }).join(' ');
    }
    function declare(st, top) {
      const [k, name, eq, ...rest] = st.toks, L = st.line;
      if (!name || name.t !== 'w') throw err(L, `Faltou o nome da variável depois do \`${k.v}\``, 'Exemplo: `v pontos = 0`');
      if (!eq || eq.t !== '=') throw err(L, 'Faltou o sinal `=`', `Exemplo: \`${k.v} ${name.v} = 0\``);
      const p = plain(name.v); if (ALL.includes(p)) throw err(L, `\`${name.v}\` é uma palavra da linguagem`, 'Escolha outro nome para a variável, tipo `pontos` ou `nome`.');
      if (vars.has(p)) throw err(L, `A variável \`${name.v}\` já existe`, `Para mudar o valor dela, escreva só \`${name.v} = ...\` (sem o \`${k.v}\`).`);
      const val = expr(rest, L, false);
      const v = { k: plain(k.v), js: jsName(name.v), init: rest.length === 1 ? (rest[0].t === 'str' ? rest[0].v : rest[0].t === 'num' ? rest[0].v : null) : null };
      vars.set(p, v);
      js.push(`${v.k === 'c' ? 'const' : 'let'} ${v.js} = ${val};`);
    }

    // ações (dentro do clicar, se, rep)
    function actions(list, self, ind) {
      const pad = '    '.repeat(ind); let o = '';
      for (const st of list) {
        const [k] = st.toks, L = st.line;
        if (!k) throw err(L, 'Bloco `{ }` sem nada antes', '');
        const w = k.t === 'w' ? plain(k.v) : '';
        if (w === 'msg') { needMsg = true; o += `${pad}mensagem(${expr(st.toks.slice(1), L, false)});\n`; continue; }
        if (w === 'se') {
          if (!st.body) throw err(L, 'Depois do `se` vem a condição e uma chave `{`', 'Exemplo: `se pontos = 10 { msg "Ganhou!" }`');
          o += `${pad}if (${expr(st.toks.slice(1), L, true)}) {\n${actions(st.body, self, ind + 1)}${pad}}`;
          o += st.els ? ` else {\n${actions(st.els, self, ind + 1)}${pad}}\n` : '\n'; continue;
        }
        if (w === 'rep') {
          if (!st.body) throw err(L, 'Faltou a chave `{` do `rep`', 'Exemplo: `rep 3 { pontos + 1 }`');
          o += `${pad}for (let vez = 1; vez <= ${expr(st.toks.slice(1), L, false)}; vez++) {\n${actions(st.body, self, ind + 1)}${pad}}\n`; continue;
        }
        if (w === 'anim') { if (!self) throw err(L, '`anim` aqui precisa estar dentro de um elemento', ''); animCss(st.toks[1] && st.toks[1].v, L); needAnim = true; o += `${pad}animar(${self}, "${plain(st.toks[1].v)}");\n`; continue; }
        if (w === 'ir') { o += `${pad}location.href = ${expr(st.toks.slice(1), L, false)};\n`; continue; }
        if (w === 'v' || w === 'c') throw err(L, `Crie as variáveis lá em cima, fora do \`clicar\``, `Aqui dentro, para mudar o valor, escreva só \`${st.toks[1] ? st.toks[1].v : 'pontos'} = ...\``);
        if (k.t === 'w' && vars.has(w)) {
          const v = vars.get(w), op = st.toks[1];
          if (v.k === 'c') throw err(L, `\`${k.v}\` é uma constante (criada com \`c\`), ela não pode mudar`, `Se ela precisa mudar, crie com \`v\` em vez de \`c\`.`);
          if (!op) throw err(L, `O que fazer com \`${k.v}\`?`, `Exemplos: \`${k.v} + 1\`, \`${k.v} - 1\`, \`${k.v} = 0\``);
          const rest = expr(st.toks.slice(2), L, false);
          const m = { '=': '=', '+': '+=', '-': '-=', '*': '*=', '/': '/=' }[op.t]; if (!m) throw err(L, `Não entendi o \`${op.v}\` depois de \`${k.v}\``, `Use \`=\`, \`+\`, \`-\`, \`*\` ou \`/\`.`);
          o += `${pad}${v.js} ${m} ${rest};\n`; continue;
        }
        if (k.t === 'w' && PROPS.includes(w)) { if (!self) throw err(L, 'Estilo fora de um elemento', ''); const s = style(st); if (s) { s.forEach(([p, val]) => { o += `${pad}${self}.style.${p.replace(/-(\w)/g, (a, c) => c.toUpperCase())} = ${jsStr(val)};\n`; }); continue; } }
        if (k.t === 'w' && st.toks[1] && ['=', '+', '-', '*', '/'].includes(st.toks[1].t)) throw err(L, `A variável \`${k.v}\` não existe`, `Crie ela lá em cima, fora de tudo: \`v ${k.v} = 0\``);
        if (k.t === 'w' && ELEM[w]) throw err(L, `Não dá pra criar um \`${w}\` dentro do \`clicar\``, 'Crie o elemento fora e use `esconder`/`mostrar` para ele aparecer.');
        const g = k.t === 'w' && guess(k.v);
        throw err(L, `Não conheço \`${k.v}\``, g ? `Será que você quis escrever \`${g}\`?` : 'Aqui dentro você pode usar: `msg`, `se`, `rep`, `anim`, estilos (`cor`, `fdo`...) e mudar variáveis (`pontos + 1`).');
      }
      return o;
    }

    // elementos (o que aparece na tela)
    function elements(list, pad, parentKind) {
      let h = '';
      for (const st of list) {
        const [k] = st.toks, L = st.line;
        if (!k) throw err(L, 'Bloco `{ }` sem nada antes', 'Antes da chave vem um elemento, tipo `cx { ... }`.');
        const w = k.t === 'w' ? plain(k.v) : '';
        if (w === 'v' || w === 'c') { declare(st); continue; }
        if (w === 'rep') { if (!st.body) throw err(L, 'Faltou a chave `{` do `rep`', 'Exemplo: `rep 3 { txt "Oi" }`'); const nt = st.toks[1]; if (!nt || nt.t !== 'num') throw err(L, '`rep` precisa de um número', 'Exemplo: `rep 3 { txt "Oi" }`'); for (let i = 0; i < Math.min(200, +nt.v); i++) h += elements(st.body, pad, parentKind); continue; }
        if (w === 'pag') {
          if (pad) throw err(L, '`pag` fica lá em cima, fora de tudo', '');
          if (st.toks[1] && st.toks[1].t === 'str') page.title = st.toks[1].v;
          for (const s of st.body || []) { const sw = plain(s.toks[0] ? s.toks[0].v : ''); if (sw === 'cen') page.cen = true; const r = style(s); if (!r) throw err(s.line, `\`${s.toks[0] ? s.toks[0].v : ''}\` não funciona dentro da \`pag\``, 'Na `pag` use estilos: `fdo`, `cor`, `fnt`, `cen`...'); r.forEach(([p, v]) => page.st[p] = v); }
          continue;
        }
        if (ELEM[w]) {
          if (w === 'item' && parentKind !== 'lst') throw err(L, '`item` fica dentro de uma `lst`', 'Exemplo: `lst { item "Arroz"; item "Feijão" }`');
          const id = newId(w), tag = TAG[w], arg = st.toks[1];
          const base = [], hov = [], attrs = []; let inner = '', click = '', kids = '';
          if (w === 'lin') attrs.push('class="linha"');
          if (w === 'lin') base.push(['display', 'flex'], ['gap', '12px'], ['flex-wrap', 'wrap'], ['align-items', 'center']);
          let text = null;
          if (w === 'cmp') {
            if (arg && arg.t === 'w') { const p = plain(arg.v); if (!vars.has(p)) { const v = { k: 'v', js: jsName(arg.v), init: '' }; vars.set(p, v); js.push(`let ${v.js} = "";`); } binds.push([id, vars.get(p).js]); }
            else if (arg && arg.t === 'str') attrs.push(`placeholder="${esc(arg.v)}"`);
          } else if (arg) {
            if (arg.t !== 'str') throw err(L, `O texto do \`${w}\` vai entre aspas`, `Exemplo: \`${w} "Olá"\``);
            text = arg.v;
          }
          if (st.toks.length > 2) throw err(L, `Tem coisa demais na linha do \`${w}\``, `Os estilos vão dentro das chaves: \`${w} "texto" { cor azul }\``);
          for (const s of st.body || []) {
            const sk = s.toks[0], sw = sk && sk.t === 'w' ? plain(sk.v) : '';
            if (sw === 'passar') { for (const x of s.body || []) { const r = style(x); if (!r) throw err(x.line, `\`${x.toks[0] ? x.toks[0].v : ''}\` não funciona dentro do \`passar\``, 'No `passar` use estilos: `fdo`, `cor`, `tam`, `som`, `subir`...'); hov.push(...r); } continue; }
            if (sw === 'clicar') { if (!s.body) throw err(s.line, 'Faltou a chave `{` do `clicar`', 'Exemplo: `clicar { msg "Oi" }`'); click = actions(s.body, id, 1); continue; }
            if (sw === 'anim') { const a = animCss(s.toks[1] && s.toks[1].v, s.line); base.push(['animation', `${plain(s.toks[1].v)} ${a[1]}`]); continue; }
            if (sw === 'ir') { if (!s.toks[1] || s.toks[1].t !== 'str') throw err(s.line, 'O link vai entre aspas', 'Exemplo: `ir "https://google.com"`'); attrs.push(`href="${esc(s.toks[1].v)}"`, 'target="_blank"'); continue; }
            if (sw === 'dica') { attrs.push(`placeholder="${esc(s.toks[1] ? s.toks[1].v : '')}"`); continue; }
            if (sw === 'tipo') { if (s.toks[1] && plain(s.toks[1].v) === 'numero') attrs.push('type="number"'); continue; }
            if (sw === 'cen' && (w === 'lin')) { base.push(['justify-content', 'center']); continue; }
            if (sw === 'cen' && (w === 'cx' || w === 'img')) { base.push(['text-align', 'center'], ['margin-left', 'auto'], ['margin-right', 'auto']); if (w === 'img') base.push(['display', 'block']); continue; }
            if (sw && PROPS.includes(sw)) { const r = style(s); if (r) { base.push(...r); continue; } }
            if (sw && ELEM[sw]) { if (!['cx', 'lin', 'lst', 'lnk', 'bot'].includes(w)) throw err(s.line, `Não dá pra colocar \`${sw}\` dentro de \`${w}\``, 'Para agrupar coisas, use `cx { }` ou `lin { }`.'); kids += elements([s], pad + '    ', w); continue; }
            if (sw === 'v' || sw === 'c') throw err(s.line, 'Crie as variáveis lá em cima, fora dos elementos', '');
            const g = sk && sk.t === 'w' && guess(sk.v);
            throw err(s.line, `Não conheço \`${sk ? sk.v : ''}\``, g ? `Será que você quis escrever \`${g}\`?` : 'Confira a tabela de palavras na aba Zelt.');
          }
          if (base.length) css += `\n#${id} {\n${cssOf(base)}\n}\n`;
          if (hov.length) css += `#${id}:hover {\n${cssOf(hov)}\n}\n`;
          if (click) js.push(`\n${id}.addEventListener("click", () => {\n${click}    atualizar();\n});`);
          if (text != null) { if (hasVar(text)) { elems.push([id, tplJs(text, L)]); inner = esc(tplNow(text, L)); } else inner = esc(text); }
          if (w === 'img') { if (text == null) throw err(L, 'Faltou o endereço da imagem', 'Exemplo: `img "https://..."`'); h += `${pad}<img id="${id}" src="${esc(text)}" alt="">\n`; continue; }
          if (w === 'cmp') { h += `${pad}<input id="${id}"${attrs.length ? ' ' + attrs.join(' ') : ''}>\n`; continue; }
          h += kids ? `${pad}<${tag} id="${id}"${attrs.length ? ' ' + attrs.join(' ') : ''}>${inner}\n${kids}${pad}</${tag}>\n` : `${pad}<${tag} id="${id}"${attrs.length ? ' ' + attrs.join(' ') : ''}>${inner}</${tag}>\n`;
          continue;
        }
        if (w && PROPS.includes(w)) throw err(L, `O estilo \`${k.v}\` precisa estar dentro de um elemento`, `Exemplo: \`tit "Oi" { ${k.v} ... }\`. Para a página toda, use \`pag { ${k.v} ... }\`.`);
        if (w === 'clicar' || w === 'passar') throw err(L, `\`${w}\` precisa estar dentro de um elemento`, `Exemplo: \`bot "Clique" { ${w} { ... } }\``);
        if (w === 'msg' || w === 'se') throw err(L, `\`${w}\` vai dentro de um \`clicar { }\``, `Exemplo: \`bot "Oi" { clicar { ${w === 'msg' ? 'msg "Olá!"' : 'se pontos > 5 { msg "Oba" }'} } }\``);
        if (k.t === 'w' && vars.has(w)) throw err(L, 'Mudar variável só funciona dentro do `clicar { }`', '');
        const g = k.t === 'w' && guess(k.v);
        throw err(L, `Não conheço \`${k.v}\``, g ? `Será que você quis escrever \`${g}\`?` : 'Comece a linha com um elemento (`tit`, `txt`, `bot`, `cx`...) ou crie uma variável com `v`.');
      }
      return h;
    }

    let body;
    try { body = elements(parse(lex(src)), '', null); }
    catch (e) { if (e.zelt) return { ok: false, error: e.zelt }; throw e; }

    // monta a página
    const pageCss = [['margin', '0'], ['padding', '20px'], ['font-family', 'system-ui, sans-serif'], ...Object.entries(page.st)];
    if (page.st['background'] && /gradient/.test(page.st['background'])) pageCss.push(['min-height', '100vh'], ['box-sizing', 'border-box']);
    let fullCss = `body {\n${cssOf(pageCss)}\n}\nbutton {\n    font: inherit;\n    border: 0;\n    padding: 10px 18px;\n    border-radius: 8px;\n    cursor: pointer;\n}\ninput {\n    font: inherit;\n    padding: 10px;\n    border-radius: 8px;\n    border: 1px solid #ccc;\n    margin: 4px 0;\n    box-sizing: border-box;\n}\nimg {\n    max-width: 100%;\n}\n* {\n    transition: all 0.25s;\n}\n`;
    if (page.cen) fullCss += `div {\n    margin-left: auto;\n    margin-right: auto;\n}\n.linha {\n    justify-content: center;\n}\n`;
    fullCss += css;
    usedAnims.forEach(a => { fullCss += `\n@keyframes ${a} {\n    ${ANIMS[a][0]}\n}\n`; });
    if (needMsg) fullCss += `\n.zelt-msg {\n    position: fixed;\n    left: 50%;\n    top: 20px;\n    transform: translateX(-50%);\n    background: #111827;\n    color: white;\n    padding: 14px 22px;\n    border-radius: 14px;\n    box-shadow: 0 10px 30px rgba(0,0,0,0.4);\n    font-size: 18px;\n    z-index: 99;\n}\n`;
    const ind = s => s.split('\n').map(l => l ? '        ' + l : l).join('\n');
    let script = '';
    const allIds = []; for (const k in ids) for (let i = 1; i <= ids[k]; i++) allIds.push(k + i);
    const used = allIds.filter(id => js.some(l => l.includes(id + '.')) || elems.some(e => e[0] === id) || binds.some(b => b[0] === id));
    if (js.length || elems.length || binds.length || needMsg) {
      script += js.filter(l => /^(let|const) /.test(l)).join('\n') + (vars.size ? '\n' : '');
      used.forEach(id => { script += `const ${id} = document.querySelector("#${id}");\n`; });
      script += `\nfunction atualizar() {\n${elems.map(([id, t]) => `    ${id}.textContent = ${t};`).join('\n')}${elems.length ? '\n' : ''}}\n`;
      if (needMsg) script += `\nfunction mensagem(texto) {\n    const m = document.createElement("div");\n    m.className = "zelt-msg";\n    m.textContent = texto;\n    document.body.append(m);\n    setTimeout(() => m.remove(), 2200);\n}\n`;
      if (needAnim) script += `\nfunction animar(el, nome) {\n    const a = { ${[...usedAnims].map(a => `${a}: "${ANIMS[a][1].replace(' infinite', '')}"`).join(', ')} };\n    el.style.animation = "none";\n    el.offsetWidth;\n    el.style.animation = nome + " " + a[nome];\n}\n`;
      binds.forEach(([id, v]) => { script += `\n${id}.addEventListener("input", () => {\n    ${v} = ${id}.type === "number" ? Number(${id}.value) : ${id}.value;\n    atualizar();\n});\n`; });
      script += js.filter(l => !/^(let|const) /.test(l)).join('\n') + '\n\natualizar();\n';
    }
    const html = `<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n    <meta charset="UTF-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1">\n    <title>${esc(page.title)}</title>\n    <style>\n${ind(fullCss.trim())}\n    </style>\n</head>\n<body>\n${body.split('\n').map(l => l ? '    ' + l : l).join('\n')}${script ? `    <script>\n${ind(script.trim())}\n    <\/script>\n` : ''}</body>\n</html>\n`;
    return { ok: true, html };
  }

  /* ---------- cores do editor ---------- */
  function hl(code) {
    const e = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    let depth = 0;
    return code.replace(/(\/\/[^\n]*)|("[^"\n]*"?)|(#[0-9a-fA-F]{3,8}\b)|(\d+(?:[.,]\d+)?%?)|([A-Za-zÀ-ÿ_][\wÀ-ÿ]*)|([{}])|(!=|>=|<=|[=<>+\-*/;])|([^])/g, (m, com, str, hex, num, w, br, op, other) => {
      if (com) return `<span class="k-com">${e(com)}</span>`;
      if (str) return `<span class="k-str">${e(str).replace(/\[([^\]]+)\]/g, '<span class="k-fn">[$1]</span>')}</span>`;
      if (hex) return `<span class="k-lit">${hex}</span>`;
      if (num) return `<span class="k-num">${num}</span>`;
      if (w) { const p = plain(w); if (ELEM[p]) return `<span class="k-tag">${w}</span>`; if (PROPS.includes(p)) return `<span class="k-at">${w}</span>`; if (KW.includes(p)) return `<span class="k-kw">${w}</span>`; if (CORES[p] || FONTES[p] || ANIMS[p] || TAMS[p] != null || SOMBRAS[p]) return `<span class="k-lit">${w}</span>`; return `<span class="k-fn">${w}</span>`; }
      if (br) { if (br === '{') return `<span class="k-b${(depth++) % 3}">{</span>`; depth = Math.max(0, depth - 1); return `<span class="k-b${depth % 3}">}</span>`; }
      if (op) return `<span class="k-op">${e(op)}</span>`;
      return e(other);
    });
  }

  window.Zelt = { compile, hl, CORES, ANIMS, FONTES, ELEM, PROPS, KW, TAMS, SOMBRAS };
})();
