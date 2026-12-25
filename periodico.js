// 📰 «El Píxel Imperial»: el periódico diario del planeta, en la web pública (planetadesdecero.com).
//  · Un botón pequeño en la cabecera (📰; con un punto rojo si hay edición sin leer). Enlace directo: ?periodico=<día>.
//  · La edición del día llega escrita por el turno (periodico/dia-N.json: turno/herramientas/planeta-periodico.mjs) y solo
//    existe en la web desde las 23:00; aquí no se calcula ninguna noticia. La hemeroteca son los días anteriores.
//  · La foto de portada la dibuja el motor del planeta (el que ya está en pantalla) y se pasa a tinta sobre papel.
//  · «Compartir la portada»: imagen vertical 1080×1920 para historias.
//  · Nombres y papeles vienen de comentarios de desconocidos: se escriben SIEMPRE como texto (textContent / fillText), nunca como HTML.
(() => {
  const WEB = "planetadesdecero.com", TINTA = "#2b2118", PAPEL = "#eadfc4";
  let indice = null, motor = null, abierta = null, cerrar = null; const ediciones = new Map();
  const pide = (f) => fetch(`periodico/${f}?v=${Math.floor(Date.now() / 6e4)}`).then((r) => { if (!r.ok) throw new Error("sin periódico"); return r.json(); });
  const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} return null; };
  const el = (tag, clase, texto) => { const e = document.createElement(tag); if (clase) e.className = clase; if (texto != null) e.textContent = texto; return e; };
  const lienzo = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const llano = (t, E) => String(t || "").replace(/\{(\d+)\}/g, (_, i) => (E.q[i] ? E.q[i][0] : ""));

  // ── el papel: un trozo de grano en píxeles que se repite (se hace una vez) ──
  let papelURL = null, papelCv = null;
  function papel() {
    if (papelCv) return papelCv; const N = 96, c = lienzo(N, N), g = c.getContext("2d"), d = g.createImageData(N, N); let s = 20261220; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N * N; i++) { const v = (r() - 0.5) * 16 + (r() < 0.04 ? -14 : 0); d.data[i * 4] = 234 + v; d.data[i * 4 + 1] = 223 + v; d.data[i * 4 + 2] = 196 + v * 1.2; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
    for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? "rgba(120,96,60,.16)" : "rgba(255,250,235,.35)"; const x = Math.floor(r() * N), y = Math.floor(r() * N), w = 2 + Math.floor(r() * 7); g.fillRect(x, y, r() < 0.5 ? w : 1, r() < 0.5 ? 1 : 1); }
    papelCv = c; try { papelURL = c.toDataURL("image/png"); } catch {} return c;
  }
  // un rótulo en píxeles: se escribe pequeño, se deja en blanco o negro (sin grises) y se amplía sin suavizar
  function rotulo(texto, alto, color = TINTA, fuente = "900 {a}px Georgia, 'Times New Roman', serif") {
    const t = lienzo(8, 8).getContext("2d"); t.font = fuente.replace("{a}", alto); const w = Math.ceil(t.measureText(texto).width) + 4, c = lienzo(w, Math.ceil(alto * 1.3)), g = c.getContext("2d");
    g.font = t.font; g.textBaseline = "alphabetic"; g.fillStyle = "#000"; g.fillText(texto, 2, alto);
    const d = g.getImageData(0, 0, c.width, c.height), [R, G, B] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    for (let i = 0; i < d.data.length; i += 4) { const a = d.data[i + 3] > 105; d.data[i] = R; d.data[i + 1] = G; d.data[i + 2] = B; d.data[i + 3] = a ? 255 : 0; }
    g.putImageData(d, 0, 0); return c;
  }

  // ── la foto de portada: el motor dibuja el sitio y se imprime en tinta sobre papel (trama de puntos, 5 tonos) ──
  async function elMotor() {
    if (motor) return motor;
    for (let i = 0; i < 80 && !window.PlanetaVista?.motor; i++) await new Promise((ok) => setTimeout(ok, 100));
    if (window.PlanetaVista?.motor) return (motor = window.PlanetaVista.motor);
    const d = await App.api(); motor = PlanetaMotor.crear({ estado: d, semilla: d.semilla || 20261220 }); motor.irA?.(8); return motor;
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  async function foto(mira) {
    const M = await elMotor(), W = 384, H = 224, c = lienzo(W, H), g = c.getContext("2d"), L = M.LUGARES, id = String(mira || "").replace(/^lugar:/, "");
    let o = { x: L.palacio.x, y: L.palacio.y + 20 }, z = 1.25;
    if (mira === "cementerio" && M.cementerio) { o = { x: M.cementerio.x, y: M.cementerio.y - 6 }; z = 2.6; }
    else if (L[id]) { o = { x: L[id].x, y: L[id].y + 20 }; z = id === "aliens" ? 1.5 : 1.25; }
    // 🗳️ «obra:g_dragon:566,-206»: lo que ganó la votación, entero, recién acabado y en su momento fuerte (aunque en el mapa aún tenga andamios)
    const ob = /^obra:(g_\w+):(-?\d+),(-?\d+)$/.exec(String(mira || "")), T0 = ob && window.PlanetaMotor?.GRANDES?.[ob[1]], X0 = ob && L.palacio.x + Number(ob[2]), Y0 = ob && L.palacio.y + Number(ob[3]);
    if (T0) { const a = Math.min(...T0.sol.map((q) => q[0])), b = Math.max(...T0.sol.map((q) => q[2])), c2 = T0.sol[0][3]; z = Math.min(206 / (T0.alto + Math.max(0, c2 - 8)), 350 / (b - a)); o = { x: X0 + (a + b) / 2, y: Y0 + c2 - 8 - 100 / z }; }
    // De lejos el motor pinta a la gente y a los bichos como cuadraditos: la foto se hace al doble de cerca en un lienzo el doble de grande y se reduce.
    const gr = lienzo(W * 2, H * 2), gg = gr.getContext("2d"), cam = { x: o.x, y: o.y, z: z * 2, todo: true, sinNombres: true, ...(T0 ? { omiteG: ob[1] } : {}) };
    M.dibujar(gg, cam, W * 2, H * 2); await new Promise((ok) => setTimeout(ok, 50)); M.dibujar(gg, cam, W * 2, H * 2);
    if (T0) PlanetaMotor.pintaGrande(gg, ob[1], W + (((X0 - o.x + M.PW * 1.5) % M.PW) - M.PW / 2) * z * 2, H + (Y0 - o.y) * z * 2, z * 2, PlanetaMotor.fuerteGrande(ob[1])[1] + 1.4);
    g.imageSmoothingEnabled = false; g.drawImage(gr, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H), p = d.data, T = [43, 33, 24], P = [238, 228, 204], hist = new Uint32Array(256);
    for (let i = 0; i < p.length; i += 4) hist[Math.round(0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2])]++;
    let lo = 0, hi = 255; for (let n = 0; lo < 200 && (n += hist[lo]) < W * H * 0.02; lo++); for (let n = 0; hi > lo + 40 && (n += hist[hi]) < W * H * 0.02; hi--); // de noche el planeta es oscuro: se estira la luz para que la tinta no lo emborrone
    const sube = (v) => Math.pow(Math.min(1, Math.max(0, (v - lo) / (hi - lo))), 0.92);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, l = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2], u = BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47;
      for (let k = 0; k < 3; k++) { let v = sube(0.6 * l + 0.4 * p[i + k]); v = Math.min(4, Math.max(0, Math.floor(v * 4 + u + 0.5))) / 4; p[i + k] = T[k] + (P[k] - T[k]) * v; } p[i + 3] = 255; }
    g.putImageData(d, 0, 0); return c;
  }

  // ── la portada como imagen vertical para historias (1080×1920). Lo que hay que leer va entre y≈250 e y≈1700. ──
  function parte(g, txt, ancho) { const L = []; let l = ""; for (const w of String(txt).split(/\s+/).filter(Boolean)) { const t = l ? `${l} ${w}` : w; if (l && g.measureText(t).width > ancho) { L.push(l); l = w; } else l = t; } if (l) L.push(l); return L; }
  function portadaImagen(E, fotoCv) {
    const W = 1080, H = 1920, c = lienzo(W, H), g = c.getContext("2d"), S = "Georgia, 'Times New Roman', serif";
    g.fillStyle = "#17100b"; g.fillRect(0, 0, W, H); // la mesa: tablas oscuras con veta
    for (let y = 0; y < H; y += 160) { g.fillStyle = (y / 160) % 2 ? "#1d140d" : "#22170f"; g.fillRect(0, y, W, 156); g.fillStyle = "rgba(255,220,170,.04)"; for (let k = 0; k < 9; k++) g.fillRect((k * 173 + y * 7) % W, y + 14 + k * 15, 220, 4); }
    const X = 56, Y = 206, AN = W - 112, AL = 1530, hoja = (dx, dy, col) => { g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(X + dx + 10, Y + dy + 14, AN, AL); g.fillStyle = col; g.fillRect(X + dx, Y + dy, AN, AL); };
    hoja(18, 20, "#b9ad90"); hoja(9, 10, "#d2c6a6"); hoja(0, 0, PAPEL);
    g.save(); g.beginPath(); g.rect(X, Y, AN, AL); g.clip(); g.imageSmoothingEnabled = false; const pt = g.createPattern(papel(), "repeat"); g.save(); g.scale(4, 4); g.fillStyle = pt; g.fillRect(0, 0, W / 4, H / 4); g.restore();
    g.fillStyle = "rgba(255,252,240,.5)"; g.fillRect(X, Y, AN, 8); g.fillStyle = "rgba(90,66,30,.22)"; g.fillRect(X, Y + AL - 12, AN, 12); g.fillRect(X + AN - 10, Y, 10, AL);
    g.fillStyle = "rgba(90,66,30,.10)"; g.fillRect(X, Y + AL / 2 - 3, AN, 6); g.restore(); // el doblez
    const cx = W / 2, m = X + 44, an = AN - 88; let y = Y + 40;
    const R = rotulo(String(E.cabecera || "El Píxel Imperial").toUpperCase(), 22), esc = Math.max(1, Math.floor(an / R.width)); g.imageSmoothingEnabled = false;
    g.globalAlpha = 0.25; g.drawImage(R, cx - R.width * esc / 2 + 5, y + 6, R.width * esc, R.height * esc); g.globalAlpha = 1; g.drawImage(R, cx - R.width * esc / 2, y, R.width * esc, R.height * esc); y += R.height * esc + 4;
    g.fillStyle = TINTA; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.font = `italic 700 30px ${S}`; g.fillText(indice?.lema || "Diario oficial (y único) del Planeta desde Cero", cx, y + 26); y += 46;
    g.fillRect(m, y, an, 8); g.fillRect(m, y + 14, an, 3); y += 26;
    g.font = `800 28px ${S}`; g.textAlign = "left"; g.fillText(`DÍA ${E.dia}`, m, y + 28); g.textAlign = "right"; g.fillText(String(indice?.precio || "Precio: un comentario").toUpperCase(), m + an, y + 28);
    y += 40; g.fillRect(m, y, an, 3); g.textAlign = "center"; g.font = `italic 700 28px ${S}`; g.fillText(String(E.fecha_larga || E.fecha), cx, y + 34); y += 46; g.fillRect(m, y, an, 3); y += 14;
    // el titular, lo más grande que deje sitio a la foto y al texto enteros; lo que sobre, para el sumario
    const tit = llano(E.portada.h, E).toUpperCase(), tope = Y + AL - 138, fw = an, fh = fotoCv ? Math.round(fw * fotoCv.height / fotoCv.width) : 0; g.font = `600 36px ${S}`; const SL = parte(g, llano(E.portada.x, E), an);
    let tf = 116, TL = []; for (; tf >= 44; tf -= 4) { g.font = `900 ${tf}px ${S}`; TL = parte(g, tit, an); if (TL.length <= 4 && TL.every((l) => g.measureText(l).width <= an) && y + TL.length * tf * 1.02 + 30 + (fh ? fh + 64 : 0) + SL.length * 44 + 10 <= tope) break; }
    g.font = `900 ${tf}px ${S}`; g.textAlign = "center"; for (const l of TL.slice(0, 4)) { y += tf * 1.02; g.fillStyle = "rgba(43,33,24,.22)"; g.fillText(l, cx + 4, y + 4, an); g.fillStyle = TINTA; g.fillText(l, cx, y, an); } y += 30;
    if (fotoCv) { g.fillStyle = "rgba(43,33,24,.35)"; g.fillRect(m + 8, y + 10, fw, fh); g.fillStyle = TINTA; g.fillRect(m - 6, y - 6, fw + 12, fh + 12); g.imageSmoothingEnabled = false; g.drawImage(fotoCv, m, y, fw, fh);
      g.fillStyle = "rgba(255,250,235,.35)"; g.fillRect(m, y, fw, 5); y += fh + 14; g.fillStyle = TINTA; g.font = `italic 600 26px ${S}`; g.textAlign = "left"; g.fillText(String(E.portada.foto?.pie || ""), m, y + 24, an); y += 50; }
    g.textAlign = "left"; g.font = `600 36px ${S}`; g.fillStyle = TINTA; for (const l of SL) { if (y + 44 > tope) break; y += 44; g.fillText(l, m, y); } y += 22;
    if (y + 52 < tope && E.sumario?.length) { g.fillRect(m, y, an, 3); y += 8; g.font = `800 28px ${S}`; for (const s of E.sumario) { if (y + 38 > tope) break; y += 38; let t = `▪ ${llano(s.t, E)}`; while (g.measureText(t).width > an && t.length > 8) t = t.slice(0, -2) + "…"; g.fillText(t, m, y); } }
    const py = Y + AL - 116; g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(m + 6, py + 8, an, 84); g.fillStyle = "#b3261e"; g.fillRect(m, py, an, 84); g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(m, py, an, 6); g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(m, py + 76, an, 8);
    g.textAlign = "center"; g.fillStyle = "#fff6e0"; g.font = `900 40px ${S}`; g.fillText(`Léelo entero en ${WEB}`, cx, py + 56);
    g.fillStyle = "#e9d9b0"; g.font = "800 32px system-ui, -apple-system, 'Segoe UI', Ubuntu, sans-serif"; g.globalAlpha = 0.85; g.fillText("@planetadesdecero 🪐", cx, 1800); g.globalAlpha = 1;
    return c;
  }

  // ── estilos ──
  const css = document.createElement("style");
  css.textContent = `
    .pd-boton { position: relative; overflow: visible; cursor: pointer; } .pl-ir .pd-boton { border-color: rgba(255, 210, 63, .6); }
    .pd-boton i { position: absolute; right: -3px; top: -3px; width: 13px; height: 13px; border-radius: 4px; background: #ff4a5a; border: 2px solid #05030f; box-shadow: 0 2px 0 rgba(0,0,0,.5); }
    .pd-fondo { position: fixed; inset: 0; z-index: 60; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; background: rgba(9, 5, 3, .88); padding: calc(10px + var(--st, 0px)) calc(8px + var(--sr, 0px)) calc(28px + var(--sb, 0px)) calc(8px + var(--sl, 0px)); animation: pd-ve .18s ease-out; touch-action: pan-y; }
    @keyframes pd-ve { from { opacity: 0; } } @keyframes pd-cae { from { transform: translateY(26px) rotate(-1.2deg); opacity: 0; } }
    .pd-hoja { position: relative; width: min(600px, 100%); margin: 0 auto 18px; padding: 14px 14px 20px; color: ${TINTA}; background-color: ${PAPEL}; background-size: 192px 192px; image-rendering: pixelated; border: 3px solid ${TINTA};
      box-shadow: inset 0 4px 0 rgba(255, 252, 240, .55), inset 0 -6px 0 rgba(90, 66, 30, .2), inset -5px 0 0 rgba(90, 66, 30, .12), 6px 6px 0 #cfc3a3, 6px 6px 0 3px ${TINTA}, 12px 12px 0 #b6aa8b, 12px 12px 0 3px ${TINTA}, 0 26px 40px rgba(0, 0, 0, .6);
      font: 16.5px/1.45 Georgia, "Iowan Old Style", "Times New Roman", serif; animation: pd-cae .26s ease-out; -webkit-user-select: text; user-select: text; }
    .pd-hoja * { image-rendering: auto; } .pd-hoja canvas { image-rendering: pixelated; }
    .pd-barra { position: sticky; top: 0; z-index: 3; display: flex; align-items: center; gap: 8px; margin: -14px -14px 8px; padding: 5px 6px 5px 12px; background: ${TINTA}; color: #f6edd6; font: 800 13px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif; letter-spacing: .06em; text-transform: uppercase; box-shadow: inset 0 3px 0 rgba(255, 255, 255, .14), 0 4px 0 rgba(43, 33, 24, .3); }
    .pd-barra span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pd-x { flex: none; width: 44px; height: 40px; display: grid; place-items: center; border: 2px solid #f6edd6; border-radius: 0; background: #b3261e; color: #fff6e0; font: 900 24px/1 system-ui, sans-serif; cursor: pointer; box-shadow: inset 0 3px 0 rgba(255, 255, 255, .28), inset 0 -4px 0 rgba(0, 0, 0, .25); }
    .pd-x:active { transform: translateY(2px); }
    .pd-cab { text-align: center; clear: none; } .pd-cab canvas { display: block; width: 100%; height: auto; margin: 2px auto 0; filter: drop-shadow(2px 3px 0 rgba(43, 33, 24, .22)); }
    .pd-lema { margin: 2px 0 6px; font-style: italic; font-weight: 700; font-size: 13.5px; }
    .pd-raya { height: 9px; border-top: 4px solid ${TINTA}; border-bottom: 2px solid ${TINTA}; }
    .pd-datos { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 5px 0; border-bottom: 2px solid ${TINTA}; font-size: 12.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .03em; }
    .pd-datos span:nth-child(2) { flex: 1; text-align: center; text-transform: none; letter-spacing: 0; font-weight: 700; font-size: 13px; }
    .pd-nav { display: flex; gap: 6px; align-items: center; justify-content: center; margin: 8px 0 2px; font: 800 13.5px/1 system-ui, -apple-system, "Segoe UI", sans-serif; }
    .pd-nav button, .pd-acc button, .pd-hem button { min-height: 44px; padding: 0 12px; border: 3px solid ${TINTA}; background: #f6edd6; color: ${TINTA}; font: 800 14px/1.15 system-ui, -apple-system, "Segoe UI", sans-serif; cursor: pointer; box-shadow: inset 0 3px 0 rgba(255, 255, 255, .7), inset 0 -4px 0 rgba(90, 66, 30, .2), 3px 3px 0 ${TINTA}; border-radius: 0; }
    .pd-nav button:disabled { opacity: .35; box-shadow: none; } .pd-nav b { flex: 1; text-align: center; font-size: 14px; }
    .pd-nav button:active, .pd-acc button:active, .pd-hem button:active { transform: translate(2px, 2px); box-shadow: inset 0 3px 0 rgba(255, 255, 255, .7), 1px 1px 0 ${TINTA}; }
    .pd-tit { margin: 12px 0 8px; font-size: clamp(27px, 8.4vw, 44px); line-height: 1.02; font-weight: 900; text-transform: uppercase; letter-spacing: -.015em; text-wrap: balance; overflow-wrap: anywhere; text-shadow: 2px 2px 0 rgba(43, 33, 24, .18); }
    .pd-foto { margin: 0 0 10px; } .pd-foto canvas, .pd-foto div { display: block; width: 100%; aspect-ratio: 384 / 224; border: 3px solid ${TINTA}; background: #cfc3a3; box-shadow: 4px 4px 0 rgba(43, 33, 24, .35); }
    .pd-foto div { display: grid; place-items: center; font-style: italic; font-size: 14px; } .pd-foto figcaption { margin-top: 8px; font-style: italic; font-size: 13.5px; }
    .pd-sub { margin: 0 0 10px; font-size: 18px; line-height: 1.38; font-weight: 600; }
    .pd-sum { list-style: none; margin: 0 0 4px; padding: 8px 0 0; border-top: 2px solid ${TINTA}; display: grid; gap: 2px; }
    .pd-sum button { display: block; width: 100%; min-height: 40px; padding: 4px 0; border: 0; background: none; color: inherit; font: 800 15.5px/1.25 Georgia, serif; text-align: left; cursor: pointer; } .pd-sum small { display: block; font: 800 11px/1.2 system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; color: #8a2a1c; }
    .pd-acc { display: grid; grid-template-columns: 1fr; gap: 8px; margin: 12px 0 4px; } .pd-acc .rojo { background: #b3261e; color: #fff6e0; box-shadow: inset 0 3px 0 rgba(255, 255, 255, .28), inset 0 -4px 0 rgba(0, 0, 0, .25), 3px 3px 0 ${TINTA}; font-size: 16px; min-height: 50px; }
    .pd-aviso { margin: 6px 0 0; font: 600 13px/1.35 system-ui, sans-serif; text-align: center; min-height: 1em; }
    .pd-sec { margin-top: 16px; break-inside: avoid; scroll-margin-top: 58px; } .pd-sec h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 5px 8px; background: ${TINTA}; color: #f6edd6; font: 900 13.5px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif; letter-spacing: .09em; text-transform: uppercase; box-shadow: inset 0 3px 0 rgba(255, 255, 255, .14), 3px 3px 0 rgba(43, 33, 24, .3); }
    .pd-sec h4 { margin: 10px 0 2px; font-size: 19px; line-height: 1.15; font-weight: 900; text-wrap: balance; overflow-wrap: anywhere; } .pd-sec p { margin: 0 0 9px; overflow-wrap: anywhere; }
    .pd-sec p + h4 { padding-top: 9px; border-top: 1px dotted rgba(43, 33, 24, .55); }
    .pd-qa p { margin-bottom: 6px; } .pd-qa p b { margin-right: 5px; }
    .pd-anuncios p { padding: 7px 9px; border: 2px dashed ${TINTA}; font: 600 14.5px/1.35 "Courier New", ui-monospace, monospace; background: rgba(255, 252, 240, .35); }
    .pd-erratas p { font-style: italic; } .pd-esquelas p { padding: 8px 10px; border: 3px double ${TINTA}; text-align: center; }
    .pd-reloj { display: inline-block; margin: 0 0 8px; padding: 4px 10px; background: #b3261e; color: #fff6e0; font: 900 15px/1.2 system-ui, sans-serif; font-variant-numeric: tabular-nums; box-shadow: 3px 3px 0 ${TINTA}; }
    .pd-n { display: inline; padding: 0 1px; margin: 0; border: 0; border-bottom: 2px solid #8a2a1c; background: none; color: #8a2a1c; font: inherit; font-weight: 800; cursor: pointer; overflow-wrap: anywhere; text-transform: none; } .pd-tit .pd-n { border-bottom-width: 3px; }
    .pd-hem { margin-top: 18px; break-inside: avoid; } .pd-hem div { display: grid; grid-template-columns: minmax(0, 1fr); gap: 7px; } .pd-hem button { display: flex; gap: 10px; align-items: baseline; width: 100%; text-align: left; padding: 8px 10px; font-family: Georgia, serif; font-size: 15px; }
    .pd-hem button i { flex: none; font: 900 12px/1 system-ui, sans-serif; font-style: normal; text-transform: uppercase; letter-spacing: .05em; color: #8a2a1c; min-width: 46px; } .pd-hem button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; } .pd-hem button[aria-current="true"] { background: ${TINTA}; color: #f6edd6; } .pd-hem button[aria-current="true"] i { color: #ffd23f; }
    .pd-pie { margin: 16px 0 0; padding-top: 8px; border-top: 4px double ${TINTA}; text-align: center; font-style: italic; font-size: 13.5px; }
    @media (min-width: 900px) { .pd-hoja { width: min(1000px, 100%); padding: 22px 30px 28px; } .pd-barra { margin: -22px -30px 10px; } .pd-portada { display: grid; grid-template-columns: 1.15fr 1fr; gap: 6px 26px; align-items: start; } .pd-portada .pd-tit { grid-column: 1 / -1; font-size: 50px; } .pd-portada .pd-foto { grid-row: span 3; }
      .pd-cuerpo { column-count: 3; column-gap: 26px; column-rule: 1px solid rgba(43, 33, 24, .4); margin-top: 10px; border-top: 2px solid ${TINTA}; } .pd-cuerpo .pd-sec:first-child { margin-top: 14px; } .pd-lema { font-size: 15px; } .pd-cab canvas { width: 78%; } .pd-acc { grid-template-columns: 1fr; } }
    @media (prefers-reduced-motion: reduce) { .pd-fondo, .pd-hoja { animation: none; } }`;
  document.head.appendChild(css);

  // un texto con vecinos dentro: lo que no es un nombre va como texto; cada nombre, un botón que lleva hasta esa persona
  function escribe(dest, txt, E) {
    String(txt || "").split(/(\{\d+\})/).forEach((t) => { const m = /^\{(\d+)\}$/.exec(t), v = m && E.q[m[1]];
      if (v) { const b = el("button", "pd-n", v[0]); b.type = "button"; b.dataset.i = m[1]; b.setAttribute("aria-label", `Ir a ${v[0]} en el planeta`); dest.appendChild(b); } else if (t && !m) dest.appendChild(document.createTextNode(t)); });
    return dest;
  }
  function irA(v) { // cierra el periódico y la cámara se va con esa persona; si ahora no se la puede seguir, su carnet
    cerrar?.(); if (window.PlanetaVista?.seguirA?.(v[0])) return; window.Carnet?.buscar?.(v[1] || v[0]);
  }
  const falta = (hasta) => { let s = Math.max(0, Math.floor((Date.parse(hasta) - Date.now()) / 1000)); const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return s <= 0 ? "" : `⏳ Faltan ${d ? `${d} d ` : ""}${h} h ${String(m).padStart(2, "0")} min`; };

  async function abrir(dia) {
    try { indice ||= await pide("indice.json"); } catch { return; }
    if (!indice?.ultimo) return;
    const dias = indice.dias.map((d) => d[0]); dia = dias.includes(Number(dia)) ? Number(dia) : indice.ultimo;
    let E = ediciones.get(dia); if (!E) { try { E = await pide(`dia-${dia}.json`); } catch { return; } if (!E || !Array.isArray(E.q) || !E.portada) return; ediciones.set(dia, E); }
    if (dia === indice.ultimo) { mem("pdc_periodico", String(dia)); document.querySelector("#pd-abre i")?.remove(); }
    cerrar?.(true); abierta = dia;
    const fondo = el("div", "pd-fondo"), hoja = el("article", "pd-hoja"); fondo.setAttribute("role", "dialog"); fondo.setAttribute("aria-modal", "true"); fondo.setAttribute("aria-label", `${indice.nombre}, Día ${dia}`);
    papel(); if (papelURL) hoja.style.backgroundImage = `url(${papelURL})`;
    const barra = el("div", "pd-barra"), x = el("button", "pd-x", "×"); x.type = "button"; x.setAttribute("aria-label", "Cerrar el periódico"); barra.append(el("span", "", `📰 Día ${E.dia} · ${dia === indice.ultimo ? "edición de hoy" : "hemeroteca"}`), x); hoja.appendChild(barra);
    // cabecera
    const cab = el("header", "pd-cab"), R = rotulo(String(indice.nombre).toUpperCase(), 22); R.setAttribute("role", "img"); R.setAttribute("aria-label", indice.nombre); cab.append(R, el("p", "pd-lema", indice.lema), el("div", "pd-raya"));
    const datos = el("div", "pd-datos"); datos.append(el("span", "", `Día ${E.dia}`), el("span", "", E.fecha_larga || E.fecha), el("span", "", indice.precio)); cab.appendChild(datos);
    const nav = el("nav", "pd-nav"), i = dias.indexOf(dia), ant = el("button", "", "‹ Ayer"), sig = el("button", "", "Siguiente ›"); ant.type = sig.type = "button"; ant.disabled = i <= 0; sig.disabled = i >= dias.length - 1;
    ant.addEventListener("click", () => abrir(dias[i - 1])); sig.addEventListener("click", () => abrir(dias[i + 1])); nav.append(ant, el("b", "", `${dias.length} ${dias.length === 1 ? "número" : "números"} en la hemeroteca`), sig); cab.appendChild(nav); hoja.appendChild(cab);
    // portada
    const por = el("section", "pd-portada"); por.appendChild(escribe(el("h2", "pd-tit"), E.portada.h, E));
    const fig = el("figure", "pd-foto"), hueco = el("div", "", "Revelando la foto…"); fig.append(hueco, el("figcaption", "", E.portada.foto?.pie || "")); por.appendChild(fig);
    por.appendChild(escribe(el("p", "pd-sub"), E.portada.x, E));
    if (E.sumario?.length) { const ul = el("ul", "pd-sum"); for (const s of E.sumario) { const li = el("li"), b = el("button"); b.type = "button"; b.dataset.sec = s.s; b.append(el("small", "", (E.secciones.find((z) => z.id === s.s) || {}).t || ""), document.createTextNode(llano(s.t, E) + " ›")); li.appendChild(b); ul.appendChild(li); } por.appendChild(ul); }
    const acc = el("div", "pd-acc"), comp = el("button", "rojo", "📤 Compartir la portada"); comp.type = "button"; acc.appendChild(comp); por.append(acc, el("p", "pd-aviso")); hoja.appendChild(por);
    // secciones
    const cuerpo = el("div", "pd-cuerpo");
    for (const s of E.secciones) { const sec = el("section", `pd-sec pd-${s.id}${s.qa ? " pd-qa" : ""}`); sec.id = `pd-s-${s.id}`; sec.appendChild(el("h3", "", `${s.i} ${s.t}`));
      if (s.hasta && falta(s.hasta)) { const r = el("div", "pd-reloj", falta(s.hasta)); r.dataset.hasta = s.hasta; sec.appendChild(r); }
      for (const n of s.n) { if (s.qa && n.h) { const p = el("p"); p.appendChild(escribe(el("b"), n.h, E)); escribe(p, n.x, E); sec.appendChild(p); continue; } if (n.h) sec.appendChild(escribe(el("h4"), n.h, E)); sec.appendChild(escribe(el("p"), n.x, E)); }
      cuerpo.appendChild(sec); }
    // hemeroteca
    const hem = el("section", "pd-sec pd-hem"), lista = el("div"); hem.appendChild(el("h3", "", "🗞️ Hemeroteca"));
    for (const [d, f, t] of [...indice.dias].reverse()) { const b = el("button"); b.type = "button"; b.dataset.dia = d; if (d === dia) b.setAttribute("aria-current", "true"); b.append(el("i", "", `Día ${d}`), el("span", "", String(t || "").replace(/\{(\d+)\}/g, "…"))); b.title = f; lista.appendChild(b); }
    hem.appendChild(lista); cuerpo.appendChild(hem); hoja.appendChild(cuerpo);
    hoja.appendChild(el("p", "pd-pie", `${indice.pie}. Sale cada noche a las 23:00, con el episodio.`));
    fondo.appendChild(hoja); document.body.appendChild(fondo);
    // la foto y la imagen para compartir: se preparan ya, para que el iPhone deje compartir dentro del mismo toque
    let archivo = null, enlace = null, imagen = null; const nombre = `el-pixel-imperial-dia-${dia}.png`, aviso = por.querySelector(".pd-aviso");
    const prepara = (fc) => { try { imagen = portadaImagen(E, fc); imagen.toBlob((b) => { if (!b) return; try { archivo = new File([b], nombre, { type: "image/png" }); } catch {} try { enlace = URL.createObjectURL(b); } catch {} }, "image/png"); } catch {} };
    foto(E.portada.foto?.mira).then((fc) => { if (abierta !== dia || !fondo.isConnected) return; fc.setAttribute("role", "img"); fc.setAttribute("aria-label", "Foto de portada: el planeta, dibujado en tinta"); hueco.replaceWith(fc); prepara(fc); }).catch(() => { hueco.textContent = "El fotógrafo no ha llegado a tiempo."; prepara(null); });
    const bajar = () => { const l = document.createElement("a"); l.href = enlace || imagen?.toDataURL("image/png") || "#"; l.download = nombre; document.body.appendChild(l); l.click(); l.remove(); aviso.textContent = "Guardada. Súbela a tus historias y menciona a @planetadesdecero 🪐"; };
    comp.addEventListener("click", () => { if (!imagen) prepara(hoja.querySelector(".pd-foto canvas"));
      let puede = false; try { puede = Boolean(archivo && navigator.share && navigator.canShare?.({ files: [archivo] })); } catch {} if (!puede) return bajar();
      try { navigator.share({ files: [archivo], text: `${indice.nombre}, Día ${dia} 📰 https://${WEB}/?periodico=${dia}` }).catch((e) => { if (e?.name !== "AbortError") bajar(); }); } catch { bajar(); } });
    const tic = setInterval(() => { for (const r of fondo.querySelectorAll(".pd-reloj")) r.textContent = falta(r.dataset.hasta); }, 30000);
    const tecla = (e) => { if (e.key === "Escape") cerrar(); };
    cerrar = (otra) => { clearInterval(tic); removeEventListener("keydown", tecla); fondo.remove(); cerrar = null; abierta = null; if (enlace) setTimeout(() => { try { URL.revokeObjectURL(enlace); } catch {} }, 4000);
      if (otra !== true && new URLSearchParams(location.search).has("periodico")) history.replaceState(null, "", location.pathname + location.hash); };
    addEventListener("keydown", tecla);
    fondo.addEventListener("click", (e) => { if (e.target === fondo || e.target.closest(".pd-x")) return cerrar();
      const n = e.target.closest(".pd-n"); if (n) return irA(E.q[n.dataset.i]);
      const s = e.target.closest("[data-sec]"); if (s) return fondo.querySelector(`#pd-s-${s.dataset.sec}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      const h = e.target.closest("[data-dia]"); if (h && Number(h.dataset.dia) !== dia) abrir(Number(h.dataset.dia)); });
    x.focus({ preventScroll: true });
  }

  // ── el botón de la cabecera: solo aparece si ya hay algún periódico publicado ──
  pide("indice.json").then((i) => {
    indice = i; if (!i?.ultimo) return;
    const b = el("button", "pd-boton"); b.type = "button"; b.id = "pd-abre"; b.setAttribute("aria-label", `${i.nombre}: el periódico del planeta`); b.title = i.nombre;
    b.append(document.createTextNode("📰 Periódico")); if (Number(mem("pdc_periodico") || 0) < i.ultimo) b.appendChild(el("i"));
    b.addEventListener("click", () => abrir());
    // va el primero en la fila de sitios de abajo (la que se desliza): ahí no tapa el planeta ni aprieta la cabecera. Si el planeta no llega a cargar, a la cabecera.
    let mira = 0; const pon = setInterval(() => { const fila = document.querySelector(".pl-ir"), otro = fila?.querySelector(".boton"); if (otro) { clearInterval(pon); b.className = `${otro.className.replace("pl-ver-lista", "").trim()} pd-boton`; fila.prepend(b); } else if (++mira > 100) { clearInterval(pon); b.className = "px pd-boton"; document.getElementById("ep")?.before(b); } }, 200);
    const q = new URLSearchParams(location.search); if (q.has("periodico")) abrir(Number(q.get("periodico")) || undefined);
  }).catch(() => {});
  window.Periodico = { abrir, cerrar: () => cerrar?.(), portada: async (dia) => { indice ||= await pide("indice.json"); const E = ediciones.get(dia) || await pide(`dia-${dia}.json`); return portadaImagen(E, await foto(E.portada.foto?.mira).catch(() => null)); } };
})();
