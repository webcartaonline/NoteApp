// Menú Personalización de la página de Ajustes (componente componentes/ajustes-personal/). Ver AGENTS.md → «Personalización».
// · Color principal: elegir uno de los colores preparados (NA_COLORES) o «Personalizado» (cualquier color, con el
//   selector del sistema o escribiendo su código #rrggbb). Se aplica al momento en toda la app.
// Los cálculos de color están en js/motor/colores.js. Lo que se guarda va en state.config.aspecto
// ({ color, propio }, ver colores.js); sin color = el verde de serie.
// El color es global (el mismo en todos los espacios de trabajo). Para que cada espacio tenga el suyo, ver
// NA_ASPECTO_POR_ESPACIO en colores.js (aquí solo cambia el texto de perAlcanceTxt()).
//
// Estado temporal (no se guarda: no está en NA_KEEP): state.perCodigo = lo que se está escribiendo en el campo del
// código (null = enseña el código del color actual).
const AJ_PERSONAL_SECS = [['color', 'Color principal']];
const perAlcanceTxt = () => NA_ASPECTO_POR_ESPACIO
  ? 'Este color es solo del espacio de trabajo abierto; los demás tienen el suyo (de serie, el verde).'
  : 'El color es el mismo en todos tus espacios de trabajo.';

NoteApp.partes.push(Base => class extends Base {
  // Se pone el color guardado antes de dibujar nada, así la app no aparece un momento en verde
  _colorAplicado = naAspectoAplicar(naColorDe(this.state));
  _colorPend = null; // color del selector mientras se arrastra (aún sin guardar)
  componentDidUpdate(a, b) {
    if (super.componentDidUpdate) super.componentDidUpdate(a, b);
    // Si el color cambia por cualquier motivo (elegirlo, abrir otro espacio, importar…), se ponen sus tonos
    const c = this._colorPend || naColorDe(this.state);
    if (c !== this._colorAplicado) this._colorAplicado = naAspectoAplicar(c);
  }
  componentWillUnmount() {
    if (super.componentWillUnmount) super.componentWillUnmount();
    clearTimeout(this._perT);
  }
  // Guarda el color principal. propio = viene de «Personalizado» (se recuerda para su botón).
  perPoner(color, propio) {
    const hex = naHex(color); if (!hex) return;
    clearTimeout(this._perT); this._colorPend = null;
    this.setState(s => {
      const a = { ...((s.config || {}).aspecto || {}) };
      if (hex === NA_COLOR_BASE) delete a.color; else a.color = hex;
      if (propio && hex !== NA_COLOR_BASE) a.propio = hex;
      const config = { ...(s.config || {}) };
      if (Object.keys(a).length) config.aspecto = a; else delete config.aspecto;
      return { config, perCodigo: null };
    });
  }
  // Selector de color del sistema: mientras se arrastra se ven los tonos al momento y se guarda al parar
  perSelector(color) {
    const hex = naHex(color); if (!hex) return;
    this._colorPend = hex; this._colorAplicado = naAspectoAplicar(hex);
    clearTimeout(this._perT); this._perT = setTimeout(() => this.perPoner(hex, true), 180);
  }
  // Campo del código: se aplica al escribir las 6 cifras, con Intro o al salir del campo
  perCodigo(txt, fin) {
    const t = String(txt || '').trim(), hex = naHex(t), completo = /^#?[0-9a-f]{6}$/i.test(t);
    if (hex && (completo || fin)) { this.perPoner(hex, !NA_COLORES.some(c => c.hex === hex)); return; }
    if (fin) {
      if (t) this.fsToast('Código no válido', 'Escribe # y seis cifras o letras de la a a la f. Por ejemplo: #2f6fde.');
      this.setState({ perCodigo: null });
      return;
    }
    this.setState({ perCodigo: txt });
  }
  // Valores para la plantilla (se añaden en ajVals, js/app/ajustes.js)
  perVals(s, sec) {
    const a = (s.config || {}).aspecto || {}, hex = this._colorPend || naColorDe(s);
    const preparado = NA_COLORES.find(c => c.hex === hex), propio = naHex(a.propio) || (!preparado ? hex : null);
    const aviso = naColorAviso(hex);
    return {
      perEsColor: sec !== 'otro',
      perColores: NA_COLORES.map(c => {
        const on = c.hex === hex;
        return { nombre: c.nombre, hex: c.hex, on, cls: on ? 'ajustes-personal-color-on' : '',
          titulo: on ? c.nombre + ' (elegido)' : 'Usar el ' + c.nombre.toLowerCase() + ' como color principal' + (c.hex === NA_COLOR_BASE ? ' (el de serie)' : ''),
          pick: () => this.perPoner(c.hex, false) };
      }),
      perPropioHex: propio || hex,
      perPropioFondo: propio || 'transparent',
      perPropioCls: (!preparado ? 'ajustes-personal-color-on' : '') + (propio ? '' : ' ajustes-personal-propio-vacio'),
      perPropioTitulo: !preparado ? 'Color personalizado (elegido): pulsa para cambiarlo'
        : propio ? 'Volver a tu color personalizado o elegir otro' : 'Elegir cualquier color',
      perPropioCambia: e => this.perSelector(e.target.value),
      perHex: hex,
      perCodigo: s.perCodigo != null ? s.perCodigo : hex,
      perCodigoCambia: e => this.perCodigo(e.target.value, false),
      perCodigoTecla: e => { if (e.key === 'Enter') { e.preventDefault(); this.perCodigo(e.target.value, true); e.target.blur(); } else if (e.key === 'Escape' && this.state.perCodigo != null) { e.stopPropagation(); this.setState({ perCodigo: null }); } }, // Esc: primero deshace lo escrito; si no hay nada, cierra Ajustes
      perCodigoSale: e => { if (this.state.perCodigo != null) this.perCodigo(e.target.value, true); },
      perCodigoTexto: preparado ? 'Código del color ' + preparado.nombre.toLowerCase() + '. Escribe otro código para usar cualquier color.' : 'Código de tu color personalizado. Escribe otro para cambiarlo.',
      perHayAviso: !!aviso, perAviso: aviso,
      perEsBase: hex === NA_COLOR_BASE,
      perVolver: () => this.perPoner(NA_COLOR_BASE, false),
      perAlcance: perAlcanceTxt()
    };
  }
});
