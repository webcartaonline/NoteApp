// Aparición del contenido (versión 6.3.1.0, 09/12/2026). Pone las dos animaciones del sistema de diseño
// (tokens --na-aparecer-* en css/tokens.css; clase .na-aparece y @keyframes na-aparecer en css/base.css; guía en DISENO.md, 5.1):
//   1. APARECER: cada elemento llega borroso y transparente y se aclara poco a poco (difuminado + desvanecimiento).
//   2. CASCADA: cuanto más abajo está, más espera, así el contenido aparece ordenado de arriba abajo.
// Se aplican al CONTENIDO, nunca a la caja que lo contiene (la ventana, el menú, el panel gris).
//
// CÓMO USARLO EN UNA PLANTILLA (no hace falta tocar este archivo):
//   data-na-cascada="{{ clave }}"  Contenedor. Su contenido aparece en cascada cuando el contenedor aparece y cada vez que
//                                  cambia la clave (por ejemplo, la hoja o la sección elegida). Con data-na-cascada="" (sin
//                                  clave), solo al aparecer: ventanas y menús.
//   data-na-entrar                 Caja con fondo cuyo contenido debe aparecer por partes y no entera de golpe
//                                  (el campo MKD, el lienzo del Diagrama).
//   data-na-quieto                 No se anima, ni lo de dentro (marcas decorativas fijas).
// Qué es «un elemento»: desde el contenedor se baja por las cajas que solo agrupan (sin fondo, borde ni sombra y sin texto
// propio, con un solo hijo, con sus hijos en varias filas o altas, como unas columnas). Lo demás (una fila, una tarjeta,
// un botón, un texto) aparece entero.
// Solo se anima lo que se ve en ese momento: lo que queda más abajo (hay que desplazarse para verlo) ya está quieto.
// Con «reducir movimiento» activado en el sistema no se anima nada.
//
// Si un contenedor va dentro de otro y los dos cambian a la vez (abrir Ajustes), manda el de fuera: una sola cascada.

const AP_HOJAS = new Set(['button', 'input', 'textarea', 'select', 'label', 'a', 'img', 'svg', 'canvas', 'video', 'iframe', 'p', 'table']);
const AP_MAX = 150;   // como mucho, elementos animados en una cascada
const AP_HONDO = 12;  // como mucho, niveles que se baja desde el contenedor
const _apClaves = new WeakMap(); // contenedor → clave con la que se animó la última vez

const apMenosMovimiento = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const apInvisible = c => !c || c === 'transparent' || /,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c);

// ¿Se ve la caja por sí misma (fondo, borde o sombra)? Entonces aparece entera.
function apSeVe(cs) {
  if (cs.backgroundImage !== 'none' || !apInvisible(cs.backgroundColor) || cs.boxShadow !== 'none') return true;
  return ['Top', 'Right', 'Bottom', 'Left'].some(k => parseFloat(cs['border' + k + 'Width']) > 0 && cs['border' + k + 'Style'] !== 'none' && !apInvisible(cs['border' + k + 'Color']));
}
function apTieneTexto(el) {
  for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.data.trim()) return true;
  return false;
}
// Hijos que ocupan sitio, saltando las cajas del motor que no cuentan (display: contents, como .sc-host)
function* apHijos(el) {
  for (const h of el.children) {
    const cs = getComputedStyle(h);
    if (cs.display === 'contents') yield* apHijos(h);
    else yield [h, cs];
  }
}
// ¿Hay que bajar por esta caja? Sí si tiene un solo hijo (solo lo envuelve), si sus hijos están en varias filas (uno
// debajo de otro) o si es alta (más de dos escalones: columnas una al lado de otra, cada una con su contenido).
// Si es una sola fila baja (un icono y un título, dos botones…), aparece entera.
function apBajar(el, alto, escalon) {
  let n = 0, arriba = -Infinity, abajo = Infinity;
  for (const [h, cs] of apHijos(el)) {
    if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') continue;
    const r = h.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    n++; arriba = Math.max(arriba, r.top); abajo = Math.min(abajo, r.bottom);
    if (n > 1 && arriba >= abajo - .5) return true;
  }
  return n === 1 || (n > 1 && alto > escalon * 2);
}
const apAgrupa = (h, cs, r, escalon) => !AP_HOJAS.has(h.localName) && !apSeVe(cs) && !apTieneTexto(h) && !!h.firstElementChild && apBajar(h, r.height, escalon);
// Zona visible dentro de una caja que recorta lo que se sale (con desplazamiento u overflow: hidden)
const apRecorte = (zona, cs, r) => cs.overflowY === 'visible' && cs.overflowX === 'visible' ? zona
  : { top: Math.max(zona.top, r.top), bottom: Math.min(zona.bottom, r.bottom) };

// Junta los elementos del contenido que se ven: [{ el, top }]. Lo que no se ve se salta sin mirar sus estilos (más rápido).
function apJuntar(el, zona, fuera, hondo, escalon) {
  for (const h of el.children) {
    if (fuera.length >= AP_MAX) return;
    if (h.hasAttribute('data-na-quieto')) continue;
    const r = h.getBoundingClientRect(), vacio = !r.width || !r.height;
    const entrar = h.hasAttribute('data-na-entrar') || h.hasAttribute('data-na-cascada');
    if (!entrar && !vacio && (r.bottom <= zona.top || r.top >= zona.bottom)) continue; // no se ve
    const cs = getComputedStyle(h);
    if (cs.display === 'contents') { apJuntar(h, zona, fuera, hondo, escalon); continue; } // cajas del motor (.sc-host)
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed' || (vacio && !entrar)) continue;
    if (hondo < AP_HONDO && (entrar || apAgrupa(h, cs, r, escalon))) apJuntar(h, apRecorte(zona, cs, r), fuera, hondo + 1, escalon);
    else fuera.push({ el: h, top: r.top });
  }
}

// Espera de un elemento que está «y» píxeles por debajo del primero. Arriba, cada escalón (--na-aparecer-escalon) añade
// un paso (--na-aparecer-paso); después se va frenando poco a poco, sin pasar nunca de --na-aparecer-espera-max. Así lo
// de más abajo siempre espera algo más (el orden se nota hasta el final) y una página larga no se hace lenta.
// Ejemplo con 32 px, 30 ms y 300 ms: 32 px más abajo → 28 ms; 160 px → 118 ms; 320 px → 190 ms; 700 px → 266 ms.
const apMs = v => { v = String(v || '').trim(); const n = parseFloat(v); return isNaN(n) ? 0 : /ms$/.test(v) ? n : /s$/.test(v) ? n * 1000 : n; };
function apEspera(y, t) {
  if (y <= 0 || !t.max || !t.paso || !t.escalon) return 0;
  return t.max * (1 - Math.exp(-y * t.paso / (t.escalon * t.max)));
}

// Cascada de un contenedor: cada elemento del contenido recibe la clase .na-aparece (css/base.css) y su espera en --na-espera.
function apCascada(c) {
  const cs = getComputedStyle(c), r = c.getBoundingClientRect();
  const t = { escalon: parseFloat(cs.getPropertyValue('--na-aparecer-escalon')) || 32, paso: apMs(cs.getPropertyValue('--na-aparecer-paso')),
    max: apMs(cs.getPropertyValue('--na-aparecer-espera-max')) };
  const fuera = [];
  apJuntar(c, apRecorte({ top: 0, bottom: window.innerHeight }, cs, r), fuera, 0, t.escalon);
  if (!fuera.length) return;
  const arriba = Math.min(...fuera.map(b => b.top));
  let reiniciar = false;
  for (const b of fuera) if (b.el.classList.contains('na-aparece')) { b.el.classList.remove('na-aparece'); reiniciar = true; }
  if (reiniciar) void c.offsetWidth; // las que estaban a medias vuelven a empezar
  for (const b of fuera) {
    b.el.style.setProperty('--na-espera', Math.round(apEspera(b.top - arriba, t)) + 'ms');
    b.el.classList.add('na-aparece');
  }
}

// Busca los contenedores que acaban de aparecer o cuya clave ha cambiado, y les pone la cascada.
function apRevisar() {
  const lista = document.querySelectorAll('[data-na-cascada]');
  if (!lista.length) return;
  const quieto = apMenosMovimiento(), hechos = [];
  for (const c of lista) {
    const clave = c.getAttribute('data-na-cascada') || '';
    if (_apClaves.get(c) === clave) continue;
    _apClaves.set(c, clave);
    if (quieto || hechos.some(h => h.contains(c))) continue; // ya entra en la cascada del de fuera
    hechos.push(c);
  }
  hechos.forEach(apCascada);
}

// Al terminar, se quita la clase (así se puede volver a animar y no queda nada puesto).
document.addEventListener('animationend', e => {
  if (e.animationName !== 'na-aparecer') return;
  e.target.classList.remove('na-aparece');
  e.target.style.removeProperty('--na-espera');
});

NoteApp.partes.push(Base => class extends Base {
  componentDidMount() { super.componentDidMount(); this.apPedir(); }
  componentDidUpdate(a, b) { if (super.componentDidUpdate) super.componentDidUpdate(a, b); this.apPedir(); }
  // Se revisa cuando React ha terminado de cambiar la página (y antes de que se pinte), una vez por cambio:
  // así ya se han hecho los ajustes de después, como volver arriba del panel de Ajustes al cambiar de sección.
  apPedir() {
    if (this._apPend) return;
    this._apPend = true;
    queueMicrotask(() => { this._apPend = false; apRevisar(); });
  }
});
