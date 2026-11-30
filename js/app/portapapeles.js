// Copiar y pegar entidades (versión 6.2.1.0, 30/11/2026). Las funciones sin interfaz están en js/motor/portapapeles.js.
// Menús: el de cada entidad («Copiar entidad» / «Copiar texto» / «Copiar sección» en un separador, y «Pegar debajo») y
// el del punto de la barra de hojas («Copiar todas las entidades» y «Pegar …» al final de la hoja). Solo en Notas y Agenda.
// state.entClip = resumen de lo copiado ({ n, ventana, nombre }) o null; se lee de localStorage al abrir y cuando otra
// pestaña de NoteApp copia algo (evento «storage»).
NoteApp.partes.push(Base => class extends Base {
  componentDidMount() {
    super.componentDidMount();
    this.setState({ entClip: entClipResumen(entClipLeer()) });
    this._entClipSync = ev => { if (!ev || ev.key === ENT_CLIP_KEY || ev.key === null) this.setState({ entClip: entClipResumen(entClipLeer()) }); };
    window.addEventListener('storage', this._entClipSync);
  }
  componentWillUnmount() {
    if (super.componentWillUnmount) super.componentWillUnmount();
    window.removeEventListener('storage', this._entClipSync);
  }
  entToast(title, body) {
    const id = uid('t');
    this.setState(st => ({ toasts: (st.toasts || []).concat({ id, title, body, when: '' }).slice(-4) }));
    setTimeout(() => this.setState(st => ({ toasts: (st.toasts || []).filter(t => t.id !== id) })), 7000);
  }
  // Copia las entidades de la hoja activa: una (id), una sección (el separador id y las de debajo) o todas (id = null).
  entCopiar(id, seccion) {
    const s = this.state, list = this.entsOf(s); if (!list || s.mode === 'diagrama') return;
    const ents = id == null ? list : seccion ? entSeccion(list, id) : list.filter(e => e.id === id);
    const n = this.curNote(s), sh = this.curSheet(s);
    const r = entClipGuardar(ents, s.mode, (n ? n.name : '') + ' / ' + (sh ? sh.name : ''));
    this.setState({ entMenu: null, menu: false, entClip: r || s.entClip });
    if (!r) { this.entToast('No se pudo copiar', 'El navegador no ha dejado guardar la copia. Prueba otra vez.'); return; }
    const titulo = id == null ? (ents.length === 1 ? 'Entidad copiada' : ents.length + ' entidades copiadas')
      : seccion ? 'Sección copiada' + (ents.length > 1 ? ' (' + ents.length + ' entidades)' : '')
      : ents[0].type === 'text' ? 'Texto copiado' : 'Entidad copiada';
    const la = ents.length === 1 ? 'Pégala' : 'Pégalas';
    this.entToast(titulo, (id != null && !seccion ? '«' + entClipNombre(ents[0]) + '». ' : '') + la + ' desde el menú del punto (el de arriba a la derecha o el de una entidad) en cualquier hoja, también en otro espacio de trabajo.');
  }
  // Pega lo copiado en la hoja activa: debajo de la entidad trasId o, si no hay, al final.
  entPegar(trasId) {
    const s = this.state, p = entClipLeer();
    this.setState({ entMenu: null, menu: false, entClip: entClipResumen(p) });
    if (!p) { this.entToast('No hay nada copiado', 'Copia antes una entidad desde su menú (el punto de su cabecera).'); return; }
    if (s.mode === 'diagrama' || !this.entsOf(s)) return;
    const list = this.entsOf(s), sh = this.curSheet(s);
    const usados = list.filter(e => !NOVAL(e.type)).map(e => e.name).concat(sheetFlags(sh).map(f => f.name));
    const r = entClipPreparar(p, s.mode, usados);
    const nada = !r.ents.length, tipos = [...new Set(r.saltadas)].map(t => ENT_CLIP_NOMBRE_TIPO[t]);
    const otra = p.ventana === 'agenda' ? 'la Agenda' : 'Notas';
    if (nada) { this.entToast('No se puede pegar aquí', 'Lo copiado (' + tipos.join(', ') + ') solo existe en ' + otra + '. Pégalo en una hoja de ' + otra + '.'); return; }
    this.setState(st => ({ notes: this.mapSheet(st, x => {
      const { full, ...y } = x, a = (x.entities || []).slice();
      let k = trasId ? a.findIndex(e => e.id === trasId) : -1; k = k < 0 ? a.length : k + 1;
      a.splice(k, 0, ...r.ents); return { ...y, entities: a };
    }) }));
    const n = r.ents.length, partes = [];
    if (r.renombradas.length) partes.push((r.renombradas.length === 1 ? 'Ya había una entidad con ese nombre: la pegada se llama ' : 'Ya había entidades con esos nombres: las pegadas se llaman ') + r.renombradas.map(([, b]) => '«' + b + '»').join(', ') + '.');
    if (tipos.length) partes.push('No se ha pegado lo que solo existe en ' + otra + ' (' + tipos.join(', ') + ').');
    if (!partes.length) partes.push('Con sus datos, fórmulas y configuración. Si una fórmula usa otra entidad que no has copiado, buscará una con el mismo nombre en esta hoja.');
    this.entToast(n === 1 ? 'Entidad pegada' : n + ' entidades pegadas', partes.join(' '));
  }
});
