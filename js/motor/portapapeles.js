// Copiar y pegar entidades (versión 6.2.1.0, 30/11/2026). Funciones sin interfaz; la parte de la app está en
// js/app/portapapeles.js. Ver AGENTS.md → «Copiar y pegar entidades».
//
// Al copiar, la entidad (o varias) se guarda ENTERA —configuración, datos, fórmulas, filas y columnas de las tablas,
// ramas de la lógica, casillas…— en localStorage (ENT_CLIP_KEY), fuera de los espacios de trabajo: así se puede pegar en
// otra hoja, otra nota o en otro espacio de trabajo (otra carpeta) del mismo navegador. No se usa el portapapeles del
// sistema para no estropear el Ctrl+V del texto.
//
// Paquete guardado: { noteapp: 'entidades', v: 1, ventana: 'notas'|'agenda', origen: 'Nota / Hoja', cuando, entidades: [...] }
const ENT_CLIP_KEY = 'noteapp-entidades-copiadas';
// Tipos de entidad que admite cada ventana (los mismos botones de la barra lateral).
const ENT_CLIP_TIPOS = {
  notas: ['table', 'expr', 'toggle', 'logic', 'slider', 'pct', 'sep'],
  agenda: ['date', 'count', 'notif', 'toggle', 'logic', 'text', 'sep']
};
const ENT_CLIP_NOMBRE_TIPO = { table: 'tabla', expr: 'expresión', toggle: 'interruptor', logic: 'lógica', slider: 'deslizador', pct: 'porcentaje', sep: 'separador', date: 'calendario', count: 'contador', notif: 'aviso', text: 'texto' };

// Guarda una copia de las entidades. Devuelve el resumen (entClipResumen) o null si no se pudo guardar.
function entClipGuardar(ents, ventana, origen) {
  const p = { noteapp: 'entidades', v: 1, ventana, origen: origen || '', cuando: Date.now(), entidades: JSON.parse(JSON.stringify(ents || [])) };
  if (!p.entidades.length) return null;
  try { localStorage.setItem(ENT_CLIP_KEY, JSON.stringify(p)); } catch (_) { return null; }
  return entClipResumen(p);
}
// Lee el paquete guardado (null si no hay o no es válido).
function entClipLeer() {
  try {
    const p = JSON.parse(localStorage.getItem(ENT_CLIP_KEY) || 'null');
    if (!p || p.noteapp !== 'entidades' || !Array.isArray(p.entidades)) return null;
    p.entidades = p.entidades.filter(e => e && typeof e === 'object' && typeof e.type === 'string' && ENT_CLIP_NOMBRE_TIPO[e.type]);
    return p.entidades.length ? p : null;
  } catch (_) { return null; }
}
// Lo que hace falta para pintar los menús: cuántas son, de qué ventana y un nombre para enseñar.
function entClipResumen(p) {
  if (!p) return null;
  const n = p.entidades.length, e0 = p.entidades[0];
  return { n, ventana: p.ventana, cuando: p.cuando, nombre: n === 1 ? entClipNombre(e0) : n + ' entidades' };
}
const entClipNombre = e => e.type === 'sep' ? (e.title || 'Separador') : (e.name || ENT_CLIP_NOMBRE_TIPO[e.type] || 'Entidad');

// Entidades de una sección: el separador y las que tiene debajo hasta el siguiente separador.
function entSeccion(list, sepId) {
  const i = list.findIndex(e => e.id === sepId); if (i < 0) return [];
  let j = i + 1; while (j < list.length && list[j].type !== 'sep') j++;
  return list.slice(i, j);
}

// Prepara las entidades copiadas para pegarlas en una hoja:
//   - Cada una con IDs nuevos (entidad, líneas de texto, columnas y filas de las tablas, ramas de la lógica…).
//   - Si su nombre ya existe en la hoja, se le pone un número (Precio → Precio_2) y las fórmulas de las entidades
//     pegadas JUNTAS se corrigen para que sigan apuntando entre ellas.
//   - Si se pegan en otra ventana (de Notas a Agenda o al revés), las rutas sin ventana delante (=/Nota/Hoja/X)
//     reciben la de origen, para seguir apuntando al mismo sitio.
//   - Se saltan los tipos que no existen en la ventana de destino.
// nombresHoja = nombres ya usados en la hoja (entidades y casillas del texto).
// Devuelve { ents, renombradas: [[antes, después]], saltadas: [tipos] }.
function entClipPreparar(p, ventana, nombresHoja) {
  const ok = ENT_CLIP_TIPOS[ventana] || [], saltadas = [];
  let ents = JSON.parse(JSON.stringify(p.entidades)).filter(e => { if (ok.includes(e.type)) return true; saltadas.push(e.type); return false; });
  ents = ents.map(entClipNuevosIds);
  // Nombres sin repetir
  const usados = new Set(nombresHoja || []), mapa = {}, renombradas = [];
  ents.forEach(e => {
    if (NOVAL(e.type) || !e.name) return;
    let nm = e.name;
    if (usados.has(nm)) { for (let k = 2; ; k++) { const suf = '_' + k, c = e.name.slice(0, ENT_MAX - suf.length) + suf; if (!usados.has(c)) { nm = c; break; } } }
    usados.add(nm);
    if (nm !== e.name) { mapa[e.name] = nm; renombradas.push([e.name, nm]); e.name = nm; }
  });
  // Corregir las referencias dentro de lo pegado (con el mismo motor que al renombrar: js/motor/renombrar.js)
  const otraVentana = p.ventana && p.ventana !== ventana && PATH_WINS[p.ventana] !== undefined;
  if (renombradas.length || otraVentana) {
    try {
      const sid = 'sPegar', s = { mode: ventana, notes: [{ id: 'nPegar', name: '_', activeSheet: sid, sheets: [{ id: sid, name: '_', lines: [], entities: ents }] }], activeNote: 'nPegar', wins: {} };
      const fix = ref => {
        if (!isPath(ref)) return mapa[ref] !== undefined ? mapa[ref] : null;
        if (!otraVentana) return null;
        const pi = pathInfo(ref); if (!pi || pi.w) return null;
        return pathJoin({ ...pi, pre: PATH_WINS[p.ventana] + '/' }, pi.p);
      };
      const r = renameIn(s, fix);
      ents = r.notes[0].sheets[0].entities;
    } catch (_) {}
  }
  return { ents, renombradas, saltadas };
}
// Copia de una entidad con todos sus IDs nuevos (mismo prefijo: e, l, c, r, b…). Las celdas de las tablas van por el
// ID de su columna, así que se cambian también.
function entClipNuevosIds(e) {
  const mapa = {};
  const nuevo = id => { if (typeof id !== 'string') return id; if (!mapa[id]) { const m = /^[a-zA-Z]+/.exec(id); mapa[id] = uid(m ? m[0] : 'x'); } return mapa[id]; };
  const andar = o => {
    if (Array.isArray(o)) return o.map(andar);
    if (!o || typeof o !== 'object') return o;
    const r = {}; Object.keys(o).forEach(k => { r[k] = k === 'id' ? nuevo(o[k]) : andar(o[k]); }); return r;
  };
  const c = andar(e);
  if (c.type === 'table' && Array.isArray(c.rows)) c.rows = c.rows.map(row => { const cells = {}; Object.keys(row.cells || {}).forEach(k => { cells[mapa[k] || k] = row.cells[k]; }); return { ...row, cells }; });
  return c;
}
