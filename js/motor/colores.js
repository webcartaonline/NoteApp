// Color principal de NoteApp (Ajustes › Personalización, 6.0.0.0). Funciones generales: no dependen de la app.
// Ver AGENTS.md → «Personalización» y DISENO.md → «Color principal».
//
// Cómo funciona:
// · css/tokens.css tiene los papeles del color principal con el verde de siempre (--na-primario, --na-primario-hover…).
// · Si se elige otro color, naTonos() calcula un valor para cada papel de NA_TONOS y naAspectoAplicar() los pone en el
//   style de <html> (encima de tokens.css). Con el verde de serie se quitan, y se ve exactamente como siempre.
// · Los componentes no cambian: usan var(--na-primario…) como siempre. Los papeles transparentes
//   (--na-contenedor-primario, --na-seleccion) usan color-mix() en tokens.css, así que cambian solos.
//
// Cómo se calculan los tonos: cada papel tiene un tono de referencia (su valor con el verde). Del color elegido se toma
// el matiz (rojo, azul…) y se busca la claridad que da la misma «luminosidad» que la referencia. Así cada papel se lee
// igual de bien con cualquier color (por ejemplo, el texto suave sobre fondo negro no se queda demasiado oscuro).
//
// Dónde se guarda (state.config.aspecto, va al navegador y a la carpeta con el resto de la configuración):
//   config.aspecto = { color: '#2f6fde', propio: '#ff7700' }
//   color: el color principal elegido (sin él, el verde de serie). propio: el último color «Personalizado», para que su
//   botón lo recuerde aunque después se elija uno de los preparados.
//
// ── Color por espacio de trabajo (la siguiente mejora) ──────────────────────────────────────────────────────────────
// Ahora el color es GLOBAL: al abrir otro espacio de trabajo se conserva el color que había (naAspectoAlAbrir).
// Para que cada espacio tenga el suyo bastará con poner NA_ASPECTO_POR_ESPACIO = true: entonces cada carpeta usa el
// color guardado en su propio NoteApp.json (config.aspecto) y, si no tiene, el verde de serie (NA_COLOR_BASE).
// El texto de Ajustes › Personalización ya cambia solo (perAlcanceTxt en js/app/ajustes-personal.js). Lo que faltará:
// revisar la ayuda (tema «El color de la app») y, si se quiere, mostrar el color de cada espacio en
// Ajustes › Sincronización › Historial, para distinguirlos de un vistazo.
const NA_COLOR_BASE = '#008000';
const NA_ASPECTO_POR_ESPACIO = false;

// Colores preparados (Ajustes › Personalización). Todos se leen bien sobre el fondo negro. No hay rojo a propósito:
// el rojo es el color de borrar y de los errores.
const NA_COLORES = [
  { id: 'verde',    nombre: 'Verde',    hex: '#008000' },
  { id: 'turquesa', nombre: 'Turquesa', hex: '#00897b' },
  { id: 'celeste',  nombre: 'Celeste',  hex: '#0288d1' },
  { id: 'azul',     nombre: 'Azul',     hex: '#2f6fde' },
  { id: 'indigo',   nombre: 'Índigo',   hex: '#5b5bd6' },
  { id: 'morado',   nombre: 'Morado',   hex: '#9b4dca' },
  { id: 'rosa',     nombre: 'Rosa',     hex: '#d63384' },
  { id: 'naranja',  nombre: 'Naranja',  hex: '#d9640a' }
];

// Papeles del color principal que se recalculan, con su tono de referencia (el valor con el verde, en tokens.css).
// modo 'luz': misma luminosidad que la referencia, con el matiz del color elegido.
const NA_TONOS = {
  '--na-primario-vivo':               { ref: '#1fe85c' },
  '--na-primario-suave':              { ref: '#3fa63f' },
  '--na-primario-suave-hover':        { ref: '#5cc45c' },
  '--na-primario-texto':              { ref: '#3fb950' },
  '--na-primario-claro':              { ref: '#8fd18f' },
  '--na-primario-casilla':            { ref: '#1a9a1a' },
  '--na-boton-primario':              { ref: '#2f6f2f' },
  '--na-boton-primario-hover':        { ref: '#367d36' },
  '--na-contenedor-primario-fuerte':  { ref: '#2b3c2b' },
  '--na-pozo-primario':               { ref: '#1d2a1d' },
  '--na-tarjeta-primario':            { ref: '#263526' },
  '--na-tarjeta-pozo-primario':       { ref: '#1a251a' }
};
// Además de NA_TONOS se ponen estos tres (salen del color elegido directamente)
const NA_TONOS_TODOS = ['--na-primario', '--na-primario-hover', '--na-sobre-primario'].concat(Object.keys(NA_TONOS));

// ── Utilidades de color ────────────────────────────────────────────────────────────────────────────────────────────
// '#abc', 'abc', '#AABBCC' → '#aabbcc' (o null si no es un color válido)
function naHex(c) {
  let t = String(c == null ? '' : c).trim().toLowerCase();
  if (t[0] === '#') t = t.slice(1);
  if (/^[0-9a-f]{3}$/.test(t)) t = t.split('').map(x => x + x).join('');
  return /^[0-9a-f]{6}$/.test(t) ? '#' + t : null;
}
const naRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const naHexDe = rgb => '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
// rgb (0-255) → [matiz 0-360, saturación 0-100, claridad 0-100]
function naHsl(rgb) {
  const [r, g, b] = rgb.map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60; if (h < 0) h += 360;
  return [h, s * 100, l * 100];
}
function naDeHsl(h, s, l) {
  s /= 100; l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map(v => (v + m) * 255);
}
// Luminosidad relativa (WCAG): 0 = negro, 1 = blanco
function naLuz(rgb) {
  const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
// Contraste entre dos colores (1 = ninguno, 21 = negro sobre blanco)
const naContraste = (a, b) => { const x = naLuz(naRgb(a)), y = naLuz(naRgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// Con el matiz h y la saturación s, la claridad que da la luminosidad «luz» (búsqueda por mitades)
function naConLuz(h, s, luz) {
  let lo = 0, hi = 100;
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (naLuz(naDeHsl(h, s, m)) < luz) lo = m; else hi = m; }
  return naHexDe(naDeHsl(h, s, (lo + hi) / 2));
}

// ── Tonos de un color ──────────────────────────────────────────────────────────────────────────────────────────────
// Devuelve { '--na-primario': '#…', '--na-primario-hover': '#…', … } para el color elegido (o null si es el verde de
// serie: entonces se usan los valores de tokens.css tal cual).
function naTonos(color) {
  const hex = naHex(color);
  if (!hex || hex === NA_COLOR_BASE) return null;
  const rgb = naRgb(hex), [h, s] = naHsl(rgb), luz = naLuz(rgb);
  const sf = Math.min(1, s / 70); // un color muy apagado (casi gris) da tonos apagados
  const out = { '--na-primario': hex };
  // Al pasar el ratón: un poco más claro (como #008000 → #00a000); si el color ya es muy claro, un poco más oscuro
  const luzHover = luz * 1.63 <= 0.7 ? luz * 1.63 : luz / 1.4;
  out['--na-primario-hover'] = naConLuz(h, s, luzHover);
  // Texto encima del color: blanco si se lee bien; si el color es muy claro, negro
  out['--na-sobre-primario'] = naContraste(hex, '#ffffff') >= 3 ? 'var(--na-neutro-100)' : 'var(--na-neutro-0)';
  for (const k in NA_TONOS) {
    const ref = naRgb(NA_TONOS[k].ref), [, rs] = naHsl(ref);
    out[k] = naConLuz(h, rs * sf, naLuz(ref));
  }
  return out;
}

// Pone (o quita) los tonos del color en la página. Devuelve el color aplicado (normalizado).
function naAspectoAplicar(color) {
  const hex = naHex(color) || NA_COLOR_BASE, t = naTonos(hex), st = document.documentElement.style;
  for (const k of NA_TONOS_TODOS) { if (t) st.setProperty(k, t[k]); else st.removeProperty(k); }
  return hex;
}

// Una transparencia de un papel, para escribirla desde JS: naMezcla('--na-primario', 45) → 45 % de opacidad
const naMezcla = (token, pct) => 'color-mix(in srgb, var(' + token + ') ' + pct + '%, transparent)';

// ── Qué color toca ─────────────────────────────────────────────────────────────────────────────────────────────────
// El color principal que se está usando (el elegido o, si no hay, el verde de serie)
function naColorDe(s) {
  const a = (s && s.config && s.config.aspecto) || {};
  return naHex(a.color) || NA_COLOR_BASE;
}
// Al abrir otro espacio de trabajo: qué config.aspecto se queda.
// cfgCarpeta = la configuración guardada en esa carpeta; cfgActual = la que se estaba usando.
function naAspectoAlAbrir(cfgCarpeta, cfgActual) {
  const a = NA_ASPECTO_POR_ESPACIO ? (cfgCarpeta || {}).aspecto : (cfgActual || {}).aspecto;
  return a && typeof a === 'object' ? { ...a } : undefined;
}
// Si el color es poco legible, un aviso corto (o '' si se ve bien)
function naColorAviso(color) {
  const hex = naHex(color); if (!hex) return '';
  const [, s] = naHsl(naRgb(hex));
  if (naContraste(hex, '#1c1c1c') < 2.3) return 'Es un color muy oscuro: los valores y lo activo se verán poco sobre el fondo negro.';
  if (naContraste(hex, '#ffffff') < 1.5) return 'Es un color muy claro: se confundirá con el texto blanco.';
  if (s < 12) return 'Es casi gris: se confundirá con los grises de la app.';
  return '';
}
