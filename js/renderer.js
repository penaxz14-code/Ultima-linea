const canvas = document.getElementById('canvas');

  const ctx = canvas.getContext('2d');

  // ---- resolución lógica fija + escalado responsivo ----
  // #gameArea es siempre una caja de 1000x600px lógicos, horizontal
  // (debe coincidir con el width/height fijo de #gameArea en style.css). Todo lo demás
  // (HUD, canvas, controles) se calcula contra esta caja constante; para
  // que quepa completa en cualquier pantalla sin deformarse, se escala
  // como bloque único mediante la variable CSS --game-scale.
  const LOGICAL_W = 1000;
  const LOGICAL_H = 600;

  let gameScale = 1;
  // ¿el juego está girado 90° porque el móvil está en vertical?
  // Lo decide este mismo sitio (y no un media query en el CSS) para que
  // la escala y la clase no puedan quedar desincronizadas.
  let gameRotated = false;
  // Antes esto dependía SÓLO de matchMedia('pointer:coarse'). Ya se
  // había probado que esa consulta puede fallar en un dispositivo real
  // (fue el motivo por el que roadExtra(), en game.js, terminó usando
  // tres señales en vez de una). El problema es que esa robustez sólo se
  // le había puesto al cálculo de la calle, no a ESTA detección — la que
  // decide si el juego entero rota. Con las dos detecciones por separado
  // podían discrepar: el CSS bajaba los joysticks (esa sí usaba las tres
  // señales) mientras el juego se quedaba sin rotar (esta usaba sólo
  // matchMedia), y el resultado era el peor de los dos mundos. Ahora es
  // la misma condición en los dos sitios.
  const coarsePointer =
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    (navigator.maxTouchPoints > 0) ||
    ('ontouchstart' in window);

  function applyViewportScale(){
    // visualViewport es el único que da la altura real con la barra de
    // direcciones de Safari retraída; innerHeight se queda desfasado
    const vv = window.visualViewport;
    const w = vv ? vv.width  : window.innerWidth;
    const h = vv ? vv.height : window.innerHeight;

    gameRotated = coarsePointer && h > w;
    document.documentElement.classList.toggle('forceLandscape', gameRotated);

    // girado, el ancho lógico (1000) se reparte sobre el ALTO de pantalla
    gameScale = gameRotated
      ? Math.min(h / LOGICAL_W, w / LOGICAL_H)
      : Math.min(w / LOGICAL_W, h / LOGICAL_H);
    document.documentElement.style.setProperty('--game-scale', gameScale);
    // el canvas también tiene que rehacerse: si solo se cambia la escala,
    // el búfer se queda del tamaño anterior y la imagen sale borrosa o
    // recortada hasta el siguiente resize
    if (typeof resize === 'function') resize();
  }

  /* Convierte un punto de pantalla (clientX/clientY de un evento) a
     coordenadas lógicas DENTRO del elemento indicado.

     Sin rotación es la cuenta de siempre: restar la esquina y dividir
     por la escala. Con rotate(90deg) los ejes se intercambian — el eje
     X lógico avanza hacia ABAJO en la pantalla y el eje Y lógico hacia
     la IZQUIERDA — así que hay que medir desde el borde superior y
     desde el DERECHO respectivamente. Sin esto los joysticks táctiles
     quedan cruzados e invertidos al rotar. */
  function localPoint(el, clientX, clientY){
    const r = el.getBoundingClientRect();
    if (gameRotated){
      return { x: (clientY - r.top) / gameScale,
               y: (r.right - clientX) / gameScale };
    }
    return { x: (clientX - r.left) / gameScale,
             y: (clientY - r.top)  / gameScale };
  }

  window.addEventListener('resize', applyViewportScale);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', applyViewportScale);
  // iOS informa las dimensiones VIEJAS durante orientationchange, así que
  // además de reaccionar al evento hay que volver a medir cuando el
  // navegador ya terminó de girar
  window.addEventListener('orientationchange', () => {
    applyViewportScale();
    setTimeout(applyViewportScale, 120);
    setTimeout(applyViewportScale, 400);
  });
  applyViewportScale();

let bgDeco, rubble, smoke, streetCracks, fireSpots, birds;

// ---- segundo piso del hospital: sombras de zombies CORREDORES de
// verdad —no formas inventadas— vistos a través del techo roto del
// piso de abajo. Puramente decorativo: no atacan, no cuentan para la
// partida. Reusa drawZombie() con una paleta oscurecida, así la
// silueta tiene la forma real del zombie corredor (casco, brazos,
// piernas en su animación real), no un bloque genérico.
let shadowZombies = [];
let shadowZombiesT = 0;

// convierte cualquier paleta de zombie en su versión "sombra": casi
// negro, conservando apenas la luminancia relativa entre piezas para
// que no quede un blob plano — se nota la separación cabeza/torso/
// piernas por el contraste sutil, igual que una sombra proyectada real.
const _sombraPaletteCache = new Map();
function zombieShadowPalette(basePalette){
  let cached = _sombraPaletteCache.get(basePalette);
  if (cached) return cached;
  const out = {};
  // TODAS las claves al MISMO negro: así se conserva la silueta exacta
  // del zombie corredor (casco, brazos, piernas en su animación real)
  // pero sin ningún detalle interno — se lee como una sombra recortada,
  // no como un zombie gris. Los intentos anteriores mapeaban cada color
  // a un gris distinto según su luminancia, y eso hacía que se viera el
  // dibujo del zombie por dentro en vez de una silueta plana.
  for (const k in basePalette) out[k] = '#0a0c0a';
  _sombraPaletteCache.set(basePalette, out);
  return out;
}

function spawnShadowRunner(){
  const dir = Math.random() < 0.5 ? 1 : -1;
  shadowZombies.push({
    x: dir > 0 ? camX - 60 : camX + W + 60,
    facingDir: dir,
    px: 3.0 + Math.random()*0.8,   // el segundo piso ahora es mas alto: caben mas grandes
    bob: Math.random()*Math.PI*2,
    type: 'runner', bodyStage: 0, headDamaged: false, helmetBroken: false,
    dying: false, legsGone: false, dead: false, staggerT: 0,
    speed: (Math.random() < 0.45 ? 95 + Math.random()*55 : 210 + Math.random()*120)
  });
}
function updateShadowZombies(dt){
  shadowZombiesT -= dt;
  if (shadowZombiesT <= 0 && shadowZombies.length < 3) {   // 1 normalmente, 2-3 a veces, nunca mas
    spawnShadowRunner();
    shadowZombiesT = 4.5 + Math.random()*7.0;   // de vez en cuando, no todo el tiempo
  }
  shadowZombies.forEach(s => {
    s.x += s.facingDir * s.speed * dt;
    s.bob += dt * (s.speed * 0.032);   // el paso acompaña la velocidad real
  });
  shadowZombies = shadowZombies.filter(s => s.x > camX-100 && s.x < camX+W+100);
  // si por el movimiento de cámara o el azar se vació la pasarela, se
  // repone enseguida: la idea es que el jugador SIEMPRE tenga algo
  // moviéndose arriba, no que a veces no haya nada durante segundos
  if (shadowZombies.length === 0 && shadowZombiesT > 9) shadowZombiesT = 3.5;
}
function drawShadowRunner(s, targetY){
  ctx.save();
  ctx.translate(0, targetY - (groundY + GROUND_DEPTH_OFFSET));
  ctx.globalAlpha = 0.95;
  drawZombie(s, zombieShadowPalette(zombiePalette('runner')), 0.28);
  ctx.restore();
}

// ================================================================
//  SEGUNDO PISO — puramente visual, sin efecto ninguno en el juego.
//  Ocupa TODO el espacio libre entre el HUD y el techo del piso 1
//  (~135px). Está pensado en capas de profundidad, de atrás hacia
//  adelante, para que se lea como una sala de verdad y no como una
//  franja plana:
//     1. fondo profundo (habitaciones oscuras al fondo)
//     2. pared trasera con puertas, ventanas y cortinas
//     3. mobiliario médico en silueta
//     4. cuerpos y sangre
//     5. las sombras que corren
//     6. el canto de la losa, con hierros y goteo hacia el piso 1
//  Todo lo que no se mueve va en posiciones DERIVADAS de bgDeco, que
//  no cambia entre frames — si se sortearan cada frame, titilarían.
// ================================================================
// ================================================================
//  SEGUNDO PISO — puramente visual, sin ningún efecto en el juego.
//  Ocupa TODO el hueco entre el HUD y el techo del piso 1. Va en
//  capas de profundidad, de atrás hacia adelante:
//     A. entrepiso/cielorraso: vigas, ductos, cañerías, paneles
//        caídos y lámparas colgando — es lo que llena la franja de
//        arriba, que antes quedaba vacía
//     B. fondo profundo: habitaciones abriéndose hacia atrás
//     C. pared con puertas, ventanas rotas, cortinas
//     D. mobiliario médico destrozado
//     E. sangre y cuerpos
//     F. las sombras que corren
//     G. canto de la losa, hierros y goteo hacia el piso 1
//  Nada de esto usa Math.random() en el dibujo: todas las posiciones
//  salen de bgDeco (fijo entre frames). Si se sortearan cada frame,
//  el escenario entero titilaría.
//  Las formas evitan el rectángulo puro: casi todo va con bordes
//  quebrados, inclinaciones y remates irregulares para que no se lea
//  como una grilla de cajas.
// ================================================================

// borde inferior dentado, para romper la horizontal perfecta de una
// losa/panel. Dibuja un polígono con la base irregular.
function bordeQuebrado(x, y, w, h, semilla, color){
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  const pasos = 5;
  for (let i = pasos; i >= 0; i--){
    const t = i / pasos;
    const px = x + w * t;
    const mordida = ((semilla * (i + 3) * 7) % 5);
    ctx.lineTo(px, y + h - mordida);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSegundoPiso(){
  const techoP1 = groundY - 196;        // arranca el piso de abajo:
                                        // se le da mas alto al techo
                                        // para que se vea la estructura
  // Arranca en 0: el HUD se dibuja ENCIMA y tapa lo que le corresponde,
  // pero el fondo llega hasta el borde. Dejarlo arrancar más abajo
  // (probé con 92) dejaba una franja de fondo vacío entre el HUD y el
  // segundo piso, porque el HUD no es una barra maciza — tiene zonas
  // transparentes por donde se veía el vacío.
  const sfTop = 0;
  const altoMin = 150;                  // alto mínimo utilizable
  let losaY   = techoP1 - 30;           // canto de la losa, con espesor
                                        // suficiente para la cornisa
  let pisoY   = losaY - 3;              // donde apoyan los pies
  if (pisoY - sfTop < altoMin) {
    pisoY = sfTop + altoMin;
    losaY = pisoY + 3;
  }
  const salaH   = pisoY - sfTop;
  // el entrepiso (ductos, vigas) se queda con la mitad de arriba, que
  // es la parte que el HUD tapa parcialmente; la sala con las sombras
  // va abajo, siempre despejada
  const cieloH  = salaH * 0.52;
  const cieloY  = sfTop + cieloH;       // línea del cielorraso

  // ================= A. ENTREPISO / CIELORRASO =================
  // oscuridad de fondo del entrepiso
  ctx.fillStyle = 'rgba(11,14,12,0.98)';
  ctx.fillRect(camX-10, sfTop, W+20, cieloH);

  // vigas estructurales verticales, con su sombra propia
  bgDeco.forEach(b => {
    if (b.x + b.w < camX - 60 || b.x > camX + W + 60) return;
    const s = Math.floor(b.x / 61) % 3;
    if (s !== 0) return;
    const vx = b.x + b.w*0.5;
    ctx.fillStyle = 'rgba(30,35,31,0.95)';
    ctx.fillRect(vx-6, sfTop, 12, cieloH);
    ctx.fillStyle = 'rgba(44,50,44,0.9)';
    ctx.fillRect(vx-6, sfTop, 3, cieloH);
    ctx.fillStyle = 'rgba(16,19,16,0.9)';
    ctx.fillRect(vx+3, sfTop, 3, cieloH);
  });

  // ducto de ventilación corriendo a lo largo, con juntas y una
  // sección arrancada que deja ver el hueco negro
  {
    const dy = sfTop + cieloH*0.30;
    ctx.fillStyle = 'rgba(48,54,50,0.92)';
    ctx.fillRect(camX-10, dy, W+20, 15);
    ctx.fillStyle = 'rgba(62,70,64,0.9)';
    ctx.fillRect(camX-10, dy, W+20, 3);
    ctx.fillStyle = 'rgba(24,28,25,0.9)';
    ctx.fillRect(camX-10, dy+12, W+20, 3);
    bgDeco.forEach(b => {
      if (b.x + b.w < camX - 40 || b.x > camX + W + 40) return;
      const s = Math.floor(b.x / 39) % 5;
      const jx = b.x + b.w*0.2;
      // junta remachada
      ctx.fillStyle = 'rgba(30,35,31,0.9)';
      ctx.fillRect(jx, dy-1, 4, 17);
      if (s === 2){
        // tramo reventado: hueco negro y chapa doblada colgando
        ctx.fillStyle = 'rgba(4,6,5,0.98)';
        ctx.fillRect(jx+8, dy+1, 34, 14);
        ctx.save();
        ctx.translate(jx+42, dy+14);
        ctx.rotate(0.55);
        ctx.fillStyle = 'rgba(56,63,57,0.92)';
        ctx.fillRect(0,0,20,4);
        ctx.restore();
      }
    });
  }

  // cañerías finas, a distinta altura, con codos — rompen la
  // horizontalidad del ducto
  {
    const py1 = sfTop + cieloH*0.62, py2 = sfTop + cieloH*0.76;
    ctx.strokeStyle = 'rgba(52,58,50,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(camX-10, py1); ctx.lineTo(camX+W+10, py1); ctx.stroke();
    ctx.strokeStyle = 'rgba(60,52,40,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(camX-10, py2); ctx.lineTo(camX+W+10, py2); ctx.stroke();
    // abrazaderas y una fuga que gotea
    bgDeco.forEach(b => {
      if (b.x + b.w < camX - 40 || b.x > camX + W + 40) return;
      const s = Math.floor(b.x / 43) % 4;
      const ax = b.x + b.w*0.7;
      ctx.fillStyle = 'rgba(36,41,36,0.9)';
      ctx.fillRect(ax-2, py1-4, 4, 8);
      if (s === 1){
        ctx.strokeStyle = 'rgba(120,150,140,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(ax, py1+3); ctx.lineTo(ax-1, py1+16); ctx.stroke();
      }
    });
  }

  // paneles de cielorraso: los que quedan, colgando torcidos, y los
  // huecos que dejaron los que se cayeron
  bgDeco.forEach(b => {
    if (b.x + b.w < camX - 60 || b.x > camX + W + 60) return;
    const s = Math.floor(b.x / 47) % 6;
    const px0 = b.x + b.w*0.1;
    if (s === 0 || s === 4){
      // panel colgando de una esquina
      ctx.save();
      ctx.translate(px0, cieloY-10);
      ctx.rotate(s === 0 ? 0.38 : -0.3);
      bordeQuebrado(0, 0, 40, 8, s+2, 'rgba(64,72,64,0.9)');
      ctx.fillStyle = 'rgba(88,14,16,0.25)';
      ctx.fillRect(4, 1, 16, 3);
      ctx.restore();
    } else if (s === 2){
      // hueco: se ve el negro del entrepiso y cables asomando
      ctx.fillStyle = 'rgba(3,5,4,0.98)';
      bordeQuebrado(px0, cieloY-12, 52, 12, s+1, 'rgba(3,5,4,0.98)');
      ctx.strokeStyle = 'rgba(14,16,14,0.95)';
      ctx.lineWidth = 1.3;
      for (let i=0;i<3;i++){
        const cx0 = px0 + 10 + i*15;
        ctx.beginPath();
        ctx.moveTo(cx0, cieloY-11);
        ctx.quadraticCurveTo(cx0+5, cieloY+4, cx0-3, cieloY+13);
        ctx.stroke();
      }
    }
  });

  // línea del cielorraso, dentada (no una recta perfecta)
  bordeQuebrado(camX-10, cieloY-3, W+20, 4, 3, 'rgba(38,44,39,0.9)');

  // lámparas colgando del cielorraso: algunas de una sola cadena,
  // torcidas; sólo una de cada tres alumbra
  {
    const per = 235;
    const desde = Math.floor((camX-per)/per)*per;
    for (let lx = desde; lx < camX+W+per; lx += per){
      const idx = Math.floor(lx/per);
      const viva = (idx % 3) !== 0;
      // el bajon de tension apaga TODAS a la vez por un instante
      const corte = bajonLuz > 0.35 ? 0.06 : 1;
      const flick = (viva ? ((Math.sin(performance.now()*0.013 + lx) > -0.45) ? 1 : 0.12) : 0) * corte;
      const torcida = (idx % 2) ? 0.30 : -0.16;
      ctx.strokeStyle = 'rgba(14,17,15,0.92)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(lx, cieloY); ctx.lineTo(lx+torcida*22, cieloY+16); ctx.stroke();
      ctx.save();
      ctx.translate(lx+torcida*22, cieloY+16);
      ctx.rotate(torcida);
      ctx.fillStyle = viva ? `rgba(150,172,158,${0.30*flick})` : 'rgba(22,26,23,0.94)';
      ctx.fillRect(-11, 0, 22, 3);
      ctx.fillStyle = 'rgba(30,35,31,0.9)';
      ctx.fillRect(-13, -2, 26, 2);
      ctx.restore();
      if (flick > 0.3) drawGlow('sf2Light', '150,172,158', lx+torcida*22, cieloY+30, 52, 0.06*flick);
    }
  }

  // ================= B. FONDO PROFUNDO =================
  ctx.fillStyle = 'rgba(31,39,34,0.98)';   // penumbra, pero con contraste
                                           // suficiente para la silueta negra
  ctx.fillRect(camX-10, cieloY, W+20, pisoY - cieloY);

  bgDeco.forEach(b => {
    if (b.x + b.w < camX - 60 || b.x > camX + W + 60) return;
    const s = Math.floor(b.x / 43) % 4;
    if (s !== 0) return;
    const hx = b.x + b.w*0.15, hw = 58;
    ctx.fillStyle = 'rgba(3,5,4,0.98)';
    ctx.fillRect(hx, cieloY+4, hw, pisoY-cieloY-4);
    ctx.fillStyle = 'rgba(46,54,48,0.85)';
    ctx.fillRect(hx-3, cieloY+2, 3, pisoY-cieloY-2);
    ctx.fillRect(hx+hw, cieloY+2, 3, pisoY-cieloY-2);
    ctx.fillRect(hx-3, cieloY+2, hw+6, 3);
  });

  // ================= C. PARED CON ABERTURAS =================
  const divisor = cieloY + (pisoY-cieloY)*0.42;
  ctx.fillStyle = 'rgba(36,45,39,0.74)';
  ctx.fillRect(camX-10, cieloY, W+20, divisor - cieloY);
  ctx.fillStyle = 'rgba(50,62,54,0.74)';
  ctx.fillRect(camX-10, divisor, W+20, pisoY - divisor);
  ctx.fillStyle = 'rgba(10,13,11,0.8)';
  ctx.fillRect(camX-10, divisor-1, W+20, 2);

  // desconchados de la pared: manchas irregulares, no rectángulos
  bgDeco.forEach(b => {
    if (b.x + b.w < camX - 40 || b.x > camX + W + 40) return;
    const s = Math.floor(b.x / 29) % 6;
    if (s > 2) return;
    const dx = b.x + b.w*0.75, dy = divisor + 6 + s*5;
    ctx.fillStyle = 'rgba(20,25,21,0.55)';
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(dx+9+s*2, dy-4);
    ctx.lineTo(dx+15+s, dy+3);
    ctx.lineTo(dx+7, dy+8);
    ctx.lineTo(dx-3, dy+4);
    ctx.closePath();
    ctx.fill();
  });

  bgDeco.forEach(b => {
    if (b.x + b.w < camX - 60 || b.x > camX + W + 60) return;
    const s = Math.floor(b.x / 37) % 7;
    const bx = b.x + b.w*0.3;

    if (s === 1) {
      // puerta batiente entreabierta, marco torcido
      ctx.fillStyle = 'rgba(3,5,4,0.98)';
      ctx.fillRect(bx, pisoY-56, 30, 56);
      ctx.fillStyle = 'rgba(58,68,60,0.9)';
      ctx.fillRect(bx-3, pisoY-59, 3, 59);
      ctx.fillRect(bx+30, pisoY-59, 3, 59);
      ctx.fillRect(bx-3, pisoY-59, 36, 3);
      ctx.save();
      ctx.translate(bx+30, pisoY-56);
      ctx.rotate(0.26);
      ctx.fillStyle = 'rgba(64,74,66,0.92)';
      ctx.fillRect(0,0,7,53);
      ctx.fillStyle = 'rgba(120,140,130,0.16)';
      ctx.fillRect(1,6,5,15);
      ctx.restore();
      ctx.fillStyle = 'rgba(88,12,14,0.5)';
      ctx.fillRect(bx-3, pisoY-38, 3, 21);
      // huella de mano ensangrentada junto al marco
      ctx.fillStyle = 'rgba(96,14,16,0.4)';
      ctx.beginPath(); ctx.ellipse(bx-9, pisoY-30, 4, 5, 0.2, 0, Math.PI*2); ctx.fill();
    }
    else if (s === 3) {
      // ventanal reventado: el vidrio roto va con formas quebradas
      const wy = pisoY-54, ww = 46, wh = 30;
      ctx.fillStyle = 'rgba(56,70,58,0.20)';
      ctx.fillRect(bx, wy, ww, wh);
      ctx.strokeStyle = 'rgba(70,82,72,0.9)';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(bx, wy, ww, wh);
      ctx.beginPath(); ctx.moveTo(bx+ww/2, wy); ctx.lineTo(bx+ww/2, wy+wh); ctx.stroke();
      ctx.fillStyle = 'rgba(150,175,165,0.20)';
      ctx.beginPath(); ctx.moveTo(bx+3,wy+2); ctx.lineTo(bx+15,wy+2); ctx.lineTo(bx+5,wy+15); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx+ww-3,wy+2); ctx.lineTo(bx+ww-16,wy+2); ctx.lineTo(bx+ww-4,wy+17); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx+3,wy+wh-2); ctx.lineTo(bx+13,wy+wh-2); ctx.lineTo(bx+4,wy+wh-12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(96,14,16,0.4)';
      ctx.beginPath(); ctx.ellipse(bx+ww*0.62, wy+wh*0.5, 8, 5, 0.4, 0, Math.PI*2); ctx.fill();
      // vidrios caídos al piso, debajo
      ctx.fillStyle = 'rgba(150,175,165,0.16)';
      for (let i=0;i<4;i++) ctx.fillRect(bx+6+i*11, pisoY-3, 3, 2);
    }
    else if (s === 5) {
      // cortina de box rasgada, con los jirones a distinta altura
      ctx.fillStyle = 'rgba(52,64,52,0.9)';
      ctx.fillRect(bx-4, pisoY-60, 44, 3);
      for (let i=0;i<6;i++){
        const h = 28 + ((i*13 + s*7) % 24);
        ctx.fillStyle = i%2 ? 'rgba(38,64,55,0.62)' : 'rgba(30,52,45,0.62)';
        ctx.beginPath();
        ctx.moveTo(bx + i*6, pisoY-57);
        ctx.lineTo(bx + i*6 + 5, pisoY-57);
        ctx.lineTo(bx + i*6 + 5, pisoY-57+h);
        ctx.lineTo(bx + i*6 + 2, pisoY-57+h-4);
        ctx.lineTo(bx + i*6, pisoY-57+h-1);
        ctx.closePath();
        ctx.fill();
      }
    }
    else if (s === 6) {
      // cartel de sala colgando de una sola cadena
      ctx.strokeStyle = 'rgba(40,46,42,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(bx+2, cieloY); ctx.lineTo(bx+2, pisoY-62); ctx.stroke();
      ctx.save();
      ctx.translate(bx+14, pisoY-62);
      ctx.rotate(0.34);
      ctx.fillStyle = 'rgba(48,58,50,0.9)';
      ctx.fillRect(-16,0,32,12);
      ctx.fillStyle = 'rgba(120,140,125,0.32)';
      ctx.fillRect(-12,4,24,3);
      ctx.restore();
    }
  });

  // ================= D. MOBILIARIO DESTROZADO =================
  bgDeco.forEach(b => {
    if (b.x + b.w < camX - 40 || b.x > camX + W + 40) return;
    const s = Math.floor(b.x / 51) % 7;
    const bx = b.x + b.w*0.62;
    if (s === 0 || s === 3) {
      drawShadowFurniture(bx, pisoY, s === 0 ? 0 : 1);
    } else if (s === 2) {
      // porta-suero volcado, con la bolsa en el piso
      ctx.save();
      ctx.translate(bx, pisoY);
      ctx.rotate(-1.15);
      ctx.strokeStyle = 'rgba(58,66,60,0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,-44); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-7,0); ctx.lineTo(7,0); ctx.stroke();
      ctx.fillStyle = 'rgba(90,110,96,0.4)';
      ctx.fillRect(2,-42,6,12);
      ctx.restore();
    } else if (s === 4) {
      // cascotes: polígono irregular, no un triángulo prolijo
      ctx.fillStyle = 'rgba(34,40,35,0.92)';
      ctx.beginPath();
      ctx.moveTo(bx-16, pisoY);
      ctx.lineTo(bx-11, pisoY-9);
      ctx.lineTo(bx-4, pisoY-6);
      ctx.lineTo(bx-1, pisoY-14);
      ctx.lineTo(bx+6, pisoY-8);
      ctx.lineTo(bx+11, pisoY-11);
      ctx.lineTo(bx+15, pisoY);
      ctx.closePath(); ctx.fill();
    } else if (s === 5) {
      // monitor de signos vitales tumbado, con la pantalla rajada
      ctx.save();
      ctx.translate(bx, pisoY-2);
      ctx.rotate(0.42);
      ctx.fillStyle = 'rgba(38,44,40,0.95)';
      ctx.fillRect(-11,-16, 22, 16);
      ctx.fillStyle = 'rgba(60,80,70,0.30)';
      ctx.fillRect(-8,-13, 16, 10);
      ctx.strokeStyle = 'rgba(120,140,130,0.35)';
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(-7,-12); ctx.lineTo(-1,-6); ctx.lineTo(3,-10); ctx.stroke();
      ctx.restore();
    } else if (s === 6) {
      // silla de espera volcada
      ctx.save();
      ctx.translate(bx, pisoY);
      ctx.rotate(1.5);
      ctx.fillStyle = 'rgba(32,40,46,0.92)';
      ctx.fillRect(-12,-4, 24, 5);
      ctx.fillRect(-12,-16, 5, 13);
      ctx.restore();
    }
  });

  // ================= E. SANGRE Y CUERPOS =================
  // capa extra de destrucción antes de los charcos: manchas viejas ya
  // secas en la pared, marcas de manos, y escombro fino desparramado
  bgDeco.forEach(b => {
    if (b.x + b.w < camX - 40 || b.x > camX + W + 40) return;
    const s = Math.floor(b.x / 31) % 8;
    const bx = b.x + b.w*0.55;
    // manchón viejo, oscuro y seco, chorreando pared abajo
    if (s === 0 || s === 5){
      ctx.fillStyle = 'rgba(52,10,12,0.30)';
      ctx.beginPath();
      ctx.moveTo(bx, divisor+2);
      ctx.lineTo(bx+13, divisor-1);
      ctx.lineTo(bx+19, divisor+7);
      ctx.lineTo(bx+9, divisor+13);
      ctx.lineTo(bx-2, divisor+8);
      ctx.closePath(); ctx.fill();
      for (let i=0;i<3;i++){
        ctx.fillRect(bx+3+i*6, divisor+10, 2, 9+i*5);
      }
    }
    // marca de mano arrastrada por la pared
    if (s === 2){
      ctx.fillStyle = 'rgba(78,12,14,0.32)';
      for (let i=0;i<4;i++) ctx.fillRect(bx+i*3, pisoY-34-i*2, 2, 11);
      ctx.fillRect(bx-1, pisoY-24, 12, 3);
    }
    // escombro fino: yeso y vidrio desparramado por el piso
    if (s === 3 || s === 6){
      ctx.fillStyle = 'rgba(96,104,94,0.35)';
      for (let i=0;i<7;i++){
        const ex = bx - 22 + i*7 + (i%3)*2;
        ctx.fillRect(ex, pisoY-2-(i%2), 2+(i%2), 2);
      }
    }
    // papeles de historia clínica volados por el piso
    if (s === 7){
      ctx.fillStyle = 'rgba(120,126,110,0.28)';
      for (let i=0;i<3;i++){
        ctx.save();
        ctx.translate(bx+i*11, pisoY-3);
        ctx.rotate((i-1)*0.5);
        ctx.fillRect(-4,-3, 9, 6);
        ctx.restore();
      }
    }
    // boquete en la pared: alguien (o algo) la atravesó. Contorno
    // irregular con los ladrillos asomando alrededor
    if (s === 1){
      const hx = bx + 6, hy = divisor + 4;
      ctx.fillStyle = 'rgba(2,3,2,0.97)';
      ctx.beginPath();
      ctx.moveTo(hx, hy+4);
      ctx.lineTo(hx+7, hy-5);
      ctx.lineTo(hx+18, hy-7);
      ctx.lineTo(hx+27, hy+1);
      ctx.lineTo(hx+24, hy+13);
      ctx.lineTo(hx+11, hy+17);
      ctx.lineTo(hx+2, hy+11);
      ctx.closePath();
      ctx.fill();
      // cascotes al borde del boquete
      ctx.fillStyle = 'rgba(58,66,58,0.9)';
      ctx.fillRect(hx+4, hy-6, 5, 4);
      ctx.fillRect(hx+21, hy+9, 4, 5);
      ctx.fillRect(hx-1, hy+6, 3, 4);
      // sangre chorreando desde el borde del boquete
      ctx.fillStyle = 'rgba(84,10,13,0.34)';
      ctx.fillRect(hx+9, hy+16, 3, 14);
      ctx.fillRect(hx+18, hy+14, 2, 9);
    }
    // camilla destrozada: el bastidor doblado y las patas quebradas
    if (s === 4){
      ctx.save();
      ctx.translate(bx+4, pisoY);
      ctx.rotate(0.16);
      ctx.strokeStyle = 'rgba(58,66,60,0.94)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-20,-3); ctx.lineTo(-4,-8); ctx.lineTo(12,-4); ctx.lineTo(22,-12);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-17,-3); ctx.lineTo(-19,4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9,-4); ctx.lineTo(14,3); ctx.stroke();
      // colchón caído al lado, manchado
      ctx.fillStyle = 'rgba(96,104,96,0.55)';
      ctx.fillRect(-26, -2, 16, 4);
      ctx.fillStyle = 'rgba(84,10,13,0.4)';
      ctx.fillRect(-22, -2, 7, 3);
      ctx.restore();
    }
    // sangre PROYECTADA en abanico: un impacto fuerte contra la pared
    if (s === 6){
      ctx.fillStyle = 'rgba(84,10,13,0.30)';
      const ox = bx - 8, oy = pisoY - 20;
      for (let i=0;i<9;i++){
        const ang = -0.35 - i*0.17;
        const largo = 14 + (i%4)*9;
        ctx.beginPath();
        ctx.ellipse(ox + Math.cos(ang)*largo, oy + Math.sin(ang)*largo,
                    2.6 - (i%3)*0.6, 1.5, ang, 0, Math.PI*2);
        ctx.fill();
      }
    }

  });

  bgDeco.forEach(b => {
    if (b.x + b.w < camX - 40 || b.x > camX + W + 40) return;
    const s = Math.floor(b.x / 41) % 5;
    const bx = b.x + b.w*0.42;
    // charco irregular (polígono, no elipse perfecta)
    ctx.fillStyle = `rgba(92,12,15,${0.36 + (s%3)*0.10})`;
    ctx.beginPath();
    ctx.moveTo(bx-16-s*3, pisoY-2);
    ctx.lineTo(bx-6, pisoY-6);
    ctx.lineTo(bx+8+s*2, pisoY-5);
    ctx.lineTo(bx+17+s*3, pisoY-1);
    ctx.lineTo(bx+4, pisoY+1);
    ctx.lineTo(bx-9, pisoY);
    ctx.closePath();
    ctx.fill();
    if (s % 2 === 0){
      ctx.beginPath(); ctx.ellipse(bx+26, pisoY-2, 7, 2.5, 0.5, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bx-21, pisoY-2, 4, 2, 0.9, 0, Math.PI*2); ctx.fill();
    }
    if (s === 3){
      ctx.fillStyle = 'rgba(80,10,12,0.3)';
      ctx.fillRect(bx-42, pisoY-4, 44, 3);
      ctx.fillRect(bx-42, pisoY-8, 27, 2);
    }
    if (s === 1){
      // salpicadura arterial trepando la pared, en gotas sueltas
      ctx.fillStyle = 'rgba(88,12,14,0.34)';
      for (let i=0;i<6;i++){
        const sy = pisoY - 26 - i*7;
        const sw = Math.max(2, 9 - i);
        ctx.beginPath();
        ctx.ellipse(bx + 6 + i*5, sy, sw*0.6, 1.6, 0.3, 0, Math.PI*2);
        ctx.fill();
      }
    }
  });

  bgDeco.forEach(b => {
    if (b.x + b.w < camX - 40 || b.x > camX + W + 40) return;
    const s = Math.floor(b.x / 67) % 3;
    if (s !== 1) return;
    const dx = b.x + b.w*0.5;
    ctx.fillStyle = 'rgba(92,12,15,0.5)';
    ctx.beginPath();
    ctx.moveTo(dx-24, pisoY-2); ctx.lineTo(dx-8, pisoY-6);
    ctx.lineTo(dx+14, pisoY-4); ctx.lineTo(dx+22, pisoY);
    ctx.lineTo(dx-4, pisoY+1);
    ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.translate(dx, pisoY);
    ctx.rotate(-0.06);
    ctx.fillStyle = 'rgba(34,40,36,0.96)';
    ctx.fillRect(-15,-10, 26, 9);
    ctx.beginPath(); ctx.ellipse(-19,-9,5.5,5.5,0,0,Math.PI*2); ctx.fill();
    ctx.fillRect(9,-7, 14, 4);
    ctx.fillRect(6,-13, 12, 3);
    ctx.fillStyle = 'rgba(24,29,25,0.96)';
    ctx.fillRect(-15,-10, 26, 3);
    ctx.restore();
  });

  // ================= F. LAS SOMBRAS QUE CORREN =================
  shadowZombies.forEach(s => drawShadowRunner(s, pisoY));

  // ================= F2. NEBLINA (sólo el segundo piso) =================
  // Polvo en suspensión de lo que se vino abajo. Va DESPUÉS de las
  // sombras a propósito: se filtra por delante de ellas y las hace
  // ver más lejanas, sin llegar a taparlas. Los bancos se mueven a
  // distinta velocidad para que la capa respire y no parezca una
  // mancha pegada al fondo.
  {
    const t = performance.now()*0.001;
    for (let capa = 0; capa < 3; capa++){
      const vel = 5 + capa*4;
      const desp = (t*vel) % 260;
      const alturaBase = pisoY - 14 - capa*20;
      const alpha = 0.05 + capa*0.018;
      // el color es apenas verdoso, del mismo aire viciado del hospital
      drawGlow('nieblaSf', '150,165,152', camX - 60 + desp,        alturaBase, 105 + capa*24, alpha);
      drawGlow('nieblaSf', '150,165,152', camX + 210 - desp*0.6,   alturaBase - 6, 92 + capa*20, alpha*0.85);
      drawGlow('nieblaSf', '150,165,152', camX + 480 + desp*0.4,   alturaBase + 4, 118 + capa*18, alpha*0.9);
      drawGlow('nieblaSf', '150,165,152', camX + 760 - desp*0.75,  alturaBase - 3, 100 + capa*22, alpha*0.8);
    }
    // jirón bajo, pegado al piso: se arrastra por donde corren las
    // sombras y da la sensación de aire cargado, no de humo
    ctx.fillStyle = 'rgba(140,155,142,0.05)';
    ctx.fillRect(camX-10, pisoY-9, W+20, 9);
  }

  // ================= G. LOSA = TECHO DEL PISO 1 =================
  // Es la separación entre los dos pisos, y tiene que LEERSE como tal:
  // una losa gruesa de hormigón con su cara superior (donde caminan los
  // de arriba), su espesor visible, y la cara inferior con las vigas
  // que el jugador ve como techo desde abajo.
  // sombra que la losa proyecta sobre la sala de arriba: sin esto la
  // losa parecía pegada como una calcomanía en vez de tener espesor
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(camX-10, pisoY-9, W+20, 9);
  // cara superior: el piso donde apoyan las sombras
  ctx.fillStyle = 'rgba(104,114,104,0.98)';
  ctx.fillRect(camX-10, pisoY, W+20, 3);
  // cornisa: un resalto que sobresale hacia el jugador, lo que de
  // verdad hace leer "esto es el borde de un piso de arriba"
  ctx.fillStyle = 'rgba(78,88,78,0.98)';
  ctx.fillRect(camX-10, pisoY+3, W+20, 4);
  // espesor del hormigón, con veteado
  ctx.fillStyle = 'rgba(54,62,54,0.99)';
  ctx.fillRect(camX-10, pisoY+7, W+20, losaY - pisoY - 7);
  ctx.fillStyle = 'rgba(40,46,40,0.7)';
  ctx.fillRect(camX-10, pisoY+11, W+20, 2);
  // banda de peligro descascarada en el canto (señalización de borde)
  {
    const per = 18;
    const desde = Math.floor((camX-per)/per)*per;
    for (let dx = desde; dx < camX+W+per; dx += per){
      if ((Math.floor(dx/per) % 3) === 2) continue;   // tramos faltantes
      ctx.fillStyle = 'rgba(126,104,40,0.42)';
      ctx.fillRect(dx, pisoY+14, 9, 3);
    }
  }
  // tramo DERRUMBADO: cada tanto la losa está partida y se ve el hueco
  // negro que comunica los dos pisos — es lo que hace creíble que las
  // sombras de arriba puedan caer sobre el jugador
  bgDeco.forEach(b => {
    if (b.x + b.w < camX - 60 || b.x > camX + W + 60) return;
    const s = Math.floor(b.x / 83) % 4;
    if (s !== 1) return;
    const hx = b.x + b.w*0.35, hw = 60;
    ctx.fillStyle = 'rgba(2,3,2,0.99)';
    ctx.beginPath();
    ctx.moveTo(hx, pisoY);
    ctx.lineTo(hx+12, pisoY+3);
    ctx.lineTo(hx+26, pisoY-1);
    ctx.lineTo(hx+42, pisoY+4);
    ctx.lineTo(hx+hw, pisoY+1);
    ctx.lineTo(hx+hw-6, techoP1);
    ctx.lineTo(hx+4, techoP1);
    ctx.closePath();
    ctx.fill();
    // hierros retorcidos cruzando el hueco
    ctx.strokeStyle = 'rgba(92,78,58,0.85)';
    ctx.lineWidth = 1.6;
    for (let i=0;i<3;i++){
      const rx = hx + 12 + i*17;
      ctx.beginPath();
      ctx.moveTo(rx, pisoY+2);
      ctx.quadraticCurveTo(rx+7, pisoY+13, rx-4, techoP1-2);
      ctx.stroke();
    }
    // escombro colgando del borde del hueco
    ctx.fillStyle = 'rgba(48,55,48,0.95)';
    ctx.fillRect(hx+hw-14, pisoY+2, 9, 12);
    ctx.fillRect(hx+3, pisoY+2, 7, 8);
  });
  // cara inferior: lo que el jugador ve como su propio techo
  bordeQuebrado(camX-10, losaY-2, W+20, techoP1 - losaY + 2, 2, 'rgba(12,15,13,0.99)');
  // ============ TECHO DEL PRIMER PISO ============
  // Es la cara de abajo de la losa: lo que el jugador ve sobre su
  // cabeza. Le da el remate al piso donde pelea y marca sin dudas
  // dónde termina un piso y empieza el otro.
  {
    const tY = losaY, tH = techoP1 - losaY;
    // moldura de arranque: un resalto claro que separa la losa del
    // cielorraso, para que no se lean como una sola masa
    ctx.fillStyle = 'rgba(66,74,66,0.98)';
    ctx.fillRect(camX-10, tY, W+20, 3);
    ctx.fillStyle = 'rgba(18,22,19,0.99)';
    ctx.fillRect(camX-10, tY+3, W+20, tH-3);
    // vigas transversales, con su cara iluminada y su sombra
    bgDeco.forEach(b => {
      if (b.x + b.w < camX - 40 || b.x > camX + W + 40) return;
      const s = Math.floor(b.x / 57) % 2;
      if (s !== 0) return;
      const vx = b.x + b.w*0.4;
      ctx.fillStyle = 'rgba(44,51,45,0.98)';
      ctx.fillRect(vx-13, tY+3, 26, tH-3);
      ctx.fillStyle = 'rgba(58,66,58,0.9)';
      ctx.fillRect(vx-13, tY+3, 26, 2);
      ctx.fillStyle = 'rgba(10,13,11,0.85)';
      ctx.fillRect(vx+11, tY+3, 2, tH-3);
    });
    // placas del cielorraso entre viga y viga, con juntas irregulares
    bgDeco.forEach(b => {
      if (b.x + b.w < camX - 40 || b.x > camX + W + 40) return;
      const s = Math.floor(b.x / 34) % 5;
      const px0 = b.x + b.w*0.12;
      if (s === 1 || s === 4){
        // placa aún puesta, apenas más clara que el hueco
        ctx.fillStyle = 'rgba(30,36,31,0.95)';
        ctx.fillRect(px0, tY+5, 30, tH-8);
        ctx.fillStyle = 'rgba(40,47,41,0.7)';
        ctx.fillRect(px0, tY+5, 30, 1.5);
      }
      if (s === 2){
        // placa DESPRENDIDA colgando de un borde, sobre el jugador
        ctx.save();
        ctx.translate(px0+6, techoP1-2);
        ctx.rotate(0.42);
        bordeQuebrado(0, 0, 26, 5, s+3, 'rgba(52,60,53,0.95)');
        ctx.restore();
      }
      if (s === 3){
        // cables sueltos colgando del techo hacia la zona de juego
        ctx.strokeStyle = 'rgba(10,12,10,0.9)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(px0+14, tY+4);
        ctx.quadraticCurveTo(px0+19, techoP1+6, px0+11, techoP1+15);
        ctx.stroke();
      }
    });
    // luminarias del pasillo de abajo, colgadas del techo y apagadas
    {
      const per = 210;
      const desde = Math.floor((camX-per)/per)*per;
      for (let lx = desde; lx < camX+W+per; lx += per){
        ctx.strokeStyle = 'rgba(14,17,15,0.9)';
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(lx, tY+4); ctx.lineTo(lx, techoP1-2); ctx.stroke();
        ctx.fillStyle = 'rgba(34,40,35,0.95)';
        ctx.fillRect(lx-12, techoP1-3, 24, 3);
      }
    }
    // manchas de humedad y sangre filtrándose desde el piso de arriba
    bgDeco.forEach(b => {
      if (b.x + b.w < camX - 40 || b.x > camX + W + 40) return;
      const s = Math.floor(b.x / 45) % 6;
      if (s !== 0 && s !== 3) return;
      const mx = b.x + b.w*0.66;
      ctx.fillStyle = s === 0 ? 'rgba(64,10,12,0.28)' : 'rgba(30,38,30,0.35)';
      ctx.beginPath();
      ctx.moveTo(mx-11, tY+4);
      ctx.lineTo(mx+3, tY+3);
      ctx.lineTo(mx+12, tY+10);
      ctx.lineTo(mx+1, techoP1-1);
      ctx.lineTo(mx-9, tY+11);
      ctx.closePath();
      ctx.fill();
    });
    // borde inferior del techo, dentado (no una recta perfecta)
    bordeQuebrado(camX-10, techoP1-3, W+20, 3, 4, 'rgba(8,10,9,0.99)');
  }

  // sangre corriendo por el canto
  ctx.fillStyle = 'rgba(92,12,15,0.42)';
  ctx.fillRect(camX-10, pisoY+3, W+20, 2);
  bgDeco.forEach(b => {
    if (b.x + b.w < camX - 30 || b.x > camX + W + 30) return;
    const s = Math.floor(b.x / 47) % 4;
    const bx = b.x + b.w*0.5;
    if (s === 0){
      ctx.fillStyle = 'rgba(92,12,15,0.4)';
      ctx.fillRect(bx, pisoY+3, 3, 10);
      ctx.beginPath(); ctx.ellipse(bx+1.5, pisoY+13, 2.6, 3.2, 0, 0, Math.PI*2); ctx.fill();
    }
    if (s === 2){
      ctx.strokeStyle = 'rgba(84,70,52,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bx-6, losaY); ctx.quadraticCurveTo(bx-2, losaY+7, bx+4, losaY+4);
      ctx.moveTo(bx+7, losaY); ctx.lineTo(bx+9, losaY+8);
      ctx.stroke();
    }
    if (s === 3){
      ctx.strokeStyle = 'rgba(12,14,12,0.92)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx, losaY);
      ctx.quadraticCurveTo(bx+4, losaY+10, bx-2, losaY+17);
      ctx.stroke();
    }
  });
}


function drawShadowFurniture(x, gy, kind){
  ctx.save();
  ctx.translate(x, gy);
  ctx.fillStyle = 'rgba(5,6,5,0.75)';
  if (kind === 0){
    ctx.rotate(-0.5);
    ctx.fillRect(-16,-3,32,4);
    ctx.fillRect(-16,-3,3,10);
    ctx.fillRect(13,-3,3,10);
  } else {
    ctx.beginPath(); ctx.ellipse(-6,-6,7,7,0,0,Math.PI*2); ctx.fill();
    ctx.fillRect(4,-14,3,11);
  }
  ctx.restore();
}

// El hospital (capítulo 2) sólo arranca DESPUÉS del jefe (oleada 25),
// no reemplaza a la ciudad — se usa en renderer.js, cars.js y
// scenery.js para elegir entre el arte de calle y el de hospital.
function enHospital(){ return typeof wave !== 'undefined' && wave >= 26; }

/* Altura del TECHO del primer piso del hospital: la cota donde arranca la
   pared y, por encima, el segundo piso. Va en una función y no como número
   suelto porque la usan dos sitios que no pueden separarse: el dibujado de
   la pared (aquí abajo) y el tope de las balas (weapons.js). Con un 210
   copiado en cada lado, bastaría mover la pared para que las balas se
   pararan en el aire o se colaran por el techo. */
const HOSP_TECHO_ALTO = 210;
function techoPrimerPiso(){ return groundY - HOSP_TECHO_ALTO; }
// detalle de la calzada en primer plano: parches de reparación, juntas de
// alquitrán y gravilla. Van en coordenadas de MUNDO para desplazarse con
// la cámara — es lo que hace que el asfalto de delante se lea como calle
// y no como una losa plana pegada debajo.
let roadPatches, roadSeams, roadGrit;
// degradado de penumbra bajo la calle, horneado una vez por tamaño
let _underRoadGrad = null, _underRoadKey = '';
let lightningTimer = 8, lightningAlpha = 0, lightningBolt = null;
// bajon de tension del hospital: reemplaza al rayo en el capitulo 2
let bajonLuz = 0;

  const EMPTY18 = '.'.repeat(18);

  // ---- cache de sprites: cada combo (forma+paleta) se pinta UNA vez a un canvas
  // oculto a resolución nativa (1px por celda) y de ahí se reusa con drawImage,
  // muchísimo más barato que volver a hacer cientos de fillRect por frame ----
  const spriteBitmapCache = new Map();

  function getSpriteBitmap(key, rowsProvider, palette){
    let bmp = spriteBitmapCache.get(key);
    if (bmp) return bmp;
    const rows = rowsProvider();
    const numRows = rows.length, numCols = rows[0].length;
    const off = document.createElement('canvas');
    off.width = numCols; off.height = numRows;
    const octx = off.getContext('2d');
    for (let r=0;r<numRows;r++){
      const row = rows[r];
      for (let c=0;c<numCols;c++){
        const ch = row[c];
        if (ch === '.') continue;
        const color = palette[ch];
        if (!color) continue;
        octx.fillStyle = color;
        octx.fillRect(c, r, 1, 1);
      }
    }
    bmp = { canvas: off, cols: numCols, rows: numRows };
    spriteBitmapCache.set(key, bmp);
    return bmp;
  }

  // ---- glow horneado a bitmap: mismo truco que ya usa pickups.js
  // (getGlow), pero compartido acá para que renderer.js y cars.js dejen
  // de pedirle un gradiente nuevo al motor de canvas en cada partícula
  // y en cada frame. Se hornea UNA vez a un radio de referencia fijo y
  // se estampa con drawImage al radio y alpha reales — escalar un bitmap
  // ya existente es prácticamente gratis comparado con reconstruir el
  // degradado 60 veces por segundo por cada foco de fuego, columna de
  // humo o brasa en pantalla. Esto era justo el tipo de costo que no
  // depende de qué está pasando en la partida: corría igual de caro
  // aunque no hubiera un solo zombie cerca. ----
  const GLOW_REF = 64;
  const glowBitmapCache = new Map();
  function getGlowBitmap(key, rgb){
    let bmp = glowBitmapCache.get(key);
    if (bmp) return bmp;
    const off = document.createElement('canvas');
    off.width = off.height = GLOW_REF*2;
    const octx = off.getContext('2d');
    const rg = octx.createRadialGradient(GLOW_REF, GLOW_REF, 0, GLOW_REF, GLOW_REF, GLOW_REF);
    rg.addColorStop(0, `rgba(${rgb},1)`);
    rg.addColorStop(1, `rgba(${rgb},0)`);
    octx.fillStyle = rg;
    octx.fillRect(0, 0, GLOW_REF*2, GLOW_REF*2);
    bmp = { canvas: off };
    glowBitmapCache.set(key, bmp);
    return bmp;
  }

  // key: color único del glow (para no volver a hornearlo). rgb: "r,g,b".
  // El resto (posición, radio, opacidad) puede variar libre por frame sin
  // volver a tocar el motor de gradientes.
  function drawGlow(key, rgb, x, y, r, alpha){
    if (alpha <= 0 || r <= 0) return;
    const bmp = getGlowBitmap(key, rgb);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(bmp.canvas, x-r, y-r, r*2, r*2);
    ctx.restore();
  }

  // dibuja centrado horizontalmente / anclado abajo, igual que drawSprite original
  function drawSpriteCached(key, rowsProvider, palette, px, flip){
    const bmp = getSpriteBitmap(key, rowsProvider, palette);
    const totalW = bmp.cols*px, totalH = bmp.rows*px;
    if (flip) {
      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(bmp.canvas, -totalW/2, -totalH, totalW, totalH);
      ctx.restore();
    } else {
      ctx.drawImage(bmp.canvas, -totalW/2, -totalH, totalW, totalH);
    }
  }

  // dibuja desde el pivote (0,0) hacia +x, centrado vertical, igual que drawGunSprite original
  function drawGunSpriteCached(key, rowsProvider, palette, px){
    const bmp = getSpriteBitmap(key, rowsProvider, palette);
    const totalW = bmp.cols*px, totalH = bmp.rows*px;
    ctx.drawImage(bmp.canvas, 0, -totalH/2, totalW, totalH);
  }

  function makeBuilding(x){
    const w = 40 + Math.random()*70;
    const h = 90 + Math.random()*220;
    const segs = 3 + Math.floor(Math.random()*4);
    const topProfile = [];
    for (let i=0;i<=segs;i++) topProfile.push(Math.random()*20);
    const windows = [];
    const wc = Math.max(1, Math.floor(w/15));
    const wr = Math.max(1, Math.floor(h/24));
    for (let r=0;r<wr;r++){
      for (let c=0;c<wc;c++){
        if (Math.random() < 0.55){
          const lit = Math.random() < 0.1;
          windows.push({ dx: 6+c*15, dy: 16+r*24, lit, flickerPhase: Math.random()*Math.PI*2, flickerSpeed: 1.5+Math.random()*3 });
        }
      }
    }
    return { x, w, h, topProfile, windows };
  }

function updateScenery(dt){
    smoke.forEach(s => {
      s.x += s.vx*dt;
      s.y -= s.speed*dt*0.15;
      if (s.y < -180) { s.y = groundY + 40; s.x = Math.random()*WORLD_WIDTH; }
      if (s.x < -100) s.x = WORLD_WIDTH+100;
      if (s.x > WORLD_WIDTH+100) s.x = -100;
    });

    // en modo bajo no se generan brasas: se apagó también su dibujado
    // (más abajo), así que ni vale la pena moverlas por la mitad de la
    // pantalla sin que nadie las vea
    if (window.PERF_NIVEL !== 'bajo'){
      fireSpots.forEach(f => {
        f.flicker += dt*4;
        f.emberTimer -= dt;
        if (f.emberTimer <= 0) {
          f.emberTimer = 0.12 + Math.random()*0.22;
          embers.push({
            x: f.x + (Math.random()-0.5)*26,
            y: groundY + GROUND_DEPTH_OFFSET - 4,
            vx: (Math.random()-0.5)*18,
            vy: -40 - Math.random()*40,
            life: 1.0 + Math.random()*0.8,
            maxLife: 1.8,
            size: 1.6 + Math.random()*1.8
          });
        }
      });
      embers.forEach(e => {
        e.x += e.vx*dt;
        e.y += e.vy*dt;
        e.vy -= 14*dt;
        e.vx *= 0.98;
        e.life -= dt;
      });
      compact(embers, e => e.life > 0);
    } else {
      // el flicker del foco de fuego sigue sumando (lo usa el brillo
      // que sí queda encendido en bajo), sólo se corta lo de las brasas
      fireSpots.forEach(f => { f.flicker += dt*4; });
    }

    birds.forEach(b => {
      b.x += b.speed*dt;
      b.wingPhase += dt*9;
      if (b.x > WORLD_WIDTH+60) { b.x = -60; b.y = 60+Math.random()*90; }
    });

    lightningTimer -= dt;
    if (lightningTimer <= 0) {
      if (enHospital()) {
        // adentro del hospital no hay cielo: en vez del rayo, se cae la
        // tensión y TODOS los fluorescentes parpadean juntos un
        // instante. Reusa el mismo temporizador, así que mantiene el
        // ritmo irregular que ya tenía la tormenta.
        bajonLuz = 0.85 + Math.random()*0.15;
        lightningTimer = 7 + Math.random()*13;
        lightningAlpha = 0;
        lightningBolt = null;
      } else {
        lightningAlpha = 0.55 + Math.random()*0.3;
        lightningTimer = 10 + Math.random()*18;
        lightningBolt = generateLightningBolt();
        playThunderSound();
      }
    }
    if (lightningAlpha > 0) lightningAlpha = Math.max(0, lightningAlpha - dt*2.4);
    if (bajonLuz > 0) bajonLuz = Math.max(0, bajonLuz - dt*1.6);
}

  function generateLightningBolt(){
    const startX = 60 + Math.random()*Math.max(1, W-120);
    const endY = H*0.3 + Math.random()*H*0.18;
    const points = [{x:startX, y:0}];
    let x = startX;
    const segs = 6 + Math.floor(Math.random()*4);
    for (let i=1;i<=segs;i++){
      const y = (endY/segs)*i;
      x += (Math.random()-0.5)*46;
      points.push({x, y});
    }
    let branch = null;
    if (Math.random() < 0.6 && points.length > 2){
      const bi = 1 + Math.floor(Math.random()*(points.length-2));
      let bx = points[bi].x, by = points[bi].y;
      branch = [{x:bx, y:by}];
      const bsegs = 2 + Math.floor(Math.random()*2);
      for (let i=1;i<=bsegs;i++){
        by += H*0.11;
        bx += (Math.random()-0.35)*38;
        branch.push({x:bx, y:by});
      }
    }
    return { points, branch };
  }

  const LEG_ROWS = 6;

  // dibuja un par de piernas con balanceo continuo (seno), evita el efecto "2 poses fijas"
  function drawLegPair(legKey, legRows, palette, px, flip, phase, moving, stanceOpen, stanceClosed, liftScale){
    // liftScale es opcional (por defecto 1 = comportamiento de siempre).
    // Las sombras del segundo piso lo bajan mucho: al ser siluetas
    // negras planas, el hueco que deja la pierna al levantarse se ve
    // clarísimo y parece que los pies se despegan del cuerpo. En un
    // zombi a color ese mismo hueco queda disimulado por el dibujo.
    const ls = liftScale === undefined ? 1 : liftScale;
    const liftAmp = moving ? px*1.5*ls : 0;
    const swingAmp = moving ? px*0.5 : 0;
    // postura: separadas al caminar, casi juntas en reposo. Los dos
    // parámetros son opcionales — si no se pasan, se comporta EXACTO
    // que antes (sideOffset fijo), que es lo que siguen usando los
    // zombis (siempre "moving", así que nunca tocan la rama de reposo).
    const abierto = stanceOpen !== undefined ? stanceOpen : px*3;
    const cerrado = stanceClosed !== undefined ? stanceClosed : abierto;
    const sideOffset = moving ? abierto : cerrado;
    const phaseA = phase;
    const phaseB = phase + Math.PI;
    const liftA = Math.max(0, Math.sin(phaseA)) * liftAmp;
    const liftB = Math.max(0, Math.sin(phaseB)) * liftAmp;
    const swingA = Math.sin(phaseA) * swingAmp;
    const swingB = Math.sin(phaseB) * swingAmp;

    ctx.save();
    ctx.translate(-sideOffset + swingA, -liftA);
    drawSpriteCached(legKey, () => legRows, palette, px, flip);
    ctx.restore();

    ctx.save();
    ctx.translate(sideOffset + swingB, -liftB);
    drawSpriteCached(legKey, () => legRows, palette, px, flip);
    ctx.restore();
  }


// =====================================================================
//  MOBILIARIO DE PARED DEL HOSPITAL (capítulo 2)
//  ---------------------------------------------------------------
//  Va en coordenadas de MUNDO y se coloca por POSICIÓN, no sorteando en
//  cada frame: así no parpadea, no hay que guardar ningún array y se
//  desplaza con la cámara como el resto del fondo. Mismo criterio que
//  ya usaban las luces de techo y los paneles rotos.
// =====================================================================

// azar estable: la misma x devuelve siempre el mismo número
function azarFijo(n){
  const v = Math.sin(n*127.1) * 43758.5453;
  return v - Math.floor(v);
}

// ---- televisor de sala de espera, colgado de la pared y reventado ----
function drawTvPared(x, y, fino){
  // brazo de soporte
  ctx.fillStyle = '#4a534d';
  ctx.fillRect(x-2, y-6, 4, 8);
  // carcasa
  ctx.fillStyle = '#4e5a55';                 // canto claro: sin esto el
  ctx.fillRect(x-20, y-25, 40, 26);         // aparato se lee como un hueco
  ctx.fillStyle = '#20262a';
  ctx.fillRect(x-19, y-24, 38, 24);
  ctx.fillStyle = '#39423f';
  ctx.fillRect(x-19, y-24, 38, 2);
  // pantalla apagada
  ctx.fillStyle = '#0e1316';
  ctx.fillRect(x-16, y-21, 32, 18);
  if (fino){
    // reflejo mortecino y grietas del cristal
    ctx.fillStyle = 'rgba(150,190,180,0.07)';
    ctx.fillRect(x-16, y-21, 32, 6);
    ctx.strokeStyle = 'rgba(190,215,205,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x-9, y-20); ctx.lineTo(x-3, y-12); ctx.lineTo(x+6, y-9);
    ctx.moveTo(x-3, y-12); ctx.lineTo(x+2, y-19);
    ctx.moveTo(x-3, y-12); ctx.lineTo(x-11, y-6);
    ctx.stroke();
    // esquina hundida
    ctx.fillStyle = '#05080a';
    ctx.beginPath();
    ctx.moveTo(x+16, y-9); ctx.lineTo(x+8, y-8); ctx.lineTo(x+14, y-3); ctx.lineTo(x+16, y-3);
    ctx.closePath(); ctx.fill();
  }
  // cable suelto colgando
  ctx.strokeStyle = '#12161a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x+13, y);
  ctx.quadraticCurveTo(x+17, y+9, x+12, y+16);
  ctx.stroke();
}

// ---- cuadro / lámina informativa enmarcada ----
function drawCuadroPared(x, y, variante, fino){
  const w = variante === 1 ? 22 : 28;
  const h = variante === 1 ? 26 : 20;
  const inc = variante === 2 ? 0.09 : 0;   // uno de cada tres, torcido
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(inc);
  ctx.fillStyle = '#2b322e';
  ctx.fillRect(-w/2, -h, w, h);
  ctx.fillStyle = variante === 1 ? '#b9c6bb' : '#cbd6c9';
  ctx.fillRect(-w/2+2, -h+2, w-4, h-4);
  if (fino){
    // "texto" y pictograma: barras finas, no se intenta tipografía
    ctx.fillStyle = 'rgba(30,50,42,0.55)';
    if (variante === 1){
      ctx.fillRect(-w/2+5, -h+6, w-14, 3);
      for (let i=0;i<4;i++) ctx.fillRect(-w/2+5, -h+12+i*4, w-10-(i%2)*5, 1.6);
    } else {
      ctx.fillRect(-w/2+4, -h+5, 7, 7);      // pictograma
      for (let i=0;i<3;i++) ctx.fillRect(-w/2+14, -h+5+i*4, w-20-(i%2)*4, 1.6);
      ctx.fillRect(-w/2+4, -h+15, w-9, 1.6);
    }
    // cristal roto y salpicadura
    if (variante === 2){
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-w/2+3, -h+4); ctx.lineTo(2, -h/2); ctx.lineTo(w/2-4, -3);
      ctx.stroke();
      ctx.fillStyle = 'rgba(90,12,12,0.42)';
      ctx.fillRect(-w/2+2, -6, 8, 4);
    }
  }
  ctx.restore();
}

// ---- tablón de anuncios / recomendaciones, con papeles clavados ----
function drawTablonPared(x, y, fino){
  const w = 44, h = 30;
  ctx.fillStyle = '#39322a';
  ctx.fillRect(x-w/2, y-h, w, h);
  ctx.fillStyle = '#5d5039';
  ctx.fillRect(x-w/2+2, y-h+2, w-4, h-4);
  if (!fino) return;
  // papeles: uno de ellos despegado y colgando de una esquina
  const hojas = [[-16,-25,12,9,0],[-1,-26,13,10,0],[13,-24,10,8,0],[-14,-13,11,8,0],[3,-14,14,9,0.10]];
  hojas.forEach((hj,i) => {
    ctx.save();
    ctx.translate(x+hj[0], y+hj[1]);
    ctx.rotate(hj[4]);
    ctx.fillStyle = i===2 ? '#c2c9b4' : '#d6dcc8';
    ctx.fillRect(0, 0, hj[2], hj[3]);
    ctx.fillStyle = 'rgba(40,55,45,0.45)';
    for (let l=0;l<3;l++) ctx.fillRect(2, 2+l*2.6, hj[2]-4-(l===2?4:0), 1.2);
    ctx.fillStyle = '#7a1a14';                 // chincheta
    ctx.fillRect(hj[2]/2-1, -1, 2, 2);
    ctx.restore();
  });
}

// ---- reloj de pared parado ----
function drawRelojPared(x, y, fino){
  ctx.fillStyle = '#20262a';
  ctx.beginPath(); ctx.arc(x, y-10, 10, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#c3ccc0';
  ctx.beginPath(); ctx.arc(x, y-10, 8, 0, Math.PI*2); ctx.fill();
  if (!fino) return;
  ctx.strokeStyle = '#2a302c';
  ctx.lineWidth = 1.4;
  ctx.beginPath();                       // agujas paradas
  ctx.moveTo(x, y-10); ctx.lineTo(x-4, y-14);
  ctx.moveTo(x, y-10); ctx.lineTo(x+3, y-4);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';  // grieta del cristal
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(x-7, y-15); ctx.lineTo(x+5, y-5); ctx.stroke();
}

// ---- caja roja de emergencia / extintor empotrado ----
function drawExtintorPared(x, y, fino){
  ctx.fillStyle = '#5e1512';
  ctx.fillRect(x-9, y-26, 18, 26);
  ctx.fillStyle = '#7d1d17';
  ctx.fillRect(x-7, y-24, 14, 22);
  if (!fino) return;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';   // cristal
  ctx.fillRect(x-7, y-24, 14, 10);
  ctx.fillStyle = '#c9d2c6';                  // cruz
  ctx.fillRect(x-1.5, y-19, 3, 9);
  ctx.fillRect(x-5, y-16, 10, 3);
  ctx.fillStyle = '#0d0e0c';                  // cristal roto: falta un trozo
  ctx.beginPath();
  ctx.moveTo(x+7, y-24); ctx.lineTo(x+1, y-22); ctx.lineTo(x+7, y-17);
  ctx.closePath(); ctx.fill();
}

// ---- fila de sillas de espera contra la pared ----
function drawSillasEspera(x, gy, plazas, fino){
  const paso = 17;
  const ancho = plazas*paso;
  const x0 = x - ancho/2;
  // sombra de contacto
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(x, gy+1, ancho/2+3, 3.5, 0, 0, Math.PI*2); ctx.fill();
  // travesaño y patas
  ctx.fillStyle = '#4d565a';
  ctx.fillRect(x0, gy-11, ancho, 3);
  ctx.fillRect(x0+2, gy-11, 3, 11);
  ctx.fillRect(x0+ancho-5, gy-11, 3, 11);
  for (let i=0;i<plazas;i++){
    const sx = x0 + i*paso;
    const roto = fino && ((i + Math.round(x)) % 4 === 0);   // alguna plaza arrancada
    if (roto){
      ctx.fillStyle = '#39424a';
      ctx.fillRect(sx+2, gy-13, paso-4, 2);                 // solo queda el anclaje
      continue;
    }
    ctx.fillStyle = '#2f5661';                              // asiento
    ctx.fillRect(sx+1, gy-15, paso-2, 5);
    ctx.fillStyle = '#3b6a76';
    ctx.fillRect(sx+1, gy-15, paso-2, 2);
    ctx.fillStyle = '#2a4d57';                              // respaldo
    ctx.fillRect(sx+2, gy-31, paso-4, 16);
    ctx.fillStyle = '#37616d';
    ctx.fillRect(sx+3, gy-30, paso-6, 4);
    if (fino && (i + Math.round(x/paso)) % 3 === 0){        // desgarro en la tela
      ctx.fillStyle = '#16262c';
      ctx.fillRect(sx+5, gy-24, 4, 6);
    }
  }
  if (fino){
    ctx.fillStyle = 'rgba(90,12,12,0.30)';                  // sangre seca bajo las sillas
    ctx.beginPath(); ctx.ellipse(x-ancho/4, gy, 9, 3, 0, 0, Math.PI*2); ctx.fill();
  }
}

  // ---- boca de tierra reventada por la que sale el rastrero ----
  // SIEMPRE pegada al suelo (y≈0), nunca a media altura: el que sube es el
  // zombie, no el agujero. Se dibuja DESPUÉS del sprite y fuera del recorte,
  // así tapa la línea por donde el cuerpo atraviesa el suelo.
  //   p = progreso de la salida, 0 (aún enterrado) a 1 (ya fuera).
  function drawEmergeMound(z, px, p){
    const abre = Math.min(1, p*3.2);
    // el perro es mucho más largo que el Rastrero: si el montículo mide
    // lo mismo, parece que sale de un agujero que no le cabe
    const anchoBase = z.type === 'perro' ? 26 : 15;
    const ancho = anchoBase + 9*abre;
    ctx.save();
    ctx.fillStyle = 'rgba(6,5,3,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 1, ancho, 4.5*abre, 0, 0, Math.PI*2);
    ctx.fill();
    const jag = [3,-1,4,0,3,-1,4,1,3];
    ctx.fillStyle = '#20180e';
    ctx.beginPath();
    ctx.moveTo(-ancho-3, 6);
    for (let i=0;i<jag.length;i++){
      const x = -ancho-3 + (ancho*2+6)*(i/(jag.length-1));
      ctx.lineTo(x, 2 - jag[i]*abre);
    }
    ctx.lineTo(ancho+3, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#342615';
    const agita = 1 - p;
    for (let i=0;i<5;i++){
      const dx = -ancho + i*(ancho*2/4);
      const dy = 1 - jag[i]*abre - Math.abs(Math.sin(z.bob*3 + i*1.7))*3.5*agita;
      ctx.fillRect(dx, dy, 3, 3);
    }
    ctx.restore();
  }

  /* Brazo del Bomers, uno por llamada.
     El de ATRÁS se dibuja ANTES del tronco (queda tapado por la barriga) y
     en penumbra; el de DELANTE, después y a color pleno. Esa diferencia de
     capa y de tono es lo que hace que el cuerpo se lea de perfil en vez de
     como una figura plana de frente.

     El recorrido del balanceo es menor que lo que el brazo sobresale del
     tronco: el tronco llega a 9*px, el hombro va a 7.4 y oscila 1, así que
     el brazo nunca se despega del cuerpo. */
  function drawBomersArm(px, palette, flip, fase, corriendo, delante){
    const amp = corriendo ? px*1.0 : px*0.25;
    const sep = px*7.4;
    const altoBrazo = BOMERS_ARM.length*px;
    const yHombro = -LEG_ROWS*px - px*9.5;
    // hacia dónde mira: con el sprite volteado, el frente cambia de lado
    const frente = flip ? -1 : 1;
    const f = delante ? Math.sin(fase) : Math.sin(fase + Math.PI);
    // El brazo que va POR ENCIMA es el del lado de atrás (el más cercano a
    // la cámara en una vista de perfil); el que queda hacia el frente pasa
    // por DETRÁS del tronco. Al revés se leía mal: el de delante parecía
    // pegado sobre la barriga.
    const lado = delante ? -frente : frente;

    ctx.save();
    ctx.translate(lado*sep + f*amp, yHombro + altoBrazo + Math.abs(f)*px*0.35);
    drawSpriteCached(delante ? 'bomarm' : 'bomarm_atras', () => BOMERS_ARM,
                     delante ? palette : BOMERS_PALETTE_ATRAS, px, flip);
    ctx.restore();
  }

  /* =====================================================================
     PERRO — cuadrúpedo, no entra en el ensamblaje humanoide
     ---------------------------------------------------------------------
     El cuerpo es una sola rejilla de perfil y las patas van en dos pares
     (delantero y trasero) que PIVOTAN DESDE EL HOMBRO: cada fila de la
     pata se desplaza en proporción a su profundidad, así la pata gira en
     vez de deslizarse de lado y nunca se despega del cuerpo. El par del
     lado lejano se dibuja antes y en penumbra, que es lo que le da
     volumen sin necesidad de un segundo sprite.
     ===================================================================== */
  const PERRO_FILAS = 22;   // 12 de cuerpo apoyado + 10 de pata

  function drawPataPerro(clave, filas, palette, px, ox, oy, ang){
    // no se puede usar drawSpriteCached: cada fila lleva su propio
    // desplazamiento, y el bitmap horneado es una imagen rígida
    const bmp = getSpriteBitmap(clave, () => filas, palette);
    const cols = bmp.cols;
    for (let r=0;r<bmp.rows;r++){
      const dx = Math.round(ang*(r+1)*0.3);
      ctx.drawImage(bmp.canvas, 0, r, cols, 1,
                    ox + dx*px, oy + r*px, cols*px, px);
    }
  }

  function drawPerroCuerpo(z, palette, paletteAtras, px, flip, suf){
    const sf = suf || '';
    const anchoCuerpo = PERRO_BODY[0].length;   // 33 celdas
    const ox = -Math.round(anchoCuerpo/2)*px;
    const oy = -PERRO_FILAS*px;
    // fase de zancada: z.bob ya lo mueve la IA, aquí sólo se reparte
    const T = z.bob;
    const A = 3.2;
    const yTras = oy + 11*px, yDel = oy + 12*px;

    ctx.save();
    if (flip) ctx.scale(-1, 1);
    // par lejano primero, en penumbra
    drawPataPerro('perroPataT_atras'+sf, PERRO_LEG_R, paletteAtras, px, ox + 3*px,  yTras, Math.sin(T + Math.PI*0.15)*A);
    drawPataPerro('perroPataD_atras'+sf, PERRO_LEG_F, paletteAtras, px, ox + 16*px, yDel,  Math.sin(T + Math.PI*0.9)*A);
    // cuerpo
    const bmp = getSpriteBitmap('perroCuerpo'+sf, () => PERRO_BODY, palette);
    ctx.drawImage(bmp.canvas, ox, oy, bmp.cols*px, bmp.rows*px);
    // par cercano encima, a color pleno
    drawPataPerro('perroPataT'+sf, PERRO_LEG_R, palette, px, ox + 7*px,  yTras, Math.sin(T)*A);
    drawPataPerro('perroPataD'+sf, PERRO_LEG_F, palette, px, ox + 19*px, yDel,  Math.sin(T + Math.PI*1.45)*A);
    ctx.restore();
  }

  /* Brazo del Pastor. Igual criterio que el del Bomers: el del lado
     lejano va antes del torso y en penumbra. Cuando está llamando los
     dibuja LEVANTADOS en V (filas invertidas + inclinación hacia fuera),
     que es la única pose que hay que leer a distancia: brazos arriba =
     están a punto de salir perros. */
  function drawPastorArm(z, px, palette, flip, delante, llamando){
    const N = PASTOR_ARM.length;
    const frente = flip ? -1 : 1;
    const lado = delante ? frente : -frente;
    const sep = px*7.5;
    const pal = delante ? palette : PASTOR_PALETTE_ATRAS;
    const clave = delante ? 'pastorBrazo' : 'pastorBrazo_atras';
    const yHombro = -PASTOR_LEG_ROWS*px - px*11;

    ctx.save();
    ctx.translate(lado*sep, yHombro);
    if (llamando){
      const bmp = getSpriteBitmap(clave, () => PASTOR_ARM, pal);
      const cols = bmp.cols;
      for (let r=0;r<N;r++){
        const dx = Math.round((N-r)*0.26) * lado;
        ctx.drawImage(bmp.canvas, 0, N-1-r, cols, 1,
                      -cols*px/2 + dx*px, -(N-r)*px, cols*px, px);
      }
    } else {
      const balanceo = Math.sin(z.bob + (delante ? 0 : Math.PI)) * px*0.35;
      ctx.translate(0, N*px + balanceo);
      drawSpriteCached(clave, () => PASTOR_ARM, pal, px, flip);
    }
    ctx.restore();
  }

  /* Alas de la Arpía. Se dibujan igual que en el mockup aprobado: la
     MISMA rejilla para las dos, pivotando sobre el hombro
     (ARPIA_WING_ROOT cae justo encima de él), la derecha espejada ANTES
     de rotar — así las dos baten con el mismo ángulo y salen simétricas
     sin tener que invertirle el signo a nada. Las dos van DETRÁS del
     cuerpo, como en el mockup. */
  function arpiaAleteo(z){
    // mismas curvas que el mockup, pasadas de segundos a z.bob (que
    // avanza a 6 rad/s): en reposo un batido amplio y lento; mientras
    // grita, uno corto y nervioso que no llega a cerrar del todo
    if (z.gritoT > 0) return -0.05 + 0.24*Math.abs(Math.sin(z.bob*(7/6)));
    return -0.10 + 0.30*Math.sin(z.bob*0.5);
  }

  function drawArpiaWing(z, px, palette, lado){
    const bmp = getSpriteBitmap('arpiaAla', () => ARPIA_WING, palette);
    ctx.save();
    ctx.translate(lado*ARPIA_SH_DX*px, -(ARPIA_LEG_ROWS + ARPIA_SH_UP)*px);
    if (lado > 0) ctx.scale(-1, 1);
    ctx.rotate(arpiaAleteo(z));
    ctx.drawImage(bmp.canvas, -ARPIA_WING_ROOT[0]*px, -ARPIA_WING_ROOT[1]*px,
                  bmp.cols*px, bmp.rows*px);
    ctx.restore();
  }

  function drawZombie(z, paletteOverride, liftScale){
    if (z.dead) return;
    const px = z.px;
    const t = z.dying ? (1 - z.dyingT/0.25) : 0;
    ctx.save();
    ctx.translate(z.x, groundY + GROUND_DEPTH_OFFSET);
    if (z.dying) {
      ctx.globalAlpha = 1 - t;
      ctx.rotate(t * Math.PI/2 * ((z.facingDir||1) < 0 ? 1 : -1));
    }
    let bobY = Math.sin(z.bob) * 1.8;
    const stagger = z.staggerT > 0 ? -3 : 0;
    if (z.staggerT > 0) z.staggerT -= 0.016;
    ctx.translate(0, bobY + stagger);

    if (z.legsGone && !z.dying) {
      const dir = (z.facingDir||1) < 0 ? -1 : 1;
      ctx.translate(0, 15);
      ctx.rotate(dir * 0.4);
    }

    // el Bomers cambia de paleta al encender la mecha: sólo le arden los
    // cartuchos y las mechas, el resto del sprite es el mismo
    const palette = paletteOverride
      || ((z.type === 'bomers' && z.mecha > 0) ? BOMERS_PALETTE_CEBA : zombiePalette(z.type, z.variante));
    const flip = (z.facingDir||1) < 0;
    const headVariant = ((z.type === 'runner' || z.type === 'riot') && !z.helmetBroken) ? 'helmet' : (z.headDamaged ? 'dmg' : 'ok');
    // sufijo cuando hay paleta propia (las sombras del segundo piso): sin
    // esto, drawSpriteCached cachea por CLAVE nomás y la primera versión
    // en dibujarse (normal o sombra) le "pisaba" el bitmap horneado a la
    // otra, porque comparten exactamente la misma clave base.
    const sufijoPaleta = paletteOverride ? '_sombra' : '';
    const varSuf = z.type === 'paciente' ? '_v'+(z.variante||0)
                 : (z.type === 'bomers' && z.mecha > 0) ? '_ceba' : '';
    const htKey = `zht_${z.type}_${headVariant}_${z.bodyStage}${varSuf}${sufijoPaleta}`;

    // ---- rastrero saliendo de la tierra ----
    // Nace ENTERRADO (desplazado hacia abajo su altura entera) y sube hasta su
    // sitio. El recorte se queda fijo en la LÍNEA DEL SUELO, así lo que aún
    // está bajo tierra no se dibuja: asoma primero la cabeza, luego el torso y
    // al final las piernas. Temblor lateral e inclinación que se endereza,
    // para que se lea como que trepa a pulso.
    let emergeP = 1;
    if (z.emerging) {
      // cada bicho sale a su ritmo: el perro asoma más rápido que el
      // Rastrero, así que hay que medir contra SU duración, no la del otro
      const durSalida = z.type === 'perro' ? PERRO_EMERGE_DUR : CRAWLER_EMERGE_DUR;
      const bruto = 1 - Math.max(0, z.emergeT) / durSalida;
      emergeP = Math.min(1, Math.max(0, bruto));
      const suave = emergeP*emergeP*(3 - 2*emergeP);
      const enterrado = 26*px*(1 - suave);
      const forcejeo = 1 - emergeP;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-140, -420, 280, 420 + 3);
      ctx.clip();
      ctx.translate(Math.sin(z.bob*7)*1.6*forcejeo, enterrado);
      ctx.rotate((z.facingDir||1) * 0.22 * forcejeo);
    }

    // ---- PERRO: cuadrúpedo, sale por su propia rama y no toca nada del
    // ensamblaje humanoide (ni piernas por pares, ni muñones, ni escudo)
    if (z.type === 'perro') {
      drawPerroCuerpo(z, palette,
                      paletteOverride ? palette : PERRO_PALETTE_ATRAS,
                      px, flip, sufijoPaleta);
      if (z.emerging) {
        ctx.restore();
        drawEmergeMound(z, px, emergeP);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }

    // ---- SPRITES DE PIEZA ÚNICA: el zombi de la calle y las tres
    // mujeres. Traen sus propias piernas dentro del sprite, así que no
    // pasan por el ensamblaje de torso + drawLegPair. Caminan con 6
    // fotogramas y, según lo cerca que esté el jugador, amagan con los
    // brazos tendidos o los mueven de verdad para golpear.
    const ficha = (typeof spriteFichaDe === 'function') ? spriteFichaDe(z) : null;
    if (ficha) {
      const modo = spriteModo(z), f = spriteFrame(z, ficha, modo);
      drawSpriteCached(`zp_${ficha.id}_${modo}_${f}${sufijoPaleta}`,
                       () => spriteMontar(ficha, modo, f), palette, px, flip);
      if (z.emerging) { ctx.restore(); drawEmergeMound(z, px, emergeP); }
      ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }

    const bomCorre = z.type === 'bomers' && !!z.alerta && z.mecha <= 0;
    // brazo de atrás ANTES del tronco, para que la barriga lo tape
    if (z.type === 'bomers') drawBomersArm(px, palette, flip, z.bob, bomCorre, false);

    const llamando = z.type === 'pastor' && z.canal > 0;
    if (z.type === 'pastor') drawPastorArm(z, px, palette, flip, false, llamando);

    // las DOS alas de la Arpía van antes del cuerpo, igual que el mockup:
    // el torso y el pelo las tapan por delante y el ala asoma a los lados
    if (z.type === 'arpia') {
      drawArpiaWing(z, px, palette, -1);
      drawArpiaWing(z, px, palette,  1);
    }

    ctx.save();
    // el Pastor apoya el torso más arriba (piernas de 10 filas en vez de
    // 6) y la Arpía más arriba todavía: ARPIA_LEG_ROWS es directamente su
    // "altura de vuelo" — no tiene piernas, es aire bajo el cuerpo
    ctx.translate(0, -(z.type === 'pastor' ? PASTOR_LEG_ROWS
                      : z.type === 'arpia'  ? ARPIA_LEG_ROWS
                      : LEG_ROWS)*px);
    drawSpriteCached(htKey, () => buildZombieGrid(z), palette, px, flip);
    ctx.restore();

    // y el de delante DESPUÉS, por encima
    if (z.type === 'bomers') drawBomersArm(px, palette, flip, z.bob, bomCorre, true);
    if (z.type === 'pastor') drawPastorArm(z, px, palette, flip, true, llamando);

    if (z.type === 'arpia') {
      // vuela: no hay piernas que dibujar, el hueco bajo el cuerpo es aire
    } else if (z.legsGone) {
      drawSpriteCached(`zstump_${z.type}${sufijoPaleta}`, () => ZOMBIE_STUMPS, palette, px, flip);
    } else {
      const legRows = z.type === 'paciente' ? PAC_LEG
                    : z.type === 'crawler'  ? CRAWLER_LEG
                    : z.type === 'bomers'   ? BOMERS_LEG
                    : z.type === 'pastor'   ? PASTOR_LEG
                    : ZOMBIE_LEG;
      // el Pastor separa más las piernas (su pie mide 5 celdas) y casi no
      // las levanta: arrastra los pies, no camina
      const abre = z.type === 'pastor' ? px*3.6 : undefined;
      const lift = z.type === 'pastor' ? 0.45 : liftScale;
      drawLegPair(`zleg_${z.type}${varSuf}${sufijoPaleta}`, legRows, palette, px, flip, z.bob, true, abre, abre, lift);
    }

    if (z.type === 'riot' && z.shieldUp) {
      // anclado al SUELO (sin translate vertical): así cubre pies y torso
      // y deja el casco expuesto, que es justo la lectura que queremos —
      // "dispárale al escudo o a la cabeza, no hay atajo por los pies"
      // Se adelanta en la dirección de z.facingDir para que se lea como
      // sostenido con los brazos extendidos, no pegado al cuerpo.
      ctx.save();
      ctx.translate((z.facingDir||1) * px*3, 0);
      drawSpriteCached('shield', () => SHIELD_GRID, SHIELD_PALETTE, px*0.85, false);
      ctx.restore();
    }

    // Pastor: la glándula late siempre, y se enciende de golpe mientras
    // llama. Es la señal que hay que leer desde el otro lado del mapa.
    if (z.type === 'pastor' && !paletteOverride){
      const alto = z.h;
      const yGland = -alto*0.47;
      const late = 0.5 + 0.5*Math.sin(z.bob*2.2);
      if (z.canal > 0){
        const p = 1 - Math.max(0, z.canal)/PASTOR_CANAL;
        drawGlow('pastorGland', '200,240,110', 0, yGland, 26 + 46*p, 0.35 + 0.45*p);
        drawGlow('pastorGland', '200,240,110', 0, -alto*0.78, 14 + 16*p, 0.25 + 0.35*p);
      } else {
        drawGlow('pastorGland', '200,240,110', 0, yGland, 20 + 6*late, 0.18 + 0.12*late);
      }
    }

    // Bomers cebado: el fogonazo va por encima del sprite, no horneado en
    // él, para que pueda crecer durante los 0,7 s de mecha
    if (z.type === 'bomers' && z.mecha > 0){
      const p = 1 - Math.max(0, z.mecha)/BOMERS_MECHA;
      drawGlow('bomersMecha', '255,150,60', 0, -z.h*0.42, 18 + 26*p, 0.26 + 0.44*p);
    }

    if (z.emerging) {
      ctx.restore();               // cierra el recorte, el desplazamiento y el giro
      drawEmergeMound(z, px, emergeP);
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ============================================================
     LA ARPÍA — lectura del bufo sobre la horda
     ------------------------------------------------------------
     Un zombie bufado (z.buffed, ver enemies.js) tiene que leerse
     inconfundible de un vistazo: silueta roja pulsante detrás
     (drawArpiaBuffOutline, ANTES del sprite normal), más un aura y el
     símbolo de alas rojas flotando encima (drawArpiaBuffOverlay,
     DESPUÉS). El bloqueo de arma tiene su propio icono sobre la cabeza
     del jugador (drawArpiaLockIcon).
     ============================================================ */
  const _buffOutlinePaletteCache = new Map();
  // misma técnica que zombieShadowPalette: TODAS las claves al mismo
  // color, para conservar la silueta exacta (casco, brazos, piernas en
  // su pose real) sin ningún detalle interno
  function zombieBuffOutlinePalette(basePalette){
    let cached = _buffOutlinePaletteCache.get(basePalette);
    if (cached) return cached;
    const out = {};
    for (const k in basePalette) out[k] = '#ff2020';
    _buffOutlinePaletteCache.set(basePalette, out);
    return out;
  }

  // silueta roja detrás del sprite normal: 4 pasadas desplazadas 1-2px.
  // drawZombie() muta z.staggerT como efecto secundario (la animación de
  // tembleque al recibir un golpe) — sin guardar y restaurar ese valor
  // alrededor de las 4 pasadas extra, un zombie bufado terminaría el
  // tembleque 5x más rápido que el resto sólo por estar marcado.
  function drawArpiaBuffOutline(z){
    const base = (typeof zombiePalette === 'function') ? zombiePalette(z.type, z.variante) : null;
    if (!base) return;
    const outPal = zombieBuffOutlinePalette(base);
    const t = performance.now()*0.001;
    const pulse = 0.42 + 0.24*Math.sin(t*5 + z.x*0.01);
    const savedStagger = z.staggerT;
    [[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]].forEach(([ox,oy]) => {
      z.staggerT = savedStagger;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.translate(ox, oy);
      drawZombie(z, outPal);
      ctx.restore();
    });
    z.staggerT = savedStagger;
  }

  // aura roja + símbolo de alas bobando encima de la cabeza
  function drawArpiaBuffOverlay(z){
    const t = performance.now()*0.001;
    const topY = groundY + GROUND_DEPTH_OFFSET - (z.h || 83);
    drawGlow('arpiaBuffAura', '255,40,40', z.x, topY + (z.h||83)*0.32,
              26 + 3*Math.sin(t*3), 0.20 + 0.09*Math.sin(t*3));
    const bob = Math.sin(t*2.2 + z.x*0.05)*3;
    ctx.save();
    ctx.translate(z.x, topY - 9 + bob);
    // la marca es la del mockup (33x15), del mismo grano fino que la Arpía:
    // se estampa a media escala de píxel, igual que su sprite
    drawSpriteCached('arpiaBuffMark', () => ARPIA_MARK, ARPIA_MARK_PALETTE, 1.6, false);
    ctx.restore();
  }

  // rejilla y paleta reales de cada arma (weapons.js). Una sola fuente para
  // el arma en la mano del soldado y para el icono que pide La Arpía: si
  // mañana entra otra arma, se añade acá y los dos sitios la ven.
  function gunArt(w){
    if (w === 'shotgun') return { rows: SHOTGUN_GRID, pal: SHOTGUN_PALETTE };
    if (w === 'smg') return { rows: SMG_GRID, pal: SMG_PALETTE };
    if (w === 'rifle' && typeof RIFLE_GRID !== 'undefined') return { rows: RIFLE_GRID, pal: RIFLE_PALETTE };
    return { rows: GUN_GRID, pal: GUN_PALETTE };
  }
  function arpiaLockIconArt(w){ return gunArt(w); }

  function drawArpiaLockIcon(){
    if (typeof arpiaLockedWeapon === 'undefined' || !arpiaLockedWeapon || !arpiaTargetWeapon) return;
    const t = performance.now()*0.001;
    const bobY = Math.sin(t*4)*3;
    const x = player.x, y = groundY + GROUND_DEPTH_OFFSET - (player.h||60) - 50 + bobY;
    const pulse = 0.5 + 0.5*Math.sin(t*5);
    // anillo bien visible: tiene que leerse de un vistazo en pleno combate,
    // incluso contra fondos oscuros (techo del hospital, cielo nocturno)
    drawGlow('arpiaLockRing', '255,40,40', x, y, 26 + 5*pulse, 0.5 + 0.3*pulse);
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#ff2020';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, 15 + 2*pulse, 0, Math.PI*2);
    ctx.stroke();
    ctx.restore();
    const art = arpiaLockIconArt(arpiaTargetWeapon);
    // el rifle tiene rejilla del doble de densidad: a 4.2 saldría un icono
    // gigante que taparía media pantalla, así que va a la mitad de escala
    const iconPx = arpiaTargetWeapon === 'rifle' ? 2.1 : 4.2;
    ctx.save();
    ctx.translate(x, y + 6);
    drawSpriteCached('arpiaLockIcon_'+arpiaTargetWeapon, () => art.rows, art.pal, iconPx, false);
    ctx.restore();
  }

  // ---- protagonista: mismo ensamblaje de 6 piezas que replica menu.js
  // (ver drawCat() ahí) — brazo trasero en penumbra, piernas, torso, cuello
  // puente, cabeza con su PROPIA escala de bloque (CAT_HEAD_PX, más fina
  // que CAT_PX) y la cadena hombro->manga->arma->mano. Nunca se debe volver
  // a colapsar cabeza+torso en un solo drawSpriteCached: la cabeza está
  // diseñada a 1.8px/celda, el cuerpo a 2.4px/celda, y forzar la misma
  // escala en ambos es lo que deforma al personaje.
  function drawPlayer(){
    ctx.save();
    ctx.translate(player.x, groundY + GROUND_DEPTH_OFFSET);
    if (player.invulnerable) {
      ctx.globalAlpha = 0.55 + 0.35*Math.sin(performance.now()*0.03);
    }
    const moving = Math.abs(player.vx) > 5;
    const bobY = Math.sin(player.bob) * (moving ? 2.2 : 0.4);
    ctx.translate(0, bobY);
    const angle = Math.atan2(aimDY, aimDX);
    const flip = facing < 0;

    const legsH  = CAT_LEG.length*CAT_PX;
    const torsoH = CAT_TORSO.length*CAT_PX;
    const stage  = (typeof playerDamageStage === 'function') ? playerDamageStage() : 0;

    // ---- skins de una sola pieza (p.ej. SUS) ----
    // Se dibujan tal cual fueron diseñadas, sin trocearlas ni reescalar
    // cada parte por separado: eso deformaría el sprite. Sólo el cuerpo
    // viene de la skin; la cadena del arma la sigue poniendo el juego
    // más abajo, porque tiene que rotar con la puntería.
    if (typeof SKINS !== 'undefined' && SKINS.esEntera()){
      const sk = SKINS.datos();
      const px = (typeof sk.px === 'function') ? sk.px() : (sk.px || 2.2);
      // el balanceo del tronco tiene que arrastrar también al arma: si el
      // cuerpo se mueve y el arma no, la mano se despega del cuerpo
      let troncoX = 0, troncoY = 0;

      if (sk.partes){
        // Piernas animadas: el sprite viene de una pieza, pero se corta
        // en cuerpo + dos piernas (skins.js) para poder balancearlas.
        // Sin esto la skin se desliza por el suelo sin mover las piernas.
        const p = sk.partes;
        const liftAmp  = moving ? px*1.4 : 0;
        const swingAmp = moving ? px*0.5 : 0;
        const fA = player.bob, fB = player.bob + Math.PI;
        // parada usa las piernas juntas; caminando, la postura abierta
        // de combate (que es la que se ve bien en movimiento)
        const pA = (!moving && p.piernaAQuieta) ? p.piernaAQuieta : p.piernaA;
        const pB = (!moving && p.piernaBQuieta) ? p.piernaBQuieta : p.piernaB;
        const sufijo = moving ? '' : '_q';
        const dibujarPierna = (clave, filas, fase) => {
          ctx.save();
          ctx.translate(Math.sin(fase)*swingAmp, -Math.max(0, Math.sin(fase))*liftAmp);
          drawSpriteCached(clave, () => filas, sk.palette, px, flip);
          ctx.restore();
        };
        dibujarPierna(`skin_${sk.id}_pA${sufijo}`, pA, fA);
        dibujarPierna(`skin_${sk.id}_pB${sufijo}`, pB, fB);

        // Balanceo del tronco. Sin esto el cuerpo va rígido sobre unas
        // piernas que sí se mueven, y el conjunto se ve pegado al piso.
        //  · el hundido va al DOBLE de frecuencia que el paso, porque el
        //    torso baja una vez por cada pisada (dos por zancada)
        //  · el vaivén lateral va a la frecuencia del paso y en contra
        //    de la pierna que avanza, que es lo que hace el cuerpo real
        //  · quieta no queda congelada: respira apenas
        troncoY = moving
          ? Math.abs(Math.sin(player.bob)) * px*0.55 - px*0.25
          : Math.sin(performance.now()*0.0022) * px*0.18;
        troncoX = moving ? -Math.sin(player.bob) * px*0.30 : 0;
        // Parpadeo: cada ~4 s cierra el ojo una fracción de segundo. Son
        // dos sprites horneados distintos y se alterna entre ellos, así
        // no cuesta nada por fotograma. El desfase por posición evita que
        // parpadee siempre en el mismo instante exacto de la partida.
        const tp = performance.now();
        const parpadea = (tp % 4200) < 110;
        const claveCuerpo = parpadea ? `skin_${sk.id}_cuerpo_blink` : `skin_${sk.id}_cuerpo`;
        const filasCuerpo = (parpadea && p.cuerpoParpadeo) ? p.cuerpoParpadeo : p.cuerpo;
        ctx.save();
        ctx.translate(troncoX, -p.piernaFilas*px + troncoY);
        drawSpriteCached(claveCuerpo, () => filasCuerpo, sk.palette, px, flip);
        ctx.restore();
      } else {
        drawSpriteCached(`skin_${sk.id}`, () => sk.rows, sk.palette, px, flip);
      }

      // el arma va a la mano de ESTA skin, no a la de Cabo — misma
      // función que usa gunOrigin() para el nacimiento real de la bala
      const pivot = skinHandPivot();
      drawPlayerGunChain(angle, flip, pivot.x, pivot.y, !!sk.brazoLargo);
      ctx.restore();
      return;
    }

    // 1 · brazo de apoyo en penumbra, por detrás del cuerpo
    // mismo fix que drawPlayerGunChain: espejo + ángulo reflejado en vez
    // de rotar por el ángulo crudo, que invertía este brazo también
    // verticalmente al apuntar a la izquierda
    ctx.save();
    ctx.translate(facing*3, -GUN_Y_OFFSET + 4);
    if (flip) { ctx.scale(-1, 1); ctx.rotate(Math.PI - angle); }
    else { ctx.rotate(angle); }
    ctx.translate(-4, 7);
    drawGunSpriteCached('cat_arm_back_dim', () => CAT_ARM_BACK, CAT_PALETTE_DIM, CAT_PX);
    ctx.translate(22, 0);
    drawGunSpriteCached('cat_paw_dim', () => CAT_PAW, CAT_PALETTE_DIM, CAT_PX);
    ctx.restore();

    // 2 · piernas
    drawLegPair('cat_leg', CAT_LEG, CAT_PALETTE, CAT_PX, flip, player.bob, moving, CAT_PX*3.3, CAT_PX*1.5);

    // 3 · torso (con etapa de daño si corresponde)
    ctx.save();
    ctx.translate(0, -legsH + 2);
    const torsoRows = (typeof playerTorsoRows === 'function') ? playerTorsoRows(stage) : CAT_TORSO;
    drawSpriteCached(`cat_torso_${stage}`, () => torsoRows, CAT_PALETTE, CAT_PX, flip);
    ctx.restore();

    // 4 · cuello: pieza puente entre el chaleco y la cabeza
    ctx.save();
    ctx.translate(flip ? -2 : 2, -(legsH + torsoH - 5));
    drawSpriteCached('cat_neck', () => CAT_NECK, CAT_PALETTE, CAT_PX, flip);
    ctx.restore();

    // 5 · cabeza: escala de bloque propia, más fina (con etapa de daño)
    ctx.save();
    ctx.translate(flip ? -3 : 3, -(legsH + torsoH - 5) - CAT_NECK.length*CAT_PX + 3);
    const headRows = (typeof playerHeadRows === 'function') ? playerHeadRows(stage) : CAT_HEAD;
    drawSpriteCached(`cat_head_${stage}`, () => headRows, CAT_PALETTE, CAT_HEAD_PX, flip);
    ctx.restore();

    // 6 · cadena del arma: hombro -> manga -> arma -> mano en la culata
    drawPlayerGunChain(angle, flip);

    ctx.restore();
  }

  // Punto de apoyo del arma en el hombro/mano del operador ACTIVO, en
  // coordenadas locales al personaje (antes de rotar por la puntería).
  // Lo usan dos sitios que antes podían desincronizarse: el DIBUJO del
  // arma acá abajo, y el nacimiento real de la bala en gunOrigin()
  // (player.js). Que los dos llamen a esta misma función es lo que
  // garantiza que la bala salga de donde se ve el caño, para cualquier
  // skin — antes gunOrigin() tenía las cifras de Cabo escritas fijas,
  // así que con Sus el disparo nacía cerca de la cadera en vez de la
  // mano, aunque el arma se VIERA bien puesta.
  function skinHandPivot(){
    if (typeof SKINS !== 'undefined' && SKINS.esEntera()){
      const sk = SKINS.datos();
      const px = (typeof sk.px === 'function') ? sk.px() : (sk.px || 2.2);
      const moving = Math.abs(player.vx) > 5;
      let troncoX = 0, troncoY = 0;
      if (sk.partes){
        troncoY = moving
          ? Math.abs(Math.sin(player.bob)) * px*0.55 - px*0.25
          : Math.sin(performance.now()*0.0022) * px*0.18;
        troncoX = moving ? -Math.sin(player.bob) * px*0.30 : 0;
      }
      return {
        x: ((typeof sk.manoX === 'function') ? facing*sk.manoX() : facing*3) + troncoX,
        y: ((typeof sk.manoY === 'function') ? -sk.manoY() : -GUN_Y_OFFSET + 4) + troncoY
      };
    }
    return { x: facing*3, y: -GUN_Y_OFFSET + 4 };
  }

  // La cadena del arma es idéntica para todas las skins: tiene que rotar
  // con la puntería, así que ninguna skin la trae dibujada dentro de su
  // propio sprite. Vive aparte para que Cabo y Sus usen exactamente la
  // misma y no se dupliquen posiciones a mano en dos sitios.
  // gx/gy son opcionales: cada skin puede pasar el pivote de SU mano,
  // porque el hombro de Cabo y el de Sus no están a la misma altura.
  // dosManos es opcional y por defecto false: sólo Cabo lo pide.
  function drawPlayerGunChain(angle, flip, gx, gy, dosManos){
    ctx.save();
    ctx.translate(gx === undefined ? facing*3 : gx,
                  gy === undefined ? -GUN_Y_OFFSET + 4 : gy);

    // El ángulo de puntería es del mundo real, así que al apuntar a la
    // izquierda pasa cerca de 180°. Un rotate(π) sin más invierte X *y*
    // también Y — por eso el arma quedaba "al revés" (patas para arriba)
    // cada vez que se giraba a la izquierda, tanto en Cabo como en Sus.
    // La solución no es rotar por el ángulo crudo: se espeja el sistema
    // de coordenadas con scale(-1,1) (igual que ya hace el cuerpo al
    // voltearse) y se rota por el ángulo REFLEJADO sobre el eje vertical
    // (π - angle). Así "arriba" sigue siendo arriba mirando a cualquier
    // lado, y los desplazamientos del brazo/mano dejan de necesitar
    // ternarias por separado: el espejo ya los invierte solo.
    let ang = angle;
    if (flip) {
      ctx.scale(-1, 1);
      ang = Math.PI - angle;
    }
    ctx.rotate(ang);

    // ---- BRAZOS QUE SOSTIENEN EL ARMA (sólo Cabo, vía brazoLargo) ----
    // La clave está en el ORDEN de dibujo: el brazo de atrás va ANTES
    // del arma (así el arma lo tapa en el medio y sólo asoma su extremo
    // en el guardamano) y el de adelante va DESPUÉS del arma (encima,
    // a la vista completa) — así sostiene un arma una persona de perfil.
    let dibujarBrazoDelantero = null;
    if (dosManos){
      const B = CAT_PX;
      const cy = -2;

      // Perfil DELGADO: grueso en el hombro, se afina hacia la muñeca.
      const perfilDel = [
        [-2.5, -1.0, 2.1],
        [-1.0,  1.0, 1.9],
        [ 1.0,  3.0, 1.7],
        [ 3.0,  5.0, 1.5],
        [ 5.0,  7.0, 1.4],
        [ 7.0,  8.5, 1.3]
      ];
      const pintarBrazo = (perf, centroY, cOut, cBase, cLuz, altoLuz) => {
        ctx.fillStyle = cOut;
        perf.forEach(([x0,x1,h]) => {
          ctx.fillRect(x0*B, centroY - h*B - B*0.4, (x1-x0)*B, h*2*B + B*0.8);
        });
        ctx.fillStyle = cBase;
        perf.forEach(([x0,x1,h]) => {
          ctx.fillRect(x0*B, centroY - h*B, (x1-x0)*B, h*2*B);
        });
        ctx.fillStyle = cLuz;
        perf.forEach(([x0,x1,h]) => {
          ctx.fillRect(x0*B, centroY - h*B, (x1-x0)*B, h*altoLuz*B);
        });
      };

      // SIN BRAZO TRASERO: el cuerpo va de perfil (como Sus), así que
      // alcanza con un solo brazo. El brazo de atrás, al girar el arma
      // hacia arriba, salía del torso como un muñón verde — es lo que
      // pasa siempre que se dibuja un segundo brazo en una figura de
      // perfil: no hay lugar creíble de donde nazca.

      // BRAZO ÚNICO: se guarda para pintarlo DESPUÉS del arma
      dibujarBrazoDelantero = () => {
        pintarBrazo(perfilDel, cy, '#0d0c0a', '#4a5636', '#6D7A4D', 0.85);
        ctx.fillStyle = '#8A9A63';
        ctx.fillRect(-2.5*B, cy - 2.1*B, 2.2*B, 0.9*B);
      };
    }

    ctx.save();
    ctx.translate(-2, 2);
    drawGunSpriteCached('cat_arm', () => CAT_ARM, CAT_PALETTE, CAT_PX);
    ctx.restore();
    const art = gunArt(weapon);
    // gunPxFor(): el rifle usa rejilla de grano fino y medio píxel, así que
    // acaba con la misma altura que las demás pero mucho más detalle
    drawGunSpriteCached(`gun_${weapon}`, () => art.rows, art.pal,
      (typeof gunPxFor === 'function') ? gunPxFor(weapon) : GUN_PX);

    // el brazo delantero va ENCIMA del arma
    if (dibujarBrazoDelantero) dibujarBrazoDelantero();

    ctx.save();
    ctx.translate(5, 3);
    drawGunSpriteCached('cat_paw', () => CAT_PAW, CAT_PALETTE, CAT_PX);
    ctx.restore();
    ctx.restore();
  }

  // permite a skins.js tirar el caché al cambiar de personaje, para que
  // no siga mostrándose el sprite horneado de la skin anterior
  window.__invalidarCacheSprites = function(){
    try { spriteBitmapCache.clear(); } catch(e){}
  };

  // ---- barra de RECARGA ACTIVA, flotando sobre el soldado ----
  //  Se dibuja en el canvas y no en el DOM a propósito: tiene que estar
  //  pegada al personaje, donde el jugador ya está mirando. Si estuviera
  //  arriba en el HUD nadie acertaría la ventana a tiempo.
  function drawReloadBar(){
    if (typeof reloading === 'undefined') return;
    if (!reloading && !(typeof activeReloadFlash !== 'undefined' && activeReloadFlash !== 0)) return;

    const ancho = 38, alto = 5;
    const x = player.x - ancho/2;
    const y = groundY + GROUND_DEPTH_OFFSET - 104;

    ctx.save();

    // marco metálico
    ctx.fillStyle = 'rgba(8,11,10,0.88)';
    ctx.fillRect(x-1.5, y-1.5, ancho+3, alto+3);
    ctx.strokeStyle = 'rgba(140,150,130,0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x-1.5, y-1.5, ancho+3, alto+3);

    if (reloading){
      const transcurrido = reloadDuration - reloadT;
      const prog = Math.max(0, Math.min(1, transcurrido / reloadDuration));

      // zona dulce (solo si esta recarga trae minijuego)
      const armado = (typeof reloadArmed === 'undefined') || reloadArmed;
      if (armado){
        const zi = Math.max(0, Math.min(1, reloadWindowStart / reloadDuration));
        const zf = Math.max(0, Math.min(1, reloadWindowEnd / reloadDuration));
        const yaPaso = transcurrido > reloadWindowEnd;
        const gastada = (typeof reloadAttempted !== 'undefined') && reloadAttempted;
        ctx.fillStyle = (gastada || yaPaso) ? 'rgba(120,110,90,0.5)' : 'rgba(255,176,32,0.85)';
        ctx.fillRect(x + zi*ancho, y, Math.max(2, (zf-zi)*ancho), alto);
      }

      // progreso recorrido
      ctx.fillStyle = 'rgba(125,255,77,0.30)';
      ctx.fillRect(x, y, prog*ancho, alto);

      // cursor
      const cx = x + prog*ancho;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx-1, y-1.5, 2, alto+3);
    } else {
      // destello del resultado: verde si clavó la ventana, rojo si se trabó
      const bueno = activeReloadFlash > 0;
      const a = Math.abs(activeReloadFlash) / 0.45;
      ctx.fillStyle = bueno ? `rgba(125,255,77,${a})` : `rgba(255,45,78,${a})`;
      ctx.fillRect(x, y, ancho, alto);
    }

    ctx.restore();
  }

  function drawAimGuide(){
    const origin = gunOrigin();
    const len = 55;
    ctx.save();
    ctx.setLineDash([3,5]);
    ctx.strokeStyle = 'rgba(255,176,32,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(origin.x + aimDX*18, origin.y + aimDY*18);
    ctx.lineTo(origin.x + aimDX*len, origin.y + aimDY*len);
    ctx.stroke();
    ctx.restore();
  }

  function render(){
    ctx.clearRect(0,0,W,H);

    // sacudida de cámara del jefe: la calcula bosses.js (bossShakeX) y se
    // aplica al desplazamiento del mundo. Sin esto los pisotones, el
    // aterrizaje y los impactos del jefe no se sienten en absoluto.
    const shakeX = (typeof bossShakeX === 'function') ? bossShakeX() : 0;

    ctx.save();
    ctx.translate(-camX + shakeX, 0);

    if (enHospital()) {
      drawSegundoPiso();

      // ---- PARED DEL HOSPITAL: dos tonos (superior más oscuro, inferior
      // menta). Reutiliza el mismo array bgDeco (uno por "tramo" a lo
      // largo del mapa) que en la ciudad tenía edificios.
      const HOSP_DIVISOR = 0.42;
      {
        const wallTop = techoPrimerPiso();
        const wallH = groundY - wallTop;
        const divY = wallTop + wallH*HOSP_DIVISOR;
        ctx.fillStyle = '#3a423d';
        ctx.fillRect(camX-10, wallTop, W+20, divY - wallTop);
        ctx.fillStyle = '#7c9186';
        ctx.fillRect(camX-10, divY, W+20, groundY - divY);
        ctx.fillStyle = '#2a2f2b';
        ctx.fillRect(camX-10, divY - 1, W+20, 3);
      }
      bgDeco.forEach(b => {
        if (b.x + b.w < camX - 20 || b.x > camX + W + 20) return;
        const wallTop = techoPrimerPiso();
        b.windows.forEach(w => {
          if (w.lit) {
            ctx.fillStyle = 'rgba(90,40,30,0.22)';
            ctx.fillRect(b.x + w.dx, wallTop + w.dy*3.2, 9, 13);
          } else {
            ctx.fillStyle = 'rgba(0,0,0,0.10)';
            ctx.fillRect(b.x + w.dx, wallTop + w.dy*3.2, 6, 9);
          }
        });
      });

      // ---- mobiliario y señalética de pared ----
      // Un elemento cada 132px, elegido por su propia posición: siempre
      // sale el mismo en el mismo sitio, sin guardar nada y sin sortear
      // por frame. En rendimiento BAJO se pintan las siluetas pero no el
      // detalle fino (grietas, papeles, texto), que es lo que cuesta.
      {
        const fino = window.PERF_NIVEL !== 'bajo';
        const per = 132;
        const desde = Math.floor((camX-160)/per)*per;
        for (let wx = desde; wx < camX+W+160; wx += per){
          const i = Math.round(wx/per);
          const r = azarFijo(i);
          // altura de colgado con variación propia: colgadas todas a la
          // misma cota se leían como una regla, no como una pared usada
          const yPared = groundY - 92 - Math.round(r*14);
          const tipo = i % 7;
          if (tipo === 0)      drawTvPared(wx, yPared - 6, fino);
          else if (tipo === 1) drawCuadroPared(wx, yPared, 0, fino);
          else if (tipo === 2) drawTablonPared(wx, yPared + 2, fino);
          else if (tipo === 3) drawCuadroPared(wx, yPared - 4, 1, fino);
          else if (tipo === 4) drawRelojPared(wx, yPared - 10, fino);
          else if (tipo === 5) drawCuadroPared(wx, yPared, 2, fino);
          else                 drawExtintorPared(wx, yPared + 4, fino);

          // roces de camilla y manchas: la pared de un pasillo real está
          // marcada a la altura de las camillas, no impecable
          if (fino){
            ctx.fillStyle = 'rgba(30,40,34,0.20)';
            ctx.fillRect(wx - 40 + r*30, groundY - 52, 34 + r*26, 2);
            if (r > 0.72){
              ctx.fillStyle = 'rgba(70,12,12,0.22)';
              ctx.beginPath();
              ctx.ellipse(wx + 24, groundY - 34 - r*14, 7 + r*7, 10 + r*8, 0, 0, Math.PI*2);
              ctx.fill();
            }
          }
        }
      }

      // ---- filas de sillas de espera apoyadas en la pared ----
      // Más separadas que el mobiliario colgado (ocupan sitio) y ancladas
      // al suelo. Van aquí, en el fondo, para que queden DETRÁS de los
      // zombies y del jugador y nunca tapen un objetivo.
      {
        const fino = window.PERF_NIVEL !== 'bajo';
        const per = 430;
        const desde = Math.floor((camX-260-per)/per)*per + 90;
        for (let sx = desde; sx < camX+W+260; sx += per){
          const r = azarFijo(Math.round(sx/per) + 17);
          drawSillasEspera(sx, groundY, r > 0.55 ? 4 : 3, fino);
        }
      }

      // luces de techo fluorescentes, parpadeantes — una cada ~190px
      {
        const per = 190;
        const desde = Math.floor((camX-60)/per)*per;
        for (let lx = desde; lx < camX+W+60; lx += per){
          const ly = groundY - 214;
          const corte1 = bajonLuz > 0.35 ? 0.10 : 1;
          const flick = (0.72 + 0.28*Math.sin(performance.now()*0.004 + lx*0.01)) * corte1;
          ctx.fillStyle = '#1b201c';
          ctx.fillRect(lx-19, ly-3, 38, 7);
          ctx.fillStyle = `rgba(214,232,220,${0.55*flick})`;
          ctx.fillRect(lx-15, ly-1, 30, 3);
          drawGlow('hospLight', '214,232,220', lx, ly+6, 46, 0.10*flick);
        }
      }

      // paneles de techo rotos: agujeros irregulares con cables
      // colgando y manchas oscuras alrededor — uno cada ~340px,
      // desfasado de las luces para no pisarlas
      {
        const per = 340;
        const desde = Math.floor((camX-170-per)/per)*per + 170;
        for (let hx = desde; hx < camX+W+170; hx += per){
          const hy = groundY - 216;
          const bal = Math.sin(hx*0.7)*3;
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.beginPath();
          ctx.moveTo(hx-11, hy);
          ctx.lineTo(hx-6, hy-6);
          ctx.lineTo(hx+4, hy-5);
          ctx.lineTo(hx+10, hy+1);
          ctx.lineTo(hx+6, hy+6);
          ctx.lineTo(hx-5, hy+5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(60,14,14,0.20)';
          ctx.beginPath();
          ctx.ellipse(hx, hy+2, 22, 12, 0, 0, Math.PI*2);
          ctx.fill();
          ctx.strokeStyle = '#0d0e0c';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(hx, hy+3);
          ctx.quadraticCurveTo(hx+bal, hy+16, hx+bal*1.6, hy+26);
          ctx.stroke();
        }
      }

      // goteo de sangre desde el techo
      fireSpots.forEach(f => {
        if (f.x < camX - 40 || f.x > camX + W + 40) return;
        const largo = 30 + (f.flicker%1)*70;
        ctx.fillStyle = 'rgba(90,10,14,0.55)';
        ctx.fillRect(f.x, groundY-214, 2, largo);
        ctx.beginPath();
        ctx.ellipse(f.x+1, groundY-214+largo, 2.4, 3.2, 0, 0, Math.PI*2);
        ctx.fill();
      });

    } else {
      // ---- SKYLINE ARRUINADO DE CIUDAD (capítulo 1, oleadas 1-25) ----
      bgDeco.forEach(b => {
        if (b.x + b.w < camX - 20 || b.x > camX + W + 20) return;
        const topY = groundY - b.h;
        ctx.fillStyle = 'rgba(16,23,18,0.88)';
        ctx.beginPath();
        const segW = b.w / (b.topProfile.length-1);
        ctx.moveTo(b.x, groundY);
        ctx.lineTo(b.x, topY + b.topProfile[0]);
        b.topProfile.forEach((t,i) => ctx.lineTo(b.x + i*segW, topY + t));
        ctx.lineTo(b.x + b.w, groundY);
        ctx.closePath();
        ctx.fill();
        b.windows.forEach(w => {
          if (w.lit) {
            const flick = 0.55 + 0.45*Math.sin(performance.now()*0.001*w.flickerSpeed + w.flickerPhase);
            ctx.fillStyle = `rgba(255,176,32,${0.5*flick})`;
          } else {
            ctx.fillStyle = 'rgba(4,7,5,0.85)';
          }
          ctx.fillRect(b.x + w.dx, topY + w.dy, 5, 7);
        });
      });
      fireSpots.forEach(f => {
        if (f.x < camX - 280 || f.x > camX + W + 280) return;
        const flick = 0.65 + 0.35*Math.sin(f.flicker);
        drawGlow('fireSpot', '255,110,30', f.x, groundY-20, 200*flick, 0.28*flick);
      });
    }

    // autos abandonados (capa intermedia entre edificios y calle) y
    // decorado de fondo (cercas, árboles, señales, flotsam, arbustos).
    // Dentro del hospital no hay autos: estamos en un pasillo, no en la
    // calle — el decorado sí sigue, que es el que trae el mobiliario.
    if (!enHospital()) drawCars();
    drawScenery();

    // pájaros/cuervos sobrevolando la ciudad en ruinas
    ctx.strokeStyle = 'rgba(10,12,10,0.55)';
    ctx.lineWidth = 1.6;
    birds.forEach(bird => {
      if (bird.x < camX - 40 || bird.x > camX + W + 40) return;
      const flap = Math.sin(bird.wingPhase) * 5;
      ctx.beginPath();
      ctx.moveTo(bird.x-7, bird.y - flap);
      ctx.lineTo(bird.x, bird.y);
      ctx.lineTo(bird.x+7, bird.y - flap);
      ctx.stroke();
    });

    // drifting smoke — puramente decorativo, se apaga en modo bajo
    if (window.PERF_NIVEL !== 'bajo'){
      smoke.forEach(s => {
        if (s.x < camX - 120 || s.x > camX + W + 120) return;
        drawGlow('smoke', '70,68,62', s.x, s.y, s.r, 0.16);
      });
    }

    // brasas ascendiendo desde los focos de fuego — antes usaban
    // shadowBlur, la operación más cara de canvas 2D, sobre ~25-30
    // brasas vivas a la vez de forma constante (no depende de la
    // partida: el costo estaba ahí aunque no hubiera ni un zombie
    // cerca). El bitmap horneado ya trae el resplandor incluido.
    // En modo bajo se apagan del todo, igual que el humo: son puro
    // ambiente, no aportan nada a la jugabilidad.
    if (window.PERF_NIVEL !== 'bajo'){
      embers.forEach(e => {
        const alpha = Math.max(e.life/e.maxLife, 0);
        const bright = alpha > 0.5;
        drawGlow(bright ? 'emberHot' : 'emberCool', bright ? '255,208,102' : '255,107,42', e.x, e.y, e.size*3, alpha);
      });
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // suelo: baldosa de hospital o asfalto de calle, según el capítulo
    ctx.fillStyle = enHospital() ? '#8f9a8c' : '#2c2c2e';
    ctx.fillRect(0, groundY+1, W, H-groundY-1);

    // Oscurecimiento hacia el frente. La franja donde pisan el personaje
    // y los zombies es la calle; lo que queda por delante está POR DEBAJO
    // de ella, así que le baja la luz progresivamente. Va en degradado
    // largo y no en bandas para que no aparezca ninguna línea: en ningún
    // punto se puede señalar dónde termina una cosa y empieza la otra.
    // El degradado se hornea una vez y sólo se rehace si cambia el alto.
    if (_underRoadKey !== groundY + 'x' + H) {
      _underRoadKey = groundY + 'x' + H;
      const g = ctx.createLinearGradient(0, groundY + 26, 0, H);
      g.addColorStop(0,    'rgba(0,0,0,0)');
      g.addColorStop(0.35, 'rgba(0,0,0,0.16)');
      g.addColorStop(0.72, 'rgba(0,0,0,0.32)');
      g.addColorStop(1,    'rgba(0,0,0,0.42)');
      _underRoadGrad = g;
    }
    ctx.fillStyle = _underRoadGrad;
    ctx.fillRect(0, groundY + 26, W, H - groundY - 26);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY+1);
    ctx.lineTo(W, groundY+1);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(0, groundY+3, W, 3);

    ctx.save();
    ctx.translate(-camX + shakeX, 0);

    // ---- calzada en primer plano ----
    // Todo esto va en coordenadas de mundo, dentro del translate de la
    // cámara, así que se desplaza igual que la calle: es lo que impide
    // que la franja de delante se lea como un bloque estático. Los tonos
    // salen todos del propio asfalto (#2c2c2e), sólo más claros o más
    // oscuros — ninguna línea ni color nuevo que pueda cortar la escena.
    //
    // En modo BAJO se apaga TODO este bloque: entre parches, juntas y
    // gravilla son ~409 formas dibujándose cada frame — el sistema más
    // numeroso de todo el juego, y hasta ahora ninguno de los 3 niveles
    // lo tocaba (se agregó después de armar el selector de rendimiento).
    // El asfalto sigue siendo el mismo color de siempre y las grietas de
    // más abajo (más viejas, muchas menos) se conservan, así la calle
    // sigue leyéndose como calle — sólo pierde el remiendo fino.
    const detalleCalzada = window.PERF_NIVEL !== 'bajo';
    const hosp = enHospital();
    // colores del piso: baldosa+sangre en hospital, asfalto+aceite en
    // ciudad. Se calculan una vez acá y se usan en los bloques de abajo,
    // que no cambian de forma — sólo de color.
    const colPatchLight = hosp ? 'rgba(180,182,164,0.30)' : 'rgba(74,74,77,0.24)';
    const colPatchDark  = hosp ? 'rgba(70,16,16,0.22)'    : 'rgba(17,17,19,0.30)';
    const colPatchLightEdge = hosp ? 'rgba(120,122,108,0.30)' : 'rgba(12,12,13,0.26)';
    const colPatchDarkEdge  = hosp ? 'rgba(50,10,10,0.30)'    : 'rgba(12,12,13,0.26)';
    const colSeam = hosp ? 'rgba(60,66,60,0.45)' : 'rgba(16,16,17,0.5)';
    const colGritPale = hosp ? 'rgba(210,208,190,0.30)' : 'rgba(88,88,90,0.34)';
    const colGritDark = hosp ? 'rgba(40,20,18,0.28)'    : 'rgba(14,14,15,0.4)';
    const colStain = hosp ? 'rgba(80,12,14,0.40)' : 'rgba(10,10,10,0.35)';
    const colCrack = hosp ? 'rgba(30,32,28,0.45)' : 'rgba(0,0,0,0.4)';
    const colRubble = hosp ? 'rgba(38,30,24,0.9)' : 'rgba(28,24,20,0.9)';

    if (detalleCalzada && roadPatches) {
      roadPatches.forEach(p => {
        if (p.x + p.rx < camX - 20 || p.x - p.rx > camX + W + 20) return;
        // contorno irregular: un parche de asfalto remendado no tiene
        // bordes rectos, se derrama. Los vértices vienen precalculados
        // en game.js para no sortear nada por frame.
        const cy = groundY + p.y;
        ctx.beginPath();
        for (let i=0;i<p.pts.length;i++){
          const v = p.pts[i];
          const vx = p.x + v.c*p.rx, vy = cy + v.s*p.ry;
          if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fillStyle = p.light ? colPatchLight : colPatchDark;
        ctx.fill();
        // reborde derramado, apenas más oscuro y sin cerrar del todo
        ctx.strokeStyle = p.light ? colPatchLightEdge : colPatchDarkEdge;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      });
    }
    if (detalleCalzada && roadSeams) {
      ctx.strokeStyle = colSeam;
      ctx.lineWidth = 2.2;
      roadSeams.forEach(sm => {
        if (sm.x < camX - 40 || sm.x > camX + W + 40) return;
        ctx.beginPath();
        ctx.moveTo(sm.x, groundY + sm.y);
        ctx.lineTo(sm.x + sm.dx*0.5, groundY + sm.y + sm.len*0.5);
        ctx.lineTo(sm.x - sm.dx*0.3, groundY + sm.y + sm.len);
        ctx.stroke();
      });
    }
    if (detalleCalzada && roadGrit) {
      roadGrit.forEach(g => {
        if (g.x < camX - 12 || g.x > camX + W + 12) return;
        ctx.fillStyle = g.pale ? colGritPale : colGritDark;
        ctx.fillRect(g.x, groundY + g.y, g.s, g.s);
      });
    }

    // grietas de la baldosa y sangre seca (mundo, se desplazan con la cámara)
    streetCracks.forEach(c => {
      if (c.x < camX - 30 || c.x > camX + W + 30) return;
      if (c.stain) {
        ctx.fillStyle = colStain;
        ctx.beginPath();
        ctx.ellipse(c.x, groundY + c.y + 10, c.len*0.7, c.len*0.35, c.rot, 0, Math.PI*2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(c.x, groundY + c.y + 6);
        ctx.rotate(c.rot);
        ctx.strokeStyle = colCrack;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-c.len/2, 0);
        ctx.lineTo(c.len/2, 0);
        ctx.stroke();
        ctx.restore();
      }
    });

    if (hosp) {
      // juntas de baldosa: grilla regular, sutil — es lo que hace leer
      // el piso como losetas cuadradas en vez de una superficie lisa
      const loseta = 46;
      const desde = Math.floor((camX-loseta)/loseta)*loseta;
      ctx.fillStyle = 'rgba(50,58,50,0.22)';
      for (let dx = desde; dx < camX+W+loseta; dx += loseta){
        ctx.fillRect(dx, groundY+2, 1.5, H-groundY-1);
      }
    } else {
      // línea central discontinua tipo calle
      const dashPeriod = 46, dashLen = 22;
      const dashStartIdx = Math.floor((camX-dashLen)/dashPeriod);
      const dashEndX = camX + W + dashLen;
      ctx.fillStyle = 'rgba(255,210,90,0.18)';
      for (let dx = dashStartIdx*dashPeriod; dx < dashEndX; dx += dashPeriod){
        ctx.fillRect(dx, groundY + 34, dashLen, 3);
      }
    }

    // escombros/insumos caídos en primer plano (mismo bloque de antes,
    // sólo un poco más cálido de tono — encaja con vendas y cajas rotas
    // igual de bien que con cascotes)
    ctx.fillStyle = colRubble;
    rubble.forEach(r => {
      if (r.x + r.w < camX - 20 || r.x > camX + W + 20) return;
      ctx.beginPath();
      ctx.moveTo(r.x, groundY);
      ctx.lineTo(r.x + r.w*0.2, groundY - r.h);
      ctx.lineTo(r.x + r.w*0.55, groundY - r.h*0.7);
      ctx.lineTo(r.x + r.w*0.8, groundY - r.h);
      ctx.lineTo(r.x + r.w, groundY);
      ctx.closePath();
      ctx.fill();
    });

    const skipChunkRotation = particles.length > 60;
    particles.forEach(p => {
      const alpha = Math.max(p.life/p.maxLife, 0);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.chunk) {
        if (skipChunkRotation) {
          ctx.fillRect(p.x-p.w/2, p.y-p.h/2, p.w, p.h);
        } else {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h);
          ctx.restore();
        }
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI*2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;

    // peligros del jefe pegados al suelo (charcos de ácido, grietas):
    // van bajo todo lo demás para que nada los tape
    drawBossGround();

    // grietas del suelo que anticipan un rastrero saliendo: pegadas al piso,
    // antes que monedas y zombies, para que nada las tape
    drawCrawlerTelegraphs();
    drawMarcasAcido();

    // monedas y cajas de suministro: sobre el asfalto pero por debajo de
    // los zombies y del jugador, para que nunca tapen un objetivo
    drawPickups();

    // silueta roja de los zombies bufados por La Arpía: DETRÁS del sprite
    // normal, para que éste se dibuje encima y sólo asome el contorno
    zombies.forEach(z => { if (z.buffed) drawArpiaBuffOutline(z); });

    // OJO: forEach pasa (elemento, índice, array). Como drawZombie ahora
    // acepta un segundo parámetro (la paleta de las sombras), pasarle la
    // función pelada hacía que el ÍNDICE llegara como paleta: el zombie
    // 0 se veía (índice 0 es falsy) y del 1 en adelante quedaban
    // invisibles, porque buscaban sus colores en un número.
    zombies.forEach(z => drawZombie(z));

    // aura + símbolo de bufo: ENCIMA del sprite normal
    zombies.forEach(z => { if (z.buffed) drawArpiaBuffOverlay(z); });

    // charcos de molotov (throwables.js): pegados al suelo primero y la
    // llama encima, igual que drawBossGround()/drawBossFX() con el
    // ácido del jefe — así la llama tapa las piernas de quien esté parado
    // adentro en vez de quedar debajo de todo el mundo
    if (typeof drawFireZones === 'function') drawFireZones();
    // destello de impacto de granada/molotov (throwables.js): va antes del
    // jefe y encima de los zombies, para que ilumine sin taparlos
    if (typeof drawBlasts === 'function') drawBlasts();

    // el jefe se dibuja tras los zombies: es lo más grande de la escena
    // y tiene que leerse por encima de la horda
    drawBoss();

    // granadas y molotovs en vuelo (throwables.js)
    if (typeof drawThrownProjectiles === 'function') drawThrownProjectiles();

    bolts.forEach(a => {
      const isFire = a.kind === 'fire';
      const rgb = isFire ? '255,110,40' : '155,232,58';
      const size = a.visualSize || (isFire ? 8.5 : 4.2);
      if (a.trail.length > 1) {
        ctx.save();
        for (let i=0;i<a.trail.length-1;i++){
          const p0 = a.trail[i], p1 = a.trail[i+1];
          const alpha = (i+1)/a.trail.length * 0.45;
          ctx.strokeStyle = `rgba(${rgb},${alpha})`;
          ctx.lineWidth = (isFire ? 5.5 : 3) * ((i+1)/a.trail.length);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.fillStyle = isFire ? '#ff6b2a' : '#9be83a';
      ctx.shadowColor = isFire ? '#ffb020' : '#c8e83a';
      ctx.shadowBlur = isFire ? 18 : 12;
      ctx.beginPath();
      ctx.arc(a.x, a.y, size, 0, Math.PI*2);
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    if (running) drawAimGuide();

    bullets.forEach(b => {
      if (b.trail.length > 1) {
        ctx.save();
        for (let i=0;i<b.trail.length-1;i++){
          const p0 = b.trail[i], p1 = b.trail[i+1];
          const alpha = (i+1)/b.trail.length * 0.5;
          ctx.strokeStyle = `rgba(255,210,120,${alpha})`;
          ctx.lineWidth = 2.4 * ((i+1)/b.trail.length);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }
      // el resplandor de la punta iba con shadowBlur — con la metralleta
      // (~10 disparos/seg) podían ser varias balas en vuelo a la vez,
      // cada una recalculando el blur cada frame; justo el momento de
      // más acción, donde más se nota cualquier bajón.
      drawGlow('bulletTip', '255,208,102', b.x, b.y, 9, 0.85);
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3.6, 0, Math.PI*2);
      ctx.fill();
    });

    drawPlayer();
    drawArpiaLockIcon();
    drawReloadBar();

    // columnas de fuego, ondas de choque y aliento ácido: por encima de
    // todos los personajes, son los avisos de ataque del jefe
    drawBossFX();

    ctx.restore();

    // rótulo de presentación del jefe — FUERA del translate de cámara
    // porque se posiciona en coordenadas de pantalla (W/2, H*0.20)
    drawBossOverlay();

    if (lightningAlpha > 0) {
      if (lightningBolt) {
        ctx.save();
        ctx.strokeStyle = `rgba(230,240,255,${Math.min(1, lightningAlpha*1.6)})`;
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.shadowColor = 'rgba(200,220,255,0.9)';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(lightningBolt.points[0].x, lightningBolt.points[0].y);
        lightningBolt.points.forEach(p => ctx.lineTo(p.x, p.y));
        ctx.stroke();
        if (lightningBolt.branch) {
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(lightningBolt.branch[0].x, lightningBolt.branch[0].y);
          lightningBolt.branch.forEach(p => ctx.lineTo(p.x, p.y));
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.fillStyle = `rgba(220,230,255,${lightningAlpha})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
