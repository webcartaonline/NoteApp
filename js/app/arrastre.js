// Mover entidades arrastrándolas (versión 6.0.0.0, 28/11/2026). Ver AGENTS.md → «Mover entidades (arrastrar)».
//
// En la vista sucia, cada entidad (y cada separador) lleva al final de su cabecera un asa (assets/arrastrar.svg, seis
// puntos). Al arrastrarla:
//   · la tarjeta se queda en su sitio, apagada (.entidades-arrastrando), para que se vea de dónde sale;
//   · una ficha pequeña con su icono y su nombre (.entidades-arrastre-ficha) sigue al puntero;
//   · una raya del color principal (.entidades-destino) marca entre qué dos entidades quedará; si soltarla ahí no la
//     cambiaría de sitio, no sale raya;
//   · cerca del borde de arriba o de abajo de la columna, la columna se desplaza sola;
//   · al soltar se coloca en su sitio (entMoverAntes). Esc o soltar sin cambiar de sitio la deja como estaba.
// Con el teclado: el asa recibe el foco y las flechas arriba / abajo la mueven un puesto (moveEnt), como antes las flechas.
// Funciona con ratón, dedo y lápiz (eventos pointer; el asa tiene touch-action: none para que el dedo no desplace la página).
//
// Estado temporal (no se guarda: no está en NA_KEEP): state.entDrag = null o { id, y, nombre, icono }: la entidad que se
// mueve, y = altura de la raya en px dentro de .entidades-caja (null = sin raya), y el nombre y el icono de la ficha.
// Solo cambia cuando cambia el destino. La ficha se mueve con transform directamente en el DOM (this._arr), para no
// redibujar la app en cada movimiento del ratón.
const ARR_BORDE = 56;  // px desde el borde de arriba o de abajo de la columna en los que empieza a desplazarse sola
const ARR_VEL = 16;    // px por fotograma, como mucho, al desplazarse sola
const ARR_HUECO = 6;   // px de la raya por fuera de la primera o de la última entidad

NoteApp.partes.push(Base => class extends Base {
  // Pulsar el asa: empieza el arrastre
  arrInicio(ev, id) {
    if (this._arr || (ev.button != null && ev.button !== 0)) return;
    const asa = ev.currentTarget, tarjeta = asa && asa.closest('.entidades-caja-2');
    const caja = tarjeta && tarjeta.closest('.entidades-caja'), col = caja && caja.closest('[data-scroll]');
    if (!tarjeta || !caja || !col) return;
    const items = [...caja.querySelectorAll('.entidades-caja-2')], from = items.indexOf(tarjeta);
    if (from < 0 || items.length < 2) return;
    ev.preventDefault(); ev.stopPropagation();
    const a = document.activeElement; if (a && a.blur && a !== document.body) a.blur();
    const d = this._arr = { id, tarjeta, caja, col, items, from, to: from, x: ev.clientX, y: ev.clientY, pid: ev.pointerId,
      sMax: Math.max(0, col.scrollHeight - col.clientHeight) }; // la columna no se desplaza más allá de su final
    d.mover = e => { if (e.pointerId === d.pid) { d.x = e.clientX; d.y = e.clientY; this.arrPaso(); } };
    d.soltar = e => { if (e.pointerId === d.pid) this.arrFin(e.type === 'pointerup'); };
    d.tecla = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.arrFin(false); } };
    window.addEventListener('pointermove', d.mover);
    window.addEventListener('pointerup', d.soltar);
    window.addEventListener('pointercancel', d.soltar);
    window.addEventListener('keydown', d.tecla, true);
    document.body.classList.add('na-arrastrando'); // cursor de mano cerrada y sin seleccionar texto (base.css)
    const ent = ((this.curSheet(this.state) || {}).entities || []).find(x => x.id === id) || {};
    const nombre = ent.type === 'sep' ? (ent.title || 'Separador') : ent.type === 'text' ? 'Texto' : (ent.name || '');
    const icono = ent.type === 'sep' ? 'assets/texto-grande.svg' : ENT_ICON[ent.type] || ENT_ICON.expr;
    this.setState({ entDrag: { id, y: null, nombre, icono }, entMenu: null, colMenu: null, field: null, focusId: null }, () => this.arrPaso());
    const bucle = () => { if (this._arr !== d) return; this.arrDesplazar(); d.raf = requestAnimationFrame(bucle); };
    d.raf = requestAnimationFrame(bucle);
  }
  // Mueve la ficha con el puntero y calcula dónde quedaría la entidad
  arrPaso() {
    const d = this._arr; if (!d) return;
    const ficha = document.querySelector('.entidades-arrastre-ficha');
    if (ficha) { // a la derecha del puntero; si no cabe (el asa está a la derecha), a su izquierda
      const w = ficha.offsetWidth, h = ficha.offsetHeight;
      const x = d.x + 14 + w > window.innerWidth - 8 ? d.x - 14 - w : d.x + 14;
      ficha.style.transform = 'translate(' + Math.round(Math.max(8, x)) + 'px,' + Math.round(d.y - h / 2) + 'px)';
    }
    // Destino: delante de la primera entidad (sin contar la que se mueve) cuyo centro queda por debajo del puntero
    let to = d.items.length;
    for (let i = 0; i < d.items.length; i++) {
      if (i === d.from) continue;
      const r = d.items[i].getBoundingClientRect();
      if (d.y < r.top + r.height / 2) { to = i; break; }
    }
    d.to = to;
    let y = null;
    if (to !== d.from && to !== d.from + 1) {
      const cr = d.caja.getBoundingClientRect();
      const pr = to > 0 ? d.items[to - 1].getBoundingClientRect() : null, nx = to < d.items.length ? d.items[to].getBoundingClientRect() : null;
      y = Math.round((pr && nx ? (pr.bottom + nx.top) / 2 : pr ? pr.bottom + ARR_HUECO : nx.top - ARR_HUECO) - cr.top);
    }
    const cur = this.state.entDrag;
    if (cur && cur.y !== y) this.setState(s => s.entDrag ? { entDrag: { ...s.entDrag, y } } : null);
  }
  // Cerca de los bordes de la columna, la desplaza (en cada fotograma mientras se arrastra)
  arrDesplazar() {
    const d = this._arr; if (!d) return;
    const r = d.col.getBoundingClientRect();
    let v = 0;
    if (d.y < r.top + ARR_BORDE) v = -Math.ceil(ARR_VEL * Math.min(1, (r.top + ARR_BORDE - d.y) / ARR_BORDE));
    else if (d.y > r.bottom - ARR_BORDE) v = Math.ceil(ARR_VEL * Math.min(1, (d.y - (r.bottom - ARR_BORDE)) / ARR_BORDE));
    if (!v) return;
    const antes = d.col.scrollTop; d.col.scrollTop = Math.min(d.sMax, Math.max(0, antes + v));
    if (d.col.scrollTop !== antes) this.arrPaso();
  }
  // Soltar (ok = true) o cancelar
  arrFin(ok) {
    const d = this._arr; if (!d) return;
    this._arr = null;
    cancelAnimationFrame(d.raf);
    window.removeEventListener('pointermove', d.mover);
    window.removeEventListener('pointerup', d.soltar);
    window.removeEventListener('pointercancel', d.soltar);
    window.removeEventListener('keydown', d.tecla, true);
    document.body.classList.remove('na-arrastrando');
    const cambia = ok && d.to !== d.from && d.to !== d.from + 1;
    const antesDe = cambia && d.to < d.items.length ? d.items[d.to].getAttribute('data-ent') : null; // null = al final
    if (!cambia) { this.setState({ entDrag: null }); return; }
    this.setState(s => ({ entDrag: null, ...this.mapEnts(s, a => entMoverAntes(a, d.id, antesDe)) }));
  }
  // Teclado sobre el asa: flechas arriba / abajo mueven un puesto (y el foco sigue en el asa de la misma entidad)
  arrTecla(ev, id) {
    const k = ev.key, d = k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0;
    if (!d) return;
    ev.preventDefault(); ev.stopPropagation();
    this.moveEnt(id, d);
    setTimeout(() => { const b = document.querySelector('[data-ent="' + id + '"] .entidad-cabecera-arrastrar'); if (b) b.focus(); }, 0);
  }
  componentWillUnmount() {
    if (this._arr) this.arrFin(false);
    if (super.componentWillUnmount) super.componentWillUnmount();
  }
});

// Lista de entidades con la entidad «id» movida justo delante de la entidad «antesDe» (o al final si antesDe es null)
function entMoverAntes(lista, id, antesDe) {
  const e = lista.find(x => x.id === id); if (!e || id === antesDe) return lista;
  const resto = lista.filter(x => x.id !== id), i = antesDe ? resto.findIndex(x => x.id === antesDe) : -1;
  if (i < 0) resto.push(e); else resto.splice(i, 0, e);
  return resto;
}
