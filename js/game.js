let W, H, DPR, groundY;

  /* Franja extra de asfalto en primer plano, para los joysticks.
     ------------------------------------------------------------------
     La calle, el personaje y todo lo demás suben, y el hueco que queda
     por delante lo pinta el propio render como pinta el resto de la
     calle — con sus grietas, parches y gravilla, desplazándose con la
     cámara. Es mundo real, así que no hay ningún borde entre una cosa y
     otra: es una sola calle, más profunda. Los pulgares quedan sobre
     asfalto vacío y no tapan a nadie.

     La medida NO se decide aquí: se lee del alto real de #moveZone, que
     es la zona donde vive el pulgar. Antes esto dependía de repetir en
     JavaScript la misma consulta de medios que usa el CSS, y si las dos
     no coincidían —que es justo lo que pasaba— el JavaScript creía que
     estaba en escritorio, devolvía 0 y la calle no subía ni un píxel,
     mientras el CSS sí bajaba los joysticks encima del juego. Leyendo la
     medida ya aplicada es imposible que discrepen: si la zona está
     oculta (escritorio) mide 0 y no se reserva nada.

     El margen extra despega los pies de los zombies del borde del área
     de los dedos, para que no queden justo pegados. */
  const ROAD_EXTRA_MARGIN = 8;
  const ROAD_EXTRA_FALLBACK = 124;   // debe coincidir con el alto de #moveZone en style.css

  // ¿hay controles táctiles? Tres señales independientes, porque con una
  // sola esto ya falló: basta que cualquiera diga que sí.
  function hayTactil(){
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
    if (navigator.maxTouchPoints > 0) return true;
    if ('ontouchstart' in window) return true;
    return false;
  }

  function roadExtra(){
    const zona = document.getElementById('moveZone');
    // 1) lo normal: la medida ya aplicada por el navegador
    if (zona && zona.offsetHeight > 0) return zona.offsetHeight + ROAD_EXTRA_MARGIN;
    // 2) reserva: si se mide antes de que la hoja de estilos esté aplicada,
    //    offsetHeight sale 0 y sin esto la calle no subiría nunca
    if (hayTactil()) return ROAD_EXTRA_FALLBACK + ROAD_EXTRA_MARGIN;
    return 0;
  }

  function resize(){
    // el tope de DPR también lo decide el nivel de rendimiento
    // (sound.js): en "bajo" baja a 1, la mitad de píxeles reales que
    // rellenar en cada frame — el DPR alto es de lo que más pesa en
    // tablets de gama media. Sin sound.js cargado, el tope de siempre es 2.
    const dprCap = (typeof window.PERF_DPR_CAP === 'number') ? window.PERF_DPR_CAP : 2;
    DPR = Math.min(window.devicePixelRatio || 1, dprCap);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    ctx.setTransform(DPR,0,0,DPR,0,0);
    ctx.imageSmoothingEnabled = false;
    groundY = H - 70 - roadExtra();
    if (player) camX = Math.max(0, Math.min(WORLD_WIDTH - W, player.x - W/2));
  }

  window.addEventListener('resize', resize);

let score, wave, running, waveTimer;

  let paused = false, inShop = false;

  let camX = 0;

  const WORLD_WIDTH = 3000;

  const GROUND_DEPTH_OFFSET = 9;

  function setupState(oleadaInicial){
    // wave se fija PRIMERO, antes de spawnCars()/spawnScenery() más
    // abajo: esas dos funciones usan enHospital() (que mira wave) para
    // decidir qué escenografía generar, así que si wave todavía tuviera
    // el valor de la partida anterior en este punto, un "jugar de
    // nuevo" después de llegar al hospital podía arrancar generando
    // props de hospital para lo que debía ser una ciudad nueva.
    wave = oleadaInicial || 1;
    player = { x: WORLD_WIDTH/2, w: 30, h: 60, vx: 0, speed: 280, bob:0, dashCooldown:0, dashT:0, dashDir:1, invulnT:0, invulnerable:false };
    zombies = [];
    bullets = [];
    particles = [];
    bolts = [];
    // grietas y enfriamiento del Rastrero: sin esto, al REINTENTAR la
    // partida nueva heredaría avisos y cooldown de la anterior
    crawlerTelegraphs = [];
    crawlerBurstCd = 0;
    // enfriamiento del Pastor: igual que arriba, no debe heredarse de la
    // partida anterior o el primero podría salir en la 35 al instante
    if (typeof pastorCd !== 'undefined') pastorCd = 0;
    if (typeof bomersCd !== 'undefined') bomersCd = 0;
    // arrojadizos (throwables.js): reserva, cooldowns y proyectiles en
    // vuelo son de ESTA partida — sin esto un "reintentar" arrancando ya
    // en el capítulo 2 heredaría el charco/granada en el aire de la
    // partida anterior
    if (typeof resetThrowables === 'function') resetThrowables();
    camX = Math.max(0, Math.min(WORLD_WIDTH - W, player.x - W/2));

    resetBoss();
    resetPickups();      // monedas en el suelo + cajas de suministro

    bgDeco = [];
    let bx = -60;
    while (bx < WORLD_WIDTH+60){
      const b = makeBuilding(bx);
      bgDeco.push(b);
      bx += b.w + 10 + Math.random()*24;
    }

    rubble = [];
    const rubbleCount = Math.floor(WORLD_WIDTH/75);
    for (let i=0;i<rubbleCount;i++){
      rubble.push({ x: Math.random()*WORLD_WIDTH, w: 16+Math.random()*32, h: 8+Math.random()*16 });
    }

    smoke = [];
    const smokeCount = Math.floor(WORLD_WIDTH/150);
    for (let i=0;i<smokeCount;i++){
      smoke.push({
        x: Math.random()*WORLD_WIDTH, y: groundY-80-Math.random()*220,
        r: 34+Math.random()*55, vx:(Math.random()-0.5)*5, speed:6+Math.random()*10
      });
    }

    streetCracks = [];
    // se reparten por TODA la profundidad del asfalto, no sólo por los
    // primeros 46px: con la franja extra de primer plano en táctil, la
    // parte de abajo quedaría lisa y vacía, que es justo lo que hace que
    // una superficie se lea como un bloque plano en vez de como suelo.
    // La cantidad escala con la profundidad para no perder densidad.
    const roadDepth = Math.max(56, H - groundY);
    const crackSpread = roadDepth - 16;
    const crackCount = Math.floor(WORLD_WIDTH/90 * (roadDepth/70));
    for (let i=0;i<crackCount;i++){
      streetCracks.push({
        x: Math.random()*WORLD_WIDTH, y: Math.random()*crackSpread,
        len: 12+Math.random()*22, rot: (Math.random()-0.5)*1.1,
        stain: Math.random() < 0.35
      });
    }

    // ---- detalle de la calzada de primer plano ----
    // Coordenadas de MUNDO, así que se desplazan con la cámara igual que
    // las grietas. Sin esto, la franja de asfalto que queda delante del
    // jugador es un color plano y se lee como una losa pegada debajo por
    // mucho que técnicamente se mueva.
    roadPatches = [];
    const patchCount = Math.floor(WORLD_WIDTH/240 * (roadDepth/70));
    for (let i=0;i<patchCount;i++){
      // contorno irregular precalculado: un remiendo de asfalto se
      // derrama, no es un rectángulo. Se guardan seno y coseno de cada
      // vértice con el radio ya alterado, para que el render no tenga
      // que sortear ni calcular ángulos en cada frame.
      const lados = 7 + Math.floor(Math.random()*4);
      const pts = [];
      for (let k=0;k<lados;k++){
        const ang = (k/lados)*Math.PI*2 + (Math.random()-0.5)*0.35;
        const r = 0.62 + Math.random()*0.38;
        pts.push({ c: Math.cos(ang)*r, s: Math.sin(ang)*r });
      }
      roadPatches.push({
        x: Math.random()*WORLD_WIDTH,
        y: 14 + Math.random()*(crackSpread-14),
        rx: 26 + Math.random()*62,
        ry: 9 + Math.random()*17,
        pts,
        light: Math.random() < 0.45
      });
    }

    // manchas de aceite y goma: alargadas, muy oscuras y difusas. Son las
    // que hacen que la calzada se lea como usada y no como una textura
    // repetida — se dibujan con el mismo camino irregular que los parches.
    const oilCount = Math.floor(WORLD_WIDTH/420 * (roadDepth/70));
    for (let i=0;i<oilCount;i++){
      const lados = 8 + Math.floor(Math.random()*4);
      const pts = [];
      for (let k=0;k<lados;k++){
        const ang = (k/lados)*Math.PI*2 + (Math.random()-0.5)*0.4;
        const r = 0.55 + Math.random()*0.45;
        pts.push({ c: Math.cos(ang)*r, s: Math.sin(ang)*r });
      }
      roadPatches.push({
        x: Math.random()*WORLD_WIDTH,
        y: 18 + Math.random()*(crackSpread-18),
        rx: 18 + Math.random()*40,
        ry: 6 + Math.random()*11,
        pts,
        light: false
      });
    }

    roadSeams = [];
    const seamCount = Math.floor(WORLD_WIDTH/210 * (roadDepth/70));
    for (let i=0;i<seamCount;i++){
      roadSeams.push({
        x: Math.random()*WORLD_WIDTH, y: 10 + Math.random()*(crackSpread-40),
        len: 26 + Math.random()*54,
        dx: (Math.random()-0.5)*16
      });
    }

    roadGrit = [];
    const gritCount = Math.floor(WORLD_WIDTH/26 * (roadDepth/70));
    for (let i=0;i<gritCount;i++){
      roadGrit.push({
        x: Math.random()*WORLD_WIDTH, y: 8 + Math.random()*(roadDepth-14),
        s: 1 + Math.round(Math.random()*2),
        pale: Math.random() < 0.4
      });
    }

    fireSpots = [];
    const fireCount = Math.max(3, Math.floor(WORLD_WIDTH/650));
    for (let i=0;i<fireCount;i++){
      fireSpots.push({
        x: 150 + Math.random()*(WORLD_WIDTH-300),
        flicker: Math.random()*Math.PI*2,
        emberTimer: Math.random()*0.3
      });
    }
    embers = [];

    birds = [];
    const birdCount = 2 + Math.floor(Math.random()*3);
    for (let i=0;i<birdCount;i++){
      birds.push({
        x: Math.random()*WORLD_WIDTH, y: 60+Math.random()*90,
        speed: 18+Math.random()*14, wingPhase: Math.random()*Math.PI*2
      });
    }
    lightningTimer = 6 + Math.random()*10;
    lightningAlpha = 0;

    spawnCars();
    spawnScenery();
    if (typeof shadowZombies !== 'undefined') { shadowZombies = []; shadowZombiesT = 1 + Math.random()*2; }

    score = 0;
    // (wave ya se fijó al principio de la función, antes de spawnCars/
    // spawnScenery — no se vuelve a tocar acá)
    health = MAX_HEALTH;
    facing = 1;
    aimDX = 1; aimDY = 0;
    spawnTimer = 1.2;
    waveTimer = 20;
    fireCd = 0;

    coins = 0;
    weapon = 'pistol';
    hasShotgun = false;
    pistolRetired = false;
    hasSMG = false;
    hasRifle = false;
    hasDash = false;
    ammoLevel = 0;
    reloadLevel = 0;
    SHOP_ITEMS.forEach(it => it.level = 0);

    // Arsenal (arsenal.js): las armas equipadas ahí son progreso
    // PERSISTENTE pagado con chatarra entre partidas — llegan puestas
    // desde el arranque, sin volver a pagarlas en la tienda cada vez.
    // Antes había que comprar de nuevo cada partida algo que ya se
    // había mejorado con chatarra: pagabas dos veces por lo mismo.
    if (typeof ARSENAL !== 'undefined'){
      const equipo = (ARSENAL.state.equipo || []).filter(w => w);
      if (equipo.indexOf('shotgun') !== -1) hasShotgun = true;
      if (equipo.indexOf('smg') !== -1) hasSMG = true;
      if (equipo.indexOf('rifle') !== -1) hasRifle = true;
      if (equipo.length){
        pistolRetired = true;
        weapon = equipo[0];   // primera ranura ocupada = arma con la que arrancás
      }
    }

    if (typeof UPG !== 'undefined') UPG.reset();
    if (typeof recomputeMaxAmmo === 'function') recomputeMaxAmmo(); else maxAmmo = 12;

    ammo = maxAmmo;
    reloading = false;
    reloadT = 0;
    reloadDuration = reloadTimeNow();
    paused = false;
    inShop = false;

    scoreVal.textContent = '0';
    waveVal.textContent = wave;   // refleja la oleada real de arranque (1 o 26)
    healthInner.style.width = '100%';
    ammoVal.textContent = ammo;
    ammoVal.classList.remove('empty');
    coinVal.textContent = '0';
    updateWeaponHUD();
  }

  function initGame(oleadaInicial){
    resize();
    setupState(oleadaInicial);
    running = true;
    if (typeof startAmbientWind === 'function') startAmbientWind();
    if (typeof startAmbientMelody === 'function') startAmbientMelody();
  }

  let lastT = 0;

  function loop(t){
    if (!lastT) lastT = t;
    let dt = (t - lastT)/1000;
    if (dt > 0.05) dt = 0.05;
    lastT = t;
    // Antes render() corría SIEMPRE, sin importar running/paused — hasta
    // en el menú principal, con el juego pausado, o con el arsenal, el
    // bestiario o el panel de sonido abiertos encima, el mundo entero
    // (los 565 elementos de calzada, autos, edificios, zombies) se
    // redibujaba cada frame sin que nadie lo viera. Por eso "hasta el
    // armamento iba lento": ese panel no dibuja nada propio en canvas,
    // pero el juego seguía corriendo entero, invisible, detrás.
    //
    // El canvas no se borra solo entre frames: si se deja de llamar a
    // render(), lo último dibujado se queda tal cual en pantalla. Por
    // eso esto es seguro sin ningún truco extra — la imagen congelada
    // detrás de un panel es exactamente el último frame real, no un
    // blanco ni una imagen vieja.
    if (running && !paused) {
      update(dt);
      render();
    }
    requestAnimationFrame(loop);
  }

function updateCamera(){
  // durante el jefe la cámara queda encerrada en la arena
  const a = cameraBounds();
  const minCam = Math.max(0, a.min);
  const maxCam = Math.max(minCam, Math.min(WORLD_WIDTH, a.max) - W);
  camX = Math.max(minCam, Math.min(maxCam, player.x - W/2));
}

function updateWave(dt){
    if (bossActive()) return;   // el reloj de oleada se congela mientras vive el jefe
    waveTimer -= dt;
    if (waveTimer <= 0) {
      wave += 1;
      waveVal.textContent = wave;
      waveTimer = 20;
      playWaveSound();
      rollSupplyDrop();   // sorteo de botiquin / caja de municion
      openShop();   // la propia tienda decide si además muestra la columna de mejoras (upgrades.js)
      if (wave === BOSS_WAVE) spawnBoss();
    }
}

function update(dt){
  updatePlayerMovement(dt);
  updateDashTimers(dt);
  updateDashButtonUI();
  updateCamera();
  updateFiring(dt);
  updateReload(dt);
  updateWave(dt);
  updateSpawning(dt);
  if (typeof updateThrowables === 'function') updateThrowables(dt);
  if (typeof updateThrowHUD === 'function') updateThrowHUD();
  updateBulletsMovement(dt);
  resolveBossBulletHits();
  resolveBulletHits();
  updateZombiesAI(dt);
  updateCrawlerTelegraphs(dt);
  updateBoss(dt);
  updateZombieAmbience(dt);
  updateBolts(dt);
  updateParticlesPhysics(dt);
  updatePickups(dt);
  updateScenery(dt);
  if (typeof enHospital === 'function' && enHospital() && typeof updateShadowZombies === 'function') updateShadowZombies(dt);
  updateCars(dt);
  if (typeof UPG !== 'undefined') UPG.update(dt);
}

  // Chatarra ganada al terminar la partida (arsenal.js). Devuelve el
  // desglose para poder mostrarlo en la pantalla final: sin verlo, el
  // jugador no tiene forma de saber que su partida le sirvió de algo.
  function premioChatarra(){
    if (typeof ARSENAL === 'undefined') return '';
    const r = ARSENAL.awardRun(score, wave, coins);
    if (!r || !r.total) return '';
    return `<div class="scrapEarned">
      <span class="scrapTotal">+${r.total} <i>CHATARRA</i></span>
      <span class="scrapBreak">${r.porOleada} por llegar a la oleada ${wave}${r.porMonedas ? ` · ${r.porMonedas} de monedas sin gastar` : ''}</span>
    </div>`;
  }

  function endGame(){
    running = false;
    firing = false;
    stopBossMusic();
    if (typeof stopAmbientMelody === 'function') stopAmbientMelody();
    const chatarra = premioChatarra();
    overlay.classList.remove('hidden');
    overlay.innerHTML = `
      <h2>TE ALCANZARON</h2>
      <div class="score-final">PUNTAJE: ${score} — OLEADA ${wave}</div>
      ${chatarra}
      <button id="startBtn">REINTENTAR</button>
    `;
    document.getElementById('startBtn').addEventListener('click', () => {
      overlay.classList.add('hidden');
      initGame();
    });
  }

  // fin del demo: se llama al matar al jefe (bosses.js, bossDefeated())
  // en vez de abrir la tienda y seguir a la oleada 26, que todavía no existe.
  // #demoCompleteBadge es solo un marcador oculto para que hud.js le ponga
  // su propio título de "victoria" al panel en vez del de game over.
  const CD_ICONOS = {
    coins:   '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 6v12M9 9.5c0-1.4 1.3-2.5 3-2.5s3 1 3 2.2-1.1 1.8-3 2.3-3 1.1-3 2.3 1.3 2.2 3 2.2 3-1.1 3-2.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    scrap:   '<svg viewBox="0 0 24 24"><path d="M4 14 9 4l3 2 3-2 5 10-4 2 2 6H6l2-6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    gear:    '<svg viewBox="0 0 24 24"><path d="M12 2 5 6v6c0 5 3 8.5 7 10 4-1.5 7-5 7-10V6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 12.5 11 14.5 15.5 9.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    grenade: '<svg viewBox="0 0 24 24"><circle cx="12" cy="14" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7V4M9 4h6M14 4l2-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };
  function showDemoComplete(){
    running = false;
    firing = false;
    stopBossMusic();
    if (typeof stopAmbientMelody === 'function') stopAmbientMelody();

    // recompensas: todas salen de sistemas que YA existen y ya
    // corrieron en bossDefeated() (monedas, chatarra, mejora al azar)
    // — no se inventa nada nuevo, sólo se muestra bien.
    const arsenalRes = (typeof ARSENAL !== 'undefined') ? ARSENAL.awardRun(score, wave, coins) : null;
    const chatarraTotal = (arsenalRes && arsenalRes.total) || 0;
    const monedasGanadas = 200; // mismo valor que suma bossDefeated()

    overlay.classList.remove('hidden');
    overlay.innerHTML = `
      <div id="demoCompleteBadge" style="display:none"></div>
      <div class="chapterDone">
        <div class="cdEyebrow">PROTOCOLO ÚLTIMA LÍNEA — SECTOR 7</div>
        <h2 class="cdTitle">CAPÍTULO 1 COMPLETADO</h2>
        <div class="cdSubtitle">¡Has sobrevivido a todas las oleadas!</div>

        <div class="cdStats">
          <div><b>${score}</b>PUNTAJE</div>
          <div><b>${wave}</b>OLEADAS</div>
        </div>

        <div class="cdRewardsLabel">RECOMPENSAS</div>
        <div class="cdRewards">
          <div class="cdReward coins">
            ${CD_ICONOS.coins}
            <div class="cdVal">+${monedasGanadas}</div>
            <div class="cdLabel">MONEDAS</div>
          </div>
          <div class="cdReward scrap">
            ${CD_ICONOS.scrap}
            <div class="cdVal">+${chatarraTotal}</div>
            <div class="cdLabel">CHATARRA</div>
          </div>
          <div class="cdReward gear">
            ${CD_ICONOS.gear}
            <div class="cdVal">NUEVA</div>
            <div class="cdLabel">MEJORA</div>
          </div>
          <div class="cdReward grenade locked">
            ${CD_ICONOS.grenade}
            <div class="cdVal">CAP. 2</div>
            <div class="cdLabel">ARROJADIZOS</div>
          </div>
        </div>

        <div class="cdChapterNext">
          <div class="cdNextLabel">A CONTINUACIÓN</div>
          <div class="cdNextTitle">CAPÍTULO 2 — SIN CURA</div>
        </div>

        <button class="cdContinueBtn" id="startBtn">CONTINUAR</button>
      </div>
    `;
    document.getElementById('startBtn').addEventListener('click', () => {
      overlay.classList.add('hidden');
      // el jefe ya cayó: la nueva partida arranca directo en el
      // capítulo 2 (oleada 26), no reinicia a la 1 — antes "continuar"
      // llamaba a initGame() sin argumento y eso siempre volvía al
      // capítulo 1 sin importar que se hubiera derrotado al jefe.
      initGame(26);
    });
  }

  document.getElementById('startBtn').addEventListener('click', () => {
    overlay.classList.add('hidden');
    initGame();
  });

  resize();

  running = false;

  setupState();

  // El escenario de la calzada (grietas, parches, gravilla) se genera en
  // setupState() a partir de la profundidad del asfalto. Si en el primer
  // cálculo la hoja de estilos aún no estaba aplicada, esa profundidad
  // sale mal y el detalle queda amontonado arriba. Se vuelve a medir en
  // cuanto el navegador termina de asentar la maqueta y, sólo si cambió,
  // se rehace — así no se pierde nada de la partida ni se rehace de balde.
  setTimeout(() => {
    const antes = groundY;
    resize();
    if (groundY !== antes && !running) setupState();
  }, 60);

  requestAnimationFrame(loop);