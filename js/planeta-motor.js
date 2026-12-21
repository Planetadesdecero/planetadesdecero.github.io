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
  const MW = 960, MH = 420;           // baldosas (el ancho da la vuelta)
  const PW = MW * T, PH = MH * T, CH = 512; // trozos del fondo
  const DIA_X = MW * 0.25, NOCHE_X = MW * 0.75, FRONTERA = MW * 0.5; // centros de cada cara; el palacio en la frontera

  // ── azar con semilla ──
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function hash3(x, y, z, seed) { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 974711) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  const PlanetaMotor_RANGOS = [["Colono", "🏕️"], ["Ciudadano", "🏠"], ["Caballero", "⚔️"], ["Barón", "🎖️"], ["Conde", "🏅"], ["Duque", "💎"], ["Gran Duque", "🌟"]];
  const lerp = (a, b, t) => a + (b - a) * t, sm = (t) => t * t * (3 - 2 * t);
  function ruido3(x, y, z, seed) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
    const v = (a, b, c) => hash3(xi + a, yi + b, zi + c, seed);
    return lerp(lerp(lerp(v(0, 0, 0), v(1, 0, 0), xf), lerp(v(0, 1, 0), v(1, 1, 0), xf), yf), lerp(lerp(v(0, 0, 1), v(1, 0, 1), xf), lerp(v(0, 1, 1), v(1, 1, 1), xf), yf), zf);
  }
  // ruido que da la vuelta en x: se muestrea sobre un cilindro
  function fbm(tx, ty, seed, escala, oct = 4) {
    const ang = (tx / MW) * Math.PI * 2, R = (MW / escala) / (Math.PI * 2);
    let a = 0, amp = 1, f = 1, n = 0;
    for (let o = 0; o < oct; o++) { a += amp * ruido3(Math.cos(ang) * R * f, (ty / escala) * f, Math.sin(ang) * R * f, seed + o * 17); n += amp; amp *= 0.5; f *= 2; }
    return a / n;
  }
  const envolver = (x, w) => ((x % w) + w) % w;
  const distX = (a, b, w) => { const d = Math.abs(a - b) % w; return Math.min(d, w - d); };
  // 0 = pleno día, 1 = plena noche, con una franja de crepúsculo suave en las dos fronteras
  function nocturnidad(tx) { const d = Math.cos(((tx - DIA_X) / MW) * Math.PI * 2); return sm(Math.max(0, Math.min(1, 0.5 - d * 1.6))); }

  // ── colores ──
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mezclaA = (A, B, t) => [0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * t);
  const css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  // por bioma: [día, noche]
  const BIO = {
    agua: [["#2fc9d0", "#2ac2cb", "#36d2d6"], ["#0c1e4c", "#0b1b46", "#0e2252"]],
    hondo: [["#1f9fb8", "#1c97b0"], ["#071338", "#081540"]],
    arena: [["#e6b955", "#e0b14d", "#ebc15f", "#dcab48"], ["#123a5c", "#113656", "#143f62"]],
    roca: [["#b5704a", "#ad6945", "#bd774f"], ["#2b2f55", "#272b4f", "#30355e"]],
    sal: [["#f3efe4", "#ebe6d8"], ["#3a4a7a", "#354470"]],
    oasis: [["#7fbf4a", "#74b544"], ["#1d4a6b", "#1a4463"]],
    cristal: [["#e6b955", "#e0b14d"], ["#1a3f6e", "#173a66", "#1d4677"]],
    pantano: [["#c9a14a", "#c39b44"], ["#2a1f4f", "#271d4a", "#2f2357"]],
    hielo: [["#dff4ff", "#d4eefa"], ["#5d6f9e", "#56679a"]],
    pradera: [["#b08a5a", "#a8825a", "#b89262"], ["#3a3466", "#36305f", "#3e386c"]], // el crepúsculo
  };
  const BIO_ID = Object.keys(BIO);

  // ── el terreno: altura → agua/tierra/roca; humedad y «rareza» → oasis, salinas, cristal, pantano ──
  function generar(seed) {
    const bio = new Uint8Array(MW * MH), alto = new Float32Array(MW * MH);
    const B = (n) => BIO_ID.indexOf(n);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const i = y * MW + x, polo = Math.min(y, MH - 1 - y);
      let e = fbm(x, y, seed, 150, 6);
      for (const L of LUGARES_T) { const d = Math.hypot(distX(x, L.tx, MW), (y - L.ty) * 1.25); if (d < L.r) e = Math.max(e, 0.5 + 0.1 * (1 - d / L.r)); }
      alto[i] = e;
      const hu = fbm(x + 777, y, seed + 99, 70, 3), ra = fbm(x + 333, y + 50, seed + 55, 45, 3), n = nocturnidad(x);
      let b;
      if (polo < 10 + 9 * fbm(x, y, seed + 7, 30, 2)) b = "hielo";
      else if (e < 0.33) b = "hondo";
      else if (e < 0.41) b = "agua";
      else if (e > 0.68) b = "roca";
      else if (Math.abs(n - 0.5) < 0.3 + 0.25 * fbm(x, y, seed + 31, 25, 3)) b = "pradera";
      else if (n < 0.5) b = hu > 0.62 ? "oasis" : ra > 0.64 ? "sal" : "arena";
      else b = ra > 0.62 ? "cristal" : hu > 0.62 ? "pantano" : "arena";
      bio[i] = B(b);
    }
    return { bio, alto };
  }
  const bioEn = (m, tx, ty) => BIO_ID[m.bio[Math.max(0, Math.min(MH - 1, ty)) * MW + envolver(tx, MW)]];

  // Lugares (en baldosas). El palacio en la frontera del este; las ruinas, en la del oeste (para el futuro).
  const LUGARES_T = [
    { id: "palacio", nombre: "Palacio del Emperador", tx: FRONTERA, ty: MH / 2, r: 30, cara: "frontera" },
    { id: "dia", nombre: "Campamento del Sol", tx: DIA_X, ty: MH / 2 + 10, r: 26, cara: "dia", peso: 3 },
    { id: "puerto", nombre: "Puerto de Arena", tx: DIA_X - 90, ty: MH / 2 - 70, r: 16, cara: "dia" },
    { id: "oasis", nombre: "Oasis Esmeralda", tx: DIA_X + 95, ty: MH / 2 + 85, r: 16, cara: "dia" },
    { id: "noche", nombre: "Campamento de la Luna", tx: NOCHE_X, ty: MH / 2 - 10, r: 26, cara: "noche", peso: 3 },
    { id: "cristal", nombre: "Aldea de Cristal", tx: NOCHE_X + 95, ty: MH / 2 + 70, r: 16, cara: "noche" },
    { id: "pantano", nombre: "Pantano Violeta", tx: NOCHE_X - 95, ty: MH / 2 - 80, r: 16, cara: "noche" },
    { id: "ruinas", nombre: "Ruinas del Crepúsculo", tx: 0, ty: MH / 2 + 20, r: 18, cara: "frontera" },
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
  const OBJ = {
    arbolN: { w: 22, h: 26, viento: 7, dib(g, x, y, s) { cilindro(g, x - 1, y - 7, 3, 7, "#4a3560"); esfera(g, x - 4, y - 11, 5, 4, "#2386c4", s, { hojas: 0.45 }); esfera(g, x + 4, y - 11, 5, 4, "#1f7ab8", s + 1, { hojas: 0.45 }); esfera(g, x, y - 16, 6, 5, "#2a92d6", s + 2, { hojas: 0.45 }); g.fillStyle = "#8fe0ff"; g.fillRect(x - 3, y - 19, 1, 1); g.fillRect(x - 6, y - 13, 1, 1); } },
    arbolG: { w: 32, h: 40, viento: 11, dib(g, x, y, s) { cilindro(g, x - 2, y - 11, 5, 11, "#4a3560"); g.fillStyle = "#2a1d3a"; g.fillRect(x - 4, y - 2, 2, 2); g.fillRect(x + 3, y - 2, 2, 2); esfera(g, x - 7, y - 16, 7, 6, "#1d78b8", s, { hojas: 0.4 }); esfera(g, x + 7, y - 15, 7, 6, "#196aa6", s + 1, { hojas: 0.4 }); esfera(g, x, y - 24, 9, 7, "#2386c4", s + 2, { hojas: 0.4 }); esfera(g, x - 2, y - 14, 6, 4, "#2a92d6", s + 3, { hojas: 0.4 }); g.fillStyle = "#8fe0ff"; g.fillRect(x - 5, y - 28, 1, 1); g.fillRect(x - 11, y - 19, 1, 1); g.fillRect(x + 2, y - 22, 1, 1); } },
    arbolC: { w: 20, h: 22, viento: 6, dib(g, x, y, s) { cilindro(g, x - 1, y - 6, 3, 6, "#5a3048"); esfera(g, x - 3, y - 10, 5, 4, "#8a4a9a", s, { hojas: 0.45 }); esfera(g, x + 3, y - 12, 5, 5, "#a05ab0", s + 1, { hojas: 0.45 }); } },
    seta: { w: 14, h: 14, late: 1, luz: [0, -6, 14, "#c06bff"], dib(g, x, y, s) { cilindro(g, x - 1, y - 5, 3, 5, "#e8dcff"); esfera(g, x, y - 6, 5, 4, "#b04dff", s, { mitad: true }); g.fillStyle = "#ffe1ff"; g.fillRect(x - 2, y - 8, 1, 1); g.fillRect(x + 2, y - 9, 1, 1); } },
    setaG: { w: 24, h: 24, late: 1, luz: [0, -12, 24, "#b55cff"], dib(g, x, y, s) { cilindro(g, x - 2, y - 10, 5, 10, "#e8dcff"); esfera(g, x, y - 11, 9, 7, "#9b3df0", s, { mitad: true }); g.fillStyle = "#ffe1ff"; g.fillRect(x - 4, y - 15, 2, 2); g.fillRect(x + 3, y - 14, 2, 2); g.fillRect(x - 1, y - 17, 1, 1); g.fillStyle = "#5a2a8a"; g.fillRect(x - 8, y - 11, 17, 1); } },
    cristal: { w: 14, h: 16, brilla: 1, luz: [0, -5, 16, "#5fe8ff"], dib(g, x, y) { prisma(g, x - 3, y, 3, 7, "#3fd0ff"); prisma(g, x + 3, y, 3, 6, "#6ff0ff"); prisma(g, x, y, 4, 11, "#5fe0ff"); } },
    cristalG: { w: 22, h: 26, brilla: 1, luz: [0, -10, 30, "#5fe8ff"], dib(g, x, y) { prisma(g, x - 5, y, 4, 12, "#3fd0ff"); prisma(g, x + 5, y, 4, 10, "#6ff0ff"); prisma(g, x, y, 6, 20, "#5fe0ff"); } },
    cactus: { w: 14, h: 16, dib(g, x, y) { cilindro(g, x - 4, y - 8, 2, 4, "#3f8f3a"); cilindro(g, x - 4, y - 5, 4, 2, "#3f8f3a"); cilindro(g, x + 3, y - 9, 2, 4, "#3f8f3a"); cilindro(g, x + 1, y - 6, 3, 2, "#3f8f3a"); cilindro(g, x - 1, y - 11, 3, 11, "#4fa046"); g.fillStyle = "#e8f6c0"; [[0, -9], [-1, -6], [1, -4], [-4, -7], [4, -8]].forEach(([a, b]) => g.fillRect(x + a, y + b, 1, 1)); g.fillStyle = "#ff6fae"; g.fillRect(x, y - 12, 1, 1); } },
    palmera: { w: 26, h: 24, viento: 9, dib(g, x, y, s) { for (let i = 0; i < 14; i++) cilindro(g, x - 1 + Math.round(Math.sin(i / 5) * 2), y - i - 1, 2, 1, i % 3 ? "#9a6a3b" : "#7a4a24"); const cx = x + 2, cy = y - 15; hoja(g, cx, cy, -1, -0.2, 9, "#4fae3f"); hoja(g, cx, cy, 1, -0.2, 9, "#4fae3f"); hoja(g, cx, cy - 1, -0.6, -0.5, 6, "#5fbf4f"); hoja(g, cx, cy - 1, 0.6, -0.5, 6, "#5fbf4f"); hoja(g, cx, cy, -0.3, 0.3, 6, "#3f9035"); esfera(g, cx - 1, cy + 1, 1, 1, "#8a5a2b", s, { contorno: false }); esfera(g, cx + 1, cy + 2, 1, 1, "#8a5a2b", s, { contorno: false }); } },
    piedra: { w: 14, h: 10, dib(g, x, y, s) { esfera(g, x - 1, y - 2, 5, 3, "#c98c5a", s, { hojas: 0.2 }); esfera(g, x + 3, y - 1, 3, 2, "#b87a4a", s + 1, { hojas: 0.2 }); } },
    hueso: { w: 18, h: 8, dib(g, x, y) { cilindro(g, x - 5, y - 3, 10, 2, "#f2ead2"); g.fillStyle = "#d9cfb0"; g.fillRect(x - 5, y - 1, 10, 1); [[-7, -4], [-7, -1], [6, -4], [6, -1]].forEach(([a, b]) => { g.fillStyle = "#f8f2e0"; g.fillRect(x + a, y + b, 2, 2); g.fillStyle = "#c9bf9f"; g.fillRect(x + a + 1, y + b + 1, 1, 1); }); } },
    junco: { w: 10, h: 12, viento: 2, dib(g, x, y) { [[-2, 5, "#5a3f8a"], [0, 8, "#6a4f9a"], [2, 6, "#5a3f8a"]].forEach(([a, h, c]) => { g.fillStyle = c; g.fillRect(x + a, y - h, 1, h); g.fillStyle = "#3a2560"; g.fillRect(x + a + 1, y - h + 2, 1, h - 2); }); g.fillStyle = "#c06bff"; g.fillRect(x, y - 9, 1, 2); } },
    pino: { w: 16, h: 20, viento: 4, dib(g, x, y) { cilindro(g, x - 1, y - 3, 2, 3, "#5a3a28"); cono(g, x, y - 2, 12, 7, "#3a7a6a", true); cono(g, x, y - 7, 9, 6, "#3a7a6a", true); cono(g, x, y - 11, 6, 5, "#3a7a6a", true); } },
    columna: { w: 14, h: 22, dib(g, x, y) { cilindro(g, x - 4, y - 2, 8, 2, "#8f85a8"); cilindro(g, x - 3, y - 16, 6, 14, "#a89ec0"); cilindro(g, x - 4, y - 18, 8, 2, "#b8afcf"); g.fillStyle = "#6b6385"; g.fillRect(x - 1, y - 11, 1, 4); g.fillRect(x + 1, y - 7, 1, 2); } },
    columnaRota: { w: 18, h: 14, dib(g, x, y) { cilindro(g, x - 4, y - 2, 8, 2, "#8f85a8"); cilindro(g, x - 3, y - 8, 6, 6, "#a89ec0"); g.fillStyle = "#a89ec0"; g.fillRect(x - 3, y - 9, 3, 1); g.fillRect(x - 2, y - 10, 1, 1); cilindro(g, x + 4, y - 3, 6, 3, "#9a90b5"); } },
  };
  const hierba = (col, punta) => ({ w: 10, h: 9, viento: 1, dib(g, x, y, s) { const t = tonos(col); [[-3, 4], [-1, 6], [1, 5], [3, 3], [0, 3]].forEach(([a, h], i) => { const hh = h - ((s + i) % 2); g.fillStyle = t[0]; g.fillRect(x + a + 1, y - hh + 1, 1, hh); g.fillStyle = t[i % 2 ? 2 : 3]; g.fillRect(x + a, y - hh, 1, hh); g.fillStyle = punta || t[3]; g.fillRect(x + a, y - hh, 1, 1); }); } });
  const arbusto = (col, brillo) => ({ w: 16, h: 12, viento: 2, dib(g, x, y, s) { esfera(g, x - 3, y - 4, 4, 3, col, s, { hojas: 0.5 }); esfera(g, x + 3, y - 4, 4, 3, col, s + 1, { hojas: 0.5 }); esfera(g, x, y - 6, 4, 3, col, s + 2, { hojas: 0.5 }); if (brillo) { g.fillStyle = brillo; g.fillRect(x - 3, y - 7, 1, 1); g.fillRect(x + 2, y - 5, 1, 1); g.fillRect(x + 4, y - 8, 1, 1); } } });
  Object.assign(OBJ, {
    hierbaS: hierba("#c9a64a"), hierbaP: hierba("#9a7ab0"), hierba: hierba("#5fbf4f"), hierbaN: hierba("#2a6aa8", "#8fe0ff"),
    arbusto: arbusto("#4f9f3f", "#ff6fae"), arbustoP: arbusto("#8a5aa0"), arbustoN: { ...arbusto("#1f5f9a", "#8fe0ff"), luz: [0, -5, 10, "#5fc8ff"] },
  });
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
    if (b === "arena" && n > 0.75) return h < 0.3 ? (h2 < 0.12 ? "arbolG" : "arbolN") : h < 0.335 ? "seta" : h < 0.42 ? "hierbaN" : h < 0.44 ? "arbustoN" : null;
    if (b === "arena" && n < 0.25) return h < 0.035 ? "cactus" : h < 0.045 ? "piedra" : h < 0.0475 ? "hueso" : h < 0.1 ? "hierbaS" : null;
    if (b === "arena") return h < 0.12 ? "arbolC" : h < 0.2 ? "hierbaP" : null;
    if (b === "pradera") return h < 0.05 ? "arbolC" : h < 0.07 ? "piedra" : h < 0.2 ? "hierbaP" : h < 0.23 ? "arbustoP" : null;
    if (b === "oasis") return h < 0.16 ? "palmera" : h < 0.32 ? "hierba" : h < 0.37 ? "arbusto" : null;
    if (b === "cristal") return h < 0.1 ? (h2 < 0.2 ? "cristalG" : "cristal") : h < 0.16 ? "arbolN" : h < 0.26 ? "hierbaN" : null;
    if (b === "pantano") return h < 0.1 ? (h2 < 0.15 ? "setaG" : "seta") : h < 0.25 ? "junco" : null;
    if (b === "hielo") return h < 0.03 ? "pino" : null;
    return null;
  }

  // Edificios de cada lugar, con volumen: cara delantera, tejado claro arriba, lado derecho en sombra y sombra en el suelo.
  function edificios(g, luces, L, x, y) {
    const r = (dx, dy, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, y + dy, w, h); };
    const luz = (dx, dy, rr, c) => luces.push({ x: x + dx, y: y + dy, r: rr, c });
    const sombra = (dx, dy, w, h) => { g.fillStyle = "rgba(10,6,24,.3)"; for (let k = 0; k < h; k++) g.fillRect(x + dx + k + 2, y + dy - k, w, 1); };
    // caja: (dx, dy) = esquina de abajo a la izquierda de la cara delantera; p = profundidad que se ve
    const caja = (dx, dy, w, h, p, col, techo) => {
      const t = tonos(col), tt = techo ? tonos(techo) : t;
      r(dx - 1, dy - h - p - 1, w + p + 2, h + p + 2, t[0]);
      for (let k = 1; k <= p; k++) { r(dx + k, dy - h - k, w, 1, tt[3]); r(dx + w - 1 + k, dy - h - k + 1, 1, h, t[1]); }
      r(dx, dy - h, w, h, t[2]); r(dx, dy - 1, w, 1, t[1]); r(dx, dy - h, 1, h, t[3]);
    };
    const torre = (dx, dy, w, h, col) => { cilindro(g, x + dx, y + dy - h, w, h, col); };
    const ventanas = (dx, dy, n, paso, c, luzC) => { for (let i = 0; i < n; i++) { r(dx + i * paso - 1, dy - 1, 4, 7, "#120c20"); r(dx + i * paso, dy, 2, 5, c); r(dx + i * paso, dy, 1, 2, "#ffffff"); if (luzC) luz(dx + i * paso + 1, dy + 3, 8, luzC); } };
    const tienda = (dx, dy, c, c2) => {
      const t = tonos(c), H = 11;
      sombra(dx - 6, dy, 16, 4);
      for (let k = 0; k <= H; k++) { const hw = Math.round((k / H) * 10); r(dx - hw - 1, dy - H + k, hw * 2 + 3, 1, t[0]); }
      for (let k = 1; k <= H; k++) { const hw = Math.round((k / H) * 10); r(dx - hw, dy - H + k, hw, 1, t[3]); r(dx, dy - H + k, hw + 1, 1, t[1]); if (k === H - 3) { r(dx - hw, dy - H + k, hw * 2 + 1, 1, c2); } }
      r(dx - 2, dy - 6, 5, 6, "#1b1530"); r(dx - 1, dy - 5, 1, 5, "#3a2a20"); r(dx, dy - H - 3, 1, 3, "#8a5a2b"); r(dx + 1, dy - H - 3, 3, 2, c2);
      r(dx - 12, dy, 1, 1, "#8a5a2b"); r(dx + 12, dy, 1, 1, "#8a5a2b");
    };
    const cupula = (dx, dy) => { sombra(dx - 6, dy, 18, 5); caja(dx - 9, dy, 18, 5, 2, "#d9cba3"); esfera(g, x + dx, y + dy - 6, 8, 7, "#efe6cf", 5, { mitad: true }); r(dx - 1, dy - 5, 3, 5, "#1f8a9a"); r(dx, dy - 4, 1, 4, "#2fc9d0"); r(dx - 1, dy - 15, 2, 2, "#2fc9d0"); };
    const panel = (dx, dy) => { r(dx - 1, dy - 2, 2, 3, "#5a5a6a"); const t = tonos("#2a4f8e"); r(dx - 6, dy - 7, 12, 5, t[0]); for (let k = 0; k < 3; k++) r(dx - 5 + k, dy - 6 + k, 10, 1, t[3 - k]); r(dx - 5, dy - 6, 1, 1, "#ffffff"); };
    const hoguera = (dx, dy, c) => { cilindro(g, x + dx - 5, y + dy - 2, 10, 2, "#6a4528"); cilindro(g, x + dx - 2, y + dy - 3, 4, 3, "#5a3a20"); r(dx - 2, dy - 6, 4, 3, c); r(dx - 1, dy - 8, 2, 3, c); r(dx - 1, dy - 5, 2, 2, "#fff3c0"); luz(dx, dy - 4, 22, c); };
    const farol = (dx, dy) => { cilindro(g, x + dx, y + dy - 8, 1, 8, "#6a6a7a", false); r(dx - 2, dy - 12, 5, 4, "#2a2238"); r(dx - 1, dy - 11, 3, 2, "#ffd76b"); r(dx - 1, dy - 11, 1, 1, "#fff6d0"); luz(dx, dy - 10, 12, "#ffcf5a"); };
    switch (L.id) {
      case "palacio": {
        // escalinata y plataforma
        sombra(-44, 8, 92, 10);
        caja(-44, 8, 88, 6, 4, "#4a3f6a", "#6a5a8f");
        for (let i = 0; i < 3; i++) caja(-10 + i * 1, 14 + i * 2, 20 - i * 2, 2, 1, "#5a4a8a");
        // dos alas: la del día (blanca y dorada) y la de la noche (oscura y violeta)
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
        luz(-22, -58, 14, "#ffd23f"); luz(22, -60, 22, "#9b6bff"); luz(0, -30, 12, "#ff4a5a");
        for (let i = -3; i <= 3; i++) r(i * 10 - 4, 26, 8, 1, "#5a4a8a");
        break;
      }
      case "dia":
        // día 1: un campamento de tiendas con una cúpula de agua y paneles; las ciudades llegarán votando
        [[-36, -14], [-12, -24], [14, -20], [38, -12], [-42, 12], [42, 14], [-20, 30], [22, 30]].forEach(([a, b], i) => tienda(a, b, i % 2 ? "#f2ead2" : "#e8c070", "#c98c2e"));
        cupula(0, 0); [[-56, 0], [58, -2]].forEach(([a, b]) => panel(a, b)); hoguera(0, 24, "#ffb23f");
        cilindro(g, x + 64, y - 40, 3, 40, "#c9c9c9"); caja(60, -40, 9, 3, 2, "#e8e8f0"); r(64, -48, 3, 4, "#ff4a5a"); luz(65, -46, 10, "#ff4a5a"); // antena
        break;
      case "puerto": // por descubrir: una pista de aterrizaje abandonada
        caja(-26, 6, 52, 3, 8, "#a9a9b8", "#d9d9e3"); for (let i = -20; i < 24; i += 10) r(i + 4, -1, 6, 2, "#ffd23f"); r(-2, -10, 4, 4, "#ff4a5a"); luz(0, -8, 12, "#ff4a5a"); break;
      case "oasis": objeto(g, "palmera", x - 14, y - 2, luces); objeto(g, "palmera", x + 16, y + 2, luces); sombra(-8, 12, 16, 3); cilindro(g, x - 8, y + 6, 16, 6, "#8a8a9a"); r(-6, 6, 12, 2, "#2fc9d0"); r(-5, 6, 4, 1, "#a8fff6"); break; // pozo
      case "noche":
        [[-36, -14], [34, -18], [-22, 22], [36, 20], [0, -32], [-46, 4], [46, 2]].forEach(([a, b], i) => tienda(a, b, i % 2 ? "#3b2a5a" : "#2a3f6a", "#6a3fa0"));
        [[-6, 30], [10, -14], [-28, -32], [26, 36]].forEach(([a, b]) => farol(a, b)); hoguera(0, 6, "#b06bff");
        for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; r(Math.round(Math.cos(a) * 12) + 62, Math.round(Math.sin(a) * 6) + 30, 2, 1, "#c06bff"); }
        luz(62, 30, 26, "#9b6bff");
        break;
      case "cristal": objeto(g, "cristalG", x, y - 2, luces); objeto(g, "cristalG", x - 16, y + 6, luces); objeto(g, "cristal", x + 14, y + 4, luces); break;
      case "pantano": objeto(g, "setaG", x, y, luces); objeto(g, "setaG", x - 18, y + 8, luces); objeto(g, "seta", x + 14, y + 6, luces); break;
      // ── obras que se construyen votando o al llegar a una meta (estado.obras) ──
      case "colonia_dia": [[-18, -6], [16, -10], [0, 14]].forEach(([a, b], i) => tienda(a, b, i % 2 ? "#f2ead2" : "#e8c070", "#c98c2e")); hoguera(-2, 2, "#ffb23f"); cilindro(g, x + 26, y - 22, 2, 22, "#8a5a2b", false); r(28, -22, 9, 6, "#c42a3f"); r(28, -22, 3, 6, "#e04a5f"); break;
      case "colonia_noche": [[-18, -6], [16, -10], [0, 14]].forEach(([a, b], i) => tienda(a, b, i % 2 ? "#3b2a5a" : "#2a3f6a", "#6a3fa0")); farol(-28, 8); farol(26, 10); hoguera(-2, 2, "#b06bff"); break;
      case "mercado":
        [[-24, 0, "#c42a3f"], [0, -4, "#2f7fbf"], [24, 0, "#e0a020"]].forEach(([a, b, c]) => { sombra(a - 8, b, 16, 3); caja(a - 8, b, 16, 6, 2, "#8a5a2b"); for (let k = 0; k < 16; k += 4) r(a - 8 + k, b - 13, 2, 5, c); r(a - 8, b - 13, 16, 1, c); r(a - 9, b - 8, 18, 1, "#f2ead2"); [[a - 5, "#ff7a3a"], [a, "#7fbf4a"], [a + 4, "#ffd23f"]].forEach(([q, f]) => r(q, b - 8, 2, 2, f)); });
        break;
      case "torre_magia": sombra(-8, 0, 18, 6); torre(-7, 0, 14, 40, "#3d2f6b"); cono(g, x, y - 40, 18, 12, "#6a3fa0"); ventanas(-2, -30, 1, 8, "#c06bff", "#9b6bff"); ventanas(-2, -16, 1, 8, "#c06bff"); esfera(g, x, y - 58, 3, 3, "#e0b0ff", 2, { contorno: false }); luz(0, -58, 34, "#b06bff"); break;
      case "faro": sombra(-7, 0, 16, 8); for (let k = 0; k < 6; k++) cilindro(g, x - 6 + (k >> 2), y - 6 - k * 6, 12 - (k >> 1), 6, k % 2 ? "#c42a3f" : "#f2f2f2"); caja(-7, -40, 14, 6, 2, "#5a5a6a"); r(-4, -46, 8, 6, "#ffe9a0"); cono(g, x, y - 48, 12, 6, "#3a3a44"); luz(0, -43, 46, "#ffe27a"); break;
      case "nave_varada": sombra(-30, 6, 60, 5); caja(-26, 2, 52, 12, 6, "#c9c9d3", "#e8e8f0"); r(-20, -6, 8, 4, "#5fc8ff"); r(-6, -6, 8, 4, "#5fc8ff"); r(8, -6, 8, 4, "#5fc8ff"); cono(g, x + 34, y - 4, 10, 10, "#b8b8c8"); r(-32, -4, 6, 4, "#ff7a3a"); r(-20, 2, 3, 6, "#6a6a7a"); r(16, 2, 3, 6, "#6a6a7a"); luz(-30, -2, 14, "#ff9a3a"); break;
      case "invernadero": sombra(-14, 2, 30, 5); caja(-15, 2, 30, 4, 2, "#8a8a9a"); for (let k = 0; k < 12; k++) { const w = Math.round(Math.sqrt(1 - (k / 12) ** 2) * 14); r(-w, -2 - k, w * 2, 1, k % 3 ? "rgba(170,240,220,.75)" : "rgba(220,255,245,.9)"); } [[-8, "#5fbf4f"], [-2, "#ff6fae"], [5, "#5fbf4f"], [10, "#9b6bff"]].forEach(([a, c]) => r(a, -6, 3, 4, c)); break;
      case "granja":
        for (let f = 0; f < 4; f++) for (let k = 0; k < 9; k++) { r(-30 + k * 6, -10 + f * 7, 5, 4, "#7a5a32"); r(-29 + k * 6, -11 + f * 7, 3, 2, f % 2 ? "#5fbf4f" : "#e8c040"); }
        caja(24, 8, 16, 12, 4, "#b8402f", "#8a2f22"); r(30, 2, 5, 6, "#3a1f18"); break;
      case "portal": for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; objeto(g, k % 3 ? "cristal" : "cristalG", x + Math.round(Math.cos(a) * 22), y + Math.round(Math.sin(a) * 9), luces); if (k > 6) break; } for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2; r(Math.round(Math.cos(a) * 16), Math.round(Math.sin(a) * 22) - 24, 2, 2, k % 2 ? "#7af0ff" : "#c06bff"); } luz(0, -24, 40, "#7af0ff"); break;
      case "estatua": sombra(-8, 4, 18, 6); caja(-9, 4, 18, 8, 3, "#8f85a8", "#b8afcf"); caja(-6, -4, 12, 3, 2, "#a89ec0"); for (let j = 0; j < 12; j++) r(-4 + (j > 2 ? 0 : 1), -7 - 20 + j * 1.6, 8 - (j > 2 ? 0 : 2), 2, j < 2 ? "#ffd23f" : "#d4af37"); r(-1, -22, 2, 1, "#120c20"); luz(0, -18, 18, "#ffd23f"); break;
      case "hoguera_grande": hoguera(0, 0, "#ffb23f"); hoguera(-4, 3, "#ff8a2a"); hoguera(4, 3, "#ffd23f"); luz(0, -6, 40, "#ffb23f"); [[-14, 6], [14, 6], [0, 12]].forEach(([a, b]) => cilindro(g, x + a - 4, y + b - 2, 8, 2, "#6a4528")); break;
      case "casas": [[-24, -6], [4, -12], [-8, 14], [26, 10]].forEach(([a, b]) => { sombra(a - 8, b, 18, 5); caja(a - 8, b, 16, 11, 4, "#b8afcf", "#8a4a3a"); r(a - 2, b - 6, 4, 6, "#3a2a20"); r(a + 4, b - 9, 3, 3, "#ffd76b"); }); break;
      case "muralla": for (let k = -7; k <= 7; k++) { if (Math.abs(k) < 2) continue; caja(k * 14 - 7, 58, 14, 10, 4, "#8f85a8", "#b8afcf"); r(k * 14 - 7, 44, 4, 4, "#8f85a8"); r(k * 14 + 1, 44, 4, 4, "#8f85a8"); } break;
      case "ciudad": [[-50, -20], [-20, -30], [20, -28], [50, -18], [-40, 20], [0, 26], [40, 22]].forEach(([a, b], i) => { sombra(a - 10, b, 20, 8); caja(a - 10, b, 20, 18 + (i % 3) * 8, 5, i % 2 ? "#d9d2c0" : "#b8afcf", "#8a4a3a"); ventanas(a - 6, b - 14, 3, 5, "#7ad7ff"); }); break;
      case "puerto_espacial": caja(-40, 10, 80, 4, 10, "#9a9aa8", "#c9c9d3"); for (let k = -30; k <= 30; k += 12) r(k, 2, 6, 2, "#ffd23f"); torre(40, 10, 8, 50, "#d9d9e3"); r(41, -44, 6, 4, "#ff4a5a"); luz(44, -42, 16, "#ff4a5a"); break;
      case "crater": // el cráter del meteorito, con su cristal que brilla
        for (let k = 0; k < 14; k++) { const w = Math.round(Math.sqrt(1 - ((k - 7) / 7.5) ** 2) * 22); r(-w, -6 + k, w * 2, 1, k < 3 ? "#5a4636" : k > 11 ? "#8a7058" : "#2a1f24"); }
        r(-24, 1, 4, 2, "#8a7058"); r(20, 0, 5, 2, "#8a7058"); r(-6, -14, 3, 3, "#6a5a4a"); r(10, 10, 3, 2, "#6a5a4a");
        objeto(g, "cristalG", x, y + 4, luces); luz(0, -2, 26, "#7af0ff"); break;
      // ── el barrio del palacio: la casa que cada recién llegado se construye (cimientos → en obras → cabaña) ──
      case "cimientos": sombra(-10, 2, 22, 4); caja(-9, 2, 18, 2, 4, "#8a6a4a", "#b08e62"); [[-9, -6], [7, -6], [-9, -2], [7, -2]].forEach(([a, b]) => r(a, b, 2, 4, "#7a5230")); r(-9, -6, 18, 1, "#c9a46a");
        cilindro(g, x + 12, y + 3, 9, 2, "#6a4528"); cilindro(g, x + 13, y + 1, 7, 2, "#7a5230"); r(-16, 0, 4, 3, "#6a4528"); r(-16, -1, 4, 1, "#d9b47a"); break; // troncos y un tocón: ha talado
      case "casa_obra": sombra(-8, 0, 18, 5); caja(-8, 0, 16, 7, 4, "#b08e62", "#8a6a4a"); r(-2, -6, 4, 6, "#3a2a20");
        r(-10, -14, 1, 14, "#d9b47a"); r(9, -14, 1, 14, "#d9b47a"); r(-10, -14, 20, 1, "#d9b47a"); r(-7, -12, 1, 4, "#7a5230"); r(-3, -15, 1, 6, "#7a5230"); r(2, -15, 1, 6, "#7a5230"); r(6, -12, 1, 4, "#7a5230");
        cilindro(g, x + 12, y + 3, 8, 2, "#6a4528"); r(-16, 0, 4, 3, "#6a4528"); r(-16, -1, 4, 1, "#d9b47a"); break;
      case "cabana": sombra(-8, 0, 18, 5); caja(-8, 0, 16, 10, 4, "#b08e62", (x + y) % 3 ? "#8a3f2a" : "#3f6a3a"); r(-8, -4, 16, 1, "#8a6a4a"); r(-2, -6, 4, 6, "#3a2a20"); r(4, -8, 3, 3, "#ffd76b");
        r(-15, 0, 4, 3, "#6a4528"); r(-15, -1, 4, 1, "#d9b47a"); break;
      // ── la ciudad que crece sola con los habitantes: tiendas → casas → edificios ──
      case "tienda_dia": tienda(0, 0, (x + y) % 2 ? "#f2ead2" : "#e8c070", "#c98c2e"); break;
      case "tienda_noche": tienda(0, 0, (x + y) % 2 ? "#3b2a5a" : "#2a3f6a", "#6a3fa0"); break;
      case "casa_dia": sombra(-8, 0, 18, 5); caja(-8, 0, 16, 11, 4, "#e8d9b0", (x + y) % 3 ? "#c9662f" : "#2f8f9f"); r(-2, -6, 4, 6, "#3a2a20"); r(4, -9, 3, 3, "#7ad7ff"); break;
      case "casa_noche": sombra(-8, 0, 18, 5); caja(-8, 0, 16, 11, 4, "#4a3f6a", (x + y) % 3 ? "#6a3fa0" : "#2a5f8e"); r(-2, -6, 4, 6, "#120c20"); r(4, -9, 3, 3, "#ffd76b"); luz(5, -8, 8, "#ffcf5a"); break;
      case "bloque_dia": sombra(-9, 0, 20, 7); caja(-9, 0, 18, 22 + ((x * 7 + y) % 3) * 6, 5, (x + y) % 2 ? "#efe6cf" : "#d9d2c0", "#c9662f"); ventanas(-6, -18, 3, 5, "#7ad7ff"); ventanas(-6, -9, 3, 5, "#7ad7ff"); break;
      case "bloque_noche": sombra(-9, 0, 20, 7); caja(-9, 0, 18, 22 + ((x * 7 + y) % 3) * 6, 5, (x + y) % 2 ? "#3a2f60" : "#2a2650", "#6a3fa0"); ventanas(-6, -18, 3, 5, "#ffd76b", "#ffcf5a"); ventanas(-6, -9, 3, 5, "#c06bff"); break;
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
      case "palacio": return [[-50, -62, 52, 8], [-49, -22, -43, 8], [45, -22, 55, 8]];
      case "dia": return [...[[-36, -14], [-12, -24], [14, -20], [38, -12], [-42, 12], [42, 14], [-20, 30], [22, 30]].map(([a, b]) => TIENDA(a, b)), [-10, -16, 10, 1], [-62, -8, -50, 1], [52, -10, 64, -1], FUEGO(0, 24), [59, -48, 70, 1]];
      case "puerto": return [CAJA(-26, 6, 52, 3, 8)];
      case "oasis": return [[-10, -1, 10, 8], OBJ_(-14, -2, 6, 22), OBJ_(16, 2, 6, 22)];
      case "noche": return [...[[-36, -14], [34, -18], [-22, 22], [36, 20], [0, -32], [-46, 4], [46, 2]].map(([a, b]) => TIENDA(a, b)), ...[[-6, 30], [10, -14], [-28, -32], [26, 36]].map(([a, b]) => [a - 3, b - 13, a + 4, b + 1]), FUEGO(0, 6)];
      case "cristal": return [OBJ_(0, -2, 8, 22), OBJ_(-16, 6, 8, 22), OBJ_(14, 4)];
      case "pantano": return [OBJ_(0, 0, 9, 22), OBJ_(-18, 8, 9, 22), OBJ_(14, 6)];
      case "ruinas": return [...[[-30, -10], [-18, -14], [-6, -16], [6, -16], [18, -14]].map(([a, b]) => OBJ_(a, b, 4, 22)), CAJA(-14, 22, 28, 16, 4)];
      case "colonia_dia": case "colonia_noche": return [TIENDA(-18, -6), TIENDA(16, -10), TIENDA(0, 14), FUEGO(-2, 2), [-31, 2, -25, 9], [23, 1, 29, 11], [25, -23, 38, 1]];
      case "mercado": return [[-24, 0], [0, -4], [24, 0]].map(([a, b]) => [a - 9, b - 14, a + 9, b + 1]);
      case "torre_magia": return [[-9, -62, 9, 1]];
      case "faro": return [[-8, -54, 8, 1]];
      case "nave_varada": return [[-33, -16, 44, 9]];
      case "invernadero": return [[-16, -15, 16, 3]];
      case "granja": return [CAJA(24, 8, 16, 12, 4)];
      case "portal": return [[-28, -48, 28, 12]];
      case "estatua": return [[-10, -30, 12, 5]];
      case "hoguera_grande": return [[-18, -10, 18, 13]];
      case "casas": return [[-24, -6], [4, -12], [-8, 14], [26, 10]].map(([a, b]) => CAJA(a - 8, b, 16, 11, 4));
      case "muralla": return [[-106, 40, -17, 59], [20, 40, 109, 59]];
      case "ciudad": return [[-50, -20], [-20, -30], [20, -28], [50, -18], [-40, 20], [0, 26], [40, 22]].map(([a, b], i) => CAJA(a - 10, b, 20, 18 + (i % 3) * 8, 5));
      case "puerto_espacial": return [CAJA(-40, 10, 80, 4, 10), [40, -40, 48, 10]];
      case "tienda_dia": case "tienda_noche": return [TIENDA(0, 0)];
      case "cimientos": return [[-10, -7, 10, 5]];
      case "crater": return [[-20, -8, 20, 8]];
      case "casa_obra": case "cabana": return [CAJA(-8, 0, 16, 10, 4)];
      case "casa_dia": case "casa_noche": return [CAJA(-8, 0, 16, 11, 4)];
      case "bloque_dia": case "bloque_noche": return [CAJA(-9, 0, 18, 34, 5)];
      default: return [];
    }
  }

  // ── el fondo por trozos ──
  function pintor(m, seed, obras = []) {
    const OBRAS = obras.map((o) => { const L = LUGARES[o.lugar]; return { ...o, x: o.x ?? L.x + (o.dx || 0), y: o.y ?? L.y + (o.dy || 0) }; });
    const cercaDeObra = (tx, ty) => OBRAS.some((o) => { const [rx, ry] = o.auto ? [22, 26] : [70, 55]; return distX(tx * T, o.x, PW) < rx && Math.abs(ty * T - o.y + 6) < ry; });
    const cache = new Map(), orden = [];
    const tono = (b, n, v) => { const [D, N] = BIO[b]; return mezclaA(hex(D[v % D.length]), hex(N[v % N.length]), n); };
    function trozo(cx, cy, vivo) {
      cx = envolver(cx, Math.ceil(PW / CH));
      const k = cx + "," + cy + (vivo ? "v" : "");
      if (cache.has(k)) return cache.get(k);
      const cv = document.createElement("canvas"); cv.width = CH; cv.height = CH;
      const g = cv.getContext("2d"), luces = [], X0 = cx * CH, Y0 = cy * CH;
      g.translate(-X0, -Y0);
      const tx0 = Math.floor(X0 / T), ty0 = Math.floor(Y0 / T), tn = CH / T;
      for (let ty = ty0; ty < ty0 + tn && ty < MH; ty++) for (let tx = tx0; tx < tx0 + tn; tx++) {
        const b = bioEn(m, tx, ty), n = nocturnidad(tx), crep = Math.max(0, 1 - Math.abs(n - 0.5) * 2.2);
        const v = (hash3(tx, ty, 1, seed) * 4) | 0, X = tx * T, Y = ty * T;
        let c = tono(b, n, v);
        if (b !== "agua" && b !== "hondo") {
          const al = (xx, yy) => m.alto[Math.max(0, Math.min(MH - 1, yy)) * MW + envolver(xx, MW)];
          const pend = (al(tx - 1, ty - 1) - al(tx + 1, ty + 1)) * (b === "roca" ? 26 : 14);
          if (pend) c = mezclaA(c, pend > 0 ? [255, 255, 255] : OSCURO, Math.min(0.28, Math.abs(pend)));
          if (b === "roca" && al(tx, ty + 1) < 0.68 && bioEn(m, tx, ty + 1) !== "roca") c = mezclaA(c, OSCURO, 0.35); // borde del acantilado
        } else if (b === "agua" && ["arena", "oasis", "sal", "pradera", "cristal", "pantano"].includes(bioEn(m, tx, ty - 1))) c = mezclaA(c, [255, 255, 255], 0.25); // orilla con espuma
        if (crep > 0) c = mezclaA(c, hex(b === "agua" || b === "hondo" ? "#3b3f8f" : "#6b3f7a"), crep * 0.55);
        g.fillStyle = css(c); g.fillRect(X, Y, T, T);
        for (let q = 0; q < 3; q++) { const hq = hash3(tx, ty, 10 + q, seed); g.fillStyle = css(mezclaA(c, hq < 0.5 ? [0, 0, 0] : [255, 255, 255], 0.07)); g.fillRect(X + ((hq * 97) | 0) % T, Y + ((hq * 389) | 0) % T, 1, 1); }
        const h = hash3(tx, ty, 2, seed);
        if (b === "arena" && n < 0.3 && h < 0.35) { g.fillStyle = "#f6dc8c"; g.fillRect(X + ((h * 40) | 0) % 6, Y + 3, 3, 1); }
        if (b === "sal" && h < 0.3) { g.fillStyle = n < 0.5 ? "#ffffff" : "#4a5a8a"; g.fillRect(X + 1, Y + ((h * 70) | 0) % 7, 5, 1); }
        if (b === "arena" && n > 0.7 && h < 0.3) { g.fillStyle = "#1d5a85"; g.fillRect(X + ((h * 50) | 0) % 7, Y + ((h * 70) | 0) % 6, 1, 2); }
        if (b === "roca" && h < 0.5) { g.fillStyle = n < 0.5 ? "#8a4a2c" : "#1d2040"; g.fillRect(X, Y + 6, T, 2); }
        if ((b === "agua" || b === "hondo") && h < 0.06) { g.fillStyle = n < 0.5 ? "#a8fff6" : "#3c64c8"; g.fillRect(X + 2, Y + 3, 3, 1); }
      }
      // objetos: también los de baldosas justo debajo (asoman hacia arriba)
      const objs = [];
      for (let ty = ty0; ty < ty0 + tn + 4 && ty < MH; ty++) for (let tx = tx0 - 2; tx < tx0 + tn + 2; tx++) {
        const tw = envolver(tx, MW), h = hash3(tw, ty, 50, seed); if (h > 0.5) continue;
        if (LUGARES_T.some((L) => distX(tx, L.tx, MW) < L.r * 0.7 && Math.abs(ty - L.ty) < L.r * 0.6) || cercaDeObra(tw, ty)) continue;
        const k2 = objetoDe(bioEn(m, tw, ty), nocturnidad(tw), h, hash3(tw, ty, 51, seed));
        if (k2) objs.push([k2, tx * T + 4 + (((h * 977) | 0) % 3) - 1, ty * T + 7]);
      }
      objs.sort((a, b) => a[2] - b[2]);
      const lucesObj = [];
      const dentro = [];
      for (const [k2, x, y] of objs) {
        const ins = x >= X0 && x < X0 + CH && y - 7 >= Y0 && y - 7 < Y0 + CH;
        if (vivo) { objeto(g, k2, x, y, ins ? lucesObj : [], true); if (ins) dentro.push([k2, x, y]); } else objeto(g, k2, x, y, lucesObj);
      }
      // edificios de los lugares que tocan este trozo (con su copia al otro lado del borde)
      for (const L of LUGARES_T) for (const off of [-PW, 0, PW]) {
        const x = L.tx * T + off, y = L.ty * T;
        if (x + 120 < X0 || x - 120 > X0 + CH || y + 80 < Y0 || y - 90 > Y0 + CH) continue;
        edificios(g, lucesObj, L, x, y);
      }
      for (const o of OBRAS) for (const off of [-PW, 0, PW]) {
        const x = o.x + off, y = o.y;
        if (x + 120 < X0 || x - 120 > X0 + CH || y + 80 < Y0 || y - 90 > Y0 + CH) continue;
        edificios(g, lucesObj, { id: o.tipo }, x, y);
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
        const b = bioEn(m, tx, ty), n = nocturnidad(tx), c = tono(b, n, 0), i = (ty * MW + tx) * 4;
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
        const k2 = objetoDe(bioEn(m, tx, ty), nocturnidad(tx), h, hash3(tx, ty, 51, seed));
        if (k2) out.push([k2, tx * T + 4 + (((h * 977) | 0) % 3) - 1, ty * T + 7]);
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
      const colObj = { arbolN: "#1d6fa8", arbolG: "#155a8e", seta: "#b04dff", setaG: "#9b3df0", cristal: "#7af0ff", cristalG: "#a8fbff", cactus: "#3f8f3a", palmera: "#3f9f3a", piedra: "#c98c5a", hueso: "#f2ead2", arbolC: "#8a4a9a", junco: "#6a4f9a", pino: "#e8f6ff" };
      for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
        const b = bioEn(m, tx, ty), n = nocturnidad(tx), crep = Math.max(0, 1 - Math.abs(n - 0.5) * 2.2);
        for (let q = 0; q < 4; q++) {
          let c = tono(b, n, (hash3(tx * 2 + (q & 1), ty * 2 + (q >> 1), 1, seed) * 4) | 0);
          if (crep > 0) c = mezclaA(c, hex(b === "agua" || b === "hondo" ? "#3b3f8f" : "#6b3f7a"), crep * 0.55);
          ponPx(tx * K + (q & 1), ty * K + (q >> 1), c);
        }
        const h = hash3(tx, ty, 50, seed);
        if (h <= 0.5) { const o = objetoDe(b, n, h, hash3(tx, ty, 51, seed)); if (o) ponPx(tx * K, ty * K, hex(colObj[o] || "#ffffff")); }
      }
      g.putImageData(img, 0, 0);
      for (const L of LUGARES_T) { g.fillStyle = L.id === "palacio" ? "#ffd23f" : "#f2ead2"; g.fillRect(L.tx * K - 6, L.ty * K - 4, 12, 8); }
      lejos = cv; return cv;
    }
    return { trozo, tiene, deLejos, minimapa, objsDe };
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
    guardia: { lugar: "palacio", gorro: "minero", tareas: [["hace la ronda", "🛡️"], ["vigila el camino", "👀"]] },
    piloto: { lugar: "puerto", obra: "nave_varada", gorro: "gorra", tareas: [["revisa los motores", "🚀"], ["mira el cielo", "🌌"], ["practica un aterrizaje", "🛬"]] },
    curandero: { lugar: "oasis", tareas: [["recoge hierbas", "🌿"], ["prepara un ungüento", "🧴"], ["cura a un trotador", "🩹"]] },
    herrero: { lugar: "dia", tareas: [["forja una espada", "🔨"], ["aviva la fragua", "🔥"]] },
    cazador: { lugar: "pantano", tareas: [["sigue un rastro", "🏹"], ["espera escondido", "🌾"]] },
    cientifico: { lugar: "cristal", tareas: [["analiza un cristal", "🔬"], ["apunta datos", "📋"], ["mezcla líquidos", "🧪"]] },
    // dos bandos de guerreros: los imperiales (junto al palacio, yelmo rojo y dorado) y los mercenarios (por libre, en las Ruinas, con capucha)
    imperial: { lugar: "palacio", radio: 120, gorro: "yelmo", tareas: [["marcha en formación", "🥁"], ["jura lealtad al Emperador", "👑"], ["entrena con la lanza", "🔱"], ["pule su armadura", "✨"]] },
    mercenario: { lugar: "ruinas", radio: 140, gorro: "capucha", tareas: [["afila su espada", "🗡️"], ["cuenta su paga", "💰"], ["busca un encargo", "📜"], ["explora las Ruinas", "🏚️"]] },
    pirata: { lugar: "puerto", gorro: "pirata", tareas: [["busca un tesoro", "🏴‍☠️"], ["mira por el catalejo", "🔭"], ["canta una canción de mar", "🎶"]] },
    musico: { lugar: "noche", tareas: [["toca el laúd", "🎶"], ["canta junto al fuego", "🎤"]] },
  };
  const FRASES = {
    comun: ["¡Hola!", "¿Has visto al Emperador?", "Mañana se vota", "Me encanta este planeta", "¿Qué habrá en las ruinas?", "¡Bienvenido!", "Somos muy pocos aún", "¿Construiremos una ciudad?"],
    dia: ["Qué calor hace hoy", "Dicen que hay naves en el puerto", "¿Día o noche? Yo, día", "Este sol no se pone nunca", "Necesitamos más agua"],
    noche: ["¿Día o noche? Yo, noche", "Esas setas brillan más hoy", "¿Has oído al bosque?", "Mira cuántas estrellas", "Aquí nunca amanece"],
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
  const SPR_F = {};
  const cuadrupedo = (cuerpo, panza, lomo, patas, cabeza, extra) => [0, 1].map((f) => pixelSprite(16, 13, (R) => {
    R(2, 5, 1, 3, lomo); R(3, 5, 9, 4, cuerpo); R(4, 8, 7, 1, panza); R(4, 5, 7, 1, lomo);
    R(11, 2, 2, 4, cuerpo); R(11, 1, 4, 2, cabeza); R(15, 2, 1, 1, "#3a2a20"); R(13, 1, 1, 1, "#1b1b1b");
    (f ? [4, 7, 8, 11] : [5, 6, 9, 10]).forEach((x, i) => R(x, 9, 1, 3 + ((i + f) % 2), patas));
    if (extra) extra(R);
  }));
  function spritesFauna() {
    if (SPR_F.listo) return SPR_F;
    Object.assign(SPR_F, {
      listo: true,
      trotador: cuadrupedo("#c98a4a", "#ecc08a", "#9a5a2a", "#6a3a1a", "#d09050", (R) => { R(11, -1, 1, 2, "#f2ead2"); R(13, -1, 1, 2, "#f2ead2"); R(6, 6, 1, 1, "#ecc08a"); R(8, 6, 1, 1, "#ecc08a"); }),
      ciervo: cuadrupedo("#5fb8ef", "#c8f4ff", "#3a88c8", "#2a5a8a", "#7fd0ff", (R) => { R(11, -2, 1, 3, "!#a8fbff"); R(10, -3, 1, 1, "!#a8fbff"); R(13, -2, 1, 3, "!#a8fbff"); R(14, -3, 1, 1, "!#a8fbff"); R(5, 6, 1, 1, "!#ffffff"); R(8, 7, 1, 1, "!#ffffff"); }),
      lagarto: [0, 1].map((f) => pixelSprite(9, 4, (R) => { R(0, 2 - f, 1, 1, "#3f8f3a"); R(1, 2, 2, 1, "#3f8f3a"); R(3, 1, 4, 2, "#5fb04f"); R(7, 1, 2, 2, "#6fc05f"); R(8, 1, 1, 1, "#1b1b1b"); R(3 + f, 3, 1, 1, "#2f6f2a"); R(6 - f, 3, 1, 1, "#2f6f2a"); R(4, 1, 1, 1, "#e8d048"); })),
      babosa: [0, 1].map((f) => pixelSprite(8, 4, (R) => { R(0, 2, 7 + f, 2, "#b04dff"); R(3, 1, 4, 1, "#d68cff"); R(6, -1, 1, 2, "#d68cff"); R(7, -1 + f, 1, 1, "!#ffe1ff"); R(2, 2, 1, 1, "!#ffe1ff"); })),
      medusa: [pixelSprite(9, 5, (R) => { R(1, 1, 7, 4, "#ff8fd8"); R(2, 0, 5, 1, "#ffb8e8"); R(2, 2, 1, 1, "!#ffffff"); R(3, 1, 1, 1, "!#ffffff"); R(1, 4, 7, 1, "#c84fa8"); })],
      pajaro: [0, 1].map((f) => pixelSprite(9, 4, (R) => { R(3, 2, 3, 1, "#f6f0dc"); R(6, 1, 1, 1, "#f6f0dc"); R(7, 1, 1, 1, "#ffb23f"); if (f) { R(0, 3, 1, 1, "#d9d2c0"); R(1, 2, 2, 1, "#d9d2c0"); R(6, 3, 1, 1, "#d9d2c0"); } else { R(1, 0, 1, 1, "#d9d2c0"); R(2, 1, 2, 1, "#d9d2c0"); R(4, 0, 1, 2, "#d9d2c0"); } })),
      murcielago: [0, 1].map((f) => pixelSprite(9, 4, (R) => { R(3, 1, 3, 2, "#4a2a6a"); R(4, 2, 1, 1, "!#ff4a5a"); if (f) { R(0, 0, 3, 1, "#5a3a7a"); R(6, 0, 3, 1, "#5a3a7a"); } else { R(0, 2, 3, 1, "#5a3a7a"); R(6, 2, 3, 1, "#5a3a7a"); } })),
      pez: [pixelSprite(6, 3, (R) => { R(0, 1, 1, 1, "#ff7a3a"); R(1, 0, 4, 3, "#ffa23f"); R(4, 1, 1, 1, "#1b1b1b"); R(2, 0, 2, 1, "#ffd27a"); })],
      // naves con volumen (todas miran a la derecha; se dan la vuelta al dibujar)
      nave0: [pixelSprite(20, 8, (R) => { R(2, 3, 15, 4, "#d9d9e3"); R(4, 2, 10, 1, "#e8e8f0"); R(15, 4, 3, 2, "#c9c9d3"); R(18, 5, 1, 1, "#9a9aa8"); R(8, 0, 5, 3, "#5fc8ff"); R(9, 0, 2, 1, "!#e0ffff"); R(0, 4, 2, 2, "!#ff7a3a"); R(5, 7, 8, 1, "#8a8a98"); R(3, 5, 12, 1, "#ff4a5a"); })],
      nave1: [pixelSprite(26, 10, (R) => { R(3, 3, 19, 6, "#c9a94a"); R(5, 1, 12, 2, "#e8d48a"); R(22, 4, 3, 4, "#b8983a"); R(7, 4, 2, 2, "!#7ad7ff"); R(11, 4, 2, 2, "!#7ad7ff"); R(15, 4, 2, 2, "!#7ad7ff"); R(0, 4, 3, 4, "!#ffb23f"); R(6, 9, 12, 1, "#8a6a2a"); R(19, 2, 2, 1, "#e8d48a"); })],
      ovni: [pixelSprite(22, 9, (R) => { R(1, 4, 20, 3, "#b8bcc8"); R(3, 3, 16, 1, "#d8dce8"); R(4, 7, 14, 1, "#8a8e9a"); R(7, 0, 8, 3, "#7ae8c8"); R(8, 0, 3, 1, "!#e0fff6"); R(9, 2, 4, 1, "#5ac8a8"); })],
    });
    return SPR_F;
  }

  function crear({ estado = {}, semilla = 20261220 } = {}) {
    const mapa = generar(semilla);
    // ── dónde va cada obra: siempre en tierra firme y sin pisar otra (si su hueco cae en el agua, se busca otro cerca) ──
    const firme = (x, y) => { const b = bioEn(mapa, Math.floor(envolver(x, PW) / T), Math.floor(y / T)); return b !== "agua" && b !== "hondo" && b !== "roca"; };
    const ocupado = [];
    const rectsDe = (id, cx, cy, m = 5) => { const R = solidosDe(id); return (R.length ? R : [[-20, -20, 20, 8]]).map(([a, b, c, d]) => ({ cx, x0: a - m, y0: cy + b - m, x1: c + m, y1: cy + d + m })); };
    const choca = (r) => ocupado.some((o) => { let dx = o.cx - r.cx; if (dx > PW / 2) dx -= PW; if (dx < -PW / 2) dx += PW; return dx + o.x0 < r.x1 && dx + o.x1 > r.x0 && o.y0 < r.y1 && o.y1 > r.y0; });
    const cabe = (id, cx, cy) => rectsDe(id, cx, cy).every((r) => { for (let xx = r.x0; xx <= r.x1; xx += 4) for (let yy = r.y0; yy <= r.y1; yy += 4) if (!firme(cx + xx, yy)) return false; return !choca(r); });
    const ocupar = (id, cx, cy) => ocupado.push(...rectsDe(id, cx, cy, 3));
    for (const L of LUGARES_T) ocupar(L.id, LUGARES[L.id].x, LUGARES[L.id].y);
    const obras = [];
    for (const o of (estado.obras || []).filter((o) => o && LUGARES[o.lugar])) {
      const L = LUGARES[o.lugar]; let x = L.x + (o.dx || 0), y = L.y + (o.dy || 0);
      if (!cabe(o.tipo, x, y)) { // espiral alrededor del lugar hasta encontrar tierra libre
        let ok = false;
        for (let k = 0; k < 500 && !ok; k++) { const a = k * 2.39996, rr = 50 + 7 * Math.sqrt(k) * 3, cx = envolver(L.x + Math.cos(a) * rr, PW), cy = L.y + Math.sin(a) * rr * 0.7; if (cabe(o.tipo, cx, cy)) { x = cx; y = cy; ok = true; } }
      }
      ocupar(o.tipo, x, y); obras.push({ ...o, x, y });
    }
    // el barrio del palacio: cada apuntado sin oficio se construye su casa alrededor del palacio. El día que llega pone los
    // cimientos (y tala lo que había), al día siguiente la levanta y al tercero ya es una cabaña (por los días que lleva aquí)
    const BARRIO = new Map();
    {
      const P = LUGARES.palacio, hoy = Number(estado.dia) || 1;
      const sinOficio = (estado.habitantes || []).filter((h) => h && h.nombre && !(h.oficio && OFICIOS[h.oficio]));
      let k = 0;
      for (const h of sinOficio) {
        const lleva = hoy - (Number(h.dia) || hoy), tipo = lleva <= 0 ? "cimientos" : lleva === 1 ? "casa_obra" : "cabana";
        for (; k < 1500; k++) {
          const a = k * 2.39996 + 0.7, rr = 78 + 6.5 * Math.sqrt(k), cx = envolver(P.x + Math.cos(a) * rr * 1.2, PW), cy = P.y + 16 + Math.sin(a) * rr * 0.72;
          if (cabe(tipo, cx, cy) && cabe("cabana", cx, cy)) { ocupar("cabana", cx, cy); const o = { tipo, lugar: "palacio", x: Math.round(cx), y: Math.round(cy), auto: true, dueno: h.nombre }; obras.push(o); BARRIO.set(h.nombre, o); k++; break; }
        }
      }
    }
    // la ciudad crece con la gente: 1 casa por cada 3 habitantes, repartidas entre los dos campamentos;
    // con 50 habitantes las tiendas pasan a casas, y con 200, a edificios
    {
      const pob = Math.max((estado.habitantes || []).length, Number(estado.seguidores) || 0), n = Math.min(160, Math.floor(pob / 3));
      const nivel = pob >= 200 ? "bloque" : pob >= 50 ? "casa" : "tienda";
      for (const [lugar, cara] of [["dia", "dia"], ["noche", "noche"]]) {
        const L = LUGARES[lugar], tipo = `${nivel}_${cara}`, cuantas = Math.ceil(n / 2) - (lugar === "noche" && n % 2 ? 1 : 0);
        for (let k = 0, hechas = 0; k < 900 && hechas < cuantas; k++) {
          const a = k * 2.39996, rr = 66 + 10 * Math.sqrt(k), cx = envolver(L.x + Math.cos(a) * rr * 1.25, PW), cy = L.y + Math.sin(a) * rr * 0.75;
          if (cabe(tipo, cx, cy)) { ocupar(tipo, cx, cy); obras.push({ tipo, lugar, x: Math.round(cx), y: Math.round(cy), auto: true }); hechas++; }
        }
      }
    }
    const pint = typeof document !== "undefined" ? pintor(mapa, semilla, obras) : null;
    if (pint) setTimeout(() => pint.deLejos(), 300); // el mapa de lejos, ya listo antes de alejarse
    const SOLIDOS = [...LUGARES_T.map((L) => [LUGARES[L.id].x, LUGARES[L.id].y, L.id]), ...obras.map((o) => [o.x, o.y, o.tipo])]
      .flatMap(([cx, cy, id]) => solidosDe(id).map(([a, b, c, d]) => ({ cx, x0: a - 4, x1: c + 4, y0: cy + b, y1: cy + d + 2 })));
    const andable = (x, y) => {
      const b = bioEn(mapa, Math.floor(x / T), Math.floor(y / T));
      for (const s of SOLIDOS) { if (y < s.y0 || y > s.y1) continue; let dx = x - s.cx; if (dx > PW / 2) dx -= PW; if (dx < -PW / 2) dx += PW; if (dx >= s.x0 && dx <= s.x1) return false; }
      return y > T * 6 && y < PH - T * 6 && b !== "agua" && b !== "hondo" && b !== "roca";
    };
    // un camino recto que no atraviesa nada (se mira cada 3 px)
    const caminoLibre = (x0, y0, x1, y1) => {
      let dx = x1 - x0; if (dx > PW / 2) dx -= PW; if (dx < -PW / 2) dx += PW;
      const n = Math.ceil(Math.hypot(dx, y1 - y0) / 3);
      let fuera = andable(x0, y0); // quien ya está dentro (al cambiar el mapa) puede salir, pero nadie entra
      for (let k = 1; k <= n; k++) { const ok = andable(envolver(x0 + (dx * k) / n, PW), y0 + ((y1 - y0) * k) / n); if (!ok && fuera) return false; if (ok) fuera = true; }
      return true;
    };
    const r = rng(semilla + 11), gente = [];
    const ponerEn = (lugar, radio, rr) => {
      const L = LUGARES[lugar];
      for (let k = 0; k < 80; k++) { const a = rr() * Math.PI * 2, d = rr() * radio, x = envolver(L.x + Math.cos(a) * d, PW), y = L.y + Math.sin(a) * d * 0.7; if (andable(x, y)) return [x, y]; }
      return [L.x, L.y + 30];
    };
    const P = LUGARES.palacio;
    gente.push({ id: "emperador", nombre: "El Señor Emperador", rol: "Líder del planeta", sprite: EMPERADOR, pal: PAL_EMPERADOR, escala: 1.3, diseno: estado.emperador || "imperial", x: P.x, y: P.y + 16, casa: [P.x, P.y + 16], radio: 18, lugar: "palacio", lento: 0.45, especial: true, frases: ["Bienvenidos a mi planeta", "Este mundo será vuestro", "Hoy votáis vosotros", "Necesito más súbditos…"] });
    if (estado.forastero) { const [fx, fy] = ponerEn("ruinas", 30, r); gente.push({ id: "forastero", nombre: "El Forastero", rol: "Nadie sabe quién es", pal: { h: "#1a1a22", p: "#c8b8ff", c: "#2a2238", a: "#5fe8ff" }, gorro: "capucha", capa: "#1a1424", x: fx, y: fy, casa: [fx, fy], radio: 30, lugar: "ruinas", lento: 0.6, especial: true, frases: ["…", "Aún no es el momento", "Vengo de muy lejos", "Os estoy observando", "¿Quién crees que soy?"] }); }
    for (const l of LEALES) { const [x, y] = ponerEn(l.lugar, Math.min(l.radio, 30), r); gente.push({ ...l, x, y, casa: [x, y], especial: true, leal: true }); }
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
        lugar = "palacio"; radio = 26; casa = [suya.x + (rr() < 0.5 ? -14 : 14), suya.y + 8];
        tareasCasa = suya.tipo === "cabana" ? [["arregla el tejado", "🔨"], ["barre la entrada", "🧹"], ["descansa en su cabaña", "🏡"], ["corta leña", "🪓"]]
          : [["construye su casa", "🔨"], ["tala un árbol", "🪓"], ["carga troncos", "🪵"], ["mide el terreno", "📏"], ["clava tablones", "🔨"]];
      }
      if (OF) { // vive donde trabaja: junto a su obra si ya existe (la granja, el mercado…), si no en su lugar
        const o = OF.obra && obras.find((b) => b.tipo === OF.obra), base = o ? { x: o.x, y: o.y + 18 } : LUGARES[OF.lugar];
        lugar = o ? o.lugar : OF.lugar; radio = OF.radio || (o ? 40 : 90);
        for (let k = 0; k < 60; k++) { const a = rr() * Math.PI * 2, d = rr() * Math.min(radio, 60), cx = envolver(base.x + Math.cos(a) * d, PW), cy = base.y + Math.sin(a) * d * 0.7; if (andable(cx, cy)) { casa = [cx, cy]; break; } }
      }
      gente.push({ id: `h${i}`, nombre: h ? h.nombre : nombreInventado(rr), apuntado: Boolean(h), rango: h?.rango || 0, rol: OF ? h.rol || h.oficio : "Habitante", oficio: OF ? h.oficio : null, tareas: OF?.tareas || tareasCasa, gorro: OF?.gorro, pal, x: casa[0], y: casa[1], casa, radio, lugar, desde: h?.dia, sombrero2: !OF?.gorro && (h?.rango || 0) < 3 && rr() < 0.2 });
    }
    for (const p of gente) { p.r = rng(hash3(p.x | 0, p.y | 0, 5, semilla) * 1e9); p.estado = "quieto"; p.espera = p.r() * 3; p.tarea = ""; p.dir = 1; p.fase = p.r() * 10; p.charla = 4 + p.r() * 20; p.dice = ""; p.hasta = 0; }

    // vida aunque haya poca gente: luciérnagas y espíritus de noche, naves y drones de día
    const bichos = [];
    for (let i = 0; i < 2400; i++) { const tx = r() * MW, ty = 8 + r() * (MH - 16), n = nocturnidad(tx | 0); bichos.push({ x: tx * T, y: ty * T, n, f: r() * 100 }); }
    let LLEGADA = null, EFECTO = null;
    // el efecto del evento de la semana: en la web y el panel, todo el domingo que sale (hasta = ese día)
    if (estado.evento_activo?.efecto && new Date().toLocaleDateString("sv") <= estado.evento_activo.hasta) EFECTO = { tipo: estado.evento_activo.efecto, a: -1e9, b: 1e9 };
    const naves = [];
    for (let i = 0; i < 14; i++) naves.push({ y: (30 + r() * (MH - 60)) * T, v: (r() < 0.5 ? -1 : 1) * (40 + r() * 50), x0: r() * PW, tipo: i % 3, f: r() * 10 });
    const espiritus = [];
    for (let i = 0; i < 10; i++) espiritus.push({ cx: (NOCHE_X + (r() - 0.5) * MW * 0.4) * T, cy: (40 + r() * (MH - 80)) * T, R: 60 + r() * 140, v: 0.05 + r() * 0.08, f: r() * 10 });

    const rf = rng(semilla + 404), fauna = [], voladores = [], peces = [];
    const sitio = (ok, intentos = 400) => { for (let k = 0; k < intentos; k++) { const tx = (rf() * MW) | 0, ty = 12 + ((rf() * (MH - 24)) | 0); if (ok(bioEn(mapa, tx, ty), nocturnidad(tx))) return [tx * T + 4, ty * T + 4]; } return null; };
    const animal = (tipo, x, y, extra) => fauna.push({ tipo, x, y, casa: [x, y], dir: rf() < 0.5 ? 1 : -1, fase: rf() * 10, espera: rf() * 5, estado: "quieto", tx: x, ty: y, ...extra });
    // manadas: un guía que pasea y el resto que le sigue
    const manada = (tipo, n, ok, vel, radio) => { const c = sitio(ok); if (!c) return; const guia = { x: c[0], y: c[1], casa: c, tx: c[0], ty: c[1], espera: rf() * 6, vel, radio }; for (let i = 0; i < n; i++) animal(tipo, c[0] + (rf() - 0.5) * 30, c[1] + (rf() - 0.5) * 16, { guia, ox: (rf() - 0.5) * 36, oy: (rf() - 0.5) * 18 }); };
    for (let i = 0; i < 45; i++) manada("trotador", 3 + ((rf() * 5) | 0), (b, n) => n < 0.35 && (b === "arena" || b === "sal" || b === "oasis"), 7, 220);
    for (let i = 0; i < 35; i++) manada("ciervo", 2 + ((rf() * 4) | 0), (b, n) => n > 0.65 && (b === "arena" || b === "cristal"), 6, 160);
    for (let i = 0; i < 220; i++) { const c = sitio((b, n) => n < 0.3 && (b === "arena" || b === "roca" || b === "sal")); if (c) animal("lagarto", c[0], c[1]); }
    for (let i = 0; i < 160; i++) { const c = sitio((b, n) => n > 0.7 && (b === "pantano" || b === "arena")); if (c) animal("babosa", c[0], c[1]); }
    for (let i = 0; i < 70; i++) { const c = sitio((b, n) => n > 0.7); if (c) fauna.push({ tipo: "medusa", x: c[0], y: c[1], casa: c, fase: rf() * 10, dir: 1, vuela: true }); }
    for (let i = 0; i < 30; i++) voladores.push({ tipo: "pajaro", n: 4 + ((rf() * 6) | 0), y: (30 + rf() * (MH - 60)) * T, v: (rf() < 0.5 ? -1 : 1) * (22 + rf() * 18), x0: rf() * PW, f: rf() * 10 });
    for (let i = 0; i < 24; i++) voladores.push({ tipo: "murcielago", n: 3 + ((rf() * 5) | 0), y: (30 + rf() * (MH - 60)) * T, v: (rf() < 0.5 ? -1 : 1) * (26 + rf() * 20), x0: rf() * PW, f: rf() * 10 });
    for (let i = 0; i < 500; i++) { const c = sitio((b) => b === "agua", 60); if (c) peces.push({ x: c[0], y: c[1], f: rf() * 50, cada: 4 + rf() * 8 }); }
    const andaAnimal = (a) => { const b = bioEn(mapa, Math.floor(a.x / T), Math.floor(a.y / T)); return b !== "agua" && b !== "hondo" && b !== "roca"; };
    function pasoFauna(dt) {
      const guias = new Set();
      for (const a of fauna) {
        a.fase += dt;
        if (a.vuela) continue;
        if (a.guia) guias.add(a.guia);
        let tx, ty, vel;
        if (a.guia) { tx = a.guia.x + a.ox; ty = a.guia.y + a.oy; vel = a.guia.vel * 1.25; }
        else {
          a.espera -= dt;
          if (a.espera <= 0 && a.estado === "quieto") { const r2 = a.tipo === "lagarto" ? 30 : 14; a.tx = a.casa[0] + (rf() - 0.5) * r2 * 2; a.ty = a.casa[1] + (rf() - 0.5) * r2; a.estado = "anda"; }
          tx = a.tx; ty = a.ty; vel = a.tipo === "lagarto" ? 34 : 1.8;
        }
        const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
        if (d < 1.5) { a.mueve = false; if (!a.guia && a.estado === "anda") { a.estado = "quieto"; a.espera = a.tipo === "lagarto" ? 1 + rf() * 4 : 3 + rf() * 6; } continue; }
        const v = Math.min(d, vel * dt), ox = a.x, oy = a.y;
        a.x += (dx / d) * v; a.y += (dy / d) * v; a.mueve = true;
        if (!andaAnimal(a)) { a.x = ox; a.y = oy; a.mueve = false; a.estado = "quieto"; a.espera = 1; }
        if (Math.abs(dx) > 0.3) a.dir = dx > 0 ? 1 : -1;
      }
      for (const gd of guias) {
        const dx = gd.tx - gd.x, dy = gd.ty - gd.y, d = Math.hypot(dx, dy);
        if (d < 2) { gd.espera -= dt; if (gd.espera <= 0) { const a = rf() * Math.PI * 2, r2 = rf() * gd.radio; const nx = gd.casa[0] + Math.cos(a) * r2, ny = gd.casa[1] + Math.sin(a) * r2 * 0.6, b = bioEn(mapa, Math.floor(nx / T), Math.floor(ny / T)); if (b !== "agua" && b !== "hondo" && b !== "roca") { gd.tx = nx; gd.ty = ny; } gd.espera = 5 + rf() * 10; } }
        else { const v = Math.min(d, gd.vel * dt); gd.x += (dx / d) * v; gd.y += (dy / d) * v; }
      }
    }

    let reloj = 0;
    function paso(dt) {
      reloj += dt;
      pasoFauna(dt);
      for (const p of gente) {
        if (p.sale != null) { // llega en la nave: escondido dentro hasta su momento; luego baja y se aleja unos pasos
          if (reloj < p.sale) { p.oculto = true; continue; }
          p.oculto = false; p.x = LLEGADA.x; p.y = LLEGADA.y + 2; p.tx = p.fuera[0]; p.ty = p.fuera[1]; p.estado = "anda"; p.tarea = "llega"; p.icono = "👋"; p.sale = null;
          if (p.primeroEnLlegar) { p.dice = "¡Ya estoy aquí!"; p.hasta = reloj + 2.5; } else p.charla = 4 + p.r() * 4; // un solo bocadillo: si no, se amontonan
        }
        p.fase += dt;
        p.charla -= dt;
        if (p.charla <= 0) { const lista = p.frases || [...FRASES.comun, ...FRASES[nocturnidad(Math.floor(p.x / T)) > 0.5 ? "noche" : "dia"]]; p.dice = lista[(p.r() * lista.length) | 0]; p.hasta = reloj + 3.2; p.charla = 10 + p.r() * 25; }
        if (p.estado === "anda") {
          let dx = p.tx - p.x; if (dx > PW / 2) dx -= PW; if (dx < -PW / 2) dx += PW;
          const dy = p.ty - p.y, d = Math.hypot(dx, dy), v = 9 * (p.lento || 1) * dt;
          if (d < v + 0.5) {
            p.estado = "tarea"; p.espera = 2 + p.r() * 7;
            const lista = TAREAS[nocturnidad(Math.floor(p.x / T)) > 0.5 ? "noche" : "dia"], t = lista[(p.r() * lista.length) | 0];
            const tt = p.tareas && p.r() < 0.8 ? p.tareas[(p.r() * p.tareas.length) | 0] : t; // los que tienen oficio, casi siempre a lo suyo
            p.tarea = p.especial ? p.rol : tt[0]; p.icono = p.especial ? "" : tt[1];
          } else { p.x = envolver(p.x + (dx / d) * v, PW); p.y += (dy / d) * v; if (Math.abs(dx) > 0.2) p.dir = dx > 0 ? 1 : -1; }
        } else {
          p.espera -= dt;
          if (p.espera <= 0) {
            for (let k = 0; k < 14; k++) {
              const a = p.r() * Math.PI * 2, d = 8 + p.r() * p.radio, x = envolver(p.casa[0] + Math.cos(a) * d, PW), y = p.casa[1] + Math.sin(a) * d * 0.6;
              if (andable(x, y) && caminoLibre(p.x, p.y, x, y)) { p.tx = x; p.ty = y; p.estado = "anda"; p.tarea = "pasea"; p.icono = ""; break; }
            }
            if (p.estado !== "anda") p.espera = 1;
          }
        }
      }
    }

    // Cada personita se pinta una vez por postura (paso/quieto, izquierda/derecha) en un lienzo pequeño, con contorno oscuro,
    // el lado izquierdo un poco más claro y el derecho en sombra; luego solo se copia a la escala del zoom.
    const PAD_X = 3, PAD_Y = 8, SW = 8 + PAD_X * 2, SH = 12 + PAD_Y + 2;
    function postura(p, paso, dir) {
      const key = (paso ? "p" : "q") + (dir < 0 ? "i" : "d");
      p._spr = p._spr || {}; if (p._spr[key]) return p._spr[key];
      const D = p.id === "emperador" && (DISENOS_EMPERADOR[p.diseno] || DISENOS_EMPERADOR.imperial);
      const filas = D ? D.filas : p.sprite || (paso ? PASO : CUERPO), pal = { ...BASE, ...(D ? D.pal : p.pal) };
      const cel = Array.from({ length: SH }, () => new Array(SW).fill(null));
      const R = (i, j, w, h, c) => { for (let yy = 0; yy < Math.ceil(h); yy++) for (let xx = 0; xx < Math.ceil(w); xx++) { const X = Math.round(i + PAD_X + xx), Y = Math.round(j + PAD_Y + yy); if (X >= 0 && Y >= 0 && X < SW && Y < SH) cel[Y][X] = c; } };
      if (p.id === "emperador") (DISENOS_EMPERADOR[p.diseno] || DISENOS_EMPERADOR.imperial).extra(R, dir);
      if (p.capa) { R(dir > 0 ? -1 : 7, 6, 2, 6, p.capa); R(dir > 0 ? -1 : 7, 11, 2, 1, "#d4af37"); }
      for (let j = 0; j < filas.length; j++) for (let i = 0; i < 8; i++) { const ch = filas[j][dir < 0 ? 7 - i : i]; if (ch !== ".") R(i, j, 1, 1, pal[ch] || "#f0f"); }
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
      if (p.gorro === "capucha") { R(0, -1, 8, 3, "#4a1f2a"); R(1, -2, 6, 1, "#4a1f2a"); R(dir > 0 ? 0 : 7, 2, 1, 3, "#4a1f2a"); R(1, -1, 6, 1, "#6a2f3a"); }
      if (p.gorro === "pirata") { R(0, 0, 8, 1, "#1a1a22"); R(1, -2, 6, 2, "#1a1a22"); R(3, -2, 2, 1, "#ffffff"); R(dir > 0 ? 5 : 2, 2, 2, 1, "#1a1a22"); }
      if (p.gorro === "cocinero") { R(1, -3, 6, 3, "#ffffff"); R(2, -4, 4, 1, "#ffffff"); }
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
      const paso = !p.sprite && p.estado === "anda" && Math.floor(p.fase * 6) % 2;
      const bote = p.estado === "anda" ? (Math.floor(p.fase * 6) % 2) * z : p.id === "emperador" ? Math.round(Math.sin(p.fase * 2) * 0.5) * z : 0;
      const k = p.escala || 1;
      ctx.drawImage(postura(p, paso, p.dir), Math.round(sx - (4 + PAD_X) * z * k), Math.round(sy - (12 + PAD_Y) * z * k - bote), Math.round(SW * z * k), Math.round(SH * z * k));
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
      ctx.font = `600 ${Math.max(11, Math.min(16, 3.4 * z))}px sans-serif`;
      const w = ctx.measureText(txt).width + 14, h = Math.max(18, Math.min(26, 5.6 * z)), bx = Math.round(x - w / 2), by = Math.round(y - h);
      ctx.fillStyle = "rgba(255,255,255,.94)"; ctx.fillRect(bx, by, w, h); ctx.fillRect(Math.round(x - 2), by + h, 4, 4);
      ctx.fillStyle = "#1b1530"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, x, by + h / 2 + 1); ctx.textBaseline = "alphabetic";
    }

    // cam: { x, y, z } = centro de la vista en píxeles del mundo y zoom; W/H = tamaño del lienzo en píxeles de pantalla
    function dibujar(ctx, cam, W, H, t = reloj) {
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#05030f"; ctx.fillRect(0, 0, W, H);
      const z = cam.z, x0 = cam.x - W / 2 / z, y0 = cam.y - H / 2 / z, x1 = x0 + W / z, y1 = y0 + H / z;
      const pant = (wx, wy) => { let dx = wx - cam.x; dx = envolver(dx + PW / 2, PW) - PW / 2; return [W / 2 + dx * z, H / 2 + (wy - cam.y) * z]; };
      const luces = [];
      // estrellas fuera del planeta (arriba y abajo del mapa)
      if (y0 < 0 || y1 > PH) { ctx.fillStyle = "#ffffff"; for (let i = 0; i < 120; i++) { const sx = (hash3(i, 1, 1, 9) * W), sy = hash3(i, 2, 1, 9) * H; ctx.globalAlpha = 0.3 + 0.7 * hash3(i, 3, 1, 9); ctx.fillRect(sx, sy, 2, 2); } ctx.globalAlpha = 1; }
      // trozos visibles del fondo
      const cy0 = Math.max(0, Math.floor(y0 / CH)), cy1 = Math.min(Math.ceil(PH / CH) - 1, Math.floor(y1 / CH));
      const lejos = z < 0.9, LJ = pint.deLejos(), KL = LJ.width / PW, vivo = z >= 1.6, zp = z * E, SF = spritesFauna();
      let nuevos = 0;
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) {
        const wx = cx * CH, wy = cy * CH, hY = Math.min(CH, PH - wy);
        const dx = Math.round((wx - x0) * z), dy = Math.round((wy - y0) * z), dw = Math.ceil(CH * z) + 1, dh = Math.ceil(hY * z) + 1;
        if (lejos || (!pint.tiene(cx, cy, vivo) && nuevos >= 2 && !cam.todo)) { ctx.drawImage(LJ, envolver(wx, PW) * KL, wy * KL, CH * KL, hY * KL, dx, dy, dw, dh); continue; }
        if (!pint.tiene(cx, cy, vivo)) nuevos++;
        const tr = pint.trozo(cx, cy, vivo);
        ctx.drawImage(tr.cv, 0, 0, CH, hY, dx, dy, dw, dh);
        for (const l of tr.luces) luces.push([l, wx - tr.X0]);
      }
      // brillos del agua que se mueven
      if (z >= 2) {
        for (let ty = Math.max(0, Math.floor(y0 / T)); ty <= Math.min(MH - 1, Math.floor(y1 / T)); ty++) for (let tx = Math.floor(x0 / T); tx <= Math.floor(x1 / T); tx++) {
          const b = bioEn(mapa, tx, ty); if (b !== "agua" && b !== "hondo") continue;
          const h = hash3(envolver(tx, MW), ty, 70, semilla); if (h > 0.12) continue;
          const a = Math.sin(t * 2 + h * 60); if (a < 0.3) continue;
          const [sx, sy] = pant(tx * T + 2 + h * 30 % 4, ty * T + 4);
          ctx.globalAlpha = a; ctx.fillStyle = nocturnidad(envolver(tx, MW)) < 0.5 ? "#e8fffd" : "#6f8cff"; ctx.fillRect(sx, sy, 3 * z, z);
        }
        ctx.globalAlpha = 1;
      }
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
      for (const polo of [14, MH - 14]) for (let k = 0; k < 3; k++) {
        const yb = polo * T + (polo < MH / 2 ? 1 : -1) * k * 26;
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
        for (const o of pint.objsDe(cx, cy)) { const [x, y] = pant(o[1] + off, o[2]); if (x > -40 * z && x < W + 40 * z && y > -4 * z && y < H + 44 * z) cosas.push([y, 2, o, x]); }
      }
      cosas.sort((a, b) => a[0] - b[0]);
      for (const [y, tipo, c, x] of cosas) {
        if (tipo === 2) { objetoVivo(ctx, c[0], c[1], c[2], x, y, z, t); continue; }
        if (tipo === 1) {
          if (c.vuela) { // medusa del aire: flota, con tentáculos que ondulan y su sombra en el suelo
            const S = SF.medusa[0], yy = y - 30 + 0; const sube = (14 + Math.sin(t * 0.9 + c.fase) * 5) * zp, dx = Math.sin(t * 0.4 + c.fase) * 10 * zp, Y = y - 1e5 - sube, X = x + dx;
            ctx.fillStyle = "rgba(10,6,24,.25)"; ctx.fillRect(X - 4 * zp, y - 1e5, 8 * zp, 2 * zp);
            ctx.globalAlpha = 0.85; for (let k = 0; k < 4; k++) for (let j = 0; j < 6; j++) { ctx.fillStyle = j % 2 ? "#ff8fd8" : "#ffc8ee"; ctx.fillRect(X + (k * 2 - 3 + Math.sin(t * 3 + j * 0.8 + k) * 0.8) * zp, Y + j * zp * 1.2, zp, zp); }
            ctx.globalAlpha = 1; ctx.drawImage(S.cv, X - S.ax * zp, Y - S.ay * zp - 2 * zp, S.cv.width * zp, S.cv.height * zp);
            ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 2 + c.fase); const rr = 14 * zp; ctx.drawImage(halo("#ff8fd8"), X - rr, Y - 2 * zp - rr, rr * 2, rr * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
            continue;
          }
          const fr = SF[c.tipo], S = fr[c.mueve ? Math.floor(c.fase * (c.tipo === "lagarto" ? 14 : 7)) % fr.length : 0];
          ctx.fillStyle = "rgba(10,6,24,.3)"; ctx.fillRect(Math.round(x - S.cv.width * 0.3 * zp), Math.round(y), Math.round(S.cv.width * 0.6 * zp), Math.max(1, Math.round(zp)));
          const pace = !c.mueve && c.tipo !== "lagarto" && Math.sin(t * 0.7 + c.fase) > 0.6 ? zp : 0; // agachan la cabeza a comer
          ctx.save(); ctx.translate(Math.round(x), Math.round(y + pace * 0)); if (c.dir < 0) ctx.scale(-1, 1);
          ctx.drawImage(S.cv, Math.round(-S.ax * zp), Math.round(-S.ay * zp), Math.round(S.cv.width * zp), Math.round(S.cv.height * zp)); ctx.restore();
          if (c.tipo === "ciervo" || c.tipo === "babosa") { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 2 + c.fase); const rr = (c.tipo === "ciervo" ? 16 : 8) * zp; ctx.drawImage(halo(c.tipo === "ciervo" ? "#5fd8ff" : "#c06bff"), x - rr, y - 5 * zp - rr, rr * 2, rr * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
          continue;
        }
        const p = c;
        p._sx = x; p._sy = y; p._z = zp;
        if (zp < 0.9) { ctx.fillStyle = p.id === "emperador" ? "#ffd23f" : (p.pal && p.pal.c) || "#ffffff"; ctx.fillRect(Math.round(x - 1.5), Math.round(y - 5), 3, 5); continue; }
        ctx.fillStyle = "rgba(10,6,24,.35)"; ctx.fillRect(Math.round(x - 3 * zp), Math.round(y), Math.round(6 * zp), Math.max(1, Math.round(zp)));
        sprite(ctx, p, x, y, zp);
      }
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
        const wx = envolver(n.x0 + n.v * t, PW); if (nocturnidad(Math.floor(wx / T)) > 0.45) continue;
        const [x, y] = pant(wx, n.y); if (x < -60 || y < -80 || x > W + 60 || y > H + 60) continue;
        const S = SF[["nave0", "nave1", "ovni"][n.tipo]][0], f = n.v > 0 ? 1 : -1, yy = y - 26 * z + Math.sin(t * 2 + n.f) * z * 1.5;
        ctx.fillStyle = "rgba(10,6,24,.25)"; ctx.fillRect(x - S.cv.width * 0.35 * z, y, S.cv.width * 0.7 * z, 2.5 * z);
        ctx.save(); ctx.translate(Math.round(x), Math.round(yy)); if (f < 0) ctx.scale(-1, 1);
        ctx.drawImage(S.cv, Math.round(-S.ax * z), Math.round(-S.ay * z), Math.round(S.cv.width * z), Math.round(S.cv.height * z));
        if (n.tipo === 2) for (let k = 0; k < 5; k++) { ctx.fillStyle = Math.floor(t * 4) % 5 === k ? "#ffd23f" : "#5a5e6a"; ctx.fillRect(Math.round((-8 + k * 4) * z), Math.round(-2 * z), Math.ceil(z), Math.ceil(z)); }
        ctx.restore();
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 9 + n.f);
        const ex = x - f * (S.ax + 1) * z, rr = 8 * z; ctx.drawImage(halo(n.tipo === 2 ? "#7ae8c8" : "#ff9a3a"), (n.tipo === 2 ? x : ex) - rr, yy - 3 * z - rr, rr * 2, rr * 2);
        if (n.tipo === 2) { ctx.globalAlpha = 0.12; ctx.fillStyle = "#7affd8"; ctx.beginPath(); ctx.moveTo(x - 3 * z, yy); ctx.lineTo(x + 3 * z, yy); ctx.lineTo(x + 9 * z, y); ctx.lineTo(x - 9 * z, y); ctx.fill(); } // rayo del ovni
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      // la nave de los recién llegados: baja, abre el rayo mientras salen y se va
      if (LLEGADA) {
        const A = LLEGADA, tb = A.a + 1.3, tf = A.fin + 0.8, k = t < tb ? sm(Math.min(1, (t - A.a) / 1.3)) : t < tf ? 1 : 1 - sm(Math.min(1, (t - tf) / 1.4));
        if (t > A.a && k > 0.001) {
          const [x, y] = pant(A.x, A.y), S = SF.ovni[0], zs = z * 2.4, yy = y - (14 + (1 - k) * 160) * z + Math.sin(t * 2) * z;
          ctx.fillStyle = `rgba(10,6,24,${0.3 * k})`; ctx.fillRect(x - 18 * z * k, y + 1, 36 * z * k, 3 * z);
          if (t > tb - 0.2 && t < tf + 0.3) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.22 + 0.06 * Math.sin(t * 8); ctx.fillStyle = "#7affd8"; ctx.beginPath(); ctx.moveTo(x - 6 * z, yy + 4 * z); ctx.lineTo(x + 6 * z, yy + 4 * z); ctx.lineTo(x + 16 * z, y + 2 * z); ctx.lineTo(x - 16 * z, y + 2 * z); ctx.fill(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
          ctx.drawImage(S.cv, Math.round(x - S.ax * zs), Math.round(yy - S.ay * zs), Math.round(S.cv.width * zs), Math.round(S.cv.height * zs));
          for (let q = 0; q < 5; q++) { ctx.fillStyle = Math.floor(t * 5) % 5 === q ? "#ffd23f" : "#5a5e6a"; ctx.fillRect(Math.round(x + (-8 + q * 4) * zs / 1), Math.round(yy - 2 * zs + 0 * zs), Math.ceil(zs), Math.ceil(zs)); }
        }
      }
      if (EFECTO && t >= EFECTO.a && t <= EFECTO.b) efectos(ctx, EFECTO, t, W, H, pant, z);
      // iconos de lo que hacen, bocadillos y nombres de los lugares
      ctx.textAlign = "center";
      if (zp >= 2.4) for (const [p, x, y] of vis) if (p.estado === "tarea" && p.icono) { ctx.font = `${Math.round(Math.min(22, 3.2 * zp))}px sans-serif`; ctx.fillText(p.icono, x, y - 16 * zp); }
      if (zp >= 1.8) for (const [p, x, y] of vis) if (p.dice && reloj < p.hasta) bocadillo(ctx, x, y - (p.escala ? 24 : 17) * zp, p.dice, zp);
      // de muy cerca, el nombre de cada uno encima (los apuntados, en blanco con su rango; los demás, más tenues)
      if (zp >= 3.4) {
        ctx.font = `700 ${Math.round(Math.max(13, Math.min(28, 2.2 * zp + W / 120)))}px sans-serif`; ctx.lineJoin = "round";
        for (const [p, x, y] of vis) {
          if (p.id === "emperador" || p.oculto || (p.dice && reloj < p.hasta)) continue;
          const txt = (p.rango ? PlanetaMotor_RANGOS[p.rango][1] + " " : "") + p.nombre, yy = y - 15.5 * zp;
          ctx.globalAlpha = p.apuntado || p.especial ? 1 : 0.7; ctx.lineWidth = 5; ctx.strokeStyle = "rgba(12,8,30,.85)"; ctx.strokeText(txt, x, yy);
          ctx.fillStyle = p.apuntado ? "#ffffff" : p.especial ? "#ffd23f" : "#cfc8ff"; ctx.fillText(txt, x, yy);
        }
        ctx.globalAlpha = 1;
      }
      for (const [p, x, y] of vis) if (p.id === "emperador" && zp >= 1.5 && !(p.dice && reloj < p.hasta)) { ctx.font = `700 ${Math.max(11, Math.min(18, 3.2 * zp))}px sans-serif`; ctx.fillStyle = "#ffd23f"; ctx.fillText("👑 Emperador", x, y - 24 * zp); }
      if (z <= 3) for (const L of LUGARES_T) {
        const [x, y] = pant(L.tx * T, L.ty * T - (L.id === "palacio" ? 70 : 40)); if (x < -150 || x > W + 150 || y < -40 || y > H + 40) continue;
        ctx.font = `800 ${Math.round(12 + 3 * Math.min(3, z))}px sans-serif`; const w = ctx.measureText(L.nombre).width + 18;
        ctx.fillStyle = "rgba(8,5,22,.72)"; ctx.fillRect(x - w / 2, y - 14, w, 24); ctx.fillStyle = L.id === "palacio" ? "#ffd23f" : "#ffffff"; ctx.fillText(L.nombre, x, y + 4);
      }
      ctx.globalAlpha = 1;
    }

    // ¿quién hay bajo el puntero? (en píxeles de pantalla, tras dibujar)
    function quien(x, y) {
      let mejor = null, md = 1e9;
      for (const p of gente) {
        if (p._sx == null) continue;
        const z = p._z, dx = x - p._sx, dy = y - (p._sy - 6 * z);
        if (Math.abs(dx) < Math.max(5 * z, 8) && Math.abs(dy) < Math.max(8 * z, 10)) { const d = dx * dx + dy * dy; if (d < md) { md = d; mejor = p; } }
      }
      return mejor;
    }

    return {
      efecto(tipo, a = 0, b = 1e9) { EFECTO = tipo ? { tipo, a, b } : null; },
      // llegada(a, usuarios): en el instante a aterriza una nave en la plaza del palacio y de ella salen, uno a uno, esos habitantes
      llegada(a, usuarios) {
        const P = LUGARES.palacio; let sx = P.x, sy = P.y + 46;
        for (let r2 = 0, ok = false; r2 < 60 && !ok; r2 += 3) for (let g = 0; g < 12 && !ok; g++) { const x = P.x + Math.cos(g / 12 * 6.283) * r2, y = P.y + 46 + Math.sin(g / 12 * 6.283) * r2 * 0.6; if (andable(x, y) && andable(x, y + 4)) { sx = x; sy = y; ok = true; } }
        const los = usuarios.map((u) => gente.find((p) => p.apuntado && p.nombre === "@" + u || p.nombre === u)).filter(Boolean).slice(0, 12);
        los.forEach((p, i) => {
          p.sale = a + 1.5 + i * 0.32; p.oculto = true; p.primeroEnLlegar = i === 0;
          let fuera = [sx, sy + 8];
          for (let g = 0; g < 16; g++) { const ang = (i * 0.618 + g / 16) * 6.283, d = 14 + (i % 3) * 5, x = sx + Math.cos(ang) * d, y = sy + Math.abs(Math.sin(ang)) * d * 0.7 + 4; if (andable(x, y) && caminoLibre(sx, sy + 2, x, y)) { fuera = [x, y]; break; } }
          p.fuera = fuera;
        });
        LLEGADA = { x: sx, y: sy, a, fin: los.length ? los.at(-1).sale + 1 : a + 2 };
        return LLEGADA;
      },
      PW, PH, LUGARES, obras, gente, fauna, naves, paso, dibujar, quien, minimapa: pint && pint.minimapa(), nocturnidad: (x) => nocturnidad(Math.floor(envolver(x, PW) / T)),
      reloj: () => reloj,
      lugarDe: (x, y) => { let m = null, md = 1e9; for (const L of LUGARES_T) { const d = Math.hypot(distX(x, L.tx * T, PW), y - L.ty * T); if (d < md) { md = d; m = L; } } return md < 400 ? m.nombre : null; },
      // Para los vídeos: el mundo en el instante t, avanzando siempre igual desde 0 (misma semilla → mismo resultado).
      irA(t) { while (reloj < t - 1e-6) paso(Math.min(1 / 30, t - reloj)); },
    };
  }

  // los rangos imperiales (los mismos que turno/herramientas/planeta.mjs; allí se calculan)
  const RANGOS = PlanetaMotor_RANGOS;
  window.PlanetaMotor = { crear, T, MW, MH, RANGOS };
})();
