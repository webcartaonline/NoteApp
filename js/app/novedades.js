// Ventana de novedades (componente componentes/novedades/). Al abrir la app después de una actualización,
// cuenta qué hay de nuevo. Sale una sola vez por versión en cada navegador (se recuerda en localStorage).
//
// Los textos de cada versión (titulo y texto de cada punto) se pueden cambiar aquí mismo antes de publicar.
//
// NÚMERO DE VERSIÓN (forma de numerar de Camilo): cuatro cifras, Global.Visual.Estructural.Correcciones (p. ej. 6.12.3.2).
//   · Global: cambio grande, que afecta mucho al aspecto y al funcionamiento (p. ej. añadir la Personalización).
//     Sube la global y las otras tres vuelven a 0: 6.12.3.2 → 7.0.0.0.
//   · Visual: cada mejora que se ve (p. ej. otro color para una entidad, si el código apenas cambia): 6.12.3.2 → 6.13.3.0.
//   · Estructural: cada mejora interna que no se ve (p. ej. otra forma de guardar los resultados): 6.12.3.2 → 6.12.4.0.
//     Si una mejora visual también cambia bastante el funcionamiento, suben las dos: 6.12.3.2 → 6.13.4.0.
//   · Correcciones: arreglar algo que no funcionaba, sin cambiar la idea: 6.13.4.0 → 6.13.4.1.
//     Vuelve a 0 cada vez que sube la global, la visual o la estructural.
//
// CÓMO CAMBIAR LA VERSIÓN (Camilo publica él los cambios):
//   1. Mira si la versión de arriba de NA_NOVEDADES ya está publicada: git show origin/main:js/app/novedades.js
//      (la primera versión de ahí es la que tienen los usuarios).
//   2. Si NO está publicada, no se crea otro bloque: se sube su número según el cambio nuevo y se añaden sus puntos a su
//      lista. Así, de una publicada 6.12.3.2, una mejora da 6.13.4.0 y una corrección después, 6.13.4.1: al publicar,
//      llega la 6.13.4.1 con todos sus puntos.
//      EXCEPCIÓN (Camilo, 28/11/2026): si la versión sin publicar es una subida global (X.0.0.0), todo lo que se añada
//      antes de publicarla (mejoras y correcciones) va dentro de ella SIN cambiar ninguna cifra: sigue siendo X.0.0.0.
//      Una vez publicada, las reglas de siempre (6.0.0.0 → mejora visual → 6.1.0.0).
//   3. Si YA está publicada, añade un bloque AL PRINCIPIO con el número nuevo, la fecha y los cambios (titulo + texto),
//      escritos para cualquier persona, sin tecnicismos. Sube también VERSION en sw.js.
//   Varios cambios pedidos de golpe (en una misma petición) suben cada cifra como mucho UNA vez (Camilo, 11/12/2026):
//      p. ej. 6.3.1.1 + texto plano (estructural) + botón de la copia limpia (visual y estructural) = 6.4.2.0.
//   4. Cada punto lleva su tipo en «tipos»: 'visual', 'estructural' y/o 'correccion' (los mismos de las cifras del
//      número de versión). Si es de varios tipos a la vez, se ponen todos: tipos: ['visual', 'estructural'].
//      En Ajustes › Actualizaciones las novedades se agrupan por tipo; las de varios tipos salen una sola vez, juntas.
//   5. Solo se guardan 5 versiones (la actual y 4 más): borra la más antigua. Si se olvida, se recorta sola (NOV_GUARDAR).
//   Quien abra la app y no haya visto esa versión verá la ventana. Si se ha saltado varias, las ve todas juntas.
const NA_NOVEDADES = [
  {
    version: '6.5.2.0',
    fecha: '21 de diciembre de 2026',
    cambios: [
      { titulo: 'Columnas de tabla a la medida de su texto', tipos: ['visual'], texto: 'En las tablas del texto, la fila de guiones ahora también decide el ancho de cada columna. Con un solo guion (por ejemplo |-|), la columna mide lo justo para su texto más largo; con dos o más (|---|), se reparte el ancho como siempre. Los dos puntos siguen eligiendo la alineación igual que antes: |:-| a la izquierda, |:-:| al centro y |-:| a la derecha.' }
    ]
  },
  {
    version: '6.4.2.0',
    fecha: '11 de diciembre de 2026',
    cambios: [
      { titulo: 'Copia en texto plano', tipos: ['estructural'], texto: 'El botón de copiar de un campo y el de un texto copiable (el que va entre comillas simples) tienen una opción nueva: «Copiar texto plano». Copia solo lo que se ve, sin ningún símbolo de formato (ni #, ni *, ni _, ni >…) y con las menciones convertidas en su valor. Siguen estando «Copiar Markdown» y «Copiado literal». El código se sigue copiando tal cual.' },
      { titulo: 'La copia limpia, con su propio botón', tipos: ['visual', 'estructural'], texto: 'La copia limpia de un campo ya no está escondida en el menú del círculo: tiene su propio botón, entre el de exportar y el círculo, con el mismo icono que el de la vista limpia. Púlsalo para ponerla y otra vez para quitarla; mientras está puesta, se ve en verde.' }
    ]
  },
  {
    version: '6.3.1.1',
    fecha: '9 de diciembre de 2026',
    cambios: [
      { titulo: 'El contenido aparece con suavidad', tipos: ['visual'], texto: 'Al abrir una ventana (Ajustes, la calculadora, la de confirmar antes de eliminar, un menú…) o al cambiar de hoja o de sección, lo que hay dentro ya no aparece de golpe: llega un poco borroso y se aclara enseguida, empezando por arriba y bajando poco a poco. Por ejemplo, al pasar a otra hoja, primero se ve el título y después las líneas de debajo, una tras otra. Dura apenas medio segundo y no cambia nada de cómo se usa la app. Si tu ordenador o tu móvil tiene activado «reducir movimiento», no hay animación.' }
    ]
  },
  {
    version: '6.2.1.0',
    fecha: '30 de noviembre de 2026',
    cambios: [
      { titulo: 'Copia y pega entidades', tipos: ['visual', 'estructural'], texto: 'Ahora puedes copiar una entidad entera (con su descripción, sus fórmulas, sus datos, las filas y columnas de una tabla…) y pegarla en otra hoja, en otra nota o incluso en otro espacio de trabajo. En la vista sucia, el punto de cada entidad tiene «Copiar entidad»; el de un separador, «Copiar sección» (el separador y todo lo que tiene debajo), y el punto de arriba a la derecha, «Copiar todas las entidades». Para pegar, elige «Pegar» en el punto de arriba a la derecha (al final de la hoja) o «Pegar debajo» en el de una entidad. Si ya hay una con el mismo nombre, la pegada lleva un número (Precio_2) y sus fórmulas se corrigen solas.' }
    ]
  },
  {
    version: '6.1.0.0',
    fecha: '30 de noviembre de 2026',
    cambios: [
      { titulo: 'Texto más cómodo de leer', tipos: ['visual'], texto: 'El texto normal de las hojas se ve ahora en un blanco un poco más suave, para que no canse tanto la vista sobre el fondo oscuro. La negrita y la cursiva conservan el blanco de siempre, así destacan más: por ejemplo, si escribes «compra pan y leche» con «pan» en negrita, esa palabra resalta sobre el resto. Los títulos, el título 6 (######), las anotaciones, el código y el texto en color siguen como estaban, y se sigue leyendo perfectamente.' }
    ]
  }
];
// Solo se guardan las 5 últimas versiones: la actual y 4 más (son las que salen en Ajustes › Actualizaciones › Historial).
// Si la lista tiene más, las más antiguas se quitan aquí.
const NOV_GUARDAR = 5;
NA_NOVEDADES.splice(NOV_GUARDAR);
const NOV_KEY = 'noteapp:novedades:vista'; // última versión cuyas novedades ya se vieron en este navegador
const NOV_MAX = 5;                          // como mucho se enseñan las 5 versiones más recientes
// ¿Es la primera vez que se abre la app en este navegador (todavía no hay datos guardados)? Se mira al cargar
// este archivo, antes de que la app guarde nada. A quien empieza no se le enseñan novedades: para él todo es nuevo.
const NOV_NUEVO = (() => { try { return !localStorage.getItem(NA_KEY); } catch (_) { return false; } })();

function novMarcar() { try { if (NA_NOVEDADES[0]) localStorage.setItem(NOV_KEY, NA_NOVEDADES[0].version); } catch (_) {} }
// Versiones que este navegador todavía no ha visto (la más reciente primero)
function novPendientes() {
  const ult = NA_NOVEDADES[0]; if (!ult) return [];
  let vista = null; try { vista = localStorage.getItem(NOV_KEY); } catch (_) { return []; }
  if (vista === ult.version) return [];
  if (vista == null && NOV_NUEVO) { novMarcar(); return []; }
  const k = NA_NOVEDADES.findIndex(n => n.version === vista);
  return (k > 0 ? NA_NOVEDADES.slice(0, k) : [ult]).slice(0, NOV_MAX);
}

// Mientras está abierta: state.novedades = lista de versiones que se enseñan y state.novAbiertas = { 'versión:n': true } con
// las novedades desplegadas (no se guardan: no están en NA_KEEP).
// Ventana (6.0.0.0): de primeras solo los títulos, en el orden en que están escritos y con una raya de color por tipo (los mismos colores y
// tipos que Ajustes › Actualizaciones: ACT_TIPOS y actTiposDe en js/app/ajustes-actualizaciones.js); al pulsar un título se
// despliega su explicación. Arriba, una leyenda con los colores.
NoteApp.partes.push(Base => class extends Base {
  componentDidMount() {
    super.componentDidMount();
    const p = novPendientes();
    if (p.length) this.setState({ novedades: p.map(n => n.version) }, () => { const b = document.querySelector('[data-novedades="cerrar"]'); if (b) b.focus(); });
  }
  closeNovedades() { novMarcar(); this.setState({ novedades: null, novAbiertas: null }); }
  // Valores para la plantilla (se añaden en renderVals)
  novVals(s) {
    const vs = s.novedades, v = { novOpen: !!(vs && vs.length) };
    if (!v.novOpen) return v;
    const list = NA_NOVEDADES.filter(n => vs.includes(n.version)), varias = list.length > 1;
    v.novTitle = 'NoteApp se ha actualizado';
    v.novSub = varias ? 'Esto es lo nuevo desde la última vez que entraste' : 'Versión ' + list[0].version + ' · ' + list[0].fecha;
    const ab = s.novAbiertas || {}, cls = t => 'novedades-tipo-' + t.id;
    v.novRows = [];
    list.forEach(n => {
      if (varias) v.novRows.push({ head: true, label: 'Versión ' + n.version + ' · ' + n.fecha });
      n.cambios.forEach((c, i) => { // en el orden en que están escritas (lo más importante primero)
        const k = n.version + ':' + i, on = !!ab[k], ts = actTiposDe(c);
        v.novRows.push({ item: true, titulo: c.titulo, texto: c.texto, abierto: on, cls: on ? 'novedades-cambio-on' : '',
          pista: on ? 'Ocultar la explicación' : 'Ver la explicación',
          rayas: ts.length ? ts.map(t => ({ cls: cls(t) })) : [{ cls: 'novedades-tipo-otros' }],
          chips: ts.map(t => ({ nombre: t.nombre, cls: cls(t) })),
          toggle: () => this.setState(st => ({ novAbiertas: { ...(st.novAbiertas || {}), [k]: !(st.novAbiertas || {})[k] } })) });
      });
    });
    v.novLeyenda = ACT_TIPOS.map(t => ({ nombre: t.nombre, cls: cls(t) }));
    v.novClose = () => this.closeNovedades();
    v.novBack = e => { if (e.target === e.currentTarget) this.closeNovedades(); };
    return v;
  }
});
