// Motor del planeta de @planetadesdecero (ver cuentas/planetadesdecero/SERIE.md): un planeta en pixel art partido en dos,
// una cara siempre de día (desiertos, mesetas, oasis, salinas, ciudades y naves) y otra siempre de noche (bosque azul,
// campos de cristal, pantanos de setas, lagos oscuros, magia), con el palacio del Señor Emperador en una de las dos
// fronteras y unas ruinas misteriosas en la otra. Las personitas viven en tiempo real: andan, trabajan, hablan.
// Grande a propósito: 960×420 baldosas (7.680×3.360 px). El fondo se pinta por trozos de 512 px según se necesitan
// (así vale en un móvil) y el mapa da la vuelta en horizontal (es un planeta).
// Lo usan la sección «Planeta» del panel (panel/js/planeta.js) y, más adelante, los vídeos (misma semilla, mismo mundo).
//   const m = PlanetaMotor.crear({ estado, semilla });  m.paso(dt);  m.dibujar(ctx, cam, W, H);  m.quien(x, y)
(function () {
  const T = 8;                        // baldosa en píxeles del mundo
  // MAPA_GRANDE (23-12): el mundo con las tierras nuevas del sur. APAGADO por defecto; para probarlo, antes de cargar este archivo:
  //   globalThis.PLANETA_MAPA_GRANDE = true   (ver el bloque «MAPA GRANDE» más abajo y qué falta en el informe del encargo)
  const MAPA_GRANDE = typeof globalThis !== "undefined" && globalThis.PLANETA_MAPA_GRANDE === true, MH1 = 600; // MH1: donde acababa el mundo
  const MW = 960, MH0 = 420, MH = MAPA_GRANDE ? 1000 : MH1; // baldosas (el ancho da la vuelta). MH0: el mundo de siempre; de MH0 a MH, las Tierras
  // Lejanas (22-12): pasado el hielo del polo sur, donde unos aliens levantan su base. Lo de arriba no cambia nada.
  const PW = MW * T, PH = MH * T, CH = 512; // trozos del fondo
  const DIA_X = MW * 0.25, NOCHE_X = MW * 0.75, FRONTERA = MW * 0.5; // centros de cada cara; el palacio en la frontera

  // ── azar con semilla ──
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function hash3(x, y, z, seed) { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 974711) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  const PlanetaMotor_RANGOS = [["Colono", "🏕️"], ["Ciudadano", "🏠"], ["Caballero", "⚔️"], ["Barón", "🎖️"], ["Conde", "🏅"], ["Duque", "💎"], ["Gran Duque", "🌟"]];
  const lerp = (a, b, t) => a + (b - a) * t, sm = (t) => t * t * (3 - 2 * t);
  function ruido3(x, y, z, seed) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
    const a = hash3(xi, yi, zi, seed), b = hash3(xi, yi + 1, zi, seed), c = hash3(xi, yi, zi + 1, seed), d = hash3(xi, yi + 1, zi + 1, seed);
    const p = a + (hash3(xi + 1, yi, zi, seed) - a) * xf, q = b + (hash3(xi + 1, yi + 1, zi, seed) - b) * xf, r = c + (hash3(xi + 1, yi, zi + 1, seed) - c) * xf, s = d + (hash3(xi + 1, yi + 1, zi + 1, seed) - d) * xf;
    const u = p + (q - p) * yf, w = r + (s - r) * yf; return u + (w - u) * zf;
  }
  // ruido que da la vuelta en x: se muestrea sobre un cilindro
  function fbm(tx, ty, seed, escala, oct = 4) {
    const ang = (tx / MW) * Math.PI * 2, R = (MW / escala) / (Math.PI * 2);
    let a = 0, amp = 1, f = 1, n = 0; const co = Math.cos(ang) * R, se = Math.sin(ang) * R;
    for (let o = 0; o < oct; o++) { a += amp * ruido3(co * f, (ty / escala) * f, se * f, seed + o * 17); n += amp; amp *= 0.5; f *= 2; }
    return a / n;
  }
  const envolver = (x, w) => ((x % w) + w) % w;
  const distX = (a, b, w) => { const d = Math.abs(a - b) % w; return Math.min(d, w - d); };
  const haciaX = (a, b, w) => { let d = (a - b) % w; if (d > w / 2) d -= w; if (d < -w / 2) d += w; return d; }; // como distX, pero con signo: a − b por el camino corto
  // 0 = pleno día, 1 = plena noche, con una franja de crepúsculo suave en las dos fronteras
  function nocturnidad(tx) { const d = Math.cos(((tx - DIA_X) / MW) * Math.PI * 2); return sm(Math.max(0, Math.min(1, 0.5 - d * 1.6))); }

  // ── colores ──
  const HEX = new Map(), hex = (h) => { let c = HEX.get(h); if (!c) { c = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; HEX.set(h, c); } return c; }; // no se cambia nunca lo que devuelve: es el mismo para todos
  const mezclaA = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
  const css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  // por bioma: [día, noche]
  const BIO = {
    agua: [["#2fc9d0", "#2ac2cb", "#36d2d6"], ["#10306e", "#0e2b66", "#133576"]], // (23-12) de noche más azul: se tiene que ver que es agua
    hondo: [["#1f9fb8", "#1c97b0"], ["#091c52", "#0a1f5a"]],
    arena: [["#e6b955", "#e0b14d", "#ebc15f", "#dcab48"], ["#123a5c", "#113656", "#143f62"]],
    roca: [["#b5704a", "#ad6945", "#bd774f"], ["#2b2f55", "#272b4f", "#30355e"]],
    sal: [["#f3efe4", "#ebe6d8"], ["#3a4a7a", "#354470"]],
    oasis: [["#7fbf4a", "#74b544"], ["#1d4a6b", "#1a4463"]],
    cristal: [["#e6b955", "#e0b14d"], ["#1a3f6e", "#173a66", "#1d4677"]],
    pantano: [["#c9a14a", "#c39b44"], ["#2a1f4f", "#271d4a", "#2f2357"]],
    hielo: [["#dff4ff", "#d4eefa"], ["#5d6f9e", "#56679a"]],
    pradera: [["#b08a5a", "#a8825a", "#b89262"], ["#3a3466", "#36305f", "#3e386c"]], // el crepúsculo
    alien: [["#7fd6a8", "#74cc9e", "#8ae0b2", "#6cc496"], ["#1f4a4a", "#1c4444", "#235252"]], // las Tierras Lejanas: la llanura menta
    selva: [["#c25fa8", "#b8579f", "#cc68b2"], ["#3a1a48", "#361844", "#3f1e4e"]], // selva magenta, con lianas
    acido: [["#c4e04a", "#b8d642", "#cde852"], ["#2e4a1a", "#2a4518", "#33501e"]], // ciénaga ácida que burbujea
    dunas: [["#f2a07a", "#ea9672", "#f8aa84", "#e48e6a"], ["#4a2a4a", "#452746", "#502e50"]], // dunas de coral con agujas y huesos
    hongos: [["#5ab0e0", "#52a6d8", "#62bae8"], ["#102a50", "#0e264a", "#133058"]], // bosque de hongos azules que brillan
    volcan: [["#3a3036", "#342a30", "#40353c"], ["#1a1420", "#17121c", "#1d1724"]], // la ladera del volcán: basalto con grietas de lava
    ceniza: [["#7a7068", "#736a62", "#827870"], ["#2a2630", "#27232c", "#2e2a34"]], // el anillo de ceniza, con troncos quemados
    lava: [["#ff6a1a", "#ff7a2a", "#f25a12"], ["#e0480e", "#d84010", "#ec5214"]], // ríos de lava (no se pisan)
    yermo: [["#6a5862", "#62515b", "#71606a", "#5b4b54"], ["#2e2434", "#291f2f", "#33283a", "#251c2a"]], // la tierra muerta de la horda: ceniza morada con venas que brillan
  };
  const BIO_ID = Object.keys(BIO);
  // ── industria (al estilo de una fábrica lenta): cada extractor saca su recurso a su ritmo, lo lleva por una cinta y lo apila ──
  const INDUSTRIA = {
    mina: { rec: "hierro", i: "⛏️", col: "#9aa4b8", brillo: "#d8e0f0", por_hora: 6 },
    cantera: { rec: "piedra", i: "🪨", col: "#cfc6b8", brillo: "#f2ece2", por_hora: 8 },
    aserradero: { rec: "madera", i: "🪵", col: "#b07a40", brillo: "#e0a868", por_hora: 7 },
    extractor: { rec: "cristal", i: "💎", col: "#c07aff", brillo: "#f0d8ff", por_hora: 3 },
    // fábricas: cogen lo de su fuente (de) por una cinta (o por drones) y hacen otra cosa; gastan `gasta` de cada entrada por pieza
    fundicion: { rec: "lingotes", i: "🔩", col: "#d8dce8", brillo: "#ffffff", por_hora: 2, de: ["mina"], gasta: 2, cartel: 64 },
    ladrilleria: { rec: "ladrillos", i: "🧱", col: "#c8583a", brillo: "#f08a6a", por_hora: 2.5, de: ["cantera"], gasta: 2, cartel: 40 },
    carpinteria: { rec: "muebles", i: "🪑", col: "#c89058", brillo: "#f0c890", por_hora: 2, de: ["aserradero"], gasta: 2, cartel: 44 },
    taller_cristal: { rec: "lentes", i: "🔮", col: "#e0b0ff", brillo: "#ffffff", por_hora: 1, de: ["extractor"], gasta: 2, cartel: 44 },
    ensambladora: { rec: "robots", i: "🤖", col: "#b8c2d4", brillo: "#ffffff", por_hora: 0.25, de: ["fundicion", "taller_cristal"], gasta: 2, drones: true, cartel: 40 },
  };

  // ── el terreno: altura → agua/tierra/roca; humedad y «rareza» → oasis, salinas, cristal, pantano ──
  // Con sentido de clima: el agua manda en la humedad (oasis y pantanos en lo bajo y húmedo, salinas en cuencas secas,
  // cristal tierra adentro junto a las sierras); en las Tierras Lejanas, la latitud da la temperatura (frío junto a los hielos,
  // selva en el centro húmedo, dunas a la sombra seca de los volcanes) y cada volcán es un monte de verdad:
  // cráter de lava → coladas → basalto → anillo de ceniza → el bioma de al lado.
  const VOLCANES = [{ tx: 150, ty: MH0 + 92, r: 36 }, { tx: 705, ty: MH0 + 104, r: 30 }, { tx: 880, ty: MH0 + 62, r: 20 }];
  // ── el plano de las tres ciudades: una avenida recta (av) con la plaza en medio, al sur el barrio de casas en filas
  //    iguales a los dos lados de un paseo, y al norte la calle de los oficios (ofi) con los talleres. Todo simétrico.
  //    ver: calles que suben de la avenida a los talleres; W: hasta dónde llega la avenida; FILA: entre calles de casas.
  const PLANO = { palacio: { av: 64, W: 200, ofi: -36, ver: 110 }, dia: { av: 44, W: 136, ofi: -56, ver: 78 }, noche: { av: 44, W: 136, ofi: -56, ver: 78 } }, FILA = 52, COLS = 4;
  const PARCELAS = (() => { const L = []; for (const [c0, c1] of [[0, COLS], [COLS, COLS * 2]]) for (let f = 1; f <= 8; f++) for (let c = c0; c < c1; c++) for (const s of [-1, 1]) L.push([s * (30 + c * 42) - 2, f * FILA - 12, f]); return L; })(); // de la plaza hacia fuera, una a cada lado
  const MAPAS = new Map();
  function generar(seed) {
    const bio = new Uint8Array(MW * MH), alto = new Float32Array(MW * MH);
    const B = (n) => BIO_ID.indexOf(n);
    const FORZADO = { oasis: "oasis", pantano: "pantano", cristal: "cristal" };
    for (let y = 0; y < MH1; y++) for (let x = 0; x < MW; x++) {
      const i = y * MW + x, lejos = y >= MH0, polo = lejos ? MH1 - 1 - y : Math.min(y, MH0 - 1 - y);
      let e = fbm(x, y, seed, 150, 6), suyo = null;
      for (const L of LUGARES_T) { const d = Math.hypot(distX(x, L.tx, MW), (y - L.ty) * 1.25); if (d < L.r) { e = Math.max(e, 0.5 + 0.1 * (1 - d / L.r)); if (FORZADO[L.id] && d < L.r * 0.9) suyo = FORZADO[L.id]; } if (PLANO[L.id] && d < L.r * 1.5) e = Math.min(e, 0.6 + 0.3 * Math.max(0, d / L.r - 1)); } // donde va una ciudad, sin peñascos en medio
      { const P0 = LUGARES_T[0], dx = distX(x, P0.tx, MW) / 27, dy = y - P0.ty, d = Math.max(dx, dy > 0 ? dy / 63 : -dy / 22), k = d < 1 ? 1 : d < 1.35 ? 1 - (d - 1) / 0.35 : 0; if (k) e += (Math.max(0.47, Math.min(0.6, e)) - e) * sm(k); } // y hacia el sur, llano para que quepan todos
      // (MAPA_GRANDE) sitio para una ciudad de 1.500 vecinos: al sur del palacio, las sierras y lagunas que estorban se allanan.
      // La tierra que ya es firme no se toca, salvo las faldas de esas sierras (se rebajan): cambia lo que era peña, agua o ladera dentro de la zona.
      if (MAPA_GRANDE && y < MH0) { const P0 = LUGARES_T[0], dx = distX(x, P0.tx, MW), dy = y - P0.ty; if (dy > -22 && dy < 196 && dx < 206) { const borde = (fbm(x, y, seed + 210, 18, 2) - 0.5) * 16; if (dy < 185 + borde && dx < (dy >= 75 + borde ? 190 : 110) + borde) { if (e < 0.44) e = 0.47 + (0.44 - e) * 0.15; else if (e > 0.6) e = 0.6 - Math.min(0.04, (e - 0.6) * 0.2); } } }
      let vd = 9, vsombra = 0; // distancia (0 = cráter, 1 = fin de la ceniza) al volcán más cercano
      if (lejos) for (const V of VOLCANES) { const d = Math.hypot(distX(x, V.tx, MW), (y - V.ty) * 1.2) * (0.72 + 0.56 * fbm(x + 1500, y, seed + 123, 24, 3)) / V.r; if (d < vd) vd = d; }
      if (vd < 1) e = Math.max(e, 0.47) + 0.3 * (1 - vd) - (vd < 0.14 ? 0.12 * (1 - vd / 0.14) : 0); // el monte, con su cráter hundido
      if (vd < 1.7) vsombra = 1 - Math.max(0, vd - 1) / 0.7;
      alto[i] = e;
      const hu = fbm(x + 777, y, seed + 99, 70, 3), n = nocturnidad(x), ra_ = () => fbm(x + 333, y + 50, seed + 55, 45, 3); // solo se calcula donde hace falta
      const hum = hu + (0.5 - e) * 0.9; // lo bajo, cerca del agua, es más húmedo
      let b;
      if (polo < 10 + 9 * fbm(x, y, seed + 7, 30, 2) || (lejos && y < MH0 + 12 + 8 * fbm(x, y, seed + 8, 30, 2))) b = "hielo"; // el estrecho helado
      else if (vd < 1) {
        const colada = Math.abs(fbm(x, y + 900, seed + 124, 26, 3) - 0.5) < 0.008 + 0.022 * Math.max(0, 0.75 - vd);
        b = vd < 0.13 ? "lava" : vd < 0.72 ? (colada ? "lava" : "volcan") : "ceniza";
      }
      else if (lejos) {
        const lat = (y - MH0) / (MH1 - MH0), temp = 1 - Math.abs(lat - 0.55) * 2.2 + (fbm(x, y, seed + 130, 60, 2) - 0.5) * 0.3, h2 = hum - vsombra * 0.2;
        const base = Math.hypot(distX(x, FRONTERA - 60, MW), (y - MH0 - 95) * 1.25) + (fbm(x, y, seed + 141, 11, 2) - 0.5) * 16 < 47; // la corrupción avanza a lenguas
        if (e < 0.36) b = "hondo"; else if (e < 0.43) b = "agua"; else if (e > 0.7) b = "roca";
        else if (base) b = "yermo";
        else if (e < 0.475 && h2 > 0.5) b = "acido"; // ciénaga en la orilla baja y húmeda
        else if (temp < 0.32) b = h2 > 0.5 ? "hongos" : "alien"; // el frío junto a los hielos: hongos donde hay humedad
        else b = h2 > 0.56 ? "selva" : h2 < 0.42 ? "dunas" : "alien";
      }
      else if (e < 0.33) b = "hondo";
      else if (e < 0.41) b = "agua";
      else if (e > 0.68) b = "roca";
      else if (suyo) b = suyo;
      else if (Math.abs(n - 0.5) < 0.3 + 0.25 * fbm(x, y, seed + 31, 25, 3)) b = "pradera";
      else if (n < 0.5) b = hum > 0.6 ? "oasis" : (e < 0.47 && hu < 0.46) || (hu < 0.42 && ra_() > 0.66) ? "sal" : "arena"; // salinas: lagos secos
      else b = hum > 0.6 ? "pantano" : e > 0.5 && ra_() > 0.58 ? "cristal" : "arena";
      bio[i] = B(b);
    }
    return { bio, alto, seed };
  }
  // ── 🗺️ MAPA GRANDE (23-12, apagado por defecto: ver MAPA_GRANDE arriba) ─────────────────────────────────────────────────────────
  // El mundo crece hacia el sur, pasado un segundo estrecho helado: de la fila MH1 (600) a MH (1000). Lo de siempre NO cambia en nada
  // (mismas filas, mismos sitios, mismo terreno: generar() sigue haciendo solo las filas 0…MH1). Las tierras nuevas no se calculan al
  // abrir: se hacen a trozos de 32×32 baldosas la primera vez que alguien las mira (asegura), para no alargar la carga en el móvil.
  // Nombres provisionales, por descubrir. Cada tierra guarda un claro llano y sin árboles (solar) para una ciudad futura.
  const TIERRAS = !MAPA_GRANDE ? [] : [
    { id: "ambar", nombre: "Costa de Ámbar", clase: "A", tx: DIA_X, ty: MH1 + 150, rx: 150, ry: 85, solar: [DIA_X - 20, MH1 + 150] },
    { id: "medianoche", nombre: "Tierras de Medianoche", clase: "N", tx: NOCHE_X, ty: MH1 + 185, rx: 160, ry: 95, solar: [NOCHE_X + 25, MH1 + 180] },
    { id: "crepusculo", nombre: "Archipiélago del Crepúsculo", clase: "C", tx: FRONTERA, ty: MH1 + 275, rx: 120, ry: 70, islas: true, solar: [FRONTERA, MH1 + 275] },
    { id: "finisterre", nombre: "Isla del Fin del Mundo", clase: "F", tx: 0, ty: MH1 + 290, rx: 95, ry: 62, solar: [10, MH1 + 290] },
    { id: "corona", nombre: "Corona del Sur", clase: "A", tx: DIA_X + 60, ty: MH1 + 330, rx: 70, ry: 36, solar: [DIA_X + 60, MH1 + 330] },
  ];
  const SOLAR_R = 20; // baldosas: el claro reservado de cada tierra
  const enSolar = (tx, ty) => { for (const L of TIERRAS) if (distX(tx, L.solar[0], MW) < SOLAR_R && Math.abs(ty - L.solar[1]) < SOLAR_R * 0.8) return true; return false; };
  function tierraNueva(m, x, y, seed) { // una baldosa de las tierras nuevas → la apunta en m.bio y m.alto
    const B = (n) => BIO_ID.indexOf(n), i = y * MW + x, n = nocturnidad(x), base = fbm(x, y, seed + 201, 90, 5), tuerce = (fbm(x, y, seed + 202, 40, 2) - 0.5) * 0.5;
    let e = 0.27 + (base - 0.5) * 0.5, suya = null, peso = 0, claro = 0;
    for (const L of TIERRAS) { const d = Math.hypot(distX(x, L.tx, MW) / L.rx, (y - L.ty) / L.ry) + tuerce; if (d < 1.1) { const k = sm(Math.min(1, (1.1 - d) / 0.5)); if (k > peso) { peso = k; suya = L; } }
      const ds = Math.hypot(distX(x, L.solar[0], MW), (y - L.solar[1]) * 1.25) / SOLAR_R; if (ds < 1.5) claro = Math.max(claro, sm(Math.min(1, (1.5 - ds) / 0.5))); }
    if (suya) e += suya.islas ? peso * (0.1 + (fbm(x, y, seed + 203, 20, 3) - 0.42) * 0.75) : peso * 0.34;
    if (claro) e += (0.53 - e) * claro; // el solar: llano, seco y sin peñas
    m.alto[i] = e;
    const hu = fbm(x + 777, y, seed + 99, 70, 3), hum = hu + (0.5 - e) * 0.9, K = suya ? suya.clase : n < 0.4 ? "A" : n > 0.6 ? "N" : "C"; let b;
    if (y - MH1 < 9 + 8 * fbm(x, y, seed + 8, 30, 2) || MH - 1 - y < 10 + 9 * fbm(x, y, seed + 7, 30, 2)) b = "hielo"; // el segundo estrecho helado y el casquete del sur
    else if (e < 0.33) b = "hondo"; else if (e < 0.41) b = "agua";
    else if (claro > 0.6) b = K === "N" ? "cristal" : K === "C" ? "pradera" : K === "F" ? "alien" : "arena";
    else if (e > 0.68) b = "roca";
    else if (K === "A") b = hum > 0.58 ? "oasis" : e < 0.47 && hu < 0.46 ? "sal" : "arena";
    else if (K === "N") b = hum > 0.6 ? "pantano" : fbm(x + 333, y + 50, seed + 55, 45, 3) > 0.56 ? "cristal" : hu < 0.4 ? "hongos" : "arena";
    else if (K === "C") b = hum > 0.56 ? "selva" : "pradera";
    else b = hum > 0.56 ? "selva" : hum < 0.42 ? "dunas" : "alien";
    m.bio[i] = B(b);
  }
  const BLQ = 32, BLQ_W = MW / BLQ;
  function asegura(m, tx, ty) { // ¿está hecho el trozo de esa baldosa? Si no, se hace ahora (una sola vez)
    const y = Math.max(MH1, Math.min(MH - 1, ty)), bx = (envolver(tx, MW) / BLQ) | 0, by = ((y - MH1) / BLQ) | 0, k = by * BLQ_W + bx, H = m.hecho || (m.hecho = new Uint8Array(BLQ_W * Math.ceil((MH - MH1) / BLQ))); if (H[k]) return; H[k] = 1;
    const seed = m.seed ?? 20261220, y1 = Math.min(MH, MH1 + (by + 1) * BLQ); for (let yy = MH1 + by * BLQ; yy < y1; yy++) for (let xx = bx * BLQ; xx < (bx + 1) * BLQ; xx++) tierraNueva(m, xx, yy, seed);
  }
  const altoEn = (m, tx, ty) => { const y = Math.max(0, Math.min(MH - 1, ty)); if (y >= MH1) asegura(m, tx, y); return m.alto[y * MW + envolver(tx, MW)]; };
  // la bruma de lo que aún no se ha descubierto (minimapa y vista de lejos): bandas de nube, más claras de día
  const brumaEn = (tx, ty, n) => { const v = 0.5 + 0.25 * Math.sin(tx * 0.045 + Math.sin(ty * 0.06) * 2.2) + 0.25 * Math.sin(ty * 0.085 + tx * 0.021), a = mezclaA([150, 170, 196], [34, 38, 74], n); return mezclaA(a, n < 0.5 ? [232, 238, 246] : [86, 92, 140], v * 0.75); };
  const bioEn = MAPA_GRANDE ? (m, tx, ty) => { if (ty >= MH1) asegura(m, tx, ty); return BIO_ID[m.bio[Math.max(0, Math.min(MH - 1, ty)) * MW + envolver(tx, MW)]]; } : (m, tx, ty) => BIO_ID[m.bio[Math.max(0, Math.min(MH - 1, ty)) * MW + envolver(tx, MW)]]; // con el mapa grande apagado, la de siempre (se llama miles de veces por fotograma)

  // Lugares (en baldosas). El palacio en la frontera del este; las ruinas, en la del oeste (para el futuro).
  const LUGARES_T = [
    { id: "palacio", nombre: "Palacio del Emperador", tx: FRONTERA, ty: MH0 / 2, r: 30, cara: "frontera" },
    { id: "dia", nombre: "Campamento del Sol", tx: DIA_X, ty: MH0 / 2 + 10, r: 26, cara: "dia", peso: 3 },
    { id: "puerto", nombre: "Puerto de Arena", tx: DIA_X - 90, ty: MH0 / 2 - 70, r: 16, cara: "dia" },
    { id: "oasis", nombre: "Oasis Esmeralda", tx: DIA_X + 95, ty: MH0 / 2 + 85, r: 16, cara: "dia" },
    { id: "noche", nombre: "Campamento de la Luna", tx: NOCHE_X, ty: MH0 / 2 - 10, r: 26, cara: "noche", peso: 3 },
    { id: "cristal", nombre: "Aldea de Cristal", tx: NOCHE_X + 95, ty: MH0 / 2 + 70, r: 16, cara: "noche" },
    { id: "pantano", nombre: "Pantano Violeta", tx: NOCHE_X - 95, ty: MH0 / 2 - 80, r: 16, cara: "noche" },
    { id: "aliens", nombre: "Base alienígena", tx: FRONTERA - 60, ty: MH0 + 95, r: 24, cara: "lejos" },
    { id: "ruinas", nombre: "Ruinas del Crepúsculo", tx: 0, ty: MH0 / 2 + 20, r: 18, cara: "frontera" },
  ];
  const LUGARES = Object.fromEntries(LUGARES_T.map((L) => [L.id, { ...L, x: L.tx * T, y: L.ty * T }]));

  // ── objetos y edificios (se dibujan en el trozo con coordenadas del mundo) ──
  // ── objetos con volumen: se dibujan una vez por tipo y variante (luz de arriba a la izquierda, sombra, contorno)
  //    y después solo se copian. Las luces mágicas (setas, cristales) se añaden aparte.
  const OSCURO = [10, 6, 24];
  const tonos = (col) => { const c = hex(col); return [mezclaA(c, OSCURO, 0.62), mezclaA(c, OSCURO, 0.34), c, mezclaA(c, [255, 255, 255], 0.32)].map(css); };
  const LX = -0.55, LY = -0.65, LZ = 0.52;
  function esfera(g, cx, cy, rx, ry, col, semilla, { hojas = 0, mitad = false, contorno = true } = {}) {
    const t = tonos(col), px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
    if (contorno) for (let y = -ry - 1; y <= (mitad ? 0 : ry + 1); y++) for (let x = -rx - 1; x <= rx + 1; x++) {
      const nx = (x + 0.5) / (rx + 1), ny = (y + 0.5) / (ry + 1); if (nx * nx + ny * ny <= 1) px(cx + x, cy + y, t[0]);
    }
    for (let y = -ry; y <= (mitad ? 0 : ry); y++) for (let x = -rx; x <= rx; x++) {
      const nx = (x + 0.5) / rx, ny = (y + 0.5) / ry, d = nx * nx + ny * ny; if (d > 1) continue;
      let l = LX * nx + LY * ny + LZ * Math.sqrt(1 - d);
      if (hojas) l += (hash3(x + 50, y + 50, 7, semilla) - 0.5) * hojas;
      let k = l < 0.02 ? 0 : l < 0.38 ? 1 : l < 0.72 ? 2 : 3;
      if (d > 0.78 && nx + ny > 0.3) k = Math.min(k, 1);
      px(cx + x, cy + y, t[k]);
    }
  }
  function cilindro(g, x0, y0, w, h, col, contorno = true) {
    const t = tonos(col);
    if (contorno) { g.fillStyle = t[0]; g.fillRect(x0 - 1, y0, w + 2, h); }
    for (let i = 0; i < w; i++) { const u = (i + 0.5) / w; g.fillStyle = t[u < 0.3 ? 3 : u < 0.7 ? 2 : 1]; g.fillRect(x0 + i, y0, 1, h); }
    if (w >= 6 && h >= 8) { // torres y muros redondos: hiladas de piedra con juntas al tresbolillo y algo de grano
      for (let yy = 3, f = 0; yy < h - 1; yy += 4, f++) { g.fillStyle = "rgba(10,6,24,.16)"; g.fillRect(x0, y0 + yy, w, 1); for (let i = (f % 2) * 2 + 1; i < w - 1; i += 4) g.fillRect(x0 + i, y0 + yy - 3, 1, 3); }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = hash3(x0 + i, y0 + j, 79, 1); if (q < 0.05) { g.fillStyle = q < 0.025 ? "rgba(255,255,255,.18)" : "rgba(10,6,24,.18)"; g.fillRect(x0 + i, y0 + j, 1, 1); } }
    }
  }
  function prisma(g, cx, yb, w, h, col) { // cristal: cara izquierda iluminada, derecha en sombra, arista brillante
    const t = tonos(col), m = (w - 1) / 2;
    for (let i = -1; i <= w; i++) { const top = yb - h + Math.round(Math.abs(i - m) * 1.6); g.fillStyle = t[0]; g.fillRect(cx - Math.floor(w / 2) + i, top - 1, 1, yb - top + 1); }
    for (let i = 0; i < w; i++) {
      const top = yb - h + Math.round(Math.abs(i - m) * 1.6), x = cx - Math.floor(w / 2) + i;
      g.fillStyle = t[i < m - 0.5 ? 3 : i > m + 0.5 ? 1 : 2]; g.fillRect(x, top, 1, yb - top);
      if (Math.abs(i - m) < 0.6) { g.fillStyle = "#ffffff"; g.fillRect(x, top + 1, 1, Math.max(1, (yb - top) >> 1)); }
    }
  }
  function cono(g, cx, yb, w, h, col, nieve) { // pino por pisos
    const t = tonos(col);
    for (let y = 0; y < h; y++) {
      const hw = Math.max(0, Math.round((y / h) * w / 2));
      g.fillStyle = t[0]; g.fillRect(cx - hw - 1, yb - h + y, hw * 2 + 3, 1);
      for (let x = -hw; x <= hw; x++) { g.fillStyle = nieve && y < 2 + (x & 1) ? "#f4fbff" : t[x < -hw / 3 ? 3 : x > hw / 3 ? 1 : 2]; g.fillRect(cx + x, yb - h + y, 1, 1); }
    }
  }
  function hoja(g, x, y, dx, dy, n, col) { // hoja de palmera: arco de píxeles, claro arriba y oscuro abajo
    const t = tonos(col);
    for (let i = 0; i < n; i++) { const xx = Math.round(x + dx * i), yy = Math.round(y + dy * i + (i * i) * 0.12); g.fillStyle = t[3]; g.fillRect(xx, yy, 1, 1); g.fillStyle = t[1]; g.fillRect(xx, yy + 1, 1, 1); g.fillStyle = t[0]; g.fillRect(xx, yy + 2, 1, 1); }
  }
  // un pico de montaña: cara izquierda al sol, derecha en sombra, estratos, pedrera al pie y nieve arriba si es alto
  const pico = (w, h, luzC, base, sombraC, nieve) => function (g, x, y, s) {
    for (let j = 0; j < h; j++) { const a = Math.max(1, Math.round((w / 2) * Math.pow((j + 1) / h, 1.05) + (j > h * 0.45 && hash3(j, s | 0, 9, 3) < 0.25 ? 1 : 0))), yy = y - h + j, cx = x;
      g.fillStyle = base; g.fillRect(cx - a, yy, a, 1); g.fillStyle = sombraC; g.fillRect(cx, yy, a, 1);
      g.fillStyle = luzC; g.fillRect(cx - a, yy, Math.max(1, a >> 1), 1); if (j % 5 === 4 && a > 2) { g.fillStyle = sombraC; g.globalAlpha = 0.45; g.fillRect(cx - a + 1, yy, a - 1, 1); g.globalAlpha = 1; } // estratos
      if (nieve && (j < h * 0.3 || (j < h * 0.42 && hash3(j, s | 0, 11, 3) < 0.5))) { const q = j < h * 0.3 ? a : Math.max(1, a - 3); g.fillStyle = nieve[0]; g.fillRect(cx - q, yy, q, 1); g.fillStyle = nieve[1]; g.fillRect(cx, yy, q, 1); } }
    g.fillStyle = "rgba(10,6,24,.35)"; g.fillRect(x - (w >> 1) + 1, y, w + 3, 1); g.fillStyle = sombraC; g.fillRect(x - (w >> 1) - 1, y - 1, 3, 1); g.fillRect(x + (w >> 1) - 2, y - 1, 3, 1);
  };
  const OBJ = {
    pico: { w: 18, h: 20, dib: pico(15, 17, "#e0a070", "#b5704a", "#7a4428") },
    picoG: { w: 30, h: 36, dib: pico(27, 33, "#e0a070", "#b5704a", "#7a4428", ["#ffffff", "#c8d4e8"]) },
    picoN: { w: 18, h: 20, dib: pico(15, 17, "#5a6090", "#3a3f6e", "#1c1f40") },
    picoNG: { w: 30, h: 36, dib: pico(27, 33, "#5a6090", "#3a3f6e", "#1c1f40", ["#b8c8f0", "#7888c0"]) },
    arbolN: { w: 22, h: 26, viento: 7, dib(g, x, y, s) { cilindro(g, x - 1, y - 7, 3, 7, "#4a3560"); esfera(g, x - 4, y - 11, 5, 4, "#2386c4", s, { hojas: 0.45 }); esfera(g, x + 4, y - 11, 5, 4, "#1f7ab8", s + 1, { hojas: 0.45 }); esfera(g, x, y - 16, 6, 5, "#2a92d6", s + 2, { hojas: 0.45 }); g.fillStyle = "#8fe0ff"; g.fillRect(x - 3, y - 19, 1, 1); g.fillRect(x - 6, y - 13, 1, 1); } },
    arbolG: { w: 32, h: 40, viento: 11, dib(g, x, y, s) { cilindro(g, x - 2, y - 11, 5, 11, "#4a3560"); g.fillStyle = "#2a1d3a"; g.fillRect(x - 4, y - 2, 2, 2); g.fillRect(x + 3, y - 2, 2, 2); esfera(g, x - 7, y - 16, 7, 6, "#1d78b8", s, { hojas: 0.4 }); esfera(g, x + 7, y - 15, 7, 6, "#196aa6", s + 1, { hojas: 0.4 }); esfera(g, x, y - 24, 9, 7, "#2386c4", s + 2, { hojas: 0.4 }); esfera(g, x - 2, y - 14, 6, 4, "#2a92d6", s + 3, { hojas: 0.4 }); g.fillStyle = "#8fe0ff"; g.fillRect(x - 5, y - 28, 1, 1); g.fillRect(x - 11, y - 19, 1, 1); g.fillRect(x + 2, y - 22, 1, 1); } },
    arbolC: { w: 20, h: 22, viento: 6, dib(g, x, y, s) { cilindro(g, x - 1, y - 6, 3, 6, "#5a3048"); esfera(g, x - 3, y - 10, 5, 4, "#8a4a9a", s, { hojas: 0.45 }); esfera(g, x + 3, y - 12, 5, 5, "#a05ab0", s + 1, { hojas: 0.45 }); } },
    seta: { w: 14, h: 14, late: 1, luz: [0, -6, 14, "#c06bff"], dib(g, x, y, s) { cilindro(g, x - 1, y - 5, 3, 5, "#e8dcff"); esfera(g, x, y - 6, 5, 4, "#b04dff", s, { mitad: true }); g.fillStyle = "#ffe1ff"; g.fillRect(x - 2, y - 8, 1, 1); g.fillRect(x + 2, y - 9, 1, 1); } },
    setaG: { w: 24, h: 24, late: 1, luz: [0, -12, 24, "#b55cff"], dib(g, x, y, s) { cilindro(g, x - 2, y - 10, 5, 10, "#e8dcff"); esfera(g, x, y - 11, 9, 7, "#9b3df0", s, { mitad: true }); g.fillStyle = "#ffe1ff"; g.fillRect(x - 4, y - 15, 2, 2); g.fillRect(x + 3, y - 14, 2, 2); g.fillRect(x - 1, y - 17, 1, 1); g.fillStyle = "#5a2a8a"; g.fillRect(x - 8, y - 11, 17, 1); } },
    cristal: { w: 14, h: 16, brilla: 1, luz: [0, -5, 16, "#5fe8ff"], dib(g, x, y) { prisma(g, x - 3, y, 3, 7, "#3fd0ff"); prisma(g, x + 3, y, 3, 6, "#6ff0ff"); prisma(g, x, y, 4, 11, "#5fe0ff"); } },
    espinoM: { w: 26, h: 30, viento: 12, dib(g, x, y, s) { const L = (x0, y0, x1, y1, w) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const a = Math.round(x0 + (x1 - x0) * i / n), b = Math.round(y0 + (y1 - y0) * i / n); g.fillStyle = "#120a16"; g.fillRect(a - 1, b - 1, w + 2, 3); } for (let i = 0; i <= n; i++) { const a = Math.round(x0 + (x1 - x0) * i / n), b = Math.round(y0 + (y1 - y0) * i / n); g.fillStyle = "#3e2c3c"; g.fillRect(a, b, w, 1); g.fillStyle = "#7a6072"; g.fillRect(a, b, 1, 1); } }, m = s % 2 ? 1 : -1;
      L(x + 1, y - 12, x + 8 * m, y - 20, 2); L(x + 8 * m, y - 20, x + 10 * m, y - 26, 1); L(x, y - 9, x - 8 * m, y - 15, 2); L(x - 8 * m, y - 15, x - 10 * m, y - 22, 1); L(x, y - 14, x - 3 * m, y - 27, 1); L(x + 4 * m, y - 16, x + 3 * m, y - 24, 1); L(x, y, x + m, y - 14, 4); L(x - 3, y, x, y - 3, 2); L(x + 6, y, x + 3, y - 3, 2); } }, // árbol muerto y retorcido
    costillas: { w: 30, h: 22, dib(g, x, y) { for (let k = 0; k < 4; k++) for (let i = 0; i < 17 - Math.abs(k - 1) * 2; i++) { const a = x - 11 + k * 6 + Math.round(Math.sin(i / 16 * 2.6) * 4), b = y - i; g.fillStyle = "#1a1018"; g.fillRect(a - 1, b - 1, 4, 3); } for (let k = 0; k < 4; k++) for (let i = 0; i < 17 - Math.abs(k - 1) * 2; i++) { const a = x - 11 + k * 6 + Math.round(Math.sin(i / 16 * 2.6) * 4), b = y - i; g.fillStyle = "#cfc4a4"; g.fillRect(a, b, 2, 1); g.fillStyle = "#fbf4dc"; g.fillRect(a, b, 1, 1); } g.fillStyle = "#1a1018"; g.fillRect(x - 14, y - 2, 27, 4); g.fillStyle = "#b8ac8a"; g.fillRect(x - 13, y - 1, 25, 2); g.fillStyle = "#efe6c8"; g.fillRect(x - 13, y - 1, 25, 1); } }, // el costillar de algo enorme
    cristalR: { w: 18, h: 22, brilla: 1, luz: [0, -7, 20, "#ff3a4a"], dib(g, x, y) { prisma(g, x - 4, y, 4, 10, "#a81f38"); prisma(g, x + 5, y, 3, 8, "#c42a44"); prisma(g, x, y, 5, 17, "#d8344c"); } },
    puaN: { w: 14, h: 14, dib(g, x, y, s) { for (const [a, h] of [[-3, 7], [3, 6], [0, 11]]) for (let i = 0; i < h; i++) { const w = Math.max(1, Math.round(3 * (1 - i / h))); g.fillStyle = "#120a16"; g.fillRect(x + a - 1, y - i - 1, w + 2, 2); g.fillStyle = "#3a2a40"; g.fillRect(x + a, y - i, w, 1); g.fillStyle = "#8a7296"; g.fillRect(x + a, y - i, 1, 1); } } },
    cristalG: { w: 22, h: 26, brilla: 1, luz: [0, -10, 30, "#5fe8ff"], dib(g, x, y) { prisma(g, x - 5, y, 4, 12, "#3fd0ff"); prisma(g, x + 5, y, 4, 10, "#6ff0ff"); prisma(g, x, y, 6, 20, "#5fe0ff"); } },
    cactus: { w: 14, h: 16, dib(g, x, y) { cilindro(g, x - 4, y - 8, 2, 4, "#3f8f3a"); cilindro(g, x - 4, y - 5, 4, 2, "#3f8f3a"); cilindro(g, x + 3, y - 9, 2, 4, "#3f8f3a"); cilindro(g, x + 1, y - 6, 3, 2, "#3f8f3a"); cilindro(g, x - 1, y - 11, 3, 11, "#4fa046"); g.fillStyle = "#e8f6c0"; [[0, -9], [-1, -6], [1, -4], [-4, -7], [4, -8]].forEach(([a, b]) => g.fillRect(x + a, y + b, 1, 1)); g.fillStyle = "#ff6fae"; g.fillRect(x, y - 12, 1, 1); } },
    palmera: { w: 26, h: 24, viento: 9, dib(g, x, y, s) { for (let i = 0; i < 14; i++) cilindro(g, x - 1 + Math.round(Math.sin(i / 5) * 2), y - i - 1, 2, 1, i % 3 ? "#9a6a3b" : "#7a4a24"); const cx = x + 2, cy = y - 15; hoja(g, cx, cy, -1, -0.2, 9, "#4fae3f"); hoja(g, cx, cy, 1, -0.2, 9, "#4fae3f"); hoja(g, cx, cy - 1, -0.6, -0.5, 6, "#5fbf4f"); hoja(g, cx, cy - 1, 0.6, -0.5, 6, "#5fbf4f"); hoja(g, cx, cy, -0.3, 0.3, 6, "#3f9035"); esfera(g, cx - 1, cy + 1, 1, 1, "#8a5a2b", s, { contorno: false }); esfera(g, cx + 1, cy + 2, 1, 1, "#8a5a2b", s, { contorno: false }); } },
    piedra: { w: 14, h: 10, dib(g, x, y, s) { esfera(g, x - 1, y - 2, 5, 3, "#c98c5a", s, { hojas: 0.2 }); esfera(g, x + 3, y - 1, 3, 2, "#b87a4a", s + 1, { hojas: 0.2 }); } },
    hueso: { w: 18, h: 8, dib(g, x, y) { cilindro(g, x - 5, y - 3, 10, 2, "#f2ead2"); g.fillStyle = "#d9cfb0"; g.fillRect(x - 5, y - 1, 10, 1); [[-7, -4], [-7, -1], [6, -4], [6, -1]].forEach(([a, b]) => { g.fillStyle = "#f8f2e0"; g.fillRect(x + a, y + b, 2, 2); g.fillStyle = "#c9bf9f"; g.fillRect(x + a + 1, y + b + 1, 1, 1); }); } },
    junco: { w: 10, h: 12, viento: 2, dib(g, x, y) { [[-2, 5, "#5a3f8a"], [0, 8, "#6a4f9a"], [2, 6, "#5a3f8a"]].forEach(([a, h, c]) => { g.fillStyle = c; g.fillRect(x + a, y - h, 1, h); g.fillStyle = "#3a2560"; g.fillRect(x + a + 1, y - h + 2, 1, h - 2); }); g.fillStyle = "#c06bff"; g.fillRect(x, y - 9, 1, 2); } },
    pino: { w: 16, h: 20, viento: 4, dib(g, x, y) { cilindro(g, x - 1, y - 3, 2, 3, "#5a3a28"); cono(g, x, y - 2, 12, 7, "#3a7a6a", true); cono(g, x, y - 7, 9, 6, "#3a7a6a", true); cono(g, x, y - 11, 6, 5, "#3a7a6a", true); } },
    arbolS: { w: 26, h: 34, viento: 8, dib(g, x, y, s) { cilindro(g, x - 2, y - 14, 4, 14, "#5a2a48"); esfera(g, x - 6, y - 17, 7, 5, "#d04fa0", s, { hojas: 0.45 }); esfera(g, x + 6, y - 18, 7, 5, "#b8408e", s + 1, { hojas: 0.45 }); esfera(g, x, y - 24, 8, 6, "#e060b4", s + 2, { hojas: 0.45 });
      g.fillStyle = "#7a2a68"; [[-9, -14, 7], [-4, -13, 9], [5, -15, 8], [10, -14, 6]].forEach(([a, b, h]) => g.fillRect(x + a, y + b, 1, h)); g.fillStyle = "#ffe14a"; g.fillRect(x - 3, y - 22, 1, 1); g.fillRect(x + 4, y - 20, 1, 1); g.fillRect(x - 9, y - 7, 1, 1); } },
    burbuja: { w: 14, h: 16, late: 1, luz: [0, -6, 18, "#b8ff3a"], dib(g, x, y, s) { cilindro(g, x - 1, y - 3, 2, 3, "#4a6a1a"); esfera(g, x, y - 8, 5, 5, "#a8e83a", s); g.fillStyle = "#f0ffc0"; g.fillRect(x - 2, y - 11, 2, 2); g.fillStyle = "#6a9a1a"; g.fillRect(x + 2, y - 6, 1, 1); } },
    espira: { w: 12, h: 26, dib(g, x, y) { cilindro(g, x - 3, y - 6, 6, 6, "#e07a5a"); cilindro(g, x - 2, y - 14, 4, 8, "#ea8a6a"); cilindro(g, x - 1, y - 21, 2, 7, "#f4a084"); g.fillStyle = "#b8584a"; g.fillRect(x - 2, y - 9, 1, 2); g.fillRect(x + 1, y - 17, 1, 2); g.fillRect(x + 1, y - 4, 1, 2); g.fillStyle = "#ffd8c0"; g.fillRect(x - 1, y - 22, 1, 1); } },
    setaA: { w: 26, h: 28, late: 1, luz: [0, -14, 28, "#3fd0ff"], dib(g, x, y, s) { cilindro(g, x + 6, y - 4, 2, 4, "#d8f0ff"); esfera(g, x + 7, y - 5, 4, 3, "#3aa0e8", s + 1, { mitad: true }); cilindro(g, x - 2, y - 12, 4, 12, "#d8f0ff"); esfera(g, x, y - 13, 10, 6, "#2a8ad8", s, { mitad: true });
      g.fillStyle = "#bff4ff"; [[-5, -16], [2, -17], [6, -14], [-1, -14], [7, -7]].forEach(([a, b]) => g.fillRect(x + a, y + b, 1, 1)); } },
    rocaV: { w: 16, h: 12, dib(g, x, y, s) { esfera(g, x - 2, y - 3, 6, 4, "#3a3240", s, { hojas: 0.25 }); esfera(g, x + 4, y - 2, 3, 2, "#2c2632", s + 1, { hojas: 0.25 }); g.fillStyle = "#ff7a2a"; g.fillRect(x - 3, y - 2, 2, 1); g.fillStyle = "#6a6070"; g.fillRect(x - 4, y - 6, 2, 1); } },
    conoV: { w: 32, h: 30, luz: [0, -17, 36, "#ff6a1a"], dib(g, x, y) { // volcancito con su cráter encendido, lava que baja y humo
      for (let i = 0; i < 16; i++) { const w = Math.round(14 - i * 0.6); g.fillStyle = i % 4 === 0 ? "#2a2228" : "#463b44"; g.fillRect(x - w, y - i - 1, w, 1); g.fillStyle = "#241c22"; g.fillRect(x, y - i - 1, w, 1); }
      g.fillStyle = "#1a1418"; g.fillRect(x - 14, y - 1, 28, 1); g.fillStyle = "#ff9a2a"; g.fillRect(x - 4, y - 17, 9, 2); g.fillStyle = "#ffe14a"; g.fillRect(x - 2, y - 17, 4, 1);
      g.fillStyle = "#ff5a1a"; g.fillRect(x - 1, y - 15, 2, 6); g.fillRect(x - 2, y - 10, 1, 5); g.fillRect(x - 3, y - 6, 1, 4); g.fillRect(x + 2, y - 9, 1, 4); g.fillStyle = "#ffb03a"; g.fillRect(x - 1, y - 15, 1, 3);
      g.fillStyle = "rgba(130,120,130,.75)"; g.fillRect(x - 2, y - 22, 4, 3); g.fillRect(x, y - 26, 5, 3); g.fillStyle = "rgba(160,150,160,.55)"; g.fillRect(x + 2, y - 29, 4, 2); } },
    troncoQ: { w: 12, h: 18, dib(g, x, y) { cilindro(g, x - 1, y - 11, 3, 11, "#2a2226"); g.fillStyle = "#1a1418"; g.fillRect(x - 4, y - 8, 3, 1); g.fillRect(x - 4, y - 10, 1, 2); g.fillRect(x + 2, y - 6, 3, 1); g.fillRect(x + 4, y - 9, 1, 3); g.fillStyle = "#5a5058"; g.fillRect(x - 1, y - 11, 1, 3); g.fillStyle = "#ff7a2a"; g.fillRect(x, y - 2, 1, 1); } },
    columna: { w: 14, h: 22, dib(g, x, y) { cilindro(g, x - 4, y - 2, 8, 2, "#8f85a8"); cilindro(g, x - 3, y - 16, 6, 14, "#a89ec0"); cilindro(g, x - 4, y - 18, 8, 2, "#b8afcf"); g.fillStyle = "#6b6385"; g.fillRect(x - 1, y - 11, 1, 4); g.fillRect(x + 1, y - 7, 1, 2); } },
    columnaRota: { w: 18, h: 14, dib(g, x, y) { cilindro(g, x - 4, y - 2, 8, 2, "#8f85a8"); cilindro(g, x - 3, y - 8, 6, 6, "#a89ec0"); g.fillStyle = "#a89ec0"; g.fillRect(x - 3, y - 9, 3, 1); g.fillRect(x - 2, y - 10, 1, 1); cilindro(g, x + 4, y - 3, 6, 3, "#9a90b5"); } },
  };
  const hierba = (col, punta) => ({ w: 10, h: 9, viento: 1, dib(g, x, y, s) { const t = tonos(col); [[-3, 4], [-1, 6], [1, 5], [3, 3], [0, 3]].forEach(([a, h], i) => { const hh = h - ((s + i) % 2); g.fillStyle = t[0]; g.fillRect(x + a + 1, y - hh + 1, 1, hh); g.fillStyle = t[i % 2 ? 2 : 3]; g.fillRect(x + a, y - hh, 1, hh); g.fillStyle = punta || t[3]; g.fillRect(x + a, y - hh, 1, 1); }); } });
  const arbusto = (col, brillo) => ({ w: 16, h: 12, viento: 2, dib(g, x, y, s) { esfera(g, x - 3, y - 4, 4, 3, col, s, { hojas: 0.5 }); esfera(g, x + 3, y - 4, 4, 3, col, s + 1, { hojas: 0.5 }); esfera(g, x, y - 6, 4, 3, col, s + 2, { hojas: 0.5 }); if (brillo) { g.fillStyle = brillo; g.fillRect(x - 3, y - 7, 1, 1); g.fillRect(x + 2, y - 5, 1, 1); g.fillRect(x + 4, y - 8, 1, 1); } } });
  Object.assign(OBJ, {
    hierbaS: hierba("#c9a64a"), hierbaP: hierba("#9a7ab0"), hierba: hierba("#5fbf4f"), hierbaN: hierba("#2a6aa8", "#8fe0ff"),
    arbusto: arbusto("#4f9f3f", "#ff6fae"), arbustoP: arbusto("#8a5aa0"), arbustoN: { ...arbusto("#1f5f9a", "#8fe0ff"), luz: [0, -5, 10, "#5fc8ff"] },
  });
  // (23-12) Más flora, por biomas: flores, helechos, matojos, tocones, corales… Son plantas pequeñas (no se talan ni estorban) y solo
  // salen donde antes no había nada, así que ni un árbol de los de siempre cambia de sitio. Todas con contorno, luz y sombra.
  const perfila = (g) => { const w = g.canvas.width, h = g.canvas.height, im = g.getImageData(0, 0, w, h), d = im.data, hay = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 200, borde = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!hay(x, y) && (hay(x - 1, y) || hay(x + 1, y) || hay(x, y - 1) || hay(x, y + 1))) borde.push(x, y); g.fillStyle = "#1a1020"; for (let i = 0; i < borde.length; i += 2) g.fillRect(borde[i], borde[i + 1], 1, 1); };
  const P1 = (g, x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const flores = (tallo, petalos, centro, espiga) => ({ w: 16, h: 15, viento: 7, dib(g, x, y, s) { const F = [[-4, 6], [1, 9], [5, 6], [-1, 4]].map(([a, h], i) => [a, h - ((s + i) % 2), petalos[(i + s) % petalos.length]]);
    for (const [a, hh, c] of F) { if (espiga) { P1(g, x + a - 1, y - hh - 4, c, 3, 4); P1(g, x + a, y - hh - 5, c); P1(g, x + a - 1, y - hh - 4, centro, 1, 2); P1(g, x + a + 1, y - hh - 1, tonos(c)[1]); } else { P1(g, x + a - 1, y - hh - 3, c, 3, 3); P1(g, x + a - 2, y - hh - 2, c, 5, 1); P1(g, x + a, y - hh - 4, c, 1, 5); P1(g, x + a, y - hh - 2, centro); P1(g, x + a - 1, y - hh - 3, "#ffffff"); } }
    perfila(g); const tt = tonos(tallo); F.forEach(([a, hh], i) => { P1(g, x + a + 1, y - hh + 1, tt[1], 1, hh - 1); P1(g, x + a, y - hh + 1, tt[3], 1, hh - 1); P1(g, x + a + (i % 2 ? 1 : -1), y - (hh >> 1), tt[2], 2, 1); }); } });
  const helecho = (col, punta) => ({ w: 20, h: 14, viento: 8, dib(g, x, y, s) { const t = tonos(col), fr = []; for (const [dx, dy, n] of [[-1, -0.9, 8], [1, -0.9, 8], [-0.55, -1.2, 7], [0.55, -1.2, 7], [0, -1.4, 6]]) for (let i = 0; i < n; i++) fr.push([Math.round(x + dx * i), Math.round(y - 1 + dy * i + i * i * 0.12), i, n, dx]);
    for (const [a, b] of fr) P1(g, a, b + 1, t[0], 2, 1); for (const [a, b, i, n, dx] of fr) { P1(g, a, b, t[dx < 0 ? 3 : dx > 0 ? 2 : 3], 2, 1); if (i > 1 && i % 2 === 0) { P1(g, a + (dx < 0 ? -1 : 2), b - 1, t[3]); P1(g, a + (dx < 0 ? 1 : 0), b + 1, t[1]); } if (i === n - 1) P1(g, a, b, punta || t[3], 2, 1); } } });
  Object.assign(OBJ, {
    floresO: flores("#3f8f3a", ["#ff5a6a", "#ffd23f", "#ffffff"], "#fff6c0"), floresA: flores("#2a8a6a", ["#ffe14a", "#ff8ac8", "#c8a0ff"], "#ffffff"), lavanda: flores("#6a7a4a", ["#b07aff", "#8a5ad8", "#d0a0ff"], "#f0d8ff", true),
    campanillas: { ...flores("#2a6a9a", ["#8fe0ff", "#c8f4ff", "#5fc8ff"], "#ffffff", true), brilla: 1 }, helecho: helecho("#3f9a3f"), helechoN: helecho("#1f6aa8", "#8fe0ff"), helechoS: helecho("#b8408e", "#ffe14a"),
    matojo: { w: 14, h: 11, viento: 6, dib(g, x, y, s) { esfera(g, x, y - 4, 5, 4, "#b8904a", s, { hojas: 0.9 }); g.fillStyle = "#7a5a2a"; [[-3, -3], [1, -6], [3, -2], [-1, -1], [2, -4]].forEach(([a, b]) => g.fillRect(x + a, y + b, 2, 1)); g.fillStyle = "#e8c880"; g.fillRect(x - 2, y - 7, 1, 1); g.fillRect(x - 4, y - 4, 1, 1); } },
    cactusB: { w: 12, h: 12, dib(g, x, y, s) { esfera(g, x, y - 4, 4, 4, "#4fa046", s); g.fillStyle = "#2f6f2a"; g.fillRect(x - 2, y - 7, 1, 6); g.fillRect(x + 1, y - 7, 1, 6); g.fillStyle = "#e8f6c0"; [[-3, -5], [0, -6], [3, -4], [-1, -2]].forEach(([a, b]) => g.fillRect(x + a, y + b, 1, 1)); g.fillStyle = "#ff6fae"; g.fillRect(x - 1, y - 10, 3, 1); g.fillRect(x, y - 11, 1, 1); g.fillStyle = "#ffe14a"; g.fillRect(x, y - 10, 1, 1); } },
    tocon: { w: 14, h: 11, dib(g, x, y, s) { cilindro(g, x - 3, y - 5, 7, 5, s % 2 ? "#6a4a38" : "#5a3f58"); g.fillStyle = "#1a1020"; g.fillRect(x - 4, y - 7, 9, 1); g.fillStyle = "#c8a070"; g.fillRect(x - 3, y - 7, 7, 2); g.fillStyle = "#8a6238"; g.fillRect(x - 1, y - 7, 3, 1); g.fillRect(x - 2, y - 6, 5, 1); g.fillStyle = "#e8c898"; g.fillRect(x, y - 7, 1, 1); g.fillStyle = "#4a3028"; g.fillRect(x - 5, y - 1, 2, 1); g.fillRect(x + 4, y - 1, 2, 1); g.fillStyle = "#ff8a5a"; g.fillRect(x + 4, y - 4, 2, 1); g.fillStyle = "#f2ead2"; g.fillRect(x + 4, y - 3, 1, 2); } },
    bulbo: { w: 12, h: 14, late: 1, dib(g, x, y, s) { P1(g, x, y - 5, "#5a3f8a", 1, 5); P1(g, x - 2, y - 2, "#6a4f9a", 2, 1); P1(g, x + 1, y - 3, "#6a4f9a", 2, 1); esfera(g, x, y - 8, 3, 3, "#ff7ad8", s); P1(g, x - 1, y - 10, "#ffe1ff"); perfila(g); } },
    rocaHielo: { w: 16, h: 12, dib(g, x, y, s) { esfera(g, x - 1, y - 3, 6, 4, "#9ab8d8", s, { hojas: 0.2 }); esfera(g, x + 4, y - 2, 3, 2, "#88a8c8", s + 1, { hojas: 0.2 }); g.fillStyle = "#ffffff"; g.fillRect(x - 5, y - 7, 8, 2); g.fillRect(x - 3, y - 8, 4, 1); g.fillRect(x + 3, y - 4, 3, 1); g.fillStyle = "#d8ecff"; g.fillRect(x - 4, y - 5, 2, 1); g.fillRect(x, y - 5, 2, 1); } },
    coral: { w: 14, h: 15, dib(g, x, y, s) { const c = s % 2 ? "#ff8a6a" : "#ff6a9a", t = tonos(c); for (const [a, b, h] of [[0, 0, 9], [-3, -3, 6], [3, -4, 6], [-5, -7, 3], [5, -8, 3], [1, -8, 4]]) { g.fillStyle = t[2]; g.fillRect(x + a, y + b - h, 2, h); g.fillStyle = t[3]; g.fillRect(x + a, y + b - h, 1, h); g.fillStyle = "#fff0e0"; g.fillRect(x + a, y + b - h, 2, 1); } g.fillStyle = t[1]; g.fillRect(x - 3, y - 4, 4, 1); g.fillRect(x + 1, y - 5, 3, 1); perfila(g); } },
    esporas: { w: 14, h: 10, late: 1, dib(g, x, y, s) { for (const [a, h, r2] of [[-4, 3, 2], [0, 5, 2], [4, 2, 1], [2, 3, 1]]) { P1(g, x + a, y - h, "#d8f0ff", 1, h); P1(g, x + a - r2, y - h - 1, "#3aa0e8", r2 * 2 + 1, 1); P1(g, x + a - r2 + 1, y - h - 2, "#62baf0", Math.max(1, r2 * 2 - 1), 1); P1(g, x + a - r2 + 1, y - h - 2, "#bff4ff"); } perfila(g); } },
  });
  const FLORA_NUEVA = new Set(["floresO", "floresA", "lavanda", "campanillas", "helecho", "helechoN", "helechoS", "matojo", "cactusB", "tocon", "bulbo", "rocaHielo", "coral", "esporas"]);
  const FLORA_BAJA = new Set(["floresO", "floresA", "lavanda", "campanillas", "matojo", "tocon", "esporas"]); // a ras de suelo: van pintadas en el terreno (no cuestan nada en cada fotograma ni estorban el paso)
  const SPRITES = {};
  function spriteObj(k, v) {
    const key = k + v; if (SPRITES[key]) return SPRITES[key];
    const O = OBJ[k], cv = document.createElement("canvas"); cv.width = O.w; cv.height = O.h;
    const g = cv.getContext("2d"), ax = O.w >> 1, ay = O.h - 2;
    O.dib(g, ax, ay, 1000 + v * 37);
    return (SPRITES[key] = { cv, ax, ay });
  }
  function objeto(g, k, x, y, luces, soloSombra) {
    const O = OBJ[k]; if (!O) return;
    const v = ((x * 7 + y * 13) >>> 0) % 3, S = spriteObj(k, v);
    // sombra en el suelo, hacia abajo a la derecha (la luz viene de arriba a la izquierda)
    g.fillStyle = "rgba(10,6,24,.28)";
    const rx = Math.max(3, O.w * 0.3) | 0; for (let i = -rx; i <= rx; i++) { const hh = Math.round(Math.sqrt(1 - (i / (rx + 1)) ** 2) * 2); g.fillRect(x + 2 + i, y - hh + 1, 1, hh * 2); }
    if (!soloSombra) g.drawImage(S.cv, x - S.ax, y - S.ay);
    if (O.luz) luces.push({ x: x + O.luz[0], y: y + O.luz[1], r: O.luz[2], c: O.luz[3] });
  }
  function objetoVivo(ctx, k, wx, wy, sx, sy, z, t) {
    const O = OBJ[k], v = ((wx * 7 + wy * 13) >>> 0) % 3, S = spriteObj(k, v), ph = wx * 0.031 + wy * 0.017;
    const X = Math.round(sx - S.ax * z), Y = Math.round(sy - S.ay * z), W = S.cv.width, H = S.cv.height;
    if (O.viento) {
      const corte = S.ay - O.viento + 1, dx = Math.round(Math.sin(t * 1.3 + ph) * 0.6 + Math.sin(t * 2.9 + ph * 2) * 0.5) * z;
      ctx.drawImage(S.cv, 0, 0, W, corte, X + dx, Y, W * z, corte * z);
      ctx.drawImage(S.cv, 0, corte, W, H - corte, X, Y + corte * z, W * z, (H - corte) * z);
    } else if (O.late) {
      const e = 1 + Math.sin(t * 2.2 + ph) * 0.07, hh = H * z * e, ww = W * z / Math.sqrt(e);
      ctx.drawImage(S.cv, Math.round(sx - (S.ax / W) * ww), Math.round(sy + (H - S.ay) * z - hh), ww, hh);
    } else ctx.drawImage(S.cv, X, Y, W * z, H * z);
    if (O.brilla && Math.sin(t * 2.3 + ph * 5) > 0.93) { ctx.fillStyle = "#ffffff"; const cx = sx, cy = sy - (H - 6) * z * 0.6; ctx.fillRect(cx - z, cy, 3 * z, z); ctx.fillRect(cx, cy - z, z, 3 * z); }
  }

  function objetoDe(b, n, h, h2) {
    if (b === "arena" && n > 0.75) return h < 0.3 ? (h2 < 0.12 ? "arbolG" : "arbolN") : h < 0.335 ? "seta" : h < 0.42 ? "hierbaN" : h < 0.44 ? "arbustoN" : h < 0.475 ? "helechoN" : h < 0.5 ? "campanillas" : h < 0.51 ? "tocon" : null;
    if (b === "arena" && n < 0.25) return h < 0.035 ? "cactus" : h < 0.045 ? "piedra" : h < 0.0475 ? "hueso" : h < 0.1 ? "hierbaS" : h < 0.118 ? "matojo" : h < 0.128 ? "cactusB" : null;
    if (b === "arena") return h < 0.12 ? "arbolC" : h < 0.2 ? "hierbaP" : h < 0.225 ? "lavanda" : h < 0.235 ? "tocon" : null;
    if (b === "pradera") return h < 0.05 ? "arbolC" : h < 0.07 ? "piedra" : h < 0.2 ? "hierbaP" : h < 0.23 ? "arbustoP" : h < 0.27 ? "lavanda" : h < 0.28 ? "tocon" : null;
    if (b === "oasis") return h < 0.16 ? "palmera" : h < 0.32 ? "hierba" : h < 0.37 ? "arbusto" : h < 0.44 ? "floresO" : h < 0.48 ? "helecho" : null;
    if (b === "cristal") return h < 0.1 ? (h2 < 0.2 ? "cristalG" : "cristal") : h < 0.16 ? "arbolN" : h < 0.26 ? "hierbaN" : h < 0.3 ? "campanillas" : null;
    if (b === "pantano") return h < 0.1 ? (h2 < 0.15 ? "setaG" : "seta") : h < 0.25 ? "junco" : h < 0.29 ? "bulbo" : h < 0.31 ? "helechoN" : null;
    if (b === "hielo") return h < 0.03 ? "pino" : h < 0.05 ? "rocaHielo" : null;
    if (b === "roca") return h < 0.07 ? (h2 < 0.45 ? (n < 0.5 ? "picoG" : "picoNG") : n < 0.5 ? "pico" : "picoN") : null;
    if (b === "selva") return h < 0.1 ? "arbolS" : h < 0.13 ? "setaG" : h < 0.24 ? "junco" : h < 0.3 ? "helechoS" : null;
    if (b === "acido") return h < 0.06 ? "burbuja" : h < 0.18 ? "junco" : h < 0.21 ? "seta" : null;
    if (b === "dunas") return h < 0.035 ? "espira" : h < 0.05 ? "hueso" : h < 0.065 ? "piedra" : h < 0.085 ? "coral" : null;
    if (b === "hongos") return h < 0.11 ? "setaA" : h < 0.2 ? "seta" : h < 0.27 ? "esporas" : null;
    if (b === "volcan") return h < 0.012 ? "conoV" : h < 0.07 ? "rocaV" : null;
    if (b === "ceniza") return h < 0.05 ? "troncoQ" : h < 0.075 ? "rocaV" : null;
    if (b === "yermo") return h < 0.022 ? "espinoM" : h < 0.034 ? "costillas" : h < 0.046 ? "cristalR" : h < 0.075 ? "puaN" : h < 0.09 ? "hueso" : null;
    if (b === "alien") return h < 0.05 ? (h2 < 0.3 ? "cristalG" : "cristal") : h < 0.09 ? "setaG" : h < 0.11 ? "piedra" : h < 0.17 ? "floresA" : null;
    return null;
  }

  // El objeto de una baldosa, con sentido: bosques con claros (la densidad va por manchas), nada grande pegado a la linde
  // del bioma (un volcán no asoma en el prado), la orilla despejada y más piedras al pie de las sierras.
  function objetoEn(m, tx, ty, h, seed) {
    if (ty >= MH1 && enSolar(tx, ty)) return null; // (mapa grande) el solar de una ciudad futura va despejado
    const b = bioEn(m, tx, ty), al = m.alto[Math.max(0, Math.min(MH - 1, ty)) * MW + envolver(tx, MW)];
    if (al < 0.425 && b !== "pantano" && b !== "acido" && b !== "oasis" && b !== "hielo") return null; // la orilla
    const dens = fbm(tx, ty, seed + 60, 14, 2), f = Math.max(0.12, Math.min(1.7, (dens - 0.32) * 4.2));
    let k = objetoDe(b, nocturnidad(tx), b === "roca" ? h / Math.max(0.6, f) : h / f, hash3(tx, ty, 51, seed));
    if (b === "roca" && k && OBJ[k].w > 20 && al < 0.7) k = k === "picoG" ? "pico" : "picoN";
    if ((!k || FLORA_NUEVA.has(k)) && al > 0.63 && b !== "roca" && b !== "hielo" && b !== "lava" && b !== "volcan" && b !== "ceniza" && h < 0.05) k = "piedra"; // pedregal al pie de la sierra
    if (k && OBJ[k].w >= 20) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1]]) if (bioEn(m, tx + dx, ty + dy) !== b) return null;
    return k;
  }

  // Edificios de cada lugar, con volumen: cara delantera, tejado claro arriba, lado derecho en sombra y sombra en el suelo.
  // De campamento a imperio: con los habitantes apuntados, las tiendas de los dos campamentos pasan a casas de madera (10),
  // pueblo de piedra con plaza empedrada (30), villa con torre del reloj (75) y ciudad amurallada (150). crear() lo fija.
  let NIVEL_PUEBLO = 0; const nivelPueblo = (n) => (n >= 700 ? 5 : n >= 300 ? 4 : n >= 120 ? 3 : n >= 30 ? 2 : n >= 10 ? 1 : 0); // (22-12-2026: espaciadas, que con 48 al día se gastaban en una semana)
  // entre época y época el palacio también crece: un escalón cada 15 vecinos (30 desde la época 3, 60 en la última), hasta 6 por época
  let PISOS = 0; const pisosPalacio = (n) => { const E = nivelPueblo(n), [desde, cada] = [[0, 99], [10, 5], [30, 15], [120, 30], [300, 65], [700, 100]][E]; return Math.min(6, Math.floor((n - desde) / cada)); };
  // Las eras (22-12, el creador: «la idea es que acabe siendo un imperio futurista»): 2 pueblo de piedra (30), 3 industria (75),
  // 4 ciudad de neón (150), 5 imperio espacial (300). Cambian casas, calles, muralla, palacio y transporte; lo votado se queda.
  const NEONES = ["#5af0ff", "#ff5ad8", "#9b7bff", "#ffd23f", "#5affa8"];
  let TESORO = 0; // monedas del Tesoro Imperial (likes): el montón junto al palacio (crear() lo fija)
  let ALIEN_FASE = 1, ALIEN_OBRA = 0; // la base alien crece un paso cada día real desde su llegada (crear() la fija)
  const faseAlien = (estado, hora) => { const d0 = Date.parse((estado.aliens_desde || "2026-12-22") + "T00:00:00"); return Math.max(1, Math.floor((Date.now() - d0) / 864e5) + 1); };
  // un tramo de muralla de H px de alto: cara de sillares con contrafuertes, saeteras y zócalo, pasillo de ronda arriba y almenas por los
  // dos lados. Lo usan los tramos hechos (en el mapa) y el que se está levantando (alt = lo que lleva; entero = ya con almenas).
  const MURO_H = 25;
  function pintaMuro(g, x, y, bx, by, alt, entero, fin) {
    const len = Math.hypot(bx, by) || 1, ux = bx / len, uy = by / len, H = Math.round(alt), px = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(a, b, w, h); }, tumbado = Math.abs(ux) >= 0.8;
    const TONOS = ["#8f86ad", "#9a91b8", "#a59cc2", "#aea5ca"], mod = (a, n) => ((a % n) + n) % n;
    const cara = (X, Y, sombraX) => { // una columna de piedra de 1 px, de abajo arriba
      for (let h = 0; h < H; h++) { const f = h >> 2, o = X + (f & 1) * 4, junta = h % 4 === 3 || mod(o, 8) === 0; px(X, Y - h, 1, 1, junta ? "#6f6690" : TONOS[Math.floor(hash3(Math.floor(o / 8), f, 41, 9) * 4)]); if (!junta && h % 4 === 2) px(X, Y - h, 1, 1, "rgba(255,255,255,.16)"); }
      const c = mod(X, 24); if (c < 4 && H > 6) { const h2 = H - (entero ? 5 : 1); px(X, Y - h2, 1, h2 + 2, c === 0 ? "#cfc7e6" : c === 3 ? "#5f5778" : "#b3aacd"); for (let h = 4; h < h2; h += 5) px(X, Y - h, 1, 1, "#7c7398"); if (c > 0) px(X, Y - h2, 1, 1, "#e4ddf6"); } // contrafuerte
      if (c === 4 || c === 5) px(X, Y - H + 1, 1, H - 1, "rgba(20,10,40,.22)"); // su sombra
      if (c === 13 && H > 17) { px(X, Y - 16, 1, 7, "#1a1228"); px(X - 1, Y - 13, 3, 1, "#1a1228"); px(X - 1, Y - 17, 3, 1, "#d8d0ee"); } // saetera en cruz
      const g2 = Math.min(H, 9); for (let h = 0; h < g2; h++) px(X, Y - h, 1, 1, `rgba(20,10,40,${0.34 * (1 - h / 9)})`); // más oscuro abajo
      if (entero) { px(X, Y - H + 4, 1, 2, "rgba(20,10,40,.45)"); px(X, Y - H + 2, 1, 2, "#c4bbdc"); px(X, Y - H + 1, 1, 1, "#efe9fb"); } // cornisa que sobresale y su sombra
      px(X, Y - 1, 1, 2, "#5a5078"); px(X, Y - 2, 1, 1, "#8a81aa"); if (hash3(X, 3, 42, 9) < 0.3) px(X, Y - 2 - (X & 1), 1, 2, hash3(X, 4, 42, 9) < 0.5 ? "#4f7a46" : "#6a9a52"); px(X, Y + 1, 1, 1, "#241c38"); if (sombraX) px(X, Y - H, 1, H, "rgba(20,10,40,.2)");
    };
    g.fillStyle = "rgba(10,6,24,.32)"; g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x + bx, y + by + 1); g.lineTo(x + bx + 15, y + by + 8); g.lineTo(x + 15, y + 8); g.fill(); // sombra larga
    if (H < 1) return; const pts = [], ya = new Set(); for (let d = 0; d <= len; d += 0.5) { const X = Math.round(x + ux * d), Y = Math.round(y + uy * d), k = tumbado ? X : Y; if (!ya.has(k)) { ya.add(k); pts.push([X, Y]); } }
    if (tumbado) {
      const alt6 = new Map(); for (const [X, Y] of pts) { const k = Math.floor(X / 6); alt6.set(k, Math.min(alt6.get(k) ?? 1e9, Y)); } // cada almena, toda a la misma altura
      if (entero) for (const [X, Y0] of pts) if (mod(X, 6) < 4) { const Y = alt6.get(Math.floor(X / 6)); px(X, Y - H - 11, 1, 4, mod(X, 6) === 0 ? "#cfc7e6" : mod(X, 6) === 3 ? "#5f5778" : "#8a81aa"); px(X, Y - H - 12, 1, 1, "#241c38"); } // almenas del otro lado
      for (const [X, Y] of pts) { px(X, Y - H - 8, 1, 1, "#241c38"); px(X, Y - H - 7, 1, 1, "#a59cc2"); px(X, Y - H - 6, 1, 2, "#5f5778"); px(X, Y - H - 4, 1, 4, mod(X, 7) === 0 ? "#8a81aa" : hash3(X, 5, 42, 9) < 0.25 ? "#a89fc6" : "#b8afd4"); px(X, Y - H, 1, 1, "#efe9fb"); cara(X, Y - 0); } // pasillo de ronda, hundido, y la cara
      if (entero) for (const [X, Y0] of pts) { const c = mod(X, 6), Y = alt6.get(Math.floor(X / 6)); if (c < 4) { px(X, Y - H - 4, 1, 5 + Y0 - Y, c === 0 ? "#efe9fb" : c === 3 ? "#7c7398" : "#c4bbdc"); px(X, Y - H - 5, 1, 1, "#ffffff"); px(X, Y - H - 6, 1, 1, "#241c38"); } else px(X, Y0 - H - 1, 1, 1, "#5f5778"); }
      if (fin) { const [X, Y] = pts.reduce((a, b) => (b[0] > a[0] ? b : a)); px(X + 1, Y - H - 7, 1, H + 8, "#241c38"); for (let i = 1; i < 6; i++) px(X + i, Y - H - i - 1, 1, H - i + 2, "#6e6588"); px(X + 6, Y - H - 7, 1, H - 4, "#241c38"); } // el canto, para que se vea el grosor
    } else {
      const sur = pts.reduce((a, b) => (b[1] > a[1] ? b : a)), A = 10; for (let i = 0; i < A; i++) cara(sur[0] + i, sur[1], i > 6); px(sur[0] - 1, sur[1] - H, 1, H + 1, "#241c38"); px(sur[0] + A, sur[1] - H, 1, H + 1, "#241c38");
      for (const [X, Y] of pts) { px(X - 1, Y - H, 1, 1, "#241c38"); px(X, Y - H, 2, 1, "#efe9fb"); px(X + 2, Y - H, 1, 1, "#5f5778"); px(X + 3, Y - H, 4, 1, mod(Y, 6) === 0 ? "#8a81aa" : "#b8afd4"); px(X + 7, Y - H, 1, 1, "#d8d0ee"); px(X + 8, Y - H, 2, 1, "#a59cc2"); px(X + A, Y - H, 1, 1, "#241c38"); px(X + A + 1, Y - H + 6, 5, 1, "rgba(10,6,24,.2)"); }
      if (entero) for (const [X, Y] of pts) { const c = mod(Y, 6); if (c < 4) for (const [a, l] of [[-1, 1], [7, 0]]) { px(X + a, Y - H - 4, 4, 1, c === 0 ? "#241c38" : l ? "#efe9fb" : "#c4bbdc"); if (c === 3) { px(X + a, Y - H - 3, 4, 4, l ? "#c4bbdc" : "#9a91b8"); px(X + a + 3, Y - H - 3, 1, 4, "#6e6588"); } } }
    }
  }
  // ── maestro de obras (22-12-2026: «más volumen, textura… que se vean mejor y más grandes») ── fachadas de frente, con material de
  // verdad, tejados de tejas, ventanas con alféizar… (dx, dy) = esquina de abajo a la izquierda; dy = la línea del suelo.
  // el cuartel: campo ovalado con muro bajo de piedra, grada, tienda del comandante y puerta al sur. CUARTEL.dentro = 1 en el muro
  // 23-12-2026: más grande (90×50 → 126×62), que ya entrenan también los guardias
  const CUARTEL = { A: 126, B: 62, cy: -65, f: (a, b) => Math.abs(a / 126) ** 3.2 + Math.abs((b + 65) / 62) ** 3.2, puerta: 13 };
  function pintaCuartel(g, x, y, M, luz) {
    const { A, B, cy, f, puerta } = CUARTEL, r = M.r, h = (i, j, k) => hash3(i + 300, j + 300, k, 9), px = (i, j, c) => { g.fillStyle = c; g.fillRect(x + i, y + j, 1, 1); };
    // 1) la tierra pisada se deshace en el terreno de alrededor: cada vez menos granos según te alejas, con senderos de botas
    for (let j = cy - B - 26; j <= 30; j++) for (let i = -A - 28; i <= A + 28; i++) { const d = f(i, j); if (d < 1 || d > 2.9) continue; const u = (d - 1) / 1.9, q = h(i >> 1, j >> 1, 330) * 0.7 + h(i, j, 331) * 0.3, man = h(i >> 4, j >> 3, 332) * 0.35; if (q + man > (1 - u) * 1.05) continue; px(i, j, h(i, j, 333) < 0.5 ? `rgba(120,88,58,${0.62 - u * 0.4})` : h(i, j, 334) < 0.4 ? `rgba(166,128,88,${0.6 - u * 0.4})` : `rgba(78,56,42,${0.5 - u * 0.35})`); }
    for (let j = 0; j < 30; j++) { const m = 11 - j * 0.12 + Math.sin(j * 0.5) * 1.2; for (let i = Math.round(-m); i < m; i++) if (h(i, j, 335) < 1.05 - j / 34 - Math.abs(i) / m * 0.35) px(i, j, M.tn("#a07c56", (h(i, j, 336) - 0.5) * 0.36 - (Math.abs(i) > m - 2 ? 0.15 : 0))); } // el sendero de la puerta
    // 2) la arena: más clara en el centro, rastrillada en curvas, con huellas y manchas húmedas junto al muro
    for (let j = cy - B; j <= cy + B; j++) for (let i = -A; i <= A; i++) { const d = f(i, j); if (d >= 1) continue; const e = Math.sqrt(d), ras = Math.sin((Math.hypot(i * 0.62, (j - cy) * 1.15)) * 1.05), l = 0.17 - e * 0.3 + ras * 0.035 + (h(i, j, 337) - 0.5) * 0.12 + (h(i >> 3, j >> 2, 338) - 0.5) * 0.14 + (j < cy - B + 14 + Math.abs(i) * 0.04 ? -0.12 : 0); px(i, j, M.tn("#c09a6a", l)); }
    for (let k = 0; k < 150; k++) { const a = (h(k, 1, 339) - 0.5) * A * 1.7, b = cy + (h(k, 2, 339) - 0.5) * B * 1.6; if (f(a, b) > 0.8) continue; r(a, b, 2, 1, "rgba(84,58,38,.4)"); r(a + 1, b + 2, 2, 1, "rgba(84,58,38,.32)"); if (k % 6 === 0) { r(a + 5, b + 1, 2, 2, "#8a7a6a"); r(a + 5, b + 1, 1, 1, "#c8baa6"); } }
    // 3) el emblema del Emperador en cal, gastado: dos círculos, la corona y las líneas de formación
    const cal = (i, j, q = 0.72) => { i = Math.round(i); j = Math.round(j); if (h(i, j, 340) < q) px(i, j, "rgba(255,246,222,.62)"); };
    for (let k = 0; k < 420; k++) { const a = k / 420 * 6.283; cal(Math.cos(a) * 34, cy + 4 + Math.sin(a) * 25); cal(Math.cos(a) * 31, cy + 4 + Math.sin(a) * 22, 0.5); }
    for (let i = -9; i <= 9; i++) for (let j = 0; j < 12; j++) { const pico = i === 0 ? 0 : Math.abs(i) >= 8 ? 1 : Math.abs(i) <= 1 ? 1 : Math.abs(i) === 5 ? 3 : Math.abs(i) < 5 ? 3 + Math.min(4, Math.abs(Math.abs(i) - 3) < 1 ? 4 : 2) : 5; if (j >= pico && (j > 8 || h(i, j, 341) < 0.8)) cal(i, cy - 2 + j, 0.6); }
    for (const a of [-58, A - 32]) for (let j = -32; j < 40; j++) if (j % 7 < 4) cal(a, cy + 2 + j, 0.85);
    // 4) el muro: piedra baja con su cara, su remate claro, musgo y contrafuertes; se abre en la puerta
    const muro = (i, j) => { const d = f(i, j); return d >= 1 && d < 1.17 && !(j > cy && Math.abs(i) < puerta); }, H = 8;
    for (let j = cy - B - 4; j <= cy + B + 5; j++) for (let i = -A - 5; i <= A + 5; i++) if (muro(i, j)) { px(i + 3, j + 2, "rgba(10,6,24,.3)"); }
    for (let j = cy - B - 4; j <= cy + B + 5; j++) for (let i = -A - 5; i <= A + 5; i++) { if (!muro(i, j)) continue; const cara = !muro(i, j + 1), t = Math.floor((i + 200 + (Math.abs(j - cy) < B * 0.72 ? j : 0)) / 7), l0 = (h(t, 1, 342) - 0.5) * 0.2 + (i < 0 ? 0.05 : -0.08);
      if (cara) for (let k = 0; k < H; k++) { const f2 = k >> 2, o = i + 200 + (f2 & 1) * 4; px(i, j - k, k === 0 ? "#1c142c" : M.tn("#8f88a4", l0 + (o % 8 === 7 || k % 4 === 0 ? -0.34 : (h(Math.floor(o / 8), f2, 343) - 0.5) * 0.3) + (k > 5 ? 0.06 : k < 3 ? -0.14 : 0))); if (k < 4 && h(i, k, 344) < 0.12) px(i, j - k, h(i, k, 345) < 0.5 ? "#4f7a5a" : "#6f9a6a"); }
      const borde = !muro(i, j - 1), izq = !muro(i - 1, j), der = !muro(i + 1, j); px(i, j - H, borde ? "#1c142c" : M.tn("#b4acc8", (cara ? 0.42 : 0.1) + (i % 7 === 0 ? -0.24 : (h(i, j, 346) - 0.5) * 0.16) + (izq ? 0.2 : der ? -0.3 : 0))); }
    // 5) la grada de madera al norte, con dosel de rayas y cojines para el Emperador
    { const b = cy - B + 15; for (const [q, w, k] of [[0, 62, "#8a5e38"], [1, 58, "#9c6c42"], [2, 54, "#ae7c4e"]]) { const yy = b - q * 5; r(-w / 2 - 1, yy - 6, w + 2, 8, "#160f22"); for (let i = 0; i < w; i++) { px(-w / 2 + i, yy - 5, M.tn(k, 0.34 - (i % 9 === 8 ? 0.4 : 0))); px(-w / 2 + i, yy - 4, M.tn(k, 0.12 - (i % 9 === 8 ? 0.4 : 0))); for (let e = 0; e < 4; e++) px(-w / 2 + i, yy - 3 + e, M.tn(k, -0.34 - (i % 9 === 8 ? 0.2 : 0) - e * 0.05)); } }
      for (const a of [-13, -5, 3]) { r(a, b - 18, 6, 3, "#160f22"); r(a, b - 17, 6, 2, a === -5 ? "#ffd23f" : "#c03048"); r(a, b - 17, 6, 1, a === -5 ? "#fff3a8" : "#f07088"); } for (const a of [-22, 20]) { r(a - 1, b - 38, 4, 40, "#160f22"); r(a, b - 37, 2, 38, "#9a6a3a"); r(a, b - 37, 1, 38, "#dca868"); } M.toldo(-24, b - 30, 48, 8, "#b01f35", "#f4e4c4"); r(-2, b - 42, 4, 3, "#ffd23f"); r(-1, b - 44, 2, 3, "#ffd23f"); for (const a of [-3, 0, 3]) r(a, b - 44, 1, 2, "#ffd23f"); }
    // 6) la tienda del comandante (azul y oro), a la izquierda
    { const a = -A + 27, b = cy - 17; M.suelo(a - 13, b, 28, 5); for (let k = 0; k <= 24; k++) { const m = k < 13 ? Math.round(k * 0.95) + 1 : 13 + (k > 21 ? 1 : 0); r(a - m - 1, b - 25 + k, m * 2 + 2, 1, "#160f22"); for (let i = -m; i < m; i++) { const ra = ((i + 60) >> 2) & 1; px(a + i, b - 25 + k, k === 13 ? (i % 4 < 2 ? "#ffd23f" : "#c9a23a") : M.tn(ra ? "#2f5fc8" : "#dfe8f8", (i < -m * 0.3 ? 0.18 : i > m * 0.45 ? -0.3 : 0) + (k < 13 ? 0.05 : -0.08 - (k - 13) * 0.012))); } } r(a - 4, b - 11, 8, 11, "#160f22"); r(a - 3, b - 10, 6, 10, "#0f1838"); r(a - 4, b - 10, 2, 9, "#4a7ae0"); r(a + 2, b - 10, 2, 9, "#1f3f90"); r(a - 1, b - 30, 2, 6, "#c9a23a"); r(a + 1, b - 30, 6, 3, "#ffd23f"); luz(a, b - 5, 16, "#ffcf7a"); }
    // 7) armero con lanzas, espadas y escudos; barril de agua y cajas
    { const a = 40, b = cy - B + 25; M.suelo(a, b, 26, 4); r(a - 1, b - 11, 28, 13, "#160f22"); r(a, b - 10, 26, 2, "#b07a42"); r(a, b - 10, 26, 1, "#e8bc78"); r(a, b - 1, 26, 2, "#7a4f28"); for (const q of [a, a + 24]) r(q, b - 10, 2, 11, "#9a6a3a"); for (let k = 0; k < 5; k++) { const q = a + 3 + k * 5; r(q, b - 20, 1, 19, "#c89058"); r(q - 1, b - 24, 3, 5, "#160f22"); r(q, b - 24, 1, 4, "#f4f8ff"); r(q - 1, b - 22, 3, 1, "#aab4cc"); } for (const [q, k] of [[a + 5, "#b01f35"], [a + 16, "#2f5fc8"]]) { r(q - 1, b - 8, 8, 8, "#160f22"); r(q, b - 7, 6, 5, k); r(q + 1, b - 2, 4, 1, k); r(q, b - 7, 6, 1, M.tn(k, 0.4)); r(q + 2, b - 6, 2, 4, "#ffd23f"); } M.barril(a + 31, b + 2, 7, 9); r(a + 32, b - 7, 5, 1, "#6ac8f0"); }
    // 8) muñecos de paja con armadura vieja y una diana
    const muneco = (a, b, k) => { M.suelo(a - 4, b + 1, 9, 3); r(a - 1, b - 9, 3, 11, "#160f22"); r(a, b - 9, 1, 10, "#9a6a3a"); r(a - 9, b - 17, 19, 4, "#160f22"); r(a - 8, b - 16, 17, 2, "#b07a42"); r(a - 8, b - 16, 17, 1, "#e8bc78"); r(a - 5, b - 19, 11, 12, "#160f22"); for (let j = 0; j < 10; j++) for (let i = 0; i < 9; i++) px(a - 4 + i, b - 18 + j, M.tn("#dcb458", (i < 3 ? 0.2 : i > 6 ? -0.24 : 0) + ((i + j * 2) % 5 === 0 ? -0.24 : 0) + (h(i, j, 347 + k) - 0.5) * 0.2)); r(a - 4, b - 12, 9, 1, "#7a4a28"); r(a - 2, b - 17, 5, 4, k === 1 ? "#8a94ac" : "#b01f35"); r(a - 2, b - 17, 5, 1, k === 1 ? "#dce4f4" : "#f07088"); r(a, b - 16, 1, 2, "#ffffff"); r(a - 4, b - 28, 9, 9, "#160f22"); for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) px(a - 3 + i, b - 27 + j, M.tn("#e8c878", (i < 2 ? 0.2 : i > 4 ? -0.2 : 0) + (h(i, j, 349 + k) - 0.5) * 0.2)); r(a - 2, b - 25, 1, 1, "#3a2618"); r(a + 2, b - 25, 1, 1, "#3a2618"); r(a - 4, b - 29, 9, 3, "#160f22"); r(a - 3, b - 29, 7, 2, k ? "#8a94ac" : "#a8743a"); r(a - 3, b - 29, 7, 1, k ? "#e0e8f8" : "#dca868"); for (const q of [-9, 9]) r(a + q, b - 15, 1, 3, "#f0d890"); };
    muneco(A - 20, cy - 10, 0); muneco(A - 18, cy + 30, 1);
    { const a = -A + 34, b = cy + 34; r(a - 5, b - 3, 2, 6, "#160f22"); r(a + 4, b - 3, 2, 6, "#160f22"); for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i, j * 1.05); if (d < 8.6) px(a + i, b - 11 + j, d > 7.6 ? "#160f22" : d > 5.4 ? "#f4ead4" : d > 3.4 ? "#c83048" : d > 1.4 ? "#f4ead4" : "#ffd23f"); } r(a + 1, b - 13, 7, 1, "#8a5a2b"); r(a + 7, b - 14, 2, 3, "#ffffff"); }
    // 9) la puerta: dos pilares con leones de bronce y cadena
    for (const a of [-puerta - 5, puerta - 2]) { M.suelo(a, 1, 8, 5); r(a - 1, -20, 9, 22, "#160f22"); for (let j = 0; j < 19; j++) for (let i = 0; i < 7; i++) px(a + i, -j, M.tn("#a8a0bc", (i < 2 ? 0.24 : i > 4 ? -0.26 : 0) + (j % 5 === 4 ? -0.3 : (h(i >> 1, j, 351) - 0.5) * 0.12))); r(a - 2, -22, 11, 4, "#160f22"); r(a - 1, -21, 9, 2, "#e4dcf4"); r(a + 1, -27, 6, 6, "#160f22"); r(a + 2, -26, 4, 4, "#e0a83a"); r(a + 2, -26, 4, 1, "#fff0a0"); r(a + 2, -24, 1, 1, "#3a2010"); r(a + 2, -10, 3, 5, "#b01f35"); r(a + 3, -9, 1, 2, "#ffd23f"); }
  }
  function maestro(g, x, y, luz) {
    const NEG = "#120c20", r = (a, b, w, h, k) => { g.fillStyle = k; g.fillRect(Math.round(x + a), Math.round(y + b), w, h); };
    const T_ = new Map(), tn = (col, l) => { const k = col + "|" + Math.round(l * 20); let v = T_.get(k); if (!v) { v = css(l >= 0 ? mezclaA(hex(col), [255, 250, 235], Math.min(0.7, l)) : mezclaA(hex(col), OSCURO, Math.min(0.85, -l))); T_.set(k, v); } return v; };
    const az = (i, j, k) => hash3(Math.round(x) + i, Math.round(y) + j, k, 5);
    const suelo = (dx, dy, w, p = 8) => { g.fillStyle = "rgba(10,6,24,.3)"; for (let k = 0; k < p; k++) g.fillRect(x + dx + k + 1, y + dy - k + 1, w, 1); };
    function grano(mat, i, j, w) { // → luz (−1 a 1) del material en ese punto
      if (mat === "piedra") { const f = j >> 2, o = i + (f & 1) * 4, b = Math.floor(o / 8); return j % 4 === 3 || o % 8 === 7 ? -0.3 : (az(b, f, 11) - 0.5) * 0.26 + (j % 4 === 2 ? 0.12 : 0) + (o % 8 === 0 ? 0.08 : 0); }
      if (mat === "ladrillo") { const f = Math.floor(j / 3), o = i + (f & 1) * 3, b = Math.floor(o / 6); return j % 3 === 2 || o % 6 === 5 ? -0.26 : (az(b, f, 12) - 0.5) * 0.34 + (j % 3 === 1 ? 0.07 : 0); }
      if (mat === "madera") { const t = i % 5; return t === 4 ? -0.38 : (az(Math.floor(i / 5), 0, 13) - 0.5) * 0.2 + (t === 0 ? 0.12 : 0) + (az(i, j >> 2, 14) < 0.16 ? -0.13 : 0); }
      if (mat === "chapa") { const t = i % 6; return t === 5 ? -0.3 : t === 0 ? 0.24 : t === 1 ? 0.1 : (j % 9 === 8 ? -0.16 : 0); }
      return (az(i, j, 15) < 0.08 ? -0.08 : az(i, j, 16) < 0.08 ? 0.12 : 0) + (az(i >> 2, j >> 2, 17) - 0.5) * 0.06; // encalado
    }
    function pared(dx, dy, w, h, col, mat = "encalado", { zocalo = 0, zcol = "#8a8294", alero = 3 } = {}) {
      r(dx - 1, dy - h - 1, w + 2, h + 1, NEG);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const z = j < zocalo, l = grano(z ? "piedra" : mat, i, j, w) + (i < 2 ? 0.16 : i >= w - 3 ? -0.2 : i > w * 0.7 ? -0.05 : 0.02) + (j < 2 ? -0.18 : 0) + (alero && j >= h - alero ? -0.28 + (h - 1 - j) * 0.07 : 0); r(dx + i, dy - 1 - j, 1, 1, tn(z ? zcol : col, l)); }
      if (zocalo) { r(dx, dy - zocalo - 1, w, 1, tn(zcol, 0.35)); }
    }
    function vigas(dx, dy, w, h, paso, col = "#5a3a26") { // entramado de madera sobre el encalado
      const V = (a, b, ww, hh) => { r(a, b, ww, hh, col); if (hh > ww) r(a, b, 1, hh, tn(col, 0.25)); else r(a, b, ww, 1, tn(col, 0.25)); };
      for (let i = 0; i <= w - 2; i += paso) V(dx + Math.min(i, w - 2), dy - h, 2, h); V(dx, dy - h, w, 2); V(dx, dy - 2, w, 2);
      for (let i = 0; i + paso <= w; i += paso * 2) for (let k = 0; k < Math.min(paso, h - 4); k++) r(dx + i + 2 + k * (paso - 3) / Math.min(paso, h - 4), dy - 3 - k, 2, 1, col); }
    function tejado(dx, dy, w, h, col, { vuelo = 3, cae = 0.45, caballete = true } = {}) { // tejado a la vista, con hiladas de tejas redondeadas
      for (let k = -1; k <= h; k++) { const a = Math.round(Math.max(0, k) * cae); r(dx - vuelo + a - 1, dy - 1 - k, w + (vuelo - a) * 2 + 2, 1, NEG); }
      for (let k = 0; k < h; k++) { const a = Math.round(k * cae), x0 = dx - vuelo + a, an = w + (vuelo - a) * 2, f = Math.floor(k / 3); for (let i = 0; i < an; i++) { const o = i + a + (f & 1) * 2, t = o % 4, u = i / an; const l = (k % 3 === 0 ? -0.34 : k % 3 === 2 ? 0.1 : 0) + (t === 3 ? -0.22 : t === 0 ? 0.1 : 0) + (az(Math.floor(o / 4), f + 40, 18) - 0.5) * 0.26 + (u < 0.3 ? 0.12 : u > 0.75 ? -0.14 : 0) + (k / h) * 0.12; r(x0 + i, dy - 1 - k, 1, 1, tn(col, l)); } }
      if (caballete) { const a = Math.round((h - 1) * cae), x0 = dx - vuelo + a; r(x0 - 1, dy - h - 1, w + (vuelo - a) * 2 + 2, 2, tn(col, -0.25)); r(x0 - 1, dy - h - 1, w + (vuelo - a) * 2 + 2, 1, tn(col, 0.4)); }
      r(dx - vuelo, dy - 1, w + vuelo * 2, 1, tn(col, -0.5)); r(dx, dy, w, 1, "rgba(10,6,24,.45)"); }
    function hastial(cx, dy, w, h, col, mat, techo, grosor = 3) { // frontón triangular con su tejado a dos aguas
      for (let k = 0; k < h; k++) { const m = Math.round((w / 2) * (1 - k / h)); r(cx - m - grosor - 1, dy - k - 1, m * 2 + grosor * 2 + 2, 1, NEG); for (let i = -m; i < m; i++) r(cx + i, dy - k - 1, 1, 1, tn(col, grano(mat, i + 40, k, w) + (i > m * 0.4 ? -0.12 : 0.04) + (m - Math.abs(i) < 3 ? -0.25 : 0)));
        for (let q = 0; q < grosor; q++) { r(cx - m - grosor + q, dy - k - 1, 1, 1, tn(techo, 0.24 - q * 0.12 - (k % 3 === 0 ? 0.2 : 0))); r(cx + m + q, dy - k - 1, 1, 1, tn(techo, -0.06 - q * 0.1 - (k % 3 === 0 ? 0.2 : 0))); } }
      r(cx - grosor, dy - h - 2, grosor * 2, 2, tn(techo, 0.3)); r(cx - grosor - 1, dy - h - 3, grosor * 2 + 2, 1, NEG); }
    function ventana(dx, dy, w, h, c, { marco = "#6a4a32", contra = null, flores = false, arco = false, enc = true } = {}) { // dy = abajo
      if (contra) for (const a of [dx - 4, dx + w + 1]) { r(a, dy - h - 1, 3, h + 2, NEG); r(a, dy - h, 3, h, contra); r(a, dy - h, 1, h, tn(contra, 0.3)); for (let k = 1; k < h; k += 2) r(a, dy - h + k, 3, 1, tn(contra, -0.25)); }
      r(dx - 1, dy - h - 1, w + 2, h + 2, NEG); r(dx, dy - h, w, h, c); if (enc) { r(dx, dy - h, w, Math.ceil(h / 3), tn(c, 0.45)); r(dx, dy - h, 1, h, tn(c, 0.6)); r(dx + w - 1, dy - Math.ceil(h / 2), 1, Math.ceil(h / 2), tn(c, -0.2)); }
      if (w >= 5) r(dx + (w >> 1), dy - h, 1, h, marco); if (h >= 6) r(dx, dy - (h >> 1) - 1, w, 1, marco); if (arco) { r(dx, dy - h, 1, 1, NEG); r(dx + w - 1, dy - h, 1, 1, NEG); }
      r(dx - 2, dy + 1, w + 4, 1, tn(marco, 0.5)); r(dx - 2, dy + 2, w + 4, 1, tn(marco, -0.4)); r(dx - 1, dy - h - 2, w + 2, 1, tn(marco, 0.2));
      if (flores) { r(dx - 1, dy, w + 2, 2, "#7a4a2a"); for (let k = 0; k < w + 2; k++) { r(dx - 1 + k, dy - 1 - (k & 1), 1, 1, "#4f9a4a"); if (k % 2 === 0) r(dx - 1 + k, dy - 2, 1, 1, ["#ff6f8a", "#ffd23f", "#ffffff"][(k >> 1) % 3]); } }
      if (enc) luz(dx + w / 2, dy - h / 2, 8 + w, c); }
    function puerta(cx, dy, w, h, col = "#6a4528", { luzC = null, arco = true } = {}) { const a = cx - (w >> 1); r(a - 2, dy - h - 2, w + 4, h + 2, NEG); r(a - 1, dy - h - 1, w + 2, h + 1, "#a89c88"); r(a - 1, dy - h - 1, w + 2, 1, "#d8ccb4"); r(a, dy - h, w, h, NEG);
      for (let i = 0; i < w; i++) for (let j = 0; j < h - 1; j++) r(a + i, dy - 1 - j, 1, 1, tn(luzC || col, luzC ? (j < h / 2 ? -0.05 : 0.2) : i % 3 === 2 ? -0.35 : (j === 3 || j === h - 5) ? -0.45 : i % 3 === 0 ? 0.14 : 0)); if (arco) { r(a, dy - h, 1, 2, "#a89c88"); r(a + w - 1, dy - h, 1, 2, "#a89c88"); } if (!luzC) r(a + w - 2, dy - (h >> 1), 1, 1, "#ffd23f"); r(a - 2, dy - 1, w + 4, 2, "#b8ae9c"); r(a - 2, dy - 1, w + 4, 1, "#e0d8c6"); if (luzC) luz(cx, dy - h / 2, w * 2 + 6, luzC); }
    function chimenea(dx, dy, w, h, col = "#9a5a48") { r(dx - 1, dy - h - 1, w + 2, h + 1, NEG); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) r(dx + i, dy - 1 - j, 1, 1, tn(col, grano("ladrillo", i, j, w) + (i === 0 ? 0.2 : i === w - 1 ? -0.25 : 0))); r(dx - 2, dy - h - 2, w + 4, 3, NEG); r(dx - 1, dy - h - 1, w + 2, 2, tn(col, 0.1)); r(dx - 1, dy - h - 1, w + 2, 1, tn(col, 0.45)); r(dx + 1, dy - h - 2, w - 2, 1, "#2a1a16"); }
    function toldo(dx, dy, w, h, c1, c2 = "#fff6e6") { r(dx - 2, dy - h - 1, w + 4, h + 3, NEG); for (let k = 0; k < h; k++) for (let i = -1; i < w + 1; i++) r(dx + i, dy - h + k, 1, 1, tn(((i + 80) >> 2) & 1 ? c1 : c2, k === 0 ? 0.3 : k === h - 1 ? -0.2 : 0.06 - k * 0.03)); for (let i = -1; i < w + 1; i++) { const q = (i + 80) % 4; r(dx + i, dy, 1, q === 1 || q === 2 ? 2 : 1, tn(((i + 80) >> 2) & 1 ? c1 : c2, -0.12)); } r(dx, dy + 2, w, 2, "rgba(10,6,24,.3)"); }
    function barril(dx, dy, w = 7, h = 8) { r(dx - 1, dy - h - 1, w + 2, h + 2, NEG); for (let i = 0; i < w; i++) r(dx + i, dy - h, 1, h, tn("#9a6234", (i < 2 ? 0.25 : i > w - 3 ? -0.3 : 0) + (i % 2 ? -0.08 : 0))); r(dx, dy - h, w, 1, "#d8a46a"); for (const k of [2, h - 2]) { r(dx, dy - k - 1, w, 1, "#5a5e6e"); r(dx, dy - k - 1, 2, 1, "#a8aec0"); } }
    function cajon(dx, dy, w, h, llena) { r(dx - 1, dy - h - 1, w + 2, h + 2, NEG); r(dx, dy - h, w, h, "#a8743a"); r(dx, dy - h, w, 1, "#dca868"); r(dx, dy - 1, w, 1, "#6f4420"); for (let i = 3; i < w; i += 4) r(dx + i, dy - h + 1, 1, h - 2, "#7a4f26"); if (llena) for (let i = 0; i < w; i += 2) { r(dx + i, dy - h - 2, 2, 2, llena[(i >> 1) % llena.length]); r(dx + i, dy - h - 2, 1, 1, "#ffffff"); } }
    function farol(dx, dy, c = "#ffcf6a") { r(dx - 1, dy - 7, 5, 8, NEG); r(dx, dy - 5, 3, 4, c); r(dx + 1, dy - 4, 1, 2, "#ffffff"); r(dx, dy - 6, 3, 1, "#c9a23a"); r(dx, dy - 1, 3, 1, "#c9a23a"); luz(dx + 1, dy - 3, 14, c); }
    function letrero(dx, dy, w, h, col) { r(dx - 2, dy - h - 4, w + 4, 1, NEG); r(dx, dy - h - 3, 1, 3, "#8a8a9a"); r(dx + w - 1, dy - h - 3, 1, 3, "#8a8a9a"); r(dx - 1, dy - h - 1, w + 2, h + 2, NEG); r(dx, dy - h, w, h, col); r(dx, dy - h, w, 1, tn(col, 0.35)); r(dx, dy - 1, w, 1, tn(col, -0.3)); }
    function torreon(cx, dy, w, h, col, mat = "piedra") { const a = cx - (w >> 1); r(a - 1, dy - h, w + 2, h, NEG); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = (i + 0.5) / w; r(a + i, dy - 1 - j, 1, 1, tn(col, grano(mat, i, j, w) * 0.9 + (u < 0.14 ? 0.06 : u < 0.36 ? 0.24 : u < 0.6 ? 0.04 : u < 0.82 ? -0.16 : -0.34) + (j < 3 ? -0.14 : 0))); } }
    function capirote(cx, dy, w, h, col) { for (let k = 0; k < h; k++) { const m = Math.max(0.5, (w / 2) * Math.pow(1 - k / h, 0.92)), a = Math.round(m); r(cx - a - 1, dy - 1 - k, a * 2 + 2, 1, NEG); for (let i = -a; i < a; i++) { const u = (i + a) / (a * 2), f = k >> 2; r(cx + i, dy - 1 - k, 1, 1, tn(col, (k % 4 === 0 ? -0.3 : 0) + ((i + 60 + (f & 1) * 2) % 4 === 3 ? -0.16 : 0) + (u < 0.35 ? 0.24 : u > 0.68 ? -0.24 : 0))); } } }
    return { r, tn, suelo, pared, vigas, tejado, hastial, ventana, puerta, chimenea, toldo, barril, cajon, farol, letrero, torreon, capirote, NEG };
  }
  // (23-12) De qué parcela es una casa: columna y fila dentro de su ciudad y a qué lado de la avenida cae (s). Las dos casas
  // que se miran a un lado y otro de la avenida dan el mismo número q: así el barrio es variado y a la vez simétrico.
  const claveCasa = (wx, wy) => { let i = 0; for (const id in PLANO) { const L = LUGARES[id], d = haciaX(wx, L.x, PW), f = wy - L.y; i++; if (Math.abs(d) < 400 && f > -200 && f < 700) { const s = d >= 0 ? 1 : -1; const c = Math.round((Math.abs(d + 2) - 30) / 42), fi = Math.round(f / FILA), h = hash3(c * 37 + 11, fi * 53 + 5, 191, i * 7); return { s, q: (hash3(c, fi, 192, i) * 1048576) | 0, v5: (c * 2 + fi * 3 + i + (h < 0.15 ? 1 : 0)) % 5, v3: (c + fi * 2 + i) % 3 }; } } const h = hash3(Math.round(wx), Math.round(wy), 191, 9); return { s: 1, q: (h * 1048576) | 0, v5: (h * 5) | 0, v3: (h * 3) | 0 }; };
  // (23-12) 👽 La base alien, más viva y más amenazante: un manto de carne oscura que avanza cada día (más ancho con cada fase), raíces de
  // hueso que salen de la nave, y racimos de huevos que laten. Encima, esporas que suben y un latido verde. SECRETO HASTA EL 24-12 A LAS
  // 23:00 (hora de Madrid): antes de esa hora no se pinta nada de esto, ni en la web, ni en el panel, ni en los vídeos.
  const alienNuevo = () => Date.now() >= Date.parse("2026-12-24T23:00:00+01:00");
  const radioAlien = (F) => Math.min(108, 44 + F * 9);
  function biomasaAlien(g, x, y, F, luz) {
    const RX = radioAlien(F), RY = Math.min(66, RX * 0.62), px = (a, b, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, 1, 1); }, nz = (a, b, e, s) => ruido3(a / e, b / e, 0.5, 430 + s);
    for (let j = -RY - 6; j <= RY + 6; j++) for (let i = -RX - 8; i <= RX + 8; i++) { // el manto: células con su borde claro arriba y oscuro abajo, y venas verdes entre ellas
      const d = Math.hypot(i / RX, (j - 6) / RY) + (nz(i, j, 13, 1) - 0.5) * 0.5 + (nz(i, j, 4, 2) - 0.5) * 0.16; if (d > 1) continue;
      if (d > 0.82 && hash3(i, j, 431, 1) < (d - 0.82) / 0.18) continue; // el borde se deshace en motas
      const c = nz(i, j, 7, 3), c2 = nz(i - 1, j - 1, 7, 3), vena = Math.abs(nz(i, j, 17, 4) - 0.5);
      if (vena < 0.012 && d < 0.9) px(i, j, hash3(i, j, 432, 1) < 0.25 ? "#d8ff9a" : "#4ad85a"); else if (vena < 0.024 && d < 0.9) px(i, j, "#1c5a34");
      else { const borde = Math.abs(c - 0.5) < 0.035, rel = c - c2; px(i, j, borde ? "#150a1c" : rel > 0.012 ? "#74365a" : rel < -0.012 ? "#2a0f24" : hash3(i, j, 433, 1) < 0.08 ? "#8a2a4a" : "#4a1f3c"); }
    }
    const linea = (x0, y0, x1, y1, w0, curva) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)), nx = -(y1 - y0) / n, ny = (x1 - x0) / n; let ux = 0, uy = 0; for (let k = 0; k <= n; k++) { const u = k / n, w = Math.max(1, Math.round(w0 * (1 - u * 0.85))), o = Math.sin(u * 3.1416) * curva + Math.sin(u * 9 + x1) * 1.5, a = Math.round(x0 + (x1 - x0) * u + nx * o), b = Math.round(y0 + (y1 - y0) * u + ny * o * 0.6); g.fillStyle = "#120a16"; g.fillRect(x + a - 1, y + b - 1, w + 2, w + 2); ux = a; uy = b; }
      for (let k = 0; k <= n; k++) { const u = k / n, w = Math.max(1, Math.round(w0 * (1 - u * 0.85))), o = Math.sin(u * 3.1416) * curva + Math.sin(u * 9 + x1) * 1.5, a = Math.round(x0 + (x1 - x0) * u + nx * o), b = Math.round(y0 + (y1 - y0) * u + ny * o * 0.6); g.fillStyle = k % 7 === 6 ? "#8a7e60" : "#cfc4a4"; g.fillRect(x + a, y + b, w, w); g.fillStyle = "#fbf4dc"; g.fillRect(x + a, y + b, w > 1 ? w - 1 : 1, 1); if (w > 1) { g.fillStyle = "#7a6e54"; g.fillRect(x + a, y + b + w - 1, w, 1); } } return [ux, uy]; };
    const NR = Math.min(11, 4 + F); for (let k = 0; k < NR; k++) { const a = (k / NR) * 6.283 + hash3(k, 2, 434, 1) * 0.5, L = 0.72 + hash3(k, 3, 434, 1) * 0.3, [ex, ey] = linea(-30 + Math.cos(a) * 14, 12 + Math.sin(a) * 8, Math.cos(a) * RX * L, 6 + Math.sin(a) * RY * L, 3, (k % 2 ? 1 : -1) * 9); // raíces de hueso, con un bulbo en la punta
      esfera(g, x + ex, y + ey - 1, 3, 3, "#7ab84e", k); g.fillStyle = "#e8ffb0"; g.fillRect(x + ex - 1, y + ey - 3, 1, 1); if (k % 3 === 0) luz(ex, ey - 1, 9, "#7aff6a"); }
    for (let k = 0; k < F * 3; k++) { const a = hash3(k, 5, 435, 1) * 6.283, d = 0.35 + hash3(k, 6, 435, 1) * 0.55, cx = Math.round(Math.cos(a) * RX * d), cy = Math.round(6 + Math.sin(a) * RY * d); if (cx > -100 && cx < 4 && cy > -14 && cy < 26) continue; // racimos de huevos (no encima de la nave)
      g.fillStyle = "rgba(6,4,14,.4)"; g.fillRect(x + cx - 3, y + cy + 1, 9, 2); for (const [a2, b2, r2] of [[-2, 0, 2], [2, 0, 2], [0, -2, 2]]) { esfera(g, x + cx + a2, y + cy + b2 - 1, r2, r2, k % 4 === 0 ? "#c84a6a" : "#8ab84e", k + a2); g.fillStyle = "#f0ffd0"; g.fillRect(x + cx + a2 - 1, y + cy + b2 - 2, 1, 1); } }
  }
  // qué lleva el solar de una casa del barrio (lo usan el dibujo y los obstáculos): en espejo a los dos lados del paseo
  const tipoSolar = (wx, wy) => { let D = null; for (const id in PLANO) { const L = LUGARES[id], d = haciaX(wx, L.x, PW), f = wy - L.y - PLANO[id].av; if (Math.abs(d) < 400 && f > 0 && f < 700) { D = { c: Math.round((Math.abs(d + 2) - 30) / 42), f: Math.round((f + 12) / FILA) }; break; } } if (!D) D = { c: 1, f: Math.round(wy / FILA) };
    const h = hash3(D.c, D.f, 610, 3); return { f: D.f, suelo: (D.c * 2 + D.f * 3 + (h < 0.3 ? 1 : 0)) % 5, tapia: (Math.floor(D.c / 2) + D.f * 2 + Math.floor(D.f / 3)) % 4, entre: (D.c * 5 + D.f * 2 + (h < 0.4 ? 1 : 0)) % 6, paseo: D.c === 0, fin: D.c % COLS === COLS - 1 && D.c >= COLS }; };
  function edificios(g, luces, L, x, y) {
    const r = (dx, dy, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, y + dy, w, h); };
    const luz = (dx, dy, rr, c) => luces.push({ x: x + dx, y: y + dy, r: rr, c });
    const sombra = (dx, dy, w, h) => { g.fillStyle = "rgba(10,6,24,.3)"; for (let k = 0; k < h; k++) g.fillRect(x + dx + k + 2, y + dy - k, w, 1); };
    // caja: (dx, dy) = esquina de abajo a la izquierda de la cara delantera; p = profundidad que se ve
    const M = maestro(g, x, y, luz);
    const NG = "#160f22";
    // 🏡 (23-12-2026, idea del creador: «que no se vea copiapega») el solar de cada casa del barrio: su suelo (césped, losas, tierra de obra), la
    // tapia o el seto de atrás y, entre casa y casa, algo distinto que las une: árboles, un arco, un cobertizo, un pozo, un banco… Sale de la
    // parcela (siempre igual en el mismo sitio) y es simétrico a los dos lados del paseo. Lo que estorba está en SOLIDOS (solidosSolar).
    const solar = (obra, soloSuelo) => { const K = claveCasa(x, y), s = K.s, n = nocturnidad(Math.floor(envolver(x, PW) / T)), H = (k) => hash3(K.q & 4095, k, 611, 7), S = tipoSolar(x, y), mz = (a, b) => "#" + mezclaA(hex(a), hex(b), n).map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""), px = (a, b, c, w = 1, h = 1) => r(s > 0 ? a : -a - w, b, w, h, c); // px: en espejo; «a» crece hacia fuera
      if (soloSuelo) { const suelo = obra ? "tierra" : ["cesped", "losas", "cesped", "huerta", "ladrillo"][S.suelo];
      for (let j = S.f === 1 ? -27 : -33; j <= 7; j++) for (let i = -21; i < 21; i++) { if (j > 2 && i >= -4 && i < 4) continue; const wx = x + i, wy = y + j, h = hash3(envolver(wx, PW), wy, 612, 1), b = Math.min(i + 21, 20 - i, j + 33, 7 - j); if (b < 2 && h < (suelo === "cesped" || suelo === "tierra" ? 0.45 : 0.18)) continue; const f = Math.floor(j / 4), u = suelo === "losas" ? ((i + 40 + (f & 1) * 3) % 7 === 0 || (j + 40) % 4 === 0) : suelo === "ladrillo" ? ((i + 40 + (Math.floor(j / 2) & 1) * 2) % 4 === 0 || (j + 40) % 2 === 0) : false;
        const c = suelo === "cesped" ? (h < 0.12 ? mz("#8fca5a", "#4a8f8a") : h < 0.3 ? mz("#4f8f3a", "#234a5c") : (Math.floor((i + 42) / 5) & 1) ? mz("#6bb04a", "#337078") : mz("#61a443", "#2e6670")) : suelo === "huerta" ? ((j + 40) % 5 < 2 ? (h < 0.4 ? mz("#6bb04a", "#4a9a7a") : mz("#4f8f3a", "#2a6a5a")) : h < 0.2 ? mz("#8a6038", "#5a4668") : mz("#6f4a2a", "#443456")) : suelo === "losas" ? (u ? mz("#8f8570", "#46406a") : h < 0.2 ? mz("#d8cbb0", "#8a82b4") : mz("#c2b496", "#6f689a")) : suelo === "ladrillo" ? (u ? mz("#7f4a38", "#432c50") : h < 0.25 ? mz("#c47a5a", "#7f5480") : mz("#a86248", "#66446c")) : h < 0.1 ? mz("#b08a5e", "#75608a") : h < 0.28 ? mz("#6a4c32", "#3c2f52") : mz("#8a6844", "#54436c");
        r(i, j, 1, 1, c); }
      if (suelo === "cesped") for (let k = 0; k < 7; k++) { const a = -19 + Math.floor(H(20 + k) * 38), b = -30 + Math.floor(H(30 + k) * 34); if (Math.abs(a) < 5 && b > 0) continue; r(a, b, 1, 2, mz("#3f7f30", "#1f4a54")); r(a, b - 1, 1, 1, ["#ffd23f", "#ff8ab4", "#ffffff", "#ff7a4a", "#b48aff"][k % 5]); }
        return; }
      // la tapia de atrás une todo el bloque: seto, ladrillo, madera o piedra con flores; cambia cada dos casas
      if (S.f > 1) { const mat = S.tapia, A = -20, W = 40, B = -29; if (mat === 0) { r(A - 1, B - 7, W + 2, 8, NG); for (let i = 0; i < W; i++) for (let j = 0; j < 6; j++) { const h = hash3(envolver(x + i, PW), y + j, 613, 1); r(A + i, B - 6 + j, 1, 1, j < 2 && h < 0.6 ? mz("#8fca5a", "#5aa08a") : h < 0.25 ? mz("#2f6a2c", "#173c48") : j > 4 ? mz("#2f6a2c", "#173c48") : mz("#4c953c", "#28605c")); if (h > 0.96) r(A + i, B - 6 + j, 1, 1, "#ff8ab4"); } }
        else if (mat === 2) { for (let i = 0; i < W; i += 4) { r(A + i - 1, B - 7, 5, 8, NG); r(A + i, B - 6, 3, 6, i % 8 ? "#a8743a" : "#b98448"); r(A + i, B - 6, 1, 6, "#dca868"); r(A + i + 1, B - 7, 1, 1, "#dca868"); } r(A, B - 4, W, 1, "#6f4420"); }
        else M.pared(A, B, W, 6, mat === 1 ? mz("#a85f48", "#6e4a78") : mz("#b8ab92", "#6f689a"), mat === 1 ? "ladrillo" : "piedra", { zocalo: 0, alero: 1 }); }
      // y entre casa y casa, hacia fuera del paseo
      const g0 = 21, copa = (cx, by, rx, ry, a, b) => { for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) { const e = (i * i) / (rx * rx + 0.6) + (j * j) / (ry * ry + 0.6); if (e > 1) continue; const h = hash3(cx + i + 60, by + j + 60, 614, K.q & 63), l = (-i / rx - j / ry) * 0.5 + (h - 0.5) * 0.7; px(cx + i, by + j, e > 0.8 ? NG : l > 0.35 ? mz(a, "#6ac0a0") : l < -0.3 ? mz(b, "#143844") : mz("#4f9a3e", "#2a6a66")); } };
      const tronco = (cx, by, h) => { px(cx - 2, by - h, NG, 4, h + 1); px(cx - 1, by - h, "#6f4420", 2, h); px(cx - 1, by - h, "#a8743a", 1, h); };
      const farolillo = (cx, by) => { px(cx - 1, by - 15, NG, 3, 16); px(cx, by - 14, "#8a90a8", 1, 14); px(cx - 2, by - 19, NG, 5, 6); px(cx - 1, by - 18, "#ffd76b", 3, 4); px(cx, by - 17, "#fff6d0", 1, 2); luz(s * cx, by - 16, 17, "#ffcf5a"); };
      const e = S.entre; if (S.fin) { tronco(g0, -10, 8); copa(g0, -20, 6, 7, "#a8d86a", "#2f6a2c"); }
      else if (e === 0) { tronco(g0, -12, 6); for (let k = 0; k < 20; k++) { const w = Math.max(1, Math.round(4 * Math.sin(Math.min(1, (k + 2) / 14) * 1.57))) - (k > 17 ? 1 : 0); px(g0 - w - 1, -34 + k, NG, w * 2 + 2); for (let i = -w; i < w; i++) px(g0 + i, -34 + k, hash3(i + 9, k, 615, K.q & 63) < 0.25 ? mz("#8fca5a", "#5aa08a") : i < 0 ? mz("#3f8f40", "#286a66") : mz("#28682f", "#173c48")); } } // ciprés
      else if (e === 1) { tronco(g0, -10, 9); copa(g0, -21, 6, 7, "#ffc0d8", "#c04a7a"); for (let k = 0; k < 6; k++) px(g0 - 5 + ((H(40 + k) * 10) | 0), -26 + ((H(50 + k) * 11) | 0), "#ff9ac0", 2, 1); } // árbol en flor
      else if (e === 2) { const c = mz("#b98a6a", "#6c5a92"), o = mz("#8a5f48", "#483a6c"); px(g0 - 7, -25, NG, 14, 19); px(g0 - 6, -24, c, 12, 18); for (let j = 0; j < 18; j += 3) for (let i = (j % 2) * 2; i < 12; i += 4) px(g0 - 6 + i, -24 + j, o, 1, 3); px(g0 - 6, -24, mz("#e8c8a0", "#a89ad0"), 12, 1); px(g0 - 4, -18, NG, 8, 12); px(g0 - 3, -17, mz("#57463a", "#2a2344"), 6, 11); px(g0 - 3, -8, mz("#c2b496", "#6f689a"), 6, 3); px(g0 - 7, -28, NG, 14, 3); px(g0 - 6, -27, "#b8583a", 12, 2); for (let i = 0; i < 12; i += 3) px(g0 - 6 + i, -27, "#e07a50", 1, 2); px(g0 - 5, -22, "#4fa040", 2, 4); px(g0 - 5, -23, "#ff8ab4"); } // arco que une las dos casas
      else if (e === 3) { px(g0 - 7, -22, NG, 14, 14); px(g0 - 6, -17, "#8a5f34", 12, 8); for (let i = 0; i < 12; i += 3) { px(g0 - 6 + i, -17, "#5e3c1c", 1, 8); px(g0 - 5 + i, -17, "#b98448", 1, 8); } px(g0 - 6, -21, "#8a94a8", 12, 4); for (let i = 0; i < 12; i += 2) px(g0 - 6 + i, -21, "#c8d0e0", 1, 4); px(g0 - 2, -15, "#1a1020", 5, 6); px(g0 - 1, -11, "#c0823a", 3, 2); } // cobertizo
      else if (e === 4) { px(g0 - 6, -14, NG, 12, 8); px(g0 - 5, -13, mz("#b8ab92", "#7a72a8"), 10, 6); for (let i = 0; i < 10; i += 3) px(g0 - 5 + i, -10, mz("#8a7f6a", "#4a4478"), 1, 3); px(g0 - 5, -13, mz("#e8dcc0", "#a8a0d8"), 10, 1); px(g0 - 3, -12, "#2a6ab0", 6, 2); px(g0 - 3, -12, "#8ae0ff", 3, 1); px(g0 - 6, -24, "#6f4420", 1, 11); px(g0 + 5, -24, "#6f4420", 1, 11); px(g0 - 8, -27, NG, 16, 4); px(g0 - 7, -26, "#b8583a", 14, 2); px(g0 - 7, -26, "#e07a50", 14, 1); px(g0, -23, "#d8c8a0", 1, 7); px(g0 - 1, -17, "#8a94a8", 3, 3); } // pozo
      else { farolillo(g0 + 4, -9); px(g0 - 6, -14, NG, 9, 7); px(g0 - 5, -13, "#c08a54", 7, 2); px(g0 - 5, -10, "#a8743a", 7, 1); px(g0 - 5, -9, "#5e3c1c", 1, 2); px(g0 + 1, -9, "#5e3c1c", 1, 2); } // banco y farola
      if (S.paseo) { px(-23, 3, NG, 6, 7 - 6); for (const b of [-26, -14, -2]) { copa(-20, b, 3, 3, "#a8d86a", "#2f6a2c"); } } // seto en bolas junto al paseo
    };
    if (L.solar) return solar(L.id === "cimientos" || L.id === "casa_obra", true); // primero, el suelo de todas (si no, el de una tapa el árbol de la otra)
    if (L.o?.auto && L.o.fila) solar(false, false);
    const caja = (dx, dy, w, h, p, col, techo) => {
      const t = tonos(col), tt = techo ? tonos(techo) : t;
      r(dx - 1, dy - h - p - 1, w + p + 2, h + p + 2, t[0]);
      for (let k = 1; k <= p; k++) { r(dx + k, dy - h - k, w, 1, tt[3]); r(dx + w - 1 + k, dy - h - k + 1, 1, h, t[1]); }
      r(dx, dy - h, w, h, t[2]); r(dx, dy - 1, w, 1, t[1]); r(dx, dy - h, 1, h, t[3]);
      if (w >= 12 && h >= 7) { // obra vista: hiladas al tresbolillo, cornisa con su sombra, zócalo y luz de lado a lado
        for (let j = 3, f = 0; j < h - 2; j += 3, f++) { r(dx + 1, dy - j, w - 2, 1, "rgba(10,6,24,.13)"); for (let i = 2 + (f % 2) * 3; i < w - 1; i += 6) r(dx + i, dy - j - 2, 1, 2, "rgba(10,6,24,.11)"); }
        r(dx + 1, dy - h + 1, w - 1, 1, "rgba(10,6,24,.3)"); r(dx + 1, dy - h + 2, w - 1, 1, "rgba(10,6,24,.14)"); r(dx - 1, dy - h, w + 2, 1, tt[3]); r(dx + 1, dy - 2, w - 2, 1, "rgba(10,6,24,.2)");
        r(dx + 1, dy - h + 2, 1, h - 4, "rgba(255,255,255,.2)"); r(dx + w - 2, dy - h + 1, 2, h - 1, "rgba(10,6,24,.17)"); }
      if (p >= 4 && w >= 12) for (let k = 2; k <= p; k += 2) for (let i = (k % 4) + 1; i < w - 1; i += 4) r(dx + k + i, dy - h - k, 2, 1, "rgba(10,6,24,.2)"); // tejas
      // textura: grano claro y oscuro en la fachada y el tejado (nada liso)
      for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const q = hash3(x + dx + i, y + dy - j, 77, 1); if (q < 0.07) r(dx + i, dy - j, 1, 1, q < 0.035 ? t[1] : t[3]); }
      for (let k = 1; k <= p; k++) for (let i = 1; i < w - 1; i++) { const q = hash3(x + dx + k + i, y + dy - h - k, 78, 1); if (q < 0.08) r(dx + k + i, dy - h - k, 1, 1, q < 0.04 ? tt[2] : tt[1]); }
    };
    const torre = (dx, dy, w, h, col) => { cilindro(g, x + dx, y + dy - h, w, h, col); };
    const ventanas = (dx, dy, n, paso, c, luzC) => { for (let i = 0; i < n; i++) { r(dx + i * paso - 1, dy - 1, 4, 7, "#120c20"); r(dx + i * paso, dy, 2, 5, c); r(dx + i * paso, dy, 1, 2, "#ffffff"); if (luzC) luz(dx + i * paso + 1, dy + 3, 8, luzC); } };
    const sprC = (k, dx, dy, v) => { const S = spriteCampo(k, v), w = S.cv.width; g.fillStyle = "rgba(10,6,24,.28)"; for (let q = 0; q < 4; q++) g.fillRect(x + dx - (w >> 1) + 3 + q * 2, y + dy - 1 + q, w - 6, 1); g.drawImage(S.cv, x + dx - S.ax, y + dy - S.ay); };
    const tienda = (dx, dy, c) => { sprC("tienda", dx, dy, { "#f2ead2": "dia2", "#3b2a5a": "noche2", "#2a3f6a": "noche" }[c] || "dia"); luz(dx, dy - 5, 11, c === "#3b2a5a" || c === "#2a3f6a" ? "#b06bff" : "#ffb23f"); };
    // una casa del pueblo: de madera (1 planta) o de piedra (2 plantas), con tejado, puerta, ventana encendida y chimenea
    // la casa de un vecino: cada una distinta (material, tejas, contraventanas, chimenea), y siempre la misma en el mismo sitio
    const casita = (dx, dy, piedra, noche, w = 24, tipo = null) => {
      const q = (k) => hash3(Math.round(x + dx), Math.round(y + dy), 190 + k, 1), a = dx - (w >> 1), H = 14, HT = w > 20 ? 12 : 9;
      const mats = tipo || (noche ? [["#6a6496", "piedra"], ["#7a6a9a", "encalado"], ["#5a5a8e", "ladrillo"], ["#6f5f86", "madera"]] : piedra ? [["#d8cdb8", "piedra"], ["#f0dfc0", "encalado"], ["#c07a5a", "ladrillo"], ["#e8d2b0", "encalado"]] : [["#b98a56", "madera"], ["#a87848", "madera"], ["#c89a66", "madera"]]);
      const [col, mat] = mats[(q(1) * mats.length) | 0], tejas = noche ? ["#4a3a86", "#5a3f96", "#2f5a86", "#6a3a7a"] : ["#c0523a", "#b8683a", "#4a7f96", "#8a4a5a", "#5f8a56"], tej = tejas[(q(2) * tejas.length) | 0], ven = noche ? "#ffcf7a" : "#ffe09a", con = noche ? ["#3a7a9a", "#8a4a9a", null] : ["#3f7a5a", "#3a6a9a", "#a8443a", null], cv = con[(q(3) * con.length) | 0];
      M.suelo(a, dy + 2, w + 1, 7); const chx = dx + 4; M.chimenea(chx, dy - H - HT + 5, 4, 8, noche ? "#6a5a86" : "#a86a54");
      M.pared(a, dy + 2, w, H + 2, col, mat, mat === "piedra" ? {} : { zocalo: 3, zcol: noche ? "#5a5478" : "#a89c90" }); if (mat === "encalado" && q(5) < 0.6) M.vigas(a, dy - 1, w, H - 1, 8, noche ? "#3a2f56" : "#6a4630");
      M.tejado(a, dy - H, w, HT, tej, { vuelo: 2, cae: 0.4 });
      const izq = q(6) < 0.5 ? -1 : 1, lado = w > 20 ? 6 : 4; M.puerta(dx - izq * lado + (izq > 0 ? 0 : 1), dy + 2, 5, 9, ["#7a4a2a", "#3f6a5a", "#8a3a3a", "#4a5a8a"][(q(7) * 4) | 0], { arco: q(8) < 0.5 }); M.ventana(dx + izq * lado - (izq > 0 ? 1 : 3), dy - 3, 5, 5, ven, { contra: w > 20 ? cv : null, flores: w > 20 && q(9) < 0.6 });
    };
    // (23-12) Casas de la era industrial: cinco modelos (obrera, taller, con huerto, alta con ropa tendida y con toldo), cada uno con
    // sus ladrillos y su tejado. El modelo sale de la columna y la fila de la parcela, no de su lado: a un lado y otro de la avenida
    // toca la misma casa, puesta en espejo (la puerta mira siempre a la avenida). Todo cabe en la parcela de siempre.
    const casaIndustrial = (dx, dy) => { const K = claveCasa(x + dx, y + dy), s = K.s, v = K.v5; if (v === 1) return false; // el taller de dientes de sierra, el de antes
      const noche = nocturnidad(Math.floor(envolver(x + dx, PW) / T)) > 0.7, nt = (c) => (noche ? "#" + mezclaA(hex(c), [58, 62, 120], 0.38).map((u) => Math.round(u).toString(16).padStart(2, "0")).join("") : c);
      const X = (o, w) => dx + (s > 0 ? 1 + o : 1 - o - w), q2 = K.q >> 3, col = nt(["#a85f48", "#b8704e", "#94584a", "#8f6a5a", "#a8664a"][q2 % 5]), tej = nt(["#5a6478", "#6a4a44", "#4a5f5a", "#54506a"][(q2 >> 3) % 4]), zc = nt("#8a8294"), ven = noche ? "#ffcf7a" : "#ffe09a", pta = ["#5a3a28", "#3f5a52", "#6a3038", "#3a4a6a"][(q2 >> 5) % 4];
      if (v === 0) { // casa obrera: ladrillo, pizarra, chimenea y flores en la ventana
        M.suelo(X(-10, 20), dy + 2, 21, 6); M.chimenea(X(3, 4), dy - 19, 4, 9, nt("#8a4a3c")); M.pared(X(-10, 20), dy + 2, 20, 15, col, "ladrillo", { zocalo: 2, zcol: zc }); M.tejado(X(-10, 20), dy - 13, 20, 9, tej, { vuelo: 2, cae: 0.45 });
        M.puerta(dx + 1 - 5 * s, dy + 2, 5, 9, pta, { arco: false }); M.ventana(X(2, 5), dy - 3, 5, 5, ven, { flores: (q2 & 1) === 0 }); r(X(-7, 4), dy - 10, 4, 1, "#120c20"); r(X(-7, 4), dy - 11, 4, 1, nt("#d8ccb4")); // dintel
        return true; }
      if (v === 2) { // casa encalada con su huerto vallado al lado
        const c2 = nt(["#e8d8b8", "#d8c8a8", "#c8b89a"][q2 % 3]);
        M.suelo(X(-10, 14), dy + 2, 15, 6); M.chimenea(X(-8, 3), dy - 19, 3, 8, nt("#8a4a3c")); M.pared(X(-10, 14), dy + 2, 14, 15, c2, "encalado", { zocalo: 3, zcol: nt("#a85f48") }); M.vigas(X(-10, 14), dy - 1, 14, 12, 6, nt("#6a4630")); M.tejado(X(-10, 14), dy - 13, 14, 9, tej, { vuelo: 2, cae: 0.45 });
        M.puerta(dx + 1 - 7 * s, dy + 2, 4, 8, pta, { arco: false }); M.ventana(X(-3, 4), dy - 3, 4, 5, ven);
        r(X(5, 8), dy - 9, 8, 11, "#120c20"); r(X(5, 7), dy - 8, 7, 9, nt("#6a4a30")); for (let j = 0; j < 3; j++) { r(X(5, 7), dy - 6 + j * 3, 7, 1, nt("#553a24")); for (let i = 0; i < 3; i++) { const o = 5 + i * 2 + (j & 1); r(X(o, 2), dy - 8 + j * 3, 2, 2, nt(j === 1 ? "#4f9a4a" : "#6ab04a")); r(X(o, 1), dy - 8 + j * 3, 1, 1, j === 0 ? "#ff5a4a" : j === 1 ? nt("#a8e07a") : "#ffd23f"); } } // surcos: tomates, coles y calabazas
        for (let i = 0; i < 8; i += 2) { r(X(5 + i, 1), dy - 1, 1, 3, nt("#e8dcc0")); } r(X(5, 8), dy, 8, 1, nt("#c8b898")); r(X(12, 1), dy - 10, 1, 12, nt("#e8dcc0")); // valla
        return true; }
      if (v === 3) { // casa alta de dos plantas, con depósito en la azotea y la colada al sol
        M.suelo(X(-10, 16), dy + 2, 17, 7); M.pared(X(-10, 16), dy + 2, 16, 24, col, "ladrillo", { zocalo: 2, zcol: zc, alero: 2 }); r(X(-11, 18), dy - 23, 18, 2, "#120c20"); r(X(-11, 18), dy - 24, 18, 2, nt("#c8beb0")); r(X(-11, 18), dy - 24, 18, 1, nt("#e8e0d0"));
        M.barril(X(-8, 5), dy - 24, 5, 6); r(X(1, 1), dy - 29, 1, 5, nt("#7a7f8e")); r(X(0, 3), dy - 30, 3, 1, nt("#9aa0b0")); // depósito y veleta
        M.puerta(dx + 1 - 6 * s, dy + 2, 5, 9, pta, { arco: false }); M.ventana(X(-1, 4), dy - 3, 4, 5, ven); M.ventana(X(-8, 4), dy - 13, 4, 5, ven); M.ventana(X(-1, 4), dy - 13, 4, 5, (q2 & 2) ? "#2a2a4a" : ven, { enc: !(q2 & 2) });
        r(X(11, 1), dy - 16, 1, 18, "#120c20"); r(X(12, 1), dy - 16, 1, 18, nt("#8a6a4a")); r(X(6, 6), dy - 15, 6, 1, nt("#e8e8f0")); // poste y cuerda
        [["#e8c040", 3], ["#7a5ab0", 4], ["#5fae8a", 3]].forEach(([c, h], i) => { r(X(6 + i * 2, 2), dy - 14, 2, h, nt(c)); r(X(6 + i * 2, 1), dy - 14, 1, h, nt(c === "#f2f2ff" ? "#ffffff" : c)); });
        return true; }
      // v === 4: casa con toldo de rayas, barril y farol en la esquina
      const c1 = ["#c8483a", "#3f7a9a", "#5a9a4a", "#c8963a"][(q2 >> 2) % 4];
      M.suelo(X(-10, 18), dy + 2, 19, 6); M.chimenea(X(-7, 3), dy - 18, 3, 7, nt("#8a4a3c")); M.pared(X(-10, 18), dy + 2, 18, 14, col, "ladrillo", { zocalo: 2, zcol: zc }); M.tejado(X(-10, 18), dy - 12, 18, 8, tej, { vuelo: 2, cae: 0.5 });
      M.puerta(dx + 1 - 6 * s, dy + 2, 5, 9, pta, { arco: true }); M.ventana(X(0, 6), dy - 2, 6, 5, ven); M.toldo(X(-1, 8), dy - 8, 8, 3, nt(c1), nt("#fff6e6"));
      M.barril(X(9, 4), dy + 2, 4, 6); M.farol(X(9, 3), dy - 7, "#ffcf6a"); return true; };
    // (23-12) Más modelos para lo que viene. Neón: además de la torre, una escalonada con holograma y un bloque bajo con jardín bajo cúpula.
    // Imperio espacial: además de la aguja, un hábitat de cristal con su árbol dentro y unas torres gemelas unidas por un puente.
    // Como en la era industrial: el modelo sale de la parcela (claveCasa) y va en espejo a cada lado de la avenida.
    const cupula = (cx, by, R, c1, c2, c3) => { for (let k = 0; k <= R; k++) { const w = Math.round(Math.sqrt(R * R - k * k)); r(cx - w - 1, by - k - 1, w * 2 + 2, 1, "#120c20"); } for (let k = 0; k < R; k++) { const w = Math.round(Math.sqrt(R * R - k * k)); r(cx - w, by - k - 1, w * 2, 1, k > R * 0.55 ? c1 : c2); r(cx - w, by - k - 1, Math.max(1, w >> 1), 1, c1); r(cx + w - Math.max(1, w >> 2), by - k - 1, Math.max(1, w >> 2), 1, c3); } r(cx - (R >> 1), by - R + 2, 2, 1, "#ffffff"); r(cx - (R >> 1) - 1, by - R + 3, 1, 2, "#ffffff"); };
    const casaNeon = (dx, dy, neon, n2) => { const K = claveCasa(x + dx, y + dy), s = K.s, v = K.v3; if (v === 0) return false; const X = (o, w) => dx + (s > 0 ? 1 + o : 1 - o - w), osc = ["#26325a", "#2e2a58", "#1f3a52"][K.q % 3];
      const vent = (o, by, cols, filas, k) => { for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) { const u = hash3(K.q + i + k * 9, j, 60, 1); r(X(o + i * 3, 2), by + j * 4, 2, 2, u < 0.22 ? "#141a38" : u < 0.62 ? neon : u < 0.84 ? "#fff3c0" : n2); } };
      if (v === 1) { // torre escalonada con holograma
        sombra(dx - 9, dy, 20, 9); r(dx - 10, dy, 22, 2, "#1a1838"); caja(X(-10, 18), dy, 18, 12, 4, osc, "#4a5a90"); caja(X(-8, 13), dy - 12, 13, 9, 3, osc, "#4a5a90"); caja(X(-6, 8), dy - 21, 8, 7, 2, osc, "#4a5a90");
        vent(-8, dy - 10, 5, 2, 1); vent(-6, dy - 19, 3, 2, 2); vent(-4, dy - 26, 2, 1, 3); r(X(-10, 18), dy - 12, 18, 1, neon); r(X(-8, 13), dy - 21, 13, 1, n2); r(X(-6, 8), dy - 28, 8, 1, "#ffffff"); r(X(-10, 1), dy - 12, 1, 12, neon); r(X(7, 1), dy - 12, 1, 12, neon);
        r(X(-3, 4), dy - 5, 4, 5, "#0c0a20"); r(X(-3, 4), dy - 6, 4, 1, n2); r(X(-3, 1), dy - 34, 1, 6, "#8a94b8"); r(X(-3, 1), dy - 35, 1, 1, "#ff4a5a");
        r(X(8, 5), dy - 24, 5, 1, n2); r(X(8, 5), dy - 19, 5, 1, n2); r(X(8, 1), dy - 24, 1, 6, n2); r(X(12, 1), dy - 24, 1, 6, n2); r(X(10, 1), dy - 22, 1, 2, "#ffffff"); // holograma que flota
        luz(dx, dy - 14, 26, neon); luz(X(10, 1), dy - 21, 11, n2); luz(dx, dy, 14, neon); return true; }
      // bloque bajo con jardín bajo cúpula y cartel
      sombra(dx - 9, dy, 22, 9); r(dx - 11, dy, 24, 2, "#1a1838"); caja(X(-11, 20), dy, 20, 13, 5, osc, "#4a5a90"); vent(-9, dy - 11, 6, 2, 4); r(X(-11, 20), dy - 13, 20, 1, "#ffffff"); r(X(-11, 20), dy - 4, 20, 1, neon); r(X(-11, 1), dy - 13, 1, 13, neon); r(X(8, 1), dy - 13, 1, 13, neon);
      r(X(-2, 4), dy - 4, 4, 4, "#0c0a20"); r(X(-2, 4), dy - 5, 4, 1, n2); cupula(X(-6, 0) + 5 * s, dy - 16, 6, "#aef8ff", "#3f9ab8", "#1f5a7a"); r(X(-4, 5), dy - 18, 5, 2, "#3fae5a"); r(X(-3, 2), dy - 20, 2, 2, "#5fd86a"); r(X(-2, 1), dy - 21, 1, 1, "#ff8ac8");
      r(X(4, 4), dy - 27, 4, 10, "#0c0a20"); for (let k = 0; k < 3; k++) r(X(5, 2), dy - 26 + k * 3, 2, 2, k === 1 ? "#fff3c0" : n2); r(X(5, 1), dy - 17, 1, 2, "#8a94b8");
      luz(dx, dy - 7, 24, neon); luz(X(5, 2), dy - 22, 12, n2); luz(X(-6, 0) + 5 * s, dy - 19, 12, "#5af0ff"); return true; };
    const casaEspacial = (dx, dy, neon) => { const K = claveCasa(x + dx, y + dy), s = K.s, v = K.v3; if (v === 0) return false; const X = (o, w) => dx + (s > 0 ? 1 + o : 1 - o - w);
      const anillo = (cx, cy, R) => { for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283, yy = Math.round(Math.sin(a) * R / 3); if (yy < 0 && Math.abs(Math.cos(a)) < 0.4) continue; r(Math.round(cx + Math.cos(a) * R), cy + yy, 1, 1, neon); } };
      if (v === 1) { // hábitat: cúpula de cristal sobre un zócalo blanco, con su árbol dentro
        sombra(dx - 10, dy, 22, 8); r(dx - 11, dy, 24, 2, "#8a94b8"); r(dx - 11, dy, 24, 1, "#ffffff"); caja(dx - 9, dy, 20, 7, 4, "#d5deef", "#ffffff"); r(dx - 9, dy - 7, 20, 1, "#ffd23f"); r(dx - 1, dy - 4, 3, 4, "#0f2a4a"); r(dx - 7, dy - 5, 4, 2, "#3fd8f0"); r(dx + 5, dy - 5, 4, 2, "#3fd8f0");
        cupula(dx + 3, dy - 8, 10, "#c8fbff", "#5fd0e8", "#2f8ab0"); r(dx + 2, dy - 13, 2, 5, "#6a4a32"); r(dx - 1, dy - 17, 8, 4, "#3fae5a"); r(dx, dy - 19, 6, 2, "#5fd86a"); r(dx + 1, dy - 18, 2, 1, "#a8f08a"); r(dx - 3, dy - 10, 3, 2, "#5fd86a"); r(dx + 6, dy - 10, 3, 2, "#3fae5a");
        r(dx + 3, dy - 27, 1, 8, "#ffffff"); r(dx + 3, dy - 28, 1, 1, neon); anillo(dx + 3, dy - 24, 6); luz(dx + 3, dy - 14, 20, "#5af0ff"); luz(dx + 3, dy - 24, 10, neon); return true; }
      // torres gemelas con puente de cristal
      sombra(dx - 10, dy, 22, 9); r(dx - 11, dy, 24, 2, "#8a94b8"); r(dx - 11, dy, 24, 1, "#ffffff"); caja(X(-10, 7), dy, 7, 19, 3, "#d5deef", "#ffffff"); caja(X(1, 7), dy, 7, 25, 3, "#c3cfe6", "#ffffff");
      for (const [o, h] of [[-10, 19], [1, 25]]) { r(X(o, 7), dy - h, 7, 1, "#ffd23f"); for (let j = 3; j < h - 3; j += 5) { r(X(o + 1, 5), dy - j - 3, 5, 3, "#0f4a6a"); r(X(o + 1, 5), dy - j - 3, 5, 1, "#aef8ff"); r(X(o + 1, 5), dy - j - 2, 5, 1, "#3fd8f0"); } }
      r(X(-3, 4), dy - 12, 4, 3, "#120c20"); r(X(-3, 4), dy - 12, 4, 1, "#aef8ff"); r(X(-3, 4), dy - 11, 4, 1, "#3fd8f0"); r(X(-7, 1), dy - 27, 1, 6, "#ffffff"); r(X(4, 1), dy - 36, 1, 9, "#ffffff"); r(X(4, 1), dy - 37, 1, 1, neon); anillo(X(4, 1), dy - 30, 7);
      luz(X(4, 1), dy - 30, 16, neon); luz(dx, dy - 10, 18, "#5af0ff"); return true; };
    // la casa de un vecino en cada era; todas ocupan la misma parcela
    const casaEra = (dx, dy) => { const E = NIVEL_PUEBLO, q = E >= 4 ? claveCasa(x + dx, y + dy).q : Math.abs(((x + dx) * 7 + (y + dy) * 13) | 0), neon = NEONES[q % 5], n2 = NEONES[(q + 2) % 5];
      if (E === 2) return casita(dx, dy, true, nocturnidad(Math.floor(envolver(x + dx, PW) / T)) > 0.7, dx || dy ? 18 : 24);
      if (E === 3 && casaIndustrial(dx, dy)) return;
      if (E === 3) { // industria: ladrillo, ventanal, tejado de chapa en sierra, tubería y chimenea
        const h2 = Math.floor(hash3(x + dx, y + dy, 61, 1) * 6), c = ["#a85f48", "#8f6a5a", "#7a7284"][h2 % 3], t = tonos(c), H = 13 + (h2 % 2) * 4; sombra(dx - 9, dy, 20, 6); caja(dx - 8, dy, 16, H, 4, c, "#5a6478");
        for (let j = 2; j < H; j += 3) for (let i = (j % 2) * 2; i < 15; i += 5) r(dx - 7 + i, dy - j, 3, 1, t[1]);
        for (let k = 0; k < 3; k++) { r(dx - 8 + k * 6, dy - H - 5, 5, 1, "#1b1530"); r(dx - 8 + k * 6, dy - H - 4, 5, 3, "#8a94a8"); r(dx - 8 + k * 6, dy - H - 4, 1, 3, "#c8d0e0"); r(dx - 4 + k * 6, dy - H - 4, 1, 3, "#4a5266"); }
        r(dx - 7, dy - H + 2, 9, 5, "#1b1530"); for (let i = 0; i < 4; i++) r(dx - 6 + i * 2, dy - H + 3, 1, 3, i % 2 ? "#ffb84a" : "#ffe08a"); luz(dx - 2, dy - H + 4, 13, "#ffb23f");
        r(dx + 2, dy - 6, 5, 6, "#1b1530"); r(dx + 3, dy - 5, 3, 5, "#4a5266"); r(dx + 5, dy - 3, 1, 1, "#ffd23f"); cilindro(g, x + dx + 9, y + dy - H - 9, 3, H + 8, "#7a7f8e"); r(dx + 9, dy - H - 9, 3, 1, "#c42a3f"); r(dx - 10, dy - 9, 2, 9, "#6a4a3a"); r(dx - 10, dy - 9, 1, 9, "#b07a50"); return; }
      if (E === 4 && casaNeon(dx, dy, neon, n2)) return;
      if (E >= 5 && casaEspacial(dx, dy, neon)) return;
      if (E === 4) { // neón: torre de cristal oscuro con las aristas encendidas, ventanas de colores y cartel
        const H = 21 + (q % 3) * 4, W2 = 16; sombra(dx - 9, dy, 20, 9); r(dx - 10, dy, 21, 2, "#1a1838"); caja(dx - 8, dy, W2, H, 5, ["#26325a", "#2e2a58", "#1f3a52"][q % 3], "#4a5a90");
        for (let j = 0; j * 4 < H - 6; j++) for (let i = 0; i < 4; i++) { const v = hash3(q + i, j, 60, 1); r(dx - 6 + i * 3, dy - H + 3 + j * 4, 2, 2, v < 0.22 ? "#141a38" : v < 0.62 ? neon : v < 0.84 ? "#fff3c0" : n2); }
        r(dx - 8, dy - H, 1, H, neon); r(dx + 7, dy - H, 1, H, neon); r(dx - 8, dy - H, W2, 1, "#ffffff"); r(dx - 2, dy - 5, 4, 5, "#0c0a20"); r(dx - 2, dy - 6, 4, 1, n2);
        r(dx + 9, dy - H + 3, 4, 12, "#0c0a20"); for (let k = 0; k < 3; k++) r(dx + 10, dy - H + 4 + k * 4, 2, 2, n2); r(dx - 4, dy - H - 10, 1, 6, "#8a94b8"); r(dx - 4, dy - H - 11, 1, 1, "#ff4a5a");
        luz(dx, dy - H / 2, 26, neon); luz(dx + 11, dy - H + 8, 12, n2); luz(dx, dy, 14, neon); return; }
      // imperio espacial: aguja blanca por tramos, bandas doradas, cristal cian y un anillo que flota
      const H = 3; sombra(dx - 10, dy, 22, 9); r(dx - 11, dy, 23, 2, "#8a94b8"); r(dx - 11, dy, 23, 1, "#ffffff"); caja(dx - 8, dy, 16, 11, 4, "#d5deef", "#ffffff"); caja(dx - 6, dy - 11, 12, 9, 3, "#c3cfe6", "#ffffff"); caja(dx - 3, dy - 20, 7, 7, 2, "#d5deef", "#ffffff");
      r(dx - 8, dy - 11, 16, 1, "#ffd23f"); r(dx - 6, dy - 20, 12, 1, "#ffd23f"); for (const [a, b, w2] of [[-6, -8, 12], [-4, -17, 8], [-1, -25, 3]]) { r(dx + a, dy + b, w2, 3, "#0f4a6a"); r(dx + a, dy + b, w2, 1, "#aef8ff"); r(dx + a, dy + b + 1, w2, 1, "#3fd8f0"); }
      r(dx - 1, dy - 4, 3, 4, "#0f2a4a"); r(dx, dy - 37, 1, 9, "#ffffff"); r(dx, dy - 38, 1, 1, neon);
      for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283, yy = Math.round(Math.sin(a) * 3); if (yy < 0 && Math.abs(Math.cos(a)) < 0.4) continue; r(Math.round(dx + Math.cos(a) * 9), dy - 29 + yy, 1, 1, neon); }
      luz(dx, dy - 29, 18, neon); luz(dx, dy - 7, 16, "#5af0ff"); };
    const empedrado = (rx, ry, c1, c2) => { for (let k = 0; k < 260; k++) { const a = hash3(k, 1, 140, 1) * 6.283, d = Math.sqrt(hash3(k, 2, 140, 1)); r(Math.round(Math.cos(a) * d * rx), Math.round(Math.sin(a) * d * ry) + 8, 3, 2, k % 3 ? c1 : c2); } };
    const pueblo = (sitios, noche, tiendaDe) => { const N = NIVEL_PUEBLO;
      if (N === 2) empedrado(58, 34, noche ? "rgba(120,110,170,.5)" : "rgba(190,170,140,.6)", noche ? "rgba(70,60,110,.5)" : "rgba(150,130,100,.6)");
      [...sitios.entries()].sort((a, b) => a[1][1] - b[1][1]).forEach(([i, [a, b]]) => { if (N >= 3) casaEra(a, b); else if (N >= 2 || (N === 1 && i % 2 === 0)) casita(a, b, N >= 3 || (N === 2 && i % 2 === 0), noche); else tiendaDe(a, b, i); });
    };
    const hoguera = (dx, dy, c) => { sprC("hoguera", dx, dy + 2); luz(dx, dy - 6, 24, c); };
    const farol = (dx, dy) => { cilindro(g, x + dx, y + dy - 8, 1, 8, "#6a6a7a", false); r(dx - 2, dy - 12, 5, 4, "#2a2238"); r(dx - 1, dy - 11, 3, 2, "#ffd76b"); r(dx - 1, dy - 11, 1, 1, "#fff6d0"); luz(dx, dy - 10, 12, "#ffcf5a"); };
    // la industria se tiñe de su zona (arena en el Sol, frío en la Luna, violeta en el Cristal) para no parecer pegada encima
    const ZT = { dia: [214, 170, 110], noche: [86, 104, 150], cristal: [168, 118, 228], palacio: [150, 120, 170] }[L.o?.lugar];
    const Z = (c) => (ZT ? "#" + mezclaA(hex(c), ZT, 0.22).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("") : c);
    // patio de trabajo: tierra pisada y gastada alrededor (con rodadas), y cajas, barriles y una valla en el borde
    const patio = (w, h, ox = 0) => {
      for (let j = -h; j <= h; j++) for (let i = -w; i <= w; i++) { const e = (i * i) / (w * w) + (j * j) / (h * h); if (e > 1) continue; const q = hash3(x + i, y + j, 95, 1);
        if (q < 0.62 - e * 0.4) { g.fillStyle = q < 0.1 ? "rgba(36,24,16,.32)" : q < 0.3 ? "rgba(66,48,32,.22)" : "rgba(120,96,70,.14)"; g.fillRect(x + ox + i, y + 6 + j, 1, 1); } }
      for (let i = -w + 6; i < w - 6; i++) if (hash3(x + i, y, 96, 1) < 0.75) { g.fillStyle = "rgba(36,24,16,.3)"; g.fillRect(x + ox + i, y + 12, 1, 1); g.fillRect(x + ox + i, y + 15, 1, 1); }
      const bx = ox - w + 4, by = 14; // cajas, barriles y valla en la esquina de delante a la izquierda
      caja(bx, by, 5, 4, 2, "#9a6a3a"); r(bx, by - 2, 5, 1, "#6a4020"); caja(bx + 6, by, 4, 3, 2, "#8a5a2b"); caja(bx + 2, by - 4, 4, 3, 2, "#a8743f");
      for (const k of [0, 1]) { cilindro(g, x + bx + 12 + k * 4, y + by - 5, 3, 5, k ? "#5a6478" : "#7a4a2a"); r(bx + 12 + k * 4, by - 3, 3, 1, "#2a2a36"); }
      for (let i = 0; i < 5; i++) { r(bx + 20 + i * 4, by - 4, 1, 5, "#6a4520"); r(bx + 20 + i * 4, by - 4, 1, 1, "#9a6a3a"); } r(bx + 20, by - 3, 17, 1, "#8a5a2b"); r(bx + 20, by - 1, 17, 1, "#7a4a22");
    };
    const cinta = () => { // cinta transportadora hasta el montón: bastidor con patas, banda y rodillos
      r(15, -5, 36, 4, "#2a2a36"); r(16, -5, 34, 1, "#6a6a7e"); r(16, -4, 34, 2, "#3e3e4e"); for (let i = 17; i < 50; i += 3) r(i, -4, 1, 2, "#55556a");
      for (let i = 18; i < 50; i += 9) { r(i, -1, 2, 4, "#2a2a36"); r(i, -1, 1, 4, "#4a4a5c"); }
    };
    const monton = (c, n) => { const t = tonos(c); for (let k = 0; k < 7; k++) { const w = 16 - k * 2; r(52 + k, 2 - k, w, 1, t[k < 2 ? 1 : k < 5 ? 2 : 3]); } for (let i = 0; i < n; i++) { const q = hash3(x + i, y, 81, 1), a = 53 + ((q * 13) | 0), b = 1 - ((q * 977) % 5 | 0); r(a, b, 1, 1, t[i % 2 ? 0 : 3]); } };
    switch (L.id) {
      case "mina": { // montículo de roca por capas con vetas de hierro, bocamina con marco de madera, raíles y vagoneta
        patio(46, 18);
        M.suelo(-34, 3, 52, 11); // monte de roca con cuerpo: capas irregulares, vetas que brillan, musgo y la bocamina entibada
        for (let k = 0; k < 40; k++) { const m = Math.round(26 * Math.pow(1 - k / 41, 0.55) + (hash3(k >> 2, 5, 195, 1) - 0.5) * 4); r(-9 - m - 1, 2 - k, m * 2 + 2, 1, "#120c20"); for (let i = -m; i < m; i++) { const u = (i + m) / (m * 2), e = Math.floor(k / 5 + hash3(i >> 3, 2, 196, 1) * 1.4), b = hash3((i + e * 3) >> 3, e, 197, 1); r(-9 + i, 2 - k, 1, 1, M.tn(k > 34 ? "#8a9a6a" : "#9a8672", (b - 0.5) * 0.36 + (u < 0.3 ? 0.2 : u > 0.72 ? -0.28 : 0) + (k % 5 === 4 ? 0.14 : k % 5 === 0 ? -0.24 : 0) + (hash3(i, k, 198, 1) < 0.06 ? 0.2 : 0))); } }
        for (let i = 0; i < 16; i++) { const a = -30 + ((hash3(i, 3, 82, 1) * 40) | 0), b = -4 - ((hash3(i, 4, 82, 1) * 24) | 0); if (Math.abs(a + 9) < 20 + b / 3 && !(Math.abs(a) < 12 && b > -18)) { r(a, b, 3, 1, i % 3 ? "#e08a4a" : "#d0e0f4"); r(a + 1, b - 1, 1, 1, "#ffffff"); } }
        r(-11, -18, 22, 21, "#120c20"); for (let k = 0; k < 17; k++) r(-8, -14 + k, 16, 1, k < 6 ? "#1a100c" : "#2c1c12"); r(-11, -17, 22, 4, "#8a5a2b"); r(-11, -17, 22, 1, "#d8a060"); for (const a of [-11, 8]) { r(a, -14, 3, 17, "#8a5a2b"); r(a, -14, 1, 17, "#d8a060"); } M.farol(-1, -8); for (let k = 0; k < 6; k++) { r(-7, 1 + k * 2, 14, 1, "#6a4528"); } r(-5, 0, 1, 13, "#b0b8cc"); r(4, 0, 1, 13, "#b0b8cc");
        r(10, -3, 14, 9, "#120c20"); r(11, -2, 12, 6, "#7a8298"); r(11, -2, 12, 1, "#c8d0e4"); for (let k = 0; k < 6; k++) r(11 + k * 2, -4 - (k % 2), 2, 2, k % 2 ? "#e08a4a" : "#a89078"); r(12, 4, 3, 3, "#3a3e4a"); r(19, 4, 3, 3, "#3a3e4a"); r(13, 5, 1, 1, "#c8d0e4"); r(20, 5, 1, 1, "#c8d0e4");
        cinta(); monton(INDUSTRIA.mina.col, 10); break;
      }
      case "cantera": { // pared de roca cortada en terrazas, bloques apilados y una grúa de madera
        patio(46, 18);
        M.suelo(-36, 3, 54, 11); // cantera en cuatro bancales, con grietas, escalera, bloques cortados y grúa de rueda
        [[-34, 2, 50, 10, "#b0a694"], [-30, -8, 43, 10, "#c0b6a4"], [-24, -18, 32, 10, "#cec4b2"], [-17, -28, 19, 8, "#dcd2c0"]].forEach(([a, b, w, hh, k]) => { r(a - 1, b - hh - 1, w + 2, hh + 2, "#120c20"); for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) { const o = i + (j > hh / 2 ? 5 : 0); r(a + i, b - 1 - j, 1, 1, M.tn(k, (hash3(Math.floor(o / 9), j > hh / 2 ? 1 : 0, 199 + hh, 1) - 0.5) * 0.18 + (o % 9 === 8 || j === hh >> 1 ? -0.26 : 0) + (j === hh - 1 ? 0.4 : j < 2 ? -0.2 : 0) + (i > w * 0.75 ? -0.14 : i < 3 ? 0.14 : 0) + (hash3(i, j, 200, 1) < 0.05 ? -0.14 : 0))); } });
        for (let k = 0; k < 10; k++) { r(-13, -k * 2, 5, 1, "#dca868"); } r(-14, -19, 1, 21, "#8a5a2b"); r(-8, -19, 1, 21, "#8a5a2b"); for (const [a, b] of [[-34, 13], [-23, 14], [-29, 6]]) { r(a - 1, b - 8, 11, 9, "#120c20"); r(a, b - 7, 9, 7, "#d8cebc"); r(a, b - 7, 9, 2, "#f6eede"); r(a + 7, b - 5, 2, 5, "#a89c88"); r(a + 3, b - 3, 2, 1, "#b8ac98"); }
        r(5, -46, 4, 49, "#120c20"); r(6, -45, 2, 47, "#a8743a"); r(6, -45, 1, 47, "#dca868"); r(4, -47, 19, 4, "#120c20"); r(5, -46, 17, 2, "#b8803f"); r(5, -46, 17, 1, "#e8bc78"); for (let k = 0; k < 9; k++) r(8 + k, -36 - k, 2, 1, "#8a5a2b"); r(18, -44, 1, 20, "#d8c8a0"); r(13, -25, 11, 9, "#120c20"); r(14, -24, 9, 7, "#e4dccc"); r(14, -24, 9, 2, "#ffffff"); r(18, -24, 1, 7, "#8a5a2b"); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; r(6 + Math.cos(a) * 5, -6 + Math.sin(a) * 5, 2, 2, "#8a5a2b"); } r(6, -6, 2, 2, "#ffd23f");
        cinta(); monton(INDUSTRIA.cantera.col, 8); break;
      }
      case "aserradero": { // nave de tablones con tejado a dos aguas, sierra redonda y troncos apilados
        patio(44, 17);
        M.suelo(-34, 2, 50, 10); M.pared(-22, 2, 36, 20, "#a8743f", "madera", { zocalo: 3, zcol: "#8a7a70" }); M.tejado(-22, -18, 36, 13, "#7a5a3a"); r(-13, -13, 20, 15, "#120c20"); r(-12, -12, 18, 14, "#2a1a10"); r(-14, -15, 22, 2, "#d8a060"); r(-12, -4, 18, 3, "#8a5a2b"); r(-12, -4, 18, 1, "#dca868"); for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (i * i + j * j < 28 && j < 2) r(-3 + i, -5 + j, 1, 1, i * i + j * j > 18 ? "#8a92a8" : i < 0 ? "#f0f4fc" : "#c0c8d8"); r(-4, -6, 2, 2, "#3a3e4a"); luz(-3, -8, 16, "#ffcf7a");
        for (let k = 0; k < 4; k++) for (let i = 0; i < 4 - k; i++) { const a = -42 + i * 6 + k * 3, b = 2 - k * 5; r(a - 1, b - 6, 7, 6, "#120c20"); r(a, b - 5, 5, 4, "#8a5a2b"); r(a + 1, b - 5, 3, 4, "#e0b070"); r(a + 2, b - 4, 1, 2, "#a87a40"); r(a, b - 5, 5, 1, "#f0c890"); }
        cinta(); monton(INDUSTRIA.aserradero.col, 6); break;
      }
      case "extractor": { // torre de perforación metálica sobre un nodo de cristal, con franjas de aviso y un tanque
        patio(40, 16);
        M.suelo(-24, 5, 46, 10); for (const [a, b, h2] of [[-22, 5, 15], [-17, 8, 10], [19, 7, 12], [-9, 9, 8]]) { prisma(g, x + a, y + b, 5, h2, "#c07aff"); luz(a, b - h2 / 2, 14, "#c07aff"); } // torre de perforación con celosía, plataforma, tanque y cristales
        M.pared(-16, 5, 32, 9, "#7a84a0", "chapa", { alero: 0 }); for (let i = -16; i < 16; i += 6) { r(i, -5, 3, 3, "#ffd23f"); r(i + 3, -5, 3, 3, "#1a1a24"); } r(-17, -6, 34, 1, "#120c20");
        for (let k = 0; k < 48; k++) { const m = Math.round(12 - k * 0.14); r(-m - 1, -6 - k, 4, 1, "#120c20"); r(m - 3, -6 - k, 4, 1, "#120c20"); r(-m, -6 - k, 2, 1, "#a8b2cc"); r(m - 2, -6 - k, 2, 1, "#6a7490"); const q = k % 12; if (q === 0) r(-m, -6 - k, m * 2, 1, "#8a94b0"); const d = Math.round((q / 12) * (m * 2 - 4)); r(-m + 2 + d, -6 - k, 1, 1, "#7a84a0"); r(m - 3 - d, -6 - k, 1, 1, "#5a6480"); }
        r(-1, -52, 3, 47, "#120c20"); r(0, -52, 1, 47, "#e8ecf6"); r(-9, -58, 18, 6, "#120c20"); r(-8, -57, 16, 4, "#8a94b0"); r(-8, -57, 16, 1, "#dce4f4"); r(-1, -62, 3, 4, "#ff4a5a"); r(0, -62, 1, 1, "#ffffff"); luz(0, -60, 18, "#ff4a5a");
        M.torreon(24, 4, 13, 24, "#8a94b0", "chapa"); r(17, -23, 14, 4, "#120c20"); r(18, -22, 12, 2, "#dce4f4"); r(21, -15, 5, 13, "#120c20"); r(22, -14, 3, 11, "#c07aff"); r(22, -14, 1, 11, "#f0dcff"); luz(23, -9, 16, "#c07aff");
        cinta(); monton(INDUSTRIA.extractor.col, 12); break;
      }
      case "cuartel": pintaCuartel(g, x, y, M, luz); break;
      case "cueva": pintaCueva(g, x, y, M, luz); break;
      case "campo_super": pintaCampoSuper(g, x, y, M, luz); break;
      case "doma": pintaDoma(g, x, y, M, luz); break;
      case "aliens": { // la base alien de las Tierras Lejanas: crece un poco cada día
        const F = ALIEN_FASE, and = (dx, dy, w, h) => { for (let i = 0; i <= w; i += 5) r(dx + i, dy - h, 1, h, "#b8ac8a"); r(dx, dy - h, w + 1, 1, "#efe6c8"); r(dx, dy - (h >> 1), w + 1, 1, "#9a8e6c"); }; // andamio de huesos
        const pon = (k, dx, dy, m = 0) => { const S = spriteColmena(k); g.fillStyle = "rgba(6,4,14,.36)"; for (let i = 0; i < 4; i++) g.fillRect(x + dx - (S.cv.width >> 1) + 3 + i, y + dy - 1 + i, S.cv.width - 2 - i * 2, 1); g.drawImage(S.cv, x + dx - S.ax, y + dy - S.ay); if (m) luz(...m); };
        for (let k = 0; k < 260; k++) { const a = hash3(k, 1, 120, 1) * 6.283, d = 20 + hash3(k, 2, 120, 1) * 92; r(Math.cos(a) * d, Math.sin(a) * d * 0.6 + 6, 3, 1, k % 4 ? "rgba(26,14,30,.34)" : "rgba(130,30,50,.3)"); } // suelo pisoteado
        if (alienNuevo()) biomasaAlien(g, x, y, F, luz);
        // 1: la nave viva que se estrelló, con su surco
        for (let i = 0; i < 60; i++) r(-104 + i, 12 + (i >> 3), 3, 4, "rgba(20,10,24,.42)");
        pon("nave", -42, 20, [-46, 4, 26, "#5aff6a"]); pon("vaina", 22, 27, [22, 20, 10, "#d0f08a"]); pon("vaina", 40, 19, [40, 12, 10, "#d0f08a"]);
        // cada pieza se levanta a lo largo del día (ALIEN_OBRA, 0–1): crece de abajo arriba dentro de su andamio, no de golpe a medianoche
        const PZ = {
          2: [-62, -16, () => pon("colmena", 12, -18, [12, -24, 24, "#ff8a2a"])],
          3: [-62, 3, () => pon("aguja", 64, 0, [64, -50, 18, "#ff2a3a"])],
          4: [-68, -30, () => pon("ojo", -36, -32, [-36, -46, 20, "#ff8a2a"])],
          5: [10, 41, () => pon("corazon", 74, 38, [74, 26, 24, "#ff3a5a"])],
          6: [-72, -18, () => pon("cristales", -78, -20, [-78, -42, 26, "#ff3a4a"])],
          7: [24, 70, () => { for (const [a, b] of [[-90, 40], [86, -10], [-18, 66]]) pon("antorcha", a, b, [a, b - 14, 16, "#5aff6a"]); }],
          8: [28, 64, () => pon("circulo", 2, 58, [2, 48, 26, "#ff3a4a"])],
        };
        for (let k = 2; k <= 8 && k <= F; k++) PZ[k][2]();
        if (PZ[F + 1]) { const [b0, b1, pinta] = PZ[F + 1], h = Math.round((b1 - b0) * ALIEN_OBRA);
          ({ 2: () => and(-14, -18, 52, 42), 3: () => and(54, 0, 20, 52), 4: () => and(-52, -32, 32, 34), 5: () => and(60, 38, 28, 26), 6: () => and(-92, -20, 28, 44), 8: () => and(-26, 60, 56, 10) })[F + 1]?.();
          if (h > 0) { g.save(); g.beginPath(); g.rect(x - 130, y + b1 - h, 260, h + 3); g.clip(); pinta(); g.restore(); } }
        break;
      }
      // ── fábricas: entrada por la izquierda (llega la cinta), salida por su cinta de la derecha al montón ──
      case "fundicion": { // nave de ladrillo con chimenea a bandas, boca del horno al rojo, crisol y moldes
        patio(44, 18);
        M.suelo(-32, 2, 48, 11); M.chimenea(6, 2, 8, 54, "#7a5a58"); for (let k = 0; k < 3; k++) r(6, -48 + k * 9, 8, 3, k % 2 ? "#efe6dc" : "#d8483a"); M.pared(-30, 2, 38, 24, "#a8543f", "ladrillo", { zocalo: 4, zcol: "#6a6070" }); M.tejado(-30, -22, 38, 11, "#5a5668"); for (const a of [-27, 0]) M.ventana(a, -11, 6, 7, "#ffa04a", { marco: "#3a3040", arco: true });
        r(-17, -14, 15, 16, "#120c20"); r(-18, -16, 17, 2, "#8a8a9a"); r(-16, -12, 13, 14, "#5a1c0c"); r(-14, -9, 9, 11, "#e8501a"); r(-13, -7, 7, 9, "#ff9a2a"); r(-11, -5, 4, 6, "#ffe07a"); r(-10, -3, 2, 3, "#fffbe0"); r(-16, 1, 26, 2, "#ff8a2a"); r(-16, 1, 26, 1, "#ffd76b"); luz(-9, -4, 36, "#ff7a2a");
        r(-42, -9, 11, 13, "#120c20"); r(-41, -7, 9, 10, "#5a5e70"); r(-41, -7, 2, 10, "#9aa0b4"); r(-40, -8, 7, 2, "#ff9a2a"); r(-39, -8, 3, 1, "#fff0a0"); luz(-37, -8, 14, "#ff8a2a"); for (let i = 0; i < 4; i++) { r(-22 + i * 9, 6, 8, 5, "#120c20"); r(-21 + i * 9, 7, 6, 3, i % 2 ? "#ffb23f" : "#a8b0c4"); r(-21 + i * 9, 7, 6, 1, i % 2 ? "#fff0a0" : "#e8ecf6"); } // lingotes
        cinta(); monton(INDUSTRIA.fundicion.col, 8); break;
      }
      case "ladrilleria": { // dos hornos de cúpula, con bocas que brillan, y palés de ladrillos
        patio(44, 17);
        M.suelo(-36, 4, 54, 10); r(-36, -2, 51, 7, "#120c20"); r(-35, -1, 49, 5, "#7a6a64"); r(-35, -1, 49, 1, "#b8a89c");
        for (const dx of [-21, 3]) { for (let k = 0; k < 20; k++) { const m = Math.round(Math.sqrt(1 - (k / 20) ** 2) * 12); r(dx - m - 1, -1 - k, m * 2 + 2, 1, "#120c20"); for (let i = -m; i < m; i++) r(dx + i, -1 - k, 1, 1, M.tn("#c8603f", (i < -m * 0.4 ? 0.2 : i > m * 0.4 ? -0.26 : 0) + ((k % 3 === 2 || (i + 40 + (k % 6 > 2 ? 3 : 0)) % 6 === 5) ? -0.24 : 0) + (hash3(i >> 2, k >> 1, 193 + dx, 1) - 0.5) * 0.16)); } M.chimenea(dx - 3, -17, 6, 10, "#8a5040"); r(dx - 5, -10, 10, 10, "#120c20"); r(dx - 6, -11, 12, 1, "#e0a080"); r(dx - 4, -8, 8, 8, "#6a1c0c"); r(dx - 3, -5, 6, 5, "#ff7a2a"); r(dx - 2, -4, 4, 4, "#ffc84a"); r(dx - 1, -2, 2, 2, "#fff6c8"); luz(dx, -4, 24, "#ff7a2a"); }
        for (let k = 0; k < 4; k++) for (let i = 0; i < 5 - k; i++) { const a = -44 + i * 6 + k * 3, b = 13 - k * 4; r(a - 1, b - 5, 7, 5, "#120c20"); r(a, b - 4, 5, 3, M.tn("#d0603f", (hash3(i, k, 194, 1) - 0.5) * 0.3)); r(a, b - 4, 5, 1, "#f09070"); }
        cinta(); monton(INDUSTRIA.ladrilleria.col, 10); break;
      }
      case "carpinteria": { // taller de madera con porche, puertas abiertas, banco y sillas recién hechas
        patio(42, 17);
        M.suelo(-28, 2, 44, 10); M.chimenea(-20, -28, 5, 10); M.pared(-25, 2, 39, 21, "#b9854c", "madera", { zocalo: 3, zcol: "#a89c90" }); M.tejado(-25, -19, 39, 13, "#4a7a6a"); r(-12, -12, 17, 14, "#120c20"); r(-11, -11, 15, 13, "#2a1a10"); for (const [a, d] of [[-17, 1], [5, -1]]) { r(a - 1, -12, 7, 14, "#120c20"); r(a, -11, 5, 13, "#c89058"); r(a, -11, 1, 13, "#f0c890"); r(a + 2, -11, 1, 13, "#8a5a2b"); }
        r(-9, -3, 11, 2, "#dca868"); r(-8, -1, 1, 3, "#8a5a2b"); r(0, -1, 1, 3, "#8a5a2b"); r(-6, -5, 4, 2, "#8a92a8"); luz(-4, -7, 18, "#ffcf7a"); M.ventana(-23, -5, 4, 6, "#ffd98a"); M.letrero(-9, -14, 11, 5, "#f4e2b8"); r(-7, -18, 7, 1, "#8a5a2b"); r(-7, -17, 1, 2, "#8a5a2b"); r(-1, -17, 1, 2, "#8a5a2b");
        for (const dx of [-41, -34]) { r(dx - 1, -10, 3, 15, "#120c20"); r(dx, -9, 1, 13, "#c89058"); r(dx, -2, 6, 3, "#120c20"); r(dx, -1, 5, 1, "#e0b070"); r(dx + 4, 0, 1, 4, "#8a5a2b"); r(dx, -8, 1, 3, "#f0c890"); r(dx + 1, -7, 1, 5, "#a87040"); } // sillas
        cinta(); monton(INDUSTRIA.carpinteria.col, 8); break;
      }
      case "taller_cristal": { // cúpula de cristal violeta sobre base de metal, tubos que brillan y una lente en un pedestal
        patio(40, 16);
        M.suelo(-27, 4, 42, 10); M.pared(-26, 4, 40, 9, "#7a84a0", "chapa", { alero: 0 }); r(-26, -4, 40, 1, "#ffd23f"); for (let k = 0; k <= 22; k++) { const m = Math.round(Math.sqrt(1 - (k / 23) ** 2) * 18); r(-6 - m - 1, -5 - k, m * 2 + 2, 1, "#120c20"); for (let i = -m; i < m; i++) { const u = (i + m) / (m * 2), nerv = Math.abs(i) === Math.round(m * 0.45) || i === 0 || k % 8 === 7; r(-6 + i, -5 - k, 1, 1, nerv ? "#f0e4ff" : u < 0.24 ? "#e8d0ff" : u > 0.76 ? "#7a4ac0" : (i * 3 + k) % 11 === 0 ? "#d8b8ff" : "#a878f0"); } }
        for (const [a, h2] of [[-12, 9], [-6, 14], [0, 8]]) prisma(g, x + a, y - 5, 5, h2, "#e0b0ff"); luz(-6, -14, 40, "#c07aff"); for (const dx of [-32, 13]) { M.torreon(dx, 4, 7, 28, "#8a94b0", "chapa"); r(dx - 2, -20, 4, 14, "#120c20"); r(dx - 1, -19, 2, 12, "#c07aff"); r(dx - 1, -19, 1, 12, "#ffffff"); r(dx - 4, -26, 8, 3, "#ffd23f"); luz(dx, -13, 14, "#c07aff"); } r(-10, -3, 8, 7, "#120c20"); r(-9, -2, 6, 6, "#c8a0ff");
        cinta(); monton(INDUSTRIA.taller_cristal.col, 10); break;
      }
      case "ensambladora": { // la fábrica de robots: nave grande de metal con franjas de aviso, portón, brazo robot y helipuerto de drones
        patio(50, 20);
        M.suelo(-40, 4, 58, 13); M.pared(-38, 4, 53, 32, "#8a94ac", "chapa", { zocalo: 5, zcol: "#5a6078" }); r(-40, -34, 57, 7, "#120c20"); r(-39, -33, 55, 5, "#6a7490"); r(-39, -33, 55, 1, "#c8d2e8"); r(-39, -29, 55, 1, "#4a5270"); for (let i = -38; i < 15; i += 6) { r(i, 0, 3, 3, "#ffd23f"); r(i + 3, 0, 3, 3, "#1a1a24"); }
        r(-18, -21, 24, 24, "#120c20"); r(-17, -20, 22, 23, "#1e2636"); for (let k = 0; k < 5; k++) r(-17, -20 + k * 2, 22, 1, "#3a4664"); r(-19, -23, 26, 2, "#ffd23f"); r(-17, -4, 22, 2, "#4a5478"); r(-4, -15, 3, 8, "#c89020"); r(-4, -15, 1, 8, "#ffe07a"); luz(-6, -10, 24, "#6ac8ff"); // portón con el brazo dentro
        for (const a of [-34, -26]) M.ventana(a, -11, 6, 8, "#7ae0ff", { marco: "#3a4664" }); r(8, -20, 5, 16, "#120c20"); for (const [b, k] of [[-19, "#5fe87a"], [-14, "#ffd23f"], [-9, "#ff4a5a"]]) { r(9, b, 3, 3, k); r(9, b, 1, 1, "#ffffff"); luz(10, b + 1, 9, k); }
        r(-28, -37, 24, 4, "#120c20"); r(-27, -36, 22, 2, "#4a5270"); r(-27, -36, 22, 1, "#ffd23f"); r(-20, -40, 1, 3, "#5fe8ff"); r(-12, -40, 1, 3, "#5fe8ff"); luz(-16, -38, 14, "#5fe8ff"); M.chimenea(8, -33, 6, 9, "#6a7490"); r(-36, -47, 1, 13, "#c8d2e8"); r(-37, -48, 3, 2, "#ff4a5a"); luz(-36, -47, 10, "#ff4a5a");
        cinta(); monton(INDUSTRIA.ensambladora.col, 6); break;
      }
      case "palacio": {
        if (NIVEL_PUEBLO >= 5) { // el palacio flota: sombra abajo, islote de roca y metal con motores encendidos
          for (let j = -8; j <= 8; j++) { const w = Math.round(Math.sqrt(1 - (j / 9) ** 2) * 56); g.fillStyle = "rgba(10,6,24,.32)"; g.fillRect(x - w, y + 8 + j, w * 2, 1); }
          y -= 16; for (let k = 0; k < 12; k++) { const w = 54 - Math.round((k / 12) ** 1.6 * 34); r(-w, 6 + k, w * 2, 1, k < 2 ? "#ffd23f" : k < 4 ? "#c3cfe6" : k % 3 ? "#5a6694" : "#46507c"); r(-w, 6 + k, 3, 1, "#e8f0ff"); }
          for (const a of [-30, 0, 30]) { r(a - 4, 17, 8, 3, "#5af0ff"); r(a - 2, 20, 4, 5, "rgba(174,248,255,.7)"); luz(a, 20, 26, "#5af0ff"); } }
        if (TESORO > 0) { // 💰 el Tesoro Imperial: un cofre abierto y un montón de monedas que crece con los «me gusta»
          const bx = 70, by = 14, N = Math.sqrt(TESORO), W2 = 11, H2 = 9; // W2 = medio ancho del cofre, H2 = alto de la caja
          const M1 = "#9a5f2e", M2 = "#7d4822", M3 = "#5c3216", BORDE = "#1c0f0a", HI = "#8d93a3", HO = "#4b4f5e", ORO = ["#7a4a08", "#c98a14", "#ffc933", "#fff3a8"];
          const moneda = (a, b, q) => { r(a, b, 3, 2, ORO[1]); r(a, b, 2, 1, q ? ORO[3] : ORO[2]); r(a + 1, b + 1, 1, 1, ORO[2]); r(a, b + 2, 3, 1, ORO[0]); }; // de canto, con su grosor
          sombra(bx - W2, by, W2 * 2 + 2, 6); g.fillStyle = "rgba(10,6,24,.35)"; g.fillRect(x + bx - W2 - 2, y + by, W2 * 2 + 5, 2);
          // la tapa, abierta hacia atrás: canto curvo, forro granate y sus dos flejes
          for (let k = 0; k < 9; k++) { const m = k > 6 ? (k - 6) * 2 : 0, w = (W2 - m) * 2, yy = by - H2 - 2 - k; r(bx - W2 + m - 1, yy, w + 2, 1, BORDE); r(bx - W2 + m, yy, w, 1, k > 6 ? M1 : k === 0 ? M3 : M2); if (k > 0 && k < 7) { r(bx - W2 + 2, yy, w - 4, 1, k > 4 ? "#4a0f1c" : "#7a1a2c"); if (k === 5) r(bx - W2 + 3, yy, w - 6, 1, "#8f2438"); } }
          r(bx - W2 + 3, by - H2 - 11, W2 * 2 - 6, 1, BORDE);
          for (const a of [-7, 5]) { r(bx + a, by - H2 - 10, 2, 9, HO); r(bx + a, by - H2 - 10, 1, 9, HI); }
          // el oro que asoma por la boca: sube con las monedas
          const alto = Math.min(6, 1 + Math.floor(N / 3));
          for (let f = alto; f >= 0; f--) { const an = W2 - 1 - Math.round(f * 1.5); for (let a = -an; a < an - 1; a += 2) moneda(bx + a + (f % 2), by - H2 - 1 - f, hash3(a + 20, f, 151, 1) < 0.3); }
          // la caja: cuatro tablas con veta, luz a la izquierda y sombra a la derecha
          r(bx - W2 - 1, by - H2, W2 * 2 + 2, H2 + 1, BORDE);
          for (let b = 0; b < H2; b++) { const junta = b % 3 === 2; r(bx - W2, by - H2 + b, W2 * 2, 1, junta ? M3 : b % 3 === 0 ? M1 : M2);
            if (!junta) for (let a = 0; a < W2 * 2; a++) { const q = hash3(a >> 1, b, 152, 1); if (q < 0.16) r(bx - W2 + a, by - H2 + b, 1, 1, M3); else if (q > 0.9) r(bx - W2 + a, by - H2 + b, 1, 1, "#b87a42"); } }
          g.fillStyle = "rgba(20,8,20,.28)"; g.fillRect(x + bx + 6, y + by - H2, W2 - 6, H2);
          // herrajes: borde, dos flejes con remaches y cantoneras
          r(bx - W2, by - H2, W2 * 2, 1, HI); r(bx - W2, by - H2 + 1, W2 * 2, 1, HO);
          for (const a of [-7, 5]) { r(bx + a, by - H2, 2, H2, HO); r(bx + a, by - H2, 1, H2, HI); r(bx + a, by - 6, 1, 1, "#e6e9f2"); r(bx + a, by - 2, 1, 1, "#e6e9f2"); }
          for (const a of [-W2, W2 - 2]) { r(bx + a, by - 2, 2, 2, HO); r(bx + a, by - 2, 1, 1, HI); }
          // la cerradura
          r(bx - 2, by - H2, 5, 5, BORDE); r(bx - 1, by - H2, 3, 4, ORO[1]); r(bx - 1, by - H2, 3, 1, ORO[3]); r(bx - 1, by - H2 + 1, 1, 3, ORO[2]); r(bx, by - H2 + 2, 1, 2, BORDE);
          // las derramadas a la derecha: un montón que crece, de atrás a delante
          const filas = Math.min(5, 1 + Math.floor(N / 5)), base = Math.min(9, 3 + Math.floor(N / 3));
          g.fillStyle = "rgba(10,6,24,.3)"; g.fillRect(x + bx + W2, y + by + 2, base * 2 + 5, 2);
          for (let f = filas - 1; f >= 0; f--) { const an = base - f * 2; for (let a = 0; a < an; a++) moneda(bx + W2 + f * 2 + a * 2 + (hash3(a, f, 153, 1) < 0.5 ? 1 : 0), by - f * 2, hash3(a, f, 154, 1) < 0.3); }
          for (let k = 0; k < Math.min(9, 2 + Math.floor(N / 2)); k++) moneda(bx - W2 + Math.round(hash3(k, 5, 155, 1) * (W2 * 2 + 14)), by + 2 + Math.round(hash3(k, 6, 155, 1) * 3), k % 3 === 0); // sueltas por el suelo
          if (TESORO >= 20) { r(bx - 5, by - H2 - alto - 1, 3, 3, BORDE); r(bx - 5, by - H2 - alto - 1, 2, 2, "#e0304a"); r(bx - 5, by - H2 - alto - 1, 1, 1, "#ffb0bc"); } // un rubí
          if (TESORO >= 60) { r(bx + 4, by - H2 - alto - 1, 3, 3, BORDE); r(bx + 4, by - H2 - alto - 1, 2, 2, "#2f9be0"); r(bx + 4, by - H2 - alto - 1, 1, 1, "#c8f0ff"); } // un zafiro
          luz(bx, by - H2 - 3, 16, "#ffc933");
        }
        // escalinata y plataforma
        sombra(-44, 8, 92, 10);
        caja(-44, 8, 88, 6, 4, "#4a3f6a", "#6a5a8f");
        for (let i = 0; i < 3; i++) caja(-10 + i * 1, 14 + i * 2, 20 - i * 2, 2, 1, "#5a4a8a");
        // el palacio crece por detrás con las eras; por delante, la fachada de cada era (abajo). Mitad día, mitad noche
        const ALZA = NIVEL_PUEBLO >= 5 ? Math.min(2, PISOS) * 4 : NIVEL_PUEBLO >= 2 ? PISOS * 4 : 0; y -= ALZA; // las torres y el torreón, más altos (la fachada tapa por dónde han crecido)
        { const E = NIVEL_PUEBLO, cri = (dx, dy, w, h, c, a, b, paso = 3) => { for (let j = 0; j * 4 < h - 4; j++) for (let i = 0; i * paso < w - 3; i++) { const v = hash3(dx + i, j, 160, 1); r(dx + 2 + i * paso, dy - h + 2 + j * 4, paso - 1, 2, v < 0.25 ? c : v < 0.7 ? a : b); } };
          if (E === 2 || E === 3) { // pueblo: torreón partido en dos y cuatro torres de piedra; en la industria, con chapa, chimeneas, reloj y focos
            for (const [a, w, h, c, tj, v] of [[-46, 11, 50, "#d9cdb0", "#d4af37", "#7ad7ff"], [-33, 10, 66, "#efe6cf", "#d4af37", "#7ad7ff"], [23, 10, 66, "#3d2f6b", "#8a5ac0", "#c06bff"], [35, 11, 50, "#33285a", "#6a3fa0", "#c06bff"]]) {
              torre(a, -6, w, h, c); for (let k = 10; k < h; k += 9) r(a, -6 - k, w, 1, tonos(c)[1]); r(a, -6 - h, w, 2, tj);
              if (E === 2) { cono(g, x + a + w / 2, y - 6 - h, w + 4, 12, tj); r(a + w / 2 - 1, -h - 26, 1, 8, "#8a7a6a"); r(a + w / 2, -h - 26, 5, 3, a < 0 ? "#c42a3f" : "#8a5ac0"); }
              else { esfera(g, x + a + w / 2, y - 6 - h, w / 2 + 1, 6, a < 0 ? "#c98a4a" : "#5a8a8a", 4, { mitad: true }); r(a, -30, w, 2, "#5a6478"); r(a, -30, w, 1, "#9aa4b8"); }
              r(a + w / 2 - 1, -h + 6, 2, 5, "#120c20"); r(a + w / 2 - 1, -h + 7, 2, 3, v); luz(a + w / 2, -h + 8, 9, v); }
            caja(-17, -18, 17, 62, 0, "#efe6cf", "#d4af37"); caja(0, -18, 17, 62, 5, "#3a2f60", "#6a3fa0"); for (let k = 0; k < 6; k++) { r(-17 + k * 3, -83, 2, 3, "#d4af37"); r(1 + k * 3, -83, 2, 3, "#8a5ac0"); }
            for (let k = 26; k < 78; k += 6) { r(-17, -k, 17, 1, "#c9bd9a"); r(0, -k, 17, 1, "#2a2148"); } ventanas(-14, -72, 3, 5, "#7ad7ff"); ventanas(4, -72, 3, 5, "#c06bff", "#9b6bff");
            if (E === 2) { cono(g, x, y - 80, 20, 14, "#d4af37"); r(0, -102, 1, 9, "#ffd23f"); r(1, -102, 8, 4, "#c42a3f"); }
            else { esfera(g, x, y - 80, 13, 11, "#c98a4a", 6, { mitad: true }); r(0, -99, 1, 9, "#c8d0e0"); r(0, -100, 1, 1, "#ff4a5a"); esfera(g, x, y - 62, 7, 7, "#fff3c0", 1); r(0, -67, 1, 6, "#120c20"); r(0, -62, 4, 1, "#120c20"); luz(0, -62, 18, "#ffe08a");
              for (const a of [-52, 48]) { cilindro(g, x + a, y - 62, 5, 64, "#8f5a4a"); for (const k of [14, 30, 46]) r(a, -k, 5, 1, "#5a6478"); r(a, -62, 5, 2, "#c42a3f"); for (let k = 0; k < 5; k++) esfera(g, x + a + 3 + k * 3, y - 67 - k * 5, 2 + k * 0.7, 2 + k * 0.6, "#a8a2b4", k, { contorno: false }); }
              for (const [a, d] of [[-28, -1], [28, 1]]) for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(255,240,180,${0.2 * (1 - k / 40)})`; g.fillRect(x + a + d * k - k * 0.22, y - 76 - k, 3 + k * 0.45, 1); } } }
          if (E === 4) { // neón: rascacielos de cristal con las aristas encendidas, puentes de luz y pista de aterrizaje
            for (const [a, w, h, c, n2] of [[-50, 14, 66, "#24507a", "#5af0ff"], [35, 14, 66, "#4a2470", "#ff5ad8"], [-34, 14, 96, "#1f4468", "#5af0ff"], [19, 14, 96, "#3d1f62", "#ff5ad8"]]) { caja(a, -4, w, h, 4, c, tonos(c)[3]); cri(a, -4, w, h, "#101a34", n2, "#fff3c0"); r(a, -4 - h, 1, h, n2); r(a + w - 1, -4 - h, 1, h, n2); r(a, -4 - h, w, 1, "#ffffff"); r(a + 6, -h - 16, 1, 9, "#c8d0ff"); r(a + 6, -h - 17, 1, 1, "#ff4a5a"); luz(a + w / 2, -h / 2, 34, n2); }
            caja(-17, -10, 17, 124, 0, "#1c4a72", "#5af0ff"); caja(0, -10, 17, 124, 6, "#43206a", "#ff5ad8"); cri(-17, -10, 17, 100, "#0f1c38", "#5af0ff", "#e8fbff"); cri(0, -10, 17, 100, "#1c0f38", "#ff5ad8", "#ffe0f8");
            r(-17, -134, 1, 124, "#5af0ff"); r(16, -134, 1, 124, "#ff5ad8"); r(-1, -134, 2, 124, "#ffffff"); r(-12, -127, 24, 14, "#0c0a20"); for (const [a, b, w, h] of [[-9, -124, 3, 8], [6, -124, 3, 8], [-9, -118, 18, 3], [-2, -125, 4, 8]]) r(a, b, w, h, "#ffd23f"); // la corona, en pantalla
            for (const k of [44, 74]) { r(-36, -k, 72, 2, "#0c0a20"); r(-36, -k, 72, 1, "#aef8ff"); } luz(0, -120, 46, "#ffd23f"); luz(-16, -80, 46, "#5af0ff"); luz(16, -80, 46, "#ff5ad8"); }
          if (E >= 5) { // imperio espacial: agujas blancas y doradas por tramos, anillos y la gran aguja del trono
            const aguja = (a, h, w, n2) => { let b = -6, k = 0; while (w >= 4 && b > -h) { const hh = Math.max(10, Math.round(h * 0.3 - k * 3)); caja(a - (w >> 1), b, w, hh, 3, k % 2 ? "#c3cfe6" : "#dbe4f4", "#ffffff"); r(a - (w >> 1), b - hh, w, 2, "#ffd23f"); for (let q = 5; q < hh - 3; q += 6) { r(a - (w >> 1) + 1, b - q, w - 2, 2, "#0f4a6a"); r(a - (w >> 1) + 1, b - q, w - 2, 1, n2); } b -= hh; w -= 4; k++; } r(a, b - 14, 1, 14, "#ffffff"); r(a, b - 15, 1, 2, n2); luz(a, b - 8, 22, n2); return b; };
            const aro = (a, b, rx, ry, c) => { for (let k = 0; k < rx * 8; k++) { const q = k / (rx * 8) * 6.283, yy = Math.sin(q) * ry; if (yy < 0 && Math.abs(Math.cos(q)) < 0.3) continue; r(Math.round(a + Math.cos(q) * rx), Math.round(b + yy), 1, 1, c); } };
            for (const [a, h, w, n2] of [[-46, 60, 14, "#5af0ff"], [46, 60, 14, "#ff9ae8"], [-29, 92, 16, "#5af0ff"], [29, 92, 16, "#ff9ae8"]]) { const b = aguja(a, h, w, n2); aro(a, b + 8, w * 0.7, 3, n2); }
            const b = aguja(0, 112, 30, "#aef8ff"); aro(0, b + 34, 26, 7, "#ffd23f"); aro(0, b + 35, 26, 7, "#fff3a8"); aro(0, b + 16, 18, 5, "#5af0ff"); luz(0, -90, 60, "#5af0ff"); luz(0, b + 30, 50, "#ffd23f"); } }
        if (ALZA) { const [f0, c1, c2] = NIVEL_PUEBLO >= 5 ? [-6, "#dbe4f4", "#c3cfe6"] : NIVEL_PUEBLO === 4 ? [-10, "#1c4a72", "#43206a"] : [-18, "#efe6cf", "#3a2f60"]; r(-17, f0, 17, ALZA, c1); r(0, f0, 17, ALZA, c2); for (let k = 2; k < ALZA; k += 6) { r(-17, f0 + k, 17, 1, tonos(c1)[1]); r(0, f0 + k, 17, 1, tonos(c2)[1]); } } // el muro nuevo por debajo
        y += ALZA;
        if (NIVEL_PUEBLO >= 2) { // (23-12, el creador: «se ve el palacio inicial todo el rato») en cada era la fachada también es nueva
          const E = NIVEL_PUEBLO, sillar = (dx, w, h, c) => { for (let j = 3; j < h; j += 4) for (let i = (j >> 2) % 2 ? 0 : 3; i < w - 3; i += 7) r(dx + i, 2 - j, 5, 1, c); };
          if (E === 2) { // castillo: lienzo de sillares, bastiones redondos, torres gemelas y rastrillo
            caja(-44, 2, 44, 21, 4, "#cbbf9f", "#e6dcc0"); caja(0, 2, 44, 21, 4, "#4a4072", "#6a5f98"); sillar(-44, 44, 21, "#a99d7e"); sillar(0, 44, 21, "#372f58");
            for (let i = 0; i < 9; i++) { r(-44 + i * 5, -24, 3, 4, "#120c20"); r(-44 + i * 5, -23, 3, 3, "#e6dcc0"); r(1 + i * 5, -24, 3, 4, "#120c20"); r(1 + i * 5, -23, 3, 3, "#8479b4"); }
            for (const [a, c, v, tj, e] of [[-54, "#d8ccac", "#7ad7ff", "#c42a3f", "#e6dcc0"], [40, "#544a80", "#c06bff", "#8a5ac0", "#8479b4"]]) { sombra(a, 6, 16, 6); torre(a, 6, 14, 36, c); for (let k = 6; k < 34; k += 6) for (let i = (k / 6) % 2 ? 1 : 4; i < 12; i += 6) r(a + i, 6 - k, 4, 1, tonos(c)[1]); r(a - 1, -33, 16, 3, "#120c20"); r(a, -32, 14, 2, e); for (let i = 0; i < 4; i++) { r(a - 1 + i * 4, -37, 3, 4, "#120c20"); r(a - 1 + i * 4, -36, 2, 3, e); }
              r(a + 6, -24, 2, 7, "#120c20"); r(a + 6, -23, 2, 5, v); r(a + 6, -9, 2, 6, "#120c20"); r(a + 6, -8, 2, 4, v); luz(a + 7, -20, 10, v); r(a + 7, -50, 1, 14, "#8a7a6a"); r(a + 8, -50, 8, 5, tj); r(a + 8, -50, 8, 1, "#ffffff"); }
            for (const [a, c] of [[-17, "#d8ccac"], [7, "#544a80"]]) { torre(a, 4, 10, 32, c); cono(g, x + a + 5, y - 28, 13, 11, a < 0 ? "#d4af37" : "#8a5ac0"); r(a + 4, -18, 2, 5, "#120c20"); r(a + 4, -17, 2, 3, "#ffcf6a"); luz(a + 5, -16, 9, "#ffb23f"); }
            r(-7, -22, 14, 24, "#6a6078"); r(-7, -22, 14, 1, "#a89cc0"); r(-5, -15, 11, 17, "#120c20"); for (let i = -4; i < 6; i += 3) r(i, -15, 1, 13, "#7a7f8e"); for (let j = -13; j < -2; j += 4) r(-5, j, 11, 1, "#7a7f8e"); r(-4, -21, 8, 5, "#c42a3f"); r(-1, -20, 3, 3, "#ffd23f");
            for (const [a, c] of [[-33, "#c42a3f"], [27, "#8a5ac0"]]) { r(a, -17, 7, 13, c); r(a, -17, 7, 1, "#d4af37"); r(a + 2, -4, 3, 2, c); r(a + 2, -13, 3, 3, "#ffd23f"); } }
          if (E === 3) { // fábrica imperial: ladrillo y acero, ventanales en arco, engranaje y portón de hangar
            caja(-48, 2, 48, 25, 5, "#9a5f48", "#6a7488"); caja(0, 2, 48, 25, 5, "#5d4a78", "#6a7488"); sillar(-48, 48, 25, "#7a4636"); sillar(0, 48, 25, "#453660");
            for (const a of [-48, -34, -20, 18, 32, 46]) { r(a, -23, 2, 25, "#3a4256"); r(a, -23, 1, 25, "#8a94a8"); for (const k of [-20, -11, -2]) r(a, k, 1, 1, "#e0e6f0"); } r(-48, -24, 96, 2, "#8a94a8"); r(-48, -22, 96, 1, "#3a4256");
            for (const [a, v] of [[-44, "#ffb84a"], [-30, "#ffb84a"], [23, "#ff9a5a"], [37, "#ff9a5a"]]) { r(a - 1, -17, 9, 15, "#1b1530"); r(a, -18, 7, 1, "#1b1530"); r(a, -16, 7, 13, v); r(a + 1, -17, 5, 1, v); r(a, -16, 7, 3, "#ffe08a"); r(a + 3, -17, 1, 14, "#3a2a20"); r(a, -10, 7, 1, "#3a2a20"); luz(a + 3, -9, 15, "#ffb23f"); }
            caja(-17, 4, 34, 30, 3, "#4a5266", "#7a8498"); r(-17, -26, 34, 2, "#c98a4a"); for (let k = 0; k < 16; k++) r(-10 + k + (k >> 3), -14, 1, 2, k % 4 < 2 ? "#ffd23f" : "#1b1530");
            r(-9, -12, 19, 16, "#1b1530"); for (let j = 0; j < 7; j++) r(-8, -11 + j * 2, 17, 1, "#8a94a8"); r(0, -11, 1, 15, "#1b1530"); luz(0, -4, 12, "#ffb23f");
            for (let k = 0; k < 10; k++) { const q = k / 10 * 6.283; r(Math.round(Math.cos(q) * 9) - 1, Math.round(-25 + Math.sin(q) * 9) - 1, 3, 3, "#8a5a24"); } esfera(g, x, y - 25, 8, 8, "#d89a4a", 2); esfera(g, x, y - 25, 3, 3, "#4a3018", 1); // el engranaje
            for (const a of [-52, 49]) { cilindro(g, x + a, y - 20, 4, 24, "#c9793a"); r(a, -12, 4, 1, "#6a3a18"); r(a, -2, 4, 1, "#6a3a18"); } r(-52, -20, 20, 2, "#c9793a"); r(33, -20, 20, 2, "#c9793a"); }
          if (E === 4) { // neón: zócalo oscuro, bloque de cristal escalonado, corona luminosa y portal
            for (const [a, w, h, c, n2] of [[-50, 50, 17, "#1d3a5c", "#5af0ff"], [0, 50, 17, "#3a1d5c", "#ff5ad8"], [-32, 32, 34, "#1f4468", "#5af0ff"], [0, 32, 34, "#43206a", "#ff5ad8"]]) { caja(a, 2, w, h, 5, c, tonos(c)[3]); for (let j = 0; j * 4 < h - 5; j++) for (let i = 0; i * 4 < w - 4; i++) { const v = hash3(a + i, j, 170, 1); r(a + 2 + i * 4, 4 - h + j * 4, 3, 2, v < 0.2 ? "#0f1630" : v < 0.65 ? n2 : "#f4fbff"); } r(a, 2 - h, w, 1, "#ffffff"); r(a, 1, w, 1, n2); r(a < 0 ? a : a + w - 1, 2 - h, 1, h, n2); }
            r(-12, -22, 25, 26, "#0c0a20"); for (const [k, c] of [[0, "#5af0ff"], [1, "#9b7bff"], [2, "#ff5ad8"]]) { r(-11 + k * 2, -20 + k * 2, 1, 22 - k * 2, c); r(11 - k * 2, -20 + k * 2, 1, 22 - k * 2, c); r(-11 + k * 2, -20 + k * 2, 23 - k * 4, 1, c); } r(-4, -13, 9, 15, "#d8fbff"); r(-2, -11, 5, 13, "#ffffff"); luz(0, -5, 34, "#8af4ff"); luz(-30, -8, 34, "#5af0ff"); luz(30, -8, 34, "#ff5ad8");
            for (const [a, c] of [[-52, "#5af0ff"], [50, "#ff5ad8"]]) for (let j = 0; j < 26; j++) r(a, -26 + j, 3, 1, j % 5 ? c + "66" : "#ffffff"); }
          if (E >= 5) { // imperio espacial: anfiteatro blanco, cúpula de cristal con aros de oro y puerta de luz
            for (const [a, w, h, c] of [[-50, 100, 9, "#c3cfe6"], [-42, 84, 17, "#d5deef"]]) { caja(a, 3, w, h, 4, c, "#ffffff"); r(a, 3 - h, w, 1, "#ffd23f"); r(a + 2, 6 - h, w - 4, 2, "#0f4a6a"); r(a + 2, 6 - h, w - 4, 1, "#5af0ff"); }
            esfera(g, x, y - 14, 27, 25, "#4ac4e8", 3, { mitad: true }); for (let k = -20; k <= 20; k += 10) for (let j = 0; j < 24; j++) { const q = Math.sqrt(1 - (j / 25) ** 2); r(Math.round(k * q), -14 - j, 1, 1, "#e8fbff"); } for (const j of [0, 9, 17]) { const w = Math.round(Math.sqrt(1 - (j / 25) ** 2) * 27); r(-w, -15 - j, w * 2, 1, "#ffd23f"); } r(-14, -34, 5, 3, "#ffffff"); r(-17, -30, 3, 4, "#e8fbff");
            for (const s2 of [-1, 1]) for (let k = 0; k < 22; k++) r(s2 * (44 + (k >> 2)) - 1, -k - 6, 3, 1, k % 7 === 0 ? "#ffd23f" : k > 16 ? "#5af0ff" : "#ffffff"); // aletas
            r(-10, -17, 21, 20, "#ffffff"); r(-9, -16, 19, 19, "#ffd23f"); r(-7, -14, 15, 17, "#0f2a4a"); r(-5, -12, 11, 15, "#aef8ff"); r(-2, -10, 5, 13, "#ffffff"); luz(0, -4, 34, "#aef8ff"); luz(0, -24, 40, "#5af0ff"); }
        } else {
        // el de los primeros días. Dos alas: la del día (blanca y dorada) y la de la noche (oscura y violeta)
        caja(-38, 2, 36, 26, 5, "#efe6cf", "#d4af37"); caja(2, 2, 36, 26, 5, "#3a2f60", "#6a3fa0");
        ventanas(-34, -18, 4, 8, "#7ad7ff"); ventanas(6, -18, 4, 8, "#c06bff", "#9b6bff");
        // torres redondas con tejado en punta
        torre(-28, -22, 12, 26, "#f6f0dc"); cono(g, x - 22, y - 47, 14, 10, "#d4af37"); r(-23, -60, 2, 4, "#ffd23f");
        torre(16, -22, 12, 26, "#3d2f6b"); cono(g, x + 22, y - 47, 14, 10, "#6a3fa0"); esfera(g, x + 22, y - 60, 2, 2, "#c06bff", 3, { contorno: false });
        // torre central del trono
        caja(-7, -2, 14, 36, 3, "#5a4a8a", "#d4af37"); r(-3, -32, 6, 4, "#120c20"); r(-2, -31, 4, 2, "#ff4a5a");
        cono(g, x + 1, y - 40, 12, 8, "#d4af37"); r(0, -52, 2, 4, "#ffd23f");
        // puerta grande
        r(-6, -14, 12, 16, "#120c20"); r(-5, -13, 10, 1, "#d4af37"); r(-1, -13, 2, 15, "#2a1d3a");
        // estandartes
        [[-48, "#c42a3f"], [46, "#c42a3f"]].forEach(([a, c]) => { cilindro(g, x + a, y - 22, 2, 30, "#6a6a7a", false); r(a + 2, -22, 7, 12, c); r(a + 2, -22, 2, 12, "#e04a5f"); r(a + 4, -10, 3, 2, c); });
        // detalle de fachada: cornisa, almenas, pilastras, zócalo y una segunda fila de ventanas
        [[-38, 30, "#d4af37", "#fff1b0", "#c9bd9a", "#fffaf0"], [10, 28, "#8a5ac0", "#c79bff", "#2a2148", "#4f4180"]].forEach(([a, w, oro, brillo, junta, claro]) => { // sin pisar la torre del trono
          r(a, -24, w, 2, oro); r(a, -24, w, 1, brillo);
          for (let i = 0; i * 4 + 2 <= w; i++) { r(a + i * 4, -27, 2, 3, oro); r(a + i * 4, -27, 1, 1, brillo); }
          for (let i = 0; i < 4; i++) r(a + 1 + i * 8, -21, 1, 21, claro);
          r(a, -3, w, 1, junta); r(a, -1, w, 2, junta);
          for (let yy = -11; yy > -22; yy -= 5) for (let i = 0; i + 3 <= w; i += 6) r(a + i + ((yy / 5) & 1) * 3, yy, 3, 1, junta);
        });
        ventanas(-32, -9, 3, 7, "#7ad7ff"); ventanas(14, -9, 3, 7, "#c06bff", "#9b6bff");
        // torres: anillos dorados, ventanas en saetera y banderolas en la punta
        r(-28, -35, 12, 1, "#d4af37"); r(16, -35, 12, 1, "#8a5ac0"); r(-28, -24, 12, 1, "#d4af37"); r(16, -24, 12, 1, "#8a5ac0");
        r(-23, -32, 2, 5, "#120c20"); r(-23, -31, 2, 3, "#7ad7ff"); r(21, -32, 2, 5, "#120c20"); r(21, -31, 2, 3, "#c06bff"); luz(22, -29, 6, "#9b6bff");
        r(-21, -60, 5, 2, "#c42a3f"); r(-21, -59, 3, 2, "#c42a3f"); r(-21, -60, 1, 1, "#ff6a7f");
        // rosetón dorado del trono y puerta en arco con clavos
        r(-4, -33, 8, 1, "#d4af37"); r(-4, -28, 8, 1, "#d4af37"); r(-4, -33, 1, 6, "#d4af37"); r(3, -33, 1, 6, "#d4af37");
        r(-5, -15, 10, 1, "#120c20"); r(-4, -16, 8, 1, "#120c20"); r(-2, -17, 4, 1, "#120c20"); r(-1, -18, 2, 1, "#d4af37");
        for (const [a, b] of [[-4, -10], [-4, -6], [-4, -2], [3, -10], [3, -6], [3, -2]]) r(a, b, 1, 1, "#d4af37");
        }
        // alfombra roja por la escalinata, setos recortados y faroles a los lados
        r(-3, 2, 6, 24, "#9a1c30"); r(-3, 2, 1, 24, "#d4af37"); r(2, 2, 1, 24, "#d4af37"); for (let k = 4; k < 26; k += 4) r(-2, k, 4, 1, "#b8283f");
        [[-30, 18], [30, 18]].forEach(([a, b]) => { cilindro(g, x + a - 4, y + b - 3, 8, 4, "#8a7a6a"); esfera(g, x + a, y + b - 7, 5, 5, "#3f8f4a", 4); r(a - 1, b - 11, 2, 1, "#8fdc7a"); });
        farol(-14, 24); farol(14, 24);
        if (NIVEL_PUEBLO >= 1) { // lo que se va añadiendo en cada escalón (PISOS): parterres, guirnaldas, pebeteros, estatuas y vidriera
          const cl = [["#ffd23f", "#5fc8ff"], ["#ff6fa8", "#c06bff"]];
          if (PISOS >= 1) for (const [a, q] of [[-49, 0], [38, 1]]) { r(a, 16, 12, 5, "#4a3a2a"); r(a, 16, 12, 1, "#7a6a5a"); for (let k = 0; k < 10; k++) { const h = 1 + ((k * 7) % 3); r(a + 1 + k, 18 - h, 1, h, "#3f8f4a"); r(a + 1 + k, 17 - h, 1, 1, k % 3 ? cl[q][k % 2] : "#ffffff"); } }
          if (PISOS >= 2) for (const d of [-1, 1]) for (let k = 0; k <= 26; k++) { const yy = -34 + Math.round(Math.sin((k / 26) * Math.PI) * 6); r(d * (18 + k), yy, 1, 1, "#2a2038"); if (k % 4 === 2) { r(d * (18 + k) - 1, yy + 1, 3, 2, ["#ff4a5a", "#ffd23f", "#5fc8ff"][(k >> 2) % 3]); r(d * (18 + k), yy + 3, 1, 1, ["#c42a3f", "#c9a23a", "#3a88c8"][(k >> 2) % 3]); } }
          if (PISOS >= 3) for (const a of [-22, 19]) { r(a, 10, 4, 8, "#8a8a9a"); r(a, 10, 1, 8, "#c8c8d8"); r(a - 1, 9, 6, 2, "#c9a23a"); r(a, 5, 4, 4, "#ff7a2a"); r(a + 1, 3, 2, 4, "#ffd23f"); r(a + 1, 6, 2, 2, "#fff3c0"); luz(a + 2, 5, 16, "#ff9a3a"); }
          if (PISOS >= 4) for (const [a, m] of [[-42, "#d4af37"], [38, "#b8a8e8"]]) { r(a, 4, 6, 5, "#6a5a8f"); r(a, 4, 6, 1, "#9a8ac0"); r(a + 1, -5, 4, 9, m); r(a + 1, -5, 1, 9, "#ffffff"); r(a + 2, -8, 2, 3, m); r(a + (a < 0 ? 5 : 0), -9, 1, 13, "#e8e8f0"); r(a + 1, 1, 4, 1, "#5a4a2a"); }
          if (PISOS >= 5) { for (let k = 0; k < 24; k++) { const q = (k / 24) * 6.283; r(Math.round(Math.cos(q) * 7), -50 + Math.round(Math.sin(q) * 7), 1, 1, "#d4af37"); } for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (i * i + j * j < 30) r(i, -50 + j, 1, 1, i * j === 0 ? "#fff3c0" : ["#ff5f7a", "#5fc8ff", "#ffd23f", "#9b6bff"][(i > 0 ? 1 : 0) + (j > 0 ? 2 : 0)]); luz(0, -50, 24, "#ffe08a"); } // rosetón
        }
        if (NIVEL_PUEBLO < 2) {luz(-22, -58, 14, "#ffd23f"); luz(22, -60, 22, "#9b6bff"); luz(0, -30, 12, "#ff4a5a"); }
        for (let i = -3; i <= 3; i++) r(i * 10 - 4, 26, 8, 1, "#5a4a8a");
        break;
      }
      case "dia":
        // día 1: un campamento de tiendas con una cúpula de agua y paneles; las ciudades llegarán votando
        pueblo(SITIOS_DIA, false, (a, b, i) => tienda(a, b, i % 2 ? "#f2ead2" : "#e8c070", "#c98c2e"));
        sprC("antena", 0, -16); luz(-1, -60, 12, "#ff4a5a"); sprC("cupula", 0, 10); luz(0, -4, 22, "#5fe8ff"); hoguera(0, 32, "#ffb23f");
        break;
      case "puerto": // por descubrir: una pista de aterrizaje abandonada
        sprC("pista", 0, 10); luz(-30, -12, 10, "#ff5a4a"); luz(8, -12, 10, "#ff5a4a"); luz(30, -12, 10, "#ff5a4a"); break;
      case "oasis": objeto(g, "palmera", x - 14, y - 2, luces); objeto(g, "palmera", x + 16, y + 2, luces); sombra(-8, 12, 16, 3); cilindro(g, x - 8, y + 6, 16, 6, "#8a8a9a"); r(-6, 6, 12, 2, "#2fc9d0"); r(-5, 6, 4, 1, "#a8fff6"); break; // pozo
      case "noche":
        pueblo(SITIOS_NOCHE, true, (a, b, i) => tienda(a, b, i % 2 ? "#3b2a5a" : "#2a3f6a", "#6a3fa0"));
        [[-18, 6], [18, 6], [-72, 4], [72, 4]].forEach(([a, b]) => farol(a, b)); hoguera(0, 32, "#b06bff");
        for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; r(Math.round(Math.cos(a) * 12), Math.round(Math.sin(a) * 6) + 4, 2, 1, "#c06bff"); }
        luz(0, 4, 26, "#9b6bff");
        break;
      case "cristal": objeto(g, "cristalG", x, y - 2, luces); objeto(g, "cristalG", x - 16, y + 6, luces); objeto(g, "cristal", x + 14, y + 4, luces); break;
      case "pantano": objeto(g, "setaG", x, y, luces); objeto(g, "setaG", x - 18, y + 8, luces); objeto(g, "seta", x + 14, y + 6, luces); break;
      // ── obras que se construyen votando o al llegar a una meta (estado.obras) ──
      case "colonia_dia": [[0, -14], [-26, -2], [26, -2]].forEach(([a, b], i) => tienda(a, b, i % 2 ? "#f2ead2" : "#e8c070", "#c98c2e")); hoguera(0, 12, "#ffb23f"); sprC("bandera", 48, 0); break;
      case "colonia_noche": [[0, -14], [-26, -2], [26, -2]].forEach(([a, b], i) => tienda(a, b, i % 2 ? "#3b2a5a" : "#2a3f6a", "#6a3fa0")); farol(-30, 14); farol(30, 14); hoguera(0, 12, "#b06bff"); break;
      case "mercado": // tres puestos grandes con toldo a rayas, género por colores y lámparas
        [[-34, 0, "#d8404a", ["#ff7a3a", "#ffb23f", "#e04a3a"]], [0, -9, "#2f8fd0", ["#7fd05a", "#4fa84a", "#c8e06a"]], [34, 0, "#e8a820", ["#c07aff", "#ff8ac0", "#8a5ae0"]]].forEach(([a, b, k, gen]) => { M.suelo(a - 13, b + 3, 28, 6); for (const q of [a - 13, a + 11]) { r(q - 1, b - 22, 4, 25, "#120c20"); r(q, b - 21, 2, 24, "#8a5a2b"); r(q, b - 21, 1, 24, "#c89058"); }
          r(a - 11, b - 15, 22, 12, "#2a1c2a"); r(a - 11, b - 12, 22, 1, "#6a4528"); for (let k2 = 0; k2 < 7; k2++) { r(a - 10 + k2 * 3, b - 15, 2, 3, gen[k2 % 3]); r(a - 10 + k2 * 3, b - 15, 1, 1, "#ffffff"); }
          M.cajon(a - 14, b + 3, 28, 7); for (let k2 = 0; k2 < 3; k2++) { r(a - 13 + k2 * 9, b - 8, 8, 4, "#120c20"); r(a - 12 + k2 * 9, b - 5, 7, 1, "#c89058"); for (let q = 0; q < 6; q++) { r(a - 12 + k2 * 9 + q, b - 6 - (q % 3 ? 1 : 0), 1, 2, gen[k2]); if (q % 2 === 0) r(a - 12 + k2 * 9 + q, b - 7, 1, 1, "#fff4e0"); } }
          M.toldo(a - 16, b - 17, 32, 8, k); r(a - 1, b - 28, 1, 3, "#8a5a2b"); r(a, b - 28, 4, 2, k); M.farol(a + 14, b - 9); }); break;
      case "torre_magia": { // torre de obsidiana con runas, balcón volado, capirote alto y un orbe que flota
        M.suelo(-15, 3, 32, 11); M.torreon(0, 3, 28, 8, "#5a4a8a"); M.torreon(0, -5, 22, 34, "#4a3a7e"); r(-15, -41, 30, 4, "#120c20"); r(-14, -40, 28, 2, "#8a72c8"); r(-14, -40, 28, 1, "#c8b4ff"); for (let k = -13; k < 14; k += 4) r(k, -38, 2, 2, "#5a4a8a"); M.torreon(0, -40, 24, 13, "#54448c"); M.capirote(0, -52, 32, 22, "#7a4ac8"); r(-1, -78, 2, 5, "#ffd23f");
        for (const [a, b] of [[-3, -8], [2, -14], [-4, -21], [3, -27]]) { r(a, b, 2, 3, "#d0a0ff"); r(a + 1, b + 1, 2, 1, "#ffffff"); luz(a, b, 8, "#b06bff"); } M.ventana(-3, -43, 6, 7, "#d08aff", { arco: true, marco: "#3a2a5e" }); M.puerta(0, 3, 7, 11, "#3a2a5e", { luzC: "#a868ff" });
        for (const a of [-21, 18]) { prisma(g, x + a, y + 3, 5, 15, "#a868ff"); luz(a, -6, 16, "#a868ff"); } esfera(g, x, y - 83, 4, 4, "#e0b0ff", 2, { contorno: true }); r(-2, -85, 2, 1, "#ffffff"); luz(0, -83, 44, "#b06bff"); break; }
      case "faro": { // faro alto a franjas, con casa del farero, galería y linterna de cristal
        for (const [a, b, w] of [[-20, 5, 42], [-16, 1, 34]]) { r(a - 1, b - 5, w + 2, 6, "#120c20"); r(a, b - 4, w, 4, "#8a8294"); r(a, b - 4, w, 1, "#c8c0d0"); for (let k = 3; k < w; k += 7) r(a + k, b - 3, 1, 3, "#6a6278"); } M.suelo(-9, 0, 22, 10);
        for (let k = 0; k < 6; k++) M.torreon(0, -2 - k * 8, 20 - (k >> 1) * 2, 8, k % 2 ? "#d8404a" : "#f4f0ea", "encalado"); r(-11, -53, 22, 4, "#120c20"); r(-10, -52, 20, 2, "#6a7088"); r(-10, -52, 20, 1, "#b8c0d4"); for (let k = -10; k < 10; k += 3) r(k, -56, 1, 4, "#8a90a8"); r(-10, -57, 20, 1, "#b8c0d4");
        r(-7, -64, 14, 12, "#120c20"); r(-6, -63, 12, 11, "#ffe9a0"); r(-2, -61, 4, 8, "#ffffff"); r(-3, -63, 1, 11, "#5a6070"); r(2, -63, 1, 11, "#5a6070"); M.capirote(0, -64, 20, 9, "#4a5068"); r(-1, -76, 2, 4, "#ffd23f"); luz(0, -58, 56, "#ffe27a"); M.puerta(0, -1, 6, 9, "#4a6a9a"); M.ventana(-2, -20, 4, 5, "#ffd98a"); M.ventana(-2, -36, 4, 5, "#ffd98a"); break; }
      case "nave_varada": { // carguero encallado: casco de planchas con óxido, cabina de cristal, aleta y motores que aún chispean
        M.suelo(-40, 9, 84, 8); for (const a of [-26, 18]) { r(a - 1, 3, 7, 8, "#120c20"); r(a, 3, 5, 6, "#5a6078"); r(a, 3, 1, 6, "#a8b0c8"); } for (let k = 0; k < 24; k++) { const m = Math.round(Math.sqrt(1 - ((k - 11) / 13) ** 2) * 6), a0 = -36 - m, a1 = 28 + m * 2; r(a0 - 1, 4 - k, a1 - a0 + 2, 1, "#120c20"); for (let i = a0; i < a1; i++) { const pl = (i + 80 + (k > 11 ? 6 : 0)) % 13 === 0 || k === 11, ox = hash3(i >> 2, k >> 2, 201, 1) < 0.12; r(i, 4 - k, 1, 1, M.tn(ox ? "#b0704a" : "#d0d4e2", (k > 18 ? 0.3 : k > 11 ? 0.12 : k < 5 ? -0.38 : -0.14) + (pl ? -0.3 : 0) + (hash3(i, k, 202, 1) < 0.05 ? -0.14 : 0))); } }
        r(-30, -5, 50, 2, "#d8404a"); r(-30, -5, 50, 1, "#ff8a90"); for (const a of [-24, -12, 0]) { r(a - 1, -15, 9, 8, "#120c20"); r(a, -14, 7, 6, "#6ad0ff"); r(a, -14, 7, 2, "#d0f4ff"); r(a + 5, -11, 2, 3, "#3a90c8"); } r(16, -19, 15, 12, "#120c20"); r(17, -18, 13, 10, "#6ad0ff"); r(17, -18, 13, 3, "#e0faff"); r(23, -18, 1, 10, "#4a5270"); r(28, -14, 2, 6, "#3a90c8"); for (let k = 0; k < 14; k++) { r(-36 + k * 0.6, -20 - k, 16 - k, 1, "#120c20"); r(-35 + k * 0.6, -20 - k, 14 - k, 1, k > 9 ? "#d8404a" : "#a8b0c8"); }
        for (const b of [-14, -4]) { r(-49, b - 1, 9, 9, "#120c20"); r(-48, b, 7, 7, "#5a6078"); r(-48, b + 1, 3, 5, "#ff8a3a"); r(-48, b + 2, 1, 3, "#fff0b0"); luz(-47, b + 3, 16, "#ff9a3a"); } break; }
      case "invernadero": { // palacio de cristal: cúpula central y dos alas, nervios blancos y plantas dentro
        M.suelo(-32, 4, 66, 7); M.pared(-31, 4, 62, 6, "#b8afc0", "piedra", { alero: 0 }); const vidrio = (cx, w, h) => { for (let k = 0; k <= h; k++) { const m = Math.round(Math.sqrt(1 - (k / (h + 1)) ** 2) * w / 2); r(cx - m - 1, -3 - k, m * 2 + 2, 1, "#120c20"); for (let i = -m; i < m; i++) { const u = (i + m) / (m * 2); r(cx + i, -3 - k, 1, 1, u < 0.25 ? "#c8fff0" : u > 0.78 ? "#5fae9e" : (i + k) % 9 === 0 ? "#b0f4e2" : "#86d8c4"); } } };
        const matas = (cx, w, n) => { for (let k = 0; k < n; k++) { const a = cx - w / 2 + 3 + k * (w - 6) / Math.max(1, n - 1), hh = 4 + hash3(k, cx, 192, 1) * 6; r(a - 1, -3 - hh, 3, hh, "#3f8a4a"); r(a - 1, -3 - hh, 1, hh, "#7fd06a"); r(a - 2, -5 - hh, 5, 3, ["#ff6fae", "#5fbf4f", "#ffd23f", "#b07aff", "#ff8a4a"][(k + (cx > 0 ? 2 : 0)) % 5]); r(a - 1, -5 - hh, 1, 1, "#ffffff"); } };
        vidrio(-21, 20, 13); vidrio(21, 20, 13); vidrio(0, 30, 24); matas(-21, 18, 3); matas(21, 18, 3); matas(0, 28, 5); for (const [cx, w, h] of [[-21, 20, 13], [21, 20, 13], [0, 30, 24]]) for (const q of [-0.32, 0, 0.32]) { const a = Math.round(cx + q * w), hh = Math.round(h * Math.sqrt(1 - (q * 2) ** 2)); r(a, -3 - hh, 1, hh, "#f4fffb"); } r(-15, -14, 30, 1, "#f4fffb"); r(-1, -31, 2, 4, "#ffd23f"); M.puerta(0, 4, 8, 12, "#5a8a7a", { luzC: "#c8fff0" }); luz(0, -14, 40, "#8affd8"); break; }
      case "granja":
        for (let f = 0; f < 4; f++) for (let k = 0; k < 9; k++) { r(-30 + k * 6, -10 + f * 7, 5, 4, "#7a5a32"); r(-29 + k * 6, -11 + f * 7, 3, 2, f % 2 ? "#5fbf4f" : "#e8c040"); }
{ // granero rojo con hastial, silo, pacas y el espantapájaros
          M.suelo(27, 14, 40, 9); M.torreon(60, 12, 11, 34, "#a8b0c0", "chapa"); M.capirote(60, -21, 14, 8, "#c0523a"); M.pared(28, 14, 27, 20, "#c0402f", "madera", { zocalo: 3, zcol: "#a89c90" }); M.hastial(41, -6, 28, 14, "#c0402f", "madera", "#6a4a52");
          r(34, 0, 15, 14, "#120c20"); r(35, 1, 13, 13, "#8a2f22"); for (let k = 0; k < 13; k++) { r(35 + k, 1 + k, 1, 1, "#f8ead8"); r(47 - k, 1 + k, 1, 1, "#f8ead8"); } r(35, 1, 13, 1, "#f8ead8"); r(35, 1, 1, 13, "#f8ead8"); r(47, 1, 1, 13, "#f8ead8"); r(41, 1, 1, 13, "#5a1c14"); M.ventana(39, -8, 5, 5, "#ffd98a", { marco: "#f8ead8" });
          for (const [a, b] of [[28, 19], [37, 20], [33, 13]]) { r(a - 1, b - 6, 10, 7, "#120c20"); r(a, b - 5, 8, 5, "#e8c04a"); r(a, b - 5, 8, 1, "#ffe890"); r(a + 2, b - 5, 1, 5, "#a8802a"); r(a + 5, b - 5, 1, 5, "#a8802a"); } r(-38, -14, 1, 17, "#8a5a2b"); r(-42, -9, 9, 1, "#8a5a2b"); r(-41, -10, 7, 6, "#3a6ab0"); r(-41, -10, 1, 6, "#7aa8e0"); r(-40, -15, 5, 5, "#e8c87a"); r(-41, -17, 7, 2, "#a8743a"); r(-39, -13, 1, 1, "#120c20"); r(-37, -13, 1, 1, "#120c20"); } break;
      case "forja": { // taller de piedra negra, abierto: fragua encendida, fuelle, yunque, armas colgadas y chimenea grande
        M.suelo(-29, 2, 60, 9); M.chimenea(1, -30, 9, 16, "#6a5a5a"); M.pared(-28, 2, 44, 24, "#7a6e72", "piedra"); M.tejado(-28, -22, 44, 15, "#4e4450");
        r(-20, -16, 24, 18, "#120c20"); for (let k = 0; k < 17; k++) r(-19, -15 + k, 22, 1, k < 5 ? "#1c1216" : "#2a1a1a"); r(-21, -18, 26, 3, "#5a3a26"); r(-21, -18, 26, 1, "#8f6440"); r(-21, -15, 2, 17, "#5a3a26"); r(3, -15, 2, 17, "#5a3a26"); r(-21, -15, 1, 17, "#8f6440");
        r(-16, -11, 15, 13, "#4a3e44"); r(-16, -11, 15, 1, "#8a7a80"); r(-14, -9, 11, 9, "#1a0806"); r(-13, -8, 9, 7, "#e0420e"); r(-12, -7, 7, 5, "#ff8a1a"); r(-11, -6, 5, 3, "#ffd23f"); r(-10, -5, 3, 2, "#fff6c8"); for (let k = 0; k < 4; k++) r(-14 + k * 3, -1, 2, 2, "#6a4a3a"); luz(-8, -5, 34, "#ff7a1a");
        M.ventana(8, -8, 5, 6, "#ff9a3a"); for (const [a, h2] of [[-26, 9], [-24, 7]]) { r(a, -12, 1, h2, "#e8ecf6"); r(a, -13 + h2, 1, 2, "#8a5a2b"); }
        r(12, -6, 14, 8, "#120c20"); r(13, -5, 12, 2, "#9aa0b0"); r(13, -5, 12, 1, "#e0e6f2"); r(11, -5, 2, 1, "#c8d0e0"); r(16, -3, 6, 2, "#5a6070"); r(15, -1, 8, 2, "#6a7080"); r(15, 1, 8, 1, "#3a3e4a"); // yunque
        r(14, 2, 10, 4, "#120c20"); r(15, 2, 8, 3, "#7a4f2a"); r(15, 2, 8, 1, "#b07a42"); M.barril(27, 5, 7, 8); r(28, -3, 5, 1, "#5ab8e8"); r(-36, -3, 8, 9, "#120c20"); r(-35, -2, 6, 7, "#3a2f36"); for (let k = 0; k < 5; k++) r(-35 + (k * 2) % 6, -3 - (k % 2), 2, 2, k % 2 ? "#1a1418" : "#4a3e48"); break; } // carbón
      case "muro": { // tramo de piedra con volumen: sombra, cara de sillares, adarve por arriba y almenas; sigue la curva del anillo
        const { bx, by } = L.o, len = Math.hypot(bx, by) || 1, ux = bx / len, uy = by / len;
        if (NIVEL_PUEBLO >= 4) { const N = NIVEL_PUEBLO > 4 ? "255,210,90" : "90,240,255"; for (let d = 0; d <= len; d++) { const px = Math.round(ux * d), py = Math.round(uy * d); r(px, py - 3, 2, 5, "#1a1838"); r(px, py - 3, 2, 1, "#6a78b0"); for (let h = 4; h < 24; h++) { g.fillStyle = `rgba(${N},${(h % 5 === 0 ? 0.55 : 0.2) * (1 - h / 40)})`; g.fillRect(x + px, y + py - h, 1, 1); } r(px, py - 24, 1, 1, `rgb(${N})`); } luz(bx / 2, by / 2 - 12, 20, `rgb(${N})`.replace(/rgb\((\d+),(\d+),(\d+)\)/, (_, a, b2, c) => "#" + [a, b2, c].map((v) => Number(v).toString(16).padStart(2, "0")).join(""))); break; }
        pintaMuro(g, x, y, bx, by, MURO_H, true, false);
        break; }
      case "torre_muro": { // torre redonda en píxeles nítidos: bandas de luz a sombra, sillares, almenas, aspilleras y banderín
        if (NIVEL_PUEBLO >= 4) { const c = NIVEL_PUEBLO > 4 ? "#ffd23f" : "#5af0ff"; sombra(-6, 1, 14, 6); caja(-6, 1, 12, 5, 3, "#3a4270", "#6a78b0"); cilindro(g, x - 3, y - 30, 6, 28, "#5a6694"); for (let k = 0; k < 4; k++) r(-3, -9 - k * 6, 6, 1, c); esfera(g, x, y - 33, 4, 4, c, 3, { contorno: false }); luz(0, -33, 30, c); break; } // pilón del escudo
        sombra(-8, 1, 24, 9); const H = 42, cols = ["#e4ddf6", "#cfc7e6", "#bdb4d8", "#b0a7cc", "#a59cc2", "#978eb6", "#8a81aa", "#7c7398", "#6e6588", "#5f5778"];
        r(-8, -H - 1, 16, H + 2, "#241c38"); // contorno
        r(-7, -H, 2, H, "#bdb4d8"); r(-5, -H, 3, H, "#e4ddf6"); r(-2, -H, 5, H, "#c4bbdc"); r(3, -H, 3, H, "#a59cc2"); r(6, -H, 1, H, "#857ca4"); // bandas planas: luz, medio, sombra
        for (let f = 1; f * 4 < H; f++) { for (let k = 0; k < 14; k++) r(-7 + k, -f * 4, 1, 1, "#7c7398"); for (let k = (f % 2) * 3 + 1; k < 14; k += 6) r(-7 + k, -f * 4 + 1, 1, 3, "#8a81aa"); }
        r(-7, -1, 14, 1, "#5a5078"); // zócalo
        r(-9, -H - 2, 18, 3, "#241c38"); r(-8, -H - 1, 16, 2, "#cfc7e6"); r(-8, -H - 1, 16, 1, "#e4ddf6"); // cornisa
        for (let k = 0; k < 4; k++) { r(-9 + k * 5, -H - 5, 4, 4, "#241c38"); r(-8 + k * 5, -H - 4, 2, 2, "#e4ddf6"); r(-6 + k * 5, -H - 4, 1, 2, "#a59cc2"); } // almenas
        r(-1, -33, 2, 6, "#241c38"); r(3, -24, 1, 5, "#241c38"); r(-1, -19, 2, 5, "#241c38"); r(-1, -10, 2, 4, "#241c38"); r(-1, -19, 1, 1, "#5f5778");
        r(5, -H - 15, 1, 10, "#3a2a20"); r(6, -H - 15, 5, 3, "#c42a3f"); r(6, -H - 15, 5, 1, "#ff6a7a"); r(10, -H - 14, 1, 2, "#8a1f2f"); break; }
      case "molino": { // torre redonda de piedra con balconada, capirote de tejas y sacos de harina (las aspas giran aparte, en −22)
        M.suelo(-15, 3, 34, 10); M.torreon(0, 3, 28, 12, "#c8bda6"); M.torreon(0, -9, 24, 12, "#d8ceb8"); M.torreon(0, -21, 20, 12, "#e2d9c4"); r(-15, -10, 30, 3, "#120c20"); r(-14, -9, 28, 1, "#c08a4a"); r(-14, -8, 28, 1, "#8a5a2b"); for (let k = -14; k < 14; k += 4) { r(k, -13, 1, 4, "#a8743a"); } r(-14, -14, 28, 1, "#d9a862");
        M.capirote(0, -33, 26, 16, "#b0563a"); r(-1, -52, 2, 4, "#8a5a2b"); r(1, -52, 5, 3, "#ffd23f"); M.puerta(0, 3, 7, 10, "#7a4f2a"); M.ventana(-2, -13, 4, 5, "#ffd98a", { arco: true }); M.ventana(-2, -25, 4, 4, "#ffd98a", { arco: true });
        for (const [a, b] of [[14, 5], [20, 6], [17, 0]]) { r(a - 1, b - 7, 8, 8, "#120c20"); r(a, b - 6, 6, 6, "#e8d8a8"); r(a, b - 6, 2, 6, "#fff4d0"); r(a + 4, b - 5, 2, 5, "#b8a474"); r(a + 2, b - 7, 2, 2, "#c89a5a"); } break; }
      case "panaderia": { // tahona de ladrillo encalado: toldo a rayas, escaparate con hogazas, rótulo y horno de barro encendido
        M.suelo(-29, 3, 62, 9); M.chimenea(-7, -30, 7, 13, "#a86048"); M.pared(-28, 3, 42, 25, "#f0dcb8", "encalado", { zocalo: 6, zcol: "#b8704a" }); M.vigas(-28, -11, 42, 11, 10, "#7a4f32"); M.tejado(-28, -22, 42, 14, "#d0683a");
        r(-25, -9, 18, 9, "#120c20"); r(-24, -8, 16, 7, "#ffd98a"); r(-24, -8, 16, 2, "#fff0c0"); for (const [a, k] of [[-23, "#c87f36"], [-19, "#e0a050"], [-15, "#b8702c"], [-11, "#e0a050"]]) { r(a, -4, 3, 3, k); r(a, -4, 2, 1, "#f8d08a"); } r(-24, -5, 16, 1, "#8a5a2b"); luz(-16, -5, 18, "#ffcf7a"); M.toldo(-26, -10, 20, 5, "#d8404a");
        M.puerta(2, 3, 8, 12, "#8a5a32"); M.ventana(8, -1, 4, 6, "#ffd98a", { flores: true }); M.letrero(-3, -14, 11, 6, "#f4e2b8"); r(-1, -18, 7, 3, "#c87f36"); r(-1, -18, 6, 1, "#f0b868"); for (const k of [0, 2, 4]) r(k, -17, 1, 1, "#8a5220");
        for (let k = 0; k < 15; k++) { const m = Math.round(Math.sqrt(1 - (k / 15) ** 2) * 10); r(23 - m - 1, 2 - k, m * 2 + 2, 1, "#120c20"); for (let i = -m; i < m; i++) r(23 + i, 2 - k, 1, 1, M.tn("#c07a52", (i < -m * 0.4 ? 0.22 : i > m * 0.4 ? -0.24 : 0) + ((k % 3 === 2 || (i + 40 + (k % 6 > 2 ? 3 : 0)) % 6 === 5) ? -0.2 : 0))); } r(19, -7, 9, 10, "#120c20"); r(20, -6, 7, 8, "#3a120a"); r(20, -2, 7, 4, "#ff7a1a"); r(21, -1, 5, 3, "#ffc23f"); r(22, 0, 3, 2, "#fff3c0"); r(17, 3, 13, 2, "#8a8294"); r(17, 3, 13, 1, "#c8c0d0"); luz(23, -1, 26, "#ff8a2a");
        M.cajon(-26, 8, 8, 5, ["#e0a050", "#c87f36"]); break; }
      case "taberna": { // posada de dos plantas con entramado, balcón con flores, faroles, rótulo con jarra y barriles
        M.suelo(-25, 3, 54, 10); M.chimenea(12, -44, 7, 10, "#8a5a50"); M.pared(-23, 3, 46, 20, "#a8826a", "piedra", { alero: 4 }); M.pared(-25, -17, 50, 17, "#f0dcb4"); M.vigas(-25, -17, 50, 17, 12, "#5a3822"); M.tejado(-25, -34, 50, 17, "#8a4438", { vuelo: 4 });
        for (const a of [-19, -4, 11]) M.ventana(a, -21, 7, 8, "#ffc45a", { flores: true, marco: "#5a3822" }); r(-26, -18, 52, 3, "#120c20"); r(-25, -17, 50, 1, "#b07a48"); r(-25, -16, 50, 1, "#6f4628");
        M.puerta(0, 3, 10, 14, "#7a4a2a", { luzC: "#ffb84a" }); M.ventana(-18, -2, 8, 8, "#ffb84a", { marco: "#5a3822" }); M.ventana(11, -2, 8, 8, "#ffb84a", { marco: "#5a3822" }); M.farol(-9, -6); M.farol(7, -6);
        r(24, -15, 11, 1, "#120c20"); r(24, -14, 10, 1, "#8a8a9a"); M.letrero(27, -3, 9, 8, "#c08a4a"); r(29, -9, 4, 5, "#ffd23f"); r(29, -10, 4, 2, "#ffffff"); r(33, -8, 1, 3, "#ffd23f");
        M.barril(-35, 5, 8, 9); M.barril(-31, -3, 7, 7); M.barril(27, 6, 8, 9); break; }
      case "capilla": { // piedra blanca, rosetón y vidrieras de colores, portada con arco y campanario con su campana (repica en −30)
        M.suelo(-24, 3, 54, 11); M.pared(-23, 3, 46, 22, "#ece4d4", "piedra", { zocalo: 4, zcol: "#a89c94" }); M.tejado(-23, -19, 46, 12, "#7a4a8a"); for (const a of [-24, 21]) { r(a - 1, -20, 5, 23, "#120c20"); r(a, -19, 3, 22, "#d8cebc"); r(a, -19, 1, 22, "#fffaf0"); r(a - 1, -23, 5, 4, "#c9a23a"); r(a, -26, 3, 3, "#ffe08a"); }
        M.pared(-10, 3, 20, 26, "#f6efe2", "piedra"); M.hastial(0, -23, 20, 9, "#f6efe2", "piedra", "#7a4a8a");
        M.pared(-6, -31, 12, 14, "#f6efe2", "piedra"); r(-4, -42, 8, 9, "#120c20"); r(-3, -41, 6, 8, "#2a2238"); r(-1, -41, 2, 2, "#8a5a2b"); r(-2, -39, 4, 4, "#e0b040"); r(-2, -39, 1, 4, "#fff0a0"); r(-3, -35, 6, 1, "#c98a1a"); M.capirote(0, -45, 16, 15, "#7a4a8a"); r(-2, -63, 4, 4, "#ffd23f"); r(-1, -65, 2, 8, "#ffd23f"); r(-3, -62, 6, 2, "#ffd23f"); r(-1, -62, 1, 1, "#ffffff"); luz(0, -61, 14, "#ffe08a");
        for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const d = i * i + j * j; if (d < 31) r(i, -17 + j, 1, 1, d > 21 ? "#120c20" : i === 0 || j === 0 || Math.abs(i) === Math.abs(j) ? "#4a3a5a" : ["#ff6a8a", "#ffd23f", "#6ab8ff", "#a87bff"][(i > 0 ? 1 : 0) + (j > 0 ? 2 : 0)]); } luz(0, -17, 22, "#ffcf9a");
        M.puerta(0, 3, 8, 12, "#7a3f2a"); for (const [a, k] of [[-19, 0], [13, 2]]) { r(a - 1, -13, 8, 13, "#120c20"); for (let j = 0; j < 11; j++) for (let i = 0; i < 6; i++) if (!(j === 0 && (i === 0 || i === 5))) r(a + i, -12 + j, 1, 1, i === 2 || i === 3 ? (j % 4 === 3 ? "#4a3a5a" : ["#ffe08a", "#ff8aa0", "#8ad0ff"][(j >> 2) + 0]) : j % 4 === 3 ? "#4a3a5a" : ["#7a5aff", "#ff6a9a", "#3fb8d8", "#ffb23f"][((j >> 2) + k + (i > 3 ? 1 : 0)) % 4]); luz(a + 3, -7, 14, k ? "#8ad0ff" : "#ff9ab8"); } break; }
      case "portal": for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; objeto(g, k % 3 ? "cristal" : "cristalG", x + Math.round(Math.cos(a) * 22), y + Math.round(Math.sin(a) * 9), luces); if (k > 6) break; } for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2; r(Math.round(Math.cos(a) * 16), Math.round(Math.sin(a) * 22) - 24, 2, 2, k % 2 ? "#7af0ff" : "#c06bff"); } luz(0, -24, 40, "#7af0ff"); break;
      case "estatua": { sombra(-14, 10, 34, 9); const S = spriteEstatua(); g.drawImage(S.cv, x - S.ax, y + 11 - S.ay); luz(11, -50, 26, "#7af0ff"); luz(0, -26, 30, "#ffd23f"); break; }
      case "hoguera_grande": sprC("hogueraG", 0, 12); luz(0, -8, 46, "#ffb23f"); break;
      case "casas": [[-30, -18], [4, -24], [-14, 16], [28, 12]].forEach(([a, b]) => casita(a, b, true, nocturnidad(Math.floor(envolver(x, PW) / T)) > 0.6)); break;
      case "muralla": for (let k = -7; k <= 7; k++) { if (Math.abs(k) < 2) continue; caja(k * 14 - 7, 58, 14, 10, 4, "#8f85a8", "#b8afcf"); r(k * 14 - 7, 44, 4, 4, "#8f85a8"); r(k * 14 + 1, 44, 4, 4, "#8f85a8"); } break;
      case "ciudad": [[-54, -26], [-18, -36], [20, -34], [56, -24], [-40, 24], [2, 30], [44, 26]].forEach(([a, b], i) => { const NO = nocturnidad(Math.floor(envolver(x, PW) / T)) > 0.6, H = 24 + (i % 3) * 11, pl = Math.floor((H - 3) / 11), col = NO ? ["#5f5890", "#6a5a9a", "#4f5a8e"][i % 3] : ["#eadfc4", "#c88a66", "#d8cdb8"][i % 3]; M.suelo(a - 14, b + 2, 29, 9); M.pared(a - 14, b + 2, 28, H, col, i % 3 === 1 ? "ladrillo" : "piedra", { zocalo: 4, zcol: "#8a8294" }); M.tejado(a - 14, b + 1 - H, 28, 12, NO ? "#4a3a86" : ["#c0523a", "#4a7f96", "#8a4a5a"][i % 3], { vuelo: 2 }); for (let f = 0; f < pl; f++) for (const q of [-11, -3, 6]) if (f || q !== -3) M.ventana(a + q, b - 4 - f * 11, 5, 6, NO ? "#ffcf7a" : "#9adcff", { flores: f === 1 }); M.puerta(a, b + 2, 6, 9); }); break;
      case "puerto_espacial": sprC("puerto", 0, 16); luz(39, -58, 16, "#ff4a5a"); luz(38, -42, 22, "#5fe8ff"); luz(-32, 0, 20, "#ffcf6a"); luz(0, 8, 24, "#ffd23f"); break;
      case "crater": // el cráter del meteorito, con su cristal que brilla
        for (let k = 0; k < 14; k++) { const w = Math.round(Math.sqrt(1 - ((k - 7) / 7.5) ** 2) * 22); r(-w, -6 + k, w * 2, 1, k < 3 ? "#5a4636" : k > 11 ? "#8a7058" : "#2a1f24"); }
        r(-24, 1, 4, 2, "#8a7058"); r(20, 0, 5, 2, "#8a7058"); r(-6, -14, 3, 3, "#6a5a4a"); r(10, 10, 3, 2, "#6a5a4a");
        objeto(g, "cristalG", x, y + 4, luces); luz(0, -2, 26, "#7af0ff"); break;
      // ── el barrio del palacio: la casa que cada recién llegado se construye (cimientos → en obras → cabaña) ──
      case "cimientos": { const VC = L.o?.fila ? claveCasa(x, y).v3 : 0, CB = ["#9a7450", "#a8604a", "#8f89a4"][VC]; M.suelo(-14, 5, 28, 5); r(-14, -7, 28, 12, "#120c20"); for (let j = 0; j < 10; j++) for (let i = 0; i < 26; i++) r(-13 + i, -6 + j, 1, 1, M.tn(j < 7 ? CB : "#8a8294", (j < 7 ? ((VC ? (i + (j >> 1) % 2 * 3) % 6 === 5 || j % 2 : i % 4 === 3) ? -0.3 : hash3(x + i, y + j, 191, 1) < 0.15 ? 0.14 : 0) : ((i + (j % 2) * 3) % 6 === 5 ? -0.3 : 0.05)) + (j === 0 || j === 7 ? 0.25 : 0))); for (const [a, b] of [[-14, -4], [12, -4], [-14, 5], [12, 5]]) { r(a - 1, b - 12, 4, 13, "#120c20"); r(a, b - 11, 2, 11, "#a8743a"); r(a, b - 11, 1, 11, "#dca868"); } break; }
      case "casa_obra": { // seis obras distintas, según la parcela: entramado, ladrillo a medio subir, piedra con andamio, troncos, encalada con lona y ladrillo con grúa
        const K = claveCasa(x, y), v = L.o?.fila ? (K.v5 + (K.q % 7 === 0 ? 5 : 0)) % 6 : 0, s2 = K.s, m = (a, w) => (s2 > 0 ? a : -a - w), hueco = (b = 2) => { r(-3, b - 9, 6, 9, NG); r(-2, b - 8, 4, 8, "#3a2618"); r(-2, b - 8, 4, 1, "#5e3c1c"); }, palo = (a, b, h) => { r(a - 1, b - h, 3, h, NG); r(a, b - h + 1, 1, h - 1, "#dca868"); }, viga = (a, b, w) => { r(a - 1, b, w + 2, 3, NG); r(a, b + 1, w, 1, "#dca868"); };
        M.suelo(-12, 2, 25, 6);
        if (v === 0) { M.pared(-12, 2, 24, 12, "#b98a56", "madera", { zocalo: 3, zcol: "#a89c90", alero: 0 }); hueco(); for (const a of [-12, -4, 4, 11]) palo(a, -9, 13); viga(-12, -22, 25); for (let k = 0; k < 11; k++) { r(m(-11 + k, 1), -22 - k * 0.6 | 0, 1, 2, "#a8743a"); } }
        else if (v === 1) { const e = [18, 18, 14, 14, 11, 11]; for (let k = 0; k < 6; k++) M.pared(m(-12 + k * 4, 4), 2, 4, e[k], "#b0604a", "ladrillo", { zocalo: 2, zcol: "#8a8294", alero: 0 }); hueco(); r(m(-9, 4), -11, 4, 5, NG); r(m(-8, 2), -10, 2, 3, "#5a86a8"); palo(m(9, 1), 2, 24); viga(m(-1, 13), -14, 13); r(m(4, 4), -17, 4, 3, "#b0604a"); r(m(4, 4), -17, 4, 1, "#e0906a"); }
        else if (v === 2) { M.pared(-12, 2, 24, 16, "#b0a68e", "piedra", { zocalo: 3, zcol: "#7f7890", alero: 0 }); hueco(); for (const a of [-9, 5]) { r(a - 1, -11, 6, 6, NG); r(a, -10, 4, 4, "#2a2238"); } for (const a of [-13, 0, 12]) palo(a, 3, 27); viga(-13, -9, 26); viga(-13, -20, 26); for (let k = 0; k < 9; k++) r(m(3 + k, 1), -10 - k, 1, 1, "#c08a54"); }
        else if (v === 3) { for (let k = 0; k < 6; k++) { r(-14, -1 - k * 3, 28, 4, NG); r(-13, k * -3, 26, 2, k % 2 ? "#8a5f34" : "#9a6c3c"); r(-13, k * -3, 26, 1, "#c89858"); for (const a of [-13, 11]) { r(a, k * -3, 2, 2, "#e8c890"); } } hueco(); for (let k = 0; k < 10; k++) { r(-13 + k, -17 - k, 2, 2, "#a8743a"); r(11 - k, -17 - k, 2, 2, "#7a4f26"); } r(-1, -27, 2, 2, "#dca868"); }
        else if (v === 4) { M.pared(-12, 2, 24, 15, "#e4d8be", "piedra", { zocalo: 3, zcol: "#8a8294", alero: 0 }); hueco(); r(m(5, 5), -9, 5, 5, NG); r(m(6, 3), -8, 3, 3, "#9adcff"); for (let k = 0; k < 9; k++) { const w = 26 - k * 2; r(-w / 2 - 1, -14 - k, w + 2, 1, NG); r(-w / 2, -14 - k, w, 1, k < 2 ? "#2a5f98" : "#3a80c4"); for (let i = 3; i < w; i += 6) r(-w / 2 + i, -14 - k, 2, 1, "#6ab0ee"); } r(-13, -13, 1, 6, "#e8d8b0"); r(12, -13, 1, 6, "#e8d8b0"); }
        else { M.pared(-12, 2, 24, 13, "#8f6a5a", "ladrillo", { zocalo: 3, zcol: "#6a6478", alero: 0 }); hueco(); for (const a of [-9, 5]) { r(a - 1, -9, 6, 5, NG); r(a, -8, 4, 3, "#ffcf7a"); } const a = m(9, 2); r(a - 1, -34, 4, 36, NG); r(a, -33, 2, 35, "#e0a020"); for (let k = -32; k < 2; k += 4) r(a, k, 2, 1, "#8a5a10"); r(m(-11, 24), -35, 24, 3, NG); r(m(-10, 22), -34, 22, 1, "#ffd23f"); r(m(-8, 1), -32, 1, 9, "#d8d8e0"); r(m(-11, 7), -24, 7, 4, NG); r(m(-10, 5), -23, 5, 2, "#b0604a"); }
        break; }
      case "cabana": if (NIVEL_PUEBLO >= 2) { casaEra(0, 0); break; } casita(0, 0, false, false); break;
      // ── la ciudad que crece sola con los habitantes: tiendas → casas → edificios ──
      case "tienda_dia": tienda(0, 0, (x + y) % 2 ? "#f2ead2" : "#e8c070", "#c98c2e"); break;
      case "tienda_noche": tienda(0, 0, (x + y) % 2 ? "#3b2a5a" : "#2a3f6a", "#6a3fa0"); break;
      case "casa_dia": if (NIVEL_PUEBLO >= 3) { casaEra(0, 0); break; } casita(0, 0, true, false); break;
      case "casa_noche": if (NIVEL_PUEBLO >= 3) { casaEra(0, 0); break; } casita(0, 0, true, true); break;
      case "bloque_dia": { if (NIVEL_PUEBLO >= 3) { casaEra(0, 0); break; } const NO = false, pl = 2 + ((x * 7 + y) % 2), H = pl * 11 + 3; M.suelo(-12, 2, 25, 8); M.pared(-12, 2, 24, H, NO ? "#5f5890" : (x + y) % 2 ? "#eadfc4" : "#c88a66", (x + y) % 2 ? "piedra" : "ladrillo", { zocalo: 4, zcol: NO ? "#4a4470" : "#a89c90" }); M.tejado(-12, 1 - H, 24, 10, NO ? "#4a3a86" : "#b8583a", { vuelo: 2 }); for (let f = 0; f < pl; f++) for (const a of [-9, 4]) if (f || a > 0) M.ventana(a, -4 - f * 11, 5, 6, NO ? "#ffcf7a" : "#9adcff", { flores: f === 1, enc: true }); M.puerta(-6, 2, 6, 9, NO ? "#5a3a7a" : "#7a4a2a"); break; }
      case "bloque_noche": { if (NIVEL_PUEBLO >= 3) { casaEra(0, 0); break; } const NO = true, pl = 2 + ((x * 7 + y) % 2), H = pl * 11 + 3; M.suelo(-12, 2, 25, 8); M.pared(-12, 2, 24, H, NO ? "#5f5890" : (x + y) % 2 ? "#eadfc4" : "#c88a66", (x + y) % 2 ? "piedra" : "ladrillo", { zocalo: 4, zcol: NO ? "#4a4470" : "#a89c90" }); M.tejado(-12, 1 - H, 24, 10, NO ? "#4a3a86" : "#b8583a", { vuelo: 2 }); for (let f = 0; f < pl; f++) for (const a of [-9, 4]) if (f || a > 0) M.ventana(a, -4 - f * 11, 5, 6, NO ? "#ffcf7a" : "#9adcff", { flores: f === 1, enc: true }); M.puerta(-6, 2, 6, 9, NO ? "#5a3a7a" : "#7a4a2a"); break; }
      case "ruinas":
        [[-30, -10], [-18, -14], [-6, -16], [6, -16], [18, -14]].forEach(([a, b], i) => objeto(g, i % 2 ? "columnaRota" : "columna", x + a, y + b, luces));
        sombra(-14, 22, 28, 6); caja(-14, 22, 28, 16, 4, "#4a4566", "#6a6585"); r(-9, 9, 18, 12, "#1a1528"); r(-2, 12, 4, 4, "#5fe8ff"); r(-1, 13, 1, 1, "#ffffff"); luz(0, 14, 18, "#5fe8ff"); // puerta sellada
        break;
    }
  }

  // ── lo que no se pisa: el dibujo de cada edificio, en rectángulos [x0, y0, x1, y1] desde su centro ──
  // (la gente se pinta siempre encima: si sus pies caen dentro, parece que atraviesa el edificio)
  const TIENDA = (a, b) => [a - 12, b - 14, a + 12, b + 1], CAJA = (dx, dy, w, h, p) => [dx - 1, dy - h - p - 1, dx + w + p + 1, dy + 1];
  const FUEGO = (a, b) => [a - 6, b - 8, a + 6, b + 1], OBJ_ = (a, b, w = 7, h = 18) => [a - w, b - h, a + w, b + 1];
  function solidosDe(id) {
    switch (id) {
      case "palacio": return [[-50, -62, 52, 8], [-49, -22, -43, 8], [45, -22, 55, 8], ...(TESORO > 0 ? [[59, 2, 92, 17]] : [])]; // y el cofre del Tesoro
      case "dia": return [...SITIOS_DIA.map(([a, b]) => TIENDA(a, b)), [-16, -14, 16, 11], FUEGO(0, 32), [-9, -26, 9, -15]];
      case "puerto": return [[-37, -20, 38, 11]];
      case "oasis": return [[-10, -1, 10, 8], OBJ_(-14, -2, 6, 22), OBJ_(16, 2, 6, 22)];
      case "noche": return [...SITIOS_NOCHE.map(([a, b]) => TIENDA(a, b)), ...[[-18, 6], [18, 6], [-72, 4], [72, 4]].map(([a, b]) => [a - 3, b - 13, a + 4, b + 1]), FUEGO(0, 32)];
      case "cristal": return [OBJ_(0, -2, 8, 22), OBJ_(-16, 6, 8, 22), OBJ_(14, 4)];
      case "pantano": return [OBJ_(0, 0, 9, 22), OBJ_(-18, 8, 9, 22), OBJ_(14, 6)];
      case "ruinas": return [...[[-30, -10], [-18, -14], [-6, -16], [6, -16], [18, -14]].map(([a, b]) => OBJ_(a, b, 4, 22)), CAJA(-14, 22, 28, 16, 4)];
      case "colonia_dia": case "colonia_noche": return [TIENDA(0, -14), TIENDA(-26, -2), TIENDA(26, -2), FUEGO(0, 12), [-33, 7, -27, 15], [27, 7, 33, 15], [44, -6, 52, 1]];
      case "mercado": return [[-50, -20, -18, 4], [-16, -29, 18, -5], [18, -20, 52, 4]];
      case "torre_magia": return [[-24, -44, 24, 4]];
      case "cueva": return [[-50, -34, -14, 4], [14, -34, 50, 4], [-46, -40, 46, -6]];
      case "campo_super": return CAMPO_S.solidos();
      case "doma": return CAMPO_D.solidos();
      case "faro": return [[-22, -44, 23, 6]];
      case "nave_varada": return [[-50, -20, 42, 11]];
      case "cuartel": { const { A, B, cy, puerta } = CUARTEL, R = []; for (let k = 0; k < 140; k++) { const a = k / 140 * 6.283, c = Math.cos(a), q = Math.sin(a), X = Math.sign(c) * Math.abs(c) ** 0.625 * (A + 2), Y = cy + Math.sign(q) * Math.abs(q) ** 0.625 * (B + 2); if (Y > cy && Math.abs(X) < puerta + 3) continue; R.push([X - 1, Y - 3, X + 1, Y + 1]); }
        for (let X = -A + 18; X <= A - 18; X += 6) { R.push([X, cy - B - 4, X + 4, cy - B + 1]); if (Math.abs(X + 2) > puerta + 4) R.push([X, cy + B - 1, X + 4, cy + B + 2]); }
        return [...R, [-28, cy - B, 28, cy - B + 16], [-A + 16, cy - 26, -A + 38, cy - 17], [42, cy - B + 17, 78, cy - B + 27], [A - 22, cy - 13, A - 18, cy - 9], [A - 20, cy + 27, A - 16, cy + 31], [-A + 30, cy + 31, -A + 38, cy + 35]]; }
      case "aliens": { const F = ALIEN_FASE, R = [[-84, -12, 0, 23], [15, 20, 29, 28], [33, 12, 47, 20]]; // la nave estrellada y las cápsulas; lo demás según lo que ya han levantado
        if (F >= 1) R.push([-16, -46, 40, -15]);
        if (F >= 2) R.push([57, -4, 71, 2]);
        if (F >= 3) R.push([-54, -54, -18, -30]);
        if (F >= 4) R.push([59, 20, 89, 40]);
        if (F >= 5) R.push([-93, -28, -63, -18]);
        if (F >= 6) for (const [a, b] of [[-90, 40], [86, -10], [-18, 66]]) R.push([a - 2, b - 3, a + 3, b + 1]);
        return R; }
      case "invernadero": return [[-32, -26, 32, 5]];
      case "forja": return [[-31, -36, 27, 5]];
      case "capilla": return [[-26, -36, 25, 4]];
      case "muro": return [[-1, -2, 1, 0]];
      case "torre_muro": return [[-8, -6, 8, 2]];
      case "molino": return [[-15, -36, 15, 4], [13, -8, 28, 7]];
      case "mina": return [[-36, -28, 11, 3], [9, -4, 25, 7], [52, -6, 68, 3]];
      case "cantera": return [[-36, -32, 17, 4], [-36, 4, -12, 15], [52, -6, 68, 3]];
      case "aserradero": return [[-44, -26, 15, 5], [52, -6, 68, 3]];
      case "extractor": return [[-25, -36, 32, 10], [52, -6, 68, 3]];
      case "fundicion": return [[-43, -28, 15, 11], [52, -6, 68, 3]];
      case "ladrilleria": return [[-46, -22, 16, 13], [52, -6, 68, 3]];
      case "carpinteria": return [[-43, -28, 15, 5], [52, -6, 68, 3]];
      case "taller_cristal": return [[-37, -26, 18, 5], [52, -6, 68, 3]];
      case "ensambladora": return [[-41, -36, 17, 5], [52, -6, 68, 3]];
      case "panaderia": return [[-29, -36, 34, 5], [-27, 2, -16, 9]];
      case "taberna": return [[-37, -46, 37, 6]];
      case "granja": return [[26, -20, 67, 21], [-41, -2, -35, 4]];
      case "portal": return [[-28, -48, 28, 12]];
      case "estatua": return [[-17, -34, 19, 11]];
      case "hoguera_grande": return [[-21, -8, 21, 14]];
      case "casas": return [[-45, -44, -15, -15], [-11, -50, 19, -21], [-29, -10, 1, 19], [13, -14, 43, 15]];
      case "muralla": return [[-106, 40, -17, 59], [20, 40, 109, 59]];
      case "ciudad": return [[-54, -26], [-18, -36], [20, -34], [56, -24], [-40, 24], [2, 30], [44, 26]].map(([a, b]) => [a - 16, b - 28, a + 16, b + 4]);
      case "puerto_espacial": return [[-56, -24, 56, 17]];
      case "tienda_dia": case "tienda_noche": return [TIENDA(0, 0)];
      case "cimientos": return [[-14, -9, 14, 5]];
      case "crater": return [[-20, -8, 20, 8]];
      case "casa_obra": return [[-13, -24, 13, 3]]; case "cabana": return [NIVEL_PUEBLO >= 3 ? [-11, -30, 13, 2] : [-13, -28, 13, 3]];
      case "casa_dia": case "casa_noche": return [NIVEL_PUEBLO >= 3 ? [-11, -30, 13, 2] : [-13, -28, 13, 3]];
      case "bloque_dia": case "bloque_noche": return [NIVEL_PUEBLO >= 3 ? [-11, -30, 13, 2] : [-13, -36, 13, 3]];
      default: return [];
    }
  }

  // ── el fondo por trozos ──
  // detalle fino de cada baldosa de tierra: transición tramada con el bioma vecino, granos, piedrecitas y marcas propias
  function detalleSuelo(m, g, b, n, c, tx, ty, X, Y, seed, suave) {
    const H = (k) => hash3(tx, ty, 300 + k, seed), px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(X + x, Y + y, w, h); };
    const tinte = (k, a) => css(mezclaA(c, k > 0 ? [255, 255, 255] : OSCURO, a)), dia = n < 0.5;
    // borde con el bioma de arriba y el de la izquierda: tramado de 2 píxeles en vez de corte recto
    // (por los cuatro lados y 4 píxeles hacia dentro, cada vez más ralo: la linde se deshace en motas)
    for (const [dx, dy] of []) { // (23-12) la linde ya la deshace baseFina píxel a píxel: este tramado recto por baldosas sobra
      const ob = bioEn(m, tx + dx, ty + dy); if (ob === b || ob === "agua" || ob === "hondo" || b === "lava") continue;
      g.fillStyle = css(mezclaA(c, suave(tx + dx, ty + dy), 0.75));
      for (let i = 0; i < T; i++) for (let j = 0; j < 4; j++) if (hash3(tx * 8 + i, ty * 8 + j, 310 + dx * 2 + dy, seed) < [0.62, 0.4, 0.22, 0.1][j]) { const a = dy ? i : (dx < 0 ? j : T - 1 - j), bb = dy ? (dy < 0 ? j : T - 1 - j) : i; g.fillRect(X + a, Y + bb, 1, 1); }
    }
    // granos sueltos claros y oscuros
    for (let q = 0; q < 4; q++) { const h = H(q); px(((h * 61) | 0) % T, ((h * 233) | 0) % T, 1, 1, tinte(h < 0.5 ? -1 : 1, 0.13)); }
    const h = H(9), h2 = H(10);
    if (b === "arena" && dia) {
      if (((tx + ty * 3) & 3) === 0 || h < 0.18) for (let i = 0; i < T; i++) { const yy = 3 + Math.round(Math.sin((tx * T + i) / 3 + ty * 1.7) * 1.2); px(i, yy, 1, 1, tinte(1, 0.16)); px(i, yy + 1, 1, 1, tinte(-1, 0.1)); } // ondas de la duna
      if (h2 < 0.07) { const x = 1 + ((h2 * 500) | 0) % 5, y = 2 + ((h2 * 900) | 0) % 4; px(x, y, 2, 1, "#a87a3a"); px(x, y, 1, 1, "#d8a868"); } // piedrecita
    } else if (b === "arena") {
      if (h < 0.2) px(((h * 300) | 0) % 7, ((h * 700) | 0) % 6, 2, 1, tinte(1, 0.14)); // musgo
      if (h2 < 0.05) px(((h2 * 900) | 0) % 7, ((h2 * 400) | 0) % 7, 1, 1, "#7ac8ff"); // brillo de rocío
    } else if (b === "oasis" || b === "pradera") {
      for (let q = 0; q < 3; q++) { const hq = H(20 + q); if (hq < 0.6) px(((hq * 77) | 0) % T, 1 + ((hq * 311) | 0) % 6, 1, 2, tinte(-1, 0.18)); }
      if (h2 < (b === "oasis" ? 0.08 : 0.04)) { const x = 1 + ((h2 * 500) | 0) % 6, y = 1 + ((h2 * 900) | 0) % 6; px(x, y, 1, 1, ["#ff8ac8", "#ffe14a", "#ffffff"][((h2 * 3000) | 0) % 3]); } // florecita
    } else if (b === "roca") {
      if (h < 0.22) { let x = ((h * 300) | 0) % 5, y = 1 + ((h * 900) | 0) % 3; for (let i = 0; i < 4; i++) { px(x, y, 1, 1, tinte(-1, 0.25)); x++; if (hash3(tx, ty, 330 + i, seed) < 0.5) y++; } } // grieta
      if (h2 < 0.15) px(((h2 * 300) | 0) % 6, ((h2 * 700) | 0) % 6, 2, 1, tinte(1, 0.18));
    } else if (b === "sal") {
      if (h < 0.35) { px(0, ((h * 90) | 0) % T, T, 1, tinte(-1, 0.07)); px(((h * 60) | 0) % T, 0, 1, T, tinte(-1, 0.07)); } // costras
    } else if (b === "pantano") {
      if (h < 0.18) { const x = ((h * 300) | 0) % 5, y = 1 + ((h * 900) | 0) % 5; px(x, y, 3, 2, tinte(-1, 0.22)); px(x + 1, y, 1, 1, tinte(1, 0.2)); } // charquito
    } else if (b === "cristal") {
      if (h < 0.1) px(((h * 300) | 0) % 7, ((h * 700) | 0) % 7, 1, 1, dia ? "#fff6c8" : "#9ad8ff"); // astilla de cristal
    } else if (b === "hielo") {
      if (h < 0.2) px(((h * 300) | 0) % 6, ((h * 700) | 0) % 7, 2, 1, "#ffffff");
    } else if (b === "ceniza") { // copos de ceniza y alguna brasa
      for (let q = 0; q < 3; q++) { const hq = H(50 + q); if (hq < 0.5) px(((hq * 77) | 0) % T, ((hq * 311) | 0) % T, 1, 1, q ? "#b8b0a8" : "#4a4248"); }
      if (h2 < 0.04) px(((h2 * 900) | 0) % 7, ((h2 * 400) | 0) % 7, 1, 1, "#ff7a2a");
    } else if (b === "volcan") { // grietas que brillan y ceniza
      if (h < 0.3) { let x = ((h * 300) | 0) % 5, y = 1 + ((h * 900) | 0) % 4; for (let i = 0; i < 4; i++) { px(x, y, 1, 1, i === 1 || i === 2 ? "#ff6a1a" : tinte(-1, 0.35)); x++; if (hash3(tx, ty, 340 + i, seed) < 0.5) y++; } }
      if (h2 < 0.25) px(((h2 * 300) | 0) % 7, ((h2 * 700) | 0) % 7, 1, 1, "#8a8090");
    } else if (b === "lava") { // costra oscura que flota y burbujas amarillas
      if (h < 0.4) px(((h * 300) | 0) % 5, ((h * 900) | 0) % 6, 3, 2, "#7a2a10");
      if (h2 < 0.35) px(((h2 * 300) | 0) % 7, ((h2 * 700) | 0) % 7, 1, 1, "#ffe14a");
    } else if (b === "acido") { // burbujitas y charcos
      if (h < 0.25) { const x = ((h * 300) | 0) % 5, y = 1 + ((h * 900) | 0) % 5; px(x, y, 3, 2, tinte(-1, 0.25)); px(x + 1, y, 1, 1, "#f0ffa0"); }
      if (h2 < 0.12) px(((h2 * 300) | 0) % 7, ((h2 * 700) | 0) % 7, 1, 1, "#ffffff");
    } else if (b === "dunas") { // ondas del viento
      if (((tx + ty * 3) & 3) === 0 || h < 0.2) for (let i = 0; i < T; i++) { const yy = 3 + Math.round(Math.sin((tx * T + i) / 2.5 + ty * 1.3) * 1.3); px(i, yy, 1, 1, tinte(1, 0.2)); px(i, yy + 1, 1, 1, tinte(-1, 0.14)); }
    } else if (b === "hongos") { // esporas que brillan
      if (h < 0.18) px(((h * 300) | 0) % 7, ((h * 700) | 0) % 7, 1, 1, dia ? "#e0f8ff" : "#5fe8ff");
      if (h2 < 0.2) px(((h2 * 300) | 0) % 6, ((h2 * 700) | 0) % 7, 2, 1, tinte(-1, 0.2));
    } else if (b === "selva") { // hojarasca
      for (let q = 0; q < 2; q++) { const hq = H(40 + q); if (hq < 0.5) px(((hq * 77) | 0) % T, ((hq * 311) | 0) % 7, 2, 1, q ? "#8a2a6a" : tinte(1, 0.2)); }
    } else if (b === "yermo") { // tierra agrietada, con venas de veneno que brillan
      const v = (x, y) => Math.abs(fbm(tx + x / T, ty + y / T, seed + 142, 9, 2) - 0.5); let vena = false;
      if (v(4, 4) < 0.06) for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const q = v(i, j); if (q < 0.007) { px(i, j, 1, 1, hash3(tx * T + i, ty * T + j, 143, seed) < 0.3 ? "#d8ff9a" : "#5ae05a"); vena = true; } else if (q < 0.013) px(i, j, 1, 1, "#1f7a3e"); else if (q < 0.02) px(i, j, 1, 1, "#2a1c2c"); }
      if (!vena && h < 0.32) { let x = ((h * 300) | 0) % 5, y = 1 + ((h * 900) | 0) % 5; for (let i = 0; i < 5; i++) { px(x, y, 1, 1, tinte(-1, 0.42)); px(x, y + 1, 1, 1, tinte(1, 0.12)); x++; if (hash3(tx, ty, 340 + i, seed) < 0.55) y += hash3(tx, ty, 350 + i, seed) < 0.5 ? 1 : -1; } }
      if (h2 < 0.1) px(((h2 * 900) | 0) % 6, ((h2 * 4000) | 0) % 7, 2, 1, "#d8ceb0"); else if (h2 < 0.16) px(((h2 * 900) | 0) % 6, ((h2 * 4000) | 0) % 7, 1, 1, "#a02a3a"); // astillas de hueso
    } else if (b === "alien") {
      if (h < 0.06) px(((h * 300) | 0) % 6, ((h * 700) | 0) % 6, 1, 1, ["#ffe14a", "#ff8ac8", "#ffffff"][((h * 3000) | 0) % 3]); // florecitas raras
    }
  }

  // Los caminos en un trozo: a cada píxel, su distancia al centro (d) y lo recorrido (s). De tierra (rodadas, cantos, borde
  // comido por la hierba), empedrados cuando son viejos y puentes de tablas sobre el agua, con su sombra.
  function pintaCaminos(g, caminos, X0, Y0, m, seed, suave, luces) {
    const D = new Float32Array(CH * CH).fill(9), S = new Float32Array(CH * CH), Q = new Int16Array(CH * CH).fill(-1); let hay = false;
    caminos.lista.forEach((c, q) => { const R = Math.ceil(c.w / 2 + 2); for (const off of [-PW, 0, PW]) { if (c.x1 + off < X0 - R || c.x0 + off > X0 + CH + R || c.y1 < Y0 - R || c.y0 > Y0 + CH + R) continue;
      for (let i = 0; i < c.pts.length; i++) { const px = c.pts[i][0] + off - X0, py = c.pts[i][1] - Y0; if (px < -R || py < -R || px > CH + R || py > CH + R) continue; hay = true;
        for (let y = Math.max(0, Math.floor(py - R)); y <= Math.min(CH - 1, py + R); y++) for (let x = Math.max(0, Math.floor(px - R)); x <= Math.min(CH - 1, px + R); x++) {
          const d = Math.hypot(x + 0.5 - px, y + 0.5 - py) / (c.w / 2), k = y * CH + x; if (d < D[k]) { D[k] = d; S[k] = i * 2; Q[k] = q; } } } } });
    if (!hay) return;
    const P1 = (x, y, c) => { g.fillStyle = c; g.fillRect(X0 + x, Y0 + y, 1, 1); }, agua = (x, y) => { const b = bioEn(m, Math.floor((X0 + x) / T), Math.floor((Y0 + y) / T)); return b === "agua" || b === "hondo"; };
    const vistas = new Set(), tierra = new Map(), colorDe = (tx, ty) => { const k = tx + "," + ty; let c = tierra.get(k); if (!c) { const n = nocturnidad(tx); c = { c: mezclaA(suave(tx, ty), mezclaA([164, 116, 70], [84, 74, 112], n), 0.62), p: mezclaA([176, 164, 158], [112, 112, 150], n) }; tierra.set(k, c); } return c; };
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) if (Q[y * CH + x] >= 0 && D[y * CH + x] < 1 && agua(x, y)) { g.fillStyle = "rgba(6,8,30,.4)"; g.fillRect(X0 + x + 1, Y0 + y + 3, 1, 1); }
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
      const k = y * CH + x, d = D[k]; if (Q[k] < 0) continue; const C = caminos.lista[Q[k]], wx = X0 + x, wy = Y0 + y, h = hash3(wx, wy, 210, seed), s2 = S[k];
      if (agua(x, y)) { if (d > 1.12) continue; // puente: tablas atravesadas y barandilla
        const tabla = Math.floor(s2 / 4), junta = s2 % 4 < 1.1, tono = hash3(tabla, Q[k], 211, seed), poste = s2 % 24 < 2.2;
        P1(x, y, d > 0.86 ? (poste ? "#e0b070" : "#4a2f1a") : junta ? "#4a2f1a" : css(mezclaA([150, 102, 58], tono < 0.5 ? OSCURO : [255, 255, 255], 0.05 + 0.16 * h * tono + (d > 0.7 ? 0.12 : 0)))); continue; }
      if (NIVEL_PUEBLO >= 3 && (C.piedra || C.w < 7)) { if (d > 1.02) continue; const E = NIVEL_PUEBLO, ancha = C.w >= 9, eje = d < (ancha ? 0.16 : 0.2);
        const base = E === 3 ? [70, 68, 80] : E === 4 ? [30, 28, 54] : [206, 214, 232], filo = E === 3 ? [158, 154, 160] : E === 4 ? (ancha ? [90, 240, 255] : [255, 90, 216]) : [255, 210, 63]; // asfalto, neón o placas blancas
        let c = mezclaA(base, h < 0.5 ? OSCURO : [255, 255, 255], Math.abs(h - 0.5) * 0.12); if (s2 % 12 < 1) c = mezclaA(c, OSCURO, 0.3);
        if (d > 0.8) c = filo; else if (E >= 4 && d > 0.55) c = mezclaA(c, filo, 0.3); else if (eje && C.w > 4) { if (E === 3 && ancha && s2 % 12 < 6) c = [255, 210, 63]; if (E >= 4 && s2 % 16 < 9) c = E === 4 ? [190, 200, 255] : [63, 216, 240]; }
        P1(x, y, css(c)); if (E >= 4 && ancha && d > 0.9 && s2 % 40 < 1 && !vistas.has(Q[k] + "|" + s2) && vistas.add(Q[k] + "|" + s2)) luces.push({ x: wx, y: wy, r: 15, c: E === 4 ? "#5af0ff" : "#ffd23f" }); continue; }
      const borde = 0.86 + (fbm(wx, wy, seed + 212, 5, 2) - 0.5) * 0.7; if (d > borde + 0.2) continue;
      const co = colorDe(Math.floor(wx / T), Math.floor(wy / T));
      if (C.piedra) { // adoquines a hiladas alternas, con luz arriba a la izquierda y junta oscura
        if (d > 1.02) continue; const fila = Math.floor(wy / 3), xx = wx + (fila % 2 ? 2 : 0), jx = envolver(xx, 5), jy = envolver(wy, 3), v = hash3(Math.floor(xx / 5), fila, 213, seed);
        P1(x, y, css(d > 0.86 ? mezclaA(co.p, OSCURO, 0.5) : jx === 4 || jy === 2 ? mezclaA(co.p, OSCURO, 0.42) : mezclaA(mezclaA(co.p, OSCURO, v * 0.18), [255, 255, 255], jy === 0 ? 0.24 : jx === 0 ? 0.12 : 0))); continue; }
      if (d > borde) { if (h < 0.55) P1(x, y, css(mezclaA(co.c, OSCURO, 0.24))); continue; } // la linde, deshilachada
      let c = co.c; const rodada = C.w >= 7 && Math.abs(d - 0.48) < 0.13;
      c = mezclaA(c, OSCURO, rodada ? 0.2 : d > borde - 0.16 ? 0.16 : 0); if (!rodada && d < 0.3) c = mezclaA(c, [255, 236, 200], 0.12);
      c = mezclaA(c, h < 0.5 ? OSCURO : [255, 255, 255], Math.abs(h - 0.5) * 0.14); P1(x, y, css(c));
      if (h > 0.988) { g.fillStyle = css(mezclaA(co.p, [255, 255, 255], 0.2)); g.fillRect(wx, wy, 2, 1); g.fillStyle = css(mezclaA(co.p, OSCURO, 0.5)); g.fillRect(wx, wy + 1, 2, 1); } // cantos
    }
    for (const [fx, fy] of caminos.faroles) for (const off of [-PW, 0, PW]) { const x = fx + off; if (x < X0 - 12 || x > X0 + CH + 12 || fy < Y0 - 4 || fy > Y0 + CH + 18) continue; // farolillos de la cara de noche
      const r = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, fy + b, w, h); }; r(0, 0, 6, 1, "rgba(10,6,24,.35)"); r(-1, -12, 3, 13, "#120c20"); r(0, -11, 1, 11, "#8a6a4a"); r(-3, -17, 7, 6, "#120c20"); r(-2, -16, 5, 4, "#ffb23f"); r(-1, -15, 3, 2, "#ffe9a0"); r(-2, -18, 5, 1, "#5a4a6a"); luces.push({ x, y: fy - 14, r: 20, c: "#ffb23f" }); }
  }
  function pintor(m, seed, obras = [], caminos = { lista: [], faroles: [], tiles: null }) {
    const OBRAS = obras.map((o) => { const L = LUGARES[o.lugar]; return { ...o, x: o.x ?? L.x + (o.dx || 0), y: o.y ?? L.y + (o.dy || 0) }; });
    const OBRAS_Y = [...OBRAS].sort((a, b) => a.y - b.y); // las de atrás primero
    // el museo con sus vitrinas y la fila de monumentos no son obras: su sitio también va limpio (22-12: «hay un árbol por debajo»)
    const PAL_T = LUGARES_T.find((L) => L.id === "palacio"), enMuseo = (tx, ty) => { const dx = ((tx * T - PAL_T.tx * T + PW * 1.5) % PW) - PW / 2, dy = ty * T - PAL_T.ty * T; return (dx > MUSEO_DX - 60 && dx < MUSEO_DX + 60 && dy > -58 && dy < 78) || (dx < -48 && dx > -120 - PASO_MON * 6 && dy > -8 && dy < 82); };
    const cercaDeObra = (tx, ty) => enMuseo(tx, ty) || (caminos.tiles && caminos.tiles[Math.min(MH - 1, ty) * MW + envolver(tx, MW)]) || OBRAS.some((o) => { if (o.tipo === "doma") return distX(tx * T, o.x, PW) < 112 && ty * T - o.y > -112 && ty * T - o.y < 22; if (o.tipo === "cueva") return distX(tx * T, o.x, PW) < 74 && ty * T - o.y > -74 && ty * T - o.y < 34; if (o.tipo === "campo_super") return distX(tx * T, o.x, PW) < CAMPO_S.A + 20 && ty * T - o.y > -2 * CAMPO_S.B - 52 && ty * T - o.y < 30; if (o.tipo === "cuartel") return distX(tx * T, o.x, PW) < CUARTEL.A + 22 && ty * T - o.y > -2 * CUARTEL.B - 52 && ty * T - o.y < 34; const [rx, ry] = o.tipo === "muro" ? [24, 34] : o.auto ? [27, 36] : [72, 62]; return distX(tx * T, o.x, PW) < rx && (o.tipo === "muro" ? ty * T - o.y > -62 && ty * T - o.y < 30 : Math.abs(ty * T - o.y + 6) < ry); }) || (caminos.claros || []).some((m2) => distX(tx * T, m2.x + m2.bx / 2, PW) < 24 && ty * T - m2.y > -62 && ty * T - m2.y < 30); // por donde va a pasar la muralla no crece nada
    const cache = new Map(), orden = [];
    const tono = (b, n, v) => { const [D, N] = BIO[b]; return mezclaA(hex(D[v % D.length]), hex(N[v % N.length]), n); };
    // el color de una baldosa de tierra, fundido con los biomas de alrededor (2 baldosas): las lindes son degradados, no cortes
    const VEC = [[1, 0, 1.3], [-1, 0, 1.3], [0, 1, 1.3], [0, -1, 1.3], [1, 1, 0.8], [-1, 1, 0.8], [1, -1, 0.8], [-1, -1, 0.8], [2, 0, 0.5], [-2, 0, 0.5], [0, 2, 0.5], [0, -2, 0.5]];
    function suave(tx, ty, v = 0) {
      const b = bioEn(m, tx, ty), n = nocturnidad(tx), c0 = tono(b, n, v); if (b === "agua" || b === "hondo" || b === "lava") return c0;
      let r = c0[0] * 4, g2 = c0[1] * 4, bl = c0[2] * 4, w = 4, mezcla = false;
      for (const [dx, dy, p] of VEC) { const ob = bioEn(m, tx + dx, ty + dy); let c = c0; if (ob !== b && ob !== "agua" && ob !== "hondo") { c = tono(ob, n, 0); mezcla = true; } r += c[0] * p; g2 += c[1] * p; bl += c[2] * p; w += p; }
      return mezcla ? [r / w, g2 / w, bl / w] : c0;
    }
    // Un trozo se pinta por partes (cada «yield» es un punto donde se puede parar): al moverse por el mapa, unos milisegundos
    // en cada imagen en vez de 50 de golpe. trozo() = entero, ya (vídeos); poco() = lo que quepa hasta la hora «hasta».
    const A_MEDIAS = new Map(), claveT = (cx, cy, vivo) => cx + "," + cy + (vivo ? "v" : "");
    function trozo(cx, cy, vivo) { cx = envolver(cx, Math.ceil(PW / CH)); const k = claveT(cx, cy, vivo); if (cache.has(k)) return cache.get(k); const it = A_MEDIAS.get(k) || pintaTrozo(cx, cy, vivo, k); let q; do q = it.next(); while (!q.done); A_MEDIAS.delete(k); return q.value; }
    function poco(cx, cy, vivo, hasta) { cx = envolver(cx, Math.ceil(PW / CH)); const k = claveT(cx, cy, vivo); if (cache.has(k)) return cache.get(k); let it = A_MEDIAS.get(k); if (!it) { A_MEDIAS.set(k, it = pintaTrozo(cx, cy, vivo, k)); if (A_MEDIAS.size > 12) A_MEDIAS.delete(A_MEDIAS.keys().next().value); }
      let q; do q = it.next(); while (!q.done && performance.now() < hasta); if (!q.done) return null; A_MEDIAS.delete(k); return q.value; }
    // (23-12, suelo fino) El color de una baldosa, sacado a función: la base del terreno ya no se pinta a cuadros, sino píxel a píxel
    // mezclando cada baldosa con sus vecinas (baseFina), y para eso hay que poder preguntar también por las de al lado.
    function colorBaldosa(tx, ty) {
      const b = bioEn(m, tx, ty), n = nocturnidad(tx), crep = Math.max(0, 1 - Math.abs(n - 0.5) * 2.2), v = (hash3(tx, ty, 1, seed) * 4) | 0;
      let c = b === "agua" || b === "hondo" ? tono(b, n, v) : suave(tx, ty, v);
      if (b !== "agua" && b !== "hondo") {
        const al = (xx, yy) => altoEn(m, xx, yy);
        const pend = (al(tx - 1, ty - 1) - al(tx + 1, ty + 1)) * (b === "roca" ? 26 : 14);
        if (pend && b !== "lava") c = mezclaA(c, pend > 0 ? [255, 255, 255] : OSCURO, Math.min(b === "volcan" || b === "ceniza" ? 0.13 : 0.28, Math.abs(pend)));
        if (b === "roca" && al(tx, ty + 1) < 0.68 && bioEn(m, tx, ty + 1) !== "roca") c = mezclaA(c, OSCURO, 0.35); // borde del acantilado
        const a0 = al(tx, ty);
        if (b === "roca" && a0 > 0.745) c = mezclaA(c, n < 0.5 ? [250, 252, 255] : [150, 170, 220], Math.min(0.85, (a0 - 0.745) * 22 + (hash3(tx, ty, 7, seed) - 0.5) * 0.3)); // cumbres nevadas
        else if (b !== "roca" && b !== "hielo" && b !== "lava" && a0 > 0.62 && a0 < 0.7) c = mezclaA(c, tono("roca", n, v), Math.min(0.5, (a0 - 0.62) * 8)); // el pie de la sierra ya es pedregoso
        if (b !== "hielo" && b !== "lava" && a0 < 0.44 && (bioEn(m, tx, ty + 1) === "agua" || bioEn(m, tx, ty - 1) === "agua" || bioEn(m, tx + 1, ty) === "agua" || bioEn(m, tx - 1, ty) === "agua" || a0 < 0.425)) c = mezclaA(c, n < 0.5 ? [90, 110, 120] : [10, 20, 50], 0.2); // arena mojada en la orilla
      } else if (b === "agua" && ["arena", "oasis", "sal", "pradera", "cristal", "pantano"].includes(bioEn(m, tx, ty - 1))) c = mezclaA(c, [255, 255, 255], n < 0.5 ? 0.14 : 0.04); // orilla más clara (la espuma la pone baseFina)
      const tierra = b !== "agua" && b !== "hondo";
      if (tierra && b !== "lava") { const pm = fbm(tx, ty, seed + 5, 5, 2); c = mezclaA(c, pm > 0.5 ? [255, 255, 255] : OSCURO, Math.min(0.12, Math.abs(pm - 0.5) * 0.3)); } // manchas grandes: el suelo no es de un solo color
      if (crep > 0) c = mezclaA(c, hex(b === "agua" || b === "hondo" ? "#3b3f8f" : "#6b3f7a"), crep * 0.55);
      return c;
    }
    // La base del terreno de un trozo, píxel a píxel: cada punto mira un poco torcido (dos ruidos suaves y una pizca de azar)
    // y mezcla en tres pasos el color de las cuatro baldosas que tiene alrededor. Así las manchas salen redondeadas, las lindes
    // entre biomas se deshacen y la costa es una curva con su espuma, su agua somera y su arena mojada, en vez de una escalera.
    function* baseFina(g, tx0, ty0, tn, X0, Y0) { // por partes, como el resto del trozo: cada «yield» es un punto donde se puede parar
      const MG = 4, n2 = tn + MG * 2, C = new Float32Array(n2 * n2 * 3), LQ = new Uint8Array(n2 * n2), NO = new Float32Array(n2);
      for (let j = 0; j < n2; j++) { if (j % 12 === 11) yield; for (let i = 0; i < n2; i++) { const tx = envolver(tx0 - MG + i, MW), ty = Math.max(0, Math.min(MH - 1, ty0 - MG + j)), c = colorBaldosa(tx, ty), k = (j * n2 + i) * 3, b = bioEn(m, tx, ty); C[k] = c[0]; C[k + 1] = c[1]; C[k + 2] = c[2]; LQ[j * n2 + i] = b === "agua" || b === "hondo" ? 1 : b === "lava" ? 2 : b === "hielo" ? 3 : 0; if (!j) NO[i] = nocturnidad(tx); } }
      // (agua, 23-12) cuánto fondo hay: 2 = pegada a tierra, 1 = a dos baldosas, 0 = mar adentro. Orilla clara, fondo oscuro.
      const SH = new Uint8Array(n2 * n2);
      for (let j = 1; j < n2 - 1; j++) for (let i = 1; i < n2 - 1; i++) { const k = j * n2 + i; if (LQ[k] !== 1) continue; if (LQ[k - 1] !== 1 || LQ[k + 1] !== 1 || LQ[k - n2] !== 1 || LQ[k + n2] !== 1 || LQ[k - n2 - 1] !== 1 || LQ[k - n2 + 1] !== 1 || LQ[k + n2 - 1] !== 1 || LQ[k + n2 + 1] !== 1) SH[k] = 2; }
      for (let j = 2; j < n2 - 2; j++) for (let i = 2; i < n2 - 2; i++) { const k = j * n2 + i; if (LQ[k] === 1 && !SH[k] && (SH[k - 1] === 2 || SH[k + 1] === 2 || SH[k - n2] === 2 || SH[k + n2] === 2)) SH[k] = 1; }
      // rejillas de ruido: una ancha (16 px) y otra fina (4 px), las dos dan la vuelta al planeta sin costura
      const reja = (paso, sal) => { const w = CH / paso + 3, R = new Float32Array(w * w * 2), per = PW / paso, i0 = Math.floor(X0 / paso) - 1, j0 = Math.floor(Y0 / paso) - 1; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const a = envolver(i0 + i, per), b = j0 + j; R[(j * w + i) * 2] = hash3(a, b, sal, seed) - 0.5; R[(j * w + i) * 2 + 1] = hash3(a, b, sal + 1, seed) - 0.5; } return { R, w, paso }; };
      const RA = reja(16, 411), RB = reja(4, 413);
      const img = g.createImageData(CH, CH), d = img.data, A = RA.R, wA = RA.w * 2, B = RB.R, wB = RB.w * 2, sal = Math.imul(seed | 0, 974711) ^ 0x51f3a7;
      const q3 = (f) => (f < 0.3 ? 0 : f < 0.7 ? 0.5 : 1);
      for (let y = 0; y < CH; y++) { if ((y & 63) === 63) yield; const vA = y / 16 + 1, jA = vA | 0, gA = vA - jA, rA = jA * wA, vB = y / 4 + 1, jB = vB | 0, gB = vB - jB, rB = jB * wB, hy = Math.imul(Y0 + y, 668265263) ^ sal; for (let x = 0; x < CH; x++) {
        let h = (Math.imul(X0 + x, 374761393) + hy) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; const hz = ((h >>> 16) & 255) / 256;
        const uA = x / 16 + 1, iA = uA | 0, fA = uA - iA, k = rA + iA * 2, k2 = k + wA, uB = x / 4 + 1, iB = uB | 0, fB = uB - iB, l = rB + iB * 2, l2 = l + wB;
        const ax0 = A[k] + (A[k + 2] - A[k]) * fA, ax1 = A[k2] + (A[k2 + 2] - A[k2]) * fA, ay0 = A[k + 1] + (A[k + 3] - A[k + 1]) * fA, ay1 = A[k2 + 1] + (A[k2 + 3] - A[k2 + 1]) * fA;
        const bx0 = B[l] + (B[l + 2] - B[l]) * fB, bx1 = B[l2] + (B[l2 + 2] - B[l2]) * fB, by0 = B[l + 1] + (B[l + 3] - B[l + 1]) * fB, by1 = B[l2 + 1] + (B[l2 + 3] - B[l2 + 1]) * fB;
        const wx = ((h & 255) / 256 - 0.5) * 1.6 + 9 * (ax0 + (ax1 - ax0) * gA) + 3.4 * (bx0 + (bx1 - bx0) * gB), wy = (((h >>> 8) & 255) / 256 - 0.5) * 1.6 + 9 * (ay0 + (ay1 - ay0) * gA) + 3.4 * (by0 + (by1 - by0) * gB);
        const u = (x + 0.5 + wx) / T - 0.5 + MG, v = (y + 0.5 + wy) / T - 0.5 + MG, iu = u | 0, iv = v | 0, fu = u - iu, fv = v - iv, a = iv * n2 + iu, b = a + 1, c = a + n2, e = c + 1;
        const la = LQ[a], lb = LQ[b], lc = LQ[c], le = LQ[e], o = (y * CH + x) * 4; let r, gg, bl;
        if (la === lb && la === lc && la === le) { // todo tierra o todo agua: mezcla en tres pasos
          const pu = q3(fu), pv = q3(fv), w0 = (1 - pu) * (1 - pv), w1 = pu * (1 - pv), w2 = (1 - pu) * pv, w3 = pu * pv;
          r = C[a * 3] * w0 + C[b * 3] * w1 + C[c * 3] * w2 + C[e * 3] * w3; gg = C[a * 3 + 1] * w0 + C[b * 3 + 1] * w1 + C[c * 3 + 1] * w2 + C[e * 3 + 1] * w3; bl = C[a * 3 + 2] * w0 + C[b * 3 + 2] * w1 + C[c * 3 + 2] * w2 + C[e * 3 + 2] * w3;
          if (la === 1) { const sh = (SH[a] * w0 + SH[b] * w1 + SH[c] * w2 + SH[e] * w3) * 0.5, noc = NO[iu < n2 ? iu : n2 - 1] >= 0.5, nb = ax0 + (ax1 - ax0) * gA; // (agua, 23-12) bajío claro junto a la costa y, de noche, el brillo de la luna a manchas
            if (noc) { const k2 = sh * 0.5; r += (46 - r) * k2; gg += (124 - gg) * k2; bl += (196 - bl) * k2; if (nb > 0.08) { r += 5; gg += 12; bl += 26; } else if (nb < -0.12 && sh === 0) { r *= 0.8; gg *= 0.8; bl *= 0.86; } }
            else { const k2 = sh * 0.3; r += (150 - r) * k2; gg += (246 - gg) * k2; bl += (232 - bl) * k2; if (sh === 0 && nb < -0.1) { r *= 0.95; gg *= 0.95; bl *= 0.97; } } }
          if (la === 1) { const na = ax0 + (ax1 - ax0) * gA, fila = (Y0 + y + ((X0 + x) >> 4)) & 3; if (fila === 0 && na > 0.07) { r += 16; gg += 16; bl += 14; } else if (fila === 2 && na < -0.1) { r -= 5; gg -= 7; bl -= 8; } } // rizos del agua: rayitas claras y oscuras que siguen las manchas
        } else { // la costa: gana lo que más pese (tierra o líquido) y cada lado se mezcla solo con los suyos
          const w0 = (1 - fu) * (1 - fv), w1 = fu * (1 - fv), w2 = (1 - fu) * fv, w3 = fu * fv, seco = (la === 0 || la === 3 ? w0 : 0) + (lb === 0 || lb === 3 ? w1 : 0) + (lc === 0 || lc === 3 ? w2 : 0) + (le === 0 || le === 3 ? w3 : 0), es = seco >= 0.5;
          let s = 0; r = gg = bl = 0; let lava = false, hielo = false;
          for (let q = 0; q < 4; q++) { const k = q === 0 ? a : q === 1 ? b : q === 2 ? c : e, w = q === 0 ? w0 : q === 1 ? w1 : q === 2 ? w2 : w3, l = LQ[k]; if (l === 2) lava = true; if (l === 3) hielo = true; if ((l === 0 || l === 3) !== es) continue; const ww = w + 0.02; r += C[k * 3] * ww; gg += C[k * 3 + 1] * ww; bl += C[k * 3 + 2] * ww; s += ww; }
          r /= s; gg /= s; bl /= s;
          const no = NO[Math.min(n2 - 1, Math.max(0, iu))], dia = no < 0.5;
          if (es) { if (seco < 0.62 && !hielo) { const k2 = lava ? 0.45 : 0.2 * (1 - (seco - 0.5) / 0.12) + 0.06; r += ((lava ? 20 : dia ? 70 : 8) - r) * k2; gg += ((lava ? 8 : dia ? 90 : 18) - gg) * k2; bl += ((lava ? 6 : dia ? 100 : 48) - bl) * k2; } } // arena mojada (o costra quemada junto a la lava)
          else if (lava) { if (seco > 0.36) { r += (255 - r) * 0.5; gg += (226 - gg) * 0.5; bl += (90 - bl) * 0.5; } } // el borde de la lava, al rojo blanco
          else if (seco > 0.4 || (seco > 0.33 && hz < 0.5)) { const k2 = dia ? 0.7 : 0.62; r += ((dia ? 255 : 170) - r) * k2; gg += ((dia ? 255 : 200) - gg) * k2; bl += (255 - bl) * k2; } // espuma
          else if (seco > 0.12) { const k2 = (dia ? 0.2 : 0.16) * (seco > 0.24 ? 1 : 0.5); r += ((dia ? 190 : 60) - r) * k2; gg += ((dia ? 255 : 110) - gg) * k2; bl += ((dia ? 240 : 200) - bl) * k2; } // agua somera, más clara
        }
        d[o] = r; d[o + 1] = gg; d[o + 2] = bl; d[o + 3] = 255;
      } }
      // (agua, 23-12) plantas que dan luz bajo el agua de la noche, en el bajío
      for (let j = MG; j < MG + tn; j++) for (let i = MG; i < MG + tn; i++) { const k = j * n2 + i; if (SH[k] !== 1 || NO[i] < 0.5) continue; const tx = envolver(tx0 - MG + i, MW), ty = ty0 - MG + j, h = hash3(tx, ty, 431, seed); if (h > 0.3) continue;
        const px = (i - MG) * T + 1 + ((h * 97) | 0) % 5, py = (j - MG) * T + 5, lila = h < 0.1, R = lila ? 214 : 70, G = lila ? 150 : 255, Bz = lila ? 255 : 206;
        for (const [ox, oy, f] of [[0, 0, 0.9], [0, -1, 0.75], [0, -2, 1], [1, -3, 0.7], [-1, -1, 0.55], [1, 0, 0.3], [-1, 0, 0.3], [0, 1, 0.3], [-1, -2, 0.28], [1, -2, 0.28], [0, -3, 0.28], [2, -3, 0.22]]) { const x = px + ox, y = py + oy; if (x < 0 || y < 0 || x >= CH || y >= CH) continue; const o = (y * CH + x) * 4; d[o] += (R - d[o]) * f; d[o + 1] += (G - d[o + 1]) * f; d[o + 2] += (Bz - d[o + 2]) * f; } }
      g.putImageData(img, 0, 0);
      return { col: (tx, ty) => { const k = ((ty - ty0 + MG) * n2 + (tx - tx0 + MG)) * 3; return [C[k], C[k + 1], C[k + 2]]; } };
    }
    function* pintaTrozo(cx, cy, vivo, k) {
      const cv = document.createElement("canvas"); cv.width = CH; cv.height = CH;
      // willReadFrequently: pinta cada trazo al momento; si no, el navegador los acumula y los suelta todos de golpe (un tirón)
      const g = cv.getContext("2d", { willReadFrequently: true }), luces = [], X0 = cx * CH, Y0 = cy * CH;
      g.translate(-X0, -Y0);
      const tx0 = Math.floor(X0 / T), ty0 = Math.floor(Y0 / T), tn = CH / T;
      const FINO = yield* baseFina(g, tx0, ty0, tn, X0, Y0); yield;
      for (let ty = ty0; ty < ty0 + tn && ty < MH; ty++) { if (ty % 3 === 0) yield; for (let tx = tx0; tx < tx0 + tn; tx++) {
        const b = bioEn(m, tx, ty), n = nocturnidad(tx), crep = Math.max(0, 1 - Math.abs(n - 0.5) * 2.2);
        const v = (hash3(tx, ty, 1, seed) * 4) | 0, X = tx * T, Y = ty * T;
        let c = FINO.col(tx, ty); const tierra = b !== "agua" && b !== "hondo";
        if (tierra) detalleSuelo(m, g, b, n, c, tx, ty, X, Y, seed, (x2, y2) => suave(x2, y2, v));
        if (b === "roca" || b === "volcan" || b === "ceniza") { // relieve: terrazas por curvas de nivel (canto claro arriba, sombra del escalón abajo) y pared en el borde sur
          const al = (xx, yy) => altoEn(m, xx, yy), nv = (a) => Math.floor(a * (b === "roca" ? 55 : 34)), n0 = nv(al(tx, ty));
          const osc = css(mezclaA(c, OSCURO, 0.5)), cla = css(mezclaA(c, [255, 255, 255], 0.3));
          if (nv(al(tx, ty + 1)) < n0) { g.fillStyle = osc; g.fillRect(X, Y + T - 2, T, 2); g.fillStyle = css(mezclaA(c, OSCURO, 0.25)); g.fillRect(X, Y + T - 3, T, 1); }
          if (nv(al(tx + 1, ty)) < n0) { g.fillStyle = osc; g.fillRect(X + T - 2, Y, 2, T); }
          if (nv(al(tx, ty - 1)) < n0) { g.fillStyle = cla; g.fillRect(X, Y, T, 1); }
          if (nv(al(tx - 1, ty)) < n0) { g.fillStyle = cla; g.fillRect(X, Y, 1, T); }
          if (b === "roca") for (let k = 1; k <= 2; k++) if (bioEn(m, tx, ty + k) !== "roca" && (k === 1 || bioEn(m, tx, ty + 1) === "roca")) { // la pared del acantilado, con vetas
            const pared = n < 0.5 ? [58, 30, 22] : [10, 10, 30]; g.fillStyle = css(mezclaA(c, pared, k === 1 ? 0.55 : 0.25)); g.fillRect(X, Y, T, T); g.fillStyle = css(mezclaA(c, pared, 0.8));
            for (let i = 0; i < T; i += 2) if (hash3(tx * 8 + i, ty, 77, seed) < 0.6) g.fillRect(X + i, Y + ((hash3(tx * 8 + i, ty, 78, seed) * 4) | 0), 1, 4);
            if (k === 1) { g.fillStyle = "rgba(10,6,24,.28)"; g.fillRect(X, Y + T, T, 3); } }
        }
        for (let q = 0; q < 3; q++) { const hq = hash3(tx, ty, 10 + q, seed); g.fillStyle = css(mezclaA(c, hq < 0.5 ? [0, 0, 0] : [255, 255, 255], 0.07)); g.fillRect(X + ((hq * 97) | 0) % T, Y + ((hq * 389) | 0) % T, 1, 1); }
        const h = hash3(tx, ty, 2, seed);
        if (b === "arena" && n < 0.3 && h < 0.35) { g.fillStyle = "#f6dc8c"; g.fillRect(X + ((h * 40) | 0) % 6, Y + 3, 3, 1); }
        if (b === "sal" && h < 0.3) { g.fillStyle = n < 0.5 ? "#ffffff" : "#4a5a8a"; g.fillRect(X + 1, Y + ((h * 70) | 0) % 7, 5, 1); }
        if (b === "arena" && n > 0.7 && h < 0.3) { g.fillStyle = "#1d5a85"; g.fillRect(X + ((h * 50) | 0) % 7, Y + ((h * 70) | 0) % 6, 1, 2); }
        if (b === "roca" && h < 0.5) { g.fillStyle = n < 0.5 ? "#8a4a2c" : "#1d2040"; g.fillRect(X, Y + 6, T, 2); }
        if ((b === "agua" || b === "hondo") && h < 0.06) { g.fillStyle = n < 0.5 ? "#a8fff6" : "#3c64c8"; g.fillRect(X + 2, Y + 3, 3, 1); }
      } }
      yield;
      // objetos: también los de baldosas justo debajo (asoman hacia arriba)
      const objs = [];
      for (let ty = ty0; ty < ty0 + tn + 4 && ty < MH; ty++) for (let tx = tx0 - 2; tx < tx0 + tn + 2; tx++) {
        const tw = envolver(tx, MW), h = hash3(tw, ty, 50, seed); if (h > 0.5) continue;
        if (LUGARES_T.some((L) => distX(tx, L.tx, MW) < L.r * 0.7 && Math.abs(ty - L.ty) < L.r * 0.6) || cercaDeObra(tw, ty)) continue;
        const k2 = objetoEn(m, tw, ty, h, seed);
        if (k2) objs.push([k2, tx * T + 4 + (((h * 977) | 0) % 3) - 1, ty * T + 7]);
      }
      objs.sort((a, b) => a[2] - b[2]); yield;
      const lucesObj = [];
      pintaCaminos(g, caminos, X0, Y0, m, seed, suave, lucesObj);
      const dentro = []; let van = 0; yield;
      for (const [k2, x, y] of objs) {
        if (++van % 24 === 0) yield;
        const ins = x >= X0 && x < X0 + CH && y - 7 >= Y0 && y - 7 < Y0 + CH;
        if (vivo && !FLORA_BAJA.has(k2)) { objeto(g, k2, x, y, ins ? lucesObj : [], true); if (ins) dentro.push([k2, x, y]); } else if (!pintorApi.tapa?.(envolver(x, PW), y)) objeto(g, k2, x, y, lucesObj); // ni en el corral ni en el cementerio
      }
      yield;
      // edificios de los lugares que tocan este trozo (con su copia al otro lado del borde)
      for (const L of LUGARES_T) for (const off of [-PW, 0, PW]) {
        const x = L.tx * T + off, y = L.ty * T;
        if (x + 120 < X0 || x - 120 > X0 + CH || y + 80 < Y0 || y - (L.id === "palacio" ? 230 : 90) > Y0 + CH) continue;
        edificios(g, lucesObj, L, x, y);
      }
      for (const o of OBRAS_Y) if (o.auto && o.fila) for (const off of [-PW, 0, PW]) { const x = o.x + off; if (x + 24 < X0 || x - 24 > X0 + CH || o.y + 10 < Y0 || o.y - 36 > Y0 + CH) continue; edificios(g, lucesObj, { id: o.tipo, o, solar: true }, x, o.y); } yield;
      for (const o of OBRAS_Y) for (const off of [-PW, 0, PW]) {
        if (o.viva) continue; // se está levantando: la pinta obraViva, según lo que lleva
        const x = o.x + off, y = o.y;
        const mx = o.tipo === "cuartel" ? CUARTEL.A + 30 : 120; if (x + mx < X0 || x - mx > X0 + CH || y + 80 < Y0 || y - (o.tipo === "cuartel" ? 2 * CUARTEL.B + 52 : o.tipo === "campo_super" || o.tipo === "doma" ? 130 : 90) > Y0 + CH) continue;
        edificios(g, lucesObj, { id: o.tipo, o }, x, y); yield;
      }
      for (const l of lucesObj) if (l.x >= X0 && l.x < X0 + CH && l.y >= Y0 && l.y < Y0 + CH) luces.push(l);
      const t = { cv, luces, X0, Y0, objs: dentro };
      cache.set(k, t); orden.push(k);
      if (orden.length > 60) cache.delete(orden.shift()); // como mucho ~60 trozos en memoria
      return t;
    }
    // minimapa: una baldosa = un píxel
    function minimapa() {
      const cv = document.createElement("canvas"); cv.width = MW; cv.height = MH;
      const g = cv.getContext("2d"), img = g.createImageData(MW, MH);
      for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
        const n = nocturnidad(tx), c = ty >= MH1 ? brumaEn(tx, ty, n) : tono(bioEn(m, tx, ty), n, 0), i = (ty * MW + tx) * 4;
        img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      for (const L of LUGARES_T) { g.fillStyle = L.id === "palacio" ? "#ffd23f" : "#ffffff"; g.fillRect(L.tx - 3, L.ty - 3, 6, 6); }
      return cv;
    }
    const listas = new Map();
    function objsDe(cx, cy) {
      cx = envolver(cx, Math.ceil(PW / CH)); const k = cx + "," + cy;
      if (listas.has(k)) return listas.get(k);
      const out = [], tx0 = cx * (CH / T), ty0 = cy * (CH / T), tn = CH / T;
      for (let ty = ty0; ty < ty0 + tn && ty < MH; ty++) for (let tx = tx0; tx < tx0 + tn; tx++) {
        const h = hash3(tx, ty, 50, seed); if (h > 0.5) continue;
        if (LUGARES_T.some((L) => distX(tx, L.tx, MW) < L.r * 0.7 && Math.abs(ty - L.ty) < L.r * 0.6) || cercaDeObra(tx, ty)) continue;
        const k2 = objetoEn(m, tx, ty, h, seed);
        if (k2 && !FLORA_BAJA.has(k2)) out.push([k2, tx * T + 4 + (((h * 977) | 0) % 3) - 1, ty * T + 7]);
      }
      listas.set(k, out); if (listas.size > 400) listas.delete(listas.keys().next().value);
      return out;
    }
    const tiene = (cx, cy, vivo) => cache.has(envolver(cx, Math.ceil(PW / CH)) + "," + cy + (vivo ? "v" : ""));
    // De lejos: el planeta entero a 2 px por baldosa, con los objetos como puntitos. Se pinta una vez.
    let lejos = null;
    function deLejos() {
      if (lejos) return lejos;
      const K = 2, cv = document.createElement("canvas"); cv.width = MW * K; cv.height = MH * K;
      const g = cv.getContext("2d"), img = g.createImageData(cv.width, cv.height), d = img.data;
      const ponPx = (x, y, c) => { const i = (y * cv.width + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
      const colObj = { arbolN: "#1d6fa8", arbolG: "#155a8e", seta: "#b04dff", setaG: "#9b3df0", cristal: "#7af0ff", cristalG: "#a8fbff", cactus: "#3f8f3a", palmera: "#3f9f3a", piedra: "#c98c5a", hueso: "#f2ead2", arbolC: "#8a4a9a", junco: "#6a4f9a", arbolS: "#d04fa0", burbuja: "#b8ff3a", espira: "#f4a084", setaA: "#3fd0ff", espinoM: "#2a1c2c", costillas: "#e2d8ba", cristalR: "#d8344c", puaN: "#3a2a40", rocaV: "#2c2632", conoV: "#ff6a1a", troncoQ: "#2a2226", pico: "#8a5030", picoG: "#ffffff", picoN: "#262a52", picoNG: "#b8c8f0", pino: "#e8f6ff", floresO: "#ff8a7a", floresA: "#ffe14a", lavanda: "#a070e0", campanillas: "#8fe0ff", helecho: "#3f9a3f", helechoN: "#1f6aa8", helechoS: "#b8408e", matojo: "#b8904a", cactusB: "#4fa046", tocon: "#6a4a38", bulbo: "#ff7ad8", rocaHielo: "#9ab8d8", coral: "#ff8a6a", esporas: "#3aa0e8" };
      for (let tx = 0; tx < MW; tx++) { const n = nocturnidad(tx), crep = Math.max(0, 1 - Math.abs(n - 0.5) * 2.2), ya = {}; for (let ty = 0; ty < MH; ty++) {
        if (ty >= MH1) { const c = brumaEn(tx, ty, n); for (let q = 0; q < 4; q++) ponPx(tx * K + (q & 1), ty * K + (q >> 1), c); continue; } // lo nuevo, bajo la bruma
        const b = bioEn(m, tx, ty), tonosB = ya[b] || (ya[b] = [0, 1, 2, 3].map((v) => { const c = tono(b, n, v); return crep > 0 ? mezclaA(c, hex(b === "agua" || b === "hondo" ? "#3b3f8f" : "#6b3f7a"), crep * 0.55) : c; }));
        for (let q = 0; q < 4; q++) {
          const c = tonosB[(hash3(tx * 2 + (q & 1), ty * 2 + (q >> 1), 1, seed) * 4) | 0];
          ponPx(tx * K + (q & 1), ty * K + (q >> 1), c);
        }
        const h = hash3(tx, ty, 50, seed);
        if (h <= 0.5) { const o = objetoEn(m, tx, ty, h, seed); if (o) ponPx(tx * K, ty * K, hex(colObj[o] || "#ffffff")); }
      } }
      g.putImageData(img, 0, 0);
      for (const c of caminos.lista) { if (c.w < 7) continue; for (let i = 0; i < c.pts.length; i += 3) { const [x, y] = c.pts[i], n = nocturnidad(Math.floor(envolver(x, PW) / T)); g.fillStyle = css(mezclaA([196, 146, 92], [120, 108, 160], n)); g.fillRect(Math.floor(envolver(x, PW) / T * K), Math.floor(y / T * K), 2, 2); } }
      for (const L of LUGARES_T) { g.fillStyle = L.id === "palacio" ? "#ffd23f" : "#f2ead2"; g.fillRect(L.tx * K - 6, L.ty * K - 4, 12, 8); }
      lejos = cv; return cv;
    }
    const pintorApi = { trozo, poco, tiene, deLejos, minimapa, objsDe }; return pintorApi;
  }

  // ── personitas (sprites de 8×12 con paleta) ──
  const CUERPO = ["..hhhh..", ".hhhhhh.", ".hpppph.", ".po.op..", ".pppppp.", "..pmmp..", ".cccccc.", "pccaaccp", "p.cccc.p", "..cccc..", "..d..d..", ".zz..zz."];
  const PASO = ["..hhhh..", ".hhhhhh.", ".hpppph.", ".po.op..", ".pppppp.", "..pmmp..", ".cccccc.", "pccaaccp", "p.cccc.p", "..cccc..", "..d.d...", ".zz.zz.."];
  // El Señor Emperador: yelmo oscuro con ojos que brillan (nunca se le ve la cara), corona alta con gemas, cuello de armiño,
  // túnica imperial morada con franja de oro, capa roja y cetro con un orbe de luz. Es más grande que nadie (escala 1.3).
  const EMPERADOR = [".kkkkkk.", "kkkkkkkk", "kkKKKKkk", "kKeKKeKk", "kkkkkkkk", ".gggggg.", "wnwwwwnw", "vVvggvVv", "vVvrrvVv", "gggggggg", "vVvggvVv", "VvvggvvV"];
  const PAL_EMPERADOR = { k: "#2e2846", K: "#1a1528", e: "#ff4a5a", g: "#d4af37", w: "#f4f1ea", n: "#1a1a22", v: "#6a2fa0", V: "#4a1d78", r: "#ff4a5a" };
  // Diseños posibles del Emperador (estado.emperador elige; por defecto «imperial»). R(x, y, ancho, alto, color) en píxeles del sprite.
  const DISENOS_EMPERADOR = {
    imperial: { filas: EMPERADOR, pal: PAL_EMPERADOR, extra(R, dir) {
      const atras = dir > 0 ? -2 : 8, delante = dir > 0 ? 9 : -2;
      R(atras, 6, 2, 6, "#c42a3f"); R(atras, 11, 2, 1, "#d4af37");
      R(-1, 10, 10, 1, "#4a1d78"); R(-1, 11, 10, 1, "#d4af37"); R(3, 11, 2, 1, "#ffe27a");
      R(0, -2, 8, 2, "#d4af37"); R(0, -2, 8, 1, "#ffe27a");
      R(0, -4, 1, 2, "#d4af37"); R(2, -3, 1, 1, "#d4af37"); R(3, -5, 2, 3, "#d4af37"); R(5, -3, 1, 1, "#d4af37"); R(7, -4, 1, 2, "#d4af37");
      R(3, -4, 2, 1, "#ff4a5a"); R(1, -2, 1, 1, "#5fc8ff"); R(6, -2, 1, 1, "#5fc8ff");
      R(delante, 1, 1, 11, "#d4af37"); R(dir > 0 ? delante : delante - 1, -1, 2, 2, "#7af0ff"); R(dir > 0 ? delante : delante - 1, -1, 1, 1, "#ffffff");
    } },
    // señor oscuro: armadura negra con pinchos, ojos morados, capa negra forrada de morado y báculo con orbe del vacío
    oscuro: { filas: ["kkkkkkkk", "kKKKKKKk", "kKeKKeKk", "kKKKKKKk", ".kKKKKk.", ".gkkkkg.", "kkkggkkk", "kKkvvkKk", "kKkkkkKk", "gkkggkkg", "kKkkkkKk", "KKkkkkKK"],
      pal: { k: "#2a2a34", K: "#121218", e: "#c06bff", g: "#8a7a9a", v: "#c06bff" }, extra(R, dir) {
      const atras = dir > 0 ? -3 : 8, delante = dir > 0 ? 9 : -2;
      R(atras, 5, 3, 7, "#121218"); R(dir > 0 ? atras + 2 : atras, 6, 1, 6, "#6a2fa0"); // capa negra forrada de morado
      R(-1, 5, 2, 2, "#3a3a46"); R(7, 5, 2, 2, "#3a3a46"); R(-2, 4, 1, 1, "#5a5a66"); R(9, 4, 1, 1, "#5a5a66"); // hombreras con pinchos
      R(0, -1, 8, 1, "#121218"); for (const x of [0, 2, 5, 7]) R(x, -3, 1, 2, "#121218"); R(3, -4, 2, 3, "#121218"); R(3, -3, 2, 1, "#c06bff"); // corona de pinchos negra
      R(-1, 10, 10, 2, "#121218");
      R(delante, 1, 1, 11, "#3a3a46"); R(dir > 0 ? delante : delante - 1, -2, 2, 3, "#2a0f4a"); R(dir > 0 ? delante : delante - 1, -1, 1, 1, "#e0b0ff"); // báculo
    } },
    // rey sol: máscara de oro, túnica blanca, capa azul y corona de rayos; un emperador luminoso
    sol: { filas: [".gggggg.", "gggggggg", "gGeGGeGg", "gGGGGGGg", "gggggggg", ".gGGGGg.", "wwwggwww", "wwbggbww", "wwwyywww", "gggggggg", "wwwggwww", "wWwggwWw"],
      pal: { g: "#e8c040", G: "#c9962a", e: "#5fe8ff", w: "#f6f2e6", W: "#d9d2c0", b: "#2f6fcf", y: "#fff0a0" }, extra(R, dir) {
      const atras = dir > 0 ? -2 : 8, delante = dir > 0 ? 9 : -2;
      R(atras, 6, 2, 6, "#2f6fcf"); R(atras, 11, 2, 1, "#e8c040");
      R(-1, 10, 10, 2, "#f6f2e6"); R(-1, 11, 10, 1, "#e8c040");
      for (const [x, y, h] of [[0, -2, 2], [2, -4, 3], [4, -5, 4], [6, -3, 2], [1, -1, 1], [7, -1, 1], [3, -3, 2], [5, -4, 3]]) R(x, y, 1, h, "#ffd23f"); // corona de rayos
      R(3, -2, 2, 1, "#fff6c0");
      R(delante, 1, 1, 11, "#e8c040"); R(dir > 0 ? delante : delante - 1, -2, 2, 2, "#ffffff"); R(dir > 0 ? delante - 1 : delante - 2, -1, 4, 1, "#ffd23f"); // cetro con sol
    } },
    // emperador cósmico: túnica de noche estrellada, visor con una galaxia, anillo de corona flotante y cetro con un planeta
    cosmico: { filas: [".kkkkkk.", "kkkkkkkk", "kccccccK", "kcecceck", "kccccccK", ".kkkkkk.", "nnnssnnn", "nNnnnnsn", "nnsnnNnn", "tttttttt", "nNnnsnNn", "NnnnnnnN"],
      pal: { k: "#3a3f6a", K: "#2a2e50", c: "#1a1040", e: "#7af0ff", n: "#1f2a6a", N: "#141c4a", s: "#ffffff", t: "#7af0ff" }, extra(R, dir) {
      const atras = dir > 0 ? -2 : 8, delante = dir > 0 ? 9 : -2;
      R(atras, 6, 2, 6, "#141c4a"); R(atras, 7, 1, 1, "#ffffff"); R(atras + 1, 10, 1, 1, "#ffd23f");
      R(-1, 10, 10, 2, "#1f2a6a"); R(1, 11, 1, 1, "#ffffff"); R(6, 10, 1, 1, "#ffd23f");
      R(-1, -2, 10, 1, "#ffd23f"); R(0, -3, 8, 1, "#fff0a0"); R(3, -4, 2, 1, "#7af0ff"); // anillo de oro flotando
      R(delante, 1, 1, 11, "#c8ccd6"); R(dir > 0 ? delante : delante - 1, -2, 2, 2, "#ff9a3a"); R(dir > 0 ? delante - 1 : delante - 2, -1, 4, 1, "#e8c860"); // cetro con planeta y anillo
    } },
    // rey bonachón: se le ve la cara, barba blanca enorme, manto rojo con armiño y corona clásica
    bonachon: { filas: ["..pppp..", ".pppppp.", ".po.op..", ".pppppp.", ".bbbbbb.", "wbbbbbbw", "rbbbbbbr", "rrbbbbrr", "rrrggrrr", "gggggggg", "rrrggrrr", "RrrggrrR"],
      pal: { p: "#f0d2b8", o: "#1b1b1b", b: "#ffffff", w: "#f4f1ea", r: "#c42a3f", R: "#8a1f2e", g: "#d4af37" }, extra(R, dir) {
      const atras = dir > 0 ? -2 : 8, delante = dir > 0 ? 9 : -2;
      R(atras, 6, 2, 6, "#c42a3f"); R(atras, 5, 2, 1, "#f4f1ea"); R(atras, 11, 2, 1, "#f4f1ea");
      R(-1, 10, 10, 2, "#c42a3f"); R(-1, 11, 10, 1, "#f4f1ea"); R(1, 11, 1, 1, "#1a1a22"); R(6, 11, 1, 1, "#1a1a22"); // bajo de armiño
      R(1, -1, 6, 1, "#d4af37"); R(1, -3, 1, 2, "#d4af37"); R(3, -3, 2, 2, "#d4af37"); R(6, -3, 1, 2, "#d4af37"); R(3, -2, 2, 1, "#c42a3f"); R(2, -1, 1, 1, "#5fc8ff"); R(5, -1, 1, 1, "#5fc8ff");
      R(delante, 2, 1, 10, "#d4af37"); R(dir > 0 ? delante : delante - 1, 0, 2, 2, "#ffd23f"); R(dir > 0 ? delante : delante - 1, 0, 1, 1, "#ffffff");
    } },
  };
  // quien muere y vuelve ya no es el mismo: cuatro formas de renacer (piel, pelo, ropa y ojos que brillan)
  const RENACIDOS = [
    { n: "Espectro", p: "#bfe6ff", h: "#eefaff", c: "#54749c", a: "#a8d8ff", ojos: "#5af0ff" },
    { n: "No muerto", p: "#8fbf7a", h: "#33422a", c: "#5a4636", a: "#8a7a4a", ojos: "#ff5a4a" },
    { n: "Hijo de la ceniza", p: "#6e6880", h: "#ff7a3a", c: "#2c2634", a: "#c8502a", ojos: "#ffb03a" },
    { n: "Alma violeta", p: "#d8c8f4", h: "#7a3ad8", c: "#2e1e4e", a: "#b48aff", ojos: "#e07aff" },
  ];
  // quién cae en el ataque k (igual aquí que en turno/herramientas/planeta.mjs): nunca el nigromante ni quien ha llegado hoy
  function PlanetaCaidos(habitantes, dia, k, semilla, inv, gana) {
    const az = (i) => { let h = (k * 374761393 + i * 668265263 + semilla * 69069) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 1911520717); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
    const pool = habitantes.filter((h) => h && h.nombre && !h.rechazado && h.oficio !== "nigromante" && (h.dia || 0) < dia), out = []; if (!pool.length || (!inv && az(1) >= 0.34)) return out;
    for (let i = 0; i < (inv ? (gana ? 1 : 3) : 1) && pool.length; i++) out.push({ nombre: pool.splice(Math.floor(az(10 + i) * pool.length), 1)[0].nombre, tipo: Math.floor(az(20 + i) * 4) });
    return out;
  }
  const E = 0.6; // tamaño de personitas y animales respecto al mundo
  const BASE = { o: "#1b1b1b", z: "#2a2a2a", m: "#a0523d", d: "#2a2a35", y: "#ffd23f", k: "#4a4560", K: "#2e2a40", r: "#c42a3f", e: "#ff4a5a" };
  const PIELES = ["#f0d2b8", "#e0b48c", "#c49a74", "#a8744f", "#7d5638", "#9fd8c0", "#c8b8ff", "#8fb8ff"]; // también pieles de otros mundos
  const PELOS = ["#1a1410", "#3b2a1e", "#9c6b4a", "#e8c070", "#ffffff", "#c94f7c", "#3fc1ff", "#7a5cff", "#5fbf4f"];
  const ROPAS = ["#2f4f7f", "#6a2c70", "#3d6b4a", "#b5532a", "#777777", "#c9a94a", "#1f6f8a", "#8a2c3a", "#d9d2c0"];

  const LEALES = [
    { id: "guardia", nombre: "Guardia Imperial", rol: "Vigila la puerta del palacio", pal: { h: "#c0c4cc", p: "#c49a74", c: "#b8bec8", a: "#d4af37", d: "#8a94a3", z: "#5a6070" }, capa: "#c42a3f", casco: true, lanza: true, lugar: "palacio", radio: 16, frases: ["Nadie pasa sin permiso", "Larga vida al Emperador", "Todo en calma"] },
    { id: "consejero", nombre: "El Consejero", rol: "Susurra consejos al Emperador", pal: { h: "#ffffff", p: "#e0b48c", c: "#5a4a8a", a: "#d4af37" }, capa: "#3a2f60", barba: true, lugar: "palacio", radio: 22, frases: ["Majestad, el pueblo espera", "Paciencia, todo llegará", "Los astros hablan"] },
    { id: "ingeniera", nombre: "La Ingeniera", rol: "Construye lo que se vota (cara del día)", pal: { h: "#e8c070", p: "#f0d2b8", c: "#e07a2a", a: "#d4af37", d: "#5a4a3a" }, capa: "#efe6cf", gafas: true, lugar: "dia", radio: 60, frases: ["¡Esto lo arreglo yo!", "Necesito más tornillos", "¿Qué construimos hoy?"] },
    { id: "hechicera", nombre: "La Hechicera", rol: "Guarda la magia (cara de la noche)", pal: { h: "#c94f7c", p: "#c8b8ff", c: "#3a1f6a", a: "#9b6bff" }, capa: "#2a1650", sombrero: true, baston: true, lugar: "noche", radio: 60, frases: ["La luna me habla", "Huelo magia antigua", "Cuidado con las setas"] },
    { id: "explorador", nombre: "El Explorador", rol: "Descubre zonas nuevas", pal: { h: "#3b2a1e", p: "#a8744f", c: "#6a5030", a: "#d4af37", d: "#4a3a2a" }, capa: "#3d6b4a", mochila: true, lugar: "palacio", radio: 900, lento: 1.6, frases: ["¡Allí hay algo!", "Nunca había llegado tan lejos", "Apunto esto en el mapa"] },
  ];
  const TAREAS = {
    dia: [["recoge arena de cristal", "⛏️"], ["repara una antena", "🔧"], ["riega un cactus", "💧"], ["mira pasar una nave", "🚀"], ["vende agua fresca", "🫗"], ["descansa a la sombra", "😴"], ["limpia un panel solar", "☀️"]],
    noche: [["recoge setas brillantes", "🍄"], ["mira las estrellas", "✨"], ["caza luciérnagas", "🪲"], ["lee un libro de hechizos", "📖"], ["enciende un farol", "🏮"], ["escucha al bosque", "🌙"], ["pule un cristal", "💎"]],
  };
  // Oficios que piden los apuntados en los comentarios («¿puedo ser granjero?»): dónde viven, qué hacen y qué llevan
  const OFICIOS = {
    granjero: { lugar: "dia", obra: "granja", gorro: "paja", tareas: [["planta semillas", "🌱"], ["riega el huerto", "💧"], ["recoge zanahorias", "🥕"], ["da de comer a los trotadores", "🌾"], ["ara la tierra", "🚜"]] },
    pescador: { lugar: "puerto", gorro: "gorra", tareas: [["pesca en la orilla", "🎣"], ["remienda la red", "🪢"], ["vende pescado", "🐟"]] },
    minero: { lugar: "cristal", gorro: "minero", tareas: [["pica cristales", "⛏️"], ["carga una vagoneta", "🪨"], ["busca una veta", "🔦"]] },
    mago: { lugar: "noche", obra: "torre_magia", gorro: "mago", tareas: [["practica un hechizo", "✨"], ["mezcla pociones", "🧪"], ["lee las estrellas", "🔮"]] },
    explorador: { lugar: "palacio", radio: 700, tareas: [["dibuja un mapa", "🗺️"], ["mira a lo lejos", "🔭"], ["sigue unas huellas", "👣"]] },
    ingeniero: { lugar: "dia", gorro: "minero", tareas: [["repara una antena", "🔧"], ["ajusta un panel solar", "☀️"], ["diseña una máquina", "📐"]] },
    comerciante: { lugar: "dia", obra: "mercado", tareas: [["vende agua fresca", "🫗"], ["cuenta monedas", "💰"], ["regatea", "🤝"]] },
    cocinero: { lugar: "dia", gorro: "cocinero", tareas: [["cocina un guiso", "🍲"], ["hornea pan", "🍞"], ["prueba la sopa", "🥄"]] },
    panadero: { lugar: "palacio", obra: "panaderia", radio: 30, gorro: "cocinero", tareas: [["amasa", "🥖"], ["saca el pan del horno", "🍞"], ["enharina la mesa", "🌾"], ["prepara la cesta", "🧺"]], frases: ["¡Pan calentito!", "A las siete, la primera hornada", "¿Quién quiere una hogaza?", "Huele a pan, huele a hogar"] },
    guardia: { lugar: "palacio", gorro: "minero", tareas: [["hace la ronda", "🛡️"], ["vigila el camino", "👀"]] },
    piloto: { lugar: "puerto", obra: "nave_varada", gorro: "gorra", tareas: [["revisa los motores", "🚀"], ["mira el cielo", "🌌"], ["practica un aterrizaje", "🛬"]] },
    curandero: { lugar: "oasis", tareas: [["recoge hierbas", "🌿"], ["prepara un ungüento", "🧴"], ["cura a un trotador", "🩹"]] },
    herrero: { lugar: "dia", tareas: [["forja una espada", "🔨"], ["aviva la fragua", "🔥"]] },
    lenador: { lugar: "noche", tareas: [["afila el hacha", "🪓"], ["apila troncos", "🪵"], ["elige un árbol", "🌲"], ["planta un arbolito", "🌱"]], frases: ["Por cada árbol, planto otro", "¡Árbol vaaa!", "Buena madera, esta"] },
    esteticista: { lugar: "palacio", radio: 50, tareas: [["prepara una mascarilla de barro", "🧖"], ["pinta uñas de colores", "💅"], ["corta el pelo", "✂️"], ["mezcla cremas del oasis", "🧴"]], frases: ["¡Siguiente!", "Esa capa pide un cambio", "El Emperador viene los martes", "Un poco de brillo y listo"] },
    futbolista: { lugar: "palacio", radio: 60, gorro: "futbolista", tareas: [["da toques al balón", "⚽"], ["ensaya un penalti", "🥅"], ["corre para calentar", "👟"], ["firma un balón", "✍️"]], frases: ["¿Quién se apunta a un partido?", "¡Goool!", "Hoy, doble entreno", "El Emperador va de portero"] },
    domador: { lugar: "oasis", tareas: [["amansa a un trotador", "🪢"], ["da de comer a un animal", "🥕"], ["enseña un truco", "🎪"], ["cepilla a un trotador", "🧽"]], frases: ["Con calma, bonito…", "No muerde. Creo.", "¡Buen chico!"] },
    cazador: { lugar: "pantano", tareas: [["sigue un rastro", "🏹"], ["espera escondido", "🌾"]] },
    cientifico: { lugar: "cristal", tareas: [["analiza un cristal", "🔬"], ["apunta datos", "📋"], ["mezcla líquidos", "🧪"]] },
    // dos bandos de guerreros: los imperiales (junto al palacio, yelmo rojo y dorado) y los mercenarios (por libre, en las Ruinas, con capucha)
    imperial: { lugar: "palacio", radio: 120, gorro: "yelmo", tareas: [["marcha en formación", "🥁"], ["jura lealtad al Emperador", "👑"], ["entrena con la lanza", "🔱"], ["pule su armadura", "✨"]] },
    mercenario: { lugar: "ruinas", radio: 140, gorro: "capucha", tareas: [["afila su espada", "🗡️"], ["cuenta su paga", "💰"], ["busca un encargo", "📜"], ["explora las Ruinas", "🏚️"]] },
    pirata: { lugar: "puerto", gorro: "pirata", tareas: [["busca un tesoro", "🏴‍☠️"], ["mira por el catalejo", "🔭"], ["canta una canción de mar", "🎶"]] },
    // DJ (pedido en YouTube; el creador le contestó «ya tenemos DJ para las fiestas en la plaza»): de día prepara sesiones; en la fiesta pincha junto a la hoguera
    dj: { lugar: "palacio", radio: 40, gorro: "cascos", tareas: [["prepara la sesión de esta noche", "🎧"], ["prueba los altavoces", "🔊"], ["busca canciones nuevas", "🎶"], ["baila solo", "🕺"]],
      frases: ["¡Esta noche, fiesta en la plaza!", "¿Alguna petición?", "Subid las manos 🙌", "Este temazo lo pido para el Emperador"] },
    // ladrón (pedido en un comentario: «me elijo ser ladrón»): de día se esconde en las Ruinas; de noche roba pan y cuenta su botín
    ladron: { lugar: "ruinas", radio: 120, gorro: "antifaz", tareas: [["cuenta su botín", "💰"], ["roba una hogaza de pan", "🥖"], ["se esconde tras una columna", "🫣"], ["afila su ganzúa", "🗝️"], ["silba disimulando", "🎵"]],
      frases: ["Yo no he sido", "¿Has visto mi bolsa? Digo… ¿qué bolsa?", "Esa corona brilla mucho…", "Shhh", "Solo robo a los que roban"] },
    // boticaria (pedida en un comentario; el creador: «así nos cura de las amenazas»): pociones en su botica del palacio y, tras un ataque, cura a los heridos
    boticaria: { lugar: "palacio", radio: 50, gorro: "boticaria", tareas: [["prepara una poción curativa", "🧪"], ["machaca hierbas en el mortero", "🌿"], ["etiqueta frascos", "🏷️"], ["vende remedios", "💊"]],
      frases: ["¿Te duele algo? Tengo un remedio", "Esta poción cura hasta el mal de amores", "Si vienen bichos, aquí estaré", "Me faltan hierbas del oasis"] },
    // nigromante: el personaje del creador (@unaiva; solo hay uno). Si alguien cae en un ataque, lo revive… con otro aspecto
    nigromante: { lugar: "palacio", radio: 60, gorro: "nigromante", tareas: [["habla con las sombras", "💀"], ["lee el libro de los muertos", "📖"], ["enciende velas negras", "🕯️"], ["dibuja runas en el suelo", "🔮"], ["afina su báculo", "🦴"]],
      frases: ["La muerte es solo un trámite", "Nadie se va de este planeta sin mi permiso", "Volverás… pero no igual", "Las sombras me cuentan cosas", "¿Has oído eso? Era tu abuelo"] },
    // papel especial (pedido en un comentario: «quiero ser la mujer del emperador»): le corteja a diario; él aún no ha contestado
    pretendiente: { lugar: "palacio", radio: 40, gorro: "flores", tareas: [["recoge flores para el Emperador", "🌸"], ["ensaya un poema de amor", "📜"], ["suspira mirando el palacio", "💭"], ["se arregla el pelo", "🪞"]],
      frases: ["¿Me mirará hoy el Emperador?", "Le he escrito otro poema", "Algún día seré emperatriz", "¡Qué guapo está con la corona!", "Mañana le llevo más flores"] },
    // superhéroe (pedido en un comentario): traje y emblema propios (una estrella), nada de héroes que ya existan; va volando a todas partes
    superheroe: { lugar: "palacio", radio: 260, gorro: "superheroe", tareas: [["posa con la capa al viento", "🦸"], ["vigila desde lo alto", "👀"], ["baja a un gato de un árbol", "🐈"], ["ensaya su aterrizaje", "💥"], ["plancha la capa", "🧺"]],
      frases: ["¡Al rescate!", "La capa es para el frío", "¿Alguien ha pedido ayuda?", "Mi identidad es secreta… salvo por el cartel", "Hoy ya he salvado a tres gatos"] },
    // presidente (pedido en un comentario: «Macuto soy presidente»; el creador: «él quiso ser presidente, pues lo será»): solo hay uno, el primero que lo pidió
    presidente: { lugar: "palacio", radio: 50, gorro: "presidente", tareas: [["ensaya su próximo discurso", "🎙️"], ["firma papeles importantes", "🖋️"], ["estrecha manos", "🤝"], ["se ajusta la corbata", "👔"], ["corta una cinta", "✂️"]],
      frases: ["¡Vecinos y vecinas!", "El Emperador tiene corona. Yo, corbata", "Lo estudiaremos en comisión", "¡Más pan y menos bichos!", "Mi primer decreto: siesta para todos"] },
    // quien pidió una mansión («yo quiero en España con una mansión»): mansión no hay, pero la actitud la trae puesta (idea del creador, 23-12-2026)
    heredero: { lugar: "palacio", radio: 70, tareas: [["presume de zapatos nuevos", "👞"], ["cuenta sus monedas en voz alta", "🪙"], ["mira tu casa y suspira", "😒"], ["se hace un retrato", "🖼️"], ["pregunta quién manda aquí", "💅"], ["se queja del polvo", "🧹"], ["espera a que alguien le abra la puerta", "🚪"]],
      frases: ["¿Esto es una casa? Mi armario es más grande", "En mi mansión esto no pasa", "¿Sabes quién es mi padre?", "Yo no hago cola", "¿No lo tenéis en oro?", "Qué mono todo. Qué pequeño", "Mi trotador tiene su propio trotador", "¿Y el servicio?"] },
    musico: { lugar: "noche", tareas: [["toca el laúd", "🎶"], ["canta junto al fuego", "🎤"]] },
  };
  // ── 🏛️ Funcionarios del Imperio (idea del creador, 23-12-2026): una categoría por encima de los oficios de armas del Emperador ──
  // La tabla de familias y ramas está en js/planeta-familias.js (se carga antes que este archivo). Es solo una agrupación: nadie cambia
  // de oficio, papel, aspecto ni rango. Sin ese archivo el planeta funciona igual, pero sin ramas (ni campo de superhombres).
  const FAMILIAS_ = (typeof window !== "undefined" && window.PlanetaFamilias) || null, RAMAS_IMPERIO = FAMILIAS_ ? FAMILIAS_.RAMAS_IMPERIO : {}, ramaImperial = FAMILIAS_ ? FAMILIAS_.ramaImperial : () => null;
  // 🛠️ trabajos que reparte el turno (turno/herramientas/planeta.mjs, asignarTrabajos): dónde, con qué gorro y qué hacen
  const TRABAJO = {
    granjero: { n: "Granjero", i: "🌾", obra: "granja", dx: 10, dy: 14, gorro: "paja", tareas: [["planta semillas", "🌱"], ["riega el huerto", "💧"], ["recoge zanahorias", "🥕"]] },
    herrero: { n: "Herrero", i: "🔨", obra: "forja", dx: 19, dy: 12, tareas: [["forja una espada", "🔨"], ["aviva la fragua", "🔥"]] },
    molinero: { n: "Molinero", i: "🌾", obra: "molino", dx: 2, dy: 13, tareas: [["muele el grano", "🌾"], ["carga sacos de harina", "🛍️"]] },
    panadero: { n: "Panadero", i: "🍞", obra: "panaderia", dx: 22, dy: 13, gorro: "cocinero", tareas: [["amasa", "🥖"], ["saca el pan del horno", "🍞"]] },
    tabernero: { n: "Tabernero", i: "🍺", obra: "taberna", dx: 0, dy: 13, tareas: [["sirve jarras", "🍺"], ["limpia la barra", "🧽"]] },
    campanero: { n: "Campanero", i: "🔔", obra: "capilla", dx: 0, dy: 13, tareas: [["toca la campana", "🔔"], ["barre la capilla", "🧹"]] },
    minero: { n: "Minero", i: "⛏️", obra: "mina", dx: 0, dy: 8, gorro: "minero", tareas: [["pica hierro", "⛏️"], ["empuja la vagoneta", "🛒"]] },
    cantero: { n: "Cantero", i: "🪨", obra: "cantera", dx: -8, dy: 6, gorro: "minero", tareas: [["corta bloques", "🪨"], ["maneja la grúa", "🏗️"]] },
    lenador: { n: "Leñador", i: "🪓", obra: "aserradero", dx: -18, dy: 6, gorro: "gorra", tareas: [["tala un árbol", "🪓"], ["sierra tablones", "🪚"]] },
    tecnico: { n: "Técnico", i: "🔧", obra: "extractor", dx: 0, dy: 8, gorro: "minero", tareas: [["revisa el taladro", "🔧"], ["vigila la presión", "📟"]] },
    jardinero: { n: "Jardinero", i: "🌿", obra: "invernadero", dx: 0, dy: 8, gorro: "paja", tareas: [["riega las plantas", "💧"], ["poda un arbusto", "✂️"]] },
    comerciante: { n: "Comerciante", i: "💰", obra: "mercado", dx: 0, dy: 14, tareas: [["vende agua fresca", "🫗"], ["regatea", "🤝"]] },
    albanil: { n: "Constructor", i: "🧱", muro: true, gorro: "minero", tareas: [["coloca piedras", "🧱"], ["sube al andamio", "🪜"]] },
    guardia: { n: "Guardia de la muralla", i: "🛡️", muro: true, gorro: "yelmo", tareas: [["vigila la muralla", "🛡️"], ["hace la ronda", "🔦"]] },
    pescador: { n: "Pescador", i: "🎣", lugar: "puerto", gorro: "gorra", tareas: [["pesca en la orilla", "🎣"], ["remienda la red", "🪢"]] },
    fundidor: { n: "Fundidor", i: "🔥", obra: "fundicion", dx: -6, dy: 8, gorro: "minero", tareas: [["vierte hierro fundido", "🔥"], ["saca lingotes del molde", "🔩"], ["aviva el horno", "♨️"]] },
    ladrillero: { n: "Ladrillero", i: "🧱", obra: "ladrilleria", dx: 0, dy: 8, gorro: "gorra", tareas: [["mete ladrillos al horno", "🧱"], ["apila ladrillos", "📦"]] },
    carpintero: { n: "Carpintero", i: "🪑", obra: "carpinteria", dx: 0, dy: 8, gorro: "gorra", tareas: [["lija una silla", "🪑"], ["monta una mesa", "🔨"], ["barniza un armario", "🖌️"]] },
    cristalero: { n: "Cristalero", i: "🔮", obra: "taller_cristal", dx: 0, dy: 10, tareas: [["pule una lente", "🔮"], ["sopla cristal", "💨"]] },
    ingeniero: { n: "Ingeniera de robots", i: "🤖", obra: "ensambladora", dx: 0, dy: 10, gorro: "minero", tareas: [["programa un robot", "💻"], ["aprieta tornillos", "🔧"], ["prueba un robot nuevo", "🤖"], ["recibe un dron", "🛸"]] },
  };
  const TURNOS = { manana: { n: "Mañana", i: "🌅", a: 9, b: 14 }, tarde: { n: "Tarde", i: "🌇", a: 16, b: 21 }, noche: { n: "Noche", i: "🌙", a: 21, b: 6 } };
  const enTurno = (tu, h) => { const T2 = TURNOS[tu]; return T2 ? (T2.a < T2.b ? h >= T2.a && h < T2.b : h >= T2.a || h < T2.b) : false; };
  const RANGO_COL = ["#ffffff", "#9be8a8", "#8fd0ff", "#c8a8ff", "#ffb86b", "#ff8ad8", "#ffd23f"];
  const FRASES = {
    comun: ["¡Hola!", "¿Has visto al Emperador?", "Mañana se vota", "Me encanta este planeta", "¿Qué habrá en las ruinas?", "¡Bienvenido!", "Somos muy pocos aún", "¿Construiremos una ciudad?"],
    dia: ["Qué calor hace hoy", "Dicen que hay naves en el puerto", "¿Día o noche? Yo, día", "Este sol no se pone nunca", "Necesitamos más agua"],
    noche: ["¿Día o noche? Yo, noche", "Esas setas brillan más hoy", "¿Has oído al bosque?", "Mira cuántas estrellas", "Aquí nunca amanece"],
  };
  // Conversaciones de verdad cuando dos vecinos se cruzan: el primero dice una, el otro contesta y el primero cierra
  const CHARLAS = [
    ["¿Has visto el ovni de antes?", "¡Sí! Casi se lleva mi tejado", "Yo creo que buscan pan"],
    ["¿Qué votas hoy?", "La 1, sin dudarlo", "Pues yo la 2… no se lo digas a nadie"],
    ["¿Te has fijado en el Emperador?", "Hoy está de buen humor", "Será por las flores"],
    ["Creo que me he perdido", "El palacio está por allí", "¡Gracias, vecino!"],
    ["¿Vienes a la fiesta esta noche?", "¡Claro! ¿Habrá música?", "Dicen que hay DJ"],
    ["Mira qué piedra más rara", "Parece un meteorito", "Se la enseño al Explorador"],
    ["¿Cuánto falta para la muralla?", "Unos cuantos días", "Pues a picar piedra 💪"],
    ["Anoche soñé con dragones", "¿Y ganaste?", "Me desperté antes"],
    ["¿Has probado el pan de hoy?", "Está buenísimo", "Voy a por otro"],
    ["Cada día somos más", "Pronto no cabremos", "Habrá que hacer más casas"],
    ["¿Tú eres de sol o de luna?", "De sol, siempre", "Pues yo de luna 🌙"],
    ["He visto un lagarto enorme", "¿Más grande que tú?", "¡Casi!"],
    ["¿Quién será el vecino de mañana?", "Ojalá me toque", "Cruza los dedos 🤞"],
    ["Me duelen los pies", "Es que andas mucho", "Es que el planeta es redondo"],
    ["¿Sabes que nos están mirando?", "¿Quién?", "Los del chat 👀"],
    ["Hola, ¿qué tal?", "Aquí, dando un paseo", "¡Pues buen paseo!"],
    ["¿Me prestas una pala?", "¿Para qué?", "Secreto 🤫"],
    ["Hoy he trabajado un montón", "Te mereces un descanso", "Y un buen guiso"],
  ];
  // Cosas pequeñas que pasan paseando (de día / de noche): qué hace, su icono y lo que dice
  const SORPRESAS = {
    dia: [["encuentra una moneda", "🪙", "¡Una moneda!"], ["persigue una mariposa", "🦋", "¡Ven aquí!"], ["tropieza con una piedra", "🤕", "¡Ay!"], ["estornuda", "🤧", "¡Achís!"],
      ["huele una flor", "🌸", "Mmm…"], ["mira las nubes", "☁️", "Esa parece un dragón"], ["silba una canción", "🎶", "♪ ♫ ♪"], ["saluda a un pájaro", "🐦", "¡Hola, pajarito!"],
      ["busca algo en el suelo", "🔎", "¿Dónde lo dejé?"], ["hace estiramientos", "🤸", "¡Uno, dos!"], ["se toma un descanso", "🧃", "Cinco minutitos"], ["se seca el sudor", "😮‍💨", "¡Uf, qué calor!"]],
    noche: [["mira las estrellas", "✨", "Una estrella fugaz…"], ["caza luciérnagas", "🪲", "¡Cómo brillan!"], ["bosteza", "🥱", "Qué sueño…"],
      ["oye un ruido", "👂", "¿Quién anda ahí?"], ["pide un deseo", "🌠", "Ojalá…"], ["mira las setas", "🍄", "Esta brilla más"]],
  };
  const SILABAS = ["ka", "ri", "vo", "len", "tha", "zu", "mar", "el", "dra", "qui", "os", "ny", "ber", "sa", "ix", "or", "ya", "fen", "lu", "ko"];
  function nombreInventado(r) { const n = 2 + (r() < 0.4 ? 1 : 0); let s = ""; for (let i = 0; i < n; i++) s += SILABAS[(r() * SILABAS.length) | 0]; return s[0].toUpperCase() + s.slice(1); }

  const HALOS = {};
  function halo(c) {
    if (HALOS[c]) return HALOS[c];
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d");
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, c + "66"); gr.addColorStop(1, c + "00");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (HALOS[c] = cv);
  }

  // Sprite de píxeles con contorno oscuro y luz de la izquierda. pinta(R) rellena celdas: R(i, j, w, h, color).
  // ── 👑 el Emperador avanza con el imperio (idea del creador, 23-12-2026): cambia de aspecto y de tamaño en cada época y va
  // sumando el equipo que le traen de la cueva, una pieza al día desde el 23-12. Con dibujo propio, al doble de detalle que los vecinos.
  const PIEZAS_EMP = [["nucleo", "Núcleo estelar", "Late solo. Nadie sabe quién lo dejó en la cueva."], ["guante", "Guantelete de titán", "Es de la mano izquierda. ¿Dónde estará el titán?"], ["hombreras", "Hombreras de plasma", "Calientan bastante en invierno."], ["visor", "Visor del vacío", "Ve a los aliens antes que ellos a él."], ["botas", "Botas de gravedad", "Ya no pisa el suelo. Dice que está sucio."], ["capa", "Capa de luz", "Se lava sola."], ["cetro", "Cetro del rayo", "No tocar. En serio."], ["corona", "Corona de estrellas", "Flota. Él hace como si nada."], ["alas", "Alas de energía", "Justo a tiempo para la invasión."]];
  const equipoEmp = (estado) => { if (estado.equipo != null) return Math.max(0, Math.min(PIEZAS_EMP.length, estado.equipo)); const d = new Date(), dias = Math.round((Date.parse(d.toLocaleDateString("sv") + "T12:00Z") - Date.parse("2026-12-23T12:00Z")) / 864e5); return Math.max(0, Math.min(PIEZAS_EMP.length, dias + (d.getHours() + d.getMinutes() / 60 >= 15.85 ? 1 : 0))); };
  // Modelo elegido por el creador entre cinco (23-12-2026): «como el 2 pero con los rojos». Señor de manto carmesí, capucha con cuernos,
  // pieles, cristales que flotan y un orbe en cada mano. Ancho e imponente; crece y suma detalles en cada época.
  // 🐕 los perros del Emperador (los del creador, 23-12-2026): «sabueso», blanco, de orejas largas y caídas con una mancha canela, collar claro;
  // y «pastor», cara y melena blancas, orejas de punta grises y negras, lomo negro y anca canela. Se dibujan con volumen, mirando a la derecha.
  // poses: sienta (0-1 mueve la cola), anda (0-3), duerme (0-1 respira), juega (0-1, reverencia con el culo arriba)
  const SPR_P = {};
  function spritePerro(raza, pose, f) {
    const k = raza + pose + f; if (SPR_P[k]) return SPR_P[k]; const AN = 36, AL = 30, G = Array.from({ length: AL }, () => new Array(AN).fill(null)), PS = raza === "pastor";
    const C = PS ? { b: "#fbf7ee", s: "#d9d2c8", o: "#a9a09a", l: "#2c2a33", l2: "#4d4a58", l3: "#18161e", c: "#b07a48", c2: "#d6a26c", n: "#2a2026" } : { b: "#fffaf0", s: "#e6dac6", o: "#bfae98", c: "#c98a4c", c2: "#e2ac70", n: "#1c161c" };
    const P = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < AN && y < AL) G[y][x] = c; }, Q = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, c); };
    const bola = (cx, cy, rx, ry, a = C.b, b2 = C.s, d = C.o) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const u = (x - cx) / rx, v = (y - cy) / ry; if (u * u + v * v > 1.02) continue; const l = -u * 0.35 - v * 0.9 + (hash3(x, y, 881, PS ? 1 : 2) - 0.5) * 0.35; P(x, y, l > -0.15 ? a : l > -0.62 ? b2 : d); } };
    const pata = (x, y, h, atras) => { Q(x, y, 3, h, atras ? C.s : C.b); Q(x + 2, y, 1, h, atras ? C.o : C.s); Q(x, y + h - 1, 4, 1, atras ? C.o : C.b); };
    const cola = (x, y, m) => { if (PS) { for (let i = 0; i < 9; i++) { const yy = y - i * 0.55 - Math.sin(i / 3) * m, g = i < 7 ? 2 : 1; Q(x - i, yy, 1, g + 1, i > 6 ? C.b : i % 3 ? C.l : C.l2); P(x - i, yy + g + 1, i > 6 ? C.s : C.c); } } else for (let i = 0; i < 9; i++) { const xx = x - i * 0.55 - Math.sin(i / 4) * m; P(xx, y - i, i > 6 ? C.c2 : C.b); P(xx + 1, y - i, i > 6 ? C.c : C.s); } };
    const cabeza = (x, y, cerrado, bota = 0) => { // (x, y) = centro del cráneo
      if (PS && cerrado) { [[-8, 1], [-8, 2], [-7, 4], [-6, 5], [-5, 5]].forEach(([a, w], i) => { Q(x + a, y - 5 + i, w, 1, i ? C.l : C.s); if (w > 2) P(x + a + 1, y - 5 + i, "#6e6a7c"); }); } // dormido, las orejas hacia atrás
      else if (PS) { // orejas de punta, abiertas en V: anchas y peludas abajo, con la punta clara y el interior gris
        [[4, 1], [3, 2], [3, 2], [2, 3], [1, 4], [1, 4]].forEach(([a, w], i) => { Q(x + a, y - 9 + i, w, 1, C.l3); if (w > 2) Q(x + a, y - 9 + i, 1, 1, C.l2); });
        [[-6, 1], [-6, 2], [-6, 3], [-5, 3], [-5, 4], [-5, 5], [-5, 5], [-6, 5]].forEach(([a, w], i) => { Q(x + a, y - 10 + i, w, 1, C.l); if (i < 1) P(x + a, y - 10, C.s); if (w > 2) Q(x + a + 1, y - 10 + i, w > 4 ? 2 : 1, 1, i < 6 ? "#7d788c" : C.l2); }); P(x - 7, y - 3, C.l2); P(x - 7, y - 2, C.l); }
      bola(x, y, 5, 4.6); Q(x + 3, y, 6, 4, C.b); Q(x + 3, y + 3, 5, 1, C.s); Q(x + 8, y, 2, 2, C.n); P(x + 8, y, "#7a6e7c"); Q(x + 5, y + 4, 3, 1, C.o);
      if (cerrado) Q(x + 1, y, 3, 1, C.o); else { P(x + 2, y - 1, "#1a1014"); P(x + 2, y, PS ? "#6a3c1c" : "#1a1014"); P(x + 3, y - 1, "#ffffff"); }
      if (PS) { P(x - 1, y - 4, C.c); P(x, y - 4, C.l2); P(x + 6, y, C.s); P(x + 7, y - 0, C.s); for (let i = 0; i < 6; i++) { Q(x - 6 + i, y + 1 + (i % 2), 1, 5 + (i % 3), i % 3 === 1 ? C.s : C.b); } P(x - 5, y + 3, C.l2); P(x - 5, y + 4, C.l2); P(x - 6, y + 1, C.l); P(x - 5, y - 1, C.l2); P(x - 5, y, C.l); }
      else { Q(x - 3, y - 3, 4, 1, C.c2); Q(x - 4, y - 2, 4, 3, C.b); if (bota) for (let i = 0; i < 9; i++) { const a = x - 4 - i * bota * 0.75, b = y + i * (1 - bota * 0.75); Q(a, b, 4, 3, C.b); Q(a, b + 3, 4, 1, C.o); if (i > 6) Q(a, b + 1, 2, 1, C.c2); } else { Q(x - 5, y, 4, 9, C.b); Q(x - 5, y, 1, 9, C.s); Q(x - 2, y + 1, 1, 8, C.o); Q(x - 4, y + 9, 3, 1, C.s); } P(x - 4, y - 3, C.c); P(x - 3, y - 2, C.c); P(x - 2, y - 2, C.c2); if (!bota) { P(x - 5, y + 6, C.c); P(x - 4, y + 7, C.c2); } P(x + 5, y + 1, "#c9bfb8"); P(x + 6, y - 0, "#c9bfb8"); } };
    const collar = (x, y, w) => { Q(x, y, w, 1, PS ? "#c42a3f" : "#cfe0e6"); P(x + (w >> 1), y + 1, PS ? "#ffd23f" : "#22303a"); };
    const lomo = (cx, cy, rx, ry) => { if (!PS) return; for (let y = Math.floor(cy - ry); y <= cy + ry * 0.35; y++) for (let x = Math.floor(cx - rx); x <= cx + rx * 0.55; x++) { const u = (x - cx) / rx, v = (y - cy) / ry; if (u * u + v * v > 1.02) continue; P(x, y, v > 0.12 && hash3(x, y, 882, 1) < 0.7 ? C.c : hash3(x, y, 883, 1) < 0.24 ? C.l2 : v < -0.7 ? "#5f5b6c" : C.l); } };
    if (pose === "duerme") { bola(15, 23, 10, 5 + f * 0.4); lomo(14, 23, 9, 5 + f * 0.4); cola(6, 26, 0.4); if (PS) bola(23, 23, 4, 4); cabeza(26, 24, true); Q(20, 28, 8, 1, C.s); }
    else if (pose === "sienta") { cola(10, 25, f ? 1.6 : -0.6); bola(13, 22, 6, 6.2); if (PS) { lomo(12, 20, 6, 6); bola(11, 25, 4, 3.4, C.c2, C.c, "#8a5a30"); } bola(17, 18, 5, 7.5); if (PS) lomo(13, 15, 3.4, 5); pata(19, 21, 8, false); pata(16, 22, 7, true); Q(10, 28, 7, 1, C.b); Q(10, 27, 6, 1, C.s); if (PS) { bola(19, 16, 4.5, 6); for (let i = 0; i < 6; i++) Q(15 + i, 20 + (i % 3), 1, 3, i % 2 ? C.b : C.s); } collar(15, 15, 7); cabeza(20, 10, false); }
    else if (pose === "corre") { // galope en cuatro tiempos: se estira, cae de manos, se recoge y despega con las patas de atrás. Lomo, orejas y cola acompañan
      const y0 = [15, 17, 17, 15][f], zanca = (x, y, dx, dy, atras) => { const n = Math.max(Math.abs(dx), dy); for (let i = 0; i <= n; i++) { const a = x + dx * i / n, b = y + dy * i / n; Q(a, b, 3, 1, atras ? C.s : C.b); P(a + 2, b, atras ? C.o : C.s); } Q(x + dx, y + dy, 4, 1, atras ? C.o : C.b); };
      const T = [[-7, 6, 8, 6], [-3, 9, 3, 9], [6, 8, -6, 8], [-2, 11, 5, 7]][f], b = [0.95, 0.4, 0.1, 0.65][f]; cola(6, y0 - 1, [0.2, 1.4, 2, 1][f]); zanca(9, y0 + 2, T[0] + 2, T[1], true); zanca(20, y0 + 3, T[2] - 2, T[3] - 1, true); bola(14, y0, f === 2 ? 8 : 9.5, f === 2 ? 5.2 : 4.4); lomo(13, y0, f === 2 ? 8 : 9, f === 2 ? 5.2 : 4.4); if (PS) bola(8, y0 + 2, 3.2, 3.2, C.c2, C.c, "#8a5a30"); bola(20, y0 + 1, 4.6, 5); if (PS) for (let i = 0; i < 7; i++) Q(15 + i - (f & 1), y0 + 4 + (i % 3), 2, 1, i % 2 ? C.b : C.s); zanca(7, y0 + 2, T[0], T[1], false); zanca(21, y0 + 3, T[2], T[3], false); collar(20, y0 - 3, 5); cabeza(24, y0 - 4 + (f === 1 ? 1 : 0), false, PS ? 0 : b); }
    else { const j = pose === "juega", o = j ? 0 : [0, 1, 0, 1][f], a = j ? [0, 0, 0, 0] : [[2, -2, -2, 2], [0, 0, 0, 0], [-2, 2, 2, -2], [0, 0, 0, 0]][f], y0 = 17 - o; cola(6, y0 - 2, j ? (f ? 2 : -1.5) : Math.sin(f * 1.57) * 1.2); pata(8 + a[1], y0 + 3, 9 + o, true); pata(20 + a[3], y0 + (j ? 7 : 3), (j ? 5 : 9) + o, true); bola(14, y0, 9, 4.8); lomo(13, y0, 8.6, 4.8); if (PS) bola(8, y0 + 2, 3.2, 3.4, C.c2, C.c, "#8a5a30"); bola(20, y0 + (j ? 4 : 1), 4.6, 5.4); if (PS) for (let i = 0; i < 6; i++) Q(17 + i, y0 + (j ? 8 : 5) + (i % 3), 1, 2, i % 2 ? C.b : C.s); pata(7 + a[0], y0 + 3, 9 + o, false); if (j) Q(20, 27, 9, 2, C.b); else pata(21 + a[2], y0 + 4, 8 + o, false); collar(20, y0 - (j ? 0 : 3), 5); cabeza(24, y0 - (j ? 0 : 6) + (!j && f === 2 ? 1 : 0), false, !j && f === 1 ? 0.18 : 0); }
    const cv = document.createElement("canvas"); cv.width = AN + 2; cv.height = AL + 2; const g = cv.getContext("2d"), lleno = (x, y) => y >= 0 && y < AL && x >= 0 && x < AN && G[y][x];
    for (let y = -1; y <= AL; y++) for (let x = -1; x <= AN; x++) { const c = lleno(x, y) || (lleno(x - 1, y) || lleno(x + 1, y) || lleno(x, y - 1) || lleno(x, y + 1) ? "#160f22" : null); if (c) { g.fillStyle = c; g.fillRect(x + 1, y + 1, 1, 1); } }
    return (SPR_P[k] = cv);
  }
  const TAM_EMP = [0.34, 0.34, 0.38, 0.43, 0.48, 0.54], SPR_E = {};
  function spriteEmperador(nivel, n, f = 0) {
    const cl = nivel + "|" + n + "|" + f; if (SPR_E[cl]) return SPR_E[cl]; const hay = (k) => PIEZAS_EMP.findIndex((q) => q[0] === k) < n;
    const ED = Math.max(2, nivel), W = 118, H = 84, OX = 17, OY = 13, c = Array.from({ length: H }, () => new Array(W).fill(null)), T = new Map();
    const R = (x, y, w, hh, k) => { for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) { const X = Math.round(x) + i + OX, Y = Math.round(y) + j + OY; if (X >= 0 && Y >= 0 && X < W && Y < H) c[Y][X] = k; } }, g = (x, y, w, hh, k) => R(x, y, w, hh, "!" + k);
    const tn = (k, l) => { const q = k + Math.round(l * 24); let v = T.get(q); if (!v) { v = css(l >= 0 ? mezclaA(hex(k), [255, 246, 232], Math.min(0.75, l)) : mezclaA(hex(k), OSCURO, Math.min(0.85, -l))); T.set(q, v); } return v; };
    const F = (y0, y1, lim, col, { tx = 0.1, pl = 0, luz = 1 } = {}) => { for (let y = y0; y <= y1; y++) { const [a0, b0] = lim(y, (y - y0) / Math.max(1, y1 - y0)); for (let x = Math.round(a0); x <= Math.round(b0); x++) { const u = (x - a0) / Math.max(1, b0 - a0); R(x, y, 1, 1, tn(col, (0.42 - u) * 0.62 * luz + (hash3(x + 60, y + 60, 501, 3) - 0.5) * tx + (y === y0 ? 0.22 : y === y1 ? -0.28 : 0) + (pl ? Math.sin(u * Math.PI * 2 * pl + y * 0.07 + f * 0.5) * 0.2 : 0))); } } };
    const O = (cx, cy, rx, ry, col, o) => F(Math.round(cy - ry), Math.round(cy + ry), (y) => { const m = Math.sqrt(Math.max(0, 1 - ((y - cy) / (ry + 0.3)) ** 2)) * rx; return [cx - m, cx + m]; }, col, o), B = (x, y, w, hh, col, o) => F(y, y + hh - 1, () => [x, x + w - 1], col, o);
    const ORO = ["#d8a830", "#ffe890", "#8f6416"], bri = ED === 4 ? "#ff4fa0" : ED === 5 ? "#ffd86a" : "#ff5a4a";
    const manto = hay("capa") ? "#c01838" : "#96182c";
    if (hay("alas")) for (const q of [-1, 1]) for (let k = 0; k < 6; k++) for (let i = 0; i < 27 - k * 3; i++) { const x = 42 + q * (24 + i), y = 24 + k * 6 - Math.round(i * (1.05 - k * 0.27)) + (f && i > 12 ? 1 : 0); g(x, y, 1, i > 20 - k * 3 ? 2 : 3, i % 6 === 5 ? "#ffffff" : i > 18 - k * 3 ? "#ffe0a0" : k % 2 ? "#ff6a3a" : "#ff2f4a"); } // alas de energía
    for (const [i, [x, y]] of [[4, 18], [79, 14], [0, 36], [83, 34], [9, 5], [74, 3]].entries()) { const yy = y + (f ? (i % 2 ? 1 : -1) : 0); F(yy - 3, yy + 3, (q) => { const m = 3 - Math.abs(q - yy); return [x - m * 0.7, x + m * 0.7]; }, "#d81e34"); g(x, yy, 1, 1, "#ffd8d0"); } // cristales
    // el manto carmesí, con pliegues, bajo rasgado y brasas; por dentro, casi negro
    F(20, 64, (y, u) => [17 - u * 15 + Math.sin(y * 0.9 + f), 67 + u * 15 + Math.sin(y * 0.8 + f)], manto, { pl: 9, tx: 0.14 }); for (let i = 0; i < 20; i++) R(3 + i * 4, 65, 2, 1 + (i + f) % 3, tn(manto, -0.35));
    F(26, 64, (y, u) => [33 - u * 7, 51 + u * 7], "#30101c", { pl: 3 }); for (let k = 0; k < 30; k++) { const x = 6 + hash3(k, 1, 502, 3) * 72, y = 36 + hash3(k, 2, 502, 3) * 26; g(x, y, 1, 1, (k + f) % 3 ? (ED === 5 ? "#ffe9b0" : "#ff8a4a") : "#ffffff"); }
    for (let k = 0; k <= 37; k++) { R(34 - k * 8 / 37, 27 + k, 2, 1, k % 5 ? ORO[0] : ORO[1]); R(49 + k * 8 / 37, 27 + k, 2, 1, k % 5 ? ORO[0] : ORO[2]); }
    if (hay("capa")) { for (let k = 0; k < 6; k++) for (let y = 34; y < 64; y++) { const q = k < 3 ? -1 : 1, x = 42 + q * (17 + (k % 3) * 6 + (y - 34) * (0.12 + (k % 3) * 0.1)); if ((y + f * 2 + k) % 5) g(x, y, 1, 1, (y + k) % 7 < 2 ? "#ffffff" : "#ff9a5a"); } R(1, 63, 82, 2, "!#ffd0a0"); } // vetas de luz
    if (ED >= 3) { R(3, 62, 28, 1, ORO[0]); R(55, 62, 27, 1, ORO[0]); for (let x = 5; x < 80; x += 6) if (x < 28 || x > 55) R(x, 60, 2, 1, ORO[1]); } if (ED >= 4) for (const q of [-1, 1]) for (let y = 34; y < 60; y++) g(42 + q * (20 + (y - 34) * 0.32), y, 1, 1, bri);
    B(33, 40, 18, 3, ORO[0]); O(42, 41, 3, 3, "#c01c30"); g(41, 40, 2, 2, "#ffe0d8"); for (let k = 0; k < 14; k++) R(39 + (k % 2), 45 + k, 5, 1, k % 3 ? tn("#96182c", 0.05) : ORO[2]); R(39, 59, 6, 2, ORO[0]); // cinturón y estola
    if (hay("nucleo")) { O(42, 32, 6, 6, ORO[0]); g(38, 29, 8, 6, "#c81e1e"); g(39, 28, 6, 8, "#ff6a2a"); g(40, 30, 4, 4, "#fff0b0"); g(41, 31, 2, 2, "#ffffff"); g(35 - f, 31, 1, 2, "#ff9a3a"); g(48 + f, 31, 1, 2, "#ff9a3a"); } else for (const y of [30, 34]) { R(38, y, 8, 1, ORO[2]); R(41, y - 1, 2, 3, ORO[0]); }
    // hombros de piel con su cadena; con las hombreras, acero al rojo
    for (const q of [-1, 1]) { const k0 = 42 + q * 20;
      if (hay("hombreras")) { O(k0, 23, 15, 8, "#5a5264"); R(k0 - 14, 28, 29, 2, ORO[0]); for (const [a, b] of [[-9, 7], [0, 10], [9, 7]]) for (let k = 0; k < b; k++) g(k0 + a - (b - k > 4 ? 1 : 0), 16 - k + Math.abs(a) * 0.3, b - k > 4 ? 3 : 1, 1, k > b - 3 ? "#fff0c0" : k > b - 6 ? "#ff9a3a" : "#ff3a3a"); g(k0 - 7, 23, 15, 1, "#ff5a3a"); O(k0, 23, 3, 3, ORO[0]); g(k0 - 1, 22, 2, 2, "#fff0c0"); }
      else { F(17, 29, (y, u) => [k0 - 13 - u * 3, k0 + 13 + u * 3], "#8c7c80", { tx: 0.5 }); for (let i = -15; i < 16; i += 3) R(k0 + i, 29, 2, 2 + ((i + 15) % 2) * 2, "#c4b4b4"); R(k0 - 5, 18, 10, 1, "#e8dcd8"); if (ED >= 3) { O(k0, 22, 4, 4, ORO[0]); g(k0 - 1, 21, 2, 2, bri); } } }
    // la capucha, la cara en sombra y los cuernos
    F(3, 22, (y, u) => [30 - Math.sin(u * 3) * 3, 54 + Math.sin(u * 3) * 3], "#6e1424"); F(8, 20, (y, u) => [34 + u * 2, 50 - u * 2], "#0a0408", { luz: 0, tx: 0 }); for (let y = 8; y < 21; y++) { const u = (y - 8) / 12; R(33 + u * 2, y, 1, 1, ORO[2]); R(51 - u * 2, y, 1, 1, ORO[2]); }
    if (hay("visor")) { g(34, 11, 17, 5, "#7a0a14"); g(34, 12, 17, 3, "#ff3a2a"); g(35 + f * 5, 12, 6, 1, "#ffffff"); g(36, 13, 13, 1, "#ffb060"); } else { g(35, 12, 5, 2, "#ff3a2a"); g(45, 12, 5, 2, "#ff3a2a"); g(36, 11, 2, 1, "#ffe0a0"); g(47, 11, 2, 1, "#ffe0a0"); g(35, 14, 1, 1 + f, "#ff7a4a"); g(49, 14, 1, 1 + f, "#ff7a4a"); }
    for (const q of [-1, 1]) for (let k = 0; k < 17; k++) { const x = 42 + q * (11 + Math.sin(k * 0.17) * 13), y = Math.round(7 - k * 0.65 + Math.max(0, 5 - k) * 0.3); B(x - (q < 0 ? 2 : 0), y, Math.max(1, 4 - (k >> 2)), 3, k > 12 ? "#ffe8c8" : k % 4 === 3 ? "#3a2028" : "#5e3840"); }
    // corona
    const alto = [0, 0, 5, 6, 7, 8][ED]; B(33, 4, 18, 3, ORO[0]); for (let i = 0; i < 5; i++) { const x = 33 + i * 4, m = Math.round(i === 2 ? alto : i % 2 ? alto * 0.45 : alto * 0.7); for (let k = 0; k < m; k++) R(x, 3 - k, 2, 1, k % 2 ? ORO[0] : ORO[1]); g(x, 3 - m, 2, 1, i === 2 ? "#ff4a4a" : "#ffffff"); } g(41, 4, 2, 2, "#ff3a4a"); g(36, 5, 1, 1, "#ffd0a0"); g(47, 5, 1, 1, "#ffd0a0");
    if (hay("corona")) for (let k = 0; k < 11; k++) { const a0 = k / 11 * 6.283 + f * 0.28, x = Math.round(42 + Math.cos(a0) * 17), y = Math.round(-3 + Math.sin(a0) * 4); g(x, y, 1, 1, "#ffffff"); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g(x + i, y + j, 1, 1, "#ffd84a"); }
    // mangas, manos y orbes; el guantelete en una y el cetro en la otra
    for (const q of [-1, 1]) { const k0 = 42 + q * 22; F(38, 48, () => [k0 - 6, k0 + 6], "#7c1628"); R(k0 - 6, 47, 13, 2, ORO[0]); R(k0 - 6, 47, 6, 1, ORO[1]);
      if (q < 0 && hay("guante")) { B(k0 - 6, 44, 13, 9, "#d89a2a"); R(k0 - 6, 47, 13, 1, "#6a3a0c"); g(k0 - 2, 48, 5, 3, "#7affc8"); for (let k = 0; k < 4; k++) B(k0 - 6 + k * 3.4, 52, 3, 5, "#e8b040"); } else O(k0, 50, 4, 3, "#1c1018");
      if (q > 0 && hay("cetro")) { B(k0 + 4, 4, 3, 60, "#4a3038"); for (let y = 10; y < 62; y += 8) g(k0 + 4, y + f, 3, 1, "#ffd84a"); B(k0, 3, 11, 3, ORO[0]); for (let k = 0; k < 13; k++) { const m = k < 8 ? k * 0.6 : (12 - k) * 1.1; g(k0 + 5 - m, -10 + k, m * 2 + 1, 1, k < 6 ? "#fff6c0" : "#ff9a2a"); } g(k0 - 1 + f, -6, 1, 4, "#fff27a"); g(k0 + f, -3, 1, 3, "#fff27a"); g(k0 + 12 - f, -8, 1, 4, "#fff27a"); g(k0 + 11 - f, -5, 1, 3, "#fff27a"); O(k0 + 5, 50, 4, 3, "#1c1018"); }
      else if (!(q < 0 && hay("guante"))) { O(k0, 54, 5, 5, "#c01424"); g(k0 - 2, 52, 4, 4, "#ff8a5a"); g(k0 - 1, 53, 2, 2, "#ffffff"); g(k0 - 4 + f * 6, 48, 1, 1, "#ffb060"); } }
    if (hay("botas")) for (const x of [16, 36, 56]) for (let k = 0; k < 5; k++) g(x + k, 66 + k, 12 - k * 2, 1, ["#ffffff", "#ffe8a0", "#ffb04a", "#ff7a2a", "#e03a1a"][k]); // chorros: ya no toca el suelo
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const ctx = cv.getContext("2d"), v = (x, y) => c[y] && c[y][x]; // contorno, menos en lo que es luz
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = c[y][x]; if (k) { ctx.fillStyle = k[0] === "!" ? k.slice(1) : k; ctx.fillRect(x, y, 1, 1); } else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => { const q = v(x + i, y + j); return q && q[0] !== "!"; })) { ctx.fillStyle = "#160810"; ctx.fillRect(x, y, 1, 1); } }
    return (SPR_E[cl] = { cv, ax: 42 + OX, ay: 66 + OY });
  }
  // ── 🦸 campo de entrenamiento de superhombres (idea del creador, 23-12-2026: «un campo de entrenamiento pero solo de superhombres») ──
  // Nada que ver con el cuartel: plataforma de chapa de ocho lados con bordillo de luces, pista de vuelo con aros que flotan, rampa de
  // despegue, pesas imposibles (dos planetas en una barra), robots-diana, rocas, perchero de capas y marcador. (0, 0) = la puerta, al sur.
  // 🐾 campo de doma: cercado de troncos con caseta, abrevadero, pacas y vallas de salto
  const CAMPO_D = { A: 100, B: 44, cy: -46, puerta: 12, puestos: [[-30, -30], [22, -30], [-4, -58], [62, -44], [-34, -62], [40, -64]] };
  CAMPO_D.solidos = () => { const { A, B, cy, puerta } = CAMPO_D, y0 = cy - B, y1 = cy + B; return [[-A, y0 - 3, A, y0 + 1], [-A, y1 - 2, -puerta - 1, y1 + 1], [puerta + 1, y1 - 2, A, y1 + 1], [-A - 2, y0, -A + 2, y1], [A - 2, y0, A + 2, y1], [-94, y0 + 4, -52, y0 + 33], [-94, -28, -63, -20], [76, y0 + 6, 96, y0 + 20]]; };
  function pintaDoma(g, x, y, M, luz) {
    const { A, B, cy, puerta } = CAMPO_D, r = M.r, h = (i, j, k) => hash3(i + 900, j + 900, k, 17), px = (i, j, c) => { g.fillStyle = c; g.fillRect(x + i, y + j, 1, 1); }, y0 = cy - B, y1 = cy + B, N = "#160f22";
    for (let j = y0 - 10; j <= y1 + 16; j++) for (let i = -A - 14; i <= A + 14; i++) { const u = Math.max(Math.abs(i) / A, Math.abs(j - cy) / B), dentro = u < 1; if (!dentro && h(i, j, 380) < (u - 1) * 7 + 0.12) continue; const pista = CAMPO_D.puestos.some(([a, b]) => { const q = Math.hypot((i - a) / 15, (j - b) / 7); return q > 0.82 && q < 1.2; }); // tierra pisada, con el surco de tanto dar vueltas
      px(i, j, M.tn(dentro ? "#a8885a" : "#8a7048", (h(i >> 1, j >> 1, 381) - 0.5) * 0.26 + (h(i >> 4, j >> 3, 382) - 0.5) * 0.18 + (pista ? -0.2 : 0) + (j < y0 + 5 && dentro ? -0.14 : 0))); if (dentro && h(i, j, 383) < 0.012) { r(i, j - 2, 1, 3, "#7a9a4a"); r(i + 1, j - 1, 1, 2, "#9ac05a"); } else if (dentro && h(i, j, 384) < 0.006) { r(i, j, 2, 1, "rgba(60,40,24,.5)"); r(i + 1, j + 2, 2, 1, "rgba(60,40,24,.4)"); } }
    const cerca = (a, b, an) => { M.suelo(a, b, an, 3); for (const q of [-9, -5]) { r(a, b + q - 1, an, 4, N); for (let i = 0; i < an; i++) { px(a + i, b + q, M.tn("#a8743a", 0.3 + (h(i >> 3, q, 385) - 0.5) * 0.2)); px(a + i, b + q + 1, M.tn("#8a5a2b", (h(i, q, 386) - 0.5) * 0.2)); } } for (let i = 0; i <= an; i += 14) { r(a + i - 1, b - 13, 5, 15, N); r(a + i, b - 12, 3, 13, "#8a5a2b"); r(a + i, b - 12, 1, 13, "#c08a54"); r(a + i, b - 12, 3, 1, "#e0b078"); } };
    cerca(-A, y0, A * 2 - 2); for (const a of [-A, A - 2]) for (let j = y0 + 10; j < y1; j += 12) { r(a - 1, j - 12, 5, 15, N); r(a, j - 11, 3, 13, "#8a5a2b"); r(a, j - 11, 1, 13, "#c08a54"); r(a + 1, j - 8, 1, 14, "#6a4320"); }
    // la caseta: tablas, tejado a dos aguas con heno, puerta partida y herradura
    { const a = -73, b = y0 + 32; M.suelo(a - 20, b, 42, 7); M.pared(a - 18, b, 36, 20, "#9a6238", "madera", { alero: 3 }); r(a - 6, b - 15, 12, 15, N); r(a - 5, b - 14, 10, 6, "#2a1810"); r(a - 5, b - 7, 10, 7, "#b8804a"); r(a - 5, b - 7, 10, 1, "#e0b078"); r(a - 1, b - 7, 1, 7, "#7a4a28"); r(a - 3, b - 13, 5, 4, "#c89058"); r(a - 2, b - 12, 1, 1, N); r(a + 1, b - 12, 1, 1, N); M.tejado(a - 18, b - 20, 36, 15, "#a8642e"); for (const q of [-13, 9]) { r(a + q - 1, b - 14, 7, 7, N); r(a + q, b - 13, 5, 5, "#ffd98a"); r(a + q + 2, b - 13, 1, 5, "#7a4a28"); } r(a - 2, b - 27, 4, 1, "#d8dce8"); r(a - 3, b - 26, 1, 4, "#d8dce8"); r(a + 2, b - 26, 1, 4, "#aab0c0"); luz(a, b - 10, 22, "#ffb860"); }
    // abrevadero, pacas de heno, vallas de salto y armaduras para animales
    { const a = -94, b = -22; M.suelo(a, b, 30, 4); r(a - 1, b - 7, 32, 9, N); r(a, b - 6, 30, 7, "#8a5a2b"); r(a, b - 6, 30, 1, "#c08a54"); r(a + 2, b - 5, 26, 3, "#3f9ad0"); r(a + 4, b - 5, 8, 1, "#b8f0ff"); r(a + 18, b - 4, 6, 1, "#8ad8f8"); }
    for (const [a, b] of [[76, y0 + 20], [85, y0 + 20], [80, y0 + 13]]) { M.suelo(a, b, 11, 3); r(a - 1, b - 9, 13, 10, N); for (let j = 0; j < 8; j++) for (let i = 0; i < 11; i++) px(a + i, b - 8 + j, M.tn("#dcb458", (i < 3 ? 0.2 : i > 8 ? -0.24 : 0) + ((i + j * 2) % 4 === 0 ? -0.2 : 0) + (h(a + i, b + j, 387) - 0.5) * 0.2)); r(a + 3, b - 8, 1, 8, "#a8642e"); r(a + 7, b - 8, 1, 8, "#a8642e"); }
    for (const [a, b, c] of [[36, -10, "#c81e34"], [76, -22, "#3f7fd8"]]) { M.suelo(a, b, 18, 3); for (const q of [0, 16]) { r(a + q - 1, b - 10, 4, 12, N); r(a + q, b - 9, 2, 10, "#f0ece0"); } r(a, b - 7, 18, 4, N); for (let i = 0; i < 17; i++) r(a + 1 + i, b - 6, 1, 2, (i >> 2) % 2 ? "#ffffff" : c); }
    { const a = 6, b = y0 + 9; r(a - 1, b - 12, 34, 3, N); r(a, b - 11, 32, 1, "#c08a54"); for (const [q, c] of [[2, "#b01f35"], [13, "#aeb6c8"], [23, "#b01f35"]]) { r(a + q - 1, b - 10, 9, 9, N); r(a + q, b - 9, 7, 7, c); r(a + q, b - 9, 7, 1, M.tn(c, 0.4)); r(a + q, b - 3, 7, 1, "#ffd23f"); r(a + q + 3, b - 7, 2, 2, "#ffd23f"); } } // mantas y petos de guerra colgados
    // la cerca de delante, con la puerta y su cartel de huella
    cerca(-A, y1, A - puerta - 3); cerca(puerta + 3, y1, A - puerta - 5); for (const a of [-puerta - 3, puerta]) { r(a - 1, y1 - 27, 6, 29, N); r(a, y1 - 26, 4, 27, "#8a5a2b"); r(a, y1 - 26, 1, 27, "#c08a54"); } r(-puerta - 5, y1 - 32, puerta * 2 + 12, 9, N); r(-puerta - 4, y1 - 31, puerta * 2 + 10, 7, "#a8743a"); r(-puerta - 4, y1 - 31, puerta * 2 + 10, 1, "#dca868"); r(0, y1 - 28, 4, 3, "#2a1a14"); r(-1, y1 - 30, 1, 2, "#2a1a14"); r(1, y1 - 30, 1, 1, "#2a1a14"); r(3, y1 - 30, 1, 1, "#2a1a14"); r(5, y1 - 30, 0, 2, "#2a1a14");
  }
  const CAMPO_S = { A: 104, B: 40, cy: -40, puerta: 12, pista: [0, -38, 66, 22], aros: [-132, -90, -48], robots: [[85, -53], [85, -24]], col: ["#5fe8ff", "#ff6ad8", "#ffd23f"] };
  CAMPO_S.dentro = (a, b, m = 0) => { const u = Math.abs(a), v = Math.abs(b - CAMPO_S.cy), A = CAMPO_S.A + m, B = CAMPO_S.B + m; return u <= A && v <= B && (u - (A - 24)) / 24 + (v - (B - 16)) / 16 <= 1; };
  CAMPO_S.valla = (a, b) => !CAMPO_S.dentro(a, b) && CAMPO_S.dentro(a, b, 3) && !(b > CAMPO_S.cy && Math.abs(a) < CAMPO_S.puerta);
  CAMPO_S.enPista = (u) => { const [cx, cy, rx, ry] = CAMPO_S.pista, q = u * 6.2832; return [cx + Math.cos(q) * rx, cy + Math.sin(q) * ry]; }; // u de 0 a 1; por arriba se va hacia la derecha
  CAMPO_S.postes = () => { const { A, B, cy, puerta } = CAMPO_S; return [[-A + 23, cy - B - 1], [A - 23, cy - B - 1], [-A - 1, cy - B + 16], [A + 1, cy - B + 16], [-A - 1, cy + B - 16], [A + 1, cy + B - 16], [-A + 23, cy + B + 1], [A - 23, cy + B + 1], [-puerta - 2, cy + B + 1], [puerta + 2, cy + B + 1]]; };
  CAMPO_S.solidos = () => { const { A, B, cy, puerta } = CAMPO_S, R = [[-A + 24, cy - B - 3, A - 24, cy - B + 1], [-A + 24, cy + B - 1, -puerta - 1, cy + B + 3], [puerta + 1, cy + B - 1, A - 24, cy + B + 3], [-A - 3, cy - B + 16, -A + 1, cy + B - 16], [A - 1, cy - B + 16, A + 3, cy + B - 16]];
    for (let k = 0; k <= 8; k++) for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const X = sx * (A - 24 + k * 3 + 1), Y = cy + sy * (B - k * 2 + 1); R.push([X - 2, Y - 3, X + 2, Y + 1]); } // las cuatro esquinas, en escalera
    return [...R, [-101, cy - 13, -78, cy - 1], [-101, cy + 19, -75, cy + 25], ...CAMPO_S.robots.map(([a, b]) => [a - 5, b - 5, a + 6, b + 1]), [47, cy - 32, 75, cy - 23], [-71, cy - 30, -45, cy - 24], [-33, cy - B - 9, 33, cy - B - 3]]; };
  function pintaCampoSuper(g, x, y, M, luz) {
    const { A, B, cy, puerta, dentro, valla } = CAMPO_S, r = M.r, h = (i, j, k) => hash3(i + 700, j + 700, k, 13), px = (i, j, c) => { g.fillStyle = c; g.fillRect(x + i, y + j, 1, 1); }, N = "#10142a";
    // 1) alrededor, el suelo chamuscado de tanto despegue: se deshace en el terreno
    for (let j = cy - B - 13; j <= 15; j++) for (let i = -A - 14; i <= A + 14; i++) { if (dentro(i, j, 3) || !dentro(i, j, 12)) continue; let d = 1; while (d < 9 && !dentro(i, j, 3 + d)) d++; if (h(i, j, 600) * 9 > d + 0.5) px(i, j, h(i, j, 601) < 0.5 ? `rgba(38,44,74,${0.66 - d * 0.06})` : `rgba(104,116,156,${0.5 - d * 0.05})`); }
    for (let j = 3; j < 16; j++) for (let i = -puerta; i < puerta; i++) if (h(i, j, 604) < 1.15 - j / 15) px(i, j, M.tn("#4a5680", (h(i >> 2, j >> 1, 605) - 0.5) * 0.3 - (Math.abs(i) > puerta - 2 ? 0.2 : 0))); // la entrada
    // 2) el suelo: planchas de chapa azul noche con juntas, remaches y brillo hacia el centro
    for (let j = cy - B; j <= cy + B; j++) for (let i = -A; i <= A; i++) { if (!dentro(i, j)) continue; const v = j - cy + 80, f = v >> 3, o = i + 300 + (f & 1) * 7, jun = v % 8 === 0 || o % 14 === 0, cla = v % 8 === 1 || o % 14 === 1, e = Math.hypot(i / A, (j - cy) / B);
      px(i, j, (v % 8 === 4 && (o % 14 === 3 || o % 14 === 11)) ? "#8a98c4" : M.tn("#3a4670", (jun ? -0.34 : cla ? 0.16 : (h(Math.floor(o / 14), f, 602) - 0.5) * 0.2) + 0.12 - e * 0.26 + (h(i, j, 603) - 0.5) * 0.07 + (j < cy - B + 9 ? -0.12 : 0))); }
    for (let k = 0; k < 26; k++) { const a = Math.round((h(k, 1, 606) - 0.5) * A * 1.7), b = Math.round(cy + (h(k, 2, 606) - 0.5) * B * 1.6); if (!dentro(a, b, -6)) continue; for (let q = 0; q < 7; q++) px(a + q - (q >> 1), b + (q >> 1), "rgba(12,14,34,.42)"); px(a + 1, b - 1, "rgba(200,220,255,.3)"); } // arañazos de aterrizajes
    // 3) pintado en el suelo: la pista de vuelo a trazos, la estrella del centro y las bases de los aros
    const [tx, ty, rx, ry] = CAMPO_S.pista; for (let k = 0; k < 560; k++) { if (k % 14 > 8) continue; const q = k / 560 * 6.2832; px(Math.round(tx + Math.cos(q) * rx), Math.round(ty + Math.sin(q) * ry), k % 14 < 2 ? "#c8f8ff" : "#3fb0d4"); }
    for (let k = 0; k < 300; k++) { const q = k / 300 * 6.2832; px(Math.round(tx + Math.cos(q) * 25), Math.round(ty + Math.sin(q) * 12.5), h(k, 3, 607) < 0.85 ? "#e8f0ff" : "#8a98c4"); px(Math.round(tx + Math.cos(q) * 22), Math.round(ty + Math.sin(q) * 11), "#6a7cb0"); }
    { const V = []; for (let k = 0; k < 10; k++) { const q = -Math.PI / 2 + k * Math.PI / 5, d = k % 2 ? 7.5 : 19; V.push([Math.cos(q) * d, Math.sin(q) * d * 0.5]); } const en = (a, b) => { let c = false; for (let k = 0, n = 9; k < 10; n = k++) if ((V[k][1] > b) !== (V[n][1] > b) && a < (V[n][0] - V[k][0]) * (b - V[k][1]) / (V[n][1] - V[k][1]) + V[k][0]) c = !c; return c; };
      for (let j = -10; j <= 10; j++) for (let i = -19; i <= 19; i++) if (en(i + 0.5, j + 0.5)) px(tx + i, ty + j, !en(i + 0.5, j - 0.5) ? "#fff3a8" : !en(i + 0.5, j + 1.5) ? "#b8860b" : M.tn("#ffd23f", (i < 0 ? 0.14 : -0.12) + (h(i, j, 608) - 0.5) * 0.1)); }
    CAMPO_S.aros.forEach((gr, k) => { const [a, b] = CAMPO_S.enPista(gr / 360).map(Math.round), c = CAMPO_S.col[k]; for (let j = -3; j <= 3; j++) for (let i = -6; i <= 6; i++) { const d = Math.hypot(i / 6, j / 3); if (d <= 1) px(a + i, b + j, d > 0.82 ? N : d > 0.55 ? c : d > 0.3 ? "#1c2444" : "#ffffff"); } luz(a, b, 12, c); });
    // 4) el bordillo: chapa baja con su cara, su canto claro y una tira de luces
    const H = 5; for (let j = cy - B - 4; j <= cy + B + 4; j++) for (let i = -A - 4; i <= A + 4; i++) if (valla(i, j)) px(i + 2, j + 2, "rgba(6,8,24,.34)");
    for (let j = cy - B - 4; j <= cy + B + 4; j++) for (let i = -A - 4; i <= A + 4; i++) { if (!valla(i, j)) continue; const cara = !valla(i, j + 1), o = i + 400;
      if (cara) for (let k = 0; k < H; k++) px(i, j - k, k === 0 ? N : k === 2 ? (o % 6 < 3 ? "#5fe8ff" : "#1f6f9a") : M.tn("#56648e", (k > 2 ? 0.16 : -0.16) + (o % 12 === 0 ? -0.3 : 0) + (i < 0 ? 0.05 : -0.06)));
      px(i, j - H, !valla(i, j - 1) ? N : M.tn("#aab8dc", (cara ? 0.34 : 0.06) + (o % 12 === 0 ? -0.26 : (h(i, j, 609) - 0.5) * 0.1) + (!valla(i - 1, j) ? 0.2 : !valla(i + 1, j) ? -0.3 : 0))); }
    for (let i = -puerta; i < puerta; i++) for (let j = 0; j < 3; j++) px(i, cy + B + j, ((i + j + 40) >> 2) % 2 ? "#ffd23f" : "#1a1a24"); // la raya de la puerta
    // postes con su luz en la punta (los de la puerta, rosa)
    const poste = (a, b, c) => { M.suelo(a - 1, b + 1, 4, 5); r(a - 2, b - 13, 5, 15, N); r(a - 1, b - 12, 3, 13, "#8a98c0"); r(a - 1, b - 12, 1, 13, "#e4ecff"); r(a + 1, b - 12, 1, 13, "#4a5680"); r(a - 1, b - 7, 3, 1, N); r(a - 1, b - 2, 3, 1, "#5a6890"); r(a - 2, b - 17, 5, 5, N); r(a - 1, b - 16, 3, 3, c); r(a - 1, b - 16, 1, 1, "#ffffff"); luz(a, b - 15, 13, c); };
    const PO = CAMPO_S.postes(); PO.slice(0, 4).forEach(([a, b]) => poste(a, b, "#5fe8ff"));
    // 5) el marcador, detrás del bordillo del fondo: dos patas, pantalla con marco y altavoces (lo que pone, en campoSuper)
    { const b = cy - B - 3; for (const a of [-27, 25]) { M.suelo(a, b + 1, 3, 5); r(a - 1, b - 14, 5, 15, N); r(a, b - 14, 3, 14, "#7482aa"); r(a, b - 14, 1, 14, "#d0dcf8"); r(a + 2, b - 14, 1, 14, "#3e4a70"); for (let k = 0; k < 14; k += 4) r(a, b - 1 - k, 3, 1, "#2a3454"); }
      r(-34, b - 36, 68, 24, N); r(-33, b - 35, 66, 22, "#6a78a4"); r(-33, b - 35, 66, 1, "#e4ecff"); r(-33, b - 35, 1, 22, "#b4c2e6"); r(32, b - 34, 1, 21, "#38446a"); r(-33, b - 14, 66, 1, "#38446a"); r(-31, b - 33, 62, 18, N); r(-30, b - 32, 60, 16, "#081226");
      for (let j = 0; j < 16; j += 2) r(-30, b - 32 + j, 60, 1, "#0c1a34"); for (const a of [-33, 30]) { r(a, b - 39, 4, 4, N); r(a + 1, b - 38, 2, 2, "#ff6ad8"); luz(a + 2, b - 37, 9, "#ff6ad8"); } r(-6, b - 12, 12, 3, N); r(-5, b - 11, 10, 1, "#5fe8ff"); luz(0, b - 24, 30, "#5fe8ff"); }
    // 6) perchero de capas de repuesto (al fondo, a la izquierda)
    { const a = -70, b = cy - 24; M.suelo(a, b + 1, 24, 4); for (const q of [a, a + 23]) { r(q - 1, b - 15, 3, 16, N); r(q, b - 14, 1, 14, "#c4d0ee"); r(q - 2, b - 1, 5, 2, N); } r(a - 1, b - 16, 26, 3, N); r(a, b - 15, 24, 1, "#e4ecff");
      [["#d8283c", "#ff6a7a", "#8c1424"], ["#2f6fe0", "#7aa8ff", "#1a3f90"], ["#12a093", "#5fe0d0", "#0b625c"], ["#f0a81e", "#ffe08a", "#a86c0a"], ["#8a4fd8", "#c098ff", "#522a90"]].forEach(([c, c1, c2], k) => { const q = a + 2 + k * 4 + (k > 2 ? 1 : 0); r(q - 1, b - 14, 5, 11 + (k % 2), N); r(q, b - 13, 3, 9 + (k % 2), c); r(q, b - 13, 1, 8 + (k % 2), c1); r(q + 2, b - 12, 1, 8 + (k % 2), c2); r(q + 1, b - 14, 1, 1, "#e4ecff"); }); }
    // 7) las rocas de levantar (al fondo, a la derecha), con sus toneladas apuntadas en tiza
    const roca = (a, b, R, k) => { M.suelo(a - R + 1, b + 1, R * 2 - 2, 4); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i / R, j / (R * 0.82)) + (h(i >> 1, j >> 1, 610 + k) - 0.5) * 0.16; if (d > 1.05) continue; px(a + i, b - Math.round(R * 0.8) + j, d > 0.88 ? N : M.tn(["#8c8698", "#9a8f8a", "#7f8aa0"][k % 3], (-i * 0.6 - j) / R * 0.3 + (h(i, j, 613 + k) - 0.5) * 0.16 + ((i + j * 2 + k) % 7 === 0 ? -0.2 : 0))); } };
    roca(60, cy - 29, 5, 0); roca(53, cy - 24, 6, 1); roca(67, cy - 24, 7, 2); for (const [a, b] of [[65, cy - 31], [67, cy - 31], [69, cy - 31], [66, cy - 29], [68, cy - 29]]) px(a, b, "rgba(255,250,235,.8)");
    // 8) rampa de despegue (a la izquierda): sube hacia la pista, con flechas amarillas y celosía por debajo
    { const a0 = -100, b0 = cy - 2, al = (i) => Math.round(2 + i * 0.56); M.suelo(a0 + 1, b0 + 1, 22, 6); r(a0 + 22, b0 - 21, 1, 22, N);
      for (let i = 0; i < 22; i++) { const hh = al(i); for (let k = 0; k <= hh; k++) px(a0 + i, b0 - k, k === 0 || i === 0 || i === 21 || k === hh ? N : (i % 6 === 3 || (i + k) % 6 === 0) ? "#8492ba" : "#252e4c");
        for (let d = 1; d <= 7; d++) px(a0 + i, b0 - hh - d, d === 7 ? N : M.tn("#b4c0e2", (d < 3 ? -0.2 : d > 5 ? 0.22 : 0.02) - (i % 7 === 6 ? 0.26 : 0) + (h(i, d, 616) - 0.5) * 0.08)); }
      for (const c of [3, 9, 15]) for (let d = 2; d <= 6; d++) { px(a0 + c + 2 - Math.abs(d - 4), b0 - al(c + 1) - d, "#7a5a00"); } luz(a0 + 20, b0 - 18, 10, "#ffd23f"); }
    // 9) las pesas imposibles: una barra con un planeta en cada punta, en su soporte
    { const a = -88, b = cy + 24; M.suelo(a - 11, b + 1, 24, 5); for (const q of [a - 4, a + 3]) { r(q - 1, b - 10, 4, 11, N); r(q, b - 9, 2, 9, "#8492ba"); r(q, b - 9, 1, 9, "#dfe8ff"); r(q - 1, b - 12, 1, 3, N); r(q + 2, b - 12, 1, 3, N); r(q - 2, b - 1, 6, 2, N); r(q - 1, b - 1, 4, 1, "#5a6890"); }
      r(a - 12, b - 12, 25, 3, N); r(a - 11, b - 11, 23, 1, "#e4ecff");
      const planeta = (cx, cy2, c, anillo) => { for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const d = Math.hypot(i, j); if (d > 6.3) continue; px(cx + i, cy2 + j, d > 5.3 ? N : M.tn(c, (-i - j * 1.2) / 6 * 0.32 + ((j + 12) % 4 === 0 ? -0.2 : 0) + (h(i, j, 617) - 0.5) * 0.1)); } r(cx - 9, cy2 + 1, 19, 3, N); r(cx - 8, cy2 + 2, 17, 1, anillo); r(cx - 8, cy2 + 2, 5, 1, "#ffffff"); for (let i = -4; i <= 4; i++) px(cx + i, cy2 + 1 - (Math.abs(i) < 3 ? 1 : 0), M.tn(c, 0.1 - i * 0.05)); };
      planeta(a - 10, b - 11, "#d8763a", "#f4dcae"); planeta(a + 11, b - 11, "#3aa8c8", "#c8f0ff"); }
    // 10) robots-diana (a la derecha): abollados de tanto rayo, con la diana en el pecho
    CAMPO_S.robots.forEach(([a, b], k) => { M.suelo(a - 4, b + 1, 10, 5); for (const q of [-4, 3]) { r(a + q - 1, b - 4, 4, 5, N); r(a + q, b - 3, 2, 3, "#5a6890"); r(a + q, b - 3, 1, 3, "#aab8dc"); } r(a - 6, b - 16, 13, 13, N);
      for (let j = 0; j < 11; j++) for (let i = 0; i < 11; i++) px(a - 5 + i, b - 15 + j, M.tn(["#7c88ac", "#8a8c9c", "#6f8aa4"][k], (i < 2 ? 0.3 : i > 8 ? -0.3 : 0) + (j === 0 ? 0.3 : j === 10 ? -0.3 : 0) + (h(i >> 1, j >> 1, 620 + k) < 0.14 ? -0.34 : 0) + (h(i, j, 623 + k) - 0.5) * 0.08));
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const d = Math.hypot(i, j); if (d < 3.6) px(a - 1 + i, b - 10 + j, d > 2.7 ? N : d > 1.6 ? "#f4f0e4" : d > 0.6 ? "#d8283c" : "#ffd23f"); }
      for (const q of [-8, 6]) { r(a + q, b - 15, 3, 9, N); r(a + q + (q < 0 ? 1 : 0), b - 14, 2, 7, q < 0 ? "#aab8dc" : "#4a5680"); } r(a - 5, b - 24, 11, 9, N); r(a - 4, b - 23, 9, 7, "#9aa6c8"); r(a - 4, b - 23, 9, 1, "#e4ecff"); r(a - 4, b - 23, 1, 7, "#c8d4f0"); r(a + 4, b - 22, 1, 6, "#5a6890"); r(a - 4, b - 21, 7, 3, "#141a2c"); r(a - 3, b - 20, 2, 1, "#ff5a6a"); r(a, b - 20, 2, 1, "#ff5a6a");
      r(a, b - 28, 1, 4, "#c4d0ee"); r(a - 1, b - 30, 3, 3, N); r(a, b - 29, 1, 1, "#ffd23f"); if (k === 1) { r(a + 2, b - 14, 3, 1, "#2a1a1a"); r(a + 3, b - 13, 1, 2, "#2a1a1a"); } });
    PO.slice(4).forEach(([a, b], k) => poste(a, b, k >= 4 ? "#ff6ad8" : "#5fe8ff"));
  }
  // la cueva de las incursiones: peñasco con vetas, boca oscura con estalactitas, cristales, raíles y antorchas
  function pintaCueva(g, x, y, M, luz) {
    const r = M.r, h = (i, j, k) => hash3(i + 500, j + 500, k, 11), px = (i, j, c) => { g.fillStyle = c; g.fillRect(x + i, y + j, 1, 1); };
    const alto = (i) => { const u = Math.abs(i) / 54; return u >= 1 ? 0 : Math.round(58 * Math.sqrt(1 - u ** 2.4) + (h(i >> 3, 1, 360) - 0.5) * 9 + Math.sin(i * 0.21) * 2.5); }, boca = (i, j) => { const u = Math.abs(i) / 14; return u < 1 && -j < 27 * Math.sqrt(1 - u ** 3) + (h(i >> 1, 2, 361) - 0.5) * 3; };
    for (let j = -6; j < 20; j++) for (let i = -66; i <= 66; i++) { const d = Math.hypot(i / 62, (j - 1) / 15); if (d < 1 && h(i, j, 362) < 1.2 - d) px(i, j, h(i >> 1, j, 363) < 0.5 ? "rgba(74,60,66,.7)" : "rgba(110,90,84,.55)"); }
    M.suelo(-50, 3, 100, 9);
    for (let i = -54; i <= 54; i++) { const H = alto(i); if (H < 3) continue; for (let k = -1; k <= H; k++) { const j = 2 - k; if (k === -1 || k === H) { px(i, j, "#160f22"); continue; } if (boca(i, j)) continue;
      let d1 = 1e9, d2 = 1e9, cx = 0, cy = 0; const ci = Math.floor(i / 15), cj = Math.floor(j / 12); for (let q = -1; q <= 1; q++) for (let w = -1; w <= 1; w++) { const vx = (ci + q + 0.1 + h(ci + q, cj + w, 364) * 0.8) * 15, vy = (cj + w + 0.1 + h(ci + q, cj + w, 371) * 0.8) * 12, d = Math.hypot(i - vx, (j - vy) * 1.25); if (d < d1) { d2 = d1; d1 = d; cx = vx; cy = vy; } else if (d < d2) d2 = d; }
      const grieta = d2 - d1 < 1.1, cara = (cx - i) * 0.022 + (cy - j) * 0.034; // cada peña, clara arriba a la izquierda y oscura abajo a la derecha
      const l = (h(Math.round(cx), Math.round(cy), 365) - 0.5) * 0.22 + cara + (grieta ? -0.42 : 0) + (i < -22 ? 0.08 : i > 24 ? -0.16 : 0) + (k > H - 5 ? 0.2 : 0) - (k < 7 ? 0.14 : 0) + (h(i, j, 366) - 0.5) * 0.14 + (h(i >> 2, j >> 1, 372) < 0.08 ? -0.16 : 0); px(i, j, k > H - 4 + h(i, 3, 367) * 3 - 2 && h(i >> 1, 4, 368) < 0.75 ? M.tn("#5f9a4a", (h(i, j, 369) - 0.5) * 0.5) : M.tn("#7c7490", l)); } }
    for (let j = -30; j <= 2; j++) for (let i = -15; i <= 15; i++) { if (!boca(i, j)) continue; const borde = !boca(i - 1, j) || !boca(i + 1, j) || !boca(i, j - 1), u = Math.hypot(i / 14, (j + 6) / 22); px(i, j, borde ? "#160f22" : M.tn("#0f2438", 0.16 - u * 0.3 + (h(i >> 1, j >> 1, 370) - 0.5) * 0.12)); }
    for (const [a, l] of [[-9, 6], [-4, 9], [2, 5], [7, 8]]) for (let k = 0; k < l; k++) r(a - ((l - k) >> 2), -25 + Math.abs(a) * 0.5 + k, 1 + ((l - k) >> 1), 1, k < 2 ? "#5e5672" : "#8a82a0"); // estalactitas
    for (const [a, b] of [[-5, -13], [-2, -13], [5, -9], [8, -9]]) r(a, b, 1, 2, "#ffd84a"); luz(0, -8, 22, "#3fb8e8"); // algo mira desde dentro
    for (let j = 0; j < 18; j++) { r(-6, j, 1, 1, "#9aa2b8"); r(5, j, 1, 1, "#6a7288"); if (j % 4 === 1) { r(-8, j, 16, 2, "#6a4528"); r(-8, j, 16, 1, "#946544"); r(-6, j, 1, 1, "#dfe6f4"); r(5, j, 1, 1, "#aab2c8"); } } // raíles
    for (const [a, b, hh, c, l, d] of [[-34, 4, 17, "#4ac8e8", "#c8f8ff", "#1f6a94"], [-28, 6, 11, "#6ad8f0", "#e0fcff", "#2a7aa0"], [-40, 6, 9, "#4ac8e8", "#c8f8ff", "#1f6a94"], [31, 5, 14, "#b07aff", "#ead8ff", "#5a2aa8"], [37, 7, 9, "#c08aff", "#f0e4ff", "#6a34b8"]]) { for (let k = 0; k <= hh; k++) { const m = k > hh - 4 ? Math.ceil((hh - k) / 2) : 3; r(a - m - 1, b - k, m * 2 + 2, 1, "#160f22"); r(a - m, b - k, m, 1, l); r(a, b - k, m, 1, k % 5 === 4 ? c : d); if (m > 1) r(a - 1, b - k, 2, 1, c); } luz(a, b - hh / 2, 16, c); }
    for (const a of [-19, 17]) { r(a - 1, -16, 4, 18, "#160f22"); r(a, -15, 2, 16, "#8a5a2b"); r(a, -15, 1, 16, "#c08a54"); r(a - 1, -18, 4, 3, "#4a5068"); r(a - 1, -22, 4, 4, "#ff8a2a"); r(a, -24, 2, 5, "#ffc84a"); r(a, -20, 2, 2, "#fff6d0"); luz(a + 1, -20, 20, "#ffa040"); }
    r(24, -8, 3, 14, "#160f22"); r(25, -8, 1, 13, "#8a5a2b"); r(18, -15, 16, 9, "#160f22"); r(19, -14, 14, 7, "#a8743a"); r(19, -14, 14, 1, "#dca868"); r(22, -12, 2, 3, "#2a1a14"); r(27, -12, 2, 3, "#2a1a14"); r(24, -10, 3, 2, "#2a1a14"); // cartel de peligro
  }
  function pixelSprite(w, h, pinta) {
    const PX = 2, PY = 4, SW = w + PX * 2, SH = h + PY + 2, cel = Array.from({ length: SH }, () => new Array(SW).fill(null));
    pinta((i, j, ww, hh, c) => { for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) { const X = i + PX + x, Y = j + PY + y; if (X >= 0 && Y >= 0 && X < SW && Y < SH) cel[Y][X] = c; } });
    const cv = document.createElement("canvas"); cv.width = SW; cv.height = SH; const g = cv.getContext("2d");
    const ll = (X, Y) => X >= 0 && Y >= 0 && X < SW && Y < SH && cel[Y][X];
    g.fillStyle = "#120c20";
    for (let Y = 0; Y < SH; Y++) for (let X = 0; X < SW; X++) if (!cel[Y][X] && (ll(X - 1, Y) || ll(X + 1, Y) || ll(X, Y - 1) || ll(X, Y + 1))) g.fillRect(X, Y, 1, 1);
    for (let Y = 0; Y < SH; Y++) for (let X = 0; X < SW; X++) {
      const c = cel[Y][X]; if (!c) continue; if (c[0] === "!") { g.fillStyle = c.slice(1); g.fillRect(X, Y, 1, 1); continue; } // «!» = sin sombrear (luces)
      let col = hex(c);
      if (!ll(X, Y + 1)) col = mezclaA(col, OSCURO, 0.3); else if (!ll(X, Y - 1)) col = mezclaA(col, [255, 255, 255], 0.25);
      if (!ll(X + 1, Y)) col = mezclaA(col, OSCURO, 0.15);
      g.fillStyle = css(col); g.fillRect(X, Y, 1, 1);
    }
    return { cv, ax: PX + (w >> 1), ay: PY + h - 1 };
  }
  const MUSEO_DX = 186, PASO_MON = 30, monX = (i) => (i ? 101 + i * PASO_MON : 72); // dónde va el museo y cada cuánto un monumento (desde el palacio)
  // museo y monumentos con volumen y textura (sprites de píxel: luz arriba, sombra abajo y a la derecha, juntas y estrías)
  const SPR_M = {};
  function spriteMuseo() { // templo grande: escalinata, ocho columnas, relieve en el frontón, cúpula detrás y dos leones
    return SPR_M.museo || (SPR_M.museo = pixelSprite(82, 66, (R) => {
      const gr = (x, y, w, h, c, d, k) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (hash3(x + i, y + j, 171, 7) < k) R(x + i, y + j, 1, 1, hash3(x + i, y + j, 172, 7) < 0.5 ? c : d); };
      // cúpula de cobre verde con linterna, detrás del frontón
      for (let k = 0; k < 13; k++) { const w = Math.round(Math.sqrt(1 - ((12 - k) / 13) ** 2) * 34) & ~1; R(41 - w / 2, 6 + k, w, 1, "#5f9f8a"); R(41 - w / 2, 6 + k, Math.max(1, w >> 2), 1, "#9fd8c0"); R(41 + w / 2 - (w >> 2), 6 + k, w >> 2, 1, "#3f7568"); }
      for (const [x, y] of [[31, 10], [36, 7], [45, 7], [50, 10]]) R(x, y, 1, 19 - y, "#3a6a5e"); R(24, 18, 34, 3, "#d8ccb0"); R(24, 18, 34, 1, "#fff4dc"); R(38, 2, 6, 5, "#e8dcc0"); R(40, 3, 2, 4, "!#ffe08a"); R(39, 1, 4, 1, "#c9a23a"); R(41, -2, 1, 3, "#ffd23f");
      // escalinata de cinco peldaños, con las zancas a los lados
      [[2, 63, 78, "#a89c84"], [5, 60, 72, "#b8ac94"], [8, 57, 66, "#c6bca6"], [11, 54, 60, "#d2c8b2"], [14, 52, 54, "#dcd2bc"]].forEach(([x, y, w, k]) => { R(x, y, w, 3, k); R(x, y, w, 1, "#f2ead6"); R(x, y + 2, w, 1, "#8f8570"); for (let i = x + 4; i < x + w - 2; i += 9) R(i, y + 1, 1, 1, "#94896f"); });
      // cuerpo: sillares, alas laterales y sombra bajo el pórtico
      R(6, 27, 70, 26, "#a99a7e"); for (let y = 28, f = 0; y < 53; y += 4, f++) { R(6, y, 70, 1, "#8f8066"); for (let x = 6 + (f % 2) * 4; x < 76; x += 8) R(x, y + 1, 1, 3, "#978870"); } gr(7, 28, 68, 24, "#bdaf92", "#8a7b60", 0.09);
      R(6, 27, 70, 3, "#6a5c48"); R(6, 30, 70, 1, "#84745a");
      // puerta de bronce con arco y luz dentro; estandartes
      R(34, 33, 14, 20, "#6a5636"); R(35, 32, 12, 1, "#c9a23a"); R(36, 34, 10, 19, "#2a1a12"); R(37, 36, 8, 17, "!#ffb95a"); R(38, 38, 6, 15, "!#ffe2a0"); R(36, 34, 2, 19, "#5a3a22"); R(44, 34, 2, 19, "#4a2e1a"); R(37, 42, 1, 2, "#ffd23f"); R(44, 42, 1, 2, "#ffd23f");
      for (const x of [22, 56]) { R(x - 1, 31, 6, 1, "#c9a23a"); R(x, 32, 4, 13, "#b8283f"); R(x, 32, 1, 13, "#e85a70"); R(x + 3, 32, 1, 13, "#7a1828"); R(x + 1, 36, 2, 3, "#ffd23f"); R(x, 45, 1, 2, "#b8283f"); R(x + 3, 45, 1, 2, "#7a1828"); R(x + 1, 45, 2, 1, "#b8283f"); }
      // ocho columnas con éntasis, estrías, capitel y basa, y su sombra en el muro
      [7, 16, 26, 0, 0, 51, 61, 70].forEach((x, i) => { if (!x) return; R(x + 5, 30, 1, 22, "#7d6e56"); R(x, 29, 5, 23, "#ece2cc"); R(x, 29, 1, 23, "#fffaf0"); R(x + 1, 29, 1, 23, "#f6eeda"); R(x + 3, 29, 1, 23, "#cabd9f"); R(x + 4, 29, 1, 23, "#a99c80"); for (let y = 32; y < 50; y += 6) R(x + 2, y, 1, 4, "#d6cab0"); R(x - 1, 26, 7, 2, "#f8efda"); R(x, 28, 5, 1, "#b8aa8c"); R(x - 1, 27, 1, 2, "#d8b84a"); R(x + 5, 27, 1, 2, "#b8901f"); R(x - 1, 51, 7, 2, "#e0d6be"); R(x - 1, 52, 7, 1, "#a89a7c"); });
      // arquitrabe, friso con triglifos y rosetas doradas, y cornisa
      R(4, 21, 74, 5, "#e2d6b8"); R(4, 25, 74, 1, "#a8997a"); R(3, 20, 76, 1, "#fff6e0"); for (let x = 7; x < 76; x += 6) { R(x, 22, 1, 3, "#a89878"); R(x + 1, 22, 1, 3, "#c4b594"); R(x + 4, 23, 1, 1, "#d4af37"); }
      // frontón con relieve: el planeta mitad sol mitad luna y dos figuras; acróteras de oro
      for (let k = 0; k < 11; k++) { const w = Math.round(74 * (k + 1) / 11), x = 41 - (w >> 1); if (k < 1) continue; R(x, 9 + k, w, 1, "#ded1b0"); R(x, 9 + k, 2, 1, "#fff6e0"); R(x + w - 2, 9 + k, 2, 1, "#a8997a"); if (k > 2) R(x + 5, 9 + k, w - 10, 1, k === 10 ? "#e2d6b8" : "#b09f7c"); }
      R(38, 12, 3, 6, "!#ffd23f"); R(41, 12, 3, 6, "!#9b7bff"); R(39, 11, 4, 1, "#c9a23a"); R(39, 18, 4, 1, "#8a6a1f"); for (const [x, d] of [[31, 1], [49, -1]]) { R(x, 15, 2, 4, "#efe4c8"); R(x, 14, 2, 1, "#fff6e0"); R(x + (d > 0 ? 2 : -2), 15, 2, 1, "#efe4c8"); } R(24, 17, 4, 2, "#d8caa6"); R(54, 17, 4, 2, "#d8caa6");
      R(3, 16, 2, 4, "#d4af37"); R(3, 15, 1, 1, "#fff0a0"); R(77, 16, 2, 4, "#b8901f"); 
      // leones de piedra en las zancas
      for (const [x, d] of [[7, 1], [68, -1]]) { R(x, 56, 8, 4, "#b8ac94"); R(x, 56, 8, 1, "#eee4cc"); R(x + 1, 52, 6, 4, "#d8c69a"); R(d > 0 ? x + 5 : x, 49, 4, 4, "#c9a86a"); R(d > 0 ? x + 6 : x + 1, 50, 2, 2, "#eedcb0"); R(d > 0 ? x + 7 : x + 1, 50, 1, 1, "#2a1d16"); R(d > 0 ? x : x + 7, 50, 1, 3, "#c9a86a"); }
    }));
  }
  // las piezas del museo: cada hallazgo del Explorador, distinto, bajo su campana de cristal y con su placa. 
  const VITRINA = (i) => [-33 + i * 22, 39]; // las cuatro más recientes, delante; las demás, dentro del museo
  const fuera4 = (H) => { const v = []; H.forEach((que, i) => { if (v.length < 4 && !v.some((q) => q.que === que)) v.push({ que, i }); }); return v; };
  const PIEZAS = { // en una caja de 13 × 14, apoyadas abajo (y = 13)
    "unas huellas gigantes": (R) => { R(0, 0, 13, 14, "#c89a6c"); R(0, 0, 13, 1, "#f0cc9c"); R(0, 0, 1, 14, "#e4b888"); R(12, 1, 1, 13, "#8a6240"); R(0, 13, 13, 1, "#8a6240"); for (const [x, y] of [[4, 7], [3, 8], [3, 9], [4, 10], [5, 11]]) R(x, y, 13 - x * 2, 1, "#5a3a26"); R(4, 7, 5, 1, "#3a2416"); for (const [x, y] of [[1, 4], [4, 2], [7, 2], [10, 4]]) { R(x, y, 2, 3, "#5a3a26"); R(x, y, 2, 1, "#3a2416"); } R(2, 12, 2, 1, "#a87c52"); R(9, 1, 2, 1, "#a87c52"); },
    "un cristal que canta": (R) => { R(1, 11, 11, 3, "#5a5478"); R(1, 11, 11, 1, "#8a84ac"); R(5, 0, 4, 12, "#3fc8e8"); R(5, 0, 2, 12, "#b8f8ff"); R(8, 2, 1, 10, "#1f7aa8"); R(6, -1, 2, 1, "!#ffffff"); R(1, 5, 3, 7, "#58d8f0"); R(1, 5, 1, 7, "#d8fcff"); R(10, 6, 2, 6, "#2fa8d0"); R(10, 6, 1, 6, "#a0f0ff"); R(6, 3, 1, 4, "!#ffffff"); R(11, 1, 1, 3, "!#ffd23f"); R(12, 1, 1, 1, "!#ffd23f"); R(10, 3, 1, 1, "!#ffd23f"); },
    "una nave enterrada": (R) => { R(0, 10, 13, 4, "#9a7450"); R(0, 10, 13, 1, "#d8a878"); R(1, 6, 11, 5, "#8a94ac"); R(2, 5, 9, 1, "#d8e0f0"); R(1, 6, 3, 4, "#c8d0e4"); R(10, 6, 2, 4, "#5a6480"); R(4, 2, 5, 4, "#5ac8a8"); R(4, 2, 2, 3, "!#c8fff0"); for (const x of [2, 5, 8, 11]) R(x, 8, 1, 1, "!#ffd23f"); R(0, 9, 4, 2, "#b08a60"); R(9, 10, 4, 1, "#7a5838"); },
    "una cueva con dibujos": (R) => { R(0, 1, 13, 13, "#a8805c"); R(1, 0, 10, 1, "#d8b088"); R(0, 1, 2, 12, "#c89c74"); R(11, 2, 2, 12, "#6f5038"); R(3, 3, 3, 3, "#e8a030"); R(4, 2, 1, 5, "#e8a030"); R(2, 4, 5, 1, "#e8a030"); R(8, 3, 2, 2, "#e8a030"); for (const x of [3, 6, 9]) { R(x, 8, 1, 3, "#8a2820"); R(x - 1, 9, 3, 1, "#8a2820"); R(x - 1, 11, 1, 1, "#8a2820"); R(x + 1, 11, 1, 1, "#8a2820"); R(x, 7, 1, 1, "#5a1810"); } R(0, 13, 13, 1, "#5a3e2a"); },
    "un huevo enorme": (R) => { R(1, 11, 11, 3, "#b08038"); for (let k = 0; k < 11; k += 2) R(1 + k, 10 + (k % 4 ? 0 : 1), 2, 1, "#e0b860"); for (let y = 0; y < 12; y++) { const w = Math.round(Math.sqrt(1 - ((y - 6.6) / 7) ** 2) * (y < 6 ? 4.3 : 5)); R(6 - w + 1, y, w * 2, 1, "#8fd0a0"); R(6 - w + 1, y, Math.max(1, w >> 1), 1, "#d0f4d4"); R(6 + w - 1, y, 2, 1, "#4f9070"); } for (const [x, y] of [[5, 3], [8, 5], [4, 7], [7, 8], [9, 9]]) { R(x, y, 2, 1, "#e07a50"); R(x, y + 1, 1, 1, "#b05030"); } R(4, 2, 1, 2, "!#ffffff"); R(1, 12, 11, 1, "#7a5420"); },
    "un mapa antiguo": (R) => { R(0, 2, 13, 9, "#ecd8a4"); R(0, 2, 13, 1, "#fff4d4"); R(12, 3, 1, 8, "#b89860"); R(0, 0, 13, 2, "#c8a468"); R(0, 0, 13, 1, "#f0d49c"); R(0, 11, 13, 2, "#c8a468"); R(0, 12, 13, 1, "#8a6a38"); R(2, 4, 4, 3, "#78b088"); R(7, 5, 4, 4, "#d89858"); for (const [x, y] of [[3, 8], [5, 9], [6, 7], [8, 6]]) R(x, y, 1, 1, "#7a3020"); R(9, 6, 3, 1, "#c82838"); R(10, 5, 1, 3, "#c82838"); R(2, 9, 1, 1, "#4a5a8a"); },
    "una fuente de agua dulce": (R) => { R(1, 9, 11, 3, "#a8a0bc"); R(1, 9, 11, 1, "#e4dcf4"); R(4, 12, 5, 2, "#8880a0"); R(2, 9, 9, 1, "#58c8f0"); R(5, 4, 3, 5, "#b8b0cc"); R(3, 4, 7, 1, "#e4dcf4"); R(4, 4, 5, 1, "#58c8f0"); R(6, 0, 1, 4, "!#c8f4ff"); R(5, 1, 1, 1, "!#8ae0ff"); R(7, 1, 1, 1, "!#8ae0ff"); R(3, 5, 1, 4, "!#8ae0ff"); R(9, 5, 1, 4, "!#8ae0ff"); R(10, 10, 2, 2, "#7870a0"); },
    "una estatua sin cara": (R) => { R(2, 12, 9, 2, "#7c7690"); R(2, 12, 9, 1, "#c0b8d4"); R(3, 7, 7, 5, "#b4acc4"); R(2, 8, 9, 4, "#b4acc4"); R(2, 8, 2, 4, "#e8e0f4"); R(9, 8, 2, 4, "#7c7690"); R(4, 0, 5, 7, "#c8c0d8"); R(4, 0, 2, 7, "#f4eefc"); R(8, 1, 1, 6, "#8a84a0"); R(5, 2, 3, 3, "#dcd4e8"); R(5, 0, 3, 1, "#a098b4"); R(6, 9, 1, 3, "#8a84a0"); R(9, 2, 1, 1, "#6f9a6a"); R(3, 11, 2, 1, "#6f9a6a"); },
    "un nido de medusas": (R) => { R(1, 11, 11, 3, "#4a3a6a"); for (let k = 0; k < 6; k++) R(1 + k * 2, 10 + (k & 1), 2, 2, k & 1 ? "#7a5aa0" : "#5f4888"); for (const [x, y, a, b] of [[1, 2, "#ff9ad8", "#ffd8f0"], [7, 0, "#b48aff", "#e4d4ff"], [5, 5, "#6ad8f0", "#d0f8ff"]]) { R(x, y + 1, 5, 2, a); R(x + 1, y, 3, 1, b); R(x, y + 1, 1, 1, b); R(x + 1, y + 3, 1, 2, "!" + a); R(x + 3, y + 3, 1, 3, "!" + a); R(x + 1, y + 1, 1, 1, "!#ffffff"); } },
    "una puerta en una roca": (R) => { R(0, 4, 13, 10, "#8a8098"); R(1, 2, 10, 2, "#a89eb8"); R(3, 0, 6, 2, "#c4bad4"); R(0, 5, 2, 8, "#b4aac4"); R(11, 5, 2, 9, "#5f566e"); R(3, 4, 7, 10, "#2a2038"); R(4, 5, 5, 9, "#8a5a32"); R(4, 5, 1, 9, "#c08a50"); R(6, 5, 1, 9, "#5f3c20"); R(8, 9, 1, 1, "!#ffd23f"); R(4, 13, 5, 1, "!#7affd8"); R(3, 3, 7, 1, "#e4dcf4"); R(1, 12, 1, 2, "#6f9a6a"); R(11, 3, 1, 1, "#6f9a6a"); } };
  // 👹 la horda (idea del creador, 23-12-2026): seis especies que dan miedo, con dos posturas (f) y tres pieles (v)
  const PIEL_M = [["#4a5a4e", "#8fa88a", "#232e2a"], ["#54406a", "#9a7ab8", "#281c38"], ["#6a3a40", "#b87068", "#33181e"]];
  const RAZAS = {
    rastrero: { n: "Rastrero", i: "🦷", d: "Pequeños, rápidos y siempre con hambre. Nunca viene uno solo.", w: 18, h: 15 },
    zancudo: { n: "Zancudo", i: "🕯️", d: "Mide como tres personas. No hace ruido al andar.", w: 20, h: 42 },
    cazador: { n: "Cazador", i: "🦂", d: "Corre a cuatro patas y huele el miedo. La cola pincha.", w: 36, h: 22 },
    mente: { n: "Mente", i: "🧠", d: "No tiene boca, pero la oyes dentro de la cabeza.", w: 20, h: 30 },
    bruto: { n: "Bruto", i: "👹", d: "Una muralla con dientes. Abre las puertas sin usar el pomo.", w: 38, h: 34 },
    reina: { n: "La Reina", i: "👑", d: "De ella salen todos los demás. Solo hay una.", w: 74, h: 66 },
  };
  function spriteMonstruo(k, f = 0, v = 0) {
    const cl = "mo" + k + f + v; if (SPR_M[cl]) return SPR_M[cl]; const [C, L, D] = PIEL_M[v % 3], q = RAZAS[k];
    return (SPR_M[cl] = pixelSprite(q.w, q.h, (R) => {
      const bola = (cx, cy, rx, ry, c = C, l = L, d = D) => { for (let y = -ry; y <= ry; y++) { const m = Math.round(Math.sqrt(Math.max(0, 1 - (y / (ry + 0.4)) ** 2)) * rx); for (let x = -m; x <= m; x++) { const s = x / (rx + 1) + y / (ry + 1) + (hash3(cx + x, cy + y, 401, v) - 0.5) * 0.35; R(Math.round(cx + x), Math.round(cy + y), 1, 1, s < -0.62 ? l : s > 0.55 ? d : c); } } };
      const linea = (x0, y0, x1, y1, g, c = C, l = null) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); R(x, y, g, g, c); if (l) R(x, y, 1, 1, l); } };
      const ojo = (x, y, c = "#ff2a3a", w = 1, h = 1) => R(x, y, w, h, "!" + c), H = "#e8e0c4", HD = "#a89c78", N = "#0c0814", S = "#7a1020";
      if (k === "rastrero") { const b = f; // agachado, todo boca
        linea(3, 9, 1, 13, 2, D); linea(13, 9, 15, 13, 2, D); linea(6, 10, 5 - b, 14, 2, C, L); linea(10, 10, 11 + b, 14, 2, C, L);
        bola(9, 7, 6, 4); for (const x of [4, 7, 10, 13]) R(x, 2 - (x === 7 || x === 10 ? 1 : 0), 1, 2, H); // púas
        R(4, 7, 10, 5 + b, N); R(5, 8 + b, 8, 3, S); for (let x = 4; x < 14; x += 2) { R(x, 7, 1, 2, H); R(x + 1, 10 + b, 1, 2, H); } // dientes
        ojo(5, 4); ojo(7, 5); ojo(10, 5); ojo(12, 4); R(1, 14, 3, 1, H); R(14, 14, 3, 1, H); }
      if (k === "zancudo") { const b = f; // altísimo y flaco, brazos hasta el suelo, cabeza alargada hacia atrás
        linea(8, 24, 6 - b, 32, 2, C, L); linea(6 - b, 32, 7 - b, 41, 1, C); linea(11, 24, 13 + b, 32, 2, D); linea(13 + b, 32, 12 + b, 41, 1, D); R(5 - b, 41, 4, 1, D); R(11 + b, 41, 4, 1, D);
        for (let y = 12; y < 25; y++) { const m = y < 18 ? 3 : y < 22 ? 2 : 1; R(10 - m, y, m * 2 + 1, 1, C); R(10 - m, y, 1, 1, L); R(10 + m, y, 1, 1, D); } for (const y of [14, 16, 18, 20]) { R(8, y, 5, 1, D); R(8, y, 2, 1, L); } // costillas
        linea(7, 12, 3, 21 + b, 1, L); linea(3, 21 + b, 2, 31 + b, 1, C); linea(13, 12, 17, 21 - b, 1, D); linea(17, 21 - b, 18, 31 - b, 1, D); for (const [x, y] of [[1, 32 + b], [3, 32 + b], [2, 33 + b], [17, 32 - b], [19, 32 - b], [18, 33 - b]]) R(x, y, 1, 3, H); // garras
        R(9, 9, 3, 4, D); bola(10, 5, 4, 4); bola(13, 3, 4, 3); R(16, 1, 3, 2, D); R(7, 4, 2, 3, N); R(11, 4, 2, 3, N); ojo(7, 5); ojo(11, 5); R(7, 8, 6, 2, N); for (let x = 7; x < 13; x += 2) R(x, 8, 1, 2, H); }
      if (k === "cazador") { const b = f; // a cuatro patas, cráneo de hueso y cola de escorpión
        linea(8, 11, 4, 4, 3, D); linea(4, 4, 9, 1, 2, C, L); linea(9, 1, 14, 3, 2, C, L); R(15, 4, 2, 3, H); R(16, 6, 1, 3, "#ff5a3a"); // cola
        linea(10, 14, 7 + b * 2, 21, 2, C, L); linea(14, 15, 15 - b, 21, 2, D); linea(22, 14, 21 + b, 21, 2, C, L); linea(25, 14, 28 - b * 2, 21, 2, D);
        bola(16, 12, 9, 5); bola(24, 11, 5, 4); for (let x = 10; x < 25; x += 3) { R(x, 6 + (x % 2), 1, 3, H); R(x + 1, 7 + (x % 2), 1, 1, HD); }
        bola(30, 9, 4, 3, H, "#fffbe8", HD); R(30, 11 + b, 6, 2, H); R(29, 11, 6, 1, N); for (let x = 30; x < 36; x += 2) R(x, 10, 1, 2, "#ffffff"); R(29, 7, 3, 2, N); ojo(30, 8, "#ffb02a"); ojo(33, 8, "#ffb02a"); for (const x of [6 + b * 2, 14 - b, 20 + b, 27 - b * 2]) R(x, 21, 4, 1, H); }
      if (k === "mente") { const b = f; // cerebro que flota, un ojo enorme y tentáculos
        for (let i = 0; i < 6; i++) for (let y = 0; y < 13 - (i % 2) * 3; y++) R(4 + i * 2 + Math.round(Math.sin(y * 0.6 + i + b * 1.6) * 1.4), 16 + y, 1, 1, y > 9 ? "#ff8ad0" : i % 2 ? C : D);
        bola(10, 9, 8, 7, "#a8587a", "#e8a0b8", "#5a2444"); for (const [x, y, w] of [[4, 5, 4], [9, 3, 4], [13, 6, 3], [5, 14, 3], [14, 13, 3], [7, 6, 2], [3, 9, 2]]) { R(x, y, w, 1, "#6a2c50"); R(x + w - 1, y + 1, 1, 1, "#6a2c50"); }
        R(6, 8, 9, 6, "#1a0a18"); R(7, 7, 7, 8, "#1a0a18"); R(7, 8, 7, 6, "!#e8ffe0"); R(9, 8, 3, 6, "!#5aff6a"); R(10, 8, 1, 6, "!#06180a"); R(7, 8, 2, 1, "!#ffffff"); }
      if (k === "bruto") { const b = f; // montaña de músculo, colmillos, cuatro ojos y púas en la espalda
        for (const [x, y, h] of [[8, 4, 5], [13, 1, 6], [19, 0, 6], [25, 1, 6], [30, 4, 5]]) { R(x, y, 2, h, HD); R(x, y, 1, h, H); }
        R(11, 26, 7, 8, D); R(21, 26, 7, 8, D); R(11, 26, 2, 7, C); R(21, 26, 2, 7, C); R(10, 32, 8, 2, D); R(21, 32, 8, 2, D);
        bola(19, 16, 13, 11); bola(6, 14, 5, 5); bola(32, 14, 5, 5, C, C, D); bola(5, 22 + b, 4, 6); bola(33, 23 - b, 4, 6, C, C, D); for (const [x, y] of [[2, 28 + b], [5, 29 + b], [8, 28 + b], [30, 29 - b], [33, 30 - b], [36, 29 - b]]) R(x, y, 1, 3, H);
        bola(19, 12, 7, 5, C, L, D); R(14, 10, 3, 2, N); R(22, 10, 3, 2, N); ojo(15, 10, "#ffb02a", 2, 2); ojo(22, 10, "#ffb02a", 2, 2); ojo(17, 8, "#ff2a3a"); ojo(21, 8, "#ff2a3a");
        R(12, 15, 15, 6 + b, N); R(14, 18, 11, 2 + b, S); for (let x = 13; x < 26; x += 3) { R(x, 15, 2, 2, H); R(x + 1, 19 + b, 1, 2, H); } R(11, 14, 2, 7, H); R(26, 14, 2, 7, H); R(11, 12, 1, 3, H); R(27, 12, 1, 3, H);
        R(13, 24, 13, 1, D); R(15, 26, 9, 1, D); linea(24, 5, 29, 11, 1, S); }
      if (k === "reina") { const b = f; // colosal: abdomen de huevos, seis patas, corona de cuernos y ocho ojos
        for (const [x0, x1, x2] of [[24, 10, 4], [22, 6, 12], [28, 18, 21], [48, 62, 69], [50, 66, 61], [44, 54, 52]]) { linea(x0, 40, x1, 30 - b, 3, D, C); linea(x1, 30 - b, x2, 63, 2, C, L); R(x2 - 1, 63, 4, 2, H); }
        bola(37, 48, 20, 13, "#5a2c4a", "#a8587a", "#2a1026"); for (const [x, y, r] of [[26, 46, 4], [36, 52, 5], [47, 47, 4], [30, 56, 3], [44, 56, 3]]) { bola(x, y, r, r, "#8ad05a", "#d8ff9a", "#3a6a2a"); R(x, y, 2, 2, "#1a3a14"); } // huevos que laten
        bola(37, 31, 11, 9); for (const y of [27, 30, 33, 36]) { R(30, y, 14, 1, D); R(30, y, 5, 1, L); }
        linea(27, 27, 14, 34 + b, 3, C, L); linea(14, 34 + b, 19, 44 + b, 2, C, L); linea(46, 27, 59, 34 - b, 3, D, C); linea(59, 34 - b, 55, 44 - b, 2, D, C); for (const x of [16, 19, 22]) R(x, 45 + b, 1, 5, H); for (const x of [52, 55, 58]) R(x, 45 - b, 1, 5, H);
        for (const [x, y, x2, y2] of [[29, 13, 20, 1], [32, 11, 28, -2], [37, 10, 37, -3], [42, 11, 46, -2], [45, 13, 54, 1]]) { linea(x, y, x2, y2, 2, HD, H); } // corona de cuernos
        bola(37, 16, 10, 8); R(28, 15, 5, 3, N); R(41, 15, 5, 3, N); ojo(29, 15, "#ff2a3a", 3, 2); ojo(42, 15, "#ff2a3a", 3, 2); for (const [x, y] of [[33, 12], [40, 12], [35, 10], [38, 10], [31, 12], [43, 12]]) ojo(x, y, "#ffb02a");
        R(30, 20, 15, 6 + b, N); R(32, 23, 11, 2 + b, S); for (let x = 30; x < 45; x += 2) { R(x, 20, 1, 3, H); R(x + 1, 24 + b, 1, 2, H); } linea(28, 19, 26, 27, 2, HD, H); linea(46, 19, 48, 27, 2, HD, H); }
    }));
  }
  // 🏴 la base de la horda: portal, nidos, torres de hueso y empalizada de colmillos (el creador, 23-12-2026: «que tengan su base y tal»)
  const BASE_M = {
    portal: { n: "El Portal", i: "🌀", d: "De aquí salen todos. Nadie sabe qué hay al otro lado.", w: 62, h: 62 },
    nido: { n: "Nido", i: "🥚", d: "Los huevos laten. Cuando uno se abre, no conviene estar cerca.", w: 46, h: 34 },
    torre: { n: "Torre de hueso", i: "👁️", d: "El ojo no parpadea. Mira siempre hacia el palacio.", w: 26, h: 66 },
    totem: { n: "Altar de cristal", i: "🔮", d: "Aquí afilan los cristales. El zumbido se oye desde el hielo.", w: 34, h: 40 },
    colmillo: { n: "Empalizada de colmillos", i: "🦴", d: "Cada noche clavan unos cuantos más.", w: 11, h: 20 },
  };
  function spriteBase(k, f = 0, v = 0) {
    const cl = "ba" + k + f + v; if (SPR_M[cl]) return SPR_M[cl]; const q = BASE_M[k], H = "#e2d8ba", HL = "#fffbe8", HD = "#9a8e6c", HO = "#6a5f48", C = "#4a2f4e", L = "#7e5684", D = "#24142c";
    return (SPR_M[cl] = pixelSprite(q.w, q.h, (R) => {
      const bola = (cx, cy, rx, ry, c, l, d) => { for (let y = -ry; y <= ry; y++) { const m = Math.round(Math.sqrt(Math.max(0, 1 - (y / (ry + 0.4)) ** 2)) * rx); for (let x = -m; x <= m; x++) { const s = x / (rx + 1) + y / (ry + 1) + (hash3(cx + x, cy + y, 421, v) - 0.5) * 0.4; R(cx + x, cy + y, 1, 1, s < -0.6 ? l : s > 0.5 ? d : c); } } };
      const cuerno = (x0, y0, dx, dy, n, g, curva = 0) => { for (let i = 0; i < n; i++) { const u = i / n, a = Math.max(1, Math.round(g * (1 - u))), x = Math.round(x0 + dx * i + curva * u * u * n), y = Math.round(y0 + dy * i); R(x, y, a, 1, i % 4 === 3 ? HD : H); R(x, y, 1, 1, HL); if (a > 2) R(x + a - 1, y, 1, 1, HO); } };
      const suelo = (y0, w) => { for (let y = 0; y < 5; y++) { const m = Math.round(w / 2 - Math.abs(y - 2) * 2); for (let x = -m; x < m; x++) R((q.w >> 1) + x, y0 + y, 1, 1, hash3(x, y, 422, v) < 0.3 ? L : hash3(x, y, 423, v) < 0.4 ? D : C); } };
      if (k === "portal") { // dos costillas gigantes que se cierran en arco, con un remolino verde dentro
        suelo(56, 60); for (let y = -23; y <= 23; y++) { const m = Math.round(Math.sqrt(1 - (y / 24) ** 2) * 17); for (let x = -m; x <= m; x++) { const d = Math.hypot(x / 17, y / 24), a = Math.atan2(y / 24, x / 17), g = Math.sin(a * 3 + d * 11 - f * 1.57); R(31 + x, 34 + y, 1, 1, "!" + (d < 0.2 ? "#f0fff0" : g > 0.45 ? (d < 0.6 ? "#c8ff9a" : "#5ae05a") : g > -0.3 ? "#1f8a4a" : d > 0.8 ? "#0c2a20" : "#0f4a34")); } }
        for (let y = 0; y < 52; y++) { const u = y / 52, m = Math.sqrt(Math.max(0, 1 - ((y - 27) / 29) ** 2)) * 23, g = 4 + Math.round(u * 3); for (const l of [-1, 1]) { const x = Math.round(31 + l * m) - (l < 0 ? g : 0); for (let i = 0; i < g; i++) R(x + i, 6 + y, 1, 1, i === 0 ? HL : i > g - 2 ? HO : y % 6 === 5 ? HD : H); } }
        for (const [y, l] of [[14, 7], [24, 9], [34, 9], [44, 7]]) { cuerno(4 - (y > 20 && y < 40 ? 2 : 0), y, -0.5, -0.8, l, 3); cuerno(55 + (y > 20 && y < 40 ? 2 : 0), y, 0.5, -0.8, l, 3); }
        bola(31, 6, 7, 6, H, HL, HD); R(26, 5, 4, 4, "#120818"); R(33, 5, 4, 4, "#120818"); R(27, 6, 2, 2, "!#ff2a3a"); R(34, 6, 2, 2, "!#ff2a3a"); R(30, 9, 2, 2, "#120818"); for (let x = 27; x < 36; x += 2) R(x, 12, 1, 2, H); cuerno(23, 5, -0.7, -0.5, 9, 3); cuerno(38, 5, 0.7, -0.5, 9, 3); }
      if (k === "nido") { suelo(28, 46); bola(23, 22, 20, 9, C, L, D); for (let i = 0; i < 9; i++) cuerno(3 + i * 5, 26, (i - 4) * 0.12, -1, 6 + (i % 2) * 3, 3);
        for (const [x, y, rx, ry] of [[13, 14, 5, 7], [32, 14, 5, 7], [23, 11, 6, 9], [18, 20, 5, 6], [29, 21, 5, 6]]) { bola(x, y, rx - (f ? 0 : 0), ry, "#7ab84e", "#d0f08a", "#2e5a24"); R(x - 2, y - 1, 3, 4, "#24481c"); R(x - 1, y + (f ? 0 : 1), 1, 2, "!#ffd23f"); R(x + 2, y - 3, 1, 5, "#4a8a34"); }
        for (let i = 0; i < 9; i++) if (i % 2) cuerno(4 + i * 5, 32, (i - 4) * 0.1, -1, 8, 3); }
      if (k === "torre") { suelo(60, 26); for (let y = 16; y < 62; y++) { const g = 4 + Math.round((y - 16) / 9); for (let x = -g; x <= g; x++) { const jn = y % 7 === 6, s = x / g; R(13 + x, y, 1, 1, jn ? HO : s < -0.5 ? HL : s > 0.45 ? HD : H); } if (y % 7 === 2) { R(13 - g - 3, y, 3, 2, H); R(13 + g + 1, y, 3, 2, HD); } }
        bola(13, 10, 9, 8, "#8a2a3a", "#d06a6a", "#4a101e"); R(6, 7, 14, 7, "#f4ecd8"); R(8, 6, 10, 9, "#f4ecd8"); R(10, 6, 6, 9, "!#ff5a2a"); R(11, 6, 4, 9, "!#ffb02a"); R(12, 6, 2, 9, "#120408"); R(7, 7, 1, 2, "#e08a8a"); R(18, 11, 1, 2, "#e08a8a"); if (f) { R(6, 6, 14, 3, "#8a2a3a"); R(8, 5, 10, 1, "#d06a6a"); }
        cuerno(4, 6, -0.3, -1, 8, 3); cuerno(20, 6, 0.3, -1, 8, 3); }
      if (k === "totem") { suelo(34, 34); for (const [x, y, h, w] of [[9, 34, 20, 5], [21, 35, 17, 5], [14, 36, 34, 7]]) for (let i = 0; i < h; i++) { const g = Math.max(1, Math.round(w * Math.min(1, (h - i) / 8))); for (let j = 0; j < g; j++) R(x + ((w - g) >> 1) + j, y - i, 1, 1, "!" + (j < g * 0.35 ? "#ffc0e8" : j > g * 0.65 ? "#8a1f6a" : "#e04aa8")); } bola(17, 34, 5, 4, H, HL, HD); R(14, 33, 2, 2, "#120818"); R(18, 33, 2, 2, "#120818"); cuerno(3, 36, -0.1, -1, 11, 3, 0.3); cuerno(28, 36, 0.1, -1, 11, 3, -0.3); }
      if (k === "colmillo") { R(0, 17, 11, 3, D); R(1, 17, 8, 1, C); cuerno(1, 18, v % 2 ? 0.05 : -0.05, -1, 16 + (v % 3), 4, v % 2 ? 0.12 : 0.18); cuerno(6, 19, 0.1, -1, 11 + (v % 2) * 3, 4, 0.12); if (v === 2) R(3, 9, 3, 1, "#8a1f2a"); }
    }));
  }
  // 🕸️ las piezas de la base alien, de hueso y caparazón como ellos (23-12-2026: «no pegan nada con el entorno»; antes eran cúpulas plateadas)
  function spriteColmena(k) {
    const cl = "co" + k; if (SPR_M[cl]) return SPR_M[cl]; const Q = "#4a3350", QL = "#8a6a94", QD = "#20122a", H = "#e2d8ba", HL = "#fffbe8", HD = "#9a8e6c", HO = "#6a5f48", N = "#0e0816";
    const T_ = { nave: [86, 40], vaina: [16, 17], colmena: [56, 42], aguja: [24, 58], ojo: [36, 34], corazon: [30, 28], cristales: [30, 50], antorcha: [9, 20], circulo: [62, 24] }[k];
    return (SPR_M[cl] = pixelSprite(T_[0], T_[1], (R) => {
      const bola = (cx, cy, rx, ry, c = Q, l = QL, d = QD, corta = 99) => { for (let y = -ry; y <= Math.min(ry, corta); y++) { const m = Math.round(Math.sqrt(Math.max(0, 1 - (y / (ry + 0.4)) ** 2)) * rx); for (let x = -m; x <= m; x++) { const s = x / (rx + 1) + y / (ry + 1) + (hash3(cx + x, cy + y, 431, 3) - 0.5) * 0.4; R(cx + x, cy + y, 1, 1, s < -0.62 ? l : s > 0.52 ? d : c); } } };
      const cuerno = (x0, y0, dx, dy, n, g, curva = 0) => { for (let i = 0; i < n; i++) { const u = i / n, a = Math.max(1, Math.round(g * (1 - u))), x = Math.round(x0 + dx * i + curva * u * u * n), y = Math.round(y0 + dy * i); R(x, y, a, 1, i % 4 === 3 ? HD : H); R(x, y, 1, 1, HL); if (a > 2) R(x + a - 1, y, 1, 1, HO); } };
      const poro = (x, y, r, c = "#5aff6a", l = "#d8ffc0") => { bola(x, y, r + 1, r + 1, N, N, N); for (let b = -r; b <= r; b++) { const m = Math.round(Math.sqrt(r * r - b * b)); R(x - m, y + b, m * 2 + 1, 1, "!" + c); } R(x - 1, y - 1, Math.max(1, r - 1), Math.max(1, r - 1), "!" + l); };
      const placas = (cx, cy, rx, n) => { for (let i = 0; i < n; i++) { const w = Math.round(rx * (0.4 + 0.6 * i / n)); for (let x = -w; x <= w; x++) if (hash3(x, i, 432, 2) < 0.85) R(cx + x, cy + i * 5 + Math.round(Math.abs(x) * 0.18), 1, 1, QD); } };
      if (k === "nave") { // una nave que estuvo viva: manta de caparazón clavada en el suelo, con costillas al aire
        for (let x = 0; x < 80; x++) { const a = hash3(x, 1, 433, 1) * 3; R(3 + x, 34 + (a | 0), 1, 3, QD); }
        cuerno(6, 30, -0.35, -0.8, 17, 5, 0.5); cuerno(74, 30, 0.35, -0.8, 17, 5, -0.5); bola(42, 23, 36, 10); bola(38, 16, 21, 11); placas(38, 9, 19, 4); for (let x = 10; x < 76; x += 7) { R(x, 28, 2, 6, HD); R(x, 28, 1, 6, H); }
        for (const [x, r] of [[16, 1], [26, 2], [38, 3], [50, 2], [60, 1]]) poro(x, 21, r); for (const [x, l] of [[24, 7], [31, 10], [38, 12], [45, 10], [52, 7]]) cuerno(x, 9 - (l > 9 ? 2 : 0), 0.15, -1, l > 10 ? 9 : l - 1, 3);
        R(60, 12, 8, 7, N); R(61, 13, 6, 5, "#5a1a2a"); for (let i = 0; i < 4; i++) R(60 + i * 2, 11 + (i % 2), 1, 8, H); } // el desgarrón, con la carne y las costillas
      if (k === "vaina") { bola(8, 9, 6, 7, "#7ab84e", "#d0f08a", "#2e5a24"); R(6, 6, 4, 6, "#24481c"); R(7, 7, 2, 4, "!#ffd23f"); cuerno(1, 15, 0.1, -1, 8, 3); cuerno(12, 15, -0.1, -1, 8, 3); R(1, 15, 14, 2, QD); }
      if (k === "colmena") { // montículo con agujeros encendidos y boca de dientes
        bola(28, 38, 27, 34, Q, QL, QD, 2); for (const [x, y, r] of [[18, 17, 2], [32, 12, 2], [40, 20, 2], [12, 28, 2], [44, 30, 2], [26, 20, 1]]) poro(x, y, r, "#ff8a2a", "#ffe08a"); placas(28, 9, 24, 6);
        bola(28, 35, 9, 9, N, N, N, 5); R(24, 32, 9, 8, "!#7a2410"); R(26, 35, 5, 5, "!#ffb04a"); for (let x = 20; x < 37; x += 3) { R(x, 27 + Math.abs(x - 28) / 3 | 0, 2, 4, H); R(x + 1, 38, 1, 3, HL); } for (const [x, l] of [[10, 8], [18, 9], [36, 9], [45, 8]]) cuerno(x, 12 + Math.abs(x - 28) * 0.5 | 0, (x - 28) * 0.02, -1, l, 3); }
      if (k === "aguja") { for (let y = 10; y < 56; y++) { const g = 2 + Math.round((y - 10) / 14), o = Math.round(Math.sin(y * 0.16) * 1.5); for (let x = -g; x <= g; x++) R(12 + o + x, y, 1, 1, y % 5 === 4 ? HO : x < -g * 0.4 ? HL : x > g * 0.4 ? HD : H); if (y % 5 === 1) { R(12 + o - g - 3, y, 3, 1, H); R(12 + o + g + 1, y, 3, 1, HD); } } poro(12, 7, 4, "#ff2a3a", "#ffb0a0"); cuerno(3, 9, -0.05, -1, 9, 3, 0.3); cuerno(18, 9, 0.05, -1, 9, 3, -0.3); }
      if (k === "ojo") { bola(18, 31, 17, 26, Q, QL, QD, 1); placas(18, 10, 14, 4); bola(18, 18, 10, 8, "#efe6d0", "#ffffff", "#c8a08a"); for (let y = -7; y <= 7; y++) { const m = Math.round(Math.sqrt(49 - y * y) * 0.6); R(18 - m, 18 + y, m * 2 + 1, 1, "!#ff8a2a"); } R(17, 12, 3, 13, N); R(14, 14, 2, 2, "!#ffffff"); R(8, 9, 21, 2, QD); for (const x of [6, 13, 21, 28]) cuerno(x, 8 + Math.abs(x - 17) / 3 | 0, (x - 17) * 0.02, -1, 7, 3); }
      if (k === "corazon") { bola(11, 14, 10, 10, "#8a1f3a", "#e0607a", "#3a0a1c"); bola(19, 15, 9, 10, "#7a1a34", "#c84a68", "#3a0a1c"); for (const [x, y, h] of [[8, 0, 8], [15, 0, 7], [21, 2, 7]]) { R(x, y, 4, h, "#a83450"); R(x, y, 1, h, "#e88aa0"); R(x, y, 4, 1, N); } for (const [x, y, w] of [[5, 12, 6], [10, 17, 7], [18, 11, 5], [16, 20, 6]]) R(x, y, w, 1, "!#ff5a7a"); R(0, 24, 30, 3, QD); for (let x = 1; x < 30; x += 6) cuerno(x, 26, 0, -1, 8, 3); }
      if (k === "cristales") { for (const [x, h, w] of [[7, 26, 6], [22, 30, 6], [14, 46, 8], [3, 14, 4], [27, 15, 4]]) for (let i = 0; i < h; i++) { const g = Math.max(1, Math.round(w * Math.min(1, (h - i) / 9))); for (let j = 0; j < g; j++) R(x - (g >> 1) + j, 48 - i, 1, 1, "!" + (j < g * 0.35 ? "#ff9a9a" : j > g * 0.65 ? "#6a0f24" : hash3(i, j, 434, 1) < 0.1 ? "#ff7a7a" : "#c4243c")); } }
      if (k === "antorcha") { for (let y = 8; y < 19; y++) { R(3, y, 3, 1, y % 4 === 3 ? HO : H); R(3, y, 1, 1, HL); } R(1, 7, 7, 2, HD); R(2, 3, 5, 4, "!#2ad04a"); R(3, 1, 3, 5, "!#9aff7a"); R(4, 3, 1, 3, "!#f0ffe0"); }
      if (k === "circulo") { for (let a = 0; a < 200; a++) { const q = a / 200 * 6.283; R(31 + Math.round(Math.cos(q) * 27), 12 + Math.round(Math.sin(q) * 9), 2, 1, "!#ff3a4a"); R(31 + Math.round(Math.cos(q) * 17), 12 + Math.round(Math.sin(q) * 5), 1, 1, "!#ff3a4a"); } for (let i = 0; i < 12; i++) { const q = i / 12 * 6.283; for (let d = 0; d < 5; d++) R(31 + Math.round(Math.cos(q + d * 0.05) * (19 + d * 1.5)), 12 + Math.round(Math.sin(q + d * 0.05) * (6 + d * 0.55)), 1, 1, "!#c81f34"); } bola(31, 12, 8, 3, "#3a0a1c", "#8a1f3a", "#120408"); R(28, 11, 7, 2, "!#ff8a2a"); R(31, 10, 1, 4, "!#120408"); for (let i = 0; i < 8; i++) { const q = i / 8 * 6.283; cuerno(30 + Math.round(Math.cos(q) * 28), 13 + Math.round(Math.sin(q) * 9), 0, -1, 6, 3); } }
    }));
  }
  // ⛺ lo que quedaba plano (23-12-2026): tiendas, hogueras, antena, paneles, cúpula de agua y los dos puertos, con volumen y textura
  const SITIOS_DIA = [[-60, -20], [-25, -20], [25, -20], [60, -20], [-60, 28], [-31, 28], [31, 28], [60, 28]], SITIOS_NOCHE = [[-42, -20], [0, -20], [42, -20], [-60, 28], [-31, 28], [31, 28], [60, 28]]; // simétricos y sin montarse
  function spriteCampo(k, v = "") {
    const cl = "ca" + k + v; if (SPR_M[cl]) return SPR_M[cl]; const N = "#160f22", MD = "#8a5a34", ML = "#c08a54", MO = "#5a3a22";
    const [w, h] = { tienda: [28, 22], hoguera: [22, 18], hogueraG: [42, 32], antena: [18, 46], panel: [20, 16], cupula: [30, 26], pista: [78, 34], puerto: [116, 74], bandera: [16, 28] }[k];
    return (SPR_M[cl] = pixelSprite(w, h, (R) => {
      const gr = (x, y, w2, h2, c, d, p) => { for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) if (hash3(x + i, y + j, 441, 7) < p) R(x + i, y + j, 1, 1, hash3(x + i, y + j, 442, 7) < 0.5 ? c : d); };
      const tubo = (x, y, w2, h2, c, l, d) => { R(x, y, w2, h2, c); R(x, y, Math.max(1, w2 >> 2), h2, l); R(x + w2 - Math.max(1, w2 >> 2), y, Math.max(1, w2 >> 2), h2, d); };
      const llama = (cx, y, w2, h2) => { for (const [e, c] of [[1, "!#e8501a"], [0.72, "!#ff9a2a"], [0.44, "!#ffd84a"], [0.2, "!#fff8d0"]]) for (let j = 0; j < h2 * e; j++) { const u = j / (h2 * e), m = (w2 / 2) * e * Math.sin(Math.min(1, u * 1.4 + 0.25) * 2.6), o = Math.round(Math.sin(u * 5) * 1.2 * u); for (let i = -Math.round(m); i <= Math.round(m); i++) R(cx + i + o, y - j, 1, 1, c); } };
      const tronco = (x0, y0, x1, y1, g = 3) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); R(x, y, 1, g, MD); R(x, y, 1, 1, ML); R(x, y + g - 1, 1, 1, MO); if (hash3(x, y, 443, 1) < 0.2) R(x, y + 1, 1, 1, MO); } R(x0 - 1, y0, 1, g, "#e8c890"); };
      const piedras = (cx, cy, rx, ry, n) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry); R(x - 1, y - 1, 3, 2, i % 3 ? "#8f8a98" : "#7a7484"); R(x - 1, y - 1, 2, 1, "#c8c4d0"); } };
      if (k === "tienda") { const [c, l, d, f] = v === "noche" ? ["#3b4a7a", "#6a7ab0", "#20284a", "#8a5ac0"] : v === "noche2" ? ["#4a3568", "#7a62a0", "#281c3e", "#4a8ac0"] : v === "dia2" ? ["#efe4c8", "#fffaf0", "#b8a888", "#c0523a"] : ["#e0b060", "#f8d898", "#a87838", "#b84a2e"];
        for (let j = 0; j < 18; j++) { const u = j / 17, m = Math.round(3 + u * 9 + u * u * 1.4); for (let i = -m; i <= m; i++) { const pl = Math.sin(i * 1.15 + u * 2) > 0.62; R(14 + i, 3 + j, 1, 1, i < -m * 0.45 ? (pl ? c : l) : i > m * 0.35 ? (pl ? N : d) : pl ? d : c); } if (j === 6 || j === 7) for (let i = -m; i <= m; i++) if ((i + 40) % 4 < 2 || j === 6) R(14 + i, 3 + j, 1, 1, f); } // lona con pliegues y cenefa
        for (let j = 0; j < 11; j++) { const m = 1 + Math.round(j * 0.36); R(14 - m, 10 + j, m * 2 + 1, 1, "#1a1020"); R(14 - m, 10 + j, 1, 1, l); R(14 + m, 10 + j, 1, 1, l); } R(13, 15, 3, 5, "!" + (v.startsWith("noche") ? "#c08aff" : "#ffb85a")); R(14, 14, 1, 1, "!#fff3c0"); // farolillo dentro
        tubo(13, 0, 2, 4, MD, ML, MO); R(15, 0, 4, 2, f); R(15, 0, 4, 1, "#ffffff"); for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) R(14 + s * (10 + i), 14 + i * 2, 1, 1, "#d8c8a0"); R(14 + s * 13, 19, 1, 3, MO); } }
      if (k === "hoguera") { piedras(11, 14, 9, 3, 12); tronco(4, 14, 15, 11); tronco(17, 14, 7, 11); llama(11, 12, 9, 12); if (v === "luna") for (let j = 0; j < 12; j++) R(0, 0, 0, 0, N); }
      if (k === "hogueraG") { piedras(21, 25, 18, 5, 20); tronco(8, 26, 26, 21, 4); tronco(34, 26, 17, 20, 4); tronco(14, 28, 29, 24, 4); tronco(20, 19, 21, 10, 3); llama(14, 21, 9, 13); llama(28, 21, 9, 14); llama(21, 23, 15, 24); }
      if (k === "antena") { for (let y = 12; y < 44; y++) { const m = 1 + ((y - 12) >> 3); R(9 - m, y, 1, 1, "#e8ecf4"); R(9 + m, y, 1, 1, "#7a8094"); if (y % 5 === 2) R(9 - m, y, m * 2 + 1, 1, "#aab0c0"); else if (y % 5 < 4) R(9 - m + ((y * 2) % (m * 2 + 1)), y, 1, 1, "#8a90a4"); } R(2, 43, 15, 3, "#8a8fa0"); R(2, 43, 15, 1, "#d8dce8"); for (let j = 0; j < 9; j++) { const m = Math.round(Math.sqrt(1 - ((j - 4) / 4.6) ** 2) * 7); R(8 - m, 3 + j, m * 2, 1, j < 3 ? "#f4f6fc" : j < 6 ? "#ccd2e0" : "#9aa2b6"); } R(4, 5, 7, 5, "#aab2c4"); R(5, 6, 4, 2, "#e8ecf6"); R(8, 1, 1, 6, "#5a6074"); R(7, 0, 3, 2, "!#ff4a5a"); }
      if (k === "panel") { tubo(9, 9, 3, 7, "#8a90a4", "#d0d6e4", "#5a6074"); for (let j = 0; j < 9; j++) { R(1 + (j >> 1), 9 - j, 15, 1, "#24508e"); for (let i = 0; i < 15; i++) if (i % 4 === 3 || j % 3 === 2) R(1 + (j >> 1) + i, 9 - j, 1, 1, "#0f2a58"); else if ((i + j) % 9 === 0) R(1 + (j >> 1) + i, 9 - j, 1, 1, "!#bfe4ff"); } R(1, 10, 15, 1, "#d8dce8"); R(5, 0, 15, 1, "#d8dce8"); }
      if (k === "cupula") { for (let j = 0; j < 7; j++) R(2 - (j > 4 ? 1 : 0), 18 + j, 26 + (j > 4 ? 2 : 0), 1, j % 3 === 2 ? "#a89878" : "#d9cba3"); for (let i = 3; i < 28; i += 5) R(i, 18, 1, 7, "#b0a080"); for (let j = 0; j < 14; j++) { const m = Math.round(Math.sqrt(1 - ((13 - j) / 14) ** 2) * 13); for (let i = -m; i < m; i++) R(15 + i, 4 + j, 1, 1, "!" + (i < -m * 0.45 && j > 2 ? "#dffcff" : i > m * 0.5 ? "#1f7f98" : hash3(i, j, 444, 1) < 0.12 ? "#a8f4ff" : "#4fc8dc")); for (const a of [-1, 0, 1]) R(15 + Math.round(a * m * 0.62), 4 + j, 1, 1, "#f4ecd8"); } R(2, 17, 26, 2, "#f4ecd8"); R(12, 19, 6, 7, N); R(13, 20, 4, 6, "#2a8aa0"); R(13, 20, 1, 6, "#8af0ff"); R(14, 0, 3, 4, "#d9cba3"); R(14, 0, 1, 4, "#fff8e4"); }
      if (k === "bandera") { tubo(2, 0, 2, 28, MD, ML, MO); for (let i = 0; i < 12; i++) { const o = Math.round(Math.sin(i * 0.7) * 1.1); R(4 + i, 2 + o, 1, 8, i % 5 === 4 ? "#8a1a2c" : "#c42a3f"); R(4 + i, 2 + o, 1, 1, "#f06a7a"); } R(8, 4, 3, 3, "#ffd23f"); }
      if (k === "pista") { // la pista abandonada: hormigón agrietado, balizas rotas, arena que se la come y una torreta oxidada
        for (let j = 0; j < 18; j++) { const m = 34 + Math.round(j * 0.25); R(39 - m, 13 + j, m * 2, 1, "#a6a4b2"); } gr(4, 13, 70, 18, "#8c8a9a", "#c4c2ce", 0.22); for (let x = 12; x < 74; x += 13) R(x, 13, 1, 18, "#7c7a8a"); for (let x = 8; x < 70; x += 13) { R(x + 1, 21, 8, 2, "#e8b830"); gr(x + 1, 21, 8, 2, "#a6a4b2", "#c49a28", 0.35); }
        for (const [x0, y0] of [[18, 14], [44, 16], [60, 14]]) { let x = x0, y = y0; for (let i = 0; i < 13; i++) { R(x, y, 1, 1, "#4a4858"); if (hash3(x, y, 445, 1) < 0.5) x += hash3(x, y, 446, 1) < 0.5 ? 1 : -1; if (y < 29) y++; } } R(5, 31, 70, 3, "#6a6878"); R(5, 31, 70, 1, "#84828f"); for (const [x, y, w2] of [[4, 27, 13], [52, 28, 20], [30, 13, 9]]) for (let i = 0; i < w2; i++) R(x + i, y + Math.round(Math.sin(i * 0.5)), 1, 3, i % 3 ? "#e0b04e" : "#f0cc7a");
        for (const x of [8, 26, 46, 68]) { R(x, 11, 3, 3, "#5a586a"); R(x, 9, 3, 3, x === 26 ? "#6a2a34" : "!#ff5a4a"); } tubo(58, 2, 5, 12, "#9a6a4a", "#c89a6a", "#6a4430"); R(55, 0, 11, 5, "#b0785a"); R(56, 1, 9, 3, "#2a2436"); R(57, 1, 3, 1, "#8ac0d0"); }
      if (k === "puerto") { // el puerto espacial: plataforma con luces, torre de control de cristal, hangar abovedado y un cohete en su lanzadera
        R(4, 56, 108, 14, "#b4b8c8"); gr(4, 56, 108, 14, "#9ca0b4", "#d0d4e0", 0.18); for (let x = 14; x < 112; x += 14) R(x, 56, 1, 14, "#8a8ea2"); R(4, 70, 108, 4, "#6a6e84"); R(4, 70, 108, 1, "#8e92a8"); for (let x = 8; x < 110; x += 8) R(x, 72, 3, 1, (x >> 3) % 2 ? "!#5fe8ff" : "!#ffd23f"); for (let a = 0; a < 90; a++) { const q = a / 90 * 6.283; R(58 + Math.round(Math.cos(q) * 19), 62 + Math.round(Math.sin(q) * 5), 2, 1, "!#ffd23f"); }
        for (let j = 0; j < 24; j++) { const m = Math.round(Math.sqrt(1 - ((23 - j) / 24) ** 2) * 21); for (let i = -m; i < m; i++) R(26 + i, 34 + j, 1, 1, i < -m * 0.4 ? "#e8ecf6" : i > m * 0.5 ? "#8088a0" : (i + 60) % 6 === 0 ? "#9aa2b8" : "#c0c6d6"); } for (let j = 0; j < 15; j++) { const m = Math.round(Math.sqrt(1 - ((14 - j) / 15) ** 2) * 13); R(26 - m, 43 + j, m * 2, 1, N); if (m > 2) R(27 - m, 44 + j, m * 2 - 2, 1, j % 3 === 2 ? "#4a5068" : "#6a7088"); } R(17, 54, 18, 2, "!#ffcf6a"); R(24, 37, 4, 3, "!#5fe8ff");
        tubo(92, 20, 9, 38, "#d4d8e4", "#ffffff", "#8a90a6"); for (let y = 24; y < 56; y += 6) R(95, y, 3, 2, "!#ffd98a"); for (let j = 0; j < 9; j++) R(86 - (j < 5 ? j >> 1 : 2), 9 + j, 21 + (j < 5 ? (j >> 1) * 2 : 4), 1, j === 0 || j > 7 ? "#f4f6fc" : "!" + (j < 3 ? "#bff6ff" : j < 6 ? "#4ab8d8" : "#1f6a94")); for (let x = 88; x < 108; x += 5) R(x, 10, 1, 7, "#f4f6fc"); R(91, 5, 11, 4, "#b4bacc"); R(96, -2, 1, 7, "#8a90a6"); R(95, -3, 3, 2, "!#ff4a5a");
        for (let y = 10; y < 60; y++) { R(72, y, 1, 1, "#c84a3a"); R(77, y, 1, 1, "#8a2e26"); if (y % 5 === 0) R(72, y, 6, 1, "#e06a52"); else R(72 + (y % 5), y, 1, 1, "#a83a2e"); } for (const y of [22, 38]) R(66, y, 6, 2, "#8a8ea2"); // la torre roja
        for (let j = 0; j < 44; j++) { const m = j < 13 ? Math.round(Math.sin((j + 1) / 13 * 1.57) * 7) : 7; for (let i = -m; i <= m; i++) R(58 + i, 13 + j, 1, 1, j < 11 ? (i < -m * 0.3 ? "#ff8a7a" : i > m * 0.5 ? "#8a1f2e" : "#d8344c") : i < -3 ? "#ffffff" : i > 4 ? "#9aa0b6" : j % 11 === 0 ? "#a8aec2" : "#e4e8f2"); } R(55, 30, 7, 7, "#8a90a6"); R(56, 31, 5, 5, "!#2a7aa8"); R(56, 31, 2, 2, "!#c8f4ff"); R(51, 46, 15, 3, "#d8344c"); for (let j = 0; j < 14; j++) { const m = 1 + (j >> 1); R(50 - m, 45 + j, m, 1, "#c42a3f"); R(66, 45 + j, m, 1, "#8a1f2e"); } R(54, 57, 9, 3, "#4a4e62"); R(56, 60, 5, 2, "!#ff9a2a"); }
    }));
  }
  function spriteVitrina(i, que) {
    const pieza = PIEZAS[que] || PIEZAS["un cristal que canta"], k = "v" + que; return SPR_M[k] || (SPR_M[k] = pixelSprite(19, 33, (R) => {
      // pedestal de mármol con dos molduras, veta y placa de oro
      R(0, 29, 19, 4, "#a89ebc"); R(0, 29, 19, 1, "#ece4f8"); R(2, 21, 15, 8, "#c4bad6"); R(2, 21, 3, 8, "#ece6f8"); R(14, 21, 3, 8, "#8a80a4"); for (const [x, y] of [[6, 23], [7, 24], [12, 27], [11, 28]]) R(x, y, 1, 1, "#a094b8"); R(0, 18, 19, 3, "#d4a83a"); R(0, 18, 19, 1, "#fff0a0"); R(15, 19, 4, 2, "#94701e"); R(5, 23, 9, 4, "#7a5614"); R(5, 23, 9, 3, "#e8b840"); R(5, 23, 9, 1, "#fff0a0"); R(6, 25, 7, 1, "#94701e");
      // terciopelo y campana de cristal con su pomo
      R(2, 17, 15, 1, "#a01c38"); R(3, 1, 13, 16, "#221a3e"); R(4, 0, 11, 1, "#221a3e"); R(3, 1, 13, 4, "#2e2454"); R(5, 13, 9, 4, "#3a2f6a");
      pieza((x, y, w, h, c) => R(3 + x, 3 + y, w, h, c));
      R(2, 1, 1, 16, "!rgba(214,240,255,.85)"); R(16, 1, 1, 16, "!rgba(150,190,230,.7)"); R(3, 0, 13, 1, "!rgba(232,248,255,.9)"); R(4, 2, 1, 9, "!rgba(255,255,255,.55)"); R(5, 2, 1, 3, "!rgba(255,255,255,.35)"); R(13, 11, 1, 4, "!rgba(255,255,255,.22)"); R(8, -2, 3, 2, "#e8b840"); R(8, -2, 2, 1, "#fff0a0");
    }));
  }
  function spriteObservatorio() {
    return SPR_M.obs || (SPR_M.obs = pixelSprite(22, 24, (R) => {
      R(1, 14, 20, 10, "#a8a0c4"); for (let y = 15; y < 24; y += 3) { R(1, y, 20, 1, "#8a82a8"); for (let x = 1 + ((y / 3) % 2) * 3; x < 21; x += 6) R(x, y + 1, 1, 2, "#958db2"); } // muro de sillares
      R(1, 13, 20, 1, "#d8d2ec"); R(0, 12, 22, 1, "#c4bce0"); R(8, 17, 5, 7, "#2a2238"); R(9, 18, 3, 6, "#3a3050"); R(15, 17, 3, 3, "!#ffd76b"); R(15, 17, 1, 1, "!#fff6d0"); // puerta y ventana encendida
      for (let k = 0; k < 8; k++) { const w = Math.round(Math.sqrt(1 - ((7 - k) / 8) ** 2) * 18) & ~1; R(11 - w / 2, 4 + k, w, 1, k < 2 ? "#f4f0ff" : k < 5 ? "#e0daf4" : "#c8c0e4"); } // cúpula
      R(5, 9, 1, 3, "#b0a8d0"); R(9, 5, 1, 7, "#b0a8d0"); R(13, 5, 1, 7, "#b0a8d0"); R(17, 9, 1, 3, "#b0a8d0"); // gajos
      R(11, 4, 2, 8, "#2a2238"); // ranura
      for (let k = 0; k < 7; k++) R(12 + k, 6 - k, 2, 2, k > 5 ? "!#7af0ff" : "#4a4268"); // telescopio
    }));
  }
  function spritePuesto() {
    return SPR_M.puesto || (SPR_M.puesto = pixelSprite(26, 18, (R) => {
      for (let i = 0; i < 26; i += 4) { R(i, 0, 2, 4, "#ffffff"); R(i + 2, 0, 2, 4, "#3a8ad8"); } R(0, 4, 26, 1, "#2a6aa8"); // toldo a rayas
      R(1, 5, 1, 7, "#7a4a22"); R(24, 5, 1, 7, "#7a4a22");
      R(0, 11, 26, 7, "#a8743e"); R(0, 11, 26, 1, "#c89058"); for (let x = 4; x < 26; x += 5) R(x, 12, 1, 6, "#8a5a2e"); // mostrador de tablas
      [[3, "#9fd8ff"], [10, "#ffb0a0"], [17, "#9fd8ff"]].forEach(([x, c]) => { R(x, 8, 6, 3, "#6a4a2a"); R(x + 1, 8, 4, 1, c); R(x + 1, 9, 3, 1, c); R(x + 1, 8, 1, 1, "!#ffffff"); }); // cajas con peces
    }));
  }
  function spriteCesto() { return SPR_M.cesto || (SPR_M.cesto = pixelSprite(5, 5, (R) => { R(0, 1, 5, 4, "#c08a42"); R(0, 2, 5, 1, "#8a5a24"); R(0, 4, 5, 1, "#8a5a24"); R(1, 0, 3, 1, "#ff8a2a"); R(2, 0, 1, 1, "#ffc06a"); })); }
  function spriteCarga(i) {
    const c = [["#d9b47a", "#8a5a2a"], ["#5aa0ff", "#1f4f9f"], ["#e0d2b0", "#8a7a5a"]][i % 3];
    return SPR_M["c" + i % 3] || (SPR_M["c" + i % 3] = pixelSprite(6, 5, (R) => { R(0, 0, 6, 5, c[0]); R(0, 2, 6, 1, c[1]); R(2, 0, 1, 5, c[1]); }));
  }
  function spriteMonumento(k) { // cada meta, uno distinto: obelisco, columna con el planeta, arco, llama eterna…
    k %= 4; return SPR_M["m" + k] || (SPR_M["m" + k] = pixelSprite(20, 46, (R) => {
      const M = [["#c9cede", "#f4f7ff", "#8a90a8", "#5f6580"], ["#e8dcc0", "#fffaf0", "#b8a986", "#8f8060"], ["#b8a8d8", "#e6dcfa", "#7f70a4", "#584c7a"], ["#d8b888", "#f8e2bc", "#a07f50", "#6f5532"]][k];
      // basamento de tres gradas con placa y guirnalda
      [[0, 42, 20], [1, 39, 18], [3, 34, 14]].forEach(([x, y, w], i) => { const h = i === 2 ? 5 : i ? 3 : 4; R(x, y, w, h, i === 2 ? "#a49c8c" : "#b4ac9a"); R(x, y, w, 1, "#ece6d6"); R(x + w - 2, y + 1, 2, h - 1, "#7d7566"); R(x, y + h - 1, w, 1, "#6d6658"); }); R(6, 36, 8, 2, "#c9a23a"); R(6, 36, 8, 1, "#ffe08a"); for (const x of [4, 9, 15]) R(x, 43, 1, 2, "#8a8272");
      const fuste = (x, w, y0, y1) => { for (let y = y0; y < y1; y++) for (let i = 0; i < w; i++) { const u = i / (w - 1), q = hash3(x + i, y, 173 + k, 7); R(x + i, y, 1, 1, u < 0.25 ? M[1] : u > 0.8 ? M[3] : u > 0.55 ? M[2] : q < 0.1 ? M[1] : q > 0.92 ? M[2] : M[0]); } };
      if (k === 0) { fuste(5, 10, 26, 34); fuste(6, 8, 10, 26); fuste(7, 6, 5, 10); R(8, 2, 4, 3, "#ffd23f"); R(9, 0, 2, 2, "!#fff3a8"); R(11, 2, 1, 3, "#b8901f"); for (const y of [13, 18, 23, 28]) { R(8, y, 4, 1, "#5f6580"); R(9, y + 1, 2, 2, "#d4af37"); } R(5, 25, 10, 1, "#ffffff"); }
      if (k === 1) { fuste(7, 6, 17, 34); for (const x of [8, 10]) R(x, 18, 1, 15, M[2]); R(5, 32, 10, 2, M[1]); R(5, 15, 10, 2, M[1]); R(4, 14, 12, 1, "#d4af37"); for (let y = -6; y <= 6; y++) { const w = Math.round(Math.sqrt(1 - (y / 6.6) ** 2) * 6.4); for (let x = -w; x < w; x++) R(10 + x, 7 + y, 1, 1, x < 0 ? (x < -3 && y < 0 ? "#fff0b0" : "#f0b840") : x > 3 && y > 0 ? "#4a2a8a" : "#7a5ad8"); } R(4, 3, 3, 1, "!#ffffff"); for (let x = -8; x <= 8; x++) R(10 + x, 7 + Math.round(x * 0.35), 1, 1, "#ffe08a"); }
      if (k === 2) { fuste(2, 5, 12, 34); fuste(13, 5, 12, 34); R(1, 8, 18, 5, M[0]); R(1, 8, 18, 1, M[1]); R(1, 12, 18, 1, M[3]); R(0, 6, 20, 2, M[1]); R(7, 13, 1, 2, M[2]); R(12, 13, 1, 2, M[3]); R(7, 13, 6, 1, M[2]); for (const x of [3, 14]) { R(x, 17, 3, 8, "#b8283f"); R(x, 17, 1, 8, "#e85a70"); R(x + 1, 19, 1, 2, "#ffd23f"); } R(6, 1, 8, 5, "#d4af37"); R(6, 1, 2, 5, "#fff0a0"); for (const x of [6, 9, 13]) R(x, -1, 1, 2, "#ffd23f"); R(9, 3, 2, 2, "!#ff4a5a"); }
      if (k === 3) { fuste(6, 8, 18, 34); R(4, 15, 12, 3, "#c9a23a"); R(4, 15, 12, 1, "#ffe98a"); R(3, 13, 14, 2, "#8a6a2a"); R(5, 8, 10, 5, "!#ff7a2a"); R(7, 4, 6, 6, "!#ffb23f"); R(9, 0, 2, 6, "!#ffd76b"); R(8, 7, 4, 5, "!#fff3c0"); R(5, 6, 1, 3, "!#ff7a2a"); R(14, 5, 1, 4, "!#ff7a2a"); for (const y of [22, 27]) { R(6, y, 8, 1, M[3]); R(9, y + 2, 2, 2, "#d4af37"); } }
    }));
  }
  function spriteEstatua() { // el Señor Emperador en bronce dorado sobre pedestal de mármol: corona, capa al viento y cetro
    return SPR_M.estatua || (SPR_M.estatua = pixelSprite(34, 62, (R) => {
      const O = ["#d4a62e", "#fff0a0", "#f0c84a", "#9a7018", "#6a4a10"];
      [[0, 57, 34, 5], [2, 53, 30, 4], [6, 40, 22, 13], [4, 37, 26, 3]].forEach(([x, y, w, h], i) => { R(x, y, w, h, i === 2 ? "#b8b0cc" : "#cfc8e0"); R(x, y, w, 1, "#f8f4ff"); R(x, y, 1, h, "#eae4f8"); R(x + w - 3, y + 1, 3, h - 1, "#8a80a8"); R(x, y + h - 1, w, 1, "#6e6490"); });
      for (let j = 41; j < 53; j++) for (let i = 7; i < 25; i++) { const q = hash3(i + (j >> 1), j, 175, 7); if (q < 0.1) R(i, j, 1, 1, "#d8d0ea"); else if (q > 0.93) R(i, j, 1, 1, "#9a90b8"); } R(10, 43, 14, 7, "#5a4a2a"); R(11, 44, 12, 5, "#d4a62e"); R(11, 44, 12, 1, "#fff0a0"); for (const y of [46, 47]) R(13, y, 8, 1, y % 2 ? "#8a6418" : "#d4a62e"); R(16, 45, 2, 3, "#8a2438");
      // capa por detrás, abierta a la derecha
      for (let y = 17; y < 37; y++) { const w = 7 + Math.round((y - 17) * 0.42); R(17 - w, y, w * 2 + (y > 24 ? 2 : 0), 1, O[3]); R(17 - w, y, 2, 1, O[0]); R(17 + w - 2, y, 2, 1, O[4]); if (y % 5 === 0) R(17 - w + 3, y, 1, 4, O[4]); }
      // cuerpo: túnica con pliegues, cinturón, peto y hombreras
      for (let y = 18; y < 37; y++) { const w = y < 26 ? 5 : 5 + ((y - 26) >> 2); R(17 - w, y, w * 2, 1, O[0]); R(17 - w, y, 2, 1, O[1]); R(17 + w - 2, y, 2, 1, O[3]); } for (const x of [14, 17, 20]) R(x, 28, 1, 9, O[3]); for (const x of [13, 16, 19]) R(x, 28, 1, 9, O[2]);
      R(12, 26, 10, 2, "#8a2438"); R(16, 26, 2, 2, "#fff0a0"); R(9, 17, 5, 4, O[2]); R(9, 17, 5, 1, O[1]); R(20, 17, 5, 4, O[0]); R(20, 17, 5, 1, O[1]); R(23, 19, 2, 2, O[4]); R(15, 20, 4, 4, O[1]); R(16, 21, 2, 2, "!#ff4a5a");
      // brazo izquierdo en la cintura; el derecho levanta el cetro
      R(8, 21, 3, 5, O[2]); R(9, 25, 4, 2, O[0]); R(24, 14, 3, 6, O[0]); R(25, 11, 3, 4, O[2]); R(27, 3, 2, 32, "#8a6418"); R(27, 3, 1, 32, "#fff0a0"); R(25, -1, 6, 5, "!#7af0ff"); R(26, -2, 4, 7, "!#7af0ff"); R(26, 0, 2, 2, "!#ffffff"); R(25, 4, 6, 1, O[2]);
      // cabeza con yelmo y corona alta de cinco puntas
      R(13, 9, 8, 8, O[0]); R(13, 9, 2, 8, O[1]); R(19, 9, 2, 8, O[3]); R(14, 12, 6, 2, "#3a260c"); R(15, 12, 1, 1, "!#ff4a5a"); R(18, 12, 1, 1, "!#ff4a5a"); R(12, 6, 10, 3, O[2]); R(12, 6, 10, 1, O[1]); for (const x of [12, 14, 17, 19, 21]) R(x, x === 17 ? 1 : 3, 1, x === 17 ? 5 : 3, O[2]); R(16, 1, 2, 5, O[2]); R(16, 0, 2, 1, "#ff4a5a"); for (const x of [13, 17, 20]) R(x, 7, 1, 1, "!#5fc8ff");
    }));
  }
  const SPR_F = {};
  // (23-12) Animales con más dibujo: cuatro pasos al andar, y además comen o beben (cabeza abajo) y duermen (tumbados).
  // extra(R, H): R pinta sobre el cuerpo y H sobre la cabeza (H se mueve con ella al agacharse o tumbarse).
  const cuadrupedo = (cuerpo, panza, lomo, patas, cabeza, extra, pose) => (pose ? [0] : [0, 1, 2, 3]).map((f) => pixelSprite(17, 13, (R) => {
    const H = (ox, oy) => (i, j, w, h, c) => R(i + ox, j + oy, w, h, c);
    if (pose === "_duerme") { R(2, 8, 1, 2, lomo); R(3, 7, 9, 4, cuerpo); R(4, 7, 7, 1, cabeza); R(3, 10, 9, 1, lomo); R(5, 10, 6, 1, panza); R(11, 8, 4, 3, cabeza); R(15, 10, 1, 1, "#3a2a20"); R(13, 9, 2, 1, "#3a2a20"); R(11, 7, 1, 1, lomo); R(5, 11, 2, 1, patas); R(9, 11, 3, 1, patas); if (extra) extra(R, H(0, 7), pose); return; }
    R(2, 5, 1, 3, lomo); R(3, 5, 9, 4, cuerpo); R(4, 5, 7, 1, cabeza); R(3, 8, 9, 1, lomo); R(4, 8, 7, 1, panza); R(3, 6, 1, 2, lomo);
    if (pose === "_come") { R(11, 5, 2, 4, cuerpo); R(12, 8, 4, 2, cabeza); R(16, 9, 1, 1, "#3a2a20"); R(14, 8, 1, 1, "#1b1b1b"); R(12, 7, 1, 1, lomo); }
    else { R(11, 2, 2, 4, cuerpo); R(11, 1, 4, 2, cabeza); R(15, 2, 1, 1, "#3a2a20"); R(13, 1, 1, 1, "#1b1b1b"); R(11, 0, 1, 1, lomo); }
    [[[4, 3], [6, 3], [9, 3], [11, 3]], [[3, 3], [7, 2], [8, 2], [12, 3]], [[5, 3], [6, 3], [9, 3], [10, 3]], [[5, 2], [4, 3], [11, 3], [10, 2]]][f].forEach(([x, l], i) => R(x, 9, 1, l, i % 2 ? patas : lomo));
    if (extra) extra(R, H(pose === "_come" ? 1 : 0, pose === "_come" ? 7 : 0), pose);
  }));
  const EX_TROT = (R, H) => { H(11, -1, 1, 2, "#f2ead2"); H(13, -1, 1, 2, "#f2ead2"); R(6, 6, 1, 1, "#ecc08a"); R(8, 6, 1, 1, "#ecc08a"); R(5, 7, 1, 1, "#ecc08a"); };
  const EX_CIER = (R, H) => { H(11, -2, 1, 3, "!#a8fbff"); H(10, -3, 1, 1, "!#a8fbff"); H(13, -2, 1, 3, "!#a8fbff"); H(14, -3, 1, 1, "!#a8fbff"); H(12, -4, 1, 1, "!#e0ffff"); R(5, 6, 1, 1, "!#ffffff"); R(8, 7, 1, 1, "!#ffffff"); R(6, 5, 1, 1, "!#ffffff"); };
  // ── 🐶 MASCOTAS de los vecinos (23-12 noche): perro, gato, conejo y pájaro con dibujo propio (cuatro pelajes cada uno) en tres posturas:
  // andando (2 pasos), «_come» = sentado y «_duerme» = tumbado. Los demás tipos (zorro, tortuga, trotador, erizo, ciervo, pinguino, rana) usan el dibujo de la fauna.
  const PELAJES = { perro: [["#b0703a", "#e8c89a", "#6a3a1a"], ["#f0ece0", "#ffffff", "#2a2420"], ["#e0a84a", "#f8e0a8", "#a8702a"], ["#4a4450", "#8a8490", "#1b1b22"]], gato: [["#e8943a", "#fff0d8", "#b4601a"], ["#8a8a9a", "#d8d8e4", "#5a5a6a"], ["#3a3440", "#6a6470", "#1b1b22"], ["#f4f0e8", "#ffffff", "#e8943a"]], conejo: [["#f4f0e8", "#ffffff", "#ffb0c0"], ["#c89a6a", "#f0dcc0", "#ffb0c0"], ["#9a9aa8", "#dcdce6", "#ffb0c0"], ["#5a4a40", "#a89080", "#ffb0c0"]], pajaro: [["#3f8fff", "#c8e8ff", "#1f5fbf"], ["#e04a4a", "#ffd0c0", "#a02a2a"], ["#ffd23f", "#fff4b0", "#c89a1a"], ["#5fbf4f", "#d8f0a0", "#3f8f3a"]] };
  const MASCOTA_N = { perro: ["perro", "su perro"], gato: ["gato", "su gato"], conejo: ["conejo", "su conejo"], pajaro: ["pájaro", "su pájaro"], zorro: ["zorro de arena", "su zorro"], tortuga: ["tortuga", "su tortuga"], trotador: ["trotador pequeño", "su trotador pequeño"], erizo: ["erizo de cristal", "su erizo de cristal"], ciervo: ["cervatillo de cristal", "su cervatillo de cristal"], pinguino: ["pingüino", "su pingüino"], rana: ["rana", "su rana"] };
  function spritesMascota() { const O = {}, N = "#1b1b1b";
    PELAJES.perro.forEach(([c, p, o], v) => { const k = "m_perro" + v;
      O[k] = [0, 1].map((f) => pixelSprite(15, 10, (R) => { R(2, 4, 9, 4, c); R(3, 7, 7, 1, p); R(9, 1, 4, 4, c); R(12, 3, 2, 2, p); R(13, 3, 1, 1, N); R(11, 2, 1, 1, N); R(9, 1, 1, 3, o); R(10, 0, 1, 1, o); R(9, 5, 2, 1, "#e04a5a"); R(1, f ? 2 : 3, 1, 3, c); R(0, f ? 1 : 2, 1, 2, p); for (const [x, i] of [[3, 0], [5, 1], [8, 0], [10, 1]]) R(x + ((f + i) & 1 ? 0 : (i ? -1 : 1)), 8, 1, 2, (f + i) & 1 ? c : o); if (v === 1) { R(4, 4, 3, 2, o); R(7, 6, 2, 1, o); } }));
      O[k + "_come"] = [pixelSprite(15, 10, (R) => { R(4, 4, 5, 5, c); R(3, 7, 7, 2, c); R(5, 5, 3, 4, p); R(8, 1, 4, 4, c); R(11, 3, 2, 2, p); R(12, 3, 1, 1, N); R(10, 2, 1, 1, N); R(8, 1, 1, 3, o); R(9, 0, 1, 1, o); R(8, 5, 2, 1, "#e04a5a"); R(1, 8, 3, 1, c); R(1, 7, 1, 1, p); R(8, 8, 2, 2, o); R(12, 5, 1, 1, "#ff8a9a"); })];
      O[k + "_duerme"] = [pixelSprite(15, 10, (R) => { R(2, 6, 9, 3, c); R(3, 6, 7, 1, p); R(10, 6, 4, 3, c); R(13, 8, 1, 1, N); R(11, 7, 2, 1, N); R(10, 5, 2, 2, o); R(1, 8, 2, 1, c); R(4, 9, 6, 1, o); if (v === 1) R(4, 6, 3, 2, o); })]; });
    PELAJES.gato.forEach(([c, p, o], v) => { const k = "m_gato" + v;
      O[k] = [0, 1].map((f) => pixelSprite(13, 9, (R) => { R(2, 4, 7, 3, c); R(3, 6, 5, 1, p); R(8, 2, 3, 3, c); R(8, 1, 1, 1, c); R(10, 1, 1, 1, c); R(10, 3, 1, 1, N); R(11, 4, 1, 1, "#ff8a9a"); R(9, 4, 2, 1, p); R(1, f ? 1 : 2, 1, 4, c); R(f ? 0 : 1, f ? 0 : 1, 1, 2, v === 3 ? o : c); for (const [x, i] of [[3, 0], [4, 1], [7, 0], [8, 1]]) R(x, 7, 1, (f + i) & 1 ? 2 : 1, (f + i) & 1 ? c : o); if (v === 0) { R(4, 4, 1, 2, o); R(6, 4, 1, 2, o); } }));
      O[k + "_come"] = [pixelSprite(13, 9, (R) => { R(4, 4, 4, 5, c); R(3, 7, 6, 2, c); R(5, 5, 2, 4, p); R(6, 1, 4, 3, c); R(6, 0, 1, 1, c); R(9, 0, 1, 1, c); R(7, 2, 1, 1, "!#8aff9a"); R(9, 2, 1, 1, "!#8aff9a"); R(8, 3, 1, 1, "#ff8a9a"); R(1, 8, 3, 1, c); R(1, 6, 1, 2, v === 3 ? o : c); })];
      O[k + "_duerme"] = [pixelSprite(13, 9, (R) => { R(2, 6, 7, 3, c); R(3, 6, 5, 1, p); R(8, 5, 4, 4, c); R(8, 4, 1, 1, c); R(11, 4, 1, 1, c); R(9, 7, 1, 1, N); R(11, 7, 1, 1, N); R(10, 8, 1, 1, "#ff8a9a"); R(1, 8, 5, 1, o); R(1, 7, 1, 1, o); })]; });
    PELAJES.conejo.forEach(([c, p, o], v) => { const k = "m_conejo" + v;
      O[k] = [0, 1].map((f) => pixelSprite(10, 9, (R) => { const s = f ? -1 : 0; R(1, 5 + s, 6, 3, c); R(2, 7 + s, 4, 1, p); R(5, 3 + s, 4, 3, c); R(8, 5 + s, 1, 1, "#ff8a9a"); R(7, 4 + s, 1, 1, N); R(5, 0 + s, 1, 3, c); R(7, 0 + s, 1, 3, c); R(7, 1 + s, 1, 2, o); R(0, 5 + s, 1, 2, "#ffffff"); R(2, 8 + s, 2, 1, c); R(6, 8 + s, 2, 1, c); if (f) { R(0, 8, 2, 1, c); } }));
      O[k + "_come"] = [pixelSprite(10, 9, (R) => { R(2, 4, 4, 5, c); R(3, 5, 2, 3, p); R(4, 2, 4, 3, c); R(7, 4, 1, 1, "#ff8a9a"); R(6, 3, 1, 1, N); R(4, -1, 1, 3, c); R(6, -1, 1, 3, c); R(6, 0, 1, 2, o); R(1, 7, 1, 2, "#ffffff"); R(5, 8, 2, 1, c); })];
      O[k + "_duerme"] = [pixelSprite(10, 9, (R) => { R(1, 6, 7, 3, c); R(2, 6, 5, 1, p); R(6, 5, 3, 3, c); R(7, 6, 1, 1, N); R(3, 4, 3, 1, c); R(4, 5, 3, 1, o); R(0, 7, 1, 1, "#ffffff"); })]; });
    PELAJES.pajaro.forEach(([c, p, o], v) => { const k = "m_pajaro" + v;
      O[k] = [0, 1].map((f) => pixelSprite(9, 7, (R) => { const s = f ? -2 : 0; R(1, 3 + s, 5, 3, c); R(2, 5 + s, 3, 1, p); R(5, 1 + s, 3, 3, c); R(8, 2 + s, 1, 1, "#ffb23f"); R(6, 2 + s, 1, 1, N); R(0, 3 + s, 1, 1, o); if (f) { R(1, 1 + s, 4, 2, o); R(2, 0 + s, 2, 1, p); } else { R(2, 4, 3, 1, o); R(3, 6, 1, 1, "#ffb23f"); R(5, 6, 1, 1, "#ffb23f"); } }));
      O[k + "_come"] = [pixelSprite(9, 7, (R) => { R(1, 3, 5, 3, c); R(2, 5, 3, 1, p); R(5, 1, 3, 3, c); R(8, 2, 1, 1, "#ffb23f"); R(6, 2, 1, 1, N); R(0, 3, 1, 1, o); R(2, 4, 3, 1, o); R(3, 6, 1, 1, "#ffb23f"); R(5, 6, 1, 1, "#ffb23f"); })];
      O[k + "_duerme"] = [pixelSprite(9, 7, (R) => { R(1, 4, 5, 3, c); R(2, 6, 3, 1, p); R(2, 5, 3, 1, o); R(5, 2, 3, 3, c); R(6, 3, 2, 1, N); R(8, 4, 1, 1, "#ffb23f"); R(0, 4, 1, 1, o); })]; });
    return O; }
  // Para los vídeos (el sorteo de una mascota): PlanetaMotor.dibujaMascota(ctx, "perro", x, y, zoom, { v: 0-3 (pelaje), dir: 1|-1, pose: ""|"sentado"|"duerme", t: segundos (anda si se da), pequeno: true })
  // pinta el animal con su sombra, con las patas en (x, y). Tipos: PlanetaMotor.MASCOTAS (los propios y los de la fauna).
  function dibujaMascota(ctx, tipo, x, y, z, o = {}) { const SF = spritesFauna(), propio = Boolean(PELAJES[tipo]), k = propio ? "m_" + tipo + ((o.v || 0) & 3) : tipo, pose = o.pose === "sentado" ? "_come" : o.pose === "duerme" ? "_duerme" : "", fr = (pose && SF[k + pose]) || SF[k]; if (!fr) return false;
    const S = fr[o.t != null && !pose ? Math.floor(o.t * 7) % fr.length : 0], e = (o.pequeno ?? (tipo === "trotador" || tipo === "ciervo")) ? 0.6 : 1, zz = z * e;
    ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.fillRect(Math.round(x - S.cv.width * 0.3 * zz), Math.round(y), Math.round(S.cv.width * 0.6 * zz), Math.max(1, Math.round(zz)));
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(x), Math.round(y)); if ((o.dir || 1) < 0) ctx.scale(-1, 1); ctx.drawImage(S.cv, Math.round(-S.ax * zz), Math.round(-S.ay * zz), Math.round(S.cv.width * zz), Math.round(S.cv.height * zz)); ctx.restore(); return true; }
  const EX_ZORRO = (R, H, pose) => { const b = pose === "_duerme" ? 2 : 0; R(0, 4 + b, 2, 3, "#e0742a"); R(-1, 3 + b, 2, 2, "#ec8a3a"); R(-2, 2 + b, 2, 2, "#fff4e0"); R(0, 6 + b, 2, 1, "#b4521a"); H(11, -1, 1, 2, "#3a2418"); H(13, -1, 1, 2, "#3a2418"); H(14, 2, 2, 1, "#fff0d8"); }; // cola con la punta blanca, orejas negras y hocico claro
  function spritesFauna() {
    if (SPR_F.listo) return SPR_F;
    Object.assign(SPR_F, {
      listo: true,
      trotador: cuadrupedo("#c98a4a", "#ecc08a", "#9a5a2a", "#6a3a1a", "#d09050", EX_TROT),
      ciervo: cuadrupedo("#5fb8ef", "#c8f4ff", "#3a88c8", "#2a5a8a", "#7fd0ff", EX_CIER),
      // (23-12) posturas nuevas de los de siempre y especies propias de cada bioma
      trotador_come: cuadrupedo("#c98a4a", "#ecc08a", "#9a5a2a", "#6a3a1a", "#d09050", EX_TROT, "_come"), trotador_duerme: cuadrupedo("#c98a4a", "#ecc08a", "#9a5a2a", "#6a3a1a", "#d09050", EX_TROT, "_duerme"),
      ...spritesMascota(),
      // (23-12 noche) zorro de arena: el que acecha a las manadas (nunca las alcanza). Agachado = acecha; tumbado = jadea o duerme
      zorro: cuadrupedo("#e0742a", "#fff0d8", "#b4521a", "#3a2418", "#ec8a3a", EX_ZORRO), zorro_come: cuadrupedo("#e0742a", "#fff0d8", "#b4521a", "#3a2418", "#ec8a3a", EX_ZORRO, "_come"), zorro_duerme: cuadrupedo("#e0742a", "#fff0d8", "#b4521a", "#3a2418", "#ec8a3a", EX_ZORRO, "_duerme"),
      ciervo_come: cuadrupedo("#5fb8ef", "#c8f4ff", "#3a88c8", "#2a5a8a", "#7fd0ff", EX_CIER, "_come"), ciervo_duerme: cuadrupedo("#5fb8ef", "#c8f4ff", "#3a88c8", "#2a5a8a", "#7fd0ff", EX_CIER, "_duerme"),
      // tortuga de las dunas: caparazón a placas con una flor de cactus encima; si se asusta o duerme, se mete dentro
      tortuga: [0, 1].map((f) => pixelSprite(12, 8, (R) => { R(1, 3, 8, 4, "#8a6a3a"); R(2, 2, 6, 1, "#a8844a"); R(3, 1, 4, 1, "#c8a060"); R(2, 3, 2, 2, "#b89050"); R(5, 3, 2, 2, "#b89050"); R(7, 4, 2, 2, "#74552c"); R(1, 6, 8, 1, "#5a4222"); R(9, 4, 3, 2, "#7fae5a"); R(11, 4, 1, 1, "#1b1b1b"); R(0, 6, 1, 1, "#7fae5a"); R(2 + f, 7, 1, 1, "#5f8a44"); R(7 - f, 7, 1, 1, "#5f8a44"); R(4, 0, 2, 1, "#ff6fae"); R(4, -1, 1, 1, "#ffe14a"); })),
      tortuga_duerme: [pixelSprite(12, 8, (R) => { R(1, 4, 8, 4, "#8a6a3a"); R(2, 3, 6, 1, "#a8844a"); R(3, 2, 4, 1, "#c8a060"); R(2, 4, 2, 2, "#b89050"); R(5, 4, 2, 2, "#b89050"); R(7, 5, 2, 2, "#74552c"); R(1, 7, 8, 1, "#5a4222"); R(4, 1, 2, 1, "#ff6fae"); R(4, 0, 1, 1, "#ffe14a"); })],
      // ranas: verdes en el oasis y violetas (que brillan) en el pantano; quietas casi siempre, y de pronto un salto
      rana: [0, 1].map((f) => pixelSprite(7, 6, (R) => { if (f) { R(1, 1, 5, 2, "#5fbf4f"); R(0, 3, 2, 1, "#3f8f3a"); R(5, 0, 2, 1, "#8fdf6f"); R(6, 0, 1, 1, "#1b1b1b"); R(0, 4, 1, 1, "#3f8f3a"); R(2, 2, 3, 1, "#d8f0a0"); } else { R(1, 3, 5, 3, "#5fbf4f"); R(2, 2, 4, 1, "#8fdf6f"); R(5, 2, 1, 1, "#1b1b1b"); R(4, 1, 2, 1, "#8fdf6f"); R(0, 5, 2, 1, "#3f8f3a"); R(5, 5, 2, 1, "#3f8f3a"); R(2, 5, 3, 1, "#d8f0a0"); } })),
      ranaN: [0, 1].map((f) => pixelSprite(7, 6, (R) => { if (f) { R(1, 1, 5, 2, "#8a4ad8"); R(0, 3, 2, 1, "#5a2a9a"); R(5, 0, 2, 1, "#b07aff"); R(6, 0, 1, 1, "!#ffe1ff"); R(0, 4, 1, 1, "#5a2a9a"); R(2, 2, 3, 1, "#e0c8ff"); } else { R(1, 3, 5, 3, "#8a4ad8"); R(2, 2, 4, 1, "#b07aff"); R(5, 2, 1, 1, "!#ffe1ff"); R(4, 1, 2, 1, "#b07aff"); R(0, 5, 2, 1, "#5a2a9a"); R(5, 5, 2, 1, "#5a2a9a"); R(2, 5, 3, 1, "#e0c8ff"); R(2, 3, 1, 1, "!#ff8ad8"); } })),
      // erizo de cristal: púas de cuarzo que brillan; dormido es una bola
      erizo: [0, 1].map((f) => pixelSprite(11, 8, (R) => { R(1, 4, 7, 3, "#2a4a7a"); R(2, 3, 5, 1, "#3a5f96"); R(8, 5, 2, 2, "#c8b8a0"); R(10, 6, 1, 1, "#1b1b1b"); R(8, 5, 1, 1, "#1b1b1b"); for (const [a, b, h] of [[1, 2, 2], [3, 0, 3], [5, 1, 2], [7, 2, 2], [2, 1, 1]]) { R(a, b, 1, h, "!#7af0ff"); R(a, b, 1, 1, "!#e0ffff"); } R(2 + f, 7, 1, 1, "#1f3a5f"); R(6 - f, 7, 1, 1, "#1f3a5f"); })),
      erizo_duerme: [pixelSprite(11, 8, (R) => { R(2, 4, 6, 4, "#2a4a7a"); R(3, 3, 4, 1, "#3a5f96"); for (const [a, b, h] of [[2, 2, 2], [4, 0, 3], [6, 1, 2], [8, 3, 2], [3, 1, 1], [1, 4, 1]]) { R(a, b, 1, h, "!#7af0ff"); R(a, b, 1, 1, "!#e0ffff"); } })],
      // pingüino del hielo: va en fila con los suyos
      pinguino: [0, 1].map((f) => pixelSprite(9, 11, (R) => { R(2, 3, 5, 7, "#3f5088"); R(3, 0, 4, 4, "#2c3a6a"); R(2, 3, 1, 7, "#5a6ca8"); R(3, 5, 4, 5, "#f4f8ff"); R(4, 1, 3, 2, "#f4f8ff"); R(5, 1, 1, 1, "#1b1b1b"); R(7, 2, 2, 1, "#ffb23f"); R(1, 5, 1, 3 + f, "#26325a"); R(7, 5, 1, 4 - f, "#26325a"); R(2 + f, 10, 2, 1, "#ff9a2a"); R(5 - f, 10, 2, 1, "#ff9a2a"); R(3, 0, 2, 1, "#4a5c96"); })),
      pinguino_duerme: [pixelSprite(9, 11, (R) => { R(2, 5, 5, 5, "#3f5088"); R(3, 3, 4, 3, "#2c3a6a"); R(2, 5, 1, 5, "#5a6ca8"); R(3, 7, 4, 3, "#f4f8ff"); R(5, 5, 2, 1, "#f4f8ff"); R(6, 6, 2, 1, "#ffb23f"); R(1, 6, 1, 3, "#26325a"); R(7, 7, 1, 3, "#26325a"); R(3, 10, 4, 1, "#ff9a2a"); })],
      // caracol de las dunas de coral, con la concha en espiral
      caracol: [0, 1].map((f) => pixelSprite(10, 7, (R) => { R(0, 5, 8 + f, 2, "#f4c8a8"); R(7 + f, 3, 1, 2, "#f4c8a8"); R(7 + f, 2, 1, 1, "#1b1b1b"); R(9, 3 + f, 1, 2, "#f4c8a8"); R(1, 1, 5, 4, "#e05a7a"); R(2, 0, 3, 1, "#f08a9a"); R(2, 2, 3, 2, "#f8b0b8"); R(3, 2, 1, 1, "#e05a7a"); R(1, 4, 5, 1, "#a83a5a"); R(2, 1, 1, 1, "#ffd8d8"); })),
      lagarto: [0, 1].map((f) => pixelSprite(9, 4, (R) => { R(0, 2 - f, 1, 1, "#3f8f3a"); R(1, 2, 2, 1, "#3f8f3a"); R(3, 1, 4, 2, "#5fb04f"); R(7, 1, 2, 2, "#6fc05f"); R(8, 1, 1, 1, "#1b1b1b"); R(3 + f, 3, 1, 1, "#2f6f2a"); R(6 - f, 3, 1, 1, "#2f6f2a"); R(4, 1, 1, 1, "#e8d048"); })),
      babosa: [0, 1].map((f) => pixelSprite(8, 4, (R) => { R(0, 2, 7 + f, 2, "#b04dff"); R(3, 1, 4, 1, "#d68cff"); R(6, -1, 1, 2, "#d68cff"); R(7, -1 + f, 1, 1, "!#ffe1ff"); R(2, 2, 1, 1, "!#ffe1ff"); })),
      medusa: [pixelSprite(11, 7, (R) => { R(1, 2, 9, 4, "#ff8fd8"); R(2, 1, 7, 1, "#ffb8e8"); R(3, 0, 5, 1, "#ffd0f0"); R(0, 4, 11, 2, "#f070c0"); R(0, 6, 11, 1, "#c84fa8"); R(8, 2, 2, 3, "#e060b8"); R(2, 2, 2, 1, "!#ffffff"); R(2, 3, 1, 1, "!#ffffff"); R(5, 3, 1, 1, "!#ffe1ff"); R(7, 4, 1, 1, "!#ffe1ff"); for (let i = 1; i < 11; i += 2) R(i, 6, 1, 1, "#ffb8e8"); })], // (23-12) campana con volumen, lunares de luz y faldón
      pajaro: [0, 1].map((f) => pixelSprite(9, 4, (R) => { R(3, 2, 3, 1, "#f6f0dc"); R(6, 1, 1, 1, "#f6f0dc"); R(7, 1, 1, 1, "#ffb23f"); if (f) { R(0, 3, 1, 1, "#d9d2c0"); R(1, 2, 2, 1, "#d9d2c0"); R(6, 3, 1, 1, "#d9d2c0"); } else { R(1, 0, 1, 1, "#d9d2c0"); R(2, 1, 2, 1, "#d9d2c0"); R(4, 0, 1, 2, "#d9d2c0"); } })),
      murcielago: [0, 1].map((f) => pixelSprite(9, 4, (R) => { R(3, 1, 3, 2, "#4a2a6a"); R(4, 2, 1, 1, "!#ff4a5a"); if (f) { R(0, 0, 3, 1, "#5a3a7a"); R(6, 0, 3, 1, "#5a3a7a"); } else { R(0, 2, 3, 1, "#5a3a7a"); R(6, 2, 3, 1, "#5a3a7a"); } })),
      pez: [pixelSprite(9, 5, (R) => { R(0, 0, 1, 2, "#e85a2a"); R(0, 3, 1, 2, "#e85a2a"); R(1, 1, 1, 3, "#ff7a3a"); R(2, 1, 5, 3, "#ffa23f"); R(3, 0, 3, 1, "#ffc45a"); R(3, 4, 3, 1, "#f08a2a"); R(7, 1, 1, 3, "#ffb24a"); R(8, 2, 1, 1, "#ffb24a"); R(6, 1, 1, 1, "#1b1b1b"); R(3, 1, 2, 1, "#ffe08a"); R(4, 3, 2, 1, "#fff0c0"); R(4, -1, 2, 1, "#e85a2a"); })], // (23-12) con cola, aleta, lomo y panza
      // naves con volumen (todas miran a la derecha; se dan la vuelta al dibujar)
      nave0: [pixelSprite(20, 8, (R) => { R(2, 3, 15, 4, "#d9d9e3"); R(4, 2, 10, 1, "#e8e8f0"); R(15, 4, 3, 2, "#c9c9d3"); R(18, 5, 1, 1, "#9a9aa8"); R(8, 0, 5, 3, "#5fc8ff"); R(9, 0, 2, 1, "!#e0ffff"); R(0, 4, 2, 2, "!#ff7a3a"); R(5, 7, 8, 1, "#8a8a98"); R(3, 5, 12, 1, "#ff4a5a"); })],
      nave1: [pixelSprite(26, 10, (R) => { R(3, 3, 19, 6, "#c9a94a"); R(5, 1, 12, 2, "#e8d48a"); R(22, 4, 3, 4, "#b8983a"); R(7, 4, 2, 2, "!#7ad7ff"); R(11, 4, 2, 2, "!#7ad7ff"); R(15, 4, 2, 2, "!#7ad7ff"); R(0, 4, 3, 4, "!#ffb23f"); R(6, 9, 12, 1, "#8a6a2a"); R(19, 2, 2, 1, "#e8d48a"); })],
      ovni: [pixelSprite(22, 9, (R) => { R(1, 4, 20, 3, "#b8bcc8"); R(3, 3, 16, 1, "#d8dce8"); R(4, 7, 14, 1, "#8a8e9a"); R(7, 0, 8, 3, "#7ae8c8"); R(8, 0, 3, 1, "!#e0fff6"); R(9, 2, 4, 1, "#5ac8a8"); })],
      // el transbordador imperial: para los días en que llega mucha gente
      transbordador: [pixelSprite(64, 26, (R) => {
        R(20, 3, 24, 4, "#8f84c8"); R(22, 2, 20, 1, "#b8aee8"); R(24, 0, 16, 2, "#c9a23a"); R(26, 0, 12, 1, "#ffe08a"); // puente de mando con remate dorado
        for (let i = 0; i < 6; i++) R(23 + i * 3, 4, 2, 2, i % 3 ? "!#7ad7ff" : "!#e0fff6");
        R(8, 7, 48, 2, "#e8e8f4"); R(4, 9, 56, 4, "#cfd0e2"); R(2, 13, 60, 4, "#a9abc6"); R(5, 17, 54, 3, "#7f81a2"); R(12, 20, 40, 2, "#5c5e80"); // casco redondeado, de luz a sombra
        R(2, 12, 60, 1, "#c9a23a"); R(2, 17, 57, 1, "#8a6a2a"); // cenefas doradas
        for (let i = 0; i < 11; i++) { R(6 + i * 5, 9, 1, 3, "#b4b5cc"); R(6 + i * 5, 13, 1, 4, "#9092b0"); R(6 + i * 5, 18, 1, 2, "#6a6c8e"); } // planchas
        for (let i = 0; i < 27; i++) R(5 + i * 2 + ((i * 7) % 2), 10 + ((i * 5) % 9), 1, 1, i % 3 ? "#8d8fae" : "#f2f2fb"); // remaches y arañazos
        for (let i = 0; i < 14; i++) { R(5 + i * 4, 13, 2, 3, "#3a3658"); R(5 + i * 4, 14, 2, 2, i % 4 === 2 ? "!#ffb23f" : "!#ffe9a0"); } // ventanas encendidas
        R(28, 8, 8, 4, "#b8324a"); R(29, 8, 6, 3, "#e04a5e"); R(31, 9, 2, 2, "!#ffd23f"); // escudo imperial
        R(0, 10, 3, 6, "#6a6c8c"); R(61, 10, 3, 6, "#6a6c8c"); R(0, 9, 3, 1, "#c9a23a"); R(61, 9, 3, 1, "#c9a23a"); // motores a los lados
        for (const x of [0, 61]) { R(x, 16, 3, 2, "!#7affd8"); R(x + 1, 18, 1, 2, "!#e0fff6"); }
        R(22, 22, 20, 1, "#3a3658"); R(24, 22, 16, 1, "!#7affd8"); }) ], // compuerta
      // 🛳️ el arca: cuando llegan más de 40 en un día (el creador, 23-12-2026: «va a haber que comprar una nave más grande»). Tres cubiertas, jardín bajo cúpula, corona dorada y cuatro motores
      arca: [pixelSprite(112, 50, (R) => {
        R(50, 0, 2, 3, "#ffd23f"); R(55, -0, 2, 2, "#ffe98a"); R(60, 0, 2, 3, "#ffd23f"); R(49, 3, 14, 2, "#c9a23a"); R(49, 3, 14, 1, "#ffe08a"); // corona
        R(44, 5, 24, 6, "#8f84c8"); R(45, 5, 22, 1, "#cfc6f8"); R(44, 10, 24, 1, "#6a5fa8"); for (let i = 0; i < 9; i++) R(46 + i * 2.4, 7, 1.6, 2, i % 4 === 1 ? "!#7ad7ff" : "!#e0fff6"); // puente de mando
        for (const [x, w] of [[18, 20], [74, 20]]) { R(x + 4, 6, w - 8, 1, "#bfeaff"); R(x + 2, 7, w - 4, 1, "#9fdcff"); R(x + 1, 8, w - 2, 2, "#7ac0ea"); R(x, 10, w, 4, "#5f9fd0"); R(x + 4, 7, 3, 4, "#e8faff"); R(x, 14, w, 1, "#c9a23a"); for (let i = 0; i < 5; i++) { const a = x + 2 + i * 3.6; R(a + 1, 11, 1, 3, "#6a4528"); R(a, 9 + (i % 2), 3, 3, i % 2 ? "#4a9a4a" : "#6ab85a"); R(a, 9 + (i % 2), 2, 1, "#9ae07a"); } } // jardines bajo cúpula
        R(30, 11, 52, 4, "#cfd0e2"); R(30, 11, 52, 1, "#ffffff"); R(16, 15, 80, 5, "#dfe0ee"); R(16, 15, 80, 1, "#ffffff"); R(8, 20, 96, 6, "#c4c6da"); R(8, 20, 96, 1, "#f2f2fb"); R(3, 26, 106, 7, "#a5a7c4"); R(3, 26, 106, 1, "#d8d9ea"); R(7, 33, 98, 4, "#82849f"); R(14, 37, 84, 3, "#666883"); R(26, 40, 60, 3, "#4d4f6a"); // casco por cubiertas, de luz a sombra
        for (const y of [19, 25, 32]) { const a = y === 19 ? 16 : y === 25 ? 8 : 3, w = y === 19 ? 80 : y === 25 ? 96 : 106; R(a, y, w, 1, "#c9a23a"); for (let i = a; i < a + w; i += 6) R(i, y, 1, 1, "#ffe98a"); } // cenefas
        for (let i = 0; i < 16; i++) { R(18 + i * 4.8, 16, 3, 2, "#3a3658"); R(18 + i * 4.8, 16, 2, 2, i % 5 === 2 ? "!#ffb23f" : "!#ffe9a0"); } for (let i = 0; i < 20; i++) { R(10 + i * 4.7, 22, 3, 2, "#3a3658"); R(10 + i * 4.7, 22, 2, 2, i % 6 === 3 ? "!#7ad7ff" : "!#ffe9a0"); } for (let i = 0; i < 17; i++) { R(6 + i * 6, 28, 4, 3, "#2f2b4a"); R(7 + i * 6, 28, 2, 2, i % 4 === 1 ? "!#ffb23f" : "!#fff2c0"); } // tres filas de ventanas
        for (let i = 0; i < 22; i++) { R(4 + i * 4.8, 27, 1, 5, "#8f91b0"); R(8 + i * 4.4, 34, 1, 3, "#6d6f8c"); } for (let i = 0; i < 46; i++) R(5 + (i * 23) % 102, 21 + (i * 7) % 16, 1, 1, i % 3 ? "#8a8cab" : "#f6f6ff"); // planchas, remaches y arañazos
        R(47, 19, 18, 10, "#c9a23a"); R(48, 20, 8, 8, "#2b1b57"); R(56, 20, 8, 8, "#f0a92f"); R(48, 20, 16, 1, "#ffe9a8"); R(54, 21, 4, 6, "!#ffffff"); R(53, 22, 6, 4, "!#ffffff"); R(57, 23, 2, 3, "#bfe8f4"); R(50, 25, 3, 1, "#ff5a8a"); R(53, 24, 6, 1, "#ff5a8a"); R(59, 23, 3, 1, "#ff5a8a"); R(50, 21, 1, 1, "#ffffff"); // el emblema del planeta: noche, día y el anillo
        for (const x of [0, 104]) { R(x, 22, 8, 12, "#5c5e7c"); R(x, 22, 8, 2, "#c9a23a"); R(x + 1, 25, 6, 2, "#8a8cab"); R(x + 1, 34, 6, 3, "!#7affd8"); R(x + 2, 37, 4, 3, "!#c8fff0"); } for (const x of [14, 90]) { R(x, 38, 8, 5, "#454763"); R(x, 38, 8, 1, "#c9a23a"); R(x + 1, 43, 6, 2, "!#7affd8"); R(x + 2, 45, 4, 2, "!#e0fff6"); } // motores
        R(38, 43, 36, 2, "#2c2844"); R(40, 43, 32, 1, "!#7affd8"); R(44, 44, 24, 1, "!#e0fff6"); }) ], // gran compuerta
    });
    return SPR_F;
  }

  function crear({ estado = {}, semilla = 20261220, hora = null } = {}) {
    const fijar = () => { ALIEN_FASE = faseAlien(estado, hora); { const h = new Date(); ALIEN_OBRA = Math.floor((h.getHours() + h.getMinutes() / 60) / 2) / 12; } TESORO = Math.max(0, (estado.tesoro?.monedas || 0) - (estado.tesoro?.gastado || 0)); { const nV = estado.epoca_de ?? (estado.habitantes || []).filter((h) => h && h.nombre).length; NIVEL_PUEBLO = nivelPueblo(nV); PISOS = pisosPalacio(nV); } }; fijar(); // de cada planeta: puede haber varios a la vez (el vídeo de las eras)
    // ── la vida lenta: el planeta sigue la hora de verdad (hora fija en los vídeos, para que salgan siempre igual) ──
    // Duermen de 0 a 7, desayunan, trabajan, comen juntos a las 14, vuelven al trabajo y a las 21 hay fiesta en la plaza.
    // Lo votado se construye poco a poco durante las 20 h siguientes al turno, la leña se amontona durante el día y las
    // caravanas cruzan de un campamento al palacio cada hora. Así, quien entra 5 horas después ve otra cosa.
    // 🌙 «La noche en vela» (directo de prueba, 24-12-2026): el chat despierta al planeta, elige qué cae del cielo y a quién se hace gigante.
    // estado.evento_vivo = { despierta: "fiesta" | "trabajo", cielo: "fuegos" | "estrellas" | "nieve", gigante: "perros" | "duende" | "heredero" }. Sin eso, nada cambia.
    // 🎬 Los mini-eventos encadenados y las órdenes del chat (25-12) usan lo mismo. `estado.chispa` solo existe en la página del directo
    // (lo que pide una persona del chat, unos segundos) y manda menos que lo votado: { cielo: "lluvia" | "aurora" | "cometa" | "eclipse" | …,
    // reloj: "comida" | "siesta" | "amanecer" | "fiesta" | "trabajo", emperador: "gigante" | "mini" }. Nunca se guarda en el planeta de verdad.
    const vela = (k) => (hora == null ? estado.evento_vivo?.[k] ?? estado.chispa?.[k] : null);
    const HORA_VELA = { comida: 14.2, siesta: 2.5, amanecer: 7.4, fiesta: 22, trabajo: 10 };
    const horaAhora = () => { if (hora != null) return hora; const d = new Date(), V = vela("despierta"), R = HORA_VELA[vela("reloj")]; if (R != null) return R + ((d.getMinutes() % 30) + d.getSeconds() / 60) / 60; if (V) return (V === "fiesta" ? 22 : 10) + ((d.getMinutes() % 45) + d.getSeconds() / 60) / 60; return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 + d.getMilliseconds() / 36e5; }; // con segundos: si no, lo que va por el reloj da un salto cada minuto
    const FRANJAS = [[0, 7, "dormir"], [7, 9, "despertar"], [9, 14, "trabajo"], [14, 16, "comida"], [16, 21, "trabajo"], [21, 24, "fiesta"]];
    const franja = () => { const h = horaAhora(); return (FRANJAS.find(([a, b]) => h >= a && h < b) || FRANJAS[2])[2]; };
    const QUE_HACE = {
      mitin: [["escucha al presidente", "🎙️"], ["aplaude el discurso", "👏"], ["bosteza en el discurso", "🥱"], ["aplaude el discurso", "👏"]],
      despertar: [["desayuna", "☕"], ["se despereza", "🥱"], ["saluda a los vecinos", "👋"], ["abre las ventanas", "🪟"]],
      comida: [["come con los vecinos", "🍲"], ["comparte su pan", "🍞"], ["cuenta lo que ha hecho hoy", "💬"], ["pide más guiso", "🥣"]],
      hornea: [["saca el pan del horno", "🍞"], ["amasa", "🥖"]], dj: [["pincha música en la fiesta", "🎧"], ["sube el volumen", "🔊"], ["mezcla dos canciones", "🎚️"]], compra: [["compra pan recién hecho", "🥖"], ["se lleva una hogaza", "🍞"]], taberna: [["brinda con los vecinos", "🍺"], ["canta en la taberna", "🎶"], ["juega a los dados", "🎲"]],
      forja: [["martillea una espada", "🔨"], ["aviva la fragua", "🔥"], ["templa una herradura", "🧲"]], misa: [["escucha la campana", "🔔"], ["canta en la capilla", "🎶"]],
      sucasa: [["clava una tabla", "🔨"], ["sierra un tablón", "🪚"], ["sube tejas", "🧱"], ["mide la pared", "📏"]],
      cumple: [["sopla las velas", "🎂"], ["abre un regalo", "🎁"], ["reparte pastel", "🍰"]], cumplefiesta: [["canta cumpleaños feliz", "🎶"], ["trae un regalo", "🎁"], ["infla un globo", "🎈"]],
      pareja: [["pasea de la mano", "💞"], ["mira el horizonte juntos", "🌅"], ["comparte un dulce", "🍬"]], amigo: [["charla con su amigo", "💬"], ["se ríe con su amigo", "😄"], ["juega a las cartas", "🃏"]],
      fiesta: [["baila en la plaza", "💃"], ["canta con todos", "🎶"], ["mira la hoguera", "🔥"], ["brinda por el planeta", "🥂"], ["cuenta una historia", "📜"]],
      defiende: [["defiende el campamento", "⚔️"], ["lanza piedras a los bichos", "🪨"], ["protege la plaza", "🛡️"]],
      repara: [["repara lo roto", "🔨"], ["quita escombros", "🪨"], ["apaga las brasas", "💧"], ["clava tablones nuevos", "🪵"]],
      visita: [["llama a la puerta", "🚪"], ["charla en el porche", "💬"], ["toma un té con su vecino", "🍵"], ["le enseña algo que ha encontrado", "💎"]],
      explora: [["mira el paisaje", "🌄"], ["busca tesoros", "💎"], ["descansa a la sombra", "🌳"], ["dibuja un mapa", "🗺️"], ["recoge piedras bonitas", "🪨"]],
      herido: [["está herido", "🤕"]], cura: [["cura a los heridos", "🩹"], ["venda una herida", "🩹"], ["prepara un ungüento", "🧴"]],
    };
    // Ataques de bichos (cuando ya son muchos: desde 30 apuntados). Uno al día, de lunes a sábado, a una hora entre las 10 y
    // las 18 que sale de la fecha (igual para todos). 15 min de aviso, 40 de ataque y 3 h de curar heridos y reparar.
    const UMBRAL_ATAQUE = 30, LUGAR_NOMBRE = { dia: "el Campamento del Sol", noche: "el Campamento de la Luna", palacio: "el barrio del palacio" };
    // El Explorador sale del palacio a las 8, llega a las 13 a un sitio que sale de la fecha, explora hasta las 16, vuelve a
    // las 20 con un hallazgo y lo cuenta en la plaza hasta la noche. Deja una bandera donde lo encontró.
    const HALLAZGOS = ["unas huellas gigantes", "un cristal que canta", "una nave enterrada", "una cueva con dibujos", "un huevo enorme", "un mapa antiguo", "una fuente de agua dulce", "una estatua sin cara", "un nido de medusas", "una puerta en una roca"];
    const DESTINOS = ["ruinas", "pantano", "cristal", "oasis", "puerto", "noche", "dia"];
    function rutaDe(k) { // adónde va el Explorador el día k y qué encuentra (lo mismo en el panel, la web y el vídeo)
      const dest = LUGARES[DESTINOS[Math.floor(hash3(k, 4, 7, semilla) * DESTINOS.length)]], hallazgo = HALLAZGOS[Math.floor(hash3(k, 5, 7, semilla) * HALLAZGOS.length)];
      const a = hash3(k, 6, 7, semilla) * 6.283; return { dest, hallazgo, sitio: { x: envolver(dest.x + Math.cos(a) * 70, PW), y: dest.y + Math.sin(a) * 40 + 20 } };
    }
    // el mapa del Explorador: cada viaje desde que llegó el primer habitante (hoy, solo si ya ha llegado allí)
    function expediciones(max = 40) {
      if (hora != null) return [];
      const hoy = Number(estado.dia) || 1, out = [], ahora = new Date();
      for (let i = 0; i < Math.min(hoy, max); i++) {
        const d = new Date(ahora - i * 864e5), k = Number(d.toLocaleDateString("sv-SE").replace(/-/g, "")) % 1000003;
        if (i === 0 && ahora.getHours() < 13) continue;
        const R = rutaDe(k); out.push({ dia: hoy - i, hoy: i === 0, lugar: R.dest.id, nombre: R.dest.nombre, hallazgo: R.hallazgo, x: R.sitio.x, y: R.sitio.y });
      }
      return out.reverse();
    }
    function viaje() {
      if (hora != null) return null;
      const d = new Date(), k = Number(d.toLocaleDateString("sv-SE").replace(/-/g, "")) % 1000003, h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 + d.getMilliseconds() / 36e5;
      const { dest, hallazgo, sitio } = rutaDe(k);
      const fase = h < 8 ? "casa" : h < 13 ? "ida" : h < 16 ? "explora" : h < 20 ? "vuelta" : "cuenta";
      const u = fase === "ida" ? (h - 8) / 5 : fase === "vuelta" ? (h - 16) / 4 : 0;
      return { fase, u, dest, sitio, hallazgo, k };
    }
    // ── el cielo con la hora de verdad: tiempo por tramos de 3 h, una estrella fugaz cada noche y algún eclipse ──
    const claveDia = (d = new Date()) => Number(d.toLocaleDateString("sv-SE").replace(/-/g, "")) % 1000003;
    const horaDe = (d = new Date()) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 + d.getMilliseconds() / 36e5;
    function tiempoEn(k, b) { const x = hash3(k, 20 + b, 3, semilla); return x < 0.14 ? "lluvia" : x < 0.24 ? "bruma" : null; } // bruma: arena en la cara del Sol, niebla en la de la Luna
    function climaPedido() { // el tiempo que votan los comentarios (LLUVIA / NIEVE / AURORA): todo el día, entra y sale en 10 min
      if (vela("cielo") === "nieve") return { tipo: "nieve", fuerza: 1, charcos: 0, pedido: true };
      if (vela("cielo") === "lluvia" || vela("cielo") === "aurora") return { tipo: vela("cielo"), fuerza: 1, charcos: vela("cielo") === "lluvia" ? 0.6 : 0, pedido: true }; // 🎬 lo pide el chat del directo
      const CP = estado.clima_pedido; if (!CP || !CP.tipo) return null;
      if (hora != null) return CP.enVideo ? { tipo: CP.tipo, fuerza: 1, charcos: 0, pedido: true } : null;
      const a = Date.parse(CP.desde), b = Date.parse(CP.hasta), n = Date.now(); if (!(n >= a && n < b)) return null;
      const u = Math.min(1, (n - a) / 6e5, (b - n) / 6e5); return { tipo: CP.tipo, fuerza: u, charcos: CP.tipo === "lluvia" ? u : 0, pedido: true };
    }
    function clima() {
      const P = climaPedido(); if (P) return P;
      if (hora != null) return { tipo: null };
      const d = new Date(), k = claveDia(d), h = horaDe(d), b = Math.floor(h / 3), u = (h % 3) / 3;
      const tipo = tiempoEn(k, b), antes = b > 0 ? tiempoEn(k, b - 1) : tiempoEn(claveDia(new Date(d - 864e5)), 7);
      const fuerza = tipo ? Math.min(1, u * 6, (1 - u) * 6) : 0; // entra y sale suave
      return { tipo, fuerza, charcos: !tipo && antes === "lluvia" ? 1 - u : tipo === "lluvia" ? Math.min(1, u * 3) : 0 };
    }
    function estrella(dd = new Date()) { // cada noche, entre las 19 y las 24, cae una; el cráter brilla hasta el día siguiente y entonces se construye allí un observatorio
      const k = claveDia(dd), h0 = 19 + hash3(k, 30, 3, semilla) * 4.9, L = LUGARES[["dia", "noche", "oasis", "cristal", "ruinas", "pantano", "puerto"][Math.floor(hash3(k, 31, 3, semilla) * 7)]];
      const a = hash3(k, 32, 3, semilla) * 6.283; if (PLANO[L.id]) return { h0, x: L.x + (a < 3.14 ? 1 : -1) * 116, y: L.y + 4, k }; // en las ciudades, en su solar, no en medio de la calle
      return { h0, x: envolver(L.x + Math.cos(a) * 110, PW), y: L.y + Math.sin(a) * 60, k };
    }
    function eclipse() { // 1 de cada 8 días, 10 minutos entre las 12 y las 18
      if (vela("cielo") === "eclipse") return 1; // 🎬 lo pide el chat del directo
      if (hora != null) return 0; const d = new Date(), k = claveDia(d); if (hash3(k, 40, 3, semilla) > 0.125) return 0;
      const x = (horaDe(d) - (12 + hash3(k, 41, 3, semilla) * 6)) * 60; return x < 0 || x > 10 ? 0 : Math.min(1, x / 2, (10 - x) / 2);
    }
    // lo que lleva sacado cada extractor desde que se construyó (el turno lo levanta a las 21:00 del día de su votación)
    const horasDe = (o) => (o.desde && hora == null ? (Date.now() - Date.parse(o.desde)) / 36e5 : ((Number(estado.dia) || 1) - (Number(o.dia) || 1)) * 24 + horaAhora());
    const fabricado = (o) => { const I = INDUSTRIA[o.tipo]; if (!I) return 0; if (I.de && !I.de.every((d) => obraDe(d))) return 0; return Math.max(0, Math.floor(horasDe(o) * I.por_hora)); };
    // lo que queda en el montón: lo fabricado menos lo que se han llevado las fábricas que tira de él
    const cantidadDe = (o) => { let n = fabricado(o); for (const f of obras) { const F = INDUSTRIA[f.tipo]; if (F?.de?.includes(o.tipo)) n -= fabricado(f) * F.gasta; } return Math.max(0, n); };
    const recursos = () => { const R = {}; for (const o of obras) { const I = INDUSTRIA[o.tipo]; if (I) R[I.rec] = (R[I.rec] || 0) + cantidadDe(o); } return R; };
    const obraDe = (() => { const m = {}; return (t) => (t in m ? m[t] : (m[t] = obras.find((o) => o.tipo === t) || null)); })();
    let FORJA_ = undefined, CAPILLA_ = undefined; const forjaO = () => FORJA_ === undefined ? (FORJA_ = obras.find((o) => o.tipo === "forja") || null) : FORJA_, capillaO = () => CAPILLA_ === undefined ? (CAPILLA_ = obras.find((o) => o.tipo === "capilla") || null) : CAPILLA_;
    // 👽 La invasión (idea del creador, 22-12-2026). estado.invasion = { meta, desde, fin, batalla, vecinos? }: desde que se desvela la base,
    // los aliens entrenan y juntan naves; al acabar el plazo («fin») se cuentan los vecinos y en «batalla» atacan el palacio 24 minutos.
    // Cuantos más vecinos, menos se rompe; con la meta cumplida no cae nada. Lo roto se repara hasta las 21 del día siguiente.
    // En los vídeos solo se ve si traen estado.invasion.video = [{ fase, a, b, u0, u1 }] (segundos del vídeo).
    let cacheInv = { t: -1, v: null };
    function invasion() {
      const I = estado.invasion; if (!I) return null;
      const n = I.vecinos ?? (estado.habitantes || []).filter((h) => h && h.nombre).length, base = { n, meta: I.meta, fuerza: Math.min(1, n / I.meta), k: 31 };
      if (hora != null) { const f = (I.video || []).find((q) => reloj >= q.a && reloj < q.b); return f ? { ...base, fase: f.fase, avance: f.avance, naves: 9, u: (f.u0 ?? 0) + ((f.u1 ?? 1) - (f.u0 ?? 0)) * (reloj - f.a) / (f.b - f.a) } : null; }
      const ms = Date.now(); if (ms - cacheInv.t < 250 && ms >= cacheInv.t) return cacheInv.v;
      const t0 = Date.parse(I.desde), t1 = Date.parse(I.fin), t2 = Date.parse(I.batalla), t3 = t2 + 24 * 60e3, t4 = t1 + 864e5, gana = n >= I.meta; let v = null;
      const naves = Math.min(9, 2 + Math.floor((ms - t0) / 864e5)); // cada día aterriza una más
      if (ms >= t0 && ms < t2) v = { fase: ms < t1 ? "cuenta" : "vispera", falta: (ms < t1 ? t1 : t2) - ms, naves, u: ms >= t2 - 15 * 60e3 ? 1 - (t2 - ms) / (15 * 60e3) : -1 };
      else if (ms >= t2 && ms < t3) v = { fase: "batalla", u: (ms - t2) / (t3 - t2), naves };
      else if (ms >= t3 && ms < t4) v = { fase: gana ? "victoria" : "reparar", u: (ms - t3) / (t4 - t3), naves: 0 };
      cacheInv = { t: ms, v: v && { ...base, ...v } }; return cacheInv.v;
    }
    let cacheAtaque = { t: -1, v: null };
    function faseAtaque() {
      const V = invasion(), P0 = { lugar: "palacio", L: LUGARES.palacio, nombre: "el palacio", k: 31, invasion: true };
      if (V?.fase === "batalla") return { ...P0, fase: "ataque", u: V.u };
      if (V?.fase === "reparar") return { ...P0, fase: "reparar", u: V.u };
      if (V?.fase === "vispera") return V.u >= 0 ? { ...P0, fase: "aviso", u: V.u } : null; // hoy no hay bichos
      if (hora != null || V?.fase === "victoria") return null; // los vídeos, siempre en calma
      const ms = Date.now(); if (ms - cacheAtaque.t < 1000) return cacheAtaque.v;
      let v = null; const d = new Date(), apuntados = (estado.habitantes || []).length, prueba = estado.ataque_prueba;
      if ((apuntados >= UMBRAL_ATAQUE && d.getDay() !== 0) || prueba) {
        const k = Number(d.toLocaleDateString("sv-SE").replace(/-/g, "")) % 1000003;
        const h0 = prueba?.hora ?? 10 + Math.floor(hash3(k, 1, 7, semilla) * 32) / 4, lugar = prueba?.lugar || ["dia", "noche", "palacio"][Math.floor(hash3(k, 2, 7, semilla) * 3)];
        const x = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 - h0, L = LUGARES[lugar];
        if (x >= -0.25 && x < 0) v = { fase: "aviso", u: (x + 0.25) / 0.25 };
        else if (x >= 0 && x < 0.67) v = { fase: "ataque", u: x / 0.67 };
        else if (x >= 0.67 && x < 3.67) v = { fase: "reparar", u: (x - 0.67) / 3 };
        if (v) Object.assign(v, { lugar, L, nombre: LUGAR_NOMBRE[lugar], k, h0 });
      }
      cacheAtaque = { t: ms, v }; return v;
    }
    const mapa = MAPAS.get(semilla) || (MAPAS.set(semilla, generar(semilla)), MAPAS.get(semilla)); if (MAPA_GRANDE && mapa.seed == null) mapa.seed = semilla; // el mismo para todos los que lo pidan: nadie lo cambia
    // ── dónde va cada obra: siempre en tierra firme y sin pisar otra (si su hueco cae en el agua, se busca otro cerca) ──
    const firme = (x, y) => { const b = bioEn(mapa, Math.floor(envolver(x, PW) / T), Math.floor(y / T)); return b !== "agua" && b !== "hondo" && b !== "roca" && b !== "lava"; };
    const ocupado = [];
    const rectsDe = (id, cx, cy, m = 5) => { const R = solidosDe(id); return (R.length ? R : [[-20, -20, 20, 8]]).map(([a, b, c, d]) => ({ cx, x0: a - m, y0: cy + b - m, x1: c + m, y1: cy + d + m })); };
    const choca = (r) => ocupado.some((o) => { let dx = o.cx - r.cx; if (dx > PW / 2) dx -= PW; if (dx < -PW / 2) dx += PW; return dx + o.x0 < r.x1 && dx + o.x1 > r.x0 && o.y0 < r.y1 && o.y1 > r.y0; });
    const cabe = (id, cx, cy) => rectsDe(id, cx, cy).every((r) => { for (let xx = r.x0; xx <= r.x1; xx += 4) for (let yy = r.y0; yy <= r.y1; yy += 4) if (!firme(cx + xx, yy)) return false; return !choca(r); });
    const ocupar = (id, cx, cy) => ocupado.push(...rectsDe(id, cx, cy, 3));
    for (const L of LUGARES_T) ocupar(L.id, LUGARES[L.id].x, LUGARES[L.id].y);
    { const P0 = LUGARES.palacio; ocupado.push({ cx: P0.x + MUSEO_DX, x0: -44, x1: 50, y0: P0.y - 52, y1: P0.y + 50 }, { cx: P0.x, x0: -56, x1: 56, y0: P0.y - 170, y1: P0.y - 62 }, { cx: P0.x - 130, x0: -34, x1: 72, y0: P0.y + 26, y1: P0.y + 50 }); } // el museo, los monumentos y lo que el palacio crece hacia arriba guardan su sitio
    const obras = [];
    for (const o of (estado.obras || []).filter((o) => o && LUGARES[o.lugar])) {
      const L = LUGARES[o.lugar]; let x = L.x + (o.lugar === "palacio" && Math.abs(o.dx) === 90 ? Math.sign(o.dx) * 96 : o.dx || 0), y = L.y + (o.dy || 0); // los edificios grandes, un paso más allá del palacio
      if (!cabe(o.tipo, x, y)) { // espiral alrededor del lugar hasta encontrar tierra libre
        let ok = false;
        for (let k = 0; k < 500 && !ok; k++) { const a = k * 2.39996, rr = 50 + 7 * Math.sqrt(k) * 3, cx = envolver(L.x + Math.cos(a) * rr, PW), cy = L.y + Math.sin(a) * rr * 0.7; if (PLANO[o.lugar] && cy > L.y - 40 && k < 420) continue; /* al sur va el barrio: los edificios, al norte */ if (cabe(o.tipo, cx, cy)) { x = cx; y = cy; ok = true; } }
      }
      ocupar(o.tipo, x, y); obras.push({ ...o, x, y });
    }
    // el barrio del palacio: cada apuntado sin oficio se construye su casa alrededor del palacio. El día que llega pone los
    // cimientos (y tala lo que había), al día siguiente la levanta y al tercero ya es una cabaña (por los días que lleva aquí)
    const BARRIO = new Map(), LIBRES = Object.fromEntries(Object.keys(PLANO).map((id) => [id, PARCELAS.slice()]));
    const otroSitio = (h) => Boolean(h?.vive && h.vive !== "palacio" && h.vive !== "aliens" && LUGARES[h.vive]);
    // cada casa se queda donde está para siempre: el turno la apunta en h.casa = [pueblo, dx, dy, fila] (fijarCasas, más abajo) y aquí se
    // reparten primero las apuntadas. Antes, al llegar gente, se corrían las parcelas y cambiaban de sitio (23-12-2026). Lo mismo el cuartel y la cueva.
    const FIJOS = estado.fijos || {}; for (const [t, m] of [["cuartel", [CUARTEL.A + 18, 2 * CUARTEL.B + 22, 30]], ["cueva", [70, 76, 34]], ["campo_super", [CAMPO_S.A + 20, CAMPO_S.B * 2 + 48, 28]], ["doma", [112, 112, 24]]]) if (FIJOS[t]) { const x = envolver(LUGARES.palacio.x + FIJOS[t][0], PW), y = LUGARES.palacio.y + FIJOS[t][1], q = { cx: x, x0: -m[0], x1: m[0], y0: y - m[1], y1: y + m[2] }; if (choca(q)) delete FIJOS[t]; else ocupado.push(q); }
    const tipoCasa = (h) => { const lleva = (Number(estado.dia) || 1) - (Number(h.dia) || Number(estado.dia) || 1); return lleva <= 0 ? "cimientos" : lleva === 1 ? "casa_obra" : "cabana"; };
    function parcela(id, tipo) { // la siguiente parcela libre del barrio de esa ciudad (las que caen en agua o encima de algo se saltan)
      const L = LUGARES[id], Q = LIBRES[id]; while (Q.length) { const [dx, dy, fila] = Q.shift(), x = L.x + dx, y = L.y + PLANO[id].av + dy; if (!cabe("cabana", x, y) || !cabe(tipo, x, y)) continue;
        ocupar("cabana", x, y); const o = { tipo, lugar: id, x, y, auto: true, fila }; obras.push(o); return o; } return null; }
    for (const h of estado.habitantes || []) { if (!h?.nombre || !Array.isArray(h.casa) || !LUGARES[h.casa[0]] || (otroSitio(h) && h.vive !== h.casa[0])) continue; /* si ha pedido vivir en otro sitio, se muda */ const [id, dx, dy, fila, gratis] = h.casa, x = envolver(LUGARES[id].x + dx, PW), y = LUGARES[id].y + dy; if (!cabe("cabana", x, y)) continue; // si le han puesto un edificio encima, busca otra
      ocupar("cabana", x, y); const o = { tipo: gratis ? "cabana" : tipoCasa(h), lugar: id, x, y, auto: true, dueno: h.nombre, ...(fila ? { fila } : {}), ...(gratis ? { gratis: true } : {}) }; obras.push(o); BARRIO.set(h.nombre, o); }
    {
      // en el barrio del palacio, los que no tienen oficio y los que trabajan en el palacio; los demás, junto a su trabajo (abajo)
      // y quien pidió vivir en otro sitio (h.vive: «quiero vivir en la Aldea de Cristal»), allí (23-12-2026)
      const sinOficio = (estado.habitantes || []).filter((h) => h && h.nombre && !otroSitio(h) && !(h.oficio && OFICIOS[h.oficio] && OFICIOS[h.oficio].lugar !== "palacio"));
      for (const h of sinOficio) { if (BARRIO.has(h.nombre)) continue; const o = parcela("palacio", tipoCasa(h)); if (o) { o.dueno = h.nombre; BARRIO.set(h.nombre, o); } }
    }
    { // los que tienen oficio fuera del palacio también tienen su casa, en un corro junto a donde trabajan (21-12: «¿no tienen casa?»)
      const hoy = Number(estado.dia) || 1, porLugar = {};
      // las casas libres (las de adorno, sin dueño) se las quedan, ya terminadas, los que llegan a ese pueblo desde el día 4 (idea del
      // creador, 23-12-2026). Las que había la víspera están justo en las parcelas siguientes; se cuentan con la gente de entonces.
      const libresDe = {}, van = {}; const libre = (h, id) => { const d = Number(h.dia) || hoy; if (d < 4) return false; const k = `${id}|${d}`; libresDe[k] ??= (() => { const n = Math.min(160, Math.floor((estado.habitantes || []).filter((q) => q && (Number(q.dia) || hoy) < d).length / 3)); return Math.ceil(n / 2) - (id === "noche" && n % 2 ? 1 : 0); })(); van[k] = (van[k] || 0) + 1; return van[k] <= libresDe[k]; };
      let sobra = 0;
      for (const h of estado.habitantes || []) { if (!h || !h.nombre || BARRIO.has(h.nombre)) continue; let OF = otroSitio(h) ? { lugar: h.vive } : h.oficio && OFICIOS[h.oficio];
        if (!OF || OF.lugar === "palacio") OF = { lugar: sobra++ % 2 ? "noche" : "dia" }; // el barrio del palacio está lleno: casa en un campamento
        if (PLANO[OF.lugar]) { const gratis = libre(h, OF.lugar), c = parcela(OF.lugar, gratis ? "cabana" : tipoCasa(h)); if (c) { if (gratis) c.gratis = true; c.dueno = h.nombre; BARRIO.set(h.nombre, c); continue; } }
        const o = OF.obra && obras.find((b) => b.tipo === OF.obra), base = o ? { x: o.x, y: o.y + 20 } : LUGARES[OF.lugar]; if (!base) continue;
        const lleva = hoy - (Number(h.dia) || hoy), tipo = lleva <= 0 ? "cimientos" : lleva === 1 ? "casa_obra" : "cabana", clave = OF.obra || OF.lugar;
        for (let k = porLugar[clave] || 0; k < 600; k++) { const a = k * 2.39996 + 1.3, rr = 46 + 6 * Math.sqrt(k), cx = envolver(base.x + Math.cos(a) * rr * 1.2, PW), cy = base.y + Math.sin(a) * rr * 0.7;
          if (cabe(tipo, cx, cy) && cabe("cabana", cx, cy)) { ocupar("cabana", cx, cy); const c = { tipo, lugar: o ? o.lugar : OF.lugar, x: Math.round(cx), y: Math.round(cy), auto: true, dueno: h.nombre }; obras.push(c); BARRIO.set(h.nombre, c); porLugar[clave] = k + 1; break; } } }
    }
    // la ciudad crece con la gente: 1 casa por cada 3 habitantes, repartidas entre los dos campamentos;
    // con 50 habitantes las tiendas pasan a casas, y con 200, a edificios
    {
      const pob = Math.max((estado.habitantes || []).length, Number(estado.seguidores) || 0), n = Math.min(160, Math.floor(pob / 3));
      const nivel = pob >= 200 ? "bloque" : pob >= 50 ? "casa" : "tienda";
      for (const [lugar, cara] of [["dia", "dia"], ["noche", "noche"]]) {
        const tipo = `${nivel}_${cara}`, cuantas = Math.ceil(n / 2) - (lugar === "noche" && n % 2 ? 1 : 0);
        for (let k = 0; k < cuantas; k++) if (!parcela(lugar, tipo)) break;
      }
    }
    // la obra votada el último turno se levanta durante las horas siguientes (20, y menos cuantos más constructores haya: hasta 8) (desde las 21:00 de ese día)
    // 🧱 constructores: los que no tienen oficio ni otro puesto. Cuantos más, más rápido (mismas cuentas que planeta.mjs)
    const esObrero = (h) => Boolean(h && h.nombre && (!h.oficio || h.oficio === "obrero") && (!h.trabajo || h.trabajo.oficio === "albanil")), N_OBR = (estado.habitantes || []).filter(esObrero).length;
    const OBRA_HORAS = Math.max(8, 20 - 0.4 * N_OBR), inicioObra = estado.ultimo_turno ? new Date(`${estado.ultimo_turno}T21:00:00`).getTime() : null;
    const enObras = obras.filter((o) => !o.auto && Number(o.dia) === Number(estado.dia) && inicioObra);
    const progresoObra = () => (hora != null || !inicioObra) ? 1 : Math.max(0, Math.min(1, (Date.now() - inicioObra) / (OBRA_HORAS * 3600e3)));
    if (progresoObra() < 1) for (const o of enObras) o.viva = true;
    // la muralla del barrio: a partir de 12 apuntados, un anillo de tramos alrededor de las casas y edificios del palacio;
    // tramos hechos = días-habitante acumulados / 4 (se pintan en el mapa); el de hoy se levanta a lo largo del día
    const ANILLO = []; let HECHOS = 0, HOY_T = 0;
    if ((estado.habitantes || []).length >= 12) {
      const P0 = LUGARES.palacio, casas = obras.filter((o) => o.lugar === "palacio"), dxs = casas.map((o) => Math.abs(haciaX(o.x, P0.x, PW))), y0 = Math.min(-150, ...casas.map((o) => o.y - P0.y - 60)), y1 = Math.max(190, ...casas.map((o) => o.y - P0.y + 50)), RX = Math.max(MUSEO_DX + 76, ...dxs.map((d) => d + 45)), cy = (y0 + y1) / 2, RY = (y1 - y0) / 2;
      const pts = [], borde = (k) => { const a = k * 6.283 - Math.PI / 2, c = Math.cos(a), q = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.45 * RX, cy + Math.sign(q) * Math.abs(q) ** 0.45 * RY]; }, linea = []; // rectángulo de esquinas redondas que abraza la ciudad, con tramos de 12 px
      { let prev = borde(0), acum = 12; for (let k = 1; k <= 6000; k++) { const q = borde(k / 6000); acum += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q; if (acum >= 12) { linea.push(q); acum = 0; } } } const n = linea.length;
      for (let i = 0; i < n; i++) { const x = envolver(P0.x + linea[i][0], PW), y = P0.y + linea[i][1], b = bioEn(mapa, Math.floor(x / T), Math.floor(y / T));
        const puerta = Math.abs(y - P0.y - PLANO.palacio.av) < 14 || Math.abs(haciaX(x, P0.x, PW)) < 14, malo = b === "agua" || b === "hondo" || obras.some((o) => Math.abs(distX(x, o.x, PW)) < 30 && y > o.y - 30 && y < o.y + 14);
        pts.push(puerta || malo ? null : { x, y }); }
      for (let i = 0; i < n; i++) { const A2 = pts[i], B2 = pts[(i + 1) % n]; if (!A2 || !B2) continue; ANILLO.push({ x: A2.x, y: A2.y, bx: distX(B2.x, A2.x, PW), by: B2.y - A2.y, torre: ANILLO.length % 8 === 0 }); }
      const hoy = Number(estado.dia) || 1, dh = (estado.habitantes || []).reduce((s2, h2) => s2 + Math.max(0, hoy - (Number(h2.dia) || hoy)), 0); nHab = (estado.habitantes || []).length; HECHOS = Math.min(ANILLO.length, Math.floor(dh / 2)); HOY_T = Math.min(ANILLO.length - HECHOS, Math.floor((dh + nHab) / 2) - Math.floor(dh / 2)); /* al principio, cada vecino medio tramo al día */
      if (estado.muro != null) { HECHOS = Math.min(ANILLO.length, estado.muro); HOY_T = Math.min(ANILLO.length - HECHOS, Math.floor(N_OBR + (nHab - N_OBR) / 4)); } // desde el día 3: un tramo por constructor y uno por cada 4 de los demás
      for (const m of ANILLO.slice(0, HECHOS)) { obras.push({ tipo: "muro", lugar: "palacio", x: m.x, y: m.y, bx: m.bx, by: m.by, auto: true }); if (m.torre) obras.push({ tipo: "torre_muro", lugar: "palacio", x: m.x, y: m.y + 1, auto: true }); }
    }
    { // ⚔️ el cuartel (si hay guerreros): fuera de la muralla, en tierra firme, sin tapar nada ni cortar la avenida
      if ((estado.habitantes || []).some((h) => h && h.nombre && h.oficio === "imperial")) { const P0 = LUGARES.palacio; let ya = null; if (FIJOS.cuartel) ya = { x: envolver(P0.x + FIJOS.cuartel[0], PW), y: P0.y + FIJOS.cuartel[1] };
        for (let d = 150; d < 640 && !ya; d += 12) for (let k = 0; k < 40 && !ya; k++) { const a = k / 40 * 6.283, x = Math.round(envolver(P0.x + Math.cos(a) * d, PW)), y = Math.round(P0.y + 40 + Math.sin(a) * d * 0.7), CA = CUARTEL.A, CB = CUARTEL.B * 2, r = { cx: x, x0: -CA - 18, x1: CA + 18, y0: y - CB - 22, y1: y + 30 }; if (y > P0.y + 26 && y < P0.y + 210) continue; // la avenida y los caminos grandes
          let ok = !choca(r); for (let u = -CA - 14; u <= CA + 14 && ok; u += 8) for (let w = -CB - 18; w <= 26 && ok; w += 8) if (!firme(envolver(x + u, PW), y + w)) ok = false; if (ok && ANILLO.some((w) => distX(w.x, x, PW) < CA + 32 && w.y > y - CB - 28 && w.y < y + 52)) ok = false; if (ok) ya = { x, y, r }; }
        if (ya) { if (ya.r) ocupado.push(ya.r); obras.push({ tipo: "cuartel", lugar: "palacio", x: ya.x, y: ya.y, auto: true }); } } }
    { // 🕳️ la cueva de las incursiones: cuando ya hay guerreros, fuera de la muralla y en tierra firme
      if ((estado.habitantes || []).some((h) => h && h.nombre && h.oficio === "imperial")) { const P0 = LUGARES.palacio; let ya = null; if (FIJOS.cueva) ya = { x: envolver(P0.x + FIJOS.cueva[0], PW), y: P0.y + FIJOS.cueva[1] };
        for (let d = 260; d < 760 && !ya; d += 14) for (let k = 0; k < 40 && !ya; k++) { const a = k / 40 * 6.283 + 0.6, x = Math.round(envolver(P0.x + Math.cos(a) * d, PW)), y = Math.round(P0.y + 40 + Math.sin(a) * d * 0.7), q = { cx: x, x0: -70, x1: 70, y0: y - 76, y1: y + 34 }; if (y > P0.y + 10 && y < P0.y + 210) continue;
          let ok = !choca(q); for (let u = -64; u <= 64 && ok; u += 8) for (let w = -64; w <= 30 && ok; w += 8) if (!firme(envolver(x + u, PW), y + w)) ok = false; if (ok && ANILLO.some((w) => distX(w.x, x, PW) < 84 && w.y > y - 84 && w.y < y + 60)) ok = false; if (ok) ya = { x, y, q }; }
        if (ya) { if (ya.q) ocupado.push(ya.q); obras.push({ tipo: "cueva", lugar: "palacio", x: ya.x, y: ya.y, auto: true }); } } }
    { // 🦸 el campo de superhombres (si hay alguien con poderes): fuera de la muralla, en tierra firme, sin pisar el cuartel, la cueva ni la avenida
      if ((estado.habitantes || []).some((h) => h && h.nombre && ramaImperial(h) === "super")) { const P0 = LUGARES.palacio, SA = CAMPO_S.A, SB = CAMPO_S.B * 2; let ya = null; if (FIJOS.campo_super) ya = { x: envolver(P0.x + FIJOS.campo_super[0], PW), y: P0.y + FIJOS.campo_super[1] };
        for (let d = 170; d < 700 && !ya; d += 12) for (let k = 0; k < 40 && !ya; k++) { const a = k / 40 * 6.283 + 2.2, x = Math.round(envolver(P0.x + Math.cos(a) * d, PW)), y = Math.round(P0.y + 40 + Math.sin(a) * d * 0.7), r = { cx: x, x0: -SA - 20, x1: SA + 20, y0: y - SB - 48, y1: y + 28 }; if (y > P0.y + 10 && y < P0.y + 210) continue;
          let ok = !choca(r); for (let u = -SA - 14; u <= SA + 14 && ok; u += 8) for (let w = -SB - 40; w <= 24 && ok; w += 8) if (!firme(envolver(x + u, PW), y + w)) ok = false; if (ok && ANILLO.some((w) => distX(w.x, x, PW) < SA + 34 && w.y > y - SB - 56 && w.y < y + 50)) ok = false; if (ok) ya = { x, y, r }; }
        if (ya) { if (ya.r) ocupado.push(ya.r); obras.push({ tipo: "campo_super", lugar: "palacio", x: ya.x, y: ya.y, auto: true }); } } }
    { // 🐾 el campo de doma (si hay domadores): en tierra firme, entre el oasis —donde viven— y el palacio
      if ((estado.habitantes || []).some((h) => h && h.nombre && h.oficio === "domador")) { const P0 = LUGARES.palacio, O0 = LUGARES.oasis; let ya = null; if (FIJOS.doma) ya = { x: envolver(P0.x + FIJOS.doma[0], PW), y: P0.y + FIJOS.doma[1] };
        for (let d = 150; d < 620 && !ya; d += 14) for (let k = 0; k < 40 && !ya; k++) { const a = k / 40 * 6.283, x = Math.round(envolver(O0.x + Math.cos(a) * d, PW)), y = Math.round(O0.y + 30 + Math.sin(a) * d * 0.7), q = { cx: x, x0: -112, x1: 112, y0: y - 112, y1: y + 24 };
          let ok = !choca(q); for (let u = -106; u <= 106 && ok; u += 8) for (let w = -98; w <= 20 && ok; w += 8) if (!firme(envolver(x + u, PW), y + w)) ok = false; if (ok && ANILLO.some((w) => distX(w.x, x, PW) < 126 && w.y > y - 120 && w.y < y + 50)) ok = false; if (ok) ya = { x, y, q }; }
        if (ya) { if (ya.q) ocupado.push(ya.q); obras.push({ tipo: "doma", lugar: "oasis", x: ya.x, y: ya.y, auto: true }); } } }
    const CAMINOS = { lista: [], faroles: [], tiles: new Uint8Array(MW * MH), paso: new Uint8Array(MW * MH) }; // se llena más abajo, cuando ya se sabe por dónde no se pasa
    CAMINOS.claros = ANILLO.slice(HECHOS, HECHOS + HOY_T);
    const pint = typeof document !== "undefined" ? pintor(mapa, semilla, obras, CAMINOS) : null;
    if (pint) setTimeout(() => pint.deLejos(), 300); // el mapa de lejos, ya listo antes de alejarse
    const SOLIDOS = [...LUGARES_T.map((L) => [LUGARES[L.id].x, LUGARES[L.id].y, L.id]), ...obras.filter((o) => o.tipo !== "muro").map((o) => [o.x, o.y, o.tipo])]
      .flatMap(([cx, cy, id]) => solidosDe(id).map(([a, b, c, d]) => ({ t: id, cx, x0: a - 4, x1: c + 4, y0: cy + b, y1: cy + d + 2 })));
    for (const o of obras) if (o.auto && o.fila) { // 🏡 el solar: la tapia de atrás y lo que hay entre casa y casa (el arco también cierra el paso)
      const K = claveCasa(o.x, o.y), S = tipoSolar(o.x, o.y); if (S.f > 1) SOLIDOS.push({ t: "solar", cx: o.x, x0: -14, x1: 14, y0: o.y - 31, y1: o.y - 27 }); SOLIDOS.push({ t: "solar", cx: o.x + K.s * 21, x0: -9, x1: 9, y0: o.y - (S.fin || S.entre < 2 ? 13 : 16), y1: o.y - 5 }); }
    { // lo que no es de un solo tipo: cada tramo de muralla con su forma (y el que se levanta hoy), los monumentos y el museo
      for (const m of ANILLO.slice(0, HECHOS + Math.max(1, HOY_T))) { const n = Math.max(2, Math.ceil(Math.hypot(m.bx, m.by) / 4)); for (let k = 0; k < n; k++) { const u = k / n; SOLIDOS.push({ cx: m.x + m.bx * u, x0: -3, x1: Math.abs(m.bx) / n + 3, y0: m.y + m.by * u - 4, y1: m.y + m.by * u + 2 }); } }
      const P0 = LUGARES.palacio, nH = (estado.habitantes || []).length;
      [10, 25, 50, 100, 250, 500, 1000].filter((m) => nH >= m).forEach((_, i) => SOLIDOS.push({ cx: P0.x - monX(i), x0: -13, x1: 14, y0: P0.y + 30, y1: P0.y + 47 }));
      let hay = false; try { hay = hallazgosHasta().length > 0; } catch {} if (hay) { SOLIDOS.push({ cx: P0.x + MUSEO_DX, x0: -44, x1: 46, y0: P0.y - 26, y1: P0.y + 20 }); for (let i = 0; i < fuera4(hallazgosHasta()).length; i++) { const [ax, ay] = VITRINA(i); SOLIDOS.push({ cx: P0.x + MUSEO_DX + ax, x0: -12, x1: 13, y0: P0.y + 16 + ay - 5, y1: P0.y + 16 + ay + 2 }); } }
    }
    // 🎙️ la tribuna del presidente: tarima en la plaza del palacio (a la derecha; a la izquierda, a la misma distancia, está el primer monumento). 
    const TRIB = (estado.habitantes || []).some((h) => h && h.nombre && h.oficio === "presidente") ? { x: envolver(LUGARES.palacio.x + 82, PW), y: LUGARES.palacio.y + 47 } : null;
    if (TRIB) SOLIDOS.push({ t: "tribuna", cx: TRIB.x, x0: -30, x1: 30, y0: TRIB.y - 14, y1: TRIB.y + 6 }); // solo sube el presidente, por detrás
    let FILAS_S = null, nFil = -1; // los sólidos, repartidos en franjas de 16 px de alto para no mirarlos todos en cada paso
    const andable = (x, y) => {
      if (nFil !== SOLIDOS.length) { FILAS_S = new Map(); nFil = SOLIDOS.length; for (const s of SOLIDOS) for (let f = Math.floor(s.y0 / 16); f <= Math.floor(s.y1 / 16); f++) { const q = FILAS_S.get(f); if (q) q.push(s); else FILAS_S.set(f, [s]); } }
      const ti = Math.floor(y / T) * MW + envolver(Math.floor(x / T), MW); let b = bioEn(mapa, Math.floor(x / T), Math.floor(y / T)); if (((b === "agua" || b === "roca") && CAMINOS.tiles[ti] === 2) || CAMINOS.paso[ti]) b = "puente";
      for (const s of FILAS_S.get(Math.floor(y / 16)) || []) { if (y < s.y0 || y > s.y1) continue; let dx = x - s.cx; if (dx > PW / 2) dx -= PW; if (dx < -PW / 2) dx += PW; if (dx >= s.x0 && dx <= s.x1) return false; }
      return y > T * 6 && y < PH - T * 6 && b !== "agua" && b !== "hondo" && b !== "roca" && b !== "lava";
    };
    // un camino recto que no atraviesa nada (se mira cada 3 px)
    // Talar de verdad: quien tala va hasta un árbol, lo corta (cae y queda el tocón), se echa el tronco al hombro y lo lleva
    // a su casa. El árbol vuelve a crecer en 3 horas (brote a mitad). Se recuerda en el navegador.
    const ARBOLES = new Set(["arbolN", "arbolG", "arbolC", "palmera", "pino", "arbolS"]), CRECE = 3 * 3600e3;
    const TALADOS = new Map(); try { for (const [k, v] of JSON.parse(localStorage.getItem("pl-talados") || "[]")) if (Date.now() - v < CRECE) TALADOS.set(k, v); } catch {}
    const guardaTala = () => { try { localStorage.setItem("pl-talados", JSON.stringify([...TALADOS].filter(([, v]) => Date.now() - v < CRECE).slice(-300))); } catch {} };
    const claveArbol = (o) => o[0] + "|" + envolver(o[1], PW) + "|" + o[2];
    function empiezaTala(p) {
      if (!pint || hora != null || p.especial || p.job || p.r() > 0.4) return false; // no siempre: el bosque tiene que aguantar
      const cx0 = Math.floor(p.x / CH), cy0 = Math.floor(p.y / CH); let mejor = null, md = 300;
      for (let cy = cy0 - 1; cy <= cy0 + 1; cy++) for (let cx = cx0 - 1; cx <= cx0 + 1; cx++) { if (cy < 0 || cy * CH >= PH) continue;
        for (const o of pint.objsDe(cx, cy)) { if (!ARBOLES.has(o[0]) || TALADOS.has(claveArbol(o))) continue; const d = Math.hypot(distX(o[1], p.x, PW), o[2] - p.y); if (d < md && d > 12 && !gente.some((q) => q.job && q.job.k === claveArbol(o))) { md = d; mejor = o; } } }
      if (!mejor) return false;
      const lado = haciaX(p.x, mejor[1], PW) > 0 ? 1 : -1, x = envolver(mejor[1] + lado * 7, PW), y = mejor[2] + 2;
      if (!andable(x, y) || !caminoLibre(p.x, p.y, x, y)) return false;
      p.ruta = null; p.job = { fase: "ir", o: mejor, k: claveArbol(mejor) }; p.tx = x; p.ty = y; p.estado = "anda"; p.tarea = "va a talar un árbol"; p.icono = "🪓"; p.va = "talar"; return true;
    }
    const caminoLibre = (x0, y0, x1, y1) => {
      let dx = x1 - x0; if (dx > PW / 2) dx -= PW; if (dx < -PW / 2) dx += PW;
      const n = Math.ceil(Math.hypot(dx, y1 - y0) / 3);
      let fuera = andable(x0, y0); // quien ya está dentro (al cambiar el mapa) puede salir, pero nadie entra
      for (let k = 1; k <= n; k++) { const ok = andable(envolver(x0 + (dx * k) / n, PW), y0 + ((y1 - y0) * k) / n); if (!ok && fuera) return false; if (ok) fuera = true; }
      return true;
    };
    // ── la red de caminos: del palacio a los dos campamentos y de ahí a cada aldea, rodeando montañas y edificios y con
    //    puentes donde hay agua; dentro de cada pueblo, una senda de cada puerta a la plaza (se juntan como las ramas de un
    //    árbol). Se calcula al entrar, así que si se construye algo en medio, el camino lo rodea.
    const ROTULOS = [], RED = {}, PUEBLO = {}, TRAMOS = [["palacio", "dia"], ["palacio", "noche"], ["dia", "puerto"], ["dia", "oasis"], ["noche", "cristal"], ["noche", "pantano"], ["dia", "ruinas"]];
    const plazaDe = (id) => [LUGARES[id].x, LUGARES[id].y + (id === "palacio" ? 64 : 44)];
    {
      const tapados = (C, m) => { const GW = PW / C, B = new Uint8Array(GW * Math.ceil(PH / C)), pon = (cx, x0, x1, y0, y1) => { for (let gy = Math.max(0, Math.ceil((y0 - m) / C - 0.5)); (gy + 0.5) * C <= y1 + m; gy++) for (let gx = Math.ceil((cx + x0 - m) / C - 0.5); (gx + 0.5) * C <= cx + x1 + m; gx++) B[gy * GW + envolver(gx, GW)] = 1; };
        for (const s of SOLIDOS) pon(s.cx, s.x0, s.x1, s.y0, s.y1); for (const w of ANILLO) for (let u = 0; u < 1; u += 0.34) pon(w.x + w.bx * u, -4, 4, w.y + w.by * u - 4, w.y + w.by * u + 2); // también la muralla que falta: se sale por las puertas
        return B; };
      const COSTE = { agua: 7, hondo: 16, roca: 14, hielo: 2, pantano: 1.5, lava: 0 };
      // Dijkstra/A* en una rejilla que da la vuelta en horizontal; devuelve de dónde se llega a cada casilla
      const busca = (GW, GH, coste, ini, fin, x0 = 0, ancho = GW, y0 = 0, y1 = GH) => {
        const G = new Float32Array(GW * GH).fill(1e9), DE = new Int32Array(GW * GH).fill(-1), H = [], F = []; const h = (i) => fin == null ? 0 : 0.45 * Math.hypot(distX(i % GW, fin % GW, GW), Math.floor(i / GW) - Math.floor(fin / GW));
        const mete = (i, f) => { let k = H.length; H.push(i); F.push(f); while (k) { const p = (k - 1) >> 1; if (F[p] <= f) break; H[k] = H[p]; F[k] = F[p]; k = p; } H[k] = i; F[k] = f; };
        const saca = () => { const i = H[0], a = H.pop(), f = F.pop(); if (H.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= H.length) break; if (c + 1 < H.length && F[c + 1] < F[c]) c++; if (F[c] >= f) break; H[k] = H[c]; F[k] = F[c]; k = c; } H[k] = a; F[k] = f; } return i; };
        const hecho = new Uint8Array(GW * GH); G[ini] = 0; mete(ini, h(ini));
        while (H.length) { const i = saca(); if (hecho[i]) continue; hecho[i] = 1; if (i === fin) break; const x = i % GW, y = (i / GW) | 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const ny = y + dy, nx = envolver(x + dx, GW); if (ny < y0 || ny >= y1 || envolver(nx - x0, GW) >= ancho) continue;
            const j = ny * GW + nx, c = coste(nx, ny, j); if (!c || hecho[j]) continue; if (dx && dy && (!coste(nx, y, y * GW + nx) || !coste(x, ny, ny * GW + x))) continue; // sin cortar esquinas
            const g2 = G[i] + c * (dx && dy ? 1.414 : 1); if (g2 < G[j]) { G[j] = g2; DE[j] = i; mete(j, g2 + h(j)); } } }
        return DE; };
      const libreCerca = (GW, GH, coste, gx, gy, R = 6) => { for (let r2 = 0; r2 <= R; r2++) for (let dy = -r2; dy <= r2; dy++) for (let dx = -r2; dx <= r2; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r2) continue; const x = envolver(gx + dx, GW), y = gy + dy; if (y >= 0 && y < GH && coste(x, y, y * GW + x)) return y * GW + x; } return -1; };
      // de casillas a una línea suave (sin el escalonado de la rejilla ni meterse en lo que está tapado) con un punto cada 2 px
      const registra = (p, w, piedra, usa) => {
        const pts = []; for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 2)); for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); } if (p.length) pts.push(p.at(-1));
        const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), c = { p, pts, w, piedra, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
        if (pts.length > 1) { CAMINOS.lista.push(c); const R = usa ? 2 : 1; for (const [x, y] of pts) CAMINOS.paso[Math.min(MH - 1, Math.max(0, Math.floor(y / T))) * MW + envolver(Math.floor(x / T), MW)] = 1; /* por el centro del camino se pasa siempre, aunque la curva roce el agua */ for (const [x, y] of pts) { const tx = Math.floor(x / T), ty = Math.floor(y / T); for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const k = Math.min(MH - 1, Math.max(0, ty + dy)) * MW + envolver(tx + dx, MW); CAMINOS.tiles[k] = Math.max(CAMINOS.tiles[k], usa && Math.abs(dx) + Math.abs(dy) < 2 ? 2 : 1); } } }
        return c; };
      const suaviza = (celdas, C, ini, malo, w, piedra, usa, fin = null) => { let p = [], ux = null; for (const i of celdas) { const GW = PW / C, x = (i % GW + 0.5) * C, y = (((i / GW) | 0) + 0.5) * C; ux = ux == null ? x : ux + haciaX(x, envolver(ux, PW), PW); p.push([ux, y]); }
        if (ini) { const q = [p[0][0] + haciaX(envolver(ini[0], PW), envolver(p[0][0], PW), PW), ini[1]]; if (p.length > 1 && Math.abs(q[0] - p[0][0]) > 6) p.shift(); p.unshift(q); } // hasta la misma puerta
        if (fin && p.length) { const u = p.at(-1); p[p.length - 1] = [u[0] + haciaX(envolver(fin[0], PW), envolver(u[0], PW), PW), fin[1]]; } // y acaba justo donde pasa la senda a la que se une
        for (let v = 0; v < 10; v++) p = p.map((q, i) => { if (!i || i === p.length - 1) return q; const a = p[i - 1], b = p[i + 1], n = [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4]; return malo(n[0], n[1]) ? q : n; });
        return registra(p, w, piedra, usa); };
      // las calles del plano: la avenida, el paseo, una calle por fila de casas y la de los oficios (solo hasta donde hay algo)
      const FILAS = {};
      for (const id in PLANO) { const { av, W, ofi, ver } = PLANO[id], L = LUGARES[id], piedra = id === "palacio" || NIVEL_PUEBLO >= 2, calle = (x0, y0, x1, y1, w, p2 = piedra) => registra([[L.x + x0, L.y + y0], [L.x + x1, L.y + y1]], w, p2, w > 4);
        const casas = obras.filter((o) => o.auto && o.fila && o.lugar === id), ofs = obras.filter((o) => !o.auto && o.lugar === id && Math.abs(o.y - L.y - ofi) < 60 && o.y < L.y + ofi), n = (FILAS[id] = casas.reduce((m, o) => Math.max(m, o.fila), 0));
        for (let f = 1; f <= n; f++) { const m = Math.max(...casas.filter((o) => o.fila === f).map((o) => Math.abs(o.x + 2 - L.x)), 30); calle(-m - 8, av + f * FILA, m + 8, av + f * FILA, 6); } // simétrica aunque falte la última casa
        for (const o of casas) calle(o.x - L.x, o.y - L.y + 3, o.x - L.x, o.y - L.y + 11, 4, false);
        if (ofs.length) { const m = Math.max(ver, ...ofs.map((o) => Math.abs(o.x - L.x))); if (id === "palacio") for (const g of [-1, 1]) calle(g * (Math.min(ver, 80)), ofi, g * m, ofi, 6); else calle(-m, ofi, m, ofi, 6); for (const g of [-1, 1]) calle(g * ver, ofi, g * ver, av, 6); for (const o of ofs) calle(o.x - L.x, o.y - L.y + 3, o.x - L.x, ofi, 4, false); }
        if (n) ROTULOS.push([L.x - 72, L.y + av + 20, "🏘️ Barrio de los vecinos"]); if (ofs.length) ROTULOS.push([L.x - (id === "palacio" ? 84 : 0), L.y + (id === "palacio" ? ofi + 22 : ofi - 4), "🔨 Calle de los oficios"]);
        if (n) calle(0, av, 0, av + n * FILA, 9); calle(-W, av, W, av, 9); if (id === "palacio") calle(0, 38, 0, av, 9); }
      { // los caminos grandes, en casillas de 16 px
        const C = 16, GW = PW / C, GH = (MH0 * T) / C, B = tapados(C, 5), base = new Float32Array(GW * GH), hechos = new Uint8Array(GW * GH);
        for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = y * GW + x; if (B[i] || y < 4 || y > GH - 5) continue; let c = 0, no = false; for (let q = 0; q < 4; q++) { const k = COSTE[bioEn(mapa, x * 2 + (q & 1), y * 2 + (q >> 1))]; if (k === 0) no = true; c += (k ?? 1) / 4; } for (const id in PLANO) { const L = LUGARES[id], q = PLANO[id], ex = Math.abs(distX((x + 0.5) * C, L.x, PW)), ey = (y + 0.5) * C - L.y; if (ex < q.W + 10 && ey > q.ofi - 100 && ey < q.av + FILAS[id] * FILA + 34) no = true; } // los caminos llegan a la avenida; no cruzan la ciudad
          base[i] = no ? 0 : c * (0.75 + fbm(x, y, semilla + 220, 7, 2)); }
        const coste = (x, y, i) => hechos[i] && base[i] ? 0.45 : base[i], malo = (x, y) => { const i = Math.floor(y / C) * GW + envolver(Math.floor(x / C), GW); return !base[i]; };
        for (const [a, b] of TRAMOS) { const puerta = (u, v) => { const p = plazaDe(u); return PLANO[u] ? [p[0] + (haciaX(LUGARES[v].x, p[0], PW) > 0 ? 1 : -1) * PLANO[u].W, p[1]] : p; }, pa = puerta(a, b), pb = puerta(b, a), i0 = libreCerca(GW, GH, coste, Math.floor(pa[0] / C), Math.floor(pa[1] / C)), i1 = libreCerca(GW, GH, coste, Math.floor(pb[0] / C), Math.floor(pb[1] / C)); if (i0 < 0 || i1 < 0) continue;
          const DE = busca(GW, GH, coste, i0, i1); if (DE[i1] < 0) continue; const cel = []; for (let i = i1; i >= 0; i = DE[i]) { cel.push(i); hechos[i] = 1; } cel.reverse();
          const c = suaviza(cel, C, PLANO[a] ? pa : null, malo, 9, NIVEL_PUEBLO >= 3, true, PLANO[b] ? pb : null);
          const recta = (p, q) => { const n = Math.round(Math.abs(q[0] - p[0]) / 2), r2 = []; for (let k = 0; k < n; k++) r2.push([p[0] + (q[0] - p[0]) * k / n, p[1]]); return r2; }, todo = [...(PLANO[a] ? recta(plazaDe(a), pa) : []), ...c.pts, ...(PLANO[b] ? recta(plazaDe(b), pb).reverse() : [])]; // con el trozo de avenida hasta la plaza
          (RED[a] ||= {})[b] = todo; (RED[b] ||= {})[a] = [...todo].reverse(); let paso2 = 0;
          c.pts.forEach(([x, y], i) => { paso2 += 2; if (paso2 < 190 || i < 40 || i > c.pts.length - 40 || nocturnidad(Math.floor(envolver(x, PW) / T)) < 0.6) return; const [qx, qy] = c.pts[i + 4], l = Math.hypot(qx - x, qy - y) || 1, s = qx > x ? -1 : 1, fx = Math.round(envolver(x + s * (qy - y) / l * -9, PW)), fy = Math.round(y - Math.abs(qx - x) / l * 8); const bb = bioEn(mapa, Math.floor(fx / T), Math.floor(fy / T)); if (bb === "agua" || bb === "hondo") return; CAMINOS.faroles.push([fx, fy]); paso2 = 0; }); }
        CAMINOS.faroles.sort((a, b) => a[1] - b[1]);
      }
      { // las sendas de cada pueblo, en casillas de 8 px alrededor de su plaza
        const C = 8, GW = MW, GH = MH, B = tapados(C, 2), hoy = Number(estado.dia) || 1, RAD = 62;
        const coste = (x, y, i) => { if (B[i]) return 0; const t2 = CAMINOS.tiles[i]; if (t2 === 2) return 0.4; const b = BIO_ID[mapa.bio[i]]; return b === "agua" || b === "hondo" || b === "roca" || b === "lava" ? 0 : t2 ? 0.7 : 0.9 + hash3(x >> 1, y >> 1, 221, semilla) * 0.5; };
        for (const L of LUGARES_T) { if (L.id === "aliens") continue; const pz = plazaDe(L.id), i0 = libreCerca(GW, GH, coste, Math.floor(pz[0] / C), Math.floor(pz[1] / C)); if (i0 < 0) continue;
          const gx = i0 % GW, gy = (i0 / GW) | 0, DE = busca(GW, GH, coste, i0, null, envolver(gx - RAD, GW), RAD * 2 + 1, Math.max(0, gy - RAD), Math.min(GH, gy + RAD + 1));
          // de un punto a la plaza (casillas), o null si no se llega
          const hasta = (x, y) => { const i = libreCerca(GW, GH, (a, b2, j) => (DE[j] >= 0 || j === i0 ? 1 : 0), Math.floor(envolver(x, PW) / C), Math.floor(y / C), 5); if (i < 0) return null; const cel = []; for (let j = i; j >= 0; j = DE[j]) cel.push(j); return cel; };
          PUEBLO[L.id] = { hasta, plaza: [(gx + 0.5) * C, (gy + 0.5) * C] };
          const usada = new Map(), suyas = obras.filter((o) => o.lugar === L.id && !/muro/.test(o.tipo) && !(PLANO[L.id] && o.tipo !== "cuartel" && (o.fila || Math.abs(o.y - LUGARES[L.id].y - PLANO[L.id].ofi) < 60))).sort((a, b) => Math.hypot(distX(a.x, L.x, PW), a.y - L.y) - Math.hypot(distX(b.x, L.x, PW), b.y - L.y));
          for (const o of suyas) { const cel = hasta(o.x, o.y + 9); if (!cel || cel.length < 2) continue; let n = cel.findIndex((j, k) => k && usada.has(j)); const tramo = n < 0 ? cel : cel.slice(0, n + 1);
            const edad = Math.max(0, hoy - (Number(o.dia) || hoy)), c = suaviza(tramo, C, [o.x - 1, o.y + 3], (x, y) => { const i = Math.floor(y / C) * GW + envolver(Math.floor(x / C), GW); return !coste(0, 0, i); }, o.auto ? 4 : 6, !o.auto && edad >= 6, false, n < 0 ? null : usada.get(cel[n])); for (let k = 0; k < tramo.length; k++) { const q = c.p[c.p.length - 1 - k], j = tramo[tramo.length - 1 - k]; if (q && !usada.has(j)) usada.set(j, q); } } }
      }
    }
    // el recorrido de un sitio a otro por los caminos: senda hasta la plaza, camino grande entre pueblos y senda hasta el destino
    const puebloDe = (x, y) => { let m = null, md = 480; for (const id in PUEBLO) { const [px, py] = PUEBLO[id].plaza, d = Math.max(Math.abs(distX(x, px, PW)), Math.abs(y - py)); if (d < md) { md = d; m = id; } } return m; };
    const aPuntos = (cel) => cel.map((i) => [(i % MW + 0.5) * T, (((i / MW) | 0) + 0.5) * T]);
    let CEM_VIA = null; // cómo se llega al cementerio, que está fuera de las sendas de los pueblos
    function recorrido(x0, y0, x1, y1) {
      if (CEM_VIA) { const C = CEM_VIA, en = (x, y) => Math.abs(distX(x, C.x, PW)) < 90 && Math.abs(y - C.y) < 90, a = en(x0, y0), b = en(x1, y1), v = C.va;
        if (a && b) return [[x1, y1]]; if (b) { const r = recorrido(x0, y0, ...v[0]); return r && [...r, ...v, [x1, y1]]; } if (a) { const r = recorrido(...v[0], x1, y1); return r && [...v.slice().reverse(), ...r]; } }
      const A = puebloDe(x0, y0), B = puebloDe(x1, y1); if (!A || !B) return null; const a = PUEBLO[A].hasta(x0, y0), b = PUEBLO[B].hasta(x1, y1); if (!a || !b) return null;
      let medio = [];
      if (A === B) { while (a.length > 1 && b.length > 1 && a.at(-1) === b.at(-1) && a.at(-2) === b.at(-2)) { a.pop(); b.pop(); } } // sin pasar por la plaza si no hace falta
      else { const de = { [A]: null }, cola = [A]; while (cola.length) { const k = cola.shift(); for (const v in RED[k] || {}) if (!(v in de)) { de[v] = k; cola.push(v); } } if (!(B in de)) return null; const ids = []; for (let k = B; k; k = de[k]) ids.unshift(k); for (let i = 1; i < ids.length; i++) medio.push(...RED[ids[i - 1]][ids[i]].filter((_, k) => k % 8 === 0)); }
      return [...aPuntos(a), ...medio, ...aPuntos(b.reverse()), [x1, y1]].map(([x, y]) => [envolver(x, PW), y]);
    }
    function recorta(pts, q) { let l = 0, i = 1; for (; i < pts.length - 1 && l < q; i++) l += Math.hypot(haciaX(pts[i][0], pts[i - 1][0], PW), pts[i][1] - pts[i - 1][1]); return pts.slice(i - 1); } // sin sus primeros q píxeles
    // un punto a s píxeles del principio de una línea, y hacia dónde mira
    function enLinea(pts, s) { for (let i = 1; i < pts.length; i++) { const dx = haciaX(pts[i][0], pts[i - 1][0], PW), dy = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dy); if (s <= l && l) return [envolver(pts[i - 1][0] + dx * s / l, PW), pts[i - 1][1] + dy * s / l, dx < 0 ? -1 : 1]; s -= l; } const u = pts.at(-1); return [envolver(u[0], PW), u[1], 1]; }
    const largoDe = (pts) => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(haciaX(pts[i][0], pts[i - 1][0], PW), pts[i][1] - pts[i - 1][1]); return l; };

    // ── el reparto del pan: hornadas a las 7, 7:30… 10 y a las 17, 17:30, 18 y 18:30. Va por el reloj (como el Explorador):
    //    a la misma hora todo el mundo ve al panadero en la misma puerta. Deja una hogaza en cada casa del barrio.
    const PANADERIA = obras.find((o) => o.tipo === "panaderia") || null, HORNADAS = [7, 7.5, 8, 8.5, 9, 9.5, 10, 17, 17.5, 18, 18.5], VEL_PAN = 15, PARADA = 7;
    let RONDA = null;
    function rondaPan() { // puertas en orden alrededor de la plaza, con el camino de una a otra
      if (RONDA || !PANADERIA) return RONDA; const P0 = LUGARES.palacio, casas = obras.filter((o) => o.auto && o.dueno && o.lugar === "palacio").sort((a, b) => a.y - b.y || (Math.round((a.y - P0.y) / FILA) % 2 ? a.x - b.x : b.x - a.x)).slice(0, 60);
      const sale = [PANADERIA.x + 14, PANADERIA.y + 12]; let de = sale, t2 = 0; RONDA = { paradas: [], sale };
      for (const o of [...casas, null]) { const a = o ? [o.x + 1, o.y + 9] : sale, pts = [de, ...(recorrido(...de, ...a) || [a])], l = largoDe(pts); RONDA.paradas.push({ o, pts, t0: t2, t1: t2 + l / VEL_PAN, dueno: o && gente.find((g) => g.apuntado && g.nombre === o.dueno) }); t2 += l / VEL_PAN + (o ? PARADA : 0); de = a; }
      RONDA.dura = t2; return RONDA; }
    const panLista = () => PANADERIA && hora == null && !(enObras.includes(PANADERIA) && progresoObra() < 1) && !(faseAtaque() && faseAtaque().fase !== "aviso");
    function hornada() { // [segundos desde que salió la última hornada, su hora] o null
      const d0 = new Date(), h = horaDe(d0), s = HORNADAS.filter((x) => x <= h).at(-1); return s == null ? null : [(h - s) * 3600, s]; }
    function panEnPuertas() { // las casas con la hogaza en la puerta: la recogen entre 3 y 12 minutos después
      if (!panLista()) return []; const H = hornada(), R = rondaPan(); if (!H || !R) return [];
      return R.paradas.filter((p) => p.o && H[0] > p.t1 + 3 && H[0] < p.t1 + 180 + hash3(p.o.x | 0, p.o.y | 0, 230 + H[1] * 2, semilla) * 540).map((p) => p.o); }

    const r = rng(semilla + 11), gente = [];
    const ponerEn = (lugar, radio, rr) => {
      const L = LUGARES[lugar];
      for (let k = 0; k < 80; k++) { const a = rr() * Math.PI * 2, d = rr() * radio, x = envolver(L.x + Math.cos(a) * d, PW), y = L.y + Math.sin(a) * d * 0.7; if (andable(x, y)) return [x, y]; }
      return [L.x, L.y + 30];
    };
    const P = LUGARES.palacio;
    // mientras ningún vecino sea panadero, reparte uno del palacio
    if (PANADERIA && !(estado.habitantes || []).some((h) => h && h.nombre && (h.oficio === "panadero" || h.trabajo?.oficio === "panadero"))) gente.push({ id: "panadero", nombre: "Panadero de palacio", rol: "Amasa y reparte el pan", pal: { h: "#6a3a20", p: "#e0b48c", c: "#f2ead8", a: "#c9662f" }, gorro: "cocinero", x: PANADERIA.x + 16, y: PANADERIA.y + 9, casa: [PANADERIA.x + 16, PANADERIA.y + 9], radio: 14, lugar: "palacio", lento: 0.7, especial: true, leal: true, frases: ["¡Pan calentito!", "Hoy he hecho de semillas", "Me faltan manos… ¿quién quiere ser panadero?", "La primera hornada, a las siete"] });
    gente.push({ id: "emperador", nombre: "El Señor Emperador", rol: "Líder del planeta", sprite: EMPERADOR, pal: PAL_EMPERADOR, escala: 1.3, diseno: estado.emperador || null, x: P.x, y: P.y + 16, casa: [P.x, P.y + 16], radio: 5, lugar: "palacio", lento: 0.45, especial: true, frases: ["Bienvenidos a mi planeta", "Este mundo será vuestro", "Hoy votáis vosotros", "Necesito más súbditos…"] });
    if (estado.forastero) { const [fx, fy] = ponerEn("ruinas", 30, r); gente.push({ id: "forastero", nombre: "El Forastero", rol: "Nadie sabe quién es", pal: { h: "#1a1a22", p: "#c8b8ff", c: "#2a2238", a: "#5fe8ff" }, gorro: "capucha", capa: "#1a1424", x: fx, y: fy, casa: [fx, fy], radio: 30, lugar: "ruinas", lento: 0.6, especial: true, frases: ["…", "Aún no es el momento", "Vengo de muy lejos", "Os estoy observando", "¿Quién crees que soy?"] }); }
    for (let l of LEALES) { const lado = { guardia: 25, consejero: -25 }[l.id], P0 = LUGARES.palacio, [x, y] = lado ? [envolver(P0.x + lado, PW), P0.y + (lado > 0 ? 23 : 14)] : ponerEn(l.lugar, Math.min(l.radio, 30), r); if (lado) l = { ...l, radio: 1 }; // uno a cada lado del Emperador, que ahora es muy ancho
      gente.push({ ...l, x, y, casa: [x, y], especial: true, leal: true }); }
    { const nA = Math.min(9, 3 + ALIEN_FASE), NOMBRES_A = ["Zhar", "Glorp", "Xul", "Vhex", "Ñorg", "Krrak", "Oo", "Skarn", "El Callado"], RAZA_A = ["zancudo", "rastrero", "zancudo", "cazador", "rastrero", "mente", "rastrero", "zancudo", "zancudo"]; // los aliens: cada día llega alguno más
      for (let k = 0; k < nA; k++) { const [x, y] = ponerEn("aliens", 60, r); gente.push({ id: `alien${k}`, nombre: NOMBRES_A[k], rol: ["Constructor alien", "Ingeniero alien", "Piloto alien"][k % 3], alien: true,
        pal: { h: "#6ad86a", p: "#7ae87a", c: ["#5a3a8a", "#2a4f8e", "#8a2c5a"][k % 3], a: "#5fe8ff", d: "#3a2a5a" }, gorro: "antenas", raza: RAZA_A[k], x, y, casa: [x, y], radio: 70, lugar: "aliens", especial: true,
        frases: ["Krrr… glorp", "Huelo humanos", "Todo según el plan", "Ella tiene hambre", "Pronto…", "Más cristal. Más.", "Te estoy viendo 👀", "¿Eso de la corona se come?"] }); } }
    // un habitante por seguidor: primero los apuntados con su nombre, el resto con nombre inventado
    const nombrados = (estado.habitantes || []).filter((h) => h && h.nombre);
    const total = Math.max(nombrados.length, Number(estado.seguidores) || 0);
    const conColonia = new Set((estado.obras || []).filter((o) => /^colonia/.test(o.tipo)).map((o) => o.lugar));
    const pueblos = LUGARES_T.filter((L) => L.peso || conColonia.has(L.id)).map((L) => ({ ...L, peso: L.peso || 1.2 })), suma = pueblos.reduce((a, L) => a + L.peso, 0);
    for (let i = 0; i < total; i++) {
      const rr = rng(semilla * 31 + i * 7919);
      let q = rr() * suma, L = pueblos[0]; for (const c of pueblos) { if ((q -= c.peso) <= 0) { L = c; break; } }
      const [x, y] = ponerEn(L.id, L.r * T * 0.9, rr);
      const pal = { h: PELOS[(rr() * PELOS.length) | 0], p: PIELES[(rr() * PIELES.length) | 0], c: ROPAS[(rr() * ROPAS.length) | 0], a: ROPAS[(rr() * ROPAS.length) | 0] };
      const h = nombrados[i], OF = h && OFICIOS[h.oficio];
      let casa = [x, y], radio = L.r * T, lugar = L.id, tareasCasa = null;
      const suya = h && BARRIO.get(h.nombre);
      if (suya) { // vive en el barrio del palacio, junto a la casa que se está haciendo
        lugar = "palacio"; radio = 26; casa = [suya.x + (rr() < 0.5 ? -13 : 13), suya.y + 13];
        tareasCasa = suya.tipo === "cabana" ? [["prepara ladrillos", "🧱"], ["mezcla argamasa", "🪣"], ["arregla el tejado", "🔨"], ["barre la entrada", "🧹"], ["descansa en su cabaña", "🏡"], ["corta leña", "🪓"]]
          : [["construye su casa", "🔨"], ["mezcla argamasa", "🪣"], ["tala un árbol", "🪓"], ["carga troncos", "🪵"], ["mide el terreno", "📏"], ["clava tablones", "🔨"]];
      }
      if (suya && suya.lugar !== "palacio" && !(OF && OF.lugar !== "palacio")) { lugar = suya.lugar; radio = 60; casa = [suya.x + (rr() < 0.5 ? -13 : 13), suya.y + 13]; } // vive donde pidió
      else if (OF && suya && OF.lugar !== "palacio") { lugar = suya.lugar; radio = Math.max(OF.radio || 0, 70); casa = [suya.x + (rr() < 0.5 ? -13 : 13), suya.y + 13]; } // su casa, junto a su trabajo
      else if (OF && suya) casa = [suya.x + 13, suya.y + 13]; // trabaja en palacio, pero duerme en su casa del barrio (no en la puerta del palacio)
      else if (OF) { // vive donde trabaja: junto a su obra si ya existe (la granja, el mercado…), si no en su lugar
        const o = OF.obra && obras.find((b) => b.tipo === OF.obra), base = o ? { x: o.x, y: o.y + 18 } : LUGARES[OF.lugar];
        lugar = o ? o.lugar : OF.lugar; radio = OF.radio || (o ? 40 : 90);
        for (let k = 0; k < 60; k++) { const a = rr() * Math.PI * 2, d = rr() * Math.min(radio, 60), cx = envolver(base.x + Math.cos(a) * d, PW), cy = base.y + Math.sin(a) * d * 0.7; if (andable(cx, cy)) { casa = [cx, cy]; break; } }
      }
      gente.push({ id: `h${i}`, nombre: h ? h.nombre : nombreInventado(rr), apuntado: Boolean(h), usuario: h ? String(h.usuario || "").replace(/^@/, "").toLowerCase() : null, red: h?.red || (h ? "instagram" : null), youtube: h?.youtube || null, rango: h?.rango || 0, rol: OF ? h.rol || h.oficio : "Habitante", oficio: OF ? h.oficio : null, tareas: OF?.tareas || tareasCasa, gorro: OF?.gorro, ...(OF?.frases ? { frases: OF.frases } : {}), pal, x: casa[0], y: casa[1], casa, cama: suya ? [suya.x - 1, suya.y + 1] : null, dentro: suya?.tipo === "cabana", radio, lugar, desde: h?.dia, sombrero2: !OF?.gorro && (h?.rango || 0) < 3 && rr() < 0.2 });
    }
    // lo que rompen los bichos: las 2 construcciones más cercanas a la plaza atacada; y quién cae herido y quién cura
    let caidas = null; // en la invasión: 5 como mucho (el creador, 22-12: «que no sea para tanto, pero que pinte que sí»); los avances en vídeo enseñan 14
    const rotasDe = (lugar) => { const V = invasion();
      if (V && (V.fase === "batalla" || V.fase === "reparar")) { const n = Math.ceil((1 - V.fuerza) * (V.avance ? 14 : 5)); const op = V.avance ? "" : opcionInv("proteger"); if (caidas?.n !== n || caidas.op !== op) { const P0 = LUGARES.palacio; caidas = { n, op, l: obras.filter((o) => !/muro|cimientos/.test(o.tipo) && Math.hypot(distX(o.x, P0.x, PW), o.y - P0.y) < 330 && !(op === "casas" && distX(o.x, P0.x, PW) < 176 && o.y - P0.y > 76 && o.y - P0.y < 180)).map((o, i) => [hash3(i, 31, 12, semilla), o]).sort((a, b) => a[0] - b[0]).slice(0, n).map((q) => q[1]) }; } return caidas.l; }
      const L = LUGARES[lugar]; return obras.filter((o) => o.auto).sort((a, b) => Math.hypot(distX(a.x, L.x, PW), a.y - L.y) - Math.hypot(distX(b.x, L.x, PW), b.y - L.y)).slice(0, 2); };
    // ── 💀 los caídos y el nigromante (idea del creador, 22-12-2026) ──
    // En un ataque puede caer alguien: en 1 de cada 3 de los de bichos cae uno; en la invasión, 3 (1 si se gana). Queda su lápida, el
    // nigromante lo revive en los 12 minutos siguientes y vuelve CON OTRO ASPECTO, para siempre (el turno lo guarda en h.renacido).
    // La misma cuenta está en turno/herramientas/planeta.mjs (caidosDe): si cambias una, cambia la otra (lo comprueba panel/pruebas.mjs).
    const caidosDe = (k, inv, gana) => PlanetaCaidos((estado.habitantes || []), Number(estado.dia) || 1, k, semilla, inv, gana);
    function renace(p, R) { p.renacido = { ...R, tipo: R.tipo ?? 0 }; const V = RENACIDOS[p.renacido.tipo]; p.pal = { ...(p.palViva || p.pal), h: V.h, p: V.p, c: V.c, a: V.a }; p._spr = null; }
    // Tras el ataque, los vecinos lo llevan en camilla al cementerio de las afueras (no existe hasta que cae el primero) y ahí
    // descansa hasta que el nigromante acaba el ritual: 2 horas después (los de la invasión, al mediodía siguiente).
    const CEM = (() => { const P0 = LUGARES.palacio; 
      // 🪦 24-12-2026: el campo de superhombres y la cueva llegaron después y le cayeron encima. Ahora no pisa ninguna obra ni la muralla, y deja sitio al ensanche del plano 2.
      const pisa = (x, y) => { const cerca = (X, Y, mx, m0, m1) => Math.abs(distX(x, X, PW)) < 60 + mx && y + 50 > Y - m0 && y - 48 < Y + m1;
        if (Math.abs(distX(x, P0.x, PW)) < 850 && y > P0.y + 20 && y < P0.y + 760) return true; // la ciudad, la de hoy y la que viene
        if (obras.some((o) => o.tipo === "campo_super" ? cerca(o.x, o.y, CAMPO_S.A + 30, CAMPO_S.B * 2 + 60, 24) : o.tipo === "doma" ? cerca(o.x, o.y, CAMPO_D.A + 24, 130, 30) : o.tipo === "cuartel" ? cerca(o.x, o.y, CUARTEL.A + 40, 2 * CUARTEL.B + 60, 30) : o.tipo === "cueva" ? cerca(o.x, o.y, 84, 90, 40) : cerca(o.x, o.y, 34, 60, 14))) return true;
        return ANILLO.some((q) => q && cerca(q.x, q.y, 24, 50, 16)); };
      for (const [id, s0] of ["noche", "dia"].flatMap((id) => Array.from({ length: 70 }, (_, k) => [id, 430 + k * 15]))) { const via = RED.palacio?.[id]; if (!via) continue; const [vx, vy] = enLinea(via, s0);
        for (const dy of [-64, 64, -84, 84]) { const x = vx, y = vy + dy; let ok = !pisa(x, y); for (let a = -60; a <= 60 && ok; a += 12) for (let b = -44; b <= 44 && ok; b += 11) if (!andable(envolver(x + a, PW), y + b) || CAMINOS.tiles[Math.floor((y + b) / T) * MW + envolver(Math.floor((x + a) / T), MW)]) ok = false; if (!ok) continue;
          let s1 = Math.min(s0, 420), cerca = enLinea(via, s1); while (s1 > 60 && !recorrido(P0.x + 20, P0.y + 80, cerca[0], cerca[1])) cerca = enLinea(via, s1 -= 30); // hasta donde llega la red de calles…
          const va = []; for (let q = s1; q < s0; q += 12) va.push(enLinea(via, q).slice(0, 2)); va.push([vx, vy], [x, y + (dy < 0 ? 40 : -40)]); return (CEM_VIA = { x, y, va }), { x, y, ok, via: [vx, vy], abajo: dy < 0 }; } } // …y de ahí, por el camino grande hasta la verja
      return { x: envolver(P0.x + 420, PW), y: P0.y - 40, via: [envolver(P0.x + 420, PW), P0.y + 64], abajo: true }; })();
    const hayCementerio = () => (estado.habitantes || []).some((h) => h && h.renacido) || ["cortejo", "ritual", "vueltos"].includes(caidos()?.fase);
    const enCementerio = (x, y) => Math.abs(distX(x, CEM.x, PW)) < 62 && y > CEM.y - 44 && y < CEM.y + 52 && hayCementerio();
    let cacheCaidos = { t: -1, v: null }, cortejo = null;
    function caidos() { // → null | { lista, fase: "lucha" | "cae" | "cortejo" | "ritual" | "vueltos", min (desde el final del ataque), total, L, k }
      if (hora != null || !NIGRO) return null; const ms = Date.now(); if (cacheCaidos.r === reloj && ms - cacheCaidos.t < 250 && ms >= cacheCaidos.t) return cacheCaidos.v; let v = null; const V = invasion(), I = estado.invasion, tras = I ? (ms - Date.parse(I.batalla)) / 60e3 : -1;
      if (tras >= 0 && tras < 26 * 60) v = { L: LUGARES.palacio, k: 31, inv: true, min: tras - 24, total: 816, cae: tras > 14.5 };
      else { const A = faseAtaque(); if (A && !A.invasion) v = { L: A.L, k: A.k, total: 120, min: A.fase === "reparar" ? Math.max(0, (horaDe() - A.h0 - 0.67) * 60) : -1, cae: A.fase === "reparar" || (A.fase === "ataque" && A.u > 0.5) };
        else if (V?.fase !== "vispera" && (estado.habitantes || []).length >= UMBRAL_ATAQUE && new Date().getDay() !== 0) { const k = claveDia(new Date()) % 1000003; if (horaDe() > 10 + Math.floor(hash3(k, 1, 7, semilla) * 32) / 4 + 3.6) v = { k, min: 999, total: 120, cae: true }; } } // ya pasó el de hoy
      if (v) { v.lista = caidosDe(v.k, v.inv, v.inv && (I.vecinos ?? (estado.habitantes || []).filter((h) => h && h.nombre).length) >= I.meta); if (!v.lista.length || estado.caidos_k === v.k) v = null; /* el turno ya los ha apuntado */ }
      if (v) { v.fase = v.min >= v.total ? "vueltos" : !v.cae ? "lucha" : v.min < 0 ? "cae" : "ritual"; if (v.fase === "ritual") { const c = elCortejo(v); if (v.min < c.llega) v.fase = "cortejo"; v.u = Math.max(0, (v.min - c.llega) / (v.total - c.llega)); } }
      cacheCaidos = { t: ms, r: reloj, v }; return v;
    }
    const caeEn = (C, i) => { const L = C.L; for (let q = 0; q < 16; q++) { const x = envolver(L.x + 26 + i * 22 + (q % 4) * 6, PW), y = L.y + 52 + (q >> 2) * 7; if (andable(x, y)) return [x, y]; } return [L.x, L.y + 50]; };
    const tumbaDe = (C, i) => [envolver(CEM.x + (i - (C.lista.length - 1) / 2) * 27, PW), CEM.y - 2];
    function elCortejo(C) { // el camino, cuándo llega y quién lleva la camilla (los 2 vecinos más cercanos por caído, y hasta 6 detrás con velas)
      if (cortejo?.k === C.k) return cortejo; const [x0, y0] = caeEn(C, 0), sy = CEM.abajo ? 1 : -1, r1 = recorrido(x0, y0, CEM.x, CEM.y + 20) || [[x0, y0], CEM.via, [CEM.x, CEM.y + sy * 48], [CEM.x, CEM.y + 20]], pts = [[x0, y0], ...r1], largo = largoDe(pts);
      const libres = gente.filter((p) => /^h\d+$/.test(p.id) && p !== NIGRO && p !== REPARTE && p !== PRESI && !C.lista.some((c) => c.nombre === p.nombre)).sort((a, b) => Math.hypot(distX(a.x, x0, PW), a.y - y0) - Math.hypot(distX(b.x, x0, PW), b.y - y0)), n = C.lista.length;
      return (cortejo = { k: C.k, pts, largo, sale: 1.5, llega: 1.5 + (largo + n * 34 + 26) / (8.5 * 60), van: libres.slice(0, n * 2 + 6) });
    }
    const enCortejo = (C, atras) => { const c = elCortejo(C), s2 = Math.max(0, Math.min(c.largo, (C.min - c.sale) * 60 * 8.5 - atras)); return [...enLinea(c.pts, s2), s2 > 0 && s2 < c.largo]; };
    function ponte(p, x, y, tarea, icono, clave) { // va andando hasta (x, y) y allí hace lo suyo; true = ya está allí
      if (Math.hypot(distX(p.x, x, PW), p.y - y) <= 5) { p.clave = clave; p.ruta = null; p.va = null; p.estado = "tarea"; p.tarea = tarea; p.icono = icono; p.espera = 2; return true; }
      if (p.estado !== "anda" || p.clave !== clave) { const r2 = recorrido(p.x, p.y, x, y); p.ruta = r2 || [[x, y]]; [p.tx, p.ty] = p.ruta.shift(); p.estado = "anda"; p.va = null; p.job = null; p.clave = clave; p.tarea = tarea; p.icono = icono; } return false;
    }
    let DTP = 0.03; const sigue = (p, x, y) => { const dx = haciaX(x, p.x, PW), dy = y - p.y, d = Math.hypot(dx, dy), m = 22 * DTP; if (d <= m || d > 70) { p.x = x; p.y = y; } else { p.x = envolver(p.x + dx / d * m, PW); p.y += dy / d * m; } }; // se incorpora al paso del cortejo sin saltos
    function muertos(p, C) { // lo que hacen los caídos, quienes los llevan y el nigromante; true = ya está movido
      const i = p.apuntado ? C.lista.findIndex((c) => c.nombre === p.nombre) : -1;
      if (i >= 0 && C.fase === "lucha" && faseAtaque()?.fase === "ataque") { const [x, y] = caeEn(C, i); return ponte(p, x, y, "pelea en primera fila", "⚔️", "pelea"); }
      if (i >= 0 && C.fase !== "lucha") {
        if (C.fase === "vueltos") { if (p.renacido?.k !== C.k) { renace(p, { n: (p.renacido?.n || 0) + 1, tipo: C.lista[i].tipo, k: C.k, dia: Number(estado.dia) || 1 }); if (p.caido) { p.dice = ["¿Qué… qué ha pasado?", "¡Estoy vivo! ¿Estas son mis manos?", "He visto una luz muy verde", "Tengo hambre. ¿Es normal?"][i % 4]; p.hasta = reloj + 8; p.espera = 8; p.tarea = "ha vuelto de entre los muertos"; p.icono = "✨"; p.estado = "tarea"; } p.caido = null; } return false; }
        p.estado = "tarea"; p.espera = 5; p.ruta = null; p.va = null; p.job = null; p.carga = null; p.dice = null; p.icono = "🪦"; p.caido = p.caido || {}; p.caido.fase = C.fase; p.caido.u = C.u || 0; p.tarea = "ha caído";
        if (C.fase === "ritual") [p.x, p.y] = tumbaDe(C, i); else if (C.fase === "cortejo") { const c = elCortejo(C), av = (C.min - c.sale) * 60 * 8.5 - 26 - i * 34, [x, y, d] = enCortejo(C, 26 + i * 34), k = av < 0 ? 0 : Math.min(1, av / 40), f = Math.max(0, Math.min(1, (av - c.largo) / 26)), [cx, cy] = caeEn(C, i), [tx, ty] = tumbaDe(C, i); p.x = envolver(cx + haciaX(x, cx, PW) * k, PW); p.y = cy + (y - cy) * k; p.x = envolver(p.x + haciaX(tx, p.x, PW) * f, PW); p.y += (ty - p.y) * f; p.dir = d; } else if (!p.caido.en) { const [x, y] = caeEn(C, i); if (Math.hypot(distX(p.x, x, PW), p.y - y) > 8) { p.x = x; p.y = y; } p.caido.en = true; }
        return true;
      }
      if (p === NIGRO) {
        if (C.fase === "vueltos") { if (p.clave) { p.clave = null; p.estado = "tarea"; p.tarea = "recoge sus velas"; p.icono = "🕯️"; p.espera = 6; } return false; }
        if (C.fase === "cortejo") { const [x, y, d, anda] = enCortejo(C, 0); if (Math.hypot(distX(p.x, x, PW), p.y - y) < 40 && C.min > elCortejo(C).sale || C.min > elCortejo(C).sale + 0.7) { sigue(p, x, y); p.dir = d; p.estado = anda ? "anda" : "tarea"; p.fase += 0; p.clave = "guia"; p.tarea = "guía el cortejo al cementerio"; p.icono = "💀"; p.espera = 2; p.ruta = null; return true; } }
        const n = C.lista.length, q = Math.floor((C.min * 0.5) % n), [x, y] = C.fase === "ritual" ? [tumbaDe(C, q)[0] - 15, tumbaDe(C, q)[1] + 4] : C.fase === "cortejo" ? enCortejo(C, 0) : [envolver(C.L.x - 56, PW), C.L.y + 52], ya = ponte(p, envolver(x, PW), y, C.fase === "ritual" ? `hace el ritual para revivir a ${C.lista[q].nombre}` : "espera entre las sombras", C.fase === "ritual" ? "🔮" : "💀", C.fase + q);
        if (ya) { p.dir = 1; if (C.fase === "ritual" && !(p.dice && reloj < p.hasta) && p.r() < 0.0012) { p.dice = ["Vuelve…", "Aún no es tu hora", "Las sombras te devuelven", "Paciencia. La muerte no tiene prisa"][(p.r() * 4) | 0]; p.hasta = reloj + 3.5; } } return ya;
      }
      const c = C.fase !== "vueltos" && (C.fase !== "ritual" || C.min < elCortejo(C).llega + 4) ? elCortejo(C) : null, w = c ? c.van.indexOf(p) : -1;
      if (w < 0) { if (p.vela) { p.vela = false; p.clave = null; p.estado = "tarea"; p.espera = 1; } return false; }
      const n = C.lista.length, lleva = w < n * 2, tarea = lleva ? `lleva a ${C.lista[w >> 1].nombre} al cementerio` : `despide a ${C.lista.length > 1 ? "los caídos" : C.lista[0].nombre}`, icono = lleva ? "⚰️" : "🕯️"; p.vela = true;
      if (C.fase === "lucha" || C.fase === "cae") { { let px = envolver(C.L.x - 34 + (w % 6) * 13, PW), py = C.L.y + 62 + (w % 2) * 6; for (let k = 0; k < 40 && !andable(px, py); k++) { const a = k * 2.4, d = 6 + k * 1.6; px = envolver(C.L.x - 34 + (w % 6) * 13 + Math.cos(a) * d, PW); py = C.L.y + 62 + Math.sin(a) * d * 0.7; } ponte(p, px, py, "defiende la plaza", "⚔️", "acude"); } return p.estado !== "anda"; } // acuden desde la alarma: así ya están allí cuando hay que llevarlo
      if (C.fase === "ritual") { const m = w - n * 2, fila = lleva ? 0 : 1, k = lleva ? w : m; ponte(p, envolver(CEM.x - 30 + (k % 6) * 12, PW), CEM.y + 14 + fila * 9, "despide a los caídos", "🕯️", "adios"); return p.estado !== "anda"; }
      const [x, y, d, anda] = enCortejo(C, lleva ? 26 + (w >> 1) * 34 + (w % 2 ? 11 : -11) : 26 + n * 34 + ((w - n * 2) >> 1) * 11);
      if (!anda && C.min < c.sale + 0.4) { ponte(p, x, y + (lleva ? 0 : (w % 2 ? 5 : -5)), tarea, icono, "sale"); return p.estado !== "anda"; }
      sigue(p, x, y + (lleva ? 0 : (w % 2 ? 4 : -4))); p.dir = d; p.estado = anda ? "anda" : "tarea"; p.tarea = tarea; p.icono = icono; p.espera = 2; p.ruta = null; p.va = null; p.job = null; p.clave = "cortejo"; return true;
    }
    // ── ⚔️ el cuartel: los guerreros imperiales entrenan juntos y el comandante manda (idea del creador, 22-12-2026) ──
    // Forman en filas en su campo, cerca del palacio, de 9 a 13:30, de 16:30 a 20 y de 21 a 23 (con antorchas). Todos a la vez, por el
    // reloj: lanza, combate por parejas, marcha y saludo. Si hay ataque o llueve, cada uno a lo suyo. Más guerreros, más filas.
    const TROPA = gente.filter((p) => p.apuntado && p.oficio === "imperial"), JEFE = TROPA.find((p) => /comandante|general|capit[aá]n/i.test(p.rol || "")) || null, SOLDADOS = TROPA.filter((p) => p !== JEFE);
    TROPA.forEach((p) => { p.armadura = p === JEFE ? "comandante" : "guerrero"; p.gorro = null; p.sombrero2 = false; p.capa = p === JEFE ? "#2f6fe0" : "#b01f35"; p._spr = null; if (p === JEFE) { p.escala = 1.12; p.frases = ["¡Firmes!", "¡Más alto esa lanza!", "¡El Emperador os mira!", "¡Otra vez, desde el principio!"]; } else p.frases = ["¡A sus órdenes!", "Hoy no se me cae la lanza", "¡Por el Emperador!", "Este yelmo da calor", "¿Has visto mi escudo?"]; });
    // los guardias también entrenan (idea del creador, 23-12-2026), por turnos: la mitad por la mañana y la otra mitad por la tarde; así siempre queda alguien de ronda
    const RECLUTAS = gente.filter((p) => p.apuntado && p.oficio === "guardia"); RECLUTAS.forEach((p, i) => { p.recluta = i % 2 ? "tarde" : "manana"; if (/^guardia$/i.test(p.rol || "")) { p.gorro = null; p.sombrero2 = false; p.casco = p.lanza = true; p._spr = null; }
      else { p.disfraz = /[aá]ngel/i.test(p.rol) ? "angel" : /androide|robot/i.test(p.rol) ? "androide" : /polic[ií]a/i.test(p.rol) ? "policia" : null; p.gorro = null; p._spr = null; } }); // quien pide algo concreto lo es de verdad, no un guardia con casco de obra
    // 🏛️ Funcionarios del Imperio: cada uno con su rama. Los de poderes (rama «super») no forman en el cuartel: entrenan en su campo (más abajo)
    for (const p of gente) if (p.apuntado) p.rama = ramaImperial(p); for (const L of [SOLDADOS, RECLUTAS]) for (let i = L.length - 1; i >= 0; i--) if (L[i].rama === "super") { L[i].armadura = null; L[i].recluta = null; L[i]._spr = null; L.splice(i, 1); } RECLUTAS.forEach((p, i) => { p.recluta = i % 2 ? "tarde" : "manana"; });
    const FORMAN = SOLDADOS.length + Math.ceil(RECLUTAS.length / 2), puestoDe = (p) => (p.recluta ? SOLDADOS.length + (RECLUTAS.indexOf(p) >> 1) : SOLDADOS.indexOf(p));
    // trajes propios según el papel (y no según el oficio que lo sostiene por dentro)
    const TRAIDOR = (() => { const T = estado.traidor; if (!T || (Date.now() < Date.parse(T.desde))) return null; return gente.find((p) => p.apuntado && p.usuario === T.usuario) || null; })();
    for (const p of gente) { if (!p.apuntado) continue; const R0 = String(p.rol || ""), k = p === TRAIDOR ? "traidor" : /espartan/i.test(R0) ? "espartano" : /catástrofe|catastrofe/i.test(R0) ? "villano" : /santa claus|pap[aá] noel/i.test(R0) ? "santa" : /aprendiz de nigro/i.test(R0) ? "aprendiz" : /mensajero de la muerte/i.test(R0) ? "segador" : /pistoler|vaquer/i.test(R0) ? "vaquero" : /ballest/i.test(R0) ? "ballesta" : /arquer/i.test(R0) ? "arquero" : /lancer/i.test(R0) ? "lancero" : p.oficio === "heredero" ? "heredero" : null; if (!k) continue;
      p.skin = k; p._spr = null; if (k === "heredero") p.escala = 0.9; if (!["ballesta", "arquero", "villano", "lancero"].includes(k)) { p.gorro = null; p.sombrero2 = false; } if (k === "santa") p.escala = 1.2; if (k === "villano") p.escala = 1.35; if (k === "traidor") p.escala = 1.3;
      const F = { espartano: ["¡Au! ¡Au! ¡Au!", "¿Cuál es vuestro oficio?", "Hoy cenamos… en la taberna", "El frío es para los demás", "¿Y los otros doscientos noventa y nueve?"], villano: ["¡Mi plan es perfecto! Casi", "Esto no es una máscara, es estilo", "¿Quién ha tocado mis planos?", "Hoy ayudo. Mañana, ya veremos", "Muajajaja… perdón, la costumbre"], santa: ["¡Jo, jo, jo!", "¿Os habéis portado bien?", "Me quedan cien casas. Ánimo", "El Emperador ha pedido otra corona", "¿Dónde aparco el trineo?"], aprendiz: ["Sí, maestro", "¿Así, maestro?", "He revivido una lechuga", "¿Cuándo me toca un esqueleto?", "Apunto todo, maestro"], segador: ["Traigo un mensaje. Es corto", "La guadaña es para el trigo. Casi siempre", "Solo pasaba por aquí", "¿Tenéis hora? Yo sí la vuestra"], vaquero: ["Este pueblo es demasiado pequeño… de momento", "Las manos donde yo las vea", "¿Quién ha dicho duelo?"], ballesta: ["Donde pongo el ojo…", "Recargar es un arte", "¡A sus órdenes!"], arquero: ["¡Tensad!", "¡Más arriba ese codo!", "¿Quién se apunta a mi escuela de tiro?"], lancero: ["¡Lanza en alto!", "Cuidado al pasar por las puertas", "Con esto llego a la estantería de arriba", "Que se acerque el primero"], traidor: ["Todo va según el plan", "Me ofrecieron casa. Yo quiero el palacio", "Contaré cada puerta y cada guardia", "El treinta y uno. No faltéis", "¿Las antenas? Eran de verdad"] }[k]; if (F) p.frases = F; }
    for (const p of gente) if (p.apuntado && /\b(alien|alienígena|extraterrestre|marciano)/i.test(p.rol || "") && p !== TRAIDOR) { p.gorro = "antenas"; p.sombrero2 = false; p._spr = null; p.frases = ["Saludos, terrícolas… digo, vecinos", "Yo no conozco a los de la base. Para nada", "En mi planeta esto es el postre", "¿Qué es un «lunes»?", "Vengo en son de paz. Casi siempre"]; } // quien pide ser un alien, lo es
    TROPA.forEach((p) => { if (/duende|goblin|trasgo/i.test(p.rol || "")) { p.duende = /mutante/i.test(p.rol) ? "mutante" : "duende"; p.capa = null; p.escala = 1.28; p.frases = ["Grrr… ¡digo, buenos días!", "Este ojo ve por la noche. Este, por el día. Este, lo que cenaste", "¡Protejo el imperio! Y también muerdo", "No me cabe el yelmo por las orejas", "¿Eso era un alien o un aperitivo?"]; } });
    const CUA = obras.find((o) => o.tipo === "cuartel"), CAMPO = TROPA.length && CUA ? { x: CUA.x, y: CUA.y + CUARTEL.cy, an: CUARTEL.A, al: CUARTEL.B, filas: Math.min(5, Math.max(3, Math.ceil(FORMAN / 5))) } : null;
    const instruccion = () => { const h = horaAhora(); return Boolean(CAMPO) && !LLEGADA && ((h >= 9 && h < 13.5) || (h >= 16.5 && h < 20) || (h >= 21 && h < 23)) && !faseAtaque() && !(clima().tipo === "lluvia" && !clima().pedido); };
    const EJERCICIO = () => { const t = reloj % 40; return t < 12 ? ["lanza", t] : t < 24 ? ["combate", t - 12] : t < 36 ? ["marcha", t - 24] : ["saludo", t - 36]; };
    const ORDENES = { lanza: ["¡Lanzas… arriba!", "¡Uno! ¡Dos!"], combate: ["¡Por parejas!", "¡Esa guardia, más alta!"], marcha: ["¡En marcha!", "¡Paso firme!"], saludo: ["¡Por el Emperador!", "¡Por el Emperador!"] };
    function instruye(p) {
      if (!instruccion() || (p.recluta && (horaAhora() >= 20.5 || p.recluta !== (horaAhora() < 15 ? "manana" : "tarde")))) { if (p.instru) { p.instru = false; p.estado = "tarea"; p.espera = 1; p.tarea = "pule su armadura"; p.icono = "✨"; } return false; }
      const jefe = p === JEFE, k = puestoDe(p), n = CAMPO.filas, col = Math.floor(k / n), fila = k % n, enFila = Math.min(n, FORMAN - col * n), sep = Math.min(17, 126 / Math.max(1, Math.ceil(FORMAN / n) - 1));
      const x = envolver(CAMPO.x + (jefe ? -70 : -42 + col * sep), PW), y = CAMPO.y + 5 + (jefe ? 0 : (fila - (enFila - 1) / 2) * 16);
      if (!p.instru) { // por los caminos hasta su puesto; luego ya no se mueve de la formación
        if (Math.hypot(distX(p.x, x, PW), p.y - y) > 3 && reloj > 0.5) { if (p.estado !== "anda" || p.va !== "instruccion") { p.job = null; p.carga = null; p.ruta = recorrido(p.x, p.y, x, y) || [[x, y]]; [p.tx, p.ty] = p.ruta.shift(); p.estado = "anda"; p.va = "instruccion"; p.tarea = jefe ? "va a pasar revista" : "corre a formar"; p.icono = "⚔️"; } return false; }
        p.instru = true; p.ruta = null; p.va = null; if (reloj <= 0.5) { p.x = x; p.y = y; } }
      const [E, t] = EJERCICIO(), golpe = Math.max(0, Math.sin(t * 3.1)) ** 3; let dx = 0, dy = 0; p.estado = "tarea"; p.dir = jefe ? 1 : -1; p.charla = Math.max(p.charla, 6);
      if (jefe) { p.tarea = { lanza: "marca el ritmo de las lanzas", combate: "corrige a los guerreros", marcha: "dirige la marcha", saludo: "saluda al Emperador" }[E]; p.icono = "📣"; if (E === "combate") { const q = Math.sin(t / 12 * Math.PI * 2); dy = q * 22; p.estado = "anda"; } else if (E === "marcha") { dx = Math.sin(t / 12 * Math.PI * 2) * 12; p.estado = "anda"; p.dir = Math.cos(t / 12 * Math.PI * 2) > 0 ? 1 : -1; }
        if (p.orden !== E + (t > 6)) { p.orden = E + (t > 6); if (E !== "saludo" || t < 3) { p.dice = ORDENES[E][t > 6 ? 1 : 0]; p.hasta = reloj + 2.6; } } }
      else if (E === "lanza") { dx = -4 * golpe; p.tarea = "entrena con la lanza"; p.icono = "🔱"; }
      else if (E === "combate") { const par = fila % 2 === 0 && fila + 1 < enFila ? 1 : fila % 2 ? -1 : 0, mio = Math.max(0, Math.sin(t * 2.6 + (par < 0 ? Math.PI : 0))) ** 2; dy = par * (2.5 + mio * 1.5); dx = (par < 0 ? 1 : -1) * 2.5 * mio; p.dir = par < 0 ? 1 : -1; p.tarea = par ? "practica el combate" : "practica con el escudo"; p.icono = "⚔️"; }
      else if (E === "marcha") { const q = t / 12 * Math.PI * 2; dx = Math.sin(q) * 12; p.dir = Math.cos(q) > 0 ? 1 : -1; p.estado = "anda"; p.tarea = "marcha en formación"; p.icono = "🥁"; }
      else { p.tarea = "saluda al Emperador"; p.icono = "🫡"; if (t > 1.5 && t < 2.2 && k === Math.floor(reloj / 40) % SOLDADOS.length && p.grito !== Math.floor(reloj / 40)) { p.grito = Math.floor(reloj / 40); p.dice = "¡Larga vida!"; p.hasta = reloj + 2; } }
      { const ux = haciaX(envolver(x + dx, PW), p.x, PW), uy = y + dy - p.y, D = Math.hypot(ux, uy), m = D > 0 ? Math.min(1, 32 * DTP / D) : 0; p.x = envolver(p.x + ux * m, PW); p.y += uy * m; } return true; // sin saltos al cambiar de ejercicio
    }
    function campoImperial(ctx, pant, W, H, z, t) { // lo que se mueve: estandartes al viento, antorchas de noche y el rótulo (lo demás, en pintaCuartel)
      if (!CAMPO) return; const [x, y] = pant(CAMPO.x, CAMPO.y), { an, al } = CAMPO; if (x < -an * z - 60 || y < -al * z - 60 || x > W + an * z + 60 || y > H + al * z + 80) return;
      const R = (a, b, w, h, k) => { ctx.fillStyle = k; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); }, noche = horaAhora() >= 19.5 || horaAhora() < 7.5;
      const estandarte = (a, b, col, claro, osc) => { R(a - 1, b - 35, 4, 36, "#160f22"); R(a, b - 34, 2, 34, "#9a6a3a"); R(a, b - 34, 1, 34, "#dca868"); R(a - 1, b - 38, 4, 3, "#ffd23f"); R(a, b - 40, 2, 2, "#fff3a8"); for (let k = 0; k < 15; k++) { const o = Math.round(Math.sin(t * 3.2 - k * 0.55 + a) * 1.3 * (k / 15) * 2) / 2, l = 17 - (k > 10 ? Math.abs(12.5 - k) * -1.4 + 3.5 : 0); R(a + 2 + k, b - 34 + o, 1.05, l + 1.6, "#160f22"); R(a + 2 + k, b - 33 + o, 1.05, l - 0.4, Math.sin(t * 3.2 - k * 0.55 + a) > 0.45 ? claro : Math.sin(t * 3.2 - k * 0.55 + a) < -0.45 ? osc : col); if (k > 3 && k < 10) R(a + 2 + k, b - 28 + o, 1.05, k === 4 || k === 9 ? 3 : 5, "#ffd23f"); } };
      estandarte(-an + 14, -al + 12, "#b01f35", "#d84058", "#7a1426"); estandarte(-40, -al + 5, "#2f5fc8", "#5a8af0", "#1c3a86"); estandarte(38, -al + 5, "#2f5fc8", "#5a8af0", "#1c3a86"); estandarte(an - 26, -al + 12, "#b01f35", "#d84058", "#7a1426");
      for (const [a, b] of [[-an + 4, 6], [an - 5, -14], [-54, al - 3], [44, al - 3], [-18, al + 26 - 53 + 27 - 27], [14, al + 26 - 53 + 27 - 27]].slice(0, 4)) { R(a - 1, b - 14, 4, 12, "#160f22"); R(a, b - 13, 2, 10, "#8a5a2b"); R(a - 2, b - 16, 6, 3, "#160f22"); R(a - 1, b - 15, 4, 2, "#6a7088"); if (!noche) continue; const f = Math.sin(t * 9 + a) * 0.8; ctx.globalCompositeOperation = "lighter"; const rr = 34 * z, G = ctx.createRadialGradient(x + a * z, y + (b - 16) * z, 0, x + a * z, y + (b - 16) * z, rr); G.addColorStop(0, "rgba(255,160,60,.4)"); G.addColorStop(1, "rgba(255,120,30,0)"); ctx.fillStyle = G; ctx.fillRect(x + a * z - rr, y + (b - 16) * z - rr, rr * 2, rr * 2); ctx.globalCompositeOperation = "source-over"; R(a - 1, b - 20 - f, 4, 5 + f, "#ff7a2a"); R(a, b - 22 - f, 2, 6 + f, "#ffb23f"); R(a, b - 18 - f, 2, 3, "#fff3c0"); }
      if (z >= 1.3) cartel(ctx, x, y - (al + 34) * z, `⚔️ Cuartel imperial · ${SOLDADOS.length + (JEFE ? 1 : 0) + RECLUTAS.length}`, z, null);
    }
    // ── 🦸 el campo de superhombres (idea del creador, 23-12-2026): quien tiene poderes entrena aparte, no en el cuartel ──
    // De 8:30 a 11:30 y de 16:30 a 19:30, todos a la vez y por el reloj: vuelo por los aros (quien no vuela, corre por debajo), levantar
    // rocas, puntería con rayos contra los robots y aterrizaje con pose. Con uno solo, entrena en el centro; con muchos, hasta cinco filas.
    const SUPERS = gente.filter((p) => p.apuntado && p.rama === "super"), CSO = obras.find((o) => o.tipo === "campo_super"), CAMPOS = SUPERS.length && CSO ? { x: CSO.x, y: CSO.y, filas: SUPERS.length <= 4 ? 1 : SUPERS.length <= 10 ? 2 : SUPERS.length <= 18 ? 3 : SUPERS.length <= 32 ? 4 : 5 } : null;
    SUPERS.forEach((p) => { p.vuelaEn = p.gorro === "superheroe" || p.disfraz === "angel" || p.disfraz === "androide"; p.rayoCol = p.duende ? "#8aff5a" : p.disfraz === "angel" ? "#ffe98a" : p.disfraz === "androide" ? "#ff5a6a" : "#7af0ff"; });
    let entT = -1, entV = false; const HORAS_S = [[8.5, 11.5], [16.5, 19.5]], entrenoS = () => { if (entT !== reloj) { entT = reloj; const h = horaAhora(); entV = Boolean(CAMPOS) && !LLEGADA && HORAS_S.some(([a, b]) => h >= a && h < b) && !faseAtaque() && !(clima().tipo === "lluvia" && !clima().pedido); } return entV; }; // una vez por paso, no por vecino
    const EJERCICIO_S = () => { const t = reloj % 60; return t < 18 ? ["vuelo", t] : t < 33 ? ["rocas", t - 18] : t < 48 ? ["rayos", t - 33] : ["pose", t - 48]; };
    function superEntrena(p) { // true = ya está movido
      if (!entrenoS()) { if (p.entrenoS) { p.entrenoS = false; p.vuelaS = false; p.rayoS = 0; p.rocaS = 0; p.estado = "tarea"; p.espera = 1; p.tarea = "recupera el aliento"; p.icono = "😮‍💨"; } return false; }
      const N = SUPERS.length, k = SUPERS.indexOf(p), n = CAMPOS.filas, cols = Math.ceil(N / n), col = Math.floor(k / n), fila = k % n, enCol = Math.min(n, N - col * n), sep = Math.min(16, 88 / Math.max(1, cols - 1));
      let x = (col - (cols - 1) / 2) * sep, y = CAMPO_S.cy + 4 + (fila - (enCol - 1) / 2) * 12;
      if (!p.entrenoS) { // por los caminos hasta la puerta y a su sitio; luego ya no sale del campo
        const X = envolver(CAMPOS.x + x, PW), Y = CAMPOS.y + y;
        if (Math.hypot(distX(p.x, X, PW), p.y - Y) > 3 && reloj > 0.5) { if (p.estado !== "anda" || p.va !== "entrenoS") { p.job = null; p.carga = null; p.ruta = recorrido(p.x, p.y, X, Y) || [[X, Y]]; [p.tx, p.ty] = p.ruta.shift(); p.estado = "anda"; p.va = "entrenoS"; p.tarea = "va al campo de entrenamiento"; p.icono = "🦸"; } return false; }
        p.entrenoS = true; p.ruta = null; p.va = null; if (reloj <= 0.5) { p.x = X; p.y = Y; } }
      const [E, t] = EJERCICIO_S(); p.estado = "tarea"; p.dir = 1; p.charla = Math.max(p.charla, 6); p.rayoS = 0; p.rocaS = 0; p.vuelaS = p.vuelaEn; p.job = null; p.carga = null;
      if (E === "vuelo") { const u = (k / N + t * 0.0716) % 1, q = u * 6.2832; [x, y] = CAMPO_S.enPista(u); p.dir = Math.sin(q) <= 0 ? 1 : -1; p.estado = "anda"; p.tarea = p.vuelaEn ? "vuela por los aros" : "corre bajo los aros (lo de volar, otro día)"; p.icono = p.vuelaEn ? "💫" : "🏃"; }
      else if (E === "rocas") { const c = (t + k * 0.37) % 5; p.rocaS = Math.max(0.001, c < 1.6 ? c / 1.6 : c < 3.6 ? 1 : c < 4.2 ? 1 - (c - 3.6) / 0.6 : 0); p.tarea = p.duende ? "alza una roca como una casa" : "alza una roca enorme"; p.icono = "🪨"; }
      else if (E === "rayos") { const c = (t * 0.7 + k * 0.618) % 1; p.rayoS = c < 0.22 ? 1 - c / 0.22 * 0.6 : 0; p.robotS = enCol > 1 ? Math.round(fila / (enCol - 1) * (CAMPO_S.robots.length - 1)) : 1; p.tarea = p.duende ? "afina la puntería (escupe rayos)" : "afina la puntería con rayos"; p.icono = "⚡"; }
      else { const sube = t < 2.4 + (k % 3) * 0.3; if (sube && p.vuelaEn) p.estado = "anda"; p.tarea = sube ? "coge altura para el aterrizaje" : "clava el aterrizaje y posa"; p.icono = sube ? "🚀" : "🦸"; const v = Math.floor(reloj / 60);
        if (!sube && p.aterrS !== v) { p.aterrS = v; p.golpeS = reloj; if (k === v % N) { p.dice = ["¡Diez puntos!", "¿Ha quedado bien la capa?", "Así se aterriza", "¡Otra vez, que no me han grabado!", "Rodilla al suelo y mirada al frente"][v % 5]; p.hasta = reloj + 3; } } }
      { const ux = haciaX(envolver(CAMPOS.x + x, PW), p.x, PW), uy = CAMPOS.y + y - p.y, D = Math.hypot(ux, uy), m = D > 0 ? Math.min(1, 36 * DTP / D) : 0; p.x = envolver(p.x + ux * m, PW); p.y += uy * m; } return true; // sin saltos al cambiar de ejercicio
    }
    const veCampoS = (pant, W, H, z) => { if (!CAMPOS) return null; const [x, y] = pant(CAMPOS.x, CAMPOS.y); return x < -130 * z || x > W + 130 * z || y < -30 * z || y > H + 140 * z ? null : [x, y]; };
    const aroS = (ctx, x, y, z, t, mitad) => { CAMPO_S.aros.forEach((gr, k) => { const [a, b] = CAMPO_S.enPista(gr / 360), cx = x + a * z, cy = y + (b - 12 + Math.sin(t * 2 + k * 2) * 0.8) * z, c = CAMPO_S.col[k], e = Math.max(1, Math.round(z * 1.2));
      for (let j = 0; j < 26; j++) { const q = (j + 0.5) / 26 * Math.PI - Math.PI / 2, ex = Math.cos(q) * 3.2 * mitad, ey = Math.sin(q) * 9.5; ctx.fillStyle = "#10142a"; ctx.fillRect(Math.round(cx + ex * z - e * 0.5) - 1, Math.round(cy + ey * z - e * 0.5) - 1, e + 2, e + 2); }
      for (let j = 0; j < 26; j++) { const q = (j + 0.5) / 26 * Math.PI - Math.PI / 2, ex = Math.cos(q) * 3.2 * mitad, ey = Math.sin(q) * 9.5; ctx.fillStyle = (j + Math.floor(t * 9)) % 13 === 0 ? "#ffffff" : c; ctx.fillRect(Math.round(cx + ex * z - e * 0.5), Math.round(cy + ey * z - e * 0.5), e, e); }
      if (mitad < 0) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 3 + k); const q = 13 * z; ctx.drawImage(halo(c), cx - q, cy - q, q * 2, q * 2); ctx.globalAlpha = 0.16; ctx.fillStyle = c; ctx.fillRect(Math.round(cx - z), Math.round(cy + 9 * z), Math.ceil(2 * z), Math.ceil((12 - 9.5 + 1) * z)); ctx.restore(); } }); };
    function campoSuper(ctx, pant, W, H, z, t) { // debajo de la gente: luces de la rampa, medio aro, lo que pone el marcador, el golpe de los aterrizajes y el rótulo
      const P = veCampoS(pant, W, H, z); if (!P) return; const [x, y] = P, R = (a, b, w, h, k) => { ctx.fillStyle = k; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); }, hay = entrenoS(), [E, te] = hay ? EJERCICIO_S() : ["", 0], cy = CAMPO_S.cy, N = SUPERS.length;
      { const on = Math.floor(t * 4) % 4, al = (i) => Math.round(2 + i * 0.56); [3, 9, 15].forEach((c, k) => { for (let d = 2; d <= 6; d++) R(-100 + c + 2 - Math.abs(d - 4), cy - 2 - al(c + 1) - d, 1, 1, k === on ? "#fff3a8" : "#d8a81e"); }); }
      aroS(ctx, x, y, z, t, -1);
      for (const p of SUPERS) if (p.golpeS != null && reloj - p.golpeS < 0.7 && reloj >= p.golpeS) { const u = (reloj - p.golpeS) / 0.7, [sx, sy] = pant(p.x, p.y); ctx.fillStyle = `rgba(200,240,255,${0.8 * (1 - u)})`; for (let j = 0; j < 16; j++) { const q = j / 16 * 6.2832; ctx.fillRect(Math.round(sx + Math.cos(q) * (3 + u * 9) * z), Math.round(sy + Math.sin(q) * (1.5 + u * 4.5) * z), Math.ceil(z), Math.ceil(z)); } }
      if (z >= 1.3 && !SIN) { const b = cy - CAMPO_S.B - 3, fs = Math.max(5, 5.4 * z), v = Math.floor(reloj / 60), hh = horaAhora(), sig = HORAS_S.find(([a]) => a > hh) || HORAS_S[0];
        const uno = hay ? { vuelo: "VUELO POR LOS AROS", rocas: "FUERZA", rayos: "PUNTERÍA", pose: "ATERRIZAJE" }[E] : "PRÓXIMO ENTRENO", dos = !hay ? `${Math.floor(sig[0])}:${sig[0] % 1 ? "30" : "00"}` : E === "vuelo" ? `${Math.floor(te * 0.0716 * 3 * N) + v % 7} AROS` : E === "rocas" ? `${(Math.floor(te * 66) + 9) * N} T` : E === "rayos" ? `${Math.floor(te * 0.7 * N)} DIANAS` : te < 3 ? "…" : `NOTA ${["9,8", "10", "9,5", "10", "8,9"][v % 5]}`;
        ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `bold ${fs}px ui-monospace,Menlo,Consolas,monospace`; ctx.fillStyle = "#5fe8ff"; ctx.fillText(uno, x, y + (b - 28) * z, 56 * z); ctx.font = `bold ${fs * 1.5}px ui-monospace,Menlo,Consolas,monospace`; ctx.fillStyle = hay ? "#ffd23f" : "#ff9ae4"; ctx.fillText(dos, x, y + (b - 20.5) * z, 56 * z); ctx.restore();
        if (hay) { const d = E === "vuelo" ? 18 : E === "pose" ? 12 : 15; R(-30, b - 17.4, 60 * (1 - te / d), 1.2, "#5fe8ff"); } }
      else { const b = cy - CAMPO_S.B - 3; R(-22, b - 29, 44, 2, "#5fe8ff"); R(-14, b - 23, 28, 4, hay ? "#ffd23f" : "#ff9ae4"); }
      if (z >= 1.3) cartel(ctx, x, y - (CAMPO_S.B * 2 + 46) * z, `🦸 Campo de superhombres · ${N}`, z, null, "#5fe8ff");
    }
    function campoSuperEncima(ctx, pant, W, H, z, t, zp) { // encima de la gente: el otro medio aro (pasan por dentro), las rocas en alto y los rayos
      const P = veCampoS(pant, W, H, z); if (!P) return; const [x, y] = P; aroS(ctx, x, y, z, t, 1); if (!entrenoS()) return;
      for (const p of SUPERS) { if (!p.entrenoS) continue; const [sx, sy] = pant(p.x, p.y), k = p.escala || 1, zs = zp || z;
        if (p.rocaS > 0) { const s = p.rocaS, R = (p.duende ? 6.5 : 4) * zs, tiembla = s >= 1 ? Math.sin(t * 31 + p.x) * 0.35 * zs : 0, cx = sx + (1 - s) * 6 * zs + tiembla, cy = sy - (2.5 + s * (13.5 * k + (p.duende ? 3 : 0))) * zs - R * 0.55, n = Math.max(4, Math.round(R));
          for (let j = -n; j <= n; j++) { const w = Math.sqrt(Math.max(0, 1 - (j / n) ** 2)) * R, yy = Math.round(cy + j / n * R * 0.8), hgt = Math.ceil(R * 0.8 / n) + 1; ctx.fillStyle = "#10142a"; ctx.fillRect(Math.round(cx - w - 1), yy - 1, Math.round(w * 2 + 2), hgt + 1); }
          for (let j = -n; j <= n; j++) { const w = Math.sqrt(Math.max(0, 1 - (j / n) ** 2)) * R - zs * 0.5, yy = Math.round(cy + j / n * R * 0.8), hgt = Math.ceil(R * 0.8 / n); if (w <= 0) continue; ctx.fillStyle = j < -n * 0.3 ? "#b4aec4" : j > n * 0.45 ? "#5c566c" : "#8c8698"; ctx.fillRect(Math.round(cx - w), yy, Math.round(w * 2), hgt); ctx.fillStyle = j > n * 0.45 ? "#463f56" : "#6a6478"; ctx.fillRect(Math.round(cx + w * 0.45), yy, Math.round(w * 0.55), hgt); if (j < 0) { ctx.fillStyle = "#d8d2e6"; ctx.fillRect(Math.round(cx - w * 0.7), yy, Math.round(w * 0.5), hgt); } } }
        if (p.rayoS > 0) { const [a, b] = CAMPO_S.robots[p.robotS ?? 1], x0 = sx + 4 * zs * k, y0 = sy - (p.duende ? 6 : 8.5) * zs * k, x1 = x + (a - 5) * z, y1 = y + (b - 10) * z; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; ctx.globalAlpha = 0.75 * p.rayoS; ctx.strokeStyle = p.rayoCol; ctx.lineWidth = Math.max(2, 1.9 * z); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.globalAlpha = p.rayoS; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, 0.7 * z); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          const q = 9 * z; ctx.globalAlpha = p.rayoS; ctx.drawImage(halo(p.rayoCol), x1 - q, y1 - q, q * 2, q * 2); ctx.drawImage(halo(p.rayoCol), x0 - q * 0.6, y0 - q * 0.6, q * 1.2, q * 1.2); ctx.restore(); } }
    }
    // ── 💀 el aprendiz de nigromante sigue a su maestro a todas partes, por donde él ha pisado (idea del creador, 23-12-2026) ──
    const APRENDIZ = gente.find((p) => p.skin === "aprendiz") || null, HUELLAS = [];
    function sigueAlMaestro(p) { // true = ya está movido
      if (!NIGRO || NIGRO.oculto || NIGRO.tarea === "duerme" || /ha caído/.test(NIGRO.tarea || "")) { if (p.pupilo) { p.pupilo = false; p.estado = "tarea"; p.espera = 1; p.clave = null; } return false; }
      const u = HUELLAS.at(-1); if (!u || Math.hypot(distX(u[0], NIGRO.x, PW), u[1] - NIGRO.y) > 1.2) { if (u && Math.hypot(distX(u[0], NIGRO.x, PW), u[1] - NIGRO.y) > 40) HUELLAS.length = 0; HUELLAS.push([NIGRO.x, NIGRO.y]); if (HUELLAS.length > 60) HUELLAS.shift(); }
      let i = HUELLAS.length - 1, d = 0; while (i > 0 && d < 12) { d += Math.hypot(distX(HUELLAS[i][0], HUELLAS[i - 1][0], PW), HUELLAS[i][1] - HUELLAS[i - 1][1]); i--; }
      let [x, y] = HUELLAS[Math.max(0, i)]; if (d < 8) { const l = NIGRO.dir > 0 ? -11 : 11; for (const [a, b] of [[l, 1], [-l, 1], [0, 9], [0, -8]]) if (andable(NIGRO.x + a, NIGRO.y + b)) { x = envolver(NIGRO.x + a, PW); y = NIGRO.y + b; break; } }
      const lejos = Math.hypot(distX(p.x, x, PW), p.y - y); p.pupilo = true; p.job = null; p.carga = null;
      if (reloj < 0.5) { p.x = x; p.y = y; return true; }
      if (lejos > 60) { const k = `maestro${Math.round(x / 40)}|${Math.round(y / 40)}`; ponte(p, x, y, "corre detrás de su maestro", "💨", k); return p.estado !== "anda"; }
      p.ruta = null; p.va = null; p.clave = "pupilo"; if (lejos > 1.5) { const m = Math.min(1, (lejos > 18 ? 20 : 13) * DTP / lejos), ux = haciaX(x, p.x, PW); p.x = envolver(p.x + ux * m, PW); p.y += (y - p.y) * m; if (Math.abs(ux) > 0.4) p.dir = ux < 0 ? -1 : 1; p.estado = "anda"; p.tarea = "sigue a su maestro"; p.icono = "📓"; }
      else { p.estado = "tarea"; p.dir = haciaX(NIGRO.x, p.x, PW) < 0 ? -1 : 1; p.tarea = NIGRO.ritual ? "aguanta la vela del ritual" : "toma apuntes de nigromancia"; p.icono = NIGRO.ritual ? "🕯️" : "📓"; p.espera = 2; } return true; }
    // ── 🎁 el millonario que regala: de casa en casa con el saco, de 10 a 14 y de 16 a 21 ──
    const SANTA = gente.find((p) => p.skin === "santa") || null, REGALOS = [];
    function reparteRegalos(p) {
      const h = horaAhora(), A = faseAtaque(); if (!((h >= 10 && h < 14) || (h >= 16 && h < 21)) || A?.fase === "ataque" || LLEGADA) { if (p.trineo) { p.trineo = null; p.clave = null; p.estado = "tarea"; p.espera = 1; p.tarea = "rellena el saco"; p.icono = "🎁"; } return false; }
      if (!p.trineo) { const L = LUGARES[p.lugar] || LUGARES.palacio, C = obras.filter((o) => o.dueno && o.dueno !== p.nombre && distX(o.x, L.x, PW) < 420 && Math.abs(o.y - L.y) < 460 && !REGALOS.some((q) => q[4] === o.dueno)); if (!C.length) { REGALOS.length = 0; return false; } const c = C.sort((a, b) => Math.hypot(distX(a.x, p.x, PW), a.y - p.y) - Math.hypot(distX(b.x, p.x, PW), b.y - p.y))[(p.r() * Math.min(5, C.length)) | 0]; p.trineo = { c, x: envolver(c.x + 9, PW), y: c.y + 9, n: 0 }; if (!andable(p.trineo.x, p.trineo.y)) p.trineo.y += 6; }
      const T0 = p.trineo; if (!T0.n) { if (!ponte(p, T0.x, T0.y, `lleva un regalo a ${T0.c.dueno}`, "🎁", "santa" + T0.c.dueno)) return false; T0.n = reloj; p.dice = [`¡Jo, jo, jo! Para ${T0.c.dueno}`, `${T0.c.dueno}, esto es tuyo`, "Shhh… que no me vean"][(p.r() * 3) | 0]; p.hasta = reloj + 4; REGALOS.push([T0.x, T0.y - 1.5, ["#c81e34", "#3f9f5f", "#3f7fd8", "#a84ad0"][(p.r() * 4) | 0], reloj, T0.c.dueno]); if (REGALOS.length > 60) REGALOS.shift(); }
      p.estado = "tarea"; p.tarea = `deja un regalo en casa de ${T0.c.dueno}`; p.icono = "🎁"; p.espera = 2; if (reloj - T0.n > 5) p.trineo = null; return true; }
    function pintaRegalos(ctx, pant, W, H, z, t) { if (z < 0.9) return; for (const [a, b, c, t0] of REGALOS) { const [x, y] = pant(a, b); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue; const u = Math.min(1, (t - t0) * 2.5), q = z * 0.75, R = (i, j, w, h, k) => { ctx.fillStyle = k; ctx.fillRect(Math.round(x + i * q), Math.round(y - (1 - u) * 6 * z + j * q), Math.ceil(w * q), Math.ceil(h * q)); }; R(-3.4, -6.4, 6.8, 6.8, "#160f22"); R(-2.8, -5.8, 5.6, 5.6, c); R(-2.8, -5.8, 1.6, 5.6, "rgba(255,255,255,.3)"); R(-0.6, -5.8, 1.4, 5.6, "#ffe066"); R(-2.8, -3.8, 5.6, 1.2, "#ffe066"); R(-2, -7.6, 1.6, 1.6, "#ffe066"); R(0.6, -7.6, 1.6, 1.6, "#ffe066"); } }
    // ── 🐾 el campo de doma: los domadores van a su turno, amansan animales del planeta y los preparan para la guerra (idea del creador, 23-12-2026) ──
    const DOMA_O = obras.find((o) => o.tipo === "doma") || null, DOMAN = gente.filter((p) => p.apuntado && p.oficio === "domador"), DOMA = DOMA_O && DOMAN.length ? DOMA_O : null;
    const doman = () => { const h = horaAhora(); return Boolean(DOMA) && !LLEGADA && ((h >= 9 && h < 13.5) || (h >= 16 && h < 20)) && !(faseAtaque()?.fase === "ataque") && !(clima().tipo === "lluvia" && !clima().pedido); };
    const PUESTO_D = (k) => { const n = Math.min(6, DOMAN.length), i = k % n, [a, b] = CAMPO_D.puestos[i]; return [a + (k >= n ? 9 : 0), b + (k >= n ? 5 : 0)]; };
    const BICHOS_D = () => { if (!DOMA) return []; const act = doman(), n = Math.min(6, Math.max(2, DOMAN.length)), out = []; for (let i = 0; i < n; i++) { const [a, b] = CAMPO_D.puestos[i], hay = act && DOMAN[i]?.domaS, esp = ["trotador", "trotador", "ciervo", "trotador", "ciervo", "trotador"][i], e = Math.floor((reloj / 14 + i * 0.7) % 4); if (hay) { const q = reloj * (e === 1 ? 1.5 : 0.8) + i * 1.7, rx = 15, ry = 7; out.push({ i, tipo: esp, x: DOMA.x + a + Math.cos(q) * rx, y: DOMA.y + b + Math.sin(q) * ry, d: Math.sin(q) > 0 ? -1 : 1, anda: true, salta: e === 2 ? Math.max(0, Math.sin(q * 2)) * 5 : 0, cuerda: DOMAN[i], guerra: i % 2 === 0 }); } else out.push({ i, tipo: esp, x: DOMA.x + a + Math.sin(reloj * 0.12 + i * 2) * 9, y: DOMA.y + b + Math.cos(reloj * 0.09 + i) * 4, d: Math.cos(reloj * 0.12 + i * 2) > 0 ? 1 : -1, anda: Math.abs(Math.cos(reloj * 0.12 + i * 2)) > 0.35, salta: 0, guerra: i % 2 === 0 }); } return out; };
    function doma(p) { // true = ya está movido
      if (!doman()) { if (p.domaS || p.vaDoma) { p.domaS = p.vaDoma = false; p.estado = "tarea"; p.espera = 1; p.clave = null; p.tarea = "se sacude el polvo y vuelve al pueblo"; p.icono = "🐾"; } return false; }
      const k = DOMAN.indexOf(p), [a, b] = PUESTO_D(k), x = envolver(DOMA.x + a, PW), y = DOMA.y + b; p.job = null; p.carga = null; p.vaDoma = true;
      if (!p.domaS) { if (reloj < 0.5) { p.x = x; p.y = y; } if (!ponte(p, x, y, "va al campo de doma", "🐾", "doma")) return false; p.domaS = true; }
      const e = Math.floor((reloj / 14 + k * 0.7) % 4), B = BICHOS_D()[k % 6]; p.estado = "tarea"; p.espera = 2; if (B) p.dir = haciaX(B.x, p.x, PW) < 0 ? -1 : 1; [p.tarea, p.icono] = [["amansa a un animal con la cuerda", "🪢"], ["lo pone al galope", "💨"], ["le enseña a saltar", "🎪"], ["le prueba la armadura de guerra", "🛡️"]][e]; return true; }
    function campoDoma(ctx, pant, W, H, z, t) { if (!DOMA || z < 1.3) return; const [x, y] = pant(DOMA.x, DOMA.y); if (x < -140 * z || x > W + 140 * z || y < -20 * z || y > H + 140 * z) return; cartel(ctx, x, y - 108 * z, `🐾 Campo de doma · ${DOMAN.length}`, z, null, "#9ae06a"); }
    function bichoDoma(ctx, B, x, y, z, zp, SF, pant) { const fr = SF[B.tipo], S = fr[B.anda ? Math.floor(reloj * 7 + B.i) % fr.length : 0], yy = y - B.salta * zp; ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.fillRect(Math.round(x - 6 * zp), Math.round(y), Math.round(12 * zp), Math.max(1, Math.round(1.4 * zp)));
      if (B.cuerda) { const [cx, cy] = pant(B.cuerda.x, B.cuerda.y); ctx.strokeStyle = "#e8d0a0"; ctx.lineWidth = Math.max(1, 0.5 * zp); ctx.beginPath(); ctx.moveTo(cx + (B.cuerda.dir || 1) * 4 * zp, cy - 5 * zp); ctx.quadraticCurveTo((cx + x) / 2, Math.max(cy, y) + 1 * zp, x + B.d * 5 * zp, yy - 8 * zp); ctx.stroke(); }
      ctx.save(); ctx.translate(Math.round(x), Math.round(yy)); if (B.d < 0) ctx.scale(-1, 1); ctx.drawImage(S.cv, Math.round(-S.ax * zp), Math.round(-S.ay * zp), Math.round(S.cv.width * zp), Math.round(S.cv.height * zp));
      if (B.guerra) { const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(a * zp), Math.round(b * zp), Math.ceil(w * zp), Math.ceil(h * zp)); }; R(-4.4, -9.4, 7.4, 4.4, "#160f22"); R(-4, -9, 6.6, 3.6, "#b01f35"); R(-4, -9, 6.6, 1, "#e04a5e"); R(-4, -5.8, 6.6, 0.8, "#ffd23f"); R(-1.6, -8, 1.8, 1.6, "#ffd23f"); R(-2.4, -11, 3.6, 1.8, "#7a4a28"); } ctx.restore(); } // manta de guerra con el emblema y silla
    // ── 👽 el traidor: cuando se descubre (estado.traidor.desde), se pasa a la base alien y manda allí ──
    function traiciona(p) { const A = LUGARES.aliens, q = reloj * 0.05, x = envolver(A.x + Math.sin(q) * 46, PW), y = A.y + 62 + Math.sin(q * 2) * 5; p.x = x; p.y = y; p.dir = Math.cos(q) > 0 ? 1 : -1; const para = Math.abs(Math.cos(q)) < 0.4; p.estado = para ? "tarea" : "anda"; p.tarea = para ? "planea el ataque con los aliens" : "pasa revista a la horda"; p.icono = para ? "🗺️" : "👁️"; p.espera = 2; p.ruta = null; p.oculto = false; p.lugar = "aliens"; return true; }
    // ── 🕳️ incursiones a la cueva (idea del creador, 23-12-2026): de 13:30 a 16:00, cinco vecinos de armas van a por equipo para el Emperador ──
    // 13:30 se reúnen en la plaza · 13:45 salen · tres entran y dos vigilan la boca · 15:45 vuelven con la pieza · 15:51 él se la pone.
    const CUEVA = obras.find((o) => o.tipo === "cueva") || null, EMP = gente.find((p) => p.id === "emperador");
    let grupo = null, incT = -1, incV = null; const incursion = () => { if (incT !== reloj) { incT = reloj; incV = calculaInc(); } return incV; }; // una vez por paso, no por vecino
    const calculaInc = () => { if (hora != null || !CUEVA || LLEGADA) return null; const h = horaDe(); if (h < 13.5 || h >= 16) return null; { const A = faseAtaque(); if (A?.fase === "ataque" && A.lugar === "palacio") return null; } const k = claveDia();
      if (grupo?.k !== k) { const P0 = LUGARES.palacio, van = gente.filter((p) => p.apuntado && p !== JEFE && !p.vecino && ["imperial", "guardia", "mercenario", "superheroe", "cazador"].includes(p.oficio)).map((p, i) => [p.duende || p.oficio === "superheroe" ? hash3(k, i, 91, semilla) * 0.6 : hash3(k, i, 91, semilla), p]).sort((a, b) => a[0] - b[0]).slice(0, 5).map((q) => q[1]), ini = [envolver(P0.x, PW), P0.y + 62], fin = [CUEVA.x, CUEVA.y + 9], via = [ini, ...(recorrido(ini[0], ini[1], fin[0], fin[1]) || []), fin]; grupo = { k, van, via, viaR: [...via].reverse(), largo: largoDe(via) }; }
      return grupo.van.length < 2 ? null : { ...grupo, h, fase: h < 13.75 ? "reune" : h < 15.75 ? "ida" : "vuelta", pieza: PIEZAS_EMP[Math.min(PIEZAS_EMP.length - 1, Math.max(0, equipoEmp(estado) - (h >= 15.85 ? 1 : 0)))], u: Math.max(0, Math.min(1, (h - 13.8) / 1.95)) }; };
    function incursiona(p) { // true = ya está movido
      const I = incursion(), i = I ? I.van.indexOf(p) : -1; if (i < 0) { if (p.incu) { p.incu = false; p.oculto = false; p.trofeo = false; p.estado = "tarea"; p.espera = 1; p.clave = null; p.ruta = null; p.tarea = "descansa de la incursión"; p.icono = "😮‍💨"; } return false; }
      const P0 = LUGARES.palacio, fila = [envolver(P0.x + (i % 2 ? 5 : -6), PW), P0.y + 38 + (i >> 1) * 11]; p.incu = true; p.oculto = false; p.instru = false; p.job = null; p.carga = null;
      if (I.fase === "reune") { if (reloj < 0.5) { p.x = fila[0]; p.y = fila[1]; } ponte(p, fila[0], fila[1], "se prepara para la incursión", "🔦", "incu"); return p.estado !== "anda"; }
      const en = (x, y, ...q) => { if (reloj < 0.5) { p.x = envolver(x, PW); p.y = y; } ponte(p, x, y, ...q); return p.estado !== "anda"; }; // al abrir la web a mitad, ya están en su sitio
      const s = (I.h - (I.fase === "ida" ? 13.75 : 15.75)) * 3600 * 8 - i * 10, ida = I.fase === "ida"; p.trofeo = !ida && i === 0 && I.h < 15.85 - 24 / 3600;
      if (s < I.largo) { if (!ida && s <= 0) { p.oculto = i < 3; if (i < 3) { p.x = CUEVA.x; p.y = CUEVA.y; } return true; } const [x, y, d] = enLinea(ida ? I.via : I.viaR, Math.max(0, s)); sigue(p, x, y); p.dir = d; p.estado = "anda"; p.ruta = null; p.va = null; p.clave = "incuva"; p.tarea = ida ? "va de incursión a la cueva" : p.trofeo ? `trae ${I.pieza[1]} para el Emperador` : "vuelve de la cueva"; p.icono = ida ? "🔦" : "🎁"; p.espera = 2; return true; }
      if (!ida) { return en(fila[0], fila[1], I.h < 15.85 ? "entrega el tesoro al Emperador" : "celebra la incursión", I.h < 15.85 ? "🎁" : "🎉", "incuf"); }
      if (i < 3) { p.oculto = true; p.x = CUEVA.x; p.y = CUEVA.y; p.estado = "tarea"; p.tarea = "explora la cueva"; p.icono = "🔦"; p.espera = 2; p.ruta = null; return true; }
      { const ya = en(envolver(CUEVA.x + (i === 3 ? -20 : 20), PW), CUEVA.y + 13, "vigila la boca de la cueva", "👀", "incub"); if (ya) p.dir = i === 3 ? 1 : -1; return ya; }
    }
    // ── ✨ la ceremonia: 24 s antes de las 15:51 se abre el cofre, la pieza sube girando, el Emperador se eleva y, a la hora en punto, ¡zas! ──
    // Va con el reloj de verdad: quien esté mirando ve lo mismo en el mismo segundo.
    const COL_PIEZA = { nucleo: "#ff8a3a", guante: "#ffc84a", hombreras: "#ff5ac0", visor: "#ff3a4a", botas: "#5fd8ff", capa: "#a88aff", cetro: "#ffe040", corona: "#fff0a0", alas: "#ff5a3a" };
    const ceremonia = () => { if (hora != null || !EMP) return null; const I = incursion(); if (I?.fase !== "vuelta") return null; const s = (horaDe() - 15.85) * 3600; return s > -24 && s < 15 ? { s, pieza: I.pieza, col: COL_PIEZA[I.pieza[0]] || "#ffb060" } : null; };
    const suave = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, elevado = () => { const C = ceremonia(); return C ? 13 * suave((C.s + 13) / 9) * (1 - suave((C.s - 7) / 5)) : 0; };
    function pintaCeremonia(ctx, pant, W, H, z, t) {
      const C = ceremonia(); if (!C || z < 0.8) return; const { s, col } = C, [ex, ey] = pant(EMP.x, EMP.y), cx = ex, cy = ey + 13 * z; if (ex < -W * 0.5 || ex > W * 1.5 || ey < -H * 0.5 || ey > H * 1.5) return;
      const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(a), Math.round(b), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }, H0 = (x, y, q, c, al) => { ctx.globalAlpha = Math.max(0, Math.min(1, al)); ctx.drawImage(halo(c), x - q, y - q, q * 2, q * 2); };
      const pecho = ey - (15 + elevado()) * z, oscuro = suave((s + 22) / 8) * (1 - suave((s - 6) / 6)); ctx.save();
      { const G = ctx.createRadialGradient(ex, pecho, 26 * z, ex, pecho, 130 * z); G.addColorStop(0, "rgba(8,3,20,0)"); G.addColorStop(1, `rgba(8,3,20,${0.72 * oscuro})`); ctx.fillStyle = G; ctx.fillRect(0, 0, W, H); } // el mundo se apaga alrededor
      // el círculo de runas, bajo sus pies
      ctx.globalCompositeOperation = "lighter"; const ru = suave((s + 18) / 6) * (1 - suave((s - 8) / 5)); if (ru > 0) for (const [rr, n, v] of [[26, 26, 0.5], [20, 18, -0.8]]) for (let k = 0; k < n; k++) { const a = k / n * 6.283 + t * v; ctx.globalAlpha = ru * (0.45 + 0.45 * Math.sin(t * 5 + k * 1.9)); R(ex + Math.cos(a) * rr * z, ey + Math.sin(a) * rr * 0.4 * z, z * (k % 3 ? 1.1 : 2), z * (k % 3 ? 1.1 : 2), k % 4 ? col : "#ffffff"); }
      // columna de luz
      const co = suave((s + 11) / 9) * (1 - suave((s - 2) / 6)); if (co > 0) for (let k = 0; k < 7; k++) { const a = (k - 3) * 4.6 * z, w = (5 - Math.abs(k - 3)) * 1.2 * z; const G = ctx.createLinearGradient(0, ey - 150 * z, 0, ey); G.addColorStop(0, "rgba(255,255,255,0)"); G.addColorStop(1, col); ctx.globalAlpha = co * (0.13 + 0.07 * Math.sin(t * 7 + k * 2)); ctx.fillStyle = G; ctx.fillRect(ex + a - w / 2, ey - 150 * z, w, 150 * z); }
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1 - suave((s - 9) / 4);
      // el cofre, que tiembla y se abre
      const ab = suave((s + 19) / 1.4), tb = s < -19 ? Math.round(Math.sin(t * 38)) * 0.5 * z : 0, X = cx + tb, q = (a, b, w, h, c) => R(X + a * z, cy + b * z, w * z, h * z, c);
      q(-7, 0, 15, 1.4, "rgba(10,6,24,.4)"); q(-6.6, -7.6, 13.2, 8, "#160f22"); q(-6, -7, 12, 6.8, "#8a5a2b"); q(-6, -7, 3, 6.8, "#b07a42"); q(3.6, -7, 2.4, 6.8, "#5e3a1c"); q(-6, -4, 12, 1, "#ffd23f"); q(-1, -5, 2, 2.6, "#fff0a0");
      { const y0 = -7 - ab * 6; q(-6.6, y0 - 4.6, 13.2, 5 - ab * 1.6, "#160f22"); q(-6, y0 - 4, 12, 3.8 - ab * 1.6, "#a8703a"); q(-6, y0 - 4, 12, 1, "#dca868"); q(-1, y0 - 4, 2, 3.8 - ab * 1.6, "#ffd23f"); if (ab > 0.3) q(-5.4, -7.6, 10.8, 1.4, "#fff6d0"); }
      ctx.globalCompositeOperation = "lighter"; if (ab > 0) { H0(cx, cy - 9 * z, (12 + Math.sin(t * 9) * 1.5) * z, col, ab * 0.8 * (1 - suave((s - 1) / 4))); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.32 + Math.sin(t + k) * 0.06; ctx.save(); ctx.translate(cx, cy - 8 * z); ctx.rotate(a + Math.PI / 2); ctx.globalAlpha = 0.16 * ab * (1 - suave(s / 3)); ctx.fillStyle = "#fff0c0"; ctx.fillRect(-1.6 * z, -40 * z, 3.2 * z, 40 * z); ctx.restore(); } }
      // la pieza: sale, da tres vueltas a su alrededor y entra en el pecho
      if (s > -18 && s < 0) { const pos = (v) => { if (v < 0.24) { const u = suave(v / 0.24); return [cx, cy - (8 + 34 * u) * z]; } const u = (v - 0.24) / 0.76, rr = 30 * (1 - suave((u - 0.62) / 0.38)) * z, a = u * u * 6.283 * 4 + Math.PI / 2; return [ex + Math.cos(a) * rr * suave(u * 6), (cy - 42 * z) * (1 - suave(u * 3)) + (pecho + Math.sin(a) * rr * 0.45) * suave(u * 3)]; }, v = (s + 18) / 18;
        for (let k = 14; k >= 0; k--) { const [x, y] = pos(Math.max(0, v - k * 0.0065)), g = (3.2 - k * 0.17) * z; ctx.globalAlpha = 0.75 - k * 0.045; R(x - g / 2, y - g / 2, g, g, k ? col : "#ffffff"); } const [x, y] = pos(v); H0(x, y, (11 + Math.sin(t * 12) * 2) * z, col, 1); H0(x, y, 5 * z, "#ffffff", 1); }
      // motas que acuden a su pecho antes del golpe
      if (s > -9 && s < 0) for (let k = 0; k < 26; k++) { const u = (t * 0.7 + k * 0.137) % 1, a = k * 2.4, d = (1 - u) * 52 * z; ctx.globalAlpha = u * suave((s + 9) / 5); R(ex + Math.cos(a) * d, pecho + Math.sin(a) * d * 0.8, z * 1.2, z * 1.2, k % 3 ? col : "#ffffff"); }
      if (s >= 0) { // ¡zas!: fogonazo, tres ondas, rayos y lluvia de chispas
        ctx.globalAlpha = Math.max(0, 1 - s / 0.9) * 0.95; ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
        for (let k = 0; k < 3; k++) { const u = (s - k * 0.28) / 1.9; if (u <= 0 || u >= 1) continue; ctx.globalAlpha = (1 - u) * 0.9; ctx.strokeStyle = k % 2 ? "#ffffff" : col; ctx.lineWidth = (7 * (1 - u) + 1) * z; ctx.beginPath(); ctx.ellipse(ex, pecho + 4 * z, 150 * z * Math.sqrt(u), 90 * z * Math.sqrt(u), 0, 0, 7); ctx.stroke(); }
        const ra = 1 - suave((s - 1) / 6); if (ra > 0) for (let k = 0; k < 12; k++) { ctx.save(); ctx.translate(ex, pecho); ctx.rotate(k / 12 * 6.283 + t * 0.35); const GR = ctx.createLinearGradient(0, 0, 130 * z, 0); GR.addColorStop(0, k % 2 ? "#ffffff" : col); GR.addColorStop(1, "rgba(0,0,0,0)"); ctx.globalAlpha = ra * 0.42; ctx.fillStyle = GR; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(130 * z, -10 * z); ctx.lineTo(130 * z, 10 * z); ctx.fill(); ctx.restore(); }
        H0(ex, pecho, (30 + 8 * Math.sin(t * 6)) * z, col, ra * 0.9);
        for (let k = 0; k < 70; k++) { const a = hash3(k, 1, 601, 5) * 6.283, v0 = 20 + hash3(k, 2, 601, 5) * 52, u = s / (2.2 + hash3(k, 3, 601, 5) * 3.4); if (u >= 1) continue; const d = v0 * (1 - (1 - u) ** 2.4) * z; ctx.globalAlpha = 1 - u * u; const w = (k % 4 ? 1.2 : 2) * z; R(ex + Math.cos(a) * d, pecho + Math.sin(a) * d * 0.75 + u * u * 34 * z, w, w, ["#ffffff", "#ffe066", col][k % 3]); } }
      ctx.globalCompositeOperation = "source-over";
      if (s > 0.8 && s < 12) { // el rótulo
        const a = suave((s - 0.8) / 0.5) * (1 - suave((s - 10) / 1.6)), n = Math.round(Math.min(W / 13, Math.max(20, 9 * z)) * (1 + 0.5 * (1 - suave((s - 0.8) / 0.45)))); ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.lineJoin = "round"; const yy = Math.max(n * 2.6, pecho - 40 * z); ctx.font = `900 ${n}px sans-serif`; ctx.lineWidth = n * 0.22; ctx.strokeStyle = "#160810"; const txt = C.pieza[1].toUpperCase(); ctx.strokeText(txt, ex, yy); ctx.fillStyle = "#ffd23f"; ctx.fillText(txt, ex, yy); ctx.font = `700 ${Math.round(n * 0.45)}px sans-serif`; ctx.lineWidth = n * 0.14; const t2 = `Pieza ${equipoEmp(estado)} de ${PIEZAS_EMP.length} del Emperador`; ctx.strokeText(t2, ex, yy + n * 0.72); ctx.fillStyle = "#ffffff"; ctx.fillText(t2, ex, yy + n * 0.72); }
      ctx.restore();
    }
    let segEq = 0, equipoYa = equipoEmp(estado); const equipa = () => { const n = equipoEmp(estado); if (EMP) EMP.rol = n ? `Líder del planeta · equipo ${n} de ${PIEZAS_EMP.length}: ${PIEZAS_EMP[n - 1][1]}` : "Líder del planeta"; if (n > equipoYa && EMP) { EMP.brilla = reloj; EMP.dice = null; EMP.charla = 26; DICHOS.push([reloj + 11, EMP, "Me queda perfecto"], [reloj + 14, EMP, "¿Mañana qué me traéis?"]); const I = incursion(); (I?.van || []).forEach((p, i) => { p.charla = 18; DICHOS.push([reloj + 2.5 + i * 0.7, p, ["¡Ooooh!", "¡Larga vida!", "¡Cómo brilla!", "Yo quería uno", "¡Qué pasada!"][i % 5]]); }); } equipoYa = n; }; equipa();
    function rotuloCueva(ctx, pant, W, H, z, t) { if (!CUEVA || z < 1) return; const [x, y] = pant(CUEVA.x, CUEVA.y); if (x < -90 * z || x > W + 90 * z || y < -40 * z || y > H + 90 * z) return; const I = incursion(), dentro = I?.fase === "ida" && I.h > 13.8;
      if (dentro) { ctx.save(); ctx.globalCompositeOperation = "lighter"; const f = Math.max(0, Math.sin(t * 5.3) * Math.sin(t * 2.1)); ctx.globalAlpha = 0.25 + 0.6 * f; const q = 17 * z; ctx.drawImage(halo(Math.floor(t / 3) % 2 ? "#ff9a3a" : "#5fe8ff"), x - q, y - 12 * z - q, q * 2, q * 2); ctx.restore(); } // fogonazos dentro
      if (z >= 1.3) cartel(ctx, x, y - 66 * z, dentro ? `🔦 Incursión · ${Math.floor(I.u * 100)} %` : "🕳️ Cueva perdida", z, dentro ? I.u : null, "#7af0ff"); }
    // ── 🎙️ el presidente: dos mítines al día (12:00 y 20:00, media hora). Sube a la tarima, los vecinos se acercan y el Emperador opina ──
    const PRESI = TRIB ? gente.find((p) => p.apuntado && p.oficio === "presidente") || null : null; if (PRESI) PRESI.escala = 1.08;
    const mitin = () => { const h = horaAhora(); return Boolean(PRESI) && !LLEGADA && ((h >= 12 && h < 12.5) || (h >= 20 && h < 20.5)) && !faseAtaque() && !(clima().tipo === "lluvia" && !clima().pedido); };
    const DISCURSO = ["¡Vecinos y vecinas del planeta!", "Hoy vengo a prometer cosas", "¡Una casa para cada uno!", "¡Y pan caliente dos veces al día!", "El Emperador tiene corona…", "…¡pero yo tengo corbata!", "¡Defenderemos la plaza!", "Yo dirigiré. Desde lejos", "¡Una nave en cada garaje!", "¿Que quién va a pagarlo?", "Siguiente pregunta", "¡Gracias, gracias!"], RESPUESTA = ["¡Bravo!", "¿Y las obras, para cuándo?", "¡Presidente!", "Eso dijo ayer", "¡Más pan!", "👏👏👏", "¿Quién le ha votado?", "¡Bien dicho!"], CELOS = ["¿Y ese quién es?", "Aquí mando yo", "Bonita corbata. ¿Y la corona?", "Que hable. Que hable…"];
    function discursea(p) { // true = ya está movido
      const atras = TRIB.y - 18, arriba = TRIB.y - 9, va = (y) => { const dx = haciaX(TRIB.x, p.x, PW), dy = y - p.y, d = Math.hypot(dx, dy), m = d > 0 ? Math.min(1, 9 * DTP / d) : 0; p.x = envolver(p.x + dx * m, PW); p.y += dy * m; return d < 0.4; };
      if (!mitin()) { if (!p.sube) return false; p.estado = "anda"; p.tarea = "baja de la tribuna"; p.icono = "👋"; if (va(atras)) { p.sube = false; p.clave = null; p.estado = "tarea"; p.espera = 1; p.dice = "¡Gracias por venir!"; p.hasta = reloj + 3; } return true; }
      p.job = null; p.carga = null; p.charla = Math.max(p.charla, 6); if (reloj <= 0.5) { p.x = TRIB.x; p.y = arriba; p.sube = true; }
      if (!p.sube) { if (!ponte(p, TRIB.x, atras, "va a dar un discurso", "🎙️", "tribuna")) return false; p.sube = true; }
      p.tarea = "da un discurso"; p.icono = "🎙️"; if (!va(arriba)) { p.estado = "anda"; return true; } p.estado = "tarea"; p.ruta = null; p.va = null;
      const k = Math.floor(reloj / 5), u = reloj % 5; p.dir = Math.sin(reloj * 0.7) > 0 ? 1 : -1; if (p.linea !== k) { p.linea = k; p.dice = DISCURSO[k % DISCURSO.length]; p.hasta = reloj + 3.6; }
      if (u > 3.4 && p.aplauso !== k) { p.aplauso = k; const pub = gente.filter((q) => q !== p && q.apuntado && /presidente|aplaude|discurso/.test(q.tarea || "") && q.estado === "tarea"); if (pub.length) { const q = pub[(p.r() * pub.length) | 0]; q.dice = RESPUESTA[(p.r() * RESPUESTA.length) | 0]; q.hasta = reloj + 2.2; }
        if (k % 4 === 2) { const E = gente.find((q) => q.id === "emperador"); if (E) { E.dice = CELOS[(k >> 2) % CELOS.length]; E.hasta = reloj + 3; } } }
      return true;
    }
    function tribuna(ctx, x, y, z, t) { // tarima, alfombra, banderas al viento y atril con micrófonos. El atril va aparte (lo dibuja «atril», delante del presidente)
      const R = (a, b, w, h, k) => { ctx.fillStyle = k; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); };
      R(-26, 4, 56, 4, "rgba(10,6,24,.3)"); R(-27, -14, 54, 20, "#160f22"); R(-26, -13, 52, 14, "#b98a58"); for (let k = 0; k < 7; k++) { R(-26, -13 + k * 2, 52, 0.6, "#8a6038"); R(-26, -12.4 + k * 2, 52, 0.4, "#dcb27c"); for (let q = 0; q < 4; q++) R(-26 + ((k * 7 + q * 14) % 52), -13 + k * 2, 0.6, 2, "#7a5230"); }
      R(-9, -13, 18, 14, "#2c3f8c"); R(-9, -13, 1.2, 14, "#ffd23f"); R(7.8, -13, 1.2, 14, "#ffd23f"); for (let k = 0; k < 9; k++) R(-7 + (k * 5) % 14, -12 + k * 1.4, 1, 0.6, "#4560b8"); // alfombra
      R(-26, 1, 52, 4, "#6e4a2c"); R(-26, 1, 52, 0.8, "#e8c48c"); for (let k = 0; k < 13; k++) R(-26 + k * 4, 1.8, 0.6, 3.2, "#4a3020"); for (let k = 0; k < 6; k++) { const a = -24 + k * 8.2; R(a, 1.6, 7, 1, k % 2 ? "#ffc64f" : "#46308a"); R(a + 1, 2.6, 5, 1, k % 2 ? "#f0a92f" : "#38256f"); R(a + 2.4, 3.6, 2.2, 0.8, k % 2 ? "#c9861c" : "#2b1b57"); } // frente con guirnalda de tela
    }
    function banderaTrib(ctx, x, y, z, t, lado) { const R = (a, b, w, h, k) => { ctx.fillStyle = k; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); };
      R(-3, -1, 6, 2, "#160f22"); R(-2.4, -1.6, 4.8, 2, "#d4af37"); R(-1, -33, 2.4, 33, "#160f22"); R(-0.6, -32, 1.6, 31, "#c9ccd8"); R(-0.6, -32, 0.6, 31, "#ffffff"); R(-1.4, -35, 3, 3, "#ffd23f"); R(-1.4, -35, 1.2, 1.2, "#fff6c8");
      for (let k = 0; k < 13; k++) { const o = Math.sin(t * 2.8 - k * 0.5 + lado) * 1.1 * (k / 13), a = lado > 0 ? 1 + k : -2 - k, luz = Math.sin(t * 2.8 - k * 0.5 + lado); R(a, -32 + o, 1.05, 11, "#160f22"); const c = k < 6 ? ["#2b1b57", "#46308a"] : k === 6 ? ["#0f8f8a", "#22c4ba"] : ["#f0a92f", "#ffd06a"]; R(a, -31.4 + o, 1.05, 9.8, c[luz > 0.4 ? 1 : 0]); R(a, -31.4 + o, 1.05, 0.7, "rgba(255,255,255,.28)"); // bandera propia del planeta: mitad noche, mitad día, y en medio el planeta con su anillo (ni país ni causa: 23-12-2026)
        if (k === 1 || k === 3) R(a, (k === 1 ? -29.4 : -24.4) + o, 1.05, 1, "#ffffff"); const q = Math.abs(k - 6), al = [3.2, 3, 2.2][q]; if (al) { R(a, -26.6 - al + o, 1.05, al * 2, "#120c20"); R(a, -26.6 - al + 0.6 + o, 1.05, al * 2 - 1.2, k < 6 ? "#ffffff" : "#d6f6ff"); } if (q <= 4) R(a, -27 + (k - 6) * -0.35 + o, 1.05, 1, "#ff5a8a"); } }
    function atril(ctx, x, y, z, t) { const R = (a, b, w, h, k) => { ctx.fillStyle = k; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); };
      R(-6, 0, 13, 1.4, "rgba(10,6,24,.35)"); R(-5.6, -8.6, 11.2, 9.2, "#160f22"); R(-5, -8, 10, 8, "#7a4a26"); R(-5, -8, 1.4, 8, "#a86c3c"); R(3.8, -8, 1.2, 8, "#553218"); R(-6.6, -10, 13.2, 2.4, "#160f22"); R(-6, -9.6, 12, 1.6, "#b0743e"); R(-6, -9.6, 12, 0.6, "#e0aa6c");
      R(-3, -6.6, 6, 5, "#160f22"); R(-2.6, -6.2, 2.7, 4.2, "#2b1b57"); R(0, -6.2, 2.6, 4.2, "#f0a92f"); R(-1.2, -5.6, 2.4, 3, "#ffffff"); R(-1.6, -5, 3.2, 1.8, "#ffffff"); R(0.4, -5, 1.2, 1.8, "#d6f6ff"); R(-2.3, -4.2, 4.6, 0.7, "#ff5a8a"); // el emblema del planeta, como en la bandera
      for (const a of [-3, 2.4]) { R(a, -12, 0.7, 2.6, "#160f22"); R(a - 0.6, -13.6, 1.9, 1.9, "#160f22"); R(a - 0.3, -13.3, 1.2, 1.2, "#9aa2b8"); } }
    // los aliens entrenan de 9 a 21: los 3 primeros disparan a muñecos del Emperador y el resto desfila delante de las naves
    const BLANCO = (k) => [30 - k * 4, 78 + k * 19], TIRADOR = (k) => [-44 + k * 4, 78 + k * 19];
    function entrena(p) {
      const V = invasion(), hh = horaAhora(); if (!V || V.fase !== "cuenta" || hh < 9 || hh >= 21) { if (p.marcha) { p.marcha = false; p.estado = "tarea"; p.espera = 1; } return false; }
      const A = LUGARES.aliens, k = +p.id.slice(5), tira = k < 3, [dx, dy] = tira ? TIRADOR(k) : [-58 + (k - 3) * 12, -60], x = A.x + dx, y = A.y + dy, ido = p.x - x;
      if (!p.marcha) {
        if (Math.hypot(ido, p.y - y) > 3 && reloj > 0.5) { if (p.estado !== "anda" || p.va !== "entrena") { const q = recorrido(p.x, p.y, x, y); p.ruta = q || [[x, y]]; [p.tx, p.ty] = p.ruta.shift(); p.estado = "anda"; p.va = "entrena"; p.tarea = "va a entrenar"; p.icono = ""; } return false; }
        p.marcha = true; p.ruta = null; p.va = null; p.x = x; p.y = y; p.t0 = reloj;
      }
      if (tira) { p.estado = "tarea"; p.dir = 1; p.tarea = "dispara a un muñeco del Emperador"; p.icono = "🎯"; }
      else { const q = ((reloj - p.t0) * 8) % 160, m = q < 80 ? q : 160 - q; p.estado = "anda"; p.x = x + m; p.y = y; p.dir = q < 80 ? 1 : -1; p.tarea = "desfila con su escuadrón"; p.icono = "🥁"; }
      if (!(p.dice && reloj < p.hasta) && p.r() < 0.0008) { p.dice = ["¡Un, dos! ¡Glorp, zib!", "¡Al de la corona!", "Queda poco…", "¡Más naves!"][(p.r() * 4) | 0]; p.hasta = reloj + 3; }
      return true;
    }
    // ── 🛒 los mercaderes ── uno del Sol y otro de la Luna, con tres animales cargados. Van a su paso por el camino hasta la plaza del
    // palacio, montan su puesto junto a la avenida 6 minutos, los vecinos hacen cola y compran, y se vuelven (6 más en su campamento).
    // Por el reloj: todos ven lo mismo. Nadie los atraviesa (DIN: lo que se mueve y también estorba).
    const GENERO = [["una manzana", "🍎"], ["un paño rojo", "🧣"], ["una lámpara", "🏮"], ["un frasco azul", "🧪"], ["un collar", "📿"], ["un libro", "📕"]];
    const VIAS = ["dia", "noche"]; let DIN = [], cacheCar = { t: -1, v: [] };
    // sus rutas: del corral del campamento (fuera de los caminos, para no estorbar) a la plaza del palacio, y del puesto al corral
    const RUTA_M = {}; for (const id of VIAS) { const via = RED[id]?.palacio, P0 = LUGARES.palacio; if (!via) continue; const lado = haciaX(LUGARES[id].x, P0.x, PW) > 0 ? 1 : -1, [cx, cy] = via[0]; let corral = null;
      for (let d = 44; d < 520 && !corral; d += 8) for (let g = 0; g < 28 && !corral; g++) { const a = g / 28 * 6.283, x = envolver(cx + Math.cos(a) * d, PW), y = cy + Math.sin(a) * d * 0.8; let ok = true; for (let u = -36; u <= 36 && ok; u += 6) for (let w = -14; w <= 12 && ok; w += 5) if (!andable(envolver(x + u, PW), y + w) || CAMINOS.tiles[Math.floor((y + w) / T) * MW + envolver(Math.floor((x + u) / T), MW)]) ok = false; if (ok && caminoLibre(x, y + 9, cx, cy)) corral = { x, y }; }
      corral ||= { x: cx, y: cy + 20 }; const S = { x: envolver(P0.x + lado * 38, PW), y: P0.y + 48 }, casa = [[corral.x, corral.y + 9, 1], ...[1, 2, 3].map((i) => [envolver(corral.x + (i - 2) * 22, PW), corral.y - 3, 1])], plaza = [[S.x, S.y - 5, 1], ...[13, 51, 93].map((q) => [envolver(P0.x + lado * q, PW), P0.y + 78, -lado])];
      const ida = [casa[0].slice(0, 2), ...recorta([...via].reverse(), 16).reverse()], vuelta = [plaza[0].slice(0, 2), [S.x, P0.y + PLANO.palacio.av], ...recorta([...via].reverse(), 40), casa[0].slice(0, 2)]; RUTA_M[id] = { ida, vuelta, L1: largoDe(ida), L2: largoDe(vuelta), casa, plaza, corral, puesto: S }; }
    if (pint) pint.tapa = (x, y) => enCementerio(x, y) || enCorral(x, y);
    const enCorral = (x, y) => VIAS.some((id) => RUTA_M[id] && Math.abs(distX(x, RUTA_M[id].corral.x, PW)) < 42 && y > RUTA_M[id].corral.y - 26 && y < RUTA_M[id].corral.y + 18);
    function corral(ctx, c, x, y, z) { // tierra pisada, valla por detrás y por los lados, heno y abrevadero
      const R = (a, b, w, h, k) => { ctx.fillStyle = k; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); };
      R(-37, -13, 74, 25, "rgba(90,62,36,.38)"); for (let k = 0; k < 46; k++) R(-36 + hash3(k, 1, 311, 3) * 70, -12 + hash3(k, 2, 311, 3) * 22, 2, 1, k % 2 ? "rgba(140,104,62,.6)" : "rgba(58,38,22,.5)");
      for (const b of [-19.5, -16]) { R(-38, b - 0.4, 77, 2, "#1a1020"); R(-38, b, 77, 1.2, "#a8743a"); R(-38, b, 77, 0.4, "#d9a862"); } for (let a = -38; a <= 38; a += 12.6) { R(a - 0.4, -22.4, 2.8, 11, "#1a1020"); R(a, -22, 2, 10.2, "#8a5a2b"); R(a, -22, 0.7, 10.2, "#c08a4a"); }
      for (const a of [-38, 37]) for (const b of [-12, -2]) { R(a - 0.4, b - 6.4, 2.6, 9, "#1a1020"); R(a, b - 6, 1.8, 8.4, "#8a5a2b"); }
      R(24, -13, 11, 6, "#1a1020"); R(24.5, -12.5, 10, 5, "#e0b84a"); R(24.5, -12.5, 10, 1, "#ffe08a"); for (let k = 0; k < 6; k++) R(25 + k * 1.6, -11 + (k % 3), 1, 2, "#b8902a"); R(-35, -12, 13, 5, "#1a1020"); R(-34.5, -11.5, 12, 4, "#7a5230"); R(-33.5, -11.5, 10, 2, "#5ab8e8"); R(-33 + Math.sin(reloj) * 1.5, -11.2, 4, 0.6, "#d8f4ff");
    }
    function caravanas() {
      if (cacheCar.t === reloj) return cacheCar.v; const A = faseAtaque(), out = [];
      if (franja() !== "dormir" && !(A && A.fase === "ataque")) VIAS.forEach((idA, n) => { const v = RUTA_M[idA]; if (!v) return;
        const VEL = 9, PARA = 360, d1 = v.L1 / VEL, d2 = v.L2 / VEL, ciclo = d1 + d2 + 2 * PARA, T1 = (hora != null ? hora * 3600 + reloj : horaDe() * 3600) + n * (d1 + PARA) * 0.9, s0 = T1 % ciclo, vuelve = s0 >= d1 + PARA, s1 = vuelve ? s0 - d1 - PARA : s0, dura = vuelve ? d2 : d1, anda = s1 < dura, linea = vuelve ? v.vuelta : v.ida, L0 = vuelve ? v.L2 : v.L1, cab = Math.min(L0, s1 * VEL), tau = s1 - dura;
        const C = { n, cara: idA, visita: Math.floor(T1 / ciclo) * 2 + n, anda: anda || tau < 7, vuelve, queda: PARA - tau, puesto: !vuelve && tau >= 7 ? { ...v.puesto, monta: Math.max(0, Math.min(1, (tau - 7) / 8, (PARA - 2 - tau) / 8)) } : null, corral: v.corral, bichos: [] };
        for (let i = 0; i < 4; i++) { const de = (vuelve ? v.plaza : v.casa)[i], a2 = (vuelve ? v.casa : v.plaza)[i], s3 = cab - i * 15; let [x, y, d] = enLinea(linea, Math.max(0, s3));
          const va = (p, q, k) => { const f = k * k * (3 - 2 * k); d = haciaX(q[0], p[0], PW) >= 0 ? 1 : -1; x = envolver(p[0] + haciaX(q[0], p[0], PW) * f, PW); y = p[1] + (q[1] - p[1]) * f; };
          if (anda && s3 < 0) va(de, linea[0], cab / (i * 15)); else if (!anda) { va([x, y], a2, Math.min(1, tau / 7)); if (tau >= 7) d = a2[2]; } // sale del corral uno detrás de otro; al llegar, cada uno a su sitio
          if (i) C.bichos.push({ x, y, d, i }); else Object.assign(C, { x, y, d }); }
        out.push(C); });
      cacheCar = { t: reloj, v: out }; return out;
    }
    const MERCADERES = VIAS.map((id, n) => ({ id: `mercader${n}`, mercader: n + 1, nombre: n ? "Mercader de la Luna" : "Mercader del Sol", rol: "Va de pueblo en pueblo con su carga", pal: n ? { h: "#2a2438", p: "#c8b8ff", c: "#4a3a8a", a: "#9be8ff" } : { h: "#3b2a1e", p: "#c49a74", c: "#b5652a", a: "#ffd23f" }, gorro: n ? "gorra" : "paja", x: LUGARES[id].x, y: LUGARES[id].y + 40, casa: [LUGARES[id].x, LUGARES[id].y + 40], radio: 5, lugar: id, especial: true, frases: ["¡Género fresco!", "¡Lo mejor de las dos caras!", "¡Barato, barato!", "Hoy tengo cosas del Oasis", "Mis animales comen más que yo"] }));
    gente.push(...MERCADERES);
    function mueveMercaderes(dt) { // los coloca según el reloj y apunta lo que estorba
      const L = caravanas(); DIN = []; for (const m of MERCADERES) { const C = L.find((c) => c.n === m.mercader - 1); m.oculto = !C; if (!C) continue; m.x = C.x; m.y = C.y; m.dir = C.puesto ? 1 : C.d; m.estado = C.anda ? "anda" : "tarea"; m.tarea = C.puesto ? "vende en su puesto" : C.anda ? (C.vuelve ? "vuelve a su campamento" : "va al palacio a vender") : "carga los animales"; m.icono = C.puesto ? "🛒" : "🧺";
        DIN.push({ x: m.x, y: m.y, a: 5, b: 3, q: m }); for (const b of C.bichos) DIN.push({ x: b.x, y: b.y - 1, a: 8, b: 3.5 }); if (C.puesto) DIN.push({ x: C.puesto.x, y: C.puesto.y + 1, a: 16, b: 4 }); }
      for (const [a, b] of fogatas()) DIN.push({ x: a, y: b, a: 10, b: 4.5 });
    }
    // 🔥 las hogueras de la comida y de la fiesta: dónde están ahora (se pintan entre la gente y nadie las pisa)
    const FOGATAS = [LUGARES.dia, LUGARES.noche, LUGARES.palacio].map((L) => [L.x, L.y + (L === LUGARES.palacio ? 30 : 32)]), fogatas = () => { const f = franja(); return f === "comida" || f === "fiesta" ? FOGATAS : []; };
    const estorbo = (x, y, p) => { for (const o of DIN) if (o.q !== p && Math.abs(y - o.y) < o.b && Math.abs(distX(x, o.x, PW)) < o.a) return o; return null; };
    const COLA = [[-9, 9], [0, 10], [9, 9], [-13, 19], [-3, 20], [7, 19]], VENDE = {}; // 3 comprando y 3 esperando
    function compra(p) { // en la cola del puesto: llega, espera su turno, mira, regatea, paga y se lo lleva; true = ya está movido
      const Q = p.cola, C = caravanas().find((c) => c.n === Q.n), A = faseAtaque(); if (!C?.puesto || C.visita !== Q.visita || C.queda < 12 || (A && A.fase !== "reparar") || p.caido) { p.cola = null; p.clave = null; p.estado = "tarea"; p.espera = 1; return false; }
      const sitios = (VENDE[C.visita] ||= []); if (Q.s >= 3) { const l = [0, 1, 2].find((k) => !sitios[k]); if (l != null) { sitios[Q.s] = null; sitios[l] = p; Q.s = l; Q.f = 0; } }
      const [a, b] = COLA[Q.s], m = MERCADERES[C.n]; if (!ponte(p, envolver(C.puesto.x + a, PW), C.puesto.y + b, Q.s < 3 ? p.clave === "cola" + Q.s && Q.f ? p.tarea : "mira el género" : "espera su turno", Q.s < 3 ? "👀" : "⏳", "cola" + Q.s)) return false;
      p.dir = a > 0 ? -1 : 1; if (Q.s >= 3) return true; if (!Q.f) { Q.f = 1; Q.t = reloj + 3 + p.r() * 3; Q.cosa = (p.r() * GENERO.length) | 0; }
      const g = GENERO[Q.cosa]; if (Q.f === 1) { p.tarea = "mira el género"; p.icono = "👀"; } else if (Q.f === 2) { p.tarea = `regatea por ${g[0]}`; p.icono = "💬"; } else { p.tarea = `compra ${g[0]}`; p.icono = "🪙"; p.paga = Math.max(0, 1 - (Q.t - reloj) / 1.4); p.pagaA = [m.x, m.y]; }
      if (reloj < Q.t) return true;
      if (Q.f === 1) { Q.f = 2; Q.t = reloj + 5; p.dice = [`¿Cuánto por ${g[0]}?`, `¿Me dejas ${g[0]} más barato?`, `¡Qué bonito! ¿Es ${g[0]}?`][(p.r() * 3) | 0]; p.hasta = reloj + 2.4; m.dice = ""; DICHOS.push([reloj + 2.6, m, ["Tres monedas, y es un regalo", "Para ti, dos monedas", "¡Me arruinas! Venga, vale", "Última que me queda"][(p.r() * 4) | 0]]); }
      else if (Q.f === 2) { Q.f = 3; Q.t = reloj + 1.4; }
      else { p.paga = null; sitios[Q.s] = null; p.cola = null; p.clave = null; p.compro = C.visita; p.lleva = { i: Q.cosa, hasta: reloj + 45 }; p.dice = ["¡Trato hecho!", "¡Me encanta!", "Gracias, buen viaje"][(p.r() * 3) | 0]; p.hasta = reloj + 2.4; p.estado = "tarea"; p.tarea = `enseña ${g[0]}`; p.icono = g[1]; p.espera = 3; }
      return true;
    }
    function ponteEnCola(p) { // ¿hay puesto abierto cerca y sitio en la cola?
      if (p.cola || p.vela || p.job || p.carga || p === REPARTE || p.especial) return false; const C = caravanas().find((c) => c.puesto && c.puesto.monta >= 1 && c.queda > 60 && p.compro !== c.visita && Math.hypot(distX(p.x, c.x, PW), p.y - c.y) < 260); if (!C) return false;
      const q = (VENDE[C.visita] ||= []), l = [0, 1, 2, 3, 4, 5].find((k) => !q[k]); if (l == null) return false; q[l] = p; p.cola = { n: C.n, visita: C.visita, s: l, f: 0, t: 0 }; p.ruta = null; p.va = null; return true;
    }
    function cosita(ctx, i, x, y, z) { // lo que se vende, de 5 px
      const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); }; R(-0.5, -0.5, 5, 5, "#120c20");
      if (i === 0) { R(0, 1, 4, 3, "#e0304a"); R(0, 1, 1, 1, "#ff8a9a"); R(2, 0, 1, 1, "#5fbf4f"); } else if (i === 1) { R(0, 0, 4, 4, "#c42a3f"); R(0, 0, 4, 1, "#ff6a7a"); R(0, 3, 4, 1, "#ffd23f"); } else if (i === 2) { R(1, 0, 2, 1, "#d4af37"); R(0, 1, 4, 2, "#ffe08a"); R(1, 1, 2, 2, "#ffffff"); R(0, 3, 4, 1, "#d4af37"); }
      else if (i === 3) { R(1, 0, 2, 1, "#c9a46a"); R(0, 1, 4, 3, "#3f8fff"); R(1, 1, 1, 1, "#c8e8ff"); } else if (i === 4) { R(0, 0, 4, 4, "#3a2a4a"); R(0, 0, 1, 3, "#ffd23f"); R(3, 0, 1, 3, "#ffd23f"); R(1, 3, 2, 1, "#5af0ff"); } else { R(0, 0, 4, 4, "#8a2c3a"); R(3, 0, 1, 4, "#f4f0e4"); R(1, 1, 1, 1, "#ffd23f"); }
    }
    function puesto(ctx, C, x, y, z) { // mostrador con género, toldo a rayas y dos farolillos; se monta y se recoge en 8 segundos
      const m = C.puesto.monta, R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); }, dia = C.cara === "dia", c1 = dia ? "#e8842a" : "#6a4ac8", c2 = "#f4ecd8", al = 20 * Math.min(1, m * 2);
      R(-17, 0, 36, 4, "rgba(10,6,24,.32)"); for (const a of [-16, 14]) { R(a - 0.5, 2 - al, 2.6, al, "#1a1020"); R(a, 2 - al, 1.5, al, "#a8743a"); R(a, 2 - al, 0.5, al, "#e0b070"); }
      R(-15.5, -5.5, 31, 8, "#1a1020"); R(-15, -5, 30, 3, "#d9a862"); R(-15, -5, 30, 0.8, "#f4d090"); R(-15, -2, 30, 4, "#8a5a2b"); for (let k = -15; k < 15; k += 5) R(k, -2, 0.7, 4, "#5a3a1a"); R(-9, -2, 18, 3, c1); R(-9, -2, 18, 0.7, "rgba(255,255,255,.35)"); // mostrador con su paño
      if (m > 0.4) for (let k = 0; k < 6; k++) { const n2 = C.queda / 360 > k * 0.12; if (n2) cosita(ctx, k, x + (-13.5 + k * 4.7) * z, y - 8.4 * z, z * 0.85); }
      if (m > 0.5) { const w = Math.round(38 * Math.min(1, (m - 0.5) * 2)); R(-19, -24.5, w, 7.5, "#1a1020"); for (let k = 0; k < w - 1; k += 4) { const c = (k / 4) % 2 ? c2 : c1; R(-18.5 + k, -24, Math.min(4, w - 1 - k), 5.5, c); R(-18.5 + k, -24, Math.min(4, w - 1 - k), 1, "rgba(255,255,255,.4)"); R(-18 + k, -18.6, Math.min(3, w - 1 - k), 1.6 + Math.sin(reloj * 2 + k) * 0.3, c); } R(-18.5, -19.5, w - 1, 1, "rgba(20,10,30,.25)"); }
      if (m >= 1) { ctx.save(); ctx.globalCompositeOperation = "lighter"; for (const a of [-15, 15]) { const q = (7 + Math.sin(reloj * 5 + a) * 0.6) * z; ctx.globalAlpha = 0.5; ctx.drawImage(halo("#ffb23f"), x + a * z - q, y - 14 * z - q, q * 2, q * 2); } ctx.restore(); for (const a of [-16, 14]) { R(a - 0.4, -16.4, 3, 3.6, "#1a1020"); R(a, -16, 2.2, 2.8, "#ffd76b"); } }
    }
    const papelEnAtaque = (p, A) => {
      if (caidos()?.lista.some((c) => c.nombre === p.nombre) && p.apuntado && A.fase !== "reparar") return "defiende"; // cae peleando
      if (A.invasion && A.fase === "reparar" && (horaAhora() >= 21 || horaAhora() < 9)) return null; // Nochevieja: se celebra y se duerme; se repara de día
      if (p.oficio === "boticaria" && A.fase === "reparar") return "cura"; // la boticaria acude a curar vaya donde vaya el ataque
      if (p === PRESI && A.fase !== "reparar" && p.lugar === A.lugar) return "esconde"; // «yo dirigiré. Desde lejos»
      if (p.lugar !== A.lugar || p.especial || p.id === "emperador" || p.id === "forastero") return null;
      const los = gente.filter((q) => q.lugar === A.lugar && !q.especial && q.id !== "emperador" && q.id !== "forastero");
      const i = los.indexOf(p), n = los.length, k = (i + A.k) % Math.max(1, n);
      if (A.fase === "reparar") return k < 2 && n >= 4 ? "herido" : (p.oficio === "curandero" || k === 2) ? "cura" : "repara";
      if (p.oficio === "heredero") return "esconde"; // «que luchen los demás»
      return ["imperial", "guardia", "mercenario", "cazador", "superheroe"].includes(p.oficio) || k % 2 === 0 ? "defiende" : "esconde";
    };
    // constructores: los más cercanos a cada obra en marcha (4, y hasta 8 cuando hay muchos)
    for (const o of enObras) {
      const libres = gente.filter((p) => !p.especial && !p.oficio && !p.construye && p.id !== "emperador" && p.id !== "forastero")
        .sort((a, b) => Math.hypot(distX(a.x, o.x, PW), a.y - o.y) - Math.hypot(distX(b.x, o.x, PW), b.y - o.y)).slice(0, Math.min(8, Math.max(4, Math.ceil(N_OBR / 4))));
      for (const p of libres) p.construye = o;
    }
    // la muralla la levantan los albañiles y los constructores: cogen una piedra del montón, la llevan y la colocan
    if (HOY_T) for (const p of gente.filter((q) => /^h\d+$/.test(q.id) && q.lugar === "palacio" && !q.nino && !q.oficio && (!q.trabajo || q.trabajo.oficio === "albanil")).slice(0, Math.min(18, Math.max(10, N_OBR)))) p.murador = true;
    // la cuadrilla del palacio: 4 canteros que de 9 a 20 h no paran (piedra del montón → al hombro → a la muralla), para que siempre se vea obra
    if (HOY_T && hora == null) [["#8a5a2b", "#e0b48c", "#b5532a"], ["#1a1410", "#a8744f", "#3d6b4a"], ["#c9a94a", "#f0d2b8", "#2f4f7f"], ["#3b2a1e", "#c49a74", "#6a2c70"]].forEach(([h, p, c], k) => { const P0 = LUGARES.palacio, x = P0.x - 12 + k * 8, y = P0.y + 40; gente.push({ id: `cantero${k}`, cantero: k + 1, nombre: ["Bruno", "Tello", "Greta", "Iria"][k], rol: "Cuadrilla de la muralla", pal: { h, p, c, a: "#ffd23f" }, gorro: "minero", x, y, casa: [x, y], radio: 10, lugar: "palacio", especial: true, lento: 1.15, frases: ["¡Otra piedra!", "Esta pesa, ¿eh?", "Derecha, derecha… ¡ahí!", "¿Hoy cuántos tramos llevamos?", "De aquí no pasa ni un bicho"] }); });
    function cantea(p) { // true = ya está movido
      const m = tajo(), A = faseAtaque(), P0 = LUGARES.palacio; if (!m || (A && A.fase !== "reparar")) { p.carga = null; p.mj = null; if (p.oculto) return true; if (ponte(p, p.casa[0], p.casa[1], "ha terminado por hoy", "🥾", "casa")) p.oculto = true; return p.estado !== "anda"; }
      if (p.oculto) { p.oculto = false; p.mj = null; } if (!p.mj) { p.mj = p.cantero % 2 ? "coge" : "pone"; p.carga = p.mj === "pone" ? "piedra" : null; p.t2 = 0; if (reloj < 1) { const [ax, ay] = acopio(m); p.x = envolver(ax - 10 + p.cantero * 5, PW); p.y = ay + 6; } }
      const [ax, ay] = acopio(m), dn = Math.hypot(haciaX(ax, m.x, PW), ay - m.y) || 1, s0 = p.cantero / 5, lleva = p.mj === "pone";
      const X = lleva ? envolver(m.x + m.bx * s0 + haciaX(ax, m.x, PW) / dn * 8, PW) : envolver(ax - 12 + p.cantero * 5, PW), Y = lleva ? m.y + m.by * s0 + (ay - m.y) / dn * 8 + (ay < m.y ? -3 : 3) : ay + 4 + (p.cantero % 2) * 3;
      if (!ponte(p, X, Y, p.t2 ? p.tarea : lleva ? "coloca la piedra" : "levanta una piedra", lleva ? "🧱" : "🪨", p.mj + (tajo() ? HECHOS + Math.floor(ritmo()) : ""))) { if (p.estado === "anda") p.tarea = lleva ? "lleva una piedra a la muralla" : "va a por otra piedra"; return false; }
      if (!p.t2) { p.t2 = reloj + (lleva ? 4 + p.r() * 4 : 1.3); if (lleva) { p.carga = null; p.tarea = ["coloca la piedra", "martillea la junta", "echa argamasa y la coloca"][(p.r() * 3) | 0]; } } if (lleva) p.dir = haciaX(m.x + m.bx / 2, p.x, PW) > 0 ? 1 : -1;
      if (reloj >= p.t2) { p.t2 = 0; p.mj = lleva ? "coge" : "pone"; p.carga = lleva ? null : "piedra"; } return true;
    }
    // niños: cuando las casas del barrio ya son cabañas, salen a jugar (uno por cada dos cabañas, hasta 8)
    const cabanas = obras.filter((o) => o.tipo === "cabana");
    for (let i = 0; i < Math.min(8, Math.floor(cabanas.length / 2)); i++) {
      const o = cabanas[i * 2], rr = rng(semilla * 7 + i * 131), pal = { h: PELOS[(rr() * PELOS.length) | 0], p: PIELES[(rr() * PIELES.length) | 0], c: ROPAS[(rr() * ROPAS.length) | 0], a: ROPAS[(rr() * ROPAS.length) | 0] };
      gente.push({ id: `nino${i}`, nombre: nombreInventado(rr), rol: "Niño del barrio", nino: true, escala: 0.7, pal, x: o.x + 10, y: o.y + 10, casa: [o.x + 10, o.y + 12], radio: 40, lugar: "palacio", lento: 1.5,
        tareas: [["juega a pillar", "🏃"], ["persigue a un trotador", "🐾"], ["salta en los charcos", "💦"], ["construye un castillo de arena", "🏰"], ["se esconde detrás de una casa", "🙈"]], frases: ["¡Pillado!", "¡No me pillas!", "¡Mira lo que he encontrado!", "¡Una más!", "¿Jugamos?"] });
    }
    // amigos: uno de cada cuatro habitantes tiene un amigo con el que va a todas partes. Pareja por sorteo, solo entre personajes inventados:
    // a la gente de verdad no se la empareja nunca sin que lo pidan los dos (estado.amores, turno/herramientas/planeta-amores.mjs)
    { const hab = gente.filter((p) => /^h\d+$/.test(p.id));
      for (let i = 0; i + 1 < hab.length; i += 2) { const x = hash3(i, 7, 81, semilla); if (x < 0.25) { const [a, b] = [hab[i], hab[i + 1]]; a.amigo = b; b.amigo = a; a.pareja = b.pareja = x < 0.1 && !a.apuntado && !b.apuntado; } }
      const deClave = (k) => gente.find((p) => p.apuntado && p.usuario && (p.red === "youtube" ? "yt:" : "") + p.usuario === k);
      for (const A of estado.amores || []) { const a = deClave(A.a), b = deClave(A.b); if (!a || !b) continue; for (const p of [a, b]) if (p.amigo && p.amigo !== a && p.amigo !== b) { p.amigo.amigo = null; p.amigo.pareja = false; } a.amigo = b; b.amigo = a; a.pareja = b.pareja = true; const hoyB = new Date().toLocaleDateString("sv"); a.casados = b.casados = A.tipo === "casados" || Boolean(A.boda && A.boda < hoyB); a.boda = b.boda = A.boda || null; } }
    // cumpleaños: a los 7 y a los 30 días de llegar (los apuntados), fiesta con globos por la tarde
    const BODA = (() => { const hoyB = new Date().toLocaleDateString("sv"); for (const p of gente) if (p.pareja && p.apuntado && p.boda === hoyB) return [p, p.amigo]; return null; })(); // el día que elige el creador
    const ALTAR = (() => { const c = obras.find((o) => o.tipo === "capilla"), P0 = LUGARES.palacio; return c ? { x: c.x, y: c.y + 14, capilla: true } : { x: P0.x, y: P0.y + 58 }; })(); // en la capilla y, si aún no hay, en la plaza
    const POR_LUGAR = {}; for (const p of gente) POR_LUGAR[p.lugar] = (POR_LUGAR[p.lugar] || 0) + 1;
    { const porNombre = new Map((estado.habitantes || []).filter((h) => h && h.trabajo && TRABAJO[h.trabajo.oficio]).map((h) => [h.nombre, h.trabajo]));
      const pide = estado.aspecto || {}; // lo que el creador pide para alguien (careta…), por su @ sin arroba
      for (const h of estado.habitantes || []) { const P2 = h && (pide[String(h.usuario || h.nombre || "").replace(/^@/, "").toLowerCase()] || {}), A2 = h && { careta: h.careta || P2.careta, mujer: h.mujer || P2.mujer, equipo: P2.equipo }; if (!A2 || (!A2.careta && !A2.mujer && !A2.equipo)) continue; const q = gente.find((g) => g.apuntado && g.nombre === h.nombre); if (q) Object.assign(q, A2); }
      for (const p of gente) { const tr = p.apuntado && porNombre.get(p.nombre); if (!tr) continue; p.trabajo = tr; p.rol = TRABAJO[tr.oficio].n; if (!p.gorro) p.gorro = TRABAJO[tr.oficio].gorro; } }
    for (const p of gente) if (p.apuntado && !p.oficio && (!p.trabajo || p.trabajo.oficio === "albanil")) { p.obrero = true; p.rol = (estado.habitantes || []).find((q) => q && q.nombre === p.nombre && q.oficio === "obrero")?.rol || "Constructor"; /* con su título si lo tiene: «Constructor Maestro» */ if (p.gorro && !p.trabajo) continue;
      // nadie sin trabajo. El casco, solo mientras está en su turno (norma del creador, 22-12-2026); fuera de él, su aspecto de siempre
      const suyo = p.sombrero2, enObra = () => (p.trabajo ? enTurno(p.trabajo.turno, horaAhora()) : franja() === "trabajo") && !faseAtaque();
      Object.defineProperty(p, "gorro", { get: () => (enObra() ? "minero" : undefined), configurable: true, enumerable: true }); Object.defineProperty(p, "sombrero2", { get: () => suyo && !enObra(), configurable: true, enumerable: true }); }
    for (const p of gente) if (p.apuntado) { p.palViva = p.pal; const h = (estado.habitantes || []).find((q) => q && q.nombre === p.nombre); if (h?.renacido) renace(p, h.renacido); }
    const NIGRO = gente.find((p) => p.apuntado && p.oficio === "nigromante") || null;
    const VECINO = estado.vecino?.nombre ? gente.find((p) => p.apuntado && p.nombre === estado.vecino.nombre) || null : null; if (VECINO) { VECINO.vecino = true; const f = estado.vecino.frase; VECINO.frases = f ? [f, f, f, "¡Hoy soy el vecino del día!"] : ["¡Hoy soy el vecino del día!", "¿Habéis visto mi estrella?"]; VECINO.charla = 2; }
    for (const p of gente) if (p.apuntado && p.desde != null) { const dias = (Number(estado.dia) || 1) - Number(p.desde); if ((dias === 7 || dias === 30) && !gente.some((q) => q.cumple)) p.cumple = dias; }
    for (const p of gente) { p.r = rng(hash3(p.x | 0, p.y | 0, 5, semilla) * 1e9); p.estado = "quieto"; p.espera = p.r() * 3; p.tarea = ""; p.dir = 1; p.fase = p.r() * 10; p.charla = 4 + p.r() * 20; p.dice = ""; p.hasta = 0; }

    // vida aunque haya poca gente: luciérnagas y espíritus de noche, naves y drones de día
    const bichos = [];
    for (let i = 0; i < 2400; i++) { const tx = r() * MW, ty = 8 + r() * (MH1 - 16), n = nocturnidad(tx | 0); bichos.push({ x: tx * T, y: ty * T, n, f: r() * 100 }); }
    let LLEGADA = null, EFECTO = null;
    const EXTRAS = []; // 🎒 lo que la página del directo pinta DENTRO del planeta (los turistas del chat y su nave): { x, y, encima, pinta(), rotulo() }. Vacío en el panel, la web y los vídeos: ahí el motor no cambia
    // el efecto del evento de la semana: en la web y el panel, todo el domingo que sale (hasta = ese día)
    if (estado.evento_activo?.efecto && new Date().toLocaleDateString("sv") <= estado.evento_activo.hasta) EFECTO = { tipo: estado.evento_activo.efecto, a: -1e9, b: 1e9 };
    const naves = [];
    for (let i = 0; i < 14; i++) naves.push({ y: (30 + r() * (MH1 - 60)) * T, v: (r() < 0.5 ? -1 : 1) * (40 + r() * 50), x0: r() * PW, tipo: i % 3, f: r() * 10 });
    const espiritus = [];
    for (let i = 0; i < 10; i++) espiritus.push({ cx: (NOCHE_X + (r() - 0.5) * MW * 0.4) * T, cy: (40 + r() * (MH1 - 80)) * T, R: 60 + r() * 140, v: 0.05 + r() * 0.08, f: r() * 10 });

    const rf = rng(semilla + 404), fauna = [], voladores = [], peces = [];
    // los animales no viven ni entran en las ciudades (22-12: una manada subida a la forja)
    const enCiudad = (x, y) => Object.keys(PLANO).some((id) => { const L = LUGARES[id], q = PLANO[id], dy = y - L.y; return Math.abs(distX(x, L.x, PW)) < q.W + 50 && dy > q.ofi - 120 && dy < q.av + 3.5 * FILA; });
    const sitio = (ok, intentos = 400) => { for (let k = 0; k < intentos; k++) { const tx = (rf() * MW) | 0, ty = 12 + ((rf() * (MH1 - 24)) | 0); if (ok(bioEn(mapa, tx, ty), nocturnidad(tx)) && !enCiudad(tx * T + 4, ty * T + 4)) return [tx * T + 4, ty * T + 4]; } return null; };
    const animal = (tipo, x, y, extra) => fauna.push({ tipo, x, y, casa: [x, y], dir: rf() < 0.5 ? 1 : -1, fase: rf() * 10, espera: rf() * 5, estado: "quieto", tx: x, ty: y, ...extra });
    // manadas: un guía que pasea y el resto que le sigue
    const manada = (tipo, n, ok, vel, radio) => { const c = sitio(ok); if (!c) return; const guia = { x: c[0], y: c[1], casa: c, tx: c[0], ty: c[1], espera: rf() * 6, vel, radio }; for (let i = 0; i < n; i++) animal(tipo, c[0] + (rf() - 0.5) * 30, c[1] + (rf() - 0.5) * 16, { guia, ox: (rf() - 0.5) * 36, oy: (rf() - 0.5) * 18 }); };
    for (let i = 0; i < 45; i++) manada("trotador", 3 + ((rf() * 5) | 0), (b, n) => n < 0.35 && (b === "arena" || b === "sal" || b === "oasis"), 7, 220);
    for (let i = 0; i < 35; i++) manada("ciervo", 2 + ((rf() * 4) | 0), (b, n) => n > 0.65 && (b === "arena" || b === "cristal"), 6, 160);
    for (let i = 0; i < 220; i++) { const c = sitio((b, n) => n < 0.3 && (b === "arena" || b === "roca" || b === "sal")); if (c) animal("lagarto", c[0], c[1]); }
    for (let i = 0; i < 160; i++) { const c = sitio((b, n) => n > 0.7 && (b === "pantano" || b === "arena")); if (c) animal("babosa", c[0], c[1]); }
    // crías: una de cada cuatro madres de las manadas lleva una pequeña detrás
    for (const a of fauna.filter((a) => (a.tipo === "trotador" || a.tipo === "ciervo") && a.guia)) if (hash3(a.x | 0, a.y | 0, 80, semilla) < 0.25) fauna.push({ tipo: a.tipo, x: a.x - 6, y: a.y + 2, casa: a.casa, dir: a.dir, fase: a.fase + 1, espera: 0, estado: "quieto", tx: a.x, ty: a.y, cria: true, madre: a });
    for (let i = 0; i < 70; i++) { const c = sitio((b, n) => n > 0.7); if (c) fauna.push({ tipo: "medusa", x: c[0], y: c[1], casa: c, fase: rf() * 10, dir: 1, vuela: true }); }
    for (let i = 0; i < 30; i++) voladores.push({ tipo: "pajaro", n: 4 + ((rf() * 6) | 0), y: (30 + rf() * (MH1 - 60)) * T, v: (rf() < 0.5 ? -1 : 1) * (22 + rf() * 18), x0: rf() * PW, f: rf() * 10 });
    for (let i = 0; i < 24; i++) voladores.push({ tipo: "murcielago", n: 3 + ((rf() * 5) | 0), y: (30 + rf() * (MH1 - 60)) * T, v: (rf() < 0.5 ? -1 : 1) * (26 + rf() * 20), x0: rf() * PW, f: rf() * 10 });
    for (let i = 0; i < 500; i++) { const c = sitio((b) => b === "agua", 60); if (c) peces.push({ x: c[0], y: c[1], f: rf() * 50, cada: 4 + rf() * 8 }); }
    // (23-12) Especies nuevas, cada una en su bioma. Con su propio azar (rf2), para no mover de sitio a los animales de siempre.
    { const rf2 = rng(semilla + 505), sitio2 = (ok, intentos = 300) => { for (let k = 0; k < intentos; k++) { const tx = (rf2() * MW) | 0, ty = 6 + ((rf2() * (MH0 + 180 - 12)) | 0); if (ok(bioEn(mapa, tx, ty), nocturnidad(tx), ty) && !enCiudad(tx * T + 4, ty * T + 4)) return [tx * T + 4, ty * T + 4]; } return null; };
      const suelto = (tipo, n, ok, extra) => { for (let i = 0; i < n; i++) { const c = sitio2(ok); if (c) fauna.push({ tipo, x: c[0], y: c[1], casa: c, dir: rf2() < 0.5 ? 1 : -1, fase: rf2() * 10, espera: rf2() * 5, estado: "quieto", tx: c[0], ty: c[1], ...extra }); } };
      suelto("tortuga", 14, (b, n, ty) => ty < MH0 && n < 0.3 && (b === "arena" || b === "sal"), { lento: 1, miedosa: 1 });
      suelto("rana", 22, (b, n, ty) => ty < MH0 && n < 0.5 && b === "oasis", { salta: 1 });
      suelto("ranaN", 16, (b, n, ty) => ty < MH0 && n > 0.5 && b === "pantano", { salta: 1 });
      suelto("erizo", 16, (b, n, ty) => ty < MH0 && n > 0.65 && (b === "cristal" || b === "arena"), { lento: 1, miedosa: 1 });
      suelto("caracol", 10, (b) => b === "dunas", { lento: 1 });
      for (let i = 0; i < 5; i++) { const c = sitio2((b) => b === "hielo"); if (!c) continue; const guia = { x: c[0], y: c[1], casa: c, tx: c[0], ty: c[1], espera: rf2() * 6, vel: 5, radio: 90 }, n = 3 + ((rf2() * 4) | 0); for (let k = 0; k < n; k++) fauna.push({ tipo: "pinguino", x: c[0] - k * 7, y: c[1] + (k % 2) * 3, casa: c, dir: 1, fase: rf2() * 10, espera: 0, estado: "quieto", tx: c[0], ty: c[1], guia, ox: -k * 7, oy: (k % 2) * 3 }); }
    }
    for (const a of fauna) { a.pose = ""; a.huye = 0; a.susto = 0; a.fx = 0; a.fy = 0; a.lento = a.lento || 0; a.salta = a.salta || 0; a.miedosa = a.miedosa || 0; a.cq = false; a.n23 = a.lento || a.salta || a.tipo === "pinguino" ? 1 : 0; } // todos con los mismos campos desde el principio (el navegador va más rápido si no cambian de forma)
    { const NV = new Map(); for (let i = 0; i < fauna.length; i++) { const a = fauna[i], b = { tipo: a.tipo, x: a.x, y: a.y, casa: a.casa, dir: a.dir, fase: a.fase, espera: a.espera, estado: a.estado, tx: a.tx, ty: a.ty, guia: a.guia, ox: a.ox, oy: a.oy, madre: a.madre, cria: a.cria, vuela: a.vuela, mueve: false, lento: a.lento, salta: a.salta, miedosa: a.miedosa, pose: "", huye: 0.5 - 0.5, susto: 0.5 - 0.5, fx: 0.5, fy: 0.5, cq: false, n23: a.n23 }; for (const k in a) if (!(k in b)) b[k] = a[k]; NV.set(a, b); fauna[i] = b; } for (const b of fauna) if (b.madre) b.madre = NV.get(b.madre) || b.madre; } // (rendimiento) todos los animales con los mismos campos y en el mismo orden: el navegador los recorre mucho más deprisa
    // Costumbres (23-12): de madrugada duermen; parados, comen o beben a ratos; si alguien pasa muy cerca, huyen (la tortuga y el
    // erizo se esconden). Para saber si hay alguien cerca no se mira a toda la gente: cada medio segundo se apunta en qué casilla
    // de 24 px está cada persona, y cada animal solo mira la suya.
    const CERCA_F = new Map(); let cercaT = 0, pasoN = 0, DUERMEN = false;
    const SUENO = { trotador: 1, ciervo: 1, tortuga: 1, erizo: 1, pinguino: 1 }, COME = { trotador: 1, ciervo: 1 };
    function costumbres(dt) { cercaT -= dt; pasoN++; if (cercaT > 0) return; cercaT = 0.5; CERCA_F.clear(); for (const p of gente) if (!p.oculto) CERCA_F.set(Math.floor(p.x / 24) * 8192 + Math.floor(p.y / 24), p); DUERMEN = hora == null && horaAhora() < 6; }
    function costumbre(a, i, dt) { return (i + pasoN) & 7 ? a.cq : (a.cq = costumbre0(a, i, dt * 8)); } // (rendimiento) se lo piensan uno de cada ocho pasos
    function costumbre0(a, i, dt) { // → true si este paso no se mueve
      if (DUERMEN && SUENO[a.tipo]) { a.pose = "_duerme"; a.mueve = false; return true; }
      if (!a.cria) { const p = CERCA_F.get(Math.floor(a.x / 24) * 8192 + Math.floor(a.y / 24)); if (p && a.tipo !== "babosa" && a.tipo !== "caracol" && !reaccionFauna(a, p)) { if (a.miedosa) a.susto = 2.5; else if (!(a.huye > 0)) { const dx = a.x - p.x || 1, dy = a.y - p.y, d = Math.hypot(dx, dy) || 1; a.huye = 1.4; a.fx = a.x + (dx / d) * 46; a.fy = a.y + (dy / d) * 28; } } }
      if (a.susto > 0) { a.susto -= dt; a.pose = "_duerme"; a.mueve = false; return true; }
      a.pose = !a.mueve && COME[a.tipo] && (a.guia?.bebe || Math.sin(a.fase * 0.7) > 0.45) ? "_come" : ""; return false; }
    // 🚧 dónde no entran los animales sueltos: el cuartel, el campo de superhombres, el de doma, el cementerio, los corrales, la cueva y todo lo que sea
    // edificio, casa o muro (creador, 23-12-2026: «los animales se meten en los campos de entrenamiento»). Un mapa por casillas: mirarlo no cuesta nada.
    const VEDADO = new Uint8Array(MW * MH), veda = (cx, x0, x1, y0, y1) => { for (let y = Math.max(0, Math.floor(y0 / T)); y <= Math.min(MH - 1, Math.floor(y1 / T)); y++) for (let x = Math.floor((cx + x0) / T); x <= Math.floor((cx + x1) / T); x++) VEDADO[y * MW + envolver(x, MW)] = 1; };
    for (const s of SOLIDOS) veda(s.cx, s.x0 - 3, s.x1 + 3, s.y0 - 1, s.y1 + 5);
    if (CAMPO) veda(CAMPO.x, -CAMPO.an - 22, CAMPO.an + 22, CAMPO.y - CAMPO.al - 16, CAMPO.y + CAMPO.al + 24);
    if (CAMPOS) veda(CAMPOS.x, -CAMPO_S.A - 34, CAMPO_S.A + 22, CAMPOS.y - CAMPO_S.B * 2 - 16, CAMPOS.y + 20);
    if (DOMA) veda(DOMA.x, -CAMPO_D.A - 14, CAMPO_D.A + 14, DOMA.y + CAMPO_D.cy - CAMPO_D.B - 14, DOMA.y + 16);
    if (hayCementerio()) veda(CEM.x, -66, 66, CEM.y - 48, CEM.y + 56); for (const v of Object.values(RUTA_M)) if (v?.corral) veda(v.corral.x, -46, 46, v.corral.y - 30, v.corral.y + 22);
    const vedado = (x, y) => VEDADO[Math.max(0, Math.min(MH - 1, Math.floor(y / T))) * MW + envolver(Math.floor(x / T), MW)] === 1;
    const viaVedada = (x0, y0, x1, y1) => { const dx = haciaX(x1, x0, PW), n = Math.ceil(Math.hypot(dx, y1 - y0) / 12) || 1; for (let k = 1; k <= n; k++) if (vedado(x0 + (dx * k) / n, y0 + ((y1 - y0) * k) / n)) return true; return false; };
    { // quien había nacido dentro se va a la orilla más cercana de fuera, y su casa (y la de su manada) también
      const fuera = (x, y) => { if (!vedado(x, y)) return [x, y]; for (let q = 1; q < 60; q++) for (let g = 0; g < 16; g++) { const a = (g / 16) * 6.283, X = envolver(x + Math.cos(a) * q * T, PW), Y = y + Math.sin(a) * q * T, b = bioEn(mapa, Math.floor(X / T), Math.floor(Y / T)); if (Y > 8 && Y < PH - 8 && !vedado(X, Y) && !enCiudad(X, Y) && b !== "agua" && b !== "hondo" && b !== "roca") return [X, Y]; } return [x, y]; };
      const guiasV = new Set(); for (const a of fauna) { if (a.guia) guiasV.add(a.guia); if (a.vuela) continue; const [x, y] = fuera(a.x, a.y); if (x !== a.x || y !== a.y) { a.x = a.tx = x; a.y = a.ty = y; } a.casa = fuera(a.casa[0], a.casa[1]); }
      for (const gd of guiasV) { [gd.x, gd.y] = fuera(gd.x, gd.y); [gd.tx, gd.ty] = [gd.x, gd.y]; gd.casa = fuera(gd.casa[0], gd.casa[1]); } }
    const andaAnimal = (a) => { if (enCiudad(a.x, a.y) || vedado(a.x, a.y)) return false; const b = bioEn(mapa, Math.floor(a.x / T), Math.floor(a.y / T)); return b !== "agua" && b !== "hondo" && b !== "roca"; };
    // ── 🐾 VIDA de los animales (23-12 noche) ── manadas que huyen juntas, zorros que acechan (y nunca alcanzan), crías que juegan,
    // animales que se fían de granjeros y domadores, y mascotas que siguen a su dueño por donde él pisa. Todo con el azar de siempre.
    for (const a of fauna) { a.amo = null; a.modo = ""; a.t2 = 0.5 - 0.5; a.presa = null; a.manso = 0.5 - 0.5; a.mote = ""; a.especie = ""; a.mimo = -100; a.fuera = false; a.cerca = null; }
    const GUIAS_F = [...new Set(fauna.map((a) => a.guia).filter(Boolean))]; for (const gd of GUIAS_F) { gd.alarma = 0; gd.n = 0; } for (const a of fauna) if (a.guia) { a.guia.n++; a.guia.tipo = a.tipo; }
    const ZORROS = [], MASCOTAS = [];
    const animalNuevo = (tipo, x, y) => { const b = { ...fauna[0] }; b.tipo = tipo; b.x = x; b.y = y; b.casa = [x, y]; b.dir = 1; b.fase = (x * 0.37 + y * 0.11) % 10; b.espera = 2; b.estado = "quieto"; b.tx = x; b.ty = y; b.guia = undefined; b.ox = undefined; b.oy = undefined; b.madre = undefined; b.cria = undefined; b.vuela = undefined; b.mueve = false; b.lento = 0; b.salta = 0; b.miedosa = 0; b.pose = ""; b.huye = 0; b.susto = 0; b.fx = 0; b.fy = 0; b.cq = false; b.n23 = 0; b.amo = null; b.modo = ""; b.t2 = 0; b.presa = null; b.manso = 0; b.mote = ""; fauna.push(b); return b; };
    if (fauna.length) { const rz = rng(semilla + 909); // un zorro cerca de una de cada cinco manadas (trotadores de día, ciervos de noche)
      for (const gd of GUIAS_F) { if (gd.tipo !== "trotador" && gd.tipo !== "ciervo") { rz(); continue; } if (rz() > 0.22) continue; const an = rz() * 6.283, x = envolver(gd.casa[0] + Math.cos(an) * 150, PW), y = gd.casa[1] + Math.sin(an) * 90; const z = { x, y }; if (y < 60 || y > PH - 60 || !andaAnimal(z)) continue; const b = animalNuevo("zorro", x, y); b.modo = "ronda"; b.espera = 20 + rz() * 60; b.cerca = GUIAS_F.filter((q) => Math.hypot(distX(q.casa[0], x, PW), q.casa[1] - y) < 520 && (q.tipo === "trotador" || q.tipo === "ciervo")); ZORROS.push(b); } }
    { const MOTES = ["Pelusa", "Trasto", "Brisa", "Chispa", "Nube", "Miga", "Tofe", "Lío", "Pompa", "Mota", "Bolita", "Fideo", "Croqueta", "Lenteja", "Tormenta", "Pistacho", "Canica", "Garbanzo", "Rumba", "Pixel"], LENTOS = ["Rayo", "Turbo", "Cohete", "Centella", "Prisas"]; // estado.mascotas = { "<usuario en minúsculas>": { tipo, nombre?, v? } }: solo tienen mascota los que están ahí (se sortean)
      for (const [u, M] of Object.entries(estado.mascotas || {})) { const us = String(u).replace(/^@/, "").toLowerCase(), p = gente.find((q) => q.apuntado && q.usuario === us), esp = M && MASCOTA_N[M.tipo] ? M.tipo : null; if (!p || !esp || p.mascota || !fauna.length) continue;
        const h = hash3(us.length, us.charCodeAt(0) || 1, us.charCodeAt(us.length - 1) || 2, semilla), v = Number.isInteger(M.v) ? M.v & 3 : Math.floor(h * 4), b = animalNuevo(PELAJES[esp] ? "m_" + esp + v : esp, p.x - 5, p.y + 1), L = esp === "tortuga" ? LENTOS : MOTES;
        b.amo = p; b.modo = "sigue"; b.cria = esp === "trotador" || esp === "ciervo" ? true : undefined; b.mote = String(M.nombre || L[Math.floor(h * 97) % L.length]).slice(0, 14); b.especie = esp; b.mimo = -100; p.mascota = b; p.rastro = []; MASCOTAS.push(b); } }
    const NOMBRE_F = { trotador: "un trotador", ciervo: "un ciervo de cristal", lagarto: "un lagarto", tortuga: "una tortuga", rana: "una rana", ranaN: "una rana violeta", erizo: "un erizo de cristal", pinguino: "un pingüino", zorro: "un zorro de arena", medusa: "una medusa" };
    const AMIGO_F = (p) => p.oficio === "granjero" || p.oficio === "domador" || Boolean(p.mascota);
    const huyeGuia = (gd, x, y, t) => { // toda la manada sale corriendo hacia el lado contrario (si por allí se puede)
      if (gd.alarma > 0.5) return; const dx = haciaX(gd.x, x, PW) || 1, dy = gd.y - y, d = Math.hypot(dx, dy) || 1;
      for (const g of [0, 0.7, -0.7, 1.4, -1.4]) { const c = Math.cos(g), n2 = Math.sin(g), nx = gd.x + (dx * c - dy * n2) / d * 95, ny = gd.y + (dx * n2 + dy * c) / d * 60, b = bioEn(mapa, Math.floor(nx / T), Math.floor(ny / T)); if (b !== "agua" && b !== "hondo" && b !== "roca" && ny > 60 && ny < PH - 60 && !enCiudad(nx, ny) && !viaVedada(gd.x, gd.y, nx, ny)) { gd.tx = nx; gd.ty = ny; gd.bebe = false; gd.espera = 6; break; } }
      gd.alarma = t; };
    function reaccionFauna(a, p) { // → true: este no huye (se fía de quien tiene delante)
      p.veAnimal = a.tipo; p.veAnimalT = reloj;
      if (AMIGO_F(p) && (a.guia || a.miedosa)) { a.manso = reloj + 6; if (!a.mueve && COME[a.tipo]) a.pose = "_come"; return true; }
      if (a.guia && (a.tipo === "trotador" || a.tipo === "ciervo")) huyeGuia(a.guia, p.x, p.y, p.duende || p.oficio === "cazador" ? 3.4 : 2.2);
      return false; }
    // las mascotas van con su dueño por las calles, pero no pisan los campos de entrenamiento: le esperan en la valla
    const CAMPOS_V = [CAMPO && [CAMPO.x, CAMPO.an + 6, CAMPO.y - CAMPO.al - 6, CAMPO.y + CAMPO.al + 8], CAMPOS && [CAMPOS.x - 6, CAMPO_S.A + 14, CAMPOS.y - CAMPO_S.B * 2 - 6, CAMPOS.y + 6], DOMA && [DOMA.x, CAMPO_D.A + 4, DOMA.y + CAMPO_D.cy - CAMPO_D.B - 4, DOMA.y + 4]].filter(Boolean);
    const enCampoV = (x, y) => { for (const c of CAMPOS_V) if (y > c[2] && y < c[3] && Math.abs(distX(x, c[0], PW)) < c[1]) return true; return false; };
    function pasoMascota(a, dt) { // va detrás de su dueño, por donde él ha pisado (así no atraviesa nada)
      const p = a.amo, R = p.rastro;
      if (p.sale != null) { a.y = -9000; return; } // aún no ha bajado de la nave
      if (a.y < 0) { a.x = p.x; a.y = p.y; R.length = 0; }
      if (p.oculto) { a.mueve = false; a.pose = a.t2 > 20 ? "_duerme" : ""; a.t2 += dt; return; } // le espera en la puerta
      const dentro = enCampoV(p.x, p.y), ux = R.length ? R[R.length - 1] : null, dU = ux ? Math.hypot(distX(p.x, ux[0], PW), p.y - ux[1]) : 99;
      if (dU > 60 && ux && !dentro) { R.length = 0; a.x = p.x; a.y = p.y; a.mueve = false; return; } // el dueño ha aparecido en otro sitio (una escena): con él
      if (dentro && !a.fuera) R.length = Math.min(R.length, 3); a.fuera = dentro;
      if (dU > 4 && !dentro) { R.push([p.x, p.y]); if (R.length > 12) R.shift(); }
      if (R.length > 2) { const [x, y] = R[0], dx = haciaX(x, a.x, PW), dy = y - a.y, d = Math.hypot(dx, dy), v = Math.min(d, (R.length > 6 ? 26 : 15) * dt); if (d < 1.5) R.shift(); else if (enCampoV(x, y)) R.shift(); else if (!andable(envolver(a.x + dx / d * v, PW), a.y + dy / d * v) && andable(a.x, a.y)) { a.x = x; a.y = y; R.shift(); } else { a.x = envolver(a.x + dx / d * v, PW); a.y += dy / d * v; if (Math.abs(dx) > 0.3) a.dir = dx > 0 ? 1 : -1; } a.mueve = true; a.pose = ""; a.t2 = 0; return; }
      const duerme = p.tarea === "duerme" && p.estado === "tarea"; a.t2 += dt;
      if (a.mimo > reloj) { a.mueve = false; a.pose = "_come"; return; } // le están acariciando: se sienta tan a gusto
      if (dentro) { a.mueve = false; a.pose = a.t2 > 8 ? "_come" : ""; a.dir = haciaX(p.x, a.x, PW) > 0 ? 1 : -1; return; } // su dueño entrena: le mira desde fuera, sentado
      if (!duerme && !DUERMEN && a.t2 > 5 && Math.sin(a.fase * 0.21 + p.casa[0]) > 0.45) { const g = a.fase * 1.9, x = envolver(p.x + Math.cos(g) * 9, PW), y = p.y + 1 + Math.sin(g) * 4.5, dx = haciaX(x, a.x, PW), dy = y - a.y, d = Math.hypot(dx, dy) || 1, v = Math.min(d, 20 * dt), nx = envolver(a.x + dx / d * v, PW), ny = a.y + dy / d * v; // juega: corretea alrededor de su dueño
        if (andable(nx, ny) && !enCampoV(nx, ny)) { a.x = nx; a.y = ny; a.mueve = true; a.pose = ""; if (Math.abs(dx) > 0.3) a.dir = dx > 0 ? 1 : -1; return; } }
      a.mueve = false;
      a.pose = duerme || (DUERMEN && a.t2 > 30) ? "_duerme" : Math.sin(a.fase * 0.7) > 0.5 ? "_come" : ""; if (!duerme && a.t2 > 1) a.dir = haciaX(p.x, a.x, PW) > 0 ? 1 : -1; }
    function pasoZorro(a, dt) { // ronda → acecha agachado → carrera corta → se cansa y jadea. La manada siempre corre más
      if (DUERMEN && a.modo !== "caza") { a.pose = "_duerme"; a.mueve = false; return; }
      a.t2 -= dt; let tx = a.tx, ty = a.ty, vel = 5;
      { const p = (pasoN & 7) === 0 ? CERCA_F.get(Math.floor(a.x / 24) * 8192 + Math.floor(a.y / 24)) : null; if (p) { p.veAnimal = "zorro"; p.veAnimalT = reloj; a.modo = "vuelve"; a.t2 = 6; a.espera = 50; } } // la gente le da respeto: se va
      if (a.modo === "ronda") { a.espera -= dt; a.pose = "";
        if (a.espera <= 0) { a.espera = 3; let m = null, md = 130; for (const gd of a.cerca) { const d = Math.hypot(distX(gd.x, a.x, PW), gd.y - a.y); if (d < md && !(gd.alarma > 0)) { md = d; m = gd; } } if (m && md > 34) { a.presa = m; a.modo = "acecha"; a.t2 = 4 + rf() * 4; } else if (a.estado === "quieto") { a.tx = a.casa[0] + (rf() - 0.5) * 110; a.ty = a.casa[1] + (rf() - 0.5) * 60; a.estado = "anda"; } }
        if (a.estado !== "anda") { a.mueve = false; return; } }
      else if (a.modo === "acecha") { const gd = a.presa; a.pose = "_come"; a.dir = haciaX(gd.x, a.x, PW) > 0 ? 1 : -1; a.mueve = false; if (a.t2 <= 0) { a.modo = "caza"; a.t2 = 5; a.pose = ""; huyeGuia(gd, a.x, a.y, 6); } return; }
      else if (a.modo === "caza") { const gd = a.presa; tx = gd.x; ty = gd.y; vel = 9 + 30 * Math.max(0, a.t2 / 5); if (a.t2 <= 0 || Math.hypot(distX(tx, a.x, PW), ty - a.y) < 9) { a.modo = "jadea"; a.t2 = 12 + rf() * 10; a.mueve = false; return; } }
      else if (a.modo === "jadea") { a.pose = "_duerme"; a.mueve = false; if (a.t2 <= 0) { a.modo = "vuelve"; a.t2 = 40; a.espera = 60 + rf() * 90; } return; }
      else { tx = a.casa[0]; ty = a.casa[1]; vel = 12; a.pose = ""; if (a.t2 <= 0 || Math.hypot(distX(tx, a.x, PW), ty - a.y) < 4) { a.modo = "ronda"; a.estado = "quieto"; a.mueve = false; return; } }
      const dx = haciaX(tx, a.x, PW), dy = ty - a.y, d = Math.hypot(dx, dy); if (d < 1.5) { a.mueve = false; a.estado = "quieto"; return; }
      const v = Math.min(d, vel * dt), ox = a.x, oy = a.y; a.x = envolver(a.x + dx / d * v, PW); a.y += dy / d * v; a.mueve = true; if (Math.abs(dx) > 0.3) a.dir = dx > 0 ? 1 : -1;
      if (!andaAnimal(a)) { a.x = ox; a.y = oy; a.mueve = false; a.estado = "quieto"; if (a.modo === "caza") { a.modo = "jadea"; a.t2 = 10; } } }
    // 🐕 los perros del Emperador: le guardan los lados, duermen a sus pies de noche, juegan a perseguirse, saludan a quien pasa y ladran si atacan.
    // Si él se mueve, van por donde ha ido él (su rastro), así no atraviesan nada. Nombres: estado.perros = ["…", "…"] (primero el sabueso).
    const NOM_P = Array.isArray(estado.perros) ? estado.perros : [], PERROS = EMP ? ["sabueso", "pastor"].map((raza, i) => ({ raza, i, l: i ? 1 : -1, nombre: String(NOM_P[i] || ""), x: envolver(EMP.x + (i ? 15 : -15), PW), y: EMP.y + 8, dir: i ? -1 : 1, pose: "sienta", t: 6 + i * 5, hace: "guarda", fase: i * 1.7, r: rngDe(semilla * 7 + i * 911) })) : [], RASTRO_E = [];
    function rngDe(a) { a >>>= 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }; }
    function pasoPerros(dt) {
      if (!PERROS.length || EMP.oculto) return; const u = RASTRO_E[RASTRO_E.length - 1]; if (!u || Math.hypot(distX(u[0], EMP.x, PW), u[1] - EMP.y) > 4) { RASTRO_E.push([EMP.x, EMP.y]); if (RASTRO_E.length > 400) RASTRO_E.shift(); }
      const h = horaAhora(), A = faseAtaque(), alerta = A?.fase === "ataque", noche = !alerta && (h < 7 || h >= 23.75), siesta = !alerta && h >= 15 && h < 16 && !LLEGADA;
      for (const p of PERROS) { p.fase += dt; p.t -= dt; const casa = [envolver(EMP.x + p.l * 15, PW), EMP.y + 8], lejos = Math.hypot(distX(p.x, casa[0], PW), p.y - casa[1]);
        const va = (x, y, v, llega = 2) => { const dx = haciaX(x, p.x, PW), dy = y - p.y, d = Math.hypot(dx, dy); if (d < llega) return true; const m = Math.min(d, v * dt); p.x = envolver(p.x + (dx / d) * m, PW); p.y += (dy / d) * m; if (Math.abs(dx) > 0.6) p.dir = dx > 0 ? 1 : -1; p.pose = v > 25 ? "corre" : "anda"; p.v = v; return false; };
        if (Math.hypot(distX(p.x, EMP.x, PW), p.y - EMP.y) > 75) { // se ha ido lejos: detrás de él, por su rastro
          let k = p.k ?? -1; if (k < 0 || k >= RASTRO_E.length) { k = 0; let m = 1e9; RASTRO_E.forEach((q, j) => { const d = Math.hypot(distX(q[0], p.x, PW), q[1] - p.y); if (d < m) { m = d; k = j; } }); } p.hace = "sigue"; if (va(RASTRO_E[k][0], RASTRO_E[k][1], 34)) k++; p.k = k; continue; } p.k = -1;
        if (p.hace === "sigue") { p.hace = "vuelve"; }
        if (noche || siesta || alerta) { if (p.hace !== "duerme" && p.hace !== "alerta") p.hace = "vuelve"; if (lejos < 3) { p.hace = alerta ? "alerta" : "duerme"; p.dir = -p.l; p.pose = alerta ? "juega" : "duerme"; if (alerta) { p.dir = p.l; if (p.t <= 0) { p.dice = p.i ? "¡GUAU! ¡GUAU!" : "Grrrr…"; p.hasta = reloj + 1.6; p.t = 5 + p.r() * 6; } } continue; } va(casa[0], casa[1], 24); continue; }
        if (p.hace === "duerme" || p.hace === "alerta") { p.hace = "guarda"; p.t = 3 + p.r() * 5; }
        if (p.hace === "vuelve") { if (va(casa[0], casa[1], 20)) { p.hace = "guarda"; p.dir = p.l; p.t = 14 + p.r() * 22; } continue; }
        if (p.hace === "guarda") { p.pose = "sienta"; if (p.t > 0) continue; const o = PERROS[1 - p.i], q = p.r(); p.t = 12 + p.r() * 14; if (reloj < 1) continue;
          if (q < 0.4 && o && o.hace === "guarda") { for (const w of [p, o]) { w.hace = "juega"; w.n = 0; w.t = 14; } p.pilla = false; o.pilla = true; const V = []; for (let k = 0; k < 7; k++) { let a = null; for (let j = 0; j < 8 && !a; j++) { const x = envolver(EMP.x - 34 + p.r() * 68, PW), y = EMP.y + 8 + p.r() * 17, z0 = V[V.length - 1] || [p.x, p.y]; if (andable(x, y) && caminoLibre(z0[0], z0[1], x, y) && ![0, 0.25, 0.5, 0.75, 1].some((u) => estorbo(z0[0] + (x - z0[0]) * u, z0[1] + (y - z0[1]) * u, p))) a = [x, y]; } if (a) V.push(a); } p.via = o.via = V; if (!V.length) p.hace = o.hace = "guarda"; }
          else if (q < 0.8) { let m = null, md = 70; for (const g of gente) { if (g === EMP || g.oculto || g.sale != null || g.vuelo || g.tarea === "duerme" || g.estado === "anda") continue; const d = Math.hypot(distX(g.x, p.x, PW), g.y - p.y); if (d < md && d > 6 && g.y > EMP.y - 2 && caminoLibre(p.x, p.y, envolver(g.x + (haciaX(p.x, g.x, PW) > 0 ? 9 : -9), PW), g.y + 1)) { md = d; m = g; } } if (m) { p.hace = "saluda"; p.a = m; p.via = [envolver(m.x + (haciaX(p.x, m.x, PW) > 0 ? 9 : -9), PW), m.y + 1]; p.t = 12; p.mimo = 0; } else { p.dice = p.i ? "¡Guau!" : "Auuu…"; p.hasta = reloj + 1.6; } }
          else if (q < 0.9) { p.pose = "duerme"; p.hace = "tumbado"; p.t = 12; } continue; }
        if (p.hace === "tumbado") { if (p.t <= 0) p.hace = "guarda"; continue; }
        if (p.hace === "juega") { const V = p.via; if (p.pilla && p.t > 13.2) { p.pose = "juega"; continue; } if (p.n >= V.length || p.t <= 0) { p.hace = "vuelve"; if (!p.pilla) { p.dice = "¡Guau!"; p.hasta = reloj + 1.4; } continue; } if (va(V[p.n][0], V[p.n][1], p.pilla ? 33 : 35)) p.n++; continue; }
        if (p.hace === "saluda") { const m = p.a; if (!p.mimo) { if (p.t <= 0 || Math.hypot(distX(m.x, p.via[0], PW), m.y - p.via[1]) > 16) { p.hace = "vuelve"; continue; } if (va(p.via[0], p.via[1], 18)) { p.mimo = reloj + 5; p.dir = haciaX(m.x, p.x, PW) > 0 ? 1 : -1; if (!m.dice || reloj > m.hasta) { m.dice = [`¡Hola, ${p.nombre || "bonito"}!`, "¿Quién se porta bien? ¿Quién?", "¡Qué orejas!", "Toma, pero no se lo digas al Emperador", "Pues imponía más de lejos"][(p.r() * 5) | 0]; m.hasta = reloj + 3; } } continue; } p.pose = "sienta"; if (reloj > p.mimo) p.hace = "vuelve"; continue; }
      }
    }
    const TAM_PERRO = 0.29;
    function pintaPerro(ctx, p, x, y, z, t) { const f = p.pose === "corre" ? Math.floor(p.fase * 11) % 4 : p.pose === "anda" ? Math.floor(p.fase * 8) % 4 : p.pose === "duerme" ? (Math.sin(t * 1.5 + p.i) > 0 ? 1 : 0) : Math.floor(t * (p.mimo || p.hace === "juega" ? 7 : 2.2) + p.i) % 2, S = spritePerro(p.raza, p.pose, f), q = z * TAM_PERRO * (vela("gigante") === "perros" ? 4.2 : 1), w = S.width * q, h = S.height * q;
      ctx.fillStyle = "rgba(10,6,24,.32)"; ctx.fillRect(x - 3.7 * z, y - 0.5 * z, 7.4 * z, 1.3 * z); ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (p.dir < 0) ctx.scale(-1, 1); ctx.imageSmoothingEnabled = false; ctx.drawImage(S, Math.round(-w * 0.47), Math.round(-h + q), Math.round(w), Math.round(h)); ctx.restore();
      if (p.hace === "saluda" && p.mimo > reloj) { const u = (t * 0.9) % 1; ctx.globalAlpha = 1 - u; ctx.fillStyle = "#ff6a8a"; for (const [a, b, c, d] of [[0, 0, 1, 1], [2, 0, 1, 1], [0, 1, 3, 1], [1, 2, 1, 1]]) ctx.fillRect(x + (a - 1) * z, y - (11 + u * 6 - b) * z, c * z + 0.5, d * z + 0.5); ctx.globalAlpha = 1; } }
    function pasoFauna(dt) {
      pasoPerros(dt); const guias = new Set(), DT0 = dt; costumbres(dt); let iA = 0;
      for (const a of fauna) {
        a.fase += DT0;
        if (a.vuela) continue;
        if (a.modo) { if (a.amo) pasoMascota(a, DT0); else pasoZorro(a, DT0); continue; } // 🐾 mascotas y zorros van por su cuenta
        if (a.n23 && ((iA + pasoN) & 7)) { iA++; if (a.guia) guias.add(a.guia); continue; } // (rendimiento) las especies nuevas se mueven uno de cada ocho pasos, con el paso ocho veces más largo
        const dt = a.n23 ? DT0 * 8 : DT0;
        if (costumbre(a, iA++, DT0)) continue;
        if (a.guia) guias.add(a.guia);
        let tx, ty, vel;
        if (a.madre) { tx = a.madre.x - (a.madre.dir || 1) * 7; ty = a.madre.y + 2; vel = 14; }
        else if (a.guia) { tx = a.guia.x + a.ox; ty = a.guia.y + a.oy; vel = a.guia.vel * 1.25; }
        else {
          a.espera -= dt;
          if (a.espera <= 0 && a.estado === "quieto") { const r2 = a.tipo === "lagarto" ? 30 : a.salta ? 18 : 14; a.tx = a.casa[0] + (rf() - 0.5) * r2 * 2; a.ty = a.casa[1] + (rf() - 0.5) * r2; a.estado = "anda"; }
          tx = a.tx; ty = a.ty; vel = a.tipo === "lagarto" || a.salta ? 34 : a.lento ? 1.2 : 1.8;
        }
        if (a.madre) { const m = a.madre; if (m.guia && m.guia.alarma > 0) vel = 46; else if (!m.mueve && m.pose !== "_duerme" && Math.sin(a.fase * 0.11 + m.casa[0]) > 0.5) { const g = a.fase * 1.6; tx = m.x + Math.cos(g) * 9; ty = m.y + 2 + Math.sin(g) * 4; vel = 22; } } // 🐾 la cría corretea alrededor de su madre; si la manada huye, no se queda atrás
        else if (a.guia && a.guia.alarma > 0) { vel = 44; a.pose = ""; }
        if (a.huye > 0) { a.huye -= dt; tx = a.fx; ty = a.fy; vel = Math.max(30, vel * 3); }
        const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
        if (d < 1.5) { a.mueve = false; if (!a.guia && a.estado === "anda") { a.estado = "quieto"; a.espera = a.tipo === "lagarto" ? 1 + rf() * 4 : 3 + rf() * 6; } continue; }
        const v = Math.min(d, vel * dt), ox = a.x, oy = a.y;
        a.x += (dx / d) * v; a.y += (dy / d) * v; a.mueve = true;
        if (!andaAnimal(a)) { a.x = ox; a.y = oy; a.mueve = false; a.estado = "quieto"; a.espera = 1; }
        if (Math.abs(dx) > 0.3) a.dir = dx > 0 ? 1 : -1;
      }
      for (const gd of guias) { if (DUERMEN) continue;
        const dx = gd.tx - gd.x, dy = gd.ty - gd.y, d = Math.hypot(dx, dy);
        if (d < 2) { gd.espera -= dt; if (gd.espera <= 0) { const a = rf() * Math.PI * 2, r2 = rf() * gd.radio; const nx = gd.casa[0] + Math.cos(a) * r2, ny = gd.casa[1] + Math.sin(a) * r2 * 0.6, b = bioEn(mapa, Math.floor(nx / T), Math.floor(ny / T)); if (b !== "agua" && b !== "hondo" && b !== "roca" && !enCiudad(nx, ny) && !viaVedada(gd.x, gd.y, nx, ny)) { gd.tx = nx; gd.ty = ny; gd.bebe = mapa.alto[Math.max(0, Math.min(MH - 1, Math.floor(ny / T))) * MW + envolver(Math.floor(nx / T), MW)] < 0.445; } gd.espera = (gd.bebe ? 10 : 5) + rf() * 10; } }
        else { const v = Math.min(d, (gd.alarma > 0 ? 36 : gd.vel) * dt); gd.x += (dx / d) * v; gd.y += (dy / d) * v; }
        if (gd.alarma > 0) gd.alarma -= dt;
      }
    }

    let reloj = 0;
    const DICHOS = []; // [cuándo, quién, qué]: las conversaciones, frase a frase
    function encuentro(p) { // dos vecinos que se cruzan se paran a hablar (como mucho una vez por minuto cada uno)
      if (hora != null || !p.apuntado || p.oculto || p.sale != null || reloj < (p.sinCharla || 0)) return;
      if (!(p.estado === "anda" && p.tarea === "pasea") && !(p.estado === "tarea" && !p.va)) return;
      p.mira = (p.mira || 0) - 1; if (p.mira > 0) return; p.mira = 20; // se mira cada ~20 pasos, no en cada uno
      const q = gente.find((o) => o !== p && o.apuntado && !o.oculto && o.sale == null && reloj >= (o.sinCharla || 0) && o.id !== "emperador" && o.tarea !== "duerme" && o.tarea !== "ha caído" && o.tarea !== "está herido"
        && Math.abs(distX(o.x, p.x, PW)) < 9 && Math.abs(o.y - p.y) < 6);
      if (!q || p.tarea === "duerme") return;
      const C = CHARLAS[(p.r() * CHARLAS.length) | 0];
      for (const [a, b] of [[p, q], [q, p]]) { a.estado = "tarea"; a.va = null; a.tarea = `charla con ${b.nombre}`; a.icono = "💬"; a.espera = 9; a.dir = haciaX(b.x, a.x, PW) > 0 ? 1 : -1; a.sinCharla = reloj + 60 + a.r() * 40; a.charla = 14; a.conQuien = b.nombre; }
      DICHOS.push([reloj, p, C[0]], [reloj + 2.8, q, C[1]], [reloj + 5.6, p, C[2]]);
    }
    function apuntaDiario(p) { // lo que ha hecho hoy (para «¿qué hace mi personaje?») y cómo está de ánimo
      if (!p.apuntado || !p.tarea || p.tarea === p._ult) return; p._ult = p.tarea;
      if (p.tarea === "pasea" || p.tarea === "llega") return;
      const hh = horaAhora(), h = `${String(Math.floor(hh) % 24).padStart(2, "0")}:${String(Math.floor((hh % 1) * 60)).padStart(2, "0")}`;
      const d = p.diario || (p.diario = []); if (!d.slice(0, 4).some((x) => x.t === p.tarea) && !(/^va a la obra|^va a su puesto/.test(p.tarea) && d[0])) { d.unshift({ h, t: p.tarea, i: p.icono || "" }); if (d.length > 8) d.pop(); }
      const t = p.tarea, sube = /charla|fiesta|baila|brinda|cumple|pasea con|va con|moneda|flor|deseo|té|canta|regalo|boda|casa con/.test(t), baja = /tropieza|herido|lluvia|esconde|estornuda|bosteza/.test(t);
      const an = p.animo ?? 65; p.animo = Math.round(Math.max(10, Math.min(100, an + (65 - an) * 0.08 + (sube ? 9 : baja ? -8 : /duerme/.test(t) ? 6 : 0))));
    }
    const REPARTE = PANADERIA ? gente.find((p) => p.apuntado && p.oficio === "panadero") || gente.find((p) => p.apuntado && p.trabajo?.oficio === "panadero") || gente.find((p) => p.id === "panadero") : null;
    // ── 🧠 VIDA de los vecinos (23-12 noche) ── Cada uno tiene carácter y tres necesidades sencillas (hambre, cansancio y ganas de
    // compañía) y mira lo que tiene cerca: saluda a quien conoce, charla de lo que pasa de verdad (la hora, la lluvia, la muralla, la
    // nave, su oficio…), compra a los vecinos con oficio, ayuda en las casas, reacciona al Emperador, a la nave, a los personajes
    // vistosos, a los animales y a las mascotas. Sin cuentas de todos con todos: cada vecino piensa una vez cada segundo y medio
    // (repartidos entre los pasos) y solo mira su casilla de 28 px y las de al lado. Todo con su propio azar (p.r), como siempre.
    // Solo con la hora de verdad (panel, web y directo): los vídeos de hora fija siguen como estaban.
    const VIDA_ON = hora == null; let PASO_V = 0, vgT = 0, vK = 0;
    const VCEL = 28, VG = new Map(), MV = { hh: 12, fr: "trabajo", lluvia: false, charcos: false, A: null, nave: null, n: 0, muro: -1, V: null, mitin: false, inc: null, BI: false };
    const hsV = (t) => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 1000003; return h / 1000003; };
    const CARACTER = { habla: "Le encanta charlar", calma: "Va a su ritmo", broma: "Siempre con una broma", curra: "No sabe estarse sin hacer nada", mira: "Lo mira todo con curiosidad", sueno: "Le cuesta madrugar", ayuda: "Siempre echa una mano", nubes: "Anda en las nubes", come: "Piensa en la merienda", valor: "No se asusta de nada" }, CAR_IDS = Object.keys(CARACTER);
    const vistosoDe = (p) => p.duende ? "duende" : p.skin && p.skin !== "traidor" ? p.skin : p.disfraz ? p.disfraz : p.oficio === "presidente" ? "presidente" : p.oficio === "nigromante" ? "nigromante" : p.oficio === "superheroe" ? "heroe" : null;
    function iniciaV(p, i) { const u = hsV(String(p.nombre) + "v"), u2 = hsV(String(p.nombre) + "w"); p.vi = i; p.car = CAR_IDS[Math.floor(u * CAR_IDS.length)]; p.hablo = -u2 * 260; p.comioJ = (u2 - 0.5) * 1.6; p.comio = null; p.descanso = -1e9; p.vHasta = 0; p.temas = []; p.conoce = null; p.vist = vistosoDe(p); p.ventas = 0; p.pique = -1; p.vioT = -1e9; p.saludoT = -u * 30; p.quiere = ""; p.vida = null; p.corro = null; p.porque = ""; p.porqueT = ""; p.en = null; p.libreN = -1; p.mojado = false; p.vioNave = null; for (const k of CAMPOS_P) if (!(k in p)) p[k] = undefined; }
    // ⚡ todos los vecinos con los mismos campos desde el principio (aunque vacíos): al motor de JavaScript le cuesta mucho menos leer
    // objetos «con la misma forma» que doscientas formas distintas, y esto se nota en cada paso (medido: ver el informe de «vida»)
    const CAMPOS_P = ["aparta", "tx", "ty", "ruta", "icono", "rodeo", "lado", "arrima", "va", "clave", "job", "_ult", "diario", "animo", "mira", "sinCharla", "conQuien", "incu", "oculto", "instru", "carga", "trofeo", "pupilo", "mj", "lento", "regalo", "lleva", "cosaP", "debe", "respT", "ult6", "alT", "parteB", "rondaB", "rondaI", "rondaT", "vioEmp", "edT", "edK", "antes", "enAntes", "ultSaludo", "vistoT", "veAnimal", "veAnimalT", "vdT", "visto", "aQuien", "mascota", "rastro", "dice", "hasta", "charla", "espera", "marcha", "sale", "nino", "duende", "skin", "disfraz", "alien", "especial", "rol", "oficio", "rama", "cumple", "amigo", "pareja", "x0", "y0"];
    gente.forEach(iniciaV); const HAY_VIST = gente.some((p) => p.vist && p.vi != null && !p.especial);
    const lim01 = (v) => Math.max(0, Math.min(1, v));
    const hambre = (p) => { const hh = MV.hh, ult = p.comio != null ? p.comio : (hh >= 21.5 ? 21.5 : hh >= 15 ? 15 : hh >= 8.5 ? 8.5 : -2.5) + p.comioJ; let d = hh - ult; if (d < -12) d += 24; return lim01(d / (p.car === "come" ? 4 : 5.5)); };
    const cansancio = (p) => { const d = MV.hh - (p.car === "sueno" ? 8.5 : 7.5); return lim01((d < 0 ? 0.9 : d / 17) - (p.car === "curra" ? 0.1 : 0) - (reloj - p.descanso < 600 ? 0.35 : 0)); };
    const ganas = (p) => lim01((reloj - p.hablo) / (p.car === "habla" ? 110 : p.car === "calma" || p.car === "nubes" ? 400 : 230));
    const conoce = (a, b) => a.amigo === b || b.amigo === a || Boolean(a.oficio && a.oficio === b.oficio) || Boolean(a.conoce && a.conoce.has(b.vi)) || (Math.abs(a.casa[1] - b.casa[1]) < 60 && Math.abs(distX(a.casa[0], b.casa[0], PW)) < 80) || hash3(Math.min(a.vi, b.vi), Math.max(a.vi, b.vi), 9, semilla) < 0.2;
    const presenta = (a, b) => { (a.conoce ||= new Set()).add(b.vi); (b.conoce ||= new Set()).add(a.vi); };
    const corto = (p) => { const n = String(p.nombre || "").replace(/^@/, ""); return n.length > 13 ? n.slice(0, 12) + "…" : n; };
    function rejillaV() { if (VG.size > 6000) VG.clear(); else for (const l of VG.values()) l.length = 0; for (const p of gente) { if (p.oculto || p.sale != null) continue; const k = Math.floor(p.x / VCEL) * 8192 + Math.floor(p.y / VCEL), l = VG.get(k); if (l) l.push(p); else VG.set(k, [p]); } }
    function cercaV(p, fn, r = 1) { const cx = Math.floor(p.x / VCEL), cy = Math.floor(p.y / VCEL); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const l = VG.get((cx + a) * 8192 + cy + b); if (l) for (let i = 0, n = l.length > 7 ? 7 : l.length, i0 = l.length > 7 ? PASO_V % l.length : 0; i < n; i++) { const q = l[(i0 + i) % l.length]; if (q !== p && fn(q)) return q; } } return null; } // en una casilla llena (la plaza en fiestas) mira a siete, cada vez otros
    function mundoV() { const c = clima(), I = incursion(); MV.hh = horaAhora(); MV.fr = franja(); MV.tiempo = c.tipo; MV.lluvia = c.tipo === "lluvia" && !c.pedido; MV.charcos = c.charcos > 0.4; MV.A = faseAtaque(); MV.nave = LLEGADA; MV.n = (estado.habitantes || []).length; MV.muro = ANILLO.length && HECHOS < ANILLO.length ? Math.round(HECHOS / ANILLO.length * 100) : -1; MV.V = viaje(); MV.mitin = Boolean(mitin()); MV.inc = I ? I.fase : null; MV.BI = Boolean(batallaInv()); }
    const NO_INT = { defiende: 1, cura: 1, herido: 1, repara: 1, dj: 1, cumple: 1, corte: 1, mcoge: 1, mpone: 1, talar: 1, soltar: 1, dormir: 1, mitin: 1, misa: 1, hornea: 1 };
    const despierto = (p) => p.libreN >= PASO_V - 1 && !p.oculto && p.sale == null && !p.especial && !p.mercader && p.tarea !== "duerme" && !p.caido && p.vi != null;
    const parado = (p) => despierto(p) && p.estado === "tarea" && !p.va && !NO_INT[p.en] && reloj >= p.vHasta && !p.job && !p.carga && !p.vela && !p.cola;
    const paseando = (p) => despierto(p) && p.estado === "anda" && p.tarea === "pasea" && reloj >= p.vHasta;
    const enCalma = (p) => !MV.BI && !(MV.A && MV.A.fase !== "reparar" && p.lugar === MV.A.lugar);
    const mira = (a, b) => { a.dir = haciaX(b.x, a.x, PW) > 0 ? 1 : -1; };
    const diceV = (p, t, d = 2.8) => { p.dice = t; p.hasta = reloj + d; p.charla = Math.max(p.charla, d + 4 + p.r() * 8); };
    const guardaAntes = (a) => { if (a.estado === "tarea" && !a.va && !a.antes && a.en !== "charla" && a.en !== "vida" && a.tarea && !a.quiere) { a.antes = [a.tarea, a.icono, a.en, a.espera]; return 1; } return 0; }; // al acabar sigue con lo que hacía (no echa a andar otra vez)
    const quedaV = (p, tarea, icono, seg, porque) => { seg += guardaAntes(p) && 0; p.estado = "tarea"; p.va = null; p.ruta = null; p.en = "vida"; p.tarea = tarea; p.icono = icono; p.espera = seg; p.vHasta = reloj + seg; p.porque = porque || ""; p.porqueT = tarea; };
    function habla(G, L, tarea, icono, porque) { // una conversación: quién dice qué, por turnos; mientras dura, nadie se va
      const dur = L.length * 2.8 + 1.2, g = { m: G, fin: reloj + dur, ult: G[L[L.length - 1][0]], n: G.length };
      G.forEach((a, i) => { const b = G[i ? 0 : 1], mas = guardaAntes(a); a.estado = "tarea"; a.va = null; a.ruta = null; a.en = "charla"; a.tarea = `${tarea} ${b.nombre}`; a.icono = icono; a.espera = dur + mas * 0; a.vHasta = reloj + dur; a.hablo = reloj + dur; a.dir = haciaX(b.x, a.x, PW) > 0 ? 1 : -1; a.charla = dur + 5 + a.r() * 12; a.conQuien = b.nombre; a.porque = porque; a.porqueT = a.tarea; a.corro = g; a.dice = ""; });
      L.forEach(([i, t], k) => DICHOS.push([reloj + 0.2 + k * 2.8, G[i], t])); VIDA_N.charlas++; }
    const VIDA_N = { charlas: 0, saludos: 0, tratos: 0, ayudas: 0, reacciones: 0, corrillos: 0, mimos: 0 };
    // De qué se habla: cada tema tiene su condición (qué hora es, qué pasa, quién es el otro) y sus frases. a empieza y b contesta.
    const TEMAS = [], tema = (id, w, si, L, o) => TEMAS.push({ id, w, si, L, ...(o || {}) });
    const OFI_CHARLA = { granjero: ["¿Qué tal el huerto?", "Las zanahorias, enormes", "Guárdame una, anda"], pescador: ["¿Pican hoy?", "Uno así de grande… se escapó", "Siempre se escapa el grande"], minero: ["¿Has encontrado cristal?", "Una veta que brilla sola", "Píntame el camino y voy a verla"], mago: ["¿Me enseñas un hechizo?", "Mira: ¡chas!… bueno, casi", "Ha salido humo. Algo es algo"], herrero: ["¿Me afilas la pala?", "Déjala en la forja", "Pero no la fundas, ¿eh?"], guardia: ["¿Todo tranquilo?", "Sin novedad en la puerta", "Así da gusto pasear"], imperial: ["¿Mucha instrucción hoy?", "Un, dos, un, dos… todo el día", "Se te nota en el paso"], ingeniero: ["¿Qué inventas ahora?", "Algo con muchas tuercas", "Avisa antes de encenderlo"], explorador: ["¿Hasta dónde has llegado?", "Hasta donde se acaba el mapa", "Pues habrá que hacer más mapa"], comerciante: ["¿Qué vendes hoy?", "De todo, y barato", "Barato dices siempre"], obrero: ["¿Cómo va la obra?", "Piedra a piedra", "Sin prisa, pero sin siesta"], curandero: ["Me duele aquí", "Eso es de cargar piedras", "Ya decía yo"], boticaria: ["¿Tienes algo para el sueño?", "Una infusión y a contar trotadores", "Me duermo antes del tercero"], futbolista: ["¿Echamos un partido?", "Cuando quieras. ¿Y el balón?", "Sirve una piña. Redonda, casi"], cientifico: ["¿Qué has descubierto?", "Que el planeta es redondo", "Eso explica mis agujetas"], domador: ["¿Se deja montar ya?", "Ayer me tiró dos veces", "Hoy, que sea solo una"], cocinero: ["¿Qué lleva el guiso?", "Secreto de cocina", "Lleva zanahoria. Lo sé"], panadero: ["¿Queda pan de hoy?", "Sale otra hornada enseguida", "Guárdame el currusco"], musico: ["¿Tocas algo esta noche?", "Si me lo piden…", "¡Te lo pido!"], dj: ["¿Qué pones esta noche?", "Lo de siempre, pero más alto", "¡Así me gusta!"], ladron: ["¿Has visto mi cuchara?", "Yo no he sido", "No he dicho que fueras tú…"], piloto: ["¿Cuándo me das una vuelta?", "Cuando arregle el motor", "Llevas días con eso"], esteticista: ["¿Me arreglas el flequillo?", "Siéntate, tengo las tijeras", "Solo las puntas, ¿eh?"], lenador: ["¿Queda leña?", "Para tres inviernos", "Aquí nunca es invierno…"], nigromante: ["¿Y esos esqueletos?", "Están de prácticas", "Pues saludan muy bien"], pretendiente: ["¿Le gustaron las flores?", "No dijo que no", "¡Eso es casi un sí!"], heredero: ["¿Hoy trabajas?", "Yo superviso. Agota mucho", "Claro, claro…"], presidente: ["¿Qué prometes hoy?", "Lo de ayer, pero más alto", "Ya tienes mi aplauso"], pirata: ["¿Y tu barco?", "Aparcado. Creo", "¿Crees?"], superheroe: ["¿Me llevas volando?", "Solo en emergencias", "¡Tengo prisa! ¿Cuenta?"], cazador: ["¿Has visto huellas raras?", "Unas de trotador, enormes", "Pues qué trotador…"], mercenario: ["¿Mucho trabajo?", "Hoy solo vigilo y cobro", "Eso sí que es un oficio"] };
    const VIST_CHARLA = { duende: [["¿De verdad muerdes?", "Solo si me lo piden por favor", "Pues no te lo pido"], ["¡Qué orejas más grandes!", "Las mejores del Imperio", "Y oyes el pan desde aquí, seguro"]], heroe: [["¿Me firmas la capa?", "No llevo boli. Ni bolsillos", "Qué dura es la vida del héroe"], ["¡Qué pasada de vuelo!", "Y eso que hoy hay viento", "¿Me enseñas? Aunque sea a saltar"]], santa: [["¡Santa! ¿Y lo mío?", "Todo llegará. Pórtate bien", "Eso es lo difícil"], ["¿Pesa mucho el saco?", "Menos en cada casa. ¡Jo, jo!", "Te ayudo con el siguiente"]], villano: [["¿Qué estás tramando?", "¡Nada! …todavía", "Avisa, que quiero verlo"], ["Qué capa más elegante", "Por fin alguien con criterio", "¿Dónde venden una?"]], espartano: [["¿No pasas frío?", "¡El frío me teme a mí!", "Te dejo una manta por si acaso"]], segador: [["Hoy no vienes a por mí, ¿no?", "Hoy solo paseo. Respira", "Uf. Pues buen paseo"]], vaquero: [["¿Eso es un duelo?", "Solo si parpadeas", "Entonces ya he perdido"]], lancero: [["¿Cuánto mide esa lanza?", "Lo justo para no caber por las puertas", "Entra de lado, verás"]], arquero: [["¿Le das a esa manzana?", "A la manzana sí. Al resto, casi", "Mejor me aparto"]], ballesta: [["¿Cuánto tardas en recargar?", "Lo que tú en decir «uy»", "Uy"]], heredero: [["Bonitas gafas", "Lo sé", "Y qué modestia"], ["¿Tú no trabajas?", "Yo superviso. Agota mucho", "Se te ve agotadísimo, sí"]], aprendiz: [["¿Qué has aprendido hoy?", "A revivir una lechuga", "¿Y qué dijo?", "Nada. Es una lechuga"]], angel: [["¿Son de verdad esas alas?", "Y sin pilas", "Yo quiero unas"]], androide: [["¿Eres un robot de verdad?", "Afirmativo. Bip. Creo", "Ese «creo» ha sonado humano"]], policia: [["¿He hecho algo?", "De momento, pasear muy bien", "Seguiré así, agente"]], presidente: [["¿Me das la mano?", "Y un folleto. Toma dos", "Uno para la chimenea"]], nigromante: [["¿Eso es un cráneo?", "De prácticas. No muerde", "Aun así, lo miro desde aquí"]] };
    const PIQUES = [["El mejor guiso es el de mi barrio", "¡Anda ya! El del mío", "Esto se arregla con una cata"], ["El pan, con corteza", "¿Qué dices? ¡La miga!", "No nos vamos a entender"], ["Mi casa va a ser la más alta", "La mía tendrá dos chimeneas", "¡Pues la mía, tres!"], ["Yo corro más que tú", "Eso habrá que verlo", "¡Cuando quieras, hasta la fuente!"]];
    const PACES = [["¿Seguimos con lo de ayer?", "Empate. Los dos teníamos razón", "¡Trato hecho! ¿Un pan a medias?"], ["Oye, lo de antes era broma", "¡Y lo mío! ¿En paz?", "¡Pues claro!"], ["He pensado que tenías razón", "Y yo, que la tenías tú", "Entonces, empate"]];
    tema("presenta", 9, (a, b) => !conoce(a, b) && a.apuntado && b.apuntado && a.desde != null && b.desde != null, (a, b) => [[0, "No te había visto. ¿De cuándo eres?"], [1, `Llegué el día ${b.desde}`], [0, a.desde === b.desde ? "¡Como yo! Veníamos en la misma nave" : `Yo, el día ${a.desde}. ¡Qué bien conocerte!`]], { tras: presenta, por: "Aún no se conocían" });
    tema("presenta2", 6, (a, b) => !conoce(a, b), () => [[0, "¡Hola! Creo que no nos conocemos"], [1, "Pues ya va siendo hora"], [0, "Vivo aquí al lado. ¡Pásate!"]], { tras: presenta, por: "Aún no se conocían" });
    tema("paces", 30, (a, b) => a.pique === b.vi, (a) => PACES[(a.r() * PACES.length) | 0].map((t, i) => [i % 2, t]), { tras: (a, b) => { a.pique = -1; b.pique = -1; }, tarea: "hace las paces con", icono: "🤝", por: "Tenían una discusión pendiente (de broma)" });
    tema("pique", 2, (a, b) => conoce(a, b) && a.pique < 0 && b.pique < 0 && (a.car === "broma" || b.car === "broma" || a.car === "valor"), (a) => PIQUES[(a.r() * PIQUES.length) | 0].map((t, i) => [i % 2, t]), { tras: (a, b) => { a.pique = b.vi; b.pique = a.vi; }, tarea: "discute en broma con", icono: "😤", por: "Les gusta picarse" });
    tema("oficio", 7, (a, b) => Boolean(OFI_CHARLA[b.oficio]) && !b.vist, (a, b) => OFI_CHARLA[b.oficio].map((t, i) => [i % 2 ? 1 : 0, t]), { por: "Le ha preguntado por su oficio" });
    tema("vistoso", 14, (a, b) => Boolean(VIST_CHARLA[b.vist]), (a, b) => { const l = VIST_CHARLA[b.vist]; return l[(a.r() * l.length) | 0].map((t, i) => [i % 2 ? 1 : 0, t]); }, { por: "No todos los días se cruza con alguien así" });
    tema("hambre", 10, (a) => hambre(a) > 0.7 && MV.fr !== "comida", (a, b) => [[0, "Tengo un hambre que no veo"], [1, MV.hh < 12 ? "El pan de hoy está de lujo" : "En la plaza siempre queda guiso"], [0, "¡Voy ahora mismo!"]], { tras: (a) => { a.quiere = "comer"; }, por: "Tenía hambre y se lo ha contado" });
    tema("cansa", 8, (a) => cansancio(a) > 0.75, () => [[0, "Estoy que me caigo"], [1, "Siéntate un rato, anda"], [0, "Cinco minutos. O diez"]], { tras: (a) => { a.quiere = "descansa"; }, por: "Lleva muchas horas en pie" });
    tema("ayuda", 16, (a, b) => b.enAntes === "sucasa" || b.enAntes === "obra", (a, b) => [[0, "¿Te echo una mano?"], [1, b.enAntes === "sucasa" ? "¡Sujeta esta tabla!" : "¡Coge de ese lado!"], [0, "A la de tres… ¡tres!"], [1, "Así da gusto. ¡Gracias!"]], { tras: (a, b) => { a.quiere = "ayuda"; a.aQuien = b; }, por: "Ha visto a alguien trabajando y se ha ofrecido" });
    tema("mascota", 12, (a, b) => Boolean(b.mascota), (a, b) => [[0, "¿Cómo se llama?"], [1, b.mascota.especie === "tortuga" ? `${b.mascota.mote}. Es ironía` : `${b.mascota.mote}. Me sigue a todas partes`], [0, `¡Hola, ${b.mascota.mote}!`]], { tras: (a, b) => { b.mascota.mimo = reloj + 6; }, por: "Le ha hecho gracia su mascota" });
    tema("animal", 9, (a) => reloj - (a.veAnimalT ?? -1e9) < 200 && Boolean(NOMBRE_F[a.veAnimal]), (a) => a.veAnimal === "zorro" ? [[0, "He visto un zorro de arena"], [1, "¿Iba tras los trotadores?"], [0, "Sí, pero corren más. Siempre"]] : [[0, `He visto ${NOMBRE_F[a.veAnimal]} ahí fuera`], [1, "¿Se dejó acercar?"], [0, AMIGO_F(a) ? "Comió de mi mano" : "Salió corriendo. Normal"]], { por: "Acaba de ver un animal" });
    tema("lluvia", 14, () => MV.lluvia, () => [[0, "¡Cómo llueve!"], [1, "Al huerto le viene genial"], [0, "Y a mis botas, fatal"]]);
    tema("charcos", 8, () => MV.charcos && !MV.lluvia, () => [[0, "¡Cuidado con ese charco!"], [1, "Tarde. Ya lo he pisado"], [0, "Era hondo, ¿eh?"]]);
    tema("somos", 4, () => MV.n > 20, () => [[0, `Ya somos ${MV.n} en el planeta`], [1, "Y esta noche llegan más en la nave"], [0, "Habrá que hacer más pan"]]);
    tema("muro", 5, () => MV.muro >= 0, () => [[0, `La muralla va por el ${MV.muro} %`], [1, MV.muro > 70 ? "¡Ya casi la cerramos!" : "Piedra a piedra, llegará"], [0, "Yo ya he puesto la mía"]]);
    tema("nave", 12, () => MV.hh >= 21 && MV.hh < 23 && !MV.nave, () => [[0, "A las once llega la nave"], [1, "¿Vamos a recibir a los nuevos?"], [0, "Yo les llevo pan"]]);
    tema("mitin", 9, () => MV.mitin || (MV.hh >= 11.5 && MV.hh < 12) || (MV.hh >= 19.5 && MV.hh < 20), () => [[0, MV.mitin ? "¿Has oído al presidente?" : "¿Vas al mitin del presidente?"], [1, "Voy por los aplausos"], [0, "Yo, por si reparten algo"]]);
    tema("cueva", 9, () => MV.inc === "ida" || MV.inc === "reune", () => [[0, "Hoy salen hacia la cueva"], [1, "¿Qué le traerán al Emperador?"], [0, "Algo que brille, seguro"]]);
    tema("pieza", 8, () => MV.hh >= 15.9 && MV.hh < 18 && Boolean(CUEVA), () => [[0, "¿Has visto lo nuevo del Emperador?"], [1, "Le queda imponente"], [0, "No se lo quita ni para comer"]]);
    tema("explora", 6, () => MV.V && MV.V.fase !== "casa", () => MV.V.fase === "cuenta" ? [[0, `Dicen que ha encontrado ${MV.V.hallazgo}`], [1, "¡Quiero verlo!"], [0, "Lo está contando en la plaza"]] : [[0, `El Explorador anda por ${MV.V.dest.nombre}`], [1, "¿Qué encontrará esta vez?"], [0, "Algo raro. Siempre es algo raro"]]);
    tema("repara", 14, (a) => MV.A && MV.A.fase === "reparar" && a.lugar === MV.A.lugar, () => [[0, "¿Estás bien tras el ataque?"], [1, "Solo ha sido un susto"], [0, "Entre todos lo arreglamos"]]);
    tema("voto", 4, () => MV.hh >= 9 && MV.hh < 21, () => [[0, "¿Ya has votado hoy?"], [1, "En cuanto acabe esto"], [0, "¡Que cada voto cuenta!"]]);
    tema("desayuno", 8, () => MV.hh >= 7 && MV.hh < 10, () => [[0, "¿Has desayunado ya?"], [1, "Pan recién hecho. Aún quemaba"], [0, "Me has dado hambre"]]);
    tema("manana", 6, (a, b) => MV.hh >= 7 && MV.hh < 11 && conoce(a, b), (a, b) => [[0, "¡Buenos días! ¿Has dormido bien?"], [1, b.car === "sueno" ? "Poco. Siempre es poco" : "Como un tronco"], [0, "Pues a por el día"]]);
    tema("comer", 8, () => MV.hh >= 12 && MV.hh < 14, () => [[0, "¿Qué habrá hoy de comer?"], [1, "Guiso, como ayer"], [0, "Y como mañana. ¡Qué bien!"]]);
    tema("comido", 8, () => MV.hh >= 14 && MV.hh < 17, () => [[0, "He comido demasiado"], [1, "Yo he repetido dos veces"], [0, "Hoy la siesta es obligatoria"]]);
    tema("fiesta9", 9, () => MV.hh >= 18.5 && MV.hh < 21, () => [[0, "¿Vas a la fiesta de las nueve?"], [1, "No me la pierdo"], [0, "Te guardo sitio junto al fuego"]]);
    tema("baile", 10, () => MV.fr === "fiesta" && MV.hh < 23.5, () => [[0, "¡Qué bien suena hoy!"], [1, "¿Bailas o miras?"], [0, "Miro. Bailo fatal"], [1, "¡Aquí nadie baila bien!"]]);
    tema("tarde", 8, () => MV.hh >= 23 || MV.hh < 2, () => [[0, "Ya es tarde…"], [1, "Una canción más y a dormir"], [0, "Eso dijiste hace tres"]]);
    tema("juego", 4, (a, b) => conoce(a, b) && MV.fr !== "trabajo", (a) => { const g = a.r() < 0.5; return [[0, "¿Piedra, papel o tijera?"], [1, "¡Va! Una, dos y…"], [g ? 0 : 1, g ? "¡Piedra! Gano yo" : "¡Papel! Te he ganado"], [g ? 1 : 0, "¡La revancha!"]]; }, { tarea: "juega con", icono: "✊", por: "Tenían un rato libre" });
    tema("trabajo", 5, (a, b) => MV.fr === "trabajo" && conoce(a, b), () => [[0, "Hoy he trabajado un montón"], [1, "Te mereces un descanso"], [0, "Y un buen guiso"]]);
    tema("estrellas", 5, (a) => nocturnidad(Math.floor(a.x / T)) > 0.5, () => [[0, "Mira cuántas estrellas"], [1, "Esa de ahí se mueve"], [0, "Será otra nave con vecinos"]]);
    tema("sol", 5, (a) => nocturnidad(Math.floor(a.x / T)) <= 0.5, () => [[0, "Qué calor hace hoy"], [1, "Aquí el sol no se pone nunca"], [0, "Pues me voy a la sombra"]]);
    tema("redondo", 3, () => true, () => [[0, "Me duelen los pies"], [1, "Es que andas mucho"], [0, "Es que el planeta es redondo"]]);
    tema("chat", 3, () => true, () => [[0, "¿Sabes que nos están mirando?"], [1, "¿Quién?"], [0, "Los del chat 👀"]]);
    tema("casas", 4, () => MV.n > 40, () => [[0, "Cada día somos más"], [1, "Pronto no cabremos"], [0, "Habrá que hacer más casas"]]);
    function temaDe(a, b) { let tot = 0; const ok = []; for (const t of TEMAS) { if (a.temas.includes(t.id) || b.temas.includes(t.id) || !t.si(a, b)) continue; const w = TEMAS_REC.includes(t.id) ? t.w / 8 : t.w; ok.push([t, w]); tot += w; } if (!ok.length) return TEMAS.find((t) => t.id === "varios"); let u = a.r() * tot; for (const [t, w] of ok) { u -= w; if (u <= 0) return t; } return ok[ok.length - 1][0]; }
    function conversa(a, b) { if (b.en !== "charla" && b.en !== "vida") b.enAntes = b.en; const t = temaDe(a, b); a.temas.push(t.id); if (a.temas.length > 9) a.temas.shift(); b.temas.push(t.id); if (b.temas.length > 9) b.temas.shift(); TEMAS_REC.push(t.id); if (TEMAS_REC.length > 12) TEMAS_REC.shift();
      habla([a, b], t.L(a, b), t.tarea || "charla con", t.icono || "💬", t.por || (conoce(a, b) ? "Se ha encontrado con alguien que conoce" : "Se han cruzado y se han puesto a hablar")); if (t.tras) t.tras(a, b); }
    // Lo que dice cada uno por su cuenta: según lo que hace, lo que necesita y lo que pasa (no la misma lista para todos)
    const PIENSA = [[/formación|lanza|escudo|combate|desfil|marcha/, ["¡Un, dos! ¡Un, dos!", "¡Por el Imperio!", "Este escudo pesa lo suyo", "¿Cuánto queda de instrucción?"]], [/su casa|clava|sierra|tejas|mide la pared|cimientos|levanta la obra|piedra|argamasa|andamio/, ["Esto ya va tomando forma", "Otra más y descanso", "¡Cuidado ahí abajo!", "Me está quedando recto. Creo", "Va a ser la casa más bonita"]], [/come|guiso|desayuna|pan|merienda/, ["Mmm… qué rico", "¿Queda más?", "El guiso de hoy, de diez"]], [/baila|fiesta|canta|brinda|hoguera/, ["¡Qué buena noche!", "¡Otra canción!", "Hoy no me acuesto pronto"]], [/excursión|paisaje|tesoros|mapa|piedras bonitas/, ["Qué grande es este planeta", "Desde aquí se ve todo", "¿Por dónde se volvía?"]], [/presidente|discurso/, ["¡Bien dicho!", "¿Qué ha dicho? No he oído", "¡Bravo!"]], [/esconde/, ["¿Ya se han ido?", "Avisad cuando acabe"]], [/lluvia|corre a casa/, ["¡Que me mojo!", "Me encanta cómo huele la lluvia", "¡Mi ropa tendida!"]], [/aros|roca|rayos|aterrizaje/, ["¡Mirad qué altura!", "Esto no lo hace cualquiera", "Mañana tendré agujetas"]], [/pesca|red/, ["Hoy pican, lo noto", "Chsss… que se asustan"]], [/huerto|semillas|zanahorias|cosecha|ara la/, ["Este año la cosecha es buena", "Crece, zanahoria, crece"]], [/hechizo|pociones|estrellas/, ["Abracadabra… no, así no era", "Casi me sale"]]];
    const DEFENSA = { guardia: ["¡Formad delante de la plaza!", "¡Escudos juntos!"], policia: ["¡Atrás, vecinos! ¡Paso!"], imperial: ["¡Lanzas al frente!", "¡Que no pase ni uno!"], mago: ["¡Apartad, que lanzo!", "¡Chispas al de la izquierda!"], cazador: ["¡Yo cubro desde atrás!"], superheroe: ["¡El grande es mío!"], mercenario: ["¡Esto se cobra aparte!"], curandero: ["¡Traedme a los heridos!"], _: ["¡Fuera de aquí!", "¡Por el planeta!", "¡Yo ayudo con piedras!", "¡Juntos, que somos más!", "¡Ese es mío!", "¡Que no lleguen a las casas!", "¡Cubrid ese lado!", "¡Aguantad, que ya se van!", "¡Por el Emperador!"] };
    function vidaDice(p) { // → true: ya está (ha dicho lo suyo o calla); false: su frase de siempre
      if (p.id === "emperador" && p.vi != null) return reloj < (p.respT || 0) || MV.BI ? true : empDice(p); // 👑
      if (p.vi == null || p.especial || p.mercader) return false;
      if (p.tarea === "duerme" || reloj < p.vHasta) return true; // dormido no habla; en una conversación, lo que toca
      const t = p.tarea || "", u = p.r();
      if (MV.A && MV.A.fase === "ataque" && p.lugar === MV.A.lugar) { const l = /defiende|protege|piedras|cerrar el paso|disparar/.test(t) ? [...(DEFENSA[p.oficio] || []), ...DEFENSA._] : /esconde/.test(t) ? ["¿Ya se han ido?", "Avisad cuando acabe", "Chsss… que no nos oigan", "Yo vigilo la puerta. Desde dentro", "¿Alguien ha cerrado la ventana?"] : ["¡Que vienen!", "¡A cubierto!", "¡Avisad a la guardia!", "¡Todos juntos!"]; diceV(p, eligeV(p, l), 3); return true; }
      if (p.frases && u < 0.6) return false;
      const ham = hambre(p), can = cansancio(p); let l = null;
      if (u > 0.88 && ham > 0.8 && MV.fr !== "comida") l = ["¿A qué hora se come?", "Huele a pan desde aquí", "Me rugen las tripas", "Me comería un trotador. Es un decir", "¿Alguien lleva un pan encima?", "Sueño con un cuenco de guiso"];
      else if (u > 0.88 && can > 0.8) l = ["Hoy caigo en la cama", "Qué ganas de sentarme", "Un descansito no vendría mal", "Me pesan hasta las pestañas", "Hoy duermo del tirón"];
      else if (u < 0.2 && PIENSA_OFI[p.oficio] && MV.fr === "trabajo") l = PIENSA_OFI[p.oficio];
      else if (u > 0.94 && ganas(p) > 0.9) l = ["¿Dónde anda todo el mundo?", "Me apetece charlar un rato", "¿Nadie tiene un rato para hablar?"];
      else if (u > 0.3) { for (const [re, L] of PIENSA) if (re.test(t)) { l = L; break; } }
      if (!l) { const noche = nocturnidad(Math.floor(p.x / T)) > 0.5; l = [];
        if (MV.hh >= 7 && MV.hh < 10) l.push("Buenos días, planeta", "Hoy va a ser un buen día"); if (MV.hh >= 21 && MV.hh < 23) l.push("A las once llega la nave"); if (MV.hh >= 23 || MV.hh < 5) l.push("Mañana madrugo… creo");
        if (MV.muro >= 0 && p.lugar === "palacio") l.push(`La muralla, al ${MV.muro} %. ¡Vamos!`); l.push(`Ya somos ${MV.n}. ¡Quién lo diría!`, "Me encanta este planeta", "¿Qué se votará mañana?", "Tengo que escribir a casa", "Hoy me ha cundido el día", "¿Dónde dejé las llaves?", "Qué bien se respira aquí");
        if (MV.hh >= 10 && MV.hh < 14) l.push("¿Qué habrá hoy de comer?", "La mañana se pasa volando"); if (MV.hh >= 16 && MV.hh < 21) l.push("Esta noche, a la plaza", "La tarde está para pasear"); if (MV.fr === "fiesta") l.push("¡Qué ambiente hay hoy!", "Esta canción me la sé");
        if (MV.V && MV.V.fase === "cuenta") l.push("A ver qué cuenta el Explorador"); if (MV.charcos) l.push("Cuidado, que hay charcos"); if (p.desde != null && p.apuntado) l.push(Number(estado.dia) - Number(p.desde) < 1 ? "Mi primer día aquí. ¡Qué nervios!" : `Llevo aquí desde el día ${p.desde}`);
        if (p.lugar === "palacio") l.push("Desde aquí se ve el palacio", "Qué plaza más bonita tenemos"); else l.push("En mi barrio se vive muy bien");
        if (noche) l.push("Mira cuántas estrellas", "Aquí nunca amanece", "Esas setas brillan más hoy", "Qué fresquito se está"); else l.push("Este sol no se pone nunca", "Qué calor hace hoy", "Necesito un sombrero más grande");
        if (p.car === "nubes") l.push("¿Y si el planeta fuera cuadrado?"); if (p.car === "come") l.push("¿Merendamos?"); if (p.car === "mira") l.push("¿Qué habrá detrás de esa duna?"); if (p.car === "sueno") l.push("Cinco minutitos más…"); if (p.car === "broma") l.push("Tengo un chiste nuevo. Es malísimo"); if (p.mascota) l.push(`¿A que sí, ${p.mascota.mote}?`); }
      diceV(p, eligeV(p, l), 3.2); return true; }
    // Lo vistoso: el Emperador, la nave, un personaje peculiar, un animal, una mascota
    const SALUDO_EMP = { heredero: ["¿Cuándo heredo, Majestad?"], villano: ["Bonito trono. Solo miraba"], duende: ["¡Grrr… digo, viva!"], presidente: ["Majestad, ¿un debate?"], santa: ["Su corona nueva, en camino"], lancero: ["¡Lanza en alto, Majestad!"], espartano: ["¡Au! ¡Au! ¡Majestad!"], aprendiz: ["El maestro le manda saludos"], guardia: ["¡A sus órdenes!"], imperial: ["¡A sus órdenes, Majestad!"], heroe: ["¡El cielo está vigilado, Majestad!"], _: ["¡Majestad!", "¡Viva el Emperador!", "¡Buen día, Majestad!", "¡Qué corona más bonita!"] };
    const RESP_EMP = ["Seguid así", "Buen trabajo", "Este planeta va bien", "Os veo. A todos"];
    const VER_NAVE = ["¡Ya baja la nave!", "¡Vienen vecinos nuevos!", "¡Cuántos son!", "¡Hola a todos!", "¡Aquí, aquí! ¡Hay sitio!", "¡Que alguien traiga pan!"];
    function reacciona(p, quieto) { // → true si ya ha hecho algo
      if (reloj - p.vioT < 45) return false;
      const N = MV.nave; if (N && p.vioNave !== N && reloj > N.a - 3 && Math.abs(p.y - N.y) < 130 && Math.abs(distX(p.x, N.x, PW)) < 170) { p.vioNave = N; p.vioT = reloj; p.dir = haciaX(N.x, p.x, PW) > 0 ? 1 : -1; if (quieto) quedaV(p, "mira llegar la nave", "🚀", 7 + p.r() * 5, "Ha llegado la nave con vecinos nuevos"); if (p.r() < 0.5) diceV(p, VER_NAVE[(p.r() * VER_NAVE.length) | 0], 3); VIDA_N.reacciones++; return true; }
      if (EMP && !EMP.oculto && Math.abs(p.y - EMP.y) < 26 && Math.abs(distX(p.x, EMP.x, PW)) < 34 && reloj - (p.vioEmp ?? -1e9) > 150) { p.vioEmp = reloj; p.vioT = reloj;
        if (reloj > (EMP.respT || 0) && EMP.estado !== "anda" || reloj > (EMP.respT || 0) + 20) hablaEmp(p, quieto); // 👑 el Emperador le contesta
        else { mira(p, EMP); const l = SALUDO_EMP[p.vist] || SALUDO_EMP[p.oficio] || SALUDO_EMP._; diceV(p, eligeV(p, l), 3); if (quieto) quedaV(p, "saluda al Emperador", "🙇", 3.5, "El Emperador ha pasado a su lado"); } VIDA_N.reacciones++; return true; }
      if (quieto && reloj - (p.veAnimalT ?? -1e9) < 1.6 && NOMBRE_F[p.veAnimal] && enCalma(p)) { p.vioT = reloj; const n = NOMBRE_F[p.veAnimal], am = AMIGO_F(p);
        quedaV(p, p.veAnimal === "zorro" ? "mira un zorro de arena de lejos" : p.oficio === "domador" ? `intenta amansar ${n}` : am ? `da de comer a ${n}` : `mira ${n}`, am ? "🌾" : "👀", 5 + p.r() * 4, am ? "Los animales se le acercan" : "Se ha cruzado con un animal");
        diceV(p, p.veAnimal === "zorro" ? "¡Un zorro de arena! De lejos, mejor" : am ? "Ven, bonito… despacio" : ["¡Mira, " + n + "!", "Chsss… que no se vaya", "¡Qué bonito!"][(p.r() * 3) | 0], 3); VIDA_N.reacciones++; return true; }
      if (!quieto || !enCalma(p) || !(MASCOTAS.length || HAY_VIST) || p.r() > 0.3) return false;
      const q = cercaV(p, (o) => (o.mascota && o.mascota.y > 0 && reloj > o.mascota.mimo + 60 && !o.oculto) || (o.vist && o.vi != null && reloj - (o.vistoT ?? -1e9) > 70 && parado(o)));
      if (q && q.mascota && q !== p && reloj > q.mascota.mimo + 60 && Math.abs(q.mascota.y - p.y) < 14 && Math.abs(distX(q.mascota.x, p.x, PW)) < 18) { const m = q.mascota; m.mimo = reloj + 6; p.vioT = reloj; p.dir = haciaX(m.x, p.x, PW) > 0 ? 1 : -1; quedaV(p, `acaricia a ${m.mote}, ${MASCOTA_N[m.especie][0]} de ${q.nombre}`, "🐾", 6, "No se resiste a una mascota"); diceV(p, [`¡Hola, ${m.mote}!`, "¿Quién es lo más bonito del planeta?", `¡Qué suave, ${m.mote}!`][(p.r() * 3) | 0], 3); VIDA_N.mimos++; return true; }
      if (q && q.vist && VIST_CHARLA[q.vist] && Math.abs(q.y - p.y) < 9 && Math.abs(distX(q.x, p.x, PW)) < 15) { q.vistoT = reloj; p.vioT = reloj; conversa(p, q); VIDA_N.reacciones++; return true; }
      return false; }
    function piensa(p) { // lo que hace cada vecino cuando le toca mirar a su alrededor
      if (p.antes && reloj >= p.vHasta - 1.8) { if (p.estado === "tarea" && !p.va && (p.en === "charla" || p.en === "vida") && !p.quiere) { p.tarea = p.antes[0]; p.icono = p.antes[1]; p.en = p.antes[2]; p.espera = Math.max(p.espera, p.antes[3], 3); } p.antes = null; }
      if (!despierto(p) || p.id === "emperador") return;
      const quieto = parado(p), pasea = paseando(p), libre = quieto || pasea;
      if (MV.lluvia) { if (!p.mojado && p.estado === "anda" && reloj >= p.hasta) { p.mojado = true; diceV(p, p.oficio === "granjero" ? "¡Agua para el huerto!" : p.nino ? "¡A los charcos!" : p.car === "come" ? "¡El pan, que se moja!" : ["¡Que me mojo!", "¡Corre, corre!", "¡Mi ropa tendida!"][(p.r() * 3) | 0], 2.6); } } else p.mojado = false;
      if (p.mascota && quieto && p.mascota.y > 0 && reloj - p.vioT > 120 && p.r() < 0.15) { const m = p.mascota; m.mimo = reloj + 6; p.vioT = reloj; p.dir = haciaX(m.x, p.x, PW) > 0 ? 1 : -1; quedaV(p, `acaricia a ${m.mote}`, "🐾", 6, `${m.mote} es ${MASCOTA_N[m.especie][1]}`); diceV(p, [`¿Quién es lo mejor del planeta? ¡${m.mote}!`, `Muy bien, ${m.mote}`, "¿Damos un paseo?"][(p.r() * 3) | 0], 3); VIDA_N.mimos++; return; }
      if (reacciona(p, libre)) return;
      if (!enCalma(p) || MV.nave) return;
      // un saludo al pasar (sin pararse) a quien conoce
      if (p.estado === "anda" && reloj - p.saludoT > 90 && reloj >= p.hasta) { const q = cercaV(p, (o) => despierto(o) && o.ultSaludo !== p.vi && Math.abs(o.y - p.y) < 8 && Math.abs(distX(o.x, p.x, PW)) < 13 && reloj >= o.hasta && conoce(p, o));
        if (q) { p.saludoT = reloj; q.saludoT = reloj; p.ultSaludo = q.vi; q.ultSaludo = p.vi; diceV(p, eligeV(p, SALUDA_V(p, q)), 2.2); DICHOS.push([reloj + 1.1, q, eligeV(q, RESPONDE_V(q, p)), 1]); VIDA_N.saludos++; return; } }
      if (!libre) return;
      const g = ganas(p); if (g < 0.35 || p.r() > 0.25 + g * 0.5) return;
      // alguien parado al lado: a charlar. Si ya hay dos charlando y los conoce, se une al corrillo
      const q = cercaV(p, (o) => Math.abs(o.y - p.y) < 8 && Math.abs(distX(o.x, p.x, PW)) < 14 && (Math.abs(o.y - p.y) > 2.5 || Math.abs(distX(o.x, p.x, PW)) > 4) && ((parado(o) || paseando(o)) || (o.corro && o.corro.n < 3 && o.corro.fin > reloj + 3 && o.vHasta > reloj && conoce(p, o))));
      if (!q) return;
      if (q.corro && q.vHasta > reloj && q.corro.fin > reloj) { const c = q.corro, d = c.fin - reloj + 3.2; c.n++; quedaV(p, `se une a la charla de ${q.nombre}`, "💬", d, "Ha visto un corrillo y se ha acercado"); p.en = "charla"; p.hablo = reloj + d; mira(p, q); p.corro = c; p.charla = d + 6;
        DICHOS.push([reloj + 0.4, p, ["¿De qué habláis?", "¿Me he perdido algo?", "¡Contadme!", "¿Hay sitio para alguien más?"][(p.r() * 4) | 0]], [c.fin + 0.2, c.ult === p ? q : c.ult, ["De todo un poco. ¡Quédate!", "Llegas a lo mejor", "Ahora te ponemos al día", "¡Siempre hay sitio!"][(p.r() * 4) | 0]]); p.vHasta = reloj + d;
        for (const o of c.m) { o.espera += 3.2; o.vHasta += 3.2; } VIDA_N.corrillos++; return; }
      conversa(p, q); }
    function vidaPaso(dt) { if (!VIDA_ON) return; vgT -= dt; if (vgT <= 0) { vgT = 0.5; rejillaV(); mundoV(); }
      if (!MV.BI) { const n = Math.max(1, Math.ceil(gente.length * dt / 1.5)); for (let i = 0; i < n; i++) { vK = (vK + 1) % gente.length; piensa(gente[vK]); } }
      PASO_V++; }
    // Comprar y vender entre vecinos: quien tiene oficio de vender atiende de verdad a quien se le acerca
    const VENDE_V = { panadero: ["compra", "una hogaza", "🥖", 1, -1, "¿Te queda pan?", "La última hogaza. Aún quema", "¡Me la llevo puesta!"], cocinero: ["compra", "un cuenco de guiso", "🍲", 1, -1, "¿Me pones un cuenco?", "Con doble de zanahoria", "Así da gusto tener hambre"], granjero: ["compra", "una manzana", "🍎", 1, 0, "¿A cuánto las manzanas?", "Para ti, la más grande", "¡Qué buena pinta!"], pescador: ["compra", "un pescado", "🐟", 1, -1, "¿Qué ha salido hoy?", "Uno pequeño pero valiente", "Me lo quedo. Por valiente"], herrero: ["encarga", "una herradura", "🧲", 0, -1, "¿Me arreglas la pala?", "Te la dejo como nueva", "Así da gusto cavar"], comerciante: ["compra", "una lámpara", "🏮", 0, 2, "¿Qué tienes hoy?", "Lámparas, paños y gangas", "Ponme una ganga"], boticaria: ["compra", "un frasco de jarabe", "🧪", 0, 3, "¿Algo para las agujetas?", "Dos gotas antes de dormir", "¿Y si me paso?", "Duermes hasta el jueves"], curandero: ["compra", "un ungüento", "🧴", 0, -1, "¿Tienes algo para los callos?", "Ungüento de cactus. Sin pinchos", "Menos mal"], mago: ["compra", "una poción", "🧪", 0, 3, "¿Tienes pociones?", "De la suerte. Casi nueva", "¿Casi?", "Solo se usó un lunes"], minero: ["compra", "un cristal", "💎", 0, 4, "¿Me vendes un cristal?", "Este brilla solo", "Perfecto para leer de noche"], esteticista: ["encarga", "un corte de pelo", "💈", 0, -1, "¿Me cortas las puntas?", "Siéntate, es un momento", "Solo las puntas, ¿eh?"], lenador: ["compra", "un haz de leña", "🪵", 0, -1, "¿Te sobra leña?", "Seca y bien cortada", "Hoy enciendo la chimenea"], musico: ["encarga", "una canción", "🎶", 0, -1, "¿Me tocas una?", "¿Alegre o muy alegre?", "¡Muy alegre!"], ingeniero: ["encarga", "un arreglo", "🔧", 0, -1, "¿Me miras la lámpara?", "Tenía un tornillo flojo", "¡Como yo!"] };
    const VEND_L = {}; for (const p of gente) if (p.apuntado && VENDE_V[p.oficio] && !p.vist) (VEND_L[p.lugar] ||= []).push(p);
    const COMIDAS = [["come un bocadillo junto al fuego", "🥪"], ["merienda pan con miel", "🍯"], ["come fruta del huerto", "🍎"], ["come un cuenco de guiso", "🍲"]];
    const irA = (p, cerca, q, tarea, icono, k, porque) => { const lado = haciaX(p.x, q.x, PW) >= 0 ? 1 : -1; for (const s of [lado, -lado]) if (cerca(envolver(q.x + s * 8, PW), q.y + 1, 1.5, "vida", tarea, icono)) { p.vida = { k, q, t: reloj }; p.porque = porque; p.porqueT = tarea; return true; } return false; };
    function vidaDecide(p, fr, cerca) { // en sus ratos (y en algún descanso del trabajo): lo que le pide el cuerpo. true = ya tiene plan
      if (p.vi == null || p.nino || !enCalma(p) || MV.nave || reloj < p.vHasta) return false;
      const enTajo = fr === "trabajo" && p.car !== "nubes", u = p.r(), L = LUGARES[p.lugar] || { x: p.casa[0], y: p.casa[1] };
      if (p.quiere) { const que = p.quiere; p.quiere = "";
        if (que === "huir") { if (cerca(p.casa[0], p.casa[1], 3, "dormir", "vuelve deprisa a casa", "😰")) { p.porque = "Ha visto algo que no le ha gustado nada"; p.porqueT = p.tarea; return true; } return false; }
        if (que === "descansa") { quedaV(p, "descansa un rato", "😮‍💨", 12 + p.r() * 8, "Lleva muchas horas en pie"); p.descanso = reloj; return true; }
        if (que === "ayuda" && p.aQuien && Math.hypot(distX(p.aQuien.x, p.x, PW), p.aQuien.y - p.y) < 40) { const q = p.aQuien; quedaV(p, `clava tablas con ${q.nombre}`, "🔨", 14 + p.r() * 10, "Se ha ofrecido a ayudar"); mira(p, q); VIDA_N.ayudas++; return true; }
        if (que === "comer") { const V = (VEND_L[p.lugar] || []).filter((q) => VENDE_V[q.oficio][3] && q !== p && parado(q) && Math.hypot(distX(q.x, p.x, PW), q.y - p.y) < 240), q = V[(p.r() * V.length) | 0]; if (q && irA(p, cerca, q, `va a comprarle ${VENDE_V[q.oficio][1]} a ${q.nombre}`, "🪙", "compra", "Tenía hambre")) return true;
          if (cerca(L.x, L.y + 30, 18, "vida", "va a por algo de comer", "🍲")) { p.vida = { k: "come" }; p.porque = "Tenía hambre"; p.porqueT = p.tarea; return true; } }
        return false; }
      if (u > (enTajo ? 0.1 : 0.3) || reloj < (p.vdT || 0)) return false; p.vdT = reloj + 3; // casi siempre, a lo suyo (y no se lo piensa más de una vez cada 3 s)
      const ham = hambre(p), can = cansancio(p), g = ganas(p), v = p.r();
      if (ham > 0.8 && fr !== "comida" && v < 0.5) { p.quiere = "comer"; return vidaDecide(p, fr, cerca); } // (una sola vuelta: «quiere» se gasta al entrar)
      if (can > 0.8 && v < 0.35 && fr !== "fiesta") { quedaV(p, MV.hh < 10 && p.car === "sueno" ? "echa una cabezadita" : "descansa un rato", "😮‍💨", 12 + p.r() * 8, p.car === "sueno" ? "Le cuesta madrugar" : "Lleva muchas horas en pie"); p.descanso = reloj; return true; }
      if (v < 0.3 && (VEND_L[p.lugar] || []).length && !p.lleva) { const V = VEND_L[p.lugar], q = V[(p.r() * V.length) | 0]; // de compras a un vecino con oficio
        if (q !== p && q.oficio !== p.oficio && parado(q) && Math.hypot(distX(q.x, p.x, PW), q.y - p.y) < 200 && irA(p, cerca, q, `va a comprarle ${VENDE_V[q.oficio][1]} a ${q.nombre}`, "🪙", "compra", "Necesitaba " + VENDE_V[q.oficio][1])) return true; }
      if (g > 0.8 || p.car === "ayuda") { // busca compañía (o a quien echar una mano) entre los que tiene cerca
        const ay = p.car === "ayuda" || v > 0.7, q = cercaV(p, (o) => parado(o) && o.vi !== p.ultCon && (ay ? o.en === "sucasa" || o.en === "obra" : conoce(p, o)) && Math.abs(distX(o.x, p.x, PW)) > 6, 2);
        if (q && irA(p, cerca, q, ay ? `se acerca a ayudar a ${q.nombre}` : `se acerca a hablar con ${q.nombre}`, ay ? "🤝" : "💬", "charla", ay ? "Le gusta echar una mano" : "Tenía ganas de compañía")) { p.ultCon = q.vi; return true; } }
      return false; }
    function vidaLlega(p) { // ha llegado a donde le llevaba su plan
      const V = p.vida; p.vida = null; if (!V) return false;
      if (V.k === "come") { const c = COMIDAS[(p.r() * COMIDAS.length) | 0]; quedaV(p, c[0], c[1], 10 + p.r() * 7, "Tenía hambre"); p.comio = MV.hh; return true; }
      const q = V.q, cerca2 = q && Math.hypot(distX(q.x, p.x, PW), q.y - p.y) < 17 && parado(q);
      if (!cerca2) { quedaV(p, `busca a ${q ? q.nombre : "alguien"}`, "👀", 3 + p.r() * 2, "Iba a ver a alguien, pero ya no está"); diceV(p, ["¿Dónde se habrá metido?", "Pues estaba aquí hace nada", "Otro día será"][(p.r() * 3) | 0], 2.6); return true; }
      if (V.k === "charla") { conversa(p, q); return true; }
      if (V.k === "compra") { const [verbo, cosa, ic, come, gi, ...F] = VENDE_V[q.oficio]; if (q.en !== "charla" && q.en !== "vida") q.enAntes = q.en;
        habla([p, q], F.map((t, i) => [i % 2, t]), "", ic, ""); p.tarea = `${verbo === "compra" ? "compra" : "le encarga"} ${cosa} a ${q.nombre}`; q.tarea = `atiende a ${p.nombre}`; p.icono = "🪙"; p.porque = come ? "Tenía hambre" : "Lo necesitaba y lo tiene alguien del barrio"; p.porqueT = p.tarea; q.porque = "Es su oficio: tiene clientela"; q.porqueT = q.tarea;
        q.ventas++; if (come) p.comio = MV.hh; if (gi >= 0) p.lleva = { i: gi, hasta: reloj + 50 }; VIDA_N.tratos++; VIDA_N.charlas--; return true; }
      return false; }
    // Para la ficha de cada uno: por qué hace lo que hace, cómo es, cómo está y con quién va
    const PORQUE_EN = { curro: "Es su turno de trabajo", obra: "Hoy toca levantar lo que se votó", sucasa: "Su casa aún no está terminada", comida: "Es la hora de comer con los vecinos", fiesta: "A las nueve hay fiesta en la plaza", despertar: "Acaba de levantarse", mitin: "Hay mitin del presidente", visita: "Le apetecía ver a alguien", amigo: "Le gusta pasar el rato en compañía", pareja: "Pasean un rato cada día", explora: "Le gusta ver mundo", compra: "No quedaba pan en casa", taberna: "Después de la fiesta, un brindis", forja: "La forja no se enciende sola", hornea: "El pan tiene que estar antes de las diez", defiende: "Están atacando su barrio", repara: "Hay que arreglar lo que rompió el ataque", cura: "Hay heridos tras el ataque", herido: "Se llevó un golpe en el ataque", cumple: "¡Es su fiesta!", cumplefiesta: "Hay una fiesta de cumpleaños", misa: "Es domingo", dj: "Sin música no hay fiesta", corte: "Quiere conquistar al Emperador con flores", mcoge: "La muralla necesita piedra", mpone: "La muralla necesita piedra", talar: "Hace falta leña", soltar: "Hace falta leña" };
    const PORQUE_RE = [[/^duerme/, "Es hora de dormir"], [/lluvia|corre a casa/, "Llueve y no quiere mojarse"], [/incursi|cueva|tesoro al Emperador/, "Le ha tocado la incursión a la cueva"], [/formación|con la lanza|con el escudo|combate|desfil|dirige la marcha|corrige a los/, "Es hora de instrucción en el cuartel"], [/aros|roca|rayos|aterrizaje/, "Entrena con los Superhombres Imperiales"], [/amansa|galope|saltar|armadura de guerra/, "Es la hora de la doma"], [/reparte el pan|deja pan/, "El pan se reparte recién hecho"], [/eclipse/, "No todos los días hay un eclipse"], [/esconde/, "Hay un ataque y no es de pelear"], [/^pasea$/, "Estira las piernas"], [/^llega$/, "Acaba de bajar de la nave"], [/excursión/, "Le gusta ver mundo"], [/visitar/, "Le apetecía ver a alguien"], [/va con /, "Le gusta pasar el rato en compañía"], [/su casa/, "Su casa aún no está terminada"], [/a la obra/, "Hoy toca levantar lo que se votó"], [/a comer/, "Es la hora de comer con los vecinos"], [/a la fiesta/, "A las nueve hay fiesta en la plaza"], [/vuelve a casa/, "Es hora de dormir"], [/piedra/, "La muralla necesita piedra"], [/género|turno|regatea|compra /, "Ha llegado el mercader a la plaza"]];
    function vidaDe(p) { if (!VIDA_ON || p.vi == null || p.especial || p.mercader || p.id === "emperador") return null;
      const t = p.tarea || ""; let porque = p.porque && p.porqueT === t ? p.porque : ""; if (!porque) { for (const [re, tx] of PORQUE_RE) if (re.test(t)) { porque = tx; break; } if (!porque && p.estado === "tarea") porque = PORQUE_EN[p.en] || (p.tareas ? "Es lo suyo: su oficio" : ""); }
      const ham = hambre(p), can = cansancio(p), g = ganas(p), est = []; if (t !== "duerme") { if (ham > 0.7) est.push("🍲 Con hambre"); if (can > 0.75) est.push("😴 Con sueño"); if (g > 0.85) est.push("💬 Con ganas de charlar"); } if (p.pique >= 0 && gente[p.pique]) est.push(`😤 Picado (de broma) con ${gente[p.pique].nombre}`);
      const m = p.mascota; return { porque, caracter: CARACTER[p.car], estado: est.length ? est.join(" · ") : t === "duerme" ? "" : "😊 A gusto", mascota: m ? `Con ${MASCOTA_N[m.especie][1]} ${m.mote}` : "", ventas: p.ventas ? `Hoy ha atendido a ${p.ventas} ${p.ventas === 1 ? "vecino" : "vecinos"}` : "", con: p.conQuien && reloj - p.hablo < 300 && reloj >= p.vHasta ? `Acaba de hablar con ${p.conQuien}` : "" }; }
    // ── 🧠 VIDA, segunda tanda (petición del creador, 23-12 noche): muchas más conversaciones y tratos entre vecinos (por pareja de
    // oficios, por el edificio que tienen al lado, la votación, la era, la casa en obras, veteranos con recién llegados, regalos,
    // préstamos, retos, enseñar el oficio, cotilleos, canciones, fotos…) y un Emperador que habla con quien se le acerca.
    // Se repite poco: cada tema recuerda sus últimas variantes, el mundo los últimos temas y cada vecino sus últimas frases.
    const TEMAS_REC = [], DICHAS_V = [];
    const eligeV = (p, l) => { let t = l[(p.r() * l.length) | 0]; for (let k = 0; k < 5 && (DICHAS_V.includes(t) || (p.ult6 && p.ult6.includes(t))); k++) t = l[(p.r() * l.length) | 0]; DICHAS_V.push(t); if (DICHAS_V.length > 48) DICHAS_V.shift(); (p.ult6 ||= []).push(t); if (p.ult6.length > 6) p.ult6.shift(); return t; };
    const temaV = (id, w, si, V, o) => { const t = { id, w, si, rec: [], L: (a, b) => { const l = typeof V === "function" ? V(a, b) : V; let k = (a.r() * l.length) | 0; for (let n = 0; n < 5 && t.rec.includes(k); n++) k = (k + 1) % l.length; t.rec.push(k); if (t.rec.length > Math.min(5, l.length - 1)) t.rec.shift(); return l[k].map((x, i) => (Array.isArray(x) ? x : [i % 2, x])); }, ...(o || {}) }; TEMAS.push(t); return t; };
    const tareaB = (txt) => (a, b) => { b.tarea = `${txt} ${a.nombre}`; b.porqueT = b.tarea; };
    const OFI_MAS = { granjero: [["¿Llueve bastante para el huerto?", "Riego yo. Con mucho cariño", "Se nota en los tomates"], ["¿Qué plantas ahora?", "Calabazas. Enormes, espero", "Con una comemos todos"]], pescador: [["¿A qué hora pican más?", "Cuando no miras", "Qué listos son"], ["¿Me enseñas ese nudo?", "Vuelta, vuelta y tirón", "Me he atado el dedo"]], minero: [["¿Está muy oscuro ahí abajo?", "Para eso llevo el casco con luz", "Yo me quedo arriba"]], mago: [["¿Adivinas el futuro?", "Veo… que hoy cenas guiso", "¡Increíble! Como ayer"], ["¿Esa varita funciona?", "Los días pares", "¿Y hoy qué día es?"]], herrero: [["¡Qué calor da la forja!", "En invierno tengo cola", "Aquí nunca es invierno"], ["¿Qué estás forjando?", "Una herradura de la suerte", "¿Y da suerte?", "Al trotador, mucha"]], guardia: [["¿Has visto algo raro?", "Un lagarto con muy mala cara", "Detenlo, por si acaso"], ["¿No te aburres en la puerta?", "Cuento nubes. Voy por la mil", "Aquí casi no hay nubes…"]], imperial: [["¿Pesa mucho la armadura?", "Solo al subir escaleras", "Por eso el cuartel es bajo"], ["¿Quién manda en la tropa?", "El que grita «¡un, dos!»", "Entonces mando yo: ¡un, dos!"]], ingeniero: [["¿Eso echa humo aposta?", "Aposta, aposta… digamos que sí", "Me aparto un poco"], ["¿Me arreglas el tejado?", "Te hago uno que se abre solo", "Con que no gotee, me vale"]], explorador: [["¿Qué hay más allá de las dunas?", "Más dunas. Y un cactus simpático", "Dale recuerdos"], ["¿No te pierdes nunca?", "Perderse es explorar sin querer", "Me lo apunto"]], comerciante: [["¿Me fías hasta mañana?", "Mañana fío. Hoy no", "Eso dijiste ayer"], ["¿De dónde traes todo esto?", "Secreto de mercader", "Del puesto de al lado, ¿no?"]], obrero: [["¿Cuántas casas llevas?", "He perdido la cuenta. ¡Y los guantes!", "Los guantes los llevas puestos"], ["¿Queda mucho andamio?", "Lo que tarde en llegar el bocadillo", "Voy a por él"]], curandero: [["¿Algo para las agujetas?", "Descanso y un caldo", "Me gusta tu medicina"]], futbolista: [["¿Quién va ganando?", "Nosotros. Aún no hay rival", "Así cualquiera"], ["¿Me enseñas un regate?", "Mira: pim, pam y… ¿y el balón?", "Se lo ha llevado un trotador"]], cientifico: [["¿Para qué sirve ese aparato?", "Mide cosas. Muchas cosas", "¿Y qué dice?", "Que es hora de merendar"]], domador: [["¿Cuál es el más travieso?", "El pequeño. Me esconde las botas", "Qué listo"]], cocinero: [["¿Hoy qué cocinas?", "Guiso. Pero con otro nombre", "¡Suena delicioso!"]], musico: [["¿Cuál es tu canción favorita?", "La que aún no he escrito", "Pues date prisa"]], piloto: [["¿Vuela bien esa nave?", "Hacia abajo, de maravilla", "Mejor voy andando"]], cazador: [["¿Sigues algún rastro?", "El del olor a pan", "Ese lo seguimos todos"]], lenador: [["¿Ese árbol también?", "Ese no. Ese me cae bien", "Tienes buen corazón"]], esteticista: [["¿Qué se lleva esta temporada?", "Flequillo imperial", "Ponme dos"]], pirata: [["¿Tienes un mapa del tesoro?", "Tengo el mapa. Falta el tesoro", "Algo es algo"]], superheroe: [["¿Cuál es tu punto débil?", "Los lunes", "Como todo el mundo"]], mercenario: [["¿Cuánto cobras por vigilar?", "Un pan por hora", "Barato no eres"]] };
    temaV("oficio2", 7, (a, b) => Boolean(OFI_MAS[b.oficio]) && !b.vist, (a, b) => OFI_MAS[b.oficio], { por: "Le ha preguntado por su oficio" });
    const PAREJAS = { "granjero+cocinero": [["Te traigo zanahorias recién cogidas", "¡Al guiso de cabeza!", "Guárdame un cuenco"]], "granjero+panadero": [["¿Te hace falta trigo?", "Siempre. El pan vuela", "Mañana te traigo un saco"]], "herrero+imperial": [["Tu lanza ya está afilada", "¿Corta un pelo en el aire?", "Corta hasta el aire"]], "herrero+minero": [["Necesito más hierro", "Mañana te bajo una vagoneta", "Y yo te hago un pico nuevo"]], "herrero+guardia": [["Te he arreglado el casco", "¿Ya no pita con el viento?", "Ahora silba una canción"]], "mago+cientifico": [["Eso es magia", "No, es ciencia", "Pues se parecen un montón"], ["Mi poción brilla", "La mía también, y sé por qué", "Qué poco misterio"]], "guardia+ladron": [["Te estoy vigilando", "Si no he hecho nada… hoy", "Por eso. Sigue así"]], "pescador+cocinero": [["Hoy traigo pescado fresco", "¡Por fin algo que no es guiso!", "Lo vas a echar al guiso, ¿no?", "…Sí"]], "musico+dj": [["Yo toco con las manos", "Y yo, con botones", "¿Y si tocamos a la vez?"]], "explorador+piloto": [["¿Me llevas al otro lado?", "Tú pones el mapa y yo la nave", "Y el bocadillo, a medias"]], "curandero+imperial": [["¿Otra vez el tobillo?", "La instrucción, que es dura", "Hielo y menos «un, dos»"]], "ingeniero+obrero": [["Según el plano, va aquí", "Según mi espalda, también", "Pues estamos de acuerdo"]], "comerciante+granjero": [["Te compro la cosecha entera", "¿A cuánto?", "A lo que diga mi báscula", "Tu báscula hace trampas"]], "domador+granjero": [["Tus trotadores se comen mi huerto", "Es que está muy rico", "Eso es verdad"]], "mago+nigromante": [["Yo hago aparecer palomas", "Yo, abuelos", "…Ganas tú"]], "presidente+comerciante": [["Vota por mí y bajan los precios", "Bajan si me compras algo", "Qué duro es negociar"]], "cientifico+ingeniero": [["Yo lo calculo", "Y yo lo construyo", "¿Y quién lo arregla después?"]], "lenador+herrero": [["Te traigo leña para la forja", "Y yo te afilo el hacha", "Así da gusto trabajar"]], "guardia+imperial": [["¿Quién vigila mejor?", "Nosotros desfilamos mejor", "Eso no era la pregunta"]], "explorador+cazador": [["Vi huellas junto al oasis", "¿Grandes o pequeñas?", "Grandes. Eran las mías, creo"]], "pirata+pescador": [["¿Me alquilas la barca?", "¿Para qué?", "Para pasear. Con parche"]], "superheroe+guardia": [["Tú vigila el suelo", "¿Y tú?", "El cielo. Tiene mejores vistas"]], "futbolista+guardia": [["¿Puedo chutar contra la muralla?", "Si no rompes nada…", "¡Gol! Y nada roto"]], "panadero+cocinero": [["Tu guiso pide pan", "Y tu pan pide guiso", "Somos un equipo"]], "minero+ingeniero": [["¿Para qué quieres tanto cristal?", "Para un invento que brilla", "Todos tus inventos brillan o echan humo"]], "esteticista+presidente": [["Ese flequillo no gana elecciones", "¿Tú crees?", "Siéntate. Lo arreglo en un minuto"]], "obrero+herrero": [["Se me ha roto el martillo", "¿Otra vez? ¿Qué clavas?", "Todo. Con mucha ilusión"]], "curandero+futbolista": [["¿Otra vez la rodilla?", "Es que el balón era una piedra", "Jugad con algo blando"]] };
    const parejaDe = (a, b) => (a.oficio && b.oficio ? (PAREJAS[a.oficio + "+" + b.oficio] ? 1 : PAREJAS[b.oficio + "+" + a.oficio] ? 2 : 0) : 0);
    temaV("pareja", 16, (a, b) => parejaDe(a, b) > 0 && !a.vist && !b.vist, (a, b) => (parejaDe(a, b) === 1 ? PAREJAS[a.oficio + "+" + b.oficio] : PAREJAS[b.oficio + "+" + a.oficio].map((v) => v.map((x, i) => [i % 2 ? 0 : 1, x]))), { por: "Sus oficios tienen mucho que ver" });
    // el edificio que tienen al lado
    const EDIF_CHARLA = { panaderia: [["Qué bien huele la panadería", "Yo paso por aquí solo por eso", "Y de paso, compras"]], forja: [["¡Qué ruido hace la forja!", "Es música. De la fuerte", "Prefiero el laúd"]], capilla: [["Qué bonita ha quedado la capilla", "La campana se oye desde mi casa", "Yo la uso de despertador"]], torre_magia: [["¿Has visto las luces de la torre?", "Serán hechizos", "O se les ha quemado la cena"]], estatua: [["Qué estatua más grande", "Es para que se vea desde lejos", "Y para que haya sombra"]], hoguera_grande: [["Qué bien se está junto al fuego", "Esta noche habrá historias", "Trae pan y las oímos mejor"]], cuartel: [["Hoy sí que desfilan bien", "Llevan toda la semana ensayando", "Se nota. Solo tropezó uno"]], taberna: [["¿Un brindis luego?", "Por el planeta", "Y por el guiso"]], granja: [["Mira qué huerto", "Las zanahorias ya asoman", "No las mires tanto, que se asustan"]], museo: [["¿Has entrado al museo?", "Hay una piedra muy famosa", "Es la que encontré yo. Creo"]], cementerio: [["Aquí se está muy tranquilo", "Demasiado", "Vamos a la plaza, mejor"]], campo_super: [["¿Has visto cómo vuelan?", "Yo salto y ya me canso", "Es cuestión de capa"]], doma: [["Hoy el trotador no se deja", "Tiene carácter", "Como su domador"]], cueva: [["¿Qué habrá en la cueva?", "Tesoros. Y eco", "Eco seguro"]], tribuna: [["¿Hoy hay mitin?", "A las doce y a las ocho", "Voy por los aplausos"]], cabana: [["Qué casa más bonita", "Y el tejado no gotea", "De momento"]], cimientos: [["Aquí va a ir una casa", "De momento es un suelo precioso", "Por algo se empieza"]], muralla: [["Qué alta va la muralla", "Desde arriba se ve todo", "¿Me dejarán subir?"]], palacio: [["Qué grande es el palacio", "Y cada día tiene más pisos", "¿Para qué querrá tantos?", "Para guardar coronas"]] };
    const edificioDe = (a) => { if (a.edT != null && reloj - a.edT < 20) return a.edK; a.edT = reloj; let m = null, md = 70; for (const o of obras) { if (!EDIF_CHARLA[o.tipo]) continue; const d = Math.abs(distX(o.x, a.x, PW)) + Math.abs(o.y - a.y); if (d < md) { md = d; m = o.tipo; } } if (!m && TRIB && Math.abs(distX(TRIB.x, a.x, PW)) + Math.abs(TRIB.y - a.y) < 70) m = "tribuna"; if (!m) { const P0 = LUGARES.palacio; if (Math.abs(distX(P0.x, a.x, PW)) < 60 && Math.abs(a.y - P0.y - 30) < 40) m = "palacio"; } return (a.edK = m); };
    temaV("edificio", 11, (a) => Boolean(edificioDe(a)), (a) => EDIF_CHARLA[edificioDe(a)], { por: "Hablan de lo que tienen al lado" });
    const VOTO = () => { const v = (estado.votaciones || []).at?.(-1); return v && Array.isArray(v.opciones) && v.opciones.length >= 2 ? v.opciones : null; };
    temaV("voto2", 7, () => MV.hh >= 9 && MV.hh < 21 && Boolean(VOTO()), () => { const o = VOTO(); return [[`Hoy se vota: ¿${o[0]} o ${o[1]}?`, "Uf, qué difícil", "Pues date prisa, que cierran"], [`¿${o[0][0].toUpperCase() + o[0].slice(1)} o ${o[1]}? Aún no sé`, "Yo tampoco. Lo consulto con la almohada", "La almohada vota a las nueve"], ["¿Tú ya has votado?", "Sí, pero no digo qué", "El voto es secreto. Bien hecho"]]; }, { por: "Hoy hay votación" });
    const ERA_N = ["", "las Aldeas de Madera", "la Era del Pueblo", "la Era Industrial", "la Era de Neón", "el Imperio Espacial"], ERA_SIG = [10, 30, 120, 300, 700];
    temaV("era", 5, () => NIVEL_PUEBLO > 0, () => { const s = ERA_SIG[NIVEL_PUEBLO]; return [[`Dicen que ya estamos en ${ERA_N[NIVEL_PUEBLO]}`, "¿Y eso qué cambia?", "Las casas. Y que suena muy bien"], ...(s ? [[`Con ${s} vecinos cambiamos de era`, `Faltan ${Math.max(1, s - MV.n)}`, "Pues a traer gente"]] : []), ["Esto antes era todo arena", "Y ahora, míralo", "Y lo que queda por hacer"]]; });
    temaV("mascota2", 12, (a, b) => MASCOTAS.length > 0 && (Boolean(a.mascota) || Boolean(b.mascota)), (a, b) => { const A = a.mascota, B = b.mascota; if (A && B) return [[`¿${A.mote} y ${B.mote} se llevan bien?`, "Se están oliendo. Buena señal", "Ya son amigos"], [`${B.mote} ha crecido, ¿no?`, "Come como tres", `Como ${A.mote}, entonces`]]; const m = A || B, du = A ? 0 : 1, ot = 1 - du; return [[[ot, `¿Puedo acariciar a ${m.mote}?`], [du, "Claro. Le encanta"], [ot, "¡Qué suave!"]], [[ot, "Yo también quiero una mascota"], [du, "Dicen que las sortean"], [ot, "¡Pues me apunto!"]], [[du, `${m.mote} no para quieto`], [ot, "Tiene más energía que yo"], [du, "Y que yo. Por eso paseamos tanto"]], [[ot, `¿Qué come ${m.mote}?`], [du, "De todo. Sobre todo, mis zapatillas"], [ot, "Qué buen gusto"]]]; }, { tras: (a, b) => { const m = a.mascota || b.mascota; m.mimo = reloj + 7; }, por: "Hay una mascota de por medio" });
    temaV("tucasa", 10, (a, b) => { const c = BARRIO.get(b.nombre); return Boolean(c) && c.tipo !== "cabana"; }, (a, b) => (BARRIO.get(b.nombre).tipo === "cimientos" ? [["¿Cómo va tu casa?", "De momento, un suelo muy bonito", "Avisa para el tejado, que ayudo"], ["¿Ya tienes casa?", "Tengo el sitio. Y muchas ganas", "Con eso se empieza"]] : [["¿Cómo va tu casa?", "Ya tiene paredes. Falta el resto", "Lo difícil ya está"], ["¿Cuándo es la fiesta de tu casa nueva?", "Cuando no se caiga nada", "Yo llevo el pan"], ["Tu casa está quedando genial", "¿Sí? La puerta me quedó torcida", "Así tiene personalidad"]]), { por: "Su casa está en obras" });
    temaV("nuevo", 15, (a, b) => a.apuntado && b.apuntado && b.desde != null && a.desde != null && Number(estado.dia) - Number(b.desde) < 1 && Number(estado.dia) - Number(a.desde) >= 2, () => [["¿Tu primer día? Un consejo", "Dime, dime", "El pan se acaba a las diez"], ["¿Acabas de llegar?", "Ayer mismo, en la nave", "No te pierdas la fiesta de las nueve"], ["Si ves al Emperador, saluda", "¿Y si no me contesta?", "Contesta. Le encanta"], ["¿Ya sabes dónde está todo?", "Me he perdido tres veces", "Es la mejor forma de aprender"], ["Yo llegué de los primeros", "¿Y cómo era esto?", "Arena. Y un Emperador con prisa"]], { tras: presenta, por: "Uno acaba de llegar y el otro lleva días aquí" });
    temaV("nuevo2", 12, (a, b) => a.apuntado && b.apuntado && a.desde != null && b.desde != null && Number(estado.dia) - Number(a.desde) < 1 && Number(estado.dia) - Number(b.desde) >= 1, () => [["Perdona, ¿la plaza?", "Todo recto y a la derecha", "¡Gracias! Soy de la última nave"], ["¿Aquí siempre hay fiesta?", "A las nueve, cada noche", "Me va a gustar este sitio"], ["¿A quién pido una casa?", "Se construye sola… con tu ayuda", "Entendido: martillo"]], { tras: presenta, por: "Acaba de llegar y pregunta a quien lleva más tiempo" });
    // tratos: regalar, prestar y devolver, retarse, enseñar el oficio, cotillear, cantar y hacerse una foto
    const REGALOS_V = [["una flor", 0], ["una piedra con forma de corazón", -1], ["un pan de más", -1], ["una manzana", 0], ["un dibujo del planeta", 5], ["una concha de la orilla", 4]];
    temaV("regalo", 5, (a, b) => conoce(a, b) && (a.car === "ayuda" || a.amigo === b || a.r() < 0.4), (a) => { a.regalo = REGALOS_V[(a.r() * REGALOS_V.length) | 0]; return [["Toma, para ti", "¿Y esto?", "Porque sí. Me acordé de ti", "¡Gracias! Lo guardo siempre"], ["Te he traído " + a.regalo[0], "¡Anda! ¿Para mí?", "Para quién si no"], ["Cierra los ojos y abre la mano", "¿Es un bicho?", "¡No! Es " + a.regalo[0], "Qué susto. ¡Y qué bonito!"]]; }, { tarea: "le hace un regalo a", icono: "🎁", tras: (a, b) => { b.tarea = `recibe ${a.regalo[0]} de ${a.nombre}`; b.porqueT = b.tarea; if (a.regalo[1] >= 0) b.lleva = { i: a.regalo[1], hasta: reloj + 50 }; b.animo = Math.min(100, (b.animo ?? 65) + 6); }, por: "Le apetecía tener un detalle" });
    const PRESTA = ["la pala", "el martillo", "la regadera", "la carretilla", "un cubo", "la escalera"];
    temaV("presta", 5, (a, b) => conoce(a, b) && a.debe == null, (a) => { a.cosaP = PRESTA[(a.r() * PRESTA.length) | 0]; return [[`¿Me prestas ${a.cosaP}?`, "Si me lo devuelves…", "¡Mañana mismo!"], [`Necesito ${a.cosaP}. ¿Tienes?`, "Tengo. Cuídamelo", "Como si fuera mío. Mejor aún"]]; }, { tarea: "le pide algo prestado a", icono: "🤲", tras: (a, b) => { a.debe = b.vi; }, por: "Le hacía falta una herramienta" });
    temaV("devuelve", 40, (a, b) => a.debe === b.vi, (a) => [[`Toma, ${a.cosaP}. Gracias`, "¡Anda, si está limpio!", "Y con un pan de propina"], ["Vengo a devolverte lo tuyo", "Ya ni me acordaba", "Yo sí. No dormía tranquilo"]], { tarea: "le devuelve lo prestado a", icono: "🤲", tras: (a) => { a.debe = null; }, por: "Lo prometido es deuda" });
    temaV("reto", 5, (a, b) => conoce(a, b) && MV.fr !== "trabajo", (a) => { const g = a.r() < 0.5; return [[[0, "A ver quién aguanta sin reír"], [1, "Hecho. Tres, dos, uno…"], [g ? 1 : 0, "¡Pfff! Jajaja"], [g ? 0 : 1, "¡Gano yo!"]], [[0, "¿Un pulso?"], [1, "Venga. ¡Ya!"], [g ? 1 : 0, "¡Uf! Qué fuerza"], [g ? 0 : 1, "Mañana, revancha"]], [[0, "¿A que no me sostienes la mirada?"], [1, "¿A que sí?"], [g ? 1 : 0, "…He parpadeado"], [g ? 0 : 1, "¡Lo he visto!"]], [[0, "¿Quién silba más fuerte?"], [1, "Fiuuu"], [0, "¡FIUUU!"], [1, "Vale, vale. Tú"]]]; }, { tarea: "se reta con", icono: "💪", por: "Un reto entre vecinos, de broma" });
    const ENSENA = { pescador: ["¿Me enseñas a pescar?", "Primero: paciencia", "¿Y segundo?", "Más paciencia"], herrero: ["¿Me enseñas a forjar?", "Golpea cuando esté rojo", "¿Y si me quemo?", "Entonces soplas"], granjero: ["¿Me enseñas a plantar?", "Hoyo, semilla y agua", "¿Y luego?", "Hablarle bonito"], mago: ["¿Me enseñas magia?", "Di «abracadabra» sin reírte", "Abraca… jaja", "Suspendido. Por hoy"], panadero: ["¿Me enseñas a amasar?", "Con ganas y con harina", "Me he manchado entero", "Vas bien"], cocinero: ["¿Cuál es el truco del guiso?", "Fuego lento y no mirar", "¿No mirar?", "Si miras, no hierve"], musico: ["¿Me enseñas una canción?", "Repite: la, la, laaa", "La, la, ¡LAAA!", "Más bajito. Mucho más"], domador: ["¿Cómo se amansa a un trotador?", "Despacio y con una zanahoria", "¿Y si se la come y se va?", "Llevas dos"], guardia: ["¿Me enseñas a vigilar?", "Mira al frente y no bosteces", "Uaaah… perdón", "Mañana repetimos"], imperial: ["¿Me enseñas a desfilar?", "Izquierda, derecha, izquierda", "¿Cuál era la izquierda?", "Empezamos por ahí"], explorador: ["¿Me enseñas a orientarme?", "El sol no se pone: es fácil", "¿Y en el lado de noche?", "Ahí, estrellas. Y suerte"], minero: ["¿Me enseñas a picar?", "El pico, lejos de los pies", "Buen consejo", "Lo aprendí a la primera"], ingeniero: ["¿Me enseñas a inventar?", "Primero se rompe algo", "Eso se me da bien", "Tienes futuro"], futbolista: ["¿Me enseñas a chutar?", "Mira el balón, no el suelo", "¡Le he dado!", "Al suelo. Pero casi"], curandero: ["¿Me enseñas a vendar?", "Vuelta y vuelta, sin apretar", "¿Así?", "Eso es una momia. Pero vale"], cientifico: ["¿Me enseñas a medir estrellas?", "Con el dedo y un ojo cerrado", "Esa mide un dedo", "Correcto. Apúntalo"] };
    temaV("ensena", 7, (a, b) => Boolean(ENSENA[b.oficio]) && a.oficio !== b.oficio && !b.vist, (a, b) => [ENSENA[b.oficio]], { tarea: "aprende el oficio de", icono: "📚", tras: tareaB("enseña su oficio a"), por: "Quiere aprender un oficio nuevo" });
    temaV("cotilleo", 6, (a, b) => conoce(a, b), () => [["¿Sabes el último cotilleo?", "¡Cuenta, cuenta!", "El Emperador duerme con la corona", "¡Lo sabía!"], ["No se lo digas a nadie…", "Soy una tumba", "El mercader regatea hasta con su burro", "Eso lo sabe todo el planeta"], ["Dicen que el Explorador se perdió", "¿Dónde?", "Volviendo de la panadería", "Normal. Hay dos calles"], ["¿Has oído lo de los trotadores?", "¿Qué pasa?", "Dicen que votan a escondidas", "Por eso gana siempre el huerto"], ["Me han contado una cosa", "¿Buena o mala?", "El Emperador ensaya su risa", "¡Yo le oí! Pensé que era un trueno"], ["¿Sabes quién ronca en la plaza?", "¿Quién?", "La estatua. Te lo juro", "Será el viento. Espero"]], { tarea: "cotillea con", icono: "🤫", por: "Un cotilleo no hace daño (son todos de mentira)" });
    temaV("canta", 6, (a, b) => MV.fr === "fiesta" || a.oficio === "musico" || b.oficio === "musico" || a.car === "habla", () => [["♪ En mi planeta nunca falta el pan…", "♫ …ni vecinos, ni un buen plan", "♪ ¡Otra vez!"], ["♪ Sol a un lado, luna al otro…", "♫ …y en el medio estamos nosotros", "¡Qué bien nos sale!"], ["♪ Piedra a piedra, casa a casa…", "♫ …el Emperador nunca se cansa", "♪ ¡Porque no carga él!"], ["¿Te sabes la de la nave?", "♫ Baja, baja, nave llena…", "♪ …que esta noche hay cena"]], { tarea: "canta con", icono: "🎶", por: "Les ha entrado la música" });
    temaV("foto", 5, (a, b) => conoce(a, b), () => [["¿Nos hacemos una foto?", "¡Di «trotador»!", "¡Trotadooor!", "Hemos salido con los ojos cerrados"], ["¡Foto de recuerdo!", "Espera, que me peino", "Ya está. Sales igual", "Pues qué bien salgo"], ["Ponte ahí, que salga el palacio", "¿Así?", "Un paso atrás… otro…", "Si doy otro, me salgo del planeta"]], { tarea: "se hace una foto con", icono: "📸", por: "Para el recuerdo" });
    temaV("tiempo", 9, () => MV.tiempo === "nieve" || MV.tiempo === "aurora", () => (MV.tiempo === "nieve" ? [["¡Está nevando!", "¿Guerra de bolas?", "Te aviso: tengo puntería"], ["Nunca había visto nieve aquí", "La habrá pedido el chat", "Pues gracias, chat"]] : [["¡Mira el cielo!", "Es una aurora. Qué colores", "Parece que el planeta sonríe"], ["¿Eso verde es normal?", "Es una aurora. No muerde", "Menos mal"]]));
    temaV("varios", 6, () => true, () => [["¿Tú eres de sol o de luna?", "De sol, siempre", "Pues yo, de luna 🌙"], ["Anoche soñé con dragones", "¿Y ganaste?", "Me desperté antes"], ["He visto un lagarto enorme", "¿Más grande que tú?", "¡Casi!"], ["¿Qué harás mañana?", "Lo mismo que hoy, pero mejor", "Buen plan"], ["¿Has subido al mirador?", "No sabía que había", "No lo hay. Habrá que hacerlo"], ["Se me ha olvidado a qué venía", "¿A saludar?", "¡Eso! Hola"], ["¿Cuántos pasos da el planeta entero?", "Muchos. Los conté una vez", "¿Y?", "Me perdí en el cuarenta"], ["Hoy el aire huele distinto", "Es el guiso de la plaza", "Entonces huele a gloria"], ["¿Tú sabes silbar?", "Fiu… no", "Yo te enseño otro día"], ["Qué rápido pasa el día aquí", "Y eso que el sol no se mueve", "Será por la compañía"]]);
    temaV("manana2", 7, () => MV.hh >= 7 && MV.hh < 11, () => [["¿Madrugando?", "Me ha despertado el olor a pan", "El mejor despertador"], ["¿Qué plan tienes hoy?", "Trabajar un poco y pasear mucho", "Yo, al revés. Qué remedio"], ["Hoy me he levantado con buen pie", "¿Con cuál?", "Con los dos. De un salto"]]);
    temaV("tarde2", 7, () => MV.hh >= 16 && MV.hh < 21, () => [["Qué larga se hace la tarde", "Con una charla pasa volando", "Pues ya llevamos media"], ["¿Te queda mucho hoy?", "Un rato. ¿Y a ti?", "Lo mismo. Nos vemos en la plaza"], ["Luego hay fiesta, ¿vas?", "Si acabo esto, sí", "Yo te ayudo y vamos antes"]]);
    temaV("noche2", 8, () => MV.fr === "fiesta", () => [["¿Has probado lo de la hoguera?", "Tres veces", "¿Tan bueno está?", "Es por asegurarme"], ["¡Brindo por los que llegan hoy!", "¡Y por los que ya estamos!", "¡Y por el pan!"], ["Mañana no madrugo", "Eso dices todas las noches", "Y todas madrugo. Qué vida"], ["Qué bien toca la música hoy", "Es la misma de ayer", "Pues ayer también tocaba bien"]]);
    PIENSA[0][1].push("¡Firmes! Bueno, casi firmes", "Me pica la nariz. ¿Se puede uno rascar?", "Hoy desfilamos mejor que ayer", "¿La izquierda era esta?", "Cuando acabe, bocadillo");
    PIENSA[1][1].push("¿Dónde he puesto los clavos?", "Esta tabla no es de aquí. ¿O sí?", "Ya casi se parece al dibujo", "Un piso más y veo el mar", "El tejado, mañana. O pasado", "¡Que no se mueva nadie, que mido!", "Aquí irá la ventana. Creo", "Con chimenea, que queda más casa", "¿Alguien tiene un nivel?", "Mi primera pared. ¡Y está de pie!", "Luego invito a los vecinos");
    PIENSA[2][1].push("Esto alimenta a un trotador", "¿Quién ha hecho esto? ¡Un aplauso!", "Me guardo un trozo para luego", "Con pan todo sabe mejor");
    PIENSA[3][1].push("¡Esa me la sé!", "Mañana me dolerán los pies", "¡Arriba esas manos!", "Brindo por el planeta", "¿Quién cuenta la historia hoy?", "Junto al fuego se está de lujo");
    PIENSA[4][1].push("Aquí no había estado nunca", "Me llevo una piedra de recuerdo", "Esto hay que enseñárselo a los demás", "Qué silencio. Qué gusto", "¿Eso de allí es mi casa?");
    PIENSA[5][1].push("Yo aplaudo por si acaso", "Promete mucho. A ver mañana", "¿Cuándo reparten los folletos?");
    const PIENSA_OFI = { granjero: ["Las zanahorias no se riegan solas", "Este año, calabazas gigantes"], pescador: ["El pez grande hoy no se escapa", "Buen día para la red"], minero: ["Brilla… ¡es cristal!", "Hoy bajo un poco más"], mago: ["¿Dónde dejé la varita?", "Hoy practico sin humo. Espero"], herrero: ["El hierro, al rojo. Yo, también", "Otra herradura y descanso"], guardia: ["Sin novedad. Como me gusta", "Aquí no pasa ni un lagarto"], imperial: ["Brilla la armadura, brilla el día", "A sus órdenes. Siempre"], ingeniero: ["Me falta un tornillo. Literal", "Si esto funciona, lo cuento"], explorador: ["Hoy llego más lejos que ayer", "El mapa se me queda pequeño"], comerciante: ["Hoy se vende todo. Lo noto", "Calidad, calidad y buen precio"], obrero: ["Otra casa más para el barrio", "Piedra a piedra se hace un imperio"], curandero: ["Vendas listas. Ojalá no hagan falta", "Un caldo lo cura casi todo"], futbolista: ["¿Dónde habrá un balón?", "Hoy meto un gol. Aunque sea solo"], cientifico: ["Hipótesis: tengo hambre", "Los números no mienten. Casi nunca"], domador: ["Hoy no me tira. Hoy no", "Paciencia y zanahorias"], cocinero: ["Falta sal. Siempre falta sal", "Hoy el guiso sale de premio"], panadero: ["La masa ya sube. Yo también", "Pan de hoy, alegría de hoy"], musico: ["La, la, la… me falta la letra", "Esta noche estreno canción"], dj: ["Esta noche tiembla la plaza", "Tengo un temazo guardado"], piloto: ["El motor casi arranca", "Hoy vuela. O mañana"], lenador: ["Este tronco pesa lo suyo", "Leña seca, fuego contento"], cazador: ["Huellas frescas. De trotador", "Chsss… viento a favor"], esteticista: ["Hoy peino hasta al viento", "Ese flequillo pide tijera"], pirata: ["¡Al abordaje! …de la panadería", "Mi parche y yo, de paseo"], mercenario: ["Vigilo. Y cobro. En ese orden", "Día tranquilo, buen día"], boticaria: ["Dos gotas de esto y como nuevo", "Me queda poco jarabe"], ladron: ["Yo solo miraba", "Hoy me porto bien. Lo prometo"] };
    // saludos con más variedad (por hora y por confianza)
    const SALUDA_V = (p, q) => { const h = MV.hh, n = corto(q); return [`¡Buenas, ${n}!`, `¡Hola, ${n}!`, `¡Eh, ${n}!`, "¡Buenas!", h < 12 ? "¡Buenos días!" : h < 20 ? "¡Buenas tardes!" : "¡Buenas noches!", "¡Cuánto tiempo!", h < 10 ? "¡Qué madrugón!" : h >= 21 ? "¡Nos vemos en la fiesta!" : "¡Que cunda el día!", "¡Mira quién anda por aquí!", p.amigo === q ? "¡Luego te busco!" : "¡Recuerdos en casa!"]; };
    const RESPONDE_V = (p, q) => ["¡Hola!", "¡Hasta luego!", `¡Buenas, ${corto(q)}!`, "¡Eh, qué tal!", "¡Que vaya bien!", "¡Igualmente!", "¡Con prisa, luego hablamos!", "¡Aquí seguimos!", MV.hh >= 21 ? "¡Guárdame sitio!" : "¡Nos vemos luego!"];
    // ── 👑 el Emperador: tirano entrañable. Habla de lo que pasa y contesta a quien se le acerca ──
    const nomPerro = (i) => (PERROS[i] && PERROS[i].nombre) || (i ? "Ares" : "Chico");
    function empDice(E) { const l = ["Bienvenidos a MI planeta", "Todo esto es mío. Y vuestro. Pero mío", "Decreto que hoy hace buen día", "¿Quién ha movido mi sombra?", "Gobernar cansa. Mirad qué ojeras", "Que alguien aplauda. Gracias", "Os quiero a todos. Es una orden", "Hoy no he prohibido nada. Aún", "Mi palacio tiene eco. Eco. Eco", "Un imperio no se riega solo", "He pensado una ley. Se me ha olvidado", "Soy firme pero blandito", "¿Reverencias? Con un hola me vale… hoy", "Prohibido estar triste. Bueno, recomendado", "Mando yo. Pero opinad, opinad"], h = MV.hh, c = MV.tiempo, k = equipoEmp(estado), o = VOTO();
      if (h >= 7 && h < 10) l.push("Buenos días, súbditos. Vecinos, perdón", "Decreto que el desayuno dure más", "Un tirano madruga… a veces"); if (h >= 12 && h < 14) l.push("¿Huele a guiso? Que traigan dos", "El hambre imperial no espera"); if (h >= 14 && h < 16.5) l.push("La siesta imperial es sagrada", "Estoy pensando. Con los ojos cerrados");
      if (h >= 16.5 && h < 21) l.push("La tarde es mía. Os la presto", "¿Ya habéis votado? Os estoy mirando"); if (h >= 21 && h < 22.5) l.push("¡Que empiece la fiesta! Es una orden", "Bailad. Yo miro con dignidad", "Yo no bailo. Yo me balanceo con poder"); if (h >= 22.5 && h < 23) l.push("Silencio… ya viene mi nave", "Más vecinos. Más aplausos"); if (h >= 23 || h < 7) l.push("Yo no duermo. Descanso los ojos", "De noche también mando. Bajito");
      if (c === "lluvia") l.push("He ordenado que llueva. De nada", "¿Quién ha mojado mi capa?"); if (c === "nieve") l.push("Nieve imperial. Edición limitada"); if (c === "aurora") l.push("Esa aurora la encargué yo"); if (MV.charcos) l.push("Ese charco también es mío");
      if (MV.muro >= 0) l.push(`La muralla al ${MV.muro} %. La quiero al 200`, "Mi muralla. Piedra a piedra. Vuestras piedras"); if (enObras.length) l.push("Esa obra la diseñé yo. Mentalmente", "¿Otra casa? ¡Más vecinos para mí!", "Construid, construid. Yo superviso");
      l.push(`${MV.n} vecinos. Me sé casi todos los nombres`, MV.n > 150 ? "Cada día sois más. Mi ego también" : "Faltan vecinos. Traed amigos"); if (ERA_SIG[NIVEL_PUEBLO]) l.push(`Con ${ERA_SIG[NIVEL_PUEBLO]} vecinos, estreno era`);
      if (TESORO > 0) l.push(`Hay ${TESORO} monedas en el cofre. Las conté dos veces`, "El cofre no se toca. Se admira"); if (o) l.push(`¿${o[0][0].toUpperCase() + o[0].slice(1)} o ${o[1]}? Qué nervios`, "Votad lo que queráis. Luego decido yo… es broma", "Vuestro voto manda. Qué raro se me hace");
      if (k > 0 && PIEZAS_EMP[k - 1]) l.push(`¿Habéis visto mi ${PIEZAS_EMP[k - 1][1].toLowerCase()}?`, "Cada día, una pieza más. Cada día, más guapo"); if (k < PIEZAS_EMP.length && CUEVA) l.push("Me falta armadura. ¡A la cueva!", "A las cuatro menos nueve, estreno. Puntuales");
      if (PRESI) l.push("El presidente habla mucho. Me cae bien", "¿Otro mitin? Yo aplaudo desde el trono", "Presidente hay uno. Emperador, también"); if (NIGRO) l.push("Nigromante, nada de esqueletos en palacio", "El Nigromante da miedo. Me encanta"); if (gente.some((q) => q.skin === "heredero")) l.push("Ese niño dice que hereda. Ya veremos", "¿Heredero? Si no tengo ni testamento");
      if (gente.some((q) => q.duende)) l.push("El duende muerde, pero es de los nuestros", "Que alguien le dé pan al duende"); if (SANTA) l.push("Santa, mi regalo que sea grande");
      if (PERROS.length) { const a = nomPerro(0), b = nomPerro(1), hc = PERROS.map((q) => q.hace); l.push(`${a} y ${b}: mi guardia favorita`, "¿Quién es un buen perro imperial?", `Sentado, ${b}. Así gobierno yo`);
        if (hc.includes("juega")) { diceV(E, eligeV(E, [`¡${a}, ${b}! ¡Sin correr por palacio!`, `${b} siempre gana. ${a} hace trampas`, "Decreto diez minutos de recreo perruno"]), 3.4); return true; }
        if (hc.includes("duerme") || hc.includes("tumbado")) l.push(`Chsss… ${hc[0] === "guarda" ? b : a} duerme`, "Ellos duermen y yo vigilo. Qué imperio"); if (hc.includes("saluda")) l.push(`${hc[0] === "saluda" ? a : b} saluda mejor que mis guardias`); if (hc.includes("alerta")) l.push(`¡Bien, ${b}! ¡Ladra, que nos oigan!`); }
      diceV(E, eligeV(E, l), 3.4); return true; }
    const EMP_CON = { _: [["¡Majestad!", "Ese soy yo. ¿Algo que decretar?", "Que siga el buen tiempo"], ["¡Viva el Emperador!", "Viva, viva. ¡Más alto!", "¡VIVA!"], ["¡Buen día, Majestad!", "Lo será. Lo he ordenado"], ["¡Qué corona más bonita!", "Lo sé. Pesa, pero compensa"], ["Majestad, ¿una pregunta?", "Una. Las demás, por escrito", "Se me ha olvidado cuál era"], ["¿Cómo va el imperio?", "Creciendo. Como mi ego", "Se nota, Majestad"], ["Majestad, mi casa ya casi está", "Invítame. Llevaré corona"], ["Majestad, ¿qué hago hoy?", "Algo útil. Y luego, la fiesta", "¡A sus órdenes!"], ["¿Puedo tocar la capa?", "Con un dedo. Limpio", "Qué suave es el poder"], ["Majestad, hoy está radiante", "Es el planeta, que me refleja", "Será eso"]],
      heredero: [["¿Cuándo heredo, Majestad?", "Cuando aprendas a madrugar", "Entonces nunca…"], ["Majestad, necesito paga", "¿Has trabajado?", "He supervisado. Mucho"], ["Ese trono me quedaría bien", "Te queda grande. Come guiso", "Odio el guiso"]], villano: [["Bonito trono. Solo miraba", "Mira, mira. Pero de lejos", "Muajaj… ejem. Claro"], ["Majestad, tengo un plan", "¿Es malvado?", "Solo un poquito", "Aprobado. Un poquito"]], duende: [["¡Grrr… digo, viva!", "Buen duende. Hoy, sin morder", "Lo intento"], ["Majestad, he mordido a un cactus", "¿Y quién ganó?", "El cactus"]], presidente: [["Majestad, ¿un debate?", "Claro. Gano yo. Fin del debate", "Pido la revancha"], ["Majestad, vengo a negociar", "Negociado: mando yo", "Constará en acta"], ["El pueblo me aplaude", "A mí me hacen reverencias", "Empate técnico"]], nigromante: [["Traigo noticias del más allá", "¿Me saludan?", "Con respeto. Y algo de frío"], ["Majestad, ¿un esqueleto de guardia?", "¿Come?", "Nada", "Contratado"]], santa: [["Su corona nueva, en camino", "Que sea grande. Más grande", "Tomo nota"], ["¿Se ha portado bien, Majestad?", "Soy el Emperador. Decido yo qué es «bien»", "Entonces, sí"]], aprendiz: [["El maestro le manda saludos", "Dile que nada de sustos", "Se lo digo… desde lejos"]], lancero: [["¡Lanza en alto, Majestad!", "Cuidado con las lámparas", "Solo he roto dos"]], espartano: [["¡Au! ¡Au! ¡Majestad!", "Abrígate, valiente", "¡Jamás!"]], heroe: [["¡El cielo está vigilado!", "Bien. Que no se caiga", "Haré lo que pueda"]], guardia: [["¡A sus órdenes, Majestad!", "Descansa. Es una orden", "¡Descansando, Majestad!"], ["Sin novedad en la puerta", "Así me gusta. Aburrido y seguro"]], imperial: [["¡A sus órdenes, Majestad!", "Descansa. Es una orden", "¡Descansando, Majestad!"], ["¡La tropa está lista!", "¿Lista para qué?", "Para lo que usted diga", "Bien. Diré algo pronto"]], granjero: [["Majestad, las primeras zanahorias", "Decreto que están buenísimas"], ["Majestad, el huerto crece", "Como yo: sin parar"]], panadero: [["Majestad, ¿prueba el pan?", "Lo pruebo todo. Por el pueblo"]], cocinero: [["Majestad, ¿guiso?", "Doble. Tengo doble de responsabilidad"]], ladron: [["Yo no he tocado el cofre", "No he preguntado…", "Por si acaso"]], ingeniero: [["Majestad, ¿un trono con ruedas?", "…Sigue hablando"], ["He inventado algo", "¿Explota?", "Poco", "Enséñamelo lejos del palacio"]], comerciante: [["Majestad, ¿le interesa una ganga?", "Soy el Emperador. Me la regalas", "Eso no es una ganga…"]], explorador: [["He llegado al fin del mapa", "Pues que hagan más mapa", "¡A ello!"]], mago: [["¿Un truco, Majestad?", "Haz desaparecer los lunes", "Lo intento cada semana"]], musico: [["¿Le canto algo, Majestad?", "Algo sobre mí. Largo"]], dj: [["¿Qué pongo esta noche?", "Mi himno. En bucle", "¿Otra vez?"]], futbolista: [["¿Un partido, Majestad?", "Juego de portero. Con trono"]], cientifico: [["He medido el planeta", "¿Y bien?", "Es suyo, Majestad. Entero"]], curandero: [["¿Se encuentra bien, Majestad?", "Me duele de tanto mandar", "Reposo. Y que mande otro un rato", "Ni hablar"]], herrero: [["Majestad, ¿le afilo la corona?", "Las coronas no se afilan", "Por probar"]], minero: [["He encontrado un cristal enorme", "Es mío. Pero gracias por encontrarlo"]], pescador: [["Majestad, el pez más grande, para usted", "¿Cómo de grande?", "Se escapó. Pero era para usted"]], domador: [["Majestad, ¿quiere montar?", "Yo no monto. Me llevan"]], obrero: [["Majestad, otra casa terminada", "Bien. ¿Y la mía tiene más pisos?", "Siempre, Majestad"]], pirata: [["Majestad, busco un tesoro", "El cofre no. Busca otro"]], _nino: [["¡Hala, el Emperador!", "El mismo. Sin autógrafos… venga, uno"], ["¿Esa corona pesa?", "Como tres panes", "¡Hala!"]] };
    function hablaEmp(p, quieto) { const m = p.mascota, L = p.nino ? EMP_CON._nino : m && p.r() < 0.4 ? [[`Majestad, le presento a ${m.mote}`, PERROS.length ? `Encantado. ${nomPerro(0)} y ${nomPerro(1)} opinan igual` : "Encantado. Que no se suba al trono"]] : (p.r() < 0.75 && (EMP_CON[p.vist] || EMP_CON[p.oficio])) || EMP_CON._, t = EMP_CON["_k" + (L === EMP_CON._ ? "" : p.vist || p.oficio)] ||= { rec: [] };
      let k = (p.r() * L.length) | 0; for (let n = 0; n < 5 && t.rec.includes(k); n++) k = (k + 1) % L.length; t.rec.push(k); if (t.rec.length > Math.min(5, L.length - 1)) t.rec.shift(); const v = L[k], dur = v.length * 2.7 + 0.6;
      mira(p, EMP); if (quieto) quedaV(p, "habla con el Emperador", "👑", dur, "El Emperador ha pasado a su lado"); p.hablo = reloj + dur; p.charla = Math.max(p.charla, dur + 6); EMP.respT = reloj + dur + 4; EMP.charla = Math.max(EMP.charla, dur + 5 + p.r() * 6); EMP.dice = ""; p.dice = "";
      v.forEach((x, i) => DICHOS.push([reloj + 0.2 + i * 2.7, i % 2 ? EMP : p, x])); VIDA_N.emperador = (VIDA_N.emperador || 0) + 1; }
    // ── 👽 VIDA en la base alien (23-12 noche) ── ya no pasean sin más: hay jefe, ronda por el perímetro, centinelas, partes al jefe,
    // descanso por turnos y un vigía que se adelanta hacia el camino y vuelve corriendo si le ven. Si alguien se acerca, dan la alarma.
    // Todo ocurre dentro de la base (en la web sigue bajo la niebla hasta que se desvele); los entrenamientos de 9 a 21 no cambian.
    const ALIENS_V = gente.filter((p) => p.alien), JEFE_A = ALIENS_V[0] || null; let alarmaA = 0, intruso = null, parteA = -1;
    const RONDA_A = (() => { const A = LUGARES.aliens; if (!A) return []; return [[-100, -128], [-40, -134], [40, -134], [100, -128], [108, -60], [108, 10], [100, 92], [-100, 92], [-108, 10], [-108, -60]].map(([a, b]) => [envolver(A.x + a, PW), A.y + b]).filter(([x, y]) => andable(x, y) && andable(x, y + 3) && andable(x, y - 3)); })();
    const VIGIA_A = (() => { const A = LUGARES.aliens, P0 = LUGARES.palacio; if (!A || !P0) return null; const dx = haciaX(P0.x, A.x, PW), dy = P0.y - A.y, d = Math.hypot(dx, dy) || 1; for (let r = 215; r > 150; r -= 10) for (const g of [0, 0.25, -0.25, 0.5, -0.5]) { const c = Math.cos(g), s = Math.sin(g), x = envolver(A.x + (dx * c - dy * s) / d * r, PW), y = A.y + (dx * s + dy * c) / d * r; if (andable(x, y) && andable(x, y + 4) && y - A.y > -400 && y - A.y < 270) return [x, y]; } return null; })();
    const PARTES_A = [["Krrr. Sin novedad en el borde", "Zib. ¿Y los nidos?", "Creciendo. Glorp"], ["Informe: tres lagartos y una duna", "¿Peligrosos?", "La duna, no"], ["Ella pregunta por la cena", "Dile que hay cristal", "Otra vez cristal… zib"], ["Me aburro en la ronda", "Cuenta colmillos", "Ya van mil. Krrr"], ["He oído ruido al norte", "Serán los de la corona", "Hacen fiesta cada noche. Qué envidia"], ["Parte del día: arena, arena y arena", "¿Algo más?", "Un cactus me ha mirado mal"], ["¿Relevo ya?", "Aún no. Dos vueltas más", "Glorp… vale"], ["El cristal de hoy sabe raro", "Es del barato", "Se nota. Zib"]];
    function alienVive(p) { // true = ya está en su sitio; false = va andando (lo mueve el paso de siempre)
      const A = LUGARES.aliens, k = +p.id.slice(5), n = RONDA_A.length; if (!A || n < 3 || p.marcha) return false;
      const blk = Math.floor(Date.now() / 600000), hh = MV.hh, noche = hh < 7, rol = p === JEFE_A ? "jefe" : k === ALIENS_V.length - 1 && VIGIA_A && blk % 3 !== 1 ? "vigia" : noche && k % 2 === 0 ? "nido" : ["ronda", "centinela", "parte", "ronda"][(k + blk) % 4];
      if ((p.alT = (p.alT || 0) - DTP) <= 0) { p.alT = 1; const q = cercaV(p, (o) => o.apuntado && !o.oculto && !o.alien && o !== TRAIDOR, 2); if (q) { if (reloj > alarmaA) { diceV(p, ["¡Krrr! ¡Humano a la vista!", "¡Zib, zib! ¡Alarma!", "¡Glorp! ¡Nos miran!"][(p.r() * 3) | 0], 3); VIDA_N.alarmas = (VIDA_N.alarmas || 0) + 1; } alarmaA = reloj + 9; intruso = q; if (rol === "vigia") p.visto = reloj + 40; if (parado(q) || paseando(q)) { q.quiere = "huir"; q.espera = 0; diceV(q, ["¡Uy! Mejor me vuelvo", "Yo no he visto nada…", "¡Qué bichos! ¡Me voy!"][(q.r() * 3) | 0], 3); } } }
      if (reloj < alarmaA && intruso && rol !== "vigia") { p.estado = "tarea"; p.ruta = null; p.va = null; p.clave = null; p.tarea = "se pone en guardia"; p.icono = "❗"; p.espera = 2; mira(p, intruso); return true; }
      if (rol === "vigia") { const huye = reloj < (p.visto || 0); p.lento = huye ? 2.1 : 1; const [x, y] = huye ? p.casa : VIGIA_A; if (!ponte(p, x, y, huye ? "vuelve corriendo a la base" : "se adelanta a vigilar el camino", huye ? "💨" : "👁️", huye ? "avuelve" : "avigia")) return false; p.tarea = huye ? "recupera el aliento" : "vigila el camino, agachado"; p.dir = Math.sin(reloj * 0.4 + k) > 0 ? 1 : -1; return true; }
      p.lento = 1;
      if (rol === "jefe") { if (!ponte(p, p.casa[0], p.casa[1], "vuelve a su puesto de mando", "", "ajefe")) return false; p.tarea = Math.sin(reloj * 0.07) > 0.3 ? "da órdenes a la ronda" : "pasa revista a la base"; p.icono = "📣"; p.dir = Math.sin(reloj * 0.31) > 0 ? 1 : -1; return true; }
      if (rol === "nido") { if (!ponte(p, p.casa[0], p.casa[1], "vuelve a su nido", "", "anido")) return false; p.tarea = "descansa junto al nido"; p.icono = "💤"; return true; }
      if (rol === "centinela") { const [x, y] = RONDA_A[(k * 3) % n]; if (!ponte(p, x, y, "va a su puesto de guardia", "", "acent" + blk)) return false; p.tarea = "monta guardia"; p.icono = "👁️"; p.dir = Math.sin(reloj * 0.5 + k * 2) > 0 ? 1 : -1; return true; }
      if (rol === "parte" && JEFE_A && JEFE_A !== p) { const lado = k % 2 ? 9 : -9; if (!ponte(p, envolver(JEFE_A.casa[0] + lado, PW), JEFE_A.casa[1] + 3, `va a dar el parte a ${JEFE_A.nombre}`, "", "aparte" + blk)) return false; mira(p, JEFE_A); p.tarea = `da el parte a ${JEFE_A.nombre}`; p.icono = "💬";
        if (p.parteB !== blk && reloj > parteA && Math.hypot(distX(JEFE_A.x, p.x, PW), JEFE_A.y - p.y) < 24) { p.parteB = blk; parteA = reloj + 20; const L = PARTES_A[(blk + k) % PARTES_A.length]; L.forEach((t, i) => DICHOS.push([reloj + 0.5 + i * 2.8, i % 2 ? JEFE_A : p, t])); p.charla = 14; JEFE_A.charla = 14; VIDA_N.partes = (VIDA_N.partes || 0) + 1; } return true; }
      { if (p.rondaB !== blk) { p.rondaB = blk; let m = 0, md = 1e9; RONDA_A.forEach(([x, y], i) => { const d = Math.hypot(distX(x, p.x, PW), y - p.y); if (d < md) { md = d; m = i; } }); p.rondaI = m; p.rondaT = 0; } // ronda: de punto en punto por el perímetro, con una parada corta en cada uno
        const [x, y] = RONDA_A[p.rondaI % n]; if (!ponte(p, x, y, "hace la ronda", "", "aronda" + p.rondaI)) return false; p.tarea = "otea desde la ronda"; p.icono = "👁️"; p.rondaT += DTP; if (p.rondaT > 4 + (k % 3)) { p.rondaT = 0; p.rondaI = (p.rondaI + (k % 2 ? 1 : n - 1)) % n; } return true; } }
    // ⚔️ el ataque de cada día: los defensores se reparten entre los que llegan en vez de amontonarse. Los de armas cierran el paso
    // delante de cada uno; los de lejos (magos, cazadores, arqueros) se quedan detrás, en el centro; el resto apoya con piedras.
    const DE_LEJOS = (p) => p.oficio === "mago" || p.oficio === "cazador" || p.skin === "arquero" || p.skin === "ballesta" || p.skin === "vaquero";
    const DE_FRENTE = (p) => ["imperial", "guardia", "mercenario", "superheroe", "policia"].includes(p.oficio) || Boolean(p.duende) || p.car === "valor";
    function defiendeV(p, A, cerca) { if (p.vi == null) return false; const i = p.vi % 7, ang = hash3(i, A.k, 9, semilla) * 6.283, rb = 26 + (i % 3) * 10, lejos = DE_LEJOS(p), frente = !lejos && DE_FRENTE(p), r = lejos ? 7 : frente ? rb - 11 : Math.max(8, rb - 21), x = envolver(A.L.x + Math.cos(ang) * r, PW), y = A.L.y + 24 + Math.sin(ang) * r * 0.6;
      if (!cerca(x, y, 2.5, "defiende", lejos ? "busca sitio para disparar de lejos" : frente ? "corre a cerrar el paso" : "corre a apoyar con piedras", lejos ? "🏹" : frente ? "🛡️" : "🪨")) return false; p.porque = lejos ? "Dispara desde atrás, a cubierto" : frente ? "Es de armas: se pone delante de los que llegan" : "No es de armas, pero no deja solos a los de delante"; p.porqueT = p.tarea; return true; }
    function paso(dt) {
      reloj += dt; if (LLEGADA?.viva && reloj > LLEGADA.fin + 4) LLEGADA = null; // la nave se ha ido: el planeta sigue con lo suyo
      pasoFauna(dt);
      for (let i = DICHOS.length - 1; i >= 0; i--) { const [t, q, txt] = DICHOS[i]; if (reloj >= t) { if (!(DICHOS[i][3] && q.vHasta > reloj)) { q.dice = txt; q.hasta = reloj + 2.7; } DICHOS.splice(i, 1); } } // (el cuarto dato marca una frase suelta: si entretanto ha empezado una conversación, no la pisa)
      if ((segEq += dt) > (ceremonia() ? 0.05 : 1)) { segEq = 0; equipa(); }
      DTP = dt; const CAE = caidos(); mueveMercaderes(dt);
      const BI = batallaInv(); if (BI) repartoInv(); else if (REPARTO) finInv(); // 🎬 la noche de la invasión cada uno tiene su papel
      for (const p of gente) {
        if (p.sale != null) { // llega en la nave: escondido dentro hasta su momento; luego baja y se aleja unos pasos
          if (reloj < p.sale) { p.oculto = true; continue; }
          p.oculto = false; p.x = LLEGADA.x; p.y = LLEGADA.y + 2; p.tx = p.fuera[0]; p.ty = p.fuera[1]; p.estado = "anda"; p.tarea = "llega"; p.icono = "👋"; p.sale = null;
          if (p.primeroEnLlegar) { p.dice = "¡Ya estoy aquí!"; p.hasta = reloj + 2.5; } else p.charla = 4 + p.r() * 4; // un solo bocadillo: si no, se amontonan
        }
        p.fase += dt;
        if (p.id === "explorador" && hora == null) { // va y vuelve con la hora de verdad
          const V = viaje(), P0 = LUGARES.palacio, casa = [P0.x + 30, P0.y + 40];
          let tx = casa[0], ty = casa[1]; p.estado = "tarea";
          if (V.fase === "ida" || V.fase === "vuelta") {
            // por los caminos y en 12 etapas: anda un trecho a buen paso y descansa hasta la siguiente
            if (p.rutaK !== V.k) { p.rutaK = V.k; const q = recorrido(casa[0], casa[1], V.sitio.x, V.sitio.y) || [[V.sitio.x, V.sitio.y]]; p.via = [casa, ...q]; p.viaR = [...p.via].reverse(); p.viaL = largoDe(p.via); }
            const N = 12, durE = (V.fase === "ida" ? 5 : 4) * 3600 / N, e = V.u * N, ie = Math.floor(e), trecho = p.viaL / N, seg = (e - ie) * durE, andando = seg * 11 < trecho, [qx, qy, qd] = enLinea(V.fase === "ida" ? p.via : p.viaR, ie * trecho + Math.min(trecho, seg * 11));
            tx = qx; ty = qy; p.dir = qd; p.estado = andando ? "anda" : "tarea";
            p.tarea = andando ? (V.fase === "ida" ? `va de expedición a ${V.dest.nombre}` : `vuelve con ${V.hallazgo}`) : ["descansa junto al camino", "dibuja el mapa", "estudia unas huellas", "come algo del zurrón"][ie % 4]; p.icono = V.fase === "ida" ? "🧭" : "🎒";
          } else if (V.fase === "explora") { tx = V.sitio.x + Math.sin(reloj * 0.3) * 14; ty = V.sitio.y + Math.cos(reloj * 0.23) * 8; p.estado = Math.sin(reloj * 0.3) > 0.7 ? "anda" : "tarea"; p.tarea = `explora ${V.dest.nombre}`; p.icono = "🔦"; }
          else if (V.fase === "cuenta") { tx = P0.x + Math.sin(reloj * 0.2) * 10; ty = P0.y + 44; p.tarea = `cuenta que ha encontrado ${V.hallazgo}`; p.icono = "📜"; }
          else { p.tarea = "prepara la expedición de hoy"; p.icono = "🗺️"; }
          if (estorbo(tx, ty, p) || estorbo(envolver(tx + 14, PW), ty, p) || estorbo(envolver(tx - 14, PW), ty, p)) p.arrima = Math.min(7, (p.arrima || 0) + dt * 9); else p.arrima = Math.max(0, (p.arrima || 0) - dt * 4); // se arrima a la cuneta al cruzarse con una caravana
          p.x = tx; p.y = andable(tx, ty + (p.arrima || 0)) ? ty + (p.arrima || 0) : ty;
          p.charla -= dt; if (p.charla <= 0) { p.dice = V.fase === "cuenta" || V.fase === "vuelta" ? `¡He encontrado ${V.hallazgo}!` : V.fase === "explora" ? "¿Qué será esto?" : V.fase === "ida" ? "¡Allá voy!" : "Mañana, más lejos"; p.hasta = reloj + 3.5; p.charla = 14 + p.r() * 12; }
          continue;
        }
        if (p.mercader) { p.charla -= dt; if (p.charla <= 0) { p.dice = p.frases[(p.r() * p.frases.length) | 0]; p.hasta = reloj + 3; p.charla = 14 + p.r() * 14; } continue; }
        if (!p.oculto && p.tarea !== "duerme") { const o = estorbo(p.x, p.y, p); if (!o) p.aparta = null; else { // al hueco libre más cercano, en línea recta y sin meterse en nada
          if (!p.aparta || estorbo(p.aparta[0], p.aparta[1], p)) { p.aparta = null; for (let q = 5; q <= 60 && !p.aparta; q += 5) for (let k = 0; k < 12 && !p.aparta; k++) { const a = k / 12 * 6.283 + (p.y >= o.y ? 1.57 : -1.57), x2 = envolver(p.x + Math.cos(a) * q, PW), y2 = p.y + Math.sin(a) * q; if (!andable(x2, y2) || estorbo(x2, y2, p)) continue; let ok = true; for (let e = 3; e < q && ok; e += 3) if (!andable(envolver(p.x + Math.cos(a) * e, PW), p.y + Math.sin(a) * e)) ok = false; if (ok) p.aparta = [x2, y2]; } }
          if (p.aparta) { const dx = haciaX(p.aparta[0], p.x, PW), dy = p.aparta[1] - p.y, d = Math.hypot(dx, dy) || 1, v = Math.min(d, 18 * dt); p.x = envolver(p.x + dx / d * v, PW); p.y += dy / d * v; } } } // se aparta para dejar pasar
        if (p.cola && compra(p)) continue;
        if (p.cantero && cantea(p)) { p.fase += dt; continue; }
        if (BI && BI.m > -1 && p.charla - dt <= 0 && !p.inv && !p.alien && !p.raza && !p.mercader && p !== EMP && p !== PRESI && p !== NIGRO) { { const L = BI.m < 21.6 ? CHARLA_I : BI.gana ? CHARLA_FIN_I[0] : CHARLA_FIN_I[1]; p.dice = L[(p.r() * L.length) | 0]; } p.hasta = reloj + 3; p.charla = 14 + p.r() * 26; } // esa noche nadie habla de otra cosa
        if (BI && (p.inv || p === EMP || p === PRESI || p === NIGRO || REPARTO.caen.has(p.nombre)) && peleaInv(p, BI)) continue;
        if (CAE && (p.apuntado || p.vela || cortejo) && !p.especial && muertos(p, CAE)) { p.fase += dt; continue; }
        if (REPARTE === p && panLista()) { const H = hornada(), R = rondaPan(); // con la cesta, de puerta en puerta
          if (H && R && H[0] < R.dura) { const q = R.paradas.find((x) => H[0] < x.t1 + (x.o ? PARADA : 0)) || R.paradas.at(-1), anda = H[0] < q.t1, [x, y, d] = enLinea(q.pts, anda ? (H[0] - q.t0) * VEL_PAN : 1e9);
            p.x = x; p.y = y; if (anda) p.dir = d; p.estado = anda ? "anda" : "tarea"; p.carga = "pan"; p.va = null; p.ruta = null; p.job = null; p.espera = 1; p.icono = "🥖"; p.tarea = q.o ? (anda ? "reparte el pan" : `deja pan a ${q.o.dueno}`) : "vuelve a la panadería";
            if (!anda && q.o && p.puerta !== q) { p.puerta = q; p.dice = ["¡Pan recién hecho!", "¡El pan!", "Aún quema, ¡cuidado!", "¡Buen provecho!"][(p.r() * 4) | 0]; p.hasta = reloj + 2.6; const du = q.dueno; if (du && du !== p && du.tarea !== "duerme" && !du.oculto && Math.hypot(distX(du.x, x, PW), du.y - y) < 60) { du.dice = ["¡Gracias!", "¡Qué bien huele!", "¡Mmm, calentito!"][(p.r() * 3) | 0]; du.hasta = reloj + 5; } }
            continue; }
          if (p.carga === "pan") { p.carga = null; p.estado = "tarea"; p.tarea = "amasa la siguiente hornada"; p.icono = "🥖"; p.espera = 20; p.x = R.sale[0]; p.y = R.sale[1]; } }
        p.charla -= dt;
        if (p.charla <= 0 && VIDA_ON && vidaDice(p)) p.charla = Math.max(p.charla, 0) + 14 + p.r() * 30; // 🧠 dice algo que viene a cuento (o calla, si duerme o está en una conversación)
        if (p.charla <= 0) { const lista = p.frases || [...FRASES.comun, ...FRASES[nocturnidad(Math.floor(p.x / T)) > 0.5 ? "noche" : "dia"]]; p.dice = lista[(p.r() * lista.length) | 0]; p.hasta = reloj + 3.2; p.charla = 10 + p.r() * 25; }
        if (p.job) {
          if (p.estado === "anda" && p.va !== "talar" && p.va !== "soltar") { p.job = null; p.carga = null; } // le ha llamado el horario (comer, dormir…)
          else if (p.job.fase === "talar" && p.estado === "tarea") { p.job.t -= dt; p.espera = 5;
            if (p.job.t <= 0) { TALADOS.set(p.job.k, Date.now()); guardaTala(); p.job.fase = "llevar"; p.carga = "tronco"; const c = p.casa || [p.x, p.y];
              p.tx = c[0]; p.ty = c[1]; p.estado = "anda"; p.tarea = "lleva el tronco a casa"; p.icono = "🪵"; p.va = "soltar"; p.dice = "¡Árbol va!"; p.hasta = reloj + 2.5; } }
        }
        if (p.alien && (entrena(p) || (VIDA_ON && alienVive(p)))) continue; // 👽 fuera del entrenamiento: ronda, guardia, partes al jefe…
        if (p === TRAIDOR) { traiciona(p); continue; }
        if (p.apuntado && incursiona(p)) continue;
        if (p === APRENDIZ && sigueAlMaestro(p)) continue;
        if (p === SANTA && reparteRegalos(p)) continue;
        if (p.oficio === "domador" && p.apuntado && !p.vela && doma(p)) continue;
        if (p.rama === "super" && p.apuntado && !p.vela && superEntrena(p)) continue;
        if ((p.armadura || p.recluta) && !p.vela && instruye(p)) continue; // quien lleva o despide a un caído no se va a la instrucción
        if (p === PRESI && discursea(p)) continue;
        if (p.carga === "piedra" && !p.cantero && p.estado === "anda" && p.va !== "mpone") p.carga = null; // le ha llamado otra cosa
        p.libreN = PASO_V; // 🧠 este paso no está en ninguna escena: puede saludar, charlar o reaccionar
        if (p.estado === "anda") {
          let dx = p.tx - p.x; if (dx > PW / 2) dx -= PW; if (dx < -PW / 2) dx += PW;
          const dy = p.ty - p.y, d = Math.hypot(dx, dy), v = 9 * (p.lento || 1) * (p.carga ? 0.75 : 1) * (p.ruta ? 1.5 : 1) * dt; // por camino se anda más ligero
          if (d < v + 0.5) {
            if (p.ruta?.length) { do [p.tx, p.ty] = p.ruta.shift(); while (p.ruta.length && !andable(p.tx, p.ty)); continue; } p.ruta = null;
            p.estado = "tarea"; p.espera = 2 + p.r() * 7;
            p.en = p.va || null; if (p.va === "vida") { p.va = null; if (vidaLlega(p)) continue; } // 🧠 llegaba a comprar, a ayudar o a charlar
            if (p.va) { // iba a algo del horario: dormir, comer, la fiesta o su obra
              const v = p.va; p.va = null;
              if (v === "talar" && p.job) { p.tarea = "tala un árbol"; p.icono = "🪓"; p.job.fase = "talar"; p.job.t = 22 + p.r() * 16; p.espera = 30; p.dir = haciaX(p.job.o[1], p.x, PW) > 0 ? 1 : -1; continue; }
              if (v === "soltar") { p.carga = null; p.job = null; p.tarea = "apila los troncos"; p.icono = "🪵"; p.espera = 4 + p.r() * 4; continue; }
              if (v === "mcoge") { p.carga = "piedra"; p.tarea = "levanta una piedra"; p.icono = "🪨"; p.espera = 1.2 + p.r(); continue; }
              if (v === "mpone") { p.carga = null; const t2 = [["coloca la piedra", "🧱"], ["martillea la junta", "🔨"], ["echa argamasa y la coloca", "🪣"]][(p.r() * 3) | 0]; p.tarea = t2[0]; p.icono = t2[1]; p.espera = 5 + p.r() * 6; const m = tajo(); if (m) p.dir = haciaX(m.x + m.bx / 2, p.x, PW) > 0 ? 1 : -1; continue; }
              if (v === "dormir" && faseAtaque()?.fase === "ataque") { p.tarea = "se esconde en su casa"; p.icono = "😱"; p.espera = 8 + p.r() * 8; continue; }
              if (v === "dormir") { p.tarea = "duerme"; p.icono = "💤"; p.espera = 40 + p.r() * 40; continue; }
              if (v === "curro" && p.trabajo) { const TR = TRABAJO[p.trabajo.oficio], t2 = TR.tareas[(p.r() * TR.tareas.length) | 0]; p.tarea = t2[0]; p.icono = t2[1]; p.espera = 15 + p.r() * 20; if (/tala un árbol/.test(p.tarea)) empiezaTala(p); continue; }
              if (v === "obra") { const o = p.construye; p.tarea = progresoObra() < 0.45 ? "pone los cimientos" : "levanta la obra"; p.icono = ["🔨", "🪵", "🧱"][(p.r() * 3) | 0]; p.espera = 4 + p.r() * 6; continue; }
              const l = QUE_HACE[v]; if (l) { const t2 = l[(p.r() * l.length) | 0]; p.tarea = t2[0]; p.icono = t2[1]; p.espera = 5 + p.r() * 10; continue; }
            }
            const lista = TAREAS[nocturnidad(Math.floor(p.x / T)) > 0.5 ? "noche" : "dia"], t = lista[(p.r() * lista.length) | 0];
            const tt = p.tareas && p.r() < 0.8 ? p.tareas[(p.r() * p.tareas.length) | 0] : t; // los que tienen oficio, casi siempre a lo suyo
            p.tarea = p.especial ? p.rol : tt[0]; p.icono = p.especial ? "" : tt[1];
            { const hh = horaAhora(); if (p.oficio === "granjero" && hora == null && hh >= 17.5 && hh < 20) { p.tarea = "cosecha"; p.icono = "🧺"; } }
            if (/tala un árbol|corta leña|carga troncos/.test(p.tarea)) empiezaTala(p);
          } else {
            const nx = envolver(p.x + (dx / d) * v, PW), ny = p.y + (dy / d) * v; if (Math.abs(dx) > 0.2) p.dir = dx > 0 ? 1 : -1;
            const libre = (x, y) => andable(x, y) && !estorbo(x, y, p); if ((libre(nx, ny) && !estorbo(envolver(nx + dx / d * 5, PW), ny + dy / d * 5, p)) || !andable(p.x, p.y) || (d < 12 && !andable(p.tx, p.ty))) { p.x = nx; p.y = ny; p.rodeo = Math.max(0, (p.rodeo || 0) - dt * 0.3); }
            else { // hay algo delante: lo rodea pegado a la pared; si en 7 s no lo consigue, lo deja
              while (p.ruta?.length && (estorbo(p.tx, p.ty, p) || (p.rodeo || 0) > 1.5 && Math.hypot(distX(p.tx, p.x, PW), p.ty - p.y) < 14)) [p.tx, p.ty] = p.ruta.shift(); // el siguiente punto está ocupado: al de después
              let ok = false; p.rodeo = (p.rodeo || 0) + dt; for (const s2 of [p.lado || 1, -(p.lado || 1)]) { for (const g2 of [0.9, 1.57, 2.1]) { const c2 = Math.cos(g2 * s2), n2 = Math.sin(g2 * s2), x2 = envolver(p.x + (dx * c2 - dy * n2) / d * v, PW), y2 = p.y + (dx * n2 + dy * c2) / d * v; if (libre(x2, y2)) { p.x = x2; p.y = y2; p.lado = s2; ok = true; break; } } if (ok) break; }
              if (!ok || p.rodeo > 7) { p.rodeo = 0; p.lado = -(p.lado || 1); p.ruta = null; p.va = null; p.clave = null; p.estado = "tarea"; p.tarea = "mira a su alrededor"; p.icono = "👀"; p.espera = 1 + p.r() * 2; } } }
        } else {
          p.espera -= dt;
          if (p.espera <= 0 && !p.especial && p.id !== "emperador" && p.sale == null && p.id !== "forastero") {
            const fr = franja(), cerca = (cx, cy, rad, va, tarea, icono) => { p.ruta = null;
              // repartidos en un anillo (no todos en el centro) y sin pisarse: cada uno busca un hueco libre
              const grande = rad >= 20, R = grande ? rad + Math.sqrt(POR_LUGAR[p.lugar] || 1) * 7 : rad;
              for (let k = 0; k < 14; k++) { const a = p.r() * Math.PI * 2, d = grande ? R * (0.4 + 0.6 * Math.sqrt(p.r())) : p.r() * R, x = envolver(cx + Math.cos(a) * d, PW), y = cy + Math.sin(a) * d * 0.6;
                if (grande && k < 10 && gente.some((q) => q !== p && Math.abs(distX(q.estado === "anda" ? q.tx : q.x, x, PW)) < 9 && Math.abs((q.estado === "anda" ? q.ty : q.y) - y) < 6)) continue;
                if (andable(x, y) && caminoLibre(p.x, p.y, x, y)) { p.tx = x; p.ty = y; p.estado = "anda"; p.tarea = tarea; p.icono = icono; p.va = va; return true; } }
              if (hora == null && Math.hypot(distX(p.x, cx, PW), p.y - cy) > 40) for (let k = 0; k < 4; k++) { const a = p.r() * 6.283, d = R * Math.sqrt(p.r()), x = envolver(cx + Math.cos(a) * d, PW), y = cy + Math.sin(a) * d * 0.6; if (!andable(x, y)) continue; // no se llega en línea recta: por los caminos
                const q = recorrido(p.x, p.y, x, y); if (!q) break; p.ruta = q; [p.tx, p.ty] = p.ruta.shift(); p.estado = "anda"; p.tarea = tarea; p.icono = icono; p.va = va; return true; }
              return false;
            };
            const L = LUGARES[p.lugar] || { x: p.casa[0], y: p.casa[1] };
            const A = faseAtaque(), papel = A && A.fase !== "aviso" ? papelEnAtaque(p, A) : null;
            // la boda se celebra aunque llueva; solo un ataque la para
            if (BODA && BODA.includes(p) && hora == null && !A && horaAhora() >= 18 && horaAhora() < 20) { p.x = ALTAR.x + (p === BODA[0] ? -5 : 5); p.y = ALTAR.y; p.dir = p === BODA[0] ? 1 : -1; p.estado = "tarea"; p.tarea = `se casa con ${p.amigo.nombre}`; p.icono = "💍"; p.espera = 5; continue; }
            if (BODA && hora == null && !A && horaAhora() >= 18 && horaAhora() < 20 && p.r() < 0.5 && cerca(ALTAR.x, ALTAR.y + 14, 26, "cumplefiesta", "va a la boda", "💐")) continue;
            if (!A && eclipse() > 0.3) { p.estado = "tarea"; p.tarea = "mira el eclipse"; p.icono = "😮"; p.espera = 20; continue; }
            if (!A && clima().tipo === "lluvia" && !clima().pedido && fr !== "dormir") { if (Math.hypot(distX(p.x, p.casa[0], PW), p.y - p.casa[1]) < 4) { p.estado = "tarea"; p.tarea = "se resguarda de la lluvia"; p.icono = "☔"; p.espera = 25; } else if (!cerca(p.casa[0], p.casa[1], 2, "dormir", "corre a casa", "☔")) p.espera = 3; continue; }
            if (A?.fase === "aviso" && p.lugar === A.lugar && p.r() < 0.5) { p.dice = (A.invasion ? ["¡Ya vienen!", "¡Mirad al sur!", "¡Todos a la plaza!", "¡Por el Emperador!"] : ["¡Vienen bichos!", "¿Lo has oído?", "¡A la plaza!", "¡Cuidado!"])[(p.r() * 4) | 0]; p.hasta = reloj + 3; }
            if (papel === "defiende" && VIDA_ON && !A.invasion && A.fase === "ataque" && defiendeV(p, A, cerca)) continue; // ⚔️ cada uno a su sitio, según lo que es
            if (papel === "defiende" && cerca(A.L.x, A.L.y + 20, 60, "defiende", "corre a defender", "⚔️")) { p.dice = ["¡Fuera de aquí!", "¡Por el planeta!", "¡No pasaréis!"][(p.r() * 3) | 0]; p.hasta = reloj + 2.5; continue; }
            if (papel === "esconde") { if (!cerca(p.casa[0], p.casa[1], 3, "dormir", "se esconde", "😱")) p.espera = 3; continue; }
            if (papel === "herido") { if (Math.hypot(distX(p.x, A.L.x - 20, PW), p.y - A.L.y - 44) < 10) { p.estado = "tarea"; p.tarea = "está herido"; p.icono = "🤕"; p.espera = 30; } else if (!cerca(A.L.x - 20, A.L.y + 44, 6, "herido", "va a que le curen", "🤕")) p.espera = 3; continue; }
            if (papel === "cura" && cerca(A.L.x - 14, A.L.y + 46, 10, "cura", "va a curar", "🩹")) continue;
            if (papel === "repara") { const RT = rotasDe(A.lugar), o = RT[(p.r() * RT.length) | 0]; if (o && cerca(o.x, o.y + 12, 22, "repara", "va a reparar", "🔨")) continue; }
            const hh2 = horaAhora();
            if (hora == null && !A && mitin() && p.apuntado && p !== PRESI && !p.armadura && p.lugar === "palacio" && p.r() < 0.45 && cerca(TRIB.x, TRIB.y + 19, 19, "mitin", "va a escuchar al presidente", "🎙️")) continue;
            if (hora == null && fr !== "dormir" && hh2 >= 18 && hh2 < 21) { // la fiesta de cumpleaños del día: el cumpleañero en su puerta y los vecinos alrededor
              const cu = gente.find((q) => q.cumple);
              if (cu === p && cerca(p.casa[0], p.casa[1] + 6, 4, "cumple", "celebra su cumpleaños", "🎂")) { p.dice = `¡Hoy hace ${p.cumple} días que llegué!`; p.hasta = reloj + 3; continue; }
              if (cu && cu !== p && p.lugar === cu.lugar && p.r() < 0.6 && cerca(cu.casa[0], cu.casa[1] + 10, 26, "cumplefiesta", "va al cumpleaños", "🎈")) continue;
            }
            if (p.oficio === "pretendiente" && !A && ((hh2 >= 12 && hh2 < 13) || (hh2 >= 19 && hh2 < 20)) && p.r() < 0.8) { // dos veces al día, flores al Emperador
              const E = gente.find((q) => q.id === "emperador"); if (E && cerca(E.x + 7, E.y + 2, 3, "corte", "le lleva flores al Emperador", "💐")) { p.dice = ["Para usted, Majestad 💐", "¿Ha leído mi poema?", "Hoy le he traído rosas"][(p.r() * 3) | 0]; p.hasta = reloj + 3; continue; }
            }
            if (VIDA_ON && !A && fr !== "dormir" && vidaDecide(p, fr, cerca)) continue; // 🧠 hambre, cansancio, ganas de compañía, compras y favores
            // ratos libres (también un descanso en el trabajo): una sorpresa, una visita o una excursión
            if (p.apuntado && hora == null && fr !== "dormir" && !A && p.r() < (fr === "trabajo" ? 0.22 : 0.4)) {
            const noche = nocturnidad(Math.floor(p.x / T)) > 0.5, u = p.r() * 0.3;
            if (u < 0.12) { // una sorpresa pequeña ahí mismo
              const L2 = SORPRESAS[noche ? "noche" : "dia"], [t2, ic, di] = L2[(p.r() * L2.length) | 0];
              p.estado = "tarea"; p.tarea = t2; p.icono = ic; p.espera = 4 + p.r() * 4; p.dice = di; p.hasta = reloj + 2.5; p.charla = Math.max(p.charla, 8); continue;
            }
            if (u < 0.22) { // visita a otro vecino
              const todos2 = gente.filter((q) => q !== p && q.apuntado && q.casa), vecinos = todos2.filter((q) => Math.hypot(distX(q.casa[0], p.x, PW), q.casa[1] - p.y) < 420), otros = vecinos.length && p.r() < 0.9 ? vecinos : todos2, /* casi siempre a los de cerca */ q = otros[(p.r() * otros.length) | 0];
              if (q && cerca(q.casa[0], q.casa[1] + 6, 5, "visita", `va a visitar a ${q.nombre}`, "🚪")) continue;
            }
            if (u < 0.3 && p !== REPARTE && p.r() < 0.3 && !(p.trabajo && enTurno(p.trabajo.turno, hh2))) { // se va de excursión a otro sitio del planeta
              const ids = Object.keys(LUGARES).filter((k) => k !== "aliens"), Lx = LUGARES[ids[(p.r() * ids.length) | 0]];
              if (Lx && cerca(Lx.x, Lx.y + 30, 30, "explora", `se va de excursión${Lx.nombre ? " a " + Lx.nombre : ""}`, "🧭")) continue;
            }
          }
            if (!A && fr !== "dormir" && p.r() < (p.trabajo && enTurno(p.trabajo.turno, hh2) ? 0.12 : 0.5) && ponteEnCola(p)) { p.espera = 0.1; continue; }
            if (!A && tajo() && ((p.murador && fr === "trabajo" && (p.carga === "piedra" || p.r() < (p.construye || (BARRIO.get(p.nombre) || {}).tipo === "cimientos" ? 0.6 : 1))) || (p.trabajo?.oficio === "albanil" && enTurno(p.trabajo.turno, hh2))) && (p.carga === "piedra" || p.r() < 0.9)) {
              const m = tajo(), [ax, ay] = acopio(m), s0 = 0.2 + p.r() * 0.6, dn = Math.hypot(haciaX(ax, m.x, PW), ay - m.y) || 1, px = envolver(m.x + m.bx * s0 + haciaX(ax, m.x, PW) / dn * 7, PW), py = m.y + m.by * s0 + (ay - m.y) / dn * 7 + (ay < m.y ? -3 : 3);
              if (p.carga === "piedra" ? cerca(px, py, 3, "mpone", "lleva una piedra a la muralla", "🧱") : cerca(ax, ay + 4, 8, "mcoge", "va a por piedras", "🪨")) continue; p.carga = null; }
            if (p.trabajo && !A && enTurno(p.trabajo.turno, hh2)) { // en su turno, a su puesto (y allí, a lo suyo)
              const TR = TRABAJO[p.trabajo.oficio], [tt, ic] = TR.tareas[(p.r() * TR.tareas.length) | 0];
              let sx = null, sy = null, rr = 12;
              if (TR.obra) { const o = obraDe(TR.obra); if (o) { sx = o.x + (TR.dx || 0); sy = o.y + (TR.dy || 8); } }
              else if (TR.muro && ANILLO.length) { const m = ANILLO[Math.floor(p.r() * Math.min(ANILLO.length, Math.max(3, HECHOS + 2)))]; /* los tramos hechos y los que se están levantando */ if (m) { sx = m.x; sy = m.y + 8; rr = 6; } }
              else if (TR.lugar) { const Lt = LUGARES[TR.lugar]; sx = Lt.x + 24; sy = Lt.y + 34; rr = 22; }
              if (sx != null && cerca(sx, sy, rr, "curro", tt, ic)) continue;
              if (TR.muro) { let ok = false; for (let k2 = 0; k2 < 4 && !ok; k2++) { const m = ANILLO[(p.r() * ANILLO.length) | 0]; if (m) ok = cerca(m.x + (LUGARES.palacio.x > m.x ? 10 : -10), m.y + (LUGARES.palacio.y + 16 > m.y ? 10 : -10), 14, "curro", tt, ic); }
                if (ok || cerca(LUGARES.palacio.x + (p.r() < 0.5 ? -40 : 40), LUGARES.palacio.y + 70, 16, "curro", tt, ic)) continue; }
            }
            if (p.amigo && fr !== "dormir" && p.r() < 0.55 && !p.amigo.oculto && cerca(p.amigo.x, p.amigo.y + 3, 8, p.pareja ? "pareja" : "amigo", p.pareja ? `pasea con ${p.amigo.nombre}` : `va con ${p.amigo.nombre}`, p.pareja ? "💞" : "🤝")) continue;
            if (fr === "dormir") {
              if (Math.hypot(distX(p.x, p.casa[0], PW), p.y - p.casa[1]) < 4) { p.estado = "tarea"; p.tarea = "duerme"; p.icono = "💤"; p.espera = 40 + p.r() * 40; }
              else if (!cerca(p.casa[0], p.casa[1], 2, "dormir", "vuelve a casa", "🏠")) { p.x = p.casa[0]; p.y = p.casa[1]; p.espera = 5; }
              continue;
            }
            if (fr === "fiesta" && p.oficio === "dj") { const P0 = LUGARES.palacio; if (cerca(P0.x + 26, P0.y + 52, 3, "dj", "pincha música en la fiesta", "🎧")) { p.dice = ["¡Subid las manos!", "¡Temazo!", "¡Otra más!"][(p.r() * 3) | 0]; p.hasta = reloj + 3; continue; } }
            if ((fr === "comida" || fr === "fiesta") && cerca(L.x, L.y + 30, 34, fr, fr === "comida" ? "va a comer" : "va a la fiesta", fr === "comida" ? "🍲" : "🎉")) continue;
            if (fr === "despertar" && p.r() < 0.6 && cerca(p.casa[0], p.casa[1], 14, "despertar", "sale de casa", "☀️")) continue;
            { const hh3 = horaAhora(), PAN = obraDe("panaderia"), TAB = obraDe("taberna");
              if (hora == null && PAN && (p.oficio === "cocinero" || p.oficio === "panadero") && fr !== "dormir" && hh3 < 14 && cerca(PAN.x + 15, PAN.y + 4, 5, "hornea", "hornea pan", "🍞")) continue;
              if (hora == null && PAN && fr === "despertar" && p.lugar === "palacio" && p.r() < 0.35 && cerca(PAN.x - 6, PAN.y + 6, 10, "compra", "compra pan", "🥖")) continue;
              if (hora == null && TAB && fr === "fiesta" && hh3 >= 22 && p.lugar === "palacio" && p.r() < 0.4 && cerca(TAB.x, TAB.y + 10, 14, "taberna", "brinda en la taberna", "🍺")) continue; }
            if (fr === "trabajo" && p.oficio === "herrero" && forjaO() && cerca(forjaO().x + 19, forjaO().y + 12, 6, "forja", "va a la forja", "🔨")) continue;
            if (hora == null && capillaO() && new Date().getDay() === 0 && horaAhora() >= 11 && horaAhora() < 12 && p.lugar === "palacio" && p.r() < 0.7 && cerca(capillaO().x, capillaO().y + 16, 18, "misa", "va a la capilla", "⛪")) continue;
            { const mi = BARRIO.get(p.nombre); if (fr === "trabajo" && mi && mi.tipo !== "cabana" && hora == null && cerca(mi.x + 12, mi.y + 12, 3, "sucasa", "construye su casa", "🔨")) continue; }
            if (fr === "trabajo" && p.construye && progresoObra() < 1 && p.r() < 0.85 && cerca(p.construye.x, p.construye.y + 14, 26, "obra", "va a la obra", "🏗️")) continue;
          }
          if (p.espera <= 0) {
            for (let k = 0; k < 14; k++) {
              const a = p.r() * Math.PI * 2, d = p.id === "emperador" ? p.r() * p.radio : 8 + p.r() * p.radio, x = envolver(p.casa[0] + Math.cos(a) * d, PW), y = p.casa[1] + Math.sin(a) * d * 0.6;
              if (andable(x, y) && caminoLibre(p.x, p.y, x, y)) { p.tx = x; p.ty = y; p.ruta = null; p.estado = "anda"; p.tarea = "pasea"; p.icono = ""; break; }
            }
            if (p.estado !== "anda") p.espera = 1;
          }
        }
      }
      for (const p of gente) if (p.apuntado) { if (!VIDA_ON) encuentro(p); apuntaDiario(p); }
      vidaPaso(dt); // 🧠 cada uno mira a su alrededor (unos pocos por paso)
    }

    // Cada personita se pinta una vez por postura (paso/quieto, izquierda/derecha) en un lienzo pequeño, con contorno oscuro,
    // el lado izquierdo un poco más claro y el derecho en sombra; luego solo se copia a la escala del zoom.
    const PAD_X = 3, PAD_Y = 8, SW = 8 + PAD_X * 2, SH = 12 + PAD_Y + 2;
    function dormido(p, dir) { // su sprite de siempre con los ojos cerrados (la fila de los ojos, de color piel y una rayita)
      const key = dir < 0 ? "zi" : "zd"; p._spr = p._spr || {}; if (p._spr[key]) return p._spr[key];
      const base = postura(p, 0, dir), cv = document.createElement("canvas"); cv.width = SW; cv.height = SH; const g = cv.getContext("2d"); g.drawImage(base, 0, 0);
      if (!p.especial && !p.casco && p.id !== "emperador") { const piel = (p.pal && p.pal.p) || "#e0b48c", y = PAD_Y + 3, d2 = g.getImageData(0, y, SW, 1).data;
        for (let x = 0; x < SW; x++) { const o = x * 4; if (d2[o + 3] && d2[o] < 60 && d2[o + 1] < 60 && d2[o + 2] < 60) { g.fillStyle = piel; g.fillRect(x, y, 1, 1); g.fillStyle = "rgba(40,24,16,.85)"; g.fillRect(x, y + 0.5, 1, 0.5); } } }
      return (p._spr[key] = cv);
    }
    function postura(p, paso, dir, vuela) {
      const key = (vuela ? "v" : "") + (paso ? "p" : "q") + (dir < 0 ? "i" : "d");
      p._spr = p._spr || {}; if (p._spr[key]) return p._spr[key];
      const D = p.id === "emperador" && (DISENOS_EMPERADOR[p.diseno] || DISENOS_EMPERADOR.imperial);
      const filas = D ? D.filas : p.sprite || (paso && !vuela ? PASO : CUERPO), pal = { ...BASE, ...(D ? D.pal : p.pal) };
      const cel = Array.from({ length: SH }, () => new Array(SW).fill(null));
      const R = (i, j, w, h, c) => { for (let yy = 0; yy < Math.ceil(h); yy++) for (let xx = 0; xx < Math.ceil(w); xx++) { const X = Math.round(i + PAD_X + xx), Y = Math.round(j + PAD_Y + yy); if (X >= 0 && Y >= 0 && X < SW && Y < SH) cel[Y][X] = c; } };
      if (p.id === "emperador") (DISENOS_EMPERADOR[p.diseno] || DISENOS_EMPERADOR.imperial).extra(R, dir);
      if (p.capa) { R(dir > 0 ? -1 : 7, 6, 2, 6, p.capa); R(dir > 0 ? -1 : 7, 11, 2, 1, "#d4af37"); }
      for (let j = 0; j < filas.length; j++) for (let i = 0; i < 8; i++) { const ch = filas[j][dir < 0 ? 7 - i : i]; if (ch !== ".") R(i, j, 1, 1, pal[ch] || "#f0f"); }
      if (p.mujer) { // melena larga hasta los hombros, colorete y falda (estado.aspecto[@].mujer)
        const atras = dir > 0 ? 0 : 7; R(-1, 0, 1, 1, pal.h); R(8, 0, 1, 1, pal.h); R(0, 1, 1, 8, pal.h); R(7, 1, 1, 8, pal.h); R(atras === 0 ? -1 : 8, 1, 1, 7, pal.h); R(dir > 0 ? 6 : 1, 2, 1, 1, pal.h);
        R(dir > 0 ? 1 : 6, 4, 1, 1, "#ff9fb0"); R(dir > 0 ? 5 : 2, 4, 1, 1, "#ff9fb0"); R(3, 5, 2, 1, "#d0405f"); // colorete y labios
        const fa = pal.a !== pal.c ? pal.a : "#b0306a"; R(1, 9, 6, 1, fa); R(0, 10, 8, 1, fa); R(1, 10, 1, 1, "#ffffff"); R(4, 10, 1, 1, "#ffffff"); // falda con lunares
      }
      if (p.leal) {
        R(0, 6, 2, 2, "#e8c860"); R(6, 6, 2, 2, "#e8c860"); R(0, 6, 2, 1, "#fff0a0"); R(6, 6, 2, 1, "#fff0a0"); // hombreras
        R(2, 9, 4, 1, "#d4af37"); R(3, 9, 2, 1, "#fff0a0"); // cinturón con hebilla
        R(3, 7, 2, 1, "#ffd23f"); // emblema del palacio en el pecho
      }
      // insignia del rango: un broche en el pecho desde Ciudadano; banda desde Caballero; diadema desde Barón (si no lleva gorro)
      const rg = p.rango || 0, metal = rg >= 5 ? ["#ffd23f", "#fff0a0"] : rg >= 4 ? ["#dde0ea", "#ffffff"] : rg >= 3 ? ["#cd7f32", "#e8a060"] : ["#c0c4cc", "#ffffff"];
      if (rg >= 1 && !p.leal) { R(dir > 0 ? 4 : 2, 7, 2, 1, rg >= 2 ? "#ffd23f" : "#ffffff"); }
      if (rg >= 2 && !p.leal) { for (let k = 0; k < 3; k++) R(dir > 0 ? 2 + k : 5 - k, 6 + k, 1, 1, "#c42a3f"); }
      if (rg >= 3 && !p.gorro && !p.sombrero && !p.sombrero2) { R(1, 0, 6, 1, metal[0]); R(3, 0, 2, 1, metal[1]); if (rg >= 6) { R(1, -1, 1, 1, metal[0]); R(3, -2, 2, 2, metal[0]); R(6, -1, 1, 1, metal[0]); R(3, -2, 1, 1, "#ff4a5a"); } }
      if (p.casco) { // yelmo con penacho, peto y escudo
        R(1, -1, 6, 3, "#c8ccd6"); R(2, -2, 4, 1, "#dde0ea"); R(1, 2, 1, 3, "#a8aeb8"); R(6, 2, 1, 3, "#a8aeb8"); R(2, 2, 4, 1, "#c8ccd6"); R(3, 1, 2, 1, "#d4af37");
        R(3, -5, 2, 3, "#c42a3f"); R(4, -6, 3, 1, "#e04a5f"); R(5, -5, 2, 1, "#c42a3f");
        R(1, 6, 6, 3, "#c8ccd6"); R(2, 7, 4, 1, "#dde0ea"); R(3, 7, 2, 2, "#d4af37");
        const ex = dir > 0 ? -2 : 7; R(ex, 6, 3, 5, "#2f4f9f"); R(ex, 6, 3, 1, "#d4af37"); R(ex + 1, 7, 1, 3, "#ffd23f"); R(ex, 10, 3, 1, "#d4af37");
      }
      if (p.disfraz) { const X = (i, w = 1) => (dir > 0 ? i : 8 - i - w), Q = (i, j, w, h, k) => R(X(i, w), j, w, h, k);
        if (p.disfraz === "angel") { Q(1, 6, 6, 5, "#f4f0ff"); Q(1, 6, 1, 5, "#ffffff"); Q(6, 6, 1, 5, "#c4bce0"); Q(1, 9, 6, 1, "#ffd23f"); for (const [a, k1, k2] of [[-3, "#ffffff", "#cfd8f4"], [8, "#e4e8fa", "#b0bce4"]]) { const e = a < 0 ? 0 : 1; Q(a, 4, 3, 3, k1); Q(a, 7, 3, 1, k2); Q(a + (e ? 0 : 1), 8, 2, 1, k1); Q(a + (e ? 0 : 2), 9, 1, 1, k2); Q(a + (e ? 2 : 0), 3, 1, 1, k1); } Q(1, -4, 6, 1, "#ffe98a"); Q(1, -3, 1, 1, "#ffd23f"); Q(6, -3, 1, 1, "#d4a020"); Q(2, -3, 4, 1, "#fff8d0"); } // túnica, alas y aureola
        else if (p.disfraz === "androide") { Q(1, 0, 6, 6, "#aab4c8"); Q(1, 0, 6, 1, "#e4eaf6"); Q(1, 0, 1, 6, "#d0d8e8"); Q(6, 1, 1, 5, "#7a849c"); Q(2, 2, 5, 2, "#141a2c"); Q(3, 2, 1, 2, "#5fe8ff"); Q(5, 2, 1, 2, "#5fe8ff"); Q(3, 5, 3, 1, "#4a5468"); Q(4, -3, 1, 3, "#7a849c"); Q(4, -4, 1, 1, "#ff5a6a"); Q(1, 6, 6, 4, "#8a94ac"); Q(1, 6, 1, 4, "#c8d0e0"); Q(6, 6, 1, 4, "#5a6480"); Q(3, 7, 2, 2, "#5fe8ff"); Q(3, 7, 1, 1, "#e0fcff"); Q(0, 6, 1, 3, "#c8d0e0"); Q(7, 6, 1, 3, "#5a6480"); if (!paso) { Q(2, 10, 1, 2, "#aab4c8"); Q(5, 10, 1, 2, "#7a849c"); } }
        else { Q(1, -1, 6, 2, "#1f3a7a"); Q(1, -2, 6, 1, "#3558a8"); Q(4, 1, 5, 1, "#0f1a38"); Q(4, -1, 1, 1, "#ffd23f"); Q(1, 6, 6, 4, "#1f3a7a"); Q(1, 6, 1, 4, "#3558a8"); Q(6, 6, 1, 4, "#142650"); Q(2, 7, 1, 1, "#ffd23f"); Q(4, 6, 1, 3, "#0f1a38"); Q(1, 9, 6, 1, "#0f0c14"); Q(4, 9, 1, 1, "#e8ecf6"); Q(0, 6, 1, 2, "#3558a8"); Q(7, 6, 1, 2, "#142650"); } } // gorra de plato, uniforme y placa
      if (p.duende) { // duende: piel verde con verrugas, orejas enormes, colmillos, chepa y garrote; el mutante, con tres ojos y un brazo gigante. Lleva la banda carmesí del imperio
        const X = (i, w = 1) => (dir > 0 ? i : 8 - i - w), Q = (i, j, w, h, k) => R(X(i, w), j, w, h, k), V = p.renacido ? [pal.p, "#e8fff4", tonos(pal.p)[1], "#2a4a3a"] : ["#5fae3a", "#94dc5a", "#3a7a2a", "#235020"], mu = p.duende === "mutante";
        Q(0, 0, 8, 6, V[0]); Q(1, -1, 6, 1, V[0]); Q(1, -1, 3, 1, V[1]); Q(0, 0, 1, 5, V[1]); Q(7, 1, 1, 5, V[2]); Q(1, 5, 6, 1, V[2]); // cabezón
        Q(-3, 0, 3, 2, V[0]); Q(-3, 0, 2, 1, V[1]); Q(-2, 2, 2, 1, V[2]); Q(-1, 1, 1, 1, "#d88a7a"); Q(8, 0, 2, 2, V[2]); Q(9, -1, 1, 1, V[0]); Q(8, 1, 1, 1, "#b06a5a"); // orejas
        Q(2, 2, 2, 2, "#fff2a0"); Q(5, 2, 2, 2, "#fff2a0"); Q(3, 3, 1, 1, "#a01020"); Q(6, 3, 1, 1, "#a01020"); Q(2, 1, 2, 1, V[3]); Q(5, 1, 2, 1, V[3]);
        if (mu) { Q(3, -1, 3, 2, "#ff7ae0"); Q(4, -1, 1, 2, "#3a0a4a"); Q(1, -3, 1, 2, V[2]); Q(6, -3, 1, 2, "#b04ad0"); Q(6, -4, 1, 1, "#ff9af0"); Q(1, -4, 1, 1, "#ff9af0"); } // tercer ojo y bultos que brillan
        Q(2, 5, 5, 1, "#2a0a14"); Q(2, 4, 1, 2, "#fffbe8"); Q(6, 4, 1, 2, "#fffbe8"); Q(4, 4, 2, 1, V[1]); Q(1, 4, 1, 1, V[3]); // boca, colmillos y nariz
        Q(-1, 5, 2, 3, V[2]); Q(1, 6, 6, 4, "#6a4630"); Q(1, 6, 1, 4, "#946544"); Q(6, 6, 1, 4, "#46301f"); for (let k = 0; k < 4; k++) Q(2 + k, 6 + Math.min(3, k), 2, 1, "#c42a3f"); Q(1, 9, 6, 1, "#2e2018"); Q(3, 9, 2, 1, "#ffd23f"); // chepa, cuero, banda y hebilla
        if (mu) { Q(-3, 6, 4, 4, V[0]); Q(-3, 6, 3, 1, V[1]); Q(-3, 6, 1, 4, V[1]); Q(-1, 9, 2, 1, V[2]); Q(-3, 10, 4, 2, V[0]); Q(-3, 11, 1, 1, "#fffbe8"); Q(-1, 11, 1, 1, "#fffbe8"); Q(-2, 8, 1, 1, "#ff7ae0"); } else Q(0, 6, 1, 4, V[0]); // brazo gigante con garras
        Q(7, 6, 2, 2, V[0]); Q(8, 7, 1, 1, V[1]); Q(8, 0, 2, 8, "#7a4f28"); Q(8, -4, 3, 5, "#94623a"); Q(8, -4, 1, 5, "#c08a54"); Q(10, -3, 1, 1, "#e8ecf6"); Q(7, -2, 1, 1, "#e8ecf6"); Q(9, -5, 1, 1, "#e8ecf6"); // garrote con clavos
        Q(1, 10, 2, 1, V[0]); Q(5, 10, 2, 1, V[2]); if (!paso) { Q(0, 11, 3, 1, V[1]); Q(5, 11, 3, 1, V[0]); } }
      else if (p.armadura && p.skin !== "espartano") { // armadura completa: guerrero, acero y carmesí con lanza y escudo; comandante, noche y oro con espada en alto
        const J = p.armadura === "comandante", A = J ? ["#24305e", "#4a63b8", "#141b3a", "#ffd23f", "#fff0a0"] : ["#aeb6c8", "#eef2fb", "#6d7690", "#d4af37", "#ffe98a"], X = (i, w = 1) => (dir > 0 ? i : 8 - i - w), Q = (i, j, w, h, k) => R(X(i, w), j, w, h, k);
        Q(0, 5, 8, 1, A[2]); Q(1, 0, 6, 5, A[0]); Q(1, 0, 2, 5, A[1]); Q(5, 1, 2, 4, A[2]); Q(2, -1, 4, 1, A[1]); Q(1, 2, 6, 1, A[3]); Q(3, 3, 4, 1, "#0c0818"); Q(4, 3, 1, 1, J ? "#7af0ff" : "#ffcf6a"); Q(6, 3, 1, 1, J ? "#7af0ff" : "#ffcf6a"); Q(4, 4, 1, 1, A[2]); Q(6, 4, 1, 1, A[2]); // yelmo cerrado con ojos que brillan
        if (J) { Q(3, -4, 2, 3, "#ffffff"); Q(1, -5, 4, 2, "#9fd0ff"); Q(-1, -4, 3, 2, "#5f9ff0"); Q(-2, -2, 2, 3, "#2f6fe0"); Q(0, 0, 1, 2, A[3]); Q(7, 0, 1, 2, A[3]); Q(2, -2, 1, 1, A[3]); Q(5, -2, 1, 1, A[3]); }
        else { Q(3, -3, 2, 2, "#e04a5e"); Q(1, -4, 4, 2, "#c42a3f"); Q(-1, -3, 3, 2, "#a01c30"); }
        Q(1, 6, 6, 3, A[0]); Q(1, 6, 2, 3, A[1]); Q(5, 6, 2, 3, A[2]); Q(-1, 6, 2, 2, A[1]); Q(7, 6, 2, 2, A[0]); Q(-1, 6, 2, 1, A[4]); Q(7, 6, 2, 1, A[3]); Q(0, 8, 1, 1, A[2]); Q(3, 7, 2, 1, A[3]); Q(3, 6, 1, 1, J ? "#7af0ff" : "#e04a5e"); Q(1, 9, 6, 1, A[3]); Q(3, 9, 2, 1, A[4]); // peto, hombreras y cinturón
        Q(2, 10, 1, 1, J ? "#2f6fe0" : "#b01f35"); Q(5, 10, 1, 1, J ? "#2f6fe0" : "#b01f35"); Q(1, 11, 2, 1, A[1]); Q(5, 11, 2, 1, A[0]); // faldón y grebas
        if (J) { Q(8, 5, 2, 2, A[0]); Q(7, 4, 4, 1, A[3]); Q(8, -5, 1, 9, "#ffffff"); Q(9, -4, 1, 8, "#a8c8f8"); Q(8, -6, 1, 1, "#e0f4ff"); }
        else if (p.skin) { /* arco o ballesta en vez de lanza y escudo */ }
        else { Q(9, -5, 1, 17, "#8a5a2b"); Q(9, -7, 1, 3, "#ffffff"); Q(8, -5, 3, 1, "#d0d8e8"); Q(-3, 6, 3, 5, "#b01f35"); Q(-3, 6, 1, 5, "#e04a5e"); Q(-2, 8, 1, 1, "#ffd23f"); Q(-3, 5, 3, 1, A[3]); Q(-3, 11, 3, 1, A[3]); } }
      if (p.lanza) { R(dir > 0 ? 8 : -1, -4, 1, 15, "#8a5a2b"); R(dir > 0 ? 8 : -1, -6, 1, 2, "#e8e8e8"); }
      if (p.barba) R(2, 5, 4, 3, "#ffffff");
      if (p.gafas) { R(1, 3, 2, 1, "#3fc1ff"); R(5, 3, 2, 1, "#3fc1ff"); }
      if (p.sombrero) { R(0, 0, 8, 1, "#3a1f6a"); R(2, -3, 4, 3, "#3a1f6a"); R(3, -5, 2, 2, "#3a1f6a"); }
      if (p.sombrero2) { R(1, -1, 6, 1, pal.a); R(2, -2, 4, 1, pal.a); }
      if (p.gorro === "paja") { R(-1, 0, 10, 1, "#e8c860"); R(1, -2, 6, 2, "#d9b24a"); R(1, -1, 6, 1, "#c42a3f"); }
      if (p.gorro === "gorra") { R(1, -1, 6, 2, "#2f7fbf"); R(dir > 0 ? 6 : -1, 0, 3, 1, "#1f5f9f"); }
      if (p.gorro === "minero") { R(1, -1, 6, 2, "#ffd23f"); R(dir > 0 ? 5 : 2, -1, 1, 1, "#ffffff"); }
      if (p.gorro === "mago") { R(0, 0, 8, 1, "#2a3f8e"); R(2, -3, 4, 3, "#2a3f8e"); R(3, -5, 2, 2, "#2a3f8e"); R(3, -2, 1, 1, "#ffd23f"); }
      if (p.gorro === "yelmo") { R(1, -1, 6, 2, "#d4af37"); R(2, -2, 4, 1, "#e8c860"); R(3, -4, 2, 2, "#c42a3f"); R(dir > 0 ? 4 : 1, -5, 3, 1, "#c42a3f"); R(3, 7, 2, 1, "#c42a3f"); }
      if (p.gorro === "capucha" && !p.oficio) { R(0, -1, 8, 3, "#4a1f2a"); R(1, -2, 6, 1, "#4a1f2a"); R(dir > 0 ? 0 : 7, 2, 1, 3, "#4a1f2a"); R(1, -1, 6, 1, "#6a2f3a"); }
      else if (p.gorro === "capucha") { // mercenario: capucha con embozo, cuero con hebillas, hombrera de acero y dos espadas a la espalda
        const CR = p.renacido ? [pal.c, "#e8fff4", tonos(pal.c)[1]] : ["#5a1f2e", "#8a3448", "#3a121c"]; const X = (i, w = 1) => (dir > 0 ? i : 8 - i - w), Q = (i, j, w, h, k) => R(X(i, w), j, w, h, k);
        for (let k = 0; k < 5; k++) { Q(-3 + k, -5 + k, 1, 1, "#e8ecf6"); Q(-2 + k, -5 + k, 1, 1, "#9aa2b8"); } Q(-3, -6, 1, 1, "#ffffff"); Q(-3, 6, 2, 1, "#c9a23a"); Q(-2, 7, 1, 3, "#5a3a22"); // la hoja asoma por detrás del hombro
        Q(0, -1, 8, 2, CR[0]); Q(1, -2, 6, 1, CR[0]); Q(1, -2, 4, 1, CR[1]); Q(0, 1, 2, 5, CR[0]); Q(0, 0, 1, 5, CR[p.renacido ? 1 : 0]); Q(7, 0, 1, 3, CR[2]); Q(2, 1, 5, 1, CR[2]); Q(-1, 4, 1, 5, CR[0]); // capucha y capa corta
        Q(2, 4, 6, 2, "#3a2a34"); Q(2, 4, 6, 1, "#5a4450"); // embozo
        Q(1, 6, 6, 3, "#6a4630"); Q(1, 6, 1, 3, "#946544"); Q(6, 6, 1, 3, "#46301f"); for (let k = 0; k < 4; k++) Q(2 + k, 6 + Math.min(2, k), 1, 1, "#d8a860"); Q(5, 5, 3, 2, "#aab2c6"); Q(5, 5, 3, 1, "#e8ecf8"); Q(1, 9, 6, 1, "#2e2018"); Q(3, 9, 2, 1, "#ffd23f"); // cuero, correa y hebilla
        Q(8, 6, 1, 4, "#d8deea"); Q(8, 5, 1, 1, "#ffffff"); Q(7, 9, 3, 1, "#c9a23a"); Q(2, 10, 1, 1, "#46301f"); Q(5, 10, 1, 1, "#46301f"); }
      if (p.gorro === "pirata") { R(0, 0, 8, 1, "#1a1a22"); R(1, -2, 6, 2, "#1a1a22"); R(3, -2, 2, 1, "#ffffff"); R(dir > 0 ? 5 : 2, 2, 2, 1, "#1a1a22"); }
      if (p.gorro === "antenas") { R(1, -3, 1, 3, "#3a8a4a"); R(6, -3, 1, 3, "#3a8a4a"); R(0, -5, 2, 2, "#5fe8ff"); R(6, -5, 2, 2, "#5fe8ff"); R(2, 3, 2, 2, "#120c20"); R(5, 3, 2, 2, "#120c20"); R(2, 3, 1, 1, "#ffffff"); R(5, 3, 1, 1, "#ffffff"); }
      if (p.gorro === "cascos") { R(1, -1, 6, 1, "#2a2a3a"); R(0, 1, 1, 3, "#2a2a3a"); R(7, 1, 1, 3, "#2a2a3a"); R(-1, 2, 2, 2, "#ff3fa8"); R(7, 2, 2, 2, "#ff3fa8"); R(dir > 0 ? 1 : 5, 7, 2, 1, "#3fe8ff"); } // cascos con luces y camiseta con rayo
      if (p.gorro === "antifaz") { // ladrón de tebeo: camiseta de rayas blancas y negras, antifaz, gorro de lana y saco del botín
        for (let k = 0; k < 4; k++) { const c1 = k % 2 ? "#17151d" : "#f4f1ea"; R(1, 6 + k, 6, 1, c1); if (k < 2) { R(0, 6 + k, 1, 1, c1); R(7, 6 + k, 1, 1, c1); } } R(1, 9, 6, 1, "#17151d"); R(2, 10, 1, 1, "#3a3a4a"); R(5, 10, 1, 1, "#3a3a4a");
        R(1, -1, 6, 3, "#23212e"); R(1, 1, 6, 1, "#3d3a4e"); R(2, -2, 4, 1, "#23212e"); R(2, -1, 2, 1, "#4c485f"); // gorro
        R(0, 3, 8, 1, "#0f0c14"); R(dir > 0 ? 3 : 1, 3, 1, 1, "#ffffff"); R(dir > 0 ? 6 : 4, 3, 1, 1, "#ffffff"); R(dir > 0 ? -1 : 8, 3, 1, 2, "#0f0c14"); // antifaz con su nudo
        const a = dir > 0 ? -3 : 7; R(a, 5, 4, 5, "#b98a4a"); R(a, 5, 1, 5, "#dcb070"); R(a + 3, 6, 1, 4, "#8a6230"); R(a + 1, 4, 2, 1, "#8a6230"); R(a + 1, 3, 2, 1, "#dcb070"); R(a + 1, 7, 2, 1, "#ffd23f"); R(a + 1, 8, 1, 1, "#ffd23f"); }
      if (p.gorro === "boticaria") { R(1, -1, 6, 2, "#3f8f5f"); R(2, -2, 4, 1, "#4fa86f"); R(3, -1, 2, 1, "#ffffff"); R(dir > 0 ? 7 : 0, 8, 1, 3, "#9be8ff"); R(dir > 0 ? 7 : 0, 8, 1, 1, "#ff5f7a"); } // pañuelo verde con cruz blanca y frasco en la mano
      if (p.gorro === "nigromante") { // túnica y capucha negras, cara de calavera con brillo en las cuencas y báculo de hueso
        R(0, 6, 8, 6, "#1e1530"); R(1, 6, 6, 1, "#3a2a5c"); R(3, 7, 2, 5, "#120c1e"); R(1, 9, 6, 1, "#7a52c8"); R(3, 9, 2, 1, "#ffd23f"); R(0, 11, 8, 1, "#4a3578");
        R(0, -1, 8, 7, "#1e1530"); R(1, -2, 6, 1, "#1e1530"); R(2, -3, 4, 1, "#2a1e44"); R(1, -1, 6, 1, "#4a3578"); // capucha en punta
        R(1, 1, 6, 4, "#efe9d8"); R(2, 0, 4, 1, "#efe9d8"); R(2, 5, 4, 1, "#d8d0ba"); R(dir > 0 ? 1 : 6, 1, 1, 4, "#c4bca6"); // calavera
        R(2, 2, 1, 2, "#0c0814"); R(5, 2, 1, 2, "#0c0814"); R(2, 2, 1, 1, "#7affa8"); R(5, 2, 1, 1, "#7affa8"); R(dir > 0 ? 4 : 3, 4, 1, 1, "#0c0814"); R(3, 5, 1, 1, "#5a5040"); R(4, 5, 1, 1, "#efe9d8");
        const bx = dir > 0 ? 8 : -1; R(bx, 1, 1, 11, "#6a5a48"); R(bx - 1, -3, 3, 3, "#efe9d8"); R(bx - 1, -2, 1, 1, "#7affa8"); R(bx + 1, -2, 1, 1, "#7affa8"); R(bx, 0, 1, 1, "#d8d0ba"); }
      if (p.gorro === "futbolista") { // equipación (colores de estado.aspecto[@].equipo: [camiseta, segundo color, "rayas"?]; nunca escudos ni marcas) y balón
        const [e1, e2, tipo] = p.equipo || ["#7a3fd0", "#ffd23f"]; R(1, 6, 6, 3, e1); R(0, 7, 1, 1, e1); R(7, 7, 1, 1, e1); if (tipo === "rayas") { R(2, 6, 1, 3, e2); R(5, 6, 1, 3, e2); } else R(3, 7, 2, 1, e2);
        R(3, 6, 2, 1, e2); R(2, 9, 4, 1, e2); R(2, 10, 1, 1, e1); R(paso ? 4 : 5, 10, 1, 1, e1); // cuello, pantalón y medias
        const bx = dir > 0 ? 8 : -2; R(bx, 9, 2, 3, "#ffffff"); R(bx - (dir > 0 ? 0 : 1), 10, 3, 1, "#ffffff"); R(bx, 10, 1, 1, "#1b1b1b"); R(bx + 1, 11, 1, 1, "#b8bcc8"); }
      if (p.gorro === "flores") { R(0, 0, 8, 1, "#3f9f4f"); R(0, -1, 2, 1, "#ff6fa8"); R(3, -1, 2, 1, "#ffd23f"); R(6, -1, 2, 1, "#ff6fa8"); R(1, -1, 1, 1, "#ffffff"); R(4, -1, 1, 1, "#ffffff"); R(7, -1, 1, 1, "#ffffff"); }
      if (p.gorro === "presidente") { // traje azul noche, camisa, corbata roja y medalla de oro
        const X = (i, w = 1) => (dir > 0 ? i : 8 - i - w), Q = (i, j, w, h, k) => R(X(i, w), j, w, h, k);
        Q(0, 6, 8, 3, "#26315a"); Q(0, 6, 1, 3, "#3f4f86"); Q(7, 6, 1, 3, "#182040"); Q(1, 6, 6, 4, "#26315a"); Q(1, 9, 6, 1, "#182040"); Q(2, 10, 1, 1, "#1c2548"); Q(5, 10, 1, 1, "#1c2548"); Q(2, 11, 1, 1, "#0f0c14"); Q(5, 11, 1, 1, "#0f0c14");
        Q(3, 6, 3, 1, "#ffffff"); Q(3, 7, 1, 1, "#ffffff"); Q(5, 7, 1, 1, "#ffffff"); Q(4, 6, 1, 3, "#d8283c"); Q(4, 6, 1, 1, "#ff5a6a"); Q(2, 7, 1, 1, "#ffd23f"); Q(1, 7, 1, 1, "#d4a020"); Q(1, 8, 2, 1, "#ffe98a"); // camisa, corbata y medalla
        Q(1, 0, 6, 1, pal.h); Q(1, -1, 5, 1, pal.h); Q(4, -1, 2, 1, tonos(pal.h)[0]); } // peinado hacia atrás
      if (p.gorro === "superheroe") { // malla con volumen, capa al viento, antifaz, estrella en el pecho, cinturón, guantes y botas. Tres juegos de colores
        const X = (i, w = 1) => (dir > 0 ? i : 8 - i - w), Q = (i, j, w, h, k) => R(X(i, w), j, w, h, k), T = [["#12a093", "#3fd0c0", "#0b6e68", "#f0642a", "#c2441a"], ["#6a35c8", "#9468ea", "#46208c", "#f0a81e", "#c07a10"], ["#d83c7c", "#f472a8", "#94205a", "#2a7fd8", "#1a559c"]][[...String(p.nombre || "")].reduce((a, c) => a + c.charCodeAt(0), 0) % 3];
        const o = paso ? 1 : 0, L = vuela ? 2 : 0; // la capa ondea; en vuelo, más larga
        Q(-1, 5, 2, 6, T[3]); Q(-2, 7 + o, 1, 4 + L, T[3]); Q(-3, 9 + o, 1, 2 + L, T[4]); Q(-1, 11, 1, L, T[4]); Q(0, 7, 1, 4, T[4]);
        Q(1, 6, 6, 4, T[0]); Q(1, 6, 1, 3, T[1]); Q(6, 6, 1, 4, T[2]); Q(0, 6, 1, 2, T[0]); Q(7, 6, 1, 2, T[2]); Q(0, 8, 1, 1, T[3]); Q(7, 8, 1, 1, T[3]); // malla y guantes
        Q(4, 6, 1, 3, "#fff3b0"); Q(3, 7, 3, 1, "#fff3b0"); Q(1, 9, 6, 1, T[3]); Q(4, 9, 1, 1, "#fff0a0"); // estrella y cinturón
        if (!paso || vuela) { Q(1, 10, 2, 1, T[0]); Q(5, 10, 2, 1, T[2]); Q(1, 11, 2, 1, T[3]); Q(5, 11, 2, 1, T[4]); } // piernas y botas
        Q(1, 0, 6, 1, pal.h); Q(1, -1, 6, 1, pal.h); Q(5, -2, 2, 1, pal.h); // tupé
        Q(1, 1, 6, 4, pal.p); Q(1, 1, 1, 3, pal.h); Q(1, 2, 6, 2, T[2]); Q(3, 3, 1, 1, "#ffffff"); Q(5, 3, 1, 1, "#ffffff"); Q(0, 2, 1, 1, T[2]); // cara y antifaz con nudo
        if (vuela) { Q(7, 0, 2, 7, T[0]); Q(8, 0, 1, 7, T[2]); Q(7, -3, 2, 3, T[3]); Q(7, -3, 1, 1, "#ffffff"); } } // puño por delante
      if (p.skin) { // papeles con traje propio, pedidos en los comentarios (23-12-2026)
        const X = (i, w = 1) => (dir > 0 ? i : 8 - i - w), Q = (i, j, w, h, k) => R(X(i, w), j, w, h, k), o = paso ? 1 : 0, pies = (a, b, c2) => { if (!paso) { Q(1, 11, 2, 1, a); Q(5, 11, 2, 1, b); Q(2, 10, 1, 1, c2); Q(5, 10, 1, 1, c2); } };
        if (p.skin === "espartano") { // casco corintio de bronce con cresta, capa carmesí, torso al aire, faldellín, escudo redondo y lanza
          Q(-1, 5, 3, 6, "#a81c2e"); Q(-2, 7 + o, 1, 4, "#a81c2e"); Q(-1, 5, 1, 6, "#d8384a"); Q(1, 6, 6, 3, pal.p); Q(1, 6, 2, 1, tonos(pal.p)[0]); Q(3, 7, 1, 2, tonos(pal.p)[1]); Q(5, 7, 1, 2, tonos(pal.p)[1]);
          Q(1, 9, 6, 1, "#d8a040"); Q(1, 10, 6, 1, "#7a4a28"); Q(2, 10, 1, 1, "#a86a3a"); Q(4, 10, 1, 1, "#a86a3a"); pies("#c8923a", "#8f6416", pal.p);
          Q(1, 0, 6, 6, "#c8923a"); Q(1, 0, 2, 5, "#f0c870"); Q(6, 1, 1, 5, "#8f6416"); Q(3, 2, 4, 1, "#1a100c"); Q(4, 3, 1, 3, "#1a100c"); Q(4, 2, 1, 1, "#f4e4c4"); Q(6, 2, 1, 1, "#f4e4c4"); Q(1, -1, 6, 1, "#8f6416");
          Q(0, -4, 7, 3, "#c81e34"); Q(-2, -3, 3, 6, "#c81e34"); Q(1, -5, 5, 1, "#f04a5a"); Q(-2, 2, 1, 2, "#8a1424"); Q(0, -4, 5, 1, "#f04a5a");
          Q(9, -6, 1, 18, "#8a5a2b"); Q(9, -8, 1, 3, "#ffffff"); Q(8, -6, 3, 1, "#d8e0ee"); Q(5, 5, 5, 6, "#c8923a"); Q(6, 4, 3, 8, "#c8923a"); Q(5, 5, 2, 3, "#f0c870"); Q(6, 6, 3, 4, "#8a1424"); Q(7, 7, 1, 2, "#ffd23f"); }
        else if (p.skin === "villano") { // el doctor malo del planeta (personaje propio): yelmo de cobre remendado con un ojo de cristal, gola alta, capa morada y guantes con tubos
          Q(-1, 4, 3, 8, "#4a1a6a"); Q(-2, 5, 2, 7, "#5a2280"); Q(-3, 7 - o, 2, 5, "#4a1a6a"); Q(-4, 9 - o, 2, 3, "#3a1258"); Q(-5, 10 - o, 1, 2, "#2e0e46"); Q(-1, 4, 1, 5, "#9a58cc"); Q(-2, 6, 1, 3, "#7a3aa8"); Q(-3, 8 - o, 1, 2, "#7a3aa8"); Q(-1, 9, 1, 3, "#2e0e46"); Q(-3, 11, 2, 1, "#d8a040"); Q(7, 7, 1, 4, "#3a1258"); Q(1, 6, 6, 5, "#3a3444"); Q(1, 6, 1, 5, "#5e566e"); Q(6, 6, 1, 5, "#221e2c"); Q(1, 9, 6, 1, "#d8a040"); Q(3, 9, 2, 1, "#8affc0"); pies("#5e566e", "#221e2c", "#3a3444");
          Q(0, 4, 8, 2, "#5a2280"); Q(0, 3, 1, 2, "#7a3aa8"); Q(7, 3, 1, 2, "#3a1258"); Q(1, -1, 6, 6, "#b87040"); Q(1, -1, 2, 5, "#e8a468"); Q(6, 0, 1, 5, "#7a4420"); Q(1, -1, 6, 1, "#e8a468"); Q(2, 1, 5, 1, "#7a4420"); Q(2, 2, 2, 1, "#16101e"); Q(3, 2, 1, 1, "#ff5a3a"); Q(5, 2, 2, 1, "#8affc0"); Q(6, 2, 1, 1, "#e0fff0"); Q(3, 4, 4, 1, "#16101e"); Q(4, 4, 1, 1, "#b87040"); Q(6, 4, 1, 1, "#b87040"); Q(3, -3, 1, 2, "#5e566e"); Q(3, -4, 1, 1, "#8affc0");
          Q(0, 6, 1, 3, "#5e566e"); Q(7, 6, 2, 3, "#b87040"); Q(7, 6, 2, 1, "#e8a468"); Q(8, 8, 2, 2, "#8affc0"); Q(8, 8, 1, 1, "#ffffff"); }
        else if (p.skin === "santa") { // traje rojo con ribete de piel, barba, gorro con borla y el saco a la espalda
          Q(-4, 3, 5, 8, "#8a5a2b"); Q(-5, 5, 1, 5, "#8a5a2b"); Q(-4, 3, 2, 7, "#b98a4a"); Q(-3, 2, 3, 1, "#5e3a1c"); Q(-3, 0, 2, 2, "#3f9f5f"); Q(-2, 0, 1, 2, "#ffd23f"); Q(-1, 1, 1, 1, "#5fa8ff");
          Q(0, 6, 8, 5, "#c81e34"); Q(0, 6, 2, 4, "#ee4a58"); Q(7, 6, 1, 5, "#8a1424"); Q(3, 6, 2, 5, "#ffffff"); Q(0, 9, 8, 1, "#2a1a14"); Q(3, 9, 2, 1, "#ffd23f"); Q(0, 10, 8, 1, "#ffffff"); Q(8, 7, 1, 2, "#c81e34"); Q(8, 9, 1, 1, "#ffffff"); if (!paso) { Q(1, 11, 2, 1, "#1a1210"); Q(5, 11, 2, 1, "#1a1210"); }
          Q(1, 4, 6, 3, "#ffffff"); Q(2, 7, 4, 1, "#eef0f8"); Q(3, 5, 2, 1, "#d86a70"); Q(0, 0, 8, 1, "#ffffff"); Q(1, -2, 6, 2, "#c81e34"); Q(1, -2, 2, 2, "#ee4a58"); Q(0, -4, 4, 2, "#c81e34"); Q(-1, -3, 1, 3, "#c81e34"); Q(-2, 0, 2, 2, "#ffffff"); }
        else if (p.skin === "aprendiz") { // hábito gris verdoso, capucha remendada, cráneo pequeño de prácticas y una vela: el maestro es el maestro
          Q(0, 6, 8, 5, "#34463e"); Q(0, 6, 2, 5, "#52685c"); Q(7, 6, 1, 5, "#1e2a26"); Q(1, 9, 6, 1, "#8a7a4a"); Q(5, 10, 2, 1, "#6a5a7a"); if (!paso) { Q(1, 11, 2, 1, "#2a2018"); Q(5, 11, 2, 1, "#2a2018"); }
          Q(0, -1, 8, 3, "#34463e"); Q(1, -2, 6, 1, "#52685c"); Q(0, 0, 1, 6, "#52685c"); Q(1, -1, 5, 1, "#52685c"); Q(7, 1, 1, 4, "#1e2a26"); Q(2, 2, 5, 1, "#1e2a26"); Q(3, -1, 2, 1, "#7a5aa0"); Q(3, 3, 1, 1, "#7affa8"); Q(5, 3, 1, 1, "#7affa8");
          Q(8, 5, 2, 2, "#efe9d8"); Q(8, 5, 1, 1, "#7affa8"); Q(8, 7, 1, 4, "#6a5a48"); Q(-2, 7, 1, 3, "#f4f0e4"); Q(-2, 5, 1, 2, "#ffd23f"); Q(-1, 9, 1, 1, "#34463e"); }
        else if (p.skin === "segador") { // «mis armas serían una guadaña y pistolas»
          Q(-1, 5, 2, 6, "#1c1a26"); Q(-2, 7 + o, 1, 4, "#1c1a26"); Q(1, 6, 6, 5, "#2a2736"); Q(1, 6, 1, 5, "#46415a"); Q(1, 9, 6, 1, "#8a5a2b"); Q(5, 9, 2, 2, "#5a6078"); Q(5, 9, 1, 1, "#aab4cc"); pies("#1a1622", "#1a1622", "#2a2736"); Q(0, -1, 8, 2, "#1c1a26"); Q(1, -2, 6, 1, "#46415a"); Q(0, 0, 1, 6, "#46415a"); Q(7, 0, 1, 5, "#14121c"); Q(2, 4, 5, 2, "#5a1f2e"); Q(3, 3, 1, 1, "#ff6a5a"); Q(5, 3, 1, 1, "#ff6a5a");
          Q(9, -6, 1, 18, "#6a4528"); Q(3, -8, 7, 1, "#e8eef8"); Q(1, -7, 5, 1, "#b8c4d8"); Q(0, -6, 3, 1, "#8a96b0"); Q(-1, -5, 2, 1, "#8a96b0"); }
        else if (p.skin === "vaquero") { Q(1, 6, 6, 3, "#8a5a34"); Q(3, 6, 2, 3, "#e8d8b8"); Q(1, 6, 1, 3, "#b88454"); Q(1, 9, 6, 1, "#3a2418"); Q(4, 9, 1, 1, "#ffd23f"); Q(7, 8, 2, 1, "#c8d0e0"); Q(7, 9, 1, 1, "#5a3a22"); Q(2, 5, 4, 1, "#c81e34"); Q(-2, 0, 12, 1, "#7a4a28"); Q(-2, 0, 5, 1, "#a8703e"); Q(1, -3, 6, 3, "#7a4a28"); Q(1, -3, 2, 3, "#a8703e"); Q(1, -1, 6, 1, "#2a1810"); }
        else if (p.skin === "ballesta") { Q(5, 7, 5, 2, "#8a5a2b"); Q(5, 7, 5, 1, "#c08a54"); Q(9, 4, 1, 8, "#5a6078"); Q(8, 3, 1, 2, "#aab4cc"); Q(8, 11, 1, 1, "#aab4cc"); Q(7, 5, 1, 1, "#e8dcc0"); Q(7, 10, 1, 1, "#e8dcc0"); Q(10, 7, 1, 1, "#ffffff"); }
        else if (p.skin === "lancero") { // lanza larguísima con banderín carmesí al viento y escudo alto con el sol del Imperio
          Q(9, -7, 1, 19, "#8a5a2b"); Q(9, -7, 1, 7, "#b07a42"); Q(9, -10, 1, 3, "#ffffff"); Q(8, -8, 3, 1, "#d8e0ee"); Q(8, -7, 3, 1, "#ffd23f"); Q(3 - o, -7, 5 + o, 2, "#c81e34"); Q(3 - o, -7, 5, 1, "#f04a5a"); Q(5, -5 - o, 4, 1, "#8a1424"); Q(6, -6, 1, 1, "#ffd23f");
          Q(-3, 4, 4, 8, "#7a1626"); Q(-3, 4, 1, 8, "#e04a5e"); Q(-2, 5, 2, 6, "#b01f35"); Q(-3, 4, 4, 1, "#ffe98a"); Q(-3, 11, 4, 1, "#d4af37"); Q(-2, 7, 2, 2, "#ffd23f"); Q(-2, 7, 1, 1, "#fff6c8"); }
        else if (p.skin === "heredero") { // flequillo rubio engominado, barbilla alta, gafas de sol, jersey rosa atado al cuello, bermudas con raya, mocasines y una moneda que no para de lanzar
          const P = tonos(pal.p), m = Math.abs(Math.sin(reloj * 3)) * 4 | 0;
          Q(1, 6, 6, 3, "#ffffff"); Q(1, 6, 1, 3, "#dfe6f4"); Q(6, 6, 1, 3, "#c4cde0"); Q(1, 9, 6, 1, "#8a5a2b"); Q(4, 9, 1, 1, "#ffd23f"); Q(1, 10, 6, 1, "#e0cfa0"); Q(1, 10, 1, 1, "#f6ebc8"); Q(5, 10, 1, 1, "#b09a68"); pies("#8a4a24", "#6a3418", pal.p);
          Q(0, 5, 8, 2, "#ff8ab4"); Q(0, 5, 3, 1, "#ffc0d8"); Q(6, 6, 2, 1, "#d85a8a"); Q(3, 7, 1, 2, "#ff8ab4"); Q(5, 7, 1, 2, "#d85a8a"); Q(-1, 6, 1, 3, "#ff8ab4");
          Q(1, 0, 6, 5, pal.p); Q(1, 1, 1, 4, P[0]); Q(7, 2, 1, 1, pal.p); Q(4, 4, 3, 1, P[1]); Q(5, 4, 2, 1, "#a8485a"); Q(3, 2, 2, 1, "#14101e"); Q(5, 2, 2, 1, "#14101e"); Q(2, 2, 1, 1, "#ffd23f"); Q(3, 2, 1, 1, "#7a9ae0");
          Q(0, -2, 7, 2, "#f2c84a"); Q(0, 0, 2, 3, "#d8a428"); Q(1, -3, 7, 1, "#ffe48a"); Q(5, -4, 3, 2, "#ffe48a"); Q(7, -2, 1, 1, "#d8a428"); Q(2, -2, 3, 1, "#fff4c0");
          Q(7, 7, 2, 1, pal.p); Q(8, 5 - m, 2, 2, "#ffd23f"); Q(8, 5 - m, 1, 1, "#fffbe0"); }
        else if (p.skin === "arquero") { Q(8, 0, 1, 2, "#8a5a2b"); Q(9, 1, 1, 3, "#b07a42"); Q(10, 3, 1, 5, "#dca868"); Q(9, 7, 1, 3, "#b07a42"); Q(8, 9, 1, 2, "#8a5a2b"); Q(8, 2, 1, 7, "#f4ecd8"); Q(5, 5, 5, 1, "#e8eef8"); Q(-2, 3, 2, 6, "#6a4528"); Q(-2, 1, 1, 2, "#e04a5a"); Q(-1, 1, 1, 2, "#ffffff"); }
        else if (p.skin === "traidor") { // el comandante alien, sin disfraz: piel verde oscura, cráneo con placas, ojos rojos, coraza orgánica y capa hecha jirones
          Q(-1, 5, 2, 6, "#5a0e1c"); Q(-2, 7 + o, 1, 4, "#5a0e1c"); Q(-3, 9 + o, 1, 2, "#3a0812"); Q(0, -2, 8, 7, "#2f5a3a"); Q(1, -4, 6, 2, "#2f5a3a"); Q(1, -4, 3, 6, "#5a9a5a"); Q(6, -3, 2, 8, "#1c3824"); Q(-1, -3, 1, 4, "#8a9a5a"); Q(8, -3, 1, 4, "#5a6a34"); Q(3, -5, 2, 1, "#c8d88a"); Q(2, 1, 2, 2, "#14060a"); Q(5, 1, 2, 2, "#14060a"); Q(2, 1, 2, 1, "#ff2a3a"); Q(5, 1, 2, 1, "#ff2a3a"); Q(3, 4, 4, 1, "#14060a"); Q(3, 4, 1, 1, "#e8e0c4"); Q(5, 4, 1, 1, "#e8e0c4");
          Q(0, 5, 8, 5, "#3a2a4a"); Q(0, 5, 2, 4, "#6a4e88"); Q(7, 5, 1, 5, "#221830"); Q(3, 6, 2, 2, "#ff2a3a"); Q(3, 6, 1, 1, "#ffb0a0"); Q(-1, 5, 2, 2, "#8a9a5a"); Q(7, 5, 2, 2, "#5a6a34"); Q(1, 9, 6, 1, "#c8d88a"); Q(8, 7, 1, 2, "#2f5a3a"); Q(9, -3, 1, 14, "#2a2036"); Q(8, -5, 3, 2, "#ff2a3a"); Q(9, -6, 1, 1, "#ffb0a0"); Q(1, 10, 2, 1, "#2f5a3a"); Q(5, 10, 2, 1, "#1c3824"); if (!paso) { Q(0, 11, 3, 1, "#c8d88a"); Q(5, 11, 3, 1, "#8a9a5a"); } } }
      if (p.gorro === "cocinero") { R(1, -3, 6, 3, "#ffffff"); R(2, -4, 4, 1, "#ffffff"); }
      if (p.careta === "cerdo") { // careta de cerdo (pedida por el creador para un amigo): cara rosa, orejas, morro con agujeros y ojillos
        const f = dir > 0 ? 1 : -1, m = (i) => (f > 0 ? i : 7 - i);
        R(1, 0, 6, 6, "#f4a3b8"); R(2, -1, 4, 1, "#f4a3b8"); R(1, 5, 6, 1, "#e0889f"); R(1, 0, 1, 6, "#e0889f");
        R(0, -2, 2, 2, "#e0889f"); R(6, -2, 2, 2, "#e0889f"); R(0, -2, 1, 1, "#c96a85"); R(7, -2, 1, 1, "#c96a85"); // orejas
        R(m(2), 2, 1, 1, "#1a1016"); R(m(5), 2, 1, 1, "#1a1016"); R(m(2), 1, 1, 1, "#ffd6e0"); // ojillos y brillo
        R(m(f > 0 ? 3 : 1) , 3, 4, 2, "#ff8fab"); R(m(f > 0 ? 3 : 1), 3, 4, 1, "#ffb3c6"); R(m(f > 0 ? 4 : 3), 4, 1, 1, "#8a2f4a"); R(m(f > 0 ? 6 : 1), 4, 1, 1, "#8a2f4a"); // morro con agujeros
        R(0, 2, 1, 1, "#8a5a2b"); R(7, 2, 1, 1, "#8a5a2b"); // goma de la careta
      }
      if (p.renacido && !p.careta) { const e = RENACIDOS[p.renacido.tipo].ojos; R(dir > 0 ? 3 : 2, 3, 1, 1, e); R(dir > 0 ? 5 : 4, 3, 1, 1, e); R(1, 9, 1, 1, e); R(5, 10, 1, 1, e); R(2, 6, 1, 1, "#120c20"); } // ojos que brillan y costuras
      if (p.baston) { R(dir > 0 ? 8 : -1, 1, 1, 11, "#5a3a20"); R(dir > 0 ? 8 : -1, -1, 2, 2, "#c06bff"); }
      if (p.mochila) R(dir > 0 ? -1 : 8, 6, 1, 4, "#8a5a2b");
      const cv = document.createElement("canvas"); cv.width = SW; cv.height = SH; const g = cv.getContext("2d");
      const lleno = (X, Y) => X >= 0 && Y >= 0 && X < SW && Y < SH && cel[Y][X];
      g.fillStyle = "#120c20";
      for (let Y = 0; Y < SH; Y++) for (let X = 0; X < SW; X++) if (!cel[Y][X] && (lleno(X - 1, Y) || lleno(X + 1, Y) || lleno(X, Y - 1) || lleno(X, Y + 1))) g.fillRect(X, Y, 1, 1);
      for (let Y = 0; Y < SH; Y++) for (let X = 0; X < SW; X++) {
        const c = cel[Y][X]; if (!c) continue;
        let col = hex(c);
        if (!lleno(X + 1, Y)) col = mezclaA(col, OSCURO, 0.3); else if (!lleno(X - 1, Y)) col = mezclaA(col, [255, 255, 255], 0.18);
        if (!lleno(X, Y - 1)) col = mezclaA(col, [255, 255, 255], 0.12);
        g.fillStyle = css(col); g.fillRect(X, Y, 1, 1);
      }
      return (p._spr[key] = cv);
    }
    function sprite(ctx, p, sx, sy, z) {
      if (p.raza) { const S = spriteMonstruo(p.raza, p.estado === "anda" ? Math.floor(p.fase * 6) % 2 : Math.sin(reloj * 1.4 + p.x) > 0.3 ? 1 : 0, +p.id.slice(5) % 3), fl = p.raza === "mente" ? (6 + Math.sin(reloj * 1.3 + 3) * 2) * z : 0; ctx.save(); ctx.translate(Math.round(sx), Math.round(sy - fl)); if ((p.dir || 1) < 0) ctx.scale(-1, 1); ctx.drawImage(S.cv, Math.round(-S.ax * z), Math.round(-S.ay * z), Math.round(S.cv.width * z), Math.round(S.cv.height * z)); ctx.restore(); return; }
      if (p.tarea === "duerme" && p.estado === "tarea") { // dormido: tumbado en su saco, respira y le salen zetas
        if (p.cama && Math.hypot(distX(p.x, p.casa[0], PW), p.y - p.casa[1]) < 8) { sx += haciaX(p.cama[0], p.x, PW) * z; sy += (p.cama[1] - p.y) * z; } // en el suelo de su casa
        if (p.dentro && p.cama) { // en su cabaña: solo se ven las zetas saliendo por la puerta
          if (z >= 1.2) { ctx.font = `bold ${Math.round(Math.max(9, 3.2 * z))}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; for (let k = 0; k < 3; k++) { const f = (reloj * 0.35 + k / 3 + (p.x % 7) / 7) % 1; ctx.globalAlpha = Math.min(1, (1 - f) * 1.6) * 0.9; ctx.fillStyle = "#cfd8ff"; ctx.strokeStyle = "rgba(10,6,24,.8)"; ctx.lineWidth = 2; const zx = sx + (2 + f * 5) * z, zy = sy - (12 + f * 12) * z; ctx.strokeText("z", zx, zy); ctx.fillText("z", zx, zy); } ctx.globalAlpha = 1; }
          return; }
        const d = p.dir || 1, R2 = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(sx + a * z), Math.round(sy + b * z), Math.round(w * z), Math.round(h * z)); };
        const resp = Math.sin(reloj * 1.6 + p.x) > 0 ? 0.5 : 0, saco = (p.pal && p.pal.c) || "#2f4f7f", k = p.escala || 1;
        R2(-12, -1, 19, 2, "rgba(10,6,24,.3)"); // sombra
        const al = d > 0 ? -13 : 9; R2(al, -5, 5, 4, "#120c20"); R2(al + 0.5, -4.5, 4, 3, "#e8e0d8"); R2(al + 0.5, -4.5, 4, 1, "#ffffff"); // almohada
        // él mismo, con su cara, su pelo y su gorro, tumbado de lado y con los ojos cerrados
        const img = dormido(p, d); ctx.save(); ctx.translate(Math.round(sx + (d > 0 ? -11 : 11) * z), Math.round(sy - 3.5 * z)); ctx.rotate(d > 0 ? -Math.PI / 2 : Math.PI / 2);
        ctx.drawImage(img, Math.round(-SW / 2 * z * k), Math.round(-PAD_Y * z * k), Math.round(SW * z * k), Math.round(SH * z * k)); ctx.restore();
        const b0 = d > 0 ? -5 : -4; // el saco tapa del cuello a los pies
        R2(b0 - 0.5, -6.5 - resp, 10, 6.5 + resp, "#120c20"); R2(b0, -6 - resp, 9, 5.5 + resp, saco); R2(b0, -6 - resp, 9, 1, "rgba(255,255,255,.25)"); R2(b0, -1.5, 9, 1, "rgba(0,0,0,.25)");
        R2(d > 0 ? b0 : b0 + 7, -6 - resp, 2, 5.5 + resp, "rgba(255,255,255,.18)"); // el embozo
        for (let kk = 2; kk < 9; kk += 3) R2(b0 + kk, -5.5 - resp, 1, 4.5 + resp, "rgba(0,0,0,.15)"); // costuras
        const cab = d > 0 ? -9 : 5;
        if (z >= 1.2) { ctx.font = `bold ${Math.round(Math.max(9, 3.2 * z))}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
          for (let kk = 0; kk < 3; kk++) { const f = (reloj * 0.35 + kk / 3 + (p.x % 7) / 7) % 1; ctx.globalAlpha = Math.min(1, (1 - f) * 1.6) * 0.9; ctx.fillStyle = "#cfd8ff"; ctx.strokeStyle = "rgba(10,6,24,.8)"; ctx.lineWidth = 2;
            const zx = sx + (cab + 2 + f * 5 * d) * z, zy = sy - (9 + f * 12) * z; ctx.strokeText("z", zx, zy); ctx.fillText("z", zx, zy); } ctx.globalAlpha = 1; }
        return;
      }
      if (p.tarea === "ha caído") return p.caido?.fase === "ritual" ? lapida(ctx, p, sx, sy, z) : p.caido ? yace(ctx, p, sx, sy, z) : undefined;
      if (p.gorro === "nigromante" && z >= 1) aura(ctx, p, sx, sy, z);
      if (p.renacido && z >= 1.5) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.22 + 0.08 * Math.sin(reloj * 2 + p.x); const q = 9 * z; ctx.drawImage(halo(RENACIDOS[p.renacido.tipo].ojos), sx - q, sy - 6 * z - q, q * 2, q * 2); ctx.restore(); }
      if (p.tarea === "está herido" && p.estado === "tarea") { // tumbado en la manta, con su venda
        ctx.save(); ctx.translate(Math.round(sx), Math.round(sy - 2 * z)); ctx.rotate(-Math.PI / 2 * (p.dir || 1));
        ctx.drawImage(postura(p, 0, 1), Math.round(-(4 + PAD_X) * z), Math.round(-(12 + PAD_Y) * z), Math.round(SW * z), Math.round(SH * z)); ctx.restore();
        ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(sx + (p.dir || 1) * 7 * z - 1.5 * z), Math.round(sy - 4 * z), Math.round(3 * z), Math.round(2 * z)); return;
      }
      if (p.id === "emperador" && !p.diseno) { const n = equipoEmp(estado), S = spriteEmperador(NIVEL_PUEBLO, n, Math.floor(reloj * (p.estado === "anda" ? 5 : 1.6)) % 2), q = z * TAM_EMP[NIVEL_PUEBLO] * ({ gigante: 2.2, mini: 0.42 }[vela("emperador")] || 1), vuela = (n > 4 ? (2.2 + Math.sin(reloj * 1.7) * 0.8) * z : Math.abs(p.estado === "anda" ? Math.sin(p.fase * 6) * 0.7 * z : 0)) + elevado() * z;
        const u = p.brilla != null ? 1 - (reloj - p.brilla) / 5 : 0, aura = n * 0.03 + Math.max(0, u) * 0.8; if (aura > 0) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(1, aura + 0.04 * Math.sin(reloj * 2)); const w = (20 + Math.max(0, u) * 26) * z; ctx.drawImage(halo("#ff6a4a"), sx - w, sy - 12 * z - w, w * 2, w * 2); if (u > 0) for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, d = (1 - u) * 34 * z; ctx.fillStyle = k % 2 ? "#ffffff" : "#ffe066"; ctx.fillRect(sx + Math.cos(a) * d, sy - 12 * z + Math.sin(a) * d, z * 1.4 * u + 1, z * 1.4 * u + 1); } ctx.restore(); }
        ctx.fillStyle = "rgba(10,6,24,.32)"; ctx.fillRect(Math.round(sx - 36 * q), Math.round(sy - z * 0.4), Math.round(72 * q), Math.ceil(1.8 * z)); // sombra a su medida
        ctx.save(); ctx.translate(Math.round(sx), Math.round(sy - vuela)); if ((p.dir || 1) < 0) ctx.scale(-1, 1); ctx.drawImage(S.cv, Math.round(-S.ax * q), Math.round(-(S.ay - 1) * q), Math.round(S.cv.width * q), Math.round(S.cv.height * q)); ctx.restore(); return; }
      const paso = !p.sprite && p.estado === "anda" && Math.floor(p.fase * 6) % 2;
      const bote = p.estado === "anda" ? (Math.floor(p.fase * 6) % 2) * z : p.id === "emperador" ? Math.round(Math.sin(p.fase * 2) * 0.5) * z : 0;
      const VG = vela("gigante"), k = (p.escala || 1) * (VG && VG !== "perros" && (VG === "duende" ? p.duende : p.oficio === "heredero") ? 3.6 : 1);
      let mueve = 0, sentado = 0, herr = null; const tt = p.estado === "tarea" ? p.tarea || "" : "";
      if (tt && (!p.especial || p.cantero)) {
        if (/martill|clava|forja|pica|corta|tala|sierra|aprieta|coloca|levanta|monta|construye|repara|arregla|mide|lija|amasa|vierte|apila|mete/.test(tt)) { const g2 = (reloj * 2.6 + p.x * 0.1) % 1; mueve = g2 < 0.25 ? -1 : 0; herr = g2 < 0.25 ? "arriba" : "abajo"; }
        else if (/charla|cuenta|habla|saluda|brinda|canta/.test(tt)) mueve = Math.sin(reloj * 3 + p.x) > 0.4 ? -0.5 : 0;
        else if (/come|comparte|pide más|mira la hoguera|descansa|toma un té|escucha/.test(tt)) sentado = 2;
      }
      const boteT = (mueve + sentado) * z;
      if (p.carga && p.carga !== "pan" && p.carga !== "piedra") { const d2 = p.dir || 1, lx = sx - 6 * z, ly = sy - 11 * z - bote; ctx.fillStyle = "#120c20"; ctx.fillRect(Math.round(lx - z * 0.5), Math.round(ly - z * 0.5), Math.round(13 * z), Math.round(4 * z));
        ctx.fillStyle = "#6a4528"; ctx.fillRect(Math.round(lx), Math.round(ly), Math.round(12 * z), Math.round(3 * z)); ctx.fillStyle = "#8a5a34"; ctx.fillRect(Math.round(lx), Math.round(ly), Math.round(12 * z), Math.round(z));
        ctx.fillStyle = "#d9b47a"; ctx.fillRect(Math.round(d2 > 0 ? lx + 11 * z : lx), Math.round(ly), Math.round(z), Math.round(3 * z)); }
      if (herr) { const hx = sx + (p.dir || 1) * 5 * z, hy = sy - (herr === "arriba" ? 12 : 7) * z; ctx.fillStyle = "#120c20"; ctx.fillRect(Math.round(hx - z), Math.round(hy - z), Math.round(2 * z), Math.round(5 * z));
        ctx.fillStyle = "#8a5a2b"; ctx.fillRect(Math.round(hx - 0.5 * z), Math.round(hy), Math.round(z), Math.round(4 * z)); ctx.fillStyle = "#9aa4b8"; ctx.fillRect(Math.round(hx - 1.5 * z), Math.round(hy - 0.5 * z), Math.round(3 * z), Math.round(1.5 * z)); }
      if (p.vela && /despide/.test(p.tarea)) { const vx = sx + (p.dir || 1) * 5 * z, vy = sy - 7 * z; ctx.fillStyle = "#f4f0e4"; ctx.fillRect(Math.round(vx), Math.round(vy), Math.ceil(1.2 * z), Math.ceil(3 * z)); ctx.fillStyle = "#ffd23f"; ctx.fillRect(Math.round(vx), Math.round(vy - (1.6 + 0.4 * Math.sin(reloj * 11 + p.x)) * z), Math.ceil(1.2 * z), Math.ceil(1.6 * z)); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5; const q = 5 * z; ctx.drawImage(halo("#ffb23f"), vx - q, vy - q, q * 2, q * 2); ctx.restore(); } // vela del entierro
      if (sentado) { ctx.fillStyle = "#6a4520"; ctx.fillRect(Math.round(sx - 4 * z), Math.round(sy - 3 * z), Math.round(8 * z), Math.round(2 * z)); ctx.fillStyle = "#8a5a2b"; ctx.fillRect(Math.round(sx - 4 * z), Math.round(sy - 3 * z), Math.round(8 * z), Math.round(0.6 * z)); } // un tronco para sentarse
      if (p.gorro === "superheroe" || p.vuelaS) { // de un sitio a otro va volando: despega, se tumba hacia delante y aterriza
        const va = p.estado === "anda" && !p.carga, dt = Math.min(0.1, Math.max(0, reloj - (p.vueloT ?? reloj))); p.vueloT = reloj; p.vuelo = Math.max(0, Math.min(1, (p.vuelo || 0) + (va ? dt * 2 : -dt * 3)));
        if (p.vuelo > 0.02) { const v = p.vuelo, u = v * v * (3 - 2 * v), d = p.dir || 1, alto = (6 + Math.sin(reloj * 3 + p.x * 0.02) * 1.1) * u;
          ctx.save(); ctx.globalAlpha = 0.55 * u; ctx.fillStyle = "#dff6ff"; for (let q = 0; q < 3; q++) { const f = (reloj * 1.8 + q / 3) % 1; ctx.fillRect(Math.round(sx - d * (9 + f * 9) * z - 2 * z), Math.round(sy - (alto + 3 + q * 2.6) * z), Math.round(4 * z * (1 - f)), Math.max(1, Math.round(0.6 * z))); } ctx.restore(); // estela
          ctx.save(); ctx.translate(Math.round(sx), Math.round(sy - (6 + alto) * z)); ctx.rotate(d * 1.15 * u); ctx.drawImage(postura(p, Math.floor(reloj * 7) % 2, p.dir, true), Math.round(-(4 + PAD_X) * z * k), Math.round(-(6 + PAD_Y) * z * k), Math.round(SW * z * k), Math.round(SH * z * k)); ctx.restore(); return; } }
      ctx.drawImage(postura(p, paso, p.dir), Math.round(sx - (4 + PAD_X) * z * k), Math.round(sy - (12 + PAD_Y) * z * k - bote + boteT), Math.round(SW * z * k), Math.round(SH * z * k));
      if (p.lleva && reloj < p.lleva.hasta && !p.carga) cosita(ctx, p.lleva.i, sx + ((p.dir || 1) * 4 - 2) * z, sy - (9 + (reloj > p.lleva.hasta - 42 ? 0 : 6)) * z - bote, z * 0.8);
      if (p.paga != null && p.pagaA) { const u2 = p.paga, mx = haciaX(p.pagaA[0], p.x, PW) * z * u2, my = (p.pagaA[1] - p.y) * z * u2 - Math.sin(u2 * 3.14) * 9 * z; ctx.fillStyle = "#6a4a00"; ctx.fillRect(sx + mx - 1.4 * z, sy - 8 * z + my - 1.4 * z, 2.8 * z, 2.8 * z); ctx.fillStyle = "#ffd23f"; ctx.fillRect(sx + mx - z, sy - 8 * z + my - z, 2 * z, 2 * z); ctx.fillStyle = "#fff6c0"; ctx.fillRect(sx + mx - z, sy - 8 * z + my - z, z, z); }
      if (p.carga === "piedra") bloque(ctx, sx + (p.dir || 1) * 3 * z, sy - 5.5 * z - bote, z, (p.x | 0) % 3);
      if (p.trofeo) { const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(sx + a * z), Math.round(sy - bote + b * z), Math.ceil(w * z), Math.ceil(h * z)); }; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.7; const q = 12 * z; ctx.drawImage(halo("#7af0ff"), sx - q, sy - 19 * z - q, q * 2, q * 2); ctx.restore(); R(-5, -21, 10, 7, "#160f22"); R(-4.4, -20.4, 8.8, 5.8, "#8a5a2b"); R(-4.4, -20.4, 8.8, 2, "#c08a54"); R(-4.4, -18, 8.8, 0.8, "#ffd23f"); R(-0.8, -18.6, 1.8, 2.2, "#fff0a0"); } // el cofre, en alto
      if (p.carga === "pan") cestaPan(ctx, sx + (p.dir || 1) * 5 * z, sy - 2 * z - bote, z, true);
    }
    function aura(ctx, p, x, y, z) { // el nigromante: círculo de runas en el suelo, resplandor violeta y verde, y almas que suben
      const f = p.ritual && p.estado === "tarea" ? 1.7 : 1, la = 0.5 + 0.5 * Math.sin(reloj * 2.2); ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.42 + 0.14 * la; let q = 15 * z * f; ctx.drawImage(halo("#8a4aff"), x - q, y - 6 * z - q, q * 2, q * 2); ctx.globalAlpha = 0.3 + 0.12 * (1 - la); q = 9 * z * f; ctx.drawImage(halo("#4aff8a"), x - q, y - 7 * z - q, q * 2, q * 2);
      for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283 + reloj * 0.5, rr = 10 * f; ctx.globalAlpha = 0.45 + 0.45 * Math.sin(reloj * 3 + k * 1.7); ctx.fillStyle = k % 3 ? "#b48aff" : "#7affa8"; ctx.fillRect(Math.round(x + Math.cos(a) * rr * z - z * 0.5), Math.round(y + Math.sin(a) * rr * 0.42 * z), Math.ceil(z * (k % 2 ? 1.6 : 0.8)), Math.ceil(z * 0.8)); }
      for (let k = 0; k < 6; k++) { const u = (reloj * 0.32 + k / 6) % 1; ctx.globalAlpha = Math.sin(u * 3.14) * 0.85; ctx.fillStyle = k % 2 ? "#7affa8" : "#c8a8ff"; const w = (k % 3 ? 1 : 1.6) * z; ctx.fillRect(Math.round(x + Math.sin(k * 2.3 + u * 4) * 8 * f * z), Math.round(y - (2 + u * 19) * z), w, w * 1.5); } ctx.restore();
    }
    function alma(R, ctx, y0, u, k0) { const fy = y0 - Math.sin(reloj * 1.8 + k0) * 1.6; ctx.save(); ctx.globalAlpha = 0.72 - 0.35 * u; R(-2.5, fy - 3, 5, 5.5, "#dff4ff"); R(-1.7, fy - 4, 3.4, 1.2, "#ffffff"); for (let k = 0; k < 3; k++) R(-2.5 + k * 2, fy + 2.4, 1.1, 1.6 + Math.sin(reloj * 5 + k) * 0.6, "#bfe4ff"); R(-1.4, fy - 1.8, 1, 1.3, "#2a3a5a"); R(0.7, fy - 1.8, 1, 1.3, "#2a3a5a"); ctx.restore(); }
    function yace(ctx, p, x, y, z) { // en el suelo tras el golpe; en el cortejo, en camilla bajo una tela con la banda del imperio
      const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); }, cam = p.caido.fase === "cortejo", d = p.dir || 1, h = cam ? -7 - (Math.floor(reloj * 3) % 2) * 0.6 : 0;
      R(-8, 0, 17, 2, "rgba(10,6,24,.35)"); if (cam) { R(-12, h + 0.4, 24, 1.8, "#120c20"); R(-12, h + 0.7, 24, 1, "#a8743a"); R(-9, h - 0.8, 18, 1.8, "#d8c8a0"); }
      ctx.save(); ctx.translate(Math.round(x), Math.round(y + (h - 2) * z)); ctx.rotate(-Math.PI / 2 * d); ctx.drawImage(postura(p, 0, 1), Math.round(-(4 + PAD_X) * z), Math.round(-(6 + PAD_Y) * z), Math.round(SW * z), Math.round(SH * z)); ctx.restore();
      if (cam) { const b = d > 0 ? -7 : -2; R(b - 0.4, h - 6.4, 9.8, 6.6, "#120c20"); R(b, h - 6, 9, 5.8, "#f0ece0"); R(b, h - 6, 9, 1.2, "#ffffff"); R(b, h - 1.4, 9, 1.2, "#b8b0a4"); R(b + 3.4, h - 6, 2, 5.8, "#c42a3f"); R(b + 3.4, h - 4, 2, 1.4, "#ffd23f"); }
      alma(R, ctx, h - 15, 0, p.casa?.[0] || 0);
    }
    function cementerio(ctx, pant, W, H, z, delante) { // tierra oscura, verja de hierro con su arco, árbol seco, faroles verdes y una lápida por cada uno que ya volvió
      if (!hayCementerio()) return; const [x, y] = pant(CEM.x, CEM.y); if (fueraP(x, y, W, H, 160 * z)) return; const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); }, t = reloj, sy = CEM.abajo ? 1 : -1;
      const verja = (y0, hueco) => { for (let a = -52; a <= 52; a += 4) { if (hueco && Math.abs(a) < 10) continue; const poste = (a + 52) % 24 === 0; R(a - 0.4, y0 - (poste ? 12 : 9), poste ? 2.8 : 1.6, poste ? 12.6 : 9.4, "#0e0a18"); R(a, y0 - (poste ? 11.4 : 8.6), poste ? 1.4 : 0.7, poste ? 11.4 : 8.6, poste ? "#7a7690" : "#5e5a74"); if (poste) R(a - 0.4, y0 - 13.4, 2.2, 1.8, "#a8a4bc"); } for (const b of [7, 2.4]) { if (hueco) { R(-52, y0 - b, 43, 1, "#4a465e"); R(10, y0 - b, 43, 1, "#4a465e"); } else R(-52, y0 - b, 105, 1, "#4a465e"); } };
      const arco = (ya) => { for (const a of [-13, 11]) { R(a - 0.6, ya - 17, 4.2, 18, "#0e0a18"); R(a, ya - 16.4, 3, 17, "#6e6a84"); R(a, ya - 16.4, 1, 17, "#9a96b0"); R(a + 0.4, ya - 14, 2, 3, "#8affb8"); } R(-14, ya - 21, 29, 5, "#0e0a18"); R(-13.4, ya - 20.4, 27.8, 3.8, "#6e6a84"); R(-13.4, ya - 20.4, 27.8, 1, "#a8a4bc"); R(-2.4, ya - 26, 5.6, 6, "#0e0a18"); R(-1.8, ya - 25.4, 4.4, 4.6, "#efe9d8"); R(-1, ya - 24, 1.1, 1.4, "#0e0a18"); R(1, ya - 24, 1.1, 1.4, "#0e0a18"); };
      if (!delante) {
      R(-54, -32, 108, 66, "#2a2434"); R(-52, -34, 104, 70, "#2a2434"); R(-51, -32, 102, 65, "#3a3246"); for (let k = 0; k < 170; k++) { const a = hash3(k, 1, 301, 7), b = hash3(k, 2, 301, 7); R(-50 + a * 99, -31 + b * 62, 1 + (k % 3), 1, ["#463c54", "#2e2738", "#54486a", "#4a5a48"][k & 3]); }
      for (let k = 0; k < 9; k++) { const a = -44 + hash3(k, 4, 301, 7) * 84, b = -26 + hash3(k, 5, 301, 7) * 52, w = 10 + (k % 3) * 4; R(a, b + 1.6, w, 1.6, "#241e2e"); R(a, b - 0.6, w, 2.4, "#4a4058"); R(a + 1, b - 1.4, w - 3, 1, "#5e5270"); } for (let k = 0; k < 34; k++) { const a = -49 + hash3(k, 6, 301, 7) * 96, b = -28 + hash3(k, 7, 301, 7) * 58; R(a, b - 2, 0.8, 2.4, "#5a7a58"); R(a + 1.2, b - 1.4, 0.8, 1.8, "#42603f"); } // montículos y hierbajos
      for (let k = 0; k < 14; k++) R(-4 + hash3(k, 3, 301, 7) * 7, sy > 0 ? 8 + k * 3.2 : -8 - k * 3.2, 3.4, 1.8, k % 2 ? "#6a6478" : "#5a5468"); // senda de losas
      for (const a of [-52, 52]) for (let b = -30; b < 34; b += 5) { R(a - 0.4, b - 9, 1.8, 9.4, "#0e0a18"); R(a, b - 8.6, 0.8, 8.6, "#5e5a74"); }
      verja(-32, sy < 0);
      R(-45, -29, 3.4, 13, "#120c20"); R(-44.4, -28, 2.2, 12, "#5a4a52"); R(-44.4, -28, 0.8, 12, "#7a6a70"); for (const [a, b, w, h] of [[-50, -33, 6, 1.4], [-50.6, -38, 1.4, 6], [-42, -31, 8, 1.4], [-35, -36, 1.4, 6], [-44, -40, 1.6, 12], [-47, -43, 1.2, 6], [-41, -43, 1.2, 5]]) R(a, b, w, h, "#4a3c46"); // árbol seco
      const viejos = (estado.habitantes || []).filter((h) => h && h.renacido).slice(-7); viejos.forEach((h, k) => { const a = -24 + k * 10.5, b = -17; R(a - 3.6, b - 8.4, 8, 9, "#120c20"); R(a - 3, b - 7.8, 6.8, 8, "#767890"); R(a - 3, b - 7.8, 1, 8, "#a0a2b6"); R(a - 0.2, b - 6.6, 1.2, 4.4, RENACIDOS[h.renacido.tipo].ojos); R(a - 1.6, b - 5.4, 4, 1.1, RENACIDOS[h.renacido.tipo].ojos); R(a - 4, b, 9, 1.6, "#4a5a48"); });
      ctx.save(); ctx.globalCompositeOperation = "lighter"; for (const a of [-13, 14]) { const q = (10 + Math.sin(t * 7 + a)) * z; ctx.globalAlpha = 0.6; ctx.drawImage(halo("#5aff9a"), x + a * z - q, y + (sy * 33 - 13) * z - q, q * 2, q * 2); } ctx.globalAlpha = 0.1; for (let k = 0; k < 5; k++) { const a = ((t * 3 + k * 41) % 120) - 60, q = 24 * z; ctx.drawImage(halo("#a8b8ff"), x + a * z - q, y + (-20 + k * 11) * z - q * 0.4, q * 2, q * 0.8); } ctx.restore(); // farolillos y niebla
        if (sy < 0) arco(-32); return; }
      verja(33, sy > 0); if (sy > 0) arco(33); // delante de la gente
      if (z >= 1.2) cartel(ctx, x, y - 44 * z, "🪦 Cementerio", z, null); const C = caidos(); if (C?.fase === "ritual" && z >= 1.2) cartel(ctx, x, y - 21 * z, `🔮 Ritual · ${Math.floor(C.u * 100)} %`, z, C.u, "#7affa8");
    }
    function lapida(ctx, p, x, y, z) { // tierra removida, losa con cruz y flores, y el alma flotando; al revivir, columna de luz y grietas
      const u = 0.15 + 0.85 * (p.caido?.u || 0) ** 2, R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); }, te = u > 0.8 ? Math.sin(reloj * 40) * 0.5 : 0;
      R(-8, -1, 17, 4, "#2a1a14"); R(-7, -1.6, 15, 3.6, "#6a4630"); R(-6, -1.6, 8, 1, "#8a6040"); for (let k = 0; k < 5; k++) R(-6 + k * 3, 0.4 + (k % 2), 1.4, 0.8, "#4a2e20");
      R(-5.6 + te, -12.6, 11, 12, "#120c20"); R(-4.6 + te, -13.6, 9, 2, "#120c20"); R(-5 + te, -12, 10, 11, "#8a8c9e"); R(-4 + te, -13, 8, 1.4, "#8a8c9e"); R(-5 + te, -12, 1.4, 11, "#b8bacb"); R(-4 + te, -13, 8, 0.8, "#d0d2e0"); R(3.4 + te, -12, 1.6, 11, "#5e6072");
      R(-0.8 + te, -11, 1.8, 6, "#3e4052"); R(-2.8 + te, -9.4, 5.8, 1.6, "#3e4052"); for (const [a, b, w] of [[-3.4, -3.6, 6.6], [-2.6, -2.2, 5]]) R(a + te, b, w, 0.7, "#5a5c6e"); R(-4.4 + te, -3, 1.6, 2, "#5a8a4a"); // letras y musgo
      R(5, -2.4, 0.7, 2.6, "#3f9f4f"); R(4.4, -3.8, 2, 1.6, "#ff6fa8"); R(7, -1.8, 0.7, 2, "#3f9f4f"); R(6.4, -3, 2, 1.5, "#ffd23f"); // flores
      alma(R, ctx, -18, u, p.x);
      if (u > 0) { ctx.save(); ctx.globalCompositeOperation = "lighter"; const w = (4 + 9 * u) * z, al = (0.2 + 0.5 * u) * (0.85 + 0.15 * Math.sin(reloj * 14)), g2 = ctx.createLinearGradient(0, y - 60 * z, 0, y); g2.addColorStop(0, "rgba(122,255,168,0)"); g2.addColorStop(1, `rgba(122,255,168,${al})`); ctx.fillStyle = g2; ctx.fillRect(x - w, y - 60 * z, w * 2, 60 * z); ctx.globalAlpha = al; const q = (12 + 14 * u) * z; ctx.drawImage(halo("#7affa8"), x - q, y - q * 0.8, q * 2, q * 1.6);
        for (let k = 0; k < 12; k++) { const v = (reloj * 0.6 + k / 12) % 1, a = k * 2.1 + reloj; ctx.globalAlpha = (1 - v) * (0.4 + 0.6 * u); ctx.fillStyle = k % 3 ? "#7affa8" : "#c8a8ff"; ctx.fillRect(x + Math.cos(a) * (13 - v * 8) * z, y - v * 32 * z + Math.sin(a) * 4 * z, 1.4 * z, 1.8 * z); } ctx.restore(); }
    }
    function cestaPan(ctx, x, y, z, llena) { // cesta de mimbre con hogazas; o una sola hogaza en su paño
      const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); };
      if (llena) { R(-4, -5, 8, 6, "#120c20"); R(-3.5, -7, 2.5, 4, "#120c20"); R(0, -7.5, 3, 4, "#120c20"); R(-3, -6.5, 1.5, 4, "#e0a050"); R(-3, -6.5, 0.7, 4, "#ffd08a"); R(0.5, -7, 2, 4, "#d08a3a"); R(0.5, -7, 0.8, 4, "#f4bc70"); R(-3.5, -3.5, 7, 4, "#b07a3a"); R(-3.5, -3.5, 7, 0.8, "#e0b070"); for (let k = 0; k < 3; k++) R(-2.5 + k * 2.2, -2.4, 1, 2.4, "#7a4f22"); return; }
      R(-4, 0, 9, 1.4, "rgba(10,6,24,.35)"); R(-3.5, -0.8, 7, 1.6, "#f4f0e4"); R(-3.5, 0.2, 7, 0.6, "#b8b0c8"); R(-3, -3.6, 6, 3.2, "#120c20"); R(-2.5, -3.2, 5, 2.6, "#c8803a"); R(-2.5, -3.2, 5, 0.9, "#f0b468"); R(-1.3, -2.6, 0.6, 1.4, "#7a4418"); R(0.6, -2.6, 0.6, 1.4, "#7a4418");
    }

    // Efectos de los eventos semanales, encima del mundo (en pantalla). k: entra y sale suave.
    function efectos(ctx, E, t, W, H, pant, z) {
      const k = Math.min(1, (t - E.a) / 0.8, (E.b - t) / 0.8), u = t - (E.a > -1e8 ? E.a : 0), hh = (i, s) => hash3(i, s, 3, 17);
      ctx.save(); ctx.globalAlpha = Math.max(0, k);
      if (E.tipo === "meteoritos") {
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 16; i++) {
          const f = (u * (0.45 + hh(i, 1) * 0.35) + hh(i, 2)) % 1, x = (hh(i, 3) * 1.4 - 0.1) * W + (0.5 - f) * W * 0.5, y = -60 + f * H * 0.85, L = 60 + hh(i, 4) * 90;
          const gr = ctx.createLinearGradient(x, y, x + L, y - L * 0.6); gr.addColorStop(0, "rgba(255,240,200,.95)"); gr.addColorStop(1, "rgba(255,120,40,0)");
          ctx.strokeStyle = gr; ctx.lineWidth = 3 + hh(i, 5) * 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + L, y - L * 0.6); ctx.stroke();
          ctx.fillStyle = "#fff6d0"; ctx.fillRect(x - 3, y - 3, 6, 6);
        }
      } else if (E.tipo === "fuegos") {
        ctx.globalCompositeOperation = "lighter"; const cols = ["#ff4a5a", "#ffd23f", "#7af0ff", "#c06bff", "#5fe87a", "#ffffff"];
        const esc = Math.max(0.6, W / 900);
        for (let n = Math.floor(u / 0.3) - 6; n <= Math.floor(u / 0.3); n++) {
          if (n < 0) continue; const e = u - n * 0.3; if (e > 1.8) continue;
          const cx = (0.12 + hh(n, 1) * 0.76) * W, cy = (0.1 + hh(n, 2) * 0.38) * H, R = Math.sqrt(e) * (110 + hh(n, 3) * 90) * esc, c = cols[n % cols.length];
          ctx.globalAlpha = Math.max(0, k * (1 - e / 1.8)); ctx.fillStyle = c;
          for (let q = 0; q < 32; q++) { const a = (q / 32) * 6.283, s = 7 * esc, caida = e * e * 26 * esc;
            for (let tr = 0; tr < 3; tr++) { const rr = R * (1 - tr * 0.12); ctx.globalAlpha = Math.max(0, k * (1 - e / 1.8) * (1 - tr * 0.3)); ctx.fillRect(cx + Math.cos(a) * rr - s / 2, cy + Math.sin(a) * rr + caida - s / 2, s, s); } }
          if (e < 0.3) { ctx.globalAlpha = k; ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - 10 * esc, cy - 10 * esc, 20 * esc, 20 * esc); }
        }
      } else if (E.tipo === "eclipse") {
        ctx.fillStyle = "rgba(6,4,22,.72)"; ctx.fillRect(0, 0, W, H);
        const cx = W * 0.72, cy = H * 0.16, R = Math.min(W, H) * 0.09;
        ctx.globalCompositeOperation = "lighter"; const gr = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 2.2); gr.addColorStop(0, "rgba(255,230,160,.9)"); gr.addColorStop(1, "rgba(255,180,80,0)");
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, R * 2.2, 0, 6.283); ctx.fill(); ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "#05030a"; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
      } else if (E.tipo === "arena") {
        ctx.fillStyle = "rgba(170,110,50,.5)"; ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 420; i++) { const x = ((hh(i, 1) * W + u * (500 + hh(i, 2) * 700)) % (W + 120)) - 60, y = hh(i, 3) * H + Math.sin(u * 3 + i) * 10, l = 18 + hh(i, 4) * 50;
          ctx.fillStyle = i % 3 ? "rgba(255,220,160,.75)" : "rgba(110,70,30,.6)"; ctx.fillRect(x, y, l, i % 5 ? 2 : 4); }
      } else if (E.tipo === "aurora") {
        ctx.globalCompositeOperation = "lighter";
        [["rgba(95,232,170,", 0.1], ["rgba(122,240,255,", 0.2], ["rgba(192,107,255,", 0.3]].forEach(([c, d], j) => {
          for (let x = 0; x < W; x += 6) { const y = H * (0.08 + d * 0.5) + Math.sin(x / 140 + u * 0.8 + j * 2) * 40 + Math.sin(x / 47 + u * 1.7) * 12, h = 140 + Math.sin(x / 90 + u + j) * 60;
            const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, c + "0)"); gr.addColorStop(0.5, c + ".38)"); gr.addColorStop(1, c + "0)"); ctx.fillStyle = gr; ctx.fillRect(x, y, 6, h); }
        });
      } else if (E.tipo === "cometa") {
        const d = E.b - E.a < 1e8 ? E.b - E.a : 12, f = ((u / d) % 1), x = -100 + f * (W + 400), y = H * 0.1 + f * H * 0.18;
        ctx.globalCompositeOperation = "lighter";
        const gr = ctx.createLinearGradient(x, y, x - 420, y - 120); gr.addColorStop(0, "rgba(200,250,255,.95)"); gr.addColorStop(1, "rgba(120,180,255,0)");
        ctx.strokeStyle = gr; ctx.lineWidth = 16; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 420, y - 120); ctx.stroke();
        ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 300, y - 40); ctx.stroke();
        const hg = ctx.createRadialGradient(x, y, 0, x, y, 30); hg.addColorStop(0, "#ffffff"); hg.addColorStop(1, "rgba(160,230,255,0)"); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x, y, 30, 0, 6.283); ctx.fill();
      }
      ctx.restore();
    }
    function bocadillo(ctx, x, y, txt, z) {
      ctx.font = `600 ${Math.max(11, Math.min(16, 3.4 * z)) * LETRA}px sans-serif`;
      const w = ctx.measureText(txt).width + 14 * LETRA, h = Math.max(18, Math.min(26, 5.6 * z)) * LETRA, bx = Math.round(x - w / 2); let by = Math.round(y - h);
      for (let n = 0; n < 4 && !libreR(bx, by, w, h); n++) by -= h + 5; PUESTOS_R.push([bx, by, w, h, null]); // (23-12) los bocadillos tampoco se amontonan: el que no cabe, sube
      ctx.fillStyle = "rgba(255,255,255,.94)"; ctx.fillRect(bx, by, w, h); ctx.fillRect(Math.round(x - 2), by + h, 4, 4);
      ctx.fillStyle = "#1b1530"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, x, by + h / 2 + 1); ctx.textBaseline = "alphabetic";
    }

    // cam: { x, y, z } = centro de la vista en píxeles del mundo y zoom; W/H = tamaño del lienzo en píxeles de pantalla
    // dibujitos con relieve (luz arriba a la izquierda, sombra abajo a la derecha, contorno oscuro y sombra en el suelo)
    const caja3d = (ctx, x, y, w, h, top, cara, lado, u) => { // x,y: esquina de abajo a la izquierda en pantalla
      const d = Math.max(1, Math.round(w * 0.35));
      ctx.fillStyle = "rgba(10,6,24,.35)"; ctx.fillRect(x + u, y, w + d, Math.max(1, u * 1.2));
      ctx.fillStyle = "#1a1020"; ctx.fillRect(x - u * 0.5, y - h - d - u * 0.5, w + d + u, h + d + u);
      ctx.fillStyle = cara; ctx.fillRect(x, y - h, w, h); ctx.fillStyle = lado; ctx.fillRect(x + w, y - h - d * 0.5, d, h);
      ctx.fillStyle = top; ctx.fillRect(x, y - h - d * 0.5, w + d, d * 0.5); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(x, y - h - d * 0.5, w, Math.max(1, u * 0.5));
    };
    const tronco = (ctx, x, y, u) => { // tumbado: corteza con brillo arriba y el corte con anillos
      ctx.fillStyle = "#1a1020"; ctx.fillRect(x - u * 0.5, y - 3 * u, 6 * u, 3.4 * u);
      ctx.fillStyle = "#5a3418"; ctx.fillRect(x, y - 2.6 * u, 5 * u, 2.6 * u); ctx.fillStyle = "#8a5a2a"; ctx.fillRect(x, y - 2.6 * u, 5 * u, 0.9 * u);
      ctx.fillStyle = "#3a2010"; ctx.fillRect(x, y - 0.7 * u, 5 * u, 0.7 * u);
      ctx.fillStyle = "#e0b070"; ctx.fillRect(x + 4.2 * u, y - 2.6 * u, 1.3 * u, 2.6 * u); ctx.fillStyle = "#b07a3a"; ctx.fillRect(x + 4.6 * u, y - 1.7 * u, 0.6 * u, 0.8 * u);
    };
    function hoguera(ctx, x, y, u, t, grande) {
      ctx.fillStyle = "rgba(10,6,24,.4)"; ctx.fillRect(x - 6 * u, y - u, 12 * u, 2.4 * u);
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, px = x + Math.cos(a) * 5 * u, py = y + Math.sin(a) * 1.8 * u; ctx.fillStyle = "#2a2430"; ctx.fillRect(px - 1.3 * u, py - 1.4 * u, 2.6 * u, 2.2 * u); ctx.fillStyle = k < 4 ? "#6a6470" : "#8a8494"; ctx.fillRect(px - u, py - 1.2 * u, 2 * u, 1.2 * u); }
      ctx.fillStyle = "#3a2010"; ctx.fillRect(x - 3.5 * u, y - 1.5 * u, 7 * u, 1.4 * u); ctx.fillStyle = "#6a3a1a"; ctx.fillRect(x - 3.5 * u, y - 1.5 * u, 7 * u, 0.5 * u);
      const alto = grande ? 1.35 : 1;
      for (const [col, ww, hh] of [["#a8201a", 5, 8], ["#ff5a2a", 3.8, 6.5], ["#ffb03a", 2.4, 4.8], ["#fff0a0", 1.2, 2.6]]) {
        for (let k = -1; k <= 1; k++) { const f = Math.sin(t * 9 + k * 2.1 + ww) * 0.8, h = (hh + f) * u * alto * (k ? 0.75 : 1); ctx.fillStyle = col; ctx.fillRect(x + (k * ww * 0.35 - ww * 0.35) * u, y - 1.2 * u - h, ww * 0.7 * u, h); }
      }
      for (let k = 0; k < 4; k++) { const v = ((t * 0.7 + k * 0.27) % 1), sx = x + Math.sin(t * 3 + k * 5) * 3 * u; ctx.globalAlpha = 1 - v; ctx.fillStyle = "#ffd23f"; ctx.fillRect(sx, y - (8 + v * 18) * u * alto, 0.8 * u, 0.8 * u); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.55 + 0.15 * Math.sin(t * 7); const rr = (grande ? 34 : 22) * u / 1.6 * 1.6; ctx.drawImage(halo("#ff9a3a"), x - rr, y - 4 * u - rr, rr * 2, rr * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }
    function andamio(ctx, x0, y0, x1, y1, z, pg) { // postes con luz y sombra, tablones con borde claro, lona que cubre lo que falta
      const alto = y1 - y0, u = Math.max(1, z * 0.9), paso = Math.max(10, 9 * z);
      ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.fillRect(x0 + u * 2, y1 - u, x1 - x0, u * 2);
      ctx.fillStyle = `rgba(60,40,24,${0.65 * (1 - pg) + 0.1})`; ctx.fillRect(x0, y0 + alto * pg * 0.85, x1 - x0, alto * (1 - pg * 0.85));
      for (let x = x0; x <= x1 + 0.5; x += paso) { ctx.fillStyle = "#1a1020"; ctx.fillRect(x - u, y0 - u, u * 3, alto + u); ctx.fillStyle = "#c08a4a"; ctx.fillRect(x - u * 0.5, y0, u, alto); ctx.fillStyle = "#7a4a22"; ctx.fillRect(x + u * 0.5, y0, u * 0.8, alto); }
      for (let y = y0 + paso * 0.6; y <= y1; y += paso) { ctx.fillStyle = "#1a1020"; ctx.fillRect(x0 - u, y - u, x1 - x0 + u * 2, u * 2.6); ctx.fillStyle = "#9a6a32"; ctx.fillRect(x0, y - u * 0.4, x1 - x0, u * 1.4); ctx.fillStyle = "#e0b070"; ctx.fillRect(x0, y - u * 0.4, x1 - x0, u * 0.5); }
      ctx.strokeStyle = "#5a3418"; ctx.lineWidth = u * 0.8; ctx.beginPath(); for (let x = x0; x + paso <= x1 + 0.5; x += paso) { ctx.moveTo(x, y1); ctx.lineTo(x + paso, y0 + alto * 0.3); } ctx.stroke(); // cruces
    }
    let LETRA = 1; // en los vídeos (cam.letra) nombres, bocadillos y carteles salen más grandes: casi la mitad los ve en la tele
    let SIN = false; // sin nombres ni carteles (planos generales de los vídeos)
    // (23-12) Rótulos que no se pisan ni se cortan: durante la imagen se apuntan (COLA_R) y se pintan todos al final, encima de banderas
    // y tejados; si uno cae encima de otro o de un bocadillo, sube un renglón (hasta cuatro). Dos iguales casi en el mismo sitio: solo uno.
    let COLA_R = null, PUESTOS_R = [];
    const libreR = (a, b, w, h) => { for (const q of PUESTOS_R) if (a < q[0] + q[2] && a + w > q[0] && b < q[1] + q[3] && b + h > q[1]) return false; return true; };
    function sueltaRotulos(ctx) { const C = COLA_R; COLA_R = null; if (!C) return; const M0 = ctx.getTransform(); for (const [m, a] of C) { ctx.setTransform(m); cartel(ctx, ...a); } ctx.setTransform(M0); }
    function cartel(ctx, x, y, txt, z, pg, col = "#ffd23f") { if (SIN) return;
      if (COLA_R) { COLA_R.push([ctx.getTransform(), [x, y, txt, z, pg, col]]); return; }
      const fs = Math.max(10, Math.min(16, 5 * z)) * LETRA; ctx.font = `bold ${fs}px system-ui,sans-serif`; const tw = ctx.measureText(txt).width + 10;
      { const m = ctx.getTransform(), k = m.a || 1, X = (x - tw / 2) * k + m.e, hh = (fs + 6) * k, ww = tw * k; let Y = (y - fs - 10) * m.d + m.f;
        for (const q of PUESTOS_R) if (q[4] === txt && Math.abs(q[0] - X) < ww * 1.2 && Math.abs(q[1] - Y) < hh * 4) return; // el mismo rótulo dos veces, pegados
        for (let n = 0; n < 4 && !libreR(X, Y, ww, hh); n++) { Y -= hh + 2; y -= (hh + 2) / (m.d || 1); }
        PUESTOS_R.push([X, Y, ww, hh, txt]); }
      ctx.fillStyle = "rgba(10,6,24,.88)"; ctx.fillRect(x - tw / 2, y - fs - 10, tw, fs + 6); if (pg != null) { ctx.fillStyle = col; ctx.fillRect(x - tw / 2, y - 5, tw * pg, 2); }
      const al = ctx.textAlign, bl = ctx.textBaseline; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(10,6,24,.9)"; ctx.strokeText(txt, x - tw / 2 + 5, y - 9); ctx.fillStyle = "#fff"; ctx.fillText(txt, x - tw / 2 + 5, y - 9);
      ctx.textAlign = al; ctx.textBaseline = bl;
    }
    function bicho(ctx, x, y, u, t, f, dir) { // sombra del pantano: cuerpo con relieve, ojos rojos y patas que se mueven
      const pata = Math.floor(t * 8 + f) % 2;
      ctx.fillStyle = "rgba(10,6,24,.45)"; ctx.fillRect(x - 5 * u, y, 10 * u, 1.6 * u);
      ctx.fillStyle = "#12081c"; ctx.fillRect(x - 5.5 * u, y - 7.5 * u, 11 * u, 6.5 * u);
      ctx.fillStyle = "#3a1a5a"; ctx.fillRect(x - 5 * u, y - 7 * u, 10 * u, 5.5 * u); ctx.fillStyle = "#6a3a9a"; ctx.fillRect(x - 4.5 * u, y - 7 * u, 6 * u, 1.6 * u); ctx.fillStyle = "#24103a"; ctx.fillRect(x - 5 * u, y - 2.6 * u, 10 * u, 1.1 * u);
      for (let k = 0; k < 4; k++) { ctx.fillStyle = "#12081c"; ctx.fillRect(x + (-4 + k * 2.4) * u, y - 1.5 * u + ((k + pata) % 2) * u * 0.6, 1 * u, 1.6 * u); }
      const ox = dir > 0 ? 1.4 : -3.4; ctx.fillStyle = "#ff3a4a"; ctx.fillRect(x + ox * u, y - 5.6 * u, 1.1 * u, 1.1 * u); ctx.fillRect(x + (ox + 1.8) * u, y - 5.6 * u, 1.1 * u, 1.1 * u);
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.35; const rr = 6 * u; ctx.drawImage(halo("#ff3a4a"), x + (ox + 1) * u - rr, y - 5 * u - rr, rr * 2, rr * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }
    // (23-12) Vida en las casas terminadas: humo en la chimenea (todas al desayunar y al anochecer; el resto del día, una de cada tres).
    // Solo las que se ven en pantalla, y cuatro cuadraditos por casa: no pesa.
    // (23-12) 👽 el aire de la base alien: esporas verdes que suben y un latido que se ve de lejos (solo desde el 24-12 a las 23:00)
    function ambienteAlien(ctx, pant, W, H, z, t) { if (z < 0.5 || !alienNuevo()) return; const A = LUGARES.aliens, [x, y] = pant(A.x, A.y), F = ALIEN_FASE, RX = radioAlien(F), RY = RX * 0.62; if (x < -RX * z * 1.5 || x > W + RX * z * 1.5 || y < -RY * z * 2 || y > H + RY * z * 2.5) return;
      const lat = Math.pow(Math.max(0, Math.sin(t * 2.1)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(t * 2.1 - 0.7)), 6); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.1 + 0.16 * lat; const rr = RX * z * (1.25 + 0.08 * lat); ctx.drawImage(halo("#5aff6a"), x - rr, y + 6 * z - rr * 0.7, rr * 2, rr * 1.4);
      if (z >= 1.2) { const n = 10 + F * 3, u = Math.max(1, Math.round(z * 0.6)); for (let k = 0; k < n; k++) { const v = (t * (0.05 + hash3(k, 1, 436, 1) * 0.06) + hash3(k, 2, 436, 1)) % 1, a = hash3(k, 3, 436, 1) * 6.283, d = Math.sqrt(hash3(k, 4, 436, 1)); ctx.globalAlpha = 0.8 * Math.sin(v * 3.1416); ctx.fillStyle = k % 5 === 0 ? "#ff7a8a" : k % 2 ? "#b8ff8a" : "#5aff6a"; ctx.fillRect(Math.round(x + (Math.cos(a) * RX * d + Math.sin(t * 0.9 + k) * 3) * z), Math.round(y + (6 + Math.sin(a) * RY * d - v * 46) * z), u, u); } }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
    function humoCasas(ctx, pant, W, H, z, t) { const E = NIVEL_PUEBLO; if (E < 2 || E > 3 || z < 1.5) return; const h = horaAhora(), todas = (h >= 7 && h < 9.5) || (h >= 19 && h < 23), mz = 60 * z;
      for (const o of obras) { if (o.viva || (o.tipo !== "cabana" && o.tipo !== "casa_dia" && o.tipo !== "casa_noche" && !(E >= 3 && (o.tipo === "bloque_dia" || o.tipo === "bloque_noche")))) continue; if (E === 2 && o.tipo !== "cabana") continue;
        const [x, y] = pant(o.x, o.y); if (x < -mz || x > W + mz || y < -10 || y > H + mz) continue;
        let cx = 6, cy = -30; if (E === 3) { const K = claveCasa(o.x, o.y), s = K.s, v = K.v5; if (v === 3) continue; if (v === 0) { cx = s > 0 ? 6 : -4; cy = -29; } else if (v === 2) { cx = s > 0 ? -5.5 : 7.5; cy = -28; } else if (v === 4) { cx = s > 0 ? -4.5 : 6.5; cy = -26; } else { cx = 10.5; cy = -(13 + (Math.floor(hash3(o.x, o.y, 61, 1) * 6) % 2) * 4) - 10; } if (!todas && v !== 1 && (K.q & 3) !== 0) continue; } else if (!todas && (hash3(Math.round(o.x), Math.round(o.y), 195, 1) > 0.34)) continue;
        const hx = x + cx * z, hy = y + cy * z, tt = t + o.x * 0.37; for (let k = 0; k < 3; k++) { const v = (tt * 0.22 + k / 3) % 1, r = Math.max(1, Math.round((1.2 + v * 2.6) * z)); ctx.globalAlpha = 0.75 * (1 - v); ctx.fillStyle = k % 2 ? "#f2ecf4" : "#cfc6d6"; ctx.fillRect(Math.round(hx + (Math.sin(tt * 0.8 + k * 1.7) * 1.5 + v * 3) * z - r / 2), Math.round(hy - v * 13 * z - r / 2), r, r); } }
      ctx.globalAlpha = 1; }
    function humo(ctx, x, y, u, t, n = 5) {
      for (let k = 0; k < n; k++) { const v = (t * 0.25 + k / n) % 1, r = (2 + v * 6) * u; ctx.globalAlpha = 0.55 * (1 - v); ctx.fillStyle = k % 2 ? "#4a4450" : "#6a6470"; ctx.fillRect(x + Math.sin(t + k) * 3 * u - r / 2, y - v * 26 * u - r / 2, r, r); }
      ctx.globalAlpha = 1;
    }

    // ── 👽 la invasión: el campo de tiro, las naves en tierra y la batalla ──
    function platillo(ctx, x, y, e, t, i, patas) { // casco con luz por arriba y sombra por debajo, cabina de cristal y luces que corren
      const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * e), Math.round(y + b * e), Math.ceil(w * e), Math.ceil(h * e)); };
      if (patas) for (const a of [-9, 0, 8]) { R(a, 3, 1.6, 5, "#0c0a20"); R(a + 0.3, 3, 0.8, 4.4, "#8a84a8"); }
      R(-6, -9, 12, 3, "#0c0a20"); R(-7, -7, 14, 6, "#0c0a20"); R(-5, -8, 10, 6, "#7a1f38"); R(-4, -8, 5, 2, "#e0708a"); R(-3, -7, 6, 4, "#efe6d0"); R(-1.6, -7, 3.2, 4, "#ff8a2a"); R(-0.5, -7, 1.1, 4, "#0c0408"); // la cabina es un ojo
      for (const [a, b] of [[-19, -5], [16, -5], [-10, -7], [8, -7]]) { R(a - 0.6, b - 0.6, 3.4, 5, "#0c0a20"); R(a, b, 2.2, 4, "#e2d8ba"); R(a, b, 0.8, 4, "#fffbe8"); } // púas de hueso
      R(-17, -2, 34, 5, "#0c0a20"); R(-13, -3, 26, 7, "#0c0a20"); R(-16, -1, 32, 3, "#4a3350"); R(-12, -2, 24, 1.2, "#8a6a94"); R(-12, 2, 24, 1.2, "#24142c"); R(-7, 3, 14, 1.4, "#180c1e");
      for (let q = -10; q < 12; q += 5) R(q, -0.8, 0.8, 2.6, "#2e1c36"); for (let q = 0; q < 6; q++) R(-14 + q * 5.2, 0.1, 2, 1.4, Math.floor(t * 6 + i + q) % 3 ? "#2a5a30" : "#7aff6a");
    }
    function estalla(ctx, x, y, e, k) { // k 0..1: bola de fuego que crece, trozos que salen y humo
      if (k < 0 || k > 1) return; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 1 - k; const q = (10 + 34 * k) * e; ctx.drawImage(halo("#ff9a3a"), x - q, y - q, q * 2, q * 2); ctx.restore();
      for (let i = 0; i < 16; i++) { const a = i * 2.4, d = (4 + 24 * Math.sqrt(k) * (0.5 + (i % 5) / 6)) * e, w = (5 - 4.4 * k) * e * (i % 3 ? 0.8 : 1.2); ctx.globalAlpha = 1 - k * k; ctx.fillStyle = k < 0.25 ? "#fff3c0" : ["#ffb23f", "#ff6a2a", "#5a5068"][i % 3]; ctx.fillRect(x + Math.cos(a) * d - w / 2, y + Math.sin(a) * d * 0.8 + k * k * 8 * e - w / 2, w, w); } ctx.globalAlpha = 1;
    }
    function rayo(ctx, x0, y0, x1, y1, u, e, col) { // un disparo que viaja (u 0..1) con su brillo
      if (u < 0 || u > 1) return; const xa = x0 + (x1 - x0) * u, ya = y0 + (y1 - y0) * u, d = Math.hypot(x1 - x0, y1 - y0) || 1, l = Math.min(9 * e, d * u);
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; for (const [w, c] of [[3.4, col + "66"], [1.6, col], [0.7, "#ffffff"]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, w * e); ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xa - (x1 - x0) / d * l, ya - (y1 - y0) / d * l); ctx.stroke(); } ctx.restore();
    }
    function campamentoAlien(ctx, pant, W, H, u, t, fuera) { // naves en tierra, dianas y disparos
      const V = invasion(); if (!V || (V.fase !== "cuenta" && V.fase !== "vispera")) return; const A = LUGARES.aliens, R = (x, y, a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * u), Math.round(y + b * u), Math.ceil(w * u), Math.ceil(h * u)); };
      for (const i of [5, 6, 7, 8, 0, 1, 2, 3, 4]) { if (i >= V.naves) continue; const [x, y] = pant(A.x - 84 + (i % 5) * 37 + (i > 4 ? 18 : 0), A.y - (i > 4 ? 108 : 84)); if (fuera(x, y)) continue; R(x, y, -15, 6.5, 32, 2.6, "rgba(10,6,24,.35)"); platillo(ctx, x, y, u * 0.95, t, i, true); }
      const hh = horaAhora(), activo = V.fase === "cuenta" && hh >= 9 && hh < 21;
      for (let k = 0; k < 3; k++) { const [bx, by] = BLANCO(k), [x, y] = pant(A.x + bx, A.y + by); if (fuera(x, y)) continue; const c = (reloj * 0.8 + k * 0.37) % 1, gol = activo && c > 0.5 && c < 0.72 ? Math.sin((c - 0.5) * 60) * 1.2 : 0;
        R(x, y, -5, 0, 11, 1.8, "rgba(10,6,24,.35)"); R(x, y, -0.8, -3, 2, 4, "#5a3a1a"); // el Emperador de paja: poste, capa roja, cara y corona
        R(x, y, -4.6 + gol, -10.6, 9.6, 8.6, "#120c20"); R(x, y, -4 + gol, -10, 8.4, 7.4, "#b02a3a"); R(x, y, -4 + gol, -10, 8.4, 1.4, "#f0ece0"); R(x, y, -1.4 + gol, -8.6, 3.2, 6, "#e0b85a"); R(x, y, 2.6 + gol, -8.6, 1.8, 6, "#7a1a2a"); for (let q = 0; q < 3; q++) R(x, y, -1 + q + gol, -7.4 + q * 1.7, 1, 0.7, "#a87a2a");
        R(x, y, -3.6 + gol, -17, 7.6, 7, "#120c20"); R(x, y, -3 + gol, -16.4, 6.4, 5.8, "#e8c870"); R(x, y, 1.8 + gol, -16.4, 1.6, 5.8, "#b8924a"); R(x, y, -1.8 + gol, -14.6, 1.2, 1.2, "#120c20"); R(x, y, 1 + gol, -14.6, 1.2, 1.2, "#120c20"); R(x, y, -1 + gol, -12.4, 2.6, 0.8, "#120c20");
        R(x, y, -4 + gol, -21, 8.4, 4.6, "#120c20"); R(x, y, -3.4 + gol, -18.6, 7.2, 1.8, "#ffd23f"); for (const q of [-3.4, -0.6, 2.2]) R(x, y, q + gol, -20.4, 1.6, 2.4, "#ffe88a"); R(x, y, -0.4 + gol, -18.2, 1.2, 1, "#c42a3f");
        if (!activo) continue; const [tx, ty] = TIRADOR(k), [x0, y0] = pant(A.x + tx + 5, A.y + ty - 6); if (!gente.some((p) => p.id === `alien${k}` && p.marcha)) continue;
        rayo(ctx, x0, y0, x, y - 7 * u, c / 0.5, u, "#7affa8"); if (c < 0.1) { ctx.save(); ctx.globalCompositeOperation = "lighter"; const q = 6 * u; ctx.drawImage(halo("#7affa8"), x0 - q, y0 - q, q * 2, q * 2); ctx.restore(); }
        if (c > 0.5) for (let q = 0; q < 6; q++) { const v = (c - 0.5) / 0.5, a = q * 1.05 - 2.6; ctx.globalAlpha = 1 - v; R(x, y, Math.cos(a) * v * 13, -8 + Math.sin(a) * v * 9 + v * v * 9, 1.3, 1.3, q % 2 ? "#ffe08a" : "#b8ffd0"); } ctx.globalAlpha = 1; // paja que salta
      }
    }
    // 👹 la horda alrededor de la base: llega alguien más cada hora y pico hasta el ataque. La Reina sale la noche en que se desvela.
    // No pisan nada: cada uno busca su hueco libre (ni árboles, ni agua, ni la base, ni las naves, ni el campo de tiro).
    const MEZCLA_M = ["rastrero", "rastrero", "zancudo", "cazador", "rastrero", "mente", "bruto", "rastrero", "zancudo", "rastrero", "cazador", "zancudo"], HORDA_MAX = 170; let HORDA_ = null, cacheHorda = { t: -1, v: [] };
    function sitiosHorda() {
      if (HORDA_) return HORDA_; const A = LUGARES.aliens, cand = [], puestos = [], plantas = []; HORDA_ = [];
      if (pint?.objsDe) { const DE = {}; for (let cy = Math.floor((A.y - 260) / CH); cy <= Math.floor((A.y + 400) / CH); cy++) for (let cx = Math.floor((A.x - 460) / CH); cx <= Math.floor((A.x + 400) / CH); cx++) for (const o of pint.objsDe(cx, cy)) { const an = (DE[o[0]] ??= (OBJ[o[0]]?.w || 14) * 0.42), x = haciaX(o[1], A.x, PW), y = o[2] - A.y; plantas.push([x - an, x + an, y - 7, y + 3]); } }
      for (let y = -190; y <= 330; y += 9) for (let x = -400; x <= 330; x += 11) { const jx = x + Math.round((hash3(x, y, 411, 1) - 0.5) * 7), jy = y + Math.round((hash3(x, y, 412, 1) - 0.5) * 5); if ((jx > -112 && jx < 112 && jy > -142 && jy < 100) || (jx > -66 && jx < 62 && jy > 60 && jy < 138)) continue; if (((jx + 10) / 276) ** 2 + ((jy - 20) / 200) ** 2 > 1) continue; cand.push([Math.hypot(jx + 10, (jy - 20) * 1.35) + hash3(x, y, 413, 1) * 46, jx, jy]); }
      cand.sort((a, b) => a[0] - b[0]);
      // lo que no cambia (plantas y suelo) se mira una sola vez por sitio y tamaño: si no, en el móvil se notaría el tirón
      const PL_ = new Map(); for (const q of plantas) for (let f = Math.floor((q[2] - 40) / 24); f <= Math.floor((q[3] + 40) / 24); f++) { if (!PL_.has(f)) PL_.set(f, []); PL_.get(f).push(q); } const fijo = new Map();
      const libre = (x, y, w, h) => { if (puestos.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 + 2 && y - h < q.y + 2 && y + 2 > q.y - q.h)) return false; const cl = `${x},${y},${w}`; if (fijo.has(cl)) return fijo.get(cl); let ok = true;
        for (const [a, b, c, d] of PL_.get(Math.floor(y / 24)) || []) if (x + w / 2 + 2 > a && x - w / 2 - 2 < b && y + 3 > c && y - h - 2 < d) { ok = false; break; }
        if (ok) { const X = envolver(A.x + x, PW), Y = A.y + y; for (const a of [-w / 2 - 3, 0, w / 2 + 3]) for (const b of [-h, 4]) if (ok && !andable(envolver(X + a, PW), Y + b)) ok = false; } fijo.set(cl, ok); return ok; };
      const pon = (k, i, cerca = null) => { const q = RAZAS[k] || BASE_M[k], w = q.w, h = { reina: 34, bruto: 15, portal: 26, nido: 22, totem: 16, torre: 14 }[k] || 9, lista = cerca ? [...cand].sort((a, b) => Math.hypot(a[1] - cerca[0], a[2] - cerca[1]) - Math.hypot(b[1] - cerca[0], b[2] - cerca[1])) : cand; for (const [, x, y] of lista) { if (!libre(x, y, w, h)) continue; const o = { base: Boolean(BASE_M[k]), k, x, y, w, h, i, v: Math.floor(hash3(i, 5, 414, 1) * 3), dir: hash3(i, 6, 414, 1) < 0.5 ? -1 : 1, fa: hash3(i, 7, 414, 1) }; puestos.push(o); return o; } return null; };
      // primero la base (con su sitio pensado: portal a la izquierda, la Reina a su lado, torres en las esquinas) y luego la tropa en lo que queda
      HORDA_.base = [["portal", [-150, 60], 0], ["nido", [-60, 165], 0.02], ["torre", [-190, -60], 0.08], ["totem", [70, 160], 0.16], ["torre", [165, 90], 0.25], ["nido", [150, -40], 0.34], ["nido", [-190, 130], 0.44], ["torre", [0, 200], 0.54], ["totem", [-150, -110], 0.64], ["nido", [180, 30], 0.74], ["torre", [130, 170], 0.84]].map(([k, c, u], i) => { const o = pon(k, 900 + i, c); return o && Object.assign(o, { u, v: i % 3, dir: 1 }); }).filter(Boolean);
      { let i = 0; for (let g = 0; g < 132; g++) { const a = 1.72 + g / 132 * 6.03, x = Math.round(-10 + Math.cos(a) * 290), y = Math.round(20 + Math.sin(a) * 213); if (!libre(x, y, 11, 5)) continue; HORDA_.base.push({ base: true, k: "colmillo", x, y, w: 11, h: 5, i, v: g % 3, dir: 1, fa: 0, u: 0.01 + (g / 132) * 0.95 }); i++; } } // hueco al sur: su puerta
      const reina = pon("reina", 999, [-150, 0]); if (reina) { reina.v = 1; HORDA_.reina = reina; }
      for (let i = 0; i < HORDA_MAX; i++) { const o = pon(MEZCLA_M[(i + (Math.floor(i / 12) * 5)) % 12], i); if (o) HORDA_.push(o); }
      return HORDA_;
    }
    function horda() { // los que hay ahora mismo
      const ms = Date.now(); if (ms - cacheHorda.t < 5000 && ms >= cacheHorda.t && hora == null) return cacheHorda.v; const V = invasion(), I = estado.invasion, t0 = Date.parse("2026-12-23T00:00:00+01:00"), t1 = I ? Date.parse(I.batalla) : t0 + 9 * 864e5, L = sitiosHorda();
      let n = Math.min(L.length, Math.floor(26 + Math.max(0, Math.min(1, (ms - t0) / (t1 - t0))) * (Math.max(26, L.length) - 26))); if (V?.fase === "batalla" && hora == null) n = 8; else if (I && ms > t1 && hora == null) n = 14; // atacando, o lo que quedó
      const l = L.slice(0, n); if (ms < t1 || V?.fase === "cuenta") l.push(...L.base.filter((o) => { o.hecho = V?.fase === "cuenta" && hora != null ? 1 : Math.min(1, Math.max(0, ((ms - t0) / (t1 - t0) - o.u) / (o.k === "colmillo" ? 0.004 : 0.09) + (o.u < 0.03 ? 0.45 : 0))); return o.hecho > 0; })); else l.push(...L.base); if (L.reina && (V?.fase === "cuenta" || V?.fase === "vispera")) l.push(L.reina); cacheHorda = { t: ms, v: l }; return l;
    }
    // ── 🎬 la invasión por escenas (23-12-2026) ── ESCENAS_INV (al final del archivo) reparte los 24 minutos en seis escenas con
    // nombre y hora. En tres de ellas el público elige: estado.evento_vivo = { defensa, proteger, remate }. Sin dato, la opción por
    // defecto («decide el Emperador»). El dato puede llegar o cambiar en marcha (motor.eventoVivo): nadie salta, todo se recoloca andando.
    const minInv = () => { const V = invasion(); return V?.fase === "batalla" ? V.u * 24 : null; };
    const dichoInv = (id) => String(estado.evento_vivo?.[id] ?? "").trim().toLowerCase();
    const opcionInv = (id) => { const E = ESCENAS_INV.find((q) => q.id === id), v = dichoInv(id); return E.opciones.includes(v) ? v : E.defecto; };
    function escenaInv(m = minInv()) { // → null | { i, id, nombre, emo, hora, m, u, opcion, votada, vota: la votación abierta para la escena siguiente }
      if (m == null) return null; let i = ESCENAS_INV.findIndex((q) => m < q.b); if (i < 0) i = ESCENAS_INV.length - 1; const E = ESCENAS_INV[i], S = ESCENAS_INV[i + 1];
      return { i, id: E.id, nombre: E.nombre, emo: E.emo, hora: E.hora, m, u: (m - E.a) / (E.b - E.a), opcion: E.opciones ? opcionInv(E.id) : null, votada: Boolean(E.opciones) && E.opciones.includes(dichoInv(E.id)),
        vota: S?.opciones && m >= S.a - S.vota ? { id: S.id, pregunta: S.pregunta, opciones: S.opciones, queda: (S.a - m) * 60 } : null };
    }
    const SUAVE_I = {}; // lo que aparece y desaparece poco a poco (puertas, cúpulas), también si el dato cambia a mitad de escena
    const suaveInv = (k, obj, seg = 4) => { const q = SUAVE_I[k] || (SUAVE_I[k] = { v: obj, t: reloj }); const d = Math.min(1, Math.abs(reloj - q.t)) / seg; q.t = reloj; q.v += Math.max(-d, Math.min(d, obj - q.v)); return q.v; };
    const sv3 = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
    // las nueve naves: llegan en fila desde el sur, se ponen sobre la ciudad y caen (o huyen) según el guion
    const PUESTOS_NAVE = [[0, -128], [-104, -88], [108, -84], [-150, 6], [152, 2], [-88, 96], [90, 100], [-8, 138], [-190, -70]];
    const CAE_NAVE = { 1: [1, 6.4], 4: [1, 10.6], 7: [1, 14.2], 0: [0, 0], 3: [0, 1], 6: [0, 2], 8: [0, 3], 2: [0, 4], 5: [0, 5] }; // [la derriban los vecinos, cuándo] o [el Emperador, en qué orden]
    function naveInv(i, m, gana, t) {
      const [dx, dy] = PUESTOS_NAVE[i], P0 = LUGARES.palacio, ll = Math.max(0, Math.min(1, (m - i * 0.09) / 2.2)), s = 1 - (1 - ll) ** 3, [vec, q] = CAE_NAVE[i];
      const muere = vec ? (gana || i === 4 ? q : 99) : (gana ? 19.35 + q * 0.3 : q < 4 ? 19.35 + q * 0.42 : 99), huye = Math.max(0, (m - 21.7) / 1.7);
      return { i, x: P0.x + dx + Math.sin(t * 0.9 + i * 2) * 9, y: P0.y + dy + (1 - s) * (620 + i * 40) + Math.sin(t * 1.7 + i) * 4 + huye * huye * 760, muere, rayo: !vec && muere < 99, viva: m < muere, dentro: ll >= 1 && huye <= 0 };
    }
    // el Emperador en la escena del remate: se agacha, despega, carga el cetro, descarga y vuelve a la alfombra
    function vueloEmp(m) { const a = m - 17; return { alza: a < 0.45 ? 0 : m < 21.75 ? 82 * sv3((a - 0.45) / 0.8) : 82 * (1 - sv3((m - 21.75) / 0.6)), carga: Math.max(0, Math.min(1, (a - 1.3) / 0.95)), golpe: m >= 19.3 && m < 21.3, reina: (m - 20.95) / 0.3 }; }
    // ⚔️ la horda viene andando por oleadas, cada raza a lo suyo: rastreros y cazadores abren, zancudos y brutos van a por las casas,
    // y las mentes escoltan a la Reina. Cada uno por su camino, sin atravesar casas. Si se defiende la muralla, la primera oleada
    // se queda en las puertas. Con la meta cumplida caen todos; si no, cae la mitad y el resto se retira con la Reina.
    const OLEADAS = [["rastrero", 16, 1.9, 1.3, 56, 122, 4.6, 7.4], ["cazador", 7, 3.0, 1.3, 72, 140, 5.4, 9], ["zancudo", 8, 7.0, 2.2, 112, 235, 9.6, 13.4], ["bruto", 5, 7.6, 2.8, 96, 205, 11.5, 16.4], ["mente", 5, 12.0, 2.4, 100, 172, 15.2, 17.6]];
    let HUESTE_ = null, cacheHueste = { t: -1, m: -1, v: [] };
    function huesteInv() { // los caminos, una sola vez
      if (HUESTE_) return HUESTE_; HUESTE_ = []; HUESTE_.puertas = []; const P0 = LUGARES.palacio, puestos = [];
      const entradas = [[-430, 150], [430, 150], [-300, 420], [300, 420], [0, 450], [-420, 20], [420, 20]].map(([dx, dy]) => { for (let q = 0; q < 160; q += 8) for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, x = envolver(P0.x + dx + Math.cos(a) * q, PW), y = P0.y + dy + Math.sin(a) * q; if (andable(x, y)) return [x, y]; } return null; }).filter(Boolean);
      const hueco = (w, h, min, max, i, sur) => { for (let k = 0; k < 110; k++) { const a = sur ? 1.57 + (hash3(k, i, 451, semilla) - 0.5) * 0.9 : -0.25 + hash3(k, i, 451, semilla) * 3.64, d = min + hash3(k, i, 452, semilla) * (max - min), x = Math.cos(a) * d, y = 34 + Math.sin(a) * d * 0.8; let ok = !(Math.abs(x) < 78 && y < 0) && !(Math.abs(x - MUSEO_DX) < 84 && y < 0) && !(Math.abs(x) < 16 && y < 40); for (let p2 = -w / 2; p2 <= w / 2 && ok; p2 += 6) for (const q2 of [-h, 0, 3]) if (!andable(envolver(P0.x + x + p2, PW), P0.y + y + q2)) ok = false; if (!ok || puestos.some((q) => Math.abs(q[0] - x) < (q[2] + w) / 2 + 3 && Math.abs(q[1] - y) < 12)) continue; puestos.push([x, y, w]); return [envolver(P0.x + x, PW), P0.y + y]; } return null; };
      const dentro = (x, y) => (haciaX(x, P0.x, PW) / 168) ** 2 + ((y - P0.y - 40) / 120) ** 2 < 1; // lo que guarda la muralla
      const trono = () => { for (const [x, y] of [[0, 69], [0, 66], [0, 62], [-40, 69], [40, 69], [-80, 69], [80, 69], [0, 56]]) { let ok = true; for (let p2 = -24; p2 <= 24 && ok; p2 += 6) for (const q2 of [-3, 0, 3]) if (!andable(envolver(P0.x + x + p2, PW), P0.y + y + q2)) ok = false; if (ok) { puestos.push([x, y, 50]); puestos.push([x, y - 14, 50]); puestos.push([x, y - 28, 44]); return [envolver(P0.x + x, PW), P0.y + y]; } } return null; }; // la Reina se planta en la avenida, cara a cara con el Emperador
      const una = (k, i, ola, min, max, sale, dura, muere) => { const q = RAZAS[k], a = (k === "reina" && trono()) || hueco(q.w, k === "reina" ? 18 : 6, min, max, i, k === "reina"), de = a && [...entradas].sort((m, n) => Math.hypot(distX(m[0], a[0], PW), m[1] - a[1]) - Math.hypot(distX(n[0], a[0], PW), n[1] - a[1]))[k === "reina" ? 0 : i % 2]; if (!a || !de) return;
        const pts = recorrido(de[0], de[1], a[0], a[1]); if (!pts) return; const ruta = [de, ...pts], L = largoDe(ruta), o = { k, w: q.w, v: i % 3, fa: hash3(i, 7, 414, 1), ruta, L, ola, sale, dura, muere, flojo: hash3(i, 8, 454, 1) < 0.45, Lm: L, fila: 0 };
        if (ola === 0) { for (let s = 0; s < L; s += 4) { const [x, y] = enLinea(ruta, s); if (dentro(x, y)) { o.Lm = Math.max(0, s - 4); break; } }
          if (o.Lm < L) { const [x, y] = enLinea(ruta, o.Lm), [x2, y2] = enLinea(ruta, Math.min(L, o.Lm + 8)); let g = HUESTE_.puertas.find((p) => Math.hypot(distX(p.x, x, PW), p.y - y) < 46); if (!g) { const dx = haciaX(x2, x, PW), dy = y2 - y, d = Math.hypot(dx, dy) || 1; HUESTE_.puertas.push(g = { x, y, vx: dx / d, vy: dy / d, n: 0 }); } o.fila = g.n++; o.puerta = g; } }
        HUESTE_.push(o); };
      una("reina", 0, 2, 118, 190, 12.3, 2.5, 21.15); let i = 1; for (const [k, n, sale, dura, min, max, m0, m1] of OLEADAS) for (let j = 0; j < n; j++, i++) una(k, i, OLEADAS.findIndex((q) => q[0] === k) < 2 ? 0 : 1, min, max, sale + j * (k === "rastrero" ? 0.05 : 0.11), dura * (0.85 + hash3(i, 9, 455, 1) * 0.3), m0 + hash3(i, 8, 456, 1) * (m1 - m0));
      HUESTE_.reina = HUESTE_.find((o) => o.k === "reina") || null; HUESTE_.sitios = puestos;
      return HUESTE_;
    }
    function hueste() {
      const V = invasion(); if (V?.fase !== "batalla") return []; const m = V.u * 24, gana = V.fuerza >= 1; if (cacheHueste.t === reloj && cacheHueste.m === m) return cacheHueste.v;
      const H = huesteInv(), muro = suaveInv("muro", opcionInv("defensa") === "muralla" && m < 7.5 ? 1 : 0, 9), huye = gana ? 0 : Math.max(0, (m - 21.6) / 2), out = [];
      for (const o of H) { const u1 = (m - o.sale) / o.dura; if (u1 <= 0 || huye >= 1) continue; const muere = o.k === "reina" ? (gana ? o.muere : 99) : gana ? Math.min(o.muere, 21.4) : o.flojo ? o.muere : 99, cae = (m - muere) / 0.09; if (cae >= 1) continue;
        let s = Math.max(0, Math.min(1, u1)) * o.L, para = false, tocado = 0;
        if (o.Lm < o.L && muro > 0) { const cola = Math.max(0, o.Lm - (o.fila >> 1) * 13), tope = cola + (o.L - cola) * (1 - muro); if (s >= tope) { s = tope; para = muro >= 1; tocado = muro; } }
        s *= 1 - huye; const [x0, y, d] = enLinea(o.ruta, s), lado = tocado && o.puerta ? (o.fila % 2 ? 5 : -5) * tocado : 0, x = lado ? envolver(x0 - o.puerta.vy * lado, PW) : x0;
        out.push({ ...o, x, y: lado ? y + o.puerta.vx * lado : y, dir: (huye ? -1 : 1) * (d || 1), anda: huye > 0 || (!para && s < o.L - 0.5), cae: Math.max(0, cae), enPuerta: para }); }
      cacheHueste = { t: reloj, m, v: out }; return out;
    }
    // 🎭 el reparto: guerreros, guardias, magos, superhéroes y duendes tienen su sitio en cada escena. Se decide una vez, al sonar la
    // alarma, entre los que viven cerca del palacio; el resto sigue como en cualquier ataque (unos defienden y otros se esconden).
    let REPARTO = null; const SITIOS_I = new Map(), TOPE_I = { guerrero: 36, guardia: 24, mago: 10, heroe: 8, duende: 3 };
    function repartoInv() {
      if (REPARTO) return REPARTO; const P0 = LUGARES.palacio, R = { guerrero: [], guardia: [], mago: [], heroe: [], duende: [] }, caen = new Map(NIGRO ? PlanetaCaidos(estado.habitantes || [], Number(estado.dia) || 1, 31, semilla, true, invasion()?.fuerza >= 1).map((c, i) => [c.nombre, i]) : []); let n = 0;
      for (const p of gente) { if (!p.apuntado || p === NIGRO || p === PRESI || p === REPARTE || p.caido || caen.has(p.nombre) || Math.hypot(distX(p.x, P0.x, PW), p.y - P0.y) > 900) continue;
        const g = p.duende ? "duende" : ["imperial", "mercenario", "cazador"].includes(p.oficio) ? "guerrero" : ["guardia", "policia"].includes(p.oficio) ? "guardia" : p.oficio === "mago" ? "mago" : p.oficio === "superheroe" ? "heroe" : null;
        if (!g || R[g].length >= TOPE_I[g]) continue; p.inv = { g, i: R[g].length, n: n++ }; R[g].push(p); }
      R.caen = caen; return (REPARTO = R);
    }
    function sitioInv(dx, dy, ocupados = null, paso = 1) { // el hueco libre más cercano a un punto (respecto al palacio): ni dentro de nada ni encima de otro
      const P0 = LUGARES.palacio; for (let k = 0; k < 150; k++) { const r = Math.floor(Math.sqrt(k)) * paso, a = k * 2.4, x = envolver(P0.x + dx + (k ? Math.round(Math.cos(a) * r * 9) : 0), PW), y = P0.y + dy + (k ? Math.round(Math.sin(a) * r * 6) : 0);
        if (!andable(x, y) || !andable(envolver(x - 4, PW), y) || !andable(envolver(x + 4, PW), y) || !andable(x, y - 3) || estorbo(x, y, null)) continue; if (ocupados && ocupados.some((q) => Math.abs(distX(q[0], x, PW)) < q[2] && Math.abs(q[1] - y) < q[3])) continue; if (ocupados) ocupados.push([x, y, 9, 6]); return [x, y]; }
      return [envolver(P0.x + dx, PW), P0.y + dy];
    }
    function centrosInv(g, esc, op) { // dónde forma cada grupo (respecto al palacio) en cada escena y con cada opción
      const H = huesteInv(), P0 = LUGARES.palacio, puertas = (d) => H.puertas.length ? H.puertas.map((p) => [haciaX(p.x, P0.x, PW) + p.vx * d, p.y - P0.y + p.vy * d]) : [[0, 60]], RQ = H.reina ? [haciaX(H.reina.ruta.at(-1)[0], P0.x, PW), H.reina.ruta.at(-1)[1] - P0.y] : [0, 150];
      if (g === "mago") return [[-40, 30], [40, 30]];
      if (g === "guerrero" || g === "duende") return esc === "defensa" ? (op === "muralla" ? puertas(17) : [[-46, 54], [46, 54]]) : esc === "proteger" ? (op === "casas" ? [[-76, 116], [76, 116]] : op === "cuartel" ? [[-150, 62]] : [[0, 38]]) : esc === "reina" ? [[RQ[0] - 52, RQ[1] - 22], [RQ[0] + 52, RQ[1] - 22]] : esc === "remate" ? (op === "escudo" ? [[0, 44]] : [[0, 92], [-62, 116], [62, 116]]) : [[0, 48]];
      return esc === "defensa" ? (op === "muralla" ? puertas(31) : [[-96, 62], [96, 62]]) : esc === "proteger" ? (op === "casas" ? [[-150, 64], [150, 64]] : op === "cuartel" ? [[-200, 62]] : [[-62, 46], [62, 46]]) : esc === "remate" && op === "escudo" ? [[-62, 54], [62, 54]] : [[-72, 60], [72, 60]];
    }
    function sitiosInv(clave, esc, op) { // todos los sitios de una escena, de una vez
      if (SITIOS_I.has(clave)) return SITIOS_I.get(clave); const R = repartoInv(), H = huesteInv(), P0 = LUGARES.palacio, oc = H.sitios.map(([x, y, w]) => [envolver(P0.x + x, PW), P0.y + y, w / 2 + 8, 11]), S = {};
      for (const g of ["mago", "guerrero", "guardia", "duende"]) { const cs = centrosInv(g, esc, op), n = R[g].length, cols = Math.max(3, Math.ceil(Math.sqrt(n / cs.length) * 1.7)); S[g] = R[g].map((_, j) => { const c = cs[j % cs.length], k = Math.floor(j / cs.length); return sitioInv(c[0] + ((k % cols) - (cols - 1) / 2) * 10, c[1] + Math.floor(k / cols) * 7, oc); }); }
      if ((esc === "proteger" || esc === "reina") && R.duende.length) { const br = H.filter((o) => o.k === "bruto"); if (br.length) S.duende = R.duende.map((_, j) => { const b = br[j % br.length].ruta.at(-1); return sitioInv(haciaX(b[0], P0.x, PW) - 30, b[1] - P0.y + 2, oc); }); } // el duende, a por el bruto
      SITIOS_I.set(clave, S); return S;
    }
    const GRITOS_I = { guerrero: ["¡Por el Emperador!", "¡No pasaréis!", "¡Escudos arriba!", "¡Firmes!", "¡A mí la guardia!"], guardia: ["¡Atrás!", "¡Aquí no entra nadie!", "¡Alto en nombre del planeta!", "¡Cubrid ese hueco!"], mago: ["¡Aguanta, conjuro, aguanta!", "Esto no venía en el libro", "¡Más luz!", "¡No me desconcentréis!"], heroe: ["¡Esa nave es mía!", "¡Arriba!", "¡Con la capa no se juega!", "¡Yo me encargo!"], duende: ["¡Aperitivo!", "¡GRRRAAA!", "¡Este es mío!", "Sabe a pollo"] };
    const TAREA_I = { guerrero: ["forma con los guerreros", "🛡️"], guardia: ["guarda su puesto", "⚔️"], mago: ["sostiene el conjuro", "🔮"], heroe: ["vuela contra las naves", "🦸"], duende: ["muerde a un bruto", "🦷"] };
    const CHARLA_I = ["¡Fuera de mi planeta!", "¡Somos más que ellos!", "¡Mirad al Emperador!", "¿Alguien ha visto al presidente?", "¡Por el planeta!", "Yo solo había salido a por pan", "¡Ese es enorme!", "¡Cuidado con la cola!", "¡Que no toquen mi casa!", "Esto lo contaré mañana", "¡Aguantad!", "¿Cuántas naves quedan?"];
    const CHARLA_FIN_I = [["¡Hemos ganado!", "¡Viva el Emperador!", "¡Lo hemos conseguido!", "¿Hay fiesta, no?", "¡Y que no vuelvan!", "Esto lo contaré mañana"], ["Se van…", "Volverán. Y seremos más", "¡Seguimos en pie!", "¿Estáis todos bien?", "Mañana, a reconstruir", "El palacio ni lo han tocado"]];
    const batallaInv = () => { const A = faseAtaque(); if (!A?.invasion || A.fase === "reparar") return null; const m = A.fase === "aviso" ? -15 * (1 - A.u) : A.u * 24; return { m, E: m < 0 ? { id: "aviso" } : escenaInv(m), gana: invasion().fuerza >= 1 }; };
    function finInv() { for (const g of ["guerrero", "guardia", "mago", "heroe", "duende"]) for (const p of REPARTO[g]) { p.inv = null; if (p.duende) p.escala = 1.28; if (/^inv/.test(p.clave || "")) { p.clave = null; p.estado = "tarea"; p.espera = 1 + p.r() * 4; } } REPARTO = null; SITIOS_I.clear(); if (EMP) { EMP.oculto = false; EMP.invDijo = null; } }
    const FRASES_EMP_I = [[-14.8, () => "Que vengan. Hoy llevo las nueve piezas"], [-6, () => "Nadie se mueve hasta que yo lo diga"], [0.15, () => "¡A vuestros puestos!"], [3.05, (o) => (o.defensa === "muralla" ? "¡Que no pase ni uno de las puertas!" : "¡Dejadlos entrar! De la plaza no salen")], [7.55, (o) => (o.proteger === "casas" ? "¡Primero, las casas!" : o.proteger === "cuartel" ? "¡Al cuartel! Sin armas no hay batalla" : "¡El palacio no se toca!")], [12.6, () => "Así que tú eres la Reina"], [14.7, () => "Aguantad. Ya casi es mi turno"], [17.05, () => "Ya está bien"], [22.4, (o, g) => (g ? "El planeta es nuestro" : "Volverán. Y seremos más")]];
    function emperadorInv(p, B) { // en su alfombra, dando órdenes; en el remate despega (lo pinta batalla(), por encima de todo)
      const F = vueloEmp(B.m); p.oculto = F.alza > 0; p.estado = "quieto"; p.dir = 1;
      let k = -1; for (let i = 0; i < FRASES_EMP_I.length; i++) if (B.m >= FRASES_EMP_I[i][0]) k = i;
      if (k >= 0 && p.invDijo !== k) { p.invDijo = k; if (B.m - FRASES_EMP_I[k][0] < 0.3) { p.dice = FRASES_EMP_I[k][1]({ defensa: opcionInv("defensa"), proteger: opcionInv("proteger"), remate: opcionInv("remate") }, B.gana); p.hasta = reloj + 5; } }
      return true;
    }
    const FRASES_PRESI_I = ["¡Avanzad! Yo os cubro desde aquí", "¡Valor! (El vuestro)", "Lo veo todo con los prismáticos", "¡Un poco más a la izquierda!", "Que conste que yo dije que vendrían", "¡Yo dirijo! Desde lejos, pero dirijo", "Si ganamos, fue idea mía"];
    const FRASES_NIGRO_I = ["Hoy la muerte trabaja para nosotros", "Esas mentes me las quedo yo", "Levantaos, viejos amigos", "Majestad: la Reina es vuestra"];
    function peleaInv(p, B) { // true = ya está en su sitio; false = que siga andando (o que no es del reparto)
      if (p === EMP) return emperadorInv(p, B);
      if (p === PRESI && B.m >= -1) { const ya = ponte(p, p.casa[0], p.casa[1], "dirige la batalla desde lejos", "📣", "invpresi"); if (ya && !(p.dice && reloj < p.hasta) && reloj > (p.invT || 0)) { p.dice = FRASES_PRESI_I[Math.floor(hash3(Math.floor(reloj / 9), 3, 71, semilla) * FRASES_PRESI_I.length)]; p.hasta = reloj + 4; p.invT = reloj + 11; } return p.estado !== "anda"; }
      if (p === NIGRO && B.E.id === "reina") { const [x, y] = SITIOS_I.get("nigro") || (SITIOS_I.set("nigro", sitioInv(-58, 66)), SITIOS_I.get("nigro")), ya = ponte(p, x, y, "levanta a los espectros contra las mentes", "💀", "invnigro"); if (ya) { p.dir = 1; if (!(p.dice && reloj < p.hasta) && reloj > (p.invT || 0)) { p.dice = FRASES_NIGRO_I[Math.floor(B.E.u * 3.99)]; p.hasta = reloj + 4.5; p.invT = reloj + 16; } } return p.estado !== "anda"; }
      { const ci = p.apuntado && !p.caido ? REPARTO?.caen.get(p.nombre) : null; if (ci != null) { // los que van a caer acuden ya con la alarma; y si a última hora alguno sigue lejos (vive en otro pueblo), llega corriendo: nadie aparece de golpe
          const [x, y] = caeEn({ L: LUGARES.palacio }, ci), dx = haciaX(x, p.x, PW), dy = y - p.y, d = Math.hypot(dx, dy);
          if (B.m > 13.4 && B.m < 14.5 && d > 30) { const v = Math.min(d, 34 * DTP); p.x = envolver(p.x + dx / d * v, PW); p.y += dy / d * v; p.dir = dx > 0 ? 1 : -1; p.estado = "anda"; p.ruta = null; p.va = null; p.clave = "pelea"; p.tx = x; p.ty = y; p.tarea = "corre a primera fila"; p.icono = "⚔️"; return true; }
          if (B.m < 0) { ponte(p, x, y, "acude a primera fila", "⚔️", "pelea"); return p.estado !== "anda"; } return false; } }
      const q = p.inv; if (!q) return false; if (p.caido || cortejo?.van.includes(p)) return false; // los que caen y los que los llevan, a lo suyo
      const esc = B.E.id === "llegada" || B.E.id === "final" ? "aviso" : B.E.id, op = B.E.opcion || "", clave = esc + op; if (q.clave !== clave) { if (!q.cambia) q.cambia = reloj + (q.clave ? q.n * 0.07 : 0); if (reloj >= q.cambia) { q.clave = clave; q.cambia = 0; } } // no todos a la vez
      const cl = q.clave || clave; let x, y;
      if (q.g === "heroe") { const k = B.m < 0 ? -1 : (q.i * 2 + Math.floor(Math.max(0, B.m) / 1.3)) % 9, id = "heroe" + (k < 0 ? "q" + q.i : k); if (!SITIOS_I.has(id)) SITIOS_I.set(id, k < 0 ? sitioInv(q.i % 2 ? 22 + q.i * 6 : -22 - q.i * 6, 70) : sitioInv(PUESTOS_NAVE[k][0], PUESTOS_NAVE[k][1] + 50)); [x, y] = SITIOS_I.get(id); if (ponte(p, x, y, B.m < 0 ? "mira al cielo con los brazos en jarras" : TAREA_I.heroe[0], B.m < 0 ? "👀" : "🦸", "inv" + id)) q.nave = k; else q.nave = -1; }
      else { const [e2, o2] = cl === clave ? [esc, op] : [q.esc || esc, q.op ?? op]; q.esc = e2; q.op = o2; const S = sitiosInv(cl, e2, o2)[q.g]; [x, y] = S[q.i] || S[0];
        const mordisco = q.g === "duende" && (e2 === "proteger" || e2 === "reina"), ya = ponte(p, x, y, B.m < 0 ? "espera a los aliens" : mordisco ? TAREA_I.duende[0] : TAREA_I[q.g === "duende" ? "guerrero" : q.g][0], B.m < 0 ? "👀" : mordisco ? "🦷" : TAREA_I[q.g === "duende" ? "guerrero" : q.g][1], "inv" + cl);
        if (ya) p.dir = haciaX(LUGARES.palacio.x, p.x, PW) > 0 && Math.abs(haciaX(LUGARES.palacio.x, p.x, PW)) > 60 ? -1 : p.dir; if (p.duende === "mutante") p.escala = 1.28 + 0.85 * suaveInv("mutante", mordisco && ya ? 1 : 0, 5); }
      if (p.estado !== "anda" && B.m > 0 && B.m < 21.5 && !(p.dice && reloj < p.hasta) && hash3(Math.floor(reloj / 4), q.n, 72, semilla) < 0.035) { const L = GRITOS_I[q.g]; p.dice = L[Math.floor(hash3(Math.floor(reloj / 4), q.n, 73, semilla) * L.length)]; p.hasta = reloj + 2.6; }
      return p.estado !== "anda";
    }
    function construccion(ctx, o, x, y, z, t) { // se levanta poco a poco, de abajo arriba
      const f = o.k === "portal" ? Math.floor(t * 5) & 3 : o.k === "torre" ? (Math.sin(t * 0.8 + o.x) > 0.97 ? 1 : 0) : Math.sin(t * 2.4 + o.x) > 0 ? 1 : 0, S = spriteBase(o.k, o.k === "totem" || o.k === "colmillo" ? 0 : f, o.v), hc = o.hecho ?? 1, H2 = S.cv.height, vis = Math.max(5, Math.round(H2 * (0.12 + 0.88 * hc)));
      ctx.fillStyle = "rgba(6,10,20,.34)"; ctx.fillRect(Math.round(x - o.w * 0.44 * z), Math.round(y - 2 * z), Math.round(o.w * 1.02 * z), Math.round((o.k === "colmillo" ? 2 : 4) * z));
      ctx.drawImage(S.cv, 0, H2 - vis, S.cv.width, vis, Math.round(x - S.ax * z), Math.round(y - (S.ay - H2 + vis) * z), Math.round(S.cv.width * z), Math.round(vis * z));
      if (hc < 1 || o.k === "colmillo") return; const [col, r2, alto] = { portal: ["#5aff6a", 44, 28], nido: ["#aaff5a", 24, 14], torre: ["#ff5a2a", 20, 55], totem: ["#ff5ac8", 28, 20] }[o.k];
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.3 + 0.12 * Math.sin(t * 2.6 + o.x); const q = r2 * z; ctx.drawImage(halo(col), x - q, y - alto * z - q, q * 2, q * 2);
      if (o.k === "portal") for (let k = 0; k < 9; k++) { const u = (t * 0.35 + k / 9) % 1, a = k * 2.4 + t; ctx.globalAlpha = (1 - u) * 0.8; ctx.fillStyle = "#b8ff9a"; ctx.fillRect(Math.round(x + Math.cos(a) * (6 + u * 22) * z), Math.round(y - (28 + Math.sin(a) * 18 * u + u * 14) * z), Math.ceil(z), Math.ceil(z)); } ctx.restore();
    }
    function monstruo(ctx, o, x, y, z, t) {
      if (o.base) return construccion(ctx, o, x, y, z, t);
      if (o.cae) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - o.cae); y -= 0; for (let k = 0; k < 10; k++) { const a = k * 0.63, d = o.cae * 16 * z; ctx.fillStyle = k % 2 ? "#7aff6a" : "#ffd23f"; ctx.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y - o.w * 0.4 * z + Math.sin(a) * d * 0.7), Math.ceil(1.6 * z), Math.ceil(1.6 * z)); } }
      const paso = invasion()?.fase === "cuenta" && horaAhora() >= 9 && horaAhora() < 21, f = paso ? (Math.floor(t * 1.7 + (o.x > 0 ? 0.5 : 0)) & 1) : Math.sin(t * 0.9 + o.fa * 40) > 0.35 ? 1 : 0, S = spriteMonstruo(o.k, o.anda ? Math.floor(t * 6 + o.fa * 7) & 1 : invasion()?.fase === "batalla" ? Math.floor(t * 3 + o.fa * 9) & 1 : f, o.v), flota = o.k === "mente" ? (7 + Math.sin(t * 1.3 + o.fa * 9) * 2.5) * z : 0, tiembla = Math.sin(t * 0.37 + o.fa * 60) > 0.96 ? Math.sin(t * 50) * 0.5 * z : 0; // un espasmo de vez en cuando
      ctx.fillStyle = "rgba(6,10,20,.38)"; ctx.fillRect(Math.round(x - o.w * 0.4 * z), Math.round(y - 0.5 * z), Math.round(o.w * 0.86 * z), Math.max(1, Math.round((o.k === "reina" ? 5 : 2) * z)));
      if (o.k === "reina" || o.k === "mente") { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.3 + 0.14 * Math.sin(t * 2.2 + o.fa * 9); const q = (o.k === "reina" ? 46 : 17) * z; ctx.drawImage(halo(o.k === "reina" ? "#ff3a5a" : "#5aff6a"), x - q, y - o.w * 0.5 * z - flota - q, q * 2, q * 2); ctx.restore(); }
      ctx.save(); ctx.translate(Math.round(x + tiembla), Math.round(y - flota)); if (o.dir < 0) ctx.scale(-1, 1); ctx.drawImage(S.cv, Math.round(-S.ax * z), Math.round(-S.ay * z), Math.round(S.cv.width * z), Math.round(S.cv.height * z)); ctx.restore();
      if (o.k === "reina") { const lat = 0.5 + 0.5 * Math.sin(t * 3); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.25 * lat; const q = 20 * z; ctx.drawImage(halo("#aaff5a"), x - q, y - 16 * z - q, q * 2, q * 2); ctx.restore(); if (z >= 1.2 && hora == null) cartel(ctx, x, y - 74 * z, "👑 La Reina", z, null); }
      if (o.cae) ctx.restore();
    }
    // lo que se ve de la batalla por encima del mundo: rayos, puertas, cúpulas, el vuelo del Emperador y los rótulos
    function relampago(ctx, x0, y0, x1, y1, sem, e, col = "#ffe27a") { // un rayo quebrado con su resplandor
      const n = 7, pts = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1; for (let k = 1; k < n; k++) { const j = (hash3(sem, k, 81, 7) - 0.5) * d * 0.17; pts.push([x0 + dx * k / n - dy / d * j, y0 + dy * k / n + dx / d * j]); } pts.push([x1, y1]);
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineJoin = "miter"; for (const [w, c] of [[7, col + "55"], [3, col], [1.2, "#ffffff"]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, w * e); ctx.beginPath(); pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); } ctx.restore();
    }
    function cupula(ctx, x, y, rx, alto, k, col, t, e) { // media burbuja de luz: velo, borde doble, costillas, aros y chispas que la recorren (k = cuánto está levantada)
      if (k <= 0.01) return; const h = alto * sv3(k); ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.beginPath(); ctx.ellipse(x, y, rx, h, 0, Math.PI, 0); ctx.closePath(); ctx.globalAlpha = (0.13 + 0.03 * Math.sin(t * 3)) * k; ctx.fillStyle = col; ctx.fill();
      for (const [w, a, c] of [[6, 0.22, col], [2.2, 0.85, col], [0.9, 0.9, "#ffffff"]]) { ctx.globalAlpha = a * k; ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, w * e); ctx.beginPath(); ctx.ellipse(x, y, rx, h, 0, Math.PI, 0); ctx.stroke(); }
      ctx.globalAlpha = 0.3 * k; ctx.lineWidth = Math.max(1, e); ctx.strokeStyle = col; for (const f of [0.36, 0.72]) { ctx.beginPath(); ctx.ellipse(x, y, rx * f, h, 0, Math.PI, 0); ctx.stroke(); }
      for (const f of [0.38, 0.72]) { ctx.beginPath(); ctx.ellipse(x, y - h * f, rx * Math.sqrt(1 - f * f), rx * Math.sqrt(1 - f * f) * 0.1, 0, 0, Math.PI); ctx.stroke(); }
      ctx.globalAlpha = 0.5 * k; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.07, 0, 0, 6.283); ctx.stroke(); // el aro del suelo
      for (let q = 0; q < 10; q++) { const a = Math.PI + ((t * 0.13 + q / 10) % 1) * Math.PI, s = Math.max(2, 2 * e); ctx.globalAlpha = 0.9 * k; ctx.fillStyle = q % 2 ? "#ffffff" : col; ctx.fillRect(Math.round(x + Math.cos(a) * rx - s / 2), Math.round(y + Math.sin(a) * h - s / 2), s, s); }
      ctx.restore();
    }
    function puertaInv(ctx, pant, g, k, t, u, golpe) { // una puerta de la muralla cerrando la calle: dos pilares de piedra y la reja de luz de los magos
      const R = (x, y, a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * u), Math.round(y + b * u), Math.ceil(w * u), Math.ceil(h * u)); }, hz = Math.abs(g.vy) > Math.abs(g.vx), al = 15 * sv3(k), an = 15;
      const A = hz ? [g.x - an, g.y] : [g.x, g.y - an * 0.8], B = hz ? [g.x + an, g.y] : [g.x, g.y + an * 0.8], [ax, ay] = pant(A[0], A[1]), [bx, by] = pant(B[0], B[1]);
      ctx.save(); ctx.globalCompositeOperation = "lighter"; const lat = 0.55 + 0.2 * Math.sin(t * 6 + g.x) + (golpe ? 0.25 : 0); // la reja
      if (hz) { ctx.globalAlpha = 0.34 * k * lat; ctx.fillStyle = "#ffd23f"; ctx.fillRect(ax, ay - al * u, bx - ax, al * u); ctx.globalAlpha = 0.9 * k; for (let q = 0; q < 4; q++) { ctx.fillStyle = q % 2 ? "#fff3c0" : "#ffb23f"; ctx.fillRect(ax, Math.round(ay - (2 + q * 3.6) * sv3(k) * u), bx - ax, Math.max(1, Math.round(0.8 * u))); } }
      else { ctx.globalAlpha = 0.34 * k * lat; ctx.fillStyle = "#ffd23f"; ctx.fillRect(ax - 1.5 * u, ay - al * u, 3 * u, by - ay + al * u); ctx.globalAlpha = 0.9 * k; for (let q = 0; q < 5; q++) { ctx.fillStyle = q % 2 ? "#fff3c0" : "#ffb23f"; ctx.fillRect(Math.round(ax - 1.5 * u), Math.round(ay - al * u + (by - ay + al * u) * (q + 0.5) / 5), Math.ceil(3 * u), Math.max(1, Math.round(0.8 * u))); } }
      { const q = 16 * u; ctx.globalAlpha = 0.5 * k * lat; ctx.drawImage(halo("#ffb23f"), (ax + bx) / 2 - q, (ay + by) / 2 - al * u * 0.5 - q, q * 2, q * 2); } ctx.restore();
      for (const [x, y] of [[ax, ay], [bx, by]]) { const h = al + 4 * k; R(x, y, -3.4, -1, 6.8, 2.6, "rgba(10,6,24,.4)"); R(x, y, -3, -h, 6, h + 1, "#120c20"); R(x, y, -2.4, -h + 0.6, 4.8, h - 0.4, "#8b93a8"); R(x, y, -2.4, -h + 0.6, 1.4, h - 0.4, "#c3cfe6"); R(x, y, 1.2, -h + 0.6, 1.2, h - 0.4, "#5a6078"); for (let j = 3; j < h - 1; j += 4) R(x, y, -2.4, -j, 4.8, 0.6, "#5a6078"); R(x, y, -3.4, -h - 1.6, 6.8, 2.2, "#120c20"); R(x, y, -2.8, -h - 1.2, 5.6, 1.4, "#ffd23f"); R(x, y, -2.8, -h - 1.2, 5.6, 0.5, "#fff3c0"); }
    }
    function fuegosInv(ctx, pant, u, t) { const P0 = LUGARES.palacio; for (let k = 0; k < 5; k++) { const c = (t * 0.45 + k / 5) % 1, s = Math.floor(t * 0.45 + k / 5) * 7 + k, [x, y] = pant(P0.x + (hash3(s, 1, 9, 5) - 0.5) * 260, P0.y - 70 - hash3(s, 2, 9, 5) * 90); // fuegos artificiales
        for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, d = 34 * Math.sqrt(c) * u * (i % 2 ? 1 : 0.6); ctx.globalAlpha = 1 - c; ctx.fillStyle = ["#ffd23f", "#5af0ff", "#ff5a8a", "#8aff7a"][s & 3]; ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d + c * c * 12 * u, 1.8 * u, 1.8 * u); } } ctx.globalAlpha = 1; }
    function visperaInv(ctx, pant, W, H, u, t, V) { // el último cuarto de hora: se va la luz, pasan naves de reconocimiento y el sur se pone verde
      const P0 = LUGARES.palacio, e = u * 1.6, s = V.u * 900; ctx.fillStyle = `rgba(8,3,28,${0.26 * V.u})`; ctx.fillRect(0, 0, W, H);
      { const k = Math.max(0, (V.u - 0.6) / 0.4), G = ctx.createLinearGradient(0, H * 0.55, 0, H); G.addColorStop(0, "rgba(90,255,120,0)"); G.addColorStop(1, `rgba(90,255,120,${0.2 * k * (0.8 + 0.2 * Math.sin(t * 2))})`); ctx.fillStyle = G; ctx.fillRect(0, H * 0.55, W, H * 0.45); }
      [[420, 1, -70], [705, -1, 20], [820, 1, -30], [868, -1, 60]].forEach(([s0, dir, dy], i) => { const d = s - s0; if (d < 0 || d > 13) return; const wx = P0.x + dir * (-470 + d * 74), wy = P0.y + dy + Math.sin(d * 0.9) * 6, [x, y] = pant(wx, wy), [, ys] = pant(wx, wy + 70);
        ctx.fillStyle = "rgba(6,3,18,.42)"; ctx.fillRect(x - 15 * e, ys, 30 * e, 3 * e); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.22; ctx.fillStyle = "#7aff9a"; ctx.beginPath(); ctx.moveTo(x - 3 * e, y + 3 * e); ctx.lineTo(x + 3 * e, y + 3 * e); ctx.lineTo(x + 17 * e, ys + 2 * e); ctx.lineTo(x - 17 * e, ys + 2 * e); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 0.5; const q = 24 * e; ctx.drawImage(halo("#7aff9a"), x - q, y - q * 0.7, q * 2, q * 1.6); ctx.restore(); platillo(ctx, x, y, e, t, i); });
      if (V.u > 0.933) { const k = 0.5 + 0.5 * Math.sin(t * 5), G = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.72); G.addColorStop(0, "rgba(255,40,40,0)"); G.addColorStop(1, `rgba(255,40,40,${0.3 * k})`); ctx.fillStyle = G; ctx.fillRect(0, 0, W, H); } // el último minuto, la alarma
    }
    const CUPULAS_I = () => [["casas", 0, 174, 178, 96, "#5af0ff"], ["palacio", 0, 24, 94, [108, 108, 146, 146, 184, 198][NIVEL_PUEBLO], "#ffd23f"], CAMPO ? ["cuartel", haciaX(CAMPO.x, LUGARES.palacio.x, PW), CAMPO.y - LUGARES.palacio.y + 70, 142, 124, "#ff8a5a"] : ["cuartel", 0, 24, 94, 150, "#ff8a5a"]];
    function batalla(ctx, pant, W, H, z, u, t) {
      const V = invasion(); if (!V) return; const P0 = LUGARES.palacio, gana = V.fuerza >= 1, e = u * 1.6;
      if (V.fase === "victoria") { if (horaAhora() >= 21) fuegosInv(ctx, pant, u, t); return; }
      if (V.fase === "vispera") { if (V.u >= 0 && hora == null) visperaInv(ctx, pant, W, H, u, t, V); return; }
      if (V.fase !== "batalla") return;
      const m = V.u * 24, E = escenaInv(m), F = vueloEmp(m), osc = Math.max(0, Math.min(1, 0.65 + m / 3, (24 - m) / 1.4)); ctx.fillStyle = `rgba(8,3,28,${(0.4 + (E.id === "reina" ? 0.1 : 0) + 0.16 * F.carga * (m < 21.3 ? 1 : 0)) * osc})`; ctx.fillRect(0, 0, W, H); // se apaga el cielo
      const RT = rotasDe("palacio"), fuego = Math.max(0, Math.min(1, (m - 7.7) / 6)), fuera = (x, y, q = 300) => x < -q || x > W + q || y < -q || y > H + q;
      RT.forEach((o, i) => { if (m < 7.7 || fuego * RT.length < i) return; const [a, b0, c, d] = caja(o), [x0, y0] = pant(o.x + a, o.y + b0), [x1, y1] = pant(o.x + c, o.y + d); if (x1 < -80 || x0 > W + 80 || y1 < -80 || y0 > H + 80) return; const an = x1 - x0; // arde de verdad: brillo, llamas y humo
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.6 + 0.2 * Math.sin(t * 9 + i); const q = Math.max(an, 18 * u); ctx.drawImage(halo("#ff6a2a"), (x0 + x1) / 2 - q, (y0 + y1) / 2 - q, q * 2, q * 2); ctx.restore();
        for (let k = 0; k < 6; k++) { const f = (2 + 2 * Math.abs(Math.sin(t * 7 + k * 1.9 + i))) * u * 1.6, x = x0 + an * (0.08 + k * 0.15), y = y0 + (y1 - y0) * (k % 2 ? 0.45 : 0.8); ctx.fillStyle = "#ff4a1a"; ctx.fillRect(x, y - f * 1.7, 3.4 * u, f * 1.7); ctx.fillStyle = "#ffb03a"; ctx.fillRect(x + 0.7 * u, y - f * 1.1, 2 * u, f * 1.1); ctx.fillStyle = "#fff0b0"; ctx.fillRect(x + 1.2 * u, y - f * 0.5, 1 * u, f * 0.5); } humo(ctx, (x0 + x1) / 2, y0, u * 1.3, t + i, 5); });
      // las puertas de la muralla (si se eligió), la cúpula sobre lo que se protege y el gran escudo del remate
      const HU = hueste(), H0 = huesteInv(), kM = suaveInv("puertas", opcionInv("defensa") === "muralla" && m >= 2.6 && m < (gana ? 8.1 : 7.5) ? 1 : 0, 2.5);
      if (kM > 0.01) for (const g of H0.puertas) { const [x, y] = pant(g.x, g.y); if (!fuera(x, y, 80)) puertaInv(ctx, pant, g, kM, t, u, HU.some((o) => o.enPuerta && o.puerta === g) && Math.sin(t * 9 + g.y) > 0.2); }
      if (!gana && m >= 7.5 && m < 7.62) for (const g of H0.puertas) { const [x, y] = pant(g.x, g.y); if (!fuera(x, y, 80)) estalla(ctx, x, y - 6 * u, u * 0.8, (m - 7.5) / 0.12); } // sin la meta, las puertas acaban cediendo
      const opP = opcionInv("proteger"), enP = m >= 7.5 && m < 12.7; let CU = null; for (const c of CUPULAS_I()) { const a = suaveInv("cup" + c[0], enP && opP === c[0] ? 1 : 0, 3); if (a <= 0.01) continue; const [x, y] = pant(P0.x + c[1], P0.y + c[2]); if (opP === c[0]) CU = { x, y, rx: c[3] * z, al: c[4] * z * sv3(a), a, col: c[5] }; cupula(ctx, x, y, c[3] * z, c[4] * z, a, c[5], t, u); }
      const opR = opcionInv("remate"), kE = suaveInv("escudo", opR === "escudo" && m >= 19.2 && m < 22.1 ? 1 : 0, 5), [gx, gy] = pant(P0.x, P0.y + 150), GR = { x: gx, y: gy, rx: 250 * z, al: 230 * z * sv3(kE) }; if (kE > 0.01) cupula(ctx, gx, gy, GR.rx, 230 * z, kE, "#ffd23f", t, u);
      // los magos sostienen lo que haya levantado: un hilo de luz de cada báculo
      const R0 = REPARTO; if (R0 && (kM > 0.3 || CU || F.carga > 0) && m < 21.3) for (const p of R0.mago) { if (p.estado === "anda" || p.oculto) continue; const [x, y] = pant(p.x, p.y - 13); if (fuera(x, y, 40)) continue; let tx, ty, col = "#ffd23f";
        if (F.carga > 0 && EMP) { const [ax, ay] = pant(EMP.x, EMP.y - F.alza - 30); tx = ax; ty = ay; col = "#ff8a5a"; } else if (CU) { tx = CU.x + (p.inv.i % 2 ? 0.3 : -0.3) * CU.rx; ty = CU.y - CU.al * 0.9; col = CU.col; } else { const g = H0.puertas[p.inv.i % H0.puertas.length]; if (!g) continue; [tx, ty] = pant(g.x, g.y - 12); }
        const d = Math.hypot(tx - x, ty - y) || 1, l = Math.min(d, 230 * z); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5 + 0.25 * Math.sin(t * 8 + p.inv.i); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 1.3 * u); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (tx - x) / d * l, y + (ty - y) / d * l); ctx.stroke(); const q = 5 * u; ctx.drawImage(halo(col), x - q, y - q, q * 2, q * 2); ctx.restore(); }
      // las naves: llegan, disparan (a lo protegido no le hacen nada), los vecinos responden y van cayendo
      let destello = 0; const NV = [];
      for (let i = 0; i < 9; i++) { const N = naveInv(i, m, gana, t), [x, y] = pant(N.x, N.y), [, ys] = pant(N.x, N.y + 46); N.sx = x; N.sy = y; NV.push(N);
        if (!N.viva) { const k = (m - N.muere) / (hora != null ? 2.9 : 0.1); if (N.rayo && k < 0.12) destello = Math.max(destello, 1 - k / 0.12); estalla(ctx, x, y, u * 1.5, k); continue; } if (fuera(x, y)) continue;
        ctx.fillStyle = "rgba(6,3,18,.4)"; ctx.fillRect(x - 15 * e, ys, 30 * e, 3 * e); ctx.save(); ctx.globalCompositeOperation = "lighter";
        if (m < 3.4 && !N.dentro) { ctx.globalAlpha = 0.16; ctx.fillStyle = "#7aff9a"; ctx.beginPath(); ctx.moveTo(x - 3 * e, y + 3 * e); ctx.lineTo(x + 3 * e, y + 3 * e); ctx.lineTo(x + (14 + Math.sin(t * 1.3 + i) * 10) * e, ys + 2 * e); ctx.lineTo(x - (14 - Math.sin(t * 1.3 + i) * 10) * e, ys + 2 * e); ctx.closePath(); ctx.fill(); } // el foco con el que buscan mientras llegan
        ctx.globalAlpha = 0.5; const q = 24 * e; ctx.drawImage(halo("#7aff9a"), x - q, y - q * 0.7, q * 2, q * 1.6); ctx.restore(); platillo(ctx, x, y, e, t, i);
        if (!N.dentro) continue; const c = (t * 0.55 + i * 0.29) % 1, s = Math.floor(t * 0.55 + i * 0.29), o = RT.length && m >= 7.7 && hash3(s, i, 14, 3) < 0.6 ? RT[(hash3(s, i, 13, 3) * RT.length) | 0] : null; let [bx, by] = o ? pant(o.x, o.y - 8) : pant(N.x + (hash3(s, i, 15, 3) - 0.5) * 90, N.y + 50 + hash3(s, i, 16, 3) * 40), para = gana ? 0.6 : 1, col = "#5af0ff";
        if (kE > 0.5) { const fx = Math.max(-0.92, Math.min(0.92, (x - GR.x) / GR.rx)); bx = GR.x + fx * GR.rx; by = GR.y - GR.al * Math.sqrt(1 - fx * fx); if (by < y + 6 * e) { bx = x; by = y + 14 * e; } para = 1; col = "#ffd23f"; }
        else if (CU && CU.a > 0.6 && hash3(s, i, 17, 3) < 0.6) { const fx = (hash3(s, i, 18, 3) - 0.5) * 1.5; bx = CU.x + fx * CU.rx; by = CU.y - CU.al * Math.sqrt(1 - fx * fx); para = 1; col = CU.col; }
        else if (gana) { bx = x + (bx - x) * para; by = y + 4 * e + (by - y - 4 * e) * para; para = 1; } else para = 0;
        rayo(ctx, x, y + 4 * e, bx, by, c / 0.4, u * 1.3, "#7aff7a");
        if (para) { if (c > 0.4 && c < 0.8) { const v = (c - 0.4) / 0.4, rr = (9 + 5 * v) * u; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 1 - v; ctx.drawImage(halo(col), bx - rr * 1.6, by - rr * 1.6, rr * 3.2, rr * 3.2); for (let q2 = 0; q2 < 9; q2++) { const a = -2.9 + q2 * 0.33; ctx.fillStyle = q2 % 2 ? col : "#ffffff"; ctx.fillRect(bx + Math.cos(a) * rr - u, by + Math.sin(a) * rr * 0.7, 2.6 * u, 1.8 * u); } ctx.restore(); if (kE > 0.5 && N.rayo && N.muere - m < 0.25) rayo(ctx, bx, by, x, y, (c - 0.4) / 0.4, u * 1.5, "#ffd23f"); } } // el escudo lo para (y el del Emperador lo devuelve)
        else if (c > 0.4) estalla(ctx, bx, by, u * 0.55, (c - 0.4) / 0.35);
        for (let d2 = 0; d2 < (gana ? 3 : 2); d2++) { const c2 = (t * 0.8 + i * 0.43 + d2 * 0.31) % 1, [dx0, dy0] = pant(P0.x + (i % 2 ? 1 : -1) * (30 + (i * 23 + d2 * 31) % 90), P0.y + 34 + (i * 17) % 30); rayo(ctx, dx0, dy0, x, y, c2 / 0.6, u * 1.1, "#ffd23f"); if (c2 > 0.6) estalla(ctx, x + (i % 3 - 1) * 6 * e, y, u * 0.35, (c2 - 0.6) / 0.3); } } // y los vecinos responden
      // los superhéroes suben a por la nave que tienen encima: estela azul y puñetazo
      if (R0) for (const p of R0.heroe) { const k = p.inv.nave; if (k == null || k < 0 || p.estado === "anda") continue; const N = NV[k]; if (!N.viva || !N.dentro) continue; const [x, y] = pant(p.x, p.y - 12), c = (t * 0.6 + p.inv.i * 0.37) % 1; if (fuera(x, y, 60)) continue;
        if (c < 0.55) { const v = c / 0.55, hx = x + (N.sx - x) * v, hy = y + (N.sy - y) * v; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "#5ad8ff"; ctx.lineWidth = Math.max(1, 1.6 * u); ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.moveTo(x + (N.sx - x) * Math.max(0, v - 0.3), y + (N.sy - y) * Math.max(0, v - 0.3)); ctx.lineTo(hx, hy); ctx.stroke(); const q = 5 * u; ctx.drawImage(halo("#5ad8ff"), hx - q, hy - q, q * 2, q * 2); ctx.restore(); ctx.fillStyle = "#c42a3f"; ctx.fillRect(Math.round(hx - 1.5 * u), Math.round(hy - 1 * u), Math.ceil(3 * u), Math.ceil(3.4 * u)); ctx.fillStyle = "#ffe0b0"; ctx.fillRect(Math.round(hx - u), Math.round(hy - 2.6 * u), Math.ceil(2 * u), Math.ceil(1.8 * u)); }
        else if (c < 0.8) estalla(ctx, N.sx + (p.inv.i % 2 ? 7 : -7) * e, N.sy, u * 0.5, (c - 0.55) / 0.25); }
      // cuerpo a cuerpo: chispas donde un alien ya ha llegado; y los espectros del Nigromante contra las mentes
      const [nx, ny] = NIGRO ? pant(NIGRO.x, NIGRO.y - 14) : [0, 0], conjura = NIGRO && NIGRO.clave === "invnigro" && NIGRO.estado !== "anda" && m > 13 && m < 17.6;
      for (const o of HU) { if (o.cae) continue; const [x, y] = pant(o.x, o.y); if (fuera(x, y, 60)) continue; const q = RAZAS[o.k];
        if (!o.anda && Math.sin(t * 5 + o.fa * 40) > 0.72) { ctx.fillStyle = "#ffffff"; for (let k = 0; k < 4; k++) ctx.fillRect(Math.round(x + (o.dir || 1) * q.w * 0.5 * u + (k - 1.5) * 3 * u), Math.round(y - q.h * 0.5 * u - (k % 2) * 3 * u), Math.ceil(1.3 * u), Math.ceil(1.3 * u)); ctx.fillStyle = "#ffd23f"; ctx.fillRect(Math.round(x + (o.dir || 1) * (q.w * 0.5 + 2) * u), Math.round(y - q.h * 0.5 * u - u), Math.ceil(2 * u), Math.ceil(2 * u)); }
        if (conjura && o.k === "mente") { const c = (t * 0.45 + o.fa * 5) % 1, my = y - (q.h * 0.6 + 7) * u; rayo(ctx, nx, ny, x, my, c / 0.7, u * 1.2, "#7affa8"); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.45 + 0.25 * Math.sin(t * 7 + o.fa * 30); const r2 = 16 * u; ctx.drawImage(halo("#7affa8"), x - r2, my - r2, r2 * 2, r2 * 2); ctx.restore();
          for (let k = 0; k < 3; k++) { const a = t * 1.6 + k * 2.1 + o.fa * 9, ex = x + Math.cos(a) * 13 * u, ey = my + Math.sin(a) * 6 * u; ctx.globalAlpha = 0.75; ctx.fillStyle = "#0c2018"; ctx.fillRect(Math.round(ex - 2 * u), Math.round(ey - 2.4 * u), Math.ceil(4 * u), Math.ceil(4.4 * u)); ctx.fillStyle = "#b8ffd0"; ctx.fillRect(Math.round(ex - 1.5 * u), Math.round(ey - 2 * u), Math.ceil(3 * u), Math.ceil(2.6 * u)); ctx.fillRect(Math.round(ex - 1.5 * u), Math.round(ey + 0.6 * u), Math.ceil(u), Math.ceil(1.2 * u)); ctx.fillRect(Math.round(ex + 0.5 * u), Math.round(ey + 0.6 * u), Math.ceil(u), Math.ceil(1.2 * u)); ctx.fillStyle = "#0c2018"; ctx.fillRect(Math.round(ex - 0.9 * u), Math.round(ey - 1.2 * u), Math.ceil(0.7 * u), Math.ceil(0.8 * u)); ctx.fillRect(Math.round(ex + 0.4 * u), Math.round(ey - 1.2 * u), Math.ceil(0.7 * u), Math.ceil(0.8 * u)); ctx.globalAlpha = 1; } } } // calaveras que le dan vueltas
      // 👑 el Emperador: desde la alfombra suelta algún rayo; en el remate despega con las alas, carga el cetro y descarga
      if (EMP) { const n = hora != null ? PIEZAS_EMP.length : equipoEmp(estado), T0 = TAM_EMP[NIVEL_PUEBLO], [ex, ey0] = pant(EMP.x, EMP.y);
        if (!F.alza && m > 3.2 && m < 17 && !fuera(ex, ey0, 200)) { const s = Math.floor(t / 5.5), c = (t / 5.5) % 1, L = HU.filter((o) => !o.cae && !o.anda && Math.hypot(distX(o.x, EMP.x, PW), o.y - EMP.y) < 170); if (c < 0.07 && L.length) { const o = L[s % L.length], [x, y] = pant(o.x, o.y - RAZAS[o.k].h * 0.5); relampago(ctx, ex + 27 * T0 * u, ey0 - 71 * T0 * u, x, y, s * 3 + Math.floor(c * 40), u, "#ff8a5a"); estalla(ctx, x, y, u * 0.4, c / 0.07); } }
        if (F.alza > 0) { const kq = F.alza / 82, q = u * T0 * (1 + 0.45 * kq), ey = ey0 - (F.alza + Math.sin(t * 1.7) * 2.5 * kq) * u, S = spriteEmperador(NIVEL_PUEBLO, n, Math.floor(t * 3) % 2), cx = ex + 27 * q, cy = ey - 71 * q, a0 = m - 17.45;
          ctx.fillStyle = `rgba(10,6,24,${0.34 - 0.16 * kq})`; ctx.fillRect(Math.round(ex - 36 * q * (1 - 0.35 * kq)), Math.round(ey0 - u * 0.4), Math.round(72 * q * (1 - 0.35 * kq)), Math.ceil(2 * u)); // su sombra se queda en la alfombra
          ctx.save(); ctx.globalCompositeOperation = "lighter";
          if (a0 > 0 && a0 < 0.3) { const k = a0 / 0.3; ctx.globalAlpha = 1 - k; ctx.strokeStyle = "#ffe066"; ctx.lineWidth = Math.max(1, 3 * u * (1 - k)); ctx.beginPath(); ctx.ellipse(ex, ey0, (10 + 120 * k) * u, (4 + 44 * k) * u, 0, 0, 6.283); ctx.stroke(); for (let k2 = 0; k2 < 14; k2++) { const a = k2 * 0.449, d = (8 + 70 * k) * u; ctx.fillStyle = k2 % 2 ? "#ffffff" : "#ffd23f"; ctx.fillRect(ex + Math.cos(a) * d, ey0 + Math.sin(a) * d * 0.4 - k * 10 * u, 1.6 * u, 1.6 * u); } } // la onda del despegue
          ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 4); { const w = (46 + 26 * F.carga) * q * 1.6; ctx.drawImage(halo("#ff6a4a"), ex - w, ey - 40 * q - w, w * 2, w * 2); const w2 = w * 0.6; ctx.drawImage(halo("#ffe066"), ex - w2, ey - 40 * q - w2, w2 * 2, w2 * 2); } // las alas de energía, encendidas
          for (let k = 0; k < 12; k++) { const v = (t * 0.9 + k / 12) % 1; ctx.globalAlpha = (1 - v) * 0.9; ctx.fillStyle = k % 3 ? "#ffd23f" : "#ffffff"; ctx.fillRect(Math.round(ex + (hash3(k, 1, 82, 7) - 0.5) * 50 * q), Math.round(ey + v * Math.min(F.alza, 40) * u), Math.ceil(1.4 * u), Math.ceil(1.4 * u)); } // chispas que caen de las botas
          ctx.restore(); ctx.drawImage(S.cv, Math.round(ex - S.ax * q), Math.round(ey - (S.ay - 1) * q), Math.round(S.cv.width * q), Math.round(S.cv.height * q));
          if (F.carga > 0 && m < 21.3) { ctx.save(); ctx.globalCompositeOperation = "lighter"; const rr = (7 + 22 * F.carga + 2 * Math.sin(t * 12)) * u; ctx.globalAlpha = 0.95; ctx.drawImage(halo("#fff3a0"), cx - rr, cy - rr, rr * 2, rr * 2); ctx.drawImage(halo("#ffb23f"), cx - rr * 1.6, cy - rr * 1.6, rr * 3.2, rr * 3.2);
            if (F.carga < 1) for (let k = 0; k < 16; k++) { const v = (t * 0.8 + hash3(k, 2, 82, 7)) % 1, a = hash3(k, 3, 82, 7) * 6.283, d = (1 - v) * 70 * u; ctx.globalAlpha = v; ctx.fillStyle = k % 2 ? "#ffffff" : "#ffd23f"; ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 * u, 1.5 * u); } ctx.restore(); // la luz se junta en el cetro
            if (opR === "escudo" && kE > 0.02 && m < 20.9) relampago(ctx, cx, cy, GR.x + Math.sin(t * 0.8) * 20 * u, GR.y - GR.al, Math.floor(t * 14), u, "#ffd23f"); // sostiene el escudo
            if (opR !== "escudo") for (const N of NV) { const d = m - N.muere; if (N.rayo && d > -0.07 && d < 0.035) { relampago(ctx, cx, cy, N.sx, N.sy, Math.floor(t * 16) + N.i * 9, u * 1.3); destello = Math.max(destello, 0.5); } } // un rayo para cada nave
            if (F.reina > 0 && F.reina < 1 && H0.reina) { const o = HU.find((q2) => q2.k === "reina"); if (o) { const [x, y] = pant(o.x, o.y - 20); relampago(ctx, cx, cy, x, y, Math.floor(t * 16), u * 2); relampago(ctx, cx, cy, x + 6 * u, y + 5 * u, Math.floor(t * 16) + 5, u * 1.2, "#ff8a5a"); ctx.save(); ctx.globalCompositeOperation = "lighter"; const r2 = 60 * u; ctx.drawImage(halo("#fff3a0"), x - r2, y - r2, r2 * 2, r2 * 2); ctx.restore(); destello = Math.max(destello, 0.6 * (1 - F.reina)); } } } // y el último, para la Reina
          if (z >= 1.2 && !SIN && hora == null) cartel(ctx, ex, ey - 86 * q, m < 19.3 ? `⚡ El Emperador carga el cetro · ${Math.round(F.carga * 100)} %` : "👑 El Emperador", z, m < 19.3 ? F.carga : null, "#ffb23f"); }
      }
      if (gana && m >= 21.15 && m < 21.4 && H0.reina) { const a = H0.reina.ruta.at(-1), [x, y] = pant(a[0], a[1] - 20); estalla(ctx, x, y, u * 3.2, (m - 21.15) / 0.25); } // la Reina revienta
      if (destello > 0.01) { ctx.fillStyle = `rgba(255,246,214,${0.4 * destello})`; ctx.fillRect(0, 0, W, H); }
      if (gana && m >= 21.9) fuegosInv(ctx, pant, u, t);
    }
    // 📣 el rótulo grande de la noche: cuenta atrás, escena (n/6), lo que se vota, lo elegido y el sello del final. Pensado para el móvil.
    const TEXTO_OP_I = { muralla: "aguantar en las puertas de la muralla", plaza: "esperarlos en la plaza", casas: "proteger las casas", palacio: "proteger el palacio", cuartel: "proteger el cuartel", contraataque: "¡contraataque!", escudo: "levantar el gran escudo" };
    const SUB_I = { llegada: "Nueve naves vienen del sur", reina: "De ella salen todos los demás", final: "" };
    function rotuloInv(ctx, W, H, t) {
      if (SIN || hora != null) return; const V = invasion(); if (!V) return; let l1 = null, l2 = "", col = "#ffd23f", pg = null, sello = null; const gana = V.fuerza >= 1, nC = NIGRO ? PlanetaCaidos(estado.habitantes || [], Number(estado.dia) || 1, 31, semilla, true, gana).length : 0, cae = nC ? ` · ${nC === 1 ? "1 caído: vuelve" : nC + " caídos: vuelven"} mañana a las 12:00` : "";
      const fin = () => (sello = gana ? ["¡VICTORIA!", `Éramos ${V.n}. No ha ardido ni una casa`, `El planeta sigue siendo nuestro${cae}`] : ["¡HEMOS AGUANTADO!", `Éramos ${V.n} de ${V.meta}. El palacio sigue en pie`, `${rotasDe("palacio").length} edificios dañados${cae}`]);
      if (V.fase === "vispera" && V.u >= 0) { const s = Math.ceil(V.falta / 1000); l1 = `🚨 ATACAN EN ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; l2 = `Somos ${V.n}${V.n < V.meta ? " de " + V.meta : ""}. ¡Todos a sus puestos!`; col = "#ff6a5a"; pg = V.u; }
      else if (V.fase === "batalla") { const E = escenaInv(V.u * 24); l1 = `${E.emo} ${E.i + 1}/${ESCENAS_INV.length} · ${E.nombre.toUpperCase()}`; pg = E.u;
        if (E.id === "final") { l1 = gana ? "🎆 6/6 · ¡VICTORIA!" : "🏳️ 6/6 · SE RETIRAN"; if (E.m >= 22.3) fin(); }
        if (E.vota && estado.evento_vivo) { l2 = `🗳️ Votad en el chat: ${E.vota.pregunta} · ${Math.max(0, Math.ceil(E.vota.queda))} s`; col = "#5af0ff"; }
        else if (E.opcion) l2 = (E.votada ? "✅ El chat ha elegido: " : "👑 Decide el Emperador: ") + TEXTO_OP_I[E.opcion];
        else l2 = E.id === "final" ? (gana ? "Las naves caen una a una" : "Se llevan a su Reina herida") : SUB_I[E.id] || ""; }
      else if ((V.fase === "victoria" || V.fase === "reparar") && Date.now() - Date.parse(estado.invasion.batalla) < 28 * 60e3) fin();
      if (!l1 && !sello) return; ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      const caja2 = (x, y, w, h, c) => { ctx.fillStyle = "#120c20"; ctx.fillRect(x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12); ctx.fillStyle = c; ctx.fillRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6); ctx.fillStyle = "#1a1130"; ctx.fillRect(x - w / 2, y - h / 2, w, h); ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(x - w / 2, y - h / 2, w, h * 0.42); ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fillRect(x - w / 2, y + h / 2 - 3, w, 3); };
      if (l1) { let f1 = Math.round(Math.max(15, W > H ? Math.min(40, W * 0.022) : Math.min(46, W * 0.052)) * LETRA), f2 = Math.round(f1 * 0.62); const fu = (f) => `900 ${f}px Ubuntu, system-ui, sans-serif`;
        ctx.font = fu(f1); let w1 = ctx.measureText(l1).width; ctx.font = fu(f2); let w2 = l2 ? ctx.measureText(l2).width : 0; const max = W * 0.92 - f1; if (Math.max(w1, w2) > max) { const k = max / Math.max(w1, w2); if (w2 > w1 && w1 <= max) { f2 = Math.max(11, Math.floor(f2 * max / w2)); w2 = max; } else { f1 = Math.floor(f1 * k); f2 = Math.floor(f2 * k); w1 *= k; w2 *= k; } }
        const w = Math.max(w1, w2) + f1, h = f1 * 1.5 + (l2 ? f2 * 1.5 : 0), x = W / 2, y = Math.round(H * (W > H ? 0.025 : 0.105) + h / 2) + (W > H ? 8 : 0); caja2(x, y, w, h, col); // en apaisado, pegado arriba: no tapa el vuelo del Emperador
        if (pg != null) { ctx.fillStyle = col; ctx.fillRect(x - w / 2, y + h / 2 - 4, w * Math.max(0, Math.min(1, pg)), 4); }
        ctx.font = fu(f1); ctx.fillStyle = col; ctx.fillText(l1, x, y - h / 2 + f1 * 0.8); if (l2) { ctx.font = fu(f2); ctx.fillStyle = "#ffffff"; ctx.fillText(l2, x, y + h / 2 - f2 * 0.85); } }
      if (sello) { const k = V.fase === "batalla" ? Math.min(1, (V.u * 24 - 22.3) / 0.06) : 1, F0 = Math.round(Math.max(20, W > H ? Math.min(64, W * 0.04) : Math.min(72, W * 0.085)) * LETRA), c = gana ? "#ffd23f" : "#ff8a5a", fu = (f, p = 900) => `${p} ${Math.round(f)}px Ubuntu, system-ui, sans-serif`;
        let f3 = F0 * 0.44; ctx.font = fu(F0); let w = ctx.measureText(sello[0]).width; ctx.font = fu(f3, 800); let ws = Math.max(ctx.measureText(sello[1]).width, ctx.measureText(sello[2]).width); const max = W * 0.9 - F0; if (ws > max) { f3 = Math.max(10, f3 * max / ws); ws = max; } w = Math.max(w, ws) + F0; const h = F0 * 1.5 + f3 * 3.3;
        ctx.globalAlpha = k; ctx.translate(W / 2, Math.round(H * (W > H ? 0.7 : 0.72))); const g = 1 + (1 - sv3(k)) * 1.2; ctx.scale(g, g); caja2(0, 0, w, h, c);
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.fillStyle = c; ctx.fillRect(a * (w / 2 - F0 * 0.22) - F0 * 0.07, b * (h / 2 - F0 * 0.22) - F0 * 0.07, F0 * 0.14, F0 * 0.14); } // remaches
        ctx.font = fu(F0); ctx.strokeStyle = "#120c20"; ctx.lineWidth = F0 * 0.14; ctx.strokeText(sello[0], 0, -h / 2 + F0 * 0.85); ctx.fillStyle = c; ctx.fillText(sello[0], 0, -h / 2 + F0 * 0.85);
        ctx.font = fu(f3, 800); ctx.fillStyle = "#ffffff"; ctx.fillText(sello[1], 0, -h / 2 + F0 * 1.5 + f3 * 0.75); ctx.fillStyle = "#cfc8ff"; ctx.fillText(sello[2], 0, -h / 2 + F0 * 1.5 + f3 * 2.2); }
      ctx.restore();
    }

    // ── lo que cambia con la hora de verdad, encima del mundo ──
    const CARRETERO = { id: "carretero", nombre: "Carretero", pal: { h: "#3b2a1e", p: "#c49a74", c: "#8a5a2a", a: "#d9c7a3" }, gorro: "paja", estado: "anda", fase: 0, dir: 1 };
    const GUARDIA = { id: "guardia_ronda", nombre: "Guardia", pal: { h: "#3a2a20", p: "#e0b48c", c: "#8a1f2f", a: "#ffd23f" }, gorro: "yelmo", estado: "anda", fase: 0, dir: 1 };
    const BORRACHO = { id: "borracho", nombre: "Vecino", pal: { h: "#6a3a20", p: "#e8c09c", c: "#3f6a3a", a: "#c9a46a" }, estado: "anda", fase: 0, dir: 1 };
    const VISITANTE = { id: "visitante", nombre: "Visitante", pal: { h: "#c8f0ff", p: "#9fd8c0", c: "#3a3f5a", a: "#7af0ff" }, gorro: "capucha", estado: "anda", fase: 0, dir: 1 };
    let BARCAS = null;
    function barcas() { // 2 barcas: del agua más cercana al puerto hacia mar adentro
      if (BARCAS) return BARCAS; BARCAS = []; const P = LUGARES.puerto, esAgua = (x, y) => { const b = bioEn(mapa, Math.floor(envolver(x, PW) / T), Math.floor(y / T)); return b === "agua" || b === "hondo"; };
      for (let r2 = 16; r2 < 400 && BARCAS.length < 2; r2 += 8) for (let g = 0; g < 24 && BARCAS.length < 2; g++) { const a = g / 24 * 6.283, x0 = P.x + Math.cos(a) * r2, y0 = P.y + Math.sin(a) * r2 * 0.7;
        if (!esAgua(x0, y0) || BARCAS.some((b) => Math.hypot(b.x0 - x0, b.y0 - y0) < 30)) continue; let x1 = x0, y1 = y0; for (let k = 0; k < 12; k++) { const nx = x1 + Math.cos(a) * 8, ny = y1 + Math.sin(a) * 6; if (!esAgua(nx, ny)) break; x1 = nx; y1 = ny; }
        BARCAS.push({ x0, y0, x1, y1 }); }
      return BARCAS;
    }
    function caja(o) { const R = solidosDe(o.tipo); return R.length ? R.reduce((m, r) => [Math.min(m[0], r[0]), Math.min(m[1], r[1]), Math.max(m[2], r[2]), Math.max(m[3], r[3])], [1e9, 1e9, -1e9, -1e9]) : [-16, -24, 16, 2]; }
    // lo que se pinta encima de la gente (no está en el fondo): cada cosa apunta su hueco en pantalla, y luego se vuelve a
    // pintar a quien está DELANTE (más abajo que su base). Los de detrás siguen tapados. (22-12: «o las pasan por encima o al revés»)
    let TAPAN = [];
    const tapa = (x, yb, w, h) => TAPAN.push({ x, yb, w, h });
    // el tráfico de las eras: carros a motor (3), coches que vuelan sobre la avenida y el paseo (4), y naves y ascensor orbital (5)
    function transito(ctx, pant, zp, z, t, fuera) { const E = NIVEL_PUEBLO;
      const R = (x, y, a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); };
      for (const id in PLANO) { const { av, W } = PLANO[id], L = LUGARES[id], filas = Math.max(0, ...obras.filter((o) => o.fila && o.lugar === id).map((o) => o.fila)), alto = E === 3 ? 0 : 15;
        for (let k = 0; k < (E === 3 ? 4 : 9); k++) { const vert = E > 3 && k % 3 === 2 && filas > 1, lado = k % 2 ? 1 : -1, largo = vert ? filas * FILA : W * 2, s = ((t * (E === 3 ? 13 : 34 + (k % 4) * 9) + k * 97) % largo), p = lado > 0 ? s : largo - s, c = E === 3 ? ["#b8402f", "#3a6a8a", "#c98a2e", "#4a7a4a"][k % 4] : E === 4 ? NEONES[k % 5] : ["#ffffff", "#ffd23f"][k % 2];
          const [x, y] = pant(L.x + (vert ? lado * 4 : p - W), L.y + (vert ? av + p : av + lado * 2)); if (fuera(x, y)) continue; const yy = alto + (E > 3 ? Math.sin(t * 2 + k) * 1.2 + (k % 3) * 4 : 0);
          R(x, y, vert ? -2 : -5, 0, vert ? 4 : 10, 1.5, "rgba(6,4,20,.4)");
          if (vert) { R(x, y, -2.5, -yy - 9, 5, 9, "#0c0a20"); R(x, y, -2, -yy - 8.5, 4, 8, c); R(x, y, -1.5, -yy - 6.5, 3, 2.5, "#17324a"); R(x, y, -1.5, -yy - 0.8, 3, 1, "#ffffff"); }
          else { R(x, y, -6, -yy - 5, 12, 5, "#0c0a20"); R(x, y, -5.5, -yy - 3.6, 11, 3, c); R(x, y, -3, -yy - 5.6, 6, 2.4, "#17324a"); R(x, y, -2.6, -yy - 5.4, 2, 1, "#aef8ff"); R(x, y, lado > 0 ? 4.8 : -5.6, -yy - 3.2, 0.9, 1.2, "#fff6d0"); R(x, y, lado > 0 ? -5.6 : 4.8, -yy - 3.2, 0.9, 1.2, "#ff4a5a"); if (E === 3) { R(x, y, -4, -0.6, 2, 1.6, "#15121c"); R(x, y, 2.4, -0.6, 2, 1.6, "#15121c"); } }
          if (E > 3) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.55; const h = halo(E === 4 ? c : "#5af0ff"), q = 9 * z; ctx.drawImage(h, x - q, y - yy * z - q * 0.7, q * 2, q * 2); ctx.restore(); } } }
      if (E >= 5) { const P0 = LUGARES.palacio, [x, y] = pant(P0.x, P0.y - 150), alto = 620 * z; if (x > -200 && x < 5000) { ctx.save(); ctx.globalCompositeOperation = "lighter"; // el ascensor orbital, detrás del palacio
        for (const [w, a] of [[16, 0.1], [8, 0.18], [3, 0.6]]) { const g2 = ctx.createLinearGradient(0, y - alto, 0, y); g2.addColorStop(0, "rgba(90,240,255,0)"); g2.addColorStop(1, `rgba(90,240,255,${a})`); ctx.fillStyle = g2; ctx.fillRect(x - w * z / 2, y - alto, w * z, alto); } ctx.restore();
        for (let k = 0; k < 4; k++) { const u = (t * 0.09 + k / 4) % 1, yy = y - (k % 2 ? 1 - u : u) * alto * 0.8; ctx.fillStyle = "#0c0a20"; ctx.fillRect(x - 5 * z, yy - 4 * z, 10 * z, 8 * z); ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 4 * z, yy - 3 * z, 8 * z, 6 * z); ctx.fillStyle = "#3fd8f0"; ctx.fillRect(x - 3 * z, yy - 1.5 * z, 6 * z, 2 * z); }
        for (let k = 0; k < 3; k++) { ctx.strokeStyle = ["#ffd23f", "#5af0ff", "#ffffff"][k]; ctx.lineWidth = Math.max(1, 1.4 * z); ctx.beginPath(); ctx.ellipse(x, y - k * 5 * z, (26 - k * 6) * z, (8 - k * 1.6) * z, 0, 0, 6.283); ctx.stroke(); } } } }
    function vidaLenta(ctx, pant, W, H, z, zp, t, SF) {
      const h = horaAhora(), fr = franja(), A = faseAtaque(), fuera = (x, y, m = 80) => x < -m || y < -m || x > W + m || y > H + m, u = Math.max(0.6, zp);
      const spr = (S, x, y, k) => ctx.drawImage(S.cv, Math.round(x - S.ax * k), Math.round(y - S.ay * k), Math.round(S.cv.width * k), Math.round(S.cv.height * k));
      // 1) la obra del día: andamios que se van quitando de abajo arriba y un cartel con lo que lleva
      const pg = progresoObra();
      for (const o of enObras) {
        if (pg >= 1) continue;
        const [a, b, c, d] = caja(o), [x0, y0] = pant(o.x + a - 3, o.y + b - 6), [x1, y1] = pant(o.x + c + 3, o.y + d); if (fuera(x0, y0, 200)) continue;
        if (!o.viva) andamio(ctx, x0, y0, x1, y1, z, pg); tapa((x0 + x1) / 2, y1, x1 - x0, y1 - y0);
        if (z >= 0.8) cartel(ctx, (x0 + x1) / 2, y0 - 2, `🏗️ ${Math.round(pg * 100)} %`, z, pg);
      }
      // 2) la leña del barrio: se amontona de 8 a 21 (en pirámide) y por la noche se gasta en la hoguera
      const lena = h < 21 ? Math.max(0, Math.min(12, Math.floor((h - 8) * 0.95))) : 0, P = LUGARES.palacio;
      if (lena && zp >= 0.9) { const filas = [4, 3, 3, 2]; let i = 0; for (let f = 0; f < filas.length && i < lena; f++) for (let c2 = 0; c2 < filas[f] && i < lena; c2++, i++) { const [x, y] = pant(P.x - 92 + c2 * 5.2 + f * 2.6, P.y + 15 - f * 2.4); if (!fuera(x, y)) tronco(ctx, x, y, u); } }
      // 3) hoguera en las plazas a la hora de comer y en la fiesta
      if (zp < 0.9) for (const [a, b] of fogatas()) { const [x, y] = pant(a, b); if (!fuera(x, y)) hoguera(ctx, x, y, u, t, fr === "fiesta"); } // de cerca va con la gente, por orden de altura (quien pasa por delante, la tapa)
      if (NIVEL_PUEBLO >= 3 && zp >= 0.9) transito(ctx, pant, zp, z, t, fuera);
      // 4) los mercaderes (caravanas(), más arriba) se pintan con la gente; aquí, solo su cartel
      for (const C of caravanas()) { const [x, y] = pant(C.x, C.y); if (!fuera(x, y) && !C.anda && z >= 1.6) cartel(ctx, x, y - (C.puesto ? 30 : 36) * z, C.puesto ? `${C.cara === "dia" ? "☀️" : "🌙"} Mercader · ${C.queda > 30 ? "abierto" : "recoge el puesto"}` : "🧺 Corral del mercader", z * 0.8, null); }
      // 5) la granja: brota de madrugada, crece por la mañana, madura por la tarde, se cosecha de 17:30 a 20 y queda arada
      if (zp >= 0.9) for (const o of obras) {
        if (o.tipo !== "granja" || (enObras.includes(o) && pg < 1)) continue;
        const [gx, gy] = pant(o.x, o.y); if (fuera(gx, gy, 260 * z / 2.6)) continue;
        const cosechadas = h >= 17.5 && h < 20 ? Math.floor((h - 17.5) / 2.5 * 36) : h >= 20 ? 36 : 0;
        const alto = h < 7 ? 1 : h < 12 ? 1 + (h - 7) / 5 * 2 : h < 17.5 ? 3 + (h - 12) / 5.5 * 2 : 5;
        for (let f = 0; f < 4; f++) for (let k = 0; k < 9; k++) {
          const i = f * 9 + k, [x, y] = pant(o.x - 30 + k * 6, o.y - 10 + f * 7), zz = z;
          ctx.fillStyle = "#7a5a32"; ctx.fillRect(x, y - zz, 5 * zz, 5 * zz); ctx.fillStyle = "#5a3e20"; ctx.fillRect(x, y + 3 * zz, 5 * zz, zz); // la tierra (tapa lo pintado de fondo)
          if (i < cosechadas) { ctx.fillStyle = "#9a7448"; ctx.fillRect(x + zz, y, 3 * zz, 0.6 * zz); continue; } // recién cosechada: surco
          const hh = alto + (hash3(i, 3, 1, semilla) - 0.5) * 0.6, ver = f % 2 ? "#5fbf4f" : "#8acf3a", osc = f % 2 ? "#3a8a32" : "#5a9a22";
          ctx.fillStyle = "#1a1020"; ctx.fillRect(x + 1.5 * zz, y - hh * zz - 0.5 * zz, 2 * zz, hh * zz + 0.5 * zz);
          ctx.fillStyle = osc; ctx.fillRect(x + 2 * zz, y - hh * zz, zz, hh * zz); ctx.fillStyle = ver; ctx.fillRect(x + 2 * zz, y - hh * zz, 0.5 * zz, hh * zz);
          if (hh > 2.2) { ctx.fillStyle = ver; ctx.fillRect(x + 0.8 * zz, y - hh * 0.6 * zz, 1.2 * zz, 0.8 * zz); ctx.fillStyle = osc; ctx.fillRect(x + 3 * zz, y - hh * 0.45 * zz, 1.2 * zz, 0.8 * zz); }
          if (h >= 14 && h < 20) { ctx.fillStyle = f % 2 ? "#ff8a2a" : "#ffd23f"; ctx.fillRect(x + 1.6 * zz, y - hh * zz - 1.2 * zz, 1.8 * zz, 1.4 * zz); ctx.fillStyle = "#fff4c0"; ctx.fillRect(x + 1.6 * zz, y - hh * zz - 1.2 * zz, 0.6 * zz, 0.5 * zz); } // el fruto, ya maduro
        }
        if (cosechadas) { const n = Math.min(6, Math.ceil(cosechadas / 6)); for (let c2 = 0; c2 < n; c2++) { const [x, y] = pant(o.x + 14 + (c2 % 3) * 5, o.y + 12 - Math.floor(c2 / 3) * 3); spr(spriteCesto(), x + 2 * zp, y, zp); } } // cestos llenos junto al granero
      }
      // 6) la bandera del Explorador donde ha encontrado algo (desde que llega hasta medianoche)
      const V = viaje();
      if (V && (V.fase === "explora" || V.fase === "vuelta" || V.fase === "cuenta")) {
        const [x, y] = pant(V.sitio.x + 10, V.sitio.y - 4); if (!fuera(x, y)) {
          ctx.fillStyle = "rgba(10,6,24,.35)"; ctx.fillRect(x - u, y, 5 * u, 1.2 * u); ctx.fillStyle = "#1a1020"; ctx.fillRect(x - 0.4 * u, y - 14 * u, 1.8 * u, 14 * u); ctx.fillStyle = "#c08a4a"; ctx.fillRect(x, y - 14 * u, u, 14 * u);
          const ond = Math.sin(t * 4) * u; ctx.fillStyle = "#1a1020"; ctx.fillRect(x + u, y - 14 * u, 8 * u, 5.4 * u + ond); ctx.fillStyle = "#c42a3f"; ctx.fillRect(x + u, y - 13.6 * u, 7.4 * u, 4.6 * u + ond); ctx.fillStyle = "#ff6a7a"; ctx.fillRect(x + u, y - 13.6 * u, 7.4 * u, u);
          ctx.fillStyle = "#ffd23f"; ctx.fillRect(x + 4 * u, y - 12.2 * u + ond / 2, 1.6 * u, 1.6 * u);
          if (z >= 1.2) cartel(ctx, x + 4 * u, y - 15 * u, `🚩 ${V.hallazgo[0].toUpperCase()}${V.hallazgo.slice(1)}`, z, null);
        }
      }
      // 8) ventanas: de día, cristal oscuro; al anochecer se encienden y a medianoche se apagan casi todas
      if (zp >= 0.9 && NIVEL_PUEBLO < 2) for (const o of obras) { // (desde la era del pueblo, cada casa trae sus ventanas)
        const v = o.tipo === "cabana" ? [4, -8] : /^casa_(dia|noche)$/.test(o.tipo) ? [4, -9] : null; if (!v) continue;
        const [x, y] = pant(o.x + v[0], o.y + v[1]); if (fuera(x, y)) continue;
        const hz = hash3(o.x | 0, o.y | 0, 50, semilla), noche = h >= 19 || h < 7.5, despierto = h >= 19 ? h < 23.5 + hz : h < 1 + hz * 1.5 || h >= 6.5 + hz;
        const enc = noche && (despierto || hz < 0.12); // alguno no puede dormir
        ctx.fillStyle = enc ? "#ffe07a" : "#2a3040"; ctx.fillRect(x, y, 3 * z, 3 * z); ctx.fillStyle = enc ? "#fff6c8" : "#4a5468"; ctx.fillRect(x, y, 1.2 * z, 1.2 * z);
        ctx.fillStyle = "#3a2a20"; ctx.fillRect(x + 1.3 * z, y, 0.4 * z, 3 * z); // el marco
        if (enc) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5; const rr = 9 * z; ctx.drawImage(halo("#ffcf5a"), x + 1.5 * z - rr, y + 1.5 * z - rr, rr * 2, rr * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
      }
      // 9) charcos después de la lluvia (se secan en 3 h)
      const C = clima();
      if (C.charcos > 0.02 && zp >= 0.9) for (const L of LUGARES_T) for (let i = 0; i < 9; i++) {
        const a = hash3(i, L.tx | 0, 60, semilla) * 6.283, d = 20 + hash3(i, L.ty | 0, 61, semilla) * 140, wx = L.tx * T + Math.cos(a) * d, wy = L.ty * T + Math.sin(a) * d * 0.6;
        if (!andable(envolver(wx, PW), wy)) continue; const [x, y] = pant(wx, wy); if (fuera(x, y)) continue;
        const w = (6 + (i % 3) * 3) * z * C.charcos; ctx.globalAlpha = 0.55 * C.charcos; ctx.fillStyle = "#3a5a8a"; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.35, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#9fc8ff"; ctx.fillRect(x - w * 0.4, y - w * 0.1, w * 0.35, Math.max(1, z * 0.5)); ctx.globalAlpha = 1;
      }
      // 10) la estrella fugaz de esta noche: el cráter brilla desde que cae; la de ayer ya tiene su observatorio
      if (hora == null) {
        const E1 = estrella(), E0 = estrella(new Date(Date.now() - 864e5));
        if (h >= E1.h0 + 1 / 60) { const [x, y] = pant(E1.x, E1.y); if (!fuera(x, y)) { const pulso = 0.6 + 0.3 * Math.sin(t * 3);
          ctx.fillStyle = "rgba(10,6,24,.5)"; ctx.beginPath(); ctx.ellipse(x, y, 12 * z, 5 * z, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = "#3a2a4a"; ctx.beginPath(); ctx.ellipse(x, y - z, 9 * z, 3.6 * z, 0, 0, 6.283); ctx.fill();
          ctx.fillStyle = "#7af0ff"; ctx.fillRect(x - 2 * z, y - 3 * z, 4 * z, 3 * z); ctx.fillStyle = "#e8fdff"; ctx.fillRect(x - z, y - 3 * z, 1.5 * z, 1.5 * z);
          ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = pulso; const rr = 30 * z; ctx.drawImage(halo("#7af0ff"), x - rr, y - 2 * z - rr, rr * 2, rr * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
          if (z >= 1.2) cartel(ctx, x, y - 8 * z, "☄️ Cayó una estrella", z, null); } }
        { const [x, y] = pant(E0.x, E0.y); if (!fuera(x, y)) { // el observatorio de la estrella de ayer
          ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.fillRect(x - 9 * z, y + z, 22 * z, 2 * z); spr(spriteObservatorio(), x, y + 2 * z, z);
          if (z >= 1.6) cartel(ctx, x + z, y - 17 * z, "🔭 Observatorio de la estrella de ayer", z, null); } }
      }
      // 11) globos del cumpleaños (de 12 a 21) sobre la puerta del cumpleañero
      if (hora == null && h >= 12 && h < 21) for (const q of gente) if (q.cumple) { const [x, y] = pant(q.casa[0], q.casa[1] - 10); if (fuera(x, y)) continue;
        ["#ff4a5a", "#ffd23f", "#3fa0ff", "#5fd86a"].forEach((c, i) => { const bx = x + (i - 1.5) * 4 * u + Math.sin(t * 1.5 + i) * u, by = y - (14 + (i % 2) * 3) * u;
          ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = Math.max(1, u * 0.3); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx, by + 2.5 * u); ctx.stroke();
          ctx.fillStyle = "#1a1020"; ctx.beginPath(); ctx.ellipse(bx, by, 2.4 * u, 3 * u, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(bx, by, 2 * u, 2.6 * u, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(bx - u, by - 1.6 * u, 0.8 * u, 0.8 * u); });
        if (z >= 1.2) cartel(ctx, x, y - 20 * u, `🎂 ${q.nombre} cumple ${q.cumple} días aquí`, z, null); }
      // 12) cada cabaña con lo suyo: banderín del rango de su dueño y humo de la chimenea al desayunar y al anochecer
      if (zp >= 0.9 && NIVEL_PUEBLO < 2) for (const o of obras) { if (o.tipo !== "cabana" || !o.dueno) continue; const [x, y] = pant(o.x, o.y); if (fuera(x, y)) continue;
        const d = gente.find((q) => q.nombre === o.dueno), rg = d?.rango || 0;
        ctx.fillStyle = "#1a1020"; ctx.fillRect(x - 6 * z, y - 16 * z, 3 * z, 5 * z); ctx.fillStyle = "#8a6a4a"; ctx.fillRect(x - 5.6 * z, y - 15.6 * z, 2.2 * z, 4.6 * z); ctx.fillStyle = "#b08e62"; ctx.fillRect(x - 5.6 * z, y - 15.6 * z, 0.8 * z, 4.6 * z); // chimenea
        if ((h >= 7 && h < 9.5) || (h >= 19 && h < 23)) humo(ctx, x + (NIVEL_PUEBLO < 3 ? 6 : -4.5) * z, y - (NIVEL_PUEBLO < 3 ? 31 : 16) * z, u * 0.6, t + o.x, 4);
        if (rg >= 1) { const col = ["", "#c0c4cc", "#c42a3f", "#cd7f32", "#dde0ea", "#ffd23f", "#ffd23f"][Math.min(6, rg)], ond = Math.sin(t * 3 + o.x) * 0.6 * z;
          ctx.fillStyle = "#3a2a20"; ctx.fillRect(x + 6 * z, y - 20 * z, 0.8 * z, 9 * z); ctx.fillStyle = col; ctx.fillRect(x + 6.8 * z, y - 20 * z, 4 * z, 2.6 * z + ond); }
      }
      // 13) pescadores: salen en barca a las 7, faenan, vuelven a las 12 y por la tarde venden en el puerto
      if (zp >= 0.9 && hora == null) { const ub = u * 1.7, B = barcas(); for (let i = 0; i < B.length; i++) { const b = B[i], fuera0 = h >= 7 && h < 12.5;
        const ida = Math.min(1, Math.max(0, (h - 7) / 1)), vuelta = Math.min(1, Math.max(0, (h - 11.5) / 1)), k = fuera0 ? ida * (1 - vuelta) : 0;
        const wx = b.x0 + (b.x1 - b.x0) * k + (k >= 1 ? Math.sin(t * 0.2 + i) * 10 : 0), wy = b.y0 + (b.y1 - b.y0) * k + Math.sin(t * 1.3 + i) * 1.2, [x, y] = pant(wx, wy); if (fuera(x, y)) continue;
        ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.beginPath(); ctx.ellipse(x, y + ub, 9 * ub, 2 * ub, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#1a1020"; ctx.fillRect(x - 8.5 * ub, y - 3.5 * ub, 17 * ub, 4 * ub); ctx.fillStyle = "#8a5a2a"; ctx.fillRect(x - 8 * ub, y - 3 * ub, 16 * ub, 3 * ub); ctx.fillStyle = "#c08a4a"; ctx.fillRect(x - 8 * ub, y - 3 * ub, 16 * ub, ub); // casco
        ctx.fillStyle = "#3a2a20"; ctx.fillRect(x, y - 14 * ub, ub, 11 * ub); ctx.fillStyle = "#f2ead2"; ctx.beginPath(); ctx.moveTo(x + ub, y - 13 * ub); ctx.lineTo(x + 7 * ub, y - 5 * ub); ctx.lineTo(x + ub, y - 5 * ub); ctx.fill(); ctx.fillStyle = "#c8bfa6"; ctx.fillRect(x + ub, y - 6 * ub, 5 * ub, ub); // vela
        ctx.fillStyle = "#2f4f7f"; ctx.fillRect(x - 5 * ub, y - 7 * ub, 3 * ub, 4 * ub); ctx.fillStyle = "#e0b48c"; ctx.fillRect(x - 5 * ub, y - 9 * ub, 3 * ub, 2 * ub); ctx.fillStyle = "#e8c070"; ctx.fillRect(x - 6 * ub, y - 10 * ub, 5 * ub, ub); // el pescador
        if (k >= 1 && Math.sin(t * 0.8 + i * 2) > 0.6) { ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = Math.max(1, ub * 0.4); ctx.beginPath(); ctx.moveTo(x - 3 * ub, y - 9 * ub); ctx.quadraticCurveTo(x - 14 * ub, y - 16 * ub, x - 18 * ub, y); ctx.stroke(); } }
        if (h >= 16 && h < 19.5 && B.length) { const P = LUGARES.puerto, [x, y] = pant(P.x + 24, P.y + 30); if (!fuera(x, y)) { ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.fillRect(x - 13 * ub, y + ub, 28 * ub, 2 * ub); spr(spritePuesto(), x, y + 2 * ub, ub); if (z >= 1.2) cartel(ctx, x, y - 22 * ub, "🐟 Mercado de pescado", z, null); } } }
      // 14) el visitante misterioso: los sábados de 16 a 19 aterriza una nave rara junto a las Ruinas y su piloto da una vuelta
      if (hora == null && new Date().getDay() === 6 && h >= 16 && h < 19) { const R = LUGARES.ruinas, [x, y] = pant(R.x + 60, R.y + 40); if (!fuera(x, y, 200)) {
        ctx.fillStyle = "rgba(10,6,24,.4)"; ctx.beginPath(); ctx.ellipse(x, y + 2 * z, 18 * z, 4 * z, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#1a1020"; ctx.beginPath(); ctx.ellipse(x, y - 6 * z, 17 * z, 6 * z, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = "#5a6a7a"; ctx.beginPath(); ctx.ellipse(x, y - 6 * z, 16 * z, 5 * z, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#a8b8c8"; ctx.beginPath(); ctx.ellipse(x - 3 * z, y - 8 * z, 10 * z, 2 * z, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = "#7af0ff"; ctx.beginPath(); ctx.arc(x, y - 10 * z, 6 * z, Math.PI, 0); ctx.fill(); ctx.fillStyle = "#e8fdff"; ctx.fillRect(x - 3 * z, y - 14 * z, 2 * z, 2 * z);
        for (let k = 0; k < 5; k++) { ctx.fillStyle = Math.floor(t * 4 + k) % 5 === 0 ? "#ff4aff" : "#5a2a6a"; ctx.fillRect(x + (-12 + k * 6) * z, y - 4 * z, 2 * z, 1.4 * z); }
        const vx = R.x + 60 + Math.sin(t * 0.15) * 40, vy = R.y + 52 + Math.cos(t * 0.11) * 14, [px, py] = pant(vx, vy); VISITANTE.dir = Math.cos(t * 0.15) > 0 ? 1 : -1; VISITANTE.fase = t; sprite(ctx, VISITANTE, px, py, zp);
        if (z >= 1.2) cartel(ctx, x, y - 20 * z, "🛸 Ha llegado alguien… ¿quién será?", z, null); } }
      // 15) boda en la capilla (o en la plaza): alfombra, arco de flores, pétalos y corazones
      if (BODA && hora == null && h >= 16 && h < 21) { const [x, y] = pant(ALTAR.x, ALTAR.y); if (!fuera(x, y)) { const R = (a, b, w, h2, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h2 * z)); };
        R(-5, 2, 10, 24, "#7a1430"); R(-4, 2, 8, 24, "#c02848"); R(-4, 2, 1, 24, "#ffd23f"); R(3, 2, 1, 24, "#ffd23f"); for (const b of [8, 16, 24]) for (const a of [-11, 8]) { R(a, b - 5, 4, 6, "#1a1020"); R(a + 0.6, b - 4, 2.8, 4, "#f4ead4"); R(a, b - 8, 4, 3.4, b === 16 ? "#ff8ac0" : "#ffffff"); R(a + 1, b - 9, 1.4, 1.4, "#ffd23f"); }
        for (let k = 0; k <= 26; k++) { const a = Math.PI + k / 26 * Math.PI, px = Math.cos(a) * 15, py = Math.sin(a) * 19 + 1; R(px - 1.8, py - 1.8, 4.6, 4.6, "#1a1020"); } for (let k = 0; k <= 26; k++) { const a = Math.PI + k / 26 * Math.PI, px = Math.cos(a) * 15, py = Math.sin(a) * 19 + 1; R(px - 1.2, py - 1.2, 3.4, 3.4, k % 3 ? "#4f9a5a" : ["#ff6a9a", "#ffffff", "#ffd23f"][(k / 3 | 0) % 3]); R(px - 0.6, py - 0.8, 1.2, 1.2, k % 3 ? "#8fd07a" : "#ffffff"); }
        for (let k = 0; k < 16; k++) { const q = (t * 0.16 + hash3(k, 1, 361, 1)) % 1, a = (hash3(k, 2, 361, 1) - 0.5) * 54 + Math.sin(t * 2 + k) * 2, b = -34 + q * 56; ctx.globalAlpha = Math.min(1, (1 - q) * 3); R(a, b, 1.4, 1, ["#ff9ac0", "#ffffff", "#ffd0e0"][k % 3]); } ctx.globalAlpha = 1;
        if (h >= 18 && h < 20) for (let k = 0; k < 3; k++) { const q = (t * 0.35 + k / 3) % 1, a = Math.sin(t + k * 2) * 6 - 2, b = -14 - q * 20; ctx.globalAlpha = 1 - q; R(a, b, 2, 2, "#ff4a7a"); R(a + 3, b, 2, 2, "#ff4a7a"); R(a, b + 1, 5, 2, "#ff4a7a"); R(a + 1, b + 3, 3, 1, "#ff4a7a"); R(a + 2, b + 4, 1, 1, "#ff4a7a"); } ctx.globalAlpha = 1;
        if (z >= 1.2) cartel(ctx, x, y + 38 * z, `💍 Boda de ${BODA[0].nombre} y ${BODA[1].nombre}`, z, null); } }
      if (zp >= 0.9) { cementerio(ctx, pant, W, H, z, true); memoria(ctx, pant, W, H, z, u, t); }
      // 16) las casas del barrio se levantan a lo largo del día: estacas y montón de tablas el primer día, paredes tabla a tabla y tejado el segundo
      if (zp >= 0.9 && hora == null) { const ut = Math.max(0, Math.min(1, (h - 9) / 11)); for (const o of obras) {
        if (o.tipo !== "cimientos" && o.tipo !== "casa_obra") continue; const [x, y] = pant(o.x, o.y); if (fuera(x, y)) continue; tapa(x + 4 * z, y + 5 * z, 44 * z, 30 * z); ctx.save(); ctx.translate(x, y + z); ctx.scale(1.38, 1.38); ctx.translate(-x, -y);
        const tablas = o.tipo === "cimientos" ? Math.round(8 * (1 - ut * 0.4)) : Math.round(8 * (1 - ut)); // el montón baja según las usan
        for (let k = 0; k < tablas; k++) { const tx = x + (11 + (k % 2) * 1) * z, ty = y + (2 - Math.floor(k / 2) * 1.3) * z; ctx.fillStyle = "#1a1020"; ctx.fillRect(tx - 0.3 * z, ty - 1.6 * z, 5.6 * z, 1.9 * z); ctx.fillStyle = k % 2 ? "#c08a4a" : "#a8743a"; ctx.fillRect(tx, ty - 1.3 * z, 5 * z, 1.3 * z); ctx.fillStyle = "#e0b070"; ctx.fillRect(tx, ty - 1.3 * z, 5 * z, 0.4 * z); }
        if (o.tipo === "cimientos") { // estacas con cuerda y la primera hilera de tablas en la tarde
          [[-11, 3], [9, 3], [-11, -7], [9, -7]].forEach(([a, b]) => { ctx.fillStyle = "#5a3a20"; ctx.fillRect(x + a * z, y + (b - 4) * z, z, 4 * z); ctx.fillStyle = "#e8d8b0"; ctx.fillRect(x + a * z, y + (b - 4) * z, z, 0.6 * z); });
          ctx.strokeStyle = "rgba(255,240,200,.7)"; ctx.lineWidth = Math.max(1, 0.4 * z); ctx.strokeRect(x - 10.5 * z, y - 10 * z, 20 * z, 9 * z);
          const R = (a, b, w, h2, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h2 * z)); };
          const suelo2 = Math.floor(Math.min(1, ut / 0.35) * 9); for (let k = 0; k < suelo2; k++) { R(-9 + k * 2, -2, 2, 4, k % 2 ? "#c08a4a" : "#b07a3e"); R(-9 + k * 2, -2, 2, 0.6, "#e0b070"); } // 9-13 h: la tarima, tabla a tabla
          const post = Math.min(1, Math.max(0, (ut - 0.3) / 0.25)) * 9; if (post > 0) for (const a of [-9, -3.5, 2, 7.5]) { R(a - 0.4, -2 - post, 2.2, post + 0.4, "#2a1a10"); R(a, -2 - post, 1.4, post, "#a8743a"); R(a, -2 - post, 0.5, post, "#e0b070"); } // 12-15 h: los postes
          if (ut > 0.55) { R(-9.4, -11.6, 18.8, 1.8, "#2a1a10"); R(-9, -11.3, 18 * Math.min(1, (ut - 0.55) / 0.12), 1.2, "#c08a4a"); } // el travesaño
          const pared = Math.floor(Math.max(0, (ut - 0.68) / 0.32) * 4); for (let k = 0; k < pared; k++) { R(-9, -2.2 - (k + 1) * 1.7, 18, 1.6, k % 2 ? "#a8743a" : "#b88448"); R(-9, -2.2 - (k + 1) * 1.7, 18, 0.4, "#d9a862"); } if (pared) R(-2, -2.2 - pared * 1.7, 4, pared * 1.7, "#2a1a10"); // 16-20 h: las primeras hileras, con el hueco de la puerta
        } else { // casa_obra: las paredes suben de 7 a 10 y luego el tejado se cubre teja a teja
          const KO = o.fila ? claveCasa(o.x, o.y) : null, vo = KO ? (KO.v5 + (KO.q % 7 === 0 ? 5 : 0)) % 6 : -1, alT = [16, 12, 15, 0, 0, 10][vo] ?? 11; // cada obra tiene su altura (la de troncos y la de la lona ya llevan cubierta)
          const filas = vo >= 0 ? 0 : Math.min(3, Math.floor(ut * 6)); for (let f = 0; f < filas; f++) { ctx.fillStyle = f % 2 ? "#b08e62" : "#a8865a"; ctx.fillRect(x - 8 * z, y - (8 + f) * z, 16 * z, z); ctx.fillStyle = "#8a6a4a"; ctx.fillRect(x + 8 * z, y - (8 + f) * z, 4 * z, z); }
          if (ut > 0.5 && alT) { const tej = Math.floor((ut - 0.5) * 2 * 16); for (let k = 0; k < tej; k++) { ctx.fillStyle = k % 3 ? "#8a3f2a" : "#a84f32"; ctx.fillRect(x + (-8 + (k % 8) * 2.5) * z, y - (alT + Math.floor(k / 8) * 2) * z, 2.4 * z, 2 * z); } }
          if (vo < 0 && ut > 0 && ut < 1) { ctx.fillStyle = "#6a4a2a"; ctx.fillRect(x - 10 * z, y - 12 * z, 0.8 * z, 12 * z); ctx.fillRect(x + 10 * z, y - 12 * z, 0.8 * z, 12 * z); ctx.fillRect(x - 10 * z, y - 12 * z, 21 * z, 0.6 * z); } // andamio
        }
        ctx.restore(); if (z >= 6) cartel(ctx, x, y - 28 * z, `🔨 ${o.dueno}`, z, ut); // corto, para que no se pisen en la fila; el detalle sale al tocarla
      } }
      // 17) la forja: chispas al martillear (de día) y la boca roja de noche; la campana de la capilla a las 12 y a las 21
      if (forjaO() && zp >= 0.9) { const [x, y] = pant(forjaO().x + 17, forjaO().y - 4); if (!fuera(x, y)) { humo(ctx, x - 12 * z, y - 44 * z, u * 0.7, t, 5);
        if (fr === "trabajo" && Math.sin(t * 5) > 0.3) for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (hash3(k, Math.floor(t * 5), 1, 1) - 0.5) * 2.4, d = (t * 5 % 1) * 8 * z; ctx.fillStyle = k % 2 ? "#ffd23f" : "#ff8a2a"; ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.9 * z, 0.9 * z); } } }
      if (capillaO() && hora == null) { const dm = Math.min(Math.abs(h - 12), Math.abs(h - 21)) * 60; if (dm < 2) { const [x, y] = pant(capillaO().x, capillaO().y - 38); if (!fuera(x, y)) {
        for (let k = 0; k < 3; k++) { const rr = ((t * 0.8 + k / 3) % 1) * 22 * z; ctx.strokeStyle = `rgba(255,220,120,${1 - rr / (22 * z)})`; ctx.lineWidth = Math.max(1, 0.6 * z); ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.stroke(); }
        if (z >= 1.2) cartel(ctx, x, y - 10 * z, "🔔 ¡Dong, dong!", z, null); } } }
      // 19) molino: aspas que giran (más rápido con bruma o lluvia); panadería con humo y olor por la mañana; taberna con música de noche
      // la industria en marcha: material avanzando por la cinta, la máquina trabajando y el contador del montón
      for (const o of obras) { const I = INDUSTRIA[o.tipo]; if (!I || zp < 0.9 || (enObras.includes(o) && pg < 1)) continue; const [x0, y0] = pant(o.x, o.y); if (fuera(x0, y0, 80 * z) && !I.drones) continue;
        for (let k = 0; k < 7; k++) { const ph = (t * 0.12 + k / 7) % 1, [x, y] = pant(o.x + 16 + ph * 34, o.y - 6); ctx.fillStyle = "#120c20"; ctx.fillRect(x - 1.6 * z, y - 1.6 * z, 3.2 * z, 3.2 * z); ctx.fillStyle = I.col; ctx.fillRect(x - 1.2 * z, y - 1.2 * z, 2.4 * z, 2.4 * z); ctx.fillStyle = I.brillo; ctx.fillRect(x - 1.2 * z, y - 1.2 * z, z, z); }
        if (o.tipo === "extractor") { const [x, y] = pant(o.x, o.y - 6 - Math.abs(Math.sin(t * 2.2)) * 10); ctx.fillStyle = "#120c20"; ctx.fillRect(x - 2.6 * z, y - 2.6 * z, 5.2 * z, 5.2 * z); ctx.fillStyle = "#e8ecf4"; ctx.fillRect(x - 2 * z, y - 2 * z, 4 * z, 4 * z); ctx.fillStyle = "#8a94a8"; ctx.fillRect(x, y - 2 * z, 2 * z, 4 * z); }
        if (o.tipo === "cantera") { const [x, y] = pant(o.x + 18, o.y - 26 + Math.sin(t * 0.8) * 1.5); ctx.fillStyle = "#3a3020"; ctx.fillRect(x - 0.5 * z, y - 10 * z, z, 10 * z); }
        if (!I.de) for (let k = 0; k < 3; k++) { const ph = (t * 0.5 + k / 3) % 1, dx = o.tipo === "mina" ? 0 : o.tipo === "aserradero" ? -3 : 50, [x, y] = pant(o.x + dx + Math.sin(k * 3 + t) * 3, o.y - 6 - ph * 10); ctx.globalAlpha = 0.35 * (1 - ph); ctx.fillStyle = o.tipo === "aserradero" ? "#e0b070" : "#d8d0c4"; ctx.fillRect(x - z, y - z, 2 * z, 2 * z); } ctx.globalAlpha = 1; // polvo / serrín
        if (I.de) fabrica(ctx, pant, o, I, x0, y0, z, t);
        if (z >= 1.4) cartel(ctx, x0 + 30 * z, y0 - (I.cartel || (o.tipo === "extractor" ? 68 : 52)) * z, `${I.i} ${cantidadDe(o).toLocaleString("es-ES")} ${I.de ? "" : "de "}${I.rec}`, z, null);
      }
      { const MO = obraDe("molino"); if (MO && zp >= 0.9) { const [x, y] = pant(MO.x, MO.y - 37); if (!fuera(x, y)) { const C2 = clima(), vel = C2.tipo ? 1.6 : 0.6, a0 = t * vel;
        for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a); ctx.save(); ctx.translate(x, y); ctx.rotate(a);
          ctx.fillStyle = "#1a1020"; ctx.fillRect(-0.6 * z, -0.6 * z, 23 * z, 1.8 * z); ctx.fillStyle = "#6a4a2a"; ctx.fillRect(0, -0.3 * z, 22 * z, 1.2 * z);
          ctx.fillStyle = "#f2ead2"; ctx.fillRect(4 * z, 0.9 * z, 17 * z, 4.6 * z); ctx.fillStyle = "#c8bfa6"; for (let q = 0; q < 6; q++) ctx.fillRect((5 + q * 2.8) * z, 0.9 * z, 0.4 * z, 4.6 * z); ctx.restore(); }
        ctx.fillStyle = "#3a2a20"; ctx.fillRect(x - 1.5 * z, y - 1.5 * z, 3 * z, 3 * z); } } }
      { const PA = obraDe("panaderia"); if (PA && zp >= 0.9 && panLista()) { const [x, y] = pant(PA.x - 3, PA.y - 46); if (!fuera(x, y)) { if (h >= 5 && h < 13) { humo(ctx, x, y, u * 0.7, t, 6); if (z >= 1.4 && h >= 7 && h < 10) cartel(ctx, x, y - 6 * z, "🍞 Pan recién hecho", z, null); } } } }
      { const TA = obraDe("taberna"); if (TA && zp >= 0.9 && hora == null && (h >= 20 || h < 1.5)) { const [x, y] = pant(TA.x, TA.y - 54); if (!fuera(x, y)) {
        ctx.font = `${Math.round(Math.max(12, 6 * z))}px sans-serif`; ctx.textAlign = "center"; for (let k = 0; k < 4; k++) { const f = (t * 0.4 + k / 4) % 1; ctx.globalAlpha = 1 - f; ctx.fillText(k % 2 ? "🎵" : "🎶", x + Math.sin(f * 6 + k) * 8 * z, y - f * 22 * z); } ctx.globalAlpha = 1;
        if (z >= 1.4) cartel(ctx, x, y - 26 * z, "🍺 Taberna abierta", z, null);
        if (h >= 0 && h < 1.5) { const f = (t * 0.05) % 1, bx = TA.x + 20 + f * 120, by = TA.y + 14 + Math.sin(f * 40) * 6, [px, py] = pant(bx, by); BORRACHO.dir = 1; BORRACHO.fase = t; BORRACHO.estado = "anda"; ctx.save(); ctx.translate(px, py); ctx.rotate(Math.sin(t * 3) * 0.25); sprite(ctx, BORRACHO, 0, 0, zp); ctx.restore(); if (zp >= 1.8) bocadillo(ctx, px, py - 17 * zp, "¡Hip! Por el planeta…", zp); } } } }
      // 20) patrulla nocturna: dos imperiales con antorcha dan la vuelta al barrio de 21 a 6
      if (hora == null && (h >= 21 || h < 6) && zp >= 0.9 && (estado.habitantes || []).length >= 5) { const P0 = LUGARES.palacio, RON = ANILLO.slice(0, HECHOS), R = RON.length ? 0 : 150;
        for (let k = 0; k < 2; k++) { let wx, wy; if (RON.length) { const f = ((t * 0.004 + k * 0.5) % 1) * RON.length, i0 = Math.floor(f), a = RON[i0], q = f - i0; wx = a.x + a.bx * q; wy = a.y + a.by * q + 10; }
          else { const a = t * 0.03 + k * Math.PI; wx = P0.x + Math.cos(a) * R * 1.3; wy = P0.y + 20 + Math.sin(a) * R * 0.75; }
          const [x, y] = pant(wx, wy); if (fuera(x, y)) continue; GUARDIA.dir = k ? -1 : 1; GUARDIA.fase = t; GUARDIA.estado = "anda"; sprite(ctx, GUARDIA, x, y, zp);
          ctx.globalCompositeOperation = "lighter"; const rr = 16 * z; ctx.drawImage(halo("#ffb23f"), x + 3 * zp - rr, y - 12 * zp - rr, rr * 2, rr * 2); ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = "#6a4a2a"; ctx.fillRect(x + 3 * zp, y - 12 * zp, zp * 0.8, 5 * zp); ctx.fillStyle = Math.sin(t * 12 + k) > 0 ? "#ffd23f" : "#ff8a2a"; ctx.fillRect(x + 2.6 * zp, y - 13.6 * zp, 1.6 * zp, 1.8 * zp); } }
      // 18) la muralla del barrio: a partir de 12 apuntados la van levantando tramo a tramo, cada día un poco más
      for (const M of muralla()) { const [x, y] = pant(M.x, M.y); if (fuera(x, y)) continue;
        if (M.hoy) { if (M.u > 0) tapa(x + (M.bx * z) / 2, y + Math.max(0, M.by * z) + 2 * z, Math.abs(M.bx * z) + 6 * z, 32 * z);
          if (M.u > 0 && M.u < 1 && z >= 2) cartel(ctx, x, y - 42 * z, `🧱 Muralla · tramo ${M.k + 1} de ${HOY_T} de hoy`, z, M.u); continue; }
        if (M.torre) {
          if (zp >= 1.2) { GUARDIA.dir = 1; GUARDIA.fase = 0; GUARDIA.estado = "quieto"; sprite(ctx, GUARDIA, x - 1 * z, y - 44 * z, zp * 0.9); // metido en la torre: las almenas de delante le tapan de cintura para abajo
            const pr = (a2, b2, w2, h2, c2) => { ctx.fillStyle = c2; ctx.fillRect(Math.round(x + a2 * z), Math.round(y + b2 * z), Math.ceil(w2 * z), Math.ceil(h2 * z)); };
            pr(-9, -44, 18, 3, "#241c38"); pr(-8, -43, 16, 2, "#cfc7e6"); pr(-8, -43, 16, 1, "#e4ddf6");
            for (let k = 0; k < 4; k++) { pr(-9 + k * 5, -46.5, 4, 3.5, "#241c38"); pr(-8 + k * 5, -45.5, 2, 2, "#e4ddf6"); pr(-6 + k * 5, -45.5, 1, 2, "#a59cc2"); } }
          if (A && A.fase === "aviso" && Math.sin(t * 6) > 0) { ctx.font = `${Math.round(Math.max(12, 5 * z))}px sans-serif`; ctx.textAlign = "center"; ctx.fillText("📯", x + 6 * z, y - 50 * z); if (z >= 1.2) cartel(ctx, x, y - 56 * z, A.invasion ? "📯 ¡Alarma! Vienen los aliens" : "📯 ¡Alarma! Vienen bichos", z, null); } if (h >= 20 || h < 7) { ctx.globalCompositeOperation = "lighter"; const rr = 14 * z; ctx.drawImage(halo("#ffb23f"), x - rr, y - 40 * z - rr, rr * 2, rr * 2); ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = "#ffd23f"; ctx.fillRect(x, y - 41 * z, z, 2 * z); } }
      }
      if (zp >= 0.9) campamentoAlien(ctx, pant, W, H, u, t, fuera);
      // 7) ataque de bichos: llegan, pelean en la plaza y se van; luego humo, andamios en lo roto y heridos curándose
      if (A) {
        const L = A.L, n = 7;
        if (A.fase !== "reparar" && !A.invasion) for (let i = 0; i < n; i++) {
          const ang = hash3(i, A.k, 9, semilla) * 6.283, lejos = 260 + hash3(i, A.k, 10, semilla) * 120;
          const llega = A.fase === "aviso" ? 0.15 * A.u : A.u < 0.35 ? 0.15 + 0.85 * (A.u / 0.35) : A.u > 0.8 ? 1 - (A.u - 0.8) / 0.2 : 1;
          const r2 = lejos * (1 - llega) + (26 + (i % 3) * 10) * llega, jit = A.fase === "ataque" && llega >= 1 ? Math.sin(t * 6 + i) * 4 : 0;
          const wx = L.x + Math.cos(ang) * r2 + jit, wy = L.y + 24 + Math.sin(ang) * r2 * 0.6, [x, y] = pant(wx, wy); if (fuera(x, y)) continue;
          if (Date.now() >= Date.parse("2026-12-24T00:00:00+01:00")) { const k2 = ["rastrero", "rastrero", "cazador", "rastrero", "zancudo"][i % 5]; monstruo(ctx, { k: k2, w: RAZAS[k2].w, v: i % 3, fa: i * 0.13, dir: Math.cos(ang) > 0 ? -1 : 1, anda: true, x: 0 }, x, y, u, t); } // avanzadilla de la horda (desde el 24-12; el vídeo del 23 aún enseña los de antes)
          else bicho(ctx, x, y, u * 1.1, t, i, Math.cos(ang) > 0 ? -1 : 1);
          if (A.fase === "ataque" && llega >= 1 && Math.sin(t * 5 + i * 1.7) > 0.85) { ctx.fillStyle = "#fff"; for (let k = 0; k < 4; k++) ctx.fillRect(x + (k - 1.5) * 3 * u, y - 10 * u - (k % 2) * 2 * u, 1.2 * u, 1.2 * u); } // chispazo del golpe
        }
        for (const o of rotasDe(A.lugar)) {
          const [a, b, c, d] = caja(o), [x0, y0] = pant(o.x + a - 2, o.y + b - 4), [x1, y1] = pant(o.x + c + 2, o.y + d); if (fuera(x0, y0, 200)) continue;
          if (A.fase === "ataque" && A.u > 0.4) { humo(ctx, (x0 + x1) / 2, y0, u, t); for (let k = 0; k < 3; k++) { const f = Math.sin(t * 11 + k * 2) * u; ctx.fillStyle = k % 2 ? "#ff5a2a" : "#ffb03a"; ctx.fillRect(x0 + (x1 - x0) * (0.25 + k * 0.25), y0 + (y1 - y0) * 0.5 - 3 * u - f, 1.6 * u, 3 * u + f); } }
          if (A.fase === "reparar") { if (A.u < 0.5) humo(ctx, (x0 + x1) / 2, y0, u, t, 3); andamio(ctx, x0, y0, x1, y1, z, A.u); if (z >= 0.8) cartel(ctx, (x0 + x1) / 2, y0 - 2, `🔨 ${Math.round(A.u * 100)} %`, z, A.u, "#3fd17a"); }
        }
        if (A.fase === "ataque" && z >= 0.6) { const [x, y] = pant(L.x, L.y - 76); cartel(ctx, x, y, A.invasion ? "👽 ¡La invasión!" : `⚔️ ¡Ataque en ${A.nombre}!`, Math.max(z, 2.4), null); }
        if (A.fase === "reparar" && A.u < 0.97) { const [x, y] = pant(L.x - 17, L.y + 50); if (!fuera(x, y)) { ctx.fillStyle = "#1a1020"; ctx.fillRect(x - 9 * u, y - 2 * u, 18 * u, 4 * u); ctx.fillStyle = "#f0ece0"; ctx.fillRect(x - 8.5 * u, y - 1.6 * u, 17 * u, 3 * u); ctx.fillStyle = "#c42a3f"; ctx.fillRect(x - 1 * u, y - 1.6 * u, 2 * u, 3 * u); } } // la manta de los heridos
      }
    }
    // ── lo que el mundo recuerda: senderos pisados, cicatrices de los ataques, monumentos y el museo del Explorador ──
    const fueraP = (x, y, W, H, m = 60) => x < -m || y < -m || x > W + m || y > H + m;
    function dentroDeObra(x, y) { for (const o of obras) if (Math.abs(distX(x, o.x, PW)) < 12 && y > o.y - 18 && y < o.y + 5) return true; return false; }
    function cicatrices() { // los ataques de ayer y anteayer dejan el suelo quemado; anteayer ya con hierba encima
      const out = []; if (hora != null) return out;
      for (const atras of [0, 1, 2]) { const d = new Date(Date.now() - atras * 864e5), k = claveDia(d), prueba = atras === 0 && estado.ataque_prueba;
        if (!prueba && ((estado.habitantes || []).length < UMBRAL_ATAQUE || d.getDay() === 0)) continue;
        const h0 = prueba?.hora ?? 10 + Math.floor(hash3(k, 1, 7, semilla) * 32) / 4; if (atras === 0 && horaDe() < h0 + 0.67) continue;
        const L = LUGARES[prueba?.lugar || ["dia", "noche", "palacio"][Math.floor(hash3(k, 2, 7, semilla) * 3)]]; out.push({ L, k, hierba: atras === 2 ? 1 : atras === 1 ? 0.4 : 0 }); }
      return out;
    }
    function hallazgosHasta() { const out = [], hoy = Number(estado.dia) || 1; for (let i = 1; i < Math.min(hoy, 13); i++) { const k = claveDia(new Date(Date.now() - i * 864e5)); out.push(HALLAZGOS[Math.floor(hash3(k, 5, 7, semilla) * HALLAZGOS.length)]); } return out; }
    const METAS = [10, 25, 50, 100, 250, 500, 1000];
    // los de hoy se levantan uno detrás de otro de 9 a 20 h del día siguiente al turno; delante, los próximos ya marcados con estacas
    const ritmo = () => { if (hora != null || !HOY_T) return 0; const hoy = new Date().toLocaleDateString("sv-SE"); return estado.ultimo_turno === hoy ? 0 : Math.max(0, Math.min(1, (horaAhora() - 9) / 11)) * HOY_T; };
    const tajo = () => { const q = ritmo(); return q > 0 && q < HOY_T ? ANILLO[HECHOS + Math.floor(q)] : null; }; // el tramo en el que están ahora mismo
    function muralla() { // los tramos ya hechos van pintados en el mapa; aquí, los de hoy y las torres para los guardias
      if (!ANILLO.length) return []; const q = ritmo(); muralla.fin = Math.min(HOY_T, Math.ceil(q)) - 1; // el último empezado enseña su canto
      return [...ANILLO.slice(0, HECHOS).filter((m) => m.torre).map((m) => ({ ...m, u: 1 })), ...(hora == null ? ANILLO.slice(HECHOS, HECHOS + HOY_T).map((m, k) => ({ ...m, u: Math.max(0, Math.min(1, q - k)), hoy: true, k })).filter((m) => m.k < q + 3) : [])];
    }
    const acopio = (m) => { const P0 = LUGARES.palacio, dx = haciaX(P0.x, m.x, PW), dy = P0.y + 60 - m.y, d = Math.hypot(dx, dy) || 1; for (const l of [38, 30, 48, 22]) { const x = envolver(m.x + dx / d * l, PW), y = m.y + dy / d * l; if (andable(x, y)) return [x, y]; } return [m.x, m.y + 14]; }; // el montón de piedra, por dentro
    function pintaObras(ctx, pant, W, H, z, zp) { // debajo de la gente: la muralla de hoy y los edificios que se están levantando
      const u = Math.max(0.6, zp), fu = (x, y) => x < -120 * z || y < -80 * z || x > W + 120 * z || y > H + 120 * z;
      for (const o of enObras) if (o.viva) { const [x, y] = pant(o.x, o.y); if (!fu(x, y)) obraViva(ctx, o, x, y, z); }
      if (zp < 0.9) return; const T0 = tajo();
      if (T0) { const [ax, ay] = acopio(T0), [x, y] = pant(ax, ay), queda = Math.ceil(9 * (1 - (ritmo() % 1) * 0.7)); if (!fu(x, y)) { ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.fillRect(x - 9 * z, y, 20 * z, 2 * z); for (let k = 0; k < queda; k++) { const f = k < 4 ? 0 : k < 7 ? 1 : 2, c = [k, k - 4, k - 7][f]; bloque(ctx, x + (-6 + f * 2.2 + c * 4.6) * z, y - f * 2.9 * z, z, k); } } }
      for (const M of muralla()) if (M.hoy) { const [x, y] = pant(M.x, M.y); if (!fu(x, y)) tramoHoy(ctx, M, x, y, z, u); }
    }
    function bloque(ctx, x, y, z, k) { const c = ["#b3abcf", "#a59cc2", "#9891b4"][k % 3]; ctx.fillStyle = "#241c38"; ctx.fillRect(Math.round(x - 2.4 * z), Math.round(y - 3.2 * z), Math.ceil(4.8 * z), Math.ceil(3.4 * z)); ctx.fillStyle = c; ctx.fillRect(Math.round(x - 2 * z), Math.round(y - 2.8 * z), Math.ceil(4 * z), Math.ceil(2.6 * z)); ctx.fillStyle = "#dcd4f0"; ctx.fillRect(Math.round(x - 2 * z), Math.round(y - 2.8 * z), Math.ceil(4 * z), Math.ceil(0.7 * z)); ctx.fillStyle = "#6c6388"; ctx.fillRect(Math.round(x + 1.2 * z), Math.round(y - 2.1 * z), Math.ceil(0.8 * z), Math.ceil(1.9 * z)); }
    // un edificio en obras: primero la zanja y las estacas, luego sube de verdad de abajo arriba según el porcentaje; lo que falta, en plano azul
    const VIVAS = new Map();
    function obraViva(ctx, o, x, y, z) {
      let S = VIVAS.get(o); if (!S) { const N = 200, cv = document.createElement("canvas"); cv.width = cv.height = N; const g = cv.getContext("2d", { willReadFrequently: true }); edificios(g, [], { id: o.tipo, o }, 100, 130); const d = g.getImageData(0, 0, N, N).data; let a = N, b = N, c = 0, e = 0;
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (d[(j * N + i) * 4 + 3] > 120) { a = Math.min(a, i); c = Math.max(c, i); b = Math.min(b, j); e = Math.max(e, j); }
          const pl = document.createElement("canvas"); pl.width = pl.height = N; const g2 = pl.getContext("2d"); g2.drawImage(cv, 0, 0); g2.globalCompositeOperation = "source-atop"; g2.fillStyle = "rgba(70,150,255,.82)"; g2.fillRect(0, 0, N, N); g2.fillStyle = "rgba(190,225,255,.5)"; for (let k = 0; k < N; k += 5) { g2.fillRect(k, 0, 1, N); g2.fillRect(0, k, N, 1); }
          VIVAS.set(o, (S = { cv, pl, a, b, c: c + 1, e: e + 1 })); }
      const pg = progresoObra(), sub = Math.max(0, Math.min(1, (pg - 0.08) / 0.88)), alto = S.e - S.b, hy = Math.round(alto * sub), corte = S.e - hy, X = (i) => Math.round(x + (i - 100) * z), Y = (j) => Math.round(y + (j - 130) * z), an = S.c - S.a;
      const R = (i, j, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(X(i), Y(j), Math.ceil(w * z), Math.ceil(h * z)); };
      if (pg >= 1) { ctx.drawImage(S.cv, S.a, S.b, an, alto, X(S.a), Y(S.b), Math.round(an * z), Math.round(alto * z)); return; }
      R(S.a - 3, S.e - 7, an + 6, 9, "#3a2a20"); R(S.a - 2, S.e - 6, an + 4, 7, "#6a4e38"); for (let k = 0; k < an; k += 3) R(S.a - 1 + k, S.e - 5 + ((k * 7) % 5), 1.6, 1, k % 2 ? "#8a6a4a" : "#4e3828"); // la tierra removida
      ctx.save(); ctx.globalAlpha = 0.2 + 0.05 * Math.sin(reloj * 2); if (corte > S.b) ctx.drawImage(S.pl, S.a, S.b, an, corte - S.b, X(S.a), Y(S.b), Math.round(an * z), Y(corte) - Y(S.b)); ctx.restore(); // el plano de lo que falta
      if (hy > 0) { ctx.drawImage(S.cv, S.a, corte, an, hy, X(S.a), Y(corte), Math.round(an * z), Y(S.e) - Y(corte)); // lo construido, con el borde a medias
        for (let i = S.a + 1; i < S.c - 2; i += 4) { const v = hash3(i, corte >> 1, 57, 3); if (v < 0.45) R(i, corte - 1.6, 3.4, 1.8, v < 0.2 ? "#d9b47a" : "#a88a62"); } R(S.a, corte - 0.4, an, 0.8, "rgba(255,240,200,.55)"); }
      const ta = Math.max(S.b - 4, corte - 12), postes = an > 46 ? [S.a - 4, (S.a + S.c) / 2, S.c + 3] : [S.a - 4, S.c + 3]; // andamio ligero: postes a los lados y la tabla donde trabajan, que sube con la obra
      for (const i of postes) { R(i - 0.6, ta - 0.6, 2.6, S.e - ta + 1.2, "#1a1020"); R(i, ta, 1.4, S.e - ta, "#a8743a"); R(i, ta, 0.5, S.e - ta, "#e0b070"); }
      R(S.a - 6, corte + 0.6, an + 12, 2.6, "#1a1020"); R(S.a - 5.4, corte + 1, an + 10.8, 1.6, "#b07a3e"); R(S.a - 5.4, corte + 1, an + 10.8, 0.5, "#e8c088"); R(S.c + 3.6, corte + 2, 0.7, S.e - corte - 2, "#d9b47a"); R(S.c + 6, corte + 2, 0.7, S.e - corte - 2, "#d9b47a"); for (let j = corte + 4; j < S.e; j += 3) R(S.c + 3.6, j, 3, 0.7, "#d9b47a"); // tabla y escalera
      for (let k = 0; k < Math.ceil(6 * (1 - pg)); k++) R(S.c + 5 + (k % 2) * 1, S.e - 2 - k * 1.6, 9, 1.5, k % 2 ? "#c08a4a" : "#a8743a"); // tablones que se van gastando
    }
    function tramoHoy(ctx, M, x, y, z, u) {
      if (M.u <= 0) { const bx = M.bx * z, by = M.by * z; ctx.strokeStyle = "rgba(60,40,30,.55)"; ctx.lineWidth = 4 * z; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + bx, y + by); ctx.stroke(); ctx.strokeStyle = "#f0e0b0"; ctx.lineWidth = Math.max(1, 0.5 * z); ctx.beginPath(); ctx.moveTo(x, y - 4 * z); ctx.lineTo(x + bx, y + by - 4 * z); ctx.stroke(); ctx.fillStyle = "#2a1a10"; ctx.fillRect(x - z, y - 5.6 * z, 2 * z, 6 * z); ctx.fillStyle = "#c08a4a"; ctx.fillRect(x - 0.6 * z, y - 5.2 * z, 1.2 * z, 5.4 * z); return; } // zanja, estaca y cuerda
      const alto = Math.max(1, Math.round(MURO_H * Math.min(1, M.u * 1.06))), ya = M.u >= 0.97, sig = ANILLO[HECHOS + M.k + 1], clave = M.k + "|" + (ya ? "ya" : alto) + (muralla.fin === M.k ? "f" : "") + NIVEL_PUEBLO;
      let S = VIVAS.get("m" + M.k); if (!S || S.clave !== clave) { const cv = document.createElement("canvas"); cv.width = 72; cv.height = 76; const g = cv.getContext("2d"); if (NIVEL_PUEBLO >= 4) edificios(g, [], { id: "muro", o: M }, 26, 56); else pintaMuro(g, 26, 56, M.bx, M.by, alto, ya, muralla.fin === M.k); VIVAS.set("m" + M.k, (S = { cv, clave })); }
      ctx.drawImage(S.cv, Math.round(x - 26 * z), Math.round(y - 56 * z), Math.round(72 * z), Math.round(76 * z)); if (ya) return;
      const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); }, x0 = Math.min(0, M.bx) - 1, x1 = Math.max(0, M.bx) + 1, yb = Math.max(0, M.by) + 2, tb = -alto + 5; // andamio por delante: postes, tabla a la altura en la que están y escalera
      for (const a of [x0, x1]) { R(a - 0.5, yb - alto - 13, 2, alto + 13, "#1a1020"); R(a, yb - alto - 12.6, 1, alto + 12.6, "#a8743a"); R(a, yb - alto - 12.6, 0.4, alto + 12.6, "#e0b070"); }
      R(x0 - 2, yb + tb - 0.5, x1 - x0 + 5, 2.2, "#1a1020"); R(x0 - 1.6, yb + tb, x1 - x0 + 4.2, 1.2, "#b07a3e"); R(x0 - 1.6, yb + tb, x1 - x0 + 4.2, 0.4, "#e8c088"); R(x1 + 2.6, yb + tb, 0.6, -tb, "#d9b47a"); R(x1 + 5, yb + tb, 0.6, -tb, "#d9b47a"); for (let q = tb + 2; q < 0; q += 2.6) R(x1 + 2.6, yb + q, 3, 0.6, "#d9b47a");
    }
    // cinta larga de una fuente (su montón) a la fábrica: bastidor, banda con rodillos que corren y el material encima
    function cintaLarga(ctx, pant, z, src, f, I, t) {
      const ax = src.x + 70, ay = src.y - 3, d0 = haciaX(f.x - 30, ax, PW), by = f.y - 3, bx = ax + d0;
      const tramos = [[ax, ay, bx, ay], [bx, ay, bx, by]], largo = Math.abs(d0) + Math.abs(by - ay);
      for (const [x1, y1, x2, y2] of tramos) { if (x1 === x2 && y1 === y2) continue; const [p1x, p1y] = pant(x1, y1), [p2x, p2y] = pant(x2, y2);
        const L = Math.min(p1x, p2x) - 6 * z, T2 = Math.min(p1y, p2y) - 4 * z, Wd = Math.abs(p2x - p1x) + 12 * z, Hd = Math.abs(p2y - p1y) + 10 * z; // camino de tierra apisonada
        ctx.fillStyle = "rgba(70,52,36,.22)"; ctx.fillRect(L, T2, Wd, Hd); ctx.fillStyle = "rgba(36,24,16,.22)";
        for (let q = 0; q < (Wd * Hd) / (z * z * 14); q++) ctx.fillRect(L + hash3(q, x1 | 0, 97, 1) * Wd, T2 + hash3(q, y1 | 0, 98, 1) * Hd, z, z); }
      for (const [x1, y1, x2, y2] of tramos) { if (x1 === x2 && y1 === y2) continue; const [p1x, p1y] = pant(x1, y1), [p2x, p2y] = pant(x2, y2), hz = y1 === y2;
        const L = Math.min(p1x, p2x) - 2.5 * z, T2 = Math.min(p1y, p2y) - 2.5 * z, Wd = Math.abs(p2x - p1x) + 5 * z, Hd = Math.abs(p2y - p1y) + 5 * z;
        ctx.fillStyle = "rgba(10,6,24,.35)"; ctx.fillRect(L + z, T2 + 2 * z, Wd, Hd); ctx.fillStyle = "#2a2a36"; ctx.fillRect(L, T2, Wd, Hd);
        ctx.fillStyle = "#3e3e4e"; ctx.fillRect(L + z, T2 + z, Wd - 2 * z, Hd - 2 * z); ctx.fillStyle = "#6a6a7e"; hz ? ctx.fillRect(L + z, T2 + z, Wd - 2 * z, 0.6 * z) : ctx.fillRect(L + z, T2 + z, 0.6 * z, Hd - 2 * z);
        ctx.fillStyle = "#55556a"; const off = (t * 8 * z) % (3 * z); // rodillos que corren
        if (hz) for (let q = L + z + (d0 >= 0 ? off : 3 * z - off); q < L + Wd - z; q += 3 * z) ctx.fillRect(q, T2 + 1.4 * z, 0.7 * z, Hd - 2.8 * z);
        else for (let q = T2 + z + (by >= ay ? off : 3 * z - off); q < T2 + Hd - z; q += 3 * z) ctx.fillRect(L + 1.4 * z, q, Wd - 2.8 * z, 0.7 * z);
        ctx.fillStyle = "#2a2a36"; if (hz) for (let q = L + 4 * z; q < L + Wd; q += 9 * z) { ctx.fillRect(q, T2 + Hd, z, 2 * z); ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.fillRect(q + z, T2 + Hd + 2 * z, 2 * z, 0.8 * z); ctx.fillStyle = "#2a2a36"; }
        else for (let q = T2 + 4 * z; q < T2 + Hd; q += 9 * z) { ctx.fillRect(L - z, q, z, z); ctx.fillRect(L + Wd, q, z, z); } }
      for (let k = 0; k * 9 < largo; k++) { let sp = (t * 7 + k * 9) % largo, wx, wy; if (sp < Math.abs(d0)) { wx = ax + Math.sign(d0) * sp; wy = ay; } else { wx = bx; wy = ay + Math.sign(by - ay) * (sp - Math.abs(d0)); }
        const [x, y] = pant(wx, wy); ctx.fillStyle = "#120c20"; ctx.fillRect(x - 1.6 * z, y - 2.6 * z, 3.2 * z, 3.2 * z); ctx.fillStyle = I.col; ctx.fillRect(x - 1.2 * z, y - 2.2 * z, 2.4 * z, 2.4 * z); ctx.fillStyle = I.brillo; ctx.fillRect(x - 1.2 * z, y - 2.2 * z, 1 * z, 0.8 * z); }
    }
    function fabrica(ctx, pant, o, I, x0, y0, z, t) {
      const humoDe = { fundicion: [[10, -55]], ladrilleria: [[-21, -30], [3, -30]], ensambladora: [[11, -45]] }[o.tipo] || [];
      for (const [hx, hy] of humoDe) for (let k = 0; k < 4; k++) { const ph = (t * 0.35 + k / 4) % 1, [x, y] = pant(o.x + hx + Math.sin(k * 2 + t) * 2 + ph * 6, o.y + hy - ph * 16);
        ctx.globalAlpha = 0.45 * (1 - ph); ctx.fillStyle = o.tipo === "ensambladora" ? "#c8d0e0" : "#5a5058"; const r = (1.5 + ph * 3) * z; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.globalAlpha = 1; }
      if (o.tipo === "fundicion" || o.tipo === "ladrilleria") { const b = 0.5 + 0.5 * Math.sin(t * 3); const [x, y] = pant(o.x + (o.tipo === "fundicion" ? -9 : -21), o.y - 4); ctx.fillStyle = `rgba(255,${120 + b * 80},40,${0.25 + b * 0.25})`; ctx.fillRect(x - 5 * z, y - 4 * z, 10 * z, 8 * z); }
      if (o.tipo === "carpinteria" && Math.sin(t * 4) > 0) for (let k = 0; k < 4; k++) { const [x, y] = pant(o.x - 3 + hash3(k, Math.floor(t * 6), 4, 1) * 6, o.y - 3 - hash3(k, Math.floor(t * 6), 5, 1) * 4); ctx.fillStyle = "#f0c890"; ctx.fillRect(x, y, 0.8 * z, 0.8 * z); }
      if (o.tipo === "taller_cristal") for (let k = 0; k < 5; k++) { const ph = (t * 0.4 + k / 5) % 1, [x, y] = pant(o.x - 2 + Math.cos(k * 1.3 + t) * 10, o.y - 10 - ph * 14); ctx.globalAlpha = 1 - ph; ctx.fillStyle = k % 2 ? "#ffffff" : "#e0b0ff"; ctx.fillRect(x, y, 1.2 * z, 1.2 * z); ctx.globalAlpha = 1; }
      if (o.tipo === "ensambladora") {
        { const [x, y] = pant(o.x - 3, o.y - 9); ctx.fillStyle = "#ffd23f"; const a = Math.sin(t * 2) * 0.6; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillRect(0, -0.8 * z, 6 * z, 1.6 * z); ctx.fillStyle = "#c8ccd8"; ctx.fillRect(5 * z, -1.4 * z, 2 * z, 2.8 * z); ctx.restore(); }
        // robots ya hechos dando vueltas delante de la fábrica
        const n = Math.min(5, cantidadDe(o));
        for (let k = 0; k < n; k++) { const ph = (t * 0.06 + k / n) % 1, ida = ph < 0.5, u = ida ? ph * 2 : 2 - ph * 2, [x, y] = pant(o.x - 30 + u * 46, o.y + 10 + (k % 3) * 5);
          const bote = Math.abs(Math.sin(t * 8 + k)) * 0.6 * z; ctx.fillStyle = "#120c20"; ctx.fillRect(x - 2.6 * z, y - 8.6 * z - bote, 5.2 * z, 8.6 * z);
          ctx.fillStyle = "#b8c2d4"; ctx.fillRect(x - 2 * z, y - 4.5 * z - bote, 4 * z, 4 * z); ctx.fillStyle = "#d8e0ec"; ctx.fillRect(x - 2 * z, y - 8 * z - bote, 4 * z, 3 * z);
          ctx.fillStyle = "#5fe8ff"; ctx.fillRect(x + (ida ? 0 : -1.5) * z, y - 7 * z - bote, 1.5 * z, 1 * z); ctx.fillStyle = Math.sin(t * 5 + k) > 0 ? "#ff4a5a" : "#5a2030"; ctx.fillRect(x - 0.4 * z, y - 9.6 * z - bote, 0.8 * z, 1.2 * z);
          ctx.fillStyle = "#4a5468"; ctx.fillRect(x - 1.6 * z, y - 0.6 * z, 1 * z, 0.8 * z); ctx.fillRect(x + 0.6 * z, y - 0.6 * z, 1 * z, 0.8 * z); }
        // drones: van de cada fábrica que la alimenta con una caja de su material y vuelven
        for (const d of I.de) { const src0 = obraDe(d); if (!src0) continue; const src = { x: src0.x + 26, y: src0.y + 24 }, S2 = INDUSTRIA[d], dx = haciaX(o.x - 16, src.x, PW);
          for (let k = 0; k < 3; k++) { const ph = (t * 0.016 + k / 3 + (d.length % 3) * 0.11) % 1, ida = ph < 0.5, u = ida ? ph * 2 : 2 - ph * 2, e = u * u * (3 - 2 * u);
            const carril = (k - 1) * 5, wx = envolver(src.x + dx * e, PW), wy = src.y + (o.y - 38 - src.y) * e + carril * Math.sin(e * Math.PI), alto = Math.sin(e * Math.PI) * 34 + 3, [x, y] = pant(wx, wy - alto);
            ctx.fillStyle = "rgba(10,6,24,.2)"; { const [sx, sy] = pant(wx, wy); ctx.fillRect(sx - 3 * z, sy, 6 * z, 1.2 * z); }
            ctx.fillStyle = "#120c20"; ctx.fillRect(x - 4 * z, y - 1.6 * z, 8 * z, 3.4 * z); ctx.fillStyle = "#5a6478"; ctx.fillRect(x - 3.4 * z, y - z, 6.8 * z, 2.2 * z); ctx.fillStyle = "#8a94a8"; ctx.fillRect(x - 3.4 * z, y - z, 6.8 * z, 0.7 * z);
            const hel = Math.sin(t * 40) > 0 ? 3 : 1.5; ctx.fillStyle = "#d8e0ec"; ctx.fillRect(x - 4.5 * z - hel * z / 2, y - 2.6 * z, hel * z, 0.6 * z); ctx.fillRect(x + 4.5 * z - hel * z / 2, y - 2.6 * z, hel * z, 0.6 * z);
            ctx.fillStyle = Math.sin(t * 6 + k) > 0 ? "#5fe87a" : "#2a5030"; ctx.fillRect(x - 0.5 * z, y - 1.6 * z, z, 0.6 * z);
            if (ida) { ctx.fillStyle = "#120c20"; ctx.fillRect(x - 1.8 * z, y + 1.4 * z, 3.6 * z, 3.4 * z); ctx.fillStyle = S2.col; ctx.fillRect(x - 1.4 * z, y + 1.8 * z, 2.8 * z, 2.6 * z); ctx.fillStyle = S2.brillo; ctx.fillRect(x - 1.4 * z, y + 1.8 * z, 1.2 * z, 0.8 * z); } } }
      }
    }
    function suelo(ctx, pant, W, H, z, t) {
      { const E2 = obraDe("ensambladora"); if (E2) for (const d of INDUSTRIA.ensambladora.de) { const s2 = obraDe(d); if (!s2) continue; const [x, y] = pant(s2.x + 26, s2.y + 24); // plataforma de drones
        ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.fillRect(x - 6 * z, y - 2 * z, 13 * z, 6 * z); ctx.fillStyle = "#3a4256"; ctx.fillRect(x - 6 * z, y - 3 * z, 12 * z, 6 * z); ctx.fillStyle = "#5a6478"; ctx.fillRect(x - 6 * z, y - 3 * z, 12 * z, z);
        ctx.fillStyle = "#ffd23f"; ctx.fillRect(x - 2 * z, y - 2 * z, 0.8 * z, 4 * z); ctx.fillRect(x + 1.2 * z, y - 2 * z, 0.8 * z, 4 * z); ctx.fillRect(x - 2 * z, y - 0.4 * z, 4 * z, 0.8 * z);
        ctx.fillStyle = Math.sin(t * 4) > 0 ? "#5fe87a" : "#2a5030"; ctx.fillRect(x - 6 * z, y - 3 * z, z, z); ctx.fillRect(x + 5 * z, y - 3 * z, z, z); } }
      for (const f of obras) { const F = INDUSTRIA[f.tipo]; if (!F?.de || F.drones) continue; const src = obraDe(F.de[0]); if (src) cintaLarga(ctx, pant, z, src, f, INDUSTRIA[src.tipo], t); }
      if (z >= 1.3) for (const [a, b, txt] of ROTULOS) { const [x, y] = pant(a, b); if (!fueraP(x, y, W, H)) cartel(ctx, x, y, txt, z * 0.8, null); }
      for (const o of panEnPuertas()) { const [x, y] = pant(o.x + 7, o.y + 4); if (fueraP(x, y, W, H)) continue; cestaPan(ctx, x, y, z); if (z >= 1.4) for (let k = 0; k < 2; k++) { const f = (t * 0.4 + k / 2 + o.x * 0.1) % 1; ctx.fillStyle = `rgba(255,255,255,${0.4 * (1 - f)})`; ctx.fillRect(Math.round(x + Math.sin(f * 5 + k) * z), Math.round(y - (4 + f * 6) * z), Math.ceil(z), Math.ceil(z)); } } // hogaza que humea
      for (const C of cicatrices()) for (let i = 0; i < 7; i++) { const a = hash3(i, C.k, 90, semilla) * 6.283, d = 14 + hash3(i, C.k, 91, semilla) * 46, [x, y] = pant(C.L.x + Math.cos(a) * d, C.L.y + 30 + Math.sin(a) * d * 0.5); { const wx = C.L.x + Math.cos(a) * d, wy = C.L.y + 30 + Math.sin(a) * d * 0.5; if ([[0, 0], [-10, 0], [10, 0], [0, -5], [0, 5]].some(([p2, q2]) => !andable(envolver(wx + p2, PW), wy + q2) || CAMINOS.tiles[Math.floor((wy + q2) / T) * MW + envolver(Math.floor((wx + p2) / T), MW)])) continue; } if (fueraP(x, y, W, H)) continue;
        const r = (5 + (i % 3) * 2) * z; ctx.fillStyle = "rgba(20,12,10,.55)"; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = "rgba(60,40,30,.6)"; ctx.beginPath(); ctx.ellipse(x - r * 0.2, y - r * 0.08, r * 0.55, r * 0.22, 0, 0, 6.283); ctx.fill();
        if (C.hierba) { ctx.fillStyle = "#5fbf4f"; for (let k = 0; k < Math.round(6 * C.hierba); k++) ctx.fillRect(x + (hash3(i, k, 92, 1) - 0.5) * r * 1.6, y + (hash3(i, k, 93, 1) - 0.5) * r * 0.6 - z, z, 2 * z); } }
    }
    function memoria(ctx, pant, W, H, z, u, t) { // monumentos por las metas de apuntados y el museo con lo que ha traído el Explorador
      const P0 = LUGARES.palacio, n = (estado.habitantes || []).length, logradas = METAS.filter((m) => n >= m);
      logradas.forEach((m, i) => { const [x, y] = pant(P0.x - monX(i), P0.y + 44); if (fueraP(x, y, W, H)) return;
        tapa(x, y + z, 20 * z, 52 * z); const S = spriteMonumento(i); ctx.fillStyle = "rgba(10,6,24,.28)"; ctx.fillRect(x - 8 * z, y + z, 24 * z, 3 * z); ctx.drawImage(S.cv, Math.round(x - S.ax * z), Math.round(y - S.ay * z), Math.round(S.cv.width * z), Math.round(S.cv.height * z));
        if (z >= 3) cartel(ctx, x, y - 50 * z, logradas.length > 1 ? `🗿 ${m}` : `🗿 ${m} habitantes`, z, null); });
      const H2 = hallazgosHasta(); if (!H2.length) return; const [x, y] = pant(P0.x + MUSEO_DX, P0.y + 16); if (fueraP(x, y, W, H, 120)) return;
      const dib = (S, px, py) => ctx.drawImage(S.cv, Math.round(px - S.ax * z), Math.round(py - S.ay * z), Math.round(S.cv.width * z), Math.round(S.cv.height * z));
      ctx.fillStyle = "rgba(10,6,24,.3)"; for (let k = 0; k < 8; k++) ctx.fillRect(x - 38 * z + k * z, y - k * z + 3 * z, 84 * z, z); // sombra en el suelo
      dib(spriteMuseo(), x, y + 2 * z); tapa(x + 2 * z, y + 4 * z, 92 * z, 78 * z);
      fuera4(H2).forEach(({ que }, i) => { const [vx, vy] = VITRINA(i), px = x + vx * z, py = y + vy * z; tapa(px, py + z, 20 * z, 34 * z); ctx.fillStyle = "rgba(10,6,24,.28)"; for (let k = 0; k < 4; k++) ctx.fillRect(px + (-9 + k) * z, py + (1 - k) * z, 23 * z, z); // sombra, foco cálido y la pieza
        ctx.globalCompositeOperation = "lighter"; const G = ctx.createRadialGradient(px, py - 22 * z, 0, px, py - 22 * z, 20 * z); G.addColorStop(0, "rgba(255,226,160,.2)"); G.addColorStop(1, "rgba(255,210,120,0)"); ctx.fillStyle = G; ctx.fillRect(px - 20 * z, py - 42 * z, 40 * z, 40 * z); ctx.globalCompositeOperation = "source-over"; dib(spriteVitrina(i, que), px, py); if (z >= 6) cartel(ctx, px, py - 40 * z, que[0].toUpperCase() + que.slice(1), z, null); });
      if (z >= 1.4) cartel(ctx, x, y - 70 * z, `🏛️ Museo · ${H2.length} hallazgo${H2.length > 1 ? "s" : ""}`, z, null);
    }
    function cielo(ctx, cam, W, H, z, t, pant) {
      if (hora != null && !estado.clima_pedido?.enVideo) return;
      const C = clima(), noche = nocturnidad(Math.floor(envolver(cam.x, PW) / T)) > 0.5;
      if (C.tipo === "lluvia" && C.fuerza > 0) {
        ctx.fillStyle = `rgba(20,30,60,${0.28 * C.fuerza})`; ctx.fillRect(0, 0, W, H);
        { const nm = nocturnidad(Math.floor(envolver(cam.x, PW) / T)); ctx.strokeStyle = `rgba(${Math.round(210 - 50 * nm)},${Math.round(230 - 40 * nm)},255,${0.55 - 0.1 * nm})`; } ctx.lineWidth = Math.max(1.2, W / 500); ctx.beginPath();
        const n = Math.round(260 * C.fuerza * Math.max(1, W * H / 900000)); for (let i = 0; i < n; i++) { const x = (hash3(i, 1, 70, 1) * (W + 200) + t * 120) % (W + 200) - 100, y = (hash3(i, 2, 70, 1) * H + t * 700 * (0.8 + hash3(i, 3, 70, 1) * 0.4)) % H; { const k = Math.max(1, W / 600); ctx.moveTo(x, y); ctx.lineTo(x - 4 * k, y + 14 * k); } }
        ctx.stroke();
      }
      if (C.tipo === "bruma" && C.fuerza > 0) {
        // el color cambia poco a poco a lo ancho de la pantalla según la luz de cada sitio: arena en el día, niebla en la noche
        const nAt = (sx) => nocturnidad(Math.floor(envolver(cam.x + (sx - W / 2) / z, PW) / T)), colDe = (n, a) => `rgba(${Math.round(230 - 40 * n)},${Math.round(170 + 30 * n)},${Math.round(90 + 140 * n)},${a})`;
        const grad = (a) => { const g = ctx.createLinearGradient(0, 0, W, 0); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, colDe(nAt(i / 10 * W), a)); return g; };
        const g1 = grad(0.09 * C.fuerza); for (let k = 0; k < 6; k++) { const y = ((k / 6) * H + t * 10) % (H + 80) - 40; ctx.fillStyle = g1; ctx.fillRect(0, y, W, 70); }
        ctx.fillStyle = grad(0.3 * C.fuerza); ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 140; i++) { const x = (hash3(i, 4, 70, 1) * W + t * 220) % W, y = (hash3(i, 5, 70, 1) * H + Math.sin(t + i) * 10) % H, a = 1 - nAt(x); if (a < 0.05) continue; ctx.fillStyle = `rgba(255,220,160,${0.7 * C.fuerza * a})`; ctx.fillRect(x, y, 2, 1); } // granos de arena, solo donde hay sol
      }
      if (C.tipo === "nieve" && C.fuerza > 0) { // copos que caen despacio, balanceándose, y una luz blanca y fría
        ctx.fillStyle = `rgba(225,235,255,${0.16 * C.fuerza})`; ctx.fillRect(0, 0, W, H);
        const k = Math.max(1, W / 600), n = Math.round(240 * C.fuerza * Math.max(1, W * H / 900000)); ctx.fillStyle = "rgba(255,255,255,.92)";
        for (let i = 0; i < n; i++) { const hz = hash3(i, 3, 71, 1), x = (hash3(i, 1, 71, 1) * (W + 100) + Math.sin(t * 0.9 + i) * 18 * k + t * 14) % (W + 100) - 50, y = (hash3(i, 2, 71, 1) * H + t * (40 + hz * 50) * k) % H, r = (1.2 + hz * 1.8) * k; ctx.fillRect(x - r / 2, y - r / 2, r, r); }
      }
      if (C.tipo === "aurora" && C.fuerza > 0) { // cortinas verdes y violetas, solo donde es de noche
        const nAt = (sx) => nocturnidad(Math.floor(envolver(cam.x + (sx - W / 2) / z, PW) / T)), paso = Math.max(4, Math.round(W / 220)), hc = H * 0.32;
        ctx.globalCompositeOperation = "lighter"; const M0 = ctx.getTransform();
        [["#4affb0", "#8a5aff", 0], ["#3ad8ff", "#c06bff", 1.7], ["#7aff8a", "#4a6aff", 3.1]].forEach(([c1, c2, f], j) => {
          const g = ctx.createLinearGradient(0, 0, 0, hc); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.25, c2); g.addColorStop(0.7, c1); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g;
          for (let sx = 0; sx < W; sx += paso) { const a = nAt(sx) * C.fuerza; if (a < 0.05) continue;
            const y = H * (0.02 + j * 0.07) + Math.sin(sx / W * 5 + t * 0.35 + f) * H * 0.05 + Math.sin(sx / W * 13 - t * 0.6 + f) * H * 0.015;
            ctx.globalAlpha = a * (0.16 + 0.1 * Math.sin(sx / W * 9 + t * 0.8 + f)); ctx.setTransform(M0.translate(sx, y)); ctx.fillRect(0, 0, paso, hc); }
          ctx.setTransform(M0);
        });
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      if (hora != null) return;
      // la estrella fugaz, cruzando el cielo durante su primer minuto
      const E1 = estrella(), x = (horaDe() - E1.h0) * 3600;
      if (x >= 0 && x < 60) { const u = x / 60, [ex, ey] = pant(E1.x, E1.y), sx = ex + (1 - u) * W * 0.9, sy = ey - (1 - u) * H * 0.9;
        const q = Math.max(1, W / 500), cola = 200 * q; ctx.globalCompositeOperation = "lighter";
        for (const [lw, c0] of [[7 * q, "rgba(122,240,255,.35)"], [3 * q, "rgba(255,255,255,.95)"]]) { const gr = ctx.createLinearGradient(sx, sy, sx + cola, sy - cola); gr.addColorStop(0, c0); gr.addColorStop(1, "rgba(122,240,255,0)"); ctx.strokeStyle = gr; ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + cola, sy - cola); ctx.stroke(); }
        ctx.fillStyle = "#ffffff"; ctx.fillRect(sx - 3 * q, sy - 3 * q, 6 * q, 6 * q);
        const rr = 40 * q; ctx.globalAlpha = 0.9; ctx.drawImage(halo("#bff8ff"), sx - rr, sy - rr, rr * 2, rr * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
      if (x >= 60 && x < 64) { const [ex, ey] = pant(E1.x, E1.y), k = 1 - (x - 60) / 4, rr = (60 + (x - 60) * 80) * Math.max(1, W / 500); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = k; ctx.drawImage(halo("#bff8ff"), ex - rr, ey - rr, rr * 2, rr * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
      const ecl = eclipse(); if (ecl > 0) { ctx.fillStyle = `rgba(4,2,12,${0.72 * ecl})`; ctx.fillRect(0, 0, W, H); ctx.fillStyle = `rgba(255,200,120,${0.8 * ecl})`; ctx.beginPath(); ctx.arc(W - 70, 70, 34, 0, 6.283); ctx.fill(); ctx.fillStyle = `rgba(4,2,12,${ecl})`; ctx.beginPath(); ctx.arc(W - 70 + (1 - ecl) * 20, 70, 32, 0, 6.283); ctx.fill(); }
    }
    function dibujar(ctx, cam, W, H, t = reloj) {
      ctx.imageSmoothingEnabled = false; COLA_R = []; PUESTOS_R = [];
      ctx.fillStyle = "#05030f"; ctx.fillRect(0, 0, W, H);
      const z = cam.z, x0 = cam.x - W / 2 / z, y0 = cam.y - H / 2 / z, x1 = x0 + W / z, y1 = y0 + H / z;
      const pant = (wx, wy) => { let dx = wx - cam.x; dx = envolver(dx + PW / 2, PW) - PW / 2; return [W / 2 + dx * z, H / 2 + (wy - cam.y) * z]; };
      const luces = [];
      // estrellas fuera del planeta (arriba y abajo del mapa)
      if (y0 < 0 || y1 > PH) { ctx.fillStyle = "#ffffff"; for (let i = 0; i < 120; i++) { const sx = (hash3(i, 1, 1, 9) * W), sy = hash3(i, 2, 1, 9) * H; ctx.globalAlpha = 0.3 + 0.7 * hash3(i, 3, 1, 9); ctx.fillRect(sx, sy, 2, 2); } ctx.globalAlpha = 1; }
      // trozos visibles del fondo
      const cy0 = Math.max(0, Math.floor(y0 / CH)), cy1 = Math.min(Math.ceil(PH / CH) - 1, Math.floor(y1 / CH));
      const lejos = z < 0.9, LJ = pint.deLejos(), KL = LJ.width / PW, vivo = z >= 1.6 && (cam.todo || (W * H) / (z * z) < 135000), zp = z * E, SF = spritesFauna();
      const hasta = performance.now() + 6; // lo que se dedica en esta imagen a pintar terreno nuevo
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) {
        const wx = cx * CH, wy = cy * CH, hY = Math.min(CH, PH - wy);
        const dx = Math.round((wx - x0) * z), dy = Math.round((wy - y0) * z), dw = Math.ceil(CH * z) + 1, dh = Math.ceil(hY * z) + 1;
        const tr = lejos ? null : cam.todo || pint.tiene(cx, cy, vivo) ? pint.trozo(cx, cy, vivo) : performance.now() < hasta ? pint.poco(cx, cy, vivo, hasta) : null;
        if (!tr) { ctx.drawImage(LJ, envolver(wx, PW) * KL, wy * KL, CH * KL, hY * KL, dx, dy, dw, dh); continue; }
        ctx.drawImage(tr.cv, 0, 0, CH, hY, dx, dy, dw, dh);
        for (const l of tr.luces) luces.push([l, wx - tr.X0]);
      }
      // brillos del agua que se mueven
      if (z >= 2) {
        for (let ty = Math.max(0, Math.floor(y0 / T)); ty <= Math.min(MH - 1, Math.floor(y1 / T)); ty++) for (let tx = Math.floor(x0 / T); tx <= Math.floor(x1 / T); tx++) {
          const b = bioEn(mapa, tx, ty); if (b !== "agua" && b !== "hondo") continue;
          const txe = envolver(tx, MW), h = hash3(txe, ty, 70, semilla); if (h > 0.32) continue;
          const noc = nocturnidad(txe) >= 0.5;
          if (h < 0.12) { // destellos (de noche, el reflejo de la luna: más ancho y tembloroso)
            const a = Math.sin(t * 2 + h * 60); if (a < 0.3) continue;
            const [sx, sy] = pant(tx * T + 2 + h * 30 % 4 + (noc ? Math.round(Math.sin(t * 5 + h * 200)) : 0), ty * T + 4);
            ctx.globalAlpha = a; ctx.fillStyle = noc ? "#b9ccff" : "#e8fffd"; ctx.fillRect(sx, sy, (noc ? 4 : 3) * z, z);
          } else if (h < 0.2) { // (agua, 23-12) estrellas reflejadas que titilan, solo de noche
            if (!noc) continue; const a = Math.sin(t * 3.1 + h * 900); if (a < 0.1) continue;
            const [sx, sy] = pant(tx * T + ((h * 700) | 0) % 7 + Math.round(Math.sin(t * 4 + h * 300) * 0.6), ty * T + ((h * 1300) | 0) % 7);
            ctx.globalAlpha = a * 0.9; ctx.fillStyle = "#f2f6ff"; ctx.fillRect(sx, sy, z, z);
          } else { // (agua, 23-12) la ola que llega y se va en la orilla
            const arr = ty > 0 && bioEn(mapa, tx, ty - 1), aba = ty < MH - 1 && bioEn(mapa, tx, ty + 1), oa = arr && arr !== "agua" && arr !== "hondo" && arr !== "lava", ob = aba && aba !== "agua" && aba !== "hondo" && aba !== "lava"; if (!oa && !ob) continue;
            const f = Math.sin(t * 1.1 + txe * 0.9 + h * 20), a = 0.25 + 0.45 * (f * 0.5 + 0.5);
            const [sx, sy] = pant(tx * T + ((h * 500) | 0) % 3, ty * T + (oa ? 2.5 - f * 1.5 : 5.5 + f * 1.5));
            ctx.globalAlpha = a; ctx.fillStyle = noc ? "#c4d6ff" : "#ffffff"; ctx.fillRect(sx, Math.round(sy), 5 * z, z);
          }
        }
        ctx.globalAlpha = 1;
      }
      if (zp >= 0.9) suelo(ctx, pant, W, H, z, t);
      // luces que palpitan (setas, cristales, faroles, palacio)
      ctx.globalCompositeOperation = "lighter";
      for (const [L, off] of luces) {
        const [x, y] = pant(L.x + off, L.y); if (x < -80 || y < -80 || x > W + 80 || y > H + 80) continue;
        const pulso = 0.55 + 0.25 * Math.sin(t * 1.7 + L.x * 0.13), rr = L.r * z;
        ctx.globalAlpha = pulso; ctx.drawImage(halo(L.c), x - rr, y - rr, rr * 2, rr * 2);
      }
      // luciérnagas
      for (const b of bichos) {
        if (b.n < 0.6) continue;
        const bx = b.x + Math.sin(t * 0.6 + b.f) * 20, by = b.y + Math.cos(t * 0.8 + b.f * 1.3) * 12, [x, y] = pant(bx, by);
        if (x < -10 || y < -10 || x > W + 10 || y > H + 10) continue;
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + b.f); ctx.fillStyle = "#e8ff7a"; ctx.fillRect(x, y, Math.max(1, z), Math.max(1, z));
      }
      // espíritus de la noche: estelas de luz que dan vueltas
      for (const e of espiritus) {
        for (let k = 0; k < 8; k++) {
          const a = t * e.v * 6 + e.f - k * 0.06, [x, y] = pant(e.cx + Math.cos(a) * e.R, e.cy + Math.sin(a * 1.3) * e.R * 0.5);
          if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
          ctx.globalAlpha = 0.8 * (1 - k / 8); ctx.fillStyle = "#9ff6ff"; ctx.fillRect(x, y, 2 * z * (1 - k / 10), 2 * z * (1 - k / 10));
        }
      }
      for (const polo of [14, MH1 - 14]) for (let k = 0; k < 3; k++) {
        const yb = polo * T + (polo < MH1 / 2 ? 1 : -1) * k * 26;
        for (let pasoA = z < 1 ? 64 : 16, wx = Math.floor(x0 / pasoA) * pasoA; wx < x1; wx += pasoA) {
          const n = nocturnidad(Math.floor(envolver(wx, PW) / T)); if (n < 0.7) continue;
          const ond = Math.sin(wx * 0.004 + t * 0.6 + k) * 30 + Math.sin(wx * 0.013 - t * 0.9) * 10, [x, y] = pant(wx, yb + ond);
          if (y < -100 || y > H + 100) continue;
          ctx.globalAlpha = 0.12 * (n - 0.7) / 0.3 * (0.6 + 0.4 * Math.sin(t + wx * 0.01 + k));
          ctx.fillStyle = k === 1 ? "#7affc8" : "#9b6bff"; ctx.fillRect(x, y - 40 * z, pasoA * z + 1, 80 * z);
        }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      // peces que saltan en el agua
      if (z >= 1.2) for (const f of peces) {
        const [x, y] = pant(f.x, f.y); if (x < -30 || y < -30 || x > W + 30 || y > H + 30) continue;
        const u = ((t + f.f) % f.cada) / 0.9; if (u > 1.6) continue;
        if (u <= 1) { const S = SF.pez[0], alto = Math.sin(u * Math.PI) * 9 * zp; ctx.save(); ctx.translate(x + (u - 0.5) * 12 * zp, y - alto); ctx.rotate((u - 0.5) * 1.6); ctx.drawImage(S.cv, -S.ax * zp, -S.ay * zp, S.cv.width * zp, S.cv.height * zp); ctx.restore(); }
        const o = Math.min(1, u) * 6 * zp + 2; ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - u / 1.6)})`; ctx.lineWidth = Math.max(1, z * 0.5); ctx.strokeRect(x - o, y - o * 0.35, o * 2, o * 0.7);
      }
      // todo lo que está de pie (gente, animales y, de cerca, plantas que se mueven), ordenado por altura: lo de abajo, delante
      const vis = [], cosas = [];
      for (const p of gente) { if (p.oculto) continue; const [x, y] = pant(p.x, p.y); p._sx = null; if (x > -20 * z && y > -20 * z && x < W + 20 * z && y < H + 20 * z) { vis.push([p, x, y]); cosas.push([y, 0, p, x]); } }
      if (zp >= 0.9) for (const a of fauna) { const [x, y] = pant(a.x, a.y); if (x > -30 * z && y > -40 * z && x < W + 30 * z && y < H + 30 * z) cosas.push([a.vuela ? y + 1e5 : y, 1, a, x]); }
      if (vivo) for (let cy = cy0; cy <= Math.min(Math.ceil(PH / CH) - 1, Math.floor((y1 + 40) / CH)); cy++) for (let cx = Math.floor((x0 - 20) / CH); cx <= Math.floor((x1 + 20) / CH); cx++) {
        const off = cx * CH - envolver(cx * CH, PW);
        for (const o of pint.objsDe(cx, cy)) { if (enCementerio(o[1], o[2]) || enCorral(o[1], o[2])) continue; const [x, y] = pant(o[1] + off, o[2]); if (x > -40 * z && x < W + 40 * z && y > -4 * z && y < H + 44 * z) cosas.push([y, 2, o, x]); }
      }
      { const A = LUGARES.aliens, [ax, ay] = pant(A.x, A.y); if (z >= 0.3 && ax > -420 * z && ax < W + 420 * z && ay > -340 * z && ay < H + 200 * z) for (const o of horda()) { const [x, y] = pant(A.x + o.x, A.y + o.y); if (x < -40 * z || x > W + 40 * z || y < -4 * z || y > H + 70 * z) continue; if (zp < 0.9) { ctx.fillStyle = o.base ? "#d8ceb0" : ["#2a1a3a", "#3a1a2a", "#1e2a28"][o.v]; ctx.fillRect(Math.round(x - o.w * 0.3 * z), Math.round(y - o.w * 0.6 * z), Math.ceil(o.w * 0.6 * z), Math.ceil(o.w * 0.6 * z)); } else cosas.push([y, 5, o, x]); } }
      if (zp >= 0.9) for (const o of hueste()) { const [x, y] = pant(o.x, o.y); if (x > -60 * z && x < W + 60 * z && y > -4 * z && y < H + 70 * z) cosas.push([y, 5, o, x]); }
      if (zp >= 0.9) for (const C of caravanas()) { for (const b of C.bichos) { const [x, y] = pant(b.x, b.y); if (x > -40 * z && y > -40 * z && x < W + 40 * z && y < H + 40 * z) cosas.push([y, 3, { b, C }, x]); } if (C.puesto) { const [x, y] = pant(C.puesto.x, C.puesto.y); if (x > -60 * z && y > -60 * z && x < W + 60 * z && y < H + 60 * z) cosas.push([y + 2 * z, 4, C, x]); } }
      if (zp >= 0.9) for (const id of VIAS) if (RUTA_M[id]) { const c = RUTA_M[id].corral, [x, y] = pant(c.x, c.y); if (x > -60 * z && y > -60 * z && x < W + 60 * z && y < H + 60 * z) corral(ctx, c, x, y, z); }
      if (TRIB && z >= 0.6) { const [x, y] = pant(TRIB.x, TRIB.y); if (x > -60 * z && y > -20 * z && x < W + 60 * z && y < H + 60 * z) { tribuna(ctx, x, y, z, t); cosas.push([y - 9 * z, 6, -1, x - 20 * z], [y - 9 * z, 6, 1, x + 20 * z], [y, 6, 0, x]); if (z >= 1.3) cartel(ctx, x, y - 38 * z, mitin() ? "🎙️ Discurso del presidente" : "🎙️ Tribuna del presidente", z, null); } }
      if (zp >= 0.7) campoImperial(ctx, pant, W, H, z, t);
      if (zp >= 0.7) campoSuper(ctx, pant, W, H, z, t); pintaRegalos(ctx, pant, W, H, z, t);
      if (zp >= 0.9) for (const B of BICHOS_D()) { const [x, y] = pant(B.x, B.y); if (x > -40 * z && x < W + 40 * z && y > -40 * z && y < H + 40 * z) cosas.push([y, 7, B, x]); }
      if (z >= 0.5) pintaObras(ctx, pant, W, H, z, zp);
      if (zp >= 0.9) cementerio(ctx, pant, W, H, z, false); // el suelo, debajo de la gente
      if (zp >= 0.9 && EMP && !EMP.oculto) for (const p of PERROS) { const [x, y] = pant(p.x, p.y); if (x > -20 * z && x < W + 20 * z && y > -4 * z && y < H + 24 * z) cosas.push([y, 8, p, x]); }
      if (zp >= 0.9) for (const [a, b] of fogatas()) { const [x, y] = pant(a, b); if (x > -40 * z && x < W + 40 * z && y > -10 * z && y < H + 40 * z) cosas.push([y, 9, franja() === "fiesta", x]); }
      if (zp >= 0.9) for (const e of EXTRAS) { const [x, y] = pant(e.x, e.y); if (x > -60 * z && x < W + 60 * z && y > -20 * z && y < H + 90 * z) cosas.push([e.encima ? y + 1e5 : y, 10, e, x]); } // 🎒 cada turista, en su sitio entre lo demás (lo que vuela, encima)
      cosas.sort((a, b) => a[0] - b[0]);
      for (const [y, tipo, c, x] of cosas) {
        if (tipo === 10) { c.pinta(ctx, x, c.encima ? y - 1e5 : y, z, zp, t); continue; } // 🎒
        if (tipo === 9) { hoguera(ctx, x, y, Math.max(1, z * 0.9), t, c); continue; }
        if (tipo === 8) { pintaPerro(ctx, c, x, y, z, t); continue; }
        if (tipo === 7) { bichoDoma(ctx, c, x, y, z, zp, SF, pant); continue; }
        if (tipo === 6) { if (c) banderaTrib(ctx, x, y, z, t, c); else atril(ctx, x, y, z, t); continue; }
        if (tipo === 5) { monstruo(ctx, c, x, y, zp, t); continue; }
        if (tipo === 4) { puesto(ctx, c, x, y - 2 * z, z); continue; }
        if (tipo === 3) { const { b, C } = c, S = SF.trotador[C.anda ? Math.floor(t * 7 + b.i) % SF.trotador.length : 0]; ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.fillRect(x - 6 * zp, y, 12 * zp, 1.5 * zp); ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (b.d < 0) ctx.scale(-1, 1); ctx.drawImage(S.cv, Math.round(-S.ax * zp), Math.round(-S.ay * zp), Math.round(S.cv.width * zp), Math.round(S.cv.height * zp));
          if (!C.vuelve || !C.anda || b.i === 1) { const K = spriteCarga(b.i - 1), lomo = -8.6; ctx.fillStyle = "#3a2418"; ctx.fillRect(-4 * zp, lomo * zp, 7 * zp, 1.2 * zp); ctx.drawImage(K.cv, Math.round((-3.6) * zp - K.ax * 0), Math.round((lomo - K.cv.height + 1) * zp), Math.round(K.cv.width * zp), Math.round(K.cv.height * zp)); } ctx.restore(); continue; }
        if (tipo === 2) {
          if (TALADOS.size && ARBOLES.has(c[0])) { const cuando = TALADOS.get(claveArbol(c));
            if (cuando) { const ed = (Date.now() - cuando) / CRECE; if (ed >= 1) TALADOS.delete(claveArbol(c)); else {
              const R = (a, b, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.round(w * z), Math.round(h * z)); };
              R(-3, -1, 7, 2, "rgba(10,6,24,.3)"); R(-2, -3, 5, 3, "#5a3a24"); R(-2, -4, 5, 1, "#d9b47a"); R(-1, -4, 2, 1, "#b8905a"); R(-3, -1, 1, 1, "#5a3a24"); R(3, -1, 1, 1, "#5a3a24"); // el tocón, con su corte
              if (ed < 0.02) { R(4, -2, 9, 2, "#6a4528"); R(4, -2, 9, 1, "#8a5a34"); R(12, -2, 1, 2, "#d9b47a"); } // el tronco recién caído, un momento
              if (ed > 0.5) { R(0, -8, 1, 4, "#4a7a3a"); R(-1, -9, 3, 2, "#6ab04a"); if (ed > 0.8) R(-2, -11, 5, 3, "#5aa040"); } // el brote
              continue; } } }
          const tala = ARBOLES.has(c[0]) ? gente.find((q) => q.job && q.job.fase === "talar" && q.job.k === claveArbol(c)) : null;
          objetoVivo(ctx, c[0], c[1], c[2], x + (tala ? Math.round(Math.sin(t * 22) * 0.6 * z) : 0), y, z, t); continue; }
        if (tipo === 1) {
          if (c.vuela) { // medusa del aire: flota, con tentáculos que ondulan y su sombra en el suelo
            const S = SF.medusa[0], yy = y - 30 + 0; const sube = (14 + Math.sin(t * 0.9 + c.fase) * 5) * zp, dx = Math.sin(t * 0.4 + c.fase) * 10 * zp, Y = y - 1e5 - sube, X = x + dx;
            ctx.fillStyle = "rgba(10,6,24,.25)"; ctx.fillRect(X - 4 * zp, y - 1e5, 8 * zp, 2 * zp);
            ctx.globalAlpha = 0.85; for (let k = 0; k < 4; k++) for (let j = 0; j < 6; j++) { ctx.fillStyle = j % 2 ? "#ff8fd8" : "#ffc8ee"; ctx.fillRect(X + (k * 2 - 3 + Math.sin(t * 3 + j * 0.8 + k) * 0.8) * zp, Y + j * zp * 1.2, zp, zp); }
            ctx.globalAlpha = 1; ctx.drawImage(S.cv, X - S.ax * zp, Y - S.ay * zp - 2 * zp, S.cv.width * zp, S.cv.height * zp);
            ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 2 + c.fase); const rr = 14 * zp; ctx.drawImage(halo("#ff8fd8"), X - rr, Y - 2 * zp - rr, rr * 2, rr * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
            continue;
          }
          const fr = (!c.mueve && c.pose && SF[c.tipo + c.pose]) || SF[c.tipo], S = fr[c.mueve ? Math.floor(c.fase * (c.tipo === "lagarto" ? 14 : 7)) % fr.length : 0];
          ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.fillRect(Math.round(x - S.cv.width * 0.3 * zp), Math.round(y), Math.round(S.cv.width * 0.6 * zp), Math.max(1, Math.round(zp)));
          const pace = !c.mueve && c.tipo !== "lagarto" && Math.sin(t * 0.7 + c.fase) > 0.6 ? zp : 0; // agachan la cabeza a comer
          ctx.save(); ctx.translate(Math.round(x), Math.round(y + pace * 0)); if (c.dir < 0) ctx.scale(-1, 1); if (c.cria) ctx.scale(0.6, 0.6);
          ctx.drawImage(S.cv, Math.round(-S.ax * zp), Math.round(-S.ay * zp), Math.round(S.cv.width * zp), Math.round(S.cv.height * zp)); ctx.restore();
          if (c.tipo === "ciervo" || c.tipo === "babosa") { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 2 + c.fase); const rr = (c.tipo === "ciervo" ? 16 : 8) * zp; ctx.drawImage(halo(c.tipo === "ciervo" ? "#5fd8ff" : "#c06bff"), x - rr, y - 5 * zp - rr, rr * 2, rr * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
          continue;
        }
        const p = c;
        p._sx = x; p._sy = y; p._z = zp;
        if (zp < 0.9) { ctx.fillStyle = p.id === "emperador" ? "#ffd23f" : (p.pal && p.pal.c) || "#ffffff"; ctx.fillRect(Math.round(x - 1.5), Math.round(y - 5), 3, 5); continue; }
        if (!(p.tarea === "duerme" && p.estado === "tarea")) { ctx.fillStyle = "rgba(10,6,24,.35)"; ctx.fillRect(Math.round(x - 3 * zp), Math.round(y), Math.round(6 * zp), Math.max(1, Math.round(zp))); }
        if (p.brinco > reloj) { ctx.save(); ctx.translate(0, -Math.round(Math.abs(Math.sin((p.brinco - reloj) * 7)) * 5 * zp)); sprite(ctx, p, x, y, zp); ctx.restore(); continue; } // 🎒 el vecino cuyo dueño escribe en el chat del directo da un salto (solo lo pone la página del directo)
        sprite(ctx, p, x, y, zp);
      }
      TAPAN = []; vidaLenta(ctx, pant, W, H, z, zp, t, SF); rotuloCueva(ctx, pant, W, H, z, t); campoDoma(ctx, pant, W, H, z, t); pintaCeremonia(ctx, pant, W, H, zp, t);
      humoCasas(ctx, pant, W, H, z, t);
      ambienteAlien(ctx, pant, W, H, z, t);
      if (zp >= 0.9) campoSuperEncima(ctx, pant, W, H, z, t, zp);
      if (zp >= 0.9 && TAPAN.length) for (const [p, x, y] of vis) { // quien está delante de algo que se acaba de pintar, otra vez encima
        if (!TAPAN.some((r2) => y >= r2.yb - 0.5 * zp && y - 16 * zp < r2.yb && Math.abs(x - r2.x) < r2.w / 2 + 5 * zp && y - 14 * zp < r2.yb && y > r2.yb - r2.h - 30 * zp)) continue;
        ctx.fillStyle = "rgba(10,6,24,.35)"; ctx.fillRect(Math.round(x - 3 * zp), Math.round(y), Math.round(6 * zp), Math.max(1, Math.round(zp))); sprite(ctx, p, x, y, zp); }
      // bandadas: pájaros de día y murciélagos de noche, con su sombra en el suelo
      if (z >= 0.6) for (const b of voladores) {
        const wx0 = envolver(b.x0 + b.v * t, PW), n = nocturnidad(Math.floor(wx0 / T));
        if (b.tipo === "pajaro" ? n > 0.45 : n < 0.55) continue;
        const fr = SF[b.tipo], dirb = b.v > 0 ? 1 : -1;
        for (let i = 0; i < b.n; i++) {
          const fila = Math.ceil(i / 2), lado = i % 2 ? 1 : -1, wx = wx0 - dirb * fila * 14, wy = b.y + lado * fila * 9 + Math.sin(t * 1.5 + b.f + i) * 3;
          const [x, y] = pant(wx, wy); if (x < -40 || y < -80 || x > W + 40 || y > H + 60) continue;
          ctx.fillStyle = "rgba(10,6,24,.18)"; ctx.fillRect(x - 3 * zp, y + 26 * zp, 6 * zp, 2 * zp);
          const S = fr[Math.floor(t * 6 + i * 0.7 + b.f) % 2]; ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (dirb < 0) ctx.scale(-1, 1); ctx.drawImage(S.cv, Math.round(-S.ax * zp), Math.round(-S.ay * zp), Math.round(S.cv.width * zp), Math.round(S.cv.height * zp)); ctx.restore();
        }
      }
      // naves de día, con volumen, su sombra y luces que parpadean
      for (const n of naves) {
        // al acercarse a la noche se elevan y se desvanecen poco a poco (antes desaparecían de golpe)
        const wx = envolver(n.x0 + n.v * t, PW), na = Math.max(0, Math.min(1, (0.6 - nocturnidad(Math.floor(wx / T))) / 0.3)); if (na <= 0) continue;
        const [x, y] = pant(wx, n.y), mg = 16 * z + 40; if (x < -mg || y < -mg || x > W + mg || y > H + mg + 40 * z) continue;
        const S = SF[["nave0", "nave1", "ovni"][n.tipo]][0], f = n.v > 0 ? 1 : -1, yy = y - 26 * z - (1 - na) * 40 * z + Math.sin(t * 2 + n.f) * z * 1.5;
        ctx.globalAlpha = na; ctx.fillStyle = "rgba(10,6,24,.25)"; ctx.fillRect(x - S.cv.width * 0.35 * z, y, S.cv.width * 0.7 * z, 2.5 * z);
        ctx.save(); ctx.globalAlpha = na; ctx.translate(Math.round(x), Math.round(yy)); if (f < 0) ctx.scale(-1, 1);
        ctx.drawImage(S.cv, Math.round(-S.ax * z), Math.round(-S.ay * z), Math.round(S.cv.width * z), Math.round(S.cv.height * z));
        if (n.tipo === 2) for (let k = 0; k < 5; k++) { ctx.fillStyle = Math.floor(t * 4) % 5 === k ? "#ffd23f" : "#5a5e6a"; ctx.fillRect(Math.round((-8 + k * 4) * z), Math.round(-2 * z), Math.ceil(z), Math.ceil(z)); }
        ctx.restore();
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = na * (0.5 + 0.3 * Math.sin(t * 9 + n.f));
        const ex = x - f * (S.ax + 1) * z, rr = 8 * z; ctx.drawImage(halo(n.tipo === 2 ? "#7ae8c8" : "#ff9a3a"), (n.tipo === 2 ? x : ex) - rr, yy - 3 * z - rr, rr * 2, rr * 2);
        if (n.tipo === 2) { ctx.globalAlpha = 0.12 * na; ctx.fillStyle = "#7affd8"; ctx.beginPath(); ctx.moveTo(x - 3 * z, yy); ctx.lineTo(x + 3 * z, yy); ctx.lineTo(x + 9 * z, y); ctx.lineTo(x - 9 * z, y); ctx.fill(); } // rayo del ovni
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      // la nave de los recién llegados: baja, abre el rayo mientras salen y se va
      if (LLEGADA && !cam.sinNave) {
        const A = LLEGADA, tb = A.a + 1.3, tf = A.fin + 0.8, k = t < tb ? sm(Math.min(1, (t - A.a) / 1.3)) : t < tf ? 1 : 1 - sm(Math.min(1, (t - tf) / 1.4));
        if (t > A.a && k > 0.001) {
          const [x, y] = pant(A.x, A.y), G = A.grande, S = (A.arca ? SF.arca : G ? SF.transbordador : SF.ovni)[0], zs = z * (G ? 2 : 2.4), yy = y - ((A.arca ? 58 : G ? 34 : 14) + (1 - k) * (A.arca ? 330 : 190)) * z + Math.sin(t * 2) * z, an = A.arca ? 5 : G ? 3 : 1;
          ctx.fillStyle = `rgba(10,6,24,${0.3 * k})`; ctx.fillRect(x - 18 * an * z * k, y + 1, 36 * an * z * k, 3 * (G ? 2 : 1) * z);
          if (t > tb - 0.2 && t < tf + 0.3) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.22 + 0.06 * Math.sin(t * 8); ctx.fillStyle = "#7affd8"; ctx.beginPath(); const b0 = A.arca ? 30 : G ? 16 : 6, b1 = A.arca ? 62 : G ? 34 : 16, by = G ? yy : yy + 4 * z; ctx.moveTo(x - b0 * z, by); ctx.lineTo(x + b0 * z, by); ctx.lineTo(x + b1 * z, y + 2 * z); ctx.lineTo(x - b1 * z, y + 2 * z); ctx.fill(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
          ctx.drawImage(S.cv, Math.round(x - S.ax * zs), Math.round(yy - S.ay * zs), Math.round(S.cv.width * zs), Math.round(S.cv.height * zs));
          if (!G) for (let q = 0; q < 5; q++) { ctx.fillStyle = Math.floor(t * 5) % 5 === q ? "#ffd23f" : "#5a5e6a"; ctx.fillRect(Math.round(x + (-8 + q * 4) * zs / 1), Math.round(yy - 2 * zs + 0 * zs), Math.ceil(zs), Math.ceil(zs)); }
        }
      }
      if (z >= 0.25) batalla(ctx, pant, W, H, z, Math.max(0.6, zp), t);
      if (EFECTO && t >= EFECTO.a && t <= EFECTO.b) efectos(ctx, EFECTO, t, W, H, pant, z);
      { const C = vela("cielo"); if (C === "fuegos" || C === "estrellas") efectos(ctx, { tipo: C === "fuegos" ? "fuegos" : "meteoritos", a: -1e9, b: 1e9 }, t, W, H, pant, z); }
      if (vela("cielo") === "cometa") efectos(ctx, { tipo: "cometa", a: -1e9, b: 1e9 }, t, W, H, pant, z); // 🎬 lo pide el chat del directo
      sueltaRotulos(ctx);
      cielo(ctx, cam, W, H, z, t, pant);
      // iconos de lo que hacen, bocadillos y nombres de los lugares
      ctx.textAlign = "center"; const techo = (p) => (p.raza ? RAZAS[p.raza].h + (p.raza === "mente" ? 9 : 1.5) : p.id === "emperador" && !p.diseno ? 72 * TAM_EMP[NIVEL_PUEBLO] + 3 : p.trofeo ? 23 : 15.5 * Math.max(1, (p.escala || 1) * 0.94) + (p.vuelo || 0) * 3); // hasta dónde llega cada uno: los aliens son más altos (o más bajos) que una persona
      if (zp >= 2.4) for (const [p, x, y] of vis) if (p.estado === "tarea" && p.icono) { ctx.font = `${Math.round(Math.min(22, 3.2 * zp))}px sans-serif`; ctx.fillText(p.icono, x, y - (techo(p) + 0.5) * zp); }
      const CEREM = ceremonia(), callan = CEREM && CEREM.s < 11; // en la ceremonia solo se oye a los del cortejo y al Emperador
      if (zp >= 1.8 && !cam.sinNombres && EMP && !EMP.oculto) for (const p of PERROS) if (p.dice && reloj < p.hasta) { const [x, y] = pant(p.x, p.y); if (x > 0 && x < W && y > 0 && y < H) bocadillo(ctx, x, y - 10.5 * zp, p.dice, zp); }
      if (zp >= 1.8 && !cam.sinNombres) for (const [p, x, y] of vis) if (p.dice && reloj < p.hasta && (!callan || (CEREM.s > 0 && (p.incu || p === EMP)))) bocadillo(ctx, x, y - (p.raza || p.id === "emperador" ? techo(p) + 1.5 : p.escala ? 24 : 17) * zp, p.dice, zp);
      if (zp >= 1.8 && !cam.sinNombres) for (const e of EXTRAS) if (e.rotulo) e.rotulo(ctx, pant, z, zp, bocadillo, W, H); // 🎒 sus nombres y lo que dicen
      // de muy cerca, el nombre de cada uno encima (los apuntados, en blanco con su rango; los demás, más tenues)
      if (zp >= 3.4 && !cam.sinNombres) {
        const fsN = Math.round(Math.max(12, Math.min(18, 1.6 * zp + W / 160)) * LETRA); ctx.font = `700 ${fsN}px sans-serif`; ctx.lineJoin = "round";
        // con mucha gente los nombres se pisarían: primero el vecino del día, los especiales y los de más rango; el que no cabe, no sale
        const puestos = [], prio = (p) => (p.vecino ? 100 : 0) + (p.especial ? 50 : 0) + (p.rango || 0) * 5 + (p.apuntado ? 2 : 0);
        for (const [p, x, y] of [...vis].sort((a, b) => prio(b[0]) - prio(a[0]))) {
          if (p.id === "emperador" || p.oculto || (p.dice && reloj < p.hasta)) continue;
          const txt = p.skin === "traidor" ? `☠️ ${p.nombre} · Comandante alien` : (p.rango ? PlanetaMotor_RANGOS[p.rango][1] + " " : "") + p.nombre, yy = y - techo(p) * zp, w2 = ctx.measureText(txt).width / 2 + 3;
          if (puestos.some((q) => Math.abs(q[0] - x) < q[2] + w2 && Math.abs(q[1] - yy) < fsN + 2)) continue; puestos.push([x, yy, w2]);
          ctx.globalAlpha = p.apuntado || p.especial ? 1 : 0.7; ctx.lineWidth = 5 * LETRA; ctx.strokeStyle = "rgba(12,8,30,.85)"; ctx.strokeText(txt, x, yy);
          ctx.fillStyle = p.skin === "traidor" ? "#ff3a4a" : p.apuntado ? RANGO_COL[p.rango || 0] : p.alien ? "#7affc8" : p.especial ? "#ffd23f" : "#cfc8ff"; ctx.fillText(txt, x, yy);
        }
        ctx.globalAlpha = 1;
      }
      // el vecino del día (lo elige el turno de cada noche): estrella dorada encima y su cartel
      if (VECINO && VECINO._sx != null && zp >= 0.9) {
        const s = Math.max(9, W / 70, Math.min(26, 2.4 * zp)), x = VECINO._sx, y = VECINO._sy - (zp >= 3.4 ? 15.5 * zp + 22 + s : 17 * zp) - (VECINO.dice && reloj < VECINO.hasta ? 9 * zp + 14 : 0) - Math.sin(t * 3) * 1.5 * Math.min(zp, 6);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 4); ctx.drawImage(halo("#ffd23f"), x - s * 2.2, y - s * 2.2, s * 4.4, s * 4.4); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "#ffd23f"; ctx.strokeStyle = "#5a3a00"; ctx.lineWidth = Math.max(1, s / 6); ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? s * 0.45 : s; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
        if (zp >= 1.8) { const fs = Math.round(Math.max(11, Math.min(28 * LETRA, Math.max(2.6 * zp, W / 60) * LETRA))); ctx.font = `800 ${fs}px sans-serif`; const txt = "Vecino del día", w = ctx.measureText(txt).width + 14, yy = y - s - fs * 0.6;
          ctx.fillStyle = "rgba(90,58,0,.88)"; ctx.fillRect(x - w / 2, yy - fs * 0.6, w, fs * 1.2); ctx.fillStyle = "#ffd23f"; ctx.textBaseline = "middle"; ctx.fillText(txt, x, yy); ctx.textBaseline = "alphabetic"; }
      }
      // de media distancia, un rombo del color de su rango encima de cada apuntado con rango (de cerca ya lo dice el nombre)
      if (zp >= 1.4 && zp < 3.4) for (const [p, x, y] of vis) if (p.apuntado && p.rango) {
        const s2 = Math.max(2.5, zp * 1.1), yy = y - 15 * zp; ctx.save(); ctx.translate(x, yy); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "#120c20"; ctx.fillRect(-s2 - 1, -s2 - 1, 2 * s2 + 2, 2 * s2 + 2); ctx.fillStyle = RANGO_COL[p.rango]; ctx.fillRect(-s2, -s2, 2 * s2, 2 * s2); ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.fillRect(-s2, -s2, s2, s2 * 0.6); ctx.restore();
      }
      for (const [p, x, y] of vis) if (p.id === "emperador" && zp >= 1.5 && !callan && !(p.dice && reloj < p.hasta)) { ctx.font = `700 ${Math.max(11, Math.min(18, 3.2 * zp)) * LETRA}px sans-serif`; ctx.fillStyle = "#ffd23f"; ctx.fillText("👑 Emperador", x, y - (techo(p) + 1) * zp); }
      if (z <= 3 && !SIN) for (const L of LUGARES_T) {
        if (L.id === "aliens" && hora != null && (estado.dia || 1) < 5) continue; // en los vídeos, la base alien no se nombra hasta que el misterio se desvela (día 5)
        const [x, y] = pant(L.tx * T, L.ty * T - (L.id === "palacio" ? [70, 70, 108, 106, 146, 160][NIVEL_PUEBLO] : 40)); if (x < -150 || x > W + 150 || y < -40 || y > H + 40) continue;
        ctx.font = `800 ${Math.round(12 + 3 * Math.min(3, z))}px sans-serif`; const w = ctx.measureText(L.nombre).width + 18;
        ctx.fillStyle = "rgba(8,5,22,.72)"; ctx.fillRect(x - w / 2, y - 14, w, 24); ctx.fillStyle = L.id === "palacio" ? "#ffd23f" : "#ffffff"; ctx.fillText(L.nombre, x, y + 4);
      }
      // (mapa grande) las tierras nuevas, con su nombre provisional
      if (z <= 3 && !SIN) for (const L of TIERRAS) { const [x, y] = pant(L.tx * T, L.ty * T - 30); if (x < -200 || x > W + 200 || y < -40 || y > H + 40) continue; const txt = (z < 0.9 ? "❓ " : "") + L.nombre + (z < 0.9 ? " · por descubrir" : ""); ctx.font = `800 ${Math.round(12 + 3 * Math.min(3, z))}px sans-serif`; const w = ctx.measureText(txt).width + 18; ctx.fillStyle = "rgba(8,5,22,.72)"; ctx.fillRect(x - w / 2, y - 14, w, 24); ctx.fillStyle = "#cfe6ff"; ctx.fillText(txt, x, y + 4); }
      ctx.globalAlpha = 1;
      rotuloInv(ctx, W, H, t); // 🎬 el rótulo de la invasión, encima de todo
    }

    // ¿quién hay bajo el puntero? (en píxeles de pantalla, tras dibujar)
    // lo que se puede tocar y no es una persona: vitrinas y museo, cofre, monumentos, edificios y casas → { x, y, titulo, linea, texto }
    const HISTORIA = { "unas huellas gigantes": "Cada una mide como una cabaña. Van en una sola dirección: hacia el sur.", "un cristal que canta": "Si acercas el oído, tararea. Cada noche, una nota distinta.", "una nave enterrada": "Un trozo del casco. El metal sigue templado y nadie sabe por qué.", "una cueva con dibujos": "Copia de los dibujos: un palacio, dos soles y mucha gente. ¿Somos nosotros?", "un huevo enorme": "Pesa más que un trotador. Ayer se movió un poco.", "un mapa antiguo": "Dibuja el planeta entero… con un continente que aún no hemos pisado.", "una fuente de agua dulce": "Un frasco del agua. Quien la bebe duerme como un tronco.", "una estatua sin cara": "Alguien le borró el rostro a propósito. La corona sí la dejó.", "un nido de medusas": "Vacío, por suerte. Todavía brilla a oscuras.", "una puerta en una roca": "Solo trajo el pomo. La puerta no se abre desde este lado." };
    const EDIFICIO = { panaderia: ["🍞 Panadería", "Reparte pan de 7 a 10 y de 17 a 18:30"], forja: ["🔨 Forja", "Espadas y herraduras"], capilla: ["⛪ Capilla", "La campana suena a las 12 y a las 21"], taberna: ["🍺 Taberna", "Abre por la noche"], mercado: ["🛒 Mercado", "Hoy se cambia de todo"], estatua: ["🗽 Estatua del Emperador", "Por los primeros 10 habitantes"], granja: ["🌾 Granja", "Se cosecha al caer la tarde"], molino: ["🌬️ Molino", "Muele el grano"], torre_magia: ["🔮 Torre de magia", "Brilla toda la noche"], faro: ["🗼 Faro", "Guía a las naves"], colonia_dia: ["🏕️ Colonia", "La fundó la expedición"], colonia_noche: ["🏕️ Colonia", "La fundó la expedición"], invernadero: ["🌿 Invernadero", "Plantas de los dos lados"], portal: ["🌀 Portal", "Nadie sabe adónde lleva"], nave_varada: ["🚀 Nave del Explorador", ""], mina: ["⛏️ Mina", "De aquí sale el hierro"], cantera: ["🪨 Cantera", "Piedra para la muralla"], aserradero: ["🪵 Aserradero", "Troncos que se vuelven tablones"], extractor: ["🛢️ Extractor", ""], fundicion: ["🔥 Fundición", "Funde el hierro de la mina"], ladrilleria: ["🧱 Ladrillería", ""], carpinteria: ["🪑 Carpintería", ""], taller_cristal: ["🔮 Taller de cristal", ""], ensambladora: ["🤖 Ensambladora", "Aquí nacen los robots"], hoguera_grande: ["🔥 Gran hoguera", ""], crater: ["☄️ Cráter", ""], casas: ["🏘️ Casas nuevas", ""], ciudad: ["🏙️ Ciudad", ""], puerto_espacial: ["🛰️ Puerto espacial", ""] };
    function cosa(wx, wy) {
      wx = envolver(wx, PW); const P0 = LUGARES.palacio, en = (cx, cy, a, b, c, d) => { const dx = haciaX(wx, cx, PW), dy = wy - cy; return dx >= a && dx <= c && dy >= b && dy <= d; };
      if (EMP && !EMP.oculto) for (const p of PERROS) if (en(p.x, p.y, -7, -13, 7, 2)) return { x: p.x, y: p.y - 14, titulo: `🐕 ${p.nombre || (p.i ? "Border collie" : "Sabueso")}`, linea: `${p.i ? "Border collie" : "Sabueso"} del Emperador · ` + ({ guarda: "vigila el trono", juega: "está jugando", saluda: "pide mimos", duerme: "duerme", tumbado: "descansa un rato", alerta: "¡en guardia!", sigue: "va con el Emperador", vuelve: "vuelve a su puesto" }[p.hace] || ""), texto: p.i ? "Orejas de punta, melena blanca y un ojo en cada invitado. Nadie entra al palacio sin que lo huela." : "Orejas larguísimas y cara de no haber roto un plato. Manda más que el Emperador." };
      if (hora == null) { const H2 = hallazgosHasta(), mx = P0.x + MUSEO_DX, my = P0.y + 16, hoy = Number(estado.dia) || 1;
        for (const [v, { i }] of fuera4(H2).entries()) { const [ax, ay] = VITRINA(v), vx = mx + ax, vy = my + ay; if (!en(vx, vy, -10, -34, 10, 3)) continue; const R = rutaDe(claveDia(new Date(Date.now() - (i + 1) * 864e5)));
          return { x: vx, y: vy, titulo: "🏺 " + H2[i][0].toUpperCase() + H2[i].slice(1), linea: `Lo trajo El Explorador el día ${hoy - i - 1} · ${R.dest.nombre}`, texto: HISTORIA[H2[i]] || "" }; }
        if (H2.length && en(mx, my, -42, -66, 44, 4)) return { x: mx, y: my - 40, titulo: "🏛️ Museo del Explorador", linea: `${H2.length} ${H2.length > 1 ? "hallazgos" : "hallazgo"} · uno nuevo cada día`, texto: (() => { const d = [...new Set(H2)].filter((q) => !fuera4(H2).some((f) => f.que === q)); return d.length ? `Dentro: ${d.join(", ")}. ` : ""; })() + "Toca una vitrina para ver qué es. El Explorador sale cada día y vuelve por la tarde." }; }
      if (TESORO > 0 && en(P0.x, P0.y, 57, -16, 104, 20)) return { x: P0.x + 75, y: P0.y - 2, titulo: "💰 Tesoro Imperial", linea: `${TESORO} monedas`, texto: "Cada «me gusta» en un vídeo es una moneda. Al llenarse el cofre, se construye también lo que perdió una votación." };
      { const n = (estado.habitantes || []).length, l = METAS.filter((m) => n >= m); for (let i = 0; i < l.length; i++) if (en(P0.x - monX(i), P0.y + 44, -11, -46, 12, 6)) return { x: P0.x - monX(i), y: P0.y + 34, titulo: `🏅 Monumento a los ${l[i]}`, linea: `Se levantó al llegar a ${l[i]} habitantes`, texto: "" }; }
      if (en(P0.x, P0.y, -40, -60, 44, 4)) { const n = (estado.habitantes || []).filter((h) => h && h.nombre).length, sig = [30, 120, 300, 700].find((k) => k > n); return { x: P0.x, y: P0.y - 40, titulo: "🏰 Palacio del Emperador", linea: ["De los primeros colonos", "De los primeros colonos", "Era del pueblo: cuatro torres nuevas", "Era industrial: chapa, reloj y vapor", "Era de neón: rascacielos imperial", "Imperio espacial: el palacio flota"][NIVEL_PUEBLO], texto: sig ? `Crece con todos: cambia al llegar a ${sig} vecinos (somos ${n}).` : "Ha llegado a lo más alto." }; }
      if (TRIB && en(TRIB.x, TRIB.y, -26, -34, 26, 5)) return { x: TRIB.x, y: TRIB.y - 34, titulo: "🎙️ Tribuna del presidente", linea: PRESI ? `Preside ${PRESI.nombre}` : "", texto: mitin() ? "Está dando un discurso ahora mismo. El Emperador escucha… y toma nota." : "Discurso a las 12 y a las 20. Lo pidió en un comentario antes que nadie, y el puesto es suyo." };
      if (CAMPO && en(CAMPO.x, CAMPO.y, -CAMPO.an, -CAMPO.al - 10, CAMPO.an, CAMPO.al)) return { x: CAMPO.x, y: CAMPO.y - CAMPO.al, titulo: "⚔️ Cuartel imperial", linea: `${SOLDADOS.length} ${SOLDADOS.length === 1 ? "guerrero" : "guerreros"}${RECLUTAS.length ? ` y ${RECLUTAS.length} ${RECLUTAS.length === 1 ? "guardia" : "guardias"}` : ""}${JEFE ? ` a las órdenes de ${JEFE.nombre}` : ""}`, texto: instruccion() ? "Están entrenando ahora mismo. ¿Quieres unirte? Comenta «quiero ser guerrero»." : "Entrenan de 9 a 13:30, de 16:30 a 20 y de 21 a 23. ¿Quieres unirte? Comenta «quiero ser guerrero»." };
      if (CAMPOS && en(CAMPOS.x, CAMPOS.y, -CAMPO_S.A - 4, -CAMPO_S.B * 2 - 42, CAMPO_S.A + 4, 6)) { const N = SUPERS.length, E = entrenoS() ? EJERCICIO_S()[0] : null; return { x: CAMPOS.x, y: CAMPOS.y - CAMPO_S.B * 2, titulo: "🦸 Campo de superhombres", linea: `${N === 1 ? "Entrena" : "Entrenan"} ${SUPERS.slice(0, 3).map((p) => `${p.nombre} (${p.rol})`).join(", ")}${N > 3 ? ` y ${N - 3} más` : ""}`,
        texto: (E ? `Ahora mismo: ${{ vuelo: "vuelo por los aros", rocas: "levantar rocas", rayos: "puntería con rayos contra los robots", pose: "aterrizaje con pose" }[E]}. ` : "De 8:30 a 11:30 y de 16:30 a 19:30: vuelo por los aros, rocas, rayos contra los robots y aterrizajes con pose. ") + "Las capas del perchero son de repuesto. ¿Tienes poderes? Comenta «quiero ser superhéroe»." }; }
      if (DOMA && en(DOMA.x, DOMA.y, -104, -106, 104, 6)) return { x: DOMA.x, y: DOMA.y - 96, titulo: "🐾 Campo de doma", linea: `${DOMAN.length === 1 ? "Doma" : "Doman"} ${DOMAN.slice(0, 3).map((p) => p.nombre).join(", ")}${DOMAN.length > 3 ? ` y ${DOMAN.length - 3} más` : ""}`, texto: doman() ? "Ahora mismo preparan animales del planeta para defenderlo. ¿Quieres ayudar? Comenta «quiero ser domador de animales»." : "De 9 a 13:30 y de 16 a 20 preparan animales del planeta para defenderlo. Luego vuelven a casa." };
      if (CUEVA && en(CUEVA.x, CUEVA.y, -52, -60, 52, 10)) { const I = incursion(), n = equipoEmp(estado); return { x: CUEVA.x, y: CUEVA.y - 50, titulo: "🕳️ Cueva perdida", linea: I ? (I.fase === "ida" ? `Dentro van a por algo: ${I.van.slice(0, 3).map((p) => p.nombre).join(", ")}` : `${I.van.map((p) => p.nombre).join(", ")}`) : `El Emperador ya lleva ${n} de ${PIEZAS_EMP.length} piezas`, texto: "Cada tarde, a las 13:30, cinco vecinos de armas entran a buscar equipo para el Emperador. Vuelven sobre las 15:45." + (n ? ` Lo último: ${PIEZAS_EMP[n - 1][1]}. ${PIEZAS_EMP[n - 1][2]}` : "") }; }
      if (hayCementerio() && en(CEM.x, CEM.y, -54, -40, 54, 38)) { const C = caidos(), n = (estado.habitantes || []).filter((h) => h && h.renacido).length; return { x: CEM.x, y: CEM.y - 34, titulo: "🪦 Cementerio", linea: C?.fase === "ritual" ? `Descansa ${C.lista.map((c) => c.nombre).join(", ")} · ritual al ${Math.floor(C.u * 100)} %` : n ? `${n} ${n > 1 ? "vecinos murieron y volvieron" : "vecino murió y volvió"}` : "", texto: "Quien cae defendiendo el planeta descansa aquí hasta que el Nigromante lo revive. Pero vuelve con otro aspecto." }; }
      { const A = LUGARES.aliens; for (const o of horda()) if (en(A.x + o.x, A.y + o.y, -o.w / 2, -(RAZAS[o.k] || BASE_M[o.k]).h, o.w / 2, 2)) { const q = RAZAS[o.k] || BASE_M[o.k]; return { x: A.x + o.x, y: A.y + o.y - q.h, titulo: `${q.i} ${q.n}`, linea: o.base ? (o.hecho < 1 ? `Lo están levantando: ${Math.round(o.hecho * 100)} %` : "De la base alien") : "De la horda alien", texto: q.d }; } }
      { const A = LUGARES.aliens, V = invasion(); if (en(A.x, A.y, -80, -60, 80, 40)) return { x: A.x, y: A.y - 40, titulo: "👽 Base alienígena", linea: V?.fase === "cuenta" ? `${V.naves} naves y ${horda().filter((o) => !o.base).length} criaturas · atacan el 31` : `${horda().filter((o) => !o.base).length} criaturas. Y siguen llegando`, texto: V?.fase === "cuenta" ? `Somos ${V.n} de ${V.meta}. Con ${V.meta} vecinos, el palacio aguanta.` : "Nadie sabe a qué han venido." }; }
      let m = null, md = 1e9; for (const o of obras) { if (/muro/.test(o.tipo)) continue; const [a, b, c, d] = caja(o); if (!en(o.x, o.y, a - 3, b - 6, c + 3, d + 4)) continue; const q = Math.abs(haciaX(wx, o.x, PW)) + Math.abs(wy - o.y); if (q < md) { md = q; m = o; } }
      if (!m) return null; const alto = m.y - 14;
      if (/^(casa|tienda|bloque)_(dia|noche)/.test(m.tipo)) return { x: m.x, y: alto, titulo: { casa: "🏠 Casa libre", tienda: "⛺ Tienda libre", bloque: "🏢 Pisos libres" }[m.tipo.split("_")[0]], linea: "Todavía no tiene dueño", texto: "Comenta «ME APUNTO» en un vídeo y puede ser tuya. Está lista para entrar a vivir." };
      if (m.gratis) return { x: m.x, y: alto, titulo: `🏠 Casa de ${m.dueno}`, linea: "Terminada", texto: "Era una de las casas libres: llegó y se la encontró hecha. Hay quien nace con estrella." };
      if (m.dueno) return { x: m.x, y: alto, titulo: `🏠 Casa de ${m.dueno}${((d) => d?.usuario && d.nombre !== "@" + d.usuario ? ` (@${d.usuario})` : "")(gente.find((p) => p.apuntado && p.nombre === m.dueno))}`, linea: { cimientos: "Día 1: suelo y postes", casa_obra: "Día 2: paredes y tejado", cabana: "Terminada" }[m.tipo] || "", texto: m.tipo === "cabana" ? "" : "Se construye de 9:00 a 20:00. En dos días estará lista." };
      const pg = progresoObra(), E = EDIFICIO[m.tipo] || ["🏗️ " + (INDUSTRIA[m.tipo]?.n || m.tipo.replace(/_/g, " ")), ""]; return { x: m.x, y: alto, titulo: E[0], linea: enObras.includes(m) && pg < 1 ? `En obras: ${Math.round(pg * 100)} %` : `Construido el día ${m.dia || 1}`, texto: E[1] };
    }
    function quien(x, y) {
      let mejor = null, md = 1e9;
      for (const p of gente) {
        if (p._sx == null) continue;
        const z = p._z, mh = p.raza ? RAZAS[p.raza].h / 2 : 6, mw = p.raza ? RAZAS[p.raza].w * 0.4 : 5, dx = x - p._sx, dy = y - (p._sy - mh * z); // a los aliens se les toca en todo el cuerpo
        if (Math.abs(dx) < Math.max(mw * z, 8) && Math.abs(dy) < Math.max((mh + 2) * z, 10)) { const d = dx * dx + dy * dy; if (d < md) { md = d; mejor = p; } }
      }
      return mejor;
    }

    return {
      talados: TALADOS,
      efecto(tipo, a = 0, b = 1e9) { EFECTO = tipo ? { tipo, a, b } : null; },
      // llegada(a, usuarios): en el instante a aterriza una nave en la plaza del palacio y de ella salen, uno a uno, esos habitantes
      llegadaViva(falta, usuarios, dura) { const L = this.llegada(reloj + falta, usuarios, reloj + falta + dura); L.viva = true; return L; }, // la de la web a las 23:00: «falta» segundos (puede ser negativo si entras tarde)
      llegada(a, usuarios, hasta = null) { // hasta: en ese instante ya han bajado todos y la nave se va
        const P = LUGARES.palacio; let sx = P.x, sy = P.y + 46;
        for (let r2 = 0, ok = false; r2 < 60 && !ok; r2 += 3) for (let g = 0; g < 12 && !ok; g++) { const x = P.x + Math.cos(g / 12 * 6.283) * r2, y = P.y + 46 + Math.sin(g / 12 * 6.283) * r2 * 0.6; if (andable(x, y) && andable(x, y + 4)) { sx = x; sy = y; ok = true; } }
        const los = usuarios.map((u) => gente.find((p) => p.apuntado && (p.usuario === String(u).toLowerCase() || p.nombre === "@" + u || p.nombre === u))).filter(Boolean).slice(0, 200);
        const grande = los.length > 12, arca = los.length > 40, cada = hasta ? Math.max(0.4, hasta - a - 1.8) / los.length : grande ? 3.6 / los.length : 0.32; // con mucha gente: el transbordador, y bajan todos en el mismo rato
        los.forEach((p, i) => {
          p.sale = a + 1.5 + i * cada; p.oculto = true; p.primeroEnLlegar = i === 0;
          let fuera = [sx, sy + 8];
          for (let g = 0; g < 16; g++) { const ang = (i * 0.618 + g / 16) * 6.283, d = grande ? 14 + Math.sqrt(i / los.length) * (arca ? 78 : 50) : 14 + (i % 3) * 5, x = sx + Math.cos(ang) * d, y = sy + Math.abs(Math.sin(ang)) * d * 0.7 + 4; if (andable(x, y) && caminoLibre(sx, sy + 2, x, y)) { fuera = [x, y]; break; } }
          p.fuera = fuera;
        });
        LLEGADA = { x: sx, y: sy, a, grande, arca, fin: hasta ? hasta - 0.8 : los.length ? los.at(-1).sale + 1 : a + 2 };
        return LLEGADA;
      },
      PW, PH, LUGARES, obras, gente, fauna, naves, paso, dibujar: (...a) => { fijar(); SIN = Boolean(a[1]?.sinNombres); LETRA = a[1]?.letra || 1; return dibujar(...a); }, quien, cosa, minimapa: pint && pint.minimapa(), nocturnidad: (x) => nocturnidad(Math.floor(envolver(x, PW) / T)),
      PERROS, fauna, vedado, reloj: () => reloj, horda, hueste, rotas: () => rotasDe("palacio"), franja, progresoObra, enObras, faseAtaque, invasion, caidos, caravanas, estorba: () => DIN, corrales: () => Object.values(RUTA_M).map((v) => v.corral), cementerio: CEM, doma: DOMA, cueva: CUEVA, incursion, cuartel: CAMPO, tribuna: TRIB, andable, solidos: SOLIDOS, caja, anillo: () => ANILLO.slice(0, HECHOS + HOY_T), plantas: (cx, cy) => pint.objsDe(cx, cy), viaje, expediciones, vecino: () => VECINO, recursos, INDUSTRIA, TRABAJO, TURNOS, RANGO_COL, clima, eclipse, estrella, barcas: () => barcas(), hallazgos: hallazgosHasta, METAS, caminos: CAMINOS, red: RED, recorrido, reparto: () => ({ lista: panLista(), hornada: hornada(), ronda: rondaPan(), quien: REPARTE }), muralla: () => muralla(),
      vida: vidaDe, vidaCuenta: VIDA_N, // 🧠 para la ficha (por qué hace lo que hace) y para contar lo que pasa
      campoSuper: CAMPOS, supers: SUPERS, entrenoSuper: () => (entrenoS() ? EJERCICIO_S()[0] : null),
      extras: EXTRAS, caminoLibre, enCampo: enCampoV, ceremonia, mitin, llegando: () => LLEGADA, estorbo, // 🎒 para los turistas del directo (turno/planeta/emision-turistas.js): pintarse dentro del planeta y no atravesar nada
      lugarDe: (x, y) => { let m = null, md = 1e9; for (const L of LUGARES_T) { const d = Math.hypot(distX(x, L.tx * T, PW), y - L.ty * T); if (d < md) { md = d; m = L; } } return md < 400 ? m.nombre : null; },
      escena: () => escenaInv(), escenasInvasion: ESCENAS_INV, eventoVivo: (o) => { if (o && typeof o === "object") estado.evento_vivo = { ...(estado.evento_vivo || {}), ...o }; return estado.evento_vivo || null; }, // 🎬 la invasión por escenas: cuál toca y lo que elige el chat
      // Para los vídeos: el mundo en el instante t, avanzando siempre igual desde 0 (misma semilla → mismo resultado).
      irA(t) { while (reloj < t - 1e-6) paso(Math.min(1 / 30, t - reloj)); },
    };
  }

  // los rangos imperiales (los mismos que turno/herramientas/planeta.mjs; allí se calculan)
  const RANGOS = PlanetaMotor_RANGOS;
  // El mapa sale siempre igual con la misma semilla y calcularlo es lo más lento al abrir: se guarda en el navegador (IndexedDB).
  // La clave lleva las propias reglas: si cambian, se calcula otra vez. Si algo falla, crear() lo calcula como siempre.
  const firma = () => { let h = 0; for (const c of [generar, fbm, ruido3, hash3, nocturnidad].map(String).join("") + JSON.stringify([BIO_ID, LUGARES_T, PLANO, VOLCANES, MW, MH, MH0])) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
  async function preparar(semilla = 20261220) {
    if (MAPAS.has(semilla)) return;
    try {
      const pide = (q) => new Promise((ok, mal) => { q.onsuccess = () => ok(q.result); q.onerror = () => mal(q.error); q.onblocked = () => mal(new Error("bloqueada")); });
      const abre = indexedDB.open("planeta", 1); abre.onupgradeneeded = () => abre.result.createObjectStore("mapas"); const db = await pide(abre), k = `${semilla}|${firma()}`;
      const m = await pide(db.transaction("mapas").objectStore("mapas").get(k));
      if (m?.bio?.length === MW * MH && m?.alto?.length === MW * MH) { MAPAS.set(semilla, m); db.close(); return; }
      const n = generar(semilla); MAPAS.set(semilla, n);
      const tx = db.transaction("mapas", "readwrite"), st = tx.objectStore("mapas"); st.clear(); st.put({ bio: n.bio, alto: n.alto }, k); tx.oncomplete = tx.onerror = () => db.close();
    } catch {}
  }
  // ── 🏭 el cambio de época (idea del creador, 23-12-2026) ── la ciudad vieja tiembla, la luz se junta en el palacio y sale una onda que lo
  // reconstruye todo a bloques, lanzando ladrillos y chispas; al acabar, el sello con el nombre de la época. Lo usan el episodio y la web.
  // antes(ctx) y ahora(ctx) pintan las dos ciudades con la MISMA cámara; [cx, cy] = el palacio en la pantalla; k = 0…1; t = segundos (lo que brilla)
  const EPOCAS = [null, ["ALDEAS DE MADERA", "🛖", "#ffb45a", "#8a5a2b"], ["ERA DEL PUEBLO", "🏘️", "#ffe0a0", "#8b93a8"], ["ERA INDUSTRIAL", "🏭", "#ff9a3f", "#a5522e"], ["ERA DE NEÓN", "🌃", "#3fe8ff", "#ff3fa8"], ["IMPERIO ESPACIAL", "🪐", "#fff0a0", "#c3cfe6"]];
  let lienzoE = null;
  function cambioEpoca(ctx, W, H, { antes, ahora, cx, cy, k, t = 0, nivel = 3 }) {
    const sv = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, [nombre, , luz, pieza] = EPOCAS[nivel] || EPOCAS[3], S = Math.max(8, Math.round(W / 40)), RM = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy)) + S * 3;
    const K0 = 0.24, K1 = 0.72, u0 = Math.min(1, k / K0), q = (k - K0) / (K1 - K0), R = q <= 0 ? -1 : RM * Math.min(1.12, q) ** 1.25, ancho = RM * 0.13;
    if (q >= 1.12) ahora(ctx);
    else {
      const m = u0 * (q > 0 ? Math.max(0, 1 - q) : 1) * W / 260; ctx.save(); ctx.translate(Math.sin(t * 73) * m, Math.cos(t * 91) * m); antes(ctx); ctx.restore(); // tiembla
      ctx.fillStyle = `rgba(14,8,34,${0.34 * u0 * (1 - Math.max(0, Math.min(1, q)))})`; ctx.fillRect(0, 0, W, H);
      if (q > 0) { // la ciudad nueva sale a bloques por donde pasa la onda
        lienzoE ||= document.createElement("canvas"); if (lienzoE.width !== W || lienzoE.height !== H) { lienzoE.width = W; lienzoE.height = H; } ahora(lienzoE.getContext("2d"));
        const dentro = []; for (let j = 0; j * S < H; j++) { let tramo = -1; for (let i = 0; i * S <= W + S; i++) { const x = i * S, y = j * S, d = Math.hypot(x + S / 2 - cx, y + S / 2 - cy) + (hash3(i, j, 77, 5) - 0.5) * ancho * 0.9, e = R - d, hecho = e > ancho && x < W;
          if (hecho && tramo < 0) tramo = x; if (!hecho && tramo >= 0) { ctx.drawImage(lienzoE, tramo, y, Math.min(W, x) - tramo, S, tramo, y, Math.min(W, x) - tramo, S); tramo = -1; } // lo ya hecho, a tiras
          if (e > 0 && e <= ancho && x < W) dentro.push([x, y, e / ancho, hash3(i, j, 78, 5)]); } }
        for (const [x, y, e, h] of dentro) { const sube = (1 - sv(e)) * S * (0.6 + h * 1.6), w = Math.min(S, W - x); ctx.fillStyle = "rgba(10,6,24,.55)"; ctx.fillRect(x, y, w, S); ctx.drawImage(lienzoE, x, y, w, S, x, y - sube, w, S); // cada bloque cae en su sitio y se apaga
          const f = (1 - e) ** 1.4; ctx.globalAlpha = f * (h > 0.72 ? 1 : 0.72); ctx.fillStyle = h > 0.72 ? "#ffffff" : h > 0.4 ? luz : pieza; ctx.fillRect(x, y - sube, w, S); ctx.globalAlpha = f * 0.8; ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(x, y - sube, w, Math.max(2, S * 0.14)); ctx.globalAlpha = 1; }
      }
    }
    ctx.save(); ctx.globalCompositeOperation = "lighter"; // la luz se junta en el palacio y estalla
    const brillo = q <= 0 ? u0 ** 2 : Math.max(0, 1 - q * 1.6), rr = W * (0.1 + 0.42 * brillo); if (brillo > 0.01) { const G = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr); G.addColorStop(0, `rgba(255,250,220,${0.95 * brillo})`); G.addColorStop(0.3, `rgba(255,200,90,${0.5 * brillo})`); G.addColorStop(1, "rgba(255,160,60,0)"); ctx.fillStyle = G; ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); }
    ctx.restore();
    if (q <= 0) for (let i = 0; i < 90; i++) { const v = hash3(i, 1, 79, 5), a = hash3(i, 2, 79, 5) * 6.283, w = (u0 * 1.5 + v) % 1, d = (1 - w) ** 1.6 * W * 0.75, s = S * (0.18 + 0.3 * hash3(i, 3, 79, 5)); ctx.globalAlpha = Math.min(1, w * 3) * Math.min(1, u0 * 3); ctx.fillStyle = i % 3 ? luz : "#ffffff"; ctx.fillRect(Math.round(cx + Math.cos(a + w * 0.9) * d), Math.round(cy + Math.sin(a + w * 0.9) * d), s, s); }
    else for (let i = 0; i < 130; i++) { // ladrillos, chispas y engranajes que saltan al paso de la onda
      const a = hash3(i, 4, 80, 5) * 6.283, d = RM * (0.06 + 0.9 * hash3(i, 5, 80, 5) ** 0.7), nace = (d / RM) ** 0.8, e = (q - nace) / 0.34; if (e <= 0 || e >= 1) continue;
      const fz = hash3(i, 6, 80, 5), x = cx + Math.cos(a) * (d + e * W * 0.1), y = cy + Math.sin(a) * d - Math.sin(e * Math.PI) * W * (0.06 + 0.13 * fz), s = S * (0.34 + 0.42 * hash3(i, 7, 80, 5)), c = i % 4; ctx.globalAlpha = Math.min(1, (1 - e) * 3);
      const F = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + dx * s), Math.round(y + dy * s), Math.ceil(w * s), Math.ceil(h * s)); };
      if (c === 0) { F(0, 0, 0.6, 0.6, "#ffffff"); F(0.1, 0.8, 0.4, 0.8, luz); } else if (c === 1 && nivel === 3) { F(-0.2, 0.5, 1.9, 0.6, "#160f22"); F(0.5, -0.2, 0.6, 1.9, "#160f22"); F(0, 0, 1.5, 1.5, "#160f22"); F(0.15, 0.15, 1.2, 1.2, "#d0a45a"); F(0.15, 0.15, 1.2, 0.35, "#ffe0a0"); F(0.55, 0.55, 0.4, 0.4, "#160f22"); } else { F(-0.12, -0.12, 1.84, 1.04, "#160f22"); F(0, 0, 1.6, 0.8, pieza); F(0, 0, 1.6, 0.25, "rgba(255,255,255,.45)"); F(0, 0.58, 1.6, 0.22, "rgba(0,0,0,.3)"); }
    } ctx.globalAlpha = 1;
    if (q > 0 && q < 1.1) for (const [f, an, al] of [[1, S * 0.5, 0.9], [0.9, S * 0.22, 0.5]]) { ctx.strokeStyle = luz; ctx.globalAlpha = al * Math.max(0, 1 - q * 0.8); ctx.lineWidth = an; ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, R * f), 0, 6.283); ctx.stroke(); } ctx.globalAlpha = 1;
    const e = (k - 0.66) / 0.1; if (e > 0) { // el sello
      const g = e < 1 ? 1 + (1 - sv(e)) * 1.6 : 1 + 0.02 * Math.sin(t * 5), al = Math.min(1, e * 2), y = H * 0.64, F = Math.round(W * (W > H ? 0.045 : 0.082)); ctx.save(); ctx.globalAlpha = al; ctx.translate(W / 2, y); ctx.scale(g, g); ctx.rotate(-0.035); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      ctx.font = `900 ${F}px Ubuntu, system-ui, sans-serif`; const w = ctx.measureText(nombre).width + F * 1.3, h = F * 2.5; const B = (d, c) => { ctx.fillStyle = c; ctx.fillRect(-w / 2 - d, -h / 2 - d, w + d * 2, h + d * 2); }; B(F * 0.24, "#120c20"); B(F * 0.14, luz); B(0, "#1a1130"); ctx.fillStyle = "rgba(255,255,255,.09)"; ctx.fillRect(-w / 2, -h / 2, w, h * 0.45);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.fillStyle = luz; ctx.fillRect(a * (w / 2 - F * 0.32) - F * 0.09, b * (h / 2 - F * 0.32) - F * 0.09, F * 0.18, F * 0.18); } // remaches
      ctx.font = `800 ${Math.round(F * 0.5)}px Ubuntu, system-ui, sans-serif`; ctx.fillStyle = "#ffffff"; ctx.fillText("EMPIEZA UNA NUEVA ÉPOCA", 0, -F * 0.66); ctx.font = `900 ${F}px Ubuntu, system-ui, sans-serif`; ctx.strokeStyle = "#120c20"; ctx.lineWidth = F * 0.14; ctx.strokeText(nombre, 0, F * 0.34); ctx.fillStyle = luz; ctx.fillText(nombre, 0, F * 0.34); ctx.restore(); }
  }
  // 🎬 La invasión del 31-12 por escenas («a» y «b», minutos desde que empieza la batalla). En tres el público elige, y se vota en el
  // minuto y medio de antes («vota»): estado.evento_vivo = { defensa: "muralla" | "plaza", proteger: "casas" | "palacio" | "cuartel",
  // remate: "contraataque" | "escudo" }. Sin dato, o con uno que no vale, sigue sola con «defecto» (decide el Emperador). Si existe
  // estado.evento_vivo (aunque sea {}), el rótulo pide el voto en el chat. Lo lee también la herramienta del directo.
  const ESCENAS_INV = [
    { id: "llegada", nombre: "Llegan las naves", emo: "🛸", hora: "22:00", a: 0, b: 3 },
    { id: "defensa", nombre: "La primera oleada", emo: "🦷", hora: "22:03", a: 3, b: 7.5, vota: 1.5, pregunta: "¿Muralla o plaza?", opciones: ["muralla", "plaza"], defecto: "muralla" },
    { id: "proteger", nombre: "Brutos y zancudos", emo: "👹", hora: "22:07", a: 7.5, b: 12.5, vota: 1.5, pregunta: "¿Casas, palacio o cuartel?", opciones: ["casas", "palacio", "cuartel"], defecto: "palacio" },
    { id: "reina", nombre: "Llega la Reina", emo: "👑", hora: "22:12", a: 12.5, b: 17 },
    { id: "remate", nombre: "El Emperador despega", emo: "⚡", hora: "22:17", a: 17, b: 21.5, vota: 1.5, pregunta: "¿Contraataque o escudo?", opciones: ["contraataque", "escudo"], defecto: "contraataque" },
    { id: "final", nombre: "El final", emo: "🎆", hora: "22:21", a: 21.5, b: 24 },
  ];
  // para el turno: apunta en el estado dónde ha quedado cada casa, el cuartel y la cueva
  function fijarCasas(estado) { const m = crear({ estado, semilla: estado.semilla }), L = m.LUGARES, dx = (x, id) => Math.round(haciaX(x, L[id].x, m.PW)); let n = 0;
    for (const o of m.obras) { if (/^(cuartel|cueva|campo_super|doma)$/.test(o.tipo)) { estado.fijos = estado.fijos || {}; estado.fijos[o.tipo] ??= [dx(o.x, "palacio"), Math.round(o.y - L.palacio.y)]; continue; } if (!o.dueno) continue; const h = estado.habitantes.find((q) => q && q.nombre === o.dueno); if (h) { h.casa = [o.lugar, dx(o.x, o.lugar), Math.round(o.y - L[o.lugar].y), o.fila || 0, o.gratis ? 1 : 0]; n++; } } return n; }
  window.PlanetaMotor = { fijarCasas, spriteEmperador, PIEZAS_EMP, equipoEmp, nivelPueblo, cambioEpoca, EPOCAS, crear, preparar, T, MW, MH, RANGOS, RENACIDOS, spriteMonstruo, RAZAS, spriteBase, caidosDe: PlanetaCaidos };
  window.PlanetaMotor.RAMAS_IMPERIO = RAMAS_IMPERIO; window.PlanetaMotor.ramaImperial = ramaImperial; window.PlanetaMotor.spritePerro = spritePerro; window.PlanetaMotor.OFICIOS_IDS = [...Object.keys(OFICIOS), ...Object.keys(TRABAJO)]; // 🏛️ Funcionarios del Imperio y 🗂️ familias (la prueba mira que cada oficio tenga la suya)
  window.PlanetaMotor.ESCENAS_INVASION = ESCENAS_INV;
  window.PlanetaMotor.dibujaMascota = dibujaMascota; window.PlanetaMotor.MASCOTAS = MASCOTA_N; // 🐶 las mascotas de los vecinos (estado.mascotas)
})();
