/* ============================================================
   ÚLTIMA LÍNEA — TUTORIAL VISUAL
   ------------------------------------------------------------
   Carrusel de pasos: una ESCENA por paso, más una frase corta.
   La escena explica la mecánica; el texto es apoyo, no la
   explicación — no todo el mundo lee un bloque largo antes de
   jugar, pero una imagen se entiende de un vistazo.

   Las escenas NO son dibujos aparte: se componen con los mismos
   sprites que dibuja el juego (CAT_HEAD/CAT_TORSO de player.js,
   ZOMBIE_* de enemies.js, GUN_GRID/SHOTGUN_GRID/SMG_GRID de
   weapons.js, COIN_GRID/SUPPLY_GRID de pickups.js), horneados a
   canvas igual que en bestiary.js. Si mañana cambia un sprite,
   el tutorial lo refleja solo — no hay copias de rejillas acá.

   Todo lo que no tiene sprite en el juego (flechas de plantilla,
   mira, cargador, ranuras) se pinta con la misma lógica: bloques,
   varios tonos por material, contorno oscuro y pintura comida —
   nada de vectores limpios ni formas planas.

   Mismo patrón autocontenido que bestiary.js: crea su propio
   panel, no toca la lógica del juego, se engancha sólo a:
     · window.__openTutorial()  — botón "CÓMO JUGAR" del menú
     · localStorage 'ultimaLinea.tutorialVisto' — se abre solo la
       primera vez que alguien entra al menú principal
   ============================================================ */
(function(){
  'use strict';

  const zona = document.getElementById('gameArea');
  if (!zona) return;

  const CLAVE = 'ultimaLinea.tutorialVisto';

  const ESC_W = 440, ESC_H = 300;    // lienzo interno (se escala por CSS)
  const SUELO = 232;                 // línea de suelo de las escenas

  /* ============================================================
     1 · UTILIDADES DE PINTURA
     ============================================================ */

  // Ruido determinista: la misma escena se ve IGUAL cada vez que se
  // repinta. Con Math.random() la grava y el óxido bailaban al ir y
  // volver entre pasos, que es justo lo que delata un dibujo hecho a
  // programa en vez de una ilustración.
  function rng(semilla){
    let a = semilla >>> 0;
    return function(){
      a += 0x6D2B79F5;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // hornea una rejilla del juego a canvas, igual que bestiary.js
  function bake(rows, palette, escala){
    const c = document.createElement('canvas');
    const cols = Math.max.apply(null, rows.map(r => r.length));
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

  function bakeSeguro(rejilla, paleta, escala){
    try {
      if (!rejilla || !paleta) return null;
      return bake(rejilla, paleta, escala);
    } catch(e){ return null; }
  }

  // Lee las rejillas y paletas que definen los otros archivos. Se
  // resuelve una sola vez, en la primera escena que se pinte — no en
  // la carga, porque tutorial.js puede evaluarse antes que weapons.js
  // o enemies.js y entonces todavía no existirían.
  // Cada una va con su propio typeof: si mañana falta un archivo, se
  // pierde ESE sprite y no la escena entera.
  let GX = null;
  function g(nombre){
    if (!GX){
      GX = {};
      const leer = (clave, fn) => { try { GX[clave] = fn(); } catch(e){ GX[clave] = null; } };
      leer('CAT_PALETTE',     () => typeof CAT_PALETTE     !== 'undefined' ? CAT_PALETTE     : null);
      leer('CAT_HEAD',        () => typeof CAT_HEAD        !== 'undefined' ? CAT_HEAD        : null);
      leer('CAT_NECK',        () => typeof CAT_NECK        !== 'undefined' ? CAT_NECK        : null);
      leer('CAT_TORSO',       () => typeof CAT_TORSO       !== 'undefined' ? CAT_TORSO       : null);
      leer('CAT_LEG',         () => typeof CAT_LEG         !== 'undefined' ? CAT_LEG         : null);
      leer('CAT_TAIL',        () => typeof CAT_TAIL        !== 'undefined' ? CAT_TAIL        : null);
      leer('ZOMBIE_PALETTE',  () => typeof ZOMBIE_PALETTE  !== 'undefined' ? ZOMBIE_PALETTE  : null);
      leer('ZOMBIE_HEAD',     () => typeof ZOMBIE_HEAD     !== 'undefined' ? ZOMBIE_HEAD     : null);
      leer('ZOMBIE_TORSO',    () => typeof ZOMBIE_TORSO    !== 'undefined' ? ZOMBIE_TORSO    : null);
      leer('ZOMBIE_LEG',      () => typeof ZOMBIE_LEG      !== 'undefined' ? ZOMBIE_LEG      : null);
      leer('RUNNER_HEAD',     () => typeof RUNNER_HEAD     !== 'undefined' ? RUNNER_HEAD     : null);
      leer('RIOT_HEAD',       () => typeof RIOT_HEAD       !== 'undefined' ? RIOT_HEAD       : null);
      leer('GUN_GRID',        () => typeof GUN_GRID        !== 'undefined' ? GUN_GRID        : null);
      leer('GUN_PALETTE',     () => typeof GUN_PALETTE     !== 'undefined' ? GUN_PALETTE     : null);
      leer('SHOTGUN_GRID',    () => typeof SHOTGUN_GRID    !== 'undefined' ? SHOTGUN_GRID    : null);
      leer('SHOTGUN_PALETTE', () => typeof SHOTGUN_PALETTE !== 'undefined' ? SHOTGUN_PALETTE : null);
      leer('SMG_GRID',        () => typeof SMG_GRID        !== 'undefined' ? SMG_GRID        : null);
      leer('SMG_PALETTE',     () => typeof SMG_PALETTE     !== 'undefined' ? SMG_PALETTE     : null);
      leer('COIN_GRID',       () => typeof COIN_GRID       !== 'undefined' ? COIN_GRID       : null);
      leer('COIN_PALETTE',    () => typeof COIN_PALETTE    !== 'undefined' ? COIN_PALETTE    : null);
      leer('SUPPLY_GRID',     () => typeof SUPPLY_GRID     !== 'undefined' ? SUPPLY_GRID     : null);
      leer('SUPPLY_PALETTE',  () => typeof SUPPLY_PALETTE  !== 'undefined' ? SUPPLY_PALETTE  : null);
    }
    return GX[nombre] || null;
  }

  // pega un canvas centrado en cx y apoyado por su base en baseY
  function pegar(x, img, cx, baseY){
    if (!img) return;
    x.save();
    x.imageSmoothingEnabled = false;
    x.drawImage(img, Math.round(cx - img.width/2), Math.round(baseY - img.height));
    x.restore();
  }

  /* ---------- fondo: asfalto reventado bajo cielo sucio ---------- */
  function fondo(x, semilla){
    const r = rng(semilla);

    // cielo: bombilla sucia, no pantalla
    const cielo = x.createLinearGradient(0, 0, 0, SUELO);
    cielo.addColorStop(0, '#171a14');
    cielo.addColorStop(0.62, '#22261c');
    cielo.addColorStop(1, '#2b2f22');
    x.fillStyle = cielo;
    x.fillRect(0, 0, ESC_W, SUELO);

    // halo bajo de luz de sodio
    const halo = x.createRadialGradient(ESC_W*0.5, SUELO, 10, ESC_W*0.5, SUELO, 210);
    halo.addColorStop(0, 'rgba(255,176,32,0.10)');
    halo.addColorStop(1, 'rgba(255,176,32,0)');
    x.fillStyle = halo;
    x.fillRect(0, 0, ESC_W, SUELO);

    // asfalto
    const suelo = x.createLinearGradient(0, SUELO, 0, ESC_H);
    suelo.addColorStop(0, '#33352e');
    suelo.addColorStop(0.3, '#25271f');
    suelo.addColorStop(1, '#14150f');
    x.fillStyle = suelo;
    x.fillRect(0, SUELO, ESC_W, ESC_H - SUELO);

    // borde del asfalto: irregular, mordido — una línea recta lo
    // convertiría en una barra de UI en vez de en suelo
    x.fillStyle = '#3f4238';
    for (let i=0; i<ESC_W; i+=2){
      const h = 1 + Math.floor(r()*3);
      x.fillRect(i, SUELO - h + 1, 2, h);
    }
    x.fillStyle = '#0d0f09';
    for (let i=0; i<ESC_W; i+=2){
      if (r() < 0.45) x.fillRect(i, SUELO + Math.floor(r()*2), 2, 1);
    }

    // grietas
    x.strokeStyle = 'rgba(10,11,8,0.75)';
    x.lineWidth = 1;
    for (let k=0; k<3; k++){
      let gx = r()*ESC_W, gy = SUELO + 6 + r()*40;
      x.beginPath();
      x.moveTo(gx, gy);
      for (let s=0; s<5; s++){
        gx += (r()-0.5)*46;
        gy += r()*7;
        x.lineTo(gx, gy);
      }
      x.stroke();
    }

    // grava y manchas
    for (let i=0; i<130; i++){
      const px = r()*ESC_W, py = SUELO + r()*(ESC_H-SUELO);
      const tono = r();
      x.fillStyle = tono > 0.72 ? 'rgba(150,144,120,0.16)'
                  : tono > 0.4  ? 'rgba(0,0,0,0.35)'
                                : 'rgba(90,60,30,0.14)';
      x.fillRect(px|0, py|0, 1 + (r()<0.2?1:0), 1);
    }

    // polvo suspendido
    for (let i=0; i<26; i++){
      x.fillStyle = 'rgba(200,190,160,' + (0.03 + r()*0.05).toFixed(3) + ')';
      x.fillRect((r()*ESC_W)|0, (r()*SUELO)|0, 1, 1);
    }

    // viñeta
    const vin = x.createRadialGradient(ESC_W/2, ESC_H*0.52, ESC_H*0.28, ESC_W/2, ESC_H*0.52, ESC_H*0.86);
    vin.addColorStop(0, 'rgba(0,0,0,0)');
    vin.addColorStop(1, 'rgba(0,0,0,0.6)');
    x.fillStyle = vin;
    x.fillRect(0, 0, ESC_W, ESC_H);
  }

  // sombra elíptica bajo una figura
  function sombra(x, cx, ancho){
    x.save();
    x.globalAlpha = 0.5;
    x.fillStyle = '#000';
    x.beginPath();
    x.ellipse(cx, SUELO + 3, ancho, ancho*0.22, 0, 0, Math.PI*2);
    x.fill();
    x.restore();
  }

  /* ---------- pintura de plantilla, descascarada ----------
     Se pinta bloque a bloque y se saltan bloques según el ruido:
     el rótulo queda comido como el resto de los carteles del juego,
     en vez de ser un trazo perfecto. */
  function bloqueGastado(x, px, py, w, h, color, semilla, desgaste){
    const r = rng(semilla);
    for (let a=0; a<w; a+=2){
      for (let b=0; b<h; b+=2){
        if (r() < (desgaste === undefined ? 0.14 : desgaste)) continue;
        x.fillStyle = color;
        x.fillRect(px+a, py+b, 2, 2);
      }
    }
  }

  // flecha de plantilla: cuerpo + punta, con sombra dura debajo
  function flecha(x, cx, cy, dir, largo, color, semilla){
    const punta = 13;
    // el cuerpo arranca del lado opuesto a la punta: apuntando a la
    // izquierda la punta se come los primeros píxeles, no los últimos
    const gx = dir > 0 ? cx - largo/2 : cx - largo/2 + punta;
    // el desgaste va bajo: a 0.16 el cuerpo se leía como puntos sueltos
    // en vez de como una flecha pintada y descascarada
    bloqueGastado(x, gx, cy - 2, largo - punta, 8, 'rgba(0,0,0,0.75)', semilla, 0.04);
    bloqueGastado(x, gx, cy - 4, largo - punta, 8, color, semilla, 0.07);
    for (let i=0; i<punta; i+=2){
      const alto = (punta - i);
      const px = dir > 0 ? cx + largo/2 - punta + i : cx - largo/2 + punta - i - 2;
      bloqueGastado(x, px, cy - alto, 2, alto*2, color, semilla + i, 0.06);
    }
  }

  // placa metálica remachada, para los rótulos dentro de la escena
  function placa(x, px, py, w, h, semilla){
    const r = rng(semilla);
    const grad = x.createLinearGradient(0, py, 0, py+h);
    grad.addColorStop(0, '#3b3e34');
    grad.addColorStop(1, '#1c1f18');
    x.fillStyle = grad;
    x.fillRect(px, py, w, h);
    x.fillStyle = 'rgba(210,200,175,0.14)';
    x.fillRect(px, py, w, 1);
    x.fillStyle = 'rgba(0,0,0,0.8)';
    x.fillRect(px, py+h-1, w, 1);
    x.strokeStyle = '#0d0f09';
    x.lineWidth = 1;
    x.strokeRect(px+0.5, py+0.5, w-1, h-1);
    // óxido subiendo desde la base
    x.fillStyle = 'rgba(165,82,42,0.3)';
    for (let i=0; i<16; i++){
      x.fillRect((px + 1 + r()*12)|0, (py + h - 1 - r()*7)|0, 1 + (r()<0.3?1:0), 1);
    }
    // remaches
    [[px+3,py+3],[px+w-4,py+3],[px+3,py+h-4],[px+w-4,py+h-4]].forEach(([rx,ry]) => {
      x.fillStyle = '#8d846c'; x.fillRect(rx-1, ry-1, 2, 2);
      x.fillStyle = '#0d0f09'; x.fillRect(rx, ry, 1, 1);
    });
  }

  function rotulo(x, texto, cx, cy, color, tam, align){
    x.save();
    x.font = 'bold ' + (tam || 11) + 'px "Courier New", monospace';
    x.textAlign = align || 'center';
    x.textBaseline = 'middle';
    x.fillStyle = 'rgba(0,0,0,0.9)';
    x.fillText(texto, cx+1, cy+1);
    x.fillStyle = color || '#cfc9ae';
    x.fillText(texto, cx, cy);
    x.restore();
  }

  /* ============================================================
     2 · FIGURAS: se arman con los sprites REALES del juego
     ============================================================ */

  // el gato soldado: cabeza y cuerpo tienen escalas distintas en el
  // juego (CAT_HEAD_PX 1.8 vs CAT_PX 2.4), así que acá se respeta la
  // misma proporción 0.75 para que no salga cabezón.
  // OJO: nada de CAT_TAIL. Esa rejilla existe en player.js pero no la
  // dibuja NADIE en el juego — el personaje real no tiene cola a la
  // vista. Al pegarla acá aparecía un apéndice que el jugador no ve
  // en ninguna partida.
  // Devuelve el canvas con las alturas de cada tramo colgadas encima,
  // para que las escenas puedan apoyar el arma a la altura del brazo
  // en vez de a ojo.
  function figuraJugador(escala){
    try {
      const PAL = g('CAT_PALETTE');
      const TORSO = g('CAT_TORSO');
      if (!PAL || !TORSO) return null;
      const eCuerpo = escala;
      const eCabeza = Math.max(1, Math.round(escala*0.75));

      const cabeza = bakeSeguro(g('CAT_HEAD'), PAL, eCabeza);
      const cuello = bakeSeguro(g('CAT_NECK'), PAL, eCabeza);
      const torso  = bakeSeguro(TORSO, PAL, eCuerpo);
      const pierna = bakeSeguro(g('CAT_LEG'), PAL, eCuerpo);
      if (!torso) return null;

      const w = Math.max(torso.width, cabeza ? cabeza.width : 0) + 8;
      const hCabeza = cabeza ? cabeza.height : 0;
      const hCuello = cuello ? cuello.height - eCabeza : 0;
      const hPiernas = pierna ? pierna.height : 0;
      const h = hCabeza + hCuello + torso.height + hPiernas;

      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = false;

      const cx = Math.round(w/2);
      let y = 0;
      if (cabeza){ x.drawImage(cabeza, Math.round(cx - cabeza.width/2), y); y += cabeza.height; }
      if (cuello){ x.drawImage(cuello, Math.round(cx - cuello.width/2), y - eCabeza); y += hCuello; }
      const yTorso = y;
      x.drawImage(torso, Math.round(cx - torso.width/2), y);
      y += torso.height;
      if (pierna){
        x.drawImage(pierna, Math.round(cx - pierna.width - eCuerpo), y);
        x.drawImage(pierna, Math.round(cx + eCuerpo), y);
      }

      // medidas para encuadrar: alturas desde el TOPE de la figura
      c.med = {
        cabeza: hCabeza,
        topeTorso: yTorso,
        altoTorso: torso.height,
        anchoTorso: torso.width,
        // el arma va a la altura del hombro/brazo, no de la cara
        hombro: yTorso + Math.round(torso.height*0.30)
      };
      return c;
    } catch(e){ return null; }
  }

  // un infectado del tipo pedido, con el mismo criterio del bestiario
  function figuraZombie(tipo, escala){
    try {
      const TORSO = g('ZOMBIE_TORSO');
      if (!TORSO) return null;
      let cabeza = g('ZOMBIE_HEAD');
      if (tipo === 'riot' && g('RIOT_HEAD')) cabeza = g('RIOT_HEAD');
      else if (tipo === 'runner' && g('RUNNER_HEAD')) cabeza = g('RUNNER_HEAD');
      if (!cabeza) return null;

      const paleta = (typeof zombiePalette === 'function') ? zombiePalette(tipo) : g('ZOMBIE_PALETTE');
      if (!paleta) return null;

      const cuerpo = cabeza.concat(TORSO);
      const ancho = Math.max.apply(null, cuerpo.map(r => r.length));
      const filas = cuerpo.map(r => r.padEnd(ancho, '.'));
      const LEG = g('ZOMBIE_LEG');
      if (LEG){
        const legW = LEG[0].length;
        const pad = Math.max(Math.floor((ancho - legW*2 - 2)/2), 0);
        LEG.forEach(f => filas.push('.'.repeat(pad) + f + '..' + f));
      }
      const af = Math.max.apply(null, filas.map(r => r.length));
      return bake(filas.map(r => r.padEnd(af, '.')), paleta, escala);
    } catch(e){ return null; }
  }

  // Alturas reales de cada tramo del infectado, en píxeles ya escalados.
  // Las marcas de la escena de zonas se cuelgan de esto en vez de llevar
  // coordenadas a mano: si mañana la rejilla del zombie cambia de alto,
  // los corchetes siguen cayendo sobre la cabeza, el torso y los pies.
  function medidasZombie(escala){
    const cab = g('ZOMBIE_HEAD'), tor = g('ZOMBIE_TORSO'), pie = g('ZOMBIE_LEG');
    if (!cab || !tor || !pie) return null;
    const hCab = cab.length*escala, hTor = tor.length*escala, hPie = pie.length*escala;
    return { cabeza:hCab, torso:hTor, pies:hPie, total:hCab+hTor+hPie };
  }

  /* ============================================================
     3 · ESCENAS
     ============================================================ */

  function escMovimiento(x){
    fondo(x, 1101);
    const fig = figuraJugador(3);
    sombra(x, ESC_W/2, 30);
    pegar(x, fig, ESC_W/2, SUELO + 4);

    // polvo levantado a los dos lados: el movimiento se lee por lo
    // que deja atrás, no sólo por las flechas
    const r = rng(77);
    for (let i=0; i<44; i++){
      const lado = i%2 ? 1 : -1;
      const d = 34 + r()*62;
      x.fillStyle = 'rgba(150,140,110,' + Math.max(0.03, 0.16 - d/700).toFixed(3) + ')';
      x.fillRect((ESC_W/2 + lado*d)|0, (SUELO - r()*13)|0, 1 + (r()<0.3?1:0), 1);
    }

    flecha(x, 92, 148, -1, 78, '#ffb020', 21);
    flecha(x, ESC_W-92, 148, 1, 78, '#ffb020', 43);
    rotulo(x, 'A  /  ◀', 92, 176, '#ffd28a', 12);
    rotulo(x, '▶  /  D', ESC_W-92, 176, '#ffd28a', 12);

    // joystick del móvil: base gastada con el pulgar desplazado.
    // Va arriba del rótulo y no pegado al borde: antes quedaba medio
    // cortado por abajo y el texto se salía del lienzo.
    const jx = 62, jy = SUELO + 28;
    x.fillStyle = 'rgba(0,0,0,0.55)'; x.beginPath(); x.arc(jx, jy, 23, 0, Math.PI*2); x.fill();
    x.strokeStyle = 'rgba(255,176,32,0.45)'; x.lineWidth = 2;
    x.beginPath(); x.arc(jx, jy, 22, 0, Math.PI*2); x.stroke();
    // muescas de agarre en la base
    for (let a=0; a<8; a++){
      const ang = a*Math.PI/4;
      x.fillStyle = 'rgba(255,176,32,0.28)';
      x.fillRect((jx + Math.cos(ang)*19)|0, (jy + Math.sin(ang)*19)|0, 2, 2);
    }
    const kn = x.createRadialGradient(jx+9, jy-7, 1, jx+12, jy-3, 12);
    kn.addColorStop(0, '#ffd98a'); kn.addColorStop(1, '#b8761a');
    x.fillStyle = kn; x.beginPath(); x.arc(jx+12, jy-3, 11, 0, Math.PI*2); x.fill();
    x.strokeStyle = '#0d0f09'; x.lineWidth = 1; x.stroke();
    rotulo(x, 'EN MÓVIL', jx, jy + 36, '#8d846c', 10);
  }

  function escApuntar(x){
    fondo(x, 2027);
    const ESC = 3;
    const cxZed = 344;
    const fig = figuraJugador(3);
    const zed = figuraZombie('walker', ESC);
    sombra(x, 108, 28);
    sombra(x, cxZed, 26);
    pegar(x, zed, cxZed, SUELO + 2);
    pegar(x, fig, 108, SUELO + 4);

    // la mira tiene que caer sobre la CABEZA del sprite, no flotar
    // encima: se saca de las filas reales de la rejilla, igual que en
    // la escena de zonas
    const m = medidasZombie(ESC);
    const topZed = SUELO + 2 - (m ? m.total : 78);
    const my = topZed + (m ? m.cabeza/2 : 18);

    // arma en la mano: se apoya en el HOMBRO real de la figura y sale
    // por el costado del torso. Antes iba a una altura fija que caía a
    // la altura de la cara y el arma quedaba pegada al casco.
    const arma = bakeSeguro(g('GUN_GRID'), g('GUN_PALETTE'), 4);
    const baseFig = SUELO + 4;
    const topeFig = fig ? baseFig - fig.height : baseFig - 122;
    const med = fig && fig.med ? fig.med : null;
    const armaY = med ? topeFig + med.hombro - (arma ? arma.height/2 : 0)
                      : SUELO - 90;
    const armaX = 108 + (med ? med.anchoTorso/2 : 30) - 6;
    if (arma){
      // brazo: manga corta que une el hombro con el arma, para que no
      // parezca que flota al lado del cuerpo
      x.fillStyle = '#3b4232';
      x.fillRect(108 + (med ? med.anchoTorso/2 : 30) - 14, armaY + arma.height*0.28, 16, 9);
      x.fillStyle = '#525b44';
      x.fillRect(108 + (med ? med.anchoTorso/2 : 30) - 14, armaY + arma.height*0.28, 16, 3);
      x.fillStyle = '#191d16';
      x.fillRect(108 + (med ? med.anchoTorso/2 : 30) - 14, armaY + arma.height*0.28 + 9, 16, 2);
      x.imageSmoothingEnabled = false;
      x.drawImage(arma, armaX, armaY);
    }

    // trazadora: destellos alineados que se apagan, no una recta limpia
    const r = rng(303);
    const x0 = armaX + (arma ? arma.width : 40), y0 = armaY + (arma ? arma.height*0.45 : 10);
    const x1 = cxZed - 22, y1 = my;
    for (let t=0; t<=1.001; t+=0.026){
      const px = x0 + (x1-x0)*t, py = y0 + (y1-y0)*t + Math.sin(t*7)*1.2;
      x.fillStyle = 'rgba(255,214,140,' + (0.85 - t*0.55).toFixed(2) + ')';
      x.fillRect(px|0, py|0, 3, 2);
      if (r() < 0.3){
        x.fillStyle = 'rgba(255,176,32,0.3)';
        x.fillRect((px + (r()-0.5)*5)|0, (py + (r()-0.5)*5)|0, 1, 1);
      }
    }
    // fogonazo en la boca del cañón
    const fog = x.createRadialGradient(x0, y0, 1, x0, y0, 17);
    fog.addColorStop(0, 'rgba(255,240,190,0.9)');
    fog.addColorStop(0.4, 'rgba(255,176,32,0.42)');
    fog.addColorStop(1, 'rgba(255,120,20,0)');
    x.fillStyle = fog; x.beginPath(); x.arc(x0, y0, 17, 0, Math.PI*2); x.fill();
    // casquillo saltando
    x.fillStyle = '#c89a20'; x.fillRect(x0-16, y0-16, 4, 6);
    x.fillStyle = '#8a6510'; x.fillRect(x0-16, y0-11, 4, 1);

    // mira: cuatro escuadras comidas, no un círculo de interfaz
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sy], i) => {
      bloqueGastado(x, cxZed + sx*18 - (sx<0?0:2), my + sy*18 - (sy<0?0:12), 2, 12, '#ffb020', 90+i, 0.08);
      bloqueGastado(x, cxZed + sx*18 - (sx<0?0:12), my + sy*18 - (sy<0?0:2), 12, 2, '#ffb020', 95+i, 0.08);
    });
    x.fillStyle = 'rgba(255,176,32,0.9)';
    x.fillRect(cxZed-1, my-1, 2, 2);

    placa(x, 26, 250, 150, 30, 515);
    rotulo(x, 'MANTENÉ CLICK', 101, 260, '#cfc9ae', 11);
    rotulo(x, 'o ESPACIO', 101, 272, '#8d846c', 10);
  }

  function escRecarga(x){
    fondo(x, 3313);

    // cargador: no es una caja gris. Chapa curvada con labio de
    // alimentación arriba, ventanas testigo por donde se ven las balas
    // que quedan, nervaduras estampadas, base remachada y óxido subiendo
    const mx = 138, my = 78, mw = 52, mh = 124;
    const rr = rng(414);
    x.save();
    x.translate(mx, my);
    x.rotate(-0.07);

    // silueta: se estrecha hacia abajo y se curva, como un cargador real
    const silueta = (dentro) => {
      x.beginPath();
      x.moveTo(2, 0);
      x.lineTo(mw-2, 0);
      x.lineTo(mw-6, mh*0.55);
      x.quadraticCurveTo(mw-9, mh*0.85, mw-13, mh);
      x.lineTo(5, mh);
      x.quadraticCurveTo(2, mh*0.85, 3, mh*0.55);
      x.closePath();
      if (dentro) x.clip();
    };

    x.save();
    silueta(true);
    // chapa: luz por la izquierda, sombra profunda por la derecha
    const cuerpo = x.createLinearGradient(0, 0, mw, 0);
    cuerpo.addColorStop(0,    '#2e3136');
    cuerpo.addColorStop(0.18, '#6f757f');
    cuerpo.addColorStop(0.34, '#8f959f');
    cuerpo.addColorStop(0.62, '#4a4d52');
    cuerpo.addColorStop(1,    '#1c1e22');
    x.fillStyle = cuerpo;
    x.fillRect(0, 0, mw, mh);

    // nervaduras estampadas
    for (let i=22; i<mh-22; i+=15){
      x.fillStyle = 'rgba(0,0,0,0.42)'; x.fillRect(6, i, mw-14, 2);
      x.fillStyle = 'rgba(215,220,228,0.14)'; x.fillRect(6, i+2, mw-14, 1);
    }

    // ventanas testigo: se ve el latón de las balas que quedan dentro
    for (let i=0; i<4; i++){
      const vy = 30 + i*22;
      x.fillStyle = '#101216';
      x.fillRect(mw-22, vy, 13, 13);
      if (i < 3){
        x.fillStyle = '#8a6510'; x.fillRect(mw-21, vy+1, 11, 11);
        x.fillStyle = '#c89a20'; x.fillRect(mw-21, vy+1, 5, 11);
        x.fillStyle = '#ffd166'; x.fillRect(mw-20, vy+2, 2, 9);
      }
      x.fillStyle = 'rgba(0,0,0,0.7)'; x.fillRect(mw-22, vy, 13, 2);
      x.fillStyle = 'rgba(215,220,228,0.16)'; x.fillRect(mw-22, vy+12, 13, 1);
    }

    // óxido subiendo de la base y rayones de uso
    for (let i=0; i<110; i++){
      x.fillStyle = 'rgba(165,82,42,' + (0.08 + rr()*0.32).toFixed(2) + ')';
      x.fillRect((rr()*mw)|0, (mh - rr()*34)|0, 1 + (rr()<0.3?1:0), 1);
    }
    for (let i=0; i<14; i++){
      x.fillStyle = 'rgba(215,220,228,' + (0.05 + rr()*0.12).toFixed(2) + ')';
      x.fillRect((4 + rr()*(mw-10))|0, (rr()*mh)|0, 1, (3 + rr()*9)|0);
    }
    x.restore();

    // labio de alimentación: la boca por donde sale la bala
    x.fillStyle = '#0d0f09'; x.fillRect(0, 0, mw, 5);
    x.fillStyle = '#9aa0aa'; x.fillRect(3, 0, mw-6, 2);
    x.fillStyle = '#22242a'; x.fillRect(11, 2, mw-22, 4);
    // bala asomando, lista
    x.fillStyle = '#c89a20'; x.fillRect(mw/2-4, -7, 8, 9);
    x.fillStyle = '#ffd166'; x.fillRect(mw/2-3, -6, 2, 7);
    x.fillStyle = '#a89880';
    x.beginPath(); x.moveTo(mw/2-4,-7); x.lineTo(mw/2,-14); x.lineTo(mw/2+4,-7); x.closePath(); x.fill();

    // base remachada
    x.fillStyle = '#1c1e22'; x.fillRect(4, mh-9, mw-16, 9);
    x.fillStyle = 'rgba(215,220,228,0.16)'; x.fillRect(4, mh-9, mw-16, 1);
    [[10, mh-5],[mw-20, mh-5]].forEach(([px,py]) => {
      x.fillStyle = '#8d846c'; x.fillRect(px-1, py-1, 3, 3);
      x.fillStyle = '#0d0f09'; x.fillRect(px, py, 1, 1);
    });

    // contorno
    x.strokeStyle = '#0d0f09'; x.lineWidth = 2;
    silueta(false); x.stroke();
    x.restore();

    // balas saliendo: latón con brillo lateral y punta de plomo
    const bala = (bx, by, ang, alfa) => {
      x.save();
      x.translate(bx, by); x.rotate(ang); x.globalAlpha = alfa;
      x.fillStyle = '#8a6510'; x.fillRect(-4, -11, 8, 16);
      x.fillStyle = '#c89a20'; x.fillRect(-4, -11, 4, 16);
      x.fillStyle = '#ffd166'; x.fillRect(-3, -10, 1, 14);
      x.fillStyle = '#a89880';
      x.beginPath(); x.moveTo(-4,-11); x.lineTo(0,-19); x.lineTo(4,-11); x.closePath(); x.fill();
      x.fillStyle = '#d8ccb4';
      x.beginPath(); x.moveTo(-3,-12); x.lineTo(0,-18); x.lineTo(-1,-12); x.closePath(); x.fill();
      x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(-4, 3, 8, 2);
      x.restore();
    };
    bala(236, 112, 0.35, 1);
    bala(272, 146, 0.62, 0.8);
    bala(302, 186, 0.9, 0.55);

    // flecha circular de recarga, pintada a plantilla sobre la escena
    x.save();
    x.strokeStyle = 'rgba(125,255,77,0.7)';
    x.lineWidth = 5;
    x.setLineDash([9, 6]);
    x.beginPath();
    x.arc(224, 148, 94, -0.5, 1.45);
    x.stroke();
    x.restore();
    x.fillStyle = '#7dff4d';
    x.beginPath(); x.moveTo(238, 244); x.lineTo(218, 238); x.lineTo(230, 222); x.closePath(); x.fill();

    placa(x, 122, 258, 200, 26, 616);
    rotulo(x, 'SE RECARGA SOLA', 222, 271, '#a8e070', 11);
  }

  function escZonas(x){
    fondo(x, 4409);
    const ESC = 4;
    const cxZed = 128;
    const zed = figuraZombie('walker', ESC);
    sombra(x, cxZed, 34);
    pegar(x, zed, cxZed, SUELO + 2);

    // las tres bandas salen de la rejilla real, no de números a mano
    const m = medidasZombie(ESC);
    const base = SUELO + 2;
    const topZed = base - (m ? m.total : 104);
    const tramos = m
      ? [[topZed, m.cabeza], [topZed + m.cabeza, m.torso], [topZed + m.cabeza + m.torso, m.pies]]
      : [[130, 48], [178, 32], [210, 24]];

    const datos = [
      ['#ffb020', '1', 'CABEZA', '2 tiros'],
      ['#cfc4a6', '2', 'CUERPO', 'aguanta más'],
      ['#a5522a', '3', 'PIES',   'lo frena']
    ];

    const xCorch = cxZed + 44;
    tramos.forEach(([ty, th], i) => {
      const [color, num, etiqueta, coste] = datos[i];
      const cy = ty + th/2;
      const medio = Math.max(th/2 - 2, 7);

      // Nada de banda rectangular detrás del sprite: las tres apiladas
      // formaban una caja gris que leía como panel de interfaz. La zona
      // se señala sólo con el corchete y con unas marcas de tiza sueltas
      // sobre el propio cuerpo, que es como se marcaría de verdad.
      const rc = rng(4500 + i*17);
      x.save();
      x.globalAlpha = 0.5;
      for (let k=0; k<7; k++){
        x.fillStyle = color;
        x.fillRect((cxZed - 26 + rc()*52)|0, (ty + 3 + rc()*(th-6))|0, 1 + (rc()<0.4?1:0), 1);
      }
      x.restore();

      // corchete que abraza el tramo
      x.strokeStyle = color; x.lineWidth = 2;
      x.beginPath();
      x.moveTo(xCorch - 7, cy - medio);
      x.lineTo(xCorch, cy - medio);
      x.lineTo(xCorch, cy + medio);
      x.lineTo(xCorch - 7, cy + medio);
      x.stroke();
      x.save();
      x.setLineDash([3,3]);
      x.beginPath(); x.moveTo(xCorch, cy); x.lineTo(xCorch + 30, cy); x.stroke();
      x.restore();

      // chapa numerada con volumen
      const px = xCorch + 30;
      x.fillStyle = color;
      x.fillRect(px, cy-11, 22, 22);
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(px, cy+6, 22, 5);
      x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(px, cy-11, 22, 2);
      x.strokeStyle = '#0d0f09'; x.lineWidth = 1; x.strokeRect(px+0.5, cy-10.5, 21, 21);
      rotulo(x, num, px+11, cy, '#14150f', 13);
      rotulo(x, etiqueta, px+32, cy-6, '#cfc9ae', 11, 'left');
      rotulo(x, coste, px+32, cy+7, '#8d846c', 10, 'left');
    });
  }

  function escTienda(x){
    fondo(x, 5501);

    // infectado caído: el mismo sprite, tumbado y apagado. Va bien
    // metido hacia dentro — contra el borde quedaba cortado y se leía
    // como una mancha verde, no como un cuerpo
    const zed = figuraZombie('walker', 3);
    if (zed){
      x.save();
      x.globalAlpha = 0.72;
      x.translate(104, SUELO - 12);
      x.rotate(-Math.PI/2 + 0.08);
      x.imageSmoothingEnabled = false;
      x.drawImage(zed, -zed.height/2, -zed.width/2);
      x.restore();
    }
    x.fillStyle = 'rgba(90,20,20,0.45)';
    x.beginPath(); x.ellipse(112, SUELO + 4, 44, 8, 0, 0, Math.PI*2); x.fill();

    // monedas: sprite real, rebotando en arco hacia el suministro
    const moneda = bakeSeguro(g('COIN_GRID'), g('COIN_PALETTE'), 3);
    [[130,198],[168,158],[210,136],[252,148],[290,178]].forEach(([px,py], i) => {
      if (!moneda) return;
      x.save();
      x.globalAlpha = 0.5 + i*0.12;
      x.imageSmoothingEnabled = false;
      x.drawImage(moneda, Math.round(px - moneda.width/2), Math.round(py - moneda.height/2));
      x.restore();
      x.fillStyle = 'rgba(255,243,196,0.45)';
      x.fillRect(px + 4, py - 6, 2, 2);
    });

    // caja de suministros: sprite real del juego
    const caja = bakeSeguro(g('SUPPLY_GRID'), g('SUPPLY_PALETTE'), 5);
    sombra(x, 348, 34);
    pegar(x, caja, 348, SUELO + 2);

    placa(x, 208, 254, 196, 28, 717);
    rotulo(x, 'MONEDAS  →  TIENDA', 306, 268, '#ffd166', 11);
  }

  function escArsenal(x){
    fondo(x, 6607);

    // Las tres armas reales del juego. Las rejillas son de 12x6, así que
    // a escala 4 salían de 48x24 — insignificantes al lado del resto de
    // la escena. A 7 ocupan 84x42 y se les ve la forma.
    const pistola  = bakeSeguro(g('GUN_GRID'), g('GUN_PALETTE'), 6);
    const escopeta = bakeSeguro(g('SHOTGUN_GRID'), g('SHOTGUN_PALETTE'), 7);
    const smg      = bakeSeguro(g('SMG_GRID'), g('SMG_PALETTE'), 7);

    // Estantería de armería: dos baldas. Antes había un solo tablón
    // abajo y las armas quedaban flotando en el aire por encima; ahora
    // cada una se apoya de verdad sobre la suya.
    const balda = (by, bx, bw, semilla) => {
      x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(bx, by+9, bw, 6);
      x.fillStyle = '#2a2d26'; x.fillRect(bx, by+6, bw, 5);
      const tabla = x.createLinearGradient(0, by, 0, by+7);
      tabla.addColorStop(0, '#4c5045'); tabla.addColorStop(1, '#2e3129');
      x.fillStyle = tabla; x.fillRect(bx, by, bw, 7);
      x.fillStyle = 'rgba(210,200,175,0.14)'; x.fillRect(bx, by, bw, 1);
      const rb = rng(semilla);
      for (let i=0; i<34; i++){
        x.fillStyle = 'rgba(165,82,42,' + (0.1 + rb()*0.25).toFixed(2) + ')';
        x.fillRect((bx + rb()*bw)|0, (by + 1 + rb()*9)|0, 1 + (rb()<0.3?1:0), 1);
      }
      // escuadras de anclaje a los lados
      x.fillStyle = '#22251e';
      x.fillRect(bx, by+7, 4, 10);
      x.fillRect(bx+bw-4, by+7, 4, 10);
    };
    balda(98, 22, 172, 6650);
    balda(158, 22, 172, 6651);

    // cada arma apoyada sobre su balda
    if (escopeta){
      x.save(); x.translate(104, 98 - escopeta.height); x.rotate(-0.05);
      x.imageSmoothingEnabled = false;
      x.drawImage(escopeta, -escopeta.width/2, 0); x.restore();
    }
    if (smg){
      x.save(); x.translate(104, 158 - smg.height); x.rotate(0.04);
      x.imageSmoothingEnabled = false;
      x.drawImage(smg, -smg.width/2, 0); x.restore();
    }

    // chatarra: tuercas, arandelas y placas dobladas amontonadas bajo el
    // banco — el recurso persistente entre partidas
    const r = rng(818);
    for (let i=0; i<26; i++){
      const px = 34 + r()*150, py = 176 + r()*32;
      const t = r();
      if (t < 0.4){                     // tuerca
        x.fillStyle = '#8d846c'; x.fillRect(px|0, py|0, 6, 5);
        x.fillStyle = '#2a2d26'; x.fillRect((px+2)|0, (py+1)|0, 2, 3);
        x.fillStyle = 'rgba(215,208,186,0.35)'; x.fillRect(px|0, py|0, 6, 1);
      } else if (t < 0.75){             // placa doblada
        x.fillStyle = '#4a4c44'; x.fillRect(px|0, py|0, 9, 4);
        x.fillStyle = '#6a6c62'; x.fillRect(px|0, py|0, 9, 1);
        x.fillStyle = 'rgba(165,82,42,0.55)'; x.fillRect((px+2)|0, (py+2)|0, 4, 2);
      } else {                          // esquirla
        x.fillStyle = '#6a6c62'; x.fillRect(px|0, py|0, 3, 3);
        x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(px|0, (py+2)|0, 3, 1);
      }
    }
    rotulo(x, 'CHATARRA', 106, 224, '#8d846c', 10);

    // ranuras de equipo: una ocupada, una vacía con el borde marcado
    const ranura = (px, ocupada, arma) => {
      x.fillStyle = ocupada ? 'rgba(255,176,32,0.10)' : 'rgba(0,0,0,0.35)';
      x.fillRect(px, 92, 92, 68);
      x.strokeStyle = ocupada ? '#ffb020' : '#5a5648';
      x.lineWidth = 2;
      x.save();
      if (!ocupada) x.setLineDash([5,4]);
      x.strokeRect(px+1, 93, 90, 66);
      x.restore();
      x.fillStyle = '#0d0f09';
      x.fillRect(px, 92, 4, 4); x.fillRect(px+88, 156, 4, 4);
      if (ocupada && arma){
        x.save(); x.imageSmoothingEnabled = false;
        x.drawImage(arma, Math.round(px + 46 - arma.width/2), 116);
        x.restore();
      } else {
        rotulo(x, 'VACÍA', px+46, 126, '#5a5648', 10);
      }
    };
    ranura(244, true, pistola);
    ranura(344, false, null);
    rotulo(x, 'RANURAS DE EQUIPO', 340, 176, '#cfc9ae', 10);
    rotulo(x, 'lo que dejes acá llega puesto', 340, 190, '#8d846c', 9);

    flecha(x, 212, 126, 1, 46, '#ffb020', 919);
  }

  function escDash(x){
    fondo(x, 7703);
    const fig = figuraJugador(3);

    // estelas: el mismo sprite repetido y desvaneciéndose, teñido de
    // frío — es literalmente lo que se ve en el juego al hacer dash
    if (fig){
      [[142,0.14],[188,0.28],[234,0.46]].forEach(([px, alfa]) => {
        const t = document.createElement('canvas');
        t.width = fig.width; t.height = fig.height;
        const tx = t.getContext('2d');
        tx.imageSmoothingEnabled = false;
        tx.drawImage(fig, 0, 0);
        tx.globalCompositeOperation = 'source-atop';
        tx.fillStyle = 'rgba(120,200,255,0.5)';
        tx.fillRect(0, 0, t.width, t.height);
        x.save();
        x.globalAlpha = alfa;
        x.imageSmoothingEnabled = false;
        x.drawImage(t, Math.round(px - t.width/2), Math.round(SUELO + 4 - t.height));
        x.restore();
      });
    }

    sombra(x, 290, 30);
    pegar(x, fig, 290, SUELO + 4);

    // chispas de arrastre
    const r = rng(929);
    for (let i=0; i<38; i++){
      const px = 120 + r()*176, py = SUELO - r()*22;
      x.fillStyle = 'rgba(191,232,255,' + (0.15 + r()*0.4).toFixed(2) + ')';
      x.fillRect(px|0, py|0, 1 + (r()<0.25?1:0), 1);
    }

    // aro de invulnerabilidad: discontinuo, no un anillo de interfaz
    x.save();
    x.strokeStyle = 'rgba(125,255,77,0.5)';
    x.lineWidth = 2;
    x.setLineDash([6,5]);
    x.beginPath(); x.ellipse(290, SUELO - 56, 52, 64, 0, 0, Math.PI*2); x.stroke();
    x.restore();

    placa(x, 112, 254, 216, 28, 1030);
    rotulo(x, 'INVULNERABLE UN INSTANTE', 220, 268, '#a8e070', 11);
  }

  function escEnemigos(x){
    fondo(x, 8809);
    // los cuatro sprites REALES, en fila y con su oleada
    const fichas = [
      ['runner',  5,  '#a8e070'],
      ['riot',    10, '#8fa6c8'],
      ['spitter', 15, '#c8e070'],
      ['brute',   20, '#c23a3a']
    ];
    fichas.forEach(([tipo, ola, color], i) => {
      const cx = 62 + i*105;
      const esc = (tipo === 'brute') ? 3 : 2;
      const fig = figuraZombie(tipo, esc);
      sombra(x, cx, tipo === 'brute' ? 26 : 20);
      pegar(x, fig, cx, SUELO + 2);
      // chapa clavada en el suelo, ligeramente torcida
      x.save();
      x.translate(cx, SUELO + 34);
      x.rotate((i%2 ? 1 : -1) * 0.05);
      placa(x, -36, -13, 72, 26, 1100 + i*7);
      x.restore();
      rotulo(x, 'OLEADA ' + ola, cx, SUELO + 34, color, 10);
    });
  }

  /* ============================================================
     4 · PASOS
     ============================================================ */
  const PASOS = [
    { titulo:'MOVIMIENTO', texto:'Movete a los lados con ◀ ▶ (o A/D). En el celular, el joystick ámbar hace lo mismo.', escena:escMovimiento },
    { titulo:'APUNTAR Y DISPARAR', texto:'El mouse apunta. Mantené click (o Espacio) para disparar — soltá para parar.', escena:escApuntar },
    { titulo:'RECARGA', texto:'Se recarga sola al vaciar el cargador. No hay que tocar nada.', escena:escRecarga },
    { titulo:'DÓNDE PEGARLE', texto:'Cabeza: cae en dos tiros. Cuerpo: aguanta más pero no lo frena. Pies: lo deja arrastrándose.', escena:escZonas },
    { titulo:'MONEDAS Y TIENDA', texto:'Cada infectado suelta monedas. Se gastan en la tienda, entre oleada y oleada.', escena:escTienda },
    { titulo:'ARSENAL', texto:'La chatarra de cada partida desbloquea y mejora armas. Lo que dejes equipado llega puesto desde el arranque.', escena:escArsenal },
    { titulo:'DASH', texto:'Un instante invulnerable para escapar de un aprieto. Se compra en la tienda; el cooldown baja con las oleadas.', escena:escDash },
    { titulo:'ENEMIGOS ESPECIALES', texto:'Cada tanda de oleadas suma una amenaza nueva. El bestiario tiene la ficha completa de cada una.', escena:escEnemigos }
  ];

  /* ============================================================
     5 · PANEL
     ============================================================ */
  const panel = document.createElement('div');
  panel.id = 'tutoPanel';
  panel.className = 'hidden';
  zona.appendChild(panel);

  let paso = 0;
  const cache = {};   // cada escena se pinta una sola vez

  function lienzo(i){
    if (cache[i]) return cache[i];
    const c = document.createElement('canvas');
    c.width = ESC_W; c.height = ESC_H;
    c.className = 'tutoCanvas';
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.textAlign = 'center';
    try { PASOS[i].escena(x); }
    catch(e){
      // si un sprite del juego no cargó, la escena no debe romper el
      // tutorial entero: queda el fondo y el texto sigue explicando
      x.fillStyle = '#1a1d15'; x.fillRect(0, 0, ESC_W, ESC_H);
    }
    cache[i] = c;
    return c;
  }

  function pintar(){
    const p = PASOS[paso];
    const stage = panel.querySelector('.tutoStage');
    if (!stage) return;
    stage.innerHTML = '<div class="tutoIll"></div><h4>' + p.titulo + '</h4><p>' + p.texto + '</p>';
    stage.querySelector('.tutoIll').appendChild(lienzo(paso));
    panel.querySelectorAll('.tutoDot').forEach((d,i) => d.classList.toggle('on', i === paso));
    panel.querySelector('.tutoAtras').disabled = (paso === 0);
    panel.querySelector('.tutoSiguiente').textContent =
      (paso === PASOS.length - 1) ? '¡ENTENDIDO!' : 'SIGUIENTE ▶';
  }

  function irA(i){
    const destino = Math.max(0, Math.min(PASOS.length - 1, i));
    if (destino === paso) return;
    paso = destino;
    if (typeof playClickSound === 'function'){ try { playClickSound(); } catch(e){} }
    pintar();
  }

  function construir(){
    panel.innerHTML =
      '<div class="tutoCard">' +
        '<header class="tutoHead">' +
          '<h3>CÓMO JUGAR</h3>' +
          '<button type="button" class="tutoClose" aria-label="Cerrar">✕</button>' +
        '</header>' +
        '<div class="tutoStage"></div>' +
        '<nav class="tutoDots">' +
          PASOS.map((p,i) => '<button type="button" class="tutoDot" data-i="' + i + '" aria-label="' + p.titulo + '"></button>').join('') +
        '</nav>' +
        '<div class="tutoBtns">' +
          '<button type="button" class="tutoNavBtn tutoAtras">◀ ATRÁS</button>' +
          '<button type="button" class="tutoNavBtn tutoNavBtnPrimary tutoSiguiente">SIGUIENTE ▶</button>' +
        '</div>' +
      '</div>';

    panel.querySelector('.tutoClose').addEventListener('click', cerrar);
    panel.addEventListener('click', e => { if (e.target === panel) cerrar(); });
    panel.querySelector('.tutoAtras').addEventListener('click', () => irA(paso - 1));
    panel.querySelector('.tutoSiguiente').addEventListener('click', () => {
      if (paso === PASOS.length - 1) { cerrar(); return; }
      irA(paso + 1);
    });
    panel.querySelectorAll('.tutoDot').forEach(d => {
      d.addEventListener('click', () => irA(parseInt(d.dataset.i, 10)));
    });
  }

  function abrir(){
    if (!panel.querySelector('.tutoCard')) construir();
    paso = 0;
    pintar();
    panel.classList.remove('hidden');
    if (typeof playClickSound === 'function'){ try { playClickSound(); } catch(e){} }
  }

  function cerrar(){
    panel.classList.add('hidden');
    if (typeof playClickSound === 'function'){ try { playClickSound(); } catch(e){} }
    try { localStorage.setItem(CLAVE, '1'); } catch(e){}
  }

  window.addEventListener('keydown', e => {
    if (panel.classList.contains('hidden')) return;
    if (e.code === 'Escape'){ e.stopPropagation(); cerrar(); }
    if (e.code === 'ArrowRight') irA(paso + 1);
    if (e.code === 'ArrowLeft')  irA(paso - 1);
  }, true);

  window.__openTutorial = abrir;

  const btnAbrir = document.getElementById('btnOpenTutorial');
  if (btnAbrir) btnAbrir.addEventListener('click', abrir);

  /* ---------- primera visita: se abre solo, una vez ---------- */
  let yaVisto = false;
  try { yaVisto = localStorage.getItem(CLAVE) === '1'; } catch(e){}
  if (!yaVisto){
    const menuScreen = document.getElementById('menuScreen');
    setTimeout(() => {
      // si para cuando termina el delay ya se entró a jugar o se abrió
      // otro panel, no se interpone: sólo se ofrece en el menú quieto
      if (menuScreen && !menuScreen.classList.contains('hidden')) abrir();
    }, 650);
  }
})();
