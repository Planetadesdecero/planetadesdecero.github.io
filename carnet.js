// «Busca a tu personaje» (solo en la web pública del planeta): escribe tu @ y sale tu carnet de habitante, una imagen
// vertical para historias con tu personaje en pixel art, tu rango, tu oficio, dónde vives y desde qué día. Se puede
// compartir (en el móvil abre el menú de compartir: historias de Instagram, WhatsApp…) o descargar.
// Enlace directo: planetadesdecero.github.io/?yo=<usuario>
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const limpio = (s) => String(s || "").trim().toLowerCase().replace(/^@/, "").replace(/\s+/g, "");
  let motor = null, datos = null;

  async function cargar() {
    if (motor) return;
    datos = await App.api();
    motor = PlanetaMotor.crear({ estado: datos, semilla: datos.semilla || 20261220 });
    motor.irA?.(12); // que ya estén trabajando y paseando
  }
  const casaDe = (p) => (motor.obras || []).find((o) => o.dueno === p.nombre);
  const FASE = { cimientos: "poniendo los cimientos", casa_obra: "levantando su casa", cabana: "ya tiene su cabaña" };

  // ── el carnet: 1080×1920 (formato historia) ──
  function carnet(p) {
    const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
    const fondo = g.createLinearGradient(0, 0, 0, H); fondo.addColorStop(0, "#1a0f3a"); fondo.addColorStop(1, "#05030f"); g.fillStyle = fondo; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y = (Math.sin(i * 53.3) * 0.5 + 0.5) * H; g.globalAlpha = 0.25 + 0.6 * ((i * 37) % 10) / 10; g.fillStyle = "#fff"; g.fillRect(x, y, i % 7 ? 2 : 4, i % 7 ? 2 : 4); }
    g.globalAlpha = 1; g.textAlign = "center"; g.textBaseline = "alphabetic";
    const F = (peso, t) => `${peso} ${t}px Ubuntu, system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.font = F(900, 46); g.fillStyle = "#ffd23f"; g.fillText("🪐  PLANETA DESDE CERO", W / 2, 140);
    g.font = F(800, 34); g.fillStyle = "#cfc8ff"; g.fillText("CARNET DE HABITANTE", W / 2, 196);

    // el personaje en su sitio, de cerca
    const X = 130, Y = 240, S = 820, Z = 16, vista = document.createElement("canvas"); vista.width = S; vista.height = S;
    const antes = { estado: p.estado, dice: p.dice, hasta: p.hasta }; p.estado = "quieto"; p.dice = "";
    motor.dibujar(vista.getContext("2d"), { x: p.x, y: p.y - 6, z: Z, todo: true }, S, S);
    Object.assign(p, antes);
    g.save(); g.beginPath(); g.roundRect(X, Y, S, S, 48); g.clip(); g.drawImage(vista, X, Y); g.restore();
    g.lineWidth = 10; g.strokeStyle = "#ffd23f"; g.beginPath(); g.roundRect(X, Y, S, S, 48); g.stroke();
    const fy = Y + S / 2 + 6 * Z - 13 * Z * 0.6 - 18; g.fillStyle = "#ffd23f"; g.beginPath(); g.moveTo(W / 2 - 26, fy - 40); g.lineTo(W / 2 + 26, fy - 40); g.lineTo(W / 2, fy); g.fill(); // flecha: «este eres tú»

    // nombre y datos
    let y = Y + S + 110;
    g.font = F(900, p.nombre.length > 18 ? 64 : 80); g.fillStyle = "#ffffff"; g.fillText(p.nombre, W / 2, y);
    if (p.usuario && limpio(p.nombre) !== p.usuario) { y += 58; g.font = F(700, 42); g.fillStyle = "#cfc8ff"; g.fillText(`@${p.usuario}`, W / 2, y); y -= 10; } // lleva otro nombre: debajo, su @
    const rg = PlanetaMotor.RANGOS[p.rango || 0] || PlanetaMotor.RANGOS[0];
    const chip = (txt, cx, cy, col, fondoC) => { g.font = F(800, 44); const w = g.measureText(txt).width + 64; g.fillStyle = fondoC; g.beginPath(); g.roundRect(cx - w / 2, cy - 46, w, 72, 36); g.fill(); g.fillStyle = col; g.fillText(txt, cx, cy + 4); };
    y += 100; chip(`${rg[1]} ${rg[0]}`, W / 2, y, "#120c20", "#ffd23f");
    y += 95; chip(p.oficio ? `🛠️ ${p.rol}` : p.obrero ? "🧱 Constructor" : "🧑‍🚀 Habitante", W / 2, y, "#ffffff", "rgba(255,255,255,.14)");
    const casa = casaDe(p), lugar = p.oficio ? motor.LUGARES[p.lugar]?.nombre : casa ? "Barrio del Palacio" : motor.LUGARES[p.lugar]?.nombre;
    g.font = F(700, 40); g.fillStyle = "#cfc8ff";
    y += 100; g.fillText(`📍 Vive en: ${lugar || "el planeta"}`, W / 2, y);
    if (casa) { y += 58; g.fillText(`🏠 Casa: ${FASE[casa.tipo] || "construyendo"}`, W / 2, y); }
    if (p.desde) { y += 58; g.fillText(`📅 Habitante desde el Día ${p.desde}`, W / 2, y); }

    // pie: la invitación (lo que hace que otros se apunten)
    g.fillStyle = "#c42a3f"; g.beginPath(); g.roundRect(90, H - 230, W - 180, 120, 60); g.fill();
    g.font = F(900, 44); g.fillStyle = "#ffffff"; g.fillText("¿Te vienes? Comenta ME APUNTO", W / 2, H - 156);
    g.font = F(800, 40); g.fillStyle = "#ffd23f"; g.fillText("@planetadesdecero", W / 2, H - 50);
    return cv;
  }

  // ── su diario: una línea por cada día que lleva aquí (sale de lo que pasó ese día en el planeta y de su vida) ──
  const OBRA_TXT = { granja: "la granja", forja: "la forja", capilla: "la capilla", mercado: "el mercado", muralla: "la muralla", torre: "la torre de vigía", pozo: "el pozo", puente: "el puente" };
  function diario(p) {
    const hoy = Number(datos.dia) || 1, desde = Number(p.desde) || hoy, h = (d, n) => { let x = 0; for (const c of p.nombre + d + n) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
    const casa = casaDe(p), amigo = p.amigo?.nombre, oficio = p.oficio ? p.rol.toLowerCase() : null, out = [];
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

  // ── la ventana ──
  const css = document.createElement("style");
  css.textContent = `
    .bt-busca { margin-left: auto; padding: 9px 14px; border-radius: 99px; border: 0; background: #ffd23f; color: #120c20; font: inherit; font-weight: 800; cursor: pointer; white-space: nowrap; font-size: 14px; }
    .bt-busca + a { margin-left: 8px !important; }
    .cn-fondo { position: fixed; inset: 0; background: rgba(5,3,15,.82); display: grid; place-items: center; z-index: 50; padding: 16px; }
    .cn-caja { background: #140d2c; border: 1px solid #3a2f60; border-radius: 22px; padding: 20px; width: min(440px, 100%); max-height: 100%; overflow: auto; text-align: center; }
    .cn-caja h2 { margin: 0 0 6px; font-size: 20px; } .cn-caja p { color: #cfc8ff; margin: 6px 0 14px; }
    .cn-fila { display: flex; gap: 8px; } .cn-fila input { flex: 1; min-width: 0; font: inherit; padding: 12px 14px; border-radius: 12px; border: 1px solid #3a2f60; background: #05030f; color: #fff; }
    .cn-bt { font: inherit; font-weight: 800; padding: 12px 16px; border-radius: 12px; border: 0; cursor: pointer; background: #ffd23f; color: #120c20; }
    .cn-bt.sec { background: rgba(255,255,255,.12); color: #fff; } .cn-bt.ig { background: linear-gradient(90deg, #f58529, #dd2a7b, #8134af); color: #fff; text-decoration: none; display: inline-block; }
    .cn-img { width: 100%; border-radius: 14px; margin: 14px 0 10px; display: block; }
    .cn-acc { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .cn-acc .ancho { grid-column: 1 / -1; }
    .cn-diario { text-align: left; margin-top: 10px; border-top: 1px solid #3a2f60; padding-top: 10px; } .cn-diario h3 { margin: 0 0 8px; font-size: 16px; }
    .cn-diario div { padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,.06); color: #e8e4ff; font-size: 14px; } .cn-diario b { color: #ffd23f; margin-right: 6px; }
    .cn-x { float: right; background: none; border: 0; color: #cfc8ff; font-size: 26px; cursor: pointer; line-height: 1; }
    @media (max-width: 760px) { .bt-busca { padding: 8px 11px; font-size: 13px; } .bt-busca + a { display: none; } }`;
  document.head.appendChild(css);

  function ventana(html) {
    document.querySelector(".cn-fondo")?.remove();
    const f = document.createElement("div"); f.className = "cn-fondo"; f.innerHTML = `<div class="cn-caja"><button class="cn-x" aria-label="Cerrar">×</button>${html}</div>`;
    f.addEventListener("click", (e) => { if (e.target === f || e.target.closest(".cn-x")) { f.remove(); history.replaceState(null, "", location.pathname + location.hash); } });
    document.body.appendChild(f); return f;
  }
  function pedir(valor = "", aviso = "") {
    const f = ventana(`<h2>🔎 Busca a tu personaje</h2><p>Escribe tu usuario de Instagram o YouTube y te sale tu carnet para compartirlo.</p>
      <form class="cn-fila"><input name="u" placeholder="@tu_usuario" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(valor)}"><button class="cn-bt">Buscar</button></form>
      ${aviso}`);
    const i = f.querySelector("input"); i.focus();
    f.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); buscar(i.value); });
  }
  async function buscar(u) {
    const q = limpio(u); if (!q) return pedir();
    ventana(`<p>Buscando a @${esc(q)} en el planeta…</p>`);
    try { await cargar(); } catch { return pedir(u, `<p>No se ha podido cargar el planeta. Prueba otra vez.</p>`); }
    const p = motor.gente.find((x) => x.apuntado && limpio(x.usuario) === q) || motor.gente.find((x) => x.apuntado && limpio(x.nombre) === q); // por su @ (aunque lleve otro nombre) o por su nombre
    if (!p) return pedir(u, `<p><b>@${esc(q)} aún no vive aquí.</b><br>Comenta «ME APUNTO» en el último reel y en el próximo episodio llegas en la nave 🚀<br><small>🌍 English: comment «JOIN ME» on the latest reel.</small></p>
      <a class="cn-bt ig" href="https://www.instagram.com/planetadesdecero/" target="_blank" rel="noopener">Ir a Instagram</a>`);
    history.replaceState(null, "", `?yo=${encodeURIComponent(q)}${location.hash}`);
    const cv = carnet(p), url = cv.toDataURL("image/png");
    const f = ventana(`<h2>Tu carnet de habitante</h2><img class="cn-img" alt="Carnet de ${esc(p.nombre)}" src="${url}">
      <div class="cn-acc"><button class="cn-bt" data-a="compartir">📤 Compartir</button><button class="cn-bt sec" data-a="bajar">⬇️ Descargar</button>
      <button class="cn-bt sec ancho" data-a="mapa">🗺️ Verme en el planeta</button></div>
      <p>Súbelo a tus historias y menciona a @planetadesdecero 🪐</p>
      <div class="cn-diario"><h3>📖 Su diario</h3>${diario(p).map(([d, t]) => `<div><b>Día ${d}</b> ${esc(t)}</div>`).join("")}</div>`);
    const nombre = `carnet-${q}.png`;
    f.querySelector(".cn-acc").addEventListener("click", async (e) => {
      const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
      if (a === "mapa") { f.remove(); location.hash = "#?seguir=" + encodeURIComponent(p.nombre); location.reload(); return; }
      const bajar = () => { const l = document.createElement("a"); l.href = url; l.download = nombre; l.click(); };
      if (a === "bajar") return bajar();
      try {
        const blob = await new Promise((r) => cv.toBlob(r, "image/png")), file = new File([blob], nombre, { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: "Vivo en el Planeta desde Cero 🪐 @planetadesdecero" });
        else bajar();
      } catch (err) { if (err?.name !== "AbortError") bajar(); }
    });
  }

  // botón en la cabecera y enlace directo ?yo=usuario
  const cab = document.querySelector(".cab"), ig = cab?.querySelector("a");
  if (cab) { const b = document.createElement("button"); b.className = "bt-busca"; b.textContent = "🔎 Busca a tu personaje"; b.addEventListener("click", () => pedir()); cab.insertBefore(b, ig); }
  const yo = new URLSearchParams(location.search).get("yo"); if (yo) buscar(yo);
  window.Carnet = { buscar, carnet: async (u) => { await cargar(); const p = motor.gente.find((x) => x.apuntado && limpio(x.nombre) === limpio(u)); return p && carnet(p); } };
})();
