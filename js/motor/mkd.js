// Formato MKD (Markdown adaptado a NoteApp): análisis del texto, vista limpia y vista sucia.
// ===== Formato MKD (Markdown adaptado a NoteApp) =====
// Escapar: \ delante de un signo lo muestra tal cual. Código en frase: `x`. Bloque de código: `` o ```.
// Copiable: 'x' (en una frase o en una línea entera). Bloque copiable: ''. Menciones: =Nombre sin nada pegado
// delante (salvo * ~ o la comilla de un copiable).
// Los formatos de línea se combinan: anotación > punto de lista (- / 1.) > título (#), en cualquier orden entre
// lista y título (1. ## x o ## 1. x), y dentro de un punto de lista puede ir una anotación (- > x).
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const ESC_CH = /[!-\/:-@\[-`{-~’‘]/;
const BOX_W = { True: true, False: false, x: true, X: true, ' ': false };
const isQ = c => c === "'" || c === '’' || c === '‘';
// Casillas-entidad: ([True] Nombre) o ([False] Nombre) en el texto crean una entidad True/False llamada Nombre.
const FLAG_NAME = new RegExp('^[' + NAME_START + '][' + ID_CH + ']*$');
const FLAG_HINT = /\(\[(?:True|False)\]/;
// Casillas-entidad de una lista de líneas (no dentro de bloques de código): [{ name, on }].
function lineFlags(lines) {
  if (!Array.isArray(lines) || !lines.some(l => FLAG_HINT.test(String(l.text || '')))) return [];
  const bi = blockInfo(lines), out = [];
  lines.forEach((l, i) => {
    const t = String(l.text || ''); if (!FLAG_HINT.test(t) || (bi[i] && bi[i].kind === 'code')) return;
    mdScan(t, 0, t.length).atoms.forEach(at => { if (at.kind === 'box' && at.name) out.push({ name: at.name, on: at.on }); });
  });
  return out;
}
// Casillas-entidad de una hoja: su texto y sus entidades de texto.
// También las de los campos añadidos (hoja.campos, ver js/motor/campos.js): todos los campos de una hoja son la misma hoja.
const sheetFlags = x => !x ? [] : lineFlags(x.lines).concat(...camposLineas(x).map(lineFlags), ...(x.entities || []).filter(e => e.type === 'text').map(e => lineFlags(e.lines)));
function safeUrl(u, img) {
  u = String(u || '').trim(); if (!u) return null;
  if (/^www\./i.test(u)) u = 'https://' + u;
  if (/^(https?:|mailto:)/i.test(u) || (img && /^data:image\//i.test(u))) return u;
  return /^[a-z][a-z0-9+.-]*:/i.test(u) || /^\/\//.test(u) ? null : u;
}
// Copiable dentro de una frase: 'x'. Normas para no confundirlo con un apóstrofo o unas comillas sueltas:
// - la comilla que abre va al principio o tras un espacio, un paréntesis o un signo de formato (* ~), y justo
//   detrás tiene algo que no es un espacio;
// - la que cierra va justo detrás de algo que no es un espacio, y después solo puede haber el final, un espacio
//   o un signo de puntuación.
// Así don't, l'aigua o 2'5 nunca abren ni cierran nada. Para ver una comilla tal cual: \'. Dentro de un
// copiable no hay otro copiable. w: texto de mdScan (con los escapes y el código ya ocultos).
const CHIP_PRE = /[\s(\[{"«¿¡*~_]/, CHIP_POST = /[\s.,;:!?)\]}"»*~_…]/;
function chipsIn(w, a, b) {
  const out = [];
  for (let i = a; i < b; i++) {
    if (!isQ(w[i]) || (i > 0 && !CHIP_PRE.test(w[i - 1])) || i + 1 >= b || /\s/.test(w[i + 1]) || isQ(w[i + 1])) continue;
    let close = -1;
    for (let j = i + 2; j < b; j++) if (isQ(w[j]) && !/\s/.test(w[j - 1]) && (j + 1 >= b || CHIP_POST.test(w[j + 1]))) { close = j; break; }
    if (close < 0) continue;
    out.push({ s: i, e: close + 1 }); i = close;
  }
  return out;
}
// ¿El texto entre a y b es entero un solo copiable 'x'? (línea o celda copiable)
function wholeChip(t, a, b) {
  if (b - a < 3 || !isQ(t[a]) || !isQ(t[b - 1])) return false;
  const c = chipsIn(mdScan(t, a, b).w, a, b)[0];
  return !!c && c.s === a && c.e === b;
}
// Analiza el texto entre a y b: qué signos se ocultan, cuáles son literales y dónde hay casillas, menciones, enlaces e imágenes.
// chips: buscar también copiables en la frase ('x'); no se buscan dentro de un copiable ni en la vista sucia.
function mdScan(text, a, b, chips) {
  const n = text.length, cat = new Uint8Array(n); // 0 normal · 1 signo escapado · 2 oculto · 3 código
  for (let i = a; i < b; i++) {
    const c = text[i];
    if (c === '\\' && i + 1 < b && ESC_CH.test(text[i + 1])) { cat[i] = 2; cat[i + 1] = 1; i++; continue; }
    if (c === '`') {
      let j = i; while (j < b && text[j] === '`') j++;
      if (j - i === 1) {
        let k = j, close = -1;
        while (k < b) { if (text[k] === '`') { let r = k; while (r < b && text[r] === '`') r++; if (r - k === 1) { close = k; break; } k = r; } else k++; }
        if (close > j) { cat[i] = 2; cat[close] = 2; for (let q = j; q < close; q++) cat[q] = 3; i = close; continue; }
      }
      i = j - 1;
    }
  }
  let w = '';
  for (let i = 0; i < n; i++) w += i < a || i >= b ? ' ' : cat[i] === 1 || cat[i] === 3 ? '' : cat[i] === 2 ? '' : text[i];
  const atoms = [], taken = new Uint8Array(n);
  let seg = w.slice(a, b);
  const free = (s, e) => { for (let q = s; q < e; q++) if (taken[q]) return false; return true; };
  const take = at => { for (let q = at.s; q < at.e; q++) taken[q] = 1; atoms.push(at); };
  let m;
  const LINK = /(!?)\[([^\[\]]*)\]\(([^()\s]*)\)/g;
  while ((m = LINK.exec(seg))) {
    const s = a + m.index, e = s + m[0].length, img = !!m[1], ls = s + m[1].length + 1, le = ls + m[2].length;
    const url = safeUrl(text.slice(le + 2, e - 1), img);
    if (!url || (!img && !m[2].trim())) continue;
    take({ s, e, kind: img ? 'img' : 'link', url, ls, le });
  }
  // Copiables en la frase: un enlace puede ir dentro de un copiable, pero no cruzarlo ni contenerlo.
  const chipList = [], opens = new Set();
  if (chips) chipsIn(w, a, b).forEach(c => {
    if (atoms.some(l => l.e > c.s && l.s < c.e && !(l.s >= c.s && l.e <= c.e))) return;
    cat[c.s] = 2; cat[c.e - 1] = 2; opens.add(c.s);
    chipList.push({ s: c.s, e: c.e, kind: 'chip', cs: c.s + 1, ce: c.e - 1 });
  });
  if (chipList.length) { const ww = w.split(''); chipList.forEach(c => { ww[c.s] = ''; ww[c.e - 1] = ''; }); w = ww.join(''); seg = w.slice(a, b); }
  const GRP = /\(\[(True|False|x|X| )\]([^)]*)\)/g;
  while ((m = GRP.exec(seg))) {
    const s = a + m.index, e = s + m[0].length; if (!free(s, e)) continue;
    const ts = s + 1, te = ts + m[1].length + 2, data = m[2], lead = data.length - data.replace(/^\s+/, '').length, trail = data.length - data.replace(/\s+$/, '').length;
    cat[s] = 2; cat[e - 1] = 2;
    // ([True] Nombre) / ([False] Nombre): si el texto es un nombre válido (sin espacios), la casilla es una entidad True/False con ese nombre.
    const name = (m[1] === 'True' || m[1] === 'False') && FLAG_NAME.test(data.trim()) ? data.trim() : null;
    if (name) { for (let q = te; q < e - 1; q++) cat[q] = 2; take({ s: ts, e: te, kind: 'box', on: BOX_W[m[1]], mr: '0px', grp: true, ps: s, pe: e - 1, name }); continue; }
    for (let q = te; q < te + lead; q++) cat[q] = 2;
    if (data.trim()) for (let q = e - 1 - trail; q < e - 1; q++) cat[q] = 2;
    take({ s: ts, e: te, kind: 'box', on: BOX_W[m[1]], mr: data.trim() ? '10px' : '0px', grp: true, ps: s, pe: e - 1 });
  }
  const BOX = /\[(True|False|x|X| )\]/g;
  while ((m = BOX.exec(seg))) { const s = a + m.index, e = s + m[0].length; if (free(s, e)) take({ s, e, kind: 'box', on: BOX_W[m[1]], mr: '0px' }); }
  const MEN = new RegExp(ENT.source, 'g');
  while ((m = MEN.exec(seg))) {
    const s = a + m.index, e = s + m[0].length, pc = s > a ? w[s - 1] : '';
    if (pc && !/[\s*~_]/.test(pc) && !opens.has(s - 1)) continue;
    // _=Precio_ (mención en color): el _ del final no es parte del nombre, salvo que exista una entidad que se
    // llame así de verdad (=Precio_).
    let name = m[1] || m[2], e2 = e;
    if (!m[1] && /_$/.test(name)) { const base = name.replace(/_+$/, ''); if (base && !(RESOLVE.has && RESOLVE.has(name))) { e2 = e - (name.length - base.length); name = base; } }
    if (free(s, e2)) take({ s, e: e2, kind: 'ent', name });
  }
  atoms.push(...chipList);
  atoms.sort((x, y) => x.s - y.s);
  let w2 = '';
  for (let i = 0; i < n; i++) w2 += taken[i] ? '' : w[i];
  // wOut: como w2, pero con cada copiable opaco, para que una negrita de fuera no lo pueda cruzar
  // (**'x'** sí: el copiable entero va en negrita). Dentro del copiable se usa w2.
  let wOut = w2;
  if (chipList.length) { const ww = w2.split(''); chipList.forEach(c => { for (let q = c.s; q < c.e; q++) ww[q] = ''; }); wOut = ww.join(''); }
  return { text, cat, atoms, w, w2, wOut };
}
// Formato en una frase: *cursiva* **negrita** ***ambas*** ~~tachado~~ _color_ (texto en el color principal, verde).
// El _ solo da color si no está pegado a una letra o número por fuera (como en Markdown): así los nombres con
// guion bajo (Por_Persona, mi_archivo_nuevo) nunca se colorean. Para ver un _ tal cual: \_.
const FMT = /(\*{1,3})(?=[^\s*])([^]*?[^\s*])\1(?!\*)|~~(?=[^\s~])([^]*?[^\s~])~~|(?<![\p{L}\p{N}_])_(?=[^\s_])([^]*?[^\s_])_(?![\p{L}\p{N}_])/gu;
function mdFmt(sc, s, e, f, W, out) {
  const re = new RegExp(FMT.source, FMT.flags), str = W.slice(s, e); let last = 0, m;
  while ((m = re.exec(str))) {
    if (m.index > last) mdLeaf(sc, s + last, s + m.index, f, out);
    if (m[1]) { const L = m[1].length, is = s + m.index + L; mdFmt(sc, is, is + m[2].length, { ...f, b: f.b || L >= 2, i: f.i || L !== 2 }, W, out); }
    else if (m[3] !== undefined) { const is = s + m.index + 2; mdFmt(sc, is, is + m[3].length, { ...f, s: true }, W, out); }
    else { const is = s + m.index + 1; mdFmt(sc, is, is + m[4].length, { ...f, c: true }, W, out); }
    last = m.index + m[0].length;
  }
  if (last < str.length) mdLeaf(sc, s + last, e, f, out);
}
function mdLeaf(sc, s, e, f, out) {
  let i = s;
  for (const at of sc.atoms) {
    if (at.s < i || at.e > e) continue;
    if (at.s > i) mdText(sc, i, at.s, f, out);
    if (at.kind === 'link') { const k = out.length; mdFmt(sc, at.ls, at.le, f, sc.w, out); for (let j = k; j < out.length; j++) if (out[j].t === 'text') out[j].href = at.url; }
    else if (at.kind === 'img') out.push({ t: 'img', src: at.url, alt: sc.text.slice(at.ls, at.le), off: at.s });
    else if (at.kind === 'box') out.push({ t: 'box', on: at.on, off: at.s, mr: at.mr, name: at.name || '' });
    else if (at.kind === 'chip') {
      // Copiable en la frase: chipopen (borde izquierdo), su contenido con formato y chipbtn (botón de copiar).
      out.push({ t: 'chipopen', off: at.s, cs: at.cs, ce: at.ce });
      const k = out.length; mdFmt(sc, at.cs, at.ce, f, sc.w2, out);
      for (let j = k; j < out.length; j++) out[j].chip = true;
      out.push({ t: 'chipbtn', off: at.ce, cs: at.cs, ce: at.ce });
    }
    else out.push({ t: 'ent', name: at.name, off: at.s, b: f.b, i: f.i, s: f.s, c: f.c });
    i = at.e;
  }
  if (i < e) mdText(sc, i, e, f, out);
}
function mdText(sc, s, e, f, out) {
  let i = s;
  while (i < e) {
    if (sc.cat[i] === 2) { i++; continue; }
    const code = sc.cat[i] === 3; let j = i + 1;
    while (j < e && sc.cat[j] !== 2 && (sc.cat[j] === 3) === code) j++;
    // esc: el primer carácter era un signo escapado con \ (cada signo escapado empieza su propio trozo,
    // porque la barra oculta corta el trozo anterior). Lo usa mdSegsOut para conservar la barra en Markdown.
    out.push({ t: code ? 'code' : 'text', text: sc.text.slice(i, j), off: i, b: f.b, i: f.i, s: f.s, c: f.c, esc: sc.cat[i] === 1 });
    i = j;
  }
}
// Vista sucia: el texto tal cual, coloreando casillas, menciones y la barra de escapar.
function rawSegs(text) {
  const sc = mdScan(text, 0, text.length), out = [], pink = new Set();
  sc.atoms.forEach(at => { if (at.grp) { pink.add(at.ps); pink.add(at.pe); } });
  // Texto normal: sin color propio (hereda el de la línea: texto MKD, título o título 6; ver MKD_TEXTO en js/app/lineas.js)
  const col = i => pink.has(i) ? PINK : sc.cat[i] === 2 && text[i] === '\\' ? DIM : 'inherit';
  const run = (s, e) => { let i = s; while (i < e) { const c = col(i); let j = i + 1; while (j < e && col(j) === c) j++; out.push({ t: 'text', text: text.slice(i, j), off: i, color: c }); i = j; } };
  let i = 0;
  for (const at of sc.atoms) {
    if (at.s > i) run(i, at.s);
    if (at.kind === 'box') out.push({ t: 'text', text: text.slice(at.s, at.e), off: at.s, color: TOKEN });
    else if (at.kind === 'ent') out.push({ t: 'ent', name: at.name, off: at.s, raw: true });
    else run(at.s, at.e);
    i = at.e;
  }
  if (i < text.length) run(i, text.length);
  return out;
}
const LI = /^( *)(-|\*|\+|\d{1,9}[.)]) (.*)$/;
const TSEP = /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
function cellsOf(t) {
  const cuts = [], r = t.replace(/\s+$/, '').length, cells = [];
  for (let i = 0; i < r; i++) { if (t[i] === '\\') { i++; continue; } if (t[i] === '|') cuts.push(i); }
  for (let k = 0; k < cuts.length; k++) {
    const s = cuts[k] + 1, e = k + 1 < cuts.length ? cuts[k + 1] : r;
    if (k + 1 === cuts.length && s >= r) break;
    let x = s, y = e; while (x < y && /\s/.test(t[x])) x++; while (y > x && /\s/.test(t[y - 1])) y--;
    cells.push({ s: x, e: y });
  }
  return cells;
}
// Formato propio de una celda de tabla. Dentro de una celda funciona el formato de una frase (negrita,
// menciones, `código`, casillas, enlaces…) y, además, la celda entera puede usar los formatos de línea:
// copiable 'x' (o ''x''), bloque de código ``x`` (o ```x```), título # x, punto de lista - x / 1. x,
// anotación > x y línea separadora --- / ***. Devuelve { kind, s, e } con la parte visible (sin los signos).
// kind: 'p' normal · 'copy' · 'code' · 'h' (lvl) · 'li' (li 'ul'|'ol', n) · 'quote' · 'hr'.
function mdCellInfo(t, c) {
  const s = c.s, e = c.e, x = t.slice(s, e), trim = (a, b) => { while (a < b && /\s/.test(t[a])) a++; while (b > a && /\s/.test(t[b - 1])) b--; return [a, b]; };
  let m;
  if (/^(-{3,}|\*{3,})$/.test(x)) return { kind: 'hr', s: e, e };
  for (const fl of [3, 2]) {
    const f = '`'.repeat(fl);
    if (x.length > fl * 2 && x.startsWith(f) && x.endsWith(f) && x.slice(fl, -fl).trim()) { const [a, b] = trim(s + fl, e - fl); return { kind: 'code', s: a, e: b }; }
  }
  if (x.length >= 5 && isQ(x[0]) && isQ(x[1]) && isQ(x[x.length - 1]) && isQ(x[x.length - 2]) && x.slice(2, -2).trim()) { const [a, b] = trim(s + 2, e - 2); return { kind: 'copy', s: a, e: b }; }
  if (!isQ(x[1]) && wholeChip(t, s, e)) { const [a, b] = trim(s + 1, e - 1); return { kind: 'copy', s: a, e: b }; }
  if ((m = /^(>(?: ?>)*) /.exec(x))) return { kind: 'quote', s: s + m[0].length, e };
  if ((m = /^(#{1,6}) /.exec(x))) return { kind: 'h', lvl: m[1].length, s: s + m[0].length, e };
  if ((m = LI.exec(x)) && m[1] === '') return { kind: 'li', li: m[2] === '-' || m[2] === '*' || m[2] === '+' ? 'ul' : 'ol', n: parseInt(m[2], 10), s: s + m[2].length + 1, e };
  return { kind: 'p', s, e };
}
// Texto de una celda de código: dentro de una tabla, | se escribe \| (si no, partiría la celda).
const cellCode = (t, ci) => t.slice(ci.s, ci.e).replace(/\\\|/g, '|');
// Formatos de línea que se combinan (sin la anotación de fuera): punto de lista y título en cualquier orden
// (1. ## x · ## 1. x) y, dentro de un punto de lista, una anotación (- > x, - > ## x). inQ: ya está dentro
// de una anotación (no se pone otra dentro). Devuelve { li: 'ul'|'ol'|null, lvl, n, h, iq, start }.
const QRX = /^(>(?: ?>)*)( |$)/;
function lineForm(x, inQ) {
  const f = { li: null, lvl: 0, n: 0, h: 0, iq: 0, start: 0 }; let m, p = 0;
  const head = () => { if ((m = /^(#{1,6}) /.exec(x.slice(p)))) { f.h = m[1].length; p += m[0].length; return true; } return false; };
  const list = () => {
    if (!(m = LI.exec(x.slice(p)))) return false;
    f.li = m[2] === '-' || m[2] === '*' || m[2] === '+' ? 'ul' : 'ol'; f.lvl = Math.min(6, Math.floor(m[1].length / 2)); f.n = parseInt(m[2], 10);
    p += m[1].length + m[2].length + 1; return true;
  };
  if (head()) list();
  else if (list()) {
    if (!inQ && (m = QRX.exec(x.slice(p)))) { f.iq = (m[1].match(/>/g) || []).length; p = Math.min(x.length, p + m[0].length); }
    head();
  }
  f.start = p; return f;
}
function blockInfo(lines) {
  const n = lines.length, out = new Array(n), rtrim = t => t.replace(/\s+$/, '');
  const trail = (r, fn) => { let k = 0; while (k < r.length && fn(r[r.length - 1 - k])) k++; return k; };
  const tick = c => c === '`';
  for (let i = 0; i < n; i++) {
    const t = lines[i].text; let m;
    const fk = t.startsWith('``') ? 'code' : isQ(t[0]) && isQ(t[1]) ? 'copy' : null;
    if (fk) {
      const fl = fk === 'code' && t.startsWith('```') ? 3 : 2, is = fk === 'code' ? tick : isQ, r = rtrim(t), tl = trail(r, is);
      if (r.length >= fl + 2 && tl >= 2 && r.length - tl >= fl) { out[i] = { kind: fk, pos: 'single', start: fl, end: r.length - Math.min(tl, fl), from: i, to: i }; continue; }
      let j = i + 1; while (j < n && trail(rtrim(lines[j].text), is) < 2) j++;
      if (j < n) {
        const lang = fl === 3 && /^[\w+#.-]*$/.test(t.slice(3).trim());
        for (let k = i; k <= j; k++) {
          const tk = lines[k].text, rk = rtrim(tk);
          out[k] = { kind: fk, pos: k === i ? 'first' : k === j ? 'last' : 'mid', start: k === i ? (lang ? tk.length : fl) : 0, end: k === j ? Math.max(k === i ? fl : 0, rk.length - Math.min(trail(rk, is), fk === 'code' ? 3 : 2)) : tk.length, from: i, to: j };
          if (k === i && lang) out[k].end = tk.length;
        }
        i = j; continue;
      }
    }
    // Línea copiable: la línea entera es un solo 'x' (si hay varios, como en 'Casa' y 'Coche', son copiables en la frase).
    if (isQ(t[0]) && !isQ(t[1])) { const r = rtrim(t); if (wholeChip(r, 0, r.length)) { out[i] = { kind: 'copy', pos: 'single', start: 1, end: r.length - 1, from: i, to: i }; continue; } }
    if (t[0] === '|' && i + 1 < n && TSEP.test(lines[i + 1].text) && lines[i + 1].text.includes('-')) {
      const head = cellsOf(t), sep = lines[i + 1].text, ncol = Math.max(1, head.length);
      const aligns = cellsOf(sep).map(c => { const x = sep.slice(c.s, c.e); return /^:.*:$/.test(x) ? 'center' : /:$/.test(x) ? 'right' : 'left'; });
      // Ancho de cada columna (6.5.2.0): con un solo guion (-, :-, -:, :-:) se ajusta a su contenido; con dos o más,
      // como siempre, se reparte el ancho. Los dos puntos solo alinean (no cuentan como guiones).
      const fits = cellsOf(sep).map(c => (sep.slice(c.s, c.e).match(/-/g) || []).length === 1);
      let j = i + 2; while (j < n && lines[j].text[0] === '|') j++;
      for (let k = i; k < j; k++) out[k] = k === i + 1 ? { kind: 'tsep', from: i, to: j - 1, ncol, fits } : { kind: 'trow', head: k === i, cells: k === i ? head : cellsOf(lines[k].text), ncol, aligns, fits, last: k === j - 1, from: i, to: j - 1 };
      i = j - 1; continue;
    }
    if (/^(-{3,}|\*{3,})\s*$/.test(t)) out[i] = { kind: 'hr' };
    else if ((m = QRX.exec(t))) {
      // Anotación: dentro también se aceptan títulos, listas (y títulos dentro de ellas) y líneas separadoras.
      const q = { kind: 'quote', lvl: (m[1].match(/>/g) || []).length, start: Math.min(m[0].length, t.length), end: t.length }, in2 = t.slice(q.start);
      if (/^(-{3,}|\*{3,})\s*$/.test(in2)) q.hr = true;
      else { const f = lineForm(in2, true); if (f.h) q.h = f.h; if (f.li) { q.li = f.li; q.ilvl = f.lvl; q.n = f.n; } q.start += f.start; }
      out[i] = q;
    }
    else {
      const f = lineForm(t, false);
      out[i] = f.li ? { kind: f.li, lvl: f.lvl, start: f.start, end: t.length, n: f.n, h: f.h, iq: f.iq } : { kind: 'p' };
    }
  }
  let cnt = [], qcnt = [];
  out.forEach((b, i) => {
    // Anotación dentro de un punto de lista (- > x): primera y última línea seguidas, para sus márgenes.
    if (b.iq) { const pv = out[i - 1], nx = out[i + 1]; b.iqFirst = !(pv && pv.iq); b.iqLast = !(nx && nx.iq); }
    if (b.kind === 'quote') {
      b.first = !(out[i - 1] && out[i - 1].kind === 'quote'); b.last = !(out[i + 1] && out[i + 1].kind === 'quote');
      if (b.first) qcnt = [];
      if (b.li) { qcnt = qcnt.slice(0, b.ilvl + 1); if (b.li === 'ol') { b.num = qcnt[b.ilvl] != null ? qcnt[b.ilvl] + 1 : b.n; qcnt[b.ilvl] = b.num; } else qcnt[b.ilvl] = null; } else qcnt = [];
    }
    if (b.kind === 'ul' || b.kind === 'ol') {
      cnt = cnt.slice(0, b.lvl + 1);
      if (b.kind === 'ol') { b.num = cnt[b.lvl] != null ? cnt[b.lvl] + 1 : b.n; cnt[b.lvl] = b.num; } else cnt[b.lvl] = null;
    } else cnt = [];
  });
  return out;
}
const plainOf = segs => segs.map(s => s.t === 'text' || s.t === 'code' ? s.text : s.t === 'ent' ? resolveEntity(s.name) : s.t === 'box' ? (s.on ? '[x]' : '[ ]') + (s.mr === '10px' ? ' ' : '') : s.t === 'img' ? s.alt : '').join('');
// noChip: dentro de un copiable (línea o bloque) no se buscan copiables en la frase.
function cleanSegs(text, start, end, noChip) {
  const a = start || 0, b = end == null ? text.length : end, out = [];
  if (b <= a) return out;
  const sc = mdScan(text, a, b, !noChip);
  mdFmt(sc, a, b, {}, sc.wOut, out);
  return out;
}
// Formato dentro de un bloque copiable ('x' o ''): cada línea puede ser título, punto de lista, anotación o
// línea separadora, igual que fuera del bloque (el código `` no: ahí todo se ve tal cual). Devuelve, para cada
// línea del bloque (de b.from a b.to), su texto interior (sin las comillas) y su forma, como en blockInfo:
// { kind: 'p' | 'hr' | 'quote' | 'ul' | 'ol', text, start, end }; en 'p', h = nivel del título (0 si no lo es).
function copyInner(lines, bi, b) {
  const txt = [];
  for (let k = b.from; k <= b.to; k++) { const bk = bi[k], t = String(lines[k].text || ''); txt.push(t.slice(bk.start, Math.max(bk.start, bk.end))); }
  return blockInfo(txt.map(text => ({ text }))).map((x, i) => {
    const text = txt[i];
    if (x.kind === 'hr' || x.kind === 'quote' || x.kind === 'ul' || x.kind === 'ol') return { ...x, text };
    const p = parseLine(text); return { kind: 'p', h: p.level, start: p.start, end: text.length, text };
  });
}
// Texto que se copia de una línea de un bloque copiable: lo que se ve (valor de las menciones, sin los signos
// de formato). Los puntos de lista conservan su "- " o "1. " y la línea separadora se copia como ---.
// Texto que se copia de una línea de un bloque copiable con «Copiar texto plano»: ver plainLine (más abajo).
const copyPlainLine = ib => plainLine(ib.text, ib, true);
// Conversión única de notas antiguas: el cuadro copiable pasó de `` a ''.
function mkdMigrate(lines) {
  const out = lines.map(l => ({ ...l })), n = out.length, ends = t => /``\s*$/.test(t), fix = t => t.replace(/``(\s*)$/, "''$1");
  for (let i = 0; i < n; i++) {
    const t = String(out[i].text || ''); if (!t.startsWith('``')) continue;
    if (t.length >= 4 && ends(t.slice(2))) { out[i].text = "''" + fix(t.slice(2)); continue; }
    let j = i + 1; while (j < n && !ends(String(out[j].text || ''))) j++;
    if (j < n) { out[i].text = "''" + t.slice(2); out[j].text = fix(out[j].text); i = j; }
  }
  return out;
}

// Conversión de las notas antiguas al formato MKD actual (se usa al cargar).
const mkdMigNotes = notes => (notes || []).map(n => ({ ...n, sheets: (n.sheets || []).map(x => ({ ...x, lines: Array.isArray(x.lines) ? mkdMigrate(x.lines) : x.lines, entities: (x.entities || []).map(e => e.type === 'text' && Array.isArray(e.lines) ? { ...e, lines: mkdMigrate(e.lines) } : e) })) }));

// ===== Exportar a Markdown estándar (botón de la barra superior del panel de texto) =====
// Reconstruye el texto de una hoja en Markdown que se pueda abrir en cualquier programa:
// - Las menciones se cambian por su valor (no por su ruta), igual que al copiar un cuadro copiable.
// - El bloque de código `` se cambia a ``` (Markdown estándar solo entiende tres o más comillas invertidas,
//   y si está en una sola línea se reparte en tres líneas, porque así lo exige el formato).
// - `_` nunca es formato en MKD (lo usan los nombres de entidad), así que se escapa como \_ para que
//   Markdown no lo confunda con cursiva.
// - El valor de una mención es un dato, no un formato: se escapan en él los símbolos de Markdown
//   (\ ` * _ ~ [ ] |) para que se vea tal cual, aunque contenga alguno de esos caracteres.
// - Cada línea de MKD es una línea aparte (no se juntan en párrafos como en Markdown): se separan con una
//   línea en blanco. Esto también evita que una línea --- justo debajo de un párrafo se confunda con un
//   título (en Markdown, un guion debajo de un párrafo lo convierte en título si no hay nada en medio).
// - Las casillas [True]/[False]/[x]/[ ] no tienen equivalente exacto fuera de una lista, así que se dejan
//   como texto [x] / [ ] (se ven igual, pero no son interactivas).
// - Lo copiable ('x' / '') no existe en Markdown estándar: se exporta como texto normal, con su valor y su
//   formato (igual que se ve en la app, también títulos, listas, anotaciones y separadores), sin las comillas.
const MD_ESC_VAL = /([\\`*_~\[\]|])/g;
const mdEscVal = t => String(t == null ? '' : t).replace(MD_ESC_VAL, '\\$1');
const mdEscUnderscore = t => String(t == null ? '' : t).replace(/_/g, '\\_');
// Signos que Markdown permite escapar con \ (puntuación ASCII). Las comillas curvas ’ ‘ no: allí la barra se vería.
const MD_PUNCT = /[!-\/:-@\[-`{-~]/;
// Envuelve el texto con los símbolos de formato (**, *, ~~), dejando fuera los espacios de los bordes
// (si no, Markdown no los reconoce como negrita/cursiva: "**texto **" no cierra la negrita).
function mdWrap(text, mark) {
  const m = /^(\s*)([^]*?)(\s*)$/.exec(text);
  return m[2] ? m[1] + mark + m[2] + mark + m[3] : text;
}
// Valla de comillas invertidas para un bloque o un código en una frase: más larga que la racha más larga
// que tenga el propio texto, para que no se cierre antes de tiempo.
function mdFence(text) {
  let max = 0, cur = 0;
  for (const c of String(text)) { if (c === '`') { cur++; if (cur > max) max = cur; } else cur = 0; }
  return '`'.repeat(Math.max(3, max + 1));
}
// Reconstruye el texto Markdown de una lista de "segs" (de cleanSegs): resuelve menciones, convierte
// casillas e imágenes, y aplica negrita/cursiva/tachado. esc = también escapar | (celda de tabla).
function mdSegsOut(segs, esc) {
  return segs.map(sg => {
    if (sg.t === 'chipopen' || sg.t === 'chipbtn') return "'"; // copiable en la frase: se conservan sus comillas
    if (sg.t === 'box') return (sg.on ? '[x]' : '[ ]') + (sg.mr === '10px' ? ' ' : '');
    if (sg.t === 'img') return '![' + (sg.alt || '') + '](' + sg.src + ')';
    if (sg.t === 'code') {
      const fence = mdFence(sg.text), pad = /^`|`$/.test(sg.text) ? ' ' : '';
      let o = fence + pad + sg.text + pad + fence;
      if (sg.b && sg.i) o = mdWrap(o, '***'); else if (sg.b) o = mdWrap(o, '**'); else if (sg.i) o = mdWrap(o, '*');
      if (sg.s) o = mdWrap(o, '~~');
      return o;
    }
    let text = sg.t === 'ent' ? mdEscVal(resolveEntity(sg.name)) : mdEscUnderscore(sg.text);
    if (esc) text = text.replace(/\|/g, '\\|');
    // Signo escapado en MKD (\*, \#, \[True]…): se mantiene la barra para que en Markdown también se vea
    // tal cual (si no, \*hola\* saldría en cursiva). _ y | ya llevan su barra por las líneas de arriba.
    const c0 = sg.t === 'text' && sg.esc ? sg.text[0] : '';
    if (c0 && c0 !== '_' && !(esc && c0 === '|') && MD_PUNCT.test(c0)) text = '\\' + text;
    if (sg.b && sg.i) text = mdWrap(text, '***'); else if (sg.b) text = mdWrap(text, '**'); else if (sg.i) text = mdWrap(text, '*');
    if (sg.s) text = mdWrap(text, '~~');
    return sg.href ? '[' + text + '](' + sg.href + ')' : text;
  }).join('');
}
// Convierte una línea (ya clasificada por blockInfo) a su línea de Markdown.
// nc: la línea está dentro de un copiable (sin copiables en la frase). Los formatos combinados se escriben en el
// orden de Markdown: anotación > punto de lista > anotación dentro del punto > título (## 1. x sale como 1. ## x).
function mdOneLine(text, b, nc) {
  if (b.kind === 'hr') return '---';
  const hd = h => h ? '#'.repeat(h) + ' ' : '';
  if (b.kind === 'p') {
    const p = parseLine(text), body = mdSegsOut(cleanSegs(text, p.start, text.length, nc), false);
    return hd(p.level) + body;
  }
  if (b.kind === 'ul' || b.kind === 'ol') {
    const body = mdSegsOut(cleanSegs(text, b.start, b.end, nc), false);
    return '  '.repeat(b.lvl) + (b.kind === 'ul' ? '- ' : b.num + '. ') + (b.iq ? '> '.repeat(b.iq) : '') + hd(b.h) + body;
  }
  // anotación (quote)
  const pre = '> '.repeat(b.lvl);
  if (b.hr) return pre.trimEnd() + ' ---';
  return pre + (b.li ? '  '.repeat(b.ilvl) + (b.li === 'ul' ? '- ' : b.num + '. ') : '') + hd(b.h) + mdSegsOut(cleanSegs(text, b.start, b.end, nc), false);
}
// Convierte una celda de tabla a Markdown. Markdown no tiene títulos, listas, anotaciones ni copiables dentro
// de una tabla: el título se exporta en negrita y el resto como texto normal (sin las comillas del copiable).
function mdCellOut(t, cell) {
  const ci = mdCellInfo(t, cell);
  if (ci.kind === 'hr') return '\\-\\-\\-';
  if (ci.kind === 'code') { const raw = t.slice(ci.s, ci.e), fence = '`'.repeat(Math.max(1, (raw.match(/`+/g) || []).reduce((a, r) => Math.max(a, r.length + 1), 1))), pad = /^`|`$/.test(raw) ? ' ' : ''; return fence + pad + raw + pad + fence; }
  const body = mdSegsOut(cleanSegs(t, ci.s, ci.e, ci.kind === 'copy'), true);
  if (ci.kind === 'h') return mdWrap(body, '**');
  if (ci.kind === 'li') return (ci.li === 'ul' ? '- ' : ci.n + '. ') + body;
  return body;
}
// Exporta una lista de líneas MKD (sheet.lines) a un texto en Markdown estándar.
// nc + bi: para exportar el interior de un copiable (sin copiables en la frase, con sus líneas ya clasificadas).
function mdExportText(lines, nc, bi0) {
  if (!Array.isArray(lines) || !lines.length) return '';
  const bi = bi0 || blockInfo(lines), n = lines.length, out = [];
  let i = 0, prevB = null;
  const pushBlank = () => { if (out.length) out.push(''); };
  const quoteSep = lvl => Array.from({ length: Math.max(1, lvl) }, () => '>').join(' ');
  while (i < n) {
    const b = bi[i];
    if (b.kind === 'code' || b.kind === 'copy') {
      const from = b.from, to = b.to, blk = [];
      if (b.kind === 'copy') copyInner(lines, bi, b).forEach(ib => blk.push(mdOneLine(ib.text, ib, true)));
      else for (let k = from; k <= to; k++) { const bk = bi[k], t = lines[k].text; blk.push(t.slice(bk.start, Math.max(bk.start, bk.end))); }
      pushBlank();
      if (b.kind === 'code') { const fence = mdFence(blk.join('\n')); out.push(fence, ...blk, fence); }
      else blk.forEach((t, k) => { if (k) out.push(''); out.push(t); });
      prevB = bi[to]; i = to + 1; continue;
    }
    if (b.kind === 'tsep') { i++; continue; }
    if (b.kind === 'trow') {
      const from = b.from, to = b.to, head = bi[from];
      pushBlank();
      for (let k = from; k <= to; k++) {
        const bk = bi[k];
        if (bk.kind === 'tsep') {
          // Se conserva un solo guion en las columnas ajustadas a su contenido (Markdown lo admite).
          const cells = (head.aligns || []).map((al, c) => { const g = head.fits && head.fits[c] ? '-' : '---'; return al === 'center' ? ':' + g + ':' : al === 'right' ? g + ':' : g; });
          out.push('| ' + cells.join(' | ') + ' |');
          continue;
        }
        const row = [];
        for (let c = 0; c < bk.ncol; c++) { const cell = bk.cells[c]; row.push(cell ? mdCellOut(lines[k].text, cell) : ''); }
        out.push('| ' + row.join(' | ') + ' |');
      }
      prevB = bi[to]; i = to + 1; continue;
    }
    const joined = prevB && (prevB.kind === 'ul' || prevB.kind === 'ol') && (b.kind === 'ul' || b.kind === 'ol');
    const quoteRun = prevB && prevB.kind === 'quote' && b.kind === 'quote' && !b.first;
    if (!joined) { if (quoteRun) out.push(quoteSep(Math.max(b.lvl, prevB.lvl))); else pushBlank(); }
    out.push(mdOneLine(lines[i].text, b, nc));
    prevB = b; i++;
  }
  return out.join('\n');
}
// ===== Texto plano («Copiar texto plano», 6.4.2.0): lo que se ve, sin ningún símbolo de formato =====
// Una línea del campo = una línea del texto (sin líneas en blanco de más). Sin #, *, _, ~~, >, comillas de copiable
// ni comillas invertidas. Menciones con su valor; casillas [x] / [ ]; un enlace, «texto (dirección)» (solo el texto si
// ya es la dirección); una imagen, su texto alternativo; listas con «- » o «1. » y su sangría; la línea separadora,
// «---»; una fila de tabla, sus celdas separadas por tabuladores (se pegan bien en una hoja de cálculo) y sin la fila
// de rayas. El código (en una frase o en bloque) va tal cual, solo sin las comillas invertidas.
const plainUrl = u => String(u || '').replace(/^(https?:\/\/)?(www\.)?/i, '').replace(/\/+$/, '').toLowerCase();
function plainOut(segs) {
  let out = '', ls = 0;
  segs.forEach((s, i) => {
    const pv = segs[i - 1], nx = segs[i + 1];
    if (s.href && !(pv && pv.href === s.href)) ls = out.length;
    if (s.t === 'text' || s.t === 'code') out += s.text;
    else if (s.t === 'ent') out += resolveEntity(s.name);
    else if (s.t === 'box') out += (s.on ? '[x]' : '[ ]') + (s.mr === '10px' ? ' ' : '');
    else if (s.t === 'img') out += s.alt || '';
    // chipopen / chipbtn (copiable en la frase): nada, en texto plano no lleva comillas.
    if (s.href && !(nx && nx.href === s.href) && plainUrl(out.slice(ls)) !== plainUrl(s.href)) out += ' (' + s.href + ')';
  });
  return out;
}
// Una línea ya clasificada por blockInfo (o por copyInner). nc: está dentro de un copiable.
function plainLine(text, b, nc) {
  if (b.kind === 'hr' || b.hr) return '---';
  const mark = (lvl, li, num) => '  '.repeat(lvl || 0) + (li === 'ul' ? '- ' : num + '. ');
  if (b.kind === 'p') { const p = parseLine(text); return plainOut(cleanSegs(text, p.start, text.length, nc)); }
  const body = plainOut(cleanSegs(text, b.start, b.end, nc));
  if (b.kind === 'ul' || b.kind === 'ol') return mark(b.lvl, b.kind, b.num) + body;
  if (b.kind === 'quote' && b.li) return mark(b.ilvl, b.li, b.num) + body;
  return body;
}
function plainCell(t, cell) {
  const ci = mdCellInfo(t, cell);
  if (ci.kind === 'hr') return '---';
  if (ci.kind === 'code') return cellCode(t, ci);
  const body = plainOut(cleanSegs(t, ci.s, ci.e, ci.kind === 'copy'));
  return ci.kind === 'li' ? (ci.li === 'ul' ? '- ' : ci.n + '. ') + body : body;
}
// Todo un campo (o una hoja) en texto plano. Lo usan «Copiar texto plano» del botón de copiar del campo (copySheetPlain).
function plainExportText(lines) {
  if (!Array.isArray(lines) || !lines.length) return '';
  const bi = blockInfo(lines), n = lines.length, out = [];
  for (let i = 0; i < n; i++) {
    const b = bi[i];
    if (b.kind === 'code' || b.kind === 'copy') {
      const blk = [];
      if (b.kind === 'copy') copyInner(lines, bi, b).forEach(ib => blk.push(plainLine(ib.text, ib, true)));
      else for (let k = b.from; k <= b.to; k++) { const bk = bi[k], t = String(lines[k].text || ''); blk.push(t.slice(bk.start, Math.max(bk.start, bk.end))); }
      out.push(...trimLines(blk)); i = b.to; continue;
    }
    if (b.kind === 'tsep') continue;
    if (b.kind === 'trow') { const row = []; for (let c = 0; c < b.ncol; c++) { const cell = b.cells[c]; row.push(cell ? plainCell(lines[i].text, cell) : ''); } out.push(row.join('\t')); continue; }
    out.push(plainLine(String(lines[i].text || ''), b, false));
  }
  return out.join('\n');
}
// ===== Menú de copiar de lo copiable: «Copiar Markdown», «Copiar texto plano» o «Copiado literal» =====
// Quita las líneas vacías del principio y del final.
const trimLines = a => { a = a.slice(); while (a.length > 1 && !a[0].trim()) a.shift(); while (a.length > 1 && !a[a.length - 1].trim()) a.pop(); return a; };
// Línea o bloque copiable ('x' / ''): md = su contenido en Markdown (igual que al exportar, menciones con su valor);
// txt = en texto plano (lo que se ve, sin símbolos); lit = el texto tal cual está escrito entre las comillas.
function copyBlockTexts(lines, bi, b) {
  const inn = copyInner(lines, bi, b), lit = [];
  for (let k = b.from; k <= b.to; k++) { const bk = bi[k], t = String(lines[k].text || ''); lit.push(t.slice(bk.start, Math.max(bk.start, bk.end))); }
  return { md: trimLines(mdExportText(inn.map(x => ({ text: x.text })), true, inn).split('\n')).join('\n'), txt: trimLines(inn.map(copyPlainLine)).join('\n'), lit: trimLines(lit).join('\n') };
}
// Copiable en una frase o celda copiable: el trozo de texto entre a y b.
const copyRangeTexts = (t, a, b) => ({ md: mdSegsOut(cleanSegs(t, a, b, true), false), txt: plainOut(cleanSegs(t, a, b, true)), lit: t.slice(a, b) });
