/* ============================================================
   ÚLTIMA LÍNEA — SKINS DEL OPERADOR
   ------------------------------------------------------------
   Registro de personajes jugables. Cada skin aporta su propia
   rejilla y paleta; el renderer pregunta cuál está activa y
   dibuja esa.

   · CABO  — el operador original (player.js: CAT_*). Se dibuja
             por piezas (cabeza/cuello/torso/piernas) porque cada
             una tiene su escala propia.
   · SUS   — soldado de 32x48 en una sola pieza, vista lateral.
             Se guarda TAL CUAL fue diseñada: no se reescala por
             partes ni se le tocan los píxeles. Lo único que se le
             quitó es el arma y el brazo delantero, porque el juego
             dibuja su propia cadena hombro->manga->arma->mano que
             rota al apuntar — dejar los suyos daría dos armas.

   La elección se guarda en localStorage y sobrevive entre
   partidas, igual que el Arsenal.
   ============================================================ */
(function(){
  'use strict';

  const CLAVE = 'ultimaLinea.skin';















































































































  const CABO_ROWS = [
    "......................nnnnnnnnn.................",
    "..................nnnnJJJJJJJJhnnnn.............",
    "................nnMMMMJhJJHHHHHJJJhnn...........",
    "..............nnhhMMMMMhJJJOOHhhhhhJhnn.........",
    ".............nMMMMMMMMMMMJJJJhhhhhhhHJhn........",
    "............nMMMMMMMMMMMMMJJJJhhhhhhhHHhn.......",
    "...........nJhMMMMMMMMMMMJJJJJhhhhhhjjHHhn......",
    "...........nJJJMMMMMMMMMJJJJJJhhhhhhjjjHhn......",
    "..........nJJJJhhJJJhJJJJJJJJJhhhhhhjjjHHhn.....",
    "..........nJJJJJJJJJJJJJJJJJJJhhhhhhjjjHHhn.....",
    "..........nhhhhhhhhhhhhhhhhhhhhhhhhhhhhjJJn.....",
    ".........nMMMMMMMMMMMJjJMJJJjJhhhMhhhhhJJJJn....",
    ".........nJJJJjJJJJJJJJJjJJJJJJJhjhhhhhhJJJn....",
    "..........nJJJJJJJJJJJhhhhhhhhhhhhhhhhhhhhnn....",
    "..........nJJJJJJJJJJJHHHHHHHHHHHHHHHHHHHHJhn...",
    "..........nJJHhHHHHhhJKKKKKKKKKKKKKKKKKKKKKkn...",
    "..........nJJhnvvvvnhJZZZBBBBBBBBBBBBBBZZZKkn...",
    "..........nJJhvPvvvvhJZZZBBBBBBBBBBBBBBZZZKkn...",
    "..........nJJhvvvvvvhJBBBBBBBBBBBBBBBBBZZZKkn...",
    "..........nJJhvvvvvvhJBBBBBBBBBBBBBBBBBBBBKkn...",
    "..........nJJhnvvvvnhJKKKKKKKKKKKKKKKKKKKkkn....",
    "..........nJJHJHHHHJhJSSSSSSSSSSSSSSSSSSsnn.....",
    "..........nJJJJJJJJJJJSSSSSSSSSSSSSSSSsssn......",
    "...........nJJJJJJJJJnLSSSSSSSSSSSSSSSsssn......",
    "............nnnhhhhHHJHSSSSSsQQQQQQQSSsssn......",
    "...............nhhhhHHHHSSSSSSSSSSSSSsssn.......",
    "................nnhhhhHHHHSSSSSSsssssssn........",
    "..................nvvvvvvvvvvvvvnnnnnnn.........",
    "..................nVVVVVVVVVVVVvn...............",
    "..................nnnnnnnnnnnnnnnnnnnnnn........",
    ".................nVVVVVVVVVVVVVVVVVUUUUun.......",
    ".................nvvvPPvvvvvvvvvvPPuuuuun.......",
    ".................nvvvvvvvMMMMMMMMMUuuuuunnn.....",
    ".................nvvvvvvvPMMMMMMMMUuuuGGGGGn....",
    ".................nvvPvvvvUuuuuuuuuMMMMGPggGn....",
    ".................nvvvvvvvUuuuuuPuuUuuuGgggGnnnn.",
    ".................nvvvvvvvUuuuuuuvuUuuuGgggGGGGGn",
    ".................nvvvvPvvUuuuuuuuuUuuuGgggGGggGn",
    ".................nvvvvvvvUuuuuuuuPUUUUGgggGGggGn",
    ".................nvvvvvvvUUUUUUUUUUvvvGGGGGGggGn",
    ".................nvvvvvvvvvvvvvvvvvvvvnnnnnGGGGn",
    "..................nnnnnnnnnnnnnnnnnnnn.....nnnn.",
    ".................nvvvvvvnnvvvvvnvvvvvvn.........",
    ".................nvPvPPvnnvPPvvnvPPPvvn.........",
    ".................nvvvvvvnnvvvvvnvvvvvvn.........",
    ".................nvvvvvvnnvvvvvnvvvvvvn.........",
    ".................nvvvvvvnnvvvvvnvvvvvvn.........",
    ".................nnnnnnnnnnnnnnnnnnnnnnn........",
    "................nvvvvvCCCWWWWWWCCCCvvvvvn.......",
    "................nvvvvvCCCWWWWWWCCCCvvvvvn.......",
    "................nvvvvvCCCWWWWWWCCCCvvvvvn.......",
    "................nvvvvvCCCWWWWWWCCCCvvvvvn.......",
    ".................nUUUUUUUUUUUUUUUUUUUunn........",
    ".................nUUUUUUUUUUUUUUUUUUUun.........",
    ".................nUUUUUUUUUUUUUUUUUUUun.........",
    ".................nUUUUUUUUUUUUUUUUUUUun.........",
    "................nUUUUUUUUUuuuuUUUUUUUUun........",
    "................nUUUUUUUUunnnnUUUUUUUUun........",
    "................nUUUUUUUUun..nUUUUUUUUun........",
    "................nUUUUUUUUun..nUUUUUUUUun........",
    "................nUMMMMMMUun..nUMMMMMMUun........",
    "...............nUUUuUUuUUun..nUUuUUuUUUun.......",
    "...............nUUUuuUUUUun..nUUUUUuuUUun.......",
    "...............nuUUUUUUUuun..nUUUUUUUuuun.......",
    "................nUuuUUUUUun..nUuuUUUUUun........",
    "................njUUUuuUUun..nUUUUuuUUjn........",
    "...............nnUUUjUUjUun..nUUjUUUjUunn.......",
    "..............nDPPPPPPPPPPdnnDPPPPPPPPPPdn......",
    "..............nDPPPPPPPDDDdnnDPPPPPPPDDDdn......",
    "..............nDPPPPPPPDDDdnnDPPPPPPPPDDdn......",
    "..............nddddddddddddnnddddddddddddn......",
  ];

  const CABO_RETRATO = [
    "......................nnnnnnnnn.................",
    "..................nnnnJJJJJJJJhnnnn.............",
    "................nnMMMMJhJJHHHHHJJJhnn...........",
    "..............nnhhMMMMMhJJJOOHhhhhhJhnn.........",
    ".............nMMMMMMMMMMMJJJJhhhhhhhHJhn........",
    "............nMMMMMMMMMMMMMJJJJhhhhhhhHHhn.......",
    "...........nJhMMMMMMMMMMMJJJJJhhhhhhjjHHhn......",
    "...........nJJJMMMMMMMMMJJJJJJhhhhhhjjjHhn......",
    "..........nJJJJhhJJJhJJJJJJJJJhhhhhhjjjHHhn.....",
    "..........nJJJJJJJJJJJJJJJJJJJhhhhhhjjjHHhn.....",
    "..........nhhhhhhhhhhhhhhhhhhhhhhhhhhhhjJJn.....",
    ".........nMMMMMMMMMMMJjJMJJJjJhhhMhhhhhJJJJn....",
    ".........nJJJJjJJJJJJJJJjJJJJJJJhjhhhhhhJJJn....",
    "..........nJJJJJJJJJJJhhhhhhhhhhhhhhhhhhhhnn....",
    "..........nJJJJJJJJJJJHHHHHHHHHHHHHHHHHHHHJhn...",
    "..........nJJHhHHHHhhJKKKKKKKKKKKKKKKKKKKKKkn...",
    "..........nJJhnvvvvnhJZZZBBBBBBBBBBBBBBZZZKkn...",
    "..........nJJhvPvvvvhJZZZBBBBBBBBBBBBBBZZZKkn...",
    "..........nJJhvvvvvvhJBBBBBBBBBBBBBBBBBZZZKkn...",
    "..........nJJhvvvvvvhJBBBBBBBBBBBBBBBBBBBBKkn...",
    "..........nJJhnvvvvnhJKKKKKKKKKKKKKKKKKKKkkn....",
    "..........nJJHJHHHHJhJSSSSSSSSSSSSSSSSSSsnn.....",
    "..........nJJJJJJJJJJJSSSSSSSSSSSSSSSSsssn......",
    "...........nJJJJJJJJJnLSSSSSSSSSSSSSSSsssn......",
    "............nnnhhhhHHJHSSSSSsQQQQQQQSSsssn......",
    "...............nhhhhHHHHSSSSSSSSSSSSSsssn.......",
    "................nnhhhhHHHHSSSSSSsssssssn........",
    "..................nvvvvvvvvvvvvvnnnnnnn.........",
    "..................nVVVVVVVVVVVVvn...............",
    "..................nnnnnnnnnnnnnnnnnnnnnn........",
    ".................nVVVVVVVVVVVVVVVYYYYUUun.......",
    ".................nvvvPPvvvvvvvvvvPPYYuuun.......",
    ".................nvvvvvvvMMMMMMYYYYYYYYunnn.....",
    ".................nvvvvvvvPMMMMMYYYYYYYYGGGGnnnnn",
    ".................nvvPvvvvUuuuwwyyYYYYYYYYEEEEEEE",
    ".................nvvvvvvvUuuuwwPyYYuYYYYYEEEEEEE",
    ".................nvvvvvvvUuwwyyyvYYYuYYYYXXXXXXX",
    ".................nvvvvPvvUuwwyyuyYYYYYYYYXXXXXXX",
    ".................nvvvvvvvUuuuwwyyPYYYYYYYgGXXXXn",
    ".................nvvvvvvvUUUUwwyyYYYYYYYYGGXXXXn",
    ".................nvvvvvvvvvvvvvwwwwvvXXXXnnGGGGn",
    "..................nnnnnnnnnnnnnwwwwnnXXXXn.nnnn.",
    ".................nvvvvvvnnvvvvvnvvvvvvnnn.......",
    ".................nvPvPPvnnvPPvvnvPPPvvn.........",
    ".................nvvvvvvnnvvvvvnvvvvvvn.........",
    ".................nvvvvvvnnvvvvvnvvvvvvn.........",
    ".................nvvvvvvnnvvvvvnvvvvvvn.........",
    ".................nnnnnnnnnnnnnnnnnnnnnnn........",
    "................nvvvvvCCCWWWWWWCCCCvvvvvn.......",
    "................nvvvvvCCCWWWWWWCCCCvvvvvn.......",
    "................nvvvvvCCCWWWWWWCCCCvvvvvn.......",
    "................nvvvvvCCCWWWWWWCCCCvvvvvn.......",
    ".................nUUUUUUUUUUUUUUUUUUUunn........",
    ".................nUUUUUUUUUUUUUUUUUUUun.........",
    ".................nUUUUUUUUUUUUUUUUUUUun.........",
    ".................nUUUUUUUUUUUUUUUUUUUun.........",
    "................nUUUUUUUUUuuuuUUUUUUUUun........",
    "................nUUUUUUUUunnnnUUUUUUUUun........",
    "................nUUUUUUUUun..nUUUUUUUUun........",
    "................nUUUUUUUUun..nUUUUUUUUun........",
    "................nUMMMMMMUun..nUMMMMMMUun........",
    "...............nUUUuUUuUUun..nUUuUUuUUUun.......",
    "...............nUUUuuUUUUun..nUUUUUuuUUun.......",
    "...............nuUUUUUUUuun..nUUUUUUUuuun.......",
    "................nUuuUUUUUun..nUuuUUUUUun........",
    "................njUUUuuUUun..nUUUUuuUUjn........",
    "...............nnUUUjUUjUun..nUUjUUUjUunn.......",
    "..............nDPPPPPPPPPPdnnDPPPPPPPPPPdn......",
    "..............nDPPPPPPPDDDdnnDPPPPPPPDDDdn......",
    "..............nDPPPPPPPDDDdnnDPPPPPPPPDDdn......",
    "..............nddddddddddddnnddddddddddddn......",
  ];

  const CABO_PALETTE = {
    B:'#4d5f70',
    C:'#0d0d0d',
    D:'#1c1d20',
    E:'#6b4326',
    G:'#1c1d20',
    H:'#6D7A4D',
    J:'#8A9A63',
    K:'#6a7078',
    L:'#f7dcb0',
    M:'#a8b87e',
    O:'#6b4a2a',
    P:'#3a3d42',
    Q:'#3a2a1e',
    S:'#dcae7e',
    U:'#6D7A4D',
    V:'#22242a',
    W:'#c9a63c',
    X:'#54575c',
    Y:'#3a3d42',
    Z:'#8FA3B8',
    d:'#0f1012',
    g:'#0f1012',
    h:'#4a5636',
    j:'#2e3620',
    k:'#3f454b',
    n:'#0d0c0a',
    s:'#ab7c50',
    u:'#4a5636',
    v:'#15171b',
    w:'#4a2f18',
    y:'#6a6f75',
  };

  const SUS_ROWS = [
    "...............nnnnn............",
    ".............nnJJJJhnn..........",
    "............nJJJJJHHJhn.........",
    "...........nJJJJJJJHHHhn........",
    "...........nJJJJJJJHHHhn........",
    "..........nJhJJJJJHhHHHhn.......",
    "..........nJHHHHHHHHhHHhnn......",
    "..........nJJHHHHHHHHHhHJhn.....",
    "..........nhhhhhhhhhhhhHhhn.....",
    "..........nhhhhhhhhhhhhhnn......",
    "..........nnnYYyyLLLLLLLn.......",
    ".........noYyyyyyLLLOOOLn.......",
    ".........noYyyyyLLLLOLOLn.......",
    ".........nyooyooLLLLLLLLLn......",
    "........nYYyyLLLLLLLLLLLn.......",
    "........nYYyyLLLLLLLLMMLn.......",
    "........nyyooyLLLLLLLLLLn.......",
    "........nYYyyonnLLLLLLLLn.......",
    "........nYYyyonnLSSsnn..........",
    "........noyoooUUTTSSsn..........",
    ".........noYyytUUTSSSs..........",
    ".........noYyytTTTtSSs..........",
    ".........noooytTTtstSS..........",
    ".........noYyytTTTtssS..........",
    "..........noootTTTTts...........",
    "...........nnntTTTTTt...........",
    "..............nLSSSsn...........",
    "..............nLSSSsn...........",
    ".............nC.CWC.Cn..........",
    ".............nRPPPPPpn..........",
    ".............nppPPPPpn..........",
    "............npppPPPPppn.........",
    "............npppPPPPpQn.........",
    "...........nppppPPPPpQpn........",
    "...........nppppPPPPpPpn........",
    "..........npRRQppPpRRQPpn.......",
    "..........npQQQpnppQQQPpn.......",
    ".........nppppppnnRPPPPpn.......",
    "........nppppppn.npPPPPpn.......",
    "........nppppppn..nRPPPpn.......",
    "........npppppn...nRPPPpn.......",
    ".......nDDRDRDdn.nDDRDRDdn......",
    ".......nDddddddn.nDddddddn......",
    ".......nDDDDDDdn.nDDDDDDdn......",
    ".......nddddddddnnddddddddn.....",
    ".......nddddddddnnddddddddn.....",
  ];

  /* rejilla ORIGINAL, con el arma incluida. Sólo se usa para el
     RETRATO del panel de Equipo Táctico: ahí no hay cadena de arma
     que dibujar encima, así que la versión sin arma se veía mocha.
     En partida se sigue usando SUS_ROWS (sin arma). */
  const SUS_RETRATO = [
    "...............nnnnn............",
    ".............nnJJJJhnn..........",
    "............nJJJJJHHJhn.........",
    "...........nJJJJJJJHHHhn........",
    "...........nJJJJJJJHHHhn........",
    "..........nJhJJJJJHhHHHhn.......",
    "..........nJHHHHHHHHhHHhnn......",
    "..........nJJHHHHHHHHHhHJhn.....",
    "..........nhhhhhhhhhhhhHhhn.....",
    "..........nhhhhhhhhhhhhhnn......",
    "..........nnnYYyyLLLLLLLn.......",
    ".........noYyyyyyLLLOOOLn.......",
    ".........noYyyyyLLLLOLOLn.......",
    ".........nyooyooLLLLLLLLLn......",
    "........nYYyyLLLLLLLLLLLn.......",
    "........nYYyyLLLLLLLLMMLn.......",
    "........nyyooyLLLLLLLLLLn.......",
    "........nYYyyonnLLLLLLLLn.......",
    "........nYYyyonnLSSsnnnn..nnn...",
    "........noyoooUUTTSSsnnnnnkkknnn",
    ".........noYyytUUTSSSsBBBkkkkkkk",
    ".........noYyytTTTtSSsBBRKRKRkkk",
    ".........noooytTTtstSSGKKKKKKknn",
    ".........noYyytTTTtssSSGKkKkkn..",
    "..........noootTTTTtsGgsKkknn...",
    "...........nnntTTTTTtggskkkn....",
    "..............nLSSSsnnnnnnn.....",
    "..............nLSSSsn...........",
    ".............nCKCWCKCn..........",
    ".............nRPPPPPpn..........",
    ".............nppPPPPpn..........",
    "............npppPPPPppn.........",
    "............npppPPPPpQn.........",
    "...........nppppPPPPpQpn........",
    "...........nppppPPPPpPpn........",
    "..........npRRQppPpRRQPpn.......",
    "..........npQQQpnppQQQPpn.......",
    ".........nppppppnnRPPPPpn.......",
    "........nppppppn.npPPPPpn.......",
    "........nppppppn..nRPPPpn.......",
    "........npppppn...nRPPPpn.......",
    ".......nDDRDRDdn.nDDRDRDdn......",
    ".......nDddddddn.nDddddddn......",
    ".......nDDDDDDdn.nDDDDDDdn......",
    ".......nddddddddnnddddddddn.....",
    ".......nddddddddnnddddddddn.....",
  ];

  const SUS_PALETTE = {
    K:'#4e5055',
    k:'#2a2c30',
    G:'#2f7fb8',
    g:'#1d5480',
    B:'#4aa6e0',
    C:'#2a2620',
    D:'#1c1d20',
    H:'#2a2b2f',
    J:'#44454a',
    L:'#f7dcb0',
    M:'#b06a70',
    O:'#241a12',
    P:'#4a4c52',
    Q:'#5c5e64',
    R:'#63656a',
    S:'#dcae7e',
    T:'#54565c',
    U:'#6e7076',
    W:'#c9a63c',
    Y:'#f8e08a',
    d:'#0f1012',
    h:'#161719',
    n:'#0d0c0a',
    o:'#a87c18',
    p:'#33353a',
    s:'#ab7c50',
    t:'#3a3c41',
    y:'#dcb03c',
  };


  /* ---------- despiece para animar el caminar ----------
     Sus está diseñada de una pieza, pero sus piernas ya vienen
     separadas por un hueco a partir de la fila 37. Aprovechando eso
     se corta en tres trozos SIN redibujar ni un píxel:
        · cuerpo          filas 0..36
        · pierna trasera  filas 37..45, columnas < 17
        · pierna delantera filas 37..45, columnas >= 17
     Cada trozo conserva el ancho completo de 32 columnas, así el
     centrado horizontal es idéntico al del sprite entero y las piezas
     calzan exactamente donde estaban.
  */
  const SUS_CORTE_FILA = 37;
  const SUS_CORTE_COL  = 17;

  function recorte(rows, f0, f1, c0, c1){
    const out = [];
    for (let r=f0; r<=f1 && r<rows.length; r++){
      let linea = '';
      for (let c=0; c<rows[r].length; c++){
        linea += (c>=c0 && c<=c1) ? rows[r][c] : '.';
      }
      out.push(linea);
    }
    return out;
  }


  /* ---------- parpadeo ----------
     El ojo de Sus es un "∏": una barra arriba (el párpado) y dos patitas
     cortas bajando. Para cerrarlo NO se dibuja un ojo nuevo: se le quitan
     las patitas y queda sólo la barra, que es exactamente cómo se lee un
     ojo cerrado a esta escala. Así el parpadeo respeta el diseño original
     en vez de sustituirlo por otra cosa.
     Se detecta sola la fila de las patitas (la última que tiene 'O'),
     para que siga funcionando si el ojo se mueve de sitio. */
  function conOjoCerrado(rows){
    let filaPatitas = -1;
    rows.forEach((f,i) => { if (f.indexOf('O') !== -1) filaPatitas = i; });
    if (filaPatitas < 0) return rows;
    return rows.map((f,i) => i === filaPatitas ? f.split('O').join('L') : f);
  }


  /* ---------- pose quieta ----------
     Sus está diseñada en postura de combate: las piernas abiertas,
     una adelante y otra atrás. Eso se ve bien CAMINANDO, pero parada
     queda como si estuviera siempre a punto de disparar.
     Para el reposo se juntan las dos piernas bajo la cadera — no se
     redibujan, se DESPLAZAN en columnas, así conservan exactamente el
     mismo dibujo, sombreado y contorno del diseño original.
     La pierna delantera se dibuja encima de la trasera, que es lo
     correcto de perfil: la que está más cerca tapa a la de atrás. */
  function desplazar(rows, dx){
    return rows.map(f => {
      const out = new Array(f.length).fill('.');
      for (let c=0; c<f.length; c++){
        if (f[c] === '.') continue;
        const d = c + dx;
        if (d >= 0 && d < f.length) out[d] = f[c];
      }
      return out.join('');
    });
  }

  const SUS_PARTES = {
    cuerpo:   recorte(SUS_ROWS, 0, SUS_CORTE_FILA-1, 0, 99),
    piernaA:  recorte(SUS_ROWS, SUS_CORTE_FILA, SUS_ROWS.length-1, 0, SUS_CORTE_COL-1),
    piernaB:  recorte(SUS_ROWS, SUS_CORTE_FILA, SUS_ROWS.length-1, SUS_CORTE_COL, 99),
    piernaFilas: SUS_ROWS.length - SUS_CORTE_FILA
  };
  SUS_PARTES.cuerpoParpadeo = conOjoCerrado(SUS_PARTES.cuerpo);
  // piernas juntas para la pose de reposo
  SUS_PARTES.piernaAQuieta = desplazar(SUS_PARTES.piernaA,  2);
  SUS_PARTES.piernaBQuieta = desplazar(SUS_PARTES.piernaB, -2);

  /* ---------- dónde agarra el arma ----------
     El pivote del arma de Cabo (GUN_Y_OFFSET) está calculado para SU
     hombro. Sus es más alta de torso y tiene las manos en otra fila, así
     que si se reutiliza el de Cabo el arma le queda flotando en el pecho.
     Se define por FILA y COLUMNA de la propia rejilla, de modo que si
     cambia la escala el arma sigue cayendo en la mano.
  */
  const SUS_MANO_FILA = 21;   // altura de las manos en su rejilla
  const SUS_MANO_COL  = 20;   // qué tan adelante van respecto del centro

  // Alto del operador original, para que Sus calce en el mismo espacio:
  // piernas + torso + cuello + cabeza, cada uno con su escala.
  function altoCabo(){
    try {
      return CAT_LEG.length*CAT_PX + CAT_TORSO.length*CAT_PX
           + CAT_NECK.length*CAT_PX + CAT_HEAD.length*CAT_HEAD_PX;
    } catch(e){ return 105; }
  }
  // escala de bloque de Sus: se calcula para igualar esa altura, así
  // ninguna skin se ve más grande que la otra dentro del juego
  function susPx(){
    return Math.max(1, (altoCabo() / SUS_ROWS.length));
  }


  /* ---------- despiece de Cabo ----------
     Mismo tratamiento que Sus: se corta en cuerpo + dos piernas para
     poder animar el caminar, aprovechando que las piernas ya vienen
     separadas por un hueco. No se redibuja ni un píxel. */
  const CABO_CORTE_FILA = 58;
  const CABO_CORTE_COL  = 27;
  const CABO_PARTES = {
    cuerpo:  recorte(CABO_ROWS, 0, CABO_CORTE_FILA-1, 0, 99),
    piernaA: recorte(CABO_ROWS, CABO_CORTE_FILA, CABO_ROWS.length-1, 0, CABO_CORTE_COL-1),
    piernaB: recorte(CABO_ROWS, CABO_CORTE_FILA, CABO_ROWS.length-1, CABO_CORTE_COL, 99),
    piernaFilas: CABO_ROWS.length - CABO_CORTE_FILA
  };
  {
    const [pAq, pBq] = desplazarSeguro(CABO_PARTES.piernaA, CABO_PARTES.piernaB, 2);
    CABO_PARTES.piernaAQuieta = pAq;
    CABO_PARTES.piernaBQuieta = pBq;
  }

  const CABO_MANO_FILA = 37;   // altura de las manos en su rejilla
  const CABO_MANO_COL  = 34;   // detrás del punto rojo del chaleco (cols
                                // 25-30) — antes estaba en la 44, casi en
                                // la punta de los dedos, y el cañón
                                // quedaba estirado sin nada que lo
                                // sostuviera de forma creíble

  function caboPx(){
    return Math.max(1, (altoCabo() / CABO_ROWS.length));
  }


  // Como desplazar(), pero SEGURA: en vez de mover todo el ancho de la
  // pieza el mismo número de columnas, mide el hueco real que hay
  // entre las dos piernas EN CADA FILA y nunca desplaza más de la
  // mitad de ese hueco. Así jamás se solapan.
  //
  // Hacía falta porque desplazar() a secas asume que hay hueco parejo
  // en toda la pierna (cierto en Sus), pero en Cabo el hueco se cierra
  // solo hasta cero abajo (las botas ya se tocan) y sólo queda margen
  // arriba (el muslo). Desplazar todo por igual solapaba las botas: la
  // pieza que se dibuja segunda tapaba a la primera con su propio
  // contorno, y ese contorno — pensado para ser el borde exterior de
  // una pieza separada — terminaba en medio de la silueta como una
  // línea negra que no tenía por qué estar ahí.
  function desplazarSeguro(piernaA, piernaB, maxDx){
    const filas = piernaA.length;
    const outA = [], outB = [];
    for (let r=0; r<filas; r++){
      const fa = piernaA[r], fb = piernaB[r];
      let maxA = -1;
      for (let c=0;c<fa.length;c++) if (fa[c] !== '.') maxA = c;
      let minB = fb.length;
      for (let c=0;c<fb.length;c++) if (fb[c] !== '.'){ minB = c; break; }
      const hueco = (maxA<0 || minB>=fb.length) ? maxDx*4 : (minB - maxA - 1);
      const dx = Math.max(0, Math.min(maxDx, Math.floor(hueco/2)));
      outA.push(desplazarFila(fa, dx));
      outB.push(desplazarFila(fb, -dx));
    }
    return [outA, outB];
  }
  function desplazarFila(fila, dx){
    const out = new Array(fila.length).fill('.');
    for (let c=0;c<fila.length;c++){
      if (fila[c]==='.') continue;
      const d = c+dx;
      if (d>=0 && d<fila.length) out[d] = fila[c];
    }
    return out.join('');
  }

  const SKINS = {
    cabo: { id:'cabo', nombre:'CABO',
            desc:'Operador original. Casco reglamentario y chaleco de asalto.',
            tipo:'entera', rows:CABO_ROWS, palette:CABO_PALETTE, px:caboPx,
            partes: CABO_PARTES, retrato: CABO_RETRATO,
            manoY: () => (CABO_ROWS.length - CABO_MANO_FILA) * caboPx(),
            manoX: () => (CABO_MANO_COL - (CABO_ROWS[0].length/2)) * caboPx() },
    sus:  { id:'sus',  nombre:'SUS',
            desc:'Tiradora. Casco negro, trenza rubia y equipo ligero.',
            tipo:'entera', rows:SUS_ROWS, palette:SUS_PALETTE, px:susPx,
            partes: SUS_PARTES, retrato: SUS_RETRATO,
            // altura del pivote del arma, medida desde el suelo
            manoY: () => (SUS_ROWS.length - SUS_MANO_FILA) * susPx(),
            // desplazamiento hacia adelante respecto del centro del sprite
            manoX: () => (SUS_MANO_COL - (SUS_ROWS[0].length/2)) * susPx() }
  };

  let actual = 'cabo';
  try {
    const g = localStorage.getItem(CLAVE);
    if (g && SKINS[g]) actual = g;
  } catch(e){}

  window.SKINS = {
    lista: () => Object.values(SKINS),
    actual: () => actual,
    datos: (id) => SKINS[id || actual] || SKINS.cabo,
    esEntera: () => SKINS[actual] && SKINS[actual].tipo === 'entera',
    elegir(id){
      if (!SKINS[id]) return false;
      actual = id;
      try { localStorage.setItem(CLAVE, id); } catch(e){}
      // el renderer cachea los sprites horneados por clave; se avisa
      // para que rehornee y no siga mostrando la skin anterior
      if (typeof window.__invalidarCacheSprites === 'function') window.__invalidarCacheSprites();
      return true;
    }
  };
})();
