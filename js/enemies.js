let zombies, bolts;

let spawnTimer;

  const MAX_ALIVE_ZOMBIES = 6;

  const HEAD_HITS = 2;

  const BODY_HITS = 3;

  const HEAD_BAND = 35;

  const FOOT_BAND = 20;

  const HEAD_SLOW_MULT = 0.45;

  const FOOT_SLOW_MULT = 0.22;

  const SPITTER_STOP_DIST = 240;

  const ACID_GRAVITY = 550;

  // ---- umbrales de comportamiento táctico por oleada ----
  // el corredor NO tiene táctica: su identidad es la velocidad pura y el
  // casco. Meterle flanqueo lo volvía impredecible sin ser divertido.
  const TACTICS = {
    FORMATION_WAVE: 10,
    RANGED_COORD_WAVE: 15,
    RETREAT_WAVE: 20,
    // hasta la 11 el corredor es velocidad pura, que es como el jugador
    // lo aprende; a partir de aquí empieza a elegir el momento
    RUNNER_WINDOW_WAVE: 12,
    // las primeras oleadas son la escuela: ahí cruzar la horda sigue
    // siendo gratis. Desde la 5 (cuando entra el corredor) ya no.
    PURSUE_WAVE: 5
  };

  /* ============================================================
     BLINDAJE POR OLEADA — calibrado contra el daño del jugador
     ------------------------------------------------------------
     Daño por disparo SIN mejoras (ver getWeaponStats en weapons.js):
       pistola en rango  : 2      (3.85 disparos/s)
       escopeta en rango : 6      (3 perdigones x2, 2.85 disparos/s)
       metralleta        : 1      (~9.6 disparos/s)

     CORREDOR — casco medio, sube cada 4 oleadas. En la 25 son 4
     pistoletazos de casco + 3 de cabeza = 7 tiros. Con mejoras de daño
     a la cabeza y crítico baja a ~4. Ahí está el castigo por no
     prepararse: sin mejoras, gastás un cargador entero por corredor.

     ANTIDISTURBIOS — casco ESPECIAL, muchísimo más duro. En la 25 son
     7 pistoletazos solo para el casco. La ruta rentable es reventar el
     escudo (7) y rematar al torso con escopeta (3 disparos). Matarlo de
     cabeza sigue siendo posible, pero cuesta el doble — que es
     exactamente la decisión que queremos que el jugador tome.
     ============================================================ */
  /* ============================================================
     RASTRERO (crawler) — CAPÍTULO 2, enjambre que brota del suelo
     ------------------------------------------------------------
     No entra caminando por los bordes como el resto: sale DE LA TIERRA
     cerca del jugador, DE UNO EN UNO pero de forma constante, y no lo
     dispara el reloj de aparición normal sino MATAR ZOMBIES — cada muerte
     tiene una probabilidad de abrir la siguiente aparición. Cada una
     elige su lado y su distancia por separado, así van saliendo repartidos
     por el mapa en vez de amontonarse todos del mismo lado.
     Sólo existe en el hospital y a partir de la oleada 30 (el capítulo 2
     arranca en la 26, así que aparece 5 oleadas después de entrar).
     Ver tryCrawlerBurst() / queueCrawlerBurst() / spawnCrawler().
     ============================================================ */
  const CRAWLER_WAVE_START = 30;            // oleada GLOBAL (la que ve el HUD)
  const CRAWLER_BURST_CHANCE = 0.55;        // por cada zombie común muerto
  // enfriamiento corto: el goteo tiene que sentirse continuo, no en tandas
  const CRAWLER_BURST_COOLDOWN_MIN = 0.7;
  const CRAWLER_BURST_COOLDOWN_MAX = 1.6;
  // de uno en uno: la presión viene de que no paran de salir, no de que
  // aparezca un grupo entero de golpe
  const CRAWLER_BURST_SIZE_MIN = 1;
  const CRAWLER_BURST_SIZE_MAX = 1;
  // radio de aparición: lo bastante ancho como para que salgan por sitios
  // distintos cada vez, y nunca encima del jugador
  const CRAWLER_DIST_MIN = 120;
  const CRAWLER_DIST_MAX = 400;
  const CRAWLER_TELEGRAPH_DUR = 0.42;       // grieta de aviso antes de que asome
  const CRAWLER_EMERGE_DUR = 0.85;          // trepando: no se mueve, no ataca, no recibe daño
  const CRAWLER_SCALE = 0.95;

  // ---- cerco: lo que los vuelve peligrosos en grupo ----
  // El que está en el lado hacia el que huyes acelera para cortarte la
  // salida en vez de perseguirte por detrás; el resto aprieta de frente.
  const CRAWLER_TAPON_BOOST = 1.28;
  // separación mínima entre ellos: sin esto se apilan en una sola columna
  // y el cerco no se ve — parecen un zombie con varias capas
  const CRAWLER_SEPARACION = 17;
  // cuánto se anticipan a tu movimiento al elegir hacia dónde ir
  const CRAWLER_ANTICIPACION = 0.45;
  // el jugador corre a 280 y un rastrero a ~68: si te alejas, los de atrás
  // se quedan colgados y el grupo se estira en una fila inofensiva. El
  // rezagado aprieta el paso para volver al cerco — sin pasarse, para que
  // huir siga sirviendo de algo.
  const CRAWLER_DIST_REZAGADO = 300;
  const CRAWLER_BOOST_REZAGADO = 1.3;

  /* ============================================================
     BOMERS — corredor explosivo (capítulo 2, desde la oleada 30)
     ------------------------------------------------------------
     Acecha lento sin mirarte. Cuando entras en su campo de visión
     chilla y esprinta en línea recta; al tenerte encima se para en
     seco, enciende la mecha y revienta. Matarlo NO desactiva la
     bomba: sólo decide dónde cae. La onda daña al jugador y también
     a los zombis de alrededor, y deja un charco del ácido verde.

     Sale MUCHO menos que el rastrero a propósito: uno solo ya
     cambia toda la oleada, y dos a la vez sería injusto.
     ============================================================ */
  const BOMERS_WAVE_START   = 30;
  const BOMERS_PESO         = 0.18;   // 18% de las apariciones del hospital
  const BOMERS_ENFRIA_MIN   = 8;      // segundos mínimos entre dos
  const BOMERS_ENFRIA_MAX   = 14;
  const BOMERS_VISTA        = 430;    // a esta distancia te detecta
  const BOMERS_LENTO        = 0.55;   // antes de verte
  const BOMERS_RAPIDO       = 3.0;    // después de verte
  const BOMERS_MECHA        = 0.45;   // se para en seco y arde: apenas da tiempo
  const BOMERS_RADIO        = 195;
  const BOMERS_DANO_CENTRO  = 48;   // de 100 de vida: casi la mitad
  const BOMERS_DANO_BORDE   = 16;
  const BOMERS_DANO_ZOMBIS  = 6;
  const BOMERS_ACIDO_T      = 4.5;
  const BOMERS_ACIDO_R      = 52;
  const BOMERS_SCALE        = 1.2;

  let bomersCd = 0;   // enfriamiento entre apariciones

  function hayBomersVivo(){
    for (let i=0;i<zombies.length;i++){
      const z = zombies[i];
      if (z.type === 'bomers' && !z.dead && !z.dying) return true;
    }
    return false;
  }

  /* ============================================================
     JAURÍA (perro) — CAPÍTULO 2
     ------------------------------------------------------------
     Sale del suelo IGUAL que el Rastrero (mismo aviso de grieta, mismo
     montículo, mismo z.emerging), pero no lo dispara matar zombies: lo
     saca EL PASTOR. Es mucho más rápido que cualquier otra cosa del
     juego y aguanta bastante más que el Rastrero, así que no se puede
     resolver a base de barrer: hay que apuntarles.
     Es un CUADRÚPEDO, así que no usa el ensamblaje cabeza+torso+par de
     piernas del resto: renderer.js lo dibuja con su propia rama.
     ============================================================ */
  const PERRO_SCALE        = 0.85;
  const PERRO_TELEGRAPH    = 0.5;    // aviso de tierra antes de salir
  const PERRO_EMERGE_DUR   = 0.5;    // sale más rápido que el rastrero
  const PERRO_VEL          = 3.1;    // el más rápido del juego (corredor = 2.1)
  const PERRO_DIST_MIN     = 130;    // dónde se abre el suelo, respecto al jugador
  const PERRO_DIST_MAX     = 360;
  const PERRO_SEPARACION   = 30;     // no se apilan en la misma columna
  const PERRO_ANTICIPACION = 0.42;   // apuntan a dónde VAS a estar
  const PERRO_TAPON_BOOST  = 1.22;   // el que te corta la huida acelera
  // Mordisco calibrado a mano: con 0,45 s y 7-10 de daño, tres perros te
  // mataban en 2,4 s desde vida llena — no había ventana ni para el dash.
  // Con estos valores un perro suelto sigue doliendo más que un rastrero
  // (que hace 8/s) y la jauría entera te deja unos 3 s: lo justo para
  // reventar uno con la escopeta y salir con el dash.
  const PERRO_MORDISCO     = 0.6;    // cadencia del mordisco
  const PERRO_DANO_MIN     = 5;
  const PERRO_DANO_MAX     = 8;

  /* ============================================================
     EL PASTOR (invocador) — CAPÍTULO 2, oleada 35
     ------------------------------------------------------------
     No te toca nunca. Se queda a distancia, saca perros del suelo y
     mientras tanto te tira bolas de ácido. Aguanta MUCHO, así que no se
     puede ignorar ni matar de pasada: o le dedicas atención o la jauría
     no para de salir.
     Punto débil: la glándula del pecho (la franja verde entre las
     costillas). Los tiros ahí hacen el doble y, si le entran mientras
     está llamando, le cortan la invocación.
     ============================================================ */
  const PASTOR_WAVE_START     = 35;   // oleada GLOBAL (la que ve el HUD)
  const PASTOR_PESO           = 0.30; // probabilidad por aparición, si toca
  const PASTOR_ENFRIA_MIN     = 22;   // segundos mínimos entre dos Pastores
  const PASTOR_ENFRIA_MAX     = 34;
  const PASTOR_SCALE          = 1.0;
  const PASTOR_FILAS          = 34;   // 12 cabeza + 12 torso + 10 pierna
  const PASTOR_LEG_ROWS       = 8;    // dónde apoya el torso sobre las piernas
  const PASTOR_VEL            = 0.42; // muy lento
  const PASTOR_VIDA_CABEZA    = 5;
  const PASTOR_VIDA_CUERPO    = 24;
  const PASTOR_DIST_MIN       = 250;  // más cerca que esto: retrocede
  const PASTOR_DIST_MAX       = 470;  // más lejos que esto: se acerca
  const PASTOR_RETIRADA       = 1.6;  // cuánto más rápido retrocede que avanza
  const PASTOR_CANAL          = 1.2;  // canalización de la llamada (indefenso)
  const PASTOR_JAURIA_MAX     = 3;    // tamaño de la jauría: nunca más de esto
  const PASTOR_PERROS         = 3;    // cuántos saca la primera llamada
  const PASTOR_LLAMADA_CD     = 14;   // enfriamiento normal entre llamadas
  const PASTOR_LLAMADA_CD_SOLO= 4.5;  // cuando le falta jauría por reponer
  const PASTOR_LLAMADA_1A     = 1.4;  // la primera, casi al aparecer
  const PASTOR_BOLA_CD_MIN    = 2.6;
  const PASTOR_BOLA_CD_MAX    = 4.2;
  const PASTOR_BOLA_DANO      = 15;
  const PASTOR_BOLA_RADIO     = 34;
  const PASTOR_ACIDO_T        = 3.6;
  const PASTOR_ACIDO_R        = 46;
  const PASTOR_MUERTE_ACIDO_T = 7;    // al morir revienta en un charco grande
  const PASTOR_MUERTE_ACIDO_R = 84;
  const PASTOR_GLANDULA_MULT  = 2;    // daño doble en el punto débil

  let pastorCd = 0;   // enfriamiento entre apariciones

  function hayPastorVivo(){
    for (let i=0;i<zombies.length;i++){
      const z = zombies[i];
      if (z.type === 'pastor' && !z.dead && !z.dying) return true;
    }
    return false;
  }

  /* ===========================================================================
     LA ARPÍA — zombie mutado volador, buffeadora/debuffeadora de la horda
     ---------------------------------------------------------------------------
     No entra en cuerpo a cuerpo ni ataca directo: dos gritos independientes,
     cada uno con su propio enfriamiento POR INSTANCIA.
       1) GRITO DE BLOQUEO: bloquea el arma equipada del jugador y marca cuál
          debe usar en su lugar (icono sobre la cabeza del jugador). Es un
          recurso ÚNICO Y GLOBAL — arpiaLockedWeapon/arpiaTargetWeapon, no un
          campo por instancia — porque con hasta 2 vivas, si cada una
          bloqueara un arma distinta el jugador podría quedarse sin ninguna
          operativa. Cambiar al arma marcada libera el bloqueo al instante
          (ver weapons.js → updateWeaponHUD).
       2) GRITO DE BUFO: marca 2-3 zombies vivos "de a pie" (caminante,
          corredor, antidisturbios, tanque) con más daño, velocidad y
          aguante, y el símbolo de alas rojas sobre su cabeza. Si se mata a
          la Arpía que los marcó, el bufo de TODOS sus objetivos se retira
          al instante — por eso conviene priorizarla en vez de ignorarla.
     Vuela: se mantiene siempre a distancia (igual criterio que el Pastor),
     nunca ataca de contacto.
     =========================================================================== */
  const ARPIA_WAVE_START        = 40;  // oleada GLOBAL desde la que puede aparecer
  const ARPIA_MAX_ALIVE         = 2;   // nunca más de 2 vivas en el mapa a la vez
  const ARPIA_SPAWN_CD_MIN      = 32;  // segundos entre intentos de aparición
  const ARPIA_SPAWN_CD_MAX      = 46;
  const ARPIA_SPAWN_CD_1A       = 14;  // la primera, poco después de entrar a la oleada 40
  const ARPIA_SCALE             = 1.0;  // caja de golpeo: la misma que un zombie normal
  /* El sprite de la Arpía es el arte de alta resolución del mockup (cuerpo de
     50x80, ala de 42x36), así que su píxel mide la MITAD que el del resto del
     juego. Sólo cambia el DIBUJO (z.px): la caja de golpeo sigue yendo por
     z.scale, para no tocar de refilón cómo se le acierta a la Arpía. */
  const ARPIA_PX_SCALE          = 0.5;
  const ARPIA_LEG_ROWS          = 38;  // "altura de vuelo", en filas del sprite fino
  const ARPIA_VIDA_CABEZA       = 6;
  const ARPIA_VIDA_CUERPO       = 16;
  const ARPIA_DIST_MIN          = 210; // más cerca que esto: se aleja (nunca pelea cuerpo a cuerpo)
  const ARPIA_DIST_MAX          = 420; // más lejos que esto: se acerca
  const ARPIA_RETIRADA          = 1.5;
  const ARPIA_GRITO_ARMA_CD_MIN = 9;   // enfriamiento del grito de bloqueo
  const ARPIA_GRITO_ARMA_CD_MAX = 14;
  const ARPIA_GRITO_ARMA_1A     = 3.5; // el primero, apenas aparece
  const ARPIA_GRITO_BUFO_CD_MIN = 11;  // enfriamiento del grito de bufo
  const ARPIA_GRITO_BUFO_CD_MAX = 17;
  const ARPIA_GRITO_BUFO_1A     = 6;
  const ARPIA_GRITO_DUR         = 0.6; // telégrafo: clavada en el aire mientras grita
  const ARPIA_BUFO_MIN_OBJ      = 2;   // cuántos zombies marca como mínimo (si hay)
  const ARPIA_BUFO_MAX_OBJ      = 3;
  const ARPIA_BUFO_DANO_MULT    = 1.45;
  const ARPIA_BUFO_VEL_MULT     = 1.35;
  const ARPIA_BUFO_CABEZA_BONUS = 2;
  const ARPIA_BUFO_CUERPO_BONUS = 6;
  // tipos que puede marcar el grito de bufo: la horda "de a pie". La
  // Arpía sólo aparece desde la oleada 40 (capítulo 2), donde pickZombieType()
  // ya casi no reparte walker/runner/riot/brute — el grueso es 'paciente'
  // — así que tiene que estar en la lista o el bufo casi nunca encontraría
  // a quién marcar. Fuera quedan los especialistas (pastor, bomers,
  // escupidor, rastrero, perro): su peligro ya viene de su propio kit,
  // no de daño/velocidad/vida cruda.
  const ARPIA_BUFO_TIPOS = ['walker', 'runner', 'riot', 'brute', 'paciente'];

  let arpiaCd = ARPIA_SPAWN_CD_1A;        // enfriamiento de aparición
  // bloqueo de arma: ESTADO GLOBAL COMPARTIDO — ver nota arriba
  let arpiaLockedWeapon = null;
  let arpiaTargetWeapon = null;
  let arpiaLockOwner = null;              // qué Arpía puso el bloqueo actual

  function hayArpiasVivas(){
    let n = 0;
    for (let i=0;i<zombies.length;i++){
      const z = zombies[i];
      if (z.type === 'arpia' && !z.dead && !z.dying) n++;
    }
    return n;
  }

  // multiplicador de daño de contacto para zombies marcados por el grito
  // de bufo. Lo leen updateRunnerTactic/updateRiotTactic/updateZombiesAI
  // (acá) y updateBruteAttack (bosses.js).
  function zombieDmgMult(z){
    return z.buffed ? ARPIA_BUFO_DANO_MULT : 1;
  }

  // cuenta los perros que ya están en el mapa MÁS los que tienen la grieta
  // abierta esperando salir: sin contar los segundos, una llamada podía
  // dispararse mientras la anterior todavía estaba brotando y la jauría
  // se acumulaba hasta saturar la pantalla
  function contarPerrosVivos(){
    let n = 0;
    for (let i=0;i<zombies.length;i++){
      const z = zombies[i];
      if (z.type === 'perro' && !z.dead && !z.dying) n++;
    }
    for (let i=0;i<crawlerTelegraphs.length;i++){
      if (crawlerTelegraphs[i].tipo === 'perro' && !crawlerTelegraphs[i].spawned) n++;
    }
    return n;
  }

  // grietas esperando a reventar (el zombie todavía no existe como entidad)
  // y enfriamiento entre ráfagas
  let crawlerTelegraphs = [];
  let crawlerBurstCd = 0;

  /* ============================================================
     EL DIRECTOR — coordinación ENTRE enemigos
     ------------------------------------------------------------
     Hasta ahora cada tipo miraba sólo a los de su clase: el riot buscaba
     riots, el spitter buscaba spitters. Nadie miraba el conjunto, así que
     la horda era un montón de individuos caminando en línea recta y el
     jugador podía resolverla siempre igual: retroceder hacia el lado
     vacío y disparar a la fila.

     El Director es UNA función que corre una vez por frame, lee el estado
     del campo y reparte ROLES. No mueve a nadie: sólo deja escrito en
     cada zombie qué papel le toca, y las tácticas de cada tipo lo leen.
     Así se puede añadir o quitar una regla sin tocar el movimiento de
     nadie, y el coste es un recorrido por la lista de zombies.

     Lo que arregla, medido sobre el juego actual:
       · la horda entraba por un lado u otro a cara o cruz (51% seguidos
         del mismo lado), que es lo que permitía el embudo;
       · el jugador podía dejarse un lado libre indefinidamente;
       · la formación del riot sólo se activaba el 6% del tiempo porque
         pedía estar lejos del jugador, y para cuando dos riots se juntan
         ya están encima;
       · el carril del spitter se fijaba UNA vez: si aparecía solo se
         quedaba con carril 0 para siempre, aunque después llegaran más.
     ============================================================ */
  const DIR_DIST_LIBRE       = 300;  // sin nadie a esta distancia, el lado está libre
  const DIR_ESPERA_LIBRE     = 1.3;  // segundos de lado libre antes de mandar a cerrarlo
  const DIR_FLANQUEO_BOOST   = 1.45; // tirón del que va a cerrar el hueco
  const DIR_FLANQUEO_MAX     = 2;    // cuántos cierran a la vez (no toda la horda)
  const DIR_ESCOLTA_DIST     = 220;  // hasta dónde se pega un escolta a su muro
  const DIR_ESCOLTA_HUECO    = 30;   // separación que guarda detrás del muro
  const DIR_SPAWN_SESGO      = 0.75; // probabilidad de entrar por el lado más vacío
  const DIR_MELEE_DIST       = 70;   // "pegado al jugador"
  // Lo que de verdad resolvía la horda: el jugador la atraviesa. No hay
  // colisión con los zombies y el dash es invulnerable, así que cruzar al
  // otro lado dejaba a TODOS de un solo lado, gratis, cada 3-5 s. Ahora
  // cruzar no es gratis: el que se queda atrás se gira y sale detrás.
  const DIR_PERSECUCION_DUR   = 1.7;  // cuánto dura el tirón del que te cruzaste
  const DIR_PERSECUCION_BOOST = 1.55;
  const DIR_ESCOLTAS_POR_MURO = 2;    // sólo se cubren dos por muro
  const RUNNER_MERODEO_MIN   = 300;  // banda en la que espera su momento
  const RUNNER_MERODEO_MAX   = 440;
  const RUNNER_PACIENCIA_MIN = 2.5;  // si la ventana no llega, entra igual
  const RUNNER_PACIENCIA_MAX = 5

  const director = {
    izq: 0, der: 0,          // vivos a cada lado
    ladoLibre: 0,            // -1 / 1 / 0 : por dónde puede escapar
    tLibre: 0,               // segundos que lleva libre ese lado
    ocupado: false,          // el jugador tiene a alguien encima
    recargando: false,
    muroIzq: null, muroDer: null   // riot vivo más cercano de cada lado
  };

  // ¿puede este zombie hacer de muro? el riot con el escudo en pie es el
  // único que tapa de verdad; el brute vale como muro por tamaño
  function esMuro(z){
    return (z.type === 'riot' && z.shieldUp) || z.type === 'brute';
  }

  function actualizarDirector(dt){
    director.izq = 0; director.der = 0;
    director.muroIzq = null; director.muroDer = null;
    director.ocupado = false;
    director.recargando = (typeof reloading !== 'undefined') && !!reloading;

    let libreIzq = true, libreDer = true;

    for (let i=0;i<zombies.length;i++){
      const z = zombies[i];
      // la Arpía no forma parte de la horda de a pie: no cuenta para el
      // balance izq/der ni recibe roles de flanqueo/escolta
      if (z.dead || z.dying || z.emerging || z.type === 'arpia') continue;
      const d = z.x - player.x;
      const dist = Math.abs(d);
      if (dist < DIR_MELEE_DIST) director.ocupado = true;

      // ---- ¿el jugador acaba de pasarle por encima? ----
      // Se mira el CAMBIO DE LADO, no el dash: así vale igual si cruzó
      // andando o con el dash, y no hace falta preguntarle nada al
      // jugador. El que se queda detrás se gira y sale a por él.
      const ladoAhora = d < 0 ? -1 : 1;
      if (z.ladoAnterior !== undefined && z.ladoAnterior !== ladoAhora
          && wave >= TACTICS.PURSUE_WAVE){
        z.persecucion = DIR_PERSECUCION_DUR;
        spawnParticles(z.x, groundY + GROUND_DEPTH_OFFSET - 6, '#6b5a3a', 4, 70);
      }
      z.ladoAnterior = ladoAhora;
      if (z.persecucion > 0) z.persecucion -= dt;

      if (d < 0){
        director.izq++;
        if (dist < DIR_DIST_LIBRE) libreIzq = false;
        if (esMuro(z) && (!director.muroIzq || dist < Math.abs(director.muroIzq.x - player.x))) director.muroIzq = z;
      } else {
        director.der++;
        if (dist < DIR_DIST_LIBRE) libreDer = false;
        if (esMuro(z) && (!director.muroDer || dist < Math.abs(director.muroDer.x - player.x))) director.muroDer = z;
      }
      z.rol = null;   // se reparte de cero cada frame
    }

    // ---- 1. ¿hay una salida abierta? ----
    // sólo cuenta como salida si el otro lado SÍ está ocupado: si no hay
    // nadie en el mapa no tiene sentido mandar a cerrar nada
    const nuevoLibre = (libreIzq && !libreDer) ? -1 : (libreDer && !libreIzq) ? 1 : 0;
    if (nuevoLibre !== 0 && nuevoLibre === director.ladoLibre) director.tLibre += dt;
    else { director.ladoLibre = nuevoLibre; director.tLibre = 0; }

    // ---- 2. cerrar la salida ----
    // los que están más cerca de ese hueco reciben el papel de flanqueo y
    // aceleran hasta cerrarlo. Es un tirón puntual, no velocidad
    // permanente: en cuanto el lado deja de estar libre, se apaga.
    if (director.ladoLibre !== 0 && director.tLibre >= DIR_ESPERA_LIBRE){
      const candidatos = [];
      for (let i=0;i<zombies.length;i++){
        const z = zombies[i];
        if (z.dead || z.dying || z.emerging) continue;
        // los que no pueden correr no sirven para cerrar un hueco
        if (z.type === 'riot' || z.type === 'brute' || z.type === 'pastor') continue;
        candidatos.push(z);
      }
      candidatos.sort((a,c) => Math.abs(a.x - player.x) - Math.abs(c.x - player.x));
      for (let i=0;i<Math.min(DIR_FLANQUEO_MAX, candidatos.length);i++){
        candidatos[i].rol = 'flanqueo';
      }
    }

    // ---- 3. escolta: pegarse detrás de un muro ----
    // cualquier zombie que quede POR DETRÁS de un riot con escudo (o de un
    // brute) en su mismo lado se guarda a su sombra en vez de adelantarlo.
    // El muro deja de ser un estorbo lento y pasa a ser cobertura móvil:
    // o le rompes el escudo, o llegan todos juntos.
    // Sólo se cubren DOS por muro, y con prioridad para el spitter: si se
    // deja escoltar a toda la horda, todos frenan al paso del riot y la
    // oleada entera avanza más lenta — o sea, MÁS fácil. Con dos, el muro
    // protege a quien de verdad molesta y el resto sigue apretando.
    const aspirantes = [];
    for (let i=0;i<zombies.length;i++){
      const z = zombies[i];
      if (z.dead || z.dying || z.emerging) continue;
      if (z.rol === 'flanqueo' || z.persecucion > 0) continue;
      if (esMuro(z) || z.type === 'pastor' || z.type === 'perro' || z.type === 'crawler') continue;
      const d = z.x - player.x;
      const muro = d < 0 ? director.muroIzq : director.muroDer;
      if (!muro) continue;
      const dMuro = muro.x - player.x;
      // tiene que estar del mismo lado y MÁS LEJOS que el muro
      if ((d < 0) !== (dMuro < 0)) continue;
      if (Math.abs(d) <= Math.abs(dMuro)) continue;
      if (Math.abs(z.x - muro.x) > DIR_ESCOLTA_DIST) continue;
      aspirantes.push({ z, muro, prio: z.type === 'spitter' ? 0 : 1, d: Math.abs(z.x - muro.x) });
    }
    aspirantes.sort((a,c) => a.prio - c.prio || a.d - c.d);
    const cupo = new Map();
    for (const a of aspirantes){
      const n = cupo.get(a.muro) || 0;
      if (n >= DIR_ESCOLTAS_POR_MURO) continue;
      cupo.set(a.muro, n+1);
      a.z.rol = 'escolta';
      a.z.muro = a.muro;
    }
  }

  function runnerHelmetHp(w){
    return Math.min(2 + Math.floor((w - 5) / 4), 8);
  }
  function riotHelmetHp(w){
    return Math.min(8 + Math.floor((w - 10) / 3), 16);
  }
  function riotShieldHp(w){
    return Math.min(4 + Math.floor((w - 10) / 5), 9);
  }

  /* ============================================================
     OLEADA EFECTIVA — la dificultad del capítulo 2 arranca de cero.
     `wave` sigue siendo el contador global (26, 27, 28...) porque lo
     usan el HUD, la tienda, el jefe y el guardado. Pero para calcular
     dificultad (vida, velocidad, cantidad de zombies, ritmo de
     aparición) el capítulo 2 tiene que sentirse como una oleada 1
     nueva, no como una 26 encima de todo lo anterior.
     Con esto: oleada 26 -> efectiva 1, oleada 27 -> efectiva 2, etc.
     El capítulo 1 no cambia en nada: ahí efectiva === wave.
     ============================================================ */
  function oleadaEfectiva(){
    if (typeof enHospital === 'function' && enHospital()) {
      return Math.max(1, wave - 25);
    }
    return wave;
  }

  // ---- puente con UPG (upgrades.js): mismas proporciones que usa bosses.js
  // en BOSS_BULLET_DMG, así el arma se siente igual de fuerte contra zombies
  // comunes que contra el jefe. b.damage (multiplicador de ZONA de weapons.js)
  // se aplica ENCIMA de esta base, y todo el total pasa por UPG.damage() para
  // críticos y bonos de mejoras — igual que hace bosses.js con la suya. ----
  // grenade/molotov en 1: su "zona" (b.damage) ya viene con el número de
  // daño final calculado en throwables.js (caída por distancia al centro
  // de la explosión, o tics del charco), así que acá no hace falta volver
  // a escalarlo por tipo de arma.
  const BASE_BULLET_DMG = { pistol:1, shotgun:0.9, smg:0.5, rifle:1.3, grenade:1, molotov:1 };

  function bulletBaseDamage(b){
    const wepBase = BASE_BULLET_DMG[b.wep] || 1;
    const rangeMult = b.damage || 1;
    return wepBase * rangeMult;
  }

  /* ============================================================
     BONO ANTIBLINDAJE — la especialidad del rifle
     ------------------------------------------------------------
     Contra casco y escudo el rifle pega un 60% más que contra carne.
     Es a propósito la respuesta al muro del capítulo 2: el casco del
     corredor cae de un tiro y el del antidisturbios de dos, cuando con
     la pistola son siete. Sólo se aplica a blindaje — contra el cuerpo
     el rifle pega lo que dice su ficha y nada más, así que no se
     convierte en el arma buena para todo.
     ============================================================ */
  const ARMOR_BULLET_MULT = { rifle: 1.6 };

  function bulletArmorDamage(b){
    return bulletBaseDamage(b) * (ARMOR_BULLET_MULT[b.wep] || 1);
  }

  function upgDamage(base, meta){
    const d = (typeof UPG !== 'undefined') ? UPG.damage(base, meta) : Math.max(1, Math.round(base));
    return (typeof devDmg === 'function') ? devDmg(d) : d;   // [DEV] modo desarrollador
  }

  function upgCoins(base){
    return (typeof UPG !== 'undefined') ? UPG.coins(base) : base;
  }

  function upgSpeedMult(dist){
    return (typeof UPG !== 'undefined') ? UPG.enemySpeedMult(dist) : 1;
  }

  // ---- pixel sprites ----
  const ZOMBIE_PX = 3.2;

  const ZOMBIE_PALETTE = {
    H:'#4a3320', h:'#6b4a2f', g:'#8a6a42',
    S:'#7bbf4a', s:'#3f6b26', L:'#a8e070', x:'#5a2213',
    D:'#1a1008', P:'#e0483a',
    M:'#5a1010', m:'#a02828', T:'#d8d0b8',
    C:'#3a4550', c:'#232c34',
    W:'#c23a3a', w:'#7a1f1f',
    B:'#5a3f22', b:'#3f2b16', y:'#8a6540',
    N:'#d8d8c8'
  };

  const SHIELD_PALETTE = { S:'#1f2a4a', b:'#0f1526', W:'#8fa6c8', w:'#5c7194', y:'#c8a83a', g:'#2f3f5c' };

  // ---- Rastrero: piel podrida mucho más oscura que el walker, hueso
  // pálido para que contraste, y un tono cálido de sombra ('z') para que
  // el daño no se recorte en negro plano contra la piel. ----
  const CRAWLER_PALETTE = {
    H:'#1a140c', h:'#2c2214', g:'#463620',
    S:'#38402f', s:'#181d15', L:'#525c42', x:'#3a1810',
    D:'#241811', P:'#ff2e14', z:'#3a2a1c',
    M:'#241209', m:'#4a1010', T:'#b8ae90',
    C:'#2c2820', c:'#181510',
    W:'#8c2020', w:'#4a1010',
    B:'#241f14', b:'#15120c', y:'#3d3722',
    N:'#e6dab8'
  };

  // ---- escudo antidisturbios: alto, cubre PIES + TORSO (no la cabeza).
  // 17 filas a px*0.85 = 46px, y el torso del zombie termina a los 44.8px
  // del suelo — así que tapa exactamente el cuerpo entero menos el casco.
  // Ventanilla de policarbonato arriba, banda amarilla de advertencia al
  // medio y refuerzo central abajo. ----
  const SHIELD_GRID = [
    "..bbSSSSbb..",
    ".bSSSSSSSSb.",
    "bSSSSSSSSSSb",
    "bSSWWWWWWSSb",
    "bSSWwwwwWSSb",
    "bSSWwwwwWSSb",
    "bSSWWWWWWSSb",
    "bSSSSSSSSSSb",
    "bSyyyyyyyySb",
    "bSSSSSSSSSSb",
    "bSSSSSSSSSSb",
    "bSSSggggSSSb",
    "bSSSggggSSSb",
    "bSSSSSSSSSSb",
    "bSSSSSSSSSSb",
    ".bSSSSSSSSb.",
    "..bbSSSSbb.."
  ];

  const ZOMBIE_HEAD = [
    ".....HH.HH.HH.....",
    "....HHhHHHhHHH....",
    "...HHhHHHHhHHHH...",
    "..HhHHhHHhSSSSSs..",
    "..hHhSSSLSSSSSss..",
    "..hsSSSSSDDDDDss..",
    "..sSSSSSSDDPDDss..",
    "..SSSSSSsDDDDDss..",
    "..SSSSSSSsMMTmss..",
    "...SSsSSSsMmsSS...",
    "....SsSSSSSSsS....",
    "......sSSSSs......"
  ];

  const ZOMBIE_HEAD_DAMAGE = [
    [5,9,'x'],[5,10,'x'],[5,11,'x'],[5,12,'x'],[5,13,'x'],
    [6,9,'x'],[6,10,'x'],[6,11,'x'],[6,12,'x'],[6,13,'x'],
    [7,9,'x'],[7,10,'x'],[7,11,'x'],[7,12,'x'],[7,13,'x'],
    [8,10,'.'],[8,11,'.'],[8,12,'.'],[8,13,'.'],
    [9,10,'.'],[9,11,'.']
  ];

  // ---- corredor (runner) variant: distinto aspecto, más rápido, casco ----
  const RUNNER_PALETTE = {
    H:'#2e2a20', h:'#463f2e', g:'#5c5340',
    S:'#8a9a7a', s:'#4f5c42', L:'#b8c9a0', x:'#5a2213',
    D:'#1a1008', P:'#e0483a',
    M:'#4a1010', m:'#901f1f', T:'#c8c0a8',
    C:'#3f4a2a', c:'#28301a',
    W:'#c23a3a', w:'#7a1f1f',
    B:'#4a4030', b:'#302a1e', y:'#6a5c40',
    N:'#c8c8b8',
    J:'#3a4a2e', j:'#5c7048', Q:'#201a10'
  };

  const RUNNER_HEAD = [
    "......JJJJJJ......",
    "....JJJJJJJJJJ....",
    "...JjJJJJJJJJjJ...",
    "..JJJJJJJJJJJJJJ..",
    "..QSJJJJJJJJJJQS..",
    "..hsSSSSSDDDDDss..",
    "..sSSSSSSDDPDDss..",
    "..SSSSSSsDDDDDss..",
    "..SSSSSSSsMMTmss..",
    "...SSsSSSsMmsSS...",
    "....SsSSSSSSsS....",
    "......sSSSSs......"
  ];

  // ---- antidisturbios (riot): uniforme azul oscuro, piel ceniza ----
  const RIOT_PALETTE = {
    H:'#1a1a1a', h:'#2e2e2e', g:'#3a3a3a',
    S:'#8a9088', s:'#5a6058', L:'#b0b4a8', x:'#5a2213',
    D:'#100c0a', P:'#e0483a',
    M:'#4a1010', m:'#901f1f', T:'#c8c0a8',
    C:'#1f2a4a', c:'#141c33',
    W:'#c23a3a', w:'#7a1f1f',
    B:'#2a2a2e', b:'#1a1a1c', y:'#3a3a3e',
    N:'#8a8a80',
    J:'#1a2438', j:'#2f3f5c', Q:'#0d1220'
  };

  // ---- casco ESPECIAL del antidisturbios: yelmo blindado integral con
  // visor de policarbonato. Los ojos se ven brillando DETRÁS del cristal
  // (D = cuenca oscura, P = pupila roja), que es lo que lo mantiene con
  // cara de zombie y no de maniquí. El reflejo blanco va al centro, entre
  // los dos ojos, para no taparlos. ----
  const RIOT_HEAD = [
    "....JJJJJJJJJJ....",
    "..JJjjjjjjjjjjJJ..",
    ".JJjjjjjjjjjjjjJJ.",
    ".JjjjjjjjjjjjjjjJ.",
    ".JjjQQQQQQQQQQjjJ.",
    ".JjQCCCCCCCCCCQjJ.",
    ".JjQCDPCWWCPDCQjJ.",
    ".JjQCDDCCCCDDCQjJ.",
    ".JjQQCCCCCCCCQQjJ.",
    "..JjjQQQQQQQQjjJ..",
    "...JjjSSSSSSjjJ...",
    ".....sSSSSSSs....."
  ];

  // ---- escupidor (spitter): piel toxica, tunica podrida ----
  const SPITTER_PALETTE = {
    H:'#3a2f18', h:'#241a0c', g:'#4a3a1c',
    S:'#a8b83a', s:'#6b7a1f', L:'#c8d868', x:'#5a2213',
    D:'#100c0a', P:'#d8e83a',
    M:'#3a5a1f', m:'#6b8a2f', T:'#c8c0a8',
    C:'#5a3a6b', c:'#3a2246',
    W:'#8ab83a', w:'#5a7a1f',
    B:'#3a2740', b:'#241830', y:'#4a3050',
    N:'#a8b878'
  };

  const ZOMBIE_TORSO = [
    "...SSsCCCcCCCCc...",
    ".sSCCcWwWCCCCCcSSN",
    ".sSCCcwWwCCCCcSSNN",
    ".sSCCcWwcCCCCcSSN.",
    ".sSCcCSSssSCCcsS..",
    "..sBBbBBBBBbBBb...",
    "...bBBBBBBBBBBb...",
    "....BbyB..BbyB...."
  ];

  const ZOMBIE_WOUND_POOL = [[1,10,'w'],[2,11,'W'],[4,5,'w'],[5,7,'W'],[3,12,'w'],[6,4,'W']];

  // ---- daño esquelético del Rastrero: NO es progresivo como el del
  // walker (ya nace así). Cabeza: calva y pómulo con hueso a la vista,
  // cuenca hundida y un hilo de sangre seca. Torso: tres costillas
  // sueltas (no una franja tipo tablero, que se leía como ruido), una
  // grieta abierta y vientre hundido. Cada foco de hueso lleva un halo
  // de sombra ('z') alrededor para que no se recorte en seco contra la
  // piel — es lo que quitaba el aspecto de manchas negras planas. ----
  const CRAWLER_HEAD_DAMAGE = [
    [0,9,'z'],[1,8,'z'],[0,10,'z'],[1,11,'z'],[3,9,'z'],[2,8,'z'],[3,10,'z'],[2,11,'z'],
    [5,4,'z'],[6,3,'z'],[6,5,'z'],[8,4,'z'],[7,3,'z'],[7,5,'z'],[8,7,'z'],[10,7,'z'],[9,6,'z'],[9,8,'z'],
    [1,9,'N'],[1,10,'N'],[2,9,'N'],[2,10,'N'],[6,4,'N'],[7,4,'N'],[9,7,'N'],
    [4,10,'s'],[4,11,'s'],[4,12,'s'],
    [10,11,'W'],[11,11,'w']
  ];

  const CRAWLER_BODY_DAMAGE = [
    [0,6,'z'],[4,6,'z'],[1,5,'z'],[1,7,'z'],[2,5,'z'],[2,7,'z'],[3,5,'z'],
    [0,9,'z'],[1,8,'z'],[1,10,'z'],[2,10,'z'],[3,10,'z'],
    [0,12,'z'],[4,12,'z'],[1,11,'z'],[1,13,'z'],[2,11,'z'],[2,13,'z'],[3,11,'z'],
    [1,6,'N'],[2,6,'N'],[3,6,'N'],
    [1,9,'N'],[2,9,'N'],[3,9,'N'],
    [1,12,'N'],[2,12,'N'],[3,12,'N'],
    [4,8,'z'],[2,7,'z'],
    [2,8,'D'],[3,8,'D'],
    [4,7,'s'],[4,9,'s'],[4,10,'s'],
    [1,4,'x'],[3,13,'x'],
    // la sangre va al final: tiene que ganarle a cualquier halo que caiga
    // en la misma celda
    [3,7,'W'],[4,8,'W']
  ];

  /* ============================================================
     PACIENTE — el zombie base del capítulo 2 (hospital).
     Parte del walker del capítulo 1: MISMA silueta y proporciones,
     para que se lea como de la misma familia, pero con la piel
     corrida a un verde mucho más enfermo, bata de hospital en vez
     de camisa/chaleco, ojo lechoso (ciego) y bastante más sangre.
     Hay 4 variantes que salen con la misma probabilidad; se eligen
     al aparecer y quedan fijas en z.variante.
       0 = vendaje + bata larga
       1 = cuero cabelludo arrancado + bata larga
       2 = vendaje + bata rota
       3 = cuero arrancado + bata quirúrgica (paleta propia)
     Nada de esto toca los sprites ni las paletas del capítulo 1.
     ============================================================ */
  const PAC_HEAD_VENDA = [
    "......h..h.h......",
    ".....hHh.hHh......",
    "...OOOOOOOOOO.....",
    "..OOOOOhHhSSSSs...",
    "..hHhSSSLSSSSSss..",
    "..hsSSSSSDDEDDss..",
    "..sSSSSSSDDEDDss..",
    "..SSSSSSsDDDDDss..",
    "..SSSSSSSsMMTmss..",
    "...SSsSSMMmmsSS...",
    "....SsSSMMMSsS....",
    "......sSSSSs......"
  ];
  const PAC_HEAD_SCALP = [
    ".....MM.MM.M......",
    "....MHhMHHhMH.....",
    "...HMhHHHHhMHHH...",
    "..HhHHhHHhSSSSSs..",
    "..hHhSSSLSSSSSss..",
    "..hsSSSSSDDEDDss..",
    "..sSSSSSSDDEDDss..",
    "..SSSSSSsDDDDDss..",
    "..SSSMSSSsMMTmss..",
    "...SSMSSSsMmsSS...",
    "....SSMSSSSSsS....",
    "......sSSSSs......"
  ];
  const PAC_TORSO_LARGA = [
    "...SSsAGGGGGGGl...",
    ".sSGGGlGGVVGGGGSSN",
    ".sSGGVVGGVVGGGgSSN",
    ".sSGGVVVGGGGGGgSS.",
    ".sSGgGVVGGgGVGgsS.",
    "..sGGgGVVGGgVGGg..",
    "...gGGGVVGGGVGGg..",
    "....gVg....gGg...."
  ];
  const PAC_TORSO_ROTA = [
    "...SSsAGGGGGGGl...",
    ".sSGGGlGGVVGGGGSSN",
    ".sSGGVVGGVVGGGgSSN",
    ".sSGgVVVGGgGGGgSS.",
    ".sSsGgVVGgSSsGgsS.",
    "..sSSgGVVGSSssGg..",
    "...sSSSVVGSSSSs...",
    "....SsSs..SsSs...."
  ];
  const PAC_LEG = ["SsSs","sSSs","sSsS","SssS","VVVV","...."];

  const PAC_PALETTE = {
    H:'#3a2a18', h:'#52402a', g:'#5f7a52',
    S:'#3d6b28', s:'#1f3614', L:'#588f38', x:'#5a2213',
    D:'#120c06', P:'#e0483a', E:'#c8d4c0',
    M:'#5a1010', m:'#a02828', T:'#c9c0a4',
    C:'#3a4550', c:'#232c34',
    W:'#c23a3a', w:'#7a1f1f',
    B:'#5a3f22', b:'#3f2b16', y:'#8a6540',
    N:'#d8d8c8',
    G:'#8a9c88', l:'#adbfab', V:'#6e1013', O:'#b8b39c', A:'#66796a'
  };
  // variante 3: misma paleta pero la bata en verde quirúrgico
  const PAC_PALETTE_QX = Object.assign({}, PAC_PALETTE, {
    G:'#5d8a72', l:'#7fae93', A:'#3f6152'
  });

  /* ============================================================
     MUJERES INFECTADAS — variantes 4, 5 y 6 del paciente.
     Sprite de PIEZA ÚNICA (cabeza, torso y piernas juntos), calcado
     píxel a píxel del diseño de referencia por claude/mujeres_gen.py.
     No editar las rejillas a mano: se re-emiten desde ese script.

     ORIENTACIÓN: el diseño original mira a la IZQUIERDA; acá ya vienen
     espejadas, porque el juego dibuja mirando a la DERECHA y hace el
     flip solo. Por eso miran, caminan y estiran los brazos al mismo lado.

     TAMAÑO: se guarda la rejilla BASE de 24x53. El juego le pone margen,
     la triplica y la ensancha 7/4 — eso la deja en 68 px de ancho por 88
     de alto: algo más ancha que un zombi normal (58x83), sin deformar la
     cara: a densidad x3 el ensanche reparte cada píxel en 4 y 5 columnas
     y no se nota. drawSpriteCached hornea cada fotograma una sola vez.
     ============================================================ */
  const MUJ_PX_SCALE = 0.3125;
  const MUJ_H = 88;               // alto FINAL en pixeles de pantalla

  const MUJ_PALETTE_CAP1 = {
    D:'#242018',     // contorno
    K:'#000400',     // negro / pupila
    S:'#7bbf4a',     // piel
    s:'#5d9538',     // piel en sombra
    d:'#3f6b26',     // piel, sombra profunda
    E:'#dcb818',     // ojo amarillo
    m:'#d03408',     // sangre viva
    M:'#902004',     // sangre seca
    y:'#e0a078',     // pelo claro
    h:'#ac7858',     // pelo medio
    H:'#684444',     // pelo oscuro
    l:'#ecc8bc',     // tela clara
    c:'#987c74',     // tela clara en sombra
    k:'#403030',     // tela oscura
    W:'#c0c0c0',     // blanco
    a:'#a4a49c',     // blanco en sombra
    g:'#68686c',     // gris
    n:'#505054',     // gris oscuro
    v:'#3c3c44',     // azul oscuro
    V:'#282830',     // azul muy oscuro
  };

  const MUJ_PALETTE_CAP2 = {
    D:'#242018',     // contorno
    K:'#000400',     // negro / pupila
    S:'#3d6b28',     // piel
    s:'#2e501e',     // piel en sombra
    d:'#1f3614',     // piel, sombra profunda
    E:'#dcb818',     // ojo amarillo
    m:'#d03408',     // sangre viva
    M:'#902004',     // sangre seca
    y:'#e0a078',     // pelo claro
    h:'#ac7858',     // pelo medio
    H:'#684444',     // pelo oscuro
    l:'#ecc8bc',     // tela clara
    c:'#987c74',     // tela clara en sombra
    k:'#403030',     // tela oscura
    W:'#c0c0c0',     // blanco
    a:'#a4a49c',     // blanco en sombra
    g:'#68686c',     // gris
    n:'#505054',     // gris oscuro
    v:'#3c3c44',     // azul oscuro
    V:'#282830',     // azul muy oscuro
  };

  // en que capitulo sale cada una
  const MUJ_CAPITULO = { 4:2, 5:1, 6:2 };

  const MUJ_VISITANTE = [
    "........................",
    "........................",
    "........................",
    "........DDDDDDDDD.......",
    "......DDyyhhhhyyyDD.....",
    ".....DyyyyyyyyhhyyyDD...",
    "....DyyyyyyyyyyyyyyhhD..",
    "....DyyyyyyyyyyyyyyhhhD.",
    "...DyyyyyhhyyyyyyyhyhhD.",
    "...DyyyyyhyyyhhDDDDyhhD.",
    "...DhyyyHyyyyDDddsDyhhD.",
    "...DhhyyHyyydddsssDyyDhD",
    "..DHhhyHhhDdKKKKsssKKKhD",
    "..DHhhhHhDDdKEEEKsKEEKD.",
    "..DHhhhhDdddKEKEKsKEKKD.",
    "..DHHhhHDdssKEEEKSKEEK..",
    ".DDHHhhHDsSSSKKKSSSKKD..",
    ".DDHHhhDDsSSSSSSSSSSDD..",
    "..DDDhkDDDdSSSmKSSSSD...",
    "..DDDHkDDDDSSSKSSSSDD.D.",
    "...DDHHHDkDDDdmsssDkkDD.",
    "....DHHHkkDDDDDDDDDkkDD.",
    ".....DkkDDmmMcDD...DDD..",
    "......DDDsdMsssdD.......",
    ".......DsskdmSdccD......",
    ".......DsskHHSccclD.....",
    ".......DskkHHHdlllD.....",
    ".......DDHkHHHcccD......",
    ".......DHDDDvvvcD.......",
    "......DccDDccccdD.......",
    "......DccD.DlllsD.......",
    "......DccD.DHdsScD......",
    "......DDD..DdHsScD......",
    "......DDD.DDdssSccD.....",
    "......DmD.DdlllllcD.....",
    "......DmD.DdsdllldD.....",
    "......DmD.DSdDDDsSD.....",
    "......DmD.DSSD.DsSD.....",
    ".......DD.DSSD.DsSD.....",
    "..........DSSD.DsSD.....",
    "..........DSSD.DsSD.....",
    "..........DSSD.DsSD.....",
    "..........DSD..DsSD.....",
    ".........DssD..DsSD.....",
    ".........DssD..DssD.....",
    ".........DsD...DsD......",
    ".........DsD...DsD......",
    ".........DsD...DsD......",
    ".........DsD...DsD......",
    ".........DvD...DsD......",
    ".........DvvD..DssD.....",
    ".........DDDDvvDDDD.....",
    "..........vvvvvv........"
  ];

  const MUJ_PELIRROJA = [
    "........................",
    "........................",
    "........................",
    ".......DDDDDDDDDD.......",
    ".....DDmmmmmmmmMMDD.....",
    "....DmmMMmmmmmmmmmMD....",
    "...DmmMMmmmMmmmmmmmMD...",
    "..DmmMMmmmmDDmmmmmmMMD..",
    "..DmmMMmmmDdddMmmmmmMD..",
    "..DmMMmmmmDdddDMmmmmmD..",
    "..DMMmmmmMDdddDMMMmmmMD.",
    ".DMMkMmmmDDdddddDMMmmmDD",
    ".DMkkHMmmDKKKKddHHHMMDD.",
    ".DMHHHMmMDKEEEKdKDDDDD..",
    ".DMHkkMMDDKEKEKKKEKKD...",
    ".DMHkkMMDSKEEEKSKEEKD...",
    "..DHHkMDDSSKKKSSSKKsD...",
    "..DMHkkDDSSSSSSSSSSsD...",
    "..DDHHHDDdSSmKKSSSSD....",
    "...DMHHkkDdmKKKSSSSD....",
    ".D.DHHkkkDDmmsssssDD....",
    ".DDMHHkkDDdDDDDDDDMD.D..",
    ".DMMHHkDDdddDDDDDHHMDD..",
    ".DHHHkDkkdddkkDDkkHMMD..",
    "..DHkkDcccssssDDkkkDD...",
    "...DDDDccccSSSSkkkDD....",
    ".....DccccckkkSkDD......",
    ".....DccHkccHHkkkD......",
    ".....DcDDHHHHHkkHD......",
    ".....DcD.DDkkHkkD.......",
    "....DccD..DHHHHD........",
    "....DcmD..DHHHHD........",
    "....DccD.DMMMsssD.......",
    "....DccD.DMmmSSSD.......",
    "....DmcDDDDDDhhDD.......",
    "....DmmDDvvvDhhvD.......",
    "....DmmDDvvvvvvvD.......",
    "....DmmDDvvvDvvvD.......",
    ".....DDDDvvD.DvvD.......",
    "........DvvD.DvvD.......",
    "........DvvD.DvvD.......",
    "........DvvD.DvvD.......",
    "........DvD..DvmD.......",
    ".......DvvD..DmmD.......",
    ".......DvvD..DmD........",
    ".......DvvD..DvD........",
    ".......DvD...DvD........",
    ".......DDD...DDD........",
    ".......DDD...DDD........",
    ".......DDD...DDD........",
    ".......DccD..DccD.......",
    "......vDDDDvvDDDDv......",
    "........vvvvvvv........."
  ];

  const MUJ_ENFERMERA = [
    ".............DDDDD......",
    ".........DDDDDWWWWD.....",
    ".......DDDgWWWWWWWD.....",
    ".......DDDgWWWMWWWD.....",
    "......DDgDgWWMMMWWD.....",
    "....DDgDgDgWWWMWWWDDD...",
    "...DggggDDgWWWWWWWDggD..",
    "...DgggggDgWWDDDDDgggDD.",
    "..DgggggggDDDDggDDggggD.",
    "..DggggggggggDggDDgggggD",
    ".DggggggvgggDDgddddggggD",
    ".DggggggvggddddddddvgggD",
    ".DgggggvggdKKKKdddKKKgD.",
    "DgggggvvgDdKEEEKdKEEKD..",
    ".DggggSSgDdKEKEKKKEKKD..",
    "..DDgvSsdDdKEEEKSKEEKD..",
    "..DDDvssdsSmKKKmSSKKKD..",
    "..D.DvDDdsSSSSmKSSSsD...",
    "....DDvvdDdSSSKKKSSsD...",
    "......DvvDDSSmKKmSSD....",
    ".......DDDDDDmmmssD.....",
    "...........DDDDDDD......",
    "........DDDDggDD........",
    ".......DWWWWgggWD.......",
    "......DWWWWWWWgWWD......",
    ".....DWWWWWWWWWhhWD.....",
    ".....DWWWgWWWWWWWWD.....",
    "......DDDDDWWWgWWD......",
    "......DsD.DvggggD.......",
    "......DsD.DvggggD.......",
    "......DmD..DgggWD.......",
    "......DmD..DWWWWD.......",
    "......DmD.DDWWWWD.......",
    "......DmD.DWWWWWD.......",
    "......DmD.DWWWWWWD......",
    "......DmDDWWWgvWWD......",
    "......DmDDWWggvWWD......",
    "......DmDDsdDDDDSSD.....",
    ".......DDDSSD..DSSD.....",
    ".........DSSD..DSSD.....",
    ".........DSSD..DsSD.....",
    ".........DSSD..DsSD.....",
    ".........DSD....DDD.....",
    ".........DSD....DmD.....",
    "........DsmD....DssD....",
    "........DssD.....DsD....",
    "........DsD......DsD....",
    "........DmD......DsD....",
    "........DmD......DsD....",
    "........DmD......DsD....",
    "........DmmD.....DsD....",
    "........DDDDv.vvDDDD....",
    "...........vvvvvvv......"
  ];

  const MUJ_ANATOMIA = {
    4: { fila:38, corte:14, hombro:23, borde:16, zapato:49, manga:["S","s"], brazo:[[27,7,9],[28,7,10],[29,6,9],[30,6,9],[31,6,9],[32,6,8],[33,6,8],[34,6,8],[35,6,8],[36,6,8],[37,6,8],[38,7,8]] },
    5: { fila:38, corte:12, hombro:25, borde:16, zapato:49, manga:["S","s"], brazo:[[28,5,8],[29,5,7],[30,4,7],[31,4,7],[32,4,7],[33,4,7],[34,4,7],[35,4,7],[36,4,7],[37,4,7],[38,5,8]] },
    6: { fila:38, corte:13, hombro:23, borde:16, zapato:49, manga:["S","s"], brazo:[[27,6,8],[28,6,8],[29,6,8],[30,6,8],[31,6,8],[32,6,8],[33,6,8],[34,6,8],[35,6,8],[36,6,8],[37,6,8],[38,7,8]] },
  };
  const MUJ_ALTO_NUM = 88, MUJ_ALTO_DEN = 53, MUJ_ANCHO_NUM = 67, MUJ_ANCHO_DEN = 24,
        MUJ_PADDING = 5;
  const MUJ_PASO = [[0,0,0,0],[-2,0,3,-3],[-3,0,5,-5],[0,0,0,0],[0,-2,-3,3],[0,-3,-5,5]];
  const MUJ_ALZA = [[3,1],[4,0]];
  const MUJ_PEGA = [[6,-1],[4,2],[5,0]];
  const MUJ_SPRITES = { 4: MUJ_VISITANTE, 5: MUJ_PELIRROJA, 6: MUJ_ENFERMERA };


  /* ============================================================
     CONSTRUCTOR DE SPRITES DE PIEZA ÚNICA
     Las mujeres y el zombi de la calle siguen EXACTAMENTE el mismo
     proceso: margen a los lados, brazos al frente si atacan, x3,
     ensanche y zancada. Se parametriza con la ficha de cada uno en
     vez de duplicarlo. drawSpriteCached hornea cada fotograma una
     sola vez, así que el coste es de la primera vez y nada más.
     ============================================================ */
  function spriteCopia(g){ return g.map(r => r.split('')); }

  function spriteRellenar(g, pad){
    const hueco = new Array(pad).fill('.');
    return g.map(r => hueco.concat(r.split(''), hueco));
  }

  function spriteBorrar(g, filas, pad){
    for (const [y, x0, x1] of filas)
      for (let x = x0 + pad; x <= x1 + pad; x++)
        if (g[y] && g[y][x] !== undefined) g[y][x] = '.';
  }

  // los dos brazos al frente, gruesos: tres píxeles de carne el de delante
  // y dos el de atrás. Con uno solo desaparecían a tamaño de juego.
  function spriteBrazo(g, cfg, alcance, dy){
    const a = cfg.anat, claro = cfg.tinta[0], oscuro = cfg.tinta[1];
    spriteBorrar(g, a.brazo, cfg.pad);
    const W = g[0].length, H = g.length;
    const y0 = a.hombro + dy, x0 = a.borde + cfg.pad;

    const yb = y0 + 5, xb = Math.min(W - 3, x0 + alcance - 3);
    if (yb + 3 < H && xb > x0){
      for (let x = x0 - 1; x <= xb; x++){
        g[yb][x] = 'D'; g[yb+1][x] = oscuro; g[yb+2][x] = oscuro; g[yb+3][x] = 'D';
      }
      g[yb+1][xb+1] = 'D'; g[yb+2][xb+1] = 'D';
    }
    const x1 = Math.min(W - 2, x0 + alcance);
    if (y0 + 4 < H && x1 > x0){
      for (let x = x0; x <= x1; x++){
        g[y0][x] = 'D';   g[y0+1][x] = claro; g[y0+2][x] = claro;
        g[y0+3][x] = oscuro; g[y0+4][x] = 'D';
      }
      g[y0+3][x1-1] = claro; g[y0+3][x1] = claro;
      g[y0][x1] = g[y0+4][x1] = 'D';
      if (x1 + 1 < W) for (const k of [1,2,3]) g[y0+k][x1+1] = 'D';
    }
  }

  // Lleva la rejilla a su tamaño FINAL de pantalla, en los dos ejes de una
  // vez. Es la pieza clave: drawSpriteCached la dibuja 1:1, así que aquí es
  // donde tiene que quedar del tamaño bueno. Horneando más grande y
  // encogiendo, el reescalado no entero se comía dos de cada tres píxeles —
  // el dibujo se rompía y los pies parecían despegarse del cuerpo.
  function spriteEstirar(g, cfg){
    const H = g.length, W = g[0].length, filas = [], cols = [];
    for (let j = 0; j < Math.floor(H * cfg.altoNum / cfg.altoDen); j++)
      filas.push(Math.min(Math.floor(j * cfg.altoDen / cfg.altoNum), H - 1));
    for (let j = 0; j < Math.floor(W * cfg.num / cfg.den); j++)
      cols.push(Math.min(Math.floor(j * cfg.den / cfg.num), W - 1));
    return filas.map(i => cols.map(k => g[i][k]));
  }

  // Cada pierna se mueve en vertical (dz) y en horizontal (dx), y el
  // desplazamiento lateral CRECE hacia el pie: eso es lo que convierte un
  // balanceo en zancada. Se calcula al revés (de dónde viene cada píxel)
  // porque mapear hacia adelante deja agujeros al estirar.
  function spritePiernas(g, cfg, dza, dzb, dxa, dxb){
    const a = cfg.anat;
    const fila0 = Math.floor(a.fila * cfg.altoNum / cfg.altoDen);
    const corte = Math.floor((a.corte + cfg.pad) * cfg.num / cfg.den);
    const alto = g.length, W = g[0].length, tramo = Math.max(1, alto - fila0);
    const out = g.map(r => r.slice());
    for (let y = fila0; y < alto; y++){
      const k = (y - fila0) / tramo;
      for (let x = 0; x < W; x++){
        const atras = x <= corte, dz = atras ? dza : dzb;
        const sx = x - Math.round((atras ? dxa : dxb) * k), sy = y - dz;
        out[y][x] = (sy >= fila0 && sy < alto && sx >= 0 && sx < W) ? g[sy][sx]
                  : ((dz > 0 && sx >= 0 && sx < W) ? g[fila0][sx] : '.');
      }
    }
    return out;
  }

  function spriteMontar(cfg, modo, f){
    let g = spriteRellenar(cfg.base, cfg.pad), paso = cfg.paso[0];
    if (modo === 'anda'){
      paso = cfg.paso[f % cfg.paso.length];
    } else {
      const ciclo = (modo === 'pega') ? cfg.pega : cfg.alza;
      const at = ciclo[f % ciclo.length];
      spriteBrazo(g, cfg, at[0], at[1]);
      // con los brazos tendidos las piernas siguen andando, no se congelan
      paso = cfg.paso[(f * 2) % cfg.paso.length];
    }
    g = spritePiernas(spriteEstirar(g, cfg), cfg, paso[0], paso[1], paso[2], paso[3]);
    return g.map(r => r.join(''));
  }

  // ---- fichas: qué sprite y qué reglas usa cada uno ---------------------
  const SPRITE_FICHAS = {};
  for (const v of [4, 5, 6])
    SPRITE_FICHAS['m'+v] = { id:'m'+v, base: MUJ_SPRITES[v], anat: MUJ_ANATOMIA[v],
      altoNum: MUJ_ALTO_NUM, altoDen: MUJ_ALTO_DEN,
      num: MUJ_ANCHO_NUM, den: MUJ_ANCHO_DEN, pad: MUJ_PADDING,
      tinta: MUJ_ANATOMIA[v].manga, paso: MUJ_PASO, alza: MUJ_ALZA, pega: MUJ_PEGA,
      pxScale: MUJ_PX_SCALE, alto: MUJ_H, paleta: null };

  // qué variantes normales le quedan al paciente (la 5 es de la calle)
  const PAC_VARIANTES = [0, 1, 2, 3, 4, 6];
  const MUJ_PROB_CALLE = 0.28;     // 1 de cada 4 walkers es la pelirroja

  // ¿este zombie se dibuja de una pieza? Devuelve su ficha, o null.
  // SÓLO las tres mujeres. El walker y el paciente normales siguen con el
  // montaje de siempre (cabeza + torso + drawLegPair), que es lo que les da
  // el daño en la cabeza y las heridas por bodyStage.
  function spriteFichaDe(z){
    if (!z) return null;
    const v = z.variante || 0;
    return ((z.type === 'paciente' || z.type === 'walker') && SPRITE_FICHAS['m'+v])
      ? SPRITE_FICHAS['m'+v] : null;
  }
  const esMujer = spriteFichaDe;

  // el ataque va en dos tiempos: de lejos amagan con los brazos tendidos,
  // y sólo al entrar en melé los mueven de verdad — que es cuando hacen daño
  const MUJ_MELE = 48, MUJ_AMAGO = 112;
  function spriteModo(z){
    if (typeof player === 'undefined') return 'anda';
    const d = Math.abs(z.x - player.x);
    return d < MUJ_MELE ? 'pega' : (d < MUJ_AMAGO ? 'alza' : 'anda');
  }
  function spriteFrame(z, ficha, modo){
    const n = (modo === 'pega' ? ficha.pega : modo === 'alza' ? ficha.alza : ficha.paso).length;
    const vel = modo === 'pega' ? 3.6 : 2.1;   // al golpear se mueven más rápido
    return ((Math.floor((z.bob||0) * vel) % n) + n) % n;
  }

  function pacHead(variante){
    return (variante === 1 || variante === 3) ? PAC_HEAD_SCALP : PAC_HEAD_VENDA;
  }
  function pacTorso(variante){
    return (variante === 2 || variante === 3) ? PAC_TORSO_ROTA : PAC_TORSO_LARGA;
  }


  const ZOMBIE_LEG = [
    "SsSs",
    "sSSs",
    "sSsS",
    "SssS",
    "NNNN",
    "...."
  ];

  // ---- pierna del Rastrero: mismo tratamiento que el torso — piel
  // podrida a todo lo ancho, resto de pantalón arriba, una herida, una
  // marca vieja y hueso asomando sólo en el pie. Se probó antes con un
  // hueso fino de 2px y se leía como pata de gallina; el ancho constante
  // es lo que evita además el efecto acordeón al caminar. ----
  const CRAWLER_LEG = [
    "BbbB",
    "SsSs",
    "sWsS",
    "SsxS",
    "sSSs",
    "NyyN"
  ];

  // ---- BOMERS: mismo sistema de rejilla que el resto de zombis ----
  // Cabeza + tronco (20 filas, como todos) y sus piernas, así entra por
  // buildZombieGrid()/drawSpriteCached() sin nada especial.
  // La cabeza va DE PERFIL igual que ZOMBIE_HEAD: pelo detrás, un solo ojo
  // hundido con su punto de brillo, y la mandíbula descolgada al frente
  // con un diente suelto. Sangre en la sien, el pómulo, la barbilla y
  // repartida por la barriga.
  // Lo que lo distingue de lejos: tronco ancho de lado a lado y el
  // cinturón de cartuchos con las mechas asomando por encima.
  const BOMERS_HEAD = [
    "....HHHHHHH.......",
    "...HHhHHHHHhS.....",
    "..HhHHhHHhSSWwSs..",
    "..hHhSSSSSSSSSSs..",
    "..hsSSSDDDSSSSSs..",
    "..sSSSSDNDSSSSSs..",
    "..sSSSSSSSSSSWws..",
    "..sSSSSDDDDDDDTs..",
    "..sSSSsDDDDDDDTs..",
    "...sSwWwSSSSSs...."
  ];

  const BOMERS_TORSO = [
    "....sSSSSSSSSs....",
    "..sSSLLSSSSLLSSs..",
    "..sSsLLSSSSLLsSs..",
    ".sSSWwSSWSSSSSSSs.",
    "sSSSSSSSSSSSWwSSSs",
    "sSSWwSSSSSSSSSSSSs",
    "sSyySSyySSyySSyySs",
    "sRRrKRRrKRRrKRRrKs",
    "sKKKKKKKKKKKKKKKKs",
    "..sSSwWwSSSSSSSs.."
  ];

  // brazo suelto: se dibuja aparte del tronco para poder balancearlo en la
  // carrera, igual que drawLegPair() hace con las piernas
  const BOMERS_ARM = [
    "sSs",
    "sSs",
    "sSs",
    "sSs",
    "sSS",
    "LSL",
    "sLs"
  ];

  const BOMERS_LEG = [
    "CcCc",
    "CCcc",
    "CcCC",
    "CccC",
    "sSSs",
    "...."
  ];

  const BOMERS_PALETTE = {
    H:'#2a2418', h:'#3d3426', g:'#3c4431',
    S:'#8a9470', s:'#5f6a4c', L:'#a8b087', x:'#3a1810',
    D:'#1c1210', P:'#ff7a2f',
    M:'#4a0f0d', m:'#7e1f1a', T:'#ded9be',
    C:'#49556a', c:'#333c4c',
    W:'#7e1f1a', w:'#4a0f0d',
    B:'#49556a', b:'#333c4c', y:'#d8b06a',
    N:'#eaf2dc',
    R:'#a8342a', r:'#6e1c16', K:'#4a3a28'
  };
  // con la mecha encendida sólo cambian los cartuchos y las mechas: es una
  // paleta aparte para que el sprite horneado no se mezcle con el normal
  // el brazo de ATRÁS va en penumbra: es lo que hace que el cuerpo se lea
  // con volumen y se note que está de perfil, no de frente
  const BOMERS_PALETTE_ATRAS = Object.assign({}, BOMERS_PALETTE, {
    S:'#6b7457', s:'#48513a', L:'#828c69'
  });

  const BOMERS_PALETTE_CEBA = Object.assign({}, BOMERS_PALETTE, {
    R:'#ff5a2a', r:'#c23a10', y:'#ffd27a', K:'#5c4630'
  });


  /* =====================================================================
     PERRO — sprite de perfil, cuadrúpedo.
     El cuerpo va en una rejilla propia (33x15) y las patas en dos pares
     distintos: la delantera es recta, la trasera lleva el corvejón. Cada
     pata pivota desde el hombro (renderer.js), por eso no se despegan.
     La calavera pelada y los huesos usan los MISMOS tonos que el Pastor:
     los dos son la misma infección.
     ===================================================================== */
  const PERRO_BODY = [
      ".................................",
      "LL.......................S.......",
      "sSL...LLLLbLb...........Ss.......",
      ".sSLLLLLLSShSLLLLLLLLL.sSSS......",
      "..sSSSbLSSSSSSSSSSLLLSLsBBbB.....",
      "...sSSSSSSSSSSSSSSSSSSsSBBBBBb...",
      "....SWDDWSSsssSSSSSSSSsSbDDBBbb..",
      "....SWDWSSSssssSsbHbHSsSsDDSbbbbD",
      "....SSwSSSs...sssbwbwssSSwSSSSSSS",
      "....sSSSSss....ssHbHbWWsSSSsTbTbT",
      "....ssssss......ssSSSww.ssDDDDTD.",
      ".....ssss........sssss...sTbTssw.",
      "..................sss.........w..",
      ".................................",
      "................................."
  ];

  const PERRO_LEG_F = ["SSSs","LSSs","LSSs",".SSs",".sSs","..Ss","..Ss","..Ss",".sSs",".BBb"];
  const PERRO_LEG_R = ["SSSSs","LSSSs","LSSSs",".SSSs",".sSSs",".sSS.","sSS..","sSs..","sSs..","sBBb."];

  const PERRO_PALETTE = {
    S:'#7a8461', s:'#4e5739', L:'#96a077',
    H:'#2a2418', h:'#3d3426', D:'#12100c',
    T:'#ded9be', N:'#eaf2dc',
    W:'#7e1f1a', w:'#4a0f0d',
    B:'#b8b49c', b:'#8a8770'
  };
  // el par de patas del lado lejano va en penumbra: es lo que da volumen
  const PERRO_PALETTE_ATRAS = (function(){
    const o = {};
    for (const k in PERRO_PALETTE){
      const n = parseInt(PERRO_PALETTE[k].slice(1), 16);
      o[k] = '#' + ((((n>>16&255)*0.6|0)<<16) | (((n>>8&255)*0.6|0)<<8) | ((n&255)*0.6|0)).toString(16).padStart(6,'0');
    }
    return o;
  })();

  /* =====================================================================
     EL PASTOR — mismo despiece que el resto de zombis (cabeza + torso +
     par de piernas) más un brazo suelto que se dibuja a cada lado, como
     el del Bomers. Lo único distinto es que sus piernas son de 10 filas
     en vez de 6, para que se le vean las tibias y los pies de hueso: por
     eso renderer.js apoya su torso en PASTOR_LEG_ROWS y no en LEG_ROWS.
     ===================================================================== */
  const PASTOR_HEAD = [
      "......tTTt........",
      ".....tTTTTt.......",
      "....tTTThTTTt.....",
      "...tTTTthTTTTt....",
      "...tTSSSttSSTt....",
      "...tSDDDSSDDDt....",
      "...tSDVDSSDVDt....",
      "...tSDDDSSDDDt....",
      "....sSSvDDSSSs....",
      "....STtTTtTTtS....",
      "....SMMMMMMMMS....",
      ".....sTtTTts......"
  ];
  const PASTOR_TORSO = [
      "..vVvAAsSSsAAvVv..",
      ".vVEVAAAssAAAVEVv.",
      "..AAAtTDDDDTtAAA..",
      "..AAAtDvVVvDtAAA..",
      "..AlAtTvEEvTtAAA..",
      "..AAAtDvVVvDtAAA..",
      "..AAAtTDDDDTtAAA..",
      "...AAlAvAAAlAAA...",
      "...AGlAvAAAlGAA...",
      "...AAlAVAAAlAAA...",
      "...AGlAAAAAlGAA...",
      "...AAl.AAAA.lAA..."
  ];
  const PASTOR_ARM = [
      ".AAA.",
      ".AAA.",
      ".AAA.",
      ".AAl.",
      ".AAA.",
      ".SSs.",
      ".sSs.",
      ".sSs.",
      ".sSs.",
      "..Ss.",
      "..Ss.",
      "..Ss.",
      "TTTTT",
      "TtTtT",
      "T.T.T"
  ];
  const PASTOR_LEG = [
      "AAAAA",
      "AAAAA",
      ".AAA.",
      ".SSs.",
      ".sSs.",
      ".sSs.",
      ".sSs.",
      ".sSs.",
      ".SSs.",
      "TTtTt"
  ];

  const PASTOR_PALETTE = {
    H:'#1e2418', h:'#333d2a', g:'#2a3326',
    S:'#8a9a7a', s:'#4f5c42', L:'#b0bf9c', N:'#7bb04e',
    A:'#1c231c', G:'#2e392e', l:'#465046',
    T:'#c9c0a4', t:'#8d876f',
    D:'#0a0d07', M:'#1a0a0a', m:'#4a1414',
    V:'#9fbf3a', v:'#5f7a1f', E:'#e6f58a',
    W:'#7e1f1a', w:'#4a0f0d',
    x:'#5a2213', P:'#e0483a', C:'#2e392e', c:'#1c231c',
    B:'#2e392e', b:'#1c231c', y:'#465046'
  };
  // brazo del lado lejano, en penumbra (mismo truco que el Bomers)
  const PASTOR_PALETTE_ATRAS = (function(){
    const o = {};
    for (const k in PASTOR_PALETTE){
      const n = parseInt(PASTOR_PALETTE[k].slice(1), 16);
      o[k] = '#' + ((((n>>16&255)*0.62|0)<<16) | (((n>>8&255)*0.62|0)<<8) | ((n&255)*0.62|0)).toString(16).padStart(6,'0');
    }
    return o;
  })();

  /* =====================================================================
     LA ARPÍA — sprites: rejillas al mismo formato que el resto (19
     columnas cabeza/torso, igual que ZOMBIE_HEAD/TORSO), más una pieza
     de ala aparte que se rota desde su raíz (ARPIA_WING_ROOT) para el
     aleteo — mismo criterio que el brazo del Pastor/Bomers, pero con
     rotación real en vez de sólo traslación.
     ===================================================================== */
  const ARPIA_BODY_TOP = 9;    // primera fila con pixeles del cuerpo (pelo)

  const ARPIA_PALETTE = {
    K:'#0e0b0a',             // pelo negro profundo
    k:'#1e1916',             // pelo medio
    j:'#342c26',             // brillo del pelo
    S:'#b7b2a0',             // piel clara
    s:'#928c7a',             // piel media
    x:'#686354',             // piel sombra
    X:'#423e34',             // piel sombra profunda
    M:'#220c0b',             // boca fondo
    m:'#5c1a1a',             // boca carne
    T:'#e2dbc4',             // dientes
    E:'#0c0908',             // cuenca ocular
    F:'#b0a28a',             // pluma clara
    f:'#897e68',             // pluma media
    e:'#5f5747',             // pluma oscura
    g:'#3c372c',             // pluma borde
    R:'#756148',             // harapo claro
    r:'#564631',             // harapo medio
    v:'#3a2f20',             // harapo oscuro
    V:'#241d14',             // harapo borde
    B:'#c4bba5',             // venda
    b:'#968f7c',             // venda sombra
    C:'#c68442',             // garra clara
    c:'#8a5525',             // garra oscura
    o:'#6e1a16',             // sangre
  };

  const ARPIA_BODY = [
    "..................................................",
    "..................................................",
    "..................................................",
    "..................................................",
    "..................................................",
    "..................................................",
    "..................................................",
    "..................................................",
    "..................................................",
    ".........................K........................",
    "....................KKKKKKKKKKK...................",
    "..................KKKKjjjjjjjKKKK.................",
    ".................KKKKjjjKKKjjjKKKK................",
    "..............KKKKKKKKKxxxxxKKKKKKKKK.............",
    ".............KKKKKKKKxxsSSssxxKKKKKKKK............",
    ".............KKKKKKKxsSSSSSSssxKKKKKKK............",
    ".............KKKKKKxsSxxxxxxxssxKKKKKK............",
    ".............KKKKKkxxxxxxxxxxxxxkKKKKK............",
    ".............KKKKKxxxXXxxxxxXXxxxKKKKK............",
    ".............KKKKKxSXoEXxxxXEEXsxKKKKK............",
    ".............KKKKKxXEEEEXSXEEoEXxKKKKK............",
    ".............KKKKKxSEEEEXSXEEEEsxKKKKK............",
    ".............KKKKxsxXEEXSSSXEEXxsxKKKK............",
    ".............KKKKKxxxxSssXssSxxxxKKKKK............",
    ".............KKKKKxxxxssXXXssxxxxKKKKK............",
    ".............KKKKKxxxxXTTTTTXxXxxKKKKK............",
    "............KKKKKKxxxsTMTMTMTsXxxKKKKKK...........",
    "............KKKKKKKxsXMMmmmMMXXoKKKKKKK...........",
    "............KKKKKKKxsXMmmmmmMXsXKKKKKKK...........",
    "............KKKKKKKksXMmmmmmMXsXKKKKKKK...........",
    "...........KKKKKKKKkkXMmmmmmMXKkkKKKKKKK..........",
    "............KKKKKKkkKxTMmmmMTxKkkKKKKKK...........",
    "............KKKKKKkkKxXTTTTTXxKkkKKKKKK...........",
    "............KKKKKKkkKxXXXXXXXxKkkKKKKKK...........",
    "............KKKKKKkkKxXxxXxxXxKkkKKKKKK...........",
    "............KKKKKKKkKxXxxxxxXxKkKKKKKKK...........",
    "............KKKKKKKkKxxxssxxxxKkKKKKKKK...........",
    "............KKKKKKKKXXXXsssXXXKKKKKKKKK...........",
    "............KbKKKKKKKssXXXXXsvKKKKKKKKK...........",
    "............bBKKKKKKKvssssssvRKKKKKKKK............",
    "............BBKKKKKKKvvssxsRRRKKKKKKKX............",
    "..........bbBBKKKKKKKvvvvRRRRRKKKKKKKxX...........",
    "..........bBbbKKKKKKKvvvRRRRRRKKKKKKKxxX..........",
    "........b.bBBBKKKKKKKrrvRRRRRvKKKKKKKssxX.........",
    "........bbbbBBKKKKKKKrrrRRRRRvvKKKKKKsssxxX.......",
    "......bbBBBBbKKKKKKKvvrrrRRRrvvKKKKKKxsssxxx......",
    ".....bBbbbBBBKKKKKKKRRRRRRRRRRRKKKKKKKXxXssxX.....",
    ".....bBBBbbbbKKKKKKKvvvvvrrrrrrKKKKKKK..XxssxX....",
    ".....booBBbb.KKKKKKvVVovvVrrrrVrKKKKKKK...xssx....",
    "....Xboobb..KKKKKKKvVooovVrrrrVrKKKKKKK....ssxX...",
    "....xssX....KKKKKKKvVvoovVrrrrVrrKKKKKK....Xssx...",
    "....xss.....KKKKKKvvVvvvvVrrrrVrrKKKKKK.....ssx...",
    "....xsx.....KKKKKKvvVvvvvVVrrrVrrKKKKK......xsx...",
    "....xsx......KKKKKvvVvvvvVVrrrVrrKKKKK......xsx...",
    "....xss........VKKVVVVVVVVVVVVVVVKKv........ssx...",
    "....XXX.......VVKvVVVVVVVVVVooVVVVKvK.......XXX...",
    "....xsss......VKKvVVVVVVVVVVVVoVvvKKK......sssx...",
    "...XxxxXX....VVKKvVVVVVVVVVVVvVVrvKKK.....XXxxxX..",
    "...Xxxxxx....vvKKvVVVVVVVVVVVvVVVvKK......xxxxxX..",
    "....sXxssX...vvvv.VVVVVVVVvvvvVVVvVv.....XssxXs...",
    "....sxxsxx...vvvv.VooVVVVVvvvvVVVvVv.....xxsxxs...",
    "...xsssXscX...VVv.VVVoVVVVVvvvVVVVV.....XcsXsssx..",
    "..ssXssxscC...VV..VVVVVVVVVvVvVVVVr.....CcsxssXss.",
    ".ccXxsxxsXc...V...VVVVVVVVVVVv.VVVr.....cXsxxsxXcc",
    "Cc.ssXsXcc....V...VVVVV.VVVVV..VVVr......ccXsXss.c",
    "c..cX.sXcc....V...VVVVV.VVVVr..rrrr......ccXs.Xc..",
    "..ccX.cX.C....V...rrrV..VVVVr..rrrr......C.Xc.Xcc.",
    "..Cc.ccX.c........rrrV..VVVVr..rrrr......c.Xcc.cC.",
    "..c...C...........rrrV..VVVrr...VVr.........C...c.",
    "......c............VVr..rrrrr...rV..........c.....",
    "...................rV....rrrr....V................",
    "....................V....rrrr....V................",
    "....................V....rVr.....V................",
    "....................V....rVr......................",
    "..........................VV......................",
    "...........................V......................",
    "...........................V......................",
    "...........................V......................",
    "..................................................",
    ".................................................."
  ];

  const ARPIA_WING = [
    "..........................................",
    "..........................................",
    "..........................................",
    "..........................................",
    "...geee..e................................",
    "..gefFFFFFegee............................",
    ".ggfeFFFFFFFFFFeee........................",
    ".ggeeeeeeeeeeeeFFFeee.....................",
    "..gefeeeeeeeeeeeeeeFFe....................",
    "....gggeeeeffeeeeeeeeFee..................",
    "......ggffeeeeffeeeeeeeFe.................",
    ".......gggFFgeffefFeeeeeFFe...............",
    ".........gggfeeeeffefeeeeeFe..............",
    "...........gfffFeffefFFeeeeFee............",
    "...........ggggFfeeeffffeeeeFfe...........",
    ".............gFFFfFeffefFFeeeee...........",
    ".............ggFgfFeeeeffffeeeFee.........",
    "..............gggffFeeeffefFeeeee.........",
    "...............ggffFfFeffefFeeeeF.........",
    "...............ggggFfFeeeeffeFeeeFe.......",
    ".................ggFFgfFfeffeFFeeef.......",
    ".................ggFFffFFeffefFeeeef......",
    "..................gggfffFeeefffeeeeee.....",
    "...................ggfffFfFfefffFeffffe...",
    "...................ggffgFfFFefffFffffffe..",
    "....................ggggFffFeeeffffffffe..",
    "......................gFFFfFfFefeffffffee.",
    "......................ggFFfFfFefeffffffee.",
    "......................ggggfffFfeeffffffee.",
    "........................ggfffFffFeffffee..",
    "........................ggffFFffFeeeeeeee.",
    ".........................gggFFFfFeeeeeeee.",
    "...........................gFFFfFfeefeeee.",
    "...........................ggFFfFffeffef..",
    "...........................ggggffffeeefe..",
    ".............................ggfffFFFfee.."
  ];
  const ARPIA_WING_ROOT = [38, 31];   // [col,fila] donde el ala pivota sobre el hombro
  const ARPIA_BODY_W   = 50;
  const ARPIA_BODY_H   = 80;
  const ARPIA_SH_DX    = 7;   // separacion del hombro respecto al centro del cuerpo
  const ARPIA_SH_UP    = 44;   // filas del hombro contadas desde la base del sprite

  // símbolo de bufo: alas rojas flotando sobre la cabeza del zombie
  // marcado (renderer.js lo dibuja, ver drawArpiaBuffOverlay)
  const ARPIA_MARK_PALETTE = {
    W:'#ff4634',
    w:'#bc1c18',
    q:'#780e0e',
    L:'#ffa88c',
  };
  const ARPIA_MARK = [
    ".................................",
    ".................................",
    ".................................",
    ".................................",
    ".........qw...........wq.........",
    "......W..qww.........wwq..W......",
    "......qWWWqwwqwqLqwqwwqWWWq......",
    "....WWqqqWWWqwwwWwwwqWWWqqqWW....",
    "....qWWWWWWwqwwwWwwwqwWWWWWWq....",
    "....qqwwwwwwqqwqwqwqqwwwwwwqq....",
    ".....qqqqwwwwqqqqqqqwwwwqqqq.....",
    ".....qqqqwwqqqq...qqqqwwqqqq.....",
    "........qqqqq.......qqqqq........",
    ".................................",
    "................................."
  ];

  const ZOMBIE_STUMPS = [
    "....SsSs..sSsS....",
    "....wWww..wWww....",
    EMPTY18,
    EMPTY18,
    EMPTY18,
    EMPTY18
  ];

  function applyOverlay(rows, coords){
    const arr = rows.map(r => r.split(''));
    coords.forEach(([r,c,ch]) => { if (arr[r] && arr[r][c] !== undefined) arr[r][c] = ch; });
    return arr.map(r => r.join(''));
  }

  function pickZombieType(){
    // Capítulo 2: paciente de base y, desde la oleada 30, algún Bomers
    // muy de vez en cuando — con enfriamiento y nunca dos a la vez.
    if (typeof enHospital === 'function' && enHospital()){
      // el Pastor va PRIMERO: mientras haya uno vivo no sale otro, y su
      // enfriamiento es largo — uno solo ya cambia toda la oleada
      if (wave >= PASTOR_WAVE_START && pastorCd <= 0 && !hayPastorVivo()
          && Math.random() < PASTOR_PESO) return 'pastor';
      if (wave >= BOMERS_WAVE_START && bomersCd <= 0 && !hayBomersVivo()
          && Math.random() < BOMERS_PESO) return 'bomers';
      return 'paciente';
    }
    // Capítulo 1: intacto, con sus umbrales de siempre.
    const pool = [{type:'walker', weight:1}];
    if (wave >= 5) pool.push({type:'runner', weight:0.35});
    if (wave >= 10) pool.push({type:'riot', weight:0.28});
    if (wave >= 15) pool.push({type:'spitter', weight:0.24});
    if (wave >= 20) pool.push({type:'brute', weight:0.16});
    const total = pool.reduce((s,p) => s+p.weight, 0);
    let r = Math.random()*total;
    for (const p of pool){ if (r < p.weight) return p.type; r -= p.weight; }
    return 'walker';
  }

  function spawnBolt(z, kind, dmg){
    const startX = z.x;
    const startY = groundY + GROUND_DEPTH_OFFSET - z.h*0.6;
    const targetX = player.x;
    const targetY = groundY + GROUND_DEPTH_OFFSET - player.h*0.5;
    const dx = targetX - startX;
    const dur = Math.max(0.55, Math.abs(dx)/300);
    const vx = dx/dur;
    const vy = (targetY - startY - 0.5*ACID_GRAVITY*dur*dur)/dur;
    const splashRadius = kind === 'fire' ? 46 : 20;
    const visualSize = kind === 'fire' ? 8.5 : 4.2;
    bolts.push({ x:startX, y:startY, vx, vy, trail:[], life: dur+1.0, dead:false, kind, dmg, splashRadius, visualSize });
  }

  function spawnZombie(){
    // Antes era cara o cruz: medido sobre 400 apariciones salían 51%
    // seguidas del mismo lado, y ahí es donde nacía el embudo — con
    // suficiente suerte el jugador se quedaba un lado entero libre y
    // disparaba a la fila cómodo. Ahora la mayoría de las veces entra por
    // el lado que tiene MENOS enemigos, así que la horda tiende a
    // repartirse sola. Se deja un 25% al azar para que no sea un
    // metrónomo previsible de izquierda-derecha.
    let side;
    if (Math.random() < DIR_SPAWN_SESGO && (director.izq !== director.der)){
      side = director.izq < director.der ? -1 : 1;
    } else {
      side = Math.random() < 0.5 ? -1 : 1;
    }
    const x = side === -1 ? (camX - 30) : (camX + W + 30);
    const type = pickZombieType();
    // Las variantes quedan fijas para toda la vida del zombie.
    //   walker (la calle, cap 1) → la de siempre, o LA PELIRROJA
    //   paciente (hospital, cap 2) → sus 4 de siempre + VISITANTE y ENFERMERA
    // Cada mujer sale sólo en su capítulo y con la piel de esa horda.
    let variante = 0;
    if (type === 'paciente') {
      const opciones = PAC_VARIANTES;
      variante = opciones[Math.floor(Math.random()*opciones.length)];
    } else if (type === 'walker' && Math.random() < MUJ_PROB_CALLE) {
      variante = 5;
    }
    // los que se dibujan de una pieza traen su propia escala y su alto
    const ficha = (typeof spriteFichaDe === 'function')
      ? spriteFichaDe({ type, variante }) : null;
    // la dificultad usa la oleada EFECTIVA: en el capítulo 2 arranca de
    // nuevo en 1, así la primera oleada del hospital se siente como un
    // comienzo y no como una 26 con todo el escalado encima
    const wEf = oleadaEfectiva();
    const headBonus = Math.floor((wEf-1)/5);
    const bodyBonus = Math.floor((wEf-1)/2);

    let speedFactor = 1, scale = 1;
    let headHp = HEAD_HITS + headBonus;
    let bodyHp = BODY_HITS + bodyBonus;
    if (type === 'runner') speedFactor = 2.1;
    if (type === 'riot') speedFactor = 0.8;
    if (type === 'brute') { speedFactor = 0.65; scale = 1.55; headHp += 1; bodyHp *= 3; }
    // Bomers: entra arrastrándose (el sprint lo activa al verte, en su
    // táctica) y aguanta lo justo para dar miedo si no reaccionas pronto
    if (type === 'bomers') { speedFactor = BOMERS_LENTO; scale = BOMERS_SCALE; headHp = 2 + Math.floor(headBonus/2); bodyHp = 3 + bodyBonus; }
    // Pastor: mucha vida y muy lento. No escala con la oleada tan fuerte
    // como el resto porque su peligro no es él, es lo que saca del suelo.
    if (type === 'pastor') {
      speedFactor = PASTOR_VEL; scale = PASTOR_SCALE;
      headHp = PASTOR_VIDA_CABEZA + Math.floor(headBonus/2);
      bodyHp = PASTOR_VIDA_CUERPO + bodyBonus*2;
    }

    const spd = (30 + Math.random()*22) * (1 + (wEf-1)*0.12) * speedFactor;

    zombies.push({
      x, side, scale,
      w: 40,
      // el Pastor mide por filas de sprite (34) en vez de por la altura
      // estándar: es una cabeza más alto que cualquier otro del capítulo
      h: type === 'pastor' ? PASTOR_FILAS*ZOMBIE_PX*scale
         : ficha ? ficha.alto*ZOMBIE_PX*ficha.pxScale*scale : 83*scale,
      px: (ficha ? ZOMBIE_PX*ficha.pxScale : ZOMBIE_PX)*scale,
      speedMag: spd,
      speedMul: 1,
      type, variante,
      attackTimer: type==='brute' ? (2.5 + Math.random()*2) : 0,
      helmetHp: (type==='runner') ? runnerHelmetHp(wEf) : (type==='riot' ? riotHelmetHp(wEf) : 0),
      helmetBroken: type!=='runner' && type!=='riot',
      shieldHp: type==='riot' ? riotShieldHp(wEf) : 0,
      shieldUp: type==='riot',
      spitTimer: 1.5 + Math.random()*1.5,
      headHp, bodyHp,
      headDamaged: false,
      bodyStage: 0,
      legsGone: false,
      dead:false,
      dying:false,
      dyingT:0,
      contactT:0,
      bob: Math.random()*Math.PI*2,
      staggerT:0,
      // ---- estado táctico (se activa por oleada según TACTICS) ----
      // el corredor no lleva estado táctico: solo corre (speedFactor 2.1)
      formationMode: false,    // riot: se agrupan en línea
      formationCenter: null,
      spitterLane: null,       // spitter: -1 izq / 1 der (evita solaparse)
      retreatT: 0,             // brute: se retira si estás muy cerca
      // ---- Bomers ----
      alerta: false,           // ya te vio y esprinta
      mecha: 0,                // segundos que le quedan de mecha
      reventado: false,        // para que no pueda explotar dos veces
      // ---- reparto del Director ----
      rol: null,               // 'flanqueo' | 'escolta' | null
      muro: null,              // a quién escolta
      persecucion: 0,          // segundos de tirón tras cruzarte por encima
      ladoAnterior: undefined, // para detectar el cruce
      // sólo el corredor con su táctica activa arranca "sin lanzar": el
      // resto (y el corredor de las primeras oleadas) va directo, como
      // siempre. Así el campo no queda a medias en las oleadas tempranas.
      lanzado: !(type === 'runner' && wave >= TACTICS.RUNNER_WINDOW_WAVE),
      paciencia: RUNNER_PACIENCIA_MIN + Math.random()*(RUNNER_PACIENCIA_MAX - RUNNER_PACIENCIA_MIN),
      // ---- Pastor ----
      canal: 0,                // segundos que le quedan de canalización
      llamadaCd: PASTOR_LLAMADA_1A,
      bolaCd: 1 + Math.random()*1.5,
      mordida: 0               // (perro) enfriamiento del mordisco
    });
    if (type === 'bomers') bomersCd = BOMERS_ENFRIA_MIN + Math.random()*(BOMERS_ENFRIA_MAX - BOMERS_ENFRIA_MIN);
    if (type === 'pastor') pastorCd = PASTOR_ENFRIA_MIN + Math.random()*(PASTOR_ENFRIA_MAX - PASTOR_ENFRIA_MIN);
  }

  /* ---------------------------------------------------------------------
     LA ARPÍA — aparición independiente del resto de la horda: cadencia y
     tope propios (ver updateSpawning), no pasa por pickZombieType().
     --------------------------------------------------------------------- */
  function spawnArpia(){
    let side;
    if (Math.random() < DIR_SPAWN_SESGO && (director.izq !== director.der)){
      side = director.izq < director.der ? -1 : 1;
    } else {
      side = Math.random() < 0.5 ? -1 : 1;
    }
    const x = side === -1 ? (camX - 30) : (camX + W + 30);
    const wEf = oleadaEfectiva();
    const headBonus = Math.floor((wEf-1)/5);
    const bodyBonus = Math.floor((wEf-1)/2);
    const spd = (30 + Math.random()*22) * (1 + (wEf-1)*0.12) * 0.85;

    zombies.push({
      x, side, scale: ARPIA_SCALE,
      w: 40,
      // el alto va hasta el PRIMER pixel del sprite (el pelo), no hasta el
      // borde de la rejilla, para que la banda de cabeza caiga sobre la cara
      h: (ARPIA_LEG_ROWS + ARPIA_BODY_H - ARPIA_BODY_TOP) * ZOMBIE_PX * ARPIA_PX_SCALE,
      px: ZOMBIE_PX * ARPIA_PX_SCALE,
      speedMag: spd, speedMul: 1,
      type: 'arpia', variante: 0,
      attackTimer: 0,
      helmetHp: 0, helmetBroken: true,
      shieldHp: 0, shieldUp: false,
      spitTimer: 0,
      headHp: ARPIA_VIDA_CABEZA + Math.floor(headBonus/2),
      bodyHp: ARPIA_VIDA_CUERPO + bodyBonus,
      headDamaged: false, bodyStage: 0, legsGone: false,
      dead:false, dying:false, dyingT:0, contactT:0,
      bob: Math.random()*Math.PI*2, staggerT:0,
      formationMode:false, formationCenter:null,
      spitterLane:null, retreatT:0,
      facingDir: side,
      rol:null, muro:null, persecucion:0, ladoAnterior:undefined,
      lanzado:true, paciencia:0,
      alerta:false, mecha:0, reventado:false,
      canal:0, llamadaCd:0, bolaCd:0, mordida:0,
      // ---- La Arpía: sus dos gritos, cada uno con reloj propio ----
      gritoT: 0,
      gritoArmaCd: ARPIA_GRITO_ARMA_1A + Math.random()*2,
      gritoBufoCd: ARPIA_GRITO_BUFO_1A + Math.random()*3,
      buffsGiven: []
    });
  }

  /* ===========================================================================
     RASTRERO — aparición desde el suelo
     ---------------------------------------------------------------------------
     No pasa por spawnZombie() ni por pickZombieType(): en vez de entrar
     caminando por un borde de pantalla aparece cerca del jugador. Primero se
     abre una grieta de aviso (crawlerTelegraphs — todavía no hay entidad, sólo
     tierra removiéndose) y sólo al terminar ese aviso se empuja el zombie de
     verdad a zombies[], ya con emerging:true para que renderer.js lo dibuje
     trepando fuera del agujero en vez de aparecido de golpe.
     =========================================================================== */

  function spawnCrawler(x){
    const dir = x < player.x ? 1 : -1;
    const wEf = oleadaEfectiva();
    zombies.push({
      x, side: dir,
      scale: CRAWLER_SCALE,
      w: 40, h: 83*CRAWLER_SCALE,
      px: ZOMBIE_PX*CRAWLER_SCALE,
      // rápidos de verdad: mismo factor que el corredor del capítulo 1
      // (2.1). Con 1.12 se les dejaba atrás andando y el cerco no llegaba a
      // cerrarse nunca; a esta velocidad sí te alcanzan y el que hace de
      // tapón puede llegar a cortarte la salida.
      speedMag: (30 + Math.random()*22) * (1 + (wEf-1)*0.12) * 2.1,
      speedMul: 1,
      type: 'crawler', variante: 0,
      attackTimer: 0,
      helmetHp: 0, helmetBroken: true,
      shieldHp: 0, shieldUp: false,
      spitTimer: 0,
      // débil, pero no de un soplo: la cabeza sigue matándolo de un tiro
      // (premia apuntar), el cuerpo le aguanta uno más
      headHp: 1, bodyHp: 2,
      headDamaged: false, bodyStage: 0, legsGone: false,
      dead:false, dying:false, dyingT:0, contactT:0,
      bob: Math.random()*Math.PI*2, staggerT:0,
      formationMode: false, formationCenter: null,
      spitterLane: null, retreatT: 0,
      facingDir: dir,
      rol: null, muro: null, persecucion: 0, ladoAnterior: undefined, lanzado: true, paciencia: 0,
      // ---- trepando fuera del agujero: lo consume el early-return de
      // updateZombiesAI() y el dibujado de drawZombie() en renderer.js ----
      emerging: true,
      emergeT: CRAWLER_EMERGE_DUR
    });
  }

  /* ---------------------------------------------------------------------
     PERRO — sale del suelo con el MISMO sistema que el Rastrero.
     La única diferencia es quién abre la grieta: al Rastrero lo dispara
     matar zombies, al perro lo saca el Pastor.
     --------------------------------------------------------------------- */
  function spawnPerro(x){
    const dir = x < player.x ? 1 : -1;
    const wEf = oleadaEfectiva();
    const px = ZOMBIE_PX*PERRO_SCALE;
    zombies.push({
      x, side: dir,
      scale: PERRO_SCALE,
      w: 40,
      // 22 filas de sprite (12 de cuerpo visibles + 10 de pata): bajo y
      // largo, por eso obliga a bajar la mira
      h: 22*px,
      px,
      speedMag: (30 + Math.random()*22) * (1 + (wEf-1)*0.12) * PERRO_VEL,
      speedMul: 1,
      type: 'perro', variante: 0,
      attackTimer: 0,
      helmetHp: 0, helmetBroken: true,
      shieldHp: 0, shieldUp: false,
      spitTimer: 0,
      // aguanta bastante más que el rastrero (1/2): no se barren de pasada
      headHp: 2, bodyHp: 4 + Math.floor((wEf-1)/4),
      headDamaged: false, bodyStage: 0, legsGone: false,
      dead:false, dying:false, dyingT:0, contactT:0,
      bob: Math.random()*Math.PI*2, staggerT:0,
      formationMode: false, formationCenter: null,
      spitterLane: null, retreatT: 0,
      facingDir: dir,
      alerta:false, mecha:0, reventado:false,
      canal:0, llamadaCd:0, bolaCd:0, mordida:0,
      rol:null, muro:null, persecucion:0, ladoAnterior:undefined, lanzado:true, paciencia:0,
      emerging: true,
      emergeT: PERRO_EMERGE_DUR
    });
  }

  // abre N grietas repartidas alrededor del jugador (nunca encima suyo):
  // lado y distancia se sortean por separado en cada una, así la jauría
  // no sale toda del mismo costado
  function queuePerroBurst(n){
    for (let i=0;i<n;i++){
      const lado = Math.random() < 0.5 ? -1 : 1;
      const dist = PERRO_DIST_MIN + Math.random()*(PERRO_DIST_MAX - PERRO_DIST_MIN);
      const x = Math.max(30, Math.min(WORLD_WIDTH-30, player.x + lado*dist));
      crawlerTelegraphs.push({
        x, t: PERRO_TELEGRAPH + Math.random()*0.12, max: PERRO_TELEGRAPH,
        spawned:false, tipo:'perro'
      });
    }
  }

  // abre 3-5 grietas alrededor de un punto CERCA del jugador, nunca encima:
  // se ve venir por la grieta, no aparece bajo sus pies
  function queueCrawlerBurst(){
    const count = CRAWLER_BURST_SIZE_MIN + Math.floor(Math.random()*(CRAWLER_BURST_SIZE_MAX - CRAWLER_BURST_SIZE_MIN + 1));
    for (let i=0;i<count;i++){
      // lado y distancia SE SORTEAN POR SEPARADO en cada aparición: es lo
      // que reparte las grietas por el mapa. Con un punto de anclaje común
      // salían todas pegadas y siempre del mismo costado.
      const lado = Math.random() < 0.5 ? -1 : 1;
      const dist = CRAWLER_DIST_MIN + Math.random()*(CRAWLER_DIST_MAX - CRAWLER_DIST_MIN);
      const x = Math.max(30, Math.min(WORLD_WIDTH-30, player.x + lado*dist));
      crawlerTelegraphs.push({ x, t: CRAWLER_TELEGRAPH_DUR + Math.random()*0.18, max: CRAWLER_TELEGRAPH_DUR, spawned:false, tipo:'crawler' });
    }
    // el gruñido no suena en cada aparición: saliendo tan seguido se
    // volvía una alarma constante
    if (Math.random() < 0.35 && typeof playZombieGroan === 'function') playZombieGroan();
  }

  // se llama desde killZombie(): cada zombie común muerto (nunca un Rastrero,
  // para que no se encadenen ráfagas sobre ráfagas) tiene una probabilidad
  // media de abrir la siguiente, sujeta a: estar en el hospital, la oleada
  // mínima, el enfriamiento, y que la pantalla no esté ya saturada
  function tryCrawlerBurst(){
    // Cuando exista enHospital() (capítulo 2), queda restringido al hospital
    // solo. Mientras no exista todavía, basta con la oleada: así se puede
    // probar ya sin tener que esperar a que el capítulo esté terminado.
    if (typeof enHospital === 'function' && !enHospital()) return;
    if (typeof wave === 'undefined' || wave < CRAWLER_WAVE_START) return;
    // con un Pastor en pie la presión ya la pone la jauría: sumar
    // Rastreros encima satura la pantalla y deja de leerse quién es quién
    if (hayPastorVivo()) return;
    if (crawlerBurstCd > 0) return;
    if (typeof bossActive === 'function' && bossActive()) return;
    if (Math.random() > CRAWLER_BURST_CHANCE) return;
    const aliveCount = zombies.filter(z => !z.dead && !z.dying).length;
    const maxZombies = Math.min(MAX_ALIVE_ZOMBIES + Math.floor((oleadaEfectiva()-1)/6), 12);
    if (aliveCount >= maxZombies + 6) return;
    queueCrawlerBurst();
    crawlerBurstCd = CRAWLER_BURST_COOLDOWN_MIN + Math.random()*(CRAWLER_BURST_COOLDOWN_MAX - CRAWLER_BURST_COOLDOWN_MIN);
  }

  function updateCrawlerTelegraphs(dt){
    if (crawlerBurstCd > 0) crawlerBurstCd -= dt;
    if (!crawlerTelegraphs.length) return;
    crawlerTelegraphs.forEach(tg => {
      tg.t -= dt;
      if (tg.t <= 0 && !tg.spawned){
        tg.spawned = true;
        // misma grieta, dos inquilinos: el Rastrero sale solo por matar
        // zombies, el perro sólo si lo llamó el Pastor
        if (tg.tipo === 'perro') spawnPerro(tg.x); else spawnCrawler(tg.x);
        spawnParticles(tg.x, groundY + GROUND_DEPTH_OFFSET - 4, '#241c10', 8, 90);
        spawnChunks(tg.x, groundY + GROUND_DEPTH_OFFSET - 4, '#1a140c', 5, 100);
        if (tg.tipo === 'perro'){
          spawnParticles(tg.x, groundY + GROUND_DEPTH_OFFSET - 6, '#9fbf3a', 6, 110);
        }
      }
    });
    compact(crawlerTelegraphs, tg => !tg.spawned);
  }

  // la grieta de aviso: la dibuja render() pegada al asfalto, antes que
  // monedas y zombies, para que nada la tape
  function drawCrawlerTelegraphs(){
    if (!crawlerTelegraphs.length) return;
    const gl = groundY + GROUND_DEPTH_OFFSET;
    crawlerTelegraphs.forEach(tg => {
      if (tg.spawned) return;
      if (tg.x < camX - 60 || tg.x > camX + W + 60) return;
      const p = Math.max(0, Math.min(1, 1 - tg.t/tg.max));
      // la del perro es más ancha y va tintada del verde de la infección:
      // así se distingue de un vistazo de la del Rastrero
      const esPerro = tg.tipo === 'perro';
      const anchoTg = esPerro ? 1.5 : 1;
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.55*p;
      ctx.strokeStyle = esPerro ? '#1a2408' : '#0a0805';
      ctx.lineWidth = esPerro ? 2.6 : 2;
      ctx.beginPath();
      ctx.moveTo(tg.x - 9*anchoTg, gl - 1);
      ctx.lineTo(tg.x - 3*anchoTg, gl - 7);
      ctx.lineTo(tg.x + 4*anchoTg, gl - 2);
      ctx.lineTo(tg.x + 10*anchoTg, gl - 6);
      ctx.stroke();
      ctx.globalAlpha = 0.2 + 0.3*p;
      ctx.fillStyle = esPerro ? '#2a3a10' : '#1a140c';
      ctx.beginPath();
      ctx.ellipse(tg.x, gl - 1, 13*anchoTg*Math.max(0.15,p), 4*Math.max(0.15,p), 0, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();
    });
  }

// marca en el suelo de la bola de ácido del Pastor: se dibuja pegada al
// asfalto (igual que las grietas), antes que zombies y monedas, para que
// se pueda leer y esquivar antes de que caiga
function drawMarcasAcido(){
  if (typeof bolts === 'undefined' || !bolts.length) return;
  const gl = groundY + GROUND_DEPTH_OFFSET;
  bolts.forEach(a => {
    if (!a.charco || a.dead) return;
    if (a.marcaX < camX - 60 || a.marcaX > camX + W + 60) return;
    const p = Math.max(0, Math.min(1, 1 - a.life/2.2));
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.45*p;
    ctx.strokeStyle = '#e6f58a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(a.marcaX, gl - 1, PASTOR_ACIDO_R*0.62, PASTOR_ACIDO_R*0.2, 0, 0, Math.PI*2);
    ctx.stroke();
    ctx.globalAlpha = 0.12 + 0.2*p;
    ctx.fillStyle = '#9fbf3a';
    ctx.beginPath();
    ctx.ellipse(a.marcaX, gl - 1, PASTOR_ACIDO_R*0.62*p, PASTOR_ACIDO_R*0.2*p, 0, 0, Math.PI*2);
    ctx.fill();
    ctx.restore();
  });
}

function updateSpawning(dt){
    if (bomersCd > 0) bomersCd -= dt;
    if (pastorCd > 0) pastorCd -= dt;

    // mientras vive el jefe la arena es un duelo: bossLanded() ya barre la
    // horda al aterrizar, pero si el spawner sigue corriendo vuelven a
    // entrar por los lados y arruinan la pelea. El reloj de oleada también
    // está congelado (updateWave sale antes), así que nada más los genera.
    if (typeof bossActive === 'function' && bossActive()) return;

    // ---- La Arpía: cadencia y tope PROPIOS, independientes de la horda
    // de a pie — así aparece predecible ("cada cierto tiempo, sin
    // exagerar") en vez de depender de cuánta pantalla haya llena ----
    if (wave >= ARPIA_WAVE_START){
      arpiaCd -= dt;
      if (arpiaCd <= 0){
        if (hayArpiasVivas() < ARPIA_MAX_ALIVE) spawnArpia();
        arpiaCd = ARPIA_SPAWN_CD_MIN + Math.random()*(ARPIA_SPAWN_CD_MAX - ARPIA_SPAWN_CD_MIN);
      }
    }

    const aliveCount = zombies.filter(z => !z.dead && !z.dying).length;
    const maxZombies = Math.min(MAX_ALIVE_ZOMBIES + Math.floor((oleadaEfectiva()-1)/6), 12);
    if (aliveCount <= maxZombies) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnZombie();
        const base = Math.max(1.4 - oleadaEfectiva()*0.09, 0.4);
        spawnTimer = base + Math.random()*0.5;
      }
    }
}

// aplica el empuje de UPG.enemyPushDistance() al zombie golpeado, en la
// dirección de vuelo de la bala; 0 sin la mejora correspondiente
function applyHitPush(z, b){
  const push = (typeof UPG !== 'undefined') ? UPG.enemyPushDistance() : 0;
  if (push > 0 && !z.dead && !z.dying) {
    z.x += (b.vx >= 0 ? 1 : -1) * push;
  }
}

function resolveHeadHit(z, b){
                if (!z.helmetBroken) {
                // meta.armor: sólo lo lee UPG.damage() para el extra de
                // Ácido Corrosivo (consumible de tienda); nada más lo usa
                const dmgMult = upgDamage(bulletArmorDamage(b), { head:false, armor:true, x:z.x, y:b.y });
                z.helmetHp -= dmgMult;
                score += 5;
                dropCoins(z.x, b.y, upgCoins(1));
                scoreVal.textContent = score;
                spawnHelmetHitGore(z.x, b.y, z.helmetHp <= 0);
                playHelmetHitSound();
                z.staggerT = 0.15;
                if (z.helmetHp <= 0) z.helmetBroken = true;
              } else {
                const dmgMult = upgDamage(bulletBaseDamage(b), { head:true, x:z.x, y:b.y });
                z.headHp -= dmgMult;
                const isKill = z.headHp <= 0;
                // el Rastrero viene en enjambre y muere de un tiro: si diera
                // la recompensa normal, la oleada 30 se volvería una granja
                const lowValue = z.type === 'crawler';
                const jefazo = z.type === 'pastor' || z.type === 'arpia';
                score += isKill ? (jefazo ? 150 : lowValue ? 8 : 25) : (lowValue ? 2 : 8);
                dropCoins(z.x, b.y, upgCoins(isKill ? (jefazo ? 18 : lowValue ? 1 : 4) : 1));
                scoreVal.textContent = score;
                spawnHeadHitGore(z.x, b.y, isKill);
                if (!isKill) playHeadHitSound();
                if (!z.headDamaged) {
                  z.headDamaged = true;
                  z.speedMul = HEAD_SLOW_MULT;
                }
                z.staggerT = 0.2;
                if (isKill) killZombie(z);
              }
              applyHitPush(z, b);
}

function resolveFootHit(z, b){
                z.legsGone = true;
              z.speedMul *= FOOT_SLOW_MULT;
              score += 10;
              dropCoins(z.x, b.y, upgCoins(3));
              scoreVal.textContent = score;
              spawnParticles(z.x, b.y, '#ff2d4e', 10, 130);
              spawnChunks(z.x, b.y, '#d8d8c8', 6, 140);
              spawnChunks(z.x, b.y, '#4f7a35', 4, 110);
              playFootHitSound();
              z.staggerT = 0.25;
}

function resolveShieldHit(z, b){
                const dmgMult = upgDamage(bulletArmorDamage(b), { head:false, armor:true, x:z.x, y:b.y });
                z.shieldHp -= dmgMult;
              score += 3;
              dropCoins(z.x, b.y, upgCoins(1));
              scoreVal.textContent = score;
              spawnParticles(z.x, b.y, '#e8e8e8', 5, 90);
              spawnChunks(z.x, b.y, '#1f2a4a', 3, 100);
              playShieldHitSound();
              z.staggerT = 0.1;
              if (z.shieldHp <= 0) {
                z.shieldUp = false;
                score += 8; dropCoins(z.x, b.y, upgCoins(2));
                scoreVal.textContent = score;
                spawnParticles(z.x, b.y, '#8a9aac', 10, 150);
                spawnChunks(z.x, b.y, '#1f2a4a', 8, 160);
              }
              applyHitPush(z, b);
}

/* La glándula ocupa las filas 2..7 del torso, y el torso empieza donde
   acaba la cabeza (12 filas). Se calcula sobre la altura real del sprite
   para que siga cuadrando aunque cambie la escala. */
function enGlandula(z, y){
  const topY = groundY + GROUND_DEPTH_OFFSET - z.h;
  const fila = z.h / PASTOR_FILAS;
  return y >= topY + 13*fila && y <= topY + 19*fila;
}

function resolveGlandulaHit(z, b){
  const dmgMult = upgDamage(bulletBaseDamage(b), { head:false, x:z.x, y:b.y }) * PASTOR_GLANDULA_MULT;
  z.bodyHp -= dmgMult;
  z.bodyStage = Math.min(z.bodyStage + 1, BODY_HITS);
  const isKill = z.bodyHp <= 0;
  score += isKill ? 120 : 10;
  dropCoins(z.x, b.y, upgCoins(isKill ? 14 : 2));
  scoreVal.textContent = score;
  spawnParticles(z.x, b.y, '#e6f58a', 10, 150);
  spawnParticles(z.x, b.y, '#9fbf3a', 8, 120);
  if (!isKill && typeof playAcidSplashSound === 'function') playAcidSplashSound();
  z.staggerT = 0.2;
  // reventarle la glándula mientras canaliza le corta la llamada: los
  // perros no salen y el ácido salpica a los zombis de al lado
  if (z.canal > 0){
    z.canal = 0;
    z.llamadaCd = Math.max(z.llamadaCd, PASTOR_LLAMADA_CD*0.6);
    spawnParticles(z.x, b.y, '#e6f58a', 20, 210);
    zombies.forEach(o => {
      if (o === z || o.dead || o.dying) return;
      if (Math.abs(o.x - z.x) > 110) return;
      o.bodyHp -= 3;
      o.bodyStage = Math.min(o.bodyStage + 1, BODY_HITS);
      if (o.bodyHp <= 0) killZombie(o);
    });
  }
  if (isKill) killZombie(z);
  applyHitPush(z, b);
}

function resolveBodyHit(z, b){
                const dmgMult = upgDamage(bulletBaseDamage(b), { head:false, x:z.x, y:b.y });
                z.bodyHp -= dmgMult;
              z.bodyStage = Math.min(z.bodyStage + 1, BODY_HITS);
              const isKill = z.bodyHp <= 0;
              const lowValue = z.type === 'crawler';
              const jefazo = z.type === 'pastor';
              score += isKill ? (jefazo ? 150 : lowValue ? 4 : 12) : (lowValue ? 1 : 4);
              dropCoins(z.x, b.y, upgCoins(isKill ? (jefazo ? 18 : lowValue ? 1 : 2) : 1));
              scoreVal.textContent = score;
              spawnBodyHitGore(z.x, b.y, isKill);
              if (!isKill) playBodyHitSound();
              z.staggerT = 0.15;
              if (isKill) killZombie(z);
              applyHitPush(z, b);
}

function resolveBulletHits(){
  bullets.forEach(b => {
    if (b.dead) return;
    zombies.forEach(z => {
      // un Rastrero a medio salir todavía está bajo tierra: no recibe balas
      if (z.dead || z.dying || b.dead || z.emerging) return;
      // el perro es largo y bajo: su caja va por el sprite (33 celdas de
      // largo), no por la del humanoide, o sería imposible acertarle
      const hitW = z.type === 'perro' ? 15 * z.px
                 : z.type === 'pastor' ? 26 * z.scale
                 : 22 * z.scale;
      if (Math.abs(b.x - z.x) < hitW) {
        const topY = groundY + GROUND_DEPTH_OFFSET - z.h;
        const headBottomY = topY + HEAD_BAND*z.scale;
        const footTopY = groundY + GROUND_DEPTH_OFFSET - FOOT_BAND*z.scale;
        const feetY = groundY + GROUND_DEPTH_OFFSET;
        if (b.y >= topY && b.y <= feetY) {
          // penetración: si queda carga de UPG.pierceCount(), la bala sigue
          // viva y puede golpear a otro zombie en este mismo frame
          if (b.pierceLeft && b.pierceLeft > 0) b.pierceLeft -= 1;
          else b.dead = true;

          if (b.y <= headBottomY) {
            resolveHeadHit(z, b);
          } else if (z.type === 'pastor' && enGlandula(z, b.y)) {
            // PUNTO DÉBIL: la glándula del pecho. Daño doble y, si estaba
            // llamando, se le corta la invocación.
            resolveGlandulaHit(z, b);
          } else if (z.type === 'riot' && z.shieldUp) {
            // el escudo va ANTES que los pies: ahora tapa piernas y torso,
            // así que mientras esté en pie no existe el atajo de volarle
            // los pies. Una vez roto, las piernas vuelven a ser blanco.
            resolveShieldHit(z, b);
          } else if (z.type !== 'brute' && z.type !== 'bomers'
                     && z.type !== 'perro' && z.type !== 'pastor'
                     && z.type !== 'arpia'
                     && !z.legsGone && b.y >= footTopY) {
            resolveFootHit(z, b);
          } else {
            resolveBodyHit(z, b);
          }

          // bala explosiva (marcada por UPG.onShotFired cada 8 disparos):
          // daño de área a los zombies alrededor del impacto
          if (b.explosive && typeof UPG !== 'undefined') {
            UPG.triggerExplosion(z.x, b.y, z);
          }
        }
      }
    });
  });
  compact(bullets, b => !b.dead);
}

/* Movimiento que impone el papel repartido por el Director. Devuelve
   true si ya se ha encargado de mover al zombie, para que la táctica de
   cada tipo no lo mueva otra vez. */
function avanzarConRol(z, dt, dirToPlayer, spdMult){
  // ---- PERSECUCIÓN: el jugador acaba de cruzarle por encima ----
  // manda sobre todo lo demás: si te colaste, lo primero que hacen es
  // girarse y salir detrás tuyo
  if (z.persecucion > 0){
    z.x += z.speedMag * z.speedMul * spdMult * DIR_PERSECUCION_BOOST * dirToPlayer * dt;
    return true;
  }
  // ---- FLANQUEO: cerrar la salida que el jugador tenía libre ----
  if (z.rol === 'flanqueo'){
    z.x += z.speedMag * z.speedMul * spdMult * DIR_FLANQUEO_BOOST * dirToPlayer * dt;
    return true;
  }
  // ---- ESCOLTA: quedarse a la sombra del muro en vez de adelantarlo ----
  if (z.rol === 'escolta' && z.muro && !z.muro.dead && !z.muro.dying){
    const fuera = z.muro.x >= player.x ? 1 : -1;
    const objetivo = z.muro.x + fuera*DIR_ESCOLTA_HUECO;
    const d = objetivo - z.x;
    const paso = z.speedMag * z.speedMul * spdMult * dt;
    z.x += Math.abs(d) < paso ? d : (d >= 0 ? paso : -paso);
    return true;
  }
  return false;
}

/* ---------------------------------------------------------------------
   CORREDOR — elige el momento (oleada 12+)
   ---------------------------------------------------------------------
   Hasta la 11 sigue siendo lo que era: velocidad pura en línea recta, que
   es como el jugador lo aprende. A partir de ahí deja de correr a ciegas
   y espera SU momento: mientras el jugador está entero se queda
   merodeando fuera de alcance, y arranca cuando el jugador ya no puede
   contestar — recargando, o con alguien encima por el otro lado. Si la
   ventana no llega, se le acaba la paciencia y entra igual: no se queda
   nunca dando vueltas eternamente.
   --------------------------------------------------------------------- */
function updateRunnerTactic(z, dt, meleeRange){
  const dist = Math.abs(z.x - player.x);
  const dir  = player.x >= z.x ? 1 : -1;
  const spdMult = upgSpeedMult(dist);

  if (!z.lanzado){
    z.paciencia -= dt;
    const ventana = director.recargando || director.ocupado || z.rol === 'flanqueo';
    if (ventana || z.paciencia <= 0 || dist > RUNNER_MERODEO_MAX*1.6){
      z.lanzado = true;
      if (typeof playZombieGroan === 'function' && Math.random() < 0.5) playZombieGroan();
    } else {
      // merodeo: se mantiene en su banda sin comprometerse
      if (dist < RUNNER_MERODEO_MIN)      z.x -= dir * z.speedMag * 0.45 * dt;
      else if (dist > RUNNER_MERODEO_MAX) z.x += dir * z.speedMag * 0.55 * dt;
      else                                z.x += Math.sin(z.bob*0.7) * 16 * dt;
      return;
    }
  }

  if (dist > meleeRange){
    if (!avanzarConRol(z, dt, dir, spdMult)){
      z.x += z.speedMag * z.speedMul * spdMult * dir * dt;
    }
  } else {
    z.contactT -= dt;
    if (z.contactT <= 0){
      z.contactT = 0.55;
      spawnParticles(player.x, groundY + GROUND_DEPTH_OFFSET - player.h*0.6, '#ff2d4e', 8, 100);
      damagePlayer(Math.round(9 * zombieDmgMult(z)));
    }
  }
}

// ---- RIOT: formación defensiva en línea (oleada 10+) ----
function updateRiotTactic(z, dt, meleeRange){
  const nearbyRiot = zombies.filter(zz =>
    zz.type === 'riot' && !zz.dead && !zz.dying && zz !== z &&
    Math.abs(zz.x - z.x) < 130
  );

  const distToPlayer = Math.abs(z.x - player.x);
  const dirToPlayer = player.x >= z.x ? 1 : -1;
  const spdMult = upgSpeedMult(distToPlayer);

  if (nearbyRiot.length >= 1 && distToPlayer > meleeRange + 30) {
    const partner = nearbyRiot[0];
    z.formationMode = true;
    z.formationCenter = (z.x + partner.x) / 2;

    z.x += z.speedMag * z.speedMul * spdMult * dirToPlayer * dt * 0.85;
    if (Math.abs(z.x - partner.x) < 26) {
      z.x += (z.x < partner.x ? -1 : 1) * 14 * dt;
    }
  } else {
    z.formationMode = false;
    if (distToPlayer > meleeRange) {
      // el riot es muro: nunca flanquea ni escolta, pero si lleva escolta
      // detrás afloja un poco para no dejarlos atrás
      const conEscolta = zombies.some(o => o.rol === 'escolta' && o.muro === z && !o.dead && !o.dying);
      z.x += z.speedMag * z.speedMul * spdMult * dirToPlayer * dt * (conEscolta ? 0.9 : 1);
    } else {
      z.contactT -= dt;
      if (z.contactT <= 0) {
        z.contactT = 0.55;
        spawnParticles(player.x, groundY + GROUND_DEPTH_OFFSET - player.h*0.6, '#ff2d4e', 8, 100);
        damagePlayer(Math.round(9 * zombieDmgMult(z)));
      }
    }
  }
}

// ---- SPITTER: carriles de tiro y fuego desde detrás del muro (oleada 15+) ----
/* El carril se fijaba UNA sola vez: si el primer spitter aparecía solo se
   quedaba con carril 0 (sin desplazamiento lateral) para el resto de su
   vida, aunque después llegaran tres más. Comprobado en el juego actual.
   Ahora se revisa cuando cambia el número de spitters vivos. */
function updateSpitterTactic(z, dt, meleeRange){
  const distToPlayer = Math.abs(z.x - player.x);
  const dirToPlayer = player.x >= z.x ? 1 : -1;
  const spdMult = upgSpeedMult(distToPlayer);

  const otros = zombies.filter(zz => zz.type === 'spitter' && zz !== z && !zz.dead && !zz.dying);
  if (z.spitterLane === null || z.spitterCenso !== otros.length) {
    z.spitterCenso = otros.length;
    z.spitterLane = otros.length ? (z.x < otros[0].x ? -1 : 1) : 0;
  }

  // ---- detrás del muro ----
  // con un riot (o un brute) delante en su lado, el spitter deja de
  // acercarse y se queda a su sombra escupiendo por encima: para callarlo
  // hay que romper el escudo o rodear, no basta con dispararle de frente
  if (z.rol === 'escolta' && z.muro && !z.muro.dead && !z.muro.dying){
    avanzarConRol(z, dt, dirToPlayer, spdMult);
    z.spitTimer -= dt;
    if (z.spitTimer <= 0 && distToPlayer > 46) {
      spawnBolt(z, 'acid', 11);
      z.spitTimer = 1.9 + Math.random()*1.1;   // más seguido: está a cubierto
    }
    return;
  }

  if (distToPlayer > SPITTER_STOP_DIST) {
    if (!avanzarConRol(z, dt, dirToPlayer, spdMult)){
      z.x += z.speedMag * z.speedMul * spdMult * dirToPlayer * dt;
    }
  } else if (distToPlayer <= meleeRange) {
    z.contactT -= dt;
    if (z.contactT <= 0) {
      z.contactT = 0.55;
      spawnParticles(player.x, groundY + GROUND_DEPTH_OFFSET - player.h*0.6, '#ff2d4e', 8, 100);
      damagePlayer(9);
    }
  } else if (z.spitterLane !== 0) {
    z.x += z.spitterLane * 18 * spdMult * dt;
  }

  z.spitTimer -= dt;
  const coordBonus = z.spitterLane !== 0 ? 0.75 : 1;
  if (z.spitTimer <= 0 && distToPlayer > 46) {
    spawnBolt(z, 'acid', 11);
    z.spitTimer = (2.2 + Math.random()*1.3) * coordBonus;
  }
}

// ---- BRUTE: retirada táctica + emboscada (oleada 20+) ----
function updateBruteRetreatTactic(z, dt, distToPlayer){
  const dirToPlayer = player.x >= z.x ? 1 : -1;
  const spdMult = upgSpeedMult(distToPlayer);

  if (distToPlayer < BRUTE_ROAR_RADIUS + 70 && z.retreatT <= 0) {
    z.x -= dirToPlayer * z.speedMag * z.speedMul * spdMult * dt * 0.65;
    z.retreatT = 1.1;
  } else {
    z.retreatT -= dt;
    if (distToPlayer > BRUTE_ROAR_RADIUS + 70) {
      z.x += dirToPlayer * z.speedMag * z.speedMul * spdMult * dt;
    }
  }
}

/* ---------------------------------------------------------------------
   RASTRERO — cerco entre varios
   ---------------------------------------------------------------------
   Un rastrero suelto no da miedo: muere de dos tiros y pega poco. Lo que
   los hace peligrosos es que no te dejen sitio. Tres piezas:

   1. ANTICIPACIÓN — apuntan a donde VAS a estar, no a donde estás, así no
      se quedan siempre pegados a tu espalda mientras retrocedes.
   2. TAPÓN — el que ya está en el lado hacia el que huyes deja de
      perseguirte y trata de adelantarse para cerrarte la salida, con un
      empujón de velocidad. Los del otro lado siguen apretando: entre unos
      y otros te quedas en medio.
   3. SEPARACIÓN — se apartan entre ellos. Sin esto se apilan en la misma
      columna y el cerco no se lee en pantalla.

   Sólo recorre los rastreros vivos (unos pocos), así que el coste es
   despreciable incluso en móvil.
   --------------------------------------------------------------------- */
function updateCrawlerTactic(z, dt, meleeRange){
  const vx = player.vx || 0;
  const huye = vx > 25 ? 1 : (vx < -25 ? -1 : 0);
  const ladoZ = z.x >= player.x ? 1 : -1;

  let objetivo = player.x + vx*CRAWLER_ANTICIPACION;
  let acel = 1;
  if (huye !== 0 && ladoZ === huye){
    objetivo = player.x + huye*(meleeRange*1.15);
    acel = CRAWLER_TAPON_BOOST;
  }

  let empuje = 0;
  for (let i=0;i<zombies.length;i++){
    const o = zombies[i];
    if (o === z || o.type !== 'crawler' || o.dead || o.dying || o.emerging) continue;
    const d = z.x - o.x;
    const sep = Math.abs(d);
    if (sep < CRAWLER_SEPARACION){
      empuje += (d >= 0 ? 1 : -1) * (CRAWLER_SEPARACION - sep) * 1.8;
    }
  }

  const distJugador = Math.abs(z.x - player.x);
  if (distJugador > CRAWLER_DIST_REZAGADO) acel *= CRAWLER_BOOST_REZAGADO;
  const spdMult = upgSpeedMult(distJugador);

  if (distJugador > meleeRange){
    const dirObj = objetivo >= z.x ? 1 : -1;
    z.x += (z.speedMag * z.speedMul * spdMult * acel * dirObj + empuje) * dt;
  } else {
    z.x += empuje * dt;
    z.contactT -= dt;
    if (z.contactT <= 0){
      z.contactT = 0.55;
      spawnParticles(player.x, groundY + GROUND_DEPTH_OFFSET - player.h*0.6, '#ff2d4e', 8, 100);
      damagePlayer(4 + Math.floor(Math.random()*2));
    }
  }
}

/* ---------------------------------------------------------------------
   PERRO — cerco a toda velocidad
   ---------------------------------------------------------------------
   Misma idea que el cerco del Rastrero (anticipación + tapón +
   separación) pero a otra velocidad y pegando de verdad: un rastrero te
   raspa, un perro te arranca un trozo. Como salen de a tres y corren más
   que vos, retroceder en línea recta deja de funcionar: hay que usar el
   dash o matarlos.
   --------------------------------------------------------------------- */
function updatePerroTactic(z, dt, meleeRange){
  const vx = player.vx || 0;
  const huye = vx > 25 ? 1 : (vx < -25 ? -1 : 0);
  const ladoZ = z.x >= player.x ? 1 : -1;

  let objetivo = player.x + vx*PERRO_ANTICIPACION;
  let acel = 1;
  // el que ya está del lado hacia el que huyes se adelanta a cortarte
  if (huye !== 0 && ladoZ === huye){
    objetivo = player.x + huye*(meleeRange*1.2);
    acel = PERRO_TAPON_BOOST;
  }

  // se apartan entre ellos: sin esto la jauría se lee como un solo bulto
  let empuje = 0;
  for (let i=0;i<zombies.length;i++){
    const o = zombies[i];
    if (o === z || o.type !== 'perro' || o.dead || o.dying || o.emerging) continue;
    const d = z.x - o.x;
    const sep = Math.abs(d);
    if (sep < PERRO_SEPARACION){
      empuje += (d >= 0 ? 1 : -1) * (PERRO_SEPARACION - sep) * 2;
    }
  }

  const distJugador = Math.abs(z.x - player.x);
  const spdMult = upgSpeedMult(distJugador);

  if (z.mordida > 0) z.mordida -= dt;

  if (distJugador > meleeRange){
    const dirObj = objetivo >= z.x ? 1 : -1;
    z.x += (z.speedMag * z.speedMul * spdMult * acel * dirObj + empuje) * dt;
    // el ciclo de patas acompaña a la velocidad real
    z.bob += dt*4;
  } else {
    z.x += empuje * dt;
    z.contactT -= dt;
    if (z.contactT <= 0){
      z.contactT = PERRO_MORDISCO;
      spawnParticles(player.x, groundY + GROUND_DEPTH_OFFSET - player.h*0.5, '#ff2d4e', 9, 110);
      damagePlayer(PERRO_DANO_MIN + Math.floor(Math.random()*(PERRO_DANO_MAX - PERRO_DANO_MIN + 1)));
    }
  }
}

/* ---------------------------------------------------------------------
   EL PASTOR — distancia, llamada y bola de ácido
   ---------------------------------------------------------------------
   Nunca se acerca: mantiene una banda de distancia y retrocede más
   rápido de lo que avanza, así que perseguirlo cuesta. Mientras tanto
   alterna dos cosas que NUNCA se solapan:
     · LLAMADA  — se planta 1,2 s con los brazos arriba y abre tres
                  grietas alrededor tuyo. Mientras canaliza no se mueve:
                  es la única ventana limpia para castigarlo.
     · BOLA     — le arranca un trozo a su glándula y lo tira en
                  parábola. Marca el suelo antes de caer y deja charco.
   Si se queda sin perros vivos, la siguiente llamada se adelanta: la
   presión no baja nunca del todo mientras él siga en pie.
   --------------------------------------------------------------------- */
function soltarJauria(z){
  // rellena la jauría hasta su tamaño, no suma tres más cada vez
  const faltan = Math.max(1, PASTOR_JAURIA_MAX - contarPerrosVivos());
  queuePerroBurst(Math.min(faltan, PASTOR_PERROS));
  if (typeof playRoarSound === 'function') playRoarSound();
  const y = groundY + GROUND_DEPTH_OFFSET - z.h*0.55;
  spawnParticles(z.x, y, '#9fbf3a', 16, 150);
  spawnParticles(z.x, y, '#e6f58a', 10, 110);
}

function lanzarBolaAcido(z){
  const startX = z.x;
  const startY = groundY + GROUND_DEPTH_OFFSET - z.h*0.72;
  const targetX = player.x;
  const targetY = groundY + GROUND_DEPTH_OFFSET - player.h*0.5;
  const dx = targetX - startX;
  // vuelo largo a propósito: da tiempo a leer la marca del suelo y salir
  const dur = Math.max(0.75, Math.abs(dx)/420);
  const vx = dx/dur;
  const vy = (targetY - startY - 0.5*ACID_GRAVITY*dur*dur)/dur;
  bolts.push({
    x:startX, y:startY, vx, vy, trail:[], life: dur+1.2, dead:false,
    kind:'acid', dmg:PASTOR_BOLA_DANO,
    splashRadius:PASTOR_BOLA_RADIO, visualSize:7.5,
    // marca en el suelo + charco al reventar: es lo que lo distingue
    // del escupitajo normal del spitter
    charco:true, marcaX:targetX
  });
  if (typeof playBossAcidSpew === 'function') playBossAcidSpew();
  else if (typeof playFireballSound === 'function') playFireballSound();
  spawnParticles(startX, startY, '#9fbf3a', 8, 120);
}

function updatePastorTactic(z, dt, meleeRange){
  const dist = Math.abs(z.x - player.x);
  const dir  = player.x >= z.x ? 1 : -1;

  // ---- canalizando la llamada: clavado en el sitio ----
  if (z.canal > 0){
    z.canal -= dt;
    z.bob += dt*2;
    if (z.canal <= 0){
      soltarJauria(z);
      z.llamadaCd = PASTOR_LLAMADA_CD;
    }
    return;
  }

  // ---- posicionamiento: nunca cuerpo a cuerpo ----
  const spdMult = upgSpeedMult(dist);
  if (dist < PASTOR_DIST_MIN){
    z.x -= dir * z.speedMag * z.speedMul * spdMult * PASTOR_RETIRADA * dt;
  } else if (dist > PASTOR_DIST_MAX){
    z.x += dir * z.speedMag * z.speedMul * spdMult * dt;
  }
  z.x = Math.max(24, Math.min(WORLD_WIDTH - 24, z.x));

  // ---- llamada ----
  z.llamadaCd -= dt;
  const jauria = contarPerrosVivos();
  // con la jauría completa no vuelve a llamar: la presión es constante,
  // no acumulativa. En cuanto le matas uno, el reloj se acorta y a los
  // pocos segundos lo repone.
  if (jauria >= PASTOR_JAURIA_MAX){
    if (z.llamadaCd < 1) z.llamadaCd = 1;
  } else if (z.llamadaCd > PASTOR_LLAMADA_CD_SOLO){
    z.llamadaCd = PASTOR_LLAMADA_CD_SOLO;
  }
  if (z.llamadaCd <= 0 && jauria < PASTOR_JAURIA_MAX){
    z.canal = PASTOR_CANAL;
    z.llamadaCd = PASTOR_LLAMADA_CD;
    if (typeof playZombieGroan === 'function') playZombieGroan();
    return;
  }

  // ---- bola de ácido: sólo mientras te tiene lejos ----
  z.bolaCd -= dt;
  if (z.bolaCd <= 0 && dist > meleeRange*3){
    lanzarBolaAcido(z);
    z.bolaCd = PASTOR_BOLA_CD_MIN + Math.random()*(PASTOR_BOLA_CD_MAX - PASTOR_BOLA_CD_MIN);
  }
}

/* ---------------------------------------------------------------------
   BOMERS — acecho, sprint y mecha
   --------------------------------------------------------------------- */
function updateBomersTactic(z, dt, meleeRange){
  const dist = Math.abs(z.x - player.x);
  const dir  = player.x >= z.x ? 1 : -1;

  // mecha encendida: no hay vuelta atrás, ni siquiera matándolo
  if (z.mecha > 0){
    z.mecha -= dt;
    z.staggerT = 0.06;                       // tembleque de la mecha
    if (z.mecha <= 0) bomersExplode(z);
    return;
  }

  // todavía no te ha visto: se arrastra
  if (!z.alerta){
    if (dist < BOMERS_VISTA){
      z.alerta = true;
      // el sprint se aplica sobre su propia velocidad base, así respeta
      // el escalado por oleada que ya calculó spawnZombie()
      z.speedMag *= (BOMERS_RAPIDO / BOMERS_LENTO);
      if (typeof playZombieGroan === 'function') playZombieGroan();
      spawnParticles(z.x, groundY + GROUND_DEPTH_OFFSET - z.h*0.75, '#e0532a', 7, 90);
    } else {
      z.x += z.speedMag * z.speedMul * dir * dt;
      return;
    }
  }

  // ya corriendo: el ciclo de animación se acelera para que la zancada y
  // el braceo acompañen a la velocidad real, no se queden a paso de paseo
  z.bob += dt*7;

  // corriendo en línea recta: no rodea a nadie, va a por ti
  if (dist > meleeRange*1.1){
    z.x += z.speedMag * z.speedMul * upgSpeedMult(dist) * dir * dt;
  } else {
    z.mecha = BOMERS_MECHA;
  }
}

function bomersExplode(z){
  if (z.reventado) return;                   // una sola vez
  z.reventado = true;
  const y = groundY + GROUND_DEPTH_OFFSET - z.h*0.5;

  if (typeof playExplosionSound === 'function') playExplosionSound();
  spawnParticles(z.x, y, '#ffd27a', 20, 220);
  spawnParticles(z.x, y, '#e0532a', 26, 250);
  spawnChunks(z.x, y, '#7e1f1a', 12, 210);
  spawnChunks(z.x, y, '#49556a', 6, 170);

  // daño al jugador, cayendo con la distancia
  const d = Math.abs(z.x - player.x);
  if (d < BOMERS_RADIO){
    const cerca = 1 - d/BOMERS_RADIO;
    const dano = Math.round(BOMERS_DANO_BORDE + (BOMERS_DANO_CENTRO - BOMERS_DANO_BORDE)*cerca);
    if (!player.invulnerable && typeof applyKnockback === 'function'){
      applyKnockback(player.x >= z.x ? 1 : -1, 150);
    }
    spawnParticles(player.x, groundY + GROUND_DEPTH_OFFSET - player.h*0.6, '#ff2d4e', 10, 140);
    damagePlayer(dano);
  }

  // la onda no distingue bandos: también revienta a los suyos
  zombies.forEach(o => {
    if (o === z || o.dead || o.dying) return;
    if (Math.abs(o.x - z.x) > BOMERS_RADIO) return;
    o.bodyHp -= BOMERS_DANO_ZOMBIS;
    if (typeof BODY_HITS !== 'undefined') o.bodyStage = Math.min(o.bodyStage + 2, BODY_HITS);
    if (o.bodyHp <= 0) killZombie(o);
  });

  // charco del ácido de la infección: es el MISMO peligro que ya usa el
  // jefe (bosses.js), y updateBossHazards() lo procesa aunque no haya jefe
  if (typeof bossHazards !== 'undefined'){
    bossHazards.push({ kind:'acidpool', x:z.x, r:BOMERS_ACIDO_R, t:BOMERS_ACIDO_T, max:BOMERS_ACIDO_T, tick:0.2, bub:0 });
  }

  z.dead = true;                              // se va con la onda
}

/* ---------------------------------------------------------------------
   LA ARPÍA — vuela, se mantiene a distancia y administra sus dos
   gritos. Nunca entra en cuerpo a cuerpo ni ataca de contacto.
   --------------------------------------------------------------------- */
function updateArpiaTactic(z, dt){
  // ---- telégrafo: clavada en el aire mientras grita ----
  if (z.gritoT > 0){
    z.gritoT -= dt;
    return;
  }

  const dist = Math.abs(z.x - player.x);
  const dir  = player.x >= z.x ? 1 : -1;
  const spdMult = upgSpeedMult(dist);

  // ---- vuelo: nunca cuerpo a cuerpo, deriva lateral si está en su banda ----
  if (dist < ARPIA_DIST_MIN){
    z.x -= dir * z.speedMag * spdMult * ARPIA_RETIRADA * dt;
  } else if (dist > ARPIA_DIST_MAX){
    z.x += dir * z.speedMag * spdMult * dt;
  } else {
    z.x += Math.sin(z.bob*0.5) * 14 * dt;
  }
  z.x = Math.max(24, Math.min(WORLD_WIDTH - 24, z.x));

  // ---- grito de bloqueo de arma: sólo si no hay ya un bloqueo activo
  // (recurso único compartido entre todas las Arpías vivas) ----
  z.gritoArmaCd -= dt;
  if (z.gritoArmaCd <= 0){
    if (arpiaLockedWeapon === null) arpiaGritoArma(z);
    z.gritoArmaCd = ARPIA_GRITO_ARMA_CD_MIN + Math.random()*(ARPIA_GRITO_ARMA_CD_MAX - ARPIA_GRITO_ARMA_CD_MIN);
  }

  // ---- grito de bufo: cada Arpía lo administra por su cuenta ----
  z.gritoBufoCd -= dt;
  if (z.gritoBufoCd <= 0){
    arpiaGritoBufo(z);
    z.gritoBufoCd = ARPIA_GRITO_BUFO_CD_MIN + Math.random()*(ARPIA_GRITO_BUFO_CD_MAX - ARPIA_GRITO_BUFO_CD_MIN);
  }
}

// grito 1: bloquea el arma equipada del jugador y marca otra (de las que
// tiene compradas) para que cambie. Si sólo tiene un arma no hay a qué
// cambiar, así que no bloquea nada esa vez — nunca deja al jugador sin
// forma de disparar.
function arpiaGritoArma(z){
  const list = (typeof ownedWeaponsList === 'function') ? ownedWeaponsList() : [];
  if (list.length <= 1) return;
  const otras = list.filter(w => w !== weapon);
  if (!otras.length) return;
  arpiaLockedWeapon = weapon;
  arpiaTargetWeapon = otras[Math.floor(Math.random()*otras.length)];
  arpiaLockOwner = z;
  z.gritoT = ARPIA_GRITO_DUR;
  spawnParticles(z.x, groundY + GROUND_DEPTH_OFFSET - z.h*0.85, '#e05050', 12, 140);
  if (typeof playArpiaScreamSound === 'function') playArpiaScreamSound();
  if (typeof updateWeaponHUD === 'function') updateWeaponHUD();
}

// grito 2: marca 2-3 zombies vivos de la horda "de a pie" con más daño,
// velocidad y aguante, y el símbolo de alas rojas. Sin stacking: un
// zombie ya marcado no puede volver a elegirse.
function arpiaGritoBufo(z){
  const elegibles = zombies.filter(o =>
    o !== z && !o.dead && !o.dying && !o.buffed && ARPIA_BUFO_TIPOS.indexOf(o.type) !== -1
  );
  if (!elegibles.length) return;
  z.gritoT = ARPIA_GRITO_DUR;
  const quiere = ARPIA_BUFO_MIN_OBJ + Math.floor(Math.random()*(ARPIA_BUFO_MAX_OBJ - ARPIA_BUFO_MIN_OBJ + 1));
  const n = Math.min(elegibles.length, quiere);
  // baraja (Fisher-Yates) y toma los primeros n
  for (let i=elegibles.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    const tmp = elegibles[i]; elegibles[i] = elegibles[j]; elegibles[j] = tmp;
  }
  elegibles.slice(0, n).forEach(o => {
    o.buffed = true;
    o.buffedBy = z;
    o.headHp += ARPIA_BUFO_CABEZA_BONUS;
    o.bodyHp += ARPIA_BUFO_CUERPO_BONUS;
    o.speedMag *= ARPIA_BUFO_VEL_MULT;
    z.buffsGiven.push(o);
  });
  spawnParticles(z.x, groundY + GROUND_DEPTH_OFFSET - z.h*0.85, '#c23a3a', 14, 150);
  if (typeof playArpiaBuffSound === 'function') playArpiaBuffSound();
}

// quita el bufo de un zombie puntual (lo llama arpiaAlMorir por cada uno
// de los que había marcado la Arpía que acaba de morir)
function quitarBufo(o){
  if (!o || !o.buffed) return;
  o.buffed = false;
  o.buffedBy = null;
  o.headHp = Math.max(1, o.headHp - ARPIA_BUFO_CABEZA_BONUS);
  o.bodyHp = Math.max(1, o.bodyHp - ARPIA_BUFO_CUERPO_BONUS);
  o.speedMag /= ARPIA_BUFO_VEL_MULT;
}

// se llama desde killZombie(): libera el bloqueo de arma si fue ESTA
// Arpía quien lo puso, y retira de un golpe el bufo de todos los
// zombies que había marcado — matarla es la única forma de quitárselo
// a la horda entera de encima.
function arpiaAlMorir(z){
  if (arpiaLockOwner === z){
    arpiaLockedWeapon = null;
    arpiaTargetWeapon = null;
    arpiaLockOwner = null;
    if (typeof updateWeaponHUD === 'function') updateWeaponHUD();
  }
  if (z.buffsGiven && z.buffsGiven.length){
    z.buffsGiven.forEach(quitarBufo);
    z.buffsGiven.length = 0;
  }
  spawnParticles(z.x, groundY + GROUND_DEPTH_OFFSET - z.h*0.6, '#6b3a7a', 14, 160);
  spawnChunks(z.x, groundY + GROUND_DEPTH_OFFSET - z.h*0.6, '#3a2245', 8, 140);
}

function updateZombiesAI(dt){
      // el reparto de papeles va ANTES de mover a nadie: así todos deciden
      // sobre la misma foto del campo y no unos con la de este frame y
      // otros con la del anterior
      actualizarDirector(dt);
      zombies.forEach(z => {
      if (z.dead) return;
      z.bob += dt*6*z.speedMul;
      if (z.dying) {
        z.dyingT -= dt;
        if (z.dyingT <= 0) z.dead = true;
        return;
      }
      // ---- Rastrero trepando fuera del agujero: no avanza, no ataca y no
      // se le puede disparar hasta que termina de salir ----
      if (z.emerging) {
        z.emergeT -= dt;
        if (z.emergeT <= 0) {
          z.emerging = false;
          spawnParticles(z.x, groundY + GROUND_DEPTH_OFFSET - 6, '#4a3820', 6, 90);
          spawnChunks(z.x, groundY + GROUND_DEPTH_OFFSET - 4, '#241c10', 4, 80);
        }
        return;
      }
      const distToPlayer = Math.abs(z.x - player.x);
      const dirToPlayer = player.x >= z.x ? 1 : -1;
      z.facingDir = dirToPlayer;

      const meleeRange = 46 * (z.scale || 1);

      // ---- RASTRERO: cerco entre varios ----
      if (z.type === 'crawler') { updateCrawlerTactic(z, dt, meleeRange); return; }

      // ---- PERRO: cerco a toda velocidad ----
      if (z.type === 'perro') { updatePerroTactic(z, dt, meleeRange); return; }

      // ---- PASTOR: distancia, llamada y bola de ácido ----
      if (z.type === 'pastor') { updatePastorTactic(z, dt, meleeRange); return; }

      // ---- BOMERS: acecho, sprint y mecha ----
      if (z.type === 'bomers') { updateBomersTactic(z, dt, meleeRange); return; }

      // ---- LA ARPÍA: vuela, se mantiene a distancia, sus dos gritos ----
      if (z.type === 'arpia') { updateArpiaTactic(z, dt); return; }

      // ---- CORREDOR: elige el momento desde oleada 12 ----
      if (z.type === 'runner' && wave >= TACTICS.RUNNER_WINDOW_WAVE) {
        updateRunnerTactic(z, dt, meleeRange);
        return;
      }

      // ---- RIOT: formación desde oleada 10 ----
      if (z.type === 'riot' && wave >= TACTICS.FORMATION_WAVE) {
        updateRiotTactic(z, dt, meleeRange);
        return;
      }

      // ---- SPITTER: coordinación desde oleada 15 ----
      if (z.type === 'spitter' && !z.legsGone && wave >= TACTICS.RANGED_COORD_WAVE) {
        updateSpitterTactic(z, dt, meleeRange);
        return;
      }
      if (z.type === 'spitter' && !z.legsGone) {
        // comportamiento base (antes de oleada 15)
        const spdMult = upgSpeedMult(distToPlayer);
        if (distToPlayer > SPITTER_STOP_DIST) {
          if (!avanzarConRol(z, dt, dirToPlayer, spdMult)){
            z.x += z.speedMag * z.speedMul * spdMult * dirToPlayer * dt;
          }
        } else if (distToPlayer <= meleeRange) {
          z.contactT -= dt;
          if (z.contactT <= 0) {
            z.contactT = 0.55;
            spawnParticles(player.x, groundY + GROUND_DEPTH_OFFSET - player.h*0.6, '#ff2d4e', 8, 100);
            damagePlayer(9);
          }
        }
        z.spitTimer -= dt;
        if (z.spitTimer <= 0 && distToPlayer > 46) {
          spawnBolt(z, 'acid', 11);
          z.spitTimer = 2.2 + Math.random()*1.3;
        }
        return;
      }

      // ---- BRUTE: retirada táctica desde oleada 20 ----
      if (z.type === 'brute' && !z.legsGone && wave >= TACTICS.RETREAT_WAVE) {
        updateBruteRetreatTactic(z, dt, distToPlayer);
        updateBruteAttack(z, distToPlayer, dt);
        return;
      }

      // ---- comportamiento base (resto de zombies / oleadas tempranas) ----
      const spdMult = upgSpeedMult(distToPlayer);
      if (distToPlayer > meleeRange) {
        // si el Director le dio papel (cerrar la salida o escoltar al
        // muro), ese manda sobre el "camina recto hacia el jugador"
        if (!avanzarConRol(z, dt, dirToPlayer, spdMult)){
          z.x += z.speedMag * z.speedMul * spdMult * dirToPlayer * dt;
        }
      } else {
        z.contactT -= dt;
        if (z.contactT <= 0) {
          z.contactT = 0.55;
          spawnParticles(player.x, groundY + GROUND_DEPTH_OFFSET - player.h*0.6, '#ff2d4e', 8, 100);
          if (z.type === 'brute') {
            if (!player.invulnerable) {
              const pushDir = player.x >= z.x ? 1 : -1;
              applyKnockback(pushDir, 130);
            }
            damagePlayer(Math.round(16 * zombieDmgMult(z)));
          } else if (z.type === 'crawler') {
            // pega poco: el peligro del Rastrero es la cantidad, no el golpe
            damagePlayer(4 + Math.floor(Math.random()*2));
          } else {
            damagePlayer(Math.round(9 * zombieDmgMult(z)));
          }
        }
      }

      if (z.type === 'brute' && !z.legsGone) {
        updateBruteAttack(z, distToPlayer, dt);
      }
      });
    compact(zombies, z => !z.dead);
}

// la bola del Pastor deja el MISMO charco que ya usan el jefe y el
// Bomers: updateBossHazards() lo procesa aunque no haya jefe vivo
function soltarCharcoAcido(a){
  if (!a.charco) return;
  if (typeof bossHazards === 'undefined') return;
  bossHazards.push({
    kind:'acidpool', x:a.x, r:PASTOR_ACIDO_R,
    t:PASTOR_ACIDO_T, max:PASTOR_ACIDO_T, tick:0.2, bub:0
  });
  if (typeof playAcidSplashSound === 'function') playAcidSplashSound();
}

function updateBolts(dt){
    bolts.forEach(a => {
      a.vy += ACID_GRAVITY*dt;
      a.x += a.vx*dt;
      a.y += a.vy*dt;
      a.trail.push({x:a.x, y:a.y});
      if (a.trail.length > 6) a.trail.shift();
      a.life -= dt;
      const groundLevel = groundY + GROUND_DEPTH_OFFSET;
      const splashColor = a.kind === 'fire' ? '#ff6b2a' : '#9be83a';
      const splashColor2 = a.kind === 'fire' ? '#ffb020' : '#5a7a1f';
      if (!a.dead && Math.abs(a.x - player.x) < a.splashRadius && a.y > groundLevel - player.h && a.y < groundLevel + 6) {
        a.dead = true;
        spawnParticles(a.x, a.y, splashColor, a.kind==='fire' ? 16 : 10, a.kind==='fire' ? 170 : 130);
        spawnParticles(a.x, a.y, splashColor2, a.kind==='fire' ? 10 : 6, a.kind==='fire' ? 120 : 90);
        damagePlayer(a.dmg);
        soltarCharcoAcido(a);
      } else if (!a.dead && a.y >= groundLevel) {
        a.dead = true;
        spawnParticles(a.x, groundLevel, splashColor, 8, 110);
        soltarCharcoAcido(a);
      }
    });
    compact(bolts, a => !a.dead && a.life > 0);
}

let zombieGroanTimer = 2;
function updateZombieAmbience(dt){
  zombieGroanTimer -= dt;
  if (zombieGroanTimer <= 0 && zombies.length > 0) {
    playZombieGroan();
    zombieGroanTimer = 2.2 + Math.random()*3.3;
  }
}

function killZombie(z){
  z.dying = true;
  z.dyingT = 0.25;
  if (typeof UPG !== 'undefined') UPG.onKill(z);
  // La Arpía: libera el bloqueo de arma (si era suyo) y el bufo de todos
  // los zombies que había marcado — no interrumpe el resto del flujo,
  // cae en playDeathSound() normal más abajo
  if (z.type === 'arpia') arpiaAlMorir(z);
  // al Bomers matarlo no lo desactiva: sólo decide dónde revienta
  if (z.type === 'bomers') { bomersExplode(z); return; }
  // el Pastor revienta con toda la glándula encima: charco grande
  // debajo suyo, así que matarlo pegado a él se paga
  if (z.type === 'pastor') { pastorRevienta(z); return; }
  if (z.type === 'brute') bruteExplode(z);
  else playDeathSound();
  // cada zombie común muerto puede abrir una ráfaga de Rastreros; ni un
  // Rastrero, ni un perro, ni la Arpía (no es horda "de a pie"), para que
  // no se encadenen entre ellos
  if (z.type !== 'crawler' && z.type !== 'perro' && z.type !== 'arpia') tryCrawlerBurst();
}

function pastorRevienta(z){
  if (z.reventado) return;
  z.reventado = true;
  const y = groundY + GROUND_DEPTH_OFFSET - z.h*0.5;
  if (typeof playExplosionSound === 'function') playExplosionSound();
  spawnParticles(z.x, y, '#e6f58a', 24, 220);
  spawnParticles(z.x, y, '#9fbf3a', 26, 190);
  spawnChunks(z.x, y, '#5f7a1f', 12, 180);
  spawnChunks(z.x, y, '#c9c0a4', 8, 150);
  if (typeof bossHazards !== 'undefined'){
    bossHazards.push({
      kind:'acidpool', x:z.x, r:PASTOR_MUERTE_ACIDO_R,
      t:PASTOR_MUERTE_ACIDO_T, max:PASTOR_MUERTE_ACIDO_T, tick:0.2, bub:0
    });
  }
}

  function buildZombieGrid(z){
    if (z.type === 'pastor') return PASTOR_HEAD.concat(PASTOR_TORSO);
    if (z.type === 'bomers') return BOMERS_HEAD.concat(BOMERS_TORSO);
    if (z.type === 'arpia') return ARPIA_BODY;   // pieza única: cabeza y torso vienen juntos del mockup
    if (z.type === 'crawler') {
      // daño fijo, no progresivo: nace ya medio esqueleto
      return applyOverlay(ZOMBIE_HEAD, CRAWLER_HEAD_DAMAGE)
        .concat(applyOverlay(ZOMBIE_TORSO, CRAWLER_BODY_DAMAGE));
    }
    // por si alguien pide la rejilla fuera del render (bestiario, sombras)
    const _f = spriteFichaDe(z);
    if (_f) return spriteMontar(_f, 'anda', 0);
    if (z.type === 'paciente') {
      // el paciente no usa el sistema de heridas por bodyStage: ya trae
      // la sangre pintada en la bata, sumarle más lo ensuciaba todo
      return pacHead(z.variante||0).concat(pacTorso(z.variante||0));
    }
    let head;
    if (z.type === 'riot' && !z.helmetBroken)        head = RIOT_HEAD;      // yelmo integral blindado
    else if (z.type === 'runner' && !z.helmetBroken) head = RUNNER_HEAD;    // casco ligero
    else head = z.headDamaged ? applyOverlay(ZOMBIE_HEAD, ZOMBIE_HEAD_DAMAGE) : ZOMBIE_HEAD;
    const woundCount = Math.min(z.bodyStage*2, ZOMBIE_WOUND_POOL.length);
    const torso = woundCount > 0 ? applyOverlay(ZOMBIE_TORSO, ZOMBIE_WOUND_POOL.slice(0, woundCount)) : ZOMBIE_TORSO;
    return head.concat(torso);
  }

  function zombiePalette(type, variante){
    if (type === 'pastor') return PASTOR_PALETTE;
    if (type === 'arpia') return ARPIA_PALETTE;
    if (type === 'perro') return PERRO_PALETTE;
    if (type === 'bomers') return BOMERS_PALETTE;
    if (type === 'crawler') return CRAWLER_PALETTE;
    // las mujeres llevan la piel del zombi común de SU capítulo
    if (typeof MUJ_CAPITULO !== 'undefined' && MUJ_CAPITULO[variante])
      return MUJ_CAPITULO[variante] === 1 ? MUJ_PALETTE_CAP1 : MUJ_PALETTE_CAP2;
    if (type === 'paciente') {
      return variante === 3 ? PAC_PALETTE_QX : PAC_PALETTE;
    }
    if (type === 'runner') return RUNNER_PALETTE;
    if (type === 'riot') return RIOT_PALETTE;
    if (type === 'spitter') return SPITTER_PALETTE;
    if (type === 'brute') return BRUTE_PALETTE;
    return ZOMBIE_PALETTE;
  }