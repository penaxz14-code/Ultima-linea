/* ============================================================
   ÚLTIMA LÍNEA — ARROJADIZOS (granada y molotov)
   ------------------------------------------------------------
   Para existir en una partida hace falta UNA sola cosa: estar
   desbloqueado CON CHATARRA y puesto en una de las 2 ranuras del
   Arsenal (arsenal.js, igual que un arma) — se pregunta con
   ARSENAL.isObjetoEquipped('granada'/'molotov'). Si arsenal.js no
   cargó, o el jugador nunca lo desbloqueó ahí, el arrojadizo
   correspondiente simplemente no existe esta partida (reserva
   máxima 0, oculto del HUD y los botones) — en CUALQUIER capítulo,
   incluido el 1. No hay acoplamiento con la oleada: un jugador
   nuevo que todavía no juntó chatarra para desbloquearlo (lo que en
   la práctica pide haber jugado bastante, más de lo que da una
   sola partida corta) simplemente no lo tiene equipado, así que no
   hace falta bloquearlo también por capítulo.
   La reserva EN CURSO (cuántas te quedan ahora) y los cooldowns sí
   son de esta partida — se reinician en cada setupState() como la
   munición — pero el TOPE de esa reserva y el multiplicador de daño
   salen del nivel comprado en el Arsenal (ARSENAL.objCapacidad(id) /
   ARSENAL.objDanoMult(id)), igual que weapons.js lee
   ARSENAL.weaponDamageMult(w) para las armas de fuego.

   OJO con los nombres: acá y en shop.js/enemies.js se usa 'grenade'
   (inglés) como tipo de arma para el daño; arsenal.js guarda el
   mismo objeto bajo el id 'granada' (heredado de su catálogo). El
   puente entre los dos vive en grenadeUnlocked()/resetThrowables()
   de este archivo — molotov se llama igual en los dos lados.

   Daño: en vez de inventar una tabla de daño paralela, se arma
   una "bala" sintética {wep, damage, y, vx} y se la pasa a
   resolveBodyHit() (enemies.js) — la misma función que resuelve
   un disparo de cuerpo normal. Así heredamos gratis: puntaje,
   monedas, sangre, empuje, sonido, y el enganche con las mejoras
   de UPG.damage()/UPG.coins(). Igual que ya hace bomersExplode()
   con el reventón del Bomers, pero pasando por el camino común en
   vez de tocar bodyHp a mano.

   Física del lanzamiento: mismo cálculo de parábola que ya usa
   spawnBolt() (enemies.js) para el escupitajo del Escupidor —
   punto de partida, punto de llegada y duración fijan vx/vy con
   gravedad constante.
   ============================================================ */

// ---- reserva del jugador (el TOPE sale del Arsenal, ver resetThrowables) ----
let grenadeCount = 0, grenadeMax = 0;
let molotovCount = 0, molotovMax = 0;

// ---- lanzamiento ----
const THROW_RANGE = { grenade: 340, molotov: 300 };
const THROW_GRAVITY = 900;
const THROW_SPEED_X = 480;          // referencia para la duración del vuelo
const THROW_COOLDOWN = { grenade: 0.55, molotov: 0.6 };
let grenadeCd = 0, molotovCd = 0;

// ---- granada: radio de estallido y daño con caída desde el centro ----
const GRENADE_RADIUS = 140;
const GRENADE_DMG_CENTER = 9;
const GRENADE_DMG_EDGE = 3;

// ---- molotov: charco de fuego que queda ardiendo ----
const MOLOTOV_ZONE_R = 95;
const MOLOTOV_DURATION = 4.5;
const MOLOTOV_TICK = 0.35;
const MOLOTOV_TICK_DMG = 2;

let thrown = [];       // proyectiles en vuelo (granada o molotov)
let fireZones = [];    // charcos de molotov ya prendidos en el suelo
// destello de impacto: un anillo de luz que crece y se apaga rápido, tanto
// en la explosión de la granada como en el prendido del molotov. Sin esto
// el golpe se sentía chico — un choque de partículas y ya, difícil de ver
// entre el caos de zombies en pantalla. Vive aparte de "particles" (que
// tienen gravedad y son puntitos) porque esto es un glow radial plano.
let blasts = [];

// única condición: desbloqueado y equipado en el Arsenal — ver la nota
// de arriba. Vale para cualquier capítulo, no sólo el 2.
function grenadeUnlocked(){
  return typeof ARSENAL !== 'undefined' && ARSENAL.isObjetoEquipped('granada');
}
function molotovUnlocked(){
  return typeof ARSENAL !== 'undefined' && ARSENAL.isObjetoEquipped('molotov');
}

function resetThrowables(){
  grenadeMax = grenadeUnlocked() ? ((typeof ARSENAL !== 'undefined') ? ARSENAL.objCapacidad('granada') : 2) : 0;
  molotovMax = molotovUnlocked() ? ((typeof ARSENAL !== 'undefined') ? ARSENAL.objCapacidad('molotov') : 2) : 0;
  // se arranca con la reserva llena, igual que la munición
  grenadeCount = grenadeMax;
  molotovCount = molotovMax;
  grenadeCd = 0; molotovCd = 0;
  thrown.length = 0;
  fireZones.length = 0;
  blasts.length = 0;
  updateThrowHUD();
}

function addGrenadeStock(){ grenadeCount = Math.min(grenadeMax, grenadeCount + 1); updateThrowHUD(); }
function addMolotovStock(){ molotovCount = Math.min(molotovMax, molotovCount + 1); updateThrowHUD(); }

// ---- apunta al centro de la acumulación más densa que haya en el
// alcance y en la dirección hacia la que apuntás, en vez de tirar
// siempre a la distancia máxima. Es justo lo que hace falta para
// "limpiar acumulaciones": el proyectil busca solo el bulto más
// grande de zombies en vez de exigir puntería quirúrgica. ----
function pickThrowTarget(dirX, maxRange, aoeR){
  const candidatos = zombies.filter(z => {
    if (z.dead || z.dying) return false;
    const rel = (z.x - player.x) * dirX;
    return rel > 20 && rel <= maxRange;
  });
  if (!candidatos.length) return player.x + dirX*maxRange;
  let mejor = candidatos[0], mejorPeso = -1;
  candidatos.forEach(c => {
    const peso = candidatos.reduce((n, o) => n + (Math.abs(o.x - c.x) <= aoeR ? 1 : 0), 0);
    if (peso > mejorPeso){ mejorPeso = peso; mejor = c; }
  });
  return mejor.x;
}

function throwOrigin(){
  return { x: player.x, y: groundY + GROUND_DEPTH_OFFSET - player.h*0.55 };
}

function launchThrow(kind, range, aoeR){
  const dirX = aimDX >= 0 ? 1 : -1;
  const o = throwOrigin();
  const targetX = pickThrowTarget(dirX, range, aoeR);
  const targetY = groundY + GROUND_DEPTH_OFFSET;
  const dx = targetX - o.x;
  const dur = Math.max(0.42, Math.abs(dx)/THROW_SPEED_X);
  const vx = dx/dur;
  const vy = (targetY - o.y - 0.5*THROW_GRAVITY*dur*dur)/dur;
  thrown.push({ kind, x:o.x, y:o.y, vx, vy, t:0, dur, trail:[], rot:0, dead:false });
  if (typeof playThrowSound === 'function') playThrowSound();
}

function throwGrenade(){
  if (!running || paused || inShop) return;
  if (!grenadeUnlocked()) return;
  if (grenadeCd > 0 || grenadeCount <= 0) return;
  grenadeCount--;
  grenadeCd = THROW_COOLDOWN.grenade;
  launchThrow('grenade', THROW_RANGE.grenade, GRENADE_RADIUS);
  updateThrowHUD();
}

function throwMolotov(){
  if (!running || paused || inShop) return;
  if (!molotovUnlocked()) return;
  if (molotovCd > 0 || molotovCount <= 0) return;
  molotovCount--;
  molotovCd = THROW_COOLDOWN.molotov;
  launchThrow('molotov', THROW_RANGE.molotov, MOLOTOV_ZONE_R);
  updateThrowHUD();
}

// multiplicador de daño comprado con chatarra (nivel del Arsenal);
// 1 si arsenal.js no cargó o el objeto todavía está en nivel 1
function objDanoMultSafe(id){
  return (typeof ARSENAL !== 'undefined') ? ARSENAL.objDanoMult(id) : 1;
}

function spawnBlast(x, y, rgb, rMax, dur){
  blasts.push({ x, y, rgb, rMax, dur, t: 0 });
}

// ---- estallido de la granada: daño en radio con caída desde el
// centro, bypassea casco/escudo igual que ya hace bomersExplode()
// — el golpe de una explosión no distingue blindaje. ----
function explodeGrenade(x, y){
  if (typeof bossShake === 'function') bossShake(0.24, 8);
  if (typeof playExplosionSound === 'function') playExplosionSound();
  spawnBlast(x, y, '255,214,140', GRENADE_RADIUS*0.95, 0.4);
  if (typeof spawnParticles === 'function'){
    // núcleo blanco-amarillo bien breve: es lo que da el "flash" del
    // estallido, encima de las dos capas de partículas de siempre
    spawnParticles(x, y, '#fff2c8', 8, 90);
    spawnParticles(x, y, '#ffb020', 26, 220);
    spawnParticles(x, y, '#ff6b2a', 20, 190);
  }
  if (typeof spawnChunks === 'function') spawnChunks(x, y, '#3a3a3a', 12, 190);

  const mult = objDanoMultSafe('granada');
  zombies.forEach(z => {
    if (z.dead || z.dying) return;
    const dist = Math.abs(z.x - x);
    if (dist > GRENADE_RADIUS) return;
    const frac = 1 - Math.min(1, dist/GRENADE_RADIUS);
    const dmg = (GRENADE_DMG_EDGE + (GRENADE_DMG_CENTER - GRENADE_DMG_EDGE)*frac) * mult;
    const synthBullet = { wep:'grenade', damage: dmg, y, vx: (z.x >= x ? 1 : -1) };
    if (typeof resolveBodyHit === 'function') resolveBodyHit(z, synthBullet);
  });
}

// ---- el molotov no revienta: prende un charco que se queda ardiendo ----
function igniteMolotov(x){
  const y = groundY + GROUND_DEPTH_OFFSET - 8;
  if (typeof playFireballSound === 'function') playFireballSound();
  spawnBlast(x, y, '255,170,70', MOLOTOV_ZONE_R*0.85, 0.32);
  if (typeof spawnParticles === 'function'){
    spawnParticles(x, y, '#fff2c8', 5, 70);
    spawnParticles(x, y, '#ffb020', 22, 190);
    spawnParticles(x, y, '#ff6b2a', 16, 160);
  }
  if (typeof spawnChunks === 'function') spawnChunks(x, y, '#3a2a1a', 8, 130);
  fireZones.push({ x, r: MOLOTOV_ZONE_R, t: MOLOTOV_DURATION, max: MOLOTOV_DURATION, tick: 0, seed: Math.random()*10 });
}

function updateThrown(dt){
  thrown.forEach(p => {
    p.trail.push({ x:p.x, y:p.y });
    if (p.trail.length > 6) p.trail.shift();
    p.t += dt;
    p.x += p.vx*dt;
    p.y += p.vy*dt;
    p.vy += THROW_GRAVITY*dt;
    p.rot += dt*11;
    const suelo = groundY + GROUND_DEPTH_OFFSET;
    if (p.y >= suelo || p.t >= p.dur + 0.08){
      p.dead = true;
      if (p.kind === 'grenade') explodeGrenade(p.x, suelo);
      else igniteMolotov(p.x);
    }
  });
  if (typeof compact === 'function') compact(thrown, p => !p.dead);
  else thrown = thrown.filter(p => !p.dead);
}

function updateFireZones(dt){
  const gl = groundY + GROUND_DEPTH_OFFSET;
  fireZones.forEach(fz => {
    fz.t -= dt;
    fz.tick -= dt;
    if (fz.tick <= 0){
      fz.tick = MOLOTOV_TICK;
      const dmg = MOLOTOV_TICK_DMG * objDanoMultSafe('molotov');
      zombies.forEach(z => {
        if (z.dead || z.dying) return;
        if (Math.abs(z.x - fz.x) > fz.r) return;
        const synthBullet = { wep:'molotov', damage: dmg, y: gl - z.h*0.4, vx: (z.x >= fz.x ? 1 : -1) };
        if (typeof resolveBodyHit === 'function') resolveBodyHit(z, synthBullet);
      });
    }
    // brasas subiendo: reusa el mismo array de partículas que ya
    // usan las columnas de fuego del jefe (updateBossHazards)
    if (typeof embers !== 'undefined' && Math.random() < 0.35){
      embers.push({
        x: fz.x + (Math.random()-0.5)*fz.r*1.5, y: gl - 4,
        vx: (Math.random()-0.5)*20, vy: -50 - Math.random()*55,
        life: 0.5 + Math.random()*0.4, maxLife: 0.9, size: 1.4 + Math.random()*1.6
      });
    }
  });
  if (typeof compact === 'function') compact(fireZones, fz => fz.t > 0);
  else fireZones = fireZones.filter(fz => fz.t > 0);
}

function updateBlasts(dt){
  blasts.forEach(bl => { bl.t += dt; });
  if (typeof compact === 'function') compact(blasts, bl => bl.t < bl.dur);
  else blasts = blasts.filter(bl => bl.t < bl.dur);
}

function updateThrowables(dt){
  if (grenadeCd > 0) grenadeCd = Math.max(0, grenadeCd - dt);
  if (molotovCd > 0) molotovCd = Math.max(0, molotovCd - dt);
  updateThrown(dt);
  updateFireZones(dt);
  updateBlasts(dt);
}

// ============================================================
// DIBUJO
// ============================================================

// escala del sprite en vuelo: 1.7x el tamaño original. Eran 7x7 (granada)
// y 5x8 (molotov) — a la velocidad y distancia a la que vuelan, del
// tamaño real de un proyectil, se perdían contra el fondo. No es un
// cambio de balance (el radio de daño no se toca, sólo lo que se dibuja).
const THROW_SPRITE_SCALE = 1.7;

function drawThrownProjectiles(){
  thrown.forEach(p => {
    const isFire = p.kind === 'molotov';
    const rgb = isFire ? '255,140,50' : '190,215,120';
    // halo constante bajo el proyectil: aparte de la estela, así se lo
    // ve incluso en el instante inicial del lanzamiento, sin estela aún
    if (typeof drawGlow === 'function'){
      drawGlow(isFire ? 'thrGlowFire' : 'thrGlowFrag', rgb, p.x, p.y, isFire ? 22 : 17, isFire ? 0.55 : 0.4);
    }
    if (p.trail.length > 1){
      ctx.save();
      for (let i=0;i<p.trail.length-1;i++){
        const p0 = p.trail[i], p1 = p.trail[i+1];
        const alpha = (i+1)/p.trail.length * (isFire ? 0.65 : 0.4);
        ctx.strokeStyle = `rgba(${rgb},${alpha})`;
        ctx.lineWidth = (isFire ? 6.5 : 3.6) * ((i+1)/p.trail.length);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(THROW_SPRITE_SCALE, THROW_SPRITE_SCALE);
    if (isFire){
      ctx.shadowColor = '#ff9a2a';
      ctx.shadowBlur = 20;
      // vidrio (más claro, con el líquido adentro insinuado) en vez de un
      // rectángulo liso — sigue leyéndose como "botella" a este tamaño
      ctx.fillStyle = '#6b4520';
      ctx.fillRect(-3, -5.5, 6, 9);
      ctx.fillStyle = '#a85a24';
      ctx.fillRect(-2.4, -3.5, 4.8, 6.5);
      ctx.fillStyle = '#4a2f14';
      ctx.fillRect(-1.6, -6.5, 3.2, 1.6);
      // llama de dos capas: núcleo brillante + halo más grande detrás
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath(); ctx.arc(0, -7.4, 4.4, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath(); ctx.arc(0, -7.4, 2.2, 0, Math.PI*2); ctx.fill();
    } else {
      ctx.shadowColor = '#7dff4d';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#5a6e40';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = '#3a4626';
      // muescas de fragmentación, más marcadas al ser más grande el cuerpo
      ctx.fillRect(-5, -1, 10, 1.4);
      ctx.fillRect(-1, -5, 1.4, 10);
      ctx.fillStyle = '#8a8f7a';
      ctx.fillRect(-1.4, -7.8, 2.8, 3);
      ctx.strokeStyle = '#c8cdb8';
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(0, -8, 2, Math.PI*0.15, Math.PI*0.95); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.restore();
  });
}

// destello de impacto: anillo de luz que crece rápido y se apaga —
// ver la nota junto a "blasts" más arriba.
function drawBlasts(){
  blasts.forEach(bl => {
    const frac = Math.min(1, bl.t / bl.dur);
    const r = bl.rMax * Math.sqrt(frac);          // crece rápido al principio, frena al final
    const alpha = (1 - frac) * 0.85;
    if (typeof drawGlow === 'function') drawGlow('thrBlast', bl.rgb, bl.x, bl.y, r, alpha);
    // aro fino encima del glow: le da un borde nítido al destello en vez
    // de quedar como una mancha difusa nada más
    ctx.save();
    ctx.strokeStyle = `rgba(${bl.rgb},${alpha*0.9})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(bl.x, bl.y, r*0.7, 0, Math.PI*2);
    ctx.stroke();
    ctx.restore();
  });
}

function drawFireZones(){
  if (!fireZones.length) return;
  const gl = groundY + GROUND_DEPTH_OFFSET;
  const t = performance.now()*0.001;
  fireZones.forEach(fz => {
    const fade = Math.min(1, fz.t/0.6);
    if (typeof drawPixelPool === 'function' && typeof FIRE_RAMP !== 'undefined'){
      drawPixelPool(fz.x, gl, fz.r, fade, fz.seed, t, FIRE_RAMP);
    }
  });
  fireZones.forEach(fz => {
    if (typeof drawFireColumn === 'function' && typeof groundLevel === 'function'){
      const flick = 0.7 + 0.3*Math.sin(t*10 + fz.seed);
      drawFireColumn(fz.x, groundLevel(), 24*flick, fz.r*0.48, fz.seed, t);
    }
  });
}

// ============================================================
// HUD y botones — mismo patrón que updateDashButtonUI() (ui.js)
// ============================================================

// visible independiente por tipo: podés tener sólo la granada
// equipada y no el molotov (o viceversa), así que cada uno muestra u
// oculta su propia fila de HUD y sus propios botones
const throwUIState = {
  gVisible: null, mVisible: null,
  grenadeLabel: null, molotovLabel: null,
  grenadeDisabled: null, molotovDisabled: null
};

function updateThrowHUD(){
  const gVisible = grenadeUnlocked();
  const mVisible = molotovUnlocked();

  if (gVisible !== throwUIState.gVisible){
    const row1 = document.getElementById('grenadeHudRow');
    if (row1) row1.classList.toggle('hidden', !gVisible);
    ['btnGrenade','btnGrenadeMobile'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('hidden', !gVisible);
    });
    throwUIState.gVisible = gVisible;
  }
  if (mVisible !== throwUIState.mVisible){
    const row2 = document.getElementById('molotovHudRow');
    if (row2) row2.classList.toggle('hidden', !mVisible);
    ['btnMolotov','btnMolotovMobile'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('hidden', !mVisible);
    });
    throwUIState.mVisible = mVisible;
  }

  if (gVisible){
    const gVal = document.getElementById('grenadeVal');
    if (gVal) gVal.textContent = grenadeCount;
    const gDisabled = grenadeCd > 0 || grenadeCount <= 0;
    const gLabel = grenadeCd > 0 ? Math.ceil(grenadeCd*10)/10 + 's' : String(grenadeCount);
    if (gDisabled !== throwUIState.grenadeDisabled || gLabel !== throwUIState.grenadeLabel){
      ['btnGrenade','btnGrenadeMobile'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.disabled = gDisabled;
        const lbl = el.querySelector('.thrCount');
        if (lbl) lbl.textContent = gLabel;
      });
      throwUIState.grenadeDisabled = gDisabled;
      throwUIState.grenadeLabel = gLabel;
    }
  }

  if (mVisible){
    const mVal = document.getElementById('molotovVal');
    if (mVal) mVal.textContent = molotovCount;
    const mDisabled = molotovCd > 0 || molotovCount <= 0;
    const mLabel = molotovCd > 0 ? Math.ceil(molotovCd*10)/10 + 's' : String(molotovCount);
    if (mDisabled !== throwUIState.molotovDisabled || mLabel !== throwUIState.molotovLabel){
      ['btnMolotov','btnMolotovMobile'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.disabled = mDisabled;
        const lbl = el.querySelector('.thrCount');
        if (lbl) lbl.textContent = mLabel;
      });
      throwUIState.molotovDisabled = mDisabled;
      throwUIState.molotovLabel = mLabel;
    }
  }
}
