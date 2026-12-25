// 🚪 ENTRAR EN LAS CASAS (24-12-2026). Tocas una casa (o a un vecino) en el planeta y entras: se ve su interior en píxeles.
// Este archivo NO se carga al abrir la web: lo pide js/planeta.js la primera vez que alguien pulsa «Entrar».
//
// Qué se ve depende de quién vive ahí, y sale siempre igual para la misma persona (todo se elige con su nombre):
//  · su oficio (la fragua, el telescopio, el horno…) y, si vino del teclado, su papel (la nevera de «Responsable de la nevera»);
//  · la época de la ciudad (madera, pueblo, industrial, neón, imperio) y el pueblo donde está la casa (lo que se ve por la ventana);
//  · los días que lleva aquí y su rango: la casa crece (primero un jergón y un cajón; luego alfombra, cortinas, armario, cuadros…);
//  · su mascota, su pareja y la hora (sol por la ventana, tarde naranja, noche con velas y lumbre).
// Si a esa hora está en casa, se le ve dentro (dormido, en su cama); si no, una nota dice dónde anda de verdad.
// Casa en obras: la obra por dentro. Casa libre: vacía, «puede ser tuya». Pisos: el portero y, dentro, su piso.
// El Palacio: la sala del trono (con el Emperador si está), el Tesoro con las monedas que hay de verdad y el salón de la
// chimenea, donde duermen los perros.
//
// Todo lo que viene de un comentario (nombres, papeles, @) se escribe con textContent o fillText: es texto, nunca HTML.
// Nada se atraviesa: cada mueble tiene su hueco (fila del fondo, dos rincones, alfombra y pasillo) y la persona, el suyo.
(() => {
  "use strict";
  // ── medidas del cuarto, en «puntos» (cada punto se pinta como un cuadrado de S píxeles de pantalla) ──
  const RW = 152, RH = 184, PY = 62, SY = 172, IZ = 6, DE = 146, OUT = "#1c1428", SOMBRA = "rgba(10,6,24,.3)", WEB = "planetadesdecero.com";
  const h32 = (s) => { let x = 2166136261; for (const c of String(s)) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };
  const azar = (clave) => { let a = h32(clave); return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const elige = (l, r) => l[Math.floor(r() * l.length) % l.length];
  const TONOS = new Map(), hx = (c) => { const n = parseInt(c.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, he = (l) => "#" + l.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const tono = (c, k) => { const id = c + k; let v = TONOS.get(id); if (!v) { v = he(hx(c).map((x) => (k < 0 ? x * (1 + k) : x + (255 - x) * k))); TONOS.set(id, v); } return v; }; // k<0 oscurece, k>0 aclara
  const mez = (a, b, k) => { const A = hx(a), B = hx(b); return he(A.map((x, i) => x + (B[i] - x) * k)); };
  const esHex = (c) => /^#[0-9a-f]{6}$/i.test(c || "");

  // ── el pincel: todo son rectángulos en puntos enteros. caja = con filo oscuro, luz arriba y sombra abajo; mueble = caja con tapa ──
  function pincel(ctx) {
    const R = (x, y, w, h, c) => { if (w <= 0 || h <= 0) return; ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const caja = (x, y, w, h, c, o = OUT) => { R(x, y, w, h, o); R(x + 1, y + 1, w - 2, h - 2, c); if (h > 3) { R(x + 1, y + 1, w - 2, 1, tono(c, 0.28)); R(x + 1, y + h - 2, w - 2, 1, tono(c, -0.25)); } if (w > 4) R(x + w - 2, y + 2, 1, h - 4, tono(c, -0.14)); };
    // un mueble visto un poco desde arriba: tapa (más clara) y frente; (x, yb) = esquina de abajo a la izquierda del frente
    const mueble = (x, yb, w, alto, fondo, c, tapa) => { R(x + 1, yb, w, 2, SOMBRA); caja(x, yb - alto - fondo, w, fondo + 1, tapa || tono(c, 0.2)); caja(x, yb - alto, w, alto, c); };
    const pata = (x, y, h, c) => { R(x, y, 2, h, OUT); R(x, y, 1, h - 1, c); };
    const luzP = (x, y, r, c, a = 0.5) => { ctx.save(); ctx.globalCompositeOperation = "lighter"; const G = ctx.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, c); G.addColorStop(1, "rgba(0,0,0,0)"); ctx.globalAlpha = a; ctx.fillStyle = G; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore(); };
    const llama = (x, y, t, k = 1, col = ["#ff7a1a", "#ffd23f", "#fff6c0"]) => { const a = Math.floor(t * 9 + x) % 3, b = Math.floor(t * 7 + x * 3) % 2; R(x - 2 * k, y - 3 * k - a, 4 * k, 3 * k + a, col[0]); R(x - k, y - 4 * k - a - b, 2 * k, 4 * k + a, col[1]); R(x - (b ? k : 0), y - 2 * k, k, 2 * k, col[2]); };
    const humo = (x, y, t, n = 3, col = "rgba(240,240,255,.55)") => { for (let i = 0; i < n; i++) { const f = (t * 0.45 + i / n) % 1; ctx.globalAlpha = (1 - f) * 0.8; R(Math.round(x + Math.sin(f * 5 + i * 2) * 2), Math.round(y - f * 12), 2, 2, col); } ctx.globalAlpha = 1; };
    return { ctx, R, caja, mueble, pata, luzP, llama, humo };
  }

  // ── la luz según la hora (la del reloj de quien mira, como el resto del planeta) ──
  function luzDe(hora) { return hora >= 8 && hora < 18.5 ? "dia" : (hora >= 6.5 && hora < 8) || (hora >= 18.5 && hora < 21) ? "tarde" : "noche"; }
  const CIELO = { dia: ["#5fb8ff", "#9fd8ff", "#d8f2ff"], tarde: ["#5a4a9a", "#e8787a", "#ffc878"], noche: ["#0c0a2a", "#1a1848", "#2a2a66"] };
  // lo que asoma por la ventana, según dónde está la casa
  const PAISAJE = {
    palacio: (r, w, h, L) => { const c = L === "noche" ? "#2a2250" : "#6a5a9a"; r(2, h - 9, 4, 9, c); r(1, h - 11, 6, 2, c); r(w - 8, h - 12, 5, 12, c); r(w - 9, h - 14, 7, 2, c); r(7, h - 6, w - 14, 6, tono(c, -0.2)); r(3, h - 7, 1, 2, "#ffd23f"); r(w - 6, h - 9, 1, 2, "#ffd23f"); },
    dia: (r, w, h) => { r(0, h - 5, w, 5, "#e8c078"); r(3, h - 7, 9, 2, "#f0cc88"); r(w - 9, h - 6, 8, 1, "#d8ac60"); r(w - 6, h - 12, 2, 8, "#3f9f5f"); r(w - 8, h - 10, 2, 3, "#3f9f5f"); r(w - 4, h - 9, 2, 2, "#3f9f5f"); },
    noche: (r, w, h) => { r(0, h - 5, w, 5, "#1c1c44"); r(2, h - 8, 7, 3, "#24245a"); r(w - 8, h - 10, 2, 5, "#ffb23f"); r(w - 9, h - 11, 4, 1, "#3a2a2a"); },
    puerto: (r, w, h, L) => { r(0, h - 7, w, 7, L === "noche" ? "#143a6a" : "#2f8fd0"); r(2, h - 6, 4, 1, "#bfe8ff"); r(10, h - 3, 5, 1, "#bfe8ff"); r(w - 9, h - 8, 7, 2, "#8a5a34"); r(w - 6, h - 14, 1, 6, "#3a2a1a"); r(w - 5, h - 13, 3, 4, "#fff4e0"); },
    oasis: (r, w, h) => { r(0, h - 4, w, 4, "#e8c078"); r(3, h - 5, 9, 2, "#4ac8d8"); r(w - 6, h - 13, 2, 10, "#8a5a34"); r(w - 10, h - 15, 9, 2, "#2f9f4f"); r(w - 8, h - 17, 5, 2, "#3fbf5f"); },
    cristal: (r, w, h) => { r(0, h - 4, w, 4, "#3a4a7a"); r(3, h - 11, 3, 8, "#7af0ff"); r(4, h - 13, 1, 2, "#dffcff"); r(8, h - 8, 2, 5, "#b48aff"); r(w - 7, h - 13, 4, 10, "#5fd0ff"); r(w - 6, h - 15, 2, 2, "#dffcff"); },
    pantano: (r, w, h) => { r(0, h - 5, w, 5, "#4a2f6a"); r(2, h - 4, 6, 1, "#8a5fc0"); r(w - 8, h - 12, 2, 8, "#2a1c3a"); r(w - 11, h - 14, 8, 3, "#5a3f8a"); r(6, h - 8, 3, 2, "#c84a8a"); r(7, h - 6, 1, 2, "#e8e0d0"); },
    ruinas: (r, w, h) => { r(0, h - 4, w, 4, "#6a5a4a"); r(3, h - 12, 3, 9, "#9a8a78"); r(2, h - 13, 5, 2, "#b0a08c"); r(w - 8, h - 8, 3, 5, "#9a8a78"); r(w - 12, h - 5, 5, 2, "#8a7a68"); },
    ciudad: (r, w, h, L) => { const c = L === "noche" ? "#1c1838" : "#58507c"; for (const [a, b, d] of [[0, 9, 5], [5, 13, 4], [9, 7, 6], [15, 11, 4], [19, 8, 5]]) { r(a, h - b, d, b, c); if (L !== "dia") { r(a + 1, h - b + 2, 1, 1, "#ffd23f"); r(a + 2, h - b + 5, 1, 1, "#ffd23f"); } } },
  };
  function ventana(q, x, y, w, h, m, t, vivo) {
    const { R, caja } = q, L = m.luz, C = CIELO[L], r = (a, b, ww, hh, c) => R(x + 2 + a, y + 2 + b, ww, hh, c), iw = w - 4, ih = h - 4;
    if (!vivo) {
      caja(x - 1, y - 1, w + 2, h + 2, m.c.marco); R(x + 1, y + 1, w - 2, h - 2, OUT);
      r(0, 0, iw, Math.ceil(ih / 3), C[0]); r(0, Math.ceil(ih / 3), iw, Math.ceil(ih / 3), C[1]); r(0, Math.ceil(ih / 3) * 2, iw, ih - Math.ceil(ih / 3) * 2, C[2]);
      if (L === "noche") { r(iw - 7, 2, 4, 4, "#fff6d8"); r(iw - 6, 2, 3, 2, C[0]); } else if (L === "tarde") { r(iw - 8, ih - 9, 5, 5, "#fff0a0"); r(iw - 9, ih - 8, 7, 3, "#ffd878"); } else { r(3, 2, 4, 4, "#fff6c0"); r(2, 3, 6, 2, "#fff6c0"); }
      (PAISAJE[m.bioma] || PAISAJE.palacio)(r, iw, ih, L);
      R(x + (w >> 1) - 1, y + 1, 2, h - 2, m.c.marco); R(x + 1, y + (h >> 1) - 1, w - 2, 2, m.c.marco); R(x + (w >> 1) - 1, y + 1, 1, h - 2, tono(m.c.marco, 0.3)); // cruceta
      r(1, 1, 3, 1, "rgba(255,255,255,.5)"); r(1, 2, 1, 2, "rgba(255,255,255,.5)"); // brillo del cristal
      caja(x - 3, y + h, w + 6, 4, tono(m.c.marco, 0.1)); // alféizar
      if (m.nivelCasa >= 2) { const co = m.c.cortina; for (const s of [0, 1]) { const cx = s ? x + w - 5 : x - 2; R(cx, y - 2, 7, h + 3, OUT); R(cx + 1, y - 1, 5, h + 1, co); R(cx + (s ? 4 : 2), y - 1, 1, h + 1, tono(co, -0.25)); R(cx + (s ? 2 : 4), y - 1, 1, h + 1, tono(co, 0.25)); R(cx, y + h - 6, 7, 2, tono(co, -0.4)); } caja(x - 5, y - 5, w + 10, 4, m.c.madera2); } // cortinas con su barra
      else if (m.nivelCasa >= 1) { R(x - 2, y - 3, w + 4, 2, OUT); R(x - 1, y - 3, w + 2, 1, m.c.madera2); }
    } else if (L === "noche") { for (let i = 0; i < 4; i++) if (Math.sin(t * (1.3 + i * 0.4) + i * 2.1) > 0.2) r(2 + i * 4 % (iw - 3), 1 + (i * 3) % 5, 1, 1, "#ffffff"); }
    else if (L === "dia") { const f = ((t * 0.9 + x) % (iw + 8)) - 6, cx = Math.round(f); if (cx > -5 && cx < iw - 1) { const a = Math.max(0, cx), b = Math.min(iw, cx + 6); if (b > a && !(a < (iw >> 1) + 1 && b > (iw >> 1) - 1)) r(a, 6, b - a, 2, "rgba(255,255,255,.85)"); } }
  }

  // ── épocas: cómo son las paredes y el suelo en cada una (la casa la reformó el Imperio entera con cada cambio de época) ──
  const ERAS = [
    { n: "Aldea de madera", pared: ["#8a5a34", "#7d5a3a", "#94683c"], suelo: ["#6e4c2c", "#7a5632"], papel: ["troncos", "tablas"], piso: ["tablones", "tierra"], madera: "#8a5a34", metal: "#7a7068" },
    { n: "Aldea de madera", pared: ["#8f6038", "#84603e", "#9a6e42"], suelo: ["#74502e", "#7e5a36"], papel: ["troncos", "tablas"], piso: ["tablones", "piedra"], madera: "#8a5a34", metal: "#7a7068" },
    { n: "Era del pueblo", pared: ["#e8d8b8", "#dcc8a8", "#e0d0c0", "#d8dcc0"], suelo: ["#8a6238", "#7a5a3a", "#96704a"], papel: ["yeso", "rayas", "yeso"], piso: ["tablones", "piedra", "tablones"], madera: "#8a5a34", metal: "#8b93a8" },
    { n: "Era industrial", pared: ["#c8a888", "#a8b8a0", "#b8a8c0", "#d0b890", "#9fb0c0", "#c89a8a"], suelo: ["#7a5236", "#6a4a3a", "#845c40"], papel: ["rayas", "rombos", "lunares", "liso"], piso: ["tablones", "ajedrez", "espiga"], madera: "#7a4a2c", metal: "#b08040" },
    { n: "Era de neón", pared: ["#2a2450", "#1f2c50", "#30224a", "#22304a"], suelo: ["#1c1a34", "#201c3a"], papel: ["panel", "panel", "hexa"], piso: ["rejilla", "rejilla", "ajedrez"], madera: "#3a3460", metal: "#5a6a9a" },
    { n: "Imperio espacial", pared: ["#e8e8f4", "#e0e4f0", "#f0e8e0", "#e4ecec"], suelo: ["#c8cce0", "#d4d0e0"], papel: ["marmol", "marmol", "panel"], piso: ["marmol", "ajedrez"], madera: "#c8ccdc", metal: "#ffd23f" },
  ];
  const NEON = ["#3fe8ff", "#ff3fa8", "#a8ff3f", "#ffb23f", "#b48aff"];

  function paredes(q, m) {
    const { R, caja } = q, P = m.c.pared, pat = m.papel, W = DE - IZ, r = azar(m.clave + "|pared");
    R(0, 0, RW, RH, OUT); R(IZ, 8, W, PY - 8, P);
    if (pat === "troncos") for (let y = 8; y < PY - 4; y += 6) { R(IZ, y, W, 6, y % 12 ? P : tono(P, -0.08)); R(IZ, y, W, 1, tono(P, 0.2)); R(IZ, y + 5, W, 1, tono(P, -0.3)); for (let x = IZ + Math.floor(r() * 22); x < DE - 4; x += 16 + Math.floor(r() * 18)) { R(x, y + 2, 3, 1, tono(P, -0.22)); R(x + 1, y + 3, 1, 1, tono(P, -0.22)); } }
    else if (pat === "tablas") for (let x = IZ; x < DE; x += 7) { R(x, 8, 7, PY - 8, (x / 7) % 2 ? P : tono(P, -0.07)); R(x, 8, 1, PY - 8, tono(P, -0.3)); if (r() < 0.4) R(x + 3, 14 + Math.floor(r() * 34), 1, 3, tono(P, -0.2)); }
    else if (pat === "yeso") { for (let i = 0; i < 46; i++) R(IZ + Math.floor(r() * (W - 3)), 9 + Math.floor(r() * 44), 2 + Math.floor(r() * 2), 1, tono(P, r() < 0.5 ? -0.07 : 0.12)); for (let x = IZ + 22; x < DE - 6; x += 34) { R(x, 8, 4, PY - 8, OUT); R(x + 1, 8, 2, PY - 8, m.c.madera2); R(x + 1, 8, 1, PY - 8, tono(m.c.madera2, 0.2)); } }
    else if (pat === "rayas") for (let x = IZ; x < DE; x += 6) { R(x, 8, 3, PY - 8, tono(P, -0.1)); R(x, 8, 1, PY - 8, tono(P, -0.16)); }
    else if (pat === "rombos") for (let y = 10; y < PY - 6; y += 8) for (let x = IZ + ((y / 8) % 2 ? 2 : 6); x < DE - 2; x += 8) { R(x, y + 1, 3, 1, tono(P, -0.14)); R(x + 1, y, 1, 3, tono(P, -0.14)); R(x + 1, y + 1, 1, 1, tono(P, 0.25)); }
    else if (pat === "lunares") for (let y = 11; y < PY - 6; y += 7) for (let x = IZ + ((y / 7) % 2 ? 3 : 7); x < DE - 2; x += 8) { R(x, y, 2, 2, tono(P, 0.22)); R(x + 1, y + 1, 1, 1, tono(P, -0.1)); }
    else if (pat === "liso") for (let i = 0; i < 40; i++) R(IZ + Math.floor(r() * (W - 2)), 9 + Math.floor(r() * 46), 1, 1, tono(P, r() < 0.5 ? -0.1 : 0.14));
    else if (pat === "panel" || pat === "hexa") { for (let x = IZ; x < DE; x += 20) { R(x, 8, 20, PY - 8, (x / 20) % 2 ? P : tono(P, 0.05)); R(x, 8, 1, PY - 8, tono(P, -0.35)); R(x + 1, 8, 1, PY - 8, tono(P, 0.18)); } if (pat === "hexa") for (let y = 14; y < PY - 8; y += 9) for (let x = IZ + ((y / 9) % 2 ? 4 : 10); x < DE - 4; x += 12) { R(x, y, 4, 1, tono(P, 0.2)); R(x - 1, y + 1, 1, 2, tono(P, 0.2)); R(x + 4, y + 1, 1, 2, tono(P, 0.2)); R(x, y + 3, 4, 1, tono(P, -0.3)); } }
    else if (pat === "marmol") { for (let x = IZ; x < DE; x += 28) { R(x, 8, 28, PY - 8, (x / 28) % 2 ? P : tono(P, -0.04)); R(x, 8, 1, PY - 8, "#ffd23f"); R(x + 1, 8, 1, PY - 8, tono(P, -0.12)); } for (let i = 0; i < 22; i++) { const x = IZ + Math.floor(r() * (W - 8)), y = 10 + Math.floor(r() * 40); R(x, y, 3, 1, tono(P, -0.1)); R(x + 3, y + 1, 2, 1, tono(P, -0.1)); } }
    if (m.era === 3) { const L = "#8a4a34"; for (let y = 40; y < PY - 4; y += 4) { R(IZ, y, W, 4, L); R(IZ, y + 3, W, 1, tono(L, -0.35)); for (let x = IZ + ((y / 4) % 2 ? 0 : 5); x < DE; x += 10) R(x, y, 1, 3, tono(L, -0.35)); for (let x = IZ + ((y / 4) % 2 ? 3 : 8); x < DE - 3; x += 20) R(x, y, 4, 1, tono(L, 0.2)); } R(IZ, 38, W, 2, OUT); R(IZ, 38, W, 1, m.c.madera2); } // zócalo de ladrillo con su moldura
    // rodapié, sombra de la viga y paredes de los lados (más oscuras: dan fondo)
    R(IZ, PY - 5, W, 5, OUT); R(IZ, PY - 4, W, 3, m.c.madera2); R(IZ, PY - 4, W, 1, tono(m.c.madera2, 0.25));
    R(IZ, 8, W, 2, "rgba(10,6,24,.3)"); R(IZ, 10, W, 1, "rgba(10,6,24,.12)");
    R(0, 0, IZ, SY, tono(P, -0.42)); R(IZ - 1, 8, 1, SY - 8, tono(P, -0.6)); R(DE, 0, RW - DE, SY, tono(P, -0.3)); R(DE, 8, 1, SY - 8, tono(P, -0.55));
    for (let y = 14; y < SY; y += 12) { R(1, y, IZ - 2, 1, tono(P, -0.52)); R(DE + 1, y + 5, RW - DE - 2, 1, tono(P, -0.42)); }
    // techo: la viga (o el tubo, o el neón, o la greca de oro)
    R(0, 0, RW, 8, OUT); R(0, 1, RW, 6, m.c.viga); R(0, 1, RW, 1, tono(m.c.viga, 0.3)); R(0, 6, RW, 1, tono(m.c.viga, -0.3));
    if (m.era <= 2) for (let x = 10; x < RW; x += 26) { R(x, 1, 3, 6, tono(m.c.viga, -0.25)); R(x, 1, 1, 6, tono(m.c.viga, 0.15)); }
    if (m.era === 3) { R(IZ, 8, W, 4, OUT); R(IZ, 8, W, 3, "#b08040"); R(IZ, 8, W, 1, "#e0b060"); for (let x = IZ + 14; x < DE; x += 30) { R(x, 8, 4, 5, OUT); R(x + 1, 8, 2, 4, "#8a6030"); } }
    if (m.era === 5) for (let x = 2; x < RW - 4; x += 8) { R(x, 3, 4, 1, "#ffd23f"); R(x + 3, 4, 2, 1, "#ffd23f"); }
  }
  function suelo(q, m) {
    const { R } = q, S0 = m.c.suelo, pat = m.piso, r = azar(m.clave + "|suelo"), W = DE - IZ, H = SY - PY;
    R(IZ, PY, W, H, S0);
    if (pat === "tablones") for (let y = PY, k = 0; y < SY; y += 8, k++) { R(IZ, y, W, 8, k % 2 ? S0 : tono(S0, 0.06)); R(IZ, y + 7, W, 1, tono(S0, -0.28)); R(IZ, y, W, 1, tono(S0, 0.1)); for (let x = IZ + 8 + ((k * 23) % 30); x < DE; x += 38) R(x, y, 1, 7, tono(S0, -0.28)); for (let i = 0; i < 3; i++) { const x = IZ + Math.floor(r() * (W - 6)); R(x, y + 3 + (i % 2), 4, 1, tono(S0, -0.12)); } }
    else if (pat === "espiga") for (let y = PY, k = 0; y < SY; y += 6, k++) for (let x = IZ - (k % 2 ? 6 : 0); x < DE; x += 12) { const a = Math.max(IZ, x), b = Math.min(DE, x + 12); R(a, y, b - a, 6, ((x - IZ) / 12 + k) % 2 ? S0 : tono(S0, 0.08)); R(a, y + 5, b - a, 1, tono(S0, -0.25)); if (x >= IZ) R(x, y, 1, 6, tono(S0, -0.25)); }
    else if (pat === "ajedrez") { const B = m.era >= 4 ? tono(S0, 0.16) : "#d8ccb0", N = m.era >= 4 ? S0 : tono(S0, -0.1); for (let y = PY, j = 0; y < SY; y += 11, j++) for (let x = IZ, i = 0; x < DE; x += 10, i++) { const c = (i + j) % 2 ? B : N, w = Math.min(10, DE - x), h = Math.min(11, SY - y); R(x, y, w, h, c); R(x, y, w, 1, tono(c, 0.15)); R(x, y + h - 1, w, 1, tono(c, -0.22)); R(x + w - 1, y, 1, h, tono(c, -0.15)); } }
    else if (pat === "piedra") { for (let y = PY, j = 0; y < SY; y += 9, j++) for (let x = IZ - (j % 2 ? 7 : 0); x < DE; ) { const w = 11 + Math.floor(r() * 9), a = Math.max(IZ, x), b = Math.min(DE, x + w), c = tono("#8a8478", (r() - 0.5) * 0.22); if (b > a) { R(a, y, b - a, 9, c); R(a, y, b - a, 1, tono(c, 0.2)); R(a, y + 8, b - a, 1, tono(c, -0.35)); R(b - 1, y, 1, 9, tono(c, -0.35)); } x += w; } }
    else if (pat === "tierra") { R(IZ, PY, W, H, "#7a5a3a"); for (let i = 0; i < 90; i++) R(IZ + Math.floor(r() * (W - 3)), PY + Math.floor(r() * (H - 2)), 2 + Math.floor(r() * 2), 1, tono("#7a5a3a", r() < 0.5 ? -0.14 : 0.12)); for (let i = 0; i < 14; i++) { const x = IZ + Math.floor(r() * (W - 6)), y = PY + 4 + Math.floor(r() * (H - 8)); R(x, y, 3, 1, "#c8b070"); R(x + 2, y - 1, 2, 1, "#d8c080"); } }
    else if (pat === "rejilla") { for (let y = PY; y < SY; y += 11) R(IZ, y, W, 1, tono(S0, 0.22)); for (let x = IZ; x < DE; x += 14) R(x, PY, 1, H, tono(S0, 0.22)); for (let y = PY + 1, j = 0; y < SY; y += 11, j++) for (let x = IZ + 1, i = 0; x < DE; x += 14, i++) if ((i * 7 + j * 3) % 5 === 0) R(x, y, 13, 10, tono(S0, 0.07)); }
    else if (pat === "marmol") { for (let y = PY, j = 0; y < SY; y += 22, j++) for (let x = IZ, i = 0; x < DE; x += 20, i++) { const c = (i + j) % 2 ? S0 : tono(S0, 0.1), w = Math.min(20, DE - x), h = Math.min(22, SY - y); R(x, y, w, h, c); R(x, y, w, 1, tono(c, 0.3)); R(x, y + h - 1, w, 1, tono(c, -0.14)); R(x + w - 1, y, 1, h, tono(c, -0.14)); if (w > 12 && h > 12) { R(x + 9, y + 8, 2, 6, "#e8c860"); R(x + 7, y + 10, 6, 2, "#e8c860"); } } }
    R(IZ, PY, W, 3, "rgba(10,6,24,.22)"); R(IZ, PY + 3, W, 2, "rgba(10,6,24,.1)"); R(IZ, PY, 3, H, "rgba(10,6,24,.16)"); // sombra de la pared del fondo y de la izquierda
    // el muro de delante, cortado (se ve su canto), con el hueco de la puerta en el centro
    R(0, SY, RW, RH - SY, OUT); R(0, SY + 1, RW, 4, tono(m.c.pared, -0.18)); R(0, SY + 1, RW, 1, tono(m.c.pared, 0.12)); R(0, SY + 5, RW, RH - SY - 5, tono(m.c.pared, -0.5));
    R(61, SY, 30, RH - SY, OUT); R(62, SY, 28, RH - SY, tono(S0, -0.1)); R(62, SY, 28, 1, tono(S0, 0.12)); R(62, SY + 6, 28, 1, tono(S0, -0.3)); R(62, SY + 7, 28, RH - SY - 7, tono(S0, -0.38));
    R(57, SY, 4, RH - SY, OUT); R(58, SY, 2, RH - SY, m.c.madera2); R(91, SY, 4, RH - SY, OUT); R(92, SY, 2, RH - SY, m.c.madera2); // jambas
  }

  // ── muebles de la fila del fondo. Cada uno: { w, f (lo que sale de la pared), alto, bajo (deja pared libre encima), pinta, vivo, luces } ──
  // pinta(q, x, m): estático, se pinta una vez. vivo(q, x, t, m): lo que se mueve, en cada fotograma.
  const pata = (q, x, y, h, c) => q.pata(x, y, h, c);
  const rel = (q, x, y) => (a, b, w, h, c) => q.R(x + a, y + b, w, h, c);
  const COLCHA = (q, x, y, w, h, m) => { const c = m.c.colcha, r = rel(q, x, y); r(0, 0, w, h, c); if (m.colcha === 0) for (let i = 2; i < w; i += 5) r(i, 0, 2, h, tono(c, 0.22)); else if (m.colcha === 1) { for (let i = 0; i < w; i += 6) for (let j = 0; j < h; j += 6) if ((i + j) / 6 % 2) r(i, j, Math.min(6, w - i), Math.min(6, h - j), tono(c, -0.16)); } else if (m.colcha === 2) for (let j = 3; j < h; j += 6) { r(0, j, w, 1, tono(c, 0.3)); r(0, j + 1, w, 1, tono(c, -0.2)); } else for (let i = 3; i < w - 2; i += 7) for (let j = 3; j < h - 2; j += 7) { r(i, j, 2, 2, m.c.acento); r(i, j, 1, 1, tono(m.c.acento, 0.4)); } r(0, 0, w, 1, tono(c, 0.3)); r(w - 1, 0, 1, h, tono(c, -0.25)); r(0, h - 1, w, 1, tono(c, -0.3)); };
  function cama(m) {
    const doble = m.pareja, w = doble ? 38 : 28, pobre = m.nivelCasa < 2, largo = 34;
    return { id: "cama", w, f: largo + 6, alto: 0, bajo: true,
      pinta(q, x) { const { R, caja } = q, y = PY;
        R(x + 1, y + largo + 5, w, 2, SOMBRA);
        if (pobre) { caja(x, y + 1, w, largo + 3, "#c8a860"); for (let i = 3; i < w - 3; i += 4) R(x + i, y + 3 + (i % 3), 2, 1, "#e8cc88"); for (let j = 9; j < largo; j += 7) R(x + 2, y + 3 + j, w - 4, 1, "#a88840"); } // jergón de paja
        else { caja(x, y - 14, w, 16, m.c.madera); R(x + 2, y - 12, w - 4, 2, tono(m.c.madera, 0.25)); for (let i = 4; i < w - 4; i += 6) R(x + i, y - 9, 1, 9, tono(m.c.madera, -0.25)); if (m.nivelCasa >= 4) for (const a of [0, w - 3]) { caja(x + a, y - 20, 3, 8, m.c.madera); R(x + a, y - 22, 3, 3, OUT); R(x + a + 1, y - 21, 1, 1, "#ffd23f"); } caja(x, y + 1, w, largo + 2, "#e8e4f0"); }
        for (let k = 0; k < (doble ? 2 : 1); k++) { const px = x + 3 + k * 18, pw = doble ? 14 : w - 6; caja(px, y + 3, pw, 8, "#ffffff"); R(px + 2, y + 5, pw - 5, 1, "#d8d4e8"); } // almohadas
        R(x + 1, y + 13, w - 2, 1, OUT); COLCHA(q, x + 1, y + 14, w - 2, largo - 12, m); R(x + 1, y + 14, w - 2, 3, "#f4f0ff"); R(x + 1, y + 16, w - 2, 1, "#c8c4dc"); // el embozo
        if (!pobre) { caja(x, y + largo + 1, w, 6, m.c.madera); } },
      cabeza: (x) => [x + (doble ? 10 : w >> 1), PY + 12], tapa: (q, x, mm) => { const y = PY; q.R(x + 1, y + 14, w - 2, 3, "#f4f0ff"); q.R(x + 1, y + 16, w - 2, 1, "#c8c4dc"); COLCHA(q, x + 1, y + 17, w - 2, 12, mm); },
    };
  }
  function fuego(m) { // la lumbre de cada época: hogar de piedra, estufa de hierro con su tubo, chimenea de neón u orbe de calor
    const E = m.era;
    if (E <= 2) return { id: "fuego", w: 26, f: 8, alto: 54, pinta(q, x) { const { R, caja } = q, y = PY + 8, P = "#8a8478";
      caja(x + 4, 8, 18, PY - 30, tono(P, -0.1)); for (let j = 11; j < PY - 26; j += 5) for (let i = 5 + ((j / 5) % 2 ? 0 : 4); i < 20; i += 8) R(x + i, j, 5, 1, tono(P, -0.3)); // tiro
      R(x + 1, y, 26, 2, SOMBRA); caja(x, y - 32, 26, 32, P); for (let j = y - 29; j < y - 2; j += 6) for (let i = 2 + (((j - y) / 6) % 2 ? 0 : 5); i < 22; i += 9) { R(x + i, j, 6, 1, tono(P, 0.2)); R(x + i, j + 4, 7, 1, tono(P, -0.3)); }
      caja(x - 2, y - 36, 30, 5, m.c.madera2); R(x + 5, y - 20, 16, 20, OUT); R(x + 6, y - 19, 14, 18, "#1a0e0e"); R(x + 6, y - 3, 14, 2, "#3a2a2a"); R(x + 8, y - 4, 10, 2, "#5a3a1c"); R(x + 7, y - 2, 4, 1, "#ff7a1a");
      if (m.nivelCasa >= 2) { caja(x + 2, y - 42, 5, 6, "#c84a4a"); R(x + 3, y - 44, 3, 2, "#3f9f5f"); caja(x + 18, y - 41, 4, 5, "#ffd23f"); } },
      vivo(q, x, t) { const y = PY + 8; q.llama(x + 11, y - 3, t, 1); q.llama(x + 15, y - 3, t + 0.4, 1); if (Math.floor(t * 3) % 4 === 0) q.R(x + 9 + Math.floor(t * 7) % 8, y - 12 - Math.floor(t * 5) % 5, 1, 1, "#ffd23f"); },
      luces: (x) => [{ x: x + 13, y: PY, r: 46, c: "#ff9a3f", a: 0.5, fl: 1 }] };
    if (E === 3) return { id: "fuego", w: 22, f: 9, alto: 54, pinta(q, x) { const { R, caja } = q, y = PY + 9, F = "#3a3644";
      caja(x + 8, 8, 6, PY - 26, "#5a5668"); R(x + 9, 9, 1, PY - 28, "#8a86a0"); caja(x + 7, 26, 8, 3, "#b08040"); R(x + 1, y, 22, 2, SOMBRA);
      caja(x + 1, y - 28, 20, 26, F); R(x + 3, y - 26, 16, 1, "#6a6680"); caja(x, y - 30, 22, 4, "#4a4658"); pata(q, x + 2, y - 3, 3, "#5a5668"); pata(q, x + 18, y - 3, 3, "#5a5668");
      caja(x + 5, y - 20, 12, 12, "#22202a"); R(x + 6, y - 19, 10, 10, "#1a0e0e"); for (let i = 7; i < 16; i += 3) R(x + i, y - 19, 1, 10, "#4a4658"); R(x + 16, y - 15, 2, 2, "#b08040");
      caja(x + 12, y - 37, 9, 7, "#8b93a8"); R(x + 20, y - 35, 2, 1, OUT); R(x + 14, y - 39, 5, 2, OUT); R(x + 15, y - 39, 3, 1, "#c3cbe0"); }, // tetera
      vivo(q, x, t) { const y = PY + 9; q.llama(x + 9, y - 10, t, 1); q.llama(x + 13, y - 10, t + 0.5, 1); q.humo(x + 21, y - 37, t, 3); },
      luces: (x) => [{ x: x + 11, y: PY + 2, r: 36, c: "#ff8a3f", a: 0.45, fl: 1 }] };
    if (E === 4) return { id: "fuego", w: 26, f: 6, alto: 40, pinta(q, x) { const { R, caja } = q, y = PY + 6; R(x + 1, y, 26, 2, SOMBRA); caja(x, y - 30, 26, 30, "#2a2848"); caja(x + 2, y - 27, 22, 18, "#0c0a1c"); R(x + 2, y - 8, 22, 1, m.c.neon); caja(x + 4, y - 6, 6, 4, "#3a3860"); R(x + 18, y - 5, 4, 1, "#ff3fa8"); R(x + 18, y - 3, 4, 1, "#3fe8ff"); caja(x - 1, y - 33, 28, 4, "#3a3860"); },
      vivo(q, x, t) { const y = PY + 6; for (let i = 0; i < 6; i++) { const h = 4 + Math.round((Math.sin(t * 5 + i * 1.7) + 1) * 4 + (Math.sin(t * 11 + i) + 1)); q.R(x + 4 + i * 3, y - 10 - h, 2, h, i % 2 ? "#ff3fa8" : "#ff9a3f"); q.R(x + 4 + i * 3, y - 10 - h, 2, 1, "#fff6c0"); } },
      luces: (x) => [{ x: x + 13, y: PY - 8, r: 40, c: "#ff5fa8", a: 0.4, fl: 1 }] };
    return { id: "fuego", w: 22, f: 8, alto: 40, pinta(q, x) { const { R, caja } = q, y = PY + 8; R(x + 1, y, 22, 2, SOMBRA); caja(x + 3, y - 10, 16, 10, "#e8e8f4"); caja(x + 1, y - 13, 20, 4, "#ffd23f"); R(x + 6, y - 7, 10, 1, "#ffd23f"); R(x + 9, y - 5, 4, 3, "#c8ccdc"); },
      vivo(q, x, t) { const y = PY + 8, b = Math.round(Math.sin(t * 1.6) * 2), cy = y - 26 + b; q.R(x + 7, cy - 4, 8, 8, "#ff9a3f"); q.R(x + 6, cy - 3, 10, 6, "#ff9a3f"); q.R(x + 8, cy - 3, 6, 6, "#ffd23f"); q.R(x + 9, cy - 2, 3, 3, "#fff6c0"); for (let i = 0; i < 4; i++) { const a = t * 1.8 + i * 1.57; q.R(Math.round(x + 11 + Math.cos(a) * 9), Math.round(cy + Math.sin(a) * 4), 1, 1, "#fff0a0"); } },
      luces: (x) => [{ x: x + 11, y: PY - 18, r: 44, c: "#ffc86a", a: 0.45, fl: 0 }] };
  }
  function armario(m) { const c = m.era >= 4 ? (m.era === 5 ? "#e8e8f4" : "#3a3460") : m.c.madera;
    return { id: "armario", w: 24, f: 9, alto: 48, pinta(q, x) { const { R, caja } = q, y = PY + 9; R(x + 1, y, 24, 2, SOMBRA); caja(x, y - 46, 24, 46, c); caja(x - 1, y - 49, 26, 4, tono(c, 0.12)); caja(x + 2, y - 43, 10, 34, tono(c, 0.08)); caja(x + 12, y - 43, 10, 34, tono(c, 0.08)); R(x + 4, y - 40, 6, 28, tono(c, -0.1)); R(x + 14, y - 40, 6, 28, tono(c, -0.1)); R(x + 10, y - 28, 1, 3, "#ffd23f"); R(x + 13, y - 28, 1, 3, "#ffd23f"); caja(x + 2, y - 8, 20, 6, tono(c, 0.08)); R(x + 10, y - 6, 4, 1, "#ffd23f"); if (m.era === 4) R(x + 1, y - 46, 22, 1, m.c.neon); if (m.nivelCasa >= 4) { caja(x + 4, y - 55, 8, 6, "#c88a4a"); R(x + 5, y - 56, 6, 1, OUT); caja(x + 14, y - 53, 6, 4, "#5a7fd8"); } } }; }

  // ── las cosas de cada oficio (ancho ≤ 30). r = respecto al suelo del mueble; p = respecto a la pared (arriba) ──
  const E = (w, f, alto, pinta, vivo, luces) => ({ w, f, alto, pinta, vivo, luces });
  const MAD = "#8a5a34", HIE = "#8b93a8", ORO = "#ffd23f";
  const OFICIO = {
    fragua: () => E(30, 10, 26, (q, x) => { const y = PY + 10, r = rel(q, x, y), L = "#7a4638";
      q.mueble(x, y, 16, 16, 8, L); for (let j = -14; j < -2; j += 4) for (let i = 1 + ((j / 4) % 2 ? 0 : 3); i < 13; i += 6) r(i, j, 4, 1, tono(L, -0.3)); r(2, -24, 12, 6, "#1a0e0e"); r(3, -23, 10, 3, "#ff5a1a"); r(4, -23, 3, 1, ORO); r(9, -22, 3, 1, ORO);
      q.caja(x + 4, 8, 8, PY - 28, "#5a5668"); q.caja(x + 1, PY - 22, 14, 7, "#4a4658"); // campana
      r(18, 0, 12, 2, SOMBRA); q.caja(x + 21, y - 8, 6, 8, MAD); q.caja(x + 18, y - 14, 12, 6, "#5a5668"); r(19, -13, 10, 1, "#a8a4bc"); r(16, -12, 3, 2, OUT); r(16, -12, 2, 1, "#8a86a0"); // yunque sobre su tocón
      r(22, -17, 6, 2, OUT); r(23, -17, 4, 1, "#ff9a3f"); // la espada al rojo
      const p = rel(q, x, 14); p(20, 4, 1, 12, MAD); p(18, 2, 5, 4, OUT); p(19, 3, 3, 2, HIE); p(26, 3, 1, 13, "#5a5668"); p(28, 3, 1, 13, "#5a5668"); p(26, 2, 3, 1, "#5a5668"); },
    (q, x, t) => { const y = PY + 10; q.llama(x + 6, y - 21, t, 1); q.llama(x + 11, y - 21, t + 0.6, 1); if (Math.floor(t * 4) % 3 === 0) q.R(x + 24 + (Math.floor(t * 9) % 5), y - 19 - (Math.floor(t * 6) % 4), 1, 1, "#ffd23f"); },
    (x) => [{ x: x + 8, y: PY - 12, r: 34, c: "#ff6a2a", a: 0.5, fl: 1 }]),
    horno: () => E(30, 10, 28, (q, x) => { const y = PY + 10, r = rel(q, x, y), B = "#d8c8a8";
      q.mueble(x, y, 18, 12, 8, "#9a7a5a"); q.caja(x + 1, y - 34, 16, 16, B); r(2, -35, 12, 1, OUT); r(3, -36, 10, 1, B); r(4, -30, 10, 10, OUT); r(5, -29, 8, 9, "#2a1410"); r(5, -22, 8, 2, "#ff7a1a"); q.caja(x + 6, 8, 5, PY - 44, B);
      q.mueble(x + 19, y, 11, 12, 6, MAD); for (const [a, b] of [[20, -21], [25, -21], [22, -24]]) { r(a, b, 5, 3, OUT); r(a, b, 4, 2, "#e0a860"); r(a + 1, b, 2, 1, "#f4cc88"); } // panes
      r(21, -9, 7, 1, tono(MAD, -0.3)); r(21, -5, 7, 1, tono(MAD, -0.3));
      const p = rel(q, x, 14); p(24, 0, 1, 18, MAD); p(22, 16, 5, 5, OUT); p(23, 17, 3, 3, "#c8a878"); },
    (q, x, t) => { q.llama(x + 9, PY - 11, t, 1); q.humo(x + 23, PY - 13, t, 2, "rgba(255,240,220,.5)"); },
    (x) => [{ x: x + 9, y: PY - 14, r: 30, c: "#ff8a3f", a: 0.45, fl: 1 }]),
    cocina: () => E(30, 10, 22, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      q.mueble(x, y, 30, 14, 8, "#b89070", "#d8d0c8"); r(2, -11, 12, 9, tono("#b89070", -0.12)); r(16, -11, 12, 9, tono("#b89070", -0.12)); r(7, -7, 2, 1, ORO); r(21, -7, 2, 1, ORO);
      q.caja(x + 3, y - 27, 11, 7, "#5a5668"); r(1, -25, 2, 1, OUT); r(14, -25, 2, 1, OUT); r(4, -28, 9, 1, "#8a86a0"); // la olla
      q.caja(x + 18, y - 24, 9, 3, "#c8a878"); r(20, -26, 4, 2, "#e04a3a"); r(24, -25, 2, 1, "#3f9f5f"); // tabla con tomate
      const p = rel(q, x, 14); p(2, 2, 26, 1, OUT); for (const [a, c] of [[4, "#5a5668"], [11, "#b08040"], [18, "#5a5668"]]) { p(a + 2, 3, 1, 3, OUT); p(a, 6, 6, 6, OUT); p(a + 1, 7, 4, 4, c); p(a + 1, 7, 2, 1, tono(c, 0.4)); } p(25, 3, 1, 10, MAD); p(24, 12, 3, 4, "#c8c0b0"); },
    (q, x, t) => q.humo(x + 8, PY - 19, t, 4)),
    telescopio: () => E(28, 12, 28, (q, x) => { const y = PY + 12, r = rel(q, x, y);
      r(3, 0, 20, 2, SOMBRA); for (const a of [4, 20]) { r(a, -14, 2, 14, OUT); r(a, -14, 1, 13, MAD); } r(12, -16, 2, 16, OUT); r(12, -16, 1, 15, tono(MAD, 0.2)); q.caja(x + 9, y - 19, 8, 4, "#b08040");
      for (let i = 0; i < 9; i++) { r(4 + i * 2, -21 - i * 2, 5, 5, OUT); } for (let i = 0; i < 9; i++) { r(5 + i * 2, -20 - i * 2, 3, 3, i > 6 ? "#b08040" : "#3a4a8a"); r(5 + i * 2, -20 - i * 2, 2, 1, i > 6 ? "#e0b060" : "#6a7ac0"); } r(2, -19, 3, 3, OUT); r(2, -18, 2, 1, "#b08040");
      const p = rel(q, x, 12); q.caja(x + 1, 12, 14, 12, "#1a1848"); for (const [a, b] of [[3, 3], [6, 7], [10, 4], [11, 8], [5, 5]]) p(a, b, 1, 1, "#fff6c0"); p(4, 4, 2, 1, "#5a6ac0"); p(7, 6, 4, 1, "#5a6ac0"); },
    (q, x, t) => { if (Math.sin(t * 2.2) > 0.6) q.R(x + 22, PY - 26, 1, 1, "#ffffff"); }),
    magia: () => E(28, 10, 26, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      r(1, 0, 16, 2, SOMBRA); r(2, -3, 3, 3, OUT); r(11, -3, 3, 3, OUT); q.caja(x + 1, y - 13, 14, 11, "#2a2a34"); q.caja(x, y - 15, 16, 4, "#3a3a48"); r(2, -14, 12, 2, "#4ad87a");
      q.mueble(x + 18, y, 10, 14, 5, MAD); q.caja(x + 20, y - 27, 6, 7, "#b48aff"); r(21, -26, 2, 2, "#e8d8ff"); r(19, -20, 8, 1, ORO);
      const p = rel(q, x, 12); p(1, 9, 20, 2, OUT); p(1, 9, 20, 1, MAD); for (const [a, c, h] of [[2, "#e04a8a", 6], [7, "#4ac8d8", 5], [12, "#ffd23f", 7], [17, "#7ad84a", 5]]) { p(a, 9 - h, 4, h, OUT); p(a + 1, 10 - h, 2, h - 1, c); p(a + 1, 8 - h, 2, 1, "#c8a878"); } p(23, 1, 5, 2, "#3a2a6a"); p(24, -2, 3, 3, "#3a2a6a"); p(25, -4, 1, 2, "#3a2a6a"); p(24, 2, 1, 1, ORO); },
    (q, x, t) => { const y = PY + 10; for (let i = 0; i < 3; i++) { const f = (t * 0.6 + i / 3) % 1; q.R(x + 4 + i * 4, Math.round(y - 15 - f * 7), 2, 2, f > 0.7 ? "#c8ffd8" : "#4ad87a"); } if (Math.sin(t * 3) > 0) q.R(x + 22, y - 25, 1, 1, "#ffffff"); },
    (x) => [{ x: x + 8, y: PY - 6, r: 24, c: "#4aff8a", a: 0.3, fl: 0 }, { x: x + 23, y: PY - 14, r: 16, c: "#b48aff", a: 0.35, fl: 0 }]),
    botica: () => E(26, 8, 44, (q, x) => { const y = PY + 8, r = rel(q, x, y), c = "#7a5a44";
      r(1, 0, 26, 2, SOMBRA); q.caja(x, y - 44, 26, 44, c); q.caja(x - 1, y - 47, 28, 4, tono(c, 0.15)); for (const j of [-41, -30, -19]) { r(2, j, 22, 9, "#2a1c18"); r(2, j + 9, 22, 1, tono(c, 0.25)); }
      const F = ["#e04a8a", "#4ac8d8", "#ffd23f", "#7ad84a", "#b48aff", "#ff8a3f", "#f4f0e8"]; let k = 0; for (const j of [-41, -30, -19]) for (let i = 3; i < 22; i += 5) { const cc = F[(k++ * 3 + x) % F.length], h = 5 + (k % 3); r(i, j + 9 - h, 4, h, OUT); r(i + 1, j + 10 - h, 2, h - 1, cc); r(i + 1, j + 10 - h, 1, 1, tono(cc, 0.5)); r(i + 1, j + 8 - h, 2, 1, "#c8a878"); }
      q.caja(x + 2, y - 8, 22, 6, tono(c, 0.1)); r(11, -6, 4, 1, ORO); }),
    pesca: () => E(28, 9, 22, (q, x) => { const y = PY + 9, r = rel(q, x, y);
      r(1, 0, 14, 2, SOMBRA); q.caja(x + 1, y - 16, 12, 16, MAD); r(1, -13, 12, 1, "#5a5668"); r(1, -5, 12, 1, "#5a5668"); for (const [a, h] of [[3, 30], [7, 36], [10, 26]]) { r(a, -16 - h, 1, h, "#c8a060"); r(a + 1, -16 - h, 3, 1, "#c8a060"); r(a + 3, -15 - h, 1, 6, "rgba(255,255,255,.5)"); }
      q.caja(x + 16, y - 9, 12, 9, "#5a8ac8"); r(17, -10, 10, 1, OUT); r(18, -10, 8, 1, "#bfe8ff"); r(20, -12, 4, 2, "#8ab0c8"); r(24, -13, 2, 2, "#8ab0c8"); // cubo con un pez
      const p = rel(q, x, 14); q.caja(x + 14, 18, 14, 9, MAD); p(16, 6, 8, 4, OUT); p(17, 7, 6, 2, "#5fb0d8"); p(15, 6, 2, 4, "#5fb0d8"); p(22, 7, 1, 1, OUT); for (let i = 0; i < 12; i += 3) for (let j = 0; j < 3; j++) p(i + (j % 2), 16 + j * 3, 1, 1, "#e8e0c8"); }),
    mina: () => E(30, 11, 20, (q, x) => { const y = PY + 11, r = rel(q, x, y);
      r(0, -1, 30, 1, "#5a4a3a"); for (let i = 1; i < 30; i += 5) r(i, -2, 2, 3, tono(MAD, -0.2)); r(3, 0, 20, 2, SOMBRA); q.caja(x + 3, y - 14, 20, 11, "#6a6680"); r(5, -12, 16, 1, "#a8a4bc"); for (const a of [6, 17]) { r(a, -5, 5, 5, OUT); r(a + 1, -4, 3, 3, "#3a3644"); r(a + 2, -3, 1, 1, "#8a86a0"); }
      for (const [a, h, c] of [[5, 8, "#7af0ff"], [10, 11, "#b48aff"], [15, 7, "#5fd0ff"], [19, 5, "#7af0ff"]]) { r(a, -14 - h, 4, h, OUT); r(a + 1, -13 - h, 2, h, c); r(a + 1, -13 - h, 1, h - 2, tono(c, 0.5)); }
      const p = rel(q, x, 12); p(8, 4, 1, 16, MAD); p(2, 2, 13, 2, OUT); p(3, 2, 11, 1, HIE); p(2, 4, 2, 2, HIE); p(13, 4, 2, 2, HIE); q.caja(x + 20, 14, 8, 9, "#3a3644"); p(22, 5, 4, 4, "#ffe98a"); p(23, 6, 2, 2, "#ffffff"); },
    (q, x, t) => { const k = Math.floor(t * 2.5) % 5; q.R(x + [6, 11, 16, 20, 12][k], PY - 6 - [8, 12, 6, 4, 9][k], 1, 1, "#ffffff"); },
    (x) => [{ x: x + 13, y: PY - 6, r: 22, c: "#7af0ff", a: 0.28, fl: 0 }]),
    granja: () => E(30, 10, 20, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      for (const [a, c] of [[0, "#d8c090"], [9, "#c8b080"]]) { r(a + 1, 0, 10, 2, SOMBRA); q.caja(x + a, y - 15, 10, 15, c); r(a + 3, -17, 4, 3, OUT); r(a + 4, -17, 2, 2, c); r(a + 2, -12, 6, 1, tono(c, -0.25)); r(a + 3, -8, 4, 3, "#a85a3a"); }
      q.mueble(x + 20, y, 10, 8, 5, MAD); for (const a of [21, 24, 27]) { r(a, -16, 2, 4, "#ff8a2a"); r(a, -18, 2, 2, "#3f9f5f"); }
      const p = rel(q, x, 12); p(6, 2, 1, 22, MAD); p(3, 0, 7, 1, HIE); for (const a of [3, 6, 9]) p(a, 0, 1, 5, HIE); q.caja(x + 14, 18, 14, 4, "#e8c860"); q.caja(x + 17, 14, 8, 5, "#e8c860"); p(17, 5, 8, 1, "#c84a4a"); }),
    armero: () => E(28, 8, 30, (q, x) => { const y = PY + 8, r = rel(q, x, y);
      r(1, 0, 18, 2, SOMBRA); q.caja(x, y - 6, 18, 6, MAD); q.caja(x, y - 26, 18, 3, MAD); for (const a of [2, 8, 14]) { r(a, -40, 2, 36, OUT); r(a, -40, 1, 35, "#c8a060"); r(a - 1, -44, 4, 5, OUT); r(a, -43, 2, 3, HIE); r(a, -44, 1, 1, "#ffffff"); }
      r(20, 0, 8, 2, SOMBRA); r(23, -12, 2, 12, OUT); r(23, -12, 1, 11, MAD); q.caja(x + 20, y - 20, 8, 9, HIE); r(21, -15, 6, 1, OUT); r(23, -23, 2, 3, "#d2304a"); // casco en su percha
      const p = rel(q, x, 12); q.caja(x + 19, 14, 10, 12, "#d2304a"); p(21, 13, 6, 2, OUT); p(22, 13, 4, 1, "#d2304a"); p(23, 4, 2, 8, ORO); p(21, 7, 6, 2, ORO); }),
    nave: () => E(28, 9, 24, (q, x) => { const y = PY + 9, r = rel(q, x, y);
      q.mueble(x + 2, y, 18, 10, 6, "#5a5668"); r(9, -20, 2, 5, OUT); r(9, -20, 1, 4, HIE); r(3, -26, 16, 6, OUT); r(4, -25, 13, 4, "#e8e8f4"); r(17, -24, 3, 2, "#d2304a"); r(6, -27, 5, 2, OUT); r(7, -27, 3, 1, "#5fd0ff"); r(2, -23, 3, 3, "#ff9a3f"); r(5, -22, 10, 1, "#c3cbe0");
      r(22, 0, 7, 2, SOMBRA); q.caja(x + 21, y - 9, 8, 9, "#e8e8f4"); r(23, -7, 5, 3, "#3a4a8a"); r(23, -7, 2, 1, "#8ab0ff");
      const p = rel(q, x, 12); q.caja(x + 2, 13, 20, 13, "#14143a"); p(5, 4, 3, 3, "#ff9a3f"); p(13, 7, 2, 2, "#5fd0ff"); p(17, 3, 1, 1, "#ffffff"); p(9, 10, 1, 1, "#ffffff"); for (let i = 0; i < 5; i++) p(8 + i, 5 + (i >> 1), 1, 1, "#ffd23f"); }),
    mapa: () => E(28, 9, 20, (q, x) => { const y = PY + 9, r = rel(q, x, y);
      r(1, 0, 12, 2, SOMBRA); q.caja(x, y - 14, 12, 14, "#6a8a4a"); q.caja(x + 1, y - 18, 10, 5, "#7a9a5a"); r(2, -10, 8, 1, tono("#6a8a4a", -0.3)); r(4, -8, 4, 4, "#c8a060"); r(0, -20, 3, 4, "#c8b890"); // mochila con su saco
      r(16, 0, 10, 2, SOMBRA); r(20, -6, 2, 6, OUT); r(17, -2, 8, 2, MAD); q.caja(x + 16, y - 17, 10, 11, "#3f8fd0"); r(18, -15, 3, 3, "#5fbf5f"); r(22, -11, 3, 3, "#5fbf5f"); r(17, -16, 3, 1, "#bfe8ff"); // globo
      const p = rel(q, x, 12); q.caja(x + 1, 13, 26, 16, "#e8d8a8"); p(4, 4, 6, 4, "#8ac86a"); p(14, 6, 8, 5, "#8ac86a"); p(11, 3, 2, 2, "#5fb0d8"); for (const [a, b] of [[6, 6], [9, 8], [12, 9], [15, 8], [18, 9]]) p(a, b, 1, 1, "#d2304a"); p(19, 8, 2, 2, "#d2304a"); p(22, 13, 3, 1, OUT); }),
    lena: () => E(30, 10, 18, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      r(1, 0, 16, 2, SOMBRA); for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - (j > 1 ? 1 : 0); i++) { const a = i * 5 + (j % 2) * 2 + 1, b = -5 - j * 5; r(a, b, 5, 5, OUT); r(a + 1, b + 1, 3, 3, "#c8a060"); r(a + 2, b + 2, 1, 1, tono(MAD, -0.1)); }
      r(19, 0, 10, 2, SOMBRA); q.caja(x + 19, y - 8, 10, 8, MAD); r(20, -9, 8, 1, OUT); r(20, -9, 8, 1, "#d8b070"); r(24, -19, 2, 11, OUT); r(24, -19, 1, 10, "#c8a060"); r(22, -21, 7, 5, OUT); r(23, -20, 5, 3, HIE); r(23, -20, 5, 1, "#e8ecf8");
      const p = rel(q, x, 12); p(2, 4, 16, 5, OUT); p(3, 5, 14, 3, HIE); for (let i = 3; i < 17; i += 2) p(i, 8, 1, 1, HIE); p(18, 4, 4, 5, OUT); p(19, 5, 2, 3, MAD); }),
    musica: (m) => E(28, 9, 26, (q, x) => { const y = PY + 9, r = rel(q, x, y);
      r(2, 0, 10, 2, SOMBRA); r(6, -30, 2, 14, OUT); r(6, -30, 1, 14, tono(MAD, -0.2)); r(5, -33, 4, 4, OUT); r(6, -32, 2, 2, MAD); q.caja(x + 2, y - 17, 10, 14, "#c8843a"); q.caja(x + 3, y - 21, 8, 6, "#c8843a"); r(6, -12, 2, 2, "#2a1a10"); r(7, -30, 1, 22, "#e8e0c8"); r(4, -3, 6, 3, OUT); // guitarra en su pie
      q.caja(x + 15, y - 12, 13, 12, "#d2304a"); q.caja(x + 14, y - 14, 15, 3, "#f4f0e0"); q.caja(x + 14, y - 1, 15, 2, ORO); r(17, -10, 1, 8, ORO); r(21, -10, 1, 8, ORO); r(25, -10, 1, 8, ORO); // tambor
      const p = rel(q, x, 12); q.caja(x + 12, 13, 15, 12, "#f4f0e0"); for (let j = 3; j < 10; j += 3) p(14, j, 11, 1, "#8a86a0"); p(15, 4, 2, 2, OUT); p(19, 7, 2, 2, OUT); p(22, 3, 2, 2, OUT); },
    (q, x, t) => { for (let i = 0; i < 2; i++) { const f = (t * 0.4 + i / 2) % 1, nx = Math.round(x + 14 + Math.sin(f * 6 + i) * 3), ny = Math.round(PY - 12 - f * 14); q.ctx.globalAlpha = 1 - f; q.R(nx, ny, 2, 2, OUT); q.R(nx + 1, ny - 4, 1, 4, OUT); q.R(nx + 2, ny - 4, 2, 1, OUT); } q.ctx.globalAlpha = 1; }),
    dj: (m) => E(30, 10, 22, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      q.mueble(x + 4, y, 22, 13, 7, "#2a2848", "#3a3860"); for (const a of [7, 17]) { r(a, -19, 6, 5, OUT); r(a + 1, -18, 4, 3, "#14121f"); r(a + 2, -17, 2, 1, "#d2304a"); } r(14, -18, 2, 3, ORO); r(6, -9, 18, 1, m.c.neon);
      for (const a of [0, 26]) { q.caja(x + a, y - 24, 5, 24, "#1c1a2c"); r(a + 1, -21, 3, 3, "#5a5668"); r(a + 1, -15, 3, 5, "#5a5668"); r(a + 2, -13, 1, 1, "#14121f"); } },
    (q, x, t) => { const y = PY + 10; for (let i = 0; i < 8; i++) { const h = 1 + Math.round((Math.sin(t * 7 + i * 1.9) + 1) * 2.5); q.R(x + 7 + i * 2, y - 3 - h, 1, h, i % 2 ? "#ff3fa8" : "#3fe8ff"); } const p = rel(q, x, 14); for (let i = 0; i < 5; i++) { const on = Math.floor(t * 3 + i) % 5 === 0; p(4 + i * 5, 6, 3, 3, on ? NEON[i] : tono(NEON[i], -0.6)); } },
    (x) => [{ x: x + 15, y: PY - 10, r: 30, c: "#b45aff", a: 0.3, fl: 1 }]),
    deporte: () => E(28, 9, 22, (q, x) => { const y = PY + 9, r = rel(q, x, y);
      r(0, -1, 18, 1, SOMBRA); for (const a of [0, 16]) { r(a, -20, 2, 20, OUT); r(a, -20, 1, 19, "#f4f0e8"); } r(0, -21, 18, 2, OUT); r(1, -21, 16, 1, "#f4f0e8"); for (let i = 3; i < 16; i += 3) r(i, -19, 1, 18, "rgba(255,255,255,.4)"); for (let j = -16; j < -1; j += 3) r(2, j, 14, 1, "rgba(255,255,255,.4)");
      r(6, -8, 8, 8, OUT); r(7, -7, 6, 6, "#f4f0e8"); r(9, -5, 2, 2, OUT); r(7, -7, 1, 2, OUT); r(12, -3, 1, 2, OUT); // balón
      q.mueble(x + 20, y, 8, 12, 4, MAD); r(22, -24, 4, 5, ORO); r(21, -24, 1, 3, ORO); r(26, -24, 1, 3, ORO); r(23, -19, 2, 2, ORO); r(22, -17, 4, 1, "#f0a81e"); r(23, -23, 1, 2, "#fff6c0");
      const p = rel(q, x, 12); p(2, 3, 22, 1, OUT); for (let i = 0; i < 5; i++) { p(3 + i * 4, 4, 3, 5 - (i % 2), i % 2 ? "#f4f0e8" : "#d2304a"); } }),
    animales: () => E(28, 10, 18, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      r(1, 0, 16, 2, SOMBRA); q.caja(x, y - 10, 16, 10, "#e8c860"); r(1, -12, 14, 3, OUT); r(2, -12, 12, 2, "#f4dc88"); for (let i = 2; i < 14; i += 3) r(i, -8 + (i % 2), 2, 1, "#c8a040"); r(4, -14, 2, 2, "#f4dc88"); r(10, -13, 3, 1, "#f4dc88");
      q.mueble(x + 18, y, 10, 5, 5, MAD); r(19, -9, 8, 3, "#8a6a4a"); r(20, -9, 2, 1, "#c8a060"); r(24, -8, 2, 1, "#c8a060");
      const p = rel(q, x, 12); p(4, 4, 8, 9, OUT); p(5, 5, 6, 7, "#14121f"); p(5, 5, 6, 1, HIE); p(5, 5, 1, 7, HIE); p(10, 5, 1, 7, HIE); p(18, 3, 8, 8, OUT); p(19, 4, 6, 6, "#ffd23f"); p(20, 5, 4, 4, m_agujero); p(16, 12, 12, 1, OUT); }),
    planos: () => E(30, 10, 22, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      r(2, 0, 20, 2, SOMBRA); pata(q, x + 2, y - 14, 14, MAD); pata(q, x + 18, y - 14, 14, MAD); r(3, -6, 16, 1, tono(MAD, -0.2)); q.caja(x, y - 24, 22, 11, "#c8a060"); q.caja(x + 2, y - 23, 18, 8, "#3a6ac8"); r(4, -21, 6, 1, "#dfe8ff"); r(4, -19, 10, 1, "#dfe8ff"); r(12, -22, 5, 5, "rgba(223,232,255,.35)"); r(13, -21, 3, 3, "#3a6ac8");
      q.caja(x + 23, y - 7, 7, 7, "#b08040"); r(25, -5, 3, 3, OUT); r(22, -5, 1, 3, "#b08040"); r(30, -5, 1, 3, "#b08040"); r(25, -9, 3, 2, "#b08040"); // engranaje
      const p = rel(q, x, 12); q.caja(x + 2, 13, 16, 11, "#3a6ac8"); p(5, 4, 9, 1, "#dfe8ff"); p(5, 4, 1, 5, "#dfe8ff"); p(13, 4, 1, 5, "#dfe8ff"); p(5, 8, 9, 1, "#dfe8ff"); p(8, 2, 3, 2, "#dfe8ff"); p(22, 2, 1, 12, "#c8a060"); p(20, 2, 8, 1, "#c8a060"); }),
    obra: () => E(30, 10, 16, (q, x) => { const y = PY + 10, r = rel(q, x, y), L = "#c8683a";
      r(1, 0, 16, 2, SOMBRA); for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - (j === 2 ? 1 : 0); i++) { const a = i * 5 + (j % 2 ? 2 : 0), b = -4 - j * 4; r(a, b, 6, 4, OUT); r(a + 1, b + 1, 4, 2, L); r(a + 1, b + 1, 4, 1, tono(L, 0.25)); }
      q.mueble(x + 18, y, 12, 6, 5, "#d2304a"); r(22, -14, 4, 2, OUT); r(23, -15, 2, 1, OUT); r(23, -8, 2, 2, ORO);
      const p = rel(q, x, 12); q.caja(x + 1, 13, 14, 11, "#f4f0e0"); p(3, 4, 8, 5, "#8a86a0"); p(4, 5, 6, 3, "#f4f0e0"); p(6, 3, 2, 1, "#8a86a0"); p(18, 9, 10, 2, OUT); p(18, 9, 10, 1, MAD); q.caja(x + 19, 14, 8, 6, "#ffd23f"); p(20, 7, 8, 1, "#f0a81e"); }),
    comercio: () => E(30, 10, 22, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      q.mueble(x, y, 30, 13, 8, MAD); r(2, -10, 26, 1, tono(MAD, -0.3)); r(2, -6, 26, 1, tono(MAD, -0.3));
      r(8, -30, 1, 9, OUT); r(3, -30, 11, 1, OUT); r(3, -29, 1, 3, OUT); r(13, -29, 1, 3, OUT); r(1, -26, 5, 2, ORO); r(11, -26, 5, 2, ORO); r(6, -22, 5, 2, "#b08040"); // balanza
      for (const [a, h] of [[19, 5], [22, 7], [25, 4]]) { r(a, -21 - h, 3, h, OUT); for (let k = 0; k < h; k += 2) r(a, -21 - h + k, 3, 1, k % 4 ? "#f0a81e" : ORO); }
      const p = rel(q, x, 12); q.caja(x + 5, 13, 20, 11, "#2a3a2a"); p(8, 4, 8, 1, "#e8e8d8"); p(8, 6, 12, 1, "#e8e8d8"); p(8, 8, 6, 1, "#e8e8d8"); p(18, 4, 4, 1, ORO); }),
    pirata: () => E(30, 10, 18, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      q.mueble(x, y, 18, 9, 6, "#7a4a2c"); r(0, -5, 18, 1, ORO); r(8, -7, 2, 3, ORO); r(1, -17, 16, 3, OUT); r(2, -17, 14, 2, ORO); r(4, -18, 3, 1, "#fff6c0"); r(10, -18, 4, 1, "#e04a8a"); r(1, -22, 16, 5, OUT); r(2, -21, 14, 3, "#7a4a2c"); // cofre abierto
      r(20, 0, 9, 2, SOMBRA); q.caja(x + 20, y - 13, 9, 13, MAD); r(20, -10, 9, 1, "#5a5668"); r(20, -4, 9, 1, "#5a5668");
      const p = rel(q, x, 12); q.caja(x + 4, 13, 20, 13, "#14121f"); p(11, 4, 6, 5, "#f4f0e8"); p(12, 6, 1, 1, OUT); p(15, 6, 1, 1, OUT); p(13, 9, 2, 1, "#f4f0e8"); p(9, 10, 10, 1, "#f4f0e8"); }),
    ladron: () => E(28, 9, 16, (q, x) => { const y = PY + 9, r = rel(q, x, y);
      r(1, 0, 14, 2, SOMBRA); q.caja(x, y - 13, 14, 13, "#b89868"); r(4, -16, 6, 4, OUT); r(5, -16, 4, 3, "#b89868"); r(4, -13, 6, 1, "#5a3a1c"); r(3, -9, 8, 5, tono("#b89868", -0.2)); r(6, -8, 2, 3, ORO); r(12, -15, 3, 2, ORO); r(13, -17, 2, 2, "#c3cbe0");
      r(17, 0, 10, 2, SOMBRA); for (let i = 0; i < 3; i++) { r(17 + i, -3 - i * 3, 10 - i * 2, 3, OUT); r(18 + i, -2 - i * 3, 8 - i * 2, 1, "#c8a060"); }
      const p = rel(q, x, 12); q.caja(x + 2, 13, 12, 15, "#e8d8a8"); p(5, 3, 6, 5, "#8a7a68"); p(6, 4, 4, 2, OUT); p(4, 10, 8, 1, OUT); p(5, 12, 6, 1, OUT); p(18, 4, 8, 3, OUT); p(19, 5, 2, 1, "#f4f0e8"); p(23, 5, 2, 1, "#f4f0e8"); }),
    nigromante: () => E(30, 10, 20, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      q.mueble(x + 2, y, 26, 11, 7, "#3a2a4a", "#4a3a5a"); r(4, -8, 22, 1, "#6a4a8a"); r(13, -6, 4, 4, "#6a4a8a"); r(14, -5, 2, 2, "#4aff8a");
      r(10, -23, 10, 4, OUT); r(11, -22, 8, 2, "#5a2a6a"); r(11, -28, 8, 6, OUT); r(12, -27, 6, 4, "#f4f0e8"); r(13, -26, 1, 2, OUT); r(16, -26, 1, 2, OUT); r(14, -23, 2, 1, OUT); // calavera sobre el libro
      for (const a of [4, 23]) { r(a, -24, 3, 6, OUT); r(a, -23, 2, 5, "#2a2030"); }
      const p = rel(q, x, 12); for (const [a, b] of [[10, 2], [18, 2], [8, 9], [20, 9], [14, 13]]) p(a, b, 2, 2, "#8a4aff"); p(12, 3, 6, 1, "#5a3a9a"); p(9, 5, 1, 4, "#5a3a9a"); p(20, 5, 1, 4, "#5a3a9a"); p(11, 11, 3, 1, "#5a3a9a"); p(16, 11, 3, 1, "#5a3a9a"); },
    (q, x, t) => { const y = PY + 10; q.llama(x + 5, y - 24, t, 1, ["#6a2aff", "#b48aff", "#e8d8ff"]); q.llama(x + 24, y - 24, t + 0.5, 1, ["#6a2aff", "#b48aff", "#e8d8ff"]); const p = rel(q, x, 12); if (Math.sin(t * 2) > 0) { p(14, 7, 2, 2, "#4aff8a"); } },
    (x) => [{ x: x + 15, y: PY - 16, r: 36, c: "#8a4aff", a: 0.4, fl: 1 }]),
    tocador: (m) => E(28, 9, 20, (q, x) => { const y = PY + 9, r = rel(q, x, y), c = m.era >= 4 ? "#e8d8f0" : "#d8b890";
      q.mueble(x + 1, y, 22, 12, 6, c); r(3, -9, 8, 5, tono(c, -0.12)); r(13, -9, 8, 5, tono(c, -0.12)); r(6, -7, 2, 1, ORO); r(16, -7, 2, 1, ORO);
      for (const [a, cc, h] of [[3, "#e04a8a", 5], [7, "#4ac8d8", 4], [18, "#b48aff", 6]]) { r(a, -18 - h, 3, h, OUT); r(a, -18 - h, 2, h - 1, cc); r(a, -19 - h, 2, 1, ORO); }
      q.caja(x + 23, y - 8, 6, 8, "#d2304a"); r(24, -9, 4, 1, "#e85a6a"); // taburete
      const p = rel(q, x, 12); q.caja(x + 5, 12, 14, 18, ORO); p(7, 2, 10, 14, "#bfe0f0"); p(8, 3, 2, 6, "#ffffff"); p(11, 5, 1, 3, "#ffffff"); p(22, 5, 5, 4, "#e04a8a"); p(23, 4, 1, 1, "#e04a8a"); p(25, 4, 1, 1, "#e04a8a"); p(24, 9, 1, 1, "#e04a8a"); }),
    capas: () => E(28, 9, 34, (q, x) => { const y = PY + 9, r = rel(q, x, y);
      r(3, 0, 12, 2, SOMBRA); r(8, -40, 2, 40, OUT); r(8, -40, 1, 39, MAD); r(4, -2, 10, 2, OUT); r(5, -2, 8, 1, MAD); r(3, -38, 12, 2, OUT); r(4, -38, 10, 1, MAD);
      for (const [a, c] of [[2, "#d2304a"], [10, "#3a6ac8"]]) { r(a, -36, 6, 22, OUT); r(a + 1, -35, 4, 20, c); r(a + 1, -35, 1, 20, tono(c, 0.3)); r(a + 4, -35, 1, 20, tono(c, -0.3)); r(a + 1, -16 + (a % 3), 4, 1, OUT); }
      r(18, -1, 11, 1, SOMBRA); r(20, -5, 6, 2, OUT); r(20, -5, 6, 1, HIE); for (const a of [17, 26]) { r(a, -8, 3, 8, OUT); r(a, -7, 2, 6, "#3a3644"); } // pesa
      const p = rel(q, x, 12); p(19, 3, 9, 9, OUT); p(20, 4, 7, 7, "#d2304a"); p(24, 4, 2, 3, ORO); p(22, 6, 3, 2, ORO); p(22, 8, 2, 3, ORO); }),
    atril: () => E(28, 9, 26, (q, x) => { const y = PY + 9, r = rel(q, x, y);
      q.mueble(x + 2, y, 14, 18, 4, "#7a4a2c"); r(4, -15, 10, 10, tono("#7a4a2c", -0.15)); r(7, -13, 4, 5, ORO); r(8, -12, 2, 3, "#7a4a2c"); r(9, -27, 1, 6, OUT); r(8, -29, 3, 3, OUT); r(9, -28, 1, 1, HIE);
      r(21, 0, 6, 2, SOMBRA); r(23, -38, 2, 38, OUT); r(23, -38, 1, 37, ORO); r(20, -2, 8, 2, OUT); r(15, -37, 8, 13, OUT); r(16, -36, 7, 11, "#d2304a"); r(16, -36, 7, 3, "#8a2be2"); r(18, -31, 3, 3, ORO); r(22, -40, 4, 3, ORO); }),
    tronito: () => E(26, 10, 30, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      r(2, 0, 16, 2, SOMBRA); q.caja(x + 2, y - 30, 16, 22, ORO); r(4, -28, 12, 18, "#d2304a"); r(4, -28, 12, 1, "#e85a6a"); r(9, -33, 2, 4, ORO); r(4, -32, 2, 3, ORO); r(14, -32, 2, 3, ORO); q.mueble(x, y, 20, 7, 6, "#d2304a"); r(0, -13, 3, 6, ORO); r(17, -13, 3, 6, ORO);
      q.caja(x + 21, y - 6, 6, 6, "#8a2be2"); r(21, -11, 6, 5, OUT); r(22, -10, 4, 3, ORO); r(22, -12, 1, 2, ORO); r(25, -12, 1, 2, ORO); r(23, -9, 2, 1, "#e0304a"); }),
    libros: () => E(26, 8, 44, (q, x) => { const y = PY + 8, r = rel(q, x, y), c = "#7a4a2c";
      r(1, 0, 26, 2, SOMBRA); q.caja(x, y - 44, 26, 44, c); q.caja(x - 1, y - 47, 28, 4, tono(c, 0.15)); const F = ["#d2304a", "#3a6ac8", "#3f9f5f", "#ffd23f", "#8a4aff", "#e8e0d0", "#ff8a3f"]; let k = x;
      for (const j of [-41, -30, -19, -8]) { r(2, j, 22, j === -8 ? 6 : 9, "#2a1c18"); for (let i = 2; i < 23; ) { const w = 2 + (k++ % 2), h = j === -8 ? 5 : 6 + (k % 3), cc = F[(k * 5) % F.length]; if (i + w > 24) break; r(i, j + (j === -8 ? 6 : 9) - h, w, h, cc); r(i, j + (j === -8 ? 6 : 9) - h, 1, h, tono(cc, 0.3)); r(i, j + (j === -8 ? 8 : 11) - h, w, 1, tono(cc, -0.3)); i += w + (k % 4 === 0 ? 1 : 0); } r(2, j + (j === -8 ? 6 : 9), 22, 1, tono(c, 0.25)); } }),
    caballete: (m) => E(26, 10, 28, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      r(3, 0, 18, 2, SOMBRA); r(4, -30, 2, 30, OUT); r(4, -30, 1, 29, MAD); r(18, -30, 2, 30, OUT); r(18, -30, 1, 29, MAD); r(11, -26, 2, 20, OUT); q.caja(x + 2, y - 28, 20, 18, "#f4f0e0"); r(4, -26, 16, 8, "#9fd8ff"); r(4, -18, 16, 6, "#5fbf5f"); r(15, -25, 3, 3, ORO); r(7, -20, 3, 4, m.c.acento); r(3, -9, 18, 2, OUT); r(4, -9, 16, 1, MAD);
      q.caja(x + 21, y - 6, 5, 6, MAD); r(22, -9, 1, 4, "#d2304a"); r(24, -10, 1, 5, "#3a6ac8"); }),
    costura: (m) => E(28, 10, 22, (q, x) => { const y = PY + 10, r = rel(q, x, y);
      q.mueble(x, y, 20, 11, 6, MAD); r(2, -24, 10, 7, OUT); r(3, -23, 8, 5, "#2a2a34"); r(11, -22, 4, 3, OUT); r(11, -22, 3, 2, "#2a2a34"); r(13, -19, 1, 2, HIE); r(15, -24, 4, 4, OUT); r(16, -23, 2, 2, m.c.acento); r(3, -17, 14, 1, m.c.acento); r(5, -9, 10, 1, tono(MAD, -0.3));
      for (const [a, c] of [[21, "#d2304a"], [24, "#3a6ac8"]]) { r(a, -8, 4, 8, OUT); r(a, -7, 3, 6, c); r(a, -7, 1, 6, tono(c, 0.3)); }
      const p = rel(q, x, 12); p(2, 3, 24, 1, OUT); for (let i = 0; i < 4; i++) { const c = [m.c.acento, "#f4f0e0", m.c.colcha, "#ffd23f"][i]; p(3 + i * 6, 4, 5, 7 + (i % 2) * 2, OUT); p(4 + i * 6, 4, 3, 6 + (i % 2) * 2, c); } }),
    te: () => E(26, 9, 16, (q, x) => { const y = PY + 9, r = rel(q, x, y);
      q.mueble(x, y, 26, 9, 7, MAD); pata(q, x + 1, y - 3, 3, tono(MAD, -0.2)); pata(q, x + 23, y - 3, 3, tono(MAD, -0.2));
      r(4, -22, 9, 7, OUT); r(5, -21, 7, 5, "#5a8ac8"); r(5, -21, 7, 1, "#8ab0e8"); r(13, -20, 2, 1, OUT); r(2, -20, 2, 3, OUT); r(7, -24, 3, 2, OUT); r(8, -24, 1, 1, ORO);
      for (const a of [16, 21]) { r(a, -19, 4, 4, OUT); r(a, -18, 3, 2, "#f4f0e0"); }
      const p = rel(q, x, 12); p(3, 6, 20, 2, OUT); p(3, 6, 20, 1, MAD); for (const [a, c] of [[5, "#3f9f5f"], [12, "#e04a8a"], [18, "#3f9f5f"]]) { p(a, 2, 4, 4, OUT); p(a + 1, 3, 2, 3, "#c8683a"); p(a, 0, 2, 2, c); p(a + 2, -1, 2, 3, c); } },
    (q, x, t) => q.humo(x + 14, PY - 12, t, 2)),
  };
  const m_agujero = "#2a1c10";
  const DE_OFICIO = { herrero: "fragua", fundidor: "fragua", panadero: "horno", molinero: "horno", cocinero: "cocina", tabernero: "cocina", cientifico: "telescopio", mago: "magia", curandero: "botica", boticaria: "botica", pescador: "pesca", minero: "mina", cantero: "mina", cristalero: "mina", granjero: "granja", jardinero: "granja", guardia: "armero", imperial: "armero", mercenario: "armero", cazador: "armero", piloto: "nave", explorador: "mapa", lenador: "lena", carpintero: "lena", musico: "musica", dj: "dj", futbolista: "deporte", domador: "animales", ingeniero: "planos", tecnico: "planos", albanil: "obra", obrero: "obra", ladrillero: "obra", comerciante: "comercio", pirata: "pirata", ladron: "ladron", nigromante: "nigromante", esteticista: "tocador", pretendiente: "tocador", superheroe: "capas", presidente: "atril", heredero: "tronito", campanero: "musica" };
  const AFICION = ["libros", "caballete", "costura", "te"]; // quien no tiene oficio tiene una afición


  // ── ⌨️ lo que trae su papel del teclado (la nevera de «Responsable de la nevera»…). Ancho ≤ 26 ──
  const PAPEL = {
    nevera: () => E(18, 9, 46, (q, x) => { const y = PY + 9, r = rel(q, x, y), c = "#e8ecf4";
      r(1, 0, 18, 2, SOMBRA); q.caja(x, y - 46, 18, 46, c); r(1, -30, 16, 1, OUT); r(14, -42, 2, 9, "#8b93a8"); r(14, -26, 2, 12, "#8b93a8"); r(2, -44, 2, 40, "#ffffff"); pata(q, x + 2, y - 2, 2, "#5a5668"); pata(q, x + 14, y - 2, 2, "#5a5668");
      r(4, -40, 3, 3, "#d2304a"); r(8, -38, 3, 2, ORO); r(5, -24, 6, 7, "#fff6c0"); r(6, -22, 4, 1, "#8a86a0"); r(6, -20, 3, 1, "#8a86a0"); r(7, -25, 2, 2, "#3f9f5f"); r(9, -12, 3, 3, "#5fb0ff"); // imanes y la lista de la compra
      q.caja(x + 3, y - 51, 8, 6, "#c88a4a"); r(12, -49, 4, 4, OUT); r(13, -48, 2, 2, "#ffe14a"); }, // encima: una caja y medio limón
    (q, x, t) => { const y = PY + 9; if (Math.floor(t * 1.2) % 5 === 0) q.R(x + 16, y - 45, 1, 1, "#7af0ff"); const f = (t * 0.3) % 1; q.ctx.globalAlpha = (1 - f) * 0.5; q.R(x + 2 + Math.round(f * 3), y - 1, 12, 1, "#dff6ff"); q.ctx.globalAlpha = 1; }),
    fotos: () => E(22, 8, 14, (q, x) => { const y = PY + 8, r = rel(q, x, y); q.mueble(x, y, 22, 10, 6, MAD); r(2, -7, 8, 4, tono(MAD, -0.15)); r(12, -7, 8, 4, tono(MAD, -0.15)); r(5, -6, 2, 1, ORO); r(15, -6, 2, 1, ORO); q.caja(x + 3, y - 23, 7, 8, ORO); r(5, -21, 3, 4, "#8ab0ff"); q.caja(x + 12, y - 20, 6, 5, "#f4f0e0"); r(14, -22, 2, 3, "#e04a8a");
      const p = rel(q, x, 12); for (const [a, b, w, h, c] of [[1, 2, 9, 11, "#c8a060"], [12, 0, 9, 9, ORO], [11, 11, 10, 9, "#8a5a34"]]) { q.caja(x + a, 12 + b, w, h, c); p(a + 2, b + 2, w - 4, h - 4, "#bfd8f0"); p(a + 3, b + h - 5, w - 6, 3, "#5a4a8a"); p(a + (w >> 1) - 1, b + 3, 2, 2, "#e0b48c"); } p(3, 15, 3, 2, "#e04a6a"); p(2, 16, 5, 1, "#e04a6a"); p(4, 18, 1, 1, "#e04a6a"); }),
    osito: () => E(22, 9, 22, (q, x) => { const y = PY + 9, r = rel(q, x, y), o = "#c8904a"; q.mueble(x, y, 22, 9, 7, "#5a8ac8"); r(2, -6, 18, 1, ORO); r(9, -4, 4, 2, ORO);
      r(6, -27, 10, 12, OUT); r(7, -26, 8, 10, o); r(5, -30, 12, 9, OUT); r(6, -29, 10, 7, o); r(5, -32, 4, 4, OUT); r(6, -31, 2, 2, o); r(13, -32, 4, 4, OUT); r(14, -31, 2, 2, o); r(8, -27, 1, 1, OUT); r(13, -27, 1, 1, OUT); r(9, -25, 4, 3, "#f0d0a0"); r(10, -25, 2, 1, OUT); r(8, -21, 6, 4, "#f0d0a0"); r(3, -22, 4, 4, OUT); r(4, -21, 2, 2, o); r(15, -22, 4, 4, OUT); r(16, -21, 2, 2, o); r(9, -22, 4, 1, "#d2304a"); }),
    trofeo: () => E(22, 9, 20, (q, x) => { const y = PY + 9, r = rel(q, x, y); r(1, 0, 20, 2, SOMBRA); q.caja(x, y - 6, 7, 6, "#c8ccdc"); q.caja(x + 7, y - 11, 8, 11, "#f4f0e0"); q.caja(x + 15, y - 4, 7, 4, "#c88a4a"); r(10, -8, 2, 5, "#d2304a"); r(9, -7, 1, 1, "#d2304a");
      r(8, -23, 6, 7, OUT); r(9, -22, 4, 5, ORO); r(6, -22, 2, 4, ORO); r(14, -22, 2, 4, ORO); r(10, -16, 2, 3, ORO); r(8, -13, 6, 2, "#f0a81e"); r(9, -21, 1, 3, "#fff6c0");
      r(1, -11, 5, 5, OUT); r(2, -10, 3, 3, "#f4f0e8"); r(3, -9, 1, 1, OUT); const p = rel(q, x, 14); for (let i = 0; i < 3; i++) { p(2 + i * 7, 4, 5, 6, OUT); p(3 + i * 7, 4, 3, 5, [ORO, "#c3cbe0", "#c88a4a"][i]); p(4 + i * 7, 0, 1, 4, "#3a6ac8"); } }),
    gramofono: () => E(22, 9, 22, (q, x) => { const y = PY + 9, r = rel(q, x, y); q.mueble(x + 1, y, 20, 12, 7, MAD); r(3, -9, 16, 6, tono(MAD, -0.2)); for (let i = 4; i < 18; i += 2) r(i, -8, 1, 4, "#c8a060"); r(4, -21, 9, 2, OUT); r(5, -21, 7, 1, "#14121f"); r(8, -21, 1, 1, "#d2304a");
      r(13, -24, 2, 4, OUT); r(13, -24, 1, 3, ORO); for (let i = 0; i < 6; i++) { r(11 + i, -26 - i * 2, 4 + i, 3, OUT); r(12 + i, -25 - i * 2, 2 + i, 1, i > 3 ? "#fff0a0" : ORO); } },
    (q, x, t) => { for (let i = 0; i < 2; i++) { const f = (t * 0.4 + i / 2) % 1, nx = Math.round(x + 16 + Math.sin(f * 6 + i) * 3), ny = Math.round(PY - 30 - f * 12); q.ctx.globalAlpha = 1 - f; q.R(nx, ny, 2, 2, OUT); q.R(nx + 1, ny - 4, 1, 4, OUT); q.R(nx + 2, ny - 4, 2, 1, OUT); } q.ctx.globalAlpha = 1; }),
    maletas: () => E(22, 9, 24, (q, x) => { const y = PY + 9, r = rel(q, x, y); r(1, 0, 21, 2, SOMBRA); for (const [a, b, w, h, c] of [[0, 0, 20, 9, "#8a5a34"], [2, -9, 16, 8, "#3a6ac8"], [4, -17, 12, 7, "#d2304a"]]) { q.caja(x + a, y - h + b, w, h, c); r(a + 3, b - h, 1, h, tono(c, -0.35)); r(a + w - 4, b - h, 1, h, tono(c, -0.35)); r(a + (w >> 1) - 2, b - h - 1, 4, 2, OUT); r(a + 6, b - h + 3, 3, 2, "#fff6c0"); }
      r(18, -8, 2, 8, OUT); q.caja(x + 15, y - 17, 8, 9, "#3f8fd0"); r(17, -15, 2, 3, "#5fbf5f"); r(20, -12, 2, 2, "#5fbf5f"); const p = rel(q, x, 14); q.caja(x + 2, 14, 18, 12, "#e8d8a8"); p(5, 3, 4, 3, "#8ac86a"); p(11, 5, 6, 4, "#8ac86a"); p(7, 7, 1, 1, "#d2304a"); p(9, 6, 1, 1, "#d2304a"); p(11, 6, 2, 1, "#d2304a"); }),
    cafetera: () => E(22, 9, 24, (q, x) => { const y = PY + 9, r = rel(q, x, y); q.mueble(x, y, 22, 13, 7, "#5a4038"); r(2, -10, 18, 7, tono("#5a4038", -0.2)); r(10, -8, 2, 1, ORO);
      q.caja(x + 2, y - 33, 11, 14, "#d2304a"); r(4, -31, 7, 3, "#2a1c18"); r(5, -26, 5, 5, "#14121f"); r(6, -24, 3, 3, "#f4f0e0"); r(13, -30, 2, 3, HIE); for (const a of [15, 19]) { r(a, -24, 4, 4, OUT); r(a, -23, 3, 2, "#f4f0e0"); r(a, -23, 3, 1, "#5a3a1c"); } },
    (q, x, t) => { q.humo(x + 7, PY - 13, t, 2); q.humo(x + 17, PY - 14, t + 0.5, 2); }),
    plato: (m, id) => E(22, 10, 22, (q, x) => { const y = PY + 10, r = rel(q, x, y); r(4, 0, 14, 2, SOMBRA); r(10, -10, 2, 10, OUT); r(10, -10, 1, 9, MAD); r(6, -2, 10, 2, OUT); r(7, -2, 8, 1, MAD); q.caja(x, y - 15, 22, 5, "#f4f0e0"); r(2, -16, 18, 1, OUT); r(3, -17, 16, 2, "#ffffff");
      const c = (a, b, w, h, col) => r(a, b, w, h, col);
      if (id === "pizza") { c(4, -20, 14, 4, OUT); c(5, -20, 12, 3, "#f0b848"); c(5, -20, 12, 1, "#c8783a"); for (const a of [6, 10, 14]) c(a, -19, 2, 1, "#d2304a"); c(8, -18, 1, 1, "#3f9f5f"); }
      else if (id === "hamburguesa" || id === "taco" || id === "pan") { c(5, -27, 12, 11, OUT); c(6, -26, 10, 3, "#e0a050"); c(7, -26, 3, 1, "#fff0c0"); c(5, -23, 12, 1, "#3fbf5f"); c(6, -22, 10, 2, "#6a3a1c"); c(5, -20, 12, 1, ORO); c(6, -19, 10, 2, "#e0a050"); }
      else if (id === "pastel" || id === "chocolate") { c(5, -25, 12, 9, OUT); c(6, -24, 10, 7, id === "chocolate" ? "#6a3a1c" : "#ffd8e8"); c(6, -24, 10, 2, "#ffffff"); c(6, -20, 10, 1, "#e04a8a"); c(10, -29, 2, 5, OUT); c(10, -28, 1, 4, "#5fb0ff"); }
      else if (id === "helado") { c(8, -22, 6, 6, OUT); c(9, -21, 4, 5, "#e0b070"); c(6, -29, 10, 8, OUT); c(7, -28, 8, 6, "#ffb8d8"); c(8, -28, 3, 2, "#ffffff"); c(10, -31, 3, 3, "#d2304a"); }
      else if (id === "fruta" || id === "huevo") { c(4, -21, 14, 5, OUT); c(5, -20, 12, 3, "#8a5a34"); for (const [a, col] of [[5, "#d2304a"], [9, id === "huevo" ? "#fff6e0" : "#ffb23f"], [13, id === "huevo" ? "#fff6e0" : "#7ad84a"]]) { c(a, -25, 5, 5, OUT); c(a + 1, -24, 3, 3, col); c(a + 1, -24, 1, 1, "#ffffff"); } }
      else { c(5, -24, 12, 8, OUT); c(6, -23, 10, 6, "#5a5668"); c(6, -23, 10, 1, "#a8a4bc"); c(3, -22, 2, 2, OUT); c(17, -22, 2, 2, OUT); c(7, -25, 8, 2, "#e8a050"); } },
    (q, x, t) => { if (id === "pastel" || id === "chocolate") q.llama(x + 11, PY - 19, t, 1); else if (!/pizza|helado|fruta|huevo|hamburguesa|taco|pan/.test(id)) q.humo(x + 11, PY - 16, t, 3); }),
    agua: () => E(16, 9, 36, (q, x) => { const y = PY + 9, r = rel(q, x, y); r(2, 0, 13, 2, SOMBRA); q.caja(x + 2, y - 20, 12, 20, "#e8ecf4"); r(4, -16, 3, 2, "#3a6ac8"); r(9, -16, 3, 2, "#d2304a"); r(5, -10, 6, 6, "#c8ccdc"); q.caja(x + 3, y - 36, 10, 16, "#8ad0ff"); r(5, -34, 2, 10, "#dff6ff"); r(5, -38, 6, 3, OUT); r(6, -38, 4, 2, "#5fb0ff"); },
    (q, x, t) => { for (let i = 0; i < 2; i++) { const f = (t * 0.5 + i / 2) % 1; q.R(x + 8 + i * 2, Math.round(PY - 13 - f * 12), 1, 1, "#ffffff"); } }),
    escritorio: () => E(24, 10, 20, (q, x) => { const y = PY + 10, r = rel(q, x, y); q.mueble(x, y, 24, 13, 8, MAD); r(2, -10, 9, 8, tono(MAD, -0.15)); r(5, -7, 3, 1, ORO); r(13, -11, 9, 11, "#2a1c18");
      for (const [a, h] of [[2, 8], [8, 5]]) { r(a, -21 - h, 6, h, OUT); for (let k = 0; k < h - 1; k += 2) r(a, -21 - h + k, 5, 1, "#f4f0e0"); } r(16, -26, 2, 6, OUT); r(13, -29, 8, 4, OUT); r(14, -28, 6, 2, "#3f9f5f"); r(15, -25, 4, 1, "#fff6c0");
      const p = rel(q, x, 14); q.caja(x + 5, 14, 14, 12, ORO); p(7, 2, 10, 8, "#f4f0e0"); p(10, 3, 4, 3, "#e0b48c"); p(9, 6, 6, 3, "#3a6ac8"); p(11, 4, 1, 1, OUT); }),
    corazon: () => E(22, 9, 20, (q, x) => { const y = PY + 9, r = rel(q, x, y); q.mueble(x + 2, y, 18, 11, 6, "#e8b8c8"); r(4, -8, 14, 5, tono("#e8b8c8", -0.15)); r(10, -6, 2, 1, ORO); q.caja(x + 8, y - 23, 6, 7, "#5fb0d8"); for (const [a, b] of [[7, -28], [11, -30], [14, -27]]) { r(a, b, 3, 3, "#d2304a"); r(a, b, 1, 1, "#ff8aa0"); r(a + 1, b + 3, 1, 4, "#3f9f5f"); }
      const p = rel(q, x, 13); const H = "#e04a6a"; p(4, 2, 5, 3, OUT); p(12, 2, 5, 3, OUT); p(3, 4, 16, 6, OUT); p(5, 10, 12, 2, OUT); p(7, 12, 8, 2, OUT); p(9, 14, 4, 2, OUT); p(5, 3, 3, 2, H); p(13, 3, 3, 2, H); p(4, 5, 14, 4, H); p(6, 9, 10, 2, H); p(8, 11, 6, 2, H); p(10, 13, 2, 2, H); p(5, 5, 2, 2, "#ffb8c8"); }),
    cajafuerte: () => E(22, 9, 22, (q, x) => { const y = PY + 9, r = rel(q, x, y); r(1, 0, 20, 2, SOMBRA); q.caja(x, y - 20, 20, 20, "#5a6278"); q.caja(x + 2, y - 18, 16, 16, "#6a7288"); r(8, -13, 6, 6, OUT); r(9, -12, 4, 4, "#c3cbe0"); r(10, -11, 2, 2, OUT); r(15, -12, 2, 5, ORO); r(3, -17, 1, 14, "#8b93a8");
      for (const [a, h] of [[2, 4], [6, 6], [10, 3]]) { r(a, -20 - h, 3, h, OUT); for (let k = 0; k < h; k += 2) r(a, -20 - h + k, 3, 1, k % 4 ? "#f0a81e" : ORO); } r(14, -27, 8, 7, OUT); r(15, -26, 6, 5, "#ff9ab8"); r(21, -24, 2, 2, "#ff9ab8"); r(16, -25, 1, 1, OUT); r(17, -28, 3, 1, OUT); },
    (q, x, t) => { if (Math.sin(t * 2.4) > 0.7) q.R(x + 7, PY - 15, 1, 1, "#ffffff"); }),
    cojines: () => E(22, 10, 18, (q, x, m) => { const y = PY + 10, r = rel(q, x, y); r(1, 0, 21, 2, SOMBRA); for (const [a, b, w, c] of [[0, 0, 14, "#5a7fd8"], [9, 0, 13, "#e8a8c8"], [3, -6, 14, "#f4f0e0"], [6, -12, 11, "#8a6ad8"]]) { q.caja(x + a, y + b - 7, w, 7, c); r(a + 2, b - 5, w - 5, 1, tono(c, 0.35)); r(a + (w >> 1), b - 4, 1, 1, tono(c, -0.4)); }
      const p = rel(q, x, 14); p(6, 2, 10, 10, OUT); p(7, 3, 8, 8, "#fff6c0"); p(10, 3, 5, 5, m.c.pared); p(9, 12, 4, 2, OUT); },
    null, (x) => [{ x: x + 11, y: 22, r: 18, c: "#fff0a0", a: 0.3, fl: 0 }]),
    tronito: () => OFICIO.tronito(),
    globos: () => E(22, 9, 30, (q, x) => { const y = PY + 9, r = rel(q, x, y); r(4, 0, 14, 2, SOMBRA); q.caja(x + 4, y - 11, 14, 11, "#3a6ac8"); r(10, -11, 2, 11, ORO); r(4, -7, 14, 2, ORO); r(8, -14, 3, 3, ORO); r(12, -14, 3, 3, ORO);
      const p = rel(q, x, 11); for (let i = 0; i < 6; i++) { p(i * 4 - 1, 2 + (i % 2), 3, 4, OUT); p(i * 4, 2 + (i % 2), 2, 3, NEON[i % 5]); } p(0, 1, 22, 1, OUT); },
    (q, x, t) => { const y = PY + 9; for (const [a, c, k] of [[4, "#d2304a", 0], [11, "#ffd23f", 1.3], [17, "#5fd0ff", 2.5]]) { const b = Math.round(Math.sin(t * 1.4 + k) * 2), gy = y - 40 + b + (k > 1 ? 3 : 0); q.R(x + a + 2, gy + 9, 1, y - 14 - gy - 9, "rgba(240,240,255,.6)"); q.R(x + a, gy, 6, 9, OUT); q.R(x + a + 1, gy + 1, 4, 7, c); q.R(x + a + 1, gy + 1, 2, 2, "#ffffff"); q.R(x + a + 2, gy + 9, 2, 1, c); } }),
    tele: () => E(24, 9, 26, (q, x) => { const y = PY + 9, r = rel(q, x, y); q.mueble(x, y, 24, 9, 7, "#3a3460"); r(2, -6, 20, 3, "#14121f"); r(4, -5, 3, 1, "#3fe8ff"); r(15, -15, 7, 2, OUT); r(16, -15, 5, 1, "#c3cbe0"); r(17, -16, 1, 1, "#d2304a"); q.caja(x + 2, y - 32, 20, 15, "#22202a"); r(10, -17, 4, 2, OUT); },
    (q, x, t) => { const y = PY + 9, k = Math.floor(t * 1.2) % 3, r = rel(q, x, y); r(4, -30, 16, 11, ["#3a6ac8", "#2f9f5f", "#8a4aff"][k]); r(4, -22, 16, 3, ["#5fbf5f", "#e8c078", "#14121f"][k]); const px = 5 + Math.floor((t * 5) % 12); r(px, -24, 2, 2, "#fff6c0"); r(17 - (px % 9), -28, 2, 2, "#ff5fa8"); r(4, -30, 16, 1, "rgba(255,255,255,.25)"); },
    (x) => [{ x: x + 12, y: PY - 14, r: 30, c: "#6a9aff", a: 0.35, fl: 1 }]),
    flores: () => E(22, 9, 28, (q, x) => { const y = PY + 9, r = rel(q, x, y); r(1, 0, 20, 2, SOMBRA); for (const [a, b, w] of [[0, 0, 22], [3, -9, 16], [6, -18, 10]]) { q.caja(x + a, y + b - 3, w, 3, MAD); for (let i = a + 1; i + 4 <= a + w; i += 5) { r(i, b - 8, 4, 5, OUT); r(i, b - 7, 3, 3, "#c8683a"); const c = ["#e04a8a", "#ffd23f", "#b48aff", "#ff8a3f", "#ffffff"][(i + b + 40) % 5]; r(i + 1, b - 11, 1, 3, "#3f9f5f"); r(i, b - 13, 3, 3, c); r(i + 1, b - 12, 1, 1, "#fff6c0"); } } r(1, -3, 2, 3, OUT); r(19, -3, 2, 3, OUT); }),
    reloj: () => E(16, 8, 48, (q, x) => { const y = PY + 8, r = rel(q, x, y), c = "#6a3a20"; r(1, 0, 16, 2, SOMBRA); q.caja(x + 1, y - 8, 14, 8, c); q.caja(x + 3, y - 32, 10, 25, c); r(5, -30, 6, 20, "#1a0e0a"); q.caja(x, y - 46, 16, 15, c); r(3, -48, 10, 3, OUT); r(4, -48, 8, 2, tono(c, 0.2)); r(3, -43, 10, 10, OUT); r(4, -42, 8, 8, "#fff6e0"); r(8, -41, 1, 1, OUT); r(8, -35, 1, 1, OUT); r(5, -38, 1, 1, OUT); r(11, -38, 1, 1, OUT); },
    (q, x, t) => { const y = PY + 8, r = rel(q, x, y), a = Math.sin(t * 2.6), px = Math.round(a * 2); r(8 + px, -28, 1, 12, ORO); r(7 + px + Math.round(a), -17, 3, 3, ORO); const h = new Date(), ah = (h.getHours() % 12 + h.getMinutes() / 60) / 12 * 6.283, am = h.getMinutes() / 60 * 6.283; r(8, -38, 1, 1, OUT); r(8 + Math.round(Math.sin(am) * 3), -38 - Math.round(Math.cos(am) * 3), 1, 1, "#d2304a"); r(8 + Math.round(Math.sin(am) * 1.5), -38 - Math.round(Math.cos(am) * 1.5), 1, 1, OUT); r(8 + Math.round(Math.sin(ah) * 2), -38 - Math.round(Math.cos(ah) * 2), 1, 1, OUT); }),
    bombilla: () => E(18, 9, 34, (q, x) => { const y = PY + 9, r = rel(q, x, y); r(3, 0, 12, 2, SOMBRA); q.caja(x + 3, y - 5, 12, 5, "#5a5668"); r(8, -18, 2, 13, OUT); r(8, -18, 1, 13, HIE); r(6, -22, 6, 4, OUT); r(7, -21, 4, 2, "#c3cbe0"); r(4, -34, 10, 12, OUT); r(3, -32, 12, 8, OUT); r(5, -33, 8, 10, "#fff6a0"); r(4, -31, 10, 6, "#fff6a0"); r(6, -32, 2, 3, "#ffffff"); r(8, -27, 2, 5, "#f0a81e"); },
    (q, x, t) => { const a = 0.35 + 0.2 * Math.sin(t * 2); q.luzP(x + 9, PY - 19, 16, "#fff0a0", a); }, (x) => [{ x: x + 9, y: PY - 19, r: 40, c: "#fff0a0", a: 0.5, fl: 0 }]),
    nube: () => E(20, 9, 34, (q, x) => { const y = PY + 9, r = rel(q, x, y); r(4, 0, 12, 2, SOMBRA); q.caja(x + 4, y - 9, 12, 9, "#c8683a"); r(3, -11, 14, 3, OUT); r(4, -11, 12, 2, "#e08050"); r(9, -17, 2, 6, "#3f9f5f"); r(6, -16, 3, 2, "#3fbf5f"); r(11, -19, 4, 2, "#3fbf5f"); r(9, -20, 2, 2, "#e04a8a"); },
    (q, x, t) => { const y = PY + 9, b = Math.round(Math.sin(t * 1.1) * 1), r = rel(q, x, y + b); r(3, -38, 14, 6, OUT); r(1, -35, 18, 5, OUT); r(4, -37, 12, 4, "#aab2c8"); r(2, -34, 16, 3, "#98a0b8"); r(6, -37, 5, 1, "#c8d0e0"); for (let i = 0; i < 4; i++) { const f = (t * 1.3 + i * 0.27) % 1; q.R(x + 4 + i * 4, Math.round(y - 29 + f * 10), 1, 2, "#5fb0ff"); } }),
    caseta: () => E(22, 10, 22, (q, x) => { const y = PY + 10, r = rel(q, x, y); r(1, 0, 20, 2, SOMBRA); q.caja(x + 1, y - 14, 18, 14, "#c88a4a"); for (let i = 0; i < 6; i++) { r(i * 2 - 1, -15 - i, 22 - i * 4, 2, OUT); r(i * 2, -15 - i, 20 - i * 4, 1, "#d2304a"); } r(6, -10, 8, 10, OUT); r(7, -9, 6, 9, "#2a1c10"); r(8, -13, 4, 2, ORO); q.caja(x + 15, y - 4, 7, 4, "#5a8ac8"); r(16, -5, 5, 1, "#8a5a34"); }),
    botiquin: () => E(20, 8, 30, (q, x) => { const y = PY + 8, r = rel(q, x, y); r(13, 0, 6, 2, SOMBRA); q.caja(x + 12, y - 16, 7, 16, "#d2304a"); r(14, -19, 3, 3, OUT); r(15, -18, 1, 2, "#2a2a34"); r(17, -17, 3, 1, OUT); r(13, -11, 5, 3, "#f4f0e0"); q.caja(x, y - 8, 10, 8, "#f4f0e0"); r(2, -6, 6, 1, "#c8ccdc");
      const p = rel(q, x, 14); q.caja(x + 1, 14, 16, 14, "#f4f0e8"); p(6, 3, 6, 5, "#e04a6a"); p(5, 4, 8, 2, "#e04a6a"); p(7, 8, 4, 1, "#e04a6a"); p(8, 9, 2, 1, "#e04a6a"); p(3, 11, 12, 1, "#c8ccdc"); }),
    cartel: () => E(20, 10, 30, (q, x, m) => { const y = PY + 10, r = rel(q, x, y); r(2, 0, 16, 2, SOMBRA); r(3, -28, 2, 28, OUT); r(3, -28, 1, 27, MAD); r(15, -28, 2, 28, OUT); r(15, -28, 1, 27, MAD); q.caja(x, y - 30, 20, 17, "#f4f0e0"); r(3, -27, 14, 1, m.c.acento); r(3, -24, 10, 1, "#8a86a0"); r(3, -22, 12, 1, "#8a86a0"); r(3, -20, 7, 1, "#8a86a0"); r(13, -19, 4, 3, ORO); r(14, -20, 2, 5, ORO); r(2, -11, 16, 2, OUT); r(3, -11, 14, 1, MAD); }),
  };
  const DE_PAPEL = { nevera: "nevera", mama: "fotos", papa: "fotos", familia: "fotos", bebe: "osito", perro: "caseta", gato: "caseta", futbol: "trofeo", deporte: "trofeo", mejor: "trofeo", musica: "gramofono", coche: "maletas", playa: "maletas", viaje: "maletas", mundo: "maletas", camino: "maletas", telefono: "escritorio", trabajo: "escritorio", jefe: "escritorio", escuela: "escritorio", leer: "escritorio", hablar: "escritorio", cafe: "cafetera", pizza: "plato", hamburguesa: "plato", taco: "plato", papas: "plato", pan: "plato", pollo: "plato", helado: "plato", fruta: "plato", chocolate: "plato", pastel: "plato", huevo: "plato", cocina: "plato", comida: "plato", bebida: "agua", agua: "agua", amor: "corazon", amigo: "corazon", guapo: "corazon", dinero: "cajafuerte", compras: "cajafuerte", llave: "cajafuerte", casa: "flores", dormir: "cojines", noche: "cojines", frio: "cojines", triste: "nube", lluvia: "nube", enfado: "nube", rey: "tronito", fiesta: "globos", feliz: "globos", bien: "globos", loco: "globos", juego: "tele", tele: "tele", foto: "tele", medico: "botiquin", bombero: "botiquin", ayuda: "botiquin", cielo: "flores", flor: "flores", libre: "flores", vida: "flores", idea: "bombilla", pregunta: "bombilla", tiempo: "reloj", calendario: "reloj" };

  // ── huecos de pared libre (20 de ancho): algo colgado y, debajo, algo bajo ──
  const COLGADO = {
    perchero: (q, x, m) => { const p = rel(q, x, 16); p(2, 2, 16, 2, OUT); p(2, 2, 16, 1, m.c.madera2); for (const a of [4, 10, 15]) p(a, 4, 1, 2, OUT); p(2, 6, 6, 14, OUT); p(3, 6, 4, 13, m.c.acento); p(3, 6, 1, 13, tono(m.c.acento, 0.3)); p(13, 6, 5, 5, OUT); p(14, 6, 3, 4, "#c8a060"); },
    estante: (q, x, m) => { const p = rel(q, x, 16); p(1, 12, 18, 3, OUT); p(1, 12, 18, 1, m.c.madera2); p(3, 15, 1, 3, OUT); p(16, 15, 1, 3, OUT); for (const [a, c, h] of [[2, "#d2304a", 7], [5, "#3a6ac8", 8], [8, "#3f9f5f", 6]]) { p(a, 12 - h, 3, h, OUT); p(a, 12 - h, 2, h, c); } RECUERDO[m.recuerdo]?.(p); },
    reloj: (q, x, m) => { const p = rel(q, x, 14); q.caja(x + 5, 14, 10, 10, m.c.madera2); p(7, 2, 6, 6, "#fff6e0"); q.caja(x + 6, 23, 8, 12, m.c.madera2); p(8, 11, 4, 8, "#1a0e0a"); },
    cuadro: (q, x, m) => { const p = rel(q, x, 16), mc = m.nivelCasa >= 4 ? ORO : m.c.madera2, k = h32(m.clave + "|cuadro") % 4; q.caja(x + 1, 16, 18, 14, mc); p(3, 2, 14, 10, ["#9fd8ff", "#1a1848", "#ffc878", "#e8d8f0"][k]); if (k === 0) { p(3, 8, 14, 4, "#5fbf5f"); p(6, 5, 5, 3, "#8a8478"); p(13, 3, 2, 2, "#fff6c0"); } else if (k === 1) { p(5, 4, 1, 1, "#fff"); p(12, 3, 1, 1, "#fff"); p(9, 6, 4, 4, "#c8a060"); p(8, 7, 6, 1, "#e8c078"); } else if (k === 2) { p(3, 9, 14, 3, "#8a4a6a"); p(8, 5, 4, 4, "#fff0a0"); } else { p(8, 3, 4, 4, "#e0b48c"); p(7, 7, 6, 5, m.c.acento); p(8, 2, 4, 2, "#5a3a1c"); } },
    estandarte: (q, x, m) => { const p = rel(q, x, 13), c = ["#d2304a", "#d2304a", "#8a2be2", "#3a6ac8", "#14121f", "#ffd23f"][Math.min(5, m.rango)]; p(2, 0, 16, 2, OUT); p(2, 0, 16, 1, ORO); p(4, 2, 12, 24, OUT); p(5, 2, 10, 22, c); p(5, 2, 2, 22, tono(c, 0.25)); p(5, 24, 3, 2, c); p(12, 24, 3, 2, c); p(8, 8, 4, 6, ORO); p(7, 10, 6, 2, ORO); p(9, 7, 2, 1, "#fff6c0"); for (let i = 0; i < Math.min(4, m.rango); i++) p(6 + i * 2, 18, 1, 1, "#fff6c0"); },
    pareja: (q, x) => { const p = rel(q, x, 16); q.caja(x + 2, 16, 16, 14, "#e04a6a"); p(4, 2, 12, 10, "#ffe8f0"); p(6, 5, 3, 3, "#e0b48c"); p(11, 5, 3, 3, "#c8946c"); p(5, 8, 5, 4, "#3a6ac8"); p(10, 8, 5, 4, "#8a4aff"); p(9, 3, 2, 1, "#e04a6a"); },
  };
  const RECUERDO = { // en el estante, algo del pueblo donde trabaja
    dia: (p) => { p(13, 4, 4, 8, OUT); p(14, 5, 2, 7, "#3f9f5f"); p(12, 7, 2, 2, "#3f9f5f"); }, noche: (p) => { p(12, 5, 6, 7, OUT); p(13, 6, 4, 5, "#fff6c0"); p(15, 6, 2, 3, "#1a1848"); }, puerto: (p) => { p(12, 6, 6, 6, OUT); p(13, 7, 4, 4, "#ffb8a0"); p(14, 8, 2, 2, "#fff0e0"); },
    oasis: (p) => { p(14, 5, 2, 7, "#8a5a34"); p(11, 3, 8, 2, "#3fbf5f"); }, cristal: (p) => { p(12, 3, 5, 9, OUT); p(13, 4, 3, 8, "#7af0ff"); p(13, 4, 1, 6, "#dffcff"); }, pantano: (p) => { p(12, 6, 6, 3, OUT); p(13, 6, 4, 2, "#c84a8a"); p(14, 8, 2, 4, "#e8e0d0"); },
    palacio: (p) => { p(12, 5, 6, 7, OUT); p(13, 8, 4, 4, ORO); p(13, 5, 1, 3, ORO); p(16, 5, 1, 3, ORO); p(14, 6, 2, 2, ORO); }, ruinas: (p) => { p(12, 4, 5, 8, OUT); p(13, 5, 3, 7, "#b0a08c"); p(12, 4, 5, 1, "#c8b8a0"); },
  };
  const BAJO = { // al pie de un hueco libre (ancho ≤ 18, pegado a la pared)
    cesta: (q, x) => { const y = PY + 8, r = rel(q, x, y); r(3, 0, 13, 2, SOMBRA); q.caja(x + 3, y - 8, 13, 8, "#c8a060"); for (let i = 5; i < 14; i += 3) r(i, -6, 1, 4, "#a88040"); r(4, -10, 11, 3, OUT); r(5, -10, 9, 2, "#f4f0e0"); },
    botas: (q, x) => { const y = PY + 7, r = rel(q, x, y); for (const a of [4, 11]) { r(a, -9, 5, 9, OUT); r(a + 1, -8, 3, 7, "#5a3a1c"); r(a + 4, -4, 3, 4, OUT); r(a + 4, -3, 2, 2, "#5a3a1c"); r(a + 1, -8, 3, 1, "#8a5a34"); } },
    banqueta: (q, x, m) => { const y = PY + 9; q.mueble(x + 2, y, 16, 5, 6, m.c.madera); pata(q, x + 3, y - 1, 2, m.c.madera2); pata(q, x + 15, y - 1, 2, m.c.madera2); q.caja(x + 5, y - 14, 9, 4, m.c.acento); },
    planta: (q, x, m) => { const y = PY + 9, r = rel(q, x, y); PLANTA(q, x + 4, y, m, 1); },
    baul: (q, x, m) => { const y = PY + 9, r = rel(q, x, y); q.mueble(x + 1, y, 18, 9, 6, m.c.madera); r(1, -5, 18, 1, ORO); r(9, -7, 2, 3, ORO); r(3, -15, 1, 6, "#5a5668"); r(16, -15, 1, 6, "#5a5668"); },
  };
  function PLANTA(q, x, y, m, k = 0) { // maceta con la planta del lugar (x = izquierda; 12 de ancho)
    const r = rel(q, x, y), b = m.bioma; r(1, 0, 11, 2, SOMBRA); q.caja(x + 1, y - 8, 10, 8, m.era >= 4 ? "#5a6278" : "#c8683a"); r(0, -10, 12, 3, OUT); r(1, -10, 10, 2, m.era >= 4 ? "#8b93a8" : "#e08050");
    if (b === "dia" || b === "oasis") { r(4, -24, 4, 14, OUT); r(5, -23, 2, 13, "#3f9f5f"); r(1, -19, 3, 6, OUT); r(2, -18, 1, 4, "#3f9f5f"); r(2, -15, 3, 1, "#3f9f5f"); r(8, -21, 3, 6, OUT); r(9, -20, 1, 4, "#3f9f5f"); r(7, -17, 2, 1, "#3f9f5f"); r(5, -25, 2, 2, "#e04a8a"); }
    else if (b === "cristal") { r(3, -22, 4, 12, OUT); r(4, -21, 2, 11, "#7af0ff"); r(4, -21, 1, 8, "#dffcff"); r(7, -17, 3, 7, OUT); r(8, -16, 1, 6, "#b48aff"); }
    else if (b === "pantano" || b === "noche") { r(4, -17, 2, 7, "#e8e0d0"); r(1, -21, 8, 5, OUT); r(2, -20, 6, 3, b === "noche" ? "#5a7fd8" : "#c84a8a"); r(3, -20, 1, 1, "#ffffff"); r(6, -19, 1, 1, "#ffffff"); r(8, -14, 2, 4, "#e8e0d0"); r(7, -16, 4, 2, OUT); r(8, -16, 2, 1, "#8a5fc0"); }
    else { const v = "#3f9f5f", v2 = "#5fbf5f"; r(5, -16, 2, 6, v); for (const [a, c, w, h] of [[1, -20, 4, 5], [7, -22, 4, 6], [4, -25 - k * 2, 4, 6], [0, -15, 3, 3], [9, -16, 3, 3]]) { r(a, c, w, h, OUT); r(a, c, w - 1, h - 1, (a + c) % 2 ? v : v2); r(a, c, 1, 1, "#9fe08a"); } if (m.nivelCasa >= 4) { r(5, -27 - k * 2, 2, 2, "#e04a8a"); r(9, -23, 2, 2, "#ffd23f"); } }
  }
  // ── el centro del cuarto: alfombra, mesa con taburetes, y lo de los rincones ──
  function alfombra(q, m) { const { R } = q, x = 52, y = 118, w = 48, h = 30, c = m.c.alfombra, c2 = m.c.acento, k = m.alfombra;
    R(x + 1, y + 1, w, h, "rgba(10,6,24,.25)"); R(x, y, w, h, OUT); R(x + 1, y + 1, w - 2, h - 2, c); R(x + 3, y + 3, w - 6, h - 6, tono(c, -0.18)); R(x + 4, y + 4, w - 8, h - 8, c);
    if (k === 0) { for (let i = 8; i < w - 8; i += 8) { R(x + i, y + 8, 4, h - 16, c2); R(x + i, y + 8, 4, 1, tono(c2, 0.3)); } } else if (k === 1) { for (let j = 0; j < 5; j++) R(x + 24 - j * 3 - 2, y + 15 - 5 + j, (j * 3 + 2) * 2, 1, c2); for (let j = 0; j < 5; j++) R(x + 24 - (4 - j) * 3 - 2, y + 15 + j, ((4 - j) * 3 + 2) * 2, 1, c2); R(x + 21, y + 13, 6, 4, tono(c2, 0.35)); }
    else if (k === 2) { for (let j = 7; j < h - 7; j += 5) for (let i = 7 + ((j / 5) % 2 ? 3 : 0); i < w - 8; i += 6) R(x + i, y + j, 2, 2, c2); } else { R(x + 8, y + 8, w - 16, h - 16, c2); R(x + 10, y + 10, w - 20, h - 20, c); R(x + 21, y + 13, 6, 4, c2); }
    for (let i = 2; i < w - 2; i += 2) R(x + i, y + 1, 1, 1, tono(c, 0.3));
    if (m.nivelCasa >= 4) for (let i = 1; i < h - 1; i += 2) { R(x - 2, y + i, 2, 1, tono(c, 0.35)); R(x + w, y + i, 2, 1, tono(c, 0.35)); } }
  function mesa(q, x, y, m, vivo, t) { // rincón de 32×30 (x = izquierda, y = abajo)
    const { R, caja, mueble } = q, pobre = m.nivelCasa < 2, c = m.era === 5 ? "#e8e8f4" : m.era === 4 ? "#3a3460" : m.c.madera;
    if (vivo) { if (m.luz !== "dia" && !pobre) { if (m.era <= 3) q.llama(x + 20, y - 26, t, 1); else q.R(x + 19, y - 29, 3, 3, Math.sin(t * 3) > -0.5 ? "#ffffff" : m.c.neon); } if (m.dentro && !m.duerme && !pobre) q.humo(x + 12, y - 25, t, 2); return; }
    if (pobre) { mueble(x + 6, y - 6, 18, 9, 9, "#a8743f"); R(x + 8, y - 13, 14, 1, tono("#a8743f", -0.3)); R(x + 8, y - 10, 14, 1, tono("#a8743f", -0.3)); caja(x + 10, y - 27, 6, 5, "#c8ccdc"); R(x + 18, y - 26, 3, 4, OUT); R(x + 18, y - 26, 2, 3, "#f4f0e0"); return; } // un cajón hace de mesa
    R(x + 5, y - 8, 22, 2, SOMBRA); for (const a of [4, 24]) pata(q, x + a, y - 14, 6, tono(c, -0.2)); mueble(x + 2, y - 12, 26, 4, 9, c); if (m.era === 4) R(x + 3, y - 15, 24, 1, m.c.neon);
    if (m.nivelCasa >= 3) { R(x + 6, y - 24, 18, 7, m.c.acento); R(x + 6, y - 24, 18, 1, tono(m.c.acento, 0.3)); for (let i = 7; i < 23; i += 3) R(x + i, y - 18, 1, 1, tono(m.c.acento, -0.3)); } // mantel
    caja(x + 9, y - 25, 7, 4, "#f4f0e0"); R(x + 10, y - 24, 5, 1, "#c8683a"); R(x + 4, y - 22, 3, 3, OUT); R(x + 4, y - 22, 2, 2, "#5a8ac8"); // plato y taza
    if (m.era <= 3) { R(x + 19, y - 26, 3, 5, OUT); R(x + 19, y - 25, 2, 4, "#f4f0e4"); R(x + 18, y - 21, 5, 1, ORO); } else caja(x + 18, y - 26, 5, 5, "#5a6278");
    for (const a of m.pareja ? [5, 19] : [12]) { R(x + a + 1, y, 8, 1, SOMBRA); caja(x + a, y - 8, 8, 4, m.c.acento); pata(q, x + a + 1, y - 4, 4, tono(c, -0.2)); pata(q, x + a + 5, y - 4, 4, tono(c, -0.2)); } }
  const RINCON = {
    cofre: (q, x, y, m) => { const r = rel(q, x, y); q.mueble(x + 5, y - 2, 22, 10, 8, m.c.madera); r(5, -8, 22, 1, ORO); r(15, -10, 2, 4, ORO); r(7, -18, 1, 6, "#5a5668"); r(24, -18, 1, 6, "#5a5668"); },
    cesta: (q, x, y) => { const r = rel(q, x, y); r(8, -3, 16, 2, SOMBRA); q.caja(x + 7, y - 13, 16, 10, "#c8a060"); for (let i = 9; i < 21; i += 3) r(i, -11, 1, 6, "#a88040"); r(8, -16, 14, 4, OUT); for (const [a, c] of [[9, "#d2304a"], [13, "#e8e0d0"], [17, "#5a7fd8"]]) r(a, -16, 4, 3, c); },
    camita: (q, x, y, m) => { const r = rel(q, x, y); r(5, -2, 24, 2, SOMBRA); q.caja(x + 4, y - 10, 24, 8, "#8a5a34"); r(6, -12, 20, 6, OUT); r(7, -12, 18, 5, m.c.colcha); r(7, -12, 18, 1, tono(m.c.colcha, 0.3)); q.caja(x + 12, y - 2, 8, 3, "#5a8ac8"); r(14, -2, 4, 1, "#bfe8ff"); }, // cama de la mascota y su cuenco
    sillon: (q, x, y, m) => { const r = rel(q, x, y), c = m.c.acento; r(6, -2, 22, 2, SOMBRA); q.caja(x + 6, y - 22, 20, 14, c); q.caja(x + 4, y - 14, 5, 12, tono(c, -0.1)); q.caja(x + 23, y - 14, 5, 12, tono(c, -0.1)); q.caja(x + 8, y - 11, 16, 9, tono(c, 0.12)); r(10, -20, 12, 1, tono(c, 0.3)); },
  };
  function lampara(q, x, y, m, vivo, t) { const { R, caja } = q; if (vivo) { if (m.luz !== "dia") { const c = m.era >= 4 ? m.c.neon : "#fff0a0"; R(x + 3, y - 19, 4, 2, Math.sin(t * 9) > -0.95 ? c : "#fff"); } return; }
    R(x + 2, y, 8, 1, SOMBRA); caja(x + 2, y - 3, 7, 3, "#5a5668"); R(x + 4, y - 17, 2, 14, OUT); R(x + 4, y - 17, 1, 14, m.era >= 4 ? "#8b93a8" : ORO); R(x, y - 23, 10, 7, OUT); R(x + 2, y - 23, 6, 1, OUT); R(x + 1, y - 22, 8, 5, m.era >= 4 ? "#2a2848" : m.c.acento); R(x + 1, y - 22, 8, 1, tono(m.era >= 4 ? "#2a2848" : m.c.acento, 0.3)); }

  // ── el modelo: qué hay en esta casa. Sale solo del nombre (y crece con los días), nunca del azar del momento ──
  function modelo({ p, obra, datos, motor, hora, era, dias, forzar = {} }) {
    const nombre = p ? p.nombre : `libre${obra ? Math.round(obra.x) + "_" + Math.round(obra.y) : ""}`, clave = "casa|" + nombre, r = (k) => azar(clave + "|" + k);
    const E0 = Math.max(0, Math.min(5, era ?? motor?.nivel?.() ?? window.PlanetaMotor?.nivelPueblo?.((datos?.habitantes || []).length) ?? 2)), ER = ERAS[E0];
    const hoy = Number(datos?.dia) || 1, D = dias ?? Math.max(0, hoy - (Number(p?.desde) || hoy)), rango = Number(p?.rango) || 0, puntos = D + rango * 3;
    const nivelCasa = !p ? 0 : puntos < 4 ? 1 : puntos < 7 ? 2 : puntos < 14 ? 3 : puntos < 30 ? 4 : 5;
    const pal = p?.pal || {}, suyo = esHex(pal.c) && pal.c !== "#777777" ? pal.c : elige(["#d2304a", "#3a6ac8", "#3f9f5f", "#8a4aff", "#e08a2a", "#2f9fa8", "#c84a8a"], r("col")), acento = esHex(pal.a) && pal.a !== "#777777" ? pal.a : elige(["#ffb23f", "#e04a8a", "#5fb0d8", "#7ad84a", "#b48aff", "#e8c860"], r("ac"));
    const lugar = obra?.lugar && obra.lugar !== "palacio" ? obra.lugar : "palacio", bioma = forzar.bioma || (obra?.piso ? "ciudad" : lugar);
    const m = { tipo: "casa", clave, nombre, era: E0, eraN: ER.n, dias: D, rango, nivelCasa, bioma, recuerdo: p?.lugar || "palacio", piso: Boolean(obra?.piso), luz: luzDe(hora ?? 12), hora: hora ?? 12,
      papel: elige(ER.papel, r("papel")), piso_: 0, colcha: Math.floor(r("colcha")() * 4), alfombra: Math.floor(r("alf")() * 4), espejo: r("esp")() < 0.5, pareja: Boolean(p?.pareja && p?.amigo), mascota: p?.mascota ? { tipo: p.mascota.especie, v: p.mascota.v || 0, mote: p.mascota.mote } : null };
    m.piso = elige(ER.piso, r("piso")); m.esPiso = Boolean(obra?.piso);
    const pared = mez(elige(ER.pared, r("pared")), suyo, E0 >= 4 ? 0.1 : 0.16 + r("tinte")() * 0.1), tinte = { dia: "#e8b870", noche: "#5a5a9a", puerto: "#5fa8c8", oasis: "#7ac8a0", cristal: "#8ac8ff", pantano: "#8a5fc0", ruinas: "#9a8a78" }[lugar];
    m.c = { pared: tinte ? mez(pared, tinte, 0.14) : pared, suelo: mez(elige(ER.suelo, r("suelo")), acento, 0.06), madera: ER.madera, madera2: tono(ER.madera, -0.22), viga: E0 >= 4 ? (E0 === 5 ? "#c8ccdc" : "#2a2848") : tono(ER.madera, -0.3), marco: E0 === 5 ? "#ffd23f" : E0 === 4 ? "#5a6a9a" : tono(ER.madera, 0.1), cortina: acento, colcha: suyo, acento, alfombra: mez(suyo, "#5a2a3a", 0.35), neon: elige(NEON, r("neon")) };
    // la fila del fondo: cama, lumbre, lo de su oficio, lo de su papel, huecos de pared y armario, mientras quepan (136 de ancho)
    const of = p?.oficio || (p?.trabajo ? p.trabajo.oficio : p?.obrero ? "obrero" : null), est = forzar.estacion || DE_OFICIO[of] || elige(AFICION, r("aficion"));
    const fila = [{ k: "cama", it: cama(m) }, { k: "fuego", it: fuego(m) }, { k: "oficio", it: { id: est, ...OFICIO[est](m) } }];
    const ids = forzar.papel ? [forzar.papel] : p?.papel?.ids || [], idP = ids.find((i) => DE_PAPEL[i]) || (ids.length ? "cartel" : null);
    if (idP) { const k = DE_PAPEL[idP] || "cartel"; fila.push({ k: "papel", it: { id: "papel:" + k, ...PAPEL[k](m, idP) } }); m.papelId = idP; }
    const ancho = () => fila.reduce((a, s) => a + s.it.w + 2, -2), colg = [rango >= 1 && "estandarte", m.pareja && "pareja", nivelCasa >= 3 && "reloj", nivelCasa >= 3 && "cuadro", nivelCasa >= 2 && "estante", "perchero"].filter(Boolean), bajos = [nivelCasa >= 4 && "baul", nivelCasa >= 3 && "planta", nivelCasa >= 2 && "banqueta", "cesta", "botas"].filter(Boolean);
    const libre = (i) => ({ k: "libre", it: { id: "libre:" + colg[i] + "+" + bajos[i], w: 20, f: 9, alto: 12, colg: colg[i], bajo: bajos[i] } });
    if (ancho() + 22 <= DE - IZ - 4) fila.push(libre(0));
    if (nivelCasa >= 3 && ancho() + 26 <= DE - IZ - 4) fila.push({ k: "armario", it: armario(m) });
    if (colg[1] && bajos[1] && ancho() + 22 <= DE - IZ - 4) fila.push(libre(1));
    // orden: sale del nombre; la cama, a un lado
    const ord = r("orden"), resto = fila.slice(1).map((s) => [ord(), s]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), todo = m.espejo ? [...resto, fila[0]] : [fila[0], ...resto];
    const hueco = (DE - IZ - 4 - ancho()) / (todo.length + 1); let x = IZ + 2 + hueco; m.fila = todo.map((s) => { const o = { ...s, x: Math.round(x) }; x += s.it.w + 2 + hueco; return o; });
    // los rincones del medio, los de delante y la alfombra
    const mesaIzq = r("mesa")() < 0.5, otro = m.mascota ? "camita" : nivelCasa >= 4 ? "sillon" : nivelCasa >= 3 ? "cofre" : nivelCasa >= 2 ? "cesta" : null;
    m.medio = [{ k: "mesa", x: mesaIzq ? 14 : 106, y: 148 }, otro && { k: otro, x: mesaIzq ? 106 : 14, y: 148 }].filter(Boolean);
    m.delante = [nivelCasa >= 3 && { k: "lampara", x: mesaIzq ? 134 : 8, y: 169 }, nivelCasa >= 2 && { k: "planta", x: mesaIzq ? 8 : 132, y: 169 }].filter(Boolean);
    m.conAlfombra = nivelCasa >= 2; m.felpudo = nivelCasa >= 2;
    m.firma = [m.era, m.papel, m.piso, m.c.pared, m.c.suelo, m.c.colcha, m.c.acento, m.colcha, m.alfombra, m.fila.map((s) => s.it.id + "@" + s.x).join(","), m.medio.map((s) => s.k + s.x).join(","), m.nivelCasa, m.bioma].join("|");
    return m;
  }
  // huecos que ocupa cada cosa en el suelo: [x, y, w, h, nombre]. La prueba mira que no se pisen ni tapen el sitio de la persona.
  function huecos(m) { const H = [];
    for (const s of m.fila || []) H.push([s.x, PY, s.it.w, s.it.f, s.it.id]);
    for (const s of m.medio || []) H.push([s.x, s.y - 30, 32, 30, s.k]);
    for (const s of m.delante || []) H.push([s.x, s.y - 12, 12, 13, s.k]);
    H.push([58, 126, 36, 16, "persona"]); H.push([98, 152, 16, 12, "mascota"]); H.push([62, 164, 28, 8, "puerta"]);
    return H; }

  // ── pintar el cuarto ── fondo(): lo quieto, una vez. vivo(): lo que se mueve. luces(): la noche.
  function fondoCasa(q, m) {
    paredes(q, m); suelo(q, m);
    if (m.felpudo) { q.R(64, 162, 24, 9, OUT); q.R(65, 163, 22, 7, "#a8743f"); for (let i = 67; i < 86; i += 3) q.R(i, 164, 1, 5, "#c8945a"); }
    if (m.conAlfombra) alfombra(q, m);
    for (const s of m.fila) { const it = s.it;
      if (s.k === "cama") { const vx = s.x + (it.w >> 1) - 12; ventana(q, vx, 18, 24, 22, m); m.vent = [vx, 18, 24, 22]; }
      if (s.k === "libre") { COLGADO[it.colg](q, s.x, m); BAJO[it.bajo](q, s.x + 1, m); } else it.pinta(q, s.x, m); }
    if (m.luz === "dia" && m.vent) { const g = q.ctx, [vx, , vw] = m.vent; g.save(); g.globalAlpha = 0.1; g.fillStyle = "#fff6c0"; g.beginPath(); g.moveTo(vx + 2, PY + 42); g.lineTo(vx + vw - 2, PY + 42); g.lineTo(vx + vw + 16, PY + 78); g.lineTo(vx + 8, PY + 78); g.fill(); g.restore(); }
    for (const s of m.medio) (s.k === "mesa" ? mesa : RINCON[s.k])(q, s.x, s.y, m);
    for (const s of m.delante) s.k === "lampara" ? lampara(q, s.x, s.y, m) : PLANTA(q, s.x, s.y, m);
  }
  function vivoCasa(q, m, t) {
    for (const s of m.fila) { if (s.k === "cama" && m.vent) ventana(q, m.vent[0], m.vent[1], m.vent[2], m.vent[3], m, t, true); if (s.k === "libre") { if (s.it.colg === "reloj") { const a = Math.sin(t * 2.8), p = rel(q, s.x, 14); p(10 + Math.round(a * 2), 12, 1, 6, ORO); p(9 + Math.round(a * 3), 18, 3, 2, ORO); const h = new Date(), am = h.getMinutes() / 60 * 6.283, ah = (h.getHours() % 12 + h.getMinutes() / 60) / 12 * 6.283; p(10, 5, 1, 1, OUT); p(10 + Math.round(Math.sin(am) * 2), 5 - Math.round(Math.cos(am) * 2), 1, 1, "#d2304a"); p(10 + Math.round(Math.sin(ah)), 5 - Math.round(Math.cos(ah)), 1, 1, OUT); } } else s.it.vivo?.(q, s.x, t, m); }
    if (m.era === 4) { const a = 0.75 + 0.25 * Math.sin(t * 2.2); q.ctx.globalAlpha = a; q.R(IZ, 8, DE - IZ, 2, m.c.neon); q.ctx.globalAlpha = 1; q.R(IZ, 9, DE - IZ, 1, "#ffffff"); }
    if (m.era === 3) q.humo(IZ + 46, 9, t, 2, "rgba(240,240,255,.4)");
    for (const s of m.medio) if (s.k === "mesa") mesa(q, s.x, s.y, m, true, t);
    for (const s of m.delante) if (s.k === "lampara") lampara(q, s.x, s.y, m, true, t);
  }
  function lucesCasa(m) { const L = [];
    for (const s of m.fila) if (s.it.luces) L.push(...s.it.luces(s.x));
    for (const s of m.medio) if (s.k === "mesa" && m.nivelCasa >= 2) L.push({ x: s.x + 20, y: s.y - 26, r: 30, c: m.era >= 4 ? m.c.neon : "#ffc86a", a: 0.45, fl: m.era <= 3 ? 1 : 0 });
    for (const s of m.delante) if (s.k === "lampara") L.push({ x: s.x + 5, y: s.y - 20, r: 36, c: m.era >= 4 ? m.c.neon : "#ffe0a0", a: 0.5, fl: 0 });
    if (m.era === 4) L.push({ x: 76, y: 9, r: 60, c: m.c.neon, a: 0.25, fl: 0 });
    return L; }
  // la noche: todo se oscurece y cada luz (lumbre, vela, lámpara, luna en la ventana) abre su claro
  function noche(q, m, t, luces) {
    const g = q.ctx, L = m.luz; if (L === "dia") return;
    g.save(); g.globalCompositeOperation = "multiply"; g.fillStyle = L === "noche" ? (m.era === 4 ? "#9a9ad0" : "#7474b4") : "#f4c098"; g.globalAlpha = L === "noche" ? 0.88 : 0.55; g.fillRect(0, 0, RW, RH); g.restore();
    for (const l of luces) { const f = l.fl ? 0.86 + 0.14 * Math.sin(t * 9 + l.x) * Math.sin(t * 5.3 + l.y) : 1; q.luzP(l.x, l.y, l.r * (L === "noche" ? 1.25 : 0.8), l.c, Math.min(1, l.a * f * (L === "noche" ? 1.5 : 0.6))); }
    if (m.vent && L === "noche") q.luzP(m.vent[0] + 12, m.vent[1] + 12, 22, "#8aa0ff", 0.3);
  }
  // el vecino: de pie en su alfombra (da algún paseíto), o en su cama si duerme. Su dibujo es el mismo que va por la calle.
  function persona(q, m, t, motor, p, pos) {
    if (!p || !motor?.retrato) return; const g = q.ctx, Z = 2;
    const pinta = (S, x, y, esp) => { const k = Z * (S.k || 1); g.imageSmoothingEnabled = false; g.drawImage(S.cv, Math.round(x - S.ax * k), Math.round(y - S.ay * k), S.cv.width * k, S.cv.height * k); };
    if (m.duerme) { const s = m.fila.find((f) => f.k === "cama"), [cx, cy] = s.it.cabeza(s.x), S0 = motor.retrato(p, 1, 0, true); g.save(); g.beginPath(); g.rect(s.x, PY - 14, s.it.w, 27); g.clip(); if (S0.asp) pinta({ ...S0, k: S0.echado ? Math.min(0.5, (s.it.w - 2) / S0.cv.width / 2) : 0.5 }, S0.echado ? s.x + s.it.w / 2 : cx - 1, S0.echado ? PY + 11 : cy + 22); else pinta({ ...S0, k: 1 }, cx - 1, cy + 17); g.restore(); // solo asoma la cabeza: lo demás va bajo la colcha
      g.font = "bold 7px system-ui,sans-serif"; g.textAlign = "center"; for (let k = 0; k < 3; k++) { const f = (t * 0.35 + k / 3) % 1; g.globalAlpha = Math.min(1, (1 - f) * 1.6) * 0.9; g.fillStyle = "#cfd8ff"; g.fillText("z", cx + 6 + f * 8, cy - 4 - f * 14); } g.globalAlpha = 1; return; }
    const [x, y, dir, paso] = pos || paseo(t, m);
    q.R(Math.round(x) - 7, y - 1, 14, 3, SOMBRA); pinta(motor.retrato(p, dir, paso, false), x, y - (m.trabaja && Math.floor(t * 3) % 2 ? 1 : 0));
    if (m.trabaja && !pos) { const b = Math.floor(t * 3) % 2; q.R(Math.round(x) + dir * 9, y - 22 + b * 8, 2, 8, "#8a5a2b"); q.caja(Math.round(x) + dir * 9 - 2, y - 24 + b * 8, 6, 4, "#9aa4b8"); } // martillo
  }
  function paseo(t, m) { const c = (t * 0.09 + (h32(m.clave) % 100) / 100) % 1, ida = c < 0.18, vuelta = c >= 0.5 && c < 0.68, x0 = 66, x1 = 88; // casi siempre quieto; a ratos cruza la alfombra
    const x = ida ? x0 + (x1 - x0) * (c / 0.18) : c < 0.5 ? x1 : vuelta ? x1 - (x1 - x0) * ((c - 0.5) / 0.18) : x0; return [x, 140, ida ? 1 : vuelta ? -1 : c < 0.5 ? -1 : 1, (ida || vuelta) && Math.floor(t * 6) % 2 ? 1 : 0]; }
  function mascota(q, m, t) { if (!m.mascota || !window.PlanetaMotor?.dibujaMascota) return; const cs = m.medio.find((s) => s.k === "camita"), duerme = m.duerme || !m.dentro;
    const x = duerme && cs ? cs.x + 16 : 106, y = duerme && cs ? cs.y - 7 : 160; q.ctx.imageSmoothingEnabled = false; window.PlanetaMotor.dibujaMascota(q.ctx, m.mascota.tipo, x, y, 1.6, { pose: duerme ? "duerme" : "sentado", v: m.mascota.v, dir: -1 }); }

  // ── casa en obras (día 1: cimientos; día 2: paredes y tejado) y casa libre ──
  function fondoObra(q, m) { const { R, caja } = q, C = CIELO[m.luz], r = azar(m.clave + "|obra"), f2 = m.fase === 2;
    R(0, 0, RW, RH, OUT); R(0, 0, RW, 24, C[0]); R(0, 24, RW, 20, C[1]); R(0, 44, RW, 18, C[2]);
    if (m.luz === "noche") { for (let i = 0; i < 26; i++) R(Math.floor(r() * RW), Math.floor(r() * 44), 1, 1, "#ffffff"); R(120, 10, 8, 8, "#fff6d8"); R(122, 10, 6, 5, C[0]); } else { R(118, m.luz === "tarde" ? 40 : 10, 10, 10, "#fff0a0"); for (const [a, b] of [[20, 14], [70, 26]]) { R(a, b, 18, 4, "rgba(255,255,255,.8)"); R(a + 4, b - 3, 9, 3, "rgba(255,255,255,.8)"); } }
    const pc = m.luz === "noche" ? "#2a2250" : "#6a5a9a"; R(60, 40, 32, 22, pc); for (const a of [56, 68, 80, 92]) { R(a, 30, 6, 32, pc); R(a - 1, 27, 8, 3, pc); R(a + 2, 22, 2, 5, pc); } R(73, 18, 6, 44, pc); R(71, 15, 10, 3, pc); R(75, 8, 2, 7, "#ffd23f"); R(62, 46, 2, 3, "#ffd23f"); R(86, 46, 2, 3, "#ffd23f"); // el palacio, al fondo
    R(0, 56, RW, 6, m.luz === "noche" ? "#1f3a2a" : "#4f9f4f"); for (let i = 0; i < 30; i++) R(Math.floor(r() * RW), 55 + Math.floor(r() * 3), 2, 1, m.luz === "noche" ? "#2a4a34" : "#6fbf5f");
    R(0, PY, RW, SY - PY + 12, "#8a6a44"); for (let i = 0; i < 160; i++) R(Math.floor(r() * (RW - 3)), PY + Math.floor(r() * (RH - PY - 1)), 2 + Math.floor(r() * 3), 1, tono("#8a6a44", r() < 0.5 ? -0.16 : 0.14)); R(0, PY, RW, 2, "rgba(10,6,24,.2)");
    // los cimientos: un marco de piedra con las esquinas más altas
    const P = "#9a9488", piedra = (x, y, w, h) => { caja(x, y, w, h, P); R(x + 2, y + 2, 2, 1, tono(P, -0.25)); };
    for (let x = 10; x < 138; x += 11) { piedra(x, 70, 12, 6); if (x < 56 || x > 90) piedra(x, 162, 12, 6); } for (let y = 76; y < 162; y += 10) { piedra(10, y, 8, 11); piedra(134, y, 8, 11); }
    if (!f2) { for (const [a, b] of [[14, 74], [136, 74], [14, 166], [136, 166]]) { R(a - 1, b - 12, 3, 12, OUT); R(a - 1, b - 12, 2, 11, "#c8a060"); R(a - 1, b - 12, 3, 2, "#d2304a"); } R(15, 66, 121, 1, "#f4f0e0"); R(15, 158, 121, 1, "#f4f0e0"); R(15, 66, 1, 92, "#f4f0e0"); R(136, 66, 1, 92, "#f4f0e0"); } // estacas y cuerda
    else { // paredes a medio levantar, el hueco de la ventana, andamio y dos vigas del tejado
      const L = m.era >= 3 ? "#a85a3c" : "#a8743f"; for (let x = 10, k = 0; x < 142; x += 12, k++) { const h = 14 + ((k * 7 + (h32(m.clave) % 5)) % 4) * 8; if (x > 46 && x < 70) { caja(x, 70 - 12, 12, 12, L); continue; } for (let y = 70 - h; y < 70; y += 6) { caja(x, y, 12, 7, L); R(x + 2 + (y % 12 ? 4 : 0), y + 2, 4, 1, tono(L, 0.25)); } }
      caja(46, 18, 28, 4, "#8a5a34"); R(47, 22, 2, 36, OUT); R(47, 22, 1, 36, "#8a5a34"); R(71, 22, 2, 36, OUT); R(71, 22, 1, 36, "#8a5a34");
      for (let i = 0; i < 30; i++) { R(4 + i * 2, 30 - i, 4, 3, OUT); R(5 + i * 2, 30 - i, 2, 2, "#8a5a34"); } for (let i = 0; i < 20; i++) { R(144 - i * 2, 30 - i, 4, 3, OUT); R(145 - i * 2, 30 - i, 2, 2, "#8a5a34"); }
      for (const a of [100, 128]) { R(a, 22, 3, 60, OUT); R(a, 22, 2, 60, "#c8a060"); } for (const b of [40, 62]) { caja(98, b, 35, 4, "#c8a060"); } for (let y = 44; y < 80; y += 6) { R(103, y, 8, 1, "#8a5a34"); } R(102, 44, 1, 38, "#8a5a34"); R(111, 44, 1, 38, "#8a5a34"); caja(116, 34, 8, 6, "#5a8ac8"); // andamio, escalera y un cubo
    }
    // montón de piedras (o ladrillos), carretilla, pala, tablones
    const M = f2 ? "#c8683a" : P; for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) { caja(20 + i * 8 + j * 4, 108 - j * 5, 9, 6, M); } R(20, 114, 34, 2, SOMBRA);
    R(104, 140, 26, 2, SOMBRA); caja(104, 126, 20, 10, "#5a8a5a"); R(106, 124, 16, 3, OUT); R(107, 124, 14, 2, "#c8b890"); R(124, 128, 10, 2, OUT); R(124, 128, 10, 1, "#8a5a34"); R(100, 134, 8, 8, OUT); R(102, 136, 4, 4, "#3a3644"); R(118, 136, 2, 5, OUT);
    R(30, 142, 2, 22, OUT); R(30, 142, 1, 22, "#c8a060"); caja(27, 160, 8, 8, "#8b93a8"); for (let i = 0; i < 3; i++) { caja(70 + i * 3, 96 + i * 4, 40, 4, "#c8a060"); }
    caja(64, 164, 26, 14, "#c8a060"); R(76, 178, 2, 6, OUT); R(67, 167, 20, 1, "#8a5a34"); R(67, 170, 14, 1, "#8a5a34"); R(67, 173, 17, 1, "#8a5a34"); // el cartel de la obra
  }
  function vivoObra(q, m, t) { if (m.luz !== "noche") { const x = ((t * 2.2) % (RW + 30)) - 20; q.R(Math.round(x), 20, 14, 3, "rgba(255,255,255,.7)"); q.R(Math.round(x) + 3, 18, 7, 2, "rgba(255,255,255,.7)"); } else if (Math.sin(t * 2) > 0.5) q.R(30 + Math.floor(t) * 37 % 90, 8 + Math.floor(t) * 13 % 30, 1, 1, "#ffffff");
    if (m.fase === 2) { const k = Math.floor(t * 1.5) % 3; q.R(119, 33 - k, 1, 1, "#bfe8ff"); } }
  function fondoLibre(q, m) { paredes(q, m); suelo(q, m); const { R, caja } = q; ventana(q, 30, 18, 24, 22, m); m.vent = [30, 18, 24, 22];
    for (let i = 0; i < 9; i++) { R(DE - 10 + i, 8 + i, 1, 1, "rgba(255,255,255,.5)"); R(DE - 1 - i, 8 + i * 2 > 20 ? 20 : 8 + i * 2, 1, 1, "rgba(255,255,255,.4)"); R(DE - 8, 9 + i, 1, 1, "rgba(255,255,255,.25)"); } // telaraña
    q.mueble(100, 92, 20, 12, 10, "#c8a060"); R(102, 84, 16, 1, "#a88040"); R(109, 70, 2, 12, "#e8d8a8"); caja(94, 20, 30, 20, "#f4f0e0"); R(107, 16, 4, 5, OUT); R(108, 17, 2, 2, ORO); // una caja y el cartel
    R(104, 26, 10, 6, OUT); R(105, 27, 8, 5, "#d2304a"); R(103, 25, 12, 2, OUT); R(104, 24, 10, 2, "#8a5a34"); R(108, 29, 2, 3, "#5a3a1c"); R(100, 35, 18, 1, "#8a86a0"); // dibujo de una casita
    R(70, 44, 2, 3, OUT); R(69, 47, 4, 5, OUT); R(70, 48, 2, 3, ORO); R(71, 51, 1, 4, ORO); R(71, 53, 2, 1, ORO); // la llave, colgada de un clavo
    if (m.luz === "dia") { const g = q.ctx; g.save(); g.globalAlpha = 0.1; g.fillStyle = "#fff6c0"; g.beginPath(); g.moveTo(32, PY + 10); g.lineTo(52, PY + 10); g.lineTo(78, PY + 70); g.lineTo(44, PY + 70); g.fill(); g.restore(); } }
  function vivoLibre(q, m, t) { ventana(q, 30, 18, 24, 22, m, t, true); for (let i = 0; i < 7; i++) { const f = (t * 0.07 + i / 7) % 1; q.ctx.globalAlpha = Math.sin(f * 3.14) * 0.7; q.R(Math.round(40 + i * 5 + Math.sin(t * 0.5 + i) * 4), Math.round(PY + 6 + f * 60), 1, 1, "#fff6c0"); } q.ctx.globalAlpha = 1; }

  // ── 🏰 EL PALACIO POR DENTRO: sala del trono, Tesoro y salón de la chimenea ──
  const PALACIO = [
    { muro: "#7a7088", muro2: "#8f86a0", a: "#d8d0c0", b: "#8a7a9a", col: "#b8b0c8", tela: "#d2304a" }, { muro: "#7a7088", muro2: "#8f86a0", a: "#d8d0c0", b: "#8a7a9a", col: "#b8b0c8", tela: "#d2304a" },
    { muro: "#8a8098", muro2: "#a098b0", a: "#e0d8c8", b: "#9a8aa8", col: "#c8c0d8", tela: "#d2304a" }, { muro: "#6a5a54", muro2: "#8a6a50", a: "#d8c8a8", b: "#7a5a48", col: "#b08040", tela: "#a8283c" },
    { muro: "#221c40", muro2: "#2e2858", a: "#2a2850", b: "#16142c", col: "#3a3870", tela: "#ff3fa8" }, { muro: "#e4e4f2", muro2: "#f4f4ff", a: "#f0f0fa", b: "#c8cce4", col: "#ffffff", tela: "#d2304a" }];
  function muroPalacio(q, m) { const { R } = q, P = PALACIO[m.era], r = azar("palacio|" + m.tipo);
    R(0, 0, RW, RH, OUT); R(IZ, 8, DE - IZ, PY - 8, P.muro);
    for (let y = 8, j = 0; y < PY - 4; y += 9, j++) for (let x = IZ - (j % 2 ? 9 : 0); x < DE; x += 18) { const a = Math.max(IZ, x), b = Math.min(DE, x + 18), c = tono(P.muro, (r() - 0.5) * 0.12); R(a, y, b - a, 9, c); R(a, y, b - a, 1, tono(c, 0.18)); R(a, y + 8, b - a, 1, tono(c, -0.3)); R(b - 1, y, 1, 9, tono(c, -0.3)); }
    if (m.era === 4) for (let x = IZ + 8; x < DE; x += 26) R(x, 8, 1, PY - 12, "#3fe8ff"); if (m.era === 5) for (let x = IZ + 12; x < DE; x += 26) R(x, 8, 1, PY - 12, ORO);
    R(IZ, PY - 5, DE - IZ, 5, OUT); R(IZ, PY - 4, DE - IZ, 3, P.col); R(IZ, PY - 4, DE - IZ, 1, tono(P.col, 0.3)); R(IZ, 8, DE - IZ, 3, "rgba(10,6,24,.3)");
    R(0, 0, IZ, SY, tono(P.muro, -0.42)); R(IZ - 1, 8, 1, SY - 8, tono(P.muro, -0.6)); R(DE, 0, RW - DE, SY, tono(P.muro, -0.3)); R(DE, 8, 1, SY - 8, tono(P.muro, -0.55));
    R(0, 0, RW, 8, OUT); R(0, 1, RW, 6, tono(P.col, -0.3)); R(0, 1, RW, 1, P.col); for (let x = 3; x < RW - 4; x += 8) { R(x, 3, 4, 1, ORO); R(x + 3, 4, 2, 1, ORO); }
    for (let y = PY, j = 0; y < SY; y += 11, j++) for (let x = IZ, i = 0; x < DE; x += 14, i++) { const c = (i + j) % 2 ? P.a : P.b, w = Math.min(14, DE - x), h = Math.min(11, SY - y); R(x, y, w, h, c); R(x, y, w, 1, tono(c, 0.2)); R(x, y + h - 1, w, 1, tono(c, -0.2)); R(x + w - 1, y, 1, h, tono(c, -0.14)); }
    R(IZ, PY, DE - IZ, 3, "rgba(10,6,24,.25)"); R(IZ, PY, 3, SY - PY, "rgba(10,6,24,.16)");
    R(0, SY, RW, RH - SY, OUT); R(0, SY + 1, RW, 4, tono(P.muro, -0.18)); R(0, SY + 5, RW, RH - SY - 5, tono(P.muro, -0.5)); R(57, SY, 38, RH - SY, OUT); R(60, SY, 32, RH - SY, tono(P.b, -0.1)); R(60, SY, 32, 1, tono(P.b, 0.2)); R(58, SY, 2, RH - SY, ORO); R(92, SY, 2, RH - SY, ORO); }
  const columna = (q, x, m) => { const P = PALACIO[m.era], c = P.col; q.R(x + 1, 76, 11, 2, SOMBRA); q.caja(x, 8, 10, 5, tono(c, 0.1)); q.caja(x + 1, 12, 8, 58, c); q.R(x + 3, 14, 1, 54, tono(c, 0.35)); q.R(x + 6, 14, 1, 54, tono(c, -0.2)); q.caja(x - 1, 69, 12, 7, tono(c, 0.05)); if (m.era === 4) q.R(x + 4, 14, 2, 54, "#3fe8ff"); };
  const antorcha = (q, x, y, m, vivo, t) => { if (vivo) { if (m.era >= 4) { q.R(x, y - 6, 2, 6, Math.sin(t * 6 + x) > -0.8 ? (m.era === 4 ? "#ff3fa8" : "#fff6c0") : "#ffffff"); } else q.llama(x + 1, y - 1, t + x, 1); return; } q.R(x - 1, y, 4, 2, OUT); q.R(x, y, 2, 1, ORO); q.R(x, y + 2, 2, 5, OUT); q.R(x, y + 2, 1, 4, "#8a5a34"); };
  const brasero = (q, x, y, vivo, t) => { if (vivo) { q.llama(x + 5, y - 10, t + x, 1); q.llama(x + 8, y - 10, t + x + 0.5, 1); return; } q.R(x + 2, y, 10, 2, SOMBRA); q.R(x + 5, y - 6, 3, 6, OUT); q.R(x + 5, y - 6, 2, 5, ORO); q.caja(x + 2, y - 2, 9, 2, ORO); q.caja(x, y - 11, 13, 5, "#b08040"); q.R(x + 2, y - 11, 9, 1, "#ff7a1a"); };
  function fondoTrono(q, m) { const { R, caja } = q, P = PALACIO[m.era]; muroPalacio(q, m);
    for (const x of [18, 110]) ventana(q, x, 14, 24, 30, { ...m, c: { marco: ORO, madera2: "#8a5a34", cortina: P.tela }, nivelCasa: 2, bioma: "palacio" });
    for (const x of [48, 92]) { R(x - 1, 10, 14, 2, OUT); R(x - 1, 10, 14, 1, ORO); R(x, 12, 12, 36, OUT); R(x + 1, 12, 10, 34, P.tela); R(x + 1, 12, 2, 34, tono(P.tela, 0.25)); R(x + 9, 12, 2, 34, tono(P.tela, -0.25)); R(x + 1, 46, 4, 3, P.tela); R(x + 7, 46, 4, 3, P.tela); R(x + 4, 20, 4, 8, ORO); R(x + 2, 23, 8, 2, ORO); R(x + 5, 18, 2, 2, "#fff6c0"); R(x + 3, 32, 6, 1, ORO); } // estandartes
    for (const x of [8, 134]) columna(q, x, m); antorcha(q, 12, 34, m); antorcha(q, 138, 34, m);
    // tarima de dos escalones y la alfombra roja hasta la puerta
    R(30, 96, 94, 3, SOMBRA); caja(28, 84, 96, 12, tono(P.col, -0.08)); R(30, 86, 92, 1, tono(P.col, 0.3)); caja(36, 70, 80, 15, P.col); R(38, 72, 76, 1, tono(P.col, 0.35));
    R(61, 72, 30, 100, OUT); R(62, 72, 28, 100, P.tela); R(63, 72, 2, 100, ORO); R(87, 72, 2, 100, ORO); for (let y = 76; y < 170; y += 8) { R(74, y, 4, 4, tono(P.tela, -0.22)); R(75, y + 1, 2, 2, ORO); } R(62, 84, 28, 1, tono(P.tela, -0.35)); R(62, 96, 28, 1, tono(P.tela, -0.35));
    // el trono: respaldo alto de oro con cojín, brazos y remate con joya
    R(58, 82, 38, 2, SOMBRA); caja(60, 12, 32, 62, ORO); R(62, 14, 2, 58, "#fff6c0"); caja(64, 18, 24, 44, P.tela); R(66, 20, 20, 1, tono(P.tela, 0.3)); for (let y = 24; y < 58; y += 8) for (let x = 68 + ((y / 8) % 2 ? 4 : 0); x < 86; x += 8) R(x, y, 2, 2, tono(P.tela, -0.25));
    caja(70, 6, 12, 8, ORO); R(74, 8, 4, 4, "#5fd0ff"); R(75, 9, 1, 1, "#ffffff"); for (const x of [58, 90]) { caja(x, 22, 4, 6, ORO); R(x + 1, 19, 2, 3, ORO); }
    caja(56, 58, 8, 24, ORO); caja(88, 58, 8, 24, ORO); R(57, 56, 6, 3, OUT); R(58, 56, 4, 2, "#fff6c0"); R(89, 56, 6, 3, OUT); R(90, 56, 4, 2, "#fff6c0"); caja(62, 62, 28, 10, tono(P.tela, 0.1)); caja(62, 71, 28, 11, "#f0a81e");
    brasero(q, 38, 82); brasero(q, 101, 82);
    for (const [x, y] of [[14, 120], [126, 120]]) { R(x + 1, y + 16, 12, 2, SOMBRA); caja(x, y + 6, 12, 10, P.col); caja(x + 2, y - 6, 8, 13, "#5a6278"); R(x + 3, y - 4, 2, 9, "#c3cbe0"); R(x + 4, y - 10, 4, 5, OUT); R(x + 5, y - 9, 2, 3, P.tela); } // dos armaduras de guardia, vacías
  }
  function vivoTrono(q, m, t) { ventana(q, 18, 14, 24, 30, m, t, true); ventana(q, 110, 14, 24, 30, m, t, true); antorcha(q, 12, 34, m, true, t); antorcha(q, 138, 34, m, true, t); brasero(q, 38, 82, true, t); brasero(q, 101, 82, true, t); if (Math.sin(t * 2.5) > 0.6) q.R(73, 7, 1, 1, "#ffffff"); }
  const lucesTrono = () => [{ x: 13, y: 30, r: 34, c: "#ff9a3f", a: 0.5, fl: 1 }, { x: 139, y: 30, r: 34, c: "#ff9a3f", a: 0.5, fl: 1 }, { x: 44, y: 72, r: 40, c: "#ff9a3f", a: 0.5, fl: 1 }, { x: 107, y: 72, r: 40, c: "#ff9a3f", a: 0.5, fl: 1 }, { x: 76, y: 40, r: 40, c: "#ffd23f", a: 0.25, fl: 0 }];
  // el Tesoro: una moneda pintada por cada moneda de verdad (hasta 900; a partir de ahí, los montones ya llegan al techo)
  function monton(q, x, y, n) { const { R } = q; R(x, y, 8, 2, SOMBRA); for (let k = 0; k < n; k++) { const yy = y - 1 - k * 2, dx = (k * 5 + x) % 3 - 1; R(x + dx, yy - 1, 7, 3, OUT); R(x + dx + 1, yy - 1, 5, 1, k % 3 ? ORO : "#fff0a0"); R(x + dx + 1, yy, 5, 1, "#f0a81e"); } }
  function fondoTesoro(q, m) { const { R, caja } = q; muroPalacio(q, m); const A = "#6a7288";
    caja(52, 10, 48, 50, "#3a3f52"); caja(56, 14, 40, 44, A); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; R(Math.round(76 + Math.cos(a) * 17) - 1, Math.round(36 + Math.sin(a) * 18) - 1, 3, 3, OUT); R(Math.round(76 + Math.cos(a) * 17) - 1, Math.round(36 + Math.sin(a) * 18) - 1, 2, 2, "#c3cbe0"); }
    R(58, 16, 2, 40, "#a8b0c8"); caja(68, 28, 16, 16, "#8b93a8"); R(75, 22, 2, 28, OUT); R(62, 35, 28, 2, OUT); R(75, 23, 1, 26, ORO); R(63, 35, 26, 1, ORO); caja(73, 33, 6, 6, ORO); caja(98, 30, 4, 12, "#5a6278"); // la puerta acorazada con su volante
    for (const x of [14, 114]) { caja(x, 20, 24, 3, "#8a5a34"); caja(x, 40, 24, 3, "#8a5a34"); for (let i = 0; i < 3; i++) { caja(x + 1 + i * 7, 14, 7, 6, ORO); R(x + 2 + i * 7, 15, 3, 1, "#fff6c0"); caja(x + 1 + i * 7, 34, 7, 6, i === 1 ? "#c3cbe0" : ORO); } R(x + 2, 23, 1, 17, OUT); R(x + 21, 23, 1, 17, OUT); } // lingotes en las baldas
    const n = Math.max(0, Math.min(900, m.monedas | 0)), r = azar("tesoro|sitios"), sitios = [];
    for (let fila = 0; fila < 8; fila++) for (let i = 0; i < 13; i++) { const x = 10 + i * 10 + (fila % 2 ? 4 : 0), y = 76 + fila * 12; if (x > 54 && x < 92 && fila > 0) continue; if (x > DE - 10) continue; sitios.push([x + Math.floor(r() * 3), y + Math.floor(r() * 3), r()]); }
    const cada = Math.max(4, Math.ceil(n / sitios.length)); let quedan = n; m.montones = 0;
    for (const [x, y] of sitios.sort((a, b) => a[2] - b[2]).slice(0, Math.ceil(n / cada)).sort((a, b) => a[1] - b[1])) { const k = Math.min(cada, quedan); quedan -= k; monton(q, x, y, k); m.montones++; }
    for (const [x, y] of [[12, 166], [118, 166]]) { q.mueble(x, y, 22, 9, 7, "#7a4a2c"); R(x, y - 5, 22, 1, ORO); R(x + 10, y - 7, 2, 3, ORO); if (n > 0) { R(x + 1, y - 18, 20, 3, OUT); R(x + 2, y - 18, 18, 2, ORO); R(x + 5, y - 19, 3, 1, "#fff6c0"); R(x + 13, y - 19, 3, 1, "#e04a8a"); } R(x + 1, y - 23, 20, 5, OUT); R(x + 2, y - 22, 18, 3, "#7a4a2c"); }
    if (!n) { for (let i = 0; i < 8; i++) { R(DE - 9 + i, 8 + i, 1, 1, "rgba(255,255,255,.5)"); R(DE - 8, 9 + i, 1, 1, "rgba(255,255,255,.3)"); } R(40, 120, 6, 3, OUT); R(41, 120, 4, 2, "#8a86a0"); R(46, 121, 3, 1, "#e8a0b0"); } // sin monedas: telaraña y un ratón
  }
  function vivoTesoro(q, m, t) { if (!m.monedas) return; const r = azar("brillo|" + Math.floor(t * 2.5)); for (let i = 0; i < 5; i++) { const x = 10 + Math.floor(r() * 130), y = 66 + Math.floor(r() * 96); q.R(x, y, 1, 3, "#ffffff"); q.R(x - 1, y + 1, 3, 1, "#ffffff"); } }
  const lucesTesoro = () => [{ x: 30, y: 120, r: 50, c: "#ffd23f", a: 0.3, fl: 0 }, { x: 120, y: 120, r: 50, c: "#ffd23f", a: 0.3, fl: 0 }, { x: 76, y: 36, r: 34, c: "#8ab0ff", a: 0.25, fl: 0 }];
  // el salón de la chimenea, donde duermen los perros
  function fondoSalon(q, m) { const { R, caja } = q, P = PALACIO[m.era], S = "#8a8478"; muroPalacio(q, m);
    caja(60, 8, 32, 14, tono(S, -0.1)); R(50, 74, 54, 2, SOMBRA); caja(50, 20, 52, 54, S); for (let y = 24; y < 70; y += 7) for (let x = 52 + ((y / 7) % 2 ? 0 : 6); x < 96; x += 12) { R(x, y, 8, 1, tono(S, 0.2)); R(x, y + 5, 9, 1, tono(S, -0.3)); }
    caja(46, 26, 60, 6, "#8a5a34"); R(48, 28, 56, 1, "#c08a54"); R(58, 38, 36, 36, OUT); R(60, 40, 32, 34, "#1a0e0e"); R(60, 70, 32, 4, "#3a2a2a"); caja(64, 68, 24, 4, "#5a3a1c"); R(66, 66, 8, 3, "#6a4a2c"); R(78, 66, 8, 3, "#6a4a2c");
    caja(66, 9, 20, 16, ORO); R(68, 11, 16, 12, "#2a1c3a"); R(73, 15, 6, 6, "#d2304a"); R(72, 13, 2, 2, ORO); R(75, 12, 2, 3, ORO); R(78, 13, 2, 2, ORO); R(72, 15, 8, 1, ORO); R(74, 17, 1, 1, "#fff"); R(77, 17, 1, 1, "#fff"); // retrato del Emperador (con corona)
    caja(52, 20, 5, 7, "#5a8ac8"); R(53, 17, 3, 3, "#3f9f5f"); caja(95, 21, 4, 6, ORO); // en la repisa
    ventana(q, 16, 16, 24, 24, { ...m, c: { marco: ORO, madera2: "#8a5a34", cortina: P.tela }, nivelCasa: 2, bioma: "palacio" });
    OFICIO.libros().pinta(q, 114, m);
    R(31, 99, 92, 54, "rgba(10,6,24,.25)"); for (let j = 0; j < 52; j++) { const k = Math.sin((j + 0.5) / 52 * 3.14159), w = Math.round(46 * Math.sqrt(k)); R(76 - w, 98 + j, w * 2, 1, j < 2 || j > 49 ? OUT : P.tela); if (j > 3 && j < 48) { R(76 - w + 3, 98 + j, 2, 1, ORO); R(76 + w - 5, 98 + j, 2, 1, ORO); } } for (let j = 10; j < 42; j++) { const k = Math.sin((j - 10 + 0.5) / 32 * 3.14159), w = Math.round(26 * Math.sqrt(k)); R(76 - w, 98 + j, w * 2, 1, tono(P.tela, -0.18)); } R(70, 121, 12, 6, ORO); R(73, 119, 6, 10, ORO); R(74, 122, 4, 4, P.tela); // alfombra redonda
    for (const [x, c] of [[38, "#5a7fd8"], [86, "#8a5a34"]]) { R(x + 1, 138, 30, 2, SOMBRA); caja(x, 122, 30, 16, tono(c, -0.2)); caja(x + 2, 120, 26, 14, c); R(x + 4, 122, 22, 1, tono(c, 0.3)); R(x + 6, 124, 18, 8, tono(c, 0.1)); } // un cojín para cada uno
    for (const x of [30, 108]) { R(x + 1, 166, 14, 2, SOMBRA); caja(x, 158, 14, 8, "#c3cbe0"); R(x + 2, 159, 10, 2, "#8a5a34"); R(x + 3, 162, 8, 2, tono("#c3cbe0", -0.2)); } // sus cuencos
    RINCON.sillon(q, 8, 112, { ...m, c: { acento: P.tela } }); for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - (j > 1 ? 1 : 0); i++) { const a = 128 + i * 5 + (j % 2) * 2, b = 108 - j * 5; R(a, b, 5, 5, OUT); R(a + 1, b + 1, 3, 3, "#c8a060"); R(a + 2, b + 2, 1, 1, "#8a5a34"); }
  }
  function vivoSalon(q, m, t) { ventana(q, 16, 16, 24, 24, m, t, true); for (let i = 0; i < 5; i++) q.llama(65 + i * 5, 68, t + i * 0.37, i % 2 ? 2 : 1); q.llama(76, 66, t + 0.2, 2); for (let i = 0; i < 3; i++) { const f = (t * 0.5 + i / 3) % 1; q.R(66 + ((i * 7 + Math.floor(t)) % 20), Math.round(60 - f * 18), 1, 1, f > 0.6 ? "#ff7a1a" : "#ffd23f"); } }
  const lucesSalon = () => [{ x: 76, y: 62, r: 78, c: "#ff9a3f", a: 0.6, fl: 1 }, { x: 76, y: 100, r: 50, c: "#ffb86a", a: 0.3, fl: 1 }];
  function perros(q, m, t) { const PM = window.PlanetaMotor; if (!PM?.spritePerro) return; const g = q.ctx; g.imageSmoothingEnabled = false;
    (m.perros || []).forEach((p, i) => { const duerme = p.duerme, S = PM.spritePerro(p.raza, duerme ? "duerme" : "sienta", duerme ? (Math.sin(t * 1.5 + i) > 0 ? 1 : 0) : Math.floor(t * 2.2 + i) % 2), k = 0.75, x = i ? 101 : 53, y = 134; g.save(); g.translate(x, y); if (i) g.scale(-1, 1); g.drawImage(S, -S.width * k / 2, -S.height * k, S.width * k, S.height * k); g.restore();
      if (duerme) { g.font = "bold 7px system-ui,sans-serif"; g.textAlign = "center"; for (let z = 0; z < 3; z++) { const f = (t * 0.35 + z / 3 + i * 0.4) % 1; g.globalAlpha = Math.min(1, (1 - f) * 1.6) * 0.9; g.fillStyle = "#fff6e0"; g.fillText("z", x + (i ? -8 : 8) + f * 6 * (i ? -1 : 1), y - 18 - f * 14); } g.globalAlpha = 1; } }); }
  function emperador(q, m, t) { const PM = window.PlanetaMotor; if (!m.emperador || !PM?.spriteEmperador) return; const n = m.equipo || 0, S = PM.spriteEmperador(m.era, n, Math.floor(t * 1.6) % 2), k = 0.62, vuela = n > 4 ? 3 + Math.sin(t * 1.7) * 1.2 : 0, g = q.ctx, x = 76, y = 104;
    q.R(x - 16, y - 1, 32, 3, SOMBRA); g.imageSmoothingEnabled = false; g.drawImage(S.cv, Math.round(x - S.ax * k), Math.round(y - vuela - (S.ay - 1) * k), S.cv.width * k, S.cv.height * k); }

  // ── ⚖️ LA SALA DE JUICIOS (palacio, cuarta pestaña · 24-12-2026). Idea del creador: un vecino pidió ser juez, y juzga. ──
  // Qué hay: estrado con su mazo y su balanza, quien juzga asomando detrás, banquillo, mesa de pruebas, mesa de la defensa,
  // guardias (vecinos que lo son de verdad) y público en bancos (vecinos de verdad, siempre los mismos para el mismo juicio).
  // Dos ambientes: «alegre» (de día, banderines, sol por los ventanales) y «serio» (de noche, lluvia, relámpagos y velas).
  // Fuera de las horas de juicio la sala está vacía, con un cartel y la fecha del próximo.
  // El calendario: los juicios fijos de aquí más los que traigan los datos (datos.juicios). Cada uno puede llevar «desde»: antes de
  // esa hora NO existe (ni cartel, ni fecha, ni nada). Lo secreto no se escribe en este archivo, que es público: viene en los datos
  // cuando toca (turno/herramientas/planeta-web.mjs lo filtra como los demás secretos).
  const JUICIOS_FIJOS = [{ id: "bocadillos", n: 1, abre: "2026-12-27T03:00:00+01:00", horas: 24, tono: "alegre", caso: "Los bocadillos de la guardia", acusados: "perros", pruebas: "bocadillos", opciones: ["CULPABLES", "INOCENTES"],
    nota: "Alguien se ha comido los bocadillos de la guardia. Los acusados tienen migas en el hocico y cara de no haber roto un plato. ¿Culpables o inocentes? Dilo en el vídeo de hoy." }];
  function juiciosDe(datos, ahora = Date.now()) { const M = new Map(); for (const j of [...JUICIOS_FIJOS, ...(Array.isArray(datos?.juicios) ? datos.juicios : [])]) { if (!j || !j.id) continue; const a = { ...(M.get(j.id) || {}), ...j }; M.set(j.id, a); }
    return [...M.values()].filter((j) => Number.isFinite(Date.parse(j.abre)) && !(j.desde && !(ahora >= Date.parse(j.desde)))).map((j) => ({ ...j, t0: Date.parse(j.abre), t1: Date.parse(j.abre) + (Number(j.horas) || 24) * 36e5 })).sort((a, b) => a.t0 - b.t0); }
  const J_ = { estrado: [48, 63, 56, 23], tarima: [36, 62, 80, 30], guardias: [[22, 92], [130, 92]], banquillo: [46, 110, 60, 14], pruebas: [112, 104, 30, 18], defensa: [10, 104, 30, 18], bancos: [[10, 142], [94, 142], [10, 160], [94, 160]], cartel: [48, 97, 56, 35], juez: [76, 70], MAD: "#6a3c22", MAD2: "#8a5a34" };
  const CARTELES = [["CERRADO", "por falta de delitos"], ["HOY NO SE JUZGA", "el mazo está descansando"], ["SALA LIBRE", "nadie ha hecho nada (dicen)"], ["VUELVAN OTRO DÍA", "y a ser posible, inocentes"]];
  const diaMes = (t) => { const d = new Date(t); return `${d.getDate()} ${["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][d.getMonth()]}`; };
  const diaLargo = (t) => { const d = new Date(t); return `${d.getDate()} de ${["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][d.getMonth()]}`; };
  // quién hay en la sala: sale del censo de verdad. { id } abre ese juicio aunque no sea su hora (para grabar un vídeo); { vacia } la deja sin nadie
  function salaJuicio({ motor, datos, hora = 12, ahora = Date.now(), id = null, vacia = false, ambiente = null, quien = {} }) {
    const L = juiciosDe(datos, ahora), J = vacia ? null : id ? L.find((j) => j.id === id) || null : L.find((j) => ahora >= j.t0 && ahora < j.t1) || null, prox = L.find((j) => j.t0 > ahora && j !== J) || null, pasado = L.filter((j) => j.t1 <= ahora && j.veredicto).at(-1) || null;
    const G = (motor?.gente || []).filter((g) => g.apuntado && !g.oculto && !g.nino), u = (s) => String(s || "").replace(/^@/, "").toLowerCase(), por = (us) => (motor?.gente || []).find((g) => g.usuario && u(g.usuario) === u(us)) || null;
    const juez = (J?.juez && por(J.juez)) || G.find((g) => /\bjue(z|za|ces)\b|magistrad/i.test(g.rol || "")) || null, tono = ambiente || J?.tono || null, clave = "juicio|" + (J?.id || "vacia");
    const acusados = J && Array.isArray(J.acusados) ? J.acusados.map(por).filter(Boolean) : [], fuera = new Set([juez, ...acusados]);
    const orden = (l) => l.map((g) => [h32(clave + g.nombre), g]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const guardias = J ? orden(G.filter((g) => !fuera.has(g) && /guardia|soldad|centinela|vigilan/i.test(g.rol || ""))).slice(0, 2) : []; for (const g of guardias) fuera.add(g);
    const publico = J ? orden(G.filter((g) => !fuera.has(g) && !g.escala)).slice(0, Math.max(0, Math.min(12, quien.publico ?? 12))) : [];
    const perros = J?.acusados === "perros" ? (motor?.PERROS?.length ? motor.PERROS : [{ raza: "sabueso", i: 0 }, { raza: "pastor", i: 1 }]).map((d, i) => ({ raza: d.raza, nombre: d.nombre || (i ? "Ares" : "Chico") })) : [];
    const m = { tipo: "juicio", clave, juicio: J, proximo: prox, tono, lluvia: tono === "serio", juez, guardias, publico, perros, acusados, pruebas: J?.pruebas || null, emperadorJ: Boolean(J && (quien.emperador ?? J.acusados === "perros")), motor, cartel: CARTELES[h32("cartel|" + new Date(ahora).toDateString()) % CARTELES.length], g: {} };
    if (tono === "alegre") m.luz = "dia"; else if (tono === "serio") m.luz = "noche";
    const nomJ = juez ? juez.nombre : "", quienes = perros.length ? perros.map((d) => d.nombre).join(" y ") : acusados.map((a) => a.nombre).join(" y ");
    const cuando = prox ? `Próximo juicio: ${diaLargo(prox.t0)}.` : "Próximo juicio: cuando alguien la líe.";
    const sub = J ? `Caso ${J.n || "nuevo"} · ${J.caso || "Juicio en curso"}` : "Palacio del Emperador";
    const nota = J ? `${J.nota || "Juicio en curso. Silencio en la sala."}${quienes ? ` En el banquillo: ${quienes}.` : ""}${nomJ ? ` Preside ${nomJ}.` : ""}` : `Hoy no se juzga a nadie: o nadie ha hecho nada, o nadie lo ha visto. ${cuando}${nomJ ? ` Juzgará ${nomJ}, que lo pidió en un comentario.` : ""}`;
    const chips = J ? [nomJ ? `⚖️ Su señoría: ${nomJ}` : "", J.opciones ? `Se vota: ${J.opciones.join(" o ")}` : "", publico.length ? `${publico.length} vecinos de público` : "", "Silencio en la sala (más o menos)"] : [nomJ ? `⚖️ Su señoría: ${nomJ}` : "", prox ? `📅 ${diaLargo(prox.t0)}` : "", pasado ? `Último veredicto: ${pasado.veredicto}` : "", "Se ruega no tocar el mazo"];
    return { m, sub, nota, chips: chips.filter(Boolean), juicio: J, proximo: prox };
  }
  // cuándo golpea el mazo: en un vídeo, a los segundos que diga el guion (m.g.mazo = [0.4, 0.8]); en la web, tres golpes cada 7 s
  const golpeMazo = (m, t) => { const tl = m.tl ?? t, L = Array.isArray(m.g?.mazo) ? m.g.mazo : m.juicio ? [5, 5.4, 5.8].map((x) => x + Math.floor(tl / 7) * 7) : []; let d = 9; for (const x of L) { const k = tl - x; if (k > -0.16 && k < d) d = k; } return d; }; // <0: subiendo; 0-0.12: golpe; después, reposo
  function fondoJuicio(q, m) { const { R, caja, mueble } = q, P = PALACIO[m.era], MAD = J_.MAD, MAD2 = J_.MAD2, serio = m.tono === "serio", V = { ...m, c: { marco: ORO, madera2: MAD2, cortina: serio ? "#3a2a5a" : P.tela }, nivelCasa: 2, bioma: "palacio" };
    muroPalacio(q, m);
    // zócalo de madera con cuarterones en la pared del fondo
    R(IZ, 43, DE - IZ, 15, OUT); R(IZ, 44, DE - IZ, 13, MAD); R(IZ, 44, DE - IZ, 1, tono(MAD, 0.3)); for (let x = IZ + 2; x < DE - 6; x += 12) { R(x, 47, 9, 8, tono(MAD, -0.22)); R(x + 1, 48, 7, 6, tono(MAD, 0.08)); R(x + 1, 48, 7, 1, tono(MAD, 0.3)); R(x + 7, 49, 1, 5, tono(MAD, -0.3)); }
    for (const x of [20, 110]) ventana(q, x, 12, 22, 28, V);
    if (serio) for (const x of [20, 110]) { R(x + 2, 14, 18, 6, "#2a2a44"); R(x + 2, 20, 12, 3, "#34345a"); R(x + 9, 23, 11, 2, "#2a2a44"); R(x + 10, 12 + 1, 2, 26, ORO); R(x + 1, 25, 20, 2, ORO); } // nubarrones (y la cruceta otra vez encima)
    for (const x of [7, 135]) columna(q, x, m);
    // respaldo del sillón de quien juzga, con su escudo, y el sello de la justicia en lo alto
    R(62, 62, 30, 2, SOMBRA); caja(62, 22, 28, 42, MAD); R(64, 24, 1, 38, tono(MAD, 0.3)); caja(65, 27, 22, 34, serio ? "#5a2a4a" : P.tela); for (let y = 31; y < 58; y += 7) for (let x = 68 + ((y / 7) % 2 ? 4 : 0); x < 85; x += 8) R(x, y, 2, 2, tono(serio ? "#5a2a4a" : P.tela, -0.28)); caja(60, 18, 32, 6, ORO); R(62, 19, 28, 1, "#fff6c0");
    caja(70, 9, 12, 11, ORO); R(72, 11, 8, 7, "#2a1c3a"); R(75, 11, 2, 7, ORO); R(72, 12, 8, 1, ORO); R(72, 13, 2, 2, ORO); R(78, 13, 2, 2, ORO); R(74, 17, 4, 1, ORO); // el sello: una balanza pequeña
    if (!serio) { const F = ["#e04a8a", "#4ac8d8", "#ffd23f", "#7ad84a", "#b48aff", "#ff8a3f"]; let k = 0; for (const [a, b] of [[IZ + 2, 60], [92, DE - 2]]) for (let x = a; x < b - 5; x += 7, k++) { const y = 9 + Math.round(Math.sin((x - a) / (b - a) * 3.14159) * 3); R(x, y, 7, 1, OUT); R(x + 1, y + 1, 5, 2, F[k % 6]); R(x + 2, y + 3, 3, 1, F[k % 6]); R(x + 3, y + 4, 1, 1, tono(F[k % 6], -0.25)); } } // banderines
    for (const x of [47, 101]) { R(x, 30, 4, 2, OUT); R(x + 1, 30, 2, 1, ORO); R(x + 1, 32, 2, 5, OUT); R(x + 1, 32, 1, 4, MAD2); } // apliques (la llama, en lo vivo)
    // tarima de dos escalones
    const [tx, ty, tw, th] = J_.tarima; R(tx - 2, ty + th, tw + 6, 2, SOMBRA); caja(tx - 4, ty + th - 8, tw + 8, 8, tono(P.col, -0.12)); R(tx - 2, ty + th - 6, tw + 4, 1, tono(P.col, 0.3)); caja(tx, ty, tw, th - 7, P.col); R(tx + 2, ty + 2, tw - 4, 1, tono(P.col, 0.35)); R(tx + 2, ty + th - 10, tw - 4, 1, tono(P.col, -0.2));
    // alfombra del pasillo, de la puerta al banquillo
    const T = serio ? "#3a2a5a" : P.tela; R(61, 126, 30, 46, OUT); R(62, 126, 28, 46, T); R(63, 126, 2, 46, ORO); R(87, 126, 2, 46, ORO); for (let y = 130; y < 170; y += 8) { R(74, y, 4, 4, tono(T, -0.22)); R(75, y + 1, 2, 2, ORO); } R(62, 126, 28, 1, tono(T, 0.25));
    // banquillo: la baranda de detrás y la tarima donde se sientan
    const [bx, by, bw] = J_.banquillo; R(bx + 1, by + 14, bw, 2, SOMBRA); for (let x = bx + 3; x < bx + bw - 3; x += 6) { R(x, by - 9, 2, 10, OUT); R(x, by - 9, 1, 10, MAD2); } caja(bx, by - 12, bw, 4, MAD); R(bx + 2, by - 11, bw - 4, 1, tono(MAD, 0.35)); for (const x of [bx, bx + bw - 4]) { caja(x, by - 16, 4, 18, MAD); R(x, by - 18, 4, 3, OUT); R(x + 1, by - 18, 2, 2, ORO); }
    mueble(bx, by + 14, bw, 6, 8, MAD2, tono(MAD2, 0.22)); for (let x = bx + 4; x < bx + bw - 6; x += 10) R(x, by + 10, 7, 2, tono(MAD2, -0.25)); caja(bx + 20, by + 9, 20, 4, ORO); R(bx + 22, by + 10, 16, 2, "#2a1c3a"); for (let x = bx + 23; x < bx + 37; x += 3) R(x, by + 10, 2, 2, "#fff6c0");
    // mesa de pruebas (derecha) y mesa de la defensa (izquierda): iguales, una a cada lado
    for (const [k, M] of [["pruebas", J_.pruebas], ["defensa", J_.defensa]]) { const [x, y, w, h] = M; if (k === "defensa" && m.emperadorJ) continue; mueble(x, y + h, w, 9, 9, MAD, tono(MAD, 0.25)); R(x + 3, y + 12, w - 6, 4, tono(MAD, -0.2)); R(x + 3, y + 12, w - 6, 1, tono(MAD, 0.2)); caja(x + w / 2 - 5, y + 11, 10, 4, ORO); R(x + w / 2 - 3, y + 12, 6, 2, k === "pruebas" ? "#d2304a" : "#3a6ac8");
      if (!m.juicio) continue;
      if (k === "defensa") { caja(x + 4, y + 2, 9, 5, "#f4f0e0"); R(x + 5, y + 3, 6, 1, "#8a8478"); R(x + 5, y + 5, 4, 1, "#8a8478"); caja(x + 16, y + 1, 5, 6, "#5a8ac8"); R(x + 17, y + 2, 2, 2, "#bfe8ff"); caja(x + 23, y + 3, 4, 3, MAD2); R(x + 24, y, 1, 4, "#f4f0e0"); } // papeles, jarra de agua y tintero con pluma
      else if (m.pruebas === "bocadillos") { R(x + 2, y + 7, 14, 1, SOMBRA); caja(x + 1, y + 2, 15, 6, "#f4f0e8"); R(x + 3, y + 3, 11, 3, "#dcd6cc"); R(x + 4, y + 4, 2, 1, "#c8a060"); R(x + 8, y + 5, 1, 1, "#b07a34"); R(x + 10, y + 3, 2, 1, "#c8a060"); R(x + 12, y + 5, 1, 1, "#b07a34"); // el plato, vacío y con migas
        R(x + 18, y + 7, 11, 1, SOMBRA); R(x + 17, y - 2, 12, 10, OUT); R(x + 18, y - 1, 10, 3, "#e0b068"); R(x + 18, y - 1, 10, 1, "#f4d498"); R(x + 18, y + 2, 10, 1, "#7ad84a"); R(x + 18, y + 3, 10, 1, "#ffd23f"); R(x + 18, y + 4, 10, 1, "#d2304a"); R(x + 18, y + 5, 10, 2, "#d8a85a"); R(x + 18, y + 6, 10, 1, "#b88a44");
        R(x + 25, y - 2, 4, 4, tono(MAD, 0.25)); R(x + 26, y + 2, 3, 3, tono(MAD, 0.25)); R(x + 24, y - 1, 1, 3, OUT); R(x + 25, y + 2, 1, 2, OUT); R(x + 26, y + 4, 1, 1, OUT); // medio bocadillo, con su mordisco
        caja(x + 5, y - 4, 7, 6, "#ffd23f"); R(x + 8, y - 3, 1, 4, OUT); R(x + 7, y - 2, 1, 1, OUT); for (const [a, b] of [[-2, 20], [-5, 21], [-9, 19], [-13, 21], [-16, 20], [-20, 22], [-24, 20]]) { R(x + a, y + b, 1, 1, "#c8a060"); R(x + a - 1, y + b + 1, 1, 1, "#b07a34"); } } // la etiqueta «1» y el rastro de migas hasta el banquillo
      else { caja(x + 2, y + 2, 13, 5, "#e8dcc0"); R(x + 4, y + 3, 6, 1, "#8a5a34"); R(x + 6, y + 5, 7, 1, "#d2304a"); R(x + 1, y + 2, 2, 5, "#c8b890"); R(x + 14, y + 2, 2, 5, "#c8b890"); caja(x + 18, y + 3, 8, 4, "#f4f0e0"); R(x + 21, y + 4, 2, 2, "#d2304a"); R(x + 19, y - 1, 2, 5, OUT); R(x + 19, y - 1, 1, 4, ORO); R(x + 18, y - 3, 4, 3, OUT); R(x + 19, y - 2, 2, 1, ORO); } } // un plano enrollado, una carta lacrada y una llave
    if (!m.juicio) { // 🪧 sala vacía: el cartel, colgado de la baranda del banquillo
      const [x, y, w] = J_.cartel; R(x + 2, y + 34, w - 2, 2, SOMBRA); for (const a of [x + 8, x + w - 10]) { R(a, y - 3, 2, 4, OUT); R(a, y - 3, 1, 4, "#c3cbe0"); } caja(x, y, w, 34, MAD); caja(x + 2, y + 2, w - 4, 30, "#f4ecd8"); R(x + 3, y + 3, w - 6, 1, "#ffffff"); }
  }
  // el estrado va en lo vivo: tapa a quien juzga de cintura para abajo
  function estrado(q, m, t) { const { R, caja, mueble } = q, [x, y, w, h] = J_.estrado, MAD = J_.MAD, d = golpeMazo(m, t);
    mueble(x, y + h, w, 16, 7, MAD, tono(MAD, 0.28)); for (const a of [x + 3, x + w - 15]) { R(a, y + 10, 12, 10, tono(MAD, -0.25)); R(a + 1, y + 11, 10, 8, tono(MAD, 0.1)); R(a + 1, y + 11, 10, 1, tono(MAD, 0.35)); } caja(x + 20, y + 9, 16, 12, ORO); R(x + 22, y + 11, 12, 8, "#2a1c3a"); R(x + 27, y + 11, 2, 8, ORO); R(x + 23, y + 12, 10, 1, ORO); R(x + 23, y + 13, 3, 2, ORO); R(x + 30, y + 13, 3, 2, ORO); R(x + 25, y + 18, 6, 1, ORO);
    // la balanza: sus platillos suben y bajan (de buen humor si el juicio es alegre; muy despacio si es serio)
    const bx = x + 4, by = y + 5, inc = Math.round(Math.sin(t * (m.tono === "serio" ? 0.5 : 1.6)) * (m.juicio ? 1.6 : 0)); R(bx + 3, by, 6, 2, OUT); R(bx + 4, by, 4, 1, ORO); R(bx + 5, by - 12, 2, 12, OUT); R(bx + 5, by - 12, 1, 12, ORO); R(bx + 4, by - 14, 4, 3, OUT); R(bx + 5, by - 13, 2, 1, "#fff6c0");
    R(bx - 1, by - 11 + inc, 6, 1, ORO); R(bx + 7, by - 11 - inc, 6, 1, ORO); for (const [a, s] of [[bx - 2, inc], [bx + 8, -inc]]) { R(a, by - 10 + s, 1, 5, tono(ORO, -0.3)); R(a + 5, by - 10 + s, 1, 5, tono(ORO, -0.3)); R(a - 1, by - 5 + s, 8, 2, OUT); R(a, by - 5 + s, 6, 1, ORO); }
    // el mazo y su tas
    const mx = x + w - 14, my = y + 5; caja(mx - 1, my - 1, 9, 3, tono(MAD, -0.3));
    if (d < 0) { R(mx + 4, my - 12, 3, 10, OUT); R(mx + 4, my - 12, 2, 10, "#c08a54"); caja(mx - 1, my - 18, 12, 7, J_.MAD2); R(mx + 1, my - 17, 1, 5, ORO); R(mx + 8, my - 17, 1, 5, ORO); }
    else { R(mx + 7, my - 5, 8, 3, OUT); R(mx + 7, my - 5, 8, 2, "#c08a54"); caja(mx - 2, my - 8, 11, 7, J_.MAD2); R(mx, my - 7, 1, 5, ORO); R(mx + 6, my - 7, 1, 5, ORO);
      if (d < 0.14) { for (const [a, b] of [[-4, -8], [10, -9], [-5, -2], [12, -3], [3, -11]]) R(mx + a, my + b, 2, 2, "#fff6c0"); R(mx - 2, my - 5, 1, 1, "#ffd23f"); R(mx + 9, my - 6, 1, 1, "#ffd23f"); } }
    if (m.luz !== "dia") { for (const a of [x - 5, x + w + 3]) { R(a - 1, y + 14, 4, 2, OUT); R(a, y + 14, 2, 1, ORO); R(a, y + 4, 2, 10, OUT); R(a, y + 4, 1, 10, ORO); R(a - 1, y + 1, 4, 4, OUT); R(a, y + 1, 2, 3, "#f4f0e0"); q.llama(a + 1, y + 1, t + a, 1); } } // velas
  }
  const banco = (q, x, y) => { const { R, caja } = q, M = "#7a4a2a"; R(x + 1, y + 9, 48, 2, SOMBRA); caja(x, y, 48, 9, M); R(x + 2, y + 2, 44, 1, tono(M, 0.3)); for (let a = x + 3; a < x + 44; a += 11) { R(a, y + 4, 8, 3, tono(M, -0.22)); } for (const a of [x - 1, x + 46]) { caja(a, y - 5, 3, 14, tono(M, -0.12)); R(a, y - 6, 3, 2, OUT); R(a + 1, y - 6, 1, 1, ORO); } };
  // un perro sentado que ladea la cabeza: el cuerpo quieto y la cabeza (del collar para arriba) girando sobre el cuello
  function perroJuicio(q, S, x, y, k, espejo, ang, migas) { const g = q.ctx, W = S.width, H = S.height, C = 17, px = 19; g.save(); g.imageSmoothingEnabled = false; g.translate(x, y); g.scale(espejo ? -k : k, k);
    g.drawImage(S, 0, C, W, H - C, -W / 2, -H + C, W, H - C); g.translate(-W / 2 + px, -H + C); g.rotate(ang); g.drawImage(S, 0, 0, W, C, -px, -C, W, C);
    if (migas) { g.fillStyle = "#c8903c"; g.fillRect(27 - px, 14 - C, 1, 1); g.fillRect(29 - px, 13 - C, 1, 1); g.fillStyle = "#8a5a24"; g.fillRect(28 - px, 15 - C, 1, 1); g.fillRect(25 - px, 15 - C, 1, 1); } g.restore(); }
  function vivoJuicio(q, m, t) { const { R, caja } = q, g = q.ctx, M = m.motor, serio = m.tono === "serio", tl = m.tl ?? t, G = m.g || {}, vivoG = (k) => (k in G ? G[k] : !serio && Boolean(m.juicio));
    for (const x of [20, 110]) ventana(q, x, 12, 22, 28, m, t, true);
    for (const x of [48, 102]) { if (m.era >= 4) R(x, 25, 2, 5, m.era === 4 ? "#ff3fa8" : "#fff6c0"); else q.llama(x + 1, 30, t + x, 1); }
    const gente = (p, x, y, dir, sube = 0) => { if (!p || !M?.retrato) return; const S = M.retrato(p, dir, 0, false), k = 2 * (S.k || 1); R(Math.round(x) - 7, y - 1, 14, 3, SOMBRA); g.imageSmoothingEnabled = false; g.drawImage(S.cv, Math.round(x - S.ax * k), Math.round(y - sube - S.ay * k), S.cv.width * k, S.cv.height * k); };
    // quien juzga, detrás del estrado (da un saltito con cada golpe de mazo)
    const d = golpeMazo(m, t); if (m.juez && m.juicio) { const [x, y0] = J_.juez, y = y0 - (d > -0.16 && d < 0.1 ? 1 : 0), B = "#f4f0e8", B2 = "#cfc8d8"; gente(m.juez, x, y0, 1, y0 - y);
      R(x - 9, y - 13, 18, 14, OUT); R(x - 8, y - 12, 16, 13, "#241a36"); R(x - 8, y - 12, 2, 13, "#3a2c52"); R(x - 2, y - 13, 5, 7, OUT); R(x - 1, y - 13, 1, 6, B); R(x + 1, y - 13, 1, 6, B); // toga con su babero blanco
      R(x - 8, y - 27, 16, 5, OUT); R(x - 7, y - 26, 14, 4, B); R(x - 6, y - 26, 12, 1, "#ffffff"); for (let i = -6; i < 7; i += 3) R(x + i, y - 24, 1, 2, B2);
      for (const s of [-1, 1]) { const a = s < 0 ? x - 10 : x + 7; R(a, y - 24, 4, 13, OUT); R(a + (s < 0 ? 1 : 0), y - 23, 3, 11, B); for (let j = 0; j < 4; j++) R(a + (s < 0 ? 1 : 0), y - 21 + j * 3, 3, 1, B2); } }
    estrado(q, m, t);
    m.guardias.forEach((p, i) => { const [x, y] = J_.guardias[i]; gente(p, x, y, i ? -1 : 1); const lx = x + (i ? -9 : 8); R(lx, y - 30, 2, 30, OUT); R(lx, y - 30, 1, 29, "#8a5a34"); R(lx - 1, y - 35, 4, 6, OUT); R(lx, y - 34, 2, 4, "#c3cbe0"); }); // con su lanza
    // el banquillo
    const [bx, by, bw] = J_.banquillo, PM = window.PlanetaMotor;
    if (m.perros.length && PM?.spritePerro) m.perros.forEach((p, i) => { const S = PM.spritePerro(p.raza, "sienta", Math.floor(t * 2.2 + i) % 2), x = bx + (i ? bw - 16 : 16), y = by + 7, ang = vivoG("ladea") ? 0.3 * Math.max(-1, Math.min(1, Math.sin(tl * 1.15 + i * 1.4) * 2.4)) : 0, k = 0.92;
      R(x - 9, y, 18, 2, SOMBRA); perroJuicio(q, S, x, y, k, Boolean(i), ang, m.pruebas === "bocadillos");
      if (vivoG("migas")) for (let j = 0; j < 3; j++) { const f = (tl * 0.55 + j / 3 + i * 0.4) % 1, sx = x + (i ? -1 : 1) * (9 + j) * k; g.globalAlpha = Math.min(1, (1 - f) * 2); R(Math.round(sx + Math.sin(f * 6 + j) * 1.2), Math.round(y - 14 * k + f * 13), 1, 1, j % 2 ? "#c8903c" : "#8a5a24"); } g.globalAlpha = 1; });
    m.acusados.forEach((p, i) => gente(p, bx + bw / 2 + (i - (m.acusados.length - 1) / 2) * 20, by + 8, 1));
    // el Emperador, de abogado defensor (son sus perros): junto a la mesa de la defensa
    if (m.emperadorJ && PM?.spriteEmperador) { const S = PM.spriteEmperador(m.era, PM.equipoEmp?.({}) || 0, Math.floor(t * 1.6) % 2), k = 0.4, x = 26, y = 121; R(x - 13, y - 1, 26, 3, SOMBRA); g.imageSmoothingEnabled = false; g.drawImage(S.cv, Math.round(x - S.ax * k), Math.round(y - (S.ay - 1) * k), S.cv.width * k, S.cv.height * k); }
    // el público, fila a fila (los de delante tapan a los de detrás), y sus bancos por delante de cada fila
    J_.bancos.forEach(([x, y], b) => { for (let i = 0; i < 3; i++) { const p = m.publico[b * 3 + i]; if (!p) continue; const n = b * 3 + i, mur = vivoG("murmullo"), sube = mur && Math.sin(tl * 3.1 + n * 1.7) > 0.72 ? 1 : 0, px = x + 8 + i * 16; gente(p, px, y + 7, x < 60 ? 1 : -1, sube);
        if (mur && (Math.floor(tl / 1.3 + n * 0.37) + n) % 5 === 0) { const yy = y - 22; R(px + 3, yy, 11, 7, OUT); R(px + 4, yy + 1, 9, 5, "#ffffff"); R(px + 5, yy + 7, 2, 1, OUT); R(px + 5, yy + 6, 2, 1, "#ffffff"); for (let k = 0; k < 3; k++) R(px + 6 + k * 2 + (k ? 0 : 0), yy + 3, 1, 1, OUT); } } banco(q, x, y); });
    if (!m.juicio) { // lo que dice el cartel
      const [x, y, w] = J_.cartel, cx = x + w / 2, cabe = (txt, peso, tam, ancho) => { g.font = `${peso} ${tam}px system-ui,sans-serif`; while (g.measureText(txt).width > ancho && tam > 3) g.font = `${peso} ${tam -= 0.5}px system-ui,sans-serif`; }; g.textAlign = "center"; g.textBaseline = "alphabetic";
      cabe(m.cartel[0], 900, 8, w - 8); g.fillStyle = "#a81c34"; g.fillText(m.cartel[0], cx, y + 11); cabe(m.cartel[1], 700, 5, w - 8); g.fillStyle = "#3a2a1a"; g.fillText(m.cartel[1], cx, y + 17);
      R(x + 6, y + 19, w - 12, 1, "#c8b890"); cabe("PRÓXIMO JUICIO", 800, 4.5, w - 8); g.fillStyle = "#6a5a48"; g.fillText("PRÓXIMO JUICIO", cx, y + 24); const f = m.proximo ? diaMes(m.proximo.t0).toUpperCase() : "YA SE VERÁ"; cabe(f, 900, 7.5, w - 8); g.fillStyle = "#1c1428"; g.fillText(f, cx, y + 31); g.textAlign = "start"; }
    if (m.luz === "dia" && m.tono !== "serio") { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.055 + 0.012 * Math.sin(t * 0.8); g.fillStyle = "#fff0b0"; for (const [x, s] of [[22, 1], [112, -1]]) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 18, 40); g.lineTo(x + 18 + s * 44, 150); g.lineTo(x + s * 30, 150); g.closePath(); g.fill(); } g.restore(); // el sol entra por los ventanales
      for (let i = 0; i < 8; i++) { const f = (t * 0.05 + i / 8) % 1, x = 24 + ((i * 37) % 104), y = 60 + ((i * 53) % 70) - f * 14; g.globalAlpha = Math.sin(f * 3.14159) * 0.7; R(Math.round(x + Math.sin(t * 0.6 + i) * 3), Math.round(y), 1, 1, "#fff6c0"); } g.globalAlpha = 1; } // motas de polvo al sol
  }
  // después de la penumbra: la lluvia en los cristales, el relámpago y las sombras largas del juicio serio
  function despuesJuicio(q, m, t) { if (!m.lluvia) return; const { R } = q, g = q.ctx, rayo = (() => { const c = t % 9.5; return c > 6 && c < 6.12 ? 1 : c > 6.25 && c < 6.5 ? 0.6 * (1 - (c - 6.25) / 0.25) : 0; })();
    for (const x of [20, 110]) { if (rayo) { g.globalAlpha = rayo * 0.85; R(x + 2, 14, 18, 24, "#dfe8ff"); g.globalAlpha = 1; } for (let i = 0; i < 9; i++) { const f = (t * 1.9 + i * 0.37) % 1, a = x + 3 + ((i * 7) % 16), b = 14 + Math.floor(f * 21); R(a, b, 1, 3, "rgba(190,210,255,.75)"); } for (let i = 0; i < 3; i++) { const f = (t * 0.22 + i / 3) % 1; R(x + 5 + i * 6, 15 + Math.floor(f * 21), 1, 1, "#dfe8ff"); } }
    g.save(); g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.34; g.fillStyle = "#1a1438"; for (const [x, s] of [[7, 1], [135, -1]]) { g.beginPath(); g.moveTo(x, 76); g.lineTo(x + 10, 76); g.lineTo(x + 10 + s * 26, SY); g.lineTo(x + s * 14, SY); g.closePath(); g.fill(); } g.restore(); // las columnas alargan su sombra
    if (rayo) { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = rayo * 0.16; g.fillStyle = "#bfd0ff"; g.fillRect(0, 0, RW, RH); g.restore(); } }
  const lucesJuicio = (m) => (m.tono === "serio" ? [{ x: 44, y: 62, r: 30, c: "#ffb86a", a: 0.55, fl: 1 }, { x: 108, y: 62, r: 30, c: "#ffb86a", a: 0.55, fl: 1 }, { x: 76, y: 54, r: 22, c: "#ffd8a0", a: 0.3, fl: 0 }, { x: 76, y: 106, r: 36, c: "#bfd0ff", a: 0.22, fl: 0 }, { x: 49, y: 28, r: 20, c: "#ff9a3f", a: 0.4, fl: 1 }, { x: 103, y: 28, r: 20, c: "#ff9a3f", a: 0.4, fl: 1 }, { x: 31, y: 26, r: 24, c: "#8aa0ff", a: 0.32, fl: 0 }, { x: 121, y: 26, r: 24, c: "#8aa0ff", a: 0.32, fl: 0 }]
    : [{ x: 44, y: 62, r: 36, c: "#ffb86a", a: 0.5, fl: 1 }, { x: 108, y: 62, r: 36, c: "#ffb86a", a: 0.5, fl: 1 }, { x: 49, y: 28, r: 34, c: "#ff9a3f", a: 0.5, fl: 1 }, { x: 103, y: 28, r: 34, c: "#ff9a3f", a: 0.5, fl: 1 }, { x: 76, y: 120, r: 60, c: "#ffd23f", a: 0.2, fl: 0 }]);
  // para las pruebas: lo que ocupa el suelo (nada se pisa) → [x, y, w, h, nombre]
  function huecosJuicio(m) { const H = [[J_.tarima[0] - 4, J_.tarima[1], J_.tarima[2] + 8, J_.tarima[3], "tarima"], [J_.banquillo[0], J_.banquillo[1] - 16, J_.banquillo[2], 30, "banquillo"], [...J_.pruebas, "mesa de pruebas"], [...J_.defensa, "mesa de la defensa"], ...J_.bancos.map(([x, y], i) => [x - 1, y - 6, 50, 17, "banco " + (i + 1)]), ...J_.guardias.map(([x, y], i) => [x - 9, y - 6, 18, 7, "guardia " + (i + 1)])];
    return m?.emperadorJ ? H.filter((h) => h[4] !== "mesa de la defensa").concat([[10, 106, 32, 17, "Emperador"]]) : H; }

  // ── qué se pinta en cada tipo de cuarto ──
  const ESCENA = {
    casa: { fondo: fondoCasa, vivo: vivoCasa, luces: lucesCasa }, obra: { fondo: fondoObra, vivo: vivoObra, luces: () => [{ x: 76, y: 110, r: 70, c: "#8aa0ff", a: 0.18, fl: 0 }] }, libre: { fondo: fondoLibre, vivo: vivoLibre, luces: () => [] },
    trono: { fondo: fondoTrono, vivo: vivoTrono, luces: lucesTrono }, tesoro: { fondo: fondoTesoro, vivo: vivoTesoro, luces: lucesTesoro }, salon: { fondo: fondoSalon, vivo: vivoSalon, luces: lucesSalon },
    juicio: { fondo: fondoJuicio, vivo: vivoJuicio, luces: lucesJuicio, despues: despuesJuicio }, // ⚖️
  };
  // pinta(ctx, m, t, S, { motor, p }): el cuarto entero en ctx, a S píxeles por punto. Lo quieto se guarda en m._f y solo se copia.
  function pinta(ctx, m, t, S, env = {}) {
    const E0 = ESCENA[m.tipo] || ESCENA.casa, id = S + "|" + m.luz;
    if (!m._f || m._id !== id) { const c = document.createElement("canvas"); c.width = RW * S; c.height = RH * S; const g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.setTransform(S, 0, 0, S, 0, 0); E0.fondo(pincel(g), m); m._f = c; m._id = id; m._luces = E0.luces(m); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(m._f, 0, 0); ctx.setTransform(S, 0, 0, S, 0, 0); const q = pincel(ctx);
    E0.vivo(q, m, t);
    if (m.tipo === "trono") emperador(q, m, t); else if (m.tipo === "salon") perros(q, m, t); else if (m.tipo === "casa" || m.tipo === "obra") { if (m.dentro) persona(q, m, t, env.motor, env.p, m.tipo === "obra" ? [66, 146, 1, 0] : env.pos); if (m.tipo === "casa") mascota(q, m, t); }
    noche(q, m, t, m._luces); if (E0.despues) E0.despues(q, m, t); ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ── quién vive dónde, y dónde anda ahora ──
  const horaDe = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  const secreto = () => { const S = window.PLANETA_SECRETO; return S && Date.now() < Date.parse(S.hasta) ? S : null; };
  function dondeAnda(motor, datos, p) { let l = motor.lugarDe?.(p.x, p.y) || ""; const S = secreto(); if (S && l === motor.LUGARES?.[S.lugar]?.nombre) l = "";
    let t = String(p.tarea || ""); if ((/alien|invas|nave/i.test(t) && S) || (/traidor|traici/i.test(t) && !datos?.traidor)) t = ""; // lo que aún es secreto no se cuenta aquí
    return { lugar: l, hace: p.estado === "anda" ? t || "va de un sitio a otro" : t || "descansa" }; }
  const casaDe = (motor, p) => motor.obras.find((o) => o.dueno === p.nombre) || motor.obras.find((o) => o.piso && o.vecinos?.includes(p.nombre)) || null;
  function enCasa(motor, p) { if (p.enCama) return true; if (!p.casa || p.oculto) return false; let dx = Math.abs(p.x - p.casa[0]); if (dx > motor.PW / 2) dx = motor.PW - dx; return Math.hypot(dx, p.y - p.casa[1]) < 18; }
  const NOTAS = {
    fuera: ["Ha dejado una nota en la puerta: «Vuelvo en cinco minutos». No pone de qué día.", "La cama está sin hacer. Aquí no ha entrado nadie y nadie ha visto nada.", "El felpudo dice «Bienvenido», pero no hay nadie para decirlo.", "Hay una taza a medias. Lleva ahí lo suyo.", "Sus cosas siguen aquí, así que piensa volver. Buena señal.", "La casa aprovecha para descansar de sus cosas."],
    dentro: ["Tiene visita y no ha recogido. Normal: nadie avisó.", "Te ha visto entrar y hace como que estaba ordenando.", "Dice que pases, pero que no toques nada.", "Está en casa. Hoy el planeta puede esperar."],
    duerme: ["Chsss. Duerme. Entra de puntillas y no toques la colcha.", "Ronca un poquito. Que no salga de aquí.", "Duerme como un tronco. Mañana toca planeta."],
    obra: ["Aún no hay sofá, pero ya se sabe dónde irá.", "De momento es todo terraza.", "Se construye de 9:00 a 20:00. La siesta no cuenta como obra."],
  };
  const fraseDe = (lista, clave) => lista[h32(clave + "|" + new Date().getHours()) % lista.length];
  const NIVEL_TXT = ["", "Recién estrenada: lo justo para dormir", "Ya tiene alfombra y cortinas", "Bien puesta: armario, cuadros y plantas", "Casa de categoría", "Casa de leyenda"];
  const PM = () => window.PlanetaMotor;
  // de lo que se ha tocado a lo que hay que enseñar: { m (el cuarto), titulo, sub, nota, chips, p, lista (portero de unos pisos) }
  function resolver({ motor, datos, persona: per, cosa, sala }) {
    const hora = horaDe();
    const palacio = (cual) => { const era = motor.nivel?.() ?? 2, base = { clave: "palacio", era, luz: luzDe(hora), hora, palacio: true }, n = (datos?.habitantes || []).length;
      if (cual === "tesoro") { const mon = Math.max(0, (datos?.tesoro?.monedas || 0) - (datos?.tesoro?.gastado || 0)); return { m: { ...base, tipo: "tesoro", monedas: mon }, titulo: "Tesoro Imperial", sub: `${mon.toLocaleString("es-ES")} ${mon === 1 ? "moneda" : "monedas"}`, nota: mon ? "Cada «me gusta» en un vídeo es una moneda, y aquí están todas. Contadas. Dos veces." : "Ni una moneda. El ratón dice que él no ha sido.", chips: [datos?.tesoro?.gastado ? `Ya gastadas: ${datos.tesoro.gastado}` : "", "Al llenarse, se construye también lo que perdió una votación"] }; }
      if (cual === "salon") { const P = (motor.PERROS || []).map((d) => ({ raza: d.raza, nombre: d.nombre || (d.i ? "Border collie" : "Sabueso"), duerme: /duerme|tumbado/.test(d.hace) || d.pose === "duerme" })), dur = P.filter((d) => d.duerme).length;
        return { m: { ...base, tipo: "salon", perros: P }, titulo: "Salón de la chimenea", sub: P.map((d) => d.nombre).join(" y ") || "El rincón de los perros", nota: !P.length ? "El fuego está encendido y los cojines, calientes." : dur === P.length ? "Duermen junto al fuego. Si sueñan, sueñan con huesos imperiales." : dur ? "Uno duerme y el otro vigila con un ojo abierto." : "Ahora mismo están de guardia, pero pasan por aquí cada dos por tres a mirar los cojines.", chips: ["Sus cojines no se tocan", "El retrato lo eligió el Emperador"] }; }
      if (cual === "juicio") { const J = salaJuicio({ motor, datos, hora }); return { m: { ...base, ...J.m }, titulo: "Sala de juicios", sub: J.sub, nota: J.nota, chips: J.chips }; } // ⚖️
      const E = motor.gente.find((g) => g.id === "emperador"), P0 = motor.LUGARES.palacio; let esta = false; if (E && !E.oculto) { let dx = Math.abs(E.x - P0.x); if (dx > motor.PW / 2) dx = motor.PW - dx; esta = Math.hypot(dx, E.y - P0.y) < 130; }
      const d = E && !esta ? dondeAnda(motor, datos, E) : null;
      return { m: { ...base, tipo: "trono", emperador: esta, equipo: PM()?.equipoEmp?.(datos || {}) || 0 }, titulo: "Sala del trono", sub: "Palacio del Emperador", nota: esta ? "El Emperador recibe. Se entra sin llamar, pero con respeto." : `El trono está vacío: el Emperador ha salido${d?.lugar ? ` (${d.lugar})` : ""}. Sentarse no está prohibido. Tampoco permitido.`, chips: [ERAS[era].n, `${n.toLocaleString("es-ES")} vecinos`] }; };
    if (sala) return { ...palacio(sala), salas: true, sala };
    if (per?.id === "emperador" || (cosa && /^🏰/u.test(cosa.titulo))) return { ...palacio("trono"), salas: true, sala: "trono" };
    if (cosa && /^💰/u.test(cosa.titulo)) return { ...palacio("tesoro"), salas: true, sala: "tesoro" };
    if (cosa && /^🐕/u.test(cosa.titulo)) return { ...palacio("salon"), salas: true, sala: "salon" };
    let obra = null, p = per || null;
    if (p) obra = casaDe(motor, p);
    else if (cosa) { let md = 40; for (const o of motor.obras) { if (!(o.dueno || o.piso || /^(casa|tienda|bloque)_(dia|noche)/.test(o.tipo))) continue; let dx = Math.abs(o.x - cosa.x); if (dx > motor.PW / 2) dx = motor.PW - dx; const d = dx + Math.min(Math.abs(o.y - 14 - cosa.y), Math.abs(o.y - 30 - cosa.y)); if (d < md) { md = d; obra = o; } }
      if (obra?.dueno) p = motor.gente.find((g) => g.apuntado && g.nombre === obra.dueno) || null; }
    if (obra?.piso && !p) { // unos pisos: el portero, con un timbre por vecino
      if (obra.vecinos?.length) return { lista: obra.vecinos.slice(), titulo: `Edificio de pisos`, sub: `${obra.vecinos.length} ${obra.vecinos.length === 1 ? "vecino" : "vecinos"}`, nota: "Toca un timbre para subir a su piso. El ascensor está por inventar." };
      if (obra.libre) return { m: { ...modelo({ obra, datos, motor, hora }), tipo: "libre" }, titulo: "Piso libre", sub: "Todavía no vive nadie", nota: "Puede ser tuyo: comenta ME APUNTO en un vídeo.", libre: true };
      return { m: { ...modelo({ obra, datos, motor, hora }), tipo: "obra", fase: 2 }, titulo: "Pisos en obras", sub: obra.para?.length ? `Para ${obra.para.length} vecinos` : "", nota: "Se mudan cuando esté terminado, ni un día antes. " + fraseDe(NOTAS.obra, "pisos") };
    }
    if (!obra && !p) return null;
    if (!p) return { m: { ...modelo({ obra, datos, motor, hora }), tipo: "libre" }, titulo: /^tienda/.test(obra.tipo) ? "Tienda libre" : /^bloque/.test(obra.tipo) ? "Piso libre" : "Casa libre", sub: "Todavía no tiene dueño", nota: "Puede ser tuya: comenta ME APUNTO en un vídeo y esta noche llegas en la nave.", libre: true };
    const m = modelo({ p, obra, datos, motor, hora }), D = dondeAnda(motor, datos, p), dentro = enCasa(motor, p), duerme = dentro && p.tarea === "duerme", rg = PM()?.RANGOS?.[p.rango || 0];
    const enObra = obra && /^(cimientos|casa_obra)$/.test(obra.tipo) ? (obra.tipo === "cimientos" ? 1 : 2) : obra?.piso && obra.st < 2 ? 2 : 0;
    m.dentro = dentro; m.duerme = duerme && !enObra; if (enObra) { m.tipo = "obra"; m.fase = enObra; m.trabaja = dentro && /constru|clava|sierra|mide|sube|martill|coloca|levanta/.test(p.tarea || ""); }
    const k = m.clave, nota = enObra ? (dentro && p.tarea === "duerme" ? (p.enCama ? "Duerme en su tienda, junto a la obra. " : "Duerme al raso, junto a su obra. ") : dentro ? `Está aquí, en plena obra: ${D.hace}. ` : `Hoy no hay nadie en la obra: ${D.hace}${D.lugar ? `, en ${D.lugar}` : ""}. `) + fraseDe(NOTAS.obra, k)
      : duerme ? fraseDe(NOTAS.duerme, k) : dentro ? `Está en casa${p.tarea && p.estado !== "anda" ? `: ${D.hace}` : ""}. ` + fraseDe(NOTAS.dentro, k) : `No está en casa: ahora mismo ${D.hace}${D.lugar ? `, en ${D.lugar}` : ""}. ` + fraseDe(NOTAS.fuera, k);
    const piso = obra?.piso ? (() => { const i = Math.max(0, obra.vecinos.indexOf(p.nombre)), porP = 2 * (obra.w || 1); return `Piso ${Math.floor(i / porP) + 1}.º ${"ABCDEFGH"[i % porP] || "A"}`; })() : "";
    return { m, p, titulo: `${obra?.piso ? "Piso" : "Casa"} de ${p.nombre}`, sub: p.rol || "Habitante", nota, propia: true,
      chips: [piso, enObra ? `En obras · día ${enObra} de 2` : NIVEL_TXT[m.nivelCasa], `${m.dias === 0 ? "Llegó hoy" : m.dias === 1 ? "Lleva 1 día" : `Lleva ${m.dias} días`} en el planeta`, rg ? `${rg[1]} ${rg[0]}` : "", m.eraN, m.mascota ? `🐾 ${m.mascota.mote || "Su mascota"}` : "", m.pareja ? `💞 Con ${p.amigo.nombre}` : "", enObra ? "" : "Crece con los días: vuelve mañana"].filter(Boolean) };
  }

  // ── la ventana: transición de fuera a dentro, el cuarto, la nota y los botones ──
  const CSS = `
    .pi-fondo { position: fixed; inset: 0; z-index: 1200; display: flex; justify-content: center; background: radial-gradient(120% 80% at 50% 30%, #1d1340 0, #0b0720 55%, #05030f 100%); color: #fff; font: 15px/1.4 system-ui, -apple-system, "Segoe UI", Ubuntu, sans-serif; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; touch-action: manipulation; clip-path: circle(150% at var(--ox, 50%) var(--oy, 50%)); animation: pi-abre .5s cubic-bezier(.3, .7, .2, 1); }
    .pi-fondo.cierra { animation: pi-cierra .3s ease-in forwards; }
    @keyframes pi-abre { from { clip-path: circle(0 at var(--ox, 50%) var(--oy, 50%)); } to { clip-path: circle(150% at var(--ox, 50%) var(--oy, 50%)); } }
    @keyframes pi-cierra { to { clip-path: circle(0 at var(--ox, 50%) var(--oy, 50%)); } }
    .pi-caja { width: min(100%, 600px); height: 100%; display: flex; flex-direction: column; padding: calc(8px + env(safe-area-inset-top, 0px)) calc(10px + env(safe-area-inset-right, 0px)) calc(10px + env(safe-area-inset-bottom, 0px)) calc(10px + env(safe-area-inset-left, 0px)); gap: 8px; box-sizing: border-box; }
    .pi-cab { display: flex; align-items: center; gap: 10px; flex: none; }
    .pi-b { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 48px; padding: 0 16px; border-radius: 14px; border: 2px solid rgba(255, 255, 255, .16); background: rgba(255, 255, 255, .09); color: #fff; font: inherit; font-weight: 800; cursor: pointer; white-space: nowrap; box-shadow: inset 0 2px 0 rgba(255, 255, 255, .1), inset 0 -3px 0 rgba(0, 0, 0, .35), 0 3px 0 rgba(0, 0, 0, .55); }
    .pi-b:active { transform: translateY(2px); box-shadow: inset 0 2px 0 rgba(255, 255, 255, .1), 0 1px 0 rgba(0, 0, 0, .55); }
    .pi-b.oro { background: linear-gradient(180deg, #ffd23f, #f0a81e); color: #241500; border-color: #2a1c00; box-shadow: inset 0 2px 0 rgba(255, 255, 255, .55), inset 0 -3px 0 rgba(120, 60, 0, .35), 0 3px 0 rgba(0, 0, 0, .6); }
    .pi-b.rojo { background: linear-gradient(180deg, #d2304a, #8f1730); border-color: #2a0610; }
    .pi-b:focus-visible { outline: 3px solid #ffd23f; outline-offset: 2px; }
    .pi-tit { min-width: 0; flex: 1; line-height: 1.2; } .pi-tit b { display: block; font-size: 18px; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-shadow: 0 2px 0 rgba(0, 0, 0, .6); } .pi-tit small { display: block; font-size: 13.5px; font-weight: 700; color: #ffd23f; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pi-escena { position: relative; flex: 1 1 auto; min-height: 120px; display: grid; place-items: center; overflow: hidden; margin: 0 -10px; }
    .pi-salas[hidden], .pi-lienzo[hidden] { display: none; }
    .pi-lienzo { display: block; image-rendering: pixelated; border-radius: 10px; border: 3px solid #ffd23f; box-shadow: 0 6px 0 rgba(0, 0, 0, .55), 0 24px 50px -18px #000; background: #1c1428; animation: pi-entra .55s cubic-bezier(.2, .8, .2, 1); cursor: pointer; }
    @keyframes pi-entra { from { transform: scale(.82); opacity: .2; } }
    .pi-salas { display: flex; gap: 6px; flex: none; } .pi-salas .pi-b { flex: 1; min-height: 44px; padding: 0 6px; font-size: 14px; border-radius: 12px; } .pi-salas .pi-b[aria-pressed="true"] { background: linear-gradient(180deg, #ffd23f, #f0a81e); color: #241500; border-color: #2a1c00; }
    .pi-pie { flex: none; display: grid; gap: 8px; max-height: 44%; overflow: auto; overscroll-behavior: contain; }
    .pi-nota { margin: 0; padding: 10px 12px; border-radius: 12px; background: rgba(255, 255, 255, .07); border: 2px solid rgba(255, 255, 255, .1); color: #f0ecff; font-size: 14.5px; line-height: 1.35; text-wrap: pretty; }
    .pi-chips { display: flex; flex-wrap: wrap; gap: 5px; } .pi-chips span { padding: 3px 9px; border-radius: 9px; background: rgba(255, 210, 63, .14); border: 1.5px solid rgba(255, 210, 63, .35); color: #ffe9a0; font-size: 12.5px; font-weight: 700; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pi-acc { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .pi-acc .solo { grid-column: 1 / -1; }
    .pi-timbres { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 12px; border-radius: 14px; background: linear-gradient(180deg, #8b93a8, #5a6278); border: 3px solid #1c1428; box-shadow: inset 0 2px 0 rgba(255, 255, 255, .35), 0 5px 0 rgba(0, 0, 0, .5); align-content: start; overflow: auto; max-height: 100%; width: min(100%, 420px); box-sizing: border-box; }
    .pi-timbres button { display: flex; align-items: center; gap: 8px; min-height: 46px; padding: 4px 10px; border-radius: 10px; border: 2px solid #1c1428; background: #f4f0e0; color: #1c1428; font: inherit; font-weight: 800; font-size: 13.5px; text-align: left; cursor: pointer; overflow: hidden; box-shadow: 0 2px 0 rgba(0, 0, 0, .4); } .pi-timbres button::before { content: ""; flex: none; width: 14px; height: 14px; border-radius: 50%; background: #ffd23f; border: 2px solid #1c1428; } .pi-timbres button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pi-foto { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; padding: 14px; background: rgba(5, 3, 15, .9); overflow: auto; } .pi-foto > div { width: min(100%, 380px); display: grid; gap: 10px; text-align: center; } .pi-foto img { width: 100%; border-radius: 14px; box-shadow: 0 5px 0 rgba(0, 0, 0, .5); display: block; } .pi-foto p { margin: 0; color: #cfc8ff; font-size: 13.5px; }
    @media (min-width: 900px) and (min-height: 560px) { .pi-caja { width: min(100%, 1040px); display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(280px, .75fr); grid-template-rows: auto minmax(0, 1fr) auto; column-gap: 18px; padding: 18px; } .pi-cab { grid-column: 1 / -1; } .pi-escena { grid-column: 1; grid-row: 2 / 4; margin: 0; } .pi-salas { grid-column: 2; grid-row: 2; align-self: end; } .pi-pie { grid-column: 2; grid-row: 3; max-height: none; align-content: start; } .pi-salas[hidden] + .pi-pie { grid-row: 2 / 4; align-content: center; } }
    @media (prefers-reduced-motion: reduce) { .pi-fondo, .pi-fondo.cierra, .pi-lienzo { animation: none !important; } }`;
  let hoja = null, abierta = null;
  const crea = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  function abrir(o) {
    cerrar(true); const R0 = resolver(o); if (!R0) return false;
    if (!hoja) { hoja = document.createElement("style"); hoja.textContent = CSS; document.head.appendChild(hoja); }
    const f = crea("div", "pi-fondo"); f.setAttribute("role", "dialog"); f.setAttribute("aria-modal", "true");
    const ox = o.origen ? o.origen.left + o.origen.width / 2 : innerWidth / 2, oy = o.origen ? o.origen.top + o.origen.height / 2 : innerHeight / 2; f.style.setProperty("--ox", ox + "px"); f.style.setProperty("--oy", oy + "px");
    const caja = crea("div", "pi-caja"), cab = crea("header", "pi-cab"), salir = crea("button", "pi-b", "← Salir"), tit = crea("div", "pi-tit"), tB = crea("b"), tS = crea("small"); salir.type = "button"; salir.setAttribute("aria-label", "Salir y volver al planeta"); tit.append(tB, tS); cab.append(salir, tit);
    const esc = crea("div", "pi-escena"), cv = crea("canvas", "pi-lienzo"), salas = crea("div", "pi-salas"), pie = crea("div", "pi-pie"), nota = crea("p", "pi-nota"), chips = crea("div", "pi-chips"), acc = crea("div", "pi-acc"); nota.setAttribute("role", "status");
    cv.setAttribute("role", "img"); esc.append(cv); pie.append(nota, chips, acc); caja.append(cab, esc, salas, pie); f.append(caja); document.body.append(f);
    const est = { f, o, R: null, raf: 0, t0: performance.now(), ult: 0, S: 0, antes: document.activeElement, timbres: null };
    const g = cv.getContext("2d");
    const medir = () => { const r = esc.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1), S = Math.max(1, Math.floor(Math.min((r.width - 6) * dpr / RW, (r.height - 16) * dpr / RH))); if (S !== est.S || cv.width !== RW * S) { est.S = S; cv.width = RW * S; cv.height = RH * S; cv.style.width = RW * S / dpr + "px"; cv.style.height = RH * S / dpr + "px"; } };
    const poner = (R1) => { est.R = R1; tB.textContent = R1.titulo; tS.textContent = R1.sub || ""; nota.textContent = R1.nota || ""; cv.setAttribute("aria-label", `${R1.titulo}. ${R1.nota || ""}`);
      chips.replaceChildren(...(R1.chips || []).filter(Boolean).map((c) => crea("span", "", c)));
      salas.replaceChildren(); salas.hidden = !R1.salas; if (R1.salas) for (const [k, n] of [["trono", "👑 Trono"], ["tesoro", "💰 Tesoro"], ["salon", "🔥 Chimenea"], ["juicio", "⚖️ Juicios"]]) { const b = crea("button", "pi-b", n); b.type = "button"; b.setAttribute("aria-pressed", String(R1.sala === k)); b.addEventListener("click", () => { poner(resolver({ ...o, persona: null, cosa: null, sala: k })); cv.style.animation = "none"; void cv.offsetWidth; cv.style.animation = ""; }); salas.append(b); }
      acc.replaceChildren(); est.timbres?.remove(); est.timbres = null; cv.hidden = Boolean(R1.lista);
      if (R1.lista) { const T = crea("div", "pi-timbres"); for (const nom of R1.lista) { const b = crea("button"), s = crea("span", "", nom); b.type = "button"; b.append(s); b.addEventListener("click", () => { const p = o.motor.gente.find((x) => x.apuntado && x.nombre === nom); if (p) poner(resolver({ ...o, persona: p, cosa: null })); }); T.append(b); } esc.append(T); est.timbres = T; }
      if (R1.propia && R1.m.tipo === "casa") { const b = crea("button", "pi-b oro", "📤 Compartir mi casa"); b.type = "button"; b.addEventListener("click", () => foto(est)); acc.append(b); }
      if (R1.libre || (R1.m && R1.m.tipo === "obra" && !R1.p)) { const b = crea("button", "pi-b rojo", "📋 Copiar «ME APUNTO»"); b.type = "button"; b.addEventListener("click", () => { const ok = () => { b.textContent = "✅ Copiado: pégalo en un vídeo"; }; try { navigator.clipboard.writeText("ME APUNTO").then(ok, () => { b.textContent = "Escribe ME APUNTO en un vídeo"; }); } catch { b.textContent = "Escribe ME APUNTO en un vídeo"; } }); acc.append(b); }
      const s2 = crea("button", "pi-b" + (acc.children.length ? "" : " solo"), "🚪 Salir"); s2.type = "button"; s2.addEventListener("click", () => cerrar()); acc.append(s2); medir(); };
    const bucle = (ahora) => { est.raf = requestAnimationFrame(bucle); if (ahora - est.ult < 60 || document.hidden) return; est.ult = ahora; const R1 = est.R; if (!R1?.m || cv.hidden) return; const t = (ahora - est.t0) / 1000;
      if (R1.p && R1.m.tipo !== "trono" && Math.floor(t / 4) !== est.rev) { est.rev = Math.floor(t / 4); const d = enCasa(o.motor, R1.p), z = d && R1.p.tarea === "duerme" && R1.m.tipo === "casa"; if (d !== R1.m.dentro || z !== R1.m.duerme) poner(resolver({ ...o, persona: R1.p, cosa: null })); } // si llega a casa (o se va) mientras miras, se ve
      try { pinta(g, est.R.m, t, est.S, { motor: o.motor, p: est.R.p }); } catch (e) { cancelAnimationFrame(est.raf); nota.textContent = "No se ha podido pintar este cuarto. Sal y prueba otra vez."; console.error(e); return; }
      const ab = Math.min(1, t / 0.7); if (ab < 1) { const W = cv.width, H = cv.height, u = 1 - (1 - ab) ** 3; g.fillStyle = "#120c20"; g.fillRect(0, 0, W / 2 * (1 - u), H); g.fillRect(W - W / 2 * (1 - u), 0, W / 2 * (1 - u), H); g.fillStyle = "#ffd23f"; g.fillRect(W / 2 * (1 - u) - 3 * est.S, 0, 3 * est.S, H); g.fillRect(W - W / 2 * (1 - u), 0, 3 * est.S, H); } }; // las dos hojas de la puerta, abriéndose
    const tecla = (e) => { if (e.key === "Escape") { if (est.fotoEl) { est.fotoEl.remove(); est.fotoEl = null; } else cerrar(); } };
    est.quitar = () => { cancelAnimationFrame(est.raf); removeEventListener("keydown", tecla); removeEventListener("resize", medir); };
    salir.addEventListener("click", () => cerrar()); addEventListener("keydown", tecla); addEventListener("resize", medir);
    cv.addEventListener("click", (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * RW, y = (e.clientY - r.top) / r.height * RH; if (y > SY - 12 && x > 54 && x < 98) cerrar(); }); // tocar la puerta también sale
    abierta = est; poner(R0); est.raf = requestAnimationFrame(bucle); salir.focus({ preventScroll: true }); return true;
  }
  function cerrar(ya) { const e = abierta; if (!e) return; abierta = null; e.quitar(); const fin = () => { e.f.remove(); try { e.antes?.focus?.({ preventScroll: true }); } catch {} }; if (ya === true || matchMedia("(prefers-reduced-motion: reduce)").matches) return fin(); e.f.classList.add("cierra"); setTimeout(fin, 300); }

  // ── 📤 «Compartir mi casa»: imagen vertical 1080×1920 (historia) con el cuarto, su nombre, su @ y la dirección ──
  function tarjeta({ m, p, motor }) {
    const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
    const fondo = g.createLinearGradient(0, 0, 0, H); fondo.addColorStop(0, "#22114a"); fondo.addColorStop(0.55, "#0d0724"); fondo.addColorStop(1, "#05030f"); g.fillStyle = fondo; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 190; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y = (Math.sin(i * 53.3) * 0.5 + 0.5) * H; g.globalAlpha = 0.2 + 0.6 * ((i * 37) % 10) / 10; g.fillStyle = i % 9 ? "#fff" : "#ffd23f"; g.fillRect(Math.round(x / 4) * 4, Math.round(y / 4) * 4, i % 7 ? 4 : 8, i % 7 ? 4 : 8); }
    g.globalAlpha = 1; g.textAlign = "center"; g.textBaseline = "alphabetic";
    const F = (peso, t) => `${peso} ${t}px Ubuntu, system-ui, -apple-system, "Segoe UI", sans-serif`;
    const caja = (x, y, w, h, r, color, sombra = 10) => { g.fillStyle = "rgba(0,0,0,.55)"; g.beginPath(); g.roundRect(x, y + sombra, w, h, r); g.fill(); g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(x, y, w, 6); g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(x, y + h - 8, w, 8); g.restore(); };
    const relieve = (txt, x, y, color, hondo = 6) => { g.fillStyle = "rgba(0,0,0,.6)"; g.fillText(txt, x, y + hondo); g.fillStyle = color; g.fillText(txt, x, y); };
    const cabe = (txt, peso, t, ancho, min = 30) => { g.font = F(peso, t); while (g.measureText(txt).width > ancho && t > min) g.font = F(peso, t -= 2); return t; };
    // todo lo que hay que leer va entre y≈250 y y≈1700 (lo demás lo tapa Instagram en una historia)
    g.font = F(900, 40); g.fillStyle = "#ffd23f"; g.fillText("🪐  PLANETA DESDE CERO", W / 2, 272);
    g.font = F(900, 66); relieve("ASÍ ES MI CASA", W / 2, 350, "#ffffff");
    const S = 5, X = (W - RW * S) / 2, Y = 392, foto = document.createElement("canvas"); foto.width = RW * S; foto.height = RH * S;
    const m2 = { ...m, dentro: true, duerme: false, _f: null, _id: null }; pinta(foto.getContext("2d"), m2, 3.2, S, { motor, p, pos: [76, 140, 1, 0] });
    caja(X - 14, Y - 14, RW * S + 28, RH * S + 28, 30, "#ffd23f", 14); g.save(); g.beginPath(); g.roundRect(X, Y, RW * S, RH * S, 18); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(foto, X, Y); g.restore();
    let y = Y + RH * S + 96; const usuario = p.usuario ? "@" + p.usuario : "", quien = usuario && String(p.nombre).replace(/^@/, "").toLowerCase() !== p.usuario ? `${p.nombre}  ·  ${usuario}` : String(p.nombre);
    cabe(quien, 900, 62, W - 120, 34); relieve(quien, W / 2, y, "#ffffff", 5);
    const rol = String(p.rol || "Habitante"), linea = `${rol}  ·  ${m.dias === 0 ? "recién llegado al planeta" : m.dias === 1 ? "1 día en el planeta" : `${m.dias} días en el planeta`}`; y += 58; cabe(linea, 700, 36, W - 120, 22); g.fillStyle = "#cfc8ff"; g.fillText(linea, W / 2, y);
    caja(70, 1500, W - 140, 104, 30, "#d2304a", 12); g.font = F(900, 46); g.fillStyle = "#ffffff"; g.fillText("¿Te vienes? Comenta ME APUNTO", W / 2, 1568);
    caja(210, 1636, W - 420, 92, 46, "#f4f1ff", 8); g.font = F(900, 44); g.fillStyle = "#2a1b63"; g.fillText(`🔗 ${WEB}`, W / 2, 1698);
    g.font = F(800, 34); g.fillStyle = "#ffd23f"; g.globalAlpha = 0.85; g.fillText("@planetadesdecero", W / 2, 1800); g.globalAlpha = 1;
    return cv;
  }
  function foto(est) { // se enseña la imagen y se deja el archivo ya hecho: el iPhone solo abre «compartir» dentro del mismo toque
    const { R: R1, o } = est; let cv; try { cv = tarjeta({ m: R1.m, p: R1.p, motor: o.motor }); } catch (e) { console.error(e); return; }
    const u = String(R1.p.usuario || R1.p.nombre).toLowerCase().replace(/[^a-z0-9._-]/g, "") || "vecino", nombre = `mi-casa-${u}.png`, url = cv.toDataURL("image/png");
    const capa = crea("div", "pi-foto"), d = crea("div"), img = crea("img"), acc = crea("div", "pi-acc"), bC = crea("button", "pi-b oro", "📤 Compartir"), bD = crea("button", "pi-b", "⬇️ Descargar"), bX = crea("button", "pi-b solo", "Volver a la casa"), nota = crea("p", "", "Súbela a tus historias y menciona a @planetadesdecero 🪐");
    img.alt = `La casa de ${R1.p.nombre}`; img.src = url; for (const b of [bC, bD, bX]) b.type = "button"; acc.append(bC, bD, bX); d.append(img, acc, nota); capa.append(d); est.f.querySelector(".pi-caja").append(capa); est.fotoEl = capa;
    let archivo = null, blobUrl = null; try { cv.toBlob((b) => { if (!b) return; try { archivo = new File([b], nombre, { type: "image/png" }); } catch {} try { blobUrl = URL.createObjectURL(b); } catch {} }, "image/png"); } catch {}
    const bajar = () => { const l = document.createElement("a"); l.href = blobUrl || url; l.download = nombre; l.rel = "noopener"; document.body.appendChild(l); l.click(); l.remove(); nota.textContent = "Guardada en tus descargas. En el iPhone también puedes dejar el dedo sobre la imagen y elegir «Guardar en Fotos»."; };
    bD.addEventListener("click", bajar); bX.addEventListener("click", () => { capa.remove(); est.fotoEl = null; if (blobUrl) URL.revokeObjectURL(blobUrl); });
    bC.addEventListener("click", () => { let puede = false; try { puede = Boolean(archivo && navigator.share && navigator.canShare?.({ files: [archivo] })); } catch {} if (!puede) return bajar();
      const txt = `Así es mi casa en el Planeta desde Cero 🪐 @planetadesdecero · https://${WEB}/?yo=${encodeURIComponent(u)}`; try { navigator.share({ files: [archivo], text: txt }).catch((err) => { if (err?.name !== "AbortError") bajar(); }); } catch { bajar(); } });
  }

  window.PlanetaInterior = { juicio: (o) => { const J = salaJuicio(o), era = o.era ?? o.motor?.nivel?.() ?? 2; return { ...J, m: { clave: "palacio", era, luz: luzDe(o.hora ?? 12), hora: o.hora ?? 12, palacio: true, ...J.m } }; }, juiciosDe, huecosJuicio, abrir, cerrar, get abierto() { return Boolean(abierta); }, resolver, modelo, huecos, pinta, tarjeta, RW, RH, OFICIOS: Object.keys(OFICIO), DE_OFICIO, PAPELES: Object.keys(PAPEL), DE_PAPEL, ERAS: ERAS.map((e) => e.n) };
})();
