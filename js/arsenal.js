/* ============================================================
   ÚLTIMA LÍNEA — ARSENAL
   ------------------------------------------------------------
   Progresión PERSISTENTE entre partidas, al contrario que la
   tienda (monedas de una sola partida) y que las mejoras
   (upgrades.js, que se reinician al morir).

   Se gana CHATARRA al terminar cada partida y se gasta en:
     · Desbloquear armas (escopeta y metralleta).
     · Subirlas de nivel, hasta 5: más daño y más cadencia.
     · Colocarlas en las 2 ranuras de armamento. Lo que esté en una
       ranura llega puesto desde el arranque de la partida (ver
       setupState() en game.js) — ya no hay que comprarlo de nuevo
       en la tienda cada vez.

   La PISTOLA no ocupa ranura ni se mejora: es el arma de arranque
   y se retira sola en cuanto comprás una de las dos del
   equipamiento (ver pistolRetired en weapons.js). Acá aparece
   como ficha informativa, para que se entienda qué hace y por qué
   desaparece.

   Las 2 ranuras de ARROJADIZOS ya están montadas y se guardan,
   pero salen bloqueadas: ver ITEMS_ACTIVOS más abajo.

   Los ARROJADIZOS (granada y molotov) funcionan IGUAL que las armas,
   con su propio catálogo, niveles y ranuras (state.objetos), pero
   valores separados (MAX_NIVEL_OBJ, COSTE_NIVEL_OBJ...) para no
   arriesgar la progresión de armas ya probada. Sólo cuentan si están
   desbloqueados Y equipados en una ranura — eso es lo que decide si
   aparecen o no en la partida (ver throwables.js, resetThrowables()),
   en CUALQUIER capítulo: no hay atadura a la oleada.
   OJO: acá el id interno es 'granada' (heredado del catálogo
   original), pero shop.js/throwables.js usan 'grenade' para nombrar
   el mismo objeto — el puente entre los dos vive en throwables.js.

   NO toca la lógica del juego. Expone window.ARSENAL y el resto
   del proyecto le pregunta:
     ARSENAL.weaponDamageMult(w)    — weapons.js, en getWeaponStats
     ARSENAL.weaponFireRateMult(w)  — weapons.js, en getWeaponStats
     ARSENAL.isEquipped(w)          — uso interno, ficha del arsenal
     ARSENAL.state.equipo           — game.js, en setupState(): decide
                                       con qué arma arrancás la partida
     ARSENAL.awardRun(...)          — game.js, al terminar la partida
     ARSENAL.isObjetoEquipped(id)   — throwables.js: ¿está disponible
                                       este arrojadizo en esta partida?
     ARSENAL.objCapacidad(id)       — throwables.js: reserva máxima
     ARSENAL.objDanoMult(id)        — throwables.js: multiplicador de daño
   Si este archivo no carga, todo sigue funcionando: cada punto de
   enganche comprueba que ARSENAL exista antes de preguntarle (y sin
   arsenal.js, los arrojadizos simplemente no aparecen — no hay forma
   de desbloquearlos sin el panel).
   ============================================================ */
(function(){
  'use strict';

  const CLAVE = 'ultimaLinea.arsenal';

  /* ---------- 1 · catálogo ---------- */
  const MAX_NIVEL = 5;
  const COSTE_NIVEL = [140, 260, 430, 680];   // de nv1→2, 2→3, 3→4, 4→5

  // Las barras (0-10) son la lectura de un vistazo de en qué es buena
  // cada arma; los números finos van en las líneas de detalle.
  const ARMAS = [
    {
      id: 'pistol',
      nombre: 'PISTOLA TÁCTICA',
      corto: 'PISTOLA',
      alias: 'Arma de dotación · sólo primeras oleadas',
      desbloqueo: 0,
      base: true,                  // ni se mejora ni ocupa ranura
      color: '#b9b19a',
      texto: 'Lo único que te dieron al salir. Precisa a media distancia y siempre fiable, pero se queda corta en cuanto la horda aprieta. Al comprar tu primera arma del equipamiento la dejás atrás.',
      barras: { dano: 5, cadencia: 5, alcance: 8 },
      detalle: ['Zona óptima 140–260 px', '1 bala por disparo', 'Se retira al comprar otra arma']
    },
    {
      id: 'shotgun',
      nombre: 'ESCOPETA DE ASALTO',
      corto: 'ESCOPETA',
      alias: 'Recortada de control de masas',
      desbloqueo: 320,
      color: '#c98a3a',
      texto: 'Tres perdigones por disparo y un empujón que para en seco a lo que tenga delante. Devastadora pegada al enemigo, casi inútil de lejos.',
      barras: { dano: 9, cadencia: 3, alcance: 3 },
      detalle: ['Zona óptima 50–120 px', '3 perdigones · 2 balas por disparo', 'Empuje ×1.8']
    },
    {
      id: 'smg',
      nombre: 'METRALLETA COMPACTA',
      corto: 'METRALLETA',
      alias: 'Subfusil de patrulla',
      desbloqueo: 420,
      color: '#7f9bc4',
      texto: 'Cadencia altísima y automática. Cada bala pega poco, pero sostiene una línea entera si sabés administrar el cargador.',
      barras: { dano: 3, cadencia: 9, alcance: 5 },
      detalle: ['Zona óptima 90–180 px', '1 bala por disparo', 'Fuego automático']
    },
    {
      id: 'rifle',
      nombre: 'RIFLE DE PRECISIÓN',
      corto: 'RIFLE',
      alias: 'Fusil de tirador · pasillo largo',
      // el más caro del arsenal: es el arma que da vuelta el capítulo 2 y
      // tiene que costar llegar hasta ella
      desbloqueo: 620,
      color: '#8b94a0',
      texto: 'Un tiro por segundo y medio, pero ese tiro atraviesa a tres y le abre el casco a cualquiera. Manda en el pasillo largo del hospital: mientras los tengas lejos, no llegan. Si te los dejás encima, no sirve para nada.',
      barras: { dano: 8, cadencia: 2, alcance: 10 },
      detalle: ['Zona óptima 250–560 px', 'Atraviesa hasta 3 enemigos', '+60% de daño a casco y escudo', '2 balas por disparo']
    }
  ];

  /* ---------- 2 · arrojadizos ----------
     Mismo formato de ficha que ARMAS (nombre/alias/texto/barras/
     detalle), pero con su propio tope de nivel y curva de costo —
     ver MAX_NIVEL_OBJ/COSTE_NIVEL_OBJ más abajo. Disponibles en
     cualquier capítulo en cuanto se desbloquean y equipan
     (throwables.js lo comprueba con ARSENAL.isObjetoEquipped()). */
  const ITEMS_ACTIVOS = true;
  const ITEM_SLOTS = 2;
  const MAX_NIVEL_OBJ = 3;
  const COSTE_NIVEL_OBJ = [200, 360];        // de nv1→2, 2→3
  const DANO_POR_NIVEL_OBJ = 0.10;           // +10% de daño por nivel
  const CAPACIDAD_POR_NIVEL_OBJ = 1;         // +1 de reserva máxima por nivel

  const OBJETOS = [
    {
      id: 'granada',
      nombre: 'GRANADA DE FRAGMENTACIÓN',
      corto: 'GRANADA',
      alias: 'Carga explosiva de área',
      desbloqueo: 520,
      color: '#8a9a6a',
      capBase: 2,                  // reserva máxima en nivel 1
      texto: 'Un estallido que no perdona a quien esté agrupado encima. Ignora casco y escudo — lo que tenga la mala suerte de estar cerca, cae.',
      barras: { dano: 8, alcance: 6, cantidad: 4 },
      detalle: ['Radio de estallido limitado, más daño en el centro', 'Ignora casco y escudo', 'Se repone en la tienda de campaña']
    },
    {
      id: 'molotov',
      nombre: 'MOLOTOV',
      corto: 'MOLOTOV',
      alias: 'Bomba incendiaria improvisada',
      desbloqueo: 580,
      color: '#c96a2a',
      capBase: 2,
      texto: 'No explota: prende un charco que se queda ardiendo un rato. Sirve para cerrar un pasillo o una acumulación que no para de crecer.',
      barras: { dano: 5, alcance: 5, cantidad: 3 },
      detalle: ['Daño sostenido mientras arde', 'Cubre una zona, no un punto', 'Se repone en la tienda de campaña']
    }
  ];

  /* ---------- 3 · estado persistente ---------- */
  const POR_DEFECTO = {
    chatarra: 0,
    niveles:  { shotgun: 1, smg: 1, rifle: 1 },
    abiertas: { shotgun: false, smg: false, rifle: false },
    equipo:   [null, null],
    objetos:  [null, null],
    nivelesObj:  { granada: 1, molotov: 1 },
    abiertasObj: { granada: false, molotov: false },
    mejorPuntaje: 0,
    mejorOleada: 0
  };

  let state = JSON.parse(JSON.stringify(POR_DEFECTO));

  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado){
      const g = JSON.parse(guardado);
      state.chatarra     = g.chatarra || 0;
      state.mejorPuntaje = g.mejorPuntaje || 0;
      state.mejorOleada  = g.mejorOleada || 0;
      // fusión defensiva: si mañana se añade un arma nueva, los guardados
      // viejos no la tendrían y quedaría en undefined
      ARMAS.filter(a => !a.base).forEach(a => {
        state.niveles[a.id]  = (g.niveles && g.niveles[a.id]) || 1;
        state.abiertas[a.id] = !!(g.abiertas && g.abiertas[a.id]);
      });
      OBJETOS.forEach(o => {
        state.nivelesObj[o.id]  = (g.nivelesObj && g.nivelesObj[o.id]) || 1;
        state.abiertasObj[o.id] = !!(g.abiertasObj && g.abiertasObj[o.id]);
      });
      if (Array.isArray(g.equipo))  state.equipo  = g.equipo.slice(0,2);
      if (Array.isArray(g.objetos)) state.objetos = g.objetos.slice(0,ITEM_SLOTS);
    }
  } catch(e){ /* sin almacenamiento: se juega sin progreso guardado */ }

  function guardar(){
    try { localStorage.setItem(CLAVE, JSON.stringify(state)); } catch(e){}
  }

  function sanear(){
    while (state.equipo.length < 2) state.equipo.push(null);
    while (state.objetos.length < ITEM_SLOTS) state.objetos.push(null);
    // un arma bloqueada no puede quedar equipada (p.ej. si se borró el guardado)
    state.equipo = state.equipo.map(w => (w && state.abiertas[w]) ? w : null);
    state.objetos = state.objetos.map(o => (o && state.abiertasObj[o]) ? o : null);
  }
  sanear();

  /* ---------- 4 · lo que el resto del juego pregunta ---------- */
  const DANO_POR_NIVEL = 0.09;      // +9% de daño por nivel
  const CADENCIA_POR_NIVEL = 0.04;  // +4% de cadencia por nivel

  function nivelDe(w){ return state.niveles[w] || 1; }

  function weaponDamageMult(w){
    return 1 + (nivelDe(w) - 1) * DANO_POR_NIVEL;
  }
  // weapons.js DIVIDE fireRate por esto: mayor valor = dispara más rápido
  function weaponFireRateMult(w){
    return 1 + (nivelDe(w) - 1) * CADENCIA_POR_NIVEL;
  }

  function isEquipped(w){
    return state.equipo.indexOf(w) !== -1;
  }

  /* Recompensa al terminar la partida. La llama game.js tanto al morir
     como al completar el demo. El grueso sale de la oleada alcanzada y
     no de las monedas sobrantes: si fuera al revés, castigaría a quien
     gasta en la tienda, que es justo lo que tiene que hacer. */
  const CHATARRA_POR_OLEADA = 14;
  const FRACCION_MONEDAS = 1;   // conversión completa: 100 monedas sin gastar = 100 de chatarra
  function awardRun(puntaje, oleada, monedasRestantes){
    const porOleada  = Math.max(0, oleada|0) * CHATARRA_POR_OLEADA;
    const porMonedas = Math.floor(Math.max(0, monedasRestantes|0) * FRACCION_MONEDAS);
    const total = porOleada + porMonedas;
    state.chatarra += total;
    if (puntaje > state.mejorPuntaje) state.mejorPuntaje = puntaje;
    if (oleada  > state.mejorOleada)  state.mejorOleada  = oleada;
    guardar();
    return { total, porOleada, porMonedas };
  }

  /* ---------- 5 · acciones ---------- */
  function byId(id){ return ARMAS.find(a => a.id === id); }

  function costeSiguienteNivel(w){
    const n = nivelDe(w);
    if (n >= MAX_NIVEL) return null;
    return COSTE_NIVEL[n-1];
  }

  function sonar(ok){
    const fn = ok ? 'playCoinSound' : 'playClickSound';
    if (typeof window[fn] === 'function'){ try { window[fn](); } catch(e){} }
  }

  function desbloquear(w){
    const a = byId(w);
    if (!a || a.base || state.abiertas[w]) return;
    if (state.chatarra < a.desbloqueo) return;
    state.chatarra -= a.desbloqueo;
    state.abiertas[w] = true;
    // se coloca sola en la primera ranura libre: desbloquear algo y que
    // no pase nada visible sería desconcertante
    const libre = state.equipo.indexOf(null);
    if (libre !== -1) state.equipo[libre] = w;
    guardar(); pintar(); sonar(true);
  }

  function subirNivel(w){
    const coste = costeSiguienteNivel(w);
    if (coste === null || !state.abiertas[w]) return;
    if (state.chatarra < coste) return;
    state.chatarra -= coste;
    state.niveles[w] += 1;
    guardar(); pintar(); sonar(true);
  }

  function equiparEn(w, slot){
    if (!state.abiertas[w]) return;
    const otra = 1 - slot;
    if (state.equipo[slot] === w){          // ya estaba ahí: se quita
      state.equipo[slot] = null;
    } else {
      if (state.equipo[otra] === w) state.equipo[otra] = null;   // no duplicar
      state.equipo[slot] = w;
    }
    guardar(); pintar(); sonar(true);
  }

  /* ---------- 5b · arrojadizos: mismas acciones que las armas, pero
     con su propio catálogo, nivel y curva de costo (ver 2 · arriba).
     Deliberadamente separado de desbloquear()/subirNivel()/equiparEn()
     en vez de generalizarlos: así la progresión de armas —ya probada—
     no se toca para nada al sumar esto. ---------- */
  function byIdObj(id){ return OBJETOS.find(o => o.id === id); }

  function nivelDeObj(id){ return state.nivelesObj[id] || 1; }

  function objDanoMult(id){
    return 1 + (nivelDeObj(id) - 1) * DANO_POR_NIVEL_OBJ;
  }

  function objCapacidad(id){
    const o = byIdObj(id);
    const base = o ? o.capBase : 2;
    return base + (nivelDeObj(id) - 1) * CAPACIDAD_POR_NIVEL_OBJ;
  }

  function isObjetoEquipped(id){
    return state.objetos.indexOf(id) !== -1;
  }

  // lo que throwables.js pregunta cada partida: ¿este arrojadizo está
  // desbloqueado (pagado con chatarra) Y puesto en una de las 2
  // ranuras? Las dos cosas a la vez, igual que un arma equipada.
  function isObjetoDisponible(id){
    return !!state.abiertasObj[id] && isObjetoEquipped(id);
  }

  function costeSiguienteNivelObj(id){
    const n = nivelDeObj(id);
    if (n >= MAX_NIVEL_OBJ) return null;
    return COSTE_NIVEL_OBJ[n-1];
  }

  function desbloquearObj(id){
    const o = byIdObj(id);
    if (!o || state.abiertasObj[id]) return;
    if (state.chatarra < o.desbloqueo) return;
    state.chatarra -= o.desbloqueo;
    state.abiertasObj[id] = true;
    const libre = state.objetos.indexOf(null);
    if (libre !== -1) state.objetos[libre] = id;
    guardar(); pintar(); sonar(true);
  }

  function subirNivelObj(id){
    const coste = costeSiguienteNivelObj(id);
    if (coste === null || !state.abiertasObj[id]) return;
    if (state.chatarra < coste) return;
    state.chatarra -= coste;
    state.nivelesObj[id] += 1;
    guardar(); pintar(); sonar(true);
  }

  function equiparObjEn(id, slot){
    if (!state.abiertasObj[id]) return;
    const otra = 1 - slot;
    if (state.objetos[slot] === id){
      state.objetos[slot] = null;
    } else {
      if (state.objetos[otra] === id) state.objetos[otra] = null;
      state.objetos[slot] = id;
    }
    guardar(); pintar(); sonar(true);
  }

  /* ---------- 6 · panel ---------- */
  const zona = document.getElementById('gameArea');
  if (!zona) return;

  const panel = document.createElement('div');
  panel.id = 'arsPanel';
  panel.className = 'hidden';
  zona.appendChild(panel);

  let seleccion = 'pistol';

  /* Sprite horneado de la MISMA rejilla que dibuja el arma en el juego
     (weapons.js): si mañana cambia el sprite, el arsenal lo refleja solo.

     Se cachea como dataURL y se devuelve un <img>, NO un <canvas>. Es
     importante: clonar un canvas con cloneNode() copia el elemento pero
     NO los píxeles que tiene dibujados, así que todos los sprites salían
     vacíos. Con <img> además el gris de "sin comprar" es un filtro CSS
     en vez de tener que hornear dos versiones de cada arma. */
  const cacheSprite = {};
  function spriteURL(id){
    if (cacheSprite[id]) return cacheSprite[id];
    let grid = null, pal = null;
    try {
      if (id === 'shotgun' && typeof SHOTGUN_GRID !== 'undefined'){ grid = SHOTGUN_GRID; pal = SHOTGUN_PALETTE; }
      else if (id === 'smg' && typeof SMG_GRID !== 'undefined'){ grid = SMG_GRID; pal = SMG_PALETTE; }
      else if (id === 'rifle' && typeof RIFLE_GRID !== 'undefined'){ grid = RIFLE_GRID; pal = RIFLE_PALETTE; }
      else if (id === 'pistol' && typeof GUN_GRID !== 'undefined'){ grid = GUN_GRID; pal = GUN_PALETTE; }
    } catch(e){}
    if (!grid) return null;

    const esc = 8;   // se hornea grande una vez y el CSS lo escala
    const c = document.createElement('canvas');
    c.width = grid[0].length*esc; c.height = grid.length*esc;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    for (let r=0;r<grid.length;r++){
      for (let col=0; col<grid[r].length; col++){
        const ch = grid[r][col];
        if (ch === '.') continue;
        const color = pal[ch];
        if (!color) continue;
        x.fillStyle = color;
        x.fillRect(col*esc, r*esc, esc, esc);
      }
    }
    let url = null;
    try { url = c.toDataURL(); } catch(e){ return null; }
    cacheSprite[id] = url;
    return url;
  }

  function spriteImg(id){
    const url = spriteURL(id);
    if (!url) return null;
    const img = document.createElement('img');
    img.className = 'arsSprite';
    img.alt = '';
    img.src = url;
    return img;
  }

  function pips(valor, total, clase){
    let s = '';
    for (let i=1;i<=total;i++){
      s += '<span class="arsPip' + (i <= valor ? ' on ' + (clase||'') : '') + '"></span>';
    }
    return s;
  }

  /* --- columna izquierda: ranuras equipadas --- */
  function slotArmaHTML(i){
    const w = state.equipo[i];
    if (!w){
      return '<div class="arsSlot vacia"><span class="arsSlotNum">' + (i+1) + '</span>' +
             '<span class="arsSlotVacia">LIBRE</span></div>';
    }
    const a = byId(w);
    return '<button type="button" class="arsSlot llena" data-arma="' + w + '">' +
             '<span class="arsSlotNum">' + (i+1) + '</span>' +
             '<span class="arsSlotSprite" data-sprite="' + w + '"></span>' +
             '<span class="arsSlotNom" style="color:' + a.color + '">' + a.corto + '</span>' +
             '<span class="arsSlotLvl">Lv.' + nivelDe(w) + '</span>' +
           '</button>';
  }

  function slotObjetoHTML(i){
    const id = state.objetos[i];
    if (!id){
      return '<div class="arsSlot vacia"><span class="arsSlotNum">' + (i+1) + '</span>' +
             '<span class="arsSlotVacia">LIBRE</span></div>';
    }
    const o = byIdObj(id);
    if (!o){
      return '<div class="arsSlot vacia"><span class="arsSlotNum">' + (i+1) + '</span>' +
             '<span class="arsSlotVacia">LIBRE</span></div>';
    }
    return '<button type="button" class="arsSlot llena" data-objeto="' + id + '">' +
             '<span class="arsSlotNum">' + (i+1) + '</span>' +
             '<span class="arsSlotSprite" data-spriteobj="' + id + '"></span>' +
             '<span class="arsSlotNom" style="color:' + o.color + '">' + o.corto + '</span>' +
             '<span class="arsSlotLvl">Lv.' + nivelDeObj(id) + '</span>' +
           '</button>';
  }

  /* --- columna izquierda: rejilla del arsenal --- */
  function tarjetaHTML(a){
    const sel = seleccion === a.id ? ' sel' : '';
    if (a.base){
      return '<button type="button" class="arsCel base abierta' + sel + '" data-arma="' + a.id + '">' +
               '<span class="arsCelSprite" data-sprite="' + a.id + '"></span>' +
               '<span class="arsCelNom">' + a.corto + '</span>' +
               '<span class="arsCelEstado info">INICIAL</span>' +
             '</button>';
    }
    if (!state.abiertas[a.id]){
      const puede = state.chatarra >= a.desbloqueo;
      // el sprite SÍ se dibuja: en gris (filtro CSS) para que se vea qué
      // arma es antes de comprarla, y a todo color en cuanto se desbloquea
      return '<button type="button" class="arsCel cerrada' + sel + (puede ? ' puede' : '') + '" data-arma="' + a.id + '">' +
               '<span class="arsCelSprite" data-sprite="' + a.id + '"></span>' +
               '<span class="arsCelNom">' + a.corto + '</span>' +
               '<span class="arsCelEstado precio"><i class="arsTuerca"></i>' + a.desbloqueo + '</span>' +
             '</button>';
    }
    const eq = isEquipped(a.id);
    return '<button type="button" class="arsCel abierta' + sel + (eq ? ' enuso' : '') + '" data-arma="' + a.id + '">' +
             '<span class="arsCelSprite" data-sprite="' + a.id + '"></span>' +
             '<span class="arsCelNom">' + a.corto + '</span>' +
             '<span class="arsCelEstado ' + (eq ? 'uso' : 'libre') + '">' + (eq ? 'EN USO' : 'Lv.' + nivelDe(a.id)) + '</span>' +
           '</button>';
  }

  // misma estructura que tarjetaHTML(), pero para arrojadizos: sin
  // caso "base" (ningún arrojadizo llega gratis), y usando el
  // catálogo/estado paralelo de OBJETOS
  function tarjetaObjHTML(o){
    const sel = seleccion === o.id ? ' sel' : '';
    if (!state.abiertasObj[o.id]){
      const puede = state.chatarra >= o.desbloqueo;
      return '<button type="button" class="arsCel cerrada' + sel + (puede ? ' puede' : '') + '" data-objeto="' + o.id + '">' +
               '<span class="arsCelSprite" data-spriteobj="' + o.id + '"></span>' +
               '<span class="arsCelNom">' + o.corto + '</span>' +
               '<span class="arsCelEstado precio"><i class="arsTuerca"></i>' + o.desbloqueo + '</span>' +
             '</button>';
    }
    const eq = isObjetoEquipped(o.id);
    return '<button type="button" class="arsCel abierta' + sel + (eq ? ' enuso' : '') + '" data-objeto="' + o.id + '">' +
             '<span class="arsCelSprite" data-spriteobj="' + o.id + '"></span>' +
             '<span class="arsCelNom">' + o.corto + '</span>' +
             '<span class="arsCelEstado ' + (eq ? 'uso' : 'libre') + '">' + (eq ? 'EN USO' : 'Lv.' + nivelDeObj(o.id)) + '</span>' +
           '</button>';
  }

  function rejillaHTML(){
    return ARMAS.map(tarjetaHTML).join('') + OBJETOS.map(tarjetaObjHTML).join('');
  }

  /* --- columna derecha: ficha de detalles --- */
  // punto de entrada único: `seleccion` puede ser un arma o un
  // arrojadizo, así que primero se comprueba si es un objeto (id único
  // entre ambos catálogos, no hay ambigüedad posible)
  function fichaHTML(){
    const o = byIdObj(seleccion);
    if (o) return fichaObjHTML(o);
    return fichaArmaHTML();
  }

  function fichaObjHTML(o){
    const abierta = state.abiertasObj[o.id];
    const n = nivelDeObj(o.id);
    const coste = costeSiguienteNivelObj(o.id);
    const bonoDano = abierta ? Math.round((objDanoMult(o.id)-1)*100) : 0;
    const danoPips = abierta ? Math.min(10, o.barras.dano + (n-1)) : o.barras.dano;

    const barras =
      '<div class="arsBarra"><span>DAÑO</span><div class="arsPips">' + pips(danoPips, 10, 'oro') + '</div>' +
        '<b>' + (bonoDano ? '+' + bonoDano + '%' : '') + '</b></div>' +
      '<div class="arsBarra"><span>ALCANCE</span><div class="arsPips">' + pips(o.barras.alcance, 10, 'oro') + '</div><b></b></div>' +
      '<div class="arsBarra"><span>RESERVA</span><div class="arsPips">' + pips(o.barras.cantidad, 10, 'oro') + '</div>' +
        '<b>' + (abierta ? objCapacidad(o.id) : '') + '</b></div>';

    let siguiente;
    if (!abierta){
      siguiente = '<div class="arsNext"><h6>BLOQUEADO</h6>' +
                  '<p>Desbloquealo para equiparlo y subirlo de nivel.</p></div>';
    } else if (coste !== null){
      siguiente = '<div class="arsNext"><h6>SIGUIENTE NIVEL (Lv.' + (n+1) + ')</h6>' +
                  '<p>· Daño <b>+' + Math.round(DANO_POR_NIVEL_OBJ*100) + '%</b></p>' +
                  '<p>· Reserva máxima <b>+' + CAPACIDAD_POR_NIVEL_OBJ + '</b></p></div>';
    } else {
      siguiente = '<div class="arsNext max"><h6>NIVEL MÁXIMO</h6>' +
                  '<p>Este arrojadizo está a pleno rendimiento.</p></div>';
    }

    let acciones = '';
    if (!abierta){
      const puede = state.chatarra >= o.desbloqueo;
      acciones = '<button type="button" class="arsBtn comprar" data-accion="desbloquear" data-objeto="' + o.id + '"' +
                 (puede ? '' : ' disabled') + '>DESBLOQUEAR <i class="arsTuerca"></i>' + o.desbloqueo + '</button>';
    } else {
      if (coste !== null){
        const puede = state.chatarra >= coste;
        acciones += '<button type="button" class="arsBtn mejorar" data-accion="subir" data-objeto="' + o.id + '"' +
                    (puede ? '' : ' disabled') + '>MEJORAR <i class="arsTuerca"></i>' + coste + '</button>';
      }
      acciones += '<div class="arsEquipar">' +
        [0,1].map(i =>
          '<button type="button" class="arsBtn slot' + (state.objetos[i] === o.id ? ' on' : '') + '"' +
          ' data-accion="equipar" data-objeto="' + o.id + '" data-slot="' + i + '">' +
          (state.objetos[i] === o.id ? 'QUITAR SLOT ' + (i+1) : 'EQUIPAR SLOT ' + (i+1)) +
          '</button>'
        ).join('') + '</div>';
    }

    return '<div class="arsFichaHead">' +
             '<div class="arsRetrato" data-spriteobj="' + o.id + '"></div>' +
             '<div class="arsTitulo">' +
               '<h4 style="color:' + o.color + '">' + o.nombre + '</h4>' +
               '<i>' + o.alias + '</i>' +
               (abierta ? '<span class="arsLv">Lv. ' + n + ' / ' + MAX_NIVEL_OBJ + '</span>' : '') +
             '</div>' +
           '</div>' +
           '<p class="arsTexto">' + o.texto + '</p>' +
           '<div class="arsBarras">' + barras + '</div>' +
           '<ul class="arsDetalle">' + o.detalle.map(d => '<li>' + d + '</li>').join('') + '</ul>' +
           siguiente +
           '<div class="arsAcciones">' + acciones + '</div>';
  }

  function fichaArmaHTML(){
    const a = byId(seleccion);
    const abierta = a.base || state.abiertas[a.id];
    const n = a.base ? null : nivelDe(a.id);
    const coste = a.base ? null : costeSiguienteNivel(a.id);

    const bonoDano = a.base ? 0 : Math.round((weaponDamageMult(a.id)-1)*100);
    const bonoCad  = a.base ? 0 : Math.round((weaponFireRateMult(a.id)-1)*100);
    // la barra de daño crece con el nivel, para que mejorar se VEA
    const danoPips = a.base ? a.barras.dano : Math.min(10, a.barras.dano + (n-1));

    const barras =
      '<div class="arsBarra"><span>DAÑO</span><div class="arsPips">' + pips(danoPips, 10, 'oro') + '</div>' +
        '<b>' + (bonoDano ? '+' + bonoDano + '%' : '') + '</b></div>' +
      '<div class="arsBarra"><span>CADENCIA</span><div class="arsPips">' + pips(a.barras.cadencia, 10, 'oro') + '</div>' +
        '<b>' + (bonoCad ? '+' + bonoCad + '%' : '') + '</b></div>' +
      '<div class="arsBarra"><span>ALCANCE</span><div class="arsPips">' + pips(a.barras.alcance, 10, 'oro') + '</div><b></b></div>';

    let siguiente;
    if (a.base){
      siguiente = '<div class="arsNext info"><h6>ARMA DE ARRANQUE</h6>' +
                  '<p>No se mejora ni ocupa ranura. Desaparece en cuanto comprás una de las dos armas equipadas.</p></div>';
    } else if (!abierta){
      siguiente = '<div class="arsNext"><h6>BLOQUEADA</h6>' +
                  '<p>Desbloqueala para equiparla y subirla de nivel.</p></div>';
    } else if (coste !== null){
      siguiente = '<div class="arsNext"><h6>SIGUIENTE NIVEL (Lv.' + (n+1) + ')</h6>' +
                  '<p>· Daño <b>+' + Math.round(DANO_POR_NIVEL*100) + '%</b></p>' +
                  '<p>· Cadencia <b>+' + Math.round(CADENCIA_POR_NIVEL*100) + '%</b></p></div>';
    } else {
      siguiente = '<div class="arsNext max"><h6>NIVEL MÁXIMO</h6>' +
                  '<p>Esta arma está a pleno rendimiento.</p></div>';
    }

    let acciones = '';
    if (a.base){
      acciones = '<span class="arsNota">Siempre disponible al empezar la partida</span>';
    } else if (!abierta){
      const puede = state.chatarra >= a.desbloqueo;
      acciones = '<button type="button" class="arsBtn comprar" data-accion="desbloquear" data-arma="' + a.id + '"' +
                 (puede ? '' : ' disabled') + '>DESBLOQUEAR <i class="arsTuerca"></i>' + a.desbloqueo + '</button>';
    } else {
      if (coste !== null){
        const puede = state.chatarra >= coste;
        acciones += '<button type="button" class="arsBtn mejorar" data-accion="subir" data-arma="' + a.id + '"' +
                    (puede ? '' : ' disabled') + '>MEJORAR <i class="arsTuerca"></i>' + coste + '</button>';
      }
      acciones += '<div class="arsEquipar">' +
        [0,1].map(i =>
          '<button type="button" class="arsBtn slot' + (state.equipo[i] === a.id ? ' on' : '') + '"' +
          ' data-accion="equipar" data-arma="' + a.id + '" data-slot="' + i + '">' +
          (state.equipo[i] === a.id ? 'QUITAR SLOT ' + (i+1) : 'EQUIPAR SLOT ' + (i+1)) +
          '</button>'
        ).join('') + '</div>';
    }

    return '<div class="arsFichaHead">' +
             '<div class="arsRetrato" data-sprite="' + a.id + '"></div>' +
             '<div class="arsTitulo">' +
               '<h4 style="color:' + a.color + '">' + a.nombre + '</h4>' +
               '<i>' + a.alias + '</i>' +
               (a.base ? '' : '<span class="arsLv">Lv. ' + n + ' / ' + MAX_NIVEL + '</span>') +
             '</div>' +
           '</div>' +
           '<p class="arsTexto">' + a.texto + '</p>' +
           '<div class="arsBarras">' + barras + '</div>' +
           '<ul class="arsDetalle">' + a.detalle.map(d => '<li>' + d + '</li>').join('') + '</ul>' +
           siguiente +
           '<div class="arsAcciones">' + acciones + '</div>';
  }

  // rellena todos los huecos marcados con data-sprite
  function pintarSprites(){
    panel.querySelectorAll('[data-sprite]').forEach(el => {
      if (el.firstChild) return;
      const img = spriteImg(el.dataset.sprite);
      if (img) el.appendChild(img);
    });
  }

  /* Los arrojadizos no tienen una rejilla de sprite como las armas
     (no se dibujan como un objeto que el jugador porta en pantalla),
     así que en vez de hornear un canvas se usa un SVG pequeño y
     autocontenido, con class="arsSprite" para heredar EXACTAMENTE el
     mismo tratamiento visual que ya tienen las armas: el gris de
     "sin comprar" (filtro CSS), el tamaño dentro de cada hueco y la
     sombra al desbloquear — sin repetir ninguna de esas reglas. */
  const OBJ_ICONS = {
    granada: '<svg class="arsSprite" viewBox="0 0 24 24">' +
      '<circle cx="12" cy="14.5" r="7.4" fill="#4a5a34" stroke="#232c1a" stroke-width="1"/>' +
      '<path d="M6.4 11.4 L17.6 17.6 M6.4 17.6 L17.6 11.4 M12 7.6 V21.4 M5.4 14.5 H18.6" stroke="#232c1a" stroke-width="0.8" opacity="0.55"/>' +
      '<rect x="10.4" y="3.4" width="3.2" height="3.4" fill="#7a808a" stroke="#3a3d42" stroke-width="0.6"/>' +
      '<path d="M9.6 3.6 Q12 0.6 14.4 3.6" fill="none" stroke="#9a9fa8" stroke-width="1.3"/>' +
      '</svg>',
    molotov: '<svg class="arsSprite" viewBox="0 0 24 24">' +
      '<g transform="rotate(-14 12 13)">' +
        '<rect x="9.4" y="3" width="3.4" height="3.4" fill="#8a5a2a"/>' +
        '<path d="M8.6 6.4 L15.4 6.4 L14 20.2 Q14 22 12 22 Q10 22 10 20.2 Z" fill="#8fbf5a" fill-opacity="0.55" stroke="#3a5a24" stroke-width="0.9"/>' +
        '<rect x="8.9" y="12" width="6.2" height="8" fill="#c8e090" fill-opacity="0.65"/>' +
      '</g>' +
      '<path d="M11 1.4 Q10 3.6 12 4.4 Q10.6 5.4 11.6 7" fill="none" stroke="#ff9a2a" stroke-width="1.5" stroke-linecap="round"/>' +
      '<path d="M12.6 1.8 Q12 3.2 13.4 3.8" fill="none" stroke="#ffd35a" stroke-width="1.1" stroke-linecap="round"/>' +
      '</svg>'
  };
  function pintarSpritesObj(){
    panel.querySelectorAll('[data-spriteobj]').forEach(el => {
      if (el.firstChild) return;
      const svg = OBJ_ICONS[el.dataset.spriteobj];
      if (svg) el.innerHTML = svg;
    });
  }

  function pintar(){
    const saldo = panel.querySelector('.arsSaldo b');
    if (saldo) saldo.textContent = state.chatarra;

    const eq = panel.querySelector('.arsEquipados');
    if (eq){
      eq.innerHTML =
        '<div class="arsSubTit">ARMAS</div>' +
        '<div class="arsSlotRow">' + slotArmaHTML(0) + slotArmaHTML(1) + '</div>' +
        '<div class="arsSubTit">ARROJADIZOS</div>' +
        '<div class="arsSlotRow">' + slotObjetoHTML(0) + slotObjetoHTML(1) + '</div>';
    }

    const rej = panel.querySelector('.arsRejilla');
    if (rej) rej.innerHTML = rejillaHTML();

    const ficha = panel.querySelector('.arsFicha');
    if (ficha) ficha.innerHTML = fichaHTML();

    pintarSprites();
    pintarSpritesObj();

    // seleccionar arma/objeto desde la rejilla o desde una ranura equipada
    panel.querySelectorAll('[data-arma], [data-objeto]').forEach(el => {
      if (el.dataset.accion) return;                 // los de acción van aparte
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        seleccion = el.dataset.arma || el.dataset.objeto;
        sonar(false);
        pintar();
      });
    });

    panel.querySelectorAll('[data-accion]').forEach(b => {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (b.disabled) return;
        if (b.dataset.objeto){
          const o = b.dataset.objeto;
          if (b.dataset.accion === 'desbloquear') desbloquearObj(o);
          else if (b.dataset.accion === 'subir') subirNivelObj(o);
          else if (b.dataset.accion === 'equipar') equiparObjEn(o, parseInt(b.dataset.slot,10));
        } else {
          const w = b.dataset.arma;
          if (b.dataset.accion === 'desbloquear') desbloquear(w);
          else if (b.dataset.accion === 'subir') subirNivel(w);
          else if (b.dataset.accion === 'equipar') equiparEn(w, parseInt(b.dataset.slot,10));
        }
      });
    });
  }

  function construir(){
    panel.innerHTML =
      '<div class="arsCard">' +
        '<header class="arsBar">' +
          '<button type="button" class="arsBack">✕ ATRÁS</button>' +
          '<h3>MENÚ DE ARMAMENTO</h3>' +
          '<div class="arsSaldo"><i></i><b>0</b></div>' +
        '</header>' +
        '<div class="arsCols">' +
          '<div class="arsColL">' +
            '<section class="arsBox">' +
              '<h5>EQUIPADOS</h5>' +
              '<div class="arsEquipados"></div>' +
            '</section>' +
            '<section class="arsBox crece">' +
              '<h5>ARSENAL</h5>' +
              '<div class="arsRejilla"></div>' +
            '</section>' +
          '</div>' +
          '<div class="arsColR">' +
            '<section class="arsBox crece">' +
              '<h5>DETALLES &amp; MEJORAS</h5>' +
              '<div class="arsFicha"></div>' +
            '</section>' +
          '</div>' +
        '</div>' +
      '</div>';

    panel.querySelector('.arsBack').addEventListener('pointerdown', (e) => { e.preventDefault(); cerrar(); });
    panel.addEventListener('pointerdown', e => { if (e.target === panel) cerrar(); });
  }

  function abrir(){
    if (!panel.querySelector('.arsCard')) construir();
    sanear();
    pintar();
    panel.classList.remove('hidden');
  }

  function cerrar(){
    panel.classList.add('hidden');
    sonar(false);
  }

  window.addEventListener('keydown', e => {
    if (e.code === 'Escape' && !panel.classList.contains('hidden')){
      e.stopPropagation();
      cerrar();
    }
  }, true);

  window.__openArsenal = abrir;

  window.ARSENAL = {
    weaponDamageMult, weaponFireRateMult, isEquipped, nivelDe, awardRun,
    isObjetoEquipped, isObjetoDisponible, objCapacidad, objDanoMult, nivelDeObj,
    state, ARMAS, MAX_NIVEL, ITEMS_ACTIVOS, OBJETOS, MAX_NIVEL_OBJ
  };
})();
