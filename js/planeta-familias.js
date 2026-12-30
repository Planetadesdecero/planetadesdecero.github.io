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

  // ── 🎭 GRUPOS (idea del creador, 26-12-2026): el TRABAJO dice qué hace cada uno (FAMILIAS); el GRUPO, qué ES ──
  // Cientos de vecinos trabajan en la obra aunque pidieran ser dragón, patata o «tu mejor amigo». Su oficio no cambia: el grupo se calcula
  // de su papel cada vez que hace falta y no se guarda en el estado. Cada vecino está en un grupo y solo en uno.
  // El orden de esta tabla es el orden en que se ven. «corto» es el nombre para el móvil y los filtros.
  const GRUPOS = {
    feliz: { nombre: "Gente feliz y buena gente", corto: "Feliz", icono: "😊", tono: 52, desc: "Quien solo pide ser feliz, buena persona o ser como es. Al Emperador le caen bien: no piden aumento." },
    amistad: { nombre: "Amistades, amores y familia", corto: "Amistades", icono: "🤝", tono: 335, desc: "Tu mejor amigo, tu novia, tu mamá, el primo del alcalde… Aquí todo el mundo conoce a alguien." },
    mejor: { nombre: "Lo mejor de lo mejor", corto: "Lo mejor", icono: "🏆", tono: 40, desc: "Lo mejor de la clase, del equipo o del universo. Todos a la vez. El Emperador aún está contando medallas." },
    mando: { nombre: "Responsables y gente al mando", corto: "Al mando", icono: "📋", tono: 215, desc: "Responsables de la tarta, de la noche, de todo… y jefes, alcaldes y príncipes. Mandar, manda el Emperador." },
    bicho: { nombre: "Bichos y criaturas", corto: "Bichos", icono: "🐾", tono: 110, desc: "Gatos, dragones, leones, patos y algún monstruo. Se ruega no dar de comer a nadie sin preguntar." },
    ser: { nombre: "Dioses y seres imposibles", corto: "Dioses y seres", icono: "✨", tono: 265, desc: "Dioses, demonios, aliens, vampiros y otra gente que no cabe en un formulario." },
    cosa: { nombre: "Cosas con vida", corto: "Cosas", icono: "🥔", tono: 28, desc: "Una patata, una silla de masajes, un robot, una casa entera. El Imperio no discrimina a los objetos." },
    villano: { nombre: "Villanos e impostores", corto: "Villanos", icono: "😈", tono: 350, desc: "Lo dicen ellos mismos en su papel. Por lo demás, buenos vecinos: saludan y pagan el pan." },
    misterio: { nombre: "Misterios del teclado", corto: "Misterios", icono: "🌀", tono: 185, desc: "Frases que nadie ha conseguido entender. Los sabios del Imperio siguen en ello." },
    oficio: { nombre: "Gente de oficio", corto: "De oficio", icono: "🛠️", tono: 20, desc: "Quien pidió un trabajo de verdad: guardias, magos, pilotos, peluqueros… Cada cual, en su familia de trabajos." },
    nada: { nombre: "Sin pedir nada todavía", corto: "Sin pedir", icono: "🌱", tono: 150, desc: "Entraron sin decir qué querían ser. Mientras lo piensan, levantan la ciudad." },
  };
  const llano = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/n\u0303/g, "ñ").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zñ0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  // sin lo que va delante y no dice qué es: «quiero ser un gran dragón» → «dragon» · «tal cual es un águila» → «aguila»
  const ADORNO = /^(me (gustaria|encantaria)|me apunto|quiero|quisiera|tal cual|ser|soy|es|un|uno|una|unos|unas|el|la|los|las|super|mega|gran|grande|pequeñ[oa]|mini|verdader[oa]|autentic[oa]|nuev[oa]|viej[oa]|joven|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\d+) (?=\S)/;
  const pelado = (t) => { let a; do { a = t; t = t.replace(ADORNO, ""); } while (t !== a); return t; };
  const re = (l) => new RegExp("^(?:" + l.replace(/\s*\n\s*/g, "") + ")(?![a-zñ0-9])");
  // Las criaturas, los seres y las cosas mandan incluso sobre un oficio propio («Dragón de la guerra», «Triceratops»). Siempre se mira el
  // PRINCIPIO del papel, que es lo que la persona es: «León de fuego» es un león, «Casa de los dragones» una casa y «Médico de dragones», médico.
  const VILLANO = re("villan[oa]s?|villanisim[oa]|impostor(?:a|es|as)?|infiltrad[oa]s?|(?:rey|reina|señora?|am[oa]|dueñ[oa]) de (?:la oscuridad|las sombras|sombras|(?:las )?tinieblas)|malvad[oa]s?|traidor(?:a|es)?|supervillan[oa]s?|doctora? catastrofe");
  const SER = re(`semidi[oa]s\\w*|dios(?:a|as|es)?|deidad|todopoderos[oa]|(?:arc)?angel(?:es)?|angelit[oa]|serafin\\w*|querubin\\w*|(?:mi |tu )?(?:demoni|diabl)\\w*|lucifer|satanas|krampus|vampir\\w+|fantasma\\w*|espiritu|zombi\\w*|esqueleto|
    momia|(?:la )?(?:muerte|parca)|genio de (?:la )?lampara|hada|elf[oa]|duende\\w*|gnom[oa]|goblin|trasgo|ogr[oa]|trol|troll|sirena|triton|gigante|giganta|titan(?:es)?|golem\\w*|mutantes?|ser mutante|alien(?:s|igena\\w*)?|extraterrestre|marcian[oa]|
    santa claus|papa noel|reyes? magos?|de los reyes magos|inmortal|omnipresente|trueno|ser (?:supremo|de otro mundo|magico|imposible)|centauro|minotauro|cupido|hombre invisible`);
  const BICHO = re(`(?:mi |tu )?(?:gat|perr|lob|zorr|conej|pat|cerd|chanch|puerc|puerqu|cochin|mon|os)(?:o|a|os|as|it[oa]s?|ill[oa]s?)|(?:mi |tu )?(?:leon(?:a|es|cit[oa])?|tigr(?:e|es|esa|illo)|orca|mapache)|(?:mi |tu )?(?:mascota|cachorr[oa]|lomito|michi\\w*|minin[oa]|felin[oa]|canguro|panda|koala|gorila|chimpance|orangutan|simio|
    pez|pececi\\w+|tiburon|ballena|delfin|pulpo|calamar|medusa|anemon\\w+|cangrejo|langosta|foca|nutria|ganso|oca|gall(?:o|ina)s?|poll(?:o|ito)s?|aguila|halcon|condor|gavilan|buho|lechuza|cuervo|pajar[oa]s?|pajarit[oa]|ave|loro|paloma|colibri|flamenco|pinguino\\w*|
    ovej\\w+|borreg[oa]|corder[oa]|carnero|cabr(?:a|as|it[oa])|chiv[oa]|vac(?:a|as|quita)|toro|buey|caball(?:o|os|ito)|yegua|corcel|poni|potr[oa]|burr[oa]|cebra|unicornio|pegaso|alicornio|raton\\w*|ratit[oa]|rata|hamster|capibara|carpincho|cobaya|ardilla|erizo|castor|topo|murcielago|
    ajolote|rana|sapo|salamandra|tortuga|serpiente|culebra|cobra|cocodrilo|caiman|lagart\\w+|iguana|camaleon|dinosauri[oa]s?|dino|triceratops|velociraptor|t rex|tiranosaurio|mamut|elefante|jirafa|hipopotamo|rinoceronte|camello|llama|alpaca|ciervo|venado|gacela|alce|reno|jabali|
    gusan[oa]|hormig\\w+|abej\\w+|avispa|mariposa|mariquita|arana|araña|spider|escarabajo|cucaracha|mosca|mosquito|grillo|caracol|babosa|escorpion|alacran|dragon(?:a|es|cit[oa])?|draconid[oa]|dragonborn|fenix|grifo|kraken|hidra|quimera|kaiju|godzilla|yeti|bestia|criatura|bicho|animal(?:es)?|
    monst\\w+|mounst\\w+)(?! (?:ball|bol)\\b)|(?:hombres?|mujer(?:es)?|human[oa]|niñ[oa]|bebe|chic[oa]|persona|guerrer[oa]) (?:lob[oa]s?|dragon\\w*|gat[oa]|pez|pajaro|tigre|leon)|licantrop[oa]|(?:jef[ea]|lider|rey|reina|alfa) (?:de |del )?(?:l[oa]s )?(?:clan de )?(?:(?:hombres|mujeres) lob[oa]s?|mon[oa]s|simios|gorilas)`);
  const COSA = re(`cosas?|estatua|imagen|robot\\w*|androide\\w*|ciborg|cyborg|(?:mi |tu )?(?:casa|casita|hotel|castillo|torre|puente|edificio|silla|sillon|butaca|mesa|cama|sofa|puerta|ventana|nevera|frigorifico|heladera|licuadora|lavadora|tostadora|microondas|horno|secadora|lampara|foco|bombill[oa]|farol\\w*|reloj|espejo|
    television|tele|ordenador|computador(?:a)?|portatil|celular|telefono|cargador|bateria|pila|cable|motor|coche|carro|auto|moto|camion|tractor|tren|barco|avion|avioneta|helicoptero|cohete|bicicleta|patinete|nave|cuerda|cuna|ducto|tubo|tarro|bote|frasco|botella|vaso|taza|plato|cuchara|tenedor|sarten|
    olla|caj(?:a|as|ita|itas)|bolsa|mochila|zapat\\w+|calceti\\w+|sombrero|escudo|espada|martillo|piedra|roca|ladrillo|arbol|flor|planta|cactus|seta|hongo|estrella(?! (?:del? )?(?:la )?(?:rock|pop|cine|futbol|tele|tv|musica|television|equipo))|planeta|luna|sol|nube|tornado|huracan|volcan|holograma|virus|medicamento|pastilla|documento|archivo|bloc de notas|libro|cuaderno|lapiz|boligrafo|
    video|tipo de videos?|texto|grafico|retrato|foto|fotografia|cuadro|chat|mensaje|chiste|meme|rompecabezas|puzle|balon|pelota|juguete|peluche|muñec[oa]|dado|rancho|cuenta bancaria|jueguito|patata\\w*|tomate|zanahoria|cebolla|aguacate|platano|banana|manzana|naranja|fresa|sandia|pepino|pepinillo|
    queque|pastel|tarta|galleta|croqueta|empanada|taco|burrito|durum|kebab|pizza|hamburguesa|pan|barra de pan|bocadillo|sandwich|tortilla|arepa|queso|huevo|mazapan|chocolate|helado|donut|dona|churro|sopa|mate|cafe|leche|agua|zumo|jugo|refresco)|papas? (?:frita|rellena|asada|cocida|bravas?)s?`);
  const FELIZ = re("(?:(?:persona|gente|muy|mas|tan|ser|siempre|solo) )*(?:felices|feliz|felicidad|agradecid[oa]|content[oa]|alegre)");
  const LAZO = "amig\\w+|amistad\\w*|bro|compa|compi|compañer[oa]s?|novi[oa]s?|noviecit[oa]|pareja|espos[oa]|marid[oa]|prometid[oa]|crush|amante|amor(?:es|cito)?|ex|alma gemela|herman\\w+|prim[oa]s?|ti[oa]|padres?|madres?|papa|mama|papi|mami|papito|mamita|padrastro|madrastra|hij[oa]s?|abuel\\w+|niet[oa]|sobrin[oa]|suegr[oa]|cuñad[oa]|yerno|nuera|padrin[oa]|madrina|gemel[oa]|familia|aliad[oa]|seguidora?";
  const AMIGO = re("(?:mejor(?:es)?|buen[oa]?s?|tu|mi|su|de la|como|gran|un|el|la|mas que) (?:mejor(?:es)? |buen[oa]? |gran )?(?:" + LAZO + ")|" + LAZO);
  const CARINO = /^(como (tu|vos)|tu (vida|viej[oa]|clan|guardian\w*|heroe|heroina|lugar seguro|bebe|niñ[oa]|nen[ea])|mi primer beso|mia|(hombre|mujer|persona|chic[oa]|alguien|futuro|unic[oa])\b.*\b(contigo|que me (quiera|ame|llame|ayude)|tu corazon))\b/;
  const MEJOR = /^((el |la |los |las |lo |tu |mi |al )*(mejor(es)?|primer(o|os|a|as)?(?! (ministr[oa]|vez|division|beso)))|((el |la |al )?mas|un poco mas|tan|muy) (grande|fuerte|importante|poderos[oa]|ric[oa]|temid[oa]|list[oa]|inteligente|guap[oa]|lind[oa]|alt[oa]|rapid[oa]|famos[oa]|perfect[oa]|musculos[oa]|crack|pro|aura)|el que mas|(fuerte|ric[oa])$|poderos[oa]$|legendari[oa]|leyenda|invencible|campeon\w*|ganador\w*|crack|goat|top|numero uno|superior|millonari[oa]|multimillonari[oa]|su primera opcion|geni[oa](?! de)|(hombre|mujer|persona|chic[oa]|ser)( con)? mas(?! de))(?![a-zñ])/;
  const MANDO = re("(?:muy )?responsables?|(?:tu |mi )?(?:jef[ea]s?|lider\\w*|capitan\\w*|director\\w*)|encargad[oa]|acargo|a cargo|alcald\\w+|dueñ[oa]|propietari[oa]|admi|admin\\w*|monarca|rey(?:es)?|reina|princip[ea]|princes[ao]|emperador|emperatriz|dictador\\w*|presidente|presidenta|vicepresident[ea]|gobernador\\w*|que gobierne|primer[oa]? ministr[oa]|ministr[oa]|duque|duquesa|conde|condesa|marques\\w*|coordinador\\w*|buen[oa]? coordinador\\w*|parte de la casa real");
  const OFICIO_SUELTO = re("constructor\\w*|obrer[oa]|albañil|trabajador\\w*|tecnic[oa]|electricista|mecanic[oa]|arquitect[oa]|abogad[oa]|juez|jueza|medic[oa]|doctor\\w*|maestr[oa]|profe\\w*|estudiante|alumn[oa]|mag[oa]|bruj[oa]|soldado|guardia\\w*|policia|detective|espia|agente|militar|caballer[oa]|guerrer[oa]|berserker|samurai|ninja|verdugo|slayer|cura|diacon\\w*|sacerdot\\w*|monj[ea]|profeta|bufon\\w*|payas[oa]|mariachi\\w*|musico|musica|cantante|artista|actriz|mangaka|poeta|dj|streamer|youtuber|gamer|influencer|modelo|trader|chef|piloto|futbolista|atleta|heroe|heroina|superheroe|superheroina|de las fuerzas especiales|estrella|scout|especialista|expert[oa]|psicolog[oa]|astronauta|pirata|empresari[oa]|secretari[oa]|bibliotecari[oa]|veterinari[oa]|funcionari[oa]");
  const POR_COMO_ACABA = /^(?!primer|sincer|groser|protagonista|feminista|machista|turista|optimista|pesimista|ajedrecista$|portador|amor|mejor|peor|dolor|señor|color|error|valor|menor|mayor|autor de|perdedor|soñador|dinero|verdader|solter|extranjer|entero|cualquiera|manera|bandera|madera|escalera|cartera|calavera|frontera|soltera|afuera|fuera|era |espera|quiera|primavera|solitari|necesari|escenari|aniversari|seductor|destructor|ventilador)[a-zñ]{2,}(er[oa]|ista|dora?|tora?|sora?|log[oa]|graf[oa]|nauta)$/;
  const BUENO = re("aldean[oa]|vecin[oa]|buen(?:o|a|os|as)? (?:person\\w*|gente|hombre|mujer|chic[oa]|ejemplo|vecin[oa]|candidat[oa]|ser)|buen[oa] para|ejemplo|hombres?|mujer(?:es)?|human[oa]|personas?(?! puede)|gente|chic[oa]|niñ[oa]s?|señora?|bebe|macho|femboy|tomboy|gotic[oa]|emo|otaku|friki|peruan[oa]|mexican[oa]|colombian[oa]|argentin[oa]|español\\w*|chilen[oa]|venezolan[oa]|ecuatorian[oa]|bolivian[oa]|(?:muy |tan )?(?:normal|cursi|sincer[oa]|amable|tranquil[oa]|buen[oa]|libre|unic[oa]|graciosa?|gracioso|timid[oa]|especial)|alguien|util|feminista|optimista|solter[oa]|lo[kq]u?it[oa]|lok[oa]|loc[oa]");
  function grupoDeTexto(rol) {
    const t = llano(rol), c = pelado(t), w = c.replace(/^(tu|mi|buen|buena) /, "").split(" ")[0];
    if (/^mejor(es)? amig|^(tu|mi|el|la) mejor(es)? amig/.test(t)) return "amistad";
    if (VILLANO.test(c)) return "villano";
    if (FELIZ.test(t)) return "feliz";
    { const m = pelado(c.replace(/^mejor /, "")); if (m !== c) { if (SER.test(m)) return "ser"; if (BICHO.test(m)) return "bicho"; } } // «el mejor gato del mundo» es un gato, y así se le dibuja
    if (MEJOR.test(t) || MEJOR.test(c)) return "mejor";
    if (SER.test(c)) return "ser"; if (BICHO.test(c)) return "bicho"; if (COSA.test(c)) return "cosa";
    if (MANDO.test(c)) return "mando";
    if (AMIGO.test(t) || AMIGO.test(c) || CARINO.test(t) || CARINO.test(c)) return "amistad";
    if (OFICIO_SUELTO.test(c) || OFICIO_SUELTO.test(c.replace(/^(tu|mi|buen|buena) /, "")) || POR_COMO_ACABA.test(w)) return "oficio";
    if (BUENO.test(t) || BUENO.test(c)) return "feliz";
    return "misterio";
  }
  // El grupo de un vecino ({ oficio, rol, pide }): siempre uno y solo uno. Quien pidió algo que aún no existe (h.pide) cuenta por lo que pidió.
  // La web no recibe lo que pidió, solo su grupo ya calculado (h.grupo).
  const YA_GRUPO = new Map();
  function grupoDe(h) {
    if (!h) return "nada"; const propio = h.oficio && h.oficio !== "obrero", rol = String(h.rol || (h.oficio ? "" : h.pide) || "").trim();
    if (!rol) return propio ? "oficio" : h.grupo && Object.prototype.hasOwnProperty.call(GRUPOS, h.grupo) ? h.grupo : "nada";
    const k = (propio ? "+" : "-") + rol; let g = YA_GRUPO.get(k); if (g) return g;
    if (propio) { const c = pelado(llano(rol)); g = VILLANO.test(c) ? "villano" : SER.test(c) ? "ser" : BICHO.test(c) ? "bicho" : COSA.test(c) ? "cosa" : "oficio"; } else g = grupoDeTexto(rol);
    if (YA_GRUPO.size > 20000) YA_GRUPO.clear(); YA_GRUPO.set(k, g); return g;
  }
  const etiquetaGrupo = (h) => { const G = GRUPOS[grupoDe(h)]; return G.icono + " " + G.nombre; };
  // ¿Se le dice en qué familia trabaja? Al dragón que solo lleva el casco de la obra porque su papel no es un oficio, no. Sí a quien pidió
  // un oficio propio, a quien pidió uno de obra («Constructor Maestro», «Cerrajero»), a quien tiene puesto y a quien no ha pedido nada.
  const DE_OBRA = re("constructor\\w*|obrer[oa]|albañil|trabajador\\w*|tecnic[oa]|electricista|mecanic[oa]|arquitect[oa]|cerrajer[oa]|fontaner[oa]|carpinter[oa]|soldador\\w*|ingenier[oa]|herrer[oa]|miner[oa]");
  const trabajoVisible = (h) => { if (!h) return false; if (h.trabajo) return true; if (h.oficio && h.oficio !== "obrero") return true; const g = grupoDe(h); return g === "nada" || (g === "oficio" && DE_OBRA.test(pelado(llano(h.rol || h.pide)))); };

  // ── 🔋 la fuerza de la defensa del 31 («Tu batería es tu fuerza», 26-12-2026) ──
  // LA cuenta, una sola vez, para el motor, el turno, la web y el directo: cada vecino es un defensor, y cada 100 % de batería sumado entre todos
  // vale como otro más. estado.baterias = { "usuario" o "yt:usuario": 0–100 }; solo cuentan las de quien vive aquí, una vez cada una.
  // A las 21:00 del 31 el turno congela invasion.vecinos e invasion.energia: desde entonces no cambia aunque llegue gente.
  //   n: personas («Somos N de 10.000») · energia: los defensores de más («+699 de energía») · total: los dos · fuerza: 0–1 · gana: se llega a la meta
  // Las torretas terminadas ayudan un poco: cada una vale por TORRETA_VALE defensores (seis son 150; la gente sigue siendo lo que decide).
  //   torretas: cuántas hay en pie · apoyo: por cuántos defensores valen · escudo: 0–1, lo cargado que está el escudo del palacio. Lleno con una quinta parte de la meta (2.000 de energía para 10.000)
  const claveBat = (h) => (h.red === "youtube" ? "yt:" : "") + String(h.usuario || "").toLowerCase();
  const energiaDe = (estado) => {
    const B = estado && estado.baterias; if (!B || typeof B !== "object") return 0;
    const ya = new Set(); let s = 0;
    for (const h of estado.habitantes || []) { if (!h || !h.nombre || !h.usuario) continue; const k = claveBat(h), v = Object.prototype.hasOwnProperty.call(B, k) ? Number(B[k]) : NaN; if (!Number.isFinite(v) || ya.has(k)) continue; ya.add(k); s += Math.max(0, Math.min(100, Math.round(v))); }
    return Math.floor(s / 100);
  };
  // 🔫 estado.torretas = [{ i: su sitio (0–5), usuario, nombre, dia, desde, hasta }]: en obra entre «desde» y «hasta», y luego en pie para siempre. Es opcional: sin ella, todo como antes.
  // 🐶 estado.refuerzos = { desde, gusta, siguen, puntos, campeones } (28-12-2026, el vídeo de Croqueta): cada me gusta de ESE vídeo suma 1 y cada seguidor nuevo desde que salió, 3. Lo cuenta el turno (refuerzosDe en planeta.mjs)
  const TORRETA_VALE = 25, torretasDe = (estado) => (estado && Array.isArray(estado.torretas) ? estado.torretas.filter((t) => t && Number.isInteger(t.i) && t.i >= 0 && t.i < 6 && Number.isFinite(Date.parse(t.hasta))) : []);
  const torretasHechas = (estado, ahora = Date.now()) => torretasDe(estado).filter((t) => ahora >= Date.parse(t.hasta));
  // ⚔️ estado.ejercitos = { lista: [{ usuario, red?, nombre, fecha, sin_arroba? }] } (30-12-2026, «Trae tu ejército»): cada uno suma 10. Lo cuenta el turno (ejercitosDe en planeta.mjs). Opcional: sin ninguno, todo como antes.
  const EJERCITO_VALE = 10, ejercitosEn = (estado) => (estado && estado.ejercitos && Array.isArray(estado.ejercitos.lista) ? estado.ejercitos.lista.filter((x) => x && x.nombre) : []);
  // 📜 el pase de revista del directo: del cuarto de hora de antes de la batalla hasta el sello final (minuto 22,2) pasan TODOS por el cartel, por orden de llegada y sin repetir hasta dar la vuelta. De uno
  // en uno si da tiempo a leerlos (7 s cada uno); si no, de tres en tres (o de seis en seis), y tan deprisa como haga falta para que la primera vuelta entera quepa. Todo sale de la hora: si la página se
  // vuelve a abrir, sigue por donde iba. → null | { quienes: [los del cartel], desde (1 = el primero), n, por, dura, paso }
  const REVISTA_ANTES = 15 * 60, REVISTA_FIN = 22.2 * 60;
  const revistaEn = (estado, ahora = Date.now()) => {
    const L = ejercitosEn(estado), s = (ahora - Date.parse(estado && estado.invasion && estado.invasion.batalla)) / 1000 + REVISTA_ANTES, T = REVISTA_ANTES + REVISTA_FIN, n = L.length; if (!n || !(s >= 0 && s < T)) return null;
    const por = [1, 3, 6].find((q) => Math.ceil(n / q) * (q === 1 ? 7 : 3.4) <= T - 20) || 6, grupos = Math.ceil(n / por), dura = Math.min(por === 1 ? 7 : 8, (T - 20) / grupos), paso = Math.floor(s / dura), g = paso % grupos;
    return { quienes: L.slice(g * por, g * por + por), desde: g * por + 1, n, por, dura, paso };
  };
  const fuerzaInv = (estado, ahora = Date.now()) => {
    const I = (estado && estado.invasion) || {}, meta = Number(I.meta) || 1, n = I.vecinos ?? ((estado && estado.habitantes) || []).filter((h) => h && h.nombre).length, energia = I.energia ?? energiaDe(estado), torretas = torretasHechas(estado, ahora).length, apoyo = torretas * TORRETA_VALE, refuerzos = Math.max(0, Math.floor(Number(I.refuerzos ?? (estado && estado.refuerzos && estado.refuerzos.puntos)) || 0)), ejercitos = Math.max(0, Math.floor(Number(I.ejercitos ?? ejercitosEn(estado).length * EJERCITO_VALE) || 0)), total = n + energia + apoyo + refuerzos + ejercitos;
    return { n, energia, torretas, apoyo, refuerzos, ...(ejercitos ? { ejercitos, cuantosEjercitos: Math.round(ejercitos / EJERCITO_VALE) } : {}), total, meta: I.meta, fuerza: Math.min(1, total / meta), gana: total >= meta, escudo: Math.min(1, energia / (meta / 5)) };
  };

  raiz.PlanetaFamilias = { FAMILIAS, familiaDe, RAMAS_IMPERIO, ramaImperial, etiqueta, GRUPOS, grupoDe, etiquetaGrupo, trabajoVisible, claveBat, energiaDe, fuerzaInv, EJERCITO_VALE, ejercitosEn, revistaEn, TORRETA_VALE, torretasDe, torretasHechas };
})(typeof window !== "undefined" ? window : globalThis);
