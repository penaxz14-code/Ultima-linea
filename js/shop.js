let coins = 0;

let ammoLevel = 0, reloadLevel = 0;

  // Escopeta y metralleta ya NO se compran acá: si están equipadas en
  // el Arsenal (arsenal.js, progreso persistente pagado con chatarra),
  // llegan puestas desde el arranque de la partida (ver setupState() en
  // game.js). La tienda se queda con lo que sí tiene sentido comprar
  // otra vez cada partida: consumibles y mejoras de esta corrida.
  const SHOP_ITEMS = [
    { id:'ammo', name:'Cargador ampliado', desc:'+3 munición máx.', base:17, level:0, max:4 },
    { id:'reload', name:'Recarga veloz', desc:'Recarga aún más rápido', base:18, level:0, max:4 },
    { id:'medkit', name:'Botiquín', desc:'+25 de vida', base:12, level:0, max:null },
    { id:'dash', name:'Dash esquiva', desc:'Invulnerable un instante, cooldown baja con las oleadas', base:60, level:0, max:1 },
    // ---- consumibles: se activan al comprarlos, duran un rato y se acaban ----
    { id:'adrenaline', name:'ADRENALINA', desc:'+50% daño 8s. Después, bajón: -30% recarga 4s.', base:35, level:0, max:null, consumable:true },
    { id:'acid', name:'ÁCIDO CORROSIVO', desc:'6s: tus balas disuelven cascos y escudos (+150% daño a blindaje).', base:32, level:0, max:null, consumable:true },
    { id:'regen', name:'REGENERACIÓN URGENTE', desc:'Recuperás vida sola durante 8s.', base:40, level:0, max:null, consumable:true },
    // ---- arrojadizos: sólo aparecen si están desbloqueados y equipados
    // en el Arsenal (ver itemDisponible) — precio fijo por unidad, tope = la reserva máxima
    // de throwables.js. No usan 'level' para el precio: si escalara como
    // ammo/reload, quedarías sin poder reponer en cuanto compraras varias
    // veces seguidas aunque ya las hubieras gastado en el campo.
    { id:'grenade', name:'GRANADA DE FRAGMENTACIÓN', desc:'Arrasa lo que tengas encima. Alcance y radio limitados.', base:22, stock:true },
    { id:'molotov', name:'MOLOTOV', desc:'Prende un charco: quien lo pise, arde un rato.', base:26, stock:true }
  ];

  // reserva actual / máxima de un arrojadizo — viven en throwables.js
  function stockNow(id){ return id === 'grenade' ? grenadeCount : molotovCount; }
  function stockMax(id){ return id === 'grenade' ? grenadeMax : molotovMax; }

  function itemCost(item){
    // los consumibles tienen precio fijo: no son un nivel que sube, son
    // un uso que se repite. Si escalaran como ammo/reload, la tercera
    // adrenalina de la partida saldría carísima sin razón para serlo.
    if (item.consumable) return item.base;
    // los arrojadizos también son precio fijo por unidad — ver la nota
    // junto a su ficha en SHOP_ITEMS.
    if (item.stock) return item.base;
    return Math.round(item.base * Math.pow(1.35, item.level));
  }

  function openShop(){
    paused = true;
    inShop = true;
    firing = false;
    overlay.classList.remove('hidden');
    overlay.classList.add('shopMode');
    renderShopHTML();
  }

  // ---- debug: adelantar a una oleada específica para probar mecánicas (temporal) ----
  function skipWave(){
    if (!running || inShop) return;
    const input = window.prompt('¿A qué oleada querés saltar?', wave + 1);
    if (input === null) return;
    const target = parseInt(input, 10);
    if (!Number.isFinite(target) || target < 1) return;
    wave = target;
    waveVal.textContent = wave;
    waveTimer = 20;
    playWaveSound();
    openShop();
    // el salto tiene que invocar al jefe igual que lo hace updateWave():
    // si no, saltar a la oleada 25 se la comía entera — el reloj seguía,
    // pasaba a la 26 y la comprobación `wave === BOSS_WAVE` no se cumplía
    // nunca más, dejando la partida sin jefe hasta reiniciar.
    if (wave === BOSS_WAVE && !bossActive()) spawnBoss();
  }

  function closeShop(){
    playClickSound();
    inShop = false;
    paused = false;
    overlay.classList.add('hidden');
    overlay.classList.remove('shopMode');
  }

  function buyItem(id){
    const item = SHOP_ITEMS.find(i => i.id === id);
    if (!item) return;
    if (!itemDisponible(item)) return;   // no se puede saltar el filtro del render
    // arrojadizos: tope por RESERVA ACTUAL, no por cantidad comprada en la
    // partida — si usara item.level/item.max como ammo/reload, en cuanto
    // compraras "max" veces te quedarías sin poder reponer aunque ya
    // hubieras tirado todas en el campo.
    if (item.stock){
      if (stockNow(id) >= stockMax(id)) return;
      const cost = itemCost(item);
      if (coins < cost) return;
      coins -= cost;
      if (id === 'grenade' && typeof addGrenadeStock === 'function') addGrenadeStock();
      if (id === 'molotov' && typeof addMolotovStock === 'function') addMolotovStock();
      coinVal.textContent = coins;
      playCoinSound();
      renderShopHTML();
      return;
    }
    if (!item.consumable && item.max !== null && item.level >= item.max) return;
    const cost = itemCost(item);
    if (coins < cost) return;
    coins -= cost;
    if (!item.consumable) item.level += 1;   // los consumibles no suben de nivel: se reactivan
    if (id === 'ammo'){
      ammoLevel = item.level;
      recomputeMaxAmmo();          // suma el nivel de tienda + el bono de mejoras
      ammo = maxAmmo;
      ammoVal.textContent = ammo;
      ammoVal.classList.remove('empty');
    } else if (id === 'reload'){
      reloadLevel = item.level;    // el bono de mejoras se suma en reloadTimeNow()
    } else if (id === 'medkit'){
      // el tope tiene que ser el máximo EFECTIVO (base + mejoras). Con
      // MAX_HEALTH fijo, si una mejora te había subido por encima de 100
      // el Math.min te la RECORTABA: el botiquín quitaba vida en vez de
      // darla. Y el ancho salía como "130%", desbordando la barra.
      const maxVida = (typeof UPG !== 'undefined') ? UPG.effectiveMaxHealth() : MAX_HEALTH;
      health = Math.min(maxVida, health + 25);
      healthInner.style.width = (health / maxVida * 100) + '%';
    } else if (id === 'dash'){
      hasDash = true;
    } else if (id === 'adrenaline'){
      if (typeof UPG !== 'undefined') UPG.startAdrenaline();
    } else if (id === 'acid'){
      if (typeof UPG !== 'undefined') UPG.startAcid();
    } else if (id === 'regen'){
      if (typeof UPG !== 'undefined') UPG.startRegen();
    }
    coinVal.textContent = coins;
    playCoinSound();
    renderShopHTML();
  }

  window.__shopBuy = buyItem;

  /* Los botones de compra responden a pointerdown, no a click.
     ------------------------------------------------------------------
     En iOS, tocar dos veces seguidas el mismo botón hacía zoom a la
     página, y `touch-action: manipulation` no siempre lo evita en
     Safari. La única defensa fiable es cancelar el touchend del segundo
     toque (input.js), pero eso cancela también el click sintetizado: por
     eso comprar rápido perdía uno de cada dos toques.

     Disparando en pointerdown la compra ya ocurrió antes de que haya
     nada que cancelar, así que las dos cosas conviven: no hay zoom y no
     se pierde ninguna pulsación. Es delegado sobre #overlay, que
     sobrevive a los renderShopHTML() que reescriben su contenido. */
  overlay.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('.gearBuy[data-buy]');
    if (!b || b.disabled) return;
    e.preventDefault();
    buyItem(b.dataset.buy);
  });

  const SHOP_ICONS = {
    ammo: '<svg viewBox="0 0 24 24" width="30" height="30"><rect x="8" y="1" width="8" height="5" fill="#ffd166"/><rect x="6" y="6" width="12" height="15" rx="2" fill="#e0a030" stroke="#7a4a10" stroke-width="1.4"/><line x1="9" y1="10" x2="9" y2="18" stroke="#7a4a10" stroke-width="1.2"/><line x1="12" y1="10" x2="12" y2="18" stroke="#7a4a10" stroke-width="1.2"/><line x1="15" y1="10" x2="15" y2="18" stroke="#7a4a10" stroke-width="1.2"/></svg>',
    reload: '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 4 A8 8 0 1 1 4.6 8.6" fill="none" stroke="#4deeea" stroke-width="2.6" stroke-linecap="round"/><polygon points="13,0 13,7 7,3.5" fill="#4deeea"/></svg>',
    medkit: '<svg viewBox="0 0 24 24" width="30" height="30"><rect x="2" y="6" width="20" height="15" rx="3" fill="#e8e2c9" stroke="#ff2d4e" stroke-width="1.6"/><rect x="10" y="9" width="4" height="9" fill="#ff2d4e"/><rect x="6.5" y="12" width="11" height="4" fill="#ff2d4e"/><rect x="7" y="3" width="10" height="3.5" rx="1" fill="#b0a888"/></svg>',
    shotgun: '<svg viewBox="0 0 24 24" width="34" height="34"><rect x="1" y="12" width="15" height="3" fill="#2a2a2e"/><rect x="13" y="10" width="8" height="2.4" fill="#151517"/><rect x="4" y="15" width="3" height="6" fill="#4a2410"/><rect x="18" y="10.8" width="2.4" height="1.4" fill="#ff3b30"/><rect x="1" y="12" width="15" height="1" fill="#6a6f75"/></svg>',
    smg: '<svg viewBox="0 0 24 24" width="34" height="34"><rect x="2" y="9" width="16" height="4" fill="#3a3d42"/><rect x="16" y="8.5" width="5" height="2" fill="#202224"/><rect x="6" y="13" width="3" height="7" fill="#151517"/><rect x="1" y="10.5" width="3" height="1.4" fill="#7a808a"/></svg>',
    dash: '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M13 1 L4 14 L11 14 L9 23 L20 9 L13 9 Z" fill="#6fd0ff" stroke="#1a4a66" stroke-width="1"/></svg>',
    // jeringa de inyector de campo: cuerpo, émbolo empujado, aguja y
    // una gota cayendo — se lee como "dosis de una sola vez"
    adrenaline: '<svg viewBox="0 0 24 24" width="34" height="34">' +
      '<rect x="9.5" y="1" width="3" height="3.4" fill="#8a1420"/>' +
      '<rect x="8.6" y="4.2" width="4.8" height="2" fill="#c8283a" stroke="#5a0e16" stroke-width="0.6"/>' +
      '<rect x="9" y="6.2" width="4" height="8.6" fill="#e8dcc4" stroke="#7a705a" stroke-width="0.8"/>' +
      '<rect x="9.9" y="7" width="1" height="7" fill="#ff3b4e"/>' +
      '<polygon points="9,14.8 13,14.8 11,20.6" fill="#c9c2ac" stroke="#5a5648" stroke-width="0.5"/>' +
      '<rect x="10.4" y="20.6" width="1.2" height="2.6" fill="#8fd8ff"/>' +
      '</svg>',
    // vial de ácido inclinado goteando sobre una placa metálica que se
    // corroe — comunica "disuelve blindaje" sin necesitar texto
    acid: '<svg viewBox="0 0 24 24" width="34" height="34">' +
      '<rect x="3" y="18" width="8" height="2.6" fill="#4a5048" stroke="#20241f" stroke-width="0.6"/>' +
      '<circle cx="7" cy="20.4" r="1.3" fill="#8fe030" opacity="0.85"/>' +
      '<g transform="rotate(-18 14 10)">' +
        '<rect x="12" y="2" width="4" height="3" fill="#5c6a4e"/>' +
        '<path d="M11.4 5 L16.6 5 L16 15.5 Q16 17.4 14 17.4 Q12 17.4 12 15.5 Z" fill="#9be04a" fill-opacity="0.55" stroke="#4a6a1e" stroke-width="0.9"/>' +
        '<rect x="11.9" y="9.5" width="4.2" height="6" fill="#c8f070" fill-opacity="0.6"/>' +
      '</g>' +
      '<circle cx="8.6" cy="15.2" r="0.9" fill="#c8f070"/>' +
      '</svg>',
    // botiquín con cruz y una flecha ascendente pulsando: distinto del
    // ícono fijo de "medkit" (caja plana), este se lee como un proceso
    // continuo, no un golpe único de vida
    regen: '<svg viewBox="0 0 24 24" width="34" height="34">' +
      '<circle cx="12" cy="12.5" r="9.5" fill="none" stroke="#3a6a3a" stroke-width="1.6" stroke-dasharray="4.2 3.4"/>' +
      '<rect x="9.6" y="7" width="4.8" height="11" fill="#8fe07a" stroke="#2f5a2a" stroke-width="0.8"/>' +
      '<rect x="6.5" y="10.6" width="11" height="4.8" fill="#8fe07a" stroke="#2f5a2a" stroke-width="0.8"/>' +
      '<polygon points="12,0.6 14.4,4.4 9.6,4.4" fill="#c8ffb0"/>' +
      '</svg>',
    // granada de fragmentación: cuerpo ovalado con la trama de las
    // muescas, pasador y anilla arriba — silueta reconocible sin texto
    grenade: '<svg viewBox="0 0 24 24" width="34" height="34">' +
      '<circle cx="12" cy="14.5" r="7.4" fill="#4a5a34" stroke="#232c1a" stroke-width="1"/>' +
      '<path d="M6.4 11.4 L17.6 17.6 M6.4 17.6 L17.6 11.4 M12 7.6 V21.4 M5.4 14.5 H18.6" stroke="#232c1a" stroke-width="0.8" opacity="0.55"/>' +
      '<rect x="10.4" y="3.4" width="3.2" height="3.4" fill="#7a808a" stroke="#3a3d42" stroke-width="0.6"/>' +
      '<path d="M9.6 3.6 Q12 0.6 14.4 3.6" fill="none" stroke="#9a9fa8" stroke-width="1.3"/>' +
      '</svg>',
    // molotov: botella inclinada con líquido y un trapo prendido arriba
    molotov: '<svg viewBox="0 0 24 24" width="34" height="34">' +
      '<g transform="rotate(-14 12 13)">' +
        '<rect x="9.4" y="3" width="3.4" height="3.4" fill="#8a5a2a"/>' +
        '<path d="M8.6 6.4 L15.4 6.4 L14 20.2 Q14 22 12 22 Q10 22 10 20.2 Z" fill="#8fbf5a" fill-opacity="0.5" stroke="#3a5a24" stroke-width="0.9"/>' +
        '<rect x="8.9" y="12" width="6.2" height="8" fill="#c8e090" fill-opacity="0.6"/>' +
      '</g>' +
      '<path d="M11 1.4 Q10 3.6 12 4.4 Q10.6 5.4 11.6 7" fill="none" stroke="#ff9a2a" stroke-width="1.5" stroke-linecap="round"/>' +
      '<path d="M12.6 1.8 Q12 3.2 13.4 3.8" fill="none" stroke="#ffd35a" stroke-width="1.1" stroke-linecap="round"/>' +
      '</svg>'
  };

  // ---- render: sólo maquetado; la lógica de arriba no cambia ----
  // dos juegos de consejos: los del capítulo 1 hablan de la calle y sus
  // enemigos, los del 2 del hospital y los suyos. Mostrar "el tanque
  // explota al morir" en la oleada 38 no ayudaba a nadie.
  const SHOP_TIPS_CAP1 = [
    'Combiná daño y supervivencia para llegar más lejos.',
    'Volarles los pies los deja arrastrándose por el asfalto.',
    'Al corredor, primero el casco: dos tiros y cae.',
    'Al antidisturbios apuntale a los pies y pierde el escudo.',
    'Guardá monedas antes de la 20: el tanque explota al morir.',
    'La escopeta gasta 2 balas por disparo. Mirá el cargador.'
  ];

  const SHOP_TIPS_CAP2 = [
    'El rifle atraviesa tres cuerpos: esperá a que se pongan en fila.',
    'Con el rifle, un tiro abre el casco que a la pistola le cuesta siete.',
    'Los Rastreros salen del suelo y te cercan: no dejes que te rodeen.',
    'El bomers explota igual aunque lo mates. Elegí dónde cae.',
    'En el pasillo largo mandan el rifle y la distancia. De cerca, la escopeta.',
    'Las balas se quedan en el techo del hospital. No dispares hacia arriba.'
  ];

  function shopTips(){
    return (typeof enHospital === 'function' && enHospital()) ? SHOP_TIPS_CAP2 : SHOP_TIPS_CAP1;
  }

  /* Aviso del pie: lo que viene a continuación en ESTE capítulo. Antes
     decía siempre "el jefe aparece en la oleada 25", que a partir de la 26
     ya era falso y encima no avisaba de nada de lo que sí llegaba. */
  function shopAviso(){
    const hitos = [
      { w: (typeof BOSS_WAVE !== 'undefined' ? BOSS_WAVE : 25), txt: 'El jefe aparece en la oleada 25.' },
      { w: 30, txt: 'Oleada 30: los Rastreros brotan del suelo y te cercan.' },
      { w: 35, txt: 'Oleada 35: aparece el Pastor.' },
      { w: 40, txt: 'Oleada 40: La Arpía te traba el arma con su grito.' }
    ];
    const prox = hitos.find(h => h.w >= wave);
    return prox ? prox.txt : 'No queda nada anunciado. Aguantá lo que puedas.';
  }

  function shopWing(side){
    if (window.UPG) return side === 'l' ? UPG.WING_L : UPG.WING_R;
    return '';
  }

  // si js/upgrades.js no cargó, las columnas quedarían en blanco:
  // mejor decirlo en pantalla que dejar dos huecos negros
  function perksMissingPanel(where){
    return `
      <section class="ulPanel perksMissing">
        <header class="panelHead"><span class="headRule"></span><h3>MÓDULO NO CARGADO</h3><span class="headRule"></span></header>
        <p>No se encontró <b>js/upgrades.js</b>, así que el panel de ${where} no puede dibujarse.</p>
        <p class="hint">Revisá que el archivo exista y que index.html tenga
        <b>&lt;script src="js/upgrades.js"&gt;&lt;/script&gt;</b> antes de <b>js/shop.js</b>.</p>
      </section>`;
  }

  // Ya no hay armas que comprar acá (llegan puestas desde el Arsenal,
  // ver setupState() en game.js): todo lo que queda en SHOP_ITEMS se
  // ofrece siempre. Se deja la función para no tener que tocar los dos
  // puntos que la llaman si el día de mañana vuelve a hacer falta filtrar.
  function itemDisponible(item){
    // granada y molotov: sólo se ofrecen si están desbloqueados CON
    // CHATARRA y equipados en el Arsenal (arsenal.js) — igual que una
    // ranura de arma vacía no aparece en la tienda para comprar munición
    // de algo que no llevás puesto. grenadeUnlocked()/molotovUnlocked()
    // (throwables.js) hacen exactamente esa pregunta.
    if (item.id === 'grenade') return typeof grenadeUnlocked === 'function' && grenadeUnlocked();
    if (item.id === 'molotov') return typeof molotovUnlocked === 'function' && molotovUnlocked();
    return true;
  }

  function renderShopItemsHTML(){
    return SHOP_ITEMS.filter(itemDisponible).map(item => {
      const cost = itemCost(item);
      const afford = coins >= cost;

      if (item.stock){
        const now = stockNow(item.id), max = stockMax(item.id);
        const full = now >= max;
        const label = full ? 'LLENO' : (cost + '¢');
        const disabled = (full || !afford) ? 'disabled' : '';
        const state = full ? ' maxed' : (afford ? '' : ' broke');
        return `
          <article class="gearRow${state}">
            <div class="gearIcon">${SHOP_ICONS[item.id] || ''}</div>
            <div class="gearInfo">
              <b>${item.name}</b>
              <span>${item.desc}</span>
              <span class="itemLvl">${now}/${max}</span>
            </div>
            <button type="button" class="gearBuy" ${disabled} data-buy="${item.id}">${label}</button>
          </article>`;
      }

      if (item.consumable){
        // los consumibles no tienen "nivel": se compran, se activan y
        // listo. Mientras estén corriendo, el botón lo dice en vez de
        // dejar comprar otra dosis encima sin necesidad.
        const activo = (typeof UPG !== 'undefined') ? UPG.buffSecondsLeft(item.id) : 0;
        const enFriaje = activo > 0;
        const label = enFriaje ? Math.ceil(activo) + 's' : (cost + '¢');
        const disabled = (enFriaje || !afford) ? 'disabled' : '';
        const state = enFriaje ? ' activo' : (afford ? '' : ' broke');
        return `
          <article class="gearRow consumible${state}">
            <div class="gearIcon">${SHOP_ICONS[item.id] || ''}</div>
            <div class="gearInfo">
              <b>${item.name}</b>
              <span>${item.desc}</span>
              <span class="itemTag">TEMPORAL</span>
            </div>
            <button type="button" class="gearBuy" ${disabled} data-buy="${item.id}">${label}</button>
          </article>`;
      }

      const maxed = item.max !== null && item.level >= item.max;
      const label = maxed ? 'MÁX' : (cost + '¢');
      const disabled = (maxed || !afford) ? 'disabled' : '';
      const state = maxed ? ' maxed' : (afford ? '' : ' broke');
      const lvl = item.max
        ? `<span class="itemLvl">Nv.${item.level}/${item.max}</span>`
        : (item.level ? `<span class="itemLvl">x${item.level}</span>` : '');
      return `
        <article class="gearRow${state}">
          <div class="gearIcon">${SHOP_ICONS[item.id] || ''}</div>
          <div class="gearInfo">
            <b>${item.name}</b>
            <span>${item.desc}</span>
            ${lvl}
          </div>
          <button type="button" class="gearBuy" ${disabled} data-buy="${item.id}">${label}</button>
        </article>`;
    }).join('');
  }

  function renderShopHTML(){
    const skull = window.UPG ? UPG.SKULL : '';
    const crest = window.UPG ? UPG.CREST : '';
    const tips = shopTips();
    const tip = tips[wave % tips.length];

    overlay.innerHTML = `
      <div class="shopScreen">

        <div class="shopBar">
          <div class="barSlot barLeft">
            <span class="barTag">DEPÓSITO DE CAMPAÑA</span>
            <span class="barSub">Cap. ${(window.UPG ? UPG.capituloActual() : 1)} · Oleada ${wave} · alto el fuego</span>
          </div>
          <div class="barSlot barCenter">
            <span class="barOrn">${crest}</span>
            <h2 class="shopTitle">EQUIPAMIENTO</h2>
          </div>
          <div class="barSlot barRight">
            <span class="barTag">MONEDAS DISPONIBLES</span>
            <span class="barCoins">${coins}<i>¢</i></span>
          </div>
        </div>

        <div class="shopBody">

          <div class="shopCol colLeft">
            <section class="ulPanel gearPanel">
              <header class="panelHead big">${shopWing('l')}<h3>TIENDA</h3>${shopWing('r')}</header>
              <div class="gearList">${renderShopItemsHTML()}</div>
            </section>
          </div>

          <div class="shopCol colCenter">${window.UPG ? UPG.renderCenter() : perksMissingPanel('mejoras')}</div>

          <div class="shopCol colRight">${window.UPG ? UPG.renderSide() : perksMissingPanel('mejoras activas')}</div>

        </div>

        <div class="shopFoot">
          <span class="footCrest">${crest}</span>
          <span class="footTip">
            <span class="tipStar"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.6"/><polygon points="12,4.4 14.1,10 20,10 15.2,13.6 17,19.4 12,15.9 7,19.4 8.8,13.6 4,10 9.9,10"/></svg></span>
            <b>Consejo:</b> ${tip}
          </span>
          <button type="button" id="shopContinue">CONTINUAR OLEADA</button>
          <span class="footWarn">${skull}${shopAviso()}</span>
        </div>

      </div>
    `;
    document.getElementById('shopContinue').addEventListener('pointerdown', (ev) => { ev.preventDefault(); closeShop(); });
    const maxAmmoEl = document.getElementById('maxAmmoVal');
    if (maxAmmoEl) maxAmmoEl.textContent = maxAmmo;
  }
