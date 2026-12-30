// Sección «Planeta» (@planetadesdecero, cuentas/planetadesdecero/SERIE.md): el planeta en tiempo real, como un juego.
// Arrastra para moverte (da la vuelta entera), rueda/pellizco o +/− para acercarte, pasa el ratón o toca una personita
// para ver quién es y qué hace. Minimapa abajo a la derecha (tócalo para ir allí). Motor: js/planeta-motor.js.
// Datos: GET /api/planeta (día, población = seguidores, apuntados, nombre del planeta).
(() => {
  const esc = App.esc;
  // 🚪 Entrar en las casas: el archivo de los interiores (js/planeta-interior.js) solo se descarga la primera vez que alguien pulsa «Entrar»
  const INTERIOR = (document.currentScript?.src || "js/planeta.js").replace(/\/v\/[\w-]+\//, "/").replace(/planeta\.js(\?.*)?$/, "planeta-interior.js");
  let motor = null, raf = 0, ultimo = 0, cam = null, datos = null, fijado = null, seguir = null;

  // Zona secreta: solo la pide la web pública (window.PLANETA_SECRETO = { lugar, hasta }). Hasta esa hora ese lugar no sale
  // en las listas, no da fichas y lleva niebla encima; al llegar la hora se despeja solo. En el panel no hay nada de esto.
  const SEC = window.PLANETA_SECRETO || null, SEC_HASTA = SEC ? Date.parse(SEC.hasta) : 0;
  const esSecreto = (id) => Boolean(SEC && id === SEC.lugar && Date.now() < SEC_HASTA);
  function enSecreto(x, y) {
    const L = SEC && motor && esSecreto(SEC.lugar) ? motor.LUGARES[SEC.lugar] : null; if (!L) return false;
    let dx = x - L.x; if (dx > motor.PW / 2) dx -= motor.PW; if (dx < -motor.PW / 2) dx += motor.PW;
    return Math.abs(dx) < 500 && y - L.y > -420 && y - L.y < 290;
  }
  function niebla(g, W, H, t) {
    const L = SEC && motor && esSecreto(SEC.lugar) ? motor.LUGARES[SEC.lugar] : null; if (!L) return;
    let dx = L.x - cam.x; if (dx > motor.PW / 2) dx -= motor.PW; if (dx < -motor.PW / 2) dx += motor.PW;
    const z = cam.z, sx = W / 2 + dx * z, sy = H / 2 + (L.y - 65 - cam.y) * z, rx = 700 * z, ry = 520 * z;
    if (sx + rx < 0 || sx - rx > W || sy + ry < 0 || sy - ry > H) return;
    g.save(); g.translate(sx, sy); g.scale(rx, ry);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, "#221e35"); f.addColorStop(0.78, "#2a2540"); f.addColorStop(0.9, "rgba(52,46,76,.93)"); f.addColorStop(1, "rgba(70,62,98,0)");
    g.fillStyle = f; g.fillRect(-1, -1, 2, 2);
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + t * 0.05 * (i % 2 ? 1 : -1), r = 0.55 + 0.2 * Math.sin(i * 2.3), x = Math.cos(a) * r, y = Math.sin(a) * r * 0.9, n = g.createRadialGradient(x, y, 0, x, y, 0.34); n.addColorStop(0, "rgba(120,110,160,.3)"); n.addColorStop(1, "rgba(120,110,160,0)"); g.fillStyle = n; g.fillRect(x - 0.34, y - 0.34, 0.68, 0.68); }
    g.restore();
    if (z >= 0.5) { const px = Math.max(14, Math.min(30, 7 * z)) * Math.min(2, devicePixelRatio || 1); g.font = `800 ${px}px system-ui, sans-serif`; g.textAlign = "center"; g.fillStyle = "rgba(0,0,0,.5)"; g.fillText("❓ Tierras sin explorar", sx, sy + 2); g.fillStyle = "#cfc8ff"; g.fillText("❓ Tierras sin explorar", sx, sy); g.textAlign = "start"; }
  }

  function pintar(el, ctx) {
    if (!ctx.nueva && motor) return;
    salir();
    el.innerHTML = `<div class="pl-marco"><button type="button" class="mapa-ampliar" data-ampliar aria-label="Ampliar el mapa"></button>
      <canvas class="pl-lienzo" aria-label="El planeta"></canvas>
      <div class="pl-hud"><span class="pl-chip" id="pl-dia">Día —</span><span class="pl-chip" id="pl-pob">Población —</span><span class="pl-chip" id="pl-hora" hidden></span><span class="pl-chip pl-invasion" id="pl-inv" hidden></span><span class="pl-chip pl-energia" id="pl-ener" title="Tu batería es tu fuerza: cada 100 % sumado entre todos cuenta como un defensor más y carga el escudo del palacio" hidden></span><span class="pl-chip pl-torretas" id="pl-torr" title="Las montan los ingenieros y herreros del planeta, una por noche. La noche del 31, disparan" hidden></span><button type="button" class="pl-chip pl-ejercitos" id="pl-ejer" aria-expanded="false" hidden></button><span class="pl-chip tenue" id="pl-nom">Planeta sin nombre</span></div>
      <div class="pl-ir"><button class="boton peq" data-ir="palacio">👑 Palacio</button><button class="boton peq pl-ver-lista" aria-expanded="false">👥 Habitantes</button><button class="boton peq pl-ver-vecino" hidden>⭐ Vecino del día</button><button class="boton peq pl-ver-mapa" aria-expanded="false">🗺️ Mapa del Explorador</button><button class="boton peq pl-ver-soc" aria-expanded="false">🏛️ Sociedad</button><a class="boton peq" href="#mando">📋 Control</a><select class="campo pl-sel" aria-label="Ir a un lugar"><option value="">Ir a…</option></select></div>
      <div class="pl-zoom"><button class="boton peq" data-z="1" aria-label="Acercar">+</button><button class="boton peq" data-z="-1" aria-label="Alejar">−</button></div>
      <canvas class="pl-mini" width="240" height="113" aria-label="Minimapa"></canvas>
      <div class="pl-ficha" hidden></div>
      <aside class="pl-lista" hidden aria-label="Habitantes">
        <div class="pl-lista-cab"><b>Habitantes</b><button class="boton peq pl-cerrar" aria-label="Cerrar">✕</button></div>
        <input class="campo pl-buscar" type="search" placeholder="Buscar por nombre…" aria-label="Buscar habitante">
        <select class="campo pl-filtro" aria-label="Filtrar por lugar"><option value="">Todos los lugares</option></select>
        <div class="pl-filas"></div>
      </aside>
      <aside class="pl-lista pl-soc" hidden aria-label="Sociedad">
        <div class="pl-lista-cab"><b>🏛️ Sociedad</b><button class="boton peq pl-cerrar-soc" aria-label="Cerrar">✕</button></div>
        <div class="pl-soc-tabs" role="tablist"><button role="tab" data-t="oficios" aria-selected="true">Oficios</button><button role="tab" data-t="turnos">Turnos</button><button role="tab" data-t="rangos">Rangos</button><button role="tab" data-t="amores">💞</button></div>
        <div class="pl-filas pl-soc-cuerpo"></div>
      </aside>
      <aside class="pl-lista pl-ejercs" hidden aria-label="Ejércitos">
        <div class="pl-lista-cab"><b>⚔️ Ejércitos</b><button class="boton peq pl-cerrar-ejer" aria-label="Cerrar">✕</button></div>
        <input class="campo pl-buscar-ejer" type="search" placeholder="Busca tu @ o tu ejército…" aria-label="Buscar ejército">
        <div class="pl-filas pl-ejer-filas"></div>
      </aside>
      <aside class="pl-lista pl-mapa" hidden aria-label="Mapa del Explorador">
        <div class="pl-lista-cab"><b>🗺️ Mapa del Explorador</b><button class="boton peq pl-cerrar-mapa" aria-label="Cerrar">✕</button></div>
        <canvas class="pl-mapa-lienzo" width="640" height="302"></canvas>
        <div class="pl-filas pl-viajes"></div>
      </aside>
    </div>`;
    cargar(el);
  }

  // en la web hay una cabecera encima del mapa: la ficha no se mete debajo (y al seguir a alguien en el móvil, se le deja un poco más abajo)
  const techoF = () => { const c = document.querySelector("header.cab"); return c ? Math.round(c.getBoundingClientRect().bottom) - 8 : 8; };
  async function cargar(el) {
    const yo = (cargar.n = (cargar.n || 0) + 1); // si la sección se pinta dos veces seguidas, solo monta la última carga
    try { datos = await App.api("/api/planeta"); if (yo !== cargar.n) return; }
    catch (e) { el.innerHTML = App.ui.vacio({ icono: "alerta", titulo: "El planeta no responde", texto: esc(e.message) }); return; }
    if (!datos.existe) { el.innerHTML = App.ui.vacio({ icono: "planeta", titulo: "Aún no hay planeta", texto: "Es la cuenta @planetadesdecero: cuando exista, aquí podrás pasearte por él." }); return; }
    el.querySelector("#pl-dia").textContent = `Día ${datos.dia}`;
    el.querySelector("#pl-pob").textContent = `${App.num(Math.max((datos.habitantes || []).length, datos.seguidores || 0))} vecinos`;
    el.querySelector("#pl-nom").textContent = datos.nombre_planeta || "Planeta sin nombre";
    // #planeta?prueba=300 → simula 300 seguidores (para ver cómo se llenará)
    const prueba = Number(new URLSearchParams(location.hash.split("?")[1] || "").get("prueba")) || 0;
    if (prueba) { datos = { ...datos, seguidores: prueba }; el.querySelector("#pl-pob").textContent = `${App.num(prueba)} vecinos (prueba)`; }
    if (datos.portada && !prueba && !/[?&](ir|seguir|z)=/.test(location.hash)) portada(el, datos.portada);
    await Promise.race([PlanetaMotor.preparar(datos.semilla, datos), new Promise((ok) => setTimeout(ok, 4000))]); if (yo !== cargar.n) return;
    if (portada.lista) { await Promise.race([portada.lista, new Promise((ok) => setTimeout(ok, 1200))]); await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0))); if (yo !== cargar.n) return; } // que se vea la portada antes de ponerse a construir
    motor = PlanetaMotor.crear({ estado: datos, semilla: datos.semilla }); portada.lista = null; if (portada.im) motor.portada?.(portada.im, datos.portada.z);
    if (datos.lejos && !prueba && motor.fotoLejos) { const f = new Image(), M = motor; f.decoding = "async"; f.onload = () => M.fotoLejos(f); f.src = datos.lejos; M.fotosLejos?.((a, b) => new Promise((ok, mal) => { const q = new Image(); q.decoding = "async"; q.onload = () => ok(q); q.onerror = mal; q.src = datos.lejos.replace(".webp", `-${a}-${b}.webp`); })); } // 🖼️ el mapa de lejos, ya pintado por el servidor (si falla, se pinta aquí como siempre)
    motor.ahorro?.(true); // 🔋 (aguante) con miles de vecinos, los que no se ven van a zancadas: el móvil no se ahoga
    const sel = el.querySelector(".pl-sel");
    for (const L of Object.values(motor.LUGARES)) if (!esSecreto(L.id)) sel.insertAdjacentHTML("beforeend", `<option value="${L.id}">${esc(L.nombre)}</option>`);
    const q = new URLSearchParams(location.hash.split("?")[1] || ""), P = motor.LUGARES[q.get("ir")] || motor.LUGARES.palacio;
    cam = { x: P.x, y: P.y, z: Number(q.get("z")) || (innerWidth < 760 ? 4.5 : 6) };
    montar(el);
    if (!prueba && llegaNave(el)) return;
    if (!prueba && !q.get("seguir") && !q.get("ir")) verEpoca(q.get("epoca")); // #planeta?epoca=1 la repite
    const sg = q.get("seguir"); if (sg) { seguir = motor.gente.find((p) => p.nombre === sg) || null; if (seguir) { cam.x = seguir.x; cam.y = seguir.y; cam.z = Math.max(cam.z, 8); } }
  }

  // 🖼️ (26-12-2026) LA PORTADA: mientras el móvil monta el planeta se ve ya el palacio de hoy, pintado por el servidor (planeta-foto.mjs) con la misma cámara con la
  // que se abre. Cuando el motor está listo, dibuja encima y empieza a moverse. Son unos 100 KB y, si falla, se entra como siempre.
  function portada(el, P) { portada.lista = new Promise((ok) => { const im = new Image(); im.onerror = ok; im.onload = () => { portada.im = im; try { const cv = el.querySelector(".pl-lienzo"), r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (!motor) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); const g = cv.getContext("2d"), z = innerWidth < 760 ? 4.5 : 6, k = z / P.z; g.imageSmoothingEnabled = false; g.fillStyle = "#120c20"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, Math.round(cv.width / 2 - im.width * k / 2), Math.round(cv.height / 2 - im.height * k / 2), Math.round(im.width * k), Math.round(im.height * k)); } } catch {} ok(); }; im.src = P.n; }); }

  // 🚀 a las 23:00, la nave en directo: aterriza a los 12 s y bajan todos los nuevos en un minuto largo (datos.nave la pone planeta-web.mjs)
  const NAVE = { espera: 12, dura: 75 };
  function llegaNave(el) {
    const t0 = Date.parse(datos.nave || ""); if (!t0) return false; const falta = NAVE.espera - (Date.now() - t0) / 1000; if (falta > NAVE.espera || falta < -NAVE.dura) return false;
    const los = (datos.habitantes || []).filter((h) => h.dia === datos.dia).map((h) => h.usuario || h.nombre); if (!los.length || !motor.llegadaViva) return false;
    const L = motor.llegadaViva(falta, los, NAVE.dura); cam.x = L.x; cam.y = L.y + 18; cam.z = Math.max(2.2, Math.min(innerWidth / 190, innerHeight / 230));
    const c = document.createElement("div"); c.setAttribute("role", "status"); c.style.cssText = "position:absolute;left:50%;top:172px;transform:translateX(-50%);z-index:6;padding:9px 14px;background:#160f22;color:#fff;border:3px solid #ffd23f;font-weight:700;font-size:15px;text-align:center;pointer-events:none;white-space:nowrap";
    c.textContent = `🚀 ¡Llega la nave! ${App.num(los.length)} ${los.length === 1 ? "vecino nuevo" : "vecinos nuevos"}`; (el.querySelector("canvas")?.parentElement || el).append(c); setTimeout(() => c.remove(), Math.max(3, falta + NAVE.dura) * 1000);
    return true;
  }

  // 🏭 si la ciudad ha cambiado de época desde la última visita, se ve el cambio al entrar (una vez; tocar la pantalla lo salta)
  let epoca = null;
  function verEpoca(repetir) {
    epoca = null; try {
      const H = (datos.habitantes || []).filter((h) => h.nombre), N = PlanetaMotor.nivelPueblo, ya = N(H.length), vista = Number(localStorage.getItem("planeta_epoca")) || 0; localStorage.setItem("planeta_epoca", String(ya));
      let d = datos.dia; while (d > 1 && N(H.filter((h) => (h.dia || 1) < d).length) >= ya) d--; // el día en que empezó esta época
      if (ya < 2 || d <= 1 || (!repetir && (vista ? vista >= ya : d < datos.dia)) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      epoca = { nivel: ya, estado: { ...datos, dia: d - 1, seguidores: 0, habitantes: H.filter((h) => (h.dia || 1) < d), obras: (datos.obras || []).filter((o) => (o.dia || 1) < d) } };
    } catch {}
  }
  function pintarEpoca(g, W, H, dt) {
    const E = epoca, P = motor.LUGARES.palacio, z = Math.max(1.6, Math.min(W / 330, H / 300)), c = { x: P.x, y: P.y + (H > W ? 40 : 14), z, sinNombres: true, calma: true }; cam.x = P.x; cam.y = P.y;
    if (!E.foto || E.foto.width !== W || E.foto.height !== H) { E.foto = document.createElement("canvas"); E.foto.width = W; E.foto.height = H; const m = PlanetaMotor.crear({ estado: E.estado, semilla: datos.semilla }); for (let i = 0; i < 20; i++) m.paso(0.05); E.m = m; E.n = 0; E.k = 0; }
    if (E.m) { motor.dibujar(g, c, W, H); E.m.dibujar(E.foto.getContext("2d"), c, W, H); g.drawImage(E.foto, 0, 0); if (++E.n > 45) E.m = null; return; } // el motor pinta la ciudad por trozos: unos fotogramas para que estén las dos enteras
    E.k += Math.min(0.05, dt) / 4; E.t = (E.t || 0) + dt; PlanetaMotor.cambioEpoca(g, W, H, { antes: (q) => q.drawImage(E.foto, 0, 0), ahora: (q) => motor.dibujar(q, c, W, H), cx: W / 2, cy: H / 2 - (c.y - P.y + 22) * z, k: Math.max(0, Math.min(1, E.k)), t: E.t, nivel: E.nivel }); if (E.k > 1.45) epoca = null;
  }

  function montar(el) {
    const cv = el.querySelector(".pl-lienzo"), g = cv.getContext("2d"), ficha = el.querySelector(".pl-ficha"), mini = el.querySelector(".pl-mini"), mg = mini.getContext("2d");
    const dpr = Math.min(2, devicePixelRatio || 1);
    const medir = () => { const r = cv.getBoundingClientRect(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); };
    medir(); addEventListener("resize", medir);
    // 🧭 el mapa ya no da la vuelta: por los lados se acaba en motor.borde. aSitio(x) = esa x, dentro de los bordes
    const BX = motor.borde || { x0: 0, x1: motor.PW }, aSitio = (x) => BX.x0 + ((((x - BX.x0) % motor.PW) + motor.PW) % motor.PW), zMin = () => Math.max(0.35, cv.width / (BX.x1 - BX.x0)), ZMAX = 16;
    const limitar = () => { cam.z = Math.max(zMin(), Math.min(ZMAX, cam.z)); cam.y = Math.max(0, Math.min(motor.PH, cam.y)); const m = cv.width / 2 / cam.z; cam.x = Math.max(BX.x0 + m, Math.min(BX.x1 - m, cam.x)); };

    // minimapa: el mapa entero en pequeño + el rectángulo de la vista
    const pintarMini = () => {
      mg.imageSmoothingEnabled = true; const corre = (((BX.x0 % motor.PW) + motor.PW) % motor.PW) / motor.PW * mini.width; mg.drawImage(motor.minimapa, -corre, 0, mini.width, mini.height); if (corre) mg.drawImage(motor.minimapa, mini.width - corre, 0, mini.width, mini.height);
      const k = mini.width / motor.PW, w = cv.width / cam.z * k, h = cv.height / cam.z * k, x = (cam.x - BX.x0) * k - w / 2, y = cam.y * k - h / 2;
      mg.strokeStyle = "#ffd23f"; mg.lineWidth = 1.5; mg.strokeRect(x, y, w, h);
    };

    // 🚶 de paseo: quien pasea a los perros lleva su horario y por dónde van; el Emperador, adónde va
    const paseoTxt = (p) => { const D = motor.paseos?.ficha(p); return D ? [["🐕", D.papel], ["🕐", D.horario], ["🦮", D.ahora]].map(([i, t]) => (t ? `<small class="pl-dato"><i>${i}</i><em>${esc(t)}</em></small>` : "")).join("") : ""; };
    const haciendo = (p) => p.enCama ? motor.dondeDuerme(p) : p.paseo ? p.paseo[0].toUpperCase() + p.paseo.slice(1) : p.estado === "anda" ? "Va de un sitio a otro" : p.tarea ? p.tarea[0].toUpperCase() + p.tarea.slice(1) : "Descansa";
    // fuera se ve su nombre; al tocarlo, siempre su @ y de qué red es (norma del creador, 22-12-2026)
    const arroba = (p) => p.apuntado && p.usuario ? `@${p.usuario} · ${p.red === "youtube" ? "YouTube" : "Instagram"}` : "";
    // lo que pidió cada vecino, tal como está apuntado (el personaje del mapa puede llevar el nombre de su puesto): una lista por carga
    let apuntados = null, listaA = null; const claveV = (h) => (h.red === "youtube" ? "yt:" : "") + String(h.usuario || h.nombre || "").toLowerCase();
    const vecinoDe = (p) => { if (!p.apuntado) return null; const L = datos?.habitantes || []; if (listaA !== L) { listaA = L; apuntados = new Map(L.map((h) => [claveV(h), h])); } return apuntados.get(claveV(p)) || null; };
    const mostrarFicha = (p, mx, my) => {
      if (!p) { ficha.hidden = true; return; }
      const noche = motor.nocturnidad(p.x) > 0.5;
      const donde = motor.lugarDe(p.x, p.y);
      const V = motor.vida ? motor.vida(p) : null; // 🧠 por qué hace lo que hace, su carácter, cómo está y su mascota
      // 🗂️ su familia de trabajos (y su rama, si es del Imperio): «🌾 Campo y Mar», «🏛️ Funcionarios del Imperio · 🦸 Superhombres Imperiales»
      // 🎭 y, delante, su grupo: qué ES («🐾 Bichos y criaturas»). A quien pidió ser dragón no se le dice «Manos a la Obra» (planeta-familias.js › trabajoVisible)
      const PF = window.PlanetaFamilias, vecino = vecinoDe(p), grupoTxt = vecino && PF?.etiquetaGrupo ? PF.etiquetaGrupo(vecino) : "";
      const familiaTxt = (q) => (vecino && PF?.trabajoVisible && !PF.trabajoVisible(vecino) ? "" : PF?.etiqueta({ oficio: q.id === "emperador" ? "emperador" : q.oficio || q.trabajo?.oficio || (q.obrero ? "obrero" : null), rol: q.rol }) || "");
      // 🪪 (25-12-2026, pedido del creador: que cueste menos leerla) Tres bloques: quién es, qué hace ahora y lo demás, una cosa por línea con su icono delante.
      const fila = (i, t, c = "") => (t ? `<small class="pl-dato${c}"><i>${i}</i><em>${t}</em></small>` : ""), chip = (t) => ` <span class="pl-tag">${t}</span>`, conIcono = (t) => { const m = /^(\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F]*(?:\u200D\p{Extended_Pictographic}\uFE0F?)*)\s+(.*)$/su.exec(t); return m ? fila(m[1], esc(m[2])) : fila("•", esc(t)); };
      const chips = `${p.rango ? chip(esc(PlanetaMotor.RANGOS[p.rango][0])) : ""}${p.vecino ? chip("⭐ vecino del día") : ""}${p.arma ? chip(`arma ${esc(p.arma)}`) : ""}${p.bat != null ? chip(`${p.bat <= 20 ? "🪫" : "🔋"} fuerza ${p.bat} %`) : ""}${p.pareja && p.apuntado && p.amigo ? chip(`${p.casados ? "💍 casados" : "💞 novios"}: ${esc(p.amigo.nombre)}`) : ""}${p.renacido ? chip(`💀 ${esc(PlanetaMotor.RENACIDOS[p.renacido.tipo].n)}: murió y volvió${p.renacido.n > 1 ? ` ${p.renacido.n} veces` : ""}`) : ""}`;
      const red = arroba(p), mismo = p.usuario && p.nombre.toLowerCase() === `@${p.usuario}`; // si su nombre ya es su @, no se repite: solo de qué red es
      ficha.innerHTML = `<div class="pl-quien"><b>${p.rango ? `${PlanetaMotor.RANGOS[p.rango][1]} ` : ""}${esc(p.nombre)}</b>${red ? `<small class="pl-arroba">${esc(mismo ? red.split(" · ")[1] : red)}</small>` : ""}<span class="pl-papel">${esc(p.especial ? p.rol : p.papel || p.oficio ? p.rol : p.trabajo ? motor.TRABAJO[p.trabajo.oficio].n : p.obrero ? "🧱 Constructor" : `Habitante ${noche ? "de la noche" : "del día"}`)}</span>${p.teclado ? `<small class="pl-teclado">Lo eligió su teclado ⌨️</small>` : ""}${chips ? `<div class="pl-chips">${chips}</div>` : ""}</div>`
        + `<div class="pl-hace"><strong>${esc(haciendo(p))}</strong>${V?.porque ? `<small>${esc(V.porque)}</small>` : ""}</div>`
        + `<div class="pl-datos">${paseoTxt(p)}${(() => { const q = motor.puestoBatalla?.(p); return q ? fila(q.i, `El 31, en la batalla: <b style="font-size:inherit">${esc(q.t)}</b>`) : ""; })()}${fila("🔫", esc(motor.torretaDe?.(p) || ""))}${fila("👽", p.plan31 ? `Si vienen los aliens: va ${esc(p.plan31)}` : "")}${grupoTxt ? conIcono(grupoTxt) : ""}${familiaTxt(p).split(" · ").filter(Boolean).map(conIcono).join("")}${p.trabajo ? fila(motor.TURNOS[p.trabajo.turno].i, `Turno de ${motor.TURNOS[p.trabajo.turno].n.toLowerCase()}`) : ""}${donde ? fila("📍", esc(donde)) : ""}${V?.con ? fila("💬", esc(V.con)) : ""}${V ? fila("🧩", esc(V.caracter)) : ""}${V?.estado ? conIcono(V.estado) : ""}${V?.mascota ? fila("🐾", esc(V.mascota)) : ""}${V?.ventas ? fila("🪙", esc(V.ventas)) : ""}${p.amigo && !(p.pareja && p.apuntado) ? fila(p.pareja ? "💞" : "🤝", `${p.pareja ? "Pareja de" : "Amigo de"} ${esc(p.amigo.nombre)}`) : ""}${p.cumple ? fila("🎂", `Hoy hace ${p.cumple} días que llegó`) : ""}</div>`;
      ficha.hidden = false;
      const r = cv.getBoundingClientRect(), fw = ficha.offsetWidth;
      ficha.style.left = `${Math.min(r.width - fw - 8, Math.max(8, mx / dpr - fw / 2))}px`;
      ficha.style.top = `${Math.max(techoF(), my / dpr - 16 * cam.z / dpr - ficha.offsetHeight - 6)}px`;
    };

    // la ficha de una cosa (vitrina, museo, cofre, casa, edificio), clavada en su sitio del mapa
    let cosaF = null;
    const mostrarCosa = () => { const c = cosaF; let dx = c.x - cam.x; if (dx > motor.PW / 2) dx -= motor.PW; if (dx < -motor.PW / 2) dx += motor.PW; const mx = cv.width / 2 + dx * cam.z, my = cv.height / 2 + (c.y - cam.y) * cam.z;
      if (mx < 0 || my < 0 || mx > cv.width || my > cv.height) { cosaF = null; ficha.hidden = true; return; }
      ficha.innerHTML = `<div class="pl-quien"><b>${esc(c.titulo)}</b>${c.linea ? `<span class="pl-papel">${esc(c.linea)}</span>` : ""}</div>${c.texto ? `<div class="pl-datos"><small>${esc(c.texto)}</small></div>` : ""}`; ficha.hidden = false;
      ficha.style.left = `${Math.min(cv.getBoundingClientRect().width - ficha.offsetWidth - 8, Math.max(8, mx / dpr - ficha.offsetWidth / 2))}px`; ficha.style.top = `${Math.max(techoF(), my / dpr - ficha.offsetHeight - 8)}px`; };

    // 🚪 «Entrar»: al tocar una casa, a un vecino, el palacio, el tesoro o a los perros sale este botón junto a su ficha
    const btEntrar = document.createElement("button"); btEntrar.type = "button"; btEntrar.className = "pl-entrar"; btEntrar.hidden = true; ficha.after(btEntrar);
    const queEntrar = () => (fijado ? (fijado.id === "emperador" ? [{ persona: fijado }, "🚪 Entrar en el palacio"] : fijado.apuntado ? [{ persona: fijado }, "🚪 Entrar en su casa"] : null) : cosaF && /^(🏠|⛺|🏢|🏰|💰|🐕|🏗️ Pisos)/u.test(cosaF.titulo) ? [{ cosa: cosaF }, /^(🏰|💰|🐕)/u.test(cosaF.titulo) ? "🚪 Entrar en el palacio" : "🚪 Entrar"] : null);
    const ponEntrar = () => { const q = !ficha.hidden && !btEntrar.dataset.carga && queEntrar(); if (btEntrar.dataset.carga) return; if (!q) { btEntrar.hidden = true; return; } if (btEntrar.textContent !== q[1]) btEntrar.textContent = q[1]; btEntrar.hidden = false;
      const arriba = ficha.offsetTop - btEntrar.offsetHeight - 6; btEntrar.style.left = `${ficha.offsetLeft}px`; btEntrar.style.top = `${arriba >= techoF() ? arriba : ficha.offsetTop + ficha.offsetHeight + 6}px`; };
    const entrar = (que, origen) => { const abre = () => window.PlanetaInterior.abrir({ motor, datos, ...que, origen: origen || btEntrar.getBoundingClientRect() }); if (window.PlanetaInterior) return abre();
      btEntrar.dataset.carga = "1"; btEntrar.textContent = "Abriendo la puerta…"; const s = document.createElement("script"); s.src = INTERIOR; s.onload = () => { delete btEntrar.dataset.carga; abre(); }; s.onerror = () => { s.remove(); btEntrar.textContent = "No se ha podido entrar. Toca otra vez"; setTimeout(() => { delete btEntrar.dataset.carga; }, 2500); }; document.head.appendChild(s); };
    btEntrar.addEventListener("click", () => { const q = queEntrar(); if (q && !btEntrar.dataset.carga) entrar(q[0]); });
    // arrastrar, pellizcar y rueda
    const punteros = new Map(); let arr = null, pellizco = null, movido = 0, raton = null;
    cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); punteros.set(e.pointerId, [e.clientX, e.clientY]); movido = 0; seguir = null;
      if (punteros.size === 1) arr = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y };
      if (punteros.size === 2) { const [a, b] = [...punteros.values()]; pellizco = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.z, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, cx: cam.x, cy: cam.y }; arr = null; } });
    cv.addEventListener("pointermove", (e) => {
      const r = cv.getBoundingClientRect(); raton = [(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr];
      if (!punteros.has(e.pointerId)) return;
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      // dos dedos: acercar y mover (en el móvil, un dedo baja la página: touch-action pan-y)
      if (pellizco && punteros.size === 2) { const [a, b] = [...punteros.values()]; cam.z = pellizco.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pellizco.d; cam.x = pellizco.cx - ((a[0] + b[0]) / 2 - pellizco.mx) * dpr / cam.z; cam.y = pellizco.cy - ((a[1] + b[1]) / 2 - pellizco.my) * dpr / cam.z; limitar(); movido = 99; return; }
      if (arr) { const dx = e.clientX - arr.x, dy = e.clientY - arr.y; movido = Math.max(movido, Math.abs(dx) + Math.abs(dy)); cam.x = arr.cx - dx * dpr / cam.z; cam.y = arr.cy - dy * dpr / cam.z; limitar(); }
    });
    const soltar = (e) => {
      punteros.delete(e.pointerId);
      if (punteros.size < 2) pellizco = null;
      if (punteros.size === 0) {
        // un toque: abre la ficha de quien esté ahí; si no hay nadie, la cierra. El sitio sale del propio toque: con el dedo
        // quieto no hay «pointermove» y antes no pasaba nada (22-12: «darle con el dedo fuera para que se esconda»)
        const dedo = e.pointerType !== "mouse";
        if (e.type === "pointerup" && movido < (dedo ? 12 : 6)) { const r = cv.getBoundingClientRect(); fijado = motor.quien((e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr); if (fijado && enSecreto(fijado.x, fijado.y)) fijado = null; if (fijado) seguir = fijado;
          cosaF = fijado ? null : motor.cosa(cam.x + ((e.clientX - r.left) * dpr - cv.width / 2) / cam.z, cam.y + ((e.clientY - r.top) * dpr - cv.height / 2) / cam.z); if (cosaF && enSecreto(cosaF.x, cosaF.y)) cosaF = null; }
        if (dedo) raton = null; // el dedo no se queda «encima» como el ratón
        arr = null;
      }
    };
    cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);
    cv.addEventListener("pointerleave", () => { raton = null; });
    // rueda del ratón: acerca o aleja hacia donde está el puntero, suave
    let zObjetivo = null, ancla = null;
    el.querySelector(".pl-marco").addEventListener("wheel", (e) => {
      if (e.target.closest(".pl-lista")) return; // dentro de la lista de habitantes o del mapa del Explorador, la rueda hace scroll
      e.preventDefault();
      const d = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1);
      zObjetivo = Math.max(zMin(), Math.min(ZMAX, (zObjetivo || cam.z) * Math.exp(-Math.max(-300, Math.min(300, d)) * 0.0022)));
      const r = cv.getBoundingClientRect(); ancla = [(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr];
    }, { passive: false });
    const zoomSuave = (dt) => {
      if (zObjetivo == null) return;
      const [ax, ay] = ancla, wx = cam.x + (ax - cv.width / 2) / cam.z, wy = cam.y + (ay - cv.height / 2) / cam.z;
      cam.z += (zObjetivo - cam.z) * Math.min(1, dt * 14);
      if (Math.abs(zObjetivo - cam.z) < 0.002) { cam.z = zObjetivo; zObjetivo = null; }
      if (!seguir) { cam.x = wx - (ax - cv.width / 2) / cam.z; cam.y = wy - (ay - cv.height / 2) / cam.z; }
      limitar();
    };
    mini.addEventListener("click", (e) => { const r = mini.getBoundingClientRect(); cam.x = BX.x0 + (e.clientX - r.left) / r.width * motor.PW; cam.y = (e.clientY - r.top) / r.height * motor.PH; seguir = null; limitar(); });
    // (optimización) los botones + y − también acercan y alejan poco a poco, hacia el centro (antes saltaban de golpe un 40 %)
    el.querySelectorAll("[data-z]").forEach((b) => b.addEventListener("click", () => { zObjetivo = Math.max(zMin(), Math.min(ZMAX, (zObjetivo || cam.z) * (Number(b.dataset.z) > 0 ? 1.4 : 1 / 1.4))); ancla = [cv.width / 2, cv.height / 2]; }));
    const ir = (id) => { const L = motor.LUGARES[id]; if (!L) return; zObjetivo = null; cam.z = Math.max(cam.z, 2.2); /* de lejos, un pueblo pegado al borde no quedaría en el centro */ cam.x = aSitio(L.x); cam.y = L.y; seguir = null; fijado = null; };
    el.querySelectorAll("[data-ir]").forEach((b) => b.addEventListener("click", () => ir(b.dataset.ir)));
    el.querySelector(".pl-sel").addEventListener("change", (e) => { ir(e.target.value); e.target.value = ""; });

    // Listado de habitantes: dónde está cada uno y qué hace; buscar, filtrar por lugar y tocar para ir hasta él
    const lista = el.querySelector(".pl-lista"), filas = el.querySelector(".pl-filas"), buscar = el.querySelector(".pl-buscar"), filtro = el.querySelector(".pl-filtro"), verLista = el.querySelector(".pl-ver-lista");
    const SIN = "Por el camino";
    for (const L of Object.values(motor.LUGARES)) if (!esSecreto(L.id)) filtro.insertAdjacentHTML("beforeend", `<option>${esc(L.nombre)}</option>`);
    filtro.insertAdjacentHTML("beforeend", `<option>${SIN}</option>`);
    const rango = (p) => (p.id === "emperador" ? 0 : p.leal ? 1 : p.apuntado ? 10 - (p.rango || 0) : 20);
    const pintarLista = () => {
      if (lista.hidden) return;
      const q = buscar.value.trim().toLowerCase(), f = filtro.value, grupos = new Map();
      for (const p of motor.gente) {
        const donde = motor.lugarDe(p.x, p.y) || SIN;
        if (enSecreto(p.x, p.y)) continue;
        if (q && !p.nombre.toLowerCase().includes(q)) continue;
        if (f && donde !== f) continue;
        if (!grupos.has(donde)) grupos.set(donde, []);
        grupos.get(donde).push(p);
      }
      const orden = [...Object.values(motor.LUGARES).filter((L) => !esSecreto(L.id)).map((L) => L.nombre), SIN].filter((n) => grupos.has(n));
      filas.innerHTML = orden.length ? orden.map((n) => `<h4>${esc(n)} <span>${grupos.get(n).length}</span></h4>` + grupos.get(n).sort((a, b) => rango(a) - rango(b) || a.nombre.localeCompare(b.nombre)).map((p) =>
        `<button class="pl-fila${p === seguir ? " activa" : ""}" data-id="${esc(p.id)}"><b>${p.id === "emperador" ? "👑 " : p.leal ? "🛡️ " : p.rango ? `${PlanetaMotor.RANGOS[p.rango][1]} ` : ""}${esc(p.nombre)}${p.apuntado ? ` <span class="pl-tag">apuntado</span>` : ""}</b><small>${p.rama ? "🏛️ " : ""}${esc(p.especial ? p.rol : p.oficio ? `${p.rol} · ${haciendo(p).toLowerCase()}` : haciendo(p))}</small></button>`).join("")).join("")
        : `<p class="pl-nadie">Nadie por aquí todavía.</p>`;
      verLista.textContent = `👥 Habitantes (${motor.gente.filter((p) => /^h\d+$/.test(p.id)).length})`;
    };
    const abrirLista = (si) => { lista.hidden = !si; verLista.setAttribute("aria-expanded", String(si)); pintarLista(); };
    verLista.addEventListener("click", () => abrirLista(lista.hidden));
    el.querySelector(".pl-cerrar").addEventListener("click", () => abrirLista(false));
    buscar.addEventListener("input", pintarLista); filtro.addEventListener("change", pintarLista);
    filas.addEventListener("click", (e) => {
      const b = e.target.closest(".pl-fila"); if (!b) return;
      const p = motor.gente.find((x) => x.id === b.dataset.id); if (!p) return;
      seguir = fijado = p; zObjetivo = null; cam.z = Math.max(cam.z, 6); limitar(); pintarLista();
      if (innerWidth < 760) abrirLista(false);
    });
    verLista.textContent = `👥 Habitantes (${motor.gente.filter((p) => /^h\d+$/.test(p.id)).length})`;
    let lista_t = 0;

    // ⭐ el vecino del día: lo elige el turno de cada noche y sale con una estrella encima
    const btVecino = el.querySelector(".pl-ver-vecino"), vecino = motor.vecino?.();
    if (vecino) { btVecino.hidden = false; btVecino.title = vecino.nombre; btVecino.addEventListener("click", () => { seguir = fijado = vecino; zObjetivo = null; cam.z = Math.max(cam.z, 8); limitar(); }); }

    // 🗺️ el mapa del Explorador: cada viaje, del palacio al sitio donde encontró algo, sobre un pergamino del planeta
    const mapa = el.querySelector(".pl-mapa"), verMapa = el.querySelector(".pl-ver-mapa"), lmapa = el.querySelector(".pl-mapa-lienzo"), viajes = el.querySelector(".pl-viajes");
    const pintarMapa = () => {
      const E = motor.expediciones?.() || [], c = lmapa.getContext("2d"), w = lmapa.width, h = lmapa.height, k = w / motor.PW, P = motor.LUGARES.palacio, t = performance.now() / 1000;
      c.save(); c.filter = "sepia(.85) saturate(.7) brightness(1.05)"; c.imageSmoothingEnabled = true; c.drawImage(motor.minimapa, 0, 0, w, h); c.restore();
      c.fillStyle = "rgba(240,210,150,.28)"; c.fillRect(0, 0, w, h);
      const borde = c.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62); borde.addColorStop(0, "rgba(90,50,10,0)"); borde.addColorStop(1, "rgba(90,50,10,.55)"); c.fillStyle = borde; c.fillRect(0, 0, w, h);
      const px = P.x * k, py = P.y * k;
      E.forEach((v, i) => {
        let dx = v.x - P.x; if (dx > motor.PW / 2) dx -= motor.PW; if (dx < -motor.PW / 2) dx += motor.PW;
        const x = px + dx * k, y = v.y * k, mx = (px + x) / 2, my = Math.min(py, y) - 18 - (i % 3) * 8;
        c.setLineDash([8, 6]); c.lineWidth = 3; c.strokeStyle = v.hoy ? "rgba(196,42,63,.95)" : "rgba(70,35,10,.75)"; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(mx, my, x, y); c.stroke(); c.setLineDash([]);
        const xx = ((x % w) + w) % w, r = v.hoy ? 14 + Math.sin(t * 4) * 2 : 13;
        c.fillStyle = v.hoy ? "#c42a3f" : "#6a3a12"; c.beginPath(); c.arc(xx, y, r, 0, 7); c.fill(); c.strokeStyle = "#f6e6c0"; c.lineWidth = 2; c.stroke();
        c.fillStyle = "#fff6dc"; c.font = "800 15px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(v.dia), xx, y + 0.5);
      });
      c.font = "28px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("👑", px, py);
      return E;
    };
    let mapaE = [];
    const abrirMapa = (si) => {
      mapa.hidden = !si; verMapa.setAttribute("aria-expanded", String(si)); if (!si) return;
      abrirLista(false); mapaE = pintarMapa();
      viajes.innerHTML = mapaE.length ? [...mapaE].reverse().map((v) => `<button class="pl-fila" data-x="${v.x}" data-y="${v.y}"><b>Día ${v.dia}${v.hoy ? " · hoy" : ""} · ${esc(v.nombre)}</b><span>Encontró ${esc(v.hallazgo)}</span></button>`).join("")
        : `<p class="pl-nadie">El Explorador aún no ha vuelto de ningún viaje. Sale cada día a las 8 y llega a su destino a la 1.</p>`;
    };
    verMapa.addEventListener("click", () => abrirMapa(mapa.hidden));
    el.querySelector(".pl-cerrar-mapa").addEventListener("click", () => abrirMapa(false));
    viajes.addEventListener("click", (e) => { const b = e.target.closest(".pl-fila"); if (!b) return; seguir = fijado = null; zObjetivo = null; cam.x = aSitio(Number(b.dataset.x)); cam.y = Number(b.dataset.y); cam.z = Math.max(cam.z, 5); limitar(); if (innerWidth < 760) abrirMapa(false); });
    verLista.addEventListener("click", () => { if (!lista.hidden) abrirMapa(false); });
    let mapa_t = 0;

    // 🏛️ Sociedad: quién trabaja de qué, los turnos (y quién está ahora) y la pirámide de rangos
    const soc = el.querySelector(".pl-soc"), verSoc = el.querySelector(".pl-ver-soc"), cuerpo = el.querySelector(".pl-soc-cuerpo"); let pest = "oficios";
    const fila = (p, extra = "") => `<button class="pl-fila" data-id="${esc(p.id)}"><b style="color:${motor.RANGO_COL[p.rango || 0]}">${p.rango ? PlanetaMotor.RANGOS[p.rango][1] + " " : ""}${esc(p.nombre)}</b>${p.usuario && p.nombre !== "@" + p.usuario ? `<span class="pl-arroba">@${esc(p.usuario)}</span>` : ""}${extra ? `<span>${extra}</span>` : ""}</button>`;
    const pintarSoc = () => {
      if (soc.hidden) return;
      const ap = motor.gente.filter((p) => p.apuntado), h = new Date().getHours() + new Date().getMinutes() / 60;
      const deQue = (p) => (p.trabajo ? motor.TRABAJO[p.trabajo.oficio].n : p.oficio ? p.rol : null);
      if (pest === "oficios") {
        const g = new Map(); for (const p of ap) { const k = p.papel && !p.oficio ? (p.teclado ? "⌨️ Lo que eligió su teclado" : "Con papel propio") : deQue(p) || "Constructor"; if (!g.has(k)) g.set(k, []); g.get(k).push(p); }
        const orden = [...g.keys()].sort((a, b) => (a.startsWith("Sin") ? 1 : 0) - (b.startsWith("Sin") ? 1 : 0) || g.get(b).length - g.get(a).length);
        cuerpo.innerHTML = `<p class="pl-soc-nota">Quien no pide oficio es constructor: cuantos más, más rápido crecen la muralla y los edificios. Pide el tuyo en los comentarios («quiero ser herrero»).</p>` + orden.map((k) => `<h4>${esc(k)} <span>${g.get(k).length}</span></h4>` + g.get(k).map((p) => fila(p, esc(p.papel && !p.oficio ? p.rol : "") || (p.trabajo ? `${motor.TURNOS[p.trabajo.turno].i} turno de ${motor.TURNOS[p.trabajo.turno].n.toLowerCase()}` : ""))).join("")).join("");
      } else if (pest === "turnos") {
        cuerpo.innerHTML = Object.entries(motor.TURNOS).map(([k, T]) => { const ya = (T.a < T.b ? h >= T.a && h < T.b : h >= T.a || h < T.b), q = ap.filter((p) => p.trabajo?.turno === k);
          return `<h4>${T.i} ${T.n} · ${T.a}:00–${T.b}:00 ${ya ? '<em class="pl-ahora">ahora</em>' : ""} <span>${q.length}</span></h4>` + (q.length ? q.map((p) => fila(p, `${motor.TRABAJO[p.trabajo.oficio].i} ${motor.TRABAJO[p.trabajo.oficio].n}`)).join("") : `<p class="pl-nadie">Nadie en este turno todavía.</p>`); }).join("")
          + `<p class="pl-soc-nota">Fuera de su turno, cada uno hace su vida: come en la plaza, va a la fiesta y duerme en su casa. La guardia de la muralla trabaja de noche.</p>`;
      } else if (pest === "amores") { // solo quien lo ha pedido (los dos) sale como pareja; los amigos, por sorteo
        const una = (l) => l.filter((p) => p.amigo && ap.includes(p.amigo) && ap.indexOf(p) < ap.indexOf(p.amigo)), P = una(ap.filter((p) => p.pareja)), duo = (p, t) => fila(p, t) + fila(p.amigo, "");
        const C = P.filter((p) => p.casados), N = P.filter((p) => !p.casados), A = una(ap.filter((p) => !p.pareja));
        cuerpo.innerHTML = `<p class="pl-soc-nota">Para ser novios o casaros, comentadlo los dos: «quiero ser novio de @…» o «me caso con @…».</p><h4>💍 Casados <span>${C.length}</span></h4>${C.map((p) => duo(p, `con ${esc(p.amigo.nombre)}`)).join("") || `<p class="pl-nadie">Aún no se ha casado nadie.</p>`}<h4>💞 Novios <span>${N.length}</span></h4>${N.map((p) => duo(p, p.boda ? `boda el ${new Date(p.boda + "T12:00").toLocaleDateString("es-ES", { day: "numeric", month: "long" })}` : `con ${esc(p.amigo.nombre)}`)).join("") || `<p class="pl-nadie">Nadie todavía. ¿Quién se anima?</p>`}<h4>🤝 Amigos inseparables <span>${A.length}</span></h4>${A.map((p) => duo(p, `con ${esc(p.amigo.nombre)}`)).join("")}`;
      } else {
        const R = PlanetaMotor.RANGOS;
        cuerpo.innerHTML = `<p class="pl-soc-nota">Se sube de rango participando: comentando y votando en los episodios, y con los días que llevas aquí. Nunca por seguidores.</p>`
          + R.map((r, i) => [r, i]).reverse().map(([r, i]) => { const q = ap.filter((p) => (p.rango || 0) === i); return `<h4 style="color:${motor.RANGO_COL[i]}">${r[1]} ${esc(r[0])} <span>${q.length}</span></h4>` + q.map((p) => fila(p, esc(deQue(p) || ""))).join(""); }).join("");
      }
    };
    const abrirSoc = (si) => { soc.hidden = !si; verSoc.setAttribute("aria-expanded", String(si)); if (si) { abrirLista(false); abrirMapa(false); pintarSoc(); } };
    verSoc.addEventListener("click", () => abrirSoc(soc.hidden));
    el.querySelector(".pl-cerrar-soc").addEventListener("click", () => abrirSoc(false));
    el.querySelector(".pl-soc-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (!b) return; pest = b.dataset.t; el.querySelectorAll(".pl-soc-tabs [data-t]").forEach((x) => x.setAttribute("aria-selected", String(x === b))); pintarSoc(); cuerpo.scrollTop = 0; });
    cuerpo.addEventListener("click", (e) => { const b = e.target.closest(".pl-fila"); if (!b) return; const p = motor.gente.find((x) => x.id === b.dataset.id); if (!p) return; seguir = fijado = p; zObjetivo = null; cam.z = Math.max(cam.z, 6); limitar(); if (innerWidth < 760) abrirSoc(false); });
    verLista.addEventListener("click", () => { if (!lista.hidden) abrirSoc(false); });
    verMapa.addEventListener("click", () => { if (!mapa.hidden) abrirSoc(false); });
    // ⚔️ todos los ejércitos, por orden de llegada, con su criatura y quien lo trajo; con buscador si son muchos
    { const caja = el.querySelector(".pl-ejercs"), chip = el.querySelector("#pl-ejer"), busca = el.querySelector(".pl-buscar-ejer"), filas = el.querySelector(".pl-ejer-filas"), dibujos = {}, llano = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const dibujo = (x) => { const k = window.PlanetaMotor.tropaDe(x.nombre); return (dibujos[k] ||= window.PlanetaMotor.spriteTropa(k, 0, 0).cv.toDataURL()); };
      const pintarEjer = () => { const L = window.PlanetaFamilias.ejercitosEn(datos), q = llano(busca.value).replace(/^@/, "").trim(); busca.hidden = L.length <= 12; const V = L.map((x, i) => [x, i + 1]).filter(([x]) => !q || llano(x.nombre).includes(q) || (!x.sin_arroba && llano(x.usuario).includes(q)));
        filas.innerHTML = `<p class="pl-soc-nota">Cada uno suma 10 de fuerza y sale en la batalla del 31.</p>` + (V.map(([x, i]) => `<div class="pl-ejer-fila"><img src="${dibujo(x)}" alt=""><div><b>${esc(x.nombre)}</b>${x.usuario && !x.sin_arroba ? `<small>@${esc(String(x.usuario).replace(/^@/, ""))}</small>` : ""}</div><span>${i}</span></div>`).join("") || `<p class="pl-soc-nota">Ninguno con ese nombre.</p>`); };
      const abrirEjer = (si) => { caja.hidden = !si; chip.setAttribute("aria-expanded", String(si)); if (si) { abrirLista(false); abrirMapa(false); abrirSoc(false); pintarEjer(); } };
      chip.addEventListener("click", () => abrirEjer(caja.hidden)); el.querySelector(".pl-cerrar-ejer").addEventListener("click", () => abrirEjer(false)); busca.addEventListener("input", pintarEjer); for (const b of [verLista, verMapa, verSoc]) b.addEventListener("click", () => abrirEjer(false)); }

    let mini_t = 0;
    // qué está haciendo el planeta a esta hora (el motor sigue la hora de verdad)
    const HORA_TXT = { dormir: "💤 Duermen", despertar: "☕ Desayunan", trabajo: "🔨 Trabajan", comida: "🍲 Comen juntos", fiesta: "🎉 Fiesta en la plaza" };
    let chipHora = el.querySelector("#pl-hora"), ponerHora = () => { if (!motor?.franja) return; const pg = motor.progresoObra(), ob = motor.enObras?.length && pg < 1 ? ` · 🏗️ ${Math.round(pg * 100)} %` : ""; chipHora.textContent = (motor.eclipse?.() > 0 ? "🌑 ¡Eclipse! · " : motor.clima?.().tipo === "lluvia" ? "🌧️ Llueve · " : motor.clima?.().tipo === "bruma" ? "🌫️ Bruma · " : motor.clima?.().tipo === "nieve" ? "❄️ Nieva · " : motor.clima?.().tipo === "aurora" ? "🌌 Aurora · " : "") + HORA_TXT[motor.franja()] + ob; chipHora.hidden = false; ponerInvasion(); };
    // 👽 la invasión: cuánto queda, cuántos somos y cuántos hacen falta (motor.invasion())
    const chipInv = el.querySelector("#pl-inv"), chipEner = el.querySelector("#pl-ener"), chipTorr = el.querySelector("#pl-torr"), chipEjer = el.querySelector("#pl-ejer"), ponerInvasion = () => { const V = motor?.invasion?.();
      { const T = motor?.torretas?.() || [], n = T.filter((q) => q.hecha).length, o = T.find((q) => !q.hecha && q.pg > 0), ver = T.length && V && ["cuenta", "vispera", "batalla"].includes(V.fase); chipTorr.hidden = !ver; if (ver) chipTorr.textContent = `🔫 ${n} ${n === 1 ? "torreta" : "torretas"}${o ? ` · otra al ${Math.round(o.pg * 100)} %` : ""}`; }
      // 🔋 el marcador de energía: cuánto suman todas las baterías y cómo va el escudo del palacio, hasta que acaba la batalla (los vecinos se cuentan aparte)
      { const ver = V && V.energia > 0 && ["cuenta", "vispera", "batalla"].includes(V.fase); chipEner.hidden = !ver; if (ver) { const E = motor.escudoEnergia?.(); chipEner.textContent = `🔋 +${App.num(V.energia)} de energía · ${E?.roto ? "escudo agotado" : `escudo al ${Math.round((V.fase === "batalla" && E ? E.carga : V.escudo) * 100)} %`}`; } }
      // ⚔️ los ejércitos que ha traído la gente: +10 cada uno. Al tocarla, la lista entera con su @
      { const ver = V && V.ejercitos > 0 && ["cuenta", "vispera", "batalla"].includes(V.fase); chipEjer.hidden = !ver; if (ver) { chipEjer.textContent = `⚔️ ${App.num(V.cuantosEjercitos)} ${V.cuantosEjercitos === 1 ? "ejército" : "ejércitos"}: +${App.num(V.ejercitos)}`; chipEjer.title = "Ver todos los ejércitos y quién los trajo"; } }
      // 🏅 el recuerdo: cuando ya está todo reparado (día 1 a las 21:00) y durante una semana, la batalla sigue apuntada arriba
      { const I0 = datos?.invasion, tb = I0 ? Date.parse(I0.batalla) : NaN, rec = !V && Number.isFinite(tb) && Date.now() > tb + 24 * 60e3 && Date.now() < tb + 8 * 864e5; chipInv.hidden = !V && !rec;
        if (!V) { if (rec) { const { n, gana } = window.PlanetaFamilias.fuerzaInv(datos), f = new Date(tb); chipInv.textContent = `🏅 ${f.getDate()}-${f.getMonth() + 1}: ${gana ? "ganamos la batalla" : "aguantamos la invasión"} con ${App.num(n)} vecinos`; } return; } }
      const m = Math.max(0, Math.ceil((V.ataca ?? V.falta ?? 0) / 60000)), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24, queda = d ? `${d} d ${h} h` : h ? `${h} h ${m % 60} min` : `${m} min`;
      chipInv.textContent = { cuenta: `👽 Ataque en ${queda} · ${V.n}/${V.meta}`, vispera: `🚨 Atacan en ${queda} · somos ${V.n}`, batalla: `⚔️ ${motor.escena?.()?.nombre || "¡Nos atacan!"}`, reparar: `🔨 Reconstruyendo la ciudad · ${Math.round(V.u * 100)} %`, victoria: `🎉 ¡Aguantamos! ${V.n} vecinos contra los aliens` }[V.fase]; };
    ponerHora(); const relojHora = setInterval(ponerHora, 30000); const quitarAntes = montar.quitar; montar.quitar = () => { clearInterval(relojHora); quitarAntes?.(); };
    // 🔴 la noche de la invasión, lo que elige el chat (estado.evento_vivo) llega sin recargar: se vuelve a pedir cada 15 s, solo desde 20 minutos antes y durante la batalla
    { const vivoT = setInterval(async () => { const V = motor?.invasion?.(); if (!motor?.eventoVivo || !V || !(V.fase === "batalla" || (V.fase === "vispera" && V.falta < 20 * 60e3))) return; try { const d = await App.api("/api/planeta"); if (d?.evento_vivo) motor.eventoVivo(d.evento_vivo); ponerInvasion(); } catch {} }, 15000), antes2 = montar.quitar; montar.quitar = () => { clearInterval(vivoT); antes2?.(); }; }
    // en reposo, 30 imágenes por segundo (el pixel art no necesita más y el móvil no se calienta); al tocar, arrastrar o ampliar, todas
    let toque = 0; for (const e of ["pointerdown", "pointermove", "wheel", "touchmove"]) cv.addEventListener(e, () => { toque = performance.now(); }, { passive: true });
    cv.addEventListener("pointerdown", () => { if (epoca && !epoca.m) epoca = null; });
    // Para la web pública (planeta-web/carnet.js): el motor que ya está en marcha y «llévame con esta persona» sin recargar.
    window.PlanetaVista = { motor, entrar(que, origen) { if (motor) entrar(que, origen); }, seguirA(nombre) { const p = motor.gente.find((x) => x.nombre === nombre); if (!p) return false; seguir = fijado = p; epoca = null; zObjetivo = null; cam.z = Math.max(cam.z, 8); limitar(); return true; } };
    // (optimización, 25-12-2026) Dos cosas para que alejarse no dé saltos:
    //  · el mapa de lejos (el planeta entero en pequeño, con la ciudad de hoy) se va pintando en las imágenes que en reposo no se pintan,
    //    y cuando está entero, los trozos de alrededor de lo que se mira (motor.fondo);
    //  · al cruzar el zoom en que las personas pasan a ser figuritas (y se van animales, adornos, tránsito…), la imagen anterior se funde con la
    //    nueva en un cuarto de segundo, siguiendo a la cámara: todo cambia a la vez y sin golpe.
    let nivelV = null, fund = null; const camV = { x: 0, y: 0, z: 0 }, SIN_MOV = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bucle = (ahora) => {
      if (window.PlanetaInterior?.abierto) { if (ahora - ultimo >= 100) { ultimo = ahora; motor.paso(0.1); } raf = requestAnimationFrame(bucle); return; } // 🚪 dentro de una casa: el planeta sigue su vida, pero no se pinta
      if (ahora - ultimo < 30 && ahora - toque > 700 && zObjetivo == null) { if (motor.fondo && !epoca) motor.fondo(8); raf = requestAnimationFrame(bucle); return; }
      const dt = Math.min(0.1, (ahora - (ultimo || ahora)) / 1000); ultimo = ahora;
      motor.paso(dt); zoomSuave(dt);
      if (seguir) { const dx = aSitio(seguir.x) - cam.x; cam.x += dx * Math.min(1, dt * 4); cam.y += (seguir.y - (fijado && techoF() > 8 && cv.width / dpr < 760 ? 52 * dpr / cam.z : 0) - cam.y) * Math.min(1, dt * 4); }
      if (epoca) { try { pintarEpoca(g, cv.width, cv.height, dt); } catch { epoca = null; } if ((mini_t += dt) > 0.15) { mini_t = 0; pintarMini(); } raf = requestAnimationFrame(bucle); return; }
      limitar(); cam.calma = ahora - toque > 700 && zObjetivo == null; // nadie toca: se puede gastar algo más en pintar terreno nuevo
      const nv = motor.nivel ? motor.nivel(cam.z) : 0;
      if (nivelV !== null && nv !== nivelV && !SIN_MOV) { fund = fund || { cv: document.createElement("canvas"), t: 0 }; if (fund.cv.width !== cv.width || fund.cv.height !== cv.height) { fund.cv.width = cv.width; fund.cv.height = cv.height; }
        const fg = fund.cv.getContext("2d"); fg.globalCompositeOperation = "copy"; fg.drawImage(cv, 0, 0); fund.x = camV.x; fund.y = camV.y; fund.z = camV.z; fund.t = ahora; } // la imagen de antes del cambio, tal cual está en pantalla
      nivelV = nv;
      motor.dibujar(g, cam, cv.width, cv.height);
      if (SEC) niebla(g, cv.width, cv.height, ahora / 1000);
      if (fund && fund.t) { const k = 1 - (ahora - fund.t) / 260; if (k <= 0) fund.t = 0; else { const e = cam.z / fund.z, W = cv.width, H = cv.height; let dx = fund.x - cam.x; if (dx > motor.PW / 2) dx -= motor.PW; if (dx < -motor.PW / 2) dx += motor.PW;
        g.save(); g.globalAlpha = k * k * (3 - 2 * k); g.imageSmoothingEnabled = true; g.drawImage(fund.cv, W / 2 + dx * cam.z - W / 2 * e, H / 2 + (fund.y - cam.y) * cam.z - H / 2 * e, W * e, H * e); g.restore(); } }
      camV.x = cam.x; camV.y = cam.y; camV.z = cam.z;
      let p = fijado || (raton && motor.quien(raton[0], raton[1])); if (p && enSecreto(p.x, p.y)) p = null;
      if (p && p.enCama) { let dx = p.enCama.x - cam.x; if (dx > motor.PW / 2) dx -= motor.PW; if (dx < -motor.PW / 2) dx += motor.PW; mostrarFicha(p, cv.width / 2 + dx * cam.z, cv.height / 2 + (p.enCama.y - 30 - cam.y) * cam.z); } /* 🛏️ duerme dentro: la ficha, sobre su casa */ else if (p && p._sx != null) mostrarFicha(p, p._sx, p._sy); else if (cosaF && !fijado) mostrarCosa(); else ficha.hidden = true;
      ponEntrar();
      cv.style.cursor = raton && motor.quien(raton[0], raton[1]) ? "pointer" : "grab";
      if ((mini_t += dt) > 0.15) { mini_t = 0; pintarMini(); }
      if (!mapa.hidden && (mapa_t += dt) > 0.1) { mapa_t = 0; pintarMapa(); }
      if ((lista_t += dt) > 1.5 && !lista.hidden && !lista.contains(document.activeElement)) { lista_t = 0; const sc = filas.scrollTop; pintarLista(); filas.scrollTop = sc; }
      raf = requestAnimationFrame(bucle);
    };
    raf = requestAnimationFrame(bucle);
    { const q0 = montar.quitar; montar.quitar = () => { removeEventListener("resize", medir); q0?.(); }; }
  }

  function salir() { window.PlanetaVista = null; cancelAnimationFrame(raf); raf = 0; ultimo = 0; montar.quitar?.(); motor = null; fijado = null; seguir = null; }

  App.seccion({ id: "planeta", titulo: "Planeta", icono: "planeta", orden: 47, ancho: true, pintar, alCambiarCuenta() {}, salir });
})();
