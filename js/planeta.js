// Sección «Planeta» (@planetadesdecero, cuentas/planetadesdecero/SERIE.md): el planeta en tiempo real, como un juego.
// Arrastra para moverte (da la vuelta entera), rueda/pellizco o +/− para acercarte, pasa el ratón o toca una personita
// para ver quién es y qué hace. Minimapa abajo a la derecha (tócalo para ir allí). Motor: js/planeta-motor.js.
// Datos: GET /api/planeta (día, población = seguidores, apuntados, nombre del planeta).
(() => {
  const esc = App.esc;
  let motor = null, raf = 0, ultimo = 0, cam = null, datos = null, fijado = null, seguir = null;

  function pintar(el, ctx) {
    if (!ctx.nueva && motor) return;
    salir();
    el.innerHTML = `<div class="pl-marco">
      <canvas class="pl-lienzo" aria-label="El planeta"></canvas>
      <div class="pl-hud"><span class="pl-chip" id="pl-dia">Día —</span><span class="pl-chip" id="pl-pob">Población —</span><span class="pl-chip tenue" id="pl-nom">Planeta sin nombre</span></div>
      <div class="pl-ir"><button class="boton peq" data-ir="palacio">👑 Palacio</button><button class="boton peq pl-ver-lista" aria-expanded="false">👥 Habitantes</button><a class="boton peq" href="#mando">📋 Control</a><select class="campo pl-sel" aria-label="Ir a un lugar"><option value="">Ir a…</option></select></div>
      <div class="pl-zoom"><button class="boton peq" data-z="1" aria-label="Acercar">+</button><button class="boton peq" data-z="-1" aria-label="Alejar">−</button></div>
      <canvas class="pl-mini" width="240" height="113" aria-label="Minimapa"></canvas>
      <div class="pl-ficha" hidden></div>
      <aside class="pl-lista" hidden aria-label="Habitantes">
        <div class="pl-lista-cab"><b>Habitantes</b><button class="boton peq pl-cerrar" aria-label="Cerrar">✕</button></div>
        <input class="campo pl-buscar" type="search" placeholder="Buscar por nombre…" aria-label="Buscar habitante">
        <select class="campo pl-filtro" aria-label="Filtrar por lugar"><option value="">Todos los lugares</option></select>
        <div class="pl-filas"></div>
      </aside>
    </div>`;
    cargar(el);
  }

  async function cargar(el) {
    try { datos = await App.api("/api/planeta"); }
    catch (e) { el.innerHTML = App.ui.vacio({ icono: "alerta", titulo: "El planeta no responde", texto: esc(e.message) }); return; }
    if (!datos.existe) { el.innerHTML = App.ui.vacio({ icono: "planeta", titulo: "Aún no hay planeta", texto: "Es la cuenta @planetadesdecero: cuando exista, aquí podrás pasearte por él." }); return; }
    el.querySelector("#pl-dia").textContent = `Día ${datos.dia}`;
    el.querySelector("#pl-pob").textContent = `Población ${App.num(datos.seguidores)} + 6 de palacio`;
    el.querySelector("#pl-nom").textContent = datos.nombre_planeta || "Planeta sin nombre";
    // #planeta?prueba=300 → simula 300 seguidores (para ver cómo se llenará)
    const prueba = Number(new URLSearchParams(location.hash.split("?")[1] || "").get("prueba")) || 0;
    if (prueba) { datos = { ...datos, seguidores: prueba }; el.querySelector("#pl-pob").textContent = `Población ${App.num(prueba)} (prueba) + 6 de palacio`; }
    motor = PlanetaMotor.crear({ estado: datos, semilla: datos.semilla });
    const sel = el.querySelector(".pl-sel");
    for (const L of Object.values(motor.LUGARES)) sel.insertAdjacentHTML("beforeend", `<option value="${L.id}">${esc(L.nombre)}</option>`);
    const q = new URLSearchParams(location.hash.split("?")[1] || ""), P = motor.LUGARES[q.get("ir")] || motor.LUGARES.palacio;
    cam = { x: P.x, y: P.y, z: Number(q.get("z")) || (innerWidth < 760 ? 4.5 : 6) };
    montar(el);
    const sg = q.get("seguir"); if (sg) { seguir = motor.gente.find((p) => p.nombre === sg) || null; if (seguir) { cam.x = seguir.x; cam.y = seguir.y; cam.z = Math.max(cam.z, 8); } }
  }

  function montar(el) {
    const cv = el.querySelector(".pl-lienzo"), g = cv.getContext("2d"), ficha = el.querySelector(".pl-ficha"), mini = el.querySelector(".pl-mini"), mg = mini.getContext("2d");
    const dpr = Math.min(2, devicePixelRatio || 1);
    const medir = () => { const r = cv.getBoundingClientRect(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); };
    medir(); addEventListener("resize", medir);
    const ZMIN = 0.35, ZMAX = 16, limitar = () => { cam.z = Math.max(ZMIN, Math.min(ZMAX, cam.z)); cam.y = Math.max(0, Math.min(motor.PH, cam.y)); };

    // minimapa: el mapa entero en pequeño + el rectángulo de la vista
    const pintarMini = () => {
      mg.imageSmoothingEnabled = true; mg.drawImage(motor.minimapa, 0, 0, mini.width, mini.height);
      const k = mini.width / motor.PW, w = cv.width / cam.z * k, h = cv.height / cam.z * k, x = ((cam.x % motor.PW) + motor.PW) % motor.PW * k - w / 2, y = cam.y * k - h / 2;
      mg.strokeStyle = "#ffd23f"; mg.lineWidth = 1.5; mg.strokeRect(x, y, w, h); if (x < 0) mg.strokeRect(x + mini.width, y, w, h); if (x + w > mini.width) mg.strokeRect(x - mini.width, y, w, h);
    };

    const haciendo = (p) => p.estado === "anda" ? "Va de un sitio a otro" : p.tarea ? p.tarea[0].toUpperCase() + p.tarea.slice(1) : "Descansa";
    const mostrarFicha = (p, mx, my) => {
      if (!p) { ficha.hidden = true; return; }
      const noche = motor.nocturnidad(p.x) > 0.5;
      const donde = motor.lugarDe(p.x, p.y);
      ficha.innerHTML = `<b>${p.rango ? `${PlanetaMotor.RANGOS[p.rango][1]} ` : ""}${esc(p.nombre)}</b>${p.rango ? ` <span class="pl-tag">${esc(PlanetaMotor.RANGOS[p.rango][0])}</span>` : ""}${p.apuntado ? ` <span class="pl-tag">apuntado</span>` : ""}<span>${esc(p.especial ? p.rol : p.oficio ? p.rol : `Habitante de ${noche ? "la noche" : "el día"}`)}</span>${donde ? `<small>📍 ${esc(donde)}</small>` : ""}<small>${esc(haciendo(p))}</small>`;
      ficha.hidden = false;
      const r = cv.getBoundingClientRect(), fw = ficha.offsetWidth;
      ficha.style.left = `${Math.min(r.width - fw - 8, Math.max(8, mx / dpr - fw / 2))}px`;
      ficha.style.top = `${Math.max(8, my / dpr - 16 * cam.z / dpr - ficha.offsetHeight - 6)}px`;
    };

    // arrastrar, pellizcar y rueda
    const punteros = new Map(); let arr = null, pellizco = null, movido = 0, raton = null;
    cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); punteros.set(e.pointerId, [e.clientX, e.clientY]); movido = 0; seguir = null;
      if (punteros.size === 1) arr = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y };
      if (punteros.size === 2) { const [a, b] = [...punteros.values()]; pellizco = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.z }; arr = null; } });
    cv.addEventListener("pointermove", (e) => {
      const r = cv.getBoundingClientRect(); raton = [(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr];
      if (!punteros.has(e.pointerId)) return;
      punteros.set(e.pointerId, [e.clientX, e.clientY]);
      if (pellizco && punteros.size === 2) { const [a, b] = [...punteros.values()]; cam.z = pellizco.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pellizco.d; limitar(); movido = 99; return; }
      if (arr) { const dx = e.clientX - arr.x, dy = e.clientY - arr.y; movido = Math.max(movido, Math.abs(dx) + Math.abs(dy)); cam.x = arr.cx - dx * dpr / cam.z; cam.y = arr.cy - dy * dpr / cam.z; limitar(); }
    });
    const soltar = (e) => {
      punteros.delete(e.pointerId);
      if (punteros.size < 2) pellizco = null;
      if (punteros.size === 0) {
        if (movido < 6 && raton) { fijado = motor.quien(raton[0], raton[1]); if (fijado) seguir = fijado; }
        arr = null;
      }
    };
    cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);
    cv.addEventListener("pointerleave", () => { raton = null; });
    // rueda del ratón: acerca o aleja hacia donde está el puntero, suave
    let zObjetivo = null, ancla = null;
    el.querySelector(".pl-marco").addEventListener("wheel", (e) => {
      e.preventDefault();
      const d = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1);
      zObjetivo = Math.max(ZMIN, Math.min(ZMAX, (zObjetivo || cam.z) * Math.exp(-Math.max(-300, Math.min(300, d)) * 0.0022)));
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
    mini.addEventListener("click", (e) => { const r = mini.getBoundingClientRect(); cam.x = (e.clientX - r.left) / r.width * motor.PW; cam.y = (e.clientY - r.top) / r.height * motor.PH; seguir = null; limitar(); });
    el.querySelectorAll("[data-z]").forEach((b) => b.addEventListener("click", () => { zObjetivo = null; cam.z *= Number(b.dataset.z) > 0 ? 1.4 : 1 / 1.4; limitar(); }));
    const ir = (id) => { const L = motor.LUGARES[id]; if (!L) return; cam.x = L.x; cam.y = L.y; seguir = null; fijado = null; };
    el.querySelectorAll("[data-ir]").forEach((b) => b.addEventListener("click", () => ir(b.dataset.ir)));
    el.querySelector(".pl-sel").addEventListener("change", (e) => { ir(e.target.value); e.target.value = ""; });

    // Listado de habitantes: dónde está cada uno y qué hace; buscar, filtrar por lugar y tocar para ir hasta él
    const lista = el.querySelector(".pl-lista"), filas = el.querySelector(".pl-filas"), buscar = el.querySelector(".pl-buscar"), filtro = el.querySelector(".pl-filtro"), verLista = el.querySelector(".pl-ver-lista");
    const SIN = "Por el camino";
    for (const L of Object.values(motor.LUGARES)) filtro.insertAdjacentHTML("beforeend", `<option>${esc(L.nombre)}</option>`);
    filtro.insertAdjacentHTML("beforeend", `<option>${SIN}</option>`);
    const rango = (p) => (p.id === "emperador" ? 0 : p.leal ? 1 : p.apuntado ? 10 - (p.rango || 0) : 20);
    const pintarLista = () => {
      if (lista.hidden) return;
      const q = buscar.value.trim().toLowerCase(), f = filtro.value, grupos = new Map();
      for (const p of motor.gente) {
        const donde = motor.lugarDe(p.x, p.y) || SIN;
        if (q && !p.nombre.toLowerCase().includes(q)) continue;
        if (f && donde !== f) continue;
        if (!grupos.has(donde)) grupos.set(donde, []);
        grupos.get(donde).push(p);
      }
      const orden = [...Object.values(motor.LUGARES).map((L) => L.nombre), SIN].filter((n) => grupos.has(n));
      filas.innerHTML = orden.length ? orden.map((n) => `<h4>${esc(n)} <span>${grupos.get(n).length}</span></h4>` + grupos.get(n).sort((a, b) => rango(a) - rango(b) || a.nombre.localeCompare(b.nombre)).map((p) =>
        `<button class="pl-fila${p === seguir ? " activa" : ""}" data-id="${esc(p.id)}"><b>${p.id === "emperador" ? "👑 " : p.leal ? "🛡️ " : p.rango ? `${PlanetaMotor.RANGOS[p.rango][1]} ` : ""}${esc(p.nombre)}${p.apuntado ? ` <span class="pl-tag">apuntado</span>` : ""}</b><small>${esc(p.especial ? p.rol : p.oficio ? `${p.rol} · ${haciendo(p).toLowerCase()}` : haciendo(p))}</small></button>`).join("")).join("")
        : `<p class="pl-nadie">Nadie por aquí todavía.</p>`;
      verLista.textContent = `👥 Habitantes (${motor.gente.length})`;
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
    verLista.textContent = `👥 Habitantes (${motor.gente.length})`;
    let lista_t = 0;

    let mini_t = 0;
    const bucle = (ahora) => {
      const dt = Math.min(0.1, (ahora - (ultimo || ahora)) / 1000); ultimo = ahora;
      motor.paso(dt); zoomSuave(dt);
      if (seguir) { let dx = seguir.x - cam.x; if (dx > motor.PW / 2) dx -= motor.PW; if (dx < -motor.PW / 2) dx += motor.PW; cam.x += dx * Math.min(1, dt * 4); cam.y += (seguir.y - cam.y) * Math.min(1, dt * 4); }
      motor.dibujar(g, cam, cv.width, cv.height);
      const p = fijado || (raton && motor.quien(raton[0], raton[1]));
      if (p && p._sx != null) mostrarFicha(p, p._sx, p._sy); else ficha.hidden = true;
      cv.style.cursor = raton && motor.quien(raton[0], raton[1]) ? "pointer" : "grab";
      if ((mini_t += dt) > 0.15) { mini_t = 0; pintarMini(); }
      if ((lista_t += dt) > 1.5 && !lista.hidden && !lista.contains(document.activeElement)) { lista_t = 0; const sc = filas.scrollTop; pintarLista(); filas.scrollTop = sc; }
      raf = requestAnimationFrame(bucle);
    };
    raf = requestAnimationFrame(bucle);
    montar.quitar = () => removeEventListener("resize", medir);
  }

  function salir() { cancelAnimationFrame(raf); raf = 0; ultimo = 0; montar.quitar?.(); motor = null; fijado = null; seguir = null; }

  App.seccion({ id: "planeta", titulo: "Planeta", icono: "planeta", orden: 47, ancho: true, pintar, alCambiarCuenta() {}, salir });
})();
