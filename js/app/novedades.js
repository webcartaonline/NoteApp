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
//   4. Cada punto lleva su tipo en «tipos»: 'visual', 'estructural' y/o 'correccion' (los mismos de las cifras del
//      número de versión). Si es de varios tipos a la vez, se ponen todos: tipos: ['visual', 'estructural'].
//      En Ajustes › Actualizaciones las novedades se agrupan por tipo; las de varios tipos salen una sola vez, juntas.
//   5. Solo se guardan 5 versiones (la actual y 4 más): borra la más antigua. Si se olvida, se recorta sola (NOV_GUARDAR).
//   Quien abra la app y no haya visto esa versión verá la ventana. Si se ha saltado varias, las ve todas juntas.
const NA_NOVEDADES = [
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
  },
  {
    version: '6.0.0.1',
    fecha: '29 de noviembre de 2026',
    cambios: [
      { titulo: 'El punto de la carpeta ya no cambia de color', tipos: ['correccion'], texto: 'El puntito junto al icono de la carpeta (abajo a la izquierda) y los de Ajustes › Sincronización tomaban el color de la app. Con el naranja, parecía que había un problema aunque todo fuera bien. Ahora el punto es siempre verde cuando la carpeta está conectada y naranja solo cuando falta algo, elijas el color que elijas.' }
    ]
  },
  {
    version: '6.0.0.0',
    fecha: '28 de noviembre de 2026',
    cambios: [
      { titulo: 'Mueve las entidades arrastrándolas', tipos: ['visual', 'estructural'], texto: 'Las flechas para subir y bajar una entidad se han cambiado por un asa de seis puntos, a la derecha de su cabecera (en la vista sucia). Arrástrala hasta donde quieras: una raya del color de la app te enseña entre qué dos entidades quedará y, al soltarla, se coloca ahí, aunque esté muchos puestos más arriba o más abajo. Si llegas al borde de la columna, se desplaza sola. Esc la deja donde estaba. También funciona con el dedo y, con el teclado, con las flechas arriba y abajo.' },
      { titulo: 'Los botones de la izquierda se iluminan', tipos: ['visual'], texto: 'Al pasar el ratón por los botones de la barra de la izquierda que añaden cosas (las entidades en Notas y Agenda, las formas en Diagrama), el icono se ilumina en blanco. Así ves claro cuál vas a pulsar.' },
      { titulo: 'Novedades más fáciles de leer', tipos: ['visual'], texto: 'La ventana que sale al actualizarse NoteApp es más ancha y más limpia: de primeras solo ves el título de cada novedad, con una raya del color de su tipo (los mismos colores que en Ajustes › Actualizaciones). Pulsa un título para leer su explicación, con letra más grande; vuelve a pulsarlo para cerrarla.' },
      { titulo: 'Barras de desplazamiento más fáciles de coger', tipos: ['visual'], texto: 'Al pasar el ratón por una barra de desplazamiento, se ensancha y toma el color de la app, así es más fácil pulsarla y arrastrarla. Sigue en el centro de su hueco, a la misma distancia del contenido que del borde. Cuando quitas el ratón, vuelve a ser la raya fina de siempre.' },
      { titulo: 'Elige el color de NoteApp', tipos: ['visual', 'estructural'], texto: 'En Ajustes › Personalización ya puedes cambiar el color principal de la app, el verde. Hay ocho colores preparados (verde, turquesa, celeste, azul, índigo, morado, rosa y naranja) y, con «Personalizado», cualquier otro: con el selector de colores o escribiendo su código, por ejemplo #2f6fde. Se aplica al momento en toda la app: los valores calculados, lo activo o elegido, los enlaces, los botones principales y el texto que pintas de color. Una vista previa te enseña cómo queda y «Volver al verde» deja el de siempre. El color es el mismo en todos tus espacios de trabajo; el icono de NoteApp sigue siendo verde.' },
      { titulo: 'Las entidades, cada una en su tarjeta', tipos: ['visual'], texto: 'En la vista sucia, cada entidad va ahora dentro de su propia tarjeta: arriba su nombre con un icono verde del tipo (expresión, interruptor, tabla…) y sus botones, y debajo sus datos. Así, aunque tengas muchas seguidas, se ve de un vistazo dónde empieza y dónde acaba cada una. Las flechas para subir y bajar una entidad están ahora dentro de su tarjeta, junto a sus botones, y los separadores hacen de título de cada grupo, con más aire encima. La vista limpia se ve igual que antes.' },
      { titulo: 'Un mismo estilo para toda la app', tipos: ['estructural'], texto: 'Por dentro, NoteApp tiene ahora un «sistema de diseño»: los colores, tamaños de letra, espacios y esquinas tienen nombre y están guardados en un solo sitio. Es lo que permite cambiar el color de la app desde Ajustes › Personalización, y que todo lo nuevo se vea igual que lo que ya hay.' }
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
