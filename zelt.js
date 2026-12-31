/* StudyCode · Linguagem Zelt: tradutor (Zelt → HTML + CSS + JS) e cores do editor
   Criado por Daniel Loquetti */
(function () {
  const ELEM = { pag: 'página', tit: 'título', sub: 'subtítulo', txt: 'texto', bot: 'botão', img: 'imagem', lnk: 'link', cx: 'caixa', lin: 'linha', lst: 'lista', item: 'item da lista', cmp: 'campo', top: 'topo', men: 'menu', sec: 'seção', rod: 'rodapé', gra: 'grade', vid: 'vídeo', tab: 'tabela', frm: 'formulário', are: 'área de texto', esc: 'escolha', opc: 'opção' };
  const TAG = { tit: 'h1', sub: 'h2', txt: 'p', bot: 'button', img: 'img', lnk: 'a', cx: 'div', lin: 'div', lst: 'ul', item: 'li', cmp: 'input', top: 'header', men: 'nav', sec: 'section', rod: 'footer', gra: 'div', vid: 'iframe', tab: 'table', frm: 'form', are: 'textarea', esc: 'select', opc: 'option', pag: 'main' };
  // como cada elemento é chamado no CSS (usado no est)
  const SEL = { ...TAG, cx: '.cx', lin: '.linha', gra: '.grade', vid: '.video', pag: 'body' };
  const KIDS = ['cx', 'lin', 'lst', 'lnk', 'bot', 'top', 'men', 'sec', 'rod', 'gra', 'frm', 'esc', 'pag'];
  const PROPS = ['cor', 'fdo', 'grad', 'opa', 'tam', 'neg', 'ita', 'fnt', 'cen', 'lar', 'alt', 'esp', 'mrg', 'brd', 'bor', 'som', 'subir', 'anim', 'ir', 'dica', 'tipo', 'esconder', 'mostrar', 'obg', 'cel'];
  const KW = ['v', 'c', 'se', 'senao', 'senão', 'rep', 'msg', 'passar', 'clicar', 'e', 'ou', 'cab', 'est', 'prog', 'abrir', 'enviar', 'mudar'];
  const CABW = ['icone', 'tema', 'cor1', 'cor2'];
  const TIPOS = { numero: 'number', 'número': 'number', email: 'email', senha: 'password', data: 'date', telefone: 'tel', cor: 'color' };
  const TEMAS = { escuro: { fundo: '#0f172a', texto: '#e2e8f0', cartao: '#1e293b', linha: '#334155' }, claro: { fundo: '#f8fafc', texto: '#0f172a', cartao: '#ffffff', linha: '#e2e8f0' } };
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
  const ALL = [...Object.keys(ELEM), ...PROPS, ...KW, ...CABW];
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
      if (ch === '#') { const m = src.slice(i).match(/^#([\wÀ-ÿ-]+)/); if (m) { T.push({ t: 'hash', v: m[0], name: m[1], line }); i += m[0].length; continue; } throw err(line, 'Depois do `#` vem um nome ou uma cor', 'Exemplos: `#produtos` ou `#ff0000`.'); }
      if (ch === '.') { const m = src.slice(i).match(/^\.([A-Za-zÀ-ÿ_][\wÀ-ÿ-]*)/); if (m) { T.push({ t: 'cls', v: m[0], name: m[1], line }); i += m[0].length; continue; } }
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
  // O arquivo .zelt tem 4 partes, nesta ordem: cab (configurações), est (estilos), o site e prog (programação)
  function compile(src) {
    const ids = {}, vars = new Map(); // nome → { k: 'v'|'c', js }
    let css = '', usedAnims = new Set(), needMsg = false, needAnim = false, needIr = false, linkIr = false;
    const elems = [], binds = [], js = [], media = [], forms = [], pages = [];
    const page = { title: 'Meu site Zelt', st: {}, cen: false, tema: null, cor1: null, cor2: null, icon: null, desc: null };
    const used = new Set(), uids = new Map(), classes = new Set(), refs = new Map(), grids = new Set();
    const jsName = n => { const b = plain(n).replace(/[^\w]/g, '_').replace(/^(\d)/, '_$1'); return JSRES.has(b) || ['atualizar', 'mensagem', 'animar', 'irpara', 'el', 'e', 'vez'].includes(b) ? b + '_' : b; };
    const idName = n => plain(n).replace(/[^\w-]/g, '-');
    const newId = k => { do { ids[k] = (ids[k] || 0) + 1; } while (uids.has(k + ids[k])); return k + ids[k]; };
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const jsStr = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
    const hasVar = s => /\[[^\]]+\]/.test(s);
    const wOf = t => t && t.t === 'w' ? plain(t.v) : '';
    // nome do elemento no JavaScript (const titulo = document.querySelector("#titulo"))
    function ref(id) {
      if (!refs.has(id)) { let n = jsName(id); const taken = x => JSRES.has(x) || [...vars.values()].some(v => v.js === x) || [...refs.values()].includes(x) || ['atualizar', 'mensagem', 'animar', 'irPara'].includes(x); while (taken(n)) n += 'El'; refs.set(id, n); }
      return refs.get(id);
    }
    function tplJs(s, line) { return '`' + s.replace(/[`\\]/g, '\\$&').replace(/\$\{/g, '\\${').replace(/\[([^\]]+)\]/g, (a, n) => { const v = vars.get(plain(n.trim())); if (!v) throw err(line, `A variável \`${n.trim()}\` não existe`, `Crie ela antes, no \`prog\` ou lá em cima: \`v ${n.trim()} = 0\``); return '${' + v.js + '}'; }) + '`'; }
    function tplNow(s, line) { return s.replace(/\[([^\]]+)\]/g, (a, n) => { const v = vars.get(plain(n.trim())); if (!v) throw err(line, `A variável \`${n.trim()}\` não existe`, `Crie ela antes, no \`prog\` ou lá em cima: \`v ${n.trim()} = 0\``); return v.init != null ? v.init : ''; }); }

    function color(tok, line) {
      if (!tok) throw err(line, 'Faltou dizer a cor', 'Exemplo: `cor azul` ou `cor #ff0000`');
      if (tok.t === 'hash') { if (/^([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(tok.name)) return tok.v; throw err(line, `\`${tok.v}\` não é uma cor`, 'Um código de cor tem 3 ou 6 letras e números de 0 a 9 e de a até f, tipo `#8b5cf6`.'); }
      const c = CORES[plain(tok.v || '')]; if (c) return c;
      throw err(line, `Não conheço a cor \`${tok.v}\``, 'Cores que existem: ' + Object.keys(CORES).map(x => '`' + x + '`').join(', ') + '. Ou use um código, tipo `#8b5cf6`.');
    }
    function size(tok, line, what) {
      if (!tok) throw err(line, `Faltou o número do ${what}`, `Exemplo: \`${what} 20\``);
      if (tok.t === 'num') return /%$/.test(tok.v) ? tok.v : tok.v + 'px';
      if (tok.t === 'w' && TAMS[plain(tok.v)] != null) return TAMS[plain(tok.v)] + 'px';
      throw err(line, `\`${what}\` precisa de um número`, `Exemplo: \`${what} 20\``);
    }
    // estilo → lista de [propriedade CSS, valor]
    function style(st) {
      const [k, ...a] = st.toks, w = plain(k.v || ''), L = st.line, out = [];
      switch (w) {
        case 'cor': out.push(['color', color(a[0], L)]); break;
        case 'fdo': if (a[0] && plain(a[0].v || '') === 'grad') out.push(['background', `linear-gradient(135deg, ${color(a[1], L)}, ${color(a[2], L)})`]);
          else if (a[0] && plain(a[0].v || '') === 'img') { if (!a[1] || a[1].t !== 'str') throw err(L, 'Faltou o endereço da imagem', 'Exemplo: `fdo img "https://..."`'); out.push(['background', `url("${a[1].v.replace(/"/g, '%22')}") center / cover`]); }
          else out.push(['background', color(a[0], L)]); break;
        case 'grad': out.push(['background', `linear-gradient(135deg, ${color(a[0], L)}, ${color(a[1], L)})`]); break;
        case 'opa': { if (!a[0] || a[0].t !== 'num') throw err(L, '`opa` precisa de um número', 'De 0 (invisível) até 100 (normal). Exemplo: `opa 50`'); const v = parseFloat(a[0].v); out.push(['opacity', String(v > 1 ? v / 100 : v)]); break; }
        case 'tam': out.push(['font-size', size(a[0], L, 'tam')]); break;
        case 'neg': out.push(['font-weight', 'bold']); break;
        case 'ita': out.push(['font-style', 'italic']); break;
        case 'fnt': { const f = a[0] && FONTES[plain(a[0].v || '')]; if (!f) throw err(L, 'Não conheço essa fonte', 'Fontes: ' + Object.keys(FONTES).filter(x => x !== 'clássica').map(x => '`' + x + '`').join(', ')); out.push(['font-family', f]); break; }
        case 'cen': out.push(['text-align', 'center']); break;
        case 'lar': out.push(['width', size(a[0], L, 'lar')]); break;
        case 'alt': out.push(['height', size(a[0], L, 'alt')]); break;
        case 'esp': out.push(['padding', size(a[0], L, 'esp')]); break;
        case 'mrg': out.push(['margin', size(a[0], L, 'mrg')]); break;
        case 'brd': out.push(['border-radius', size(a[0], L, 'brd')]); break;
        case 'bor': out.push(['border', `${size(a[0], L, 'bor')} solid ${a[1] ? color(a[1], L) : 'currentColor'}`]); break;
        case 'som': { const s = a[0] ? SOMBRAS[plain(a[0].v || '')] : SOMBRAS.leve; if (!s) throw err(L, 'Não conheço essa sombra', 'Sombras: `som leve`, `som forte`, `som brilho`, `som neon`'); out.push(['box-shadow', s]); break; }
        case 'subir': out.push(['transform', `translateY(-${parseFloat(a[0] && a[0].v) || 5}px)`]); break;
        case 'esconder': out.push(['display', 'none']); break;
        case 'mostrar': out.push(['display', '']); break;
        default: return null;
      }
      return out;
    }
    const cssOf = list => list.map(([p, v]) => `    ${p}: ${v};`).join('\n');
    const rule = (sel, list) => list.length ? `\n${sel} {\n${cssOf(list)}\n}\n` : '';
    const animCss = (name, L) => { const a = ANIMS[plain(name || '')]; if (!a) throw err(L, `Não conheço a animação \`${name || ''}\``, 'Animações: ' + Object.keys(ANIMS).map(x => '`' + x + '`').join(', ')); usedAnims.add(plain(name)); return a; };
    const onlyStyles = (list, where, ex) => { const out = []; for (const x of list || []) { const r = x.toks[0] && x.toks[0].t === 'w' && PROPS.includes(plain(x.toks[0].v)) ? style(x) : null; if (!r) throw err(x.line, `\`${x.toks[0] ? x.toks[0].v : ''}\` não funciona dentro do \`${where}\``, ex); out.push(...r); } return out; };
    const ytEmbed = u => { const m = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{6,})/); return m ? 'https://www.youtube.com/embed/' + m[1] : u; };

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
    function declare(st) {
      const [k, name, eq, ...rest] = st.toks, L = st.line;
      if (!name || name.t !== 'w') throw err(L, `Faltou o nome da variável depois do \`${k.v}\``, 'Exemplo: `v pontos = 0`');
      if (!eq || eq.t !== '=') throw err(L, 'Faltou o sinal `=`', `Exemplo: \`${k.v} ${name.v} = 0\``);
      const p = plain(name.v); if (ALL.includes(p)) throw err(L, `\`${name.v}\` é uma palavra da linguagem`, 'Escolha outro nome para a variável, tipo `pontos` ou `nome`.');
      if (vars.has(p)) throw err(L, `A variável \`${name.v}\` já existe`, `Para mudar o valor dela, escreva só \`${name.v} = ...\` (sem o \`${k.v}\`).`);
      if (st.body) throw err(L, 'Variável não tem chaves `{ }`', `Escreva assim: \`${k.v} ${name.v} = 0\``);
      const val = expr(rest, L, false);
      const v = { k: plain(k.v), js: jsName(name.v), init: rest.length === 1 ? (rest[0].t === 'str' ? rest[0].v : rest[0].t === 'num' ? rest[0].v : null) : null };
      vars.set(p, v);
      js.push(`${v.k === 'c' ? 'const' : 'let'} ${v.js} = ${val};`);
    }
    const needUid = (tok, L) => { const n = idName(tok.name); if (!uids.has(n)) throw err(L, `Não achei nenhum elemento com o nome \`#${n}\``, `Dê esse nome lá no site, depois do elemento. Exemplo: \`sec #${n} { ... }\` ou \`bot "Ok" #${n}\`.`); return n; };

    // ações (dentro do clicar, enviar, abrir, se, rep)
    function actions(list, self, ind) {
      const pad = '    '.repeat(ind); let o = '';
      for (const st of list) {
        const [k] = st.toks, L = st.line;
        if (!k) throw err(L, 'Bloco `{ }` sem nada antes', '');
        const w = wOf(k);
        // #nome ... ou .classe ... = mexer em outro elemento
        if (k.t === 'hash' || k.t === 'cls') {
          const rest = { toks: st.toks.slice(1), line: L, body: st.body };
          if (!rest.toks.length) throw err(L, `O que fazer com \`${k.v}\`?`, `Exemplos: \`${k.v} esconder\`, \`${k.v} mostrar\`, \`${k.v} cor azul\`, \`${k.v} anim tremer\``);
          if (k.t === 'hash') { o += actions([rest], ref(needUid(k, L)), ind); continue; }
          const c = idName(k.name); if (!classes.has(c)) throw err(L, `Nenhum elemento tem a classe \`.${c}\``, `Coloque a classe no site, depois do elemento: \`cx .${c} { ... }\``);
          o += `${pad}document.querySelectorAll(".${c}").forEach(el => {\n${actions([rest], 'el', ind + 1)}${pad}});\n`; continue;
        }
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
        if (w === 'anim') { if (!self) throw err(L, 'Diga qual elemento vai animar', 'Exemplo: `#titulo anim pulsar`'); animCss(st.toks[1] && st.toks[1].v, L); needAnim = true; o += `${pad}animar(${self}, "${plain(st.toks[1].v)}");\n`; continue; }
        if (w === 'ir') { const a = st.toks[1]; if (a && a.t === 'hash') { needIr = true; o += `${pad}irPara(${jsStr(needUid(a, L))});\n`; } else o += `${pad}location.href = ${expr(st.toks.slice(1), L, false)};\n`; continue; }
        if (w === 'v' || w === 'c') throw err(L, 'Crie as variáveis no `prog` ou lá em cima, fora do `clicar`', `Aqui dentro, para mudar o valor, escreva só \`${st.toks[1] ? st.toks[1].v : 'pontos'} = ...\``);
        if (k.t === 'w' && vars.has(w)) {
          const v = vars.get(w), op = st.toks[1];
          if (v.k === 'c') throw err(L, `\`${k.v}\` é uma constante (criada com \`c\`), ela não pode mudar`, `Se ela precisa mudar, crie com \`v\` em vez de \`c\`.`);
          if (!op) throw err(L, `O que fazer com \`${k.v}\`?`, `Exemplos: \`${k.v} + 1\`, \`${k.v} - 1\`, \`${k.v} = 0\``);
          const rest = expr(st.toks.slice(2), L, false);
          const m = { '=': '=', '+': '+=', '-': '-=', '*': '*=', '/': '/=' }[op.t]; if (!m) throw err(L, `Não entendi o \`${op.v}\` depois de \`${k.v}\``, `Use \`=\`, \`+\`, \`-\`, \`*\` ou \`/\`.`);
          o += `${pad}${v.js} ${m} ${rest};\n`; continue;
        }
        if (k.t === 'w' && PROPS.includes(w)) { if (!self) throw err(L, `Diga em qual elemento vai o \`${k.v}\``, `Exemplo: \`#titulo ${k.v} ...\``); const s = style(st); if (s) { s.forEach(([p, val]) => { o += `${pad}${self}.style.${p.replace(/-(\w)/g, (a, c) => c.toUpperCase())} = ${jsStr(val)};\n`; }); continue; } }
        if (k.t === 'w' && st.toks[1] && ['=', '+', '-', '*', '/'].includes(st.toks[1].t)) throw err(L, `A variável \`${k.v}\` não existe`, `Crie ela no \`prog\` ou lá em cima: \`v ${k.v} = 0\``);
        if (k.t === 'w' && ELEM[w]) throw err(L, `Não dá pra criar um \`${w}\` aqui dentro`, 'Crie o elemento no site e use `#nome mostrar` / `#nome esconder` para ele aparecer.');
        const g = k.t === 'w' && guess(k.v);
        throw err(L, `Não conheço \`${k.v}\``, g ? `Será que você quis escrever \`${g}\`?` : 'Aqui dentro você pode usar: `msg`, `se`, `rep`, `ir`, `anim`, estilos (`cor`, `fdo`...), `#nome esconder` e mudar variáveis (`pontos + 1`).');
      }
      return o;
    }

    // tabela: tab { lin "Nome" "Preço"; lin "Camisa" "R$ 50" }
    function table(st, pad, uid, cls) {
      const id = uid || newId('tab'), base = [], rows = [];
      for (const s of st.body || []) {
        const sw = wOf(s.toks[0]);
        if (sw === 'lin') { const cells = s.toks.slice(1); if (!cells.length || cells.some(c => c.t !== 'str' && c.t !== 'num')) throw err(s.line, 'Cada `lin` da tabela tem os textos entre aspas', 'Exemplo: `lin "Camisa" "R$ 50"`'); rows.push(cells.map(c => c.v)); continue; }
        const r = sw && PROPS.includes(sw) ? style(s) : null; if (r) { base.push(...r); continue; }
        throw err(s.line, 'Dentro da `tab` vão as linhas `lin`', 'Exemplo: `tab { lin "Nome" "Preço"; lin "Camisa" "R$ 50" }`. A primeira linha vira o cabeçalho.');
      }
      if (!rows.length) throw err(st.line, 'A tabela está vazia', 'Coloque linhas: `tab { lin "Nome" "Preço"; lin "Camisa" "R$ 50" }`');
      css += rule('#' + id, base);
      const at = (uid || base.length ? ` id="${id}"` : '') + (cls.length ? ` class="${cls.join(' ')}"` : '');
      return `${pad}<table${at}>\n` + rows.map((r, i) => `${pad}    <tr>${r.map(c => i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`).join('')}</tr>\n`).join('') + `${pad}</table>\n`;
    }

    // um elemento (o que aparece na tela)
    function element(st, pad, parent) {
      const [k] = st.toks, L = st.line, w = plain(k.v);
      if (w === 'item' && parent !== 'lst') throw err(L, '`item` fica dentro de uma `lst`', 'Exemplo: `lst { item "Arroz"; item "Feijão" }`');
      if (w === 'opc' && parent !== 'esc') throw err(L, '`opc` fica dentro de um `esc`', 'Exemplo: `esc cor { opc "Azul"; opc "Verde" }`');
      if (parent === 'esc' && w !== 'opc') throw err(L, 'Dentro do `esc` só vão as opções `opc`', 'Exemplo: `esc cor { opc "Azul"; opc "Verde" }`');
      if (parent === 'men' && !['lnk', 'bot'].includes(w)) throw err(L, 'No `men` vão os links do menu', 'Exemplo: `men { lnk "Início" { ir #inicio } }`');
      if (w === 'pag' && pad) throw err(L, '`pag` fica fora de tudo', 'Cada página é escrita lá fora: `pag #loja { ... }`');
      used.add(w);
      let text = null, varName = null, num = null, uid = null; const cls = [];
      for (const t of st.toks.slice(1)) {
        if (t.t === 'str' && text == null) { text = t.v; continue; }
        if (t.t === 'num' && w === 'gra' && num == null) { num = Math.max(1, Math.min(6, Math.round(+t.v))); continue; }
        if (t.t === 'w' && ['cmp', 'are', 'esc'].includes(w) && varName == null) { varName = t.v; continue; }
        if (t.t === 'hash') { if (uid) throw err(L, 'Um elemento só pode ter um nome com `#`', 'Para dar vários estilos, use classes com ponto: `.cartao .destaque`'); uid = idName(t.name); continue; }
        if (t.t === 'cls') { cls.push(idName(t.name)); continue; }
        throw err(L, `Tem coisa demais na linha do \`${k.v}\``, `Os estilos vão dentro das chaves: \`${w} "texto" { cor azul }\``);
      }
      if (w === 'sec' && text != null) { if (!uid) uid = idName(text); text = null; }
      if (w === 'gra' && num == null) throw err(L, 'Faltou o número de colunas da grade', 'Exemplo: `gra 3 { ... }` faz 3 colunas.');
      if (w === 'tab') return table(st, pad, uid, cls);
      const id = uid || newId(w), tag = TAG[w];
      const base = [], hov = [], cel = [], attrs = []; let inner = '', click = '', submit = '', kids = '', irClick = '';
      const klass = [...({ cx: ['cx'], lin: ['linha'], gra: ['grade', 'grade-' + num], vid: ['video'], pag: ['pagina'] }[w] || []), ...cls];
      if (w === 'gra') grids.add(num);
      if (w === 'pag') pages.push(id);
      if (['cmp', 'are', 'esc'].includes(w)) {
        if (varName) { const p = plain(varName); if (!vars.has(p)) { if (ALL.includes(p)) throw err(L, `\`${varName}\` é uma palavra da linguagem`, 'Escolha outro nome, tipo `nome` ou `mensagem`.'); const v = { k: 'v', js: jsName(varName), init: '' }; vars.set(p, v); js.push(`let ${v.js} = "";`); } const v = vars.get(p); if (v.k === 'c') throw err(L, `\`${varName}\` é uma constante, ela não pode mudar`, 'Crie com `v` em vez de `c`.'); binds.push([id, v.js, w]); ref(id); }
        if (text != null && w !== 'esc') { attrs.push(`placeholder="${esc(text)}"`); text = null; }
      }
      for (const s of st.body || []) {
        const sk = s.toks[0], sw = wOf(sk);
        if (!sk) throw err(s.line, 'Bloco `{ }` sem nada antes', 'Antes da chave vem um elemento, tipo `cx { ... }`.');
        if (sw === 'passar') { hov.push(...onlyStyles(s.body, 'passar', 'No `passar` use estilos: `fdo`, `cor`, `tam`, `som`, `subir`...')); continue; }
        if (sw === 'cel') { cel.push(...onlyStyles(s.body, 'cel', 'No `cel` use estilos, tipo `tam 20` ou `esp 10`.')); continue; }
        if (sw === 'clicar') { if (!s.body) throw err(s.line, 'Faltou a chave `{` do `clicar`', 'Exemplo: `clicar { msg "Oi" }`'); click = actions(s.body, ref(id), 1); continue; }
        if (sw === 'enviar') { if (w !== 'frm') throw err(s.line, '`enviar` só funciona dentro de um `frm`', 'Ele diz o que acontece quando o formulário é enviado.'); if (!s.body) throw err(s.line, 'Faltou a chave `{` do `enviar`', 'Exemplo: `enviar { msg "Recebi!" }`'); submit = actions(s.body, ref(id), 1); continue; }
        if (sw === 'anim') { const a = animCss(s.toks[1] && s.toks[1].v, s.line); base.push(['animation', `${plain(s.toks[1].v)} ${a[1]}`]); continue; }
        if (sw === 'ir') {
          const a = s.toks[1];
          if (!a || (a.t !== 'str' && a.t !== 'hash')) throw err(s.line, 'Faltou para onde ir', 'Um site: `ir "https://google.com"`. Uma parte do seu site: `ir #contato`.');
          const to = a.t === 'hash' ? needUid(a, s.line) : null;
          if (w === 'lnk') { attrs.push(`href="${esc(to ? '#' + to : a.v)}"`); if (!to) attrs.push('target="_blank"'); else needIr = linkIr = true; }
          else if (w === 'bot') { irClick = to ? `    irPara(${jsStr(to)});\n` : `    window.open(${jsStr(a.v)}, "_blank");\n`; if (to) needIr = true; }
          else throw err(s.line, '`ir` funciona no `lnk` e no `bot`', 'Exemplo: `bot "Ver loja" { ir #loja }`');
          continue;
        }
        if (sw === 'dica') { attrs.push(`placeholder="${esc(s.toks[1] ? s.toks[1].v : '')}"`); continue; }
        if (sw === 'tipo') { const tt = s.toks[1] && TIPOS[plain(s.toks[1].v || '')]; if (!tt) throw err(s.line, 'Não conheço esse tipo', 'Tipos: `numero`, `email`, `senha`, `data`, `telefone`, `cor`'); attrs.push(`type="${tt}"`); continue; }
        if (sw === 'obg') { attrs.push('required'); continue; }
        if (sw === 'cen' && (w === 'lin' || w === 'men')) { base.push(['justify-content', 'center']); continue; }
        if (sw === 'cen' && (w === 'cx' || w === 'img' || w === 'frm')) { base.push(['text-align', 'center'], ['margin-left', 'auto'], ['margin-right', 'auto']); if (w === 'img') base.push(['display', 'block']); continue; }
        if (sw && PROPS.includes(sw)) { const r = style(s); if (r) { base.push(...r); continue; } }
        if (sw && ELEM[sw]) { if (!KIDS.includes(w)) throw err(s.line, `Não dá pra colocar \`${sw}\` dentro de \`${w}\``, 'Para agrupar coisas, use `cx { }`, `lin { }` ou `gra 2 { }`.'); kids += elements([s], pad + '    ', w); continue; }
        if (sk.t === 'hash' || sk.t === 'cls') throw err(s.line, `O \`${sk.v}\` vai na mesma linha do elemento`, `Assim: \`${w} "..." ${sk.v} { ... }\``);
        if (sw === 'v' || sw === 'c') throw err(s.line, 'Crie as variáveis no `prog` ou lá em cima, fora dos elementos', '');
        const g = sk.t === 'w' && guess(sk.v);
        throw err(s.line, `Não conheço \`${sk.v}\``, g ? `Será que você quis escrever \`${g}\`?` : 'Confira a tabela de palavras na aba Zelt.');
      }
      if (click || irClick) js.push(`\n${ref(id)}.addEventListener("click", () => {\n${irClick}${click}${click ? '    atualizar();\n' : ''}});`);
      if (w === 'frm') forms.push({ id, submit, jv: ref(id), hasBtn: /<button/.test(kids) });
      if (text != null && !['img', 'vid'].includes(w)) { if (hasVar(text)) { elems.push([id, tplJs(text, L)]); ref(id); inner = esc(tplNow(text, L)); } else inner = esc(text); }
      css += rule('#' + id, base) + rule('#' + id + ':hover', hov);
      if (cel.length) media.push(rule('#' + id, cel));
      const needs = uid || base.length || hov.length || cel.length || refs.has(id);
      const at = (needs ? ` id="${id}"` : '') + (klass.length ? ` class="${klass.join(' ')}"` : '') + (attrs.length ? ' ' + attrs.join(' ') : '');
      if (w === 'img') { if (text == null) throw err(L, 'Faltou o endereço da imagem', 'Exemplo: `img "https://..."`'); return `${pad}<img${at} src="${esc(text)}" alt="">\n`; }
      if (w === 'vid') { if (text == null) throw err(L, 'Faltou o link do vídeo', 'Exemplo: `vid "https://youtu.be/..."`'); return `${pad}<iframe${at} src="${esc(ytEmbed(text))}" title="Vídeo" allowfullscreen></iframe>\n`; }
      if (w === 'cmp') return `${pad}<input${at}>\n`;
      if (w === 'are') return `${pad}<textarea${at}></textarea>\n`;
      if (w === 'esc') return `${pad}<select${at}>\n${text != null ? `${pad}    <option value="" disabled selected>${esc(text)}</option>\n` : ''}${kids}${pad}</select>\n`;
      if (w === 'pag' && pages.length > 1) return `${pad}<${tag}${at} hidden>\n${kids}${pad}</${tag}>\n`;
      return kids ? `${pad}<${tag}${at}>${inner}\n${kids}${pad}</${tag}>\n` : `${pad}<${tag}${at}>${inner}</${tag}>\n`;
    }

    function elements(list, pad, parent) {
      let h = '';
      for (const st of list) {
        const [k] = st.toks, L = st.line;
        if (!k) throw err(L, 'Bloco `{ }` sem nada antes', 'Antes da chave vem um elemento, tipo `cx { ... }`.');
        const w = wOf(k);
        if (w === 'v' || w === 'c') { if (pad) throw err(L, 'Crie as variáveis no `prog` ou lá em cima, fora dos elementos', ''); declare(st); continue; }
        if (w === 'rep') { if (!st.body) throw err(L, 'Faltou a chave `{` do `rep`', 'Exemplo: `rep 3 { txt "Oi" }`'); const nt = st.toks[1]; if (!nt || nt.t !== 'num') throw err(L, '`rep` precisa de um número', 'Exemplo: `rep 3 { txt "Oi" }`'); for (let i = 0; i < Math.min(200, +nt.v); i++) h += elements(st.body, pad, parent); continue; }
        if (w === 'pag' && !st.toks.some(t => t.t === 'hash')) {
          // jeito antigo: pag "título" { estilos da página }
          if (pad) throw err(L, '`pag` fica lá em cima, fora de tudo', '');
          if (st.toks[1] && st.toks[1].t === 'str') page.title = st.toks[1].v;
          for (const s of st.body || []) { const sw = wOf(s.toks[0]); if (sw === 'cen') page.cen = true; const r = sw && PROPS.includes(sw) ? style(s) : null; if (!r) throw err(s.line, `\`${s.toks[0] ? s.toks[0].v : ''}\` não funciona dentro da \`pag\``, ELEM[sw] ? 'Para uma página com coisas dentro, dê um nome: `pag #inicio { ... }`' : 'Na `pag` use estilos: `fdo`, `cor`, `fnt`, `cen`...'); r.forEach(([p, v]) => page.st[p] = v); }
          continue;
        }
        if (w === 'cab' || w === 'est' || w === 'prog') throw err(L, `O \`${w}\` fica fora de tudo, não dentro de outro elemento`, 'A ordem do arquivo é: `cab`, `est`, o site e por último o `prog`.');
        if (ELEM[w]) { h += element(st, pad, parent); continue; }
        if (w && PROPS.includes(w)) throw err(L, `O estilo \`${k.v}\` precisa estar dentro de um elemento`, `Exemplo: \`tit "Oi" { ${k.v} ... }\`. Para valer no site todo, coloque no \`est\`.`);
        if (w === 'clicar' || w === 'passar') throw err(L, `\`${w}\` precisa estar dentro de um elemento`, `Exemplo: \`bot "Clique" { ${w} { ... } }\`. Ou no \`prog\`: \`#nome ${w} { ... }\``);
        if (w === 'msg' || w === 'se') throw err(L, `\`${w}\` vai dentro de um \`clicar { }\``, `Exemplo: \`bot "Oi" { clicar { ${w === 'msg' ? 'msg "Olá!"' : 'se pontos > 5 { msg "Oba" }'} } }\``);
        if (k.t === 'hash' || k.t === 'cls') throw err(L, `O \`${k.v}\` sozinho aqui não funciona`, `Para dar nome a um elemento, escreva depois dele: \`bot "Comprar" ${k.v}\`. Para usar o nome, vá no \`prog\`: \`${k.v} clicar { ... }\`.`);
        if (k.t === 'w' && vars.has(w)) throw err(L, 'Mudar variável só funciona dentro do `clicar { }`', '');
        const g = k.t === 'w' && guess(k.v);
        throw err(L, `Não conheço \`${k.v}\``, g ? `Será que você quis escrever \`${g}\`?` : 'Comece a linha com um elemento (`tit`, `txt`, `bot`, `cx`, `sec`...) ou crie uma variável com `v`.');
      }
      return h;
    }

    // cab: as configurações do site (vira o <head>)
    function cab(st) {
      for (const s of st.body || []) {
        const sk = s.toks[0], sw = wOf(sk), a = s.toks[1], L = s.line;
        const str = () => { if (!a || a.t !== 'str') throw err(L, `O \`${sw}\` vai entre aspas`, `Exemplo: \`${sw} "..."\``); return a.v; };
        if (sw === 'nome') { page.title = str(); continue; }
        if (sw === 'icone') { page.icon = str(); continue; }
        if (sw === 'desc') { page.desc = str(); continue; }
        if (sw === 'tema') { if (!a || !TEMAS[plain(a.v || '')]) throw err(L, 'Os temas são `escuro` e `claro`', 'Exemplo: `tema escuro`'); page.tema = plain(a.v); continue; }
        if (sw === 'cor1' || sw === 'cor2') { page[sw] = color(a, L); continue; }
        if (sw === 'cen') { page.cen = true; page.st['text-align'] = 'center'; continue; }
        const r = sw && PROPS.includes(sw) ? style(s) : null; if (r) { r.forEach(([p, v]) => page.st[p] = v); continue; }
        if (sw && ELEM[sw]) throw err(L, 'O `cab` não aparece na tela', `Ele só guarda as configurações. O \`${sw}\` vai lá embaixo, no site.`);
        const g = sk && sk.t === 'w' && guess(sk.v);
        throw err(L, `\`${sk ? sk.v : ''}\` não funciona no \`cab\``, g ? `Será que você quis escrever \`${g}\`?` : 'No `cab` vão: `nome`, `icone`, `tema`, `cor1`, `cor2`, `fnt` e `desc`.');
      }
    }

    // est: os estilos de tudo, num lugar só (vira o CSS)
    function est(list, inCel) {
      let out = '';
      for (const st of list) {
        const toks = st.toks, L = st.line;
        if (!toks.length) throw err(L, 'Bloco `{ }` sem nada antes', 'No `est`, antes da chave vem o que você quer estilizar: `tit`, `.cartao` ou `#topo`.');
        if (wOf(toks[0]) === 'cel' && toks.length === 1) { if (inCel) throw err(L, 'Um `cel` dentro de outro não precisa', ''); if (!st.body) throw err(L, 'Faltou a chave `{` do `cel`', 'Exemplo: `cel { tit { tam 28 } }`'); media.push(est(st.body, true)); continue; }
        const sel = toks.map(t => {
          const tw = wOf(t);
          if (tw && SEL[tw]) return SEL[tw];
          if (t.t === 'hash') return '#' + idName(t.name);
          if (t.t === 'cls') return '.' + idName(t.name);
          if (tw && PROPS.includes(tw)) throw err(L, `O estilo \`${t.v}\` precisa ficar dentro de algo no \`est\``, `Exemplo: \`tit { ${t.v} ... }\` vale para todos os títulos.`);
          const g = tw && guess(t.v);
          throw err(L, `Não sei estilizar \`${t.v}\``, g ? `Será que você quis escrever \`${g}\`?` : 'No `est` você escreve um elemento (`tit`, `bot`...), uma classe (`.cartao`) ou um nome (`#topo`) e depois as chaves.');
        }).join(' ');
        if (!st.body) throw err(L, `Faltou a chave \`{\` depois de \`${toks.map(t => t.v).join(' ')}\``, `Exemplo: \`${toks[0].v} { cor azul }\``);
        const base = [], hov = [], cel = [];
        for (const s of st.body) {
          const sw = wOf(s.toks[0]);
          if (sw === 'passar') { hov.push(...onlyStyles(s.body, 'passar', 'No `passar` use estilos: `fdo`, `cor`, `som`, `subir`...')); continue; }
          if (sw === 'cel') { if (inCel) throw err(s.line, 'Você já está dentro do `cel`', ''); cel.push(...onlyStyles(s.body, 'cel', 'No `cel` use estilos, tipo `tam 20`.')); continue; }
          if (sw === 'anim') { const a = animCss(s.toks[1] && s.toks[1].v, s.line); base.push(['animation', `${plain(s.toks[1].v)} ${a[1]}`]); continue; }
          if (sw === 'cen' && /(\.linha|nav)$/.test(sel)) { base.push(['justify-content', 'center']); continue; }
          const r = sw && PROPS.includes(sw) ? style(s) : null; if (r) { base.push(...r); continue; }
          if (sw && ELEM[sw]) throw err(s.line, 'No `est` não se cria elementos', `O \`est\` só diz como as coisas ficam. O \`${sw}\` vai lá embaixo, no site.`);
          throw err(s.line, `\`${s.toks[0] ? s.toks[0].v : ''}\` não funciona no \`est\``, 'Aqui vão estilos: `cor`, `fdo`, `tam`, `esp`, `brd`, `passar { }`, `cel { }`...');
        }
        out += rule(sel, base) + rule(sel + ':hover', hov);
        if (cel.length) media.push(rule(sel, cel));
      }
      return out;
    }

    // prog: variáveis e o que acontece (vira o JavaScript)
    const EV = { clicar: 'click', mudar: 'input', enviar: 'submit', passar: 'mouseenter' };
    function prog(list) {
      for (const st of list) {
        const k = st.toks[0], L = st.line, w = wOf(k);
        if (!k) throw err(L, 'Bloco `{ }` sem nada antes', '');
        if (w === 'v' || w === 'c') continue; // já foram criadas lá no começo
        if (w === 'abrir') { if (!st.body) throw err(L, 'Faltou a chave `{` do `abrir`', 'Exemplo: `abrir { msg "Bem-vindo!" }`'); js.push(`\n// quando o site abrir\n${actions(st.body, null, 0)}`); continue; }
        if (k.t === 'hash' || k.t === 'cls') {
          const ev = wOf(st.toks[1]);
          if (!EV[ev]) throw err(L, `O que acontece com \`${k.v}\`?`, `Escreva o evento e as chaves: \`${k.v} clicar { msg "Oi" }\`. Eventos: \`clicar\`, \`mudar\`, \`enviar\`, \`passar\`.`);
          if (st.toks.length > 2) throw err(L, 'Tem coisa demais nessa linha', `Assim: \`${k.v} ${ev} { ... }\``);
          if (!st.body) throw err(L, `Faltou a chave \`{\` do \`${ev}\``, `Exemplo: \`${k.v} ${ev} { msg "Oi" }\``);
          if (k.t === 'hash') {
            const n = needUid(k, L), jv = ref(n);
            if (ev === 'enviar') { const f = forms.find(f => f.id === n); if (!f) throw err(L, '`enviar` só funciona num `frm`', `O \`#${n}\` não é um formulário.`); f.submit += actions(st.body, jv, 1); continue; }
            js.push(`\n${jv}.addEventListener("${EV[ev]}", () => {\n${actions(st.body, jv, 1)}    atualizar();\n});`);
          } else {
            const c = idName(k.name); if (!classes.has(c)) throw err(L, `Nenhum elemento tem a classe \`.${c}\``, `Coloque a classe no site, depois do elemento: \`cx .${c} { ... }\``);
            if (ev === 'enviar') throw err(L, '`enviar` funciona com o nome `#` do formulário', 'Exemplo: `#contato enviar { ... }`');
            js.push(`\ndocument.querySelectorAll(".${c}").forEach(el => {\n    el.addEventListener("${EV[ev]}", () => {\n${actions(st.body, 'el', 2)}        atualizar();\n    });\n});`);
          }
          continue;
        }
        if (ELEM[w]) throw err(L, 'No `prog` não se cria elementos', `O \`${w}\` vai no site, antes do \`prog\`. No \`prog\` você cria variáveis e diz o que acontece.`);
        const g = k.t === 'w' && guess(k.v);
        throw err(L, `Não conheço \`${k.v}\` no \`prog\``, g && g !== w ? `Será que você quis escrever \`${g}\`?` : 'No `prog` vão: variáveis (`v pontos = 0`), `abrir { }` e eventos, tipo `#botao clicar { ... }`.');
      }
    }

    // procura todos os #nomes e .classes antes de traduzir
    function scan(list) {
      for (const st of list) {
        const w = wOf(st.toks[0]);
        if (ELEM[w]) {
          for (const t of st.toks.slice(1)) {
            if (t.t === 'hash') { const n = idName(t.name); if (uids.has(n)) throw err(st.line, `Já existe outro elemento com o nome \`#${n}\``, `Cada nome com # é único, igual um RG. O outro está na linha ${uids.get(n)}. Para repetir estilo, use classe com ponto: \`.${n}\`.`); uids.set(n, st.line); }
            if (t.t === 'cls') classes.add(idName(t.name));
          }
          const s = st.toks.find(t => t.t === 'str'); if (w === 'sec' && s && !st.toks.some(t => t.t === 'hash')) { const n = idName(s.v); if (uids.has(n)) throw err(st.line, `Já existe outro elemento com o nome \`${s.v}\``, ''); uids.set(n, st.line); }
        }
        if (st.body) scan(st.body); if (st.els) scan(st.els);
      }
    }

    let body;
    try {
      const tree = parse(lex(src)), site = [], estList = [], progList = [];
      let stage = 0; // 0 começo · 1 cab · 2 est · 3 site · 4 prog
      for (const st of tree) {
        const w = wOf(st.toks[0]), L = st.line;
        if (w === 'cab') { if (stage > 0) throw err(L, 'O `cab` fica no começo do arquivo', 'Ele é a cabeça do site: as configurações vêm antes de tudo. A ordem é `cab`, `est`, o site e o `prog`.'); if (!st.body) throw err(L, 'Faltou a chave `{` do `cab`', 'Exemplo: `cab { nome "Meu site"; tema escuro }`'); cab(st); stage = 1; continue; }
        if (w === 'est') { if (stage > 2) throw err(L, stage === 4 ? 'O `est` fica antes do `prog`' : 'O `est` fica antes do site', 'A ordem é: `cab`, depois `est`, depois o site e por último o `prog`.'); if (!st.body) throw err(L, 'Faltou a chave `{` do `est`', 'Exemplo: `est { tit { cor roxo } }`'); estList.push(...st.body); stage = 2; continue; }
        if (w === 'prog') { if (!st.body) throw err(L, 'Faltou a chave `{` do `prog`', 'Exemplo: `prog { v pontos = 0 }`'); progList.push(...st.body); stage = 4; continue; }
        if (stage === 4) throw err(L, 'Depois do `prog` não vem mais nada', 'O `prog` é a última parte do arquivo. Coloque esta linha antes dele.');
        site.push(st); if (w !== 'v' && w !== 'c') stage = 3;
      }
      scan(site);
      for (const st of progList) { const w = wOf(st.toks[0]); if (w === 'v' || w === 'c') declare(st); }
      body = elements(site, '', null);
      css = est(estList, false) + css;
      prog(progList);
    } catch (e) { if (e.zelt) return { ok: false, error: e.zelt }; throw e; }

    // ---------- CSS ----------
    const has = k => used.has(k), siteMode = ['top', 'sec', 'rod'].some(has) || pages.length > 0;
    // cores do site: tema escolhido, ou automático (claro, ou escuro se o fundo da página for escuro)
    const firstHex = v => { const m = String(v || '').match(/#[0-9a-f]{3,8}\b/i); return m ? m[0] : null; };
    const lum = h => { let x = h.slice(1); if (x.length < 6) x = x.split('').map(c => c + c).join(''); const [r, g, b] = [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgHex = firstHex(page.st['background']), darkBg = !page.tema && bgHex && lum(bgHex) < 0.45;
    const T = page.tema ? TEMAS[page.tema] : darkBg ? { ...TEMAS.escuro, fundo: bgHex } : { fundo: '#ffffff', texto: '#1f2937', cartao: '#ffffff', linha: '#e5e7eb' };
    const accent = page.cor1 || '#6366f1';
    const pageCss = [['margin', '0'], ['padding', siteMode ? '0' : '24px'], ['font-family', 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'], ['line-height', '1.6'], ['background', 'var(--fundo)'], ['color', 'var(--texto)'], ...Object.entries(page.st)];
    if (page.st['background'] && /gradient|url/.test(page.st['background'])) pageCss.push(['min-height', '100vh']);
    let fullCss = '';
    fullCss += `:root {\n    --cor1: ${accent};\n    --cor2: ${page.cor2 || accent};\n    --fundo: ${T.fundo};\n    --texto: ${T.texto};\n    --cartao: ${T.cartao};\n    --linha: ${T.linha};\n}\n`;
    if (siteMode || has('men')) fullCss += `html {\n    scroll-behavior: smooth;\n}\n`;
    fullCss += `* {\n    box-sizing: border-box;\n    transition: background-color 0.25s, color 0.25s, transform 0.25s, box-shadow 0.25s, opacity 0.25s, filter 0.25s;\n}\nbody {\n${cssOf(pageCss)}\n}\n`;
    fullCss += `h1, h2 {\n    line-height: 1.2;\n    letter-spacing: -0.02em;\n    margin: 0 0 12px;\n}\nh1 {\n    font-size: 40px;\n    font-weight: 800;\n}\nh2 {\n    font-size: 28px;\n    font-weight: 700;\n}\np {\n    margin: 0 0 14px;\n}\na {\n    color: var(--cor1);\n    font-weight: 600;\n    text-underline-offset: 3px;\n}\nimg {\n    max-width: 100%;\n    border-radius: 12px;\n}\n`;
    fullCss += `button {\n    font: inherit;\n    font-weight: 600;\n    border: 0;\n    padding: 12px 22px;\n    border-radius: 10px;\n    cursor: pointer;\n    background: var(--cor1);\n    color: white;\n    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);\n}\nbutton:hover {\n    filter: brightness(1.1);\n    transform: translateY(-1px);\n}\nbutton:active {\n    transform: scale(0.97);\n}\n`;
    if (has('cmp') || has('are') || has('esc')) fullCss += `input, textarea, select {\n    font: inherit;\n    padding: 12px 14px;\n    border-radius: 10px;\n    border: 1px solid var(--linha);\n    background: var(--cartao);\n    color: var(--texto);\n    margin: 4px 0;\n}\ninput:focus, textarea:focus, select:focus {\n    outline: none;\n    border-color: var(--cor1);\n    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.25);\n}\n`;
    if (has('lst')) fullCss += `ul {\n    padding-left: 22px;\n}\nli {\n    margin: 6px 0;\n}\n`;
    const card = `    background: var(--cartao);\n    padding: 20px;\n    border-radius: 16px;\n    border: 1px solid var(--linha);\n    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.08);\n`;
    if (page.tema) fullCss += `.cx {\n${card}}\n.cx img {\n    width: 100%;\n    display: block;\n    margin-bottom: 12px;\n}\n`;
    else if (grids.size) fullCss += `.grade > .cx {\n${card}}\n.grade > .cx img {\n    width: 100%;\n    display: block;\n    margin-bottom: 12px;\n}\n`;
    if (has('top')) fullCss += `header {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    flex-wrap: wrap;\n    gap: 12px;\n    padding: 14px 24px;\n    position: sticky;\n    top: 0;\n    z-index: 10;\n    background: var(--cartao);\n    border-bottom: 1px solid var(--linha);\n    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);\n}\nheader h1 {\n    margin: 0;\n    font-size: 22px;\n}\n`;
    if (has('men')) fullCss += `nav {\n    display: flex;\n    gap: 20px;\n    flex-wrap: wrap;\n    align-items: center;\n}\nnav a {\n    color: inherit;\n    text-decoration: none;\n}\nnav a:hover {\n    color: var(--cor1);\n}\n`;
    if (has('sec')) fullCss += `section {\n    max-width: 1000px;\n    margin: 0 auto;\n    padding: 48px 24px;\n${has('top') ? '    scroll-margin-top: 70px;\n' : ''}}\n`;
    if (has('rod')) fullCss += `footer {\n    text-align: center;\n    padding: 28px;\n    opacity: 0.75;\n    border-top: 1px solid var(--linha);\n}\nfooter p {\n    margin: 0;\n}\n`;
    if (has('lin')) fullCss += `.linha {\n    display: flex;\n    gap: 12px;\n    flex-wrap: wrap;\n    align-items: center;\n}\n`;
    if (grids.size) { fullCss += `.grade {\n    display: grid;\n    gap: 20px;\n}\n`; [...grids].sort().forEach(n => { fullCss += `.grade-${n} {\n    grid-template-columns: repeat(${n}, 1fr);\n}\n`; }); }
    if (has('vid')) fullCss += `.video {\n    width: 100%;\n    aspect-ratio: 16 / 9;\n    border: 0;\n    border-radius: 16px;\n    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);\n}\n`;
    if (has('tab')) fullCss += `table {\n    width: 100%;\n    border-collapse: separate;\n    border-spacing: 0;\n    border: 1px solid var(--linha);\n    border-radius: 12px;\n    overflow: hidden;\n    margin: 8px 0 16px;\n}\nth, td {\n    padding: 12px 14px;\n    text-align: left;\n    border-bottom: 1px solid var(--linha);\n}\nth {\n    background: var(--cartao);\n    font-weight: 700;\n}\ntr:last-child td {\n    border-bottom: 0;\n}\ntr:nth-child(odd) td {\n    background: rgba(127, 127, 127, 0.06);\n}\n`;
    if (has('frm')) fullCss += `form {\n    display: flex;\n    flex-direction: column;\n    gap: 10px;\n    max-width: 460px;\n}\n`;
    if (has('are')) fullCss += `textarea {\n    min-height: 110px;\n    resize: vertical;\n}\n`;
    if (page.cen) fullCss += `div {\n    margin-left: auto;\n    margin-right: auto;\n}\n.linha {\n    justify-content: center;\n}\n`;
    fullCss += `@media (max-width: 700px) {\n    h1 {\n        font-size: 32px;\n    }\n    h2 {\n        font-size: 24px;\n    }\n${siteMode ? '' : '    body {\n        padding: 16px;\n    }\n'}}\n`;
    fullCss += css;
    usedAnims.forEach(a => { fullCss += `\n@keyframes ${a} {\n    ${ANIMS[a][0]}\n}\n`; });
    if (forms.some(f => !f.submit)) needMsg = true;
    if (needMsg) fullCss += `\n.zelt-msg {\n    position: fixed;\n    left: 50%;\n    top: 20px;\n    transform: translateX(-50%);\n    background: #111827;\n    color: white;\n    padding: 14px 22px;\n    border-radius: 14px;\n    font-weight: 600;\n    box-shadow: 0 10px 30px rgba(0,0,0,0.4);\n    font-size: 18px;\n    z-index: 99;\n}\n`;
    // no celular (tela pequena)
    const cel = [];
    if (grids.size) cel.push(`.grade {\n    grid-template-columns: 1fr;\n}`);
    if (has('sec')) cel.push(`section {\n    padding: 28px 16px;\n}`);
    media.forEach(m => { if (m.trim()) cel.push(m.trim()); });
    if (cel.length) fullCss += `\n/* no celular */\n@media (max-width: 700px) {\n${cel.join('\n').split('\n').map(l => l ? '    ' + l : l).join('\n')}\n}\n`;

    // ---------- JavaScript ----------
    const ind = s => s.split('\n').map(l => l ? '        ' + l : l).join('\n');
    let script = '';
    // formulário: o botão confere os campos e faz o "enviar"
    forms.forEach(f => { const what = f.submit || `    mensagem("Enviado! ✅");\n    ${f.jv}.reset();\n`;
      if (f.hasBtn) js.push(`\n${f.jv}.addEventListener("submit", (e) => e.preventDefault());\n${f.jv}.querySelector("button").addEventListener("click", (e) => {\n    e.preventDefault();\n    if (!${f.jv}.reportValidity()) return;\n${what}    atualizar();\n});`);
      else js.push(`\n${f.jv}.addEventListener("submit", (e) => {\n    e.preventDefault();\n${what}    atualizar();\n});`); });
    if (js.length || elems.length || binds.length || needMsg || needIr) {
      script += js.filter(l => /^(let|const) /.test(l)).join('\n') + (vars.size ? '\n' : '');
      refs.forEach((n, id) => { script += `const ${n} = document.querySelector("#${id}");\n`; });
      script += `\nfunction atualizar() {\n${elems.map(([id, t]) => `    ${refs.get(id)}.textContent = ${t};`).join('\n')}${elems.length ? '\n' : ''}}\n`;
      if (needMsg) script += `\nfunction mensagem(texto) {\n    const m = document.createElement("div");\n    m.className = "zelt-msg";\n    m.textContent = texto;\n    document.body.append(m);\n    setTimeout(() => m.remove(), 2200);\n}\n`;
      if (needAnim) script += `\nfunction animar(el, nome) {\n    const a = { ${[...usedAnims].map(a => `${a}: "${ANIMS[a][1].replace(' infinite', '')}"`).join(', ')} };\n    el.style.animation = "none";\n    el.offsetWidth;\n    el.style.animation = nome + " " + a[nome];\n}\n`;
      if (needIr) script += `\n// vai até uma parte do site (ou troca de página)\nfunction irPara(nome) {\n    const alvo = document.getElementById(nome);\n    if (!alvo) return;\n${pages.length > 1 ? '    const pagina = alvo.closest(".pagina");\n    if (pagina) document.querySelectorAll(".pagina").forEach(p => p.hidden = p !== pagina);\n    if (alvo === pagina) { scrollTo(0, 0); return; }\n' : ''}    alvo.scrollIntoView({ behavior: "smooth" });\n}\n`;
      if (linkIr) script += `\ndocument.querySelectorAll('a[href^="#"]').forEach(link => {\n    link.addEventListener("click", (e) => {\n        e.preventDefault();\n        irPara(link.getAttribute("href").slice(1));\n    });\n});\n`;
      binds.forEach(([id, v, kind]) => { const n = refs.get(id); script += `\n${n}.addEventListener("input", () => {\n    ${v} = ${n}.type === "number" ? Number(${n}.value) : ${n}.value;\n    atualizar();\n});\n`; if (kind === 'esc') script += `${v} = ${n}.value;\n`; });
      script += js.filter(l => !/^(let|const) /.test(l)).join('\n') + '\n\natualizar();\n';
    }
    const icon = page.icon ? `\n    <link rel="icon" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">${esc(page.icon)}</text></svg>`)}">` : '';
    const desc = page.desc ? `\n    <meta name="description" content="${esc(page.desc)}">` : '';
    const html = `<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n    <meta charset="UTF-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1">\n    <title>${esc(page.title)}</title>${desc}${icon}\n    <style>\n${ind(fullCss.trim())}\n    </style>\n</head>\n<body>\n${body.split('\n').map(l => l ? '    ' + l : l).join('\n')}${script ? `    <script>\n${ind(script.trim())}\n    <\/script>\n` : ''}</body>\n</html>\n`;
    return { ok: true, html };
  }

  /* ---------- cores do editor ---------- */
  function hl(code) {
    const e = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    let depth = 0;
    return code.replace(/(\/\/[^\n]*)|("[^"\n]*"?)|(#[\wÀ-ÿ-]*)|(\d+(?:[.,]\d+)?%?)|(\.[A-Za-zÀ-ÿ_][\wÀ-ÿ-]*)|([A-Za-zÀ-ÿ_][\wÀ-ÿ]*)|([{}])|(!=|>=|<=|[=<>+\-*/;])|([^])/g, (m, com, str, hash, num, cls, w, br, op, other) => {
      if (com) return `<span class="k-com">${e(com)}</span>`;
      if (str) return `<span class="k-str">${e(str).replace(/\[([^\]]+)\]/g, '<span class="k-fn">[$1]</span>')}</span>`;
      if (hash) return /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(hash) ? `<span class="k-lit">${e(hash)}</span>` : `<span class="k-id">${e(hash)}</span>`;
      if (num) return `<span class="k-num">${num}</span>`;
      if (cls) return `<span class="k-id">${e(cls)}</span>`;
      if (w) { const p = plain(w); if (p === 'cab' || p === 'est' || p === 'prog') return `<span class="k-part">${w}</span>`; if (ELEM[p]) return `<span class="k-tag">${w}</span>`; if (PROPS.includes(p) || CABW.includes(p)) return `<span class="k-at">${w}</span>`; if (KW.includes(p)) return `<span class="k-kw">${w}</span>`; if (CORES[p] || FONTES[p] || ANIMS[p] || TAMS[p] != null || SOMBRAS[p] || TEMAS[p] || TIPOS[p]) return `<span class="k-lit">${w}</span>`; return `<span class="k-fn">${w}</span>`; }
      if (br) { if (br === '{') return `<span class="k-b${(depth++) % 3}">{</span>`; depth = Math.max(0, depth - 1); return `<span class="k-b${depth % 3}">}</span>`; }
      if (op) return `<span class="k-op">${e(op)}</span>`;
      return e(other);
    });
  }

  // arruma o código: uma coisa por linha, espaços certinhos e blocos separados
  const CONT = new Set(['cab', 'est', 'prog', 'top', 'men', 'sec', 'rod', 'gra', 'frm', 'pag', 'cx', 'lin', 'lst', 'tab', 'esc', 'cel']);
  function arrumar(code) {
    const Q = '"“”', root = [], stack = [root]; let buf = '', pend = false, i = 0; const n = code.length;
    const cur = () => stack[stack.length - 1];
    const norm = s => { let o = '', q = false, sp = false; for (const ch of s.trim()) { if (Q.includes(ch)) q = !q; if (!q && /\s/.test(ch)) { sp = true; continue; } if (sp) { o += ' '; sp = false; } o += ch; } return o; };
    const add = nd => { if (pend && cur().length) cur().push({ blank: 1 }); pend = false; cur().push(nd); };
    const flush = com => { if (buf.trim()) add({ h: norm(buf), c: com || null }); else if (com) add({ com }); buf = ''; };
    while (i < n) {
      const ch = code[i];
      if (Q.includes(ch)) { let j = i + 1; while (j < n && !Q.includes(code[j]) && code[j] !== '\n') j++; const end = j < n && code[j] !== '\n' ? j + 1 : j; buf += code.slice(i, end); i = end; continue; }
      if (ch === '/' && code[i + 1] === '/') { let j = code.indexOf('\n', i); if (j < 0) j = n; flush(code.slice(i, j).trim()); i = j; continue; }
      if (ch === '\n') { flush(); i++; const j = code.indexOf('\n', i); if (j >= 0 && !code.slice(i, j).trim()) pend = true; continue; }
      if (ch === ';') { flush(); i++; continue; }
      if (ch === '{') { const nd = { h: norm(buf), b: [] }; buf = ''; add(nd); stack.push(nd.b); i++; continue; }
      if (ch === '}') { flush(); pend = false; if (stack.length > 1) stack.pop(); i++; continue; }
      buf += ch; i++;
    }
    flush();
    const first = h => plain((h.match(/^[A-Za-zÀ-ÿ_]\w*/) || [''])[0]);
    function out(list, d) {
      const pad = '    '.repeat(d), lines = []; let prevBlock = false, prevCom = false;
      for (const nd of list) {
        if (nd.blank) { if (lines.length && lines[lines.length - 1] !== '') lines.push(''); continue; }
        const senao = nd.b && /^sen[aã]o\b/i.test(nd.h) && lines.length && /\}$/.test(lines[lines.length - 1]);
        // no nível de fora, deixa uma linha em branco entre os blocos
        if (d === 0 && lines.length && lines[lines.length - 1] !== '' && !senao && (prevBlock || (nd.b && !prevCom))) lines.push('');
        let text;
        if (nd.com) text = [pad + nd.com];
        else if (!nd.b) text = [pad + nd.h + (nd.c ? '  ' + nd.c : '')];
        else {
          const kids = nd.b.filter(x => !x.blank), head = nd.h ? nd.h + ' {' : '{';
          const one = kids.length === 1 && !kids[0].b && !kids[0].com && !kids[0].c && !CONT.has(first(nd.h)) && (pad + head + kids[0].h).length <= 60;
          if (!kids.length) text = [pad + head + ' }'];
          else if (one) text = [pad + head + ' ' + kids[0].h + ' }' + (nd.c ? '  ' + nd.c : '')];
          else text = [pad + head + (nd.c ? '  ' + nd.c : ''), ...out(nd.b, d + 1), pad + '}'];
        }
        if (senao) { const last = lines.pop(); text[0] = last + ' ' + text[0].trimStart(); }
        lines.push(...text); prevBlock = !!nd.b; prevCom = !!nd.com;
      }
      while (lines.length && lines[lines.length - 1] === '') lines.pop();
      return lines;
    }
    return out(root, 0).join('\n') + '\n';
  }

  window.Zelt = { compile, hl, arrumar, CORES, ANIMS, FONTES, ELEM, PROPS, KW, TAMS, SOMBRAS, CABW, TEMAS, TIPOS };
})();
