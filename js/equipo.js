/* ============================================================
   ÚLTIMA LÍNEA — EQUIPO TÁCTICO
   ------------------------------------------------------------
   Pantalla de selección de operador. Autocontenida igual que
   bestiary.js / arsenal.js: crea su propio panel, no toca la
   lógica del juego, y se engancha sólo a:
     · window.__openEquipo()  — botón EQUIPO TÁCTICO del menú
     · window.SKINS           — registro de personajes (skins.js)

   Los retratos NO son ilustraciones aparte: se hornean del MISMO
   sprite que usa el juego, así lo que se ve en la ficha es
   exactamente lo que sale en partida.
   ============================================================ */
(function(){
  'use strict';

  const zona = document.getElementById('gameArea');
  if (!zona) return;

  const panel = document.createElement('div');
  panel.id = 'equipoPanel';
  panel.className = 'hidden';
  zona.appendChild(panel);

  /* ---------- fichas de presentación ----------
     Viven acá y no en skins.js porque describen al personaje para
     ESTA pantalla. Las barras van en escala 0-100 común, para que
     dos operadores se comparen de un vistazo sin leer números. */
  const FICHAS = {
    cabo: {
      rol: 'ASALTO',
      estrellas: 2,
      resumen: 'Operador de línea. Entrenado para aguantar el frente y sostener la posición cuando la oleada aprieta.',
      arma: 'PISTOLA REGLAMENTARIA',
      fuerte: 'RESISTENCIA',
      debil: 'MOVILIDAD',
      stats: { vida: 100, velocidad: 80, dano: 85, precision: 80, recarga: 85 },
      perfil: {
        nombre: 'AGUANTE',
        desc: 'Formación de asalto clásica: chaleco completo y paso firme bajo fuego.',
        icono: 'escudo'
      }
    },
    sus: {
      rol: 'TIRADORA',
      estrellas: 2,
      resumen: 'Operadora ágil y precisa. Especialista en movilidad y control del campo de batalla.',
      arma: 'SUBFUSIL COMPACTO',
      fuerte: 'MOVILIDAD',
      debil: 'BLINDAJE',
      stats: { vida: 100, velocidad: 95, dano: 80, precision: 90, recarga: 75 },
      perfil: {
        nombre: 'REFLEJOS',
        desc: 'Equipo ligero y paso corto: se reposiciona antes de que el infectado corrija.',
        icono: 'rayo'
      }
    }
  };

  // ranuras futuras: se muestran para que se lea que el roster va a
  // crecer, en vez de dejar huecos vacíos sin explicación
  const BLOQUEADOS = [
    { titulo: 'BLOQUEADO', pista: 'Desbloquea en capítulo 2', tag: 'CAP. 2' },
    { titulo: 'BLOQUEADO', pista: 'Desbloquea en capítulo 3', tag: 'CAP. 3' }
  ];

  /* ---------- iconografía ---------- */
  const SVG = {
    vida:      '<svg viewBox="0 0 24 24"><path d="M12 21s-8-5.1-8-10.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 3.6C20 15.9 12 21 12 21z"/></svg>',
    velocidad: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>',
    dano:      '<svg viewBox="0 0 24 24"><path d="M4 18 16 6l2 2L6 20z"/><path d="M15 3h6v6l-3-3z"/></svg>',
    precision: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.6"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4" stroke="currentColor" stroke-width="2"/></svg>',
    recarga:   '<svg viewBox="0 0 24 24"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H4a8 8 0 1 0 8-7z"/></svg>',
    escudo:    '<svg viewBox="0 0 24 24"><path d="M12 2 4 5v6c0 5 3.4 9.2 8 11 4.6-1.8 8-6 8-11V5z"/></svg>',
    rayo:      '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>',
    arma:      '<svg viewBox="0 0 24 24"><path d="M2 9h14l3 3h3v3h-4l-2 3h-4l-1-3H6l-1 3H2z"/></svg>',
    candado:   '<svg viewBox="0 0 24 24"><path d="M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="15" r="1.6"/></svg>',
    info:      '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 10.5v7" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="7" r="1.3"/></svg>'
  };
  const CALAVERA = (window.UPG && window.UPG.SKULL) ? window.UPG.SKULL :
    '<svg viewBox="0 0 24 24"><path d="M12 2C7 2 4 5.4 4 9.8c0 2.6 1.2 4 2.4 5v3.4h11.2V14.8C18.8 13.8 20 12.4 20 9.8 20 5.4 17 2 12 2z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="10" r="1.9"/><circle cx="15" cy="10" r="1.9"/></svg>';

  /* ---------- hornear retratos del sprite real ---------- */
  function bake(rows, palette, escala){
    const cols = Math.max.apply(null, rows.map(r => r.length));
    const c = document.createElement('canvas');
    c.width = cols*escala; c.height = rows.length*escala;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    for (let r=0; r<rows.length; r++){
      for (let col=0; col<rows[r].length; col++){
        const ch = rows[r][col];
        if (ch === '.') continue;
        const color = palette[ch];
        if (!color) continue;
        x.fillStyle = color;
        x.fillRect(col*escala, r*escala, escala, escala);
      }
    }
    return c;
  }

  // Cabo se compone de sus piezas, cada una con SU escala propia:
  // colapsarlas a una sola escala es justo lo que lo deforma
  function retratoCabo(escala){
    try {
      if (typeof CAT_TORSO === 'undefined') return null;
      const eC = escala, eH = Math.max(1, Math.round(escala*0.75));
      const cab = bake(CAT_HEAD, CAT_PALETTE, eH);
      const cue = bake(CAT_NECK, CAT_PALETTE, eH);
      const tor = bake(CAT_TORSO, CAT_PALETTE, eC);
      const pie = bake(CAT_LEG, CAT_PALETTE, eC);
      const w = Math.max(tor.width, cab.width) + 8;
      const h = cab.height + (cue.height - eH) + tor.height + pie.height;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      const cx = Math.round(w/2);
      let y = 0;
      x.drawImage(cab, cx - Math.round(cab.width/2), y); y += cab.height;
      x.drawImage(cue, cx - Math.round(cue.width/2), y - eH); y += cue.height - eH;
      x.drawImage(tor, cx - Math.round(tor.width/2), y); y += tor.height;
      x.drawImage(pie, cx - pie.width - eC, y);
      x.drawImage(pie, cx + eC, y);
      return c;
    } catch(e){ return null; }
  }

  function retrato(sk, escala){
    // en partida el sprite va sin arma (el juego dibuja la suya encima
    // y la rota al apuntar); acá no hay nada que la complete, así que
    // se prefiere la rejilla de retrato cuando la skin la trae
    if (sk.tipo === 'entera') return bake(sk.retrato || sk.rows, sk.palette, escala);
    return retratoCabo(escala);
  }

  /* ---------- estado ---------- */
  let seleccion = null;

  const ORDEN_STATS = [
    ['vida','VIDA'], ['velocidad','VELOCIDAD'], ['dano','DAÑO'],
    ['precision','PRECISIÓN'], ['recarga','RECARGA']
  ];

  // barra segmentada de 10 celdas: número fijo para que dos operadores
  // se comparen visualmente sin tener que leer los valores
  function barra(valor){
    const llenas = Math.round(Math.max(0, Math.min(100, valor)) / 10);
    let out = '<span class="eqBar">';
    for (let i=0; i<10; i++) out += `<i class="${i < llenas ? 'on' : ''}"></i>`;
    return out + '</span>';
  }

  function estrellas(n){
    let out = '';
    for (let i=0; i<3; i++) out += `<span class="${i < n ? 'on' : ''}">★</span>`;
    return out;
  }

  function click(){
    if (typeof playClickSound === 'function'){ try { playClickSound(); } catch(e){} }
  }

  /* ---------- construcción ---------- */
  function construir(){
    panel.innerHTML = `
      <div class="eqCard">
        <header class="eqHead">
          <span class="eqCrest">${CALAVERA}</span>
          <div class="eqTitles">
            <h3>EQUIPO TÁCTICO</h3>
            <span>Elegí a tu operador</span>
          </div>
          <button type="button" class="eqClose" aria-label="Cerrar">✕</button>
        </header>

        <div class="eqMain">
          <aside class="eqRoster">
            <h4>OPERADORES</h4>
            <div class="eqRosterList"></div>
          </aside>

          <section class="eqStage">
            <div class="eqStageTop">
              <h2 class="eqName"></h2>
              <div class="eqStars"></div>
              <span class="eqRole"></span>
              <p class="eqResumen"></p>
            </div>
            <div class="eqPedestal">
              <button type="button" class="eqArrow prev" aria-label="Anterior">◀</button>
              <div class="eqRetrato"></div>
              <button type="button" class="eqArrow next" aria-label="Siguiente">▶</button>
            </div>
            <div class="eqInfoBox">
              <h5>INFORMACIÓN</h5>
              <div class="eqInfoRow">
                <div class="eqInfoCell"><span class="ic">${SVG.arma}</span><b>ARMA INICIAL</b><i class="vArma"></i></div>
                <div class="eqInfoCell"><span class="ic up">${SVG.velocidad}</span><b>FORTALEZA</b><i class="vFuerte"></i></div>
                <div class="eqInfoCell"><span class="ic down">${SVG.vida}</span><b>DEBILIDAD</b><i class="vDebil"></i></div>
              </div>
            </div>
          </section>

          <aside class="eqSide">
            <div class="eqBlock">
              <h4>ESTADÍSTICAS</h4>
              <div class="eqStats"></div>
            </div>
            <div class="eqBlock eqAbility">
              <h4>PERFIL DE COMBATE</h4>
              <div class="eqAbilityBody">
                <span class="eqAbilityIcon"></span>
                <div class="eqAbilityText">
                  <b class="vPerfNombre"></b>
                  <p class="vPerfDesc"></p>
                </div>
              </div>
            </div>
            <button type="button" class="eqUsar">SELECCIONAR</button>
          </aside>
        </div>

        <footer class="eqFoot">
          <span class="eqFootIc">${SVG.info}</span>
          <p>Cada operador cambia el aspecto de tu soldado en partida.<br>
             Elegí el que mejor se adapte a tu estilo de juego.</p>
          <div class="eqFootRoster"></div>
        </footer>
      </div>`;

    panel.querySelector('.eqClose').addEventListener('click', cerrar);
    panel.addEventListener('click', e => { if (e.target === panel) cerrar(); });
    panel.querySelector('.eqUsar').addEventListener('click', () => {
      if (seleccion && window.SKINS) { window.SKINS.elegir(seleccion); pintar(); click(); }
    });
    panel.querySelector('.eqArrow.prev').addEventListener('click', () => mover(-1));
    panel.querySelector('.eqArrow.next').addEventListener('click', () => mover(1));
  }

  function mover(dir){
    if (!window.SKINS) return;
    const ids = window.SKINS.lista().map(s => s.id);
    const i = ids.indexOf(seleccion);
    seleccion = ids[(i + dir + ids.length) % ids.length];
    click(); pintar();
  }

  /* ---------- pintado ---------- */
  function pintar(){
    if (!window.SKINS) return;
    const activo = window.SKINS.actual();
    if (!seleccion) seleccion = activo;

    const sk = window.SKINS.datos(seleccion);
    const f = FICHAS[seleccion] || FICHAS.cabo;

    // roster lateral
    const lista = panel.querySelector('.eqRosterList');
    lista.innerHTML = '';
    window.SKINS.lista().forEach(s => {
      const fs = FICHAS[s.id] || {};
      const it = document.createElement('button');
      it.type = 'button';
      it.className = 'eqRosterItem'
        + (s.id === seleccion ? ' sel' : '')
        + (s.id === activo ? ' activo' : '');
      it.innerHTML = `<span class="rMini"></span>
        <span class="rTxt"><b>${s.nombre}</b><i>${fs.rol || ''}</i></span>
        ${s.id === activo ? '<span class="rDot"></span>' : ''}`;
      const mini = retrato(s, 2);
      if (mini) it.querySelector('.rMini').appendChild(mini);
      it.addEventListener('click', () => { seleccion = s.id; click(); pintar(); });
      lista.appendChild(it);
    });
    BLOQUEADOS.forEach(b => {
      const it = document.createElement('div');
      it.className = 'eqRosterItem bloqueado';
      it.innerHTML = `<span class="rMini">${SVG.candado}</span>
        <span class="rTxt"><b>${b.titulo}</b><i>${b.pista}</i></span>`;
      lista.appendChild(it);
    });

    // tarima central
    panel.querySelector('.eqName').textContent = sk.nombre;
    panel.querySelector('.eqStars').innerHTML = estrellas(f.estrellas || 1);
    panel.querySelector('.eqRole').textContent = f.rol || '';
    panel.querySelector('.eqResumen').textContent = f.resumen || '';

    const cont = panel.querySelector('.eqRetrato');
    cont.innerHTML = '';
    const grande = retrato(sk, 5);
    if (grande) cont.appendChild(grande);

    panel.querySelector('.vArma').textContent = f.arma || '—';
    panel.querySelector('.vFuerte').textContent = f.fuerte || '—';
    panel.querySelector('.vDebil').textContent = f.debil || '—';

    // estadísticas
    panel.querySelector('.eqStats').innerHTML = ORDEN_STATS.map(([k, etiqueta]) => `
      <div class="eqStatRow">
        <span class="sIc">${SVG[k] || ''}</span>
        <span class="sName">${etiqueta}</span>
        ${barra(f.stats[k])}
        <b class="sVal">${f.stats[k]}</b>
      </div>`).join('');

    // perfil de combate
    panel.querySelector('.eqAbilityIcon').innerHTML = SVG[f.perfil.icono] || SVG.escudo;
    panel.querySelector('.vPerfNombre').textContent = f.perfil.nombre;
    panel.querySelector('.vPerfDesc').textContent = f.perfil.desc;

    // botón
    const btn = panel.querySelector('.eqUsar');
    const yaEsta = (seleccion === activo);
    btn.disabled = yaEsta;
    btn.textContent = yaEsta ? 'OPERADOR ACTIVO' : 'SELECCIONAR';

    // roster inferior
    const pie = panel.querySelector('.eqFootRoster');
    pie.innerHTML = '';
    window.SKINS.lista().forEach(s => {
      const t = document.createElement('button');
      t.type = 'button';
      t.className = 'eqTile' + (s.id === seleccion ? ' sel' : '');
      t.innerHTML = '<span class="tMini"></span><i>' + s.nombre + '</i>';
      const mini = retrato(s, 2);
      if (mini) t.querySelector('.tMini').appendChild(mini);
      t.addEventListener('click', () => { seleccion = s.id; click(); pintar(); });
      pie.appendChild(t);
    });
    BLOQUEADOS.forEach(b => {
      const t = document.createElement('div');
      t.className = 'eqTile bloqueado';
      t.innerHTML = `<span class="tMini">${SVG.candado}</span><i>${b.tag}</i>`;
      pie.appendChild(t);
    });
  }

  /* ---------- apertura ---------- */
  function abrir(){
    if (!panel.querySelector('.eqCard')) construir();
    seleccion = window.SKINS ? window.SKINS.actual() : null;
    pintar();
    panel.classList.remove('hidden');
    click();
  }

  function cerrar(){
    panel.classList.add('hidden');
    click();
  }

  window.addEventListener('keydown', e => {
    if (panel.classList.contains('hidden')) return;
    if (e.code === 'Escape'){ e.stopPropagation(); cerrar(); }
    if (e.code === 'ArrowLeft')  mover(-1);
    if (e.code === 'ArrowRight') mover(1);
  }, true);

  window.__openEquipo = abrir;
})();
