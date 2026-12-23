// 🗂️ Las familias de trabajos del planeta: LA tabla (idea del creador, 23-12-2026: «que quede todo más ordenado y clasificado»).
// Es la única fuente de la verdad: la usan el turno (turno/herramientas/planeta.mjs la importa), Control › Oficios y › Habitantes,
// la ficha de cada vecino y el motor. Cada oficio está en UNA familia y solo en una; panel/pruebas.mjs falla si se añade un oficio
// (en NOMBRE_OFICIO, en OFICIOS o en TRABAJO) y no se apunta aquí. Es solo una clasificación: los ids de oficio no cambian y nadie
// pierde su papel, su aspecto ni su nombre. Sin import ni export: vale tal cual en el navegador (window.PlanetaFamilias) y en Node.
(function (raiz) {
  // el orden de aquí es el orden en que se ven. «corto» es el nombre para el móvil y los filtros.
  const FAMILIAS = {
    imperio: { nombre: "Funcionarios del Imperio", corto: "Imperio", icono: "🏛️", tono: 42, oficios: ["imperial", "guardia", "superheroe"],
      desc: "Los que trabajan para el Emperador: entrenan a diario, defienden el palacio si atacan y van de incursión a la cueva. Se reparten en ramas: Soldados, Guardia, Superhombres y Agentes." },
    obra: { nombre: "Manos a la Obra", corto: "Obra", icono: "🧱", tono: 28, oficios: ["obrero", "albanil", "ingeniero", "herrero", "minero", "cantero", "fundidor", "tecnico", "ladrillero", "carpintero", "cristalero"],
      desc: "Los que levantan la ciudad: constructores, ingenieros, herreros, mineros y la gente de los talleres. Quien no pide oficio empieza aquí, de constructor." },
    campo: { nombre: "Campo y Mar", corto: "Campo y Mar", icono: "🌾", tono: 105, oficios: ["granjero", "pescador", "lenador", "domador", "cazador", "jardinero", "molinero"],
      desc: "Los que dan de comer al planeta y cuidan de sus bichos: huerta, pesca, bosque, trotadores y molino." },
    saber: { nombre: "Ciencia y Magia", corto: "Ciencia y Magia", icono: "🔮", tono: 265, oficios: ["mago", "cientifico"],
      desc: "Los que quieren saber cómo funciona todo: unos con probetas y otros con hechizos. A veces explota igual." },
    salud: { nombre: "Salud y Cuidados", corto: "Salud", icono: "🌿", tono: 150, oficios: ["curandero", "boticaria", "esteticista"],
      desc: "Los que arreglan a la gente por dentro y por fuera: curan a los heridos tras un ataque, preparan remedios… y cortan el pelo." },
    mesa: { nombre: "Comercio y Fogones", corto: "Comercio", icono: "🍲", tono: 18, oficios: ["comerciante", "cocinero", "panadero", "tabernero"],
      desc: "Los que venden, cocinan y dan de beber: mercado, guisos, pan caliente y taberna." },
    fiesta: { nombre: "Arte y Fiesta", corto: "Arte y Fiesta", icono: "🎶", tono: 315, oficios: ["musico", "dj", "futbolista", "campanero"],
      desc: "Los que animan el planeta: música, sesiones en la plaza, partidos y campanas." },
    aventura: { nombre: "Aventureros y Gente de Mal Vivir", corto: "Aventura", icono: "🧭", tono: 350, oficios: ["explorador", "piloto", "pirata", "mercenario", "ladron"],
      desc: "Los que van por libre: exploran, vuelan, buscan tesoros, cobran por pelear… o se llevan el pan sin pagar." },
    corte: { nombre: "La Corte", corto: "Corte", icono: "👑", tono: 48, unica: true, oficios: ["emperador", "nigromante", "presidente", "pretendiente", "heredero"],
      desc: "Los papeles únicos, que no se reparten: el Emperador, el Nigromante, el presidente, quien corteja al Emperador y quien heredó una fortuna (dice)." },
  };
  const DE = {}; for (const id in FAMILIAS) for (const o of FAMILIAS[id].oficios) { if (DE[o]) throw new Error("El oficio «" + o + "» está en dos familias: " + DE[o] + " y " + id); DE[o] = id; }
  // la familia de un oficio (por su id interno); null si no es un oficio conocido
  const familiaDe = (oficio) => (oficio && Object.prototype.hasOwnProperty.call(DE, oficio) ? DE[oficio] : null);

  // ── 🏛️ las ramas de los Funcionarios del Imperio: una rama puede coger gente de varios oficios (el duende mutante es guerrero y superhombre) ──
  // Se calcula del oficio y del papel, así que los estados guardados valen tal cual. Los nombres van en plural porque nombran al grupo,
  // no a la persona: en su ficha cada uno sigue con su papel («Superhéroe», «Duende Mutante»…), sin suponer género.
  const RAMAS_IMPERIO = {
    soldado: { nombre: "Soldados Imperiales", icono: "🔱", tono: 0, desc: "Los guerreros: forman en el cuartel a las órdenes del comandante (lanza, combate, marcha y saludo) y son los primeros en defender el palacio." },
    guardia: { nombre: "Guardia Imperial", icono: "🛡️", tono: 225, desc: "Hacen la ronda y vigilan el palacio. Entrenan en el cuartel por turnos, mitad por la mañana y mitad por la tarde, para que siempre quede alguien de guardia. Quien pide «ser funcionario» entra aquí." },
    super: { nombre: "Superhombres Imperiales", icono: "🦸", tono: 190, desc: "Los que tienen poderes: superhéroes, duendes mutantes, ángeles guardianes, androides… Entrenan aparte, en su campo: vuelo por los aros, levantar rocas, rayos contra los robots y aterrizajes con pose (de 8:30 a 11:30 y de 16:30 a 19:30)." },
    agente: { nombre: "Agentes Imperiales", icono: "🕵️", tono: 265, desc: "Policías, detectives, contraespías y bomberos: el orden de puertas adentro. Entrenan en el cuartel con la Guardia." },
  };
  const ramaImperial = (h) => {
    const o = h && h.oficio, r = String((h && h.rol) || "");
    if (o === "superheroe") return "super";
    if (o !== "imperial" && o !== "guardia") return null;
    if (/duende|goblin|trasgo|mutante|[aá]ngel|androide|robot|c[iy]borg|superh|poderes/i.test(r)) return "super";
    if (o === "imperial") return "soldado";
    return /polic|detective|esp[ií]a|agente|bombero|inspector|vigilante|sheriff/i.test(r) ? "agente" : "guardia";
  };
  // «🏛️ Funcionarios del Imperio · 🦸 Superhombres Imperiales» o «🌾 Campo y Mar»: lo que se lee en la ficha de un vecino
  const etiqueta = (h) => { const f = FAMILIAS[familiaDe(h && h.oficio)]; if (!f) return ""; const r = RAMAS_IMPERIO[ramaImperial(h)]; return f.icono + " " + f.nombre + (r ? " · " + r.icono + " " + r.nombre : ""); };

  raiz.PlanetaFamilias = { FAMILIAS, familiaDe, RAMAS_IMPERIO, ramaImperial, etiqueta };
})(typeof window !== "undefined" ? window : globalThis);
