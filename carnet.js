// Lo que la web pública pone alrededor del planeta (solo en planetadesdecero.com):
//  · arriba, el día, cuántos vecinos hay y la cuenta atrás del próximo episodio (cada noche a las 23:00 de Madrid);
//  · abajo, «Busca tu @» (con sugerencias mientras escribes), «Entrar» (cómo apuntarse) y qué se vota hoy;
//  · la bienvenida de la primera visita (qué es esto, en tres pasos);
//  · la tarjeta de habitante: una imagen vertical para historias con tu personaje y lo que lleva, tu papel en grande («Mi teclado
//    dice que soy…» si lo eligió tu teclado; si no, «En este planeta soy…»), tu @, tu número y la dirección. Se comparte (en el
//    móvil abre el menú de compartir) o se descarga.
// Enlace directo a un carnet: planetadesdecero.com/?yo=<usuario>
// No guarda nada de quien mira, salvo una marca en su propio navegador para no repetirle la bienvenida.
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const limpio = (s) => String(s || "").trim().toLowerCase().replace(/^@/, "").replace(/\s+/g, "");
  const IG = "https://www.instagram.com/planetadesdecero/", YT = "https://www.youtube.com/@planetadesdecero", WEB = "planetadesdecero.com";
  let motor = null, datos = null, propio = false;

  // El motor: el mismo que ya mueve el planeta en pantalla (no se crea otro: en un móvil pesa). Si a los 6 s no está, uno propio.
  async function cargar() {
    datos ||= await App.api();
    if (motor) return;
    for (let i = 0; i < 60 && !window.PlanetaVista?.motor; i++) await new Promise((ok) => setTimeout(ok, 100));
    if (window.PlanetaVista?.motor) { motor = window.PlanetaVista.motor; return; }
    motor = PlanetaMotor.crear({ estado: datos, semilla: datos.semilla || 20261220 }); propio = true;
    motor.irA?.(12); // que ya estén trabajando y paseando
  }
  const casaDe = (p) => (motor.obras || []).find((o) => o.dueno === p.nombre);
  const FASE = { cimientos: "poniendo los cimientos", casa_obra: "levantando su casa", cabana: "ya tiene su cabaña" };
  const numero = (p) => (datos.habitantes || []).filter((h) => !h.sn).findIndex((h) => h.nombre === p.nombre) + 1; // por orden de llegada

  // ── la tarjeta para compartir: 1080×1920 (formato historia) ──
  // ⌨️ (24-12-2026) «Mi teclado dice que soy…»: su personaje grande con lo que lleva, su papel en letra enorme, su @, su número y la
  // dirección. Quien no vino del teclado tiene la suya: «En este planeta soy…». Todo lo que viene de un comentario (papel, nombre, @)
  // se escribe con fillText: es texto, nunca HTML.
  const partir = (g, txt, ancho, maxLineas) => { // parte un texto en líneas que caben (una palabra larguísima se queda sola y luego encoge la letra)
    const pal = String(txt).split(/\s+/).filter(Boolean), L = []; let l = "";
    for (const w of pal) { const t = l ? `${l} ${w}` : w; if (l && g.measureText(t).width > ancho) { L.push(l); l = w; } else l = t; } if (l) L.push(l);
    return L.length <= maxLineas && L.every((x) => g.measureText(x).width <= ancho) ? L : null;
  };
  function papelDe(p) { // qué pone en grande y con qué título
    if (p.teclado && p.rol) return { titulo: "MI TECLADO DICE QUE SOY…", papel: p.rol, teclado: true };
    if (p.obrero && !p.papel) return { titulo: "EN ESTE PLANETA…", papel: "Construyo la ciudad" }; // sin decir constructor ni constructora
    if (p.papel || p.oficio || p.trabajo || p.especial) return { titulo: "EN ESTE PLANETA SOY…", papel: p.rol || "Habitante" };
    return { titulo: "EN ESTE PLANETA SOY…", papel: "Habitante" };
  }
  function carnet(p) {
    const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
    const fondo = g.createLinearGradient(0, 0, 0, H); fondo.addColorStop(0, "#22114a"); fondo.addColorStop(0.55, "#0d0724"); fondo.addColorStop(1, "#05030f"); g.fillStyle = fondo; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 190; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y = (Math.sin(i * 53.3) * 0.5 + 0.5) * H; g.globalAlpha = 0.2 + 0.6 * ((i * 37) % 10) / 10; g.fillStyle = i % 9 ? "#fff" : "#ffd23f"; g.fillRect(Math.round(x / 4) * 4, Math.round(y / 4) * 4, i % 7 ? 4 : 8, i % 7 ? 4 : 8); }
    g.globalAlpha = 1; g.textAlign = "center"; g.textBaseline = "alphabetic";
    const F = (peso, t) => `${peso} ${t}px Ubuntu, system-ui, -apple-system, "Segoe UI", sans-serif`;
    // una caja con relieve de píxel: sombra dura debajo, filo de luz arriba
    const caja = (x, y, w, h, r, color, { sombra = 10, luz = "rgba(255,255,255,.28)" } = {}) => { g.fillStyle = "rgba(0,0,0,.55)"; g.beginPath(); g.roundRect(x, y + sombra, w, h, r); g.fill(); g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = luz; g.fillRect(x, y, w, 6); g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(x, y + h - 8, w, 8); g.restore(); };
    const relieve = (txt, x, y, color, hondo = 6) => { g.fillStyle = "rgba(0,0,0,.6)"; g.fillText(txt, x, y + hondo); g.fillStyle = color; g.fillText(txt, x, y); };
    // En una historia, Instagram tapa la franja de arriba (foto y nombre) y la de abajo (responder): todo lo que hay que leer va
    // entre y≈250 y y≈1700.
    const P = papelDe(p), n = numero(p);
    g.font = F(900, 40); g.fillStyle = "#ffd23f"; g.fillText("🪐  PLANETA DESDE CERO", W / 2, 272);
    g.font = F(900, P.teclado ? 60 : 64); relieve(P.titulo, W / 2, 346, "#ffffff");

    // el personaje, grande y con lo que lleva: la foto se hace en la puerta de su casa, sin bocadillos ni gente por medio (creador,
    // 23-12-2026: «los bocadillos tapan al personaje»). Es solo para la foto: enseguida todo vuelve a donde estaba.
    const S = 540, X = (W - S) / 2, Y = 382, Z = 24, vista = document.createElement("canvas"); vista.width = S; vista.height = S;
    const antes = { estado: p.estado, dice: p.dice, hasta: p.hasta, x: p.x, y: p.y, dir: p.dir, oculto: p.oculto, vuelo: p.vuelo }, hogar = motor.obras.find((o) => o.dueno === p.nombre), alto = 7;
    if (hogar) { p.x = hogar.x; p.y = hogar.y + 13; } p.estado = "quieto"; p.dice = ""; p.dir = 1; p.oculto = false; p.vuelo = 0;
    const lejos = (q) => { const d = Math.abs(q.x - p.x); return Math.min(d, motor.PW - d) > 30 || Math.abs(q.y - p.y + 8) > 34; }, fueraFoto = motor.gente.filter((q) => q !== p && !q.oculto && !lejos(q)); fueraFoto.forEach((q) => { q.oculto = true; });
    const vg = vista.getContext("2d"), cam = { x: p.x, y: p.y - alto, z: Z, todo: true, sinNombres: true };
    try { motor.dibujar(vg, cam, S, S); if (!propio) motor.dibujar(vg, cam, S, S); } finally { Object.assign(p, antes); fueraFoto.forEach((q) => { q.oculto = false; }); }
    caja(X - 12, Y - 12, S + 24, S + 24, 52, "#ffd23f", { sombra: 14, luz: "rgba(255,255,255,.6)" });
    g.save(); g.beginPath(); g.roundRect(X, Y, S, S, 42); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(vista, X, Y); g.restore();

    // su papel, en letra enorme: la más grande que quepa en tres líneas como mucho
    const papel = String(P.papel).toUpperCase(), ancho = W - 130; let t = 124, lineas = null;
    for (; t >= 44; t -= 4) { g.font = F(900, t); lineas = partir(g, papel, ancho, t > 96 ? 2 : 3); if (lineas) break; }
    if (!lineas) { g.font = F(900, 44); lineas = [papel]; while (g.measureText(lineas[0]).width > ancho && lineas[0].length > 4) lineas[0] = lineas[0].slice(0, -2) + "…"; t = 44; }
    const inter = Math.round(t * 1.04), y0 = Y + S + 22, hueco = 276, alt = lineas.length * inter; let y = y0 + (hueco - alt) / 2 + t * 0.84;
    for (const l of lineas) { relieve(l, W / 2, y, "#ffd23f", Math.max(5, Math.round(t / 14))); y += inter; }

    // quién es: su nombre (y su @ si lleva otro), su número y desde cuándo
    y = y0 + hueco + 56;
    const conArroba = !!(p.usuario && limpio(p.nombre) !== p.usuario), quien = conArroba ? `${p.nombre}  ·  @${p.usuario}` : p.nombre;
    let tn = 60; g.font = F(900, tn); while (g.measureText(quien).width > W - 120 && tn > 34) g.font = F(900, tn -= 2);
    relieve(quien, W / 2, y, "#ffffff", 5);
    const rg = PlanetaMotor.RANGOS[p.rango || 0] || PlanetaMotor.RANGOS[0];
    const chip = (txt, cx, cy, col, fondoC) => { g.font = F(800, 40); const w = g.measureText(txt).width + 64; caja(cx - w / 2, cy - 48, w, 76, 24, fondoC, { sombra: 7 }); g.fillStyle = col; g.fillText(txt, cx, cy + 4); return w; };
    g.font = F(800, 40); const chA = n > 0 ? `Habitante n.º ${n}` : "Habitante", chB = `${rg[1]} ${rg[0]}`, wa = g.measureText(chA).width + 64, wb = g.measureText(chB).width + 64, x0 = (W - wa - wb - 22) / 2;
    y += 84; chip(chA, x0 + wa / 2, y, "#241500", "#ffd23f"); chip(chB, x0 + wa + 22 + wb / 2, y, "#ffffff", "#3b2d6e");
    const casa = casaDe(p), lugar = p.oficio ? motor.LUGARES[p.lugar]?.nombre : casa ? "Barrio del Palacio" : motor.LUGARES[p.lugar]?.nombre;
    const mas = [lugar ? `📍 ${lugar}` : "", p.desde ? `📅 desde el Día ${p.desde}` : ""].filter(Boolean).join("   ·   ");
    if (mas) { y += 80; let tm = 34; g.font = F(700, tm); while (g.measureText(mas).width > W - 120 && tm > 24) g.font = F(700, tm -= 2); g.fillStyle = "#cfc8ff"; g.fillText(mas, W / 2, y); }

    // pie: la invitación (lo que hace que otros se apunten) y, debajo, el HUECO DEL ENLACE: una placa con la dirección, del tamaño
    // del sticker de enlace de Instagram. Quien sube la historia pone su sticker justo encima; si no lo pone, se lee la dirección igual.
    caja(70, 1486, W - 140, P.teclado ? 118 : 104, 30, "#d2304a", { sombra: 12 });
    if (P.teclado) { g.font = F(900, 38); g.fillStyle = "#ffffff"; g.fillText("¿Y tú? Comenta «me apunto, quiero ser»", W / 2, 1534); g.font = F(800, 34); g.fillStyle = "#ffe0e6"; g.fillText("y pulsa siempre la palabra del medio ⌨️", W / 2, 1580); }
    else { g.font = F(900, 46); g.fillStyle = "#ffffff"; g.fillText("¿Te vienes? Comenta ME APUNTO", W / 2, 1554); }
    caja(210, 1630, W - 420, 92, 46, "#f4f1ff", { sombra: 8, luz: "rgba(255,255,255,.9)" });
    g.font = F(900, 44); g.fillStyle = "#2a1b63"; g.fillText(`🔗 ${WEB}`, W / 2, 1692);
    g.font = F(800, 34); g.fillStyle = "#ffd23f"; g.globalAlpha = 0.85; g.fillText("@planetadesdecero", W / 2, 1796); g.globalAlpha = 1;
    return cv;
  }

  // ── su diario: una línea por cada día que lleva aquí (sale de lo que pasó ese día en el planeta y de su vida) ──
  const OBRA_TXT = { granja: "la granja", forja: "la forja", capilla: "la capilla", mercado: "el mercado", muralla: "la muralla", torre: "la torre de vigía", pozo: "el pozo", puente: "el puente" };
  function diario(p) {
    const hoy = Number(datos.dia) || 1, desde = Number(p.desde) || hoy, h = (d, n) => { let x = 0; for (const c of p.nombre + d + n) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
    const casa = casaDe(p), amigo = p.amigo?.nombre, oficio = p.oficio && !p.teclado ? p.rol.toLowerCase() : null, out = [];
    for (let d = desde; d <= hoy && out.length < 30; d++) {
      const ob = (datos.obras || []).find((o) => Number(o.dia) === d && !o.auto), dias = d - desde;
      let t;
      if (dias === 0) t = "Llegó en la nave y vio el planeta por primera vez.";
      else if (dias === 7 || dias === 30) t = `Cumplió ${dias} días en el planeta y lo celebró con globos.`;
      else if (ob && h(d, 1) % 2 === 0) t = `Ayudó a levantar ${OBRA_TXT[ob.tipo] || "la obra del día"}.`;
      else if (dias === 1 && casa) t = "Puso los cimientos de su casa junto al Palacio.";
      else if (dias === 3 && casa) t = "Levantó las paredes de su casa.";
      else if (dias === 6 && casa?.tipo === "cabana") t = "Terminó su cabaña y encendió la chimenea.";
      else { const op = [oficio && `Pasó el día trabajando de ${oficio}.`, amigo && `Pasó la tarde con ${amigo}.`, "Bailó en la fiesta de la plaza.", "Ayudó a apilar leña junto al Palacio.", "Se quedó mirando las estrellas fugaces.", "Escuchó al Explorador contar su hallazgo.", "Comió con sus vecinos en la plaza.", "Esperó a la caravana del campamento."].filter(Boolean); t = op[h(d, 2) % op.length]; }
      out.push([d, t]);
    }
    return out.reverse();
  }

  // ── las ventanas (se cierran con la ×, con Escape o tocando fuera) ──
  const css = document.createElement("style");
  css.textContent = `
    .cn-fondo { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: calc(12px + var(--st, 0px)) calc(12px + var(--sr, 0px)) calc(12px + var(--sb, 0px)) calc(12px + var(--sl, 0px)); background: rgba(5, 3, 15, .78); animation: cn-ve .16s ease-out; }
    .cn-fondo.arriba { place-items: start center; } .cn-fondo.abajo { place-items: end center; background: linear-gradient(0deg, rgba(5, 3, 15, .82) 0, rgba(5, 3, 15, .5) 55%, rgba(5, 3, 15, 0) 100%); }
    .cn-caja { position: relative; width: min(460px, 100%); max-height: 100%; overflow: auto; overscroll-behavior: contain; padding: 18px 18px 20px; border-radius: 20px; background: linear-gradient(180deg, #1d1340, var(--caja, #150e2e) 140px); border: 2px solid var(--filo, #3a2f60); box-shadow: inset 0 2px 0 rgba(255, 255, 255, .1), 0 6px 0 rgba(0, 0, 0, .55), 0 30px 60px -20px #000; text-align: center; animation: cn-sube .2s ease-out; }
    .cn-fondo.arriba .cn-caja { animation-name: cn-baja; }
    @keyframes cn-ve { from { opacity: 0; } } @keyframes cn-sube { from { transform: translateY(18px); opacity: 0; } } @keyframes cn-baja { from { transform: translateY(-14px); opacity: 0; } }
    .cn-caja h2 { margin: 0 34px 6px; font-size: 21px; line-height: 1.2; font-weight: 900; letter-spacing: -.01em; text-wrap: balance; }
    .cn-caja p { color: var(--lila, #cfc8ff); margin: 6px 0 14px; text-wrap: pretty; } .cn-caja p b { color: #fff; }
    .cn-x { position: absolute; right: 8px; top: 8px; width: 44px; height: 44px; display: grid; place-items: center; background: none; border: 0; border-radius: 12px; color: var(--lila, #cfc8ff); font-size: 28px; line-height: 1; cursor: pointer; }
    .cn-acc .px { min-width: 0; padding: 0 10px; }
    .cn-fila { display: flex; gap: 8px; }
    .cn-campo { flex: 1; min-width: 0; display: flex; align-items: center; gap: 2px; padding: 0 14px; min-height: 52px; border-radius: 14px; border: 2px solid #120c20; background: #fff; color: #120c20; box-shadow: inset 0 3px 0 rgba(40, 20, 90, .14), 0 3px 0 rgba(0, 0, 0, .55); font-size: 18px; font-weight: 800; }
    .cn-campo:focus-within { border-color: var(--oro, #ffd23f); }
    .cn-campo input { flex: 1; min-width: 0; height: 48px; border: 0; outline: 0; background: none; color: #120c20; font: inherit; font-size: 18px; font-weight: 700; }
    .cn-campo input::placeholder { color: #8d86ad; font-weight: 600; }
    .cn-sug { display: grid; gap: 4px; margin-top: 10px; text-align: left; }
    .cn-sug button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 50px; padding: 6px 12px; border: 0; border-radius: 12px; background: rgba(255, 255, 255, .06); color: #fff; font: inherit; text-align: left; cursor: pointer; }
    .cn-sug button:first-child { background: rgba(255, 210, 63, .16); box-shadow: inset 0 0 0 2px rgba(255, 210, 63, .45); }
    .cn-sug i { font-style: normal; font-size: 20px; flex: none; width: 26px; text-align: center; }
    .cn-sug span { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.2; } .cn-sug b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cn-sug small { color: var(--tenue, #a79fd0); font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cn-sug em { font-style: normal; color: var(--oro, #ffd23f); font-weight: 800; font-size: 13px; flex: none; }
    .cn-lleg { text-align: left; margin-top: 10px; display: grid; gap: 4px; } .cn-lleg h3 { position: sticky; top: -18px; z-index: 1; display: flex; justify-content: space-between; align-items: baseline; margin: 10px -4px 2px; padding: 8px 6px; font-size: 16px; color: var(--oro, #ffd23f); background: #160d30; border-bottom: 2px solid var(--filo, #3a2f60); } .cn-lleg h3 small { color: var(--lila, #cfc8ff); font-weight: 600; font-size: 13px; }
    .cn-lleg button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 48px; padding: 5px 12px; border: 0; border-radius: 12px; background: rgba(255, 255, 255, .06); color: #fff; font: inherit; text-align: left; cursor: pointer; content-visibility: auto; contain-intrinsic-size: auto 48px; }
    .cn-lleg i { font-style: normal; flex: none; min-width: 34px; text-align: center; font-weight: 900; color: var(--oro, #ffd23f); } .cn-lleg span { min-width: 0; display: flex; flex-direction: column; line-height: 1.2; } .cn-lleg b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cn-lleg small { color: var(--lila, #cfc8ff); font-size: 13px; }
    .cn-lleg .m1, .cn-lleg .m2, .cn-lleg .m3 { min-height: 58px; } .cn-lleg .m1 i, .cn-lleg .m2 i, .cn-lleg .m3 i { font-size: 28px; } .cn-lleg .m1 { background: rgba(255, 210, 63, .2); box-shadow: inset 0 0 0 2px rgba(255, 210, 63, .6); } .cn-lleg .m2 { background: rgba(200, 212, 235, .16); box-shadow: inset 0 0 0 2px rgba(200, 212, 235, .45); } .cn-lleg .m3 { background: rgba(214, 140, 80, .17); box-shadow: inset 0 0 0 2px rgba(214, 140, 80, .5); }
    .cn-nota { font-size: 13px; color: var(--tenue, #a79fd0) !important; margin: 10px 0 0 !important; }
    .cn-no { margin-top: 12px; padding: 12px; border-radius: 14px; background: rgba(210, 48, 74, .16); border: 2px solid rgba(210, 48, 74, .5); text-align: left; } .cn-no p { margin: 4px 0 10px; }
    .cn-papel { margin: 2px 0 12px !important; font-size: 17px; line-height: 1.3; overflow-wrap: anywhere; } .cn-papel span { color: #8af0ff; font-size: 14px; font-weight: 700; }
    .cn-img { width: 100%; border-radius: 14px; margin: 8px 0 12px; display: block; box-shadow: 0 5px 0 rgba(0, 0, 0, .5); }
    .cn-acc { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .cn-acc .ancho { grid-column: 1 / -1; }
    .cn-diario { text-align: left; margin-top: 14px; border-top: 2px solid var(--filo, #3a2f60); padding-top: 12px; } .cn-diario h3 { margin: 0 0 6px; font-size: 16px; }
    .cn-diario div { padding: 7px 0; border-bottom: 1px solid rgba(255, 255, 255, .07); color: #e8e4ff; font-size: 14px; } .cn-diario b { color: var(--oro, #ffd23f); margin-right: 6px; }
    .cn-pasos { list-style: none; margin: 10px 0 12px; padding: 0; display: grid; gap: 6px; text-align: left; counter-reset: paso; }
    .cn-pasos li { counter-increment: paso; display: grid; grid-template-columns: 34px 1fr; gap: 12px; align-items: center; padding: 7px 10px; border-radius: 14px; background: rgba(255, 255, 255, .06); box-shadow: inset 0 2px 0 rgba(255, 255, 255, .06), 0 3px 0 rgba(0, 0, 0, .35); color: #e8e4ff; font-size: 14.5px; line-height: 1.25; }
    .cn-pasos li::before { content: counter(paso); display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; background: linear-gradient(180deg, var(--oro, #ffd23f), var(--oro2, #f0a81e)); color: #241500; font-weight: 900; font-size: 18px; box-shadow: inset 0 2px 0 rgba(255, 255, 255, .55), 0 3px 0 rgba(0, 0, 0, .5); }
    .cn-pasos b { color: #fff; } .cn-pasos mark { background: var(--carmesi, #d2304a); color: #fff; font-weight: 900; padding: 1px 7px; border-radius: 7px; white-space: nowrap; }
    .cn-ops { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 12px 0; }
    .cn-ops div { padding: 14px 10px; border-radius: 14px; background: rgba(255, 255, 255, .07); box-shadow: inset 0 2px 0 rgba(255, 255, 255, .08), 0 3px 0 rgba(0, 0, 0, .4); font-weight: 800; line-height: 1.2; }
    .cn-ops div { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; }
    .cn-ops div.mio { outline: 3px solid var(--oro, #ffd23f); outline-offset: -3px; }
    .cn-ops .px { width: 100%; min-height: 48px; margin-top: auto; }
    .cn-red { display: flex; align-items: center; gap: 8px; margin: 10px 0 0; font-size: 14px; font-weight: 700; color: #cfc8ff; }
    .cn-red span { white-space: nowrap; }
    .cn-acc a[data-copia] { font-size: 16px; padding-left: 10px; padding-right: 10px; }
    .cn-no .cn-red { font-size: 13px; gap: 6px; } .cn-no .cn-red button { padding: 0 10px; }
    .cn-red button { min-height: 40px; padding: 0 14px; border-radius: 12px; border: 2px solid rgba(255, 255, 255, .22); background: rgba(255, 255, 255, .06); color: #fff; font: inherit; cursor: pointer; }
    .cn-red button[aria-pressed="true"] { background: #fff; color: #1a1040; border-color: #fff; box-shadow: 0 3px 0 rgba(0, 0, 0, .5); }
    .cn-aviso { margin: 10px 0 0; padding: 12px 14px; border-radius: 14px; background: #123a26; border: 2px solid #3ddc91; color: #eafff3; font-size: 15px; line-height: 1.35; font-weight: 700; }
    .cn-aviso.mal { background: #3a2a10; border-color: var(--oro, #ffd23f); color: #fff6d8; }
    .cn-aviso big { display: inline-block; padding: 0 10px; margin: 0 2px; border-radius: 8px; background: #fff; color: #10301f; font-size: 20px; font-weight: 900; user-select: all; -webkit-user-select: all; }
    .cn-aviso button { margin-left: 6px; padding: 6px 10px; border-radius: 9px; border: 0; background: rgba(255, 255, 255, .16); color: inherit; font: inherit; cursor: pointer; }
    .cn-ops i { display: block; font-style: normal; font-size: 30px; font-weight: 900; color: var(--oro, #ffd23f); }
    .cn-reloj { font-size: 44px; font-weight: 900; font-variant-numeric: tabular-nums; color: var(--oro, #ffd23f); letter-spacing: -.02em; line-height: 1.1; margin: 6px 0; text-shadow: 0 4px 0 rgba(0, 0, 0, .5); }
    @media (max-width: 760px) { .cn-fondo.abajo { padding: 0; } .cn-fondo.abajo .cn-caja { width: 100%; border-radius: 22px 22px 0 0; border-width: 2px 0 0; padding-bottom: calc(18px + var(--sb, 0px)); max-height: 82%; } }`;
  document.head.appendChild(css);

  let cerrarAhora = null;
  function ventana(html, { clase = "", alCerrar } = {}) {
    cerrarAhora?.(true);
    const f = document.createElement("div"); f.className = `cn-fondo ${clase}`; f.innerHTML = `<div class="cn-caja" role="dialog" aria-modal="true"><button class="cn-x" aria-label="Cerrar">×</button>${html}</div>`;
    const tecla = (e) => { if (e.key === "Escape") cerrar(); };
    const cerrar = (otra) => { f.remove(); removeEventListener("keydown", tecla); cerrarAhora = null; if (otra !== true) { if (new URLSearchParams(location.search).has("yo")) history.replaceState(null, "", location.pathname + location.hash); alCerrar?.(); } };
    f.addEventListener("click", (e) => { if (e.target === f || e.target.closest(".cn-x, [data-cerrar]")) cerrar(); });
    addEventListener("keydown", tecla); cerrarAhora = cerrar;
    document.body.appendChild(f); return f;
  }

  // ── cómo entrar (y la bienvenida de la primera visita, que es la misma hoja con otro título) ──
  function entrar(bienvenida) {
    try { localStorage.setItem("pdc_visto", "1"); } catch {}
    const f = ventana(`<h2>${bienvenida ? "Un planeta donde cada comentario es un vecino" : "Cómo entrar en el planeta"}</h2>
      <p>${bienvenida ? "Lo construimos entre todos. Entrar es gratis: cuesta un comentario." : "Es gratis: cuesta un comentario."}</p>
      <ol class="cn-pasos"><li><span>Comenta <mark>ME APUNTO</mark> en el último vídeo de <b>@planetadesdecero</b> (el botón de abajo te lo copia y te lleva) y <b>suscríbete</b> o síguenos, para no perderte tu llegada.</span></li>
        <li><span>Esa noche, a las <b>23:00</b>, llegas en la nave con tu nombre.</span></li>
        <li><span>Vuelve aquí, <b>busca tu @</b> y comparte tu carnet.</span></li></ol>
      ${apuntarme()}
      <div class="cn-acc"><button type="button" class="px oro ancho" data-buscar>🔎 Ya comenté: buscar mi @</button></div>
      <p class="cn-nota">${bienvenida ? "Toca fuera para pasear por el planeta." : "¿Quieres un oficio? Dilo en el comentario: «ME APUNTO, quiero ser…». 🌍 In English: comment «JOIN ME»."}</p>`, { clase: "abajo" });
    f.querySelector("[data-buscar]").addEventListener("click", () => pedir());
  }

  // ── qué se vota hoy ──
  function votar() {
    const v = datos?.votacion; if (!v) return;
    const mio = miVoto();
    ventana(`<h2>🗳️ ${v.pregunta ? esc(v.pregunta) : "Hoy se vota"}</h2><p>Lo que gane se construye en el episodio de esta noche. Si hay empate, decide el Emperador.</p>
      ${redes()}
      <div class="cn-ops">${v.opciones.map((o, i) => `<div class="${mio === i ? "mio" : ""}"><i>${i + 1}</i>${esc(o)}<a class="px oro" data-copia="${i + 1}" data-voto="${i}" href="${esc(enlaceDe())}" target="_blank" rel="noopener">${mio === i ? "✓ Votaste · repetir" : "Votar"}</a></div>`).join("")}</div>
      <div class="cn-aviso" hidden role="status"></div>
      <p class="cn-nota">«Votar» copia tu voto y abre el episodio: solo tienes que <b>pegarlo en los comentarios</b>. Cuenta un voto por persona (vale el último).</p>`, { clase: "abajo" });
  }

  // ── comentar desde la web (votar y «ME APUNTO») ──
  // La web no tiene servidor ni cuentas: el voto sigue siendo un comentario, que además es lo que mueve los vídeos. Lo que hace
  // la web es dejarlo a un toque: copia el texto y abre el episodio en la red elegida (se recuerda en el aparato, igual que el voto).
  // El enlace es un <a> de verdad, para que el iPhone lo abra dentro del mismo toque; si no deja copiar, se dice qué escribir.
  const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} return null; };
  const redMia = () => (mem("pdc_red") === "youtube" ? "youtube" : "instagram");
  const enlaceDe = (red = redMia()) => { const e = datos?.votacion?.enlaces || datos?.episodio || {}; return e[red] || (red === "youtube" ? YT : IG); };
  const miVoto = () => { try { const m = JSON.parse(mem("pdc_voto") || "null"); return m && datos?.votacion && m.dia === datos.votacion.dia ? m.i : null; } catch { return null; } };
  const redes = () => `<div class="cn-red"><span>Comento en:</span>${[["instagram", "Instagram"], ["youtube", "YouTube"]].map(([k, n]) => `<button type="button" data-red="${k}" aria-pressed="${redMia() === k}">${n}</button>`).join("")}</div>`;
  const apuntarme = () => `${redes()}<div class="cn-acc"><a class="px rojo ancho" data-copia="ME APUNTO" href="${esc(enlaceDe())}" target="_blank" rel="noopener">📋 Copiar «ME APUNTO» y abrir</a></div><div class="cn-aviso" hidden role="status"></div>`;
  function copiar(txt, alFallar) {
    if (navigator.clipboard?.writeText) { try { navigator.clipboard.writeText(txt).catch(() => { if (!viejo(txt)) alFallar(); }); return; } catch {} }
    if (!viejo(txt)) alFallar();
  }
  function viejo(txt) { // navegadores sin portapapeles moderno: un campo escondido, seleccionar y copiar
    try { const a = document.createElement("textarea"); a.value = txt; a.readOnly = true; a.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px"; document.body.appendChild(a); a.select(); a.setSelectionRange(0, txt.length); const ok = document.execCommand("copy"); a.remove(); return ok; } catch { return false; }
  }
  function pintarVoto() {
    const v = document.getElementById("voto"), d = datos; if (!v || d?.votacion?.opciones?.length !== 2) return;
    const m = miVoto();
    v.innerHTML = m != null ? `✅ <span>Votaste: <b>${esc(d.votacion.opciones[m])}</b></span> ›` : `🗳️ <span>Vota: <b>${esc(d.votacion.opciones[0])}</b> o <b>${esc(d.votacion.opciones[1])}</b></span> ›`;
    v.hidden = false; document.body.classList.add("con-voto");
  }
  document.addEventListener("click", (e) => {
    const r = e.target.closest(".cn-red [data-red]");
    if (r) { mem("pdc_red", r.dataset.red); const caja = r.closest(".cn-caja"); caja.querySelectorAll(".cn-red [data-red]").forEach((b) => b.setAttribute("aria-pressed", String(b === r))); caja.querySelectorAll("a[data-copia]").forEach((a) => { a.href = enlaceDe(); }); return; }
    const a = e.target.closest("a[data-copia], button[data-copia]"); if (!a) return;
    const txt = a.dataset.copia, caja = a.closest(".cn-caja"), av = caja?.querySelector(".cn-aviso"), esVoto = a.dataset.voto != null, donde = redMia() === "youtube" ? "YouTube" : "Instagram";
    const bien = () => { if (!av) return; av.className = "cn-aviso"; av.hidden = false; av.innerHTML = `✅ ${esVoto ? "Voto copiado" : "Copiado"}: <big>${esc(txt)}</big><br>Pégalo en los comentarios del vídeo que se ha abierto en ${donde}. <button type="button" data-copia="${esc(txt)}"${esVoto ? ` data-voto="${esc(a.dataset.voto)}"` : ""}>Copiar otra vez</button>`; };
    const mal = () => { if (!av) return; av.className = "cn-aviso mal"; av.hidden = false; av.innerHTML = `✍️ Tu móvil no ha dejado copiarlo. Escribe tú en los comentarios del vídeo: <big>${esc(txt)}</big>`; };
    bien(); copiar(txt, mal);
    if (esVoto && datos?.votacion) { mem("pdc_voto", JSON.stringify({ dia: datos.votacion.dia, i: Number(a.dataset.voto) })); pintarVoto();
      caja?.querySelectorAll(".cn-ops > div").forEach((d, i) => { const m = i === Number(a.dataset.voto); d.classList.toggle("mio", m); const b = d.querySelector("a[data-copia]"); if (b) b.textContent = m ? "✓ Votaste · repetir" : "Votar"; }); }
  });

  // ── cuenta atrás del próximo episodio: cada noche a las 23:00 de Madrid, estés donde estés ──
  function falta() {
    let m; try { m = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Madrid" })); } catch { m = new Date(); }
    let s = 23 * 3600 - (m.getHours() * 3600 + m.getMinutes() * 60 + m.getSeconds()); const recien = s <= 0 && s > -1200; if (s <= 0) s += 86400;
    return { s, recien };
  }
  const dd = (n) => String(n).padStart(2, "0");
  const reloj = (s) => `${dd(Math.floor(s / 3600))}:${dd(Math.floor(s / 60) % 60)}:${dd(s % 60)}`;
  const corto = (s) => s >= 3600 ? `${Math.floor(s / 3600)} h ${dd(Math.floor(s / 60) % 60)} min` : `${dd(Math.floor(s / 60))}:${dd(s % 60)}`;
  function latido() {
    const { s, recien } = falta(), b = document.getElementById("ep-t"), ep = document.getElementById("ep");
    if (b) { const t = recien ? "¡Nuevo!" : corto(s); if (b.textContent !== t) b.textContent = t; ep.classList.toggle("ya", recien || s < 3600); }
    const r = document.querySelector(".cn-reloj"); if (r) r.textContent = reloj(s);
  }
  function episodio() {
    ventana(`<h2>⏳ Próximo episodio</h2><div class="cn-reloj">${reloj(falta().s)}</div>
      <p>Cada noche a las <b>23:00</b> (hora de Madrid) sale un episodio: llegan en la nave quienes comentaron <b>ME APUNTO</b> y se construye lo que se votó.</p>
      <div class="cn-acc"><a class="px rojo" href="${IG}" target="_blank" rel="noopener">Verlo en Instagram</a><a class="px liso" href="${YT}" target="_blank" rel="noopener">Verlo en YouTube</a></div>`);
  }

  // ── buscar tu @: sugerencias mientras escribes ──
  const etiqueta = (h) => [h.usuario && limpio(h.nombre) !== limpio(h.usuario) ? `@${h.usuario}` : "", h.rol || "", h.red === "youtube" ? "YouTube" : ""].filter(Boolean).join(" · ");
  function parecidos(q) {
    if (!q || !datos) return [];
    const l = (datos.habitantes || []).map((h) => { const u = limpio(h.usuario), n = limpio(h.nombre); return { h, k: u === q || n === q ? 0 : u.startsWith(q) || n.startsWith(q) ? 1 : u.includes(q) || n.includes(q) ? 2 : 9 }; }).filter((x) => x.k < 9);
    return l.sort((a, b) => a.k - b.k).slice(0, 6).map((x) => x.h);
  }
  function pedir(valor = "", aviso = "") {
    const f = ventana(`<h2>🔎 Busca tu @</h2><p>Tu usuario de Instagram o de YouTube. Te enseñamos dónde vives y tu carnet.</p>
      <form class="cn-fila" autocomplete="off"><label class="cn-campo"><span aria-hidden="true">@</span><input name="u" placeholder="tu_usuario" aria-label="Tu usuario" inputmode="text" enterkeyhint="search" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" value="${esc(limpio(valor))}"></label><button class="px oro">Buscar</button></form>
      <div class="cn-sug" aria-live="polite"></div>${aviso}`, { clase: "arriba" });
    const i = f.querySelector("input"), sug = f.querySelector(".cn-sug");
    const pintar = () => { const l = parecidos(limpio(i.value)); sug.innerHTML = l.map((h) => `<button type="button" data-u="${esc(h.usuario || h.nombre)}"><i>${(PlanetaMotor.RANGOS[h.rango || 0] || PlanetaMotor.RANGOS[0])[1]}</i><span><b>${esc(h.nombre)}</b><small>${esc(etiqueta(h))}</small></span><em>Día ${esc(h.dia || 1)}</em></button>`).join(""); };
    i.addEventListener("input", () => { f.querySelector(".cn-no")?.remove(); pintar(); });
    sug.addEventListener("click", (e) => { const b = e.target.closest("[data-u]"); if (b) buscar(b.dataset.u); });
    f.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); const q = limpio(i.value), l = parecidos(q); buscar(l.length && limpio(l[0].usuario) !== q && limpio(l[0].nombre) !== q && l.length === 1 ? l[0].usuario || l[0].nombre : i.value); });
    i.focus(); i.setSelectionRange?.(i.value.length, i.value.length);
    App.api().then((d) => { datos ||= d; if (!aviso) pintar(); }).catch(() => {});
  }
  // ── 🏅 el orden de llegada: quién fue el n.º 1, el 2… y qué día vino cada uno (idea del creador, 23-12-2026) ──
  function llegadas() {
    const H = (datos?.habitantes || []).filter((h) => !h.sn); if (!H.length) return App.api().then((d) => { datos ||= d; if (datos.habitantes?.length) llegadas(); }).catch(() => {});
    const f = ventana(`<h2>🏅 Por orden de llegada</h2><p>Los vecinos del planeta, del primero al último. Toca a cualquiera para ver su carnet.</p>
      <label class="cn-campo"><span aria-hidden="true">🔎</span><input placeholder="Nombre o número" aria-label="Busca un nombre o un número" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false"></label><div class="cn-lleg"></div>`, { clase: "arriba" });
    const i = f.querySelector("input"), caja = f.querySelector(".cn-lleg"), POR = new Map(); H.forEach((h) => POR.set(h.dia || 1, (POR.get(h.dia || 1) || 0) + 1));
    // (pulido, 24-12-2026) con 3.000 vecinos, cada tecla repintaba las 3.000 filas. Ahora: lo que se busca en cada vecino se prepara una vez, se pinta por tandas de 120
    // (las siguientes, al llegar abajo o al tocar «Ver más») y se espera a que se deje de teclear un momento.
    const CLAVE = H.map((h) => limpio(h.nombre) + "\n" + limpio(h.usuario)), TANDA = 120; let cola = [], dia = null, espera = 0, ojo = null;
    const fila = (k) => { const h = H[k], n = k + 1; let out = "";
      if ((h.dia || 1) !== dia) { dia = h.dia || 1; out += `<h3>🚀 Día ${dia}<small>${POR.get(dia) === 1 ? "llegó 1" : `llegaron ${POR.get(dia)}`}</small></h3>`; }
      return out + `<button type="button" data-u="${esc(h.usuario || h.nombre)}" class="${n < 4 ? `m${n}` : ""}"><i>${["🥇", "🥈", "🥉"][k] || n}</i><span><b>${esc(h.nombre)}</b><small>${n < 4 ? `N.º ${n} · ` : ""}${esc(h.rol || "Constructor")}</small></span></button>`; };
    const tanda = () => { caja.querySelector(".cn-mas")?.remove(); let out = ""; for (const k of cola.splice(0, TANDA)) out += fila(k);
      if (cola.length) out += `<button type="button" class="cn-mas" data-mas="1"><i>▾</i><span><b>Ver más</b><small>quedan ${cola.length}</small></span></button>`; caja.insertAdjacentHTML("beforeend", out);
      const mas = caja.querySelector(".cn-mas"); if (mas && ojo) ojo.observe(mas); };
    if ("IntersectionObserver" in window) ojo = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { ojo.disconnect(); tanda(); } }, { rootMargin: "400px" });
    const pintar = () => { const q = limpio(i.value), num = /^\d+$/.test(q) ? Number(q) : 0; cola = []; dia = null; if (ojo) ojo.disconnect();
      for (let k = 0; k < H.length; k++) if (!q || k + 1 === num || CLAVE[k].includes(q)) cola.push(k);
      if (!cola.length) { caja.innerHTML = `<p>Nadie con ese nombre. Si aún no vives aquí, comenta <b>ME APUNTO</b> y suscríbete.</p>`; return; } caja.textContent = ""; tanda(); };
    i.addEventListener("input", () => { clearTimeout(espera); espera = setTimeout(pintar, 140); }); caja.addEventListener("click", (e) => { if (e.target.closest("[data-mas]")) return tanda(); const b = e.target.closest("[data-u]"); if (b) buscar(b.dataset.u); }); pintar();
  }
  const dePersona = (q) => motor.gente.find((x) => x.apuntado && limpio(x.usuario) === q) || motor.gente.find((x) => x.apuntado && limpio(x.nombre) === q); // por su @ (aunque lleve otro nombre) o por su nombre
  async function buscar(u) {
    const q = limpio(u); if (!q) return pedir();
    ventana(`<h2>Buscando a @${esc(q)}…</h2><p>Un momento: hay mucha gente en el planeta.</p>`);
    try { await cargar(); } catch { return pedir(u, `<div class="cn-no"><b>No se ha podido cargar el planeta.</b><p>Prueba otra vez en un momento.</p></div>`); }
    const p = dePersona(q);
    if (!p) return pedir(u, `<div class="cn-no"><b>@${esc(q)} aún no vive aquí.</b><p>Comenta <b>ME APUNTO</b> en el último vídeo, suscríbete, y esta noche, a las 23:00, llegas en la nave 🚀 Si ya comentaste hoy, vuelve después del episodio.</p>
      ${apuntarme()}</div>`);
    history.replaceState(null, "", `?yo=${encodeURIComponent(q)}${location.hash}`);
    const P = papelDe(p), cv = carnet(p), url = cv.toDataURL("image/png");
    const f = ventana(`<h2>${esc(p.nombre)} vive aquí</h2>
      <p class="cn-papel"><b>${esc(P.papel)}</b>${P.teclado ? "<br><span>Lo eligió su teclado ⌨️</span>" : ""}</p>
      <div class="cn-acc"><button class="px oro" data-a="mapa">🗺️ Dónde está</button><button class="px liso" data-a="casa">🚪 Ver su casa</button></div>
      <img class="cn-img" alt="Tarjeta de ${esc(p.nombre)}" src="${url}">
      <div class="cn-acc"><button class="px oro" data-a="compartir">📤 Compartir</button><button class="px liso" data-a="bajar">⬇️ Descargar</button></div>
      <p class="cn-nota" data-nota>Súbela a tus historias y menciona a @planetadesdecero 🪐<br>Truco: pon el sticker de enlace justo encima de la dirección.</p>
      <div class="cn-diario"><h3>📖 Su diario</h3>${diario(p).map(([d, t]) => `<div><b>Día ${d}</b> ${esc(t)}</div>`).join("")}</div>`);
    const nombre = `planeta-${q.replace(/[^a-z0-9._-]/g, "") || "habitante"}.png`;
    // 📤 El iPhone solo abre «compartir» si se pide dentro del mismo toque: por eso el archivo se prepara YA, al enseñar la tarjeta,
    // y al pulsar no se espera a nada. Si aún no estuviera (móvil muy lento) o el móvil no sabe compartir imágenes, se descarga.
    let archivo = null, enlaceBlob = null; try { cv.toBlob((blob) => { if (!blob) return; try { archivo = new File([blob], nombre, { type: "image/png" }); } catch {} try { enlaceBlob = URL.createObjectURL(blob); } catch {} }, "image/png"); } catch {}
    const texto = `${P.teclado ? `Mi teclado dice que soy «${P.papel}» en el Planeta desde Cero` : "Vivo en el Planeta desde Cero"} 🪐 @planetadesdecero · https://${WEB}/?yo=${encodeURIComponent(q)}`;
    const nota = f.querySelector("[data-nota]"), avisa = (t) => { if (nota) nota.textContent = t; };
    f.addEventListener("click", (e) => {
      const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
      if (a === "casa") { const r = e.target.closest("[data-a]").getBoundingClientRect(); if (!window.PlanetaVista?.entrar) return avisa("El planeta aún se está cargando. Prueba en un momento."); cerrarAhora?.(); window.PlanetaVista.entrar({ persona: p }, r); return; } // 🚪 su casa por dentro (js/planeta-interior.js)
      if (a === "mapa") { // sin recargar: la cámara se va con esa persona
        if (window.PlanetaVista?.seguirA?.(p.nombre)) return cerrarAhora?.();
        f.remove(); location.hash = "#?seguir=" + encodeURIComponent(p.nombre); location.reload(); return;
      }
      const bajar = () => { const l = document.createElement("a"); l.href = enlaceBlob || url; l.download = nombre; l.rel = "noopener"; document.body.appendChild(l); l.click(); l.remove(); avisa("Guardada en tus descargas. En el iPhone también puedes dejar el dedo sobre la imagen y elegir «Guardar en Fotos»."); };
      if (a === "bajar") return bajar();
      let puede = false; try { puede = Boolean(archivo && navigator.share && navigator.canShare?.({ files: [archivo] })); } catch {}
      if (!puede) return bajar();
      try { navigator.share({ files: [archivo], text: texto }).catch((err) => { if (err?.name !== "AbortError") bajar(); }); } catch { bajar(); }
    });
  }

  // ── la cabecera, el muelle y los enlaces directos ──
  document.getElementById("mu-busca")?.addEventListener("click", () => pedir());
  { let mira = 0; const pon = setInterval(() => { const b = document.querySelector(".pl-ver-lista"); if (++mira > 120) clearInterval(pon); if (!b) return; clearInterval(pon); const n = document.createElement("button"); n.type = "button"; n.className = b.className.replace("pl-ver-lista", "").trim(); n.textContent = "🏅 Los primeros"; n.addEventListener("click", llegadas); b.after(n); }, 250); } // el botón, al lado de «Habitantes»
  document.getElementById("mu-entra")?.addEventListener("click", () => entrar(false));
  document.getElementById("ep")?.addEventListener("click", episodio);
  document.getElementById("voto")?.addEventListener("click", votar);
  latido(); setInterval(latido, 1000);
  App.api().then((d) => {
    datos = d; if (!d.existe) return;
    const sub = document.getElementById("cab-sub"), n = Math.max((d.habitantes || []).length, d.seguidores || 0);
    if (sub) sub.innerHTML = `Día ${esc(d.dia)} · ${esc(App.num(n))} vecinos`;
    const v = document.getElementById("voto");
    pintarVoto();
  }).catch(() => {});
  const yo = new URLSearchParams(location.search).get("yo");
  let visto = true; try { visto = Boolean(localStorage.getItem("pdc_visto")); } catch {}
  if (falta().s > 86400 - 110) visto = true; // está llegando la nave: que nada la tape (la bienvenida saldrá en la próxima visita)
  if (yo) buscar(yo);
  else if (!visto && !/seguir=|ir=/.test(location.hash)) setTimeout(() => { if (!cerrarAhora) entrar(true); }, 1400); // primero se ve el planeta; luego, qué es
  window.Carnet = { buscar, pedir, llegadas, entrar, carnet: async (u) => { await cargar(); const p = dePersona(limpio(u)); return p && carnet(p); } };
})();
