import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

// =====================================================================================
// PROYECTOS
//   model:  .glb horneado con tools/blender/hornear_glb.py (sin model = libro de prueba)
//   fold:   true si el libro empieza plegado (primer clic «abrir»)
//   pages:  carpeta con 1.jpg … N.jpg (1 portada, 2 guarda, 3 primera página … N contratapa)
//   size:   medidas en metros { w ancho, h alto de tapa, inner alto de páginas interiores }
//   leftBase / firstLeaf: página fija a la izquierda del lector y primera hoja que gira
//            (por defecto 2 y 3; la fija de la derecha es siempre la penúltima, N-1)
//   frames: tramos de Blender si difieren de los de abajo
//   info:   contenido de las cápsulas (HTML permitido: texto, <img src="…">)
// =====================================================================================
const PROJECTS = [
  {
    name: "Rupta",
    model: "models/rupta.glb",
    // ficha técnica: aparece arriba del texto de la izquierda
    ficha: [["Año", "2025"], ["Pieza", "Revista desplegable"], ["Formato", "21 × 27,4 cm"], ["Páginas", "16"], ["Programas", "InDesign · Illustrator · Photoshop"]],
    fold: true,
    pages: "assets/rupta/web/",
    count: 16,
    size: { w: 0.21, h: 0.274, inner: 0.254 },
    // Solidify copia el UV de la cara superior a la inferior: esas caras se ven en espejo.
    // (Plano.004, portada duplicada, y Plano.001, bloque gris bajo la primera página, se quitaron
    //  del glb con tools/blender/quitar_nodos.mjs; si se exporta de nuevo, quitarlos otra vez o ponerlos en hide)
    flipMaps: ["Material.003", "Material.005"],
    // tapas (portada/guarda y contraportada): cada cara se ve solo desde su lado, para que
    // la guarda nunca se cuele a través de la portada al cerrar (y viceversa).
    frontOnly: ["Material.002", "Material.003", "Material.004", "Material.005"],
    // primera página: en el pliegue (fotogramas 19–32) atraviesa la portada; mientras el
    // libro está plegado queda tapada, así que se oculta hasta que está abierto.
    hideFolded: ["Material.006"],
    info: {
      FUNDAMENTO: `
        <p>Proyecto de un taller de la UDP dictado por Antonia Necochea, junto al tipógrafo Felipe Sanzana, que consistió en desarrollar un sistema gráfico para una publicación editorial, tomando como base teórica el libro <em>Autonomía y Diseño</em>, de Arturo Escobar.</p>
        <p>A partir de la lectura y reflexión del texto, se propuso crear una revista dedicada a un diseñador, utilizando las ideas interpretadas del libro como punto de partida para construir su propuesta gráfica y editorial. La base de todo el taller fue el trabajo de Eike König, diseñador alemán y fundador del estudio HORT, y de ahí nace la propuesta.</p>
        <p>El nombre une dos ideas. Rupta es una ruta de expansión y, a la vez, una ruptura. Más adelante, el nombre volvió a aparecer como la casa editorial ficticia de Revista Artista.</p>`,
      CONCEPTO: `
        <h3>Frase conceptual</h3>
        <p>Al romper las fronteras de la mente, expandimos el diseño como un idioma universal, donde experimentar y equivocarse se convierte en parte de su belleza.</p>
        <h3>Expansión</h3>
        <p>Ampliar los límites del diseño para descubrir nuevas formas de pensar, crear y comprender.</p>
        <h3>Ruptura</h3>
        <p>Cuestionar lo establecido y abrir caminos fuera de las estructuras convencionales.</p>
        <h3>Error</h3>
        <p>Experimentar sin temor a equivocarse, entendiendo cada desviación como una oportunidad de descubrimiento.</p>`,
      DESARROLLO: `
        <p>La propuesta gráfica se desarrolló mediante un sistema editorial que traduce los conceptos de expansión, ruptura y error en decisiones de diagramación, tipografía, formato y materialidad.</p>
        <p>Se utilizaron cajas de texto cuadradas y justificadas, cuyos límites son atravesados por otros textos, rompiendo los márgenes y generando nuevas formas de organización. Los elementos permanentes mantienen su presencia durante toda la publicación, mientras que su disposición junto a los márgenes de las páginas y las portadas construye un símbolo de flecha asociado a la expansión. Esta idea también se manifiesta en el formato de la publicación, cuyos pliegues se despliegan al abrirla.</p>
        <p>La selección tipográfica incorpora Roc Grotesk, que por su amplitud y presencia visual refuerza la idea de expansión, junto a Sidera de Resistenza, utilizada como contrapunto dentro del sistema tipográfico.</p>
        <p>El error se demuestra mediante las marcas y alteraciones que producen los pliegues sobre la portada, además de imágenes impresas en lugares inesperados. Finalmente, se estableció una paleta cromática vinculada a los conceptos. El verde representa la expansión, asociado a la fertilidad y el crecimiento; el morado representa la ruptura, relacionado con la rebeldía y la mezcla; y los tonos terrosos representan el error desde una dimensión humana, vinculada a la materialidad del papel y el cartón.</p>`,
    },
    // imágenes al final de DESARROLLO: se pasan cada 1,2 s en bucle y se detienen con el cursor encima
    gif: { capsule: "DESARROLLO", dir: "assets/rupta/gif/", count: 7 },
  },
  {
    name: "Exit Through the Gift Shop",
    model: "models/banksy.glb",
    // ficha técnica: aparece arriba del texto de la izquierda
    ficha: [["Pieza", "Libro de artista"], ["Formato", "17,8 × 21,6 cm"], ["Páginas", "48"], ["Papel", "Couché"], ["Rol", "Diseño y desarrollo, junto a Fernando Bazaes"], ["Programas", "InDesign · Illustrator · Photoshop"]],
    fold: true, // empieza dentro del contenedor
    firstLabel: "sacar",
    pages: "assets/banksy/couche/", // papel couché con sombra de lomo (originales planos en assets/banksy/web/)
    paper: "assets/banksy/couche/papel.jpg", // misma textura para la hoja calada del modelo
    count: 48,
    size: { w: 0.1778, h: 0.2159, inner: 0.2159 },
    // lector: 0 (calada, vista por detrás) | 1 · luego 2|3 … 46|47 · 48 contratapa fija
    leftBase: 0,
    leftBaseSrc: "assets/banksy/couche/0.png",
    leftBaseMirror: true, // en el lector la hoja calada se ve por detrás, como en el modelo
    firstLeaf: 1,
    frames: { closeFrom: 110, closeTo: 150 },
    info: {
      FUNDAMENTO: `
        <p>Proyecto del ramo del profesor Patricio Albornoz, que consistió en desarrollar un libro de artista a partir de la elección de un artista y su universo visual. El encargo establecía un mínimo de páginas y exigía definir cuidadosamente el formato de la publicación, considerando que sus dimensiones y características debían relacionarse con el artista seleccionado.</p>
        <p>Lo desarrollé junto a Fernando Bazaes, quien propuso <em>Exit Through the Gift Shop</em>, el documental sobre Thierry Guetta y su encuentro con Banksy. Me interesó la pregunta abierta que deja al final, ¿es real lo que vemos o todo es una obra más?</p>
        <p>El formato de 17,8 × 21,6 cm se eligió para aprovechar al máximo el muralismo de Banksy en la página.</p>`,
      CONCEPTO: `
        <p>La propuesta se construyó a partir de las sensaciones que transmite la evolución de Thierry Guetta. El libro comienza con una composición saturada, cargada de textos y elementos desordenados, buscando representar su obsesión inicial por registrar todo lo que lo rodea.</p>
        <p>A medida que avanza, la publicación pierde densidad y adquiere mayor espacio y libertad en su composición, reflejando un cambio en su forma de relacionarse con el arte. Así, la transformación del personaje se traduce en una experiencia de lectura que pasa de lo abrumador a lo liviano y desestructurado.</p>`,
      DESARROLLO: `
        <p>Una de las principales decisiones fue crear un contenedor inspirado en un marco fotográfico, pensado para guardar y presentar el libro. Este elemento hace referencia a la obra de Banksy que se autodestruyó durante una subasta, incorporando esa acción como parte de la experiencia de la publicación.</p>
        <p>En la portada, el título fue calado para generar una sensación de fragmentación y destrucción, dejando ver el interior del libro. Además, la publicación se extrae desde la parte inferior del contenedor, retomando el gesto de la obra de Banksy y convirtiendo el acto de sacar el libro en una parte del concepto.</p>`,
    },
    // video al final de DESARROLLO, en bucle; se detiene con el cursor encima (como el gif de Rupta)
    video: { capsule: "DESARROLLO", src: "assets/banksy/desarrollo.mp4", poster: "assets/banksy/desarrollo.jpg", ratio: "466 / 376" },
  },
  // Los tres siguientes no se pliegan: el fotograma 40 es el libro cerrado, 40-80 lo abre
  // (leer) y 100-140 lo cierra. Horneados con tramos "40-80,100-140".
  {
    name: "Veo Leo",
    model: "models/veoleo.glb",
    gif: { capsule: "DESARROLLO", dir: "assets/veoleo/gif/", count: 11, ratio: "3508 / 2480" },
    // ficha técnica: aparece arriba del texto de la izquierda
    ficha: [["Pieza", "Libro del plan lector, colección de 25"], ["Formato", "13 × 19 cm, de bolsillo"], ["Páginas", "432"], ["Papel", "Ahuesado"], ["Rol", "Elementos permanentes, márgenes y scripts para InDesign"], ["Programas", "InDesign · Illustrator · Photoshop"]],
    // 1 portada · 2 guarda · 3…429 las 427 páginas del PDF · 430 blanca · 431 guarda · 432 contraportada
    // (generadas con tools/papel_ahuesado.py; el papel ahuesado y la sombra del lomo se ponen en el lector)
    pages: "assets/veoleo/paginas/",
    ext: "webp",
    paperPages: "assets/veoleo/paginas/papel.jpg",
    count: 432,
    size: { w: 0.13, h: 0.19, inner: 0.19 },
    frames: { readFrom: 40, readTo: 80, closeFrom: 100, closeTo: 140 },
    // la guarda mira hacia el mismo lado que la tapa: lo que se ve al abrir es su cara trasera
    frontOnly: ["Material.001"],
    backOnly: ["Material.002"],
    // primera página (cara de arriba del bloque): coincide con la guarda cuando está cerrado
    hideClosed: ["Material.004"],
    flipMapsY: ["Material.004"], // venía de cabeza respecto a las páginas reales
    info: {
      FUNDAMENTO: `
        <p>Proyecto del Taller Editorial de la UDP, a cargo de Jenny King, que partió de una problemática concreta, la lectura en Chile. El 53% de los adultos del país no supera el nivel más básico de comprensión lectora, frente al 26% del promedio de la OCDE (PIAAC, 2023).</p>
        <p>Para revertirlo, el taller se enfocó en el momento en que un niño decide si será lector o no, que ocurre en 4° básico. Así nació una colección de 25 libros del plan lector de ese nivel, principalmente de autores latinoamericanos, rediseñados bajo Veo Leo, una herramienta que lleva más de diez años en desarrollo. Uno de ellos es el mío, <em>Quique Hache, Detective</em>, de Sergio Gómez.</p>`,
      CONCEPTO: `
        <p>Antes de las palabras está la línea. Es lo primero que un niño traza, lo que sigue con el dedo cuando aprende a leer y lo que separa un renglón del siguiente. De ahí nace «Entrelíneas», el concepto que propuse para todo el taller y que abordamos de manera científica, investigando cómo leen los niños de 4° básico y llevando cada decisión a testeos en colegios.</p>
        <p>Sin buscarlo, la línea terminó sosteniendo todo el sistema gráfico, porque es la unidad más simple del diseño, un punto en movimiento. Guía la vista para que el lector no se pierda, hace visible cuánto ha avanzado y une cada palabra difícil con su significado sin sacarlo del relato.</p>`,
      DESARROLLO: `
        <p>Diseñé los elementos permanentes que usó toda la colección. Los renglones traducen en gráfica el gesto de seguir la lectura con la punta del dedo. En la parte inferior de cada doble página, una línea de tiempo marca el avance, porque una investigación me mostró que los niños leen con más ganas y más rápido cuando tienen pequeñas metas. La acompaña una frase que resume lo que ocurre en esa doble, y refuerza la idea central del párrafo, contenido que se trabaja en 4° básico. Las palabras difíciles llevan su sinónimo justo debajo, unido por una línea sutil, para no cortar la lectura. También definí los márgenes de la colección.</p>
        <p>La tipografía es Multiple, en sus versiones sans y slab, cada una con cuatro alternativas, para dar una voz propia a cada personaje. Su forma humanista y sus contraformas abiertas evitan confundir letras como la «e» y la «o»; mientras más sencilla e invisible es la letra, mejor se lee. El texto se distribuye para favorecer la prosodia, es decir, la lectura con entonación y oralidad.</p>
        <p>El libro tiene formato de bolsillo y va impreso en papel ahuesado, que no cansa la vista, algo que comprobamos con niños. Su grosor es intencional. No tiene más texto, sino una distribución más amplia, y busca quitarles desde pequeños el miedo a los libros gruesos, para que puedan decir «yo leí eso». En los testeos en colegios, la comprensión lectora aumentó en un 74%.</p>
        <p>La portada se construye con una figura retórica. Muestra el lugar donde se resuelve la desaparición del personaje, donde la X es un molino y la O, un balón.</p>
        <p>Como director de arte del montaje, llevé el concepto al espacio con una tela blanca con líneas sueltas de colores que imitan los dibujos de los niños en los testeos, láminas de desarrollo en los muros y, al centro, un mesón con la colección completa y una explicación bajo cada libro.</p>
        <div class="capsule__gif capsule__video capsule__gif--tall" style="aspect-ratio:506 / 900"><video src="assets/veoleo/montaje.mp4" poster="assets/veoleo/montaje.jpg" muted loop playsinline autoplay preload="metadata" aria-label="Recorrido por el montaje de Veo Leo"></video></div>
        <p>Además, programé scripts para InDesign que agilizaron el trabajo del taller, como encadenar y desencadenar texto, crear cajas con un clic, mover la línea de tiempo página a página con precisión milimétrica y calcular el porcentaje de texto y de blanco de cada doble página, para ver el ritmo editorial de un vistazo.</p>`,
    },
  },
  {
    name: "Sensitiva",
    model: "models/sensitiva.glb",
    gif: { capsule: "DESARROLLO", dir: "assets/sensitiva/gif/", count: 3, ratio: "2456 / 3483", fit: "contain" }, // la 1.ª es horizontal
    // ficha técnica: aparece arriba del texto de la izquierda
    ficha: [["Pieza", "Revista, edición «Ecos»"], ["Formato", "17,7 × 25 cm"], ["Páginas", "16"], ["Rol", "Maquetación, entrevista, investigación y dirección del número"], ["Programas", "InDesign · Illustrator · Photoshop"]],
    pages: "assets/sensitiva/paginas/",
    count: 16,
    size: { w: 0.177, h: 0.25, inner: 0.25 },
    frames: { readFrom: 40, readTo: 80, closeFrom: 100, closeTo: 140 },
    frontOnly: ["Material.002"],
    backOnly: ["Material.003"], // guarda: igual que en Veo Leo
    hideClosed: ["Material.004"],
    info: {
      FUNDAMENTO: `
        <p>Sensitiva es una revista que reúne a distintos diseñadores a partir de una pregunta amplia, ¿qué es diseñar desde Chile? Cada número nace de una entrevista. Este, la edición «Ecos», está dedicado al muralista Patricio Albornoz, conocido como Ecos.</p>
        <p>Fue un proyecto de un taller de la UDP dictado por Antonia Necochea, en conjunto con el tipógrafo Felipe Sanzana. En esta edición estuve a cargo de la maquetación, la entrevista, la investigación, las ideas y la dirección del número.</p>`,
      CONCEPTO: `
        <p>Sensitiva parte de las sensaciones más que de las explicaciones, y busca que la pregunta por el diseño en Chile se sienta antes de entenderse. En la edición de Ecos, esa sensación está en la calle. Para él, el diseño es integrador y se construye con la gente, y sus murales ocupan los muros de los edificios junto a quienes viven y recorren la ciudad. La edición traslada esa experiencia a la página, donde el texto se vuelve arquitectura y la obra aparece en lo alto, con todo su color, como un mural que se descubre al levantar la vista.</p>`,
      DESARROLLO: `
        <p>La tipografía venía definida por el sistema de la revista, así que el trabajo se concentró en la composición, con una diagramación dinámica dentro de lo ya establecido. Maqueté el número completo y construí su ritmo de lectura.</p>
        <p>El color quedó reservado solo para las pinturas de Ecos. El resto de la revista se mantiene sobrio, para que su obra sea lo único que vibra en la página.</p>
        <p>Los bloques de texto simulan edificios, el principal lienzo de Albornoz, y se levantan en la página como los muros donde pinta.</p>
        <p>Las imágenes se ubican, idealmente, en lo alto y a gran tamaño, como se mira un mural, hacia arriba.</p>`,
    },
  },
  {
    name: "Revista Artista",
    model: "models/revista.glb",
    gif: { capsule: "DESARROLLO", dir: "assets/revista/gif/", count: 9, ratio: "2480 / 3508" },
    // ficha técnica: aparece arriba del texto de la izquierda
    ficha: [["Pieza", "Revista"], ["Formato", "30 × 45 cm"], ["Páginas", "14"], ["Papel", "Couché"], ["Rol", "Maquetación completa y dirección general"], ["Programas", "InDesign · Illustrator · Photoshop"]],
    // 1 portada · 2 guarda · 3…11 páginas · 12 blanca · 13 guarda · 14 contraportada
    pages: "assets/revista/couche/", // papel couché como Banksy (originales en assets/revista/paginas/)
    // la guarda (Material.002) quedó volteada en el .blend: en el modelo se lee en espejo
    flipMaps: ["Material.002"],
    count: 14,
    size: { w: 0.3, h: 0.45, inner: 0.45 },
    frames: { readFrom: 40, readTo: 80, closeFrom: 100, closeTo: 140 },
    frontOnly: ["Material.001", "Material.002"],
    hideClosed: ["Material.004"],
    info: {
      FUNDAMENTO: `
        <p>Proyecto del ramo de diseño editorial de la profesora Yvonne Trigueros. El encargo, con motivo de los 30 años de la UDP, era dedicar una publicación a alguien de la comunidad universitaria, desde el personal de aseo hasta alumnos y profesores, con total libertad de formato y temática.</p>
        <p>Elegí a Camila Ramírez, artista y profesora de artes, por una obra con una posición muy marcada. Para darle más realismo, la revista se publica bajo Rupta, una casa editorial ficticia. Estuve a cargo de la maquetación completa, la distribución de los espacios y la dirección general, desde la elección de fuentes hasta las imágenes.</p>`,
      CONCEPTO: `
        <p>La obra de Camila Ramírez pone en duda las reglas, las del juego, las del trabajo y las de la utopía, y pregunta quién las decidió. La revista toma esa pregunta y la lleva a la retícula, la regla básica del diseño editorial. Se construye con ella, pero la desplaza y la rompe cuando la obra lo pide, para mirar a la artista con una retícula crítica y sensible.</p>`,
      DESARROLLO: `
        <p>El color sale de la propia obra. El rojo de sus estructuras, sus inflables y sus afiches es el único color de la revista, junto al blanco y el negro.</p>
        <p>Las guardas son un tablero de cuadrados blancos y negros que se salen de su lugar, una retícula en juego que anticipa los temas de su obra. En la portada, un cuadrado rojo enmarca su mirada sobre un retrato en trama de semitono, y su nombre aparece en un bloque rojo de tipografía pesada, como una consigna.</p>
        <p>En el interior, cada obra tiene su propio análisis. El texto se ordena en escalón, con columnas que comienzan a distintas alturas, y algunas dobles dejan el mayor blanco posible para que la obra y las citas respiren. Las citas destacadas van en rojo, con la voz de la artista.</p>`,
    },
  },
];
// FUNDAMENTO va como texto introductorio a la izquierda; las cápsulas de la derecha son estas dos
const INTRO = "FUNDAMENTO";
const CAPSULES = ["CONCEPTO", "DESARROLLO"];
const GIF_MS = 1200;
const EMPTY_INFO = "Contenido próximamente.";

// Velocidad de las animaciones de Blender en la web (1 = 24 fps, 2 = el doble de rápido…)
const ANIM_SPEED = 1.4;
const FPS = 24;
// Tramos de la línea de tiempo de Blender
const F = { folded: 1, open: 40, readFrom: 60, readTo: 100, closeFrom: 120, closeTo: 160 };

// Medidas reales (metros, igual que en Blender)
const SIZE = { w: 0.21, h: 0.274, inner: 0.254 };

const VIEW_H = 10; // alto visible de la escena
const FOV = 30;
const BOOK_SCREEN_H = 0.56; // alto del libro respecto de la pantalla
const READ_SCREEN_H = 0.8; // alto del libro abierto en el lector

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

const $ = (id) => document.getElementById(id);
const section = $("projects-section");
const canvas = $("books");
const intro = $("projects-intro");
const capsulesEl = $("capsules");
const introText = $("intro-text");
const timeline = $("timeline");
const track = $("timeline-track");
const readerUi = $("reader-ui");
const readerCount = $("reader-count");
const readerNext = $("reader-next");
const readerPrev = $("reader-prev");
const hint = intro.querySelector(".projects-hint");
const readerClose = $("reader-close");
const label = $("cursor-label");
const scrollSpace = document.querySelector(".scroll-space");
const colofon = $("colofon");
const burst = $("end-burst");
let burstOn = false;
// nace del punto del último proyecto en la línea de tiempo, como la negra nació del círculo de la flecha
function setBurst(on) {
  burstOn = on;
  const dot = document.querySelector(".timeline__item:last-child .timeline__dot") || timeline;
  const r = dot.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = Math.min(r.top + r.height / 2, innerHeight - 20);
  const d = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) * 2.08;
  Object.assign(burst.style, { left: `${cx}px`, top: `${cy}px`, width: `${d}px`, height: `${d}px` });
  burst.classList.toggle("end-burst--on", on);
  document.body.classList.toggle("is-dark", !on); // el cursor vuelve a su versión para fondo claro
}

const N = PROJECTS.length;
// una parada más al final (pos = N + 1) para el colofón
scrollSpace.style.height = `${600 + 100 * (N + 1)}vh`;
const introEnd = () => innerHeight * 5.0; // largo de la intro: INTRO_VH en script.js
const scrollPos = () => (scrollY - introEnd()) / innerHeight; // 0 = PROYECTOS, i+1 = libro i

// =====================================================================================
// escena
// =====================================================================================
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); // en retina 2× cuesta casi el doble y no se nota
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 8, 40); // near/far ajustados: más precisión de profundidad entre hojas
camera.position.z = VIEW_H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
scene.add(new THREE.AmbientLight(0xffffff, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(-3, 4, 8);
scene.add(key);
const view = { w: VIEW_H };
const _c = new THREE.Vector3();

// Las imágenes se decodifican fuera del hilo principal (ImageBitmap): pasar páginas no se traba.
const bmpLoader = new THREE.ImageBitmapLoader();
bmpLoader.setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" });
const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const loadTex = (src) => {
  const t = new THREE.Texture();
  t.flipY = false; // ya viene volteada
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISO;
  t.addEventListener("dispose", () => (t.gone = true));
  t.ready = new Promise((res) =>
    bmpLoader.load(src, (bmp) => {
      if (t.gone) return bmp.close?.(); // se liberó antes de llegar
      t.image = bmp;
      t.needsUpdate = true;
      renderer.initTexture(t); // se sube a la GPU apenas llega, no en medio de una animación
      res(t);
    })
  );
  return t;
};

// Hojas del lector, en el shader (sin duplicar texturas en la GPU):
//   flip  → dorso de la hoja: la misma imagen leída en espejo
//   paper → la página se multiplica por la textura del papel y se oscurece junto al lomo
//           (u = 0 en la geometría de la hoja es siempre el lomo, por delante y por detrás)
const leafShader = (m, { flip = false, paper = null } = {}) => {
  if (!flip && !paper) return m;
  if (paper) m.userData.paper = { value: paper };
  m.onBeforeCompile = (sh) => {
    let chunk = THREE.ShaderChunk.map_fragment;
    if (flip) chunk = chunk.replace("texture2D( map, vMapUv )", "texture2D( map, vec2( 1.0 - vMapUv.x, vMapUv.y ) )");
    if (paper) {
      sh.uniforms.paperMap = m.userData.paper;
      chunk += `
        #ifdef USE_MAP
        diffuseColor.rgb *= texture2D( paperMap, vMapUv ).rgb
          * ( 1.0 - 0.16 * exp( -vMapUv.x / 0.018 ) - 0.06 * exp( -vMapUv.x / 0.09 ) );
        #endif`;
      sh.fragmentShader = "uniform sampler2D paperMap;\n" + sh.fragmentShader;
    }
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", chunk);
  };
  m.customProgramCacheKey = () => `leaf${+flip}${+!!paper}`;
  return m;
};
const flipU = (m) => leafShader(m, { flip: true });

const mirrorX = (t) => {
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = -1;
  t.offset.x = 1;
  if (t.image) t.needsUpdate = true;
  return t;
};

const mirrorY = (t) => {
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.y = -1;
  t.offset.y = 1;
  if (t.image) t.needsUpdate = true;
  return t;
};

const placeholderPage = (n, color, h) => {
  const c = document.createElement("canvas");
  c.width = 420;
  c.height = Math.round((420 * h) / SIZE.w);
  const g = c.getContext("2d");
  g.fillStyle = n === 1 || n === 2 ? color : "#f2efe8";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#c9c3b6";
  g.font = '600 120px "Work Sans", Arial, sans-serif';
  g.textAlign = "center";
  g.fillText(String(n), c.width / 2, c.height / 2 + 40);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const pageTex = (cfg, n) => {
  cfg._tex ||= {};
  if (!cfg._tex[n]) {
    const big = n <= 2 || n >= cfg.count - 1;
    const src = n === cfg.leftBase && cfg.leftBaseSrc ? cfg.leftBaseSrc : `${cfg.pages}${n}.${cfg.ext || "jpg"}`;
    const t = (cfg._tex[n] = cfg.pages ? loadTex(src) : placeholderPage(n, cfg.color, big ? SIZE.h : SIZE.inner));
    if (n === cfg.leftBase && cfg.leftBaseMirror) mirrorX(t);
  }
  return cfg._tex[n];
};
const dropTex = (cfg, n) => {
  cfg._tex?.[n]?.dispose();
  if (cfg._tex) delete cfg._tex[n];
};

// =====================================================================================
// libros
//   outer  → posición en pantalla, giro y escala
//   holder → centra el libro según su estado (plegado, cerrado, abierto)
//   model  → glb o libro de prueba, en coordenadas de Blender (x derecha, y arriba, z hacia la cámara)
// =====================================================================================
const books = PROJECTS.map((cfg, i) => {
  const outer = new THREE.Group();
  const holder = new THREE.Group();
  outer.add(holder);
  outer.visible = false;
  scene.add(outer);
  const b = {
    cfg,
    i,
    outer,
    holder,
    model: null,
    mixer: null,
    hinge: null,
    reader: null,
    F: { ...F, ...(cfg.frames || {}) },
    S: { ...SIZE, ...(cfg.size || {}) },
    fitH: 0,
    frame: cfg.fold ? F.folded : F.open,
    centers: null,
    busy: false,
    reading: false,
    mix: 0, // 0 flotando … 1 en el lector
    rx: 0,
    ry: 0,
    phase: i * 1.7,
  };
  outer.userData.book = b;
  if (!cfg.model) makePlaceholder(b);
  return b;
});

// Los modelos se cargan de a uno y después de la entrada del logo (~2 s): cargarlos todos juntos
// trababa esa animación. Cada uno se deja listo en la GPU (texturas subidas y shaders compilados)
// antes de pasar al siguiente, para que al aparecer PROYECTOS no haya un tirón de golpe.
const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 400 }) : setTimeout(r, 60)));
let warmRT = null;
const warm = async (model) => {
  model.traverse((o) => {
    if (!o.isMesh) return;
    for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap"]) {
      const t = o.material[k];
      if (t?.image) renderer.initTexture(t);
    }
  });
  await renderer.compileAsync(model, camera, scene);
  // un dibujo fuera de pantalla sube también la geometría (si no, se sube en el primer cuadro visible)
  warmRT ||= new THREE.WebGLRenderTarget(4, 4);
  renderer.setRenderTarget(warmRT);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
};
setTimeout(async () => {
  for (const b of books) {
    if (!b.cfg.model) continue;
    await new Promise((res) => {
      b.onLoaded = res;
      loadModel(b);
    });
    await warm(b.model).catch(() => {});
    await idle();
  }
}, 2100);

function loadModel(b) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.load(b.cfg.model, (gltf) => {
    const model = gltf.scene;
    model.rotation.x = Math.PI / 2; // Y-up de glTF → Z-up de Blender
    b.holder.add(model);
    b.model = model;
    b.mixer = new THREE.AnimationMixer(model);
    // cada objeto trae su propio clip; sin bucle: pasado su último fotograma se queda quieto
    // (antes la salida de la caja, de 40 fotogramas, se repetía durante el cierre y el libro saltaba)
    b.actions = gltf.animations.map((clip) => b.mixer.clipAction(clip).play());
    const hide = [];
    const hideNames = (b.cfg.hide || []).map(THREE.PropertyBinding.sanitizeNodeName); // three quita los puntos
    model.traverse((o) => hideNames.includes(o.name) && hide.push(o));
    hide.forEach((o) => o.removeFromParent());
    model.traverse((o) => {
      if (o.isMesh) {
        if (b.cfg.paper && o.material.name === "Papel blanco") {
          o.material.map = loadTex(b.cfg.paper);
          o.material.color.set("#ffffff");
          o.material.needsUpdate = true;
        }
        if (b.cfg.flipMaps?.includes(o.material.name) && o.material.map && !o.material.userData.flipped) {
          o.material.map = mirrorX(o.material.map.clone());
          o.material.userData.flipped = true;
        }
        if (b.cfg.flipMapsY?.includes(o.material.name) && o.material.map && !o.material.userData.flippedY) {
          o.material.map = mirrorY(o.material.map.clone());
          o.material.userData.flippedY = true;
        }
        if (b.cfg.frontOnly?.includes(o.material.name)) o.material.side = THREE.FrontSide;
        if (b.cfg.backOnly?.includes(o.material.name)) o.material.side = THREE.BackSide;
        if (b.cfg.hideFolded?.includes(o.material.name)) (b.hideFolded ||= []).push(o);
        if (b.cfg.hideClosed?.includes(o.material.name)) (b.hideClosed ||= []).push(o);
        o.frustumCulled = false;
        if (o.material.map) o.material.map.anisotropy = ANISO;
      }
    });
    // centro del libro en cada estado, para mantenerlo centrado mientras se pliega y abre
    const centerAt = (f, onlyBook) => {
      seek(b, f);
      b.holder.updateMatrixWorld(true);
      const box = new THREE.Box3();
      const inv = b.holder.matrixWorld.clone().invert();
      model.traverse((o) => {
        if (!o.isMesh || (onlyBook && /^Contenedor/.test(o.name))) return;
        const bb = new THREE.Box3().expandByObject(o, true);
        box.union(bb.applyMatrix4(inv));
      });
      return { c: box.getCenter(new THREE.Vector3()), h: box.max.y - box.min.y };
    };
    b.centers = { folded: centerAt(b.F.folded), open: centerAt(b.F.open), read: centerAt(b.F.readTo, true) };
    model.traverse((o) => o.isMesh && /^Contenedor/.test(o.name) && (b.box = o));
    setFrame(b, b.frame);
    b.onLoaded?.();
  }, undefined, (err) => {
    // si un libro no carga, los siguientes siguen cargando (queda su caja provisoria)
    console.warn("No se pudo cargar", b.cfg.model, err);
    b.onLoaded?.();
  });
}

function makePlaceholder(b) {
  const { cfg } = b;
  const d = 0.008;
  const paint = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.7 });
  const cream = new THREE.MeshStandardMaterial({ color: "#efe9dc", roughness: 0.9 });
  const model = new THREE.Group();
  const { w: PAGE_W, h: COVER_H } = b.S;
  const block = new THREE.Mesh(new THREE.BoxGeometry(PAGE_W, COVER_H, d), [cream, paint, cream, cream, cream, paint]);
  block.position.set(PAGE_W / 2, 0, d / 2);
  const hinge = new THREE.Group();
  hinge.position.z = d + 0.0006;
  const cover = new THREE.Mesh(
    new THREE.PlaneGeometry(PAGE_W, COVER_H),
    new THREE.MeshStandardMaterial({ map: pageTex(cfg, 1), roughness: 0.7 })
  );
  cover.position.x = PAGE_W / 2;
  const inside = new THREE.Mesh(
    new THREE.PlaneGeometry(PAGE_W, COVER_H),
    new THREE.MeshStandardMaterial({ map: pageTex(cfg, 2), roughness: 0.7, side: THREE.BackSide })
  );
  inside.position.x = PAGE_W / 2;
  hinge.add(cover, inside);
  model.add(block, hinge);
  b.holder.add(model);
  b.model = model;
  b.hinge = hinge;
  b.centers = {
    folded: { c: new THREE.Vector3(PAGE_W / 2, 0, 0), h: COVER_H },
    open: { c: new THREE.Vector3(PAGE_W / 2, 0, 0), h: COVER_H },
    read: { c: new THREE.Vector3(0, 0, 0), h: COVER_H },
  };
  setFrame(b, b.frame);
}

function seek(b, f) {
  const t = f / FPS;
  for (const a of b.actions) a.time = clamp(t, 0, a.getClip().duration);
  b.mixer.update(0);
}

function setFrame(b, f) {
  const F = b.F;
  b.frame = f;
  if (b.mixer) seek(b, f);
  if (b.hideFolded) for (const o of b.hideFolded) o.visible = f >= F.open;
  if (b.hideClosed) for (const o of b.hideClosed) o.visible = f > F.open + 0.5 && f < F.closeTo - 0.5;
  if (b.hinge) {
    const p = f <= F.readFrom ? 0 : f <= F.readTo ? (f - F.readFrom) / (F.readTo - F.readFrom) : f <= F.closeFrom ? 1 : 1 - (f - F.closeFrom) / (F.closeTo - F.closeFrom);
    b.hinge.rotation.y = -Math.PI * clamp(p, 0, 1);
  }
  if (!b.centers) return;
  const { folded, open, read } = b.centers;
  let A = open, B = open, k = 0;
  if (f <= F.open) [A, B, k] = [folded, open, (f - F.folded) / (F.open - F.folded)];
  else if (f <= F.readFrom) [A, B] = [open, open];
  else if (f <= F.readTo) [A, B, k] = [open, read, (f - F.readFrom) / (F.readTo - F.readFrom)];
  else if (f <= F.closeFrom) [A, B] = [read, read];
  else [A, B, k] = [read, open, (f - F.closeFrom) / (F.closeTo - F.closeFrom)];
  _c.lerpVectors(A.c, B.c, k);
  b.fitH = lerp(A.h, B.h, k);
  b.holder.position.set(-_c.x, -_c.y, 0);
}

// =====================================================================================
// animación por tiempo
// =====================================================================================
const tweens = [];
const tween = (ms, fn) =>
  new Promise((res) => {
    if (calm) ms = Math.min(ms, 1);
    tweens.push({ t0: performance.now(), ms, fn, res });
  });
const play = (b, from, to) =>
  tween((Math.abs(to - from) / FPS / ANIM_SPEED) * 1000, (k) => setFrame(b, lerp(from, to, k)));

// =====================================================================================
// lector a doble página (geometría propia con los JPG de cada página)
//   izquierda fija: guarda (2) · derecha fija: guarda final (N-1)
//   hojas interiores (2 cm más bajas): 3/4, 5/6 … (N-3)/(N-2), giran sobre el lomo
// =====================================================================================
const SEG = 28;

function buildReader(b) {
  const { cfg } = b;
  const { w: PAGE_W, h: COVER_H, inner: INNER_H } = b.S;
  const leftBase = cfg.leftBase ?? 2;
  const first = cfg.firstLeaf ?? 3;
  const rightBase = cfg.count - 1;
  const g = new THREE.Group();
  const mat = (n, side = THREE.FrontSide) =>
    new THREE.MeshStandardMaterial({ map: pageTex(cfg, n), roughness: 0.85, side, alphaTest: 0.5 });

  const board = (n, x, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_W, COVER_H), mat(n));
    m.position.set(x, 0, z);
    g.add(m);
  };
  const leaves = [];
  const L = (rightBase - first) / 2;
  const Z0 = 0.0012;
  const DZ = L > 12 ? 0.00012 : 0.00035;
  // libros largos (Veo Leo: 214 hojas): solo se dibujan las hojas cercanas a la página abierta y
  // el alto de cada pila se calcula desde ahí (ver restack); las texturas lejanas se liberan.
  const windowed = L > WIN * 3;
  const paper = cfg.paperPages ? loadTex(cfg.paperPages) : null;
  board(leftBase, -PAGE_W / 2, Z0 - DZ);
  board(rightBase, PAGE_W / 2, Z0 - DZ);

  for (let i = 0; i < L; i++) {
    const geo = new THREE.PlaneGeometry(PAGE_W, INNER_H, SEG, 1);
    geo.translate(PAGE_W / 2, 0, 0);
    const frontMat = leafShader(new THREE.MeshStandardMaterial({ color: "#e9e6df", roughness: 0.85 }), { paper });
    const backMat = leafShader(new THREE.MeshStandardMaterial({ color: "#e9e6df", roughness: 0.85, side: THREE.BackSide }), { flip: true, paper });
    const meshes = [new THREE.Mesh(geo, frontMat), new THREE.Mesh(geo, backMat)];
    g.add(...meshes);
    const leaf = { geo, meshes, lift: windowed ? DZ * 1.5 : 0, w: PAGE_W, p: 0, zR: Z0 + (L - 1 - i) * DZ, zL: Z0 + i * DZ, frontMat, backMat, pages: [first + 2 * i, first + 2 * i + 1], loaded: false };
    leaves.push(leaf);
    bendLeaf(leaf);
  }
  g.visible = false;
  b.holder.add(g);
  const r = { group: g, leaves, k: 0, busy: false, leftBase, first, rightBase, windowed, Z0, DZ };
  restack(r);
  loadLeaves(b, r);
  return r;
}

// Libros largos: cada pila muestra sus WIN hojas de arriba, apiladas desde la base
const WIN = 6;
function restack(r) {
  if (!r.windowed) return;
  r.leaves.forEach((leaf, i) => {
    const d = i >= r.k ? i - r.k : r.k - 1 - i; // 0 = hoja de arriba de su pila
    const z = r.Z0 + Math.max(0, WIN - d) * r.DZ;
    if (i >= r.k) leaf.zR = z;
    else leaf.zL = z;
    const show = d <= WIN || !!leaf.tok?.live;
    leaf.meshes[0].visible = leaf.meshes[1].visible = show;
    if (show && !leaf.tok?.live) bendLeaf(leaf);
  });
}

// Carga las imágenes solo de las hojas cercanas a la página abierta
function loadLeaves(b, r) {
  if (r.windowed)
    r.leaves.forEach((leaf, i) => {
      if (!leaf.loaded || Math.abs(i - r.k) <= WIN + 2 || leaf.tok?.live) return;
      leaf.loaded = false;
      for (const n of leaf.pages) dropTex(b.cfg, n);
      for (const m of [leaf.frontMat, leaf.backMat]) {
        m.map = null;
        m.color.set("#e9e6df");
        m.needsUpdate = true;
      }
    });
  // en los libros largos se adelantan más hojas, hacia los dos lados (clics rápidos, y el abanico al cerrar)
  const back = r.windowed ? WIN : 2, ahead = r.windowed ? WIN : 3;
  for (let i = Math.max(0, r.k - back); i < Math.min(r.leaves.length, r.k + ahead); i++) {
    const leaf = r.leaves[i];
    if (leaf.loaded) continue;
    leaf.loaded = true;
    [leaf.frontMat, leaf.backMat].forEach((m, side) => {
      const t = pageTex(b.cfg, leaf.pages[side]);
      // la imagen se pone recién cuando llegó: nunca se dibuja una textura vacía
      const put = () => {
        if (!leaf.loaded || t.gone) return;
        m.map = t;
        m.color.set("#ffffff");
        m.needsUpdate = true;
      };
      t.ready ? t.ready.then(put) : put();
    });
  }
}

// Curva de la hoja: el borde exterior se adelanta, como cuando se toma la página por la esquina
function bendLeaf(leaf) {
  const { geo, p } = leaf;
  const pos = geo.attributes.position;
  const curl = 1.15 * Math.sin(Math.PI * p);
  const xs = new Float32Array(SEG + 1);
  const zs = new Float32Array(SEG + 1);
  const ds = leaf.w / SEG;
  let x = 0;
  let z = 0;
  for (let s = 0; s <= SEG; s++) {
    xs[s] = x;
    zs[s] = z;
    const phi = clamp(Math.PI * p + curl * (s / SEG - 0.5), 0, Math.PI);
    x += Math.cos(phi) * ds;
    z += Math.sin(phi) * ds;
  }
  // la hoja que gira parte un poco más arriba que la que queda a la vista debajo de ella
  // (en los libros largos las dos quedarían en el mismo plano un instante y se alternarían)
  const prog = leaf.lift && leaf.tok?.live && leaf.to !== leaf.from ? clamp((p - leaf.from) / (leaf.to - leaf.from), 0, 1) : 1;
  const zBase = lerp(leaf.zR, leaf.zL, p) + (leaf.lift || 0) * (1 - prog);
  for (let v = 0; v < pos.count; v++) {
    const s = v % (SEG + 1);
    pos.setXYZ(v, xs[s], pos.getY(v), zBase + zs[s]);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

// Cada hoja se anima por su cuenta; una orden nueva sobre la misma hoja reemplaza la anterior
function animLeaf(leaf, to, ms) {
  const tok = (leaf.tok = { live: true });
  const from = leaf.p;
  leaf.from = from;
  leaf.to = to;
  return tween(ms, (t) => {
    if (leaf.tok !== tok) return;
    leaf.p = lerp(from, to, ease(t));
    bendLeaf(leaf);
    if (t >= 1) tok.live = false;
  });
}

function flipTo(r, k, ms) {
  const jobs = [];
  const total = r.leaves.length;
  k = clamp(k, 0, total);
  if (k > r.k) {
    for (let i = r.k; i < k; i++) jobs.push([r.leaves[i], 1, (i - r.k) * ms * 0.35]);
  } else {
    for (let i = r.k - 1; i >= k; i--) jobs.push([r.leaves[i], 0, (r.k - 1 - i) * ms * 0.35]);
  }
  r.k = k;
  // salto largo (cerrar desde la página 300): las hojas lejanas se colocan sin animar y solo
  // las últimas WIN pasan, como un abanico corto
  if (r.windowed && jobs.length > WIN) {
    for (const [leaf, to] of jobs.splice(0, jobs.length - WIN)) {
      leaf.tok = null;
      leaf.p = to;
    }
    jobs.forEach((j, n) => (j[2] = n * ms * 0.35));
    jobs.forEach(([leaf]) => (leaf.tok = { live: true }));
  }
  restack(r);
  return Promise.all(
    jobs.map(
      ([leaf, to, delay]) =>
        new Promise((res) =>
          setTimeout(() => animLeaf(leaf, to, ms).then(res), delay)
        )
    )
  );
}

function updateReaderUi(b) {
  const r = b.reader;
  const n = b.cfg.count;
  const left = r.k === 0 ? r.leftBase : r.first + 2 * r.k - 1;
  const right = r.k === r.leaves.length ? r.rightBase : r.first + 2 * r.k;
  readerCount.textContent = `${left} – ${right}  /  ${n}`;
  readerNext.disabled = r.k >= r.leaves.length;
  readerPrev.disabled = r.k <= 0;
}

// =====================================================================================
// acciones: abrir (desplegar), leer (transición continua al lector), cerrar
// =====================================================================================
let reading = null;

async function unfold(b) {
  b.busy = true;
  await play(b, b.F.folded, b.F.open);
  b.busy = false;
}

async function refold(b) {
  b.busy = true;
  await play(b, b.frame, b.F.folded);
  b.busy = false;
}

const wrapAngle = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

async function read(b) {
  b.ry = wrapAngle(b.ry);
  b.busy = true;
  reading = b;
  document.documentElement.style.overflow = "hidden";
  b.reader ||= buildReader(b);
  setFrame(b, b.F.readFrom);
  await Promise.all([play(b, b.F.readFrom, b.F.readTo), tween(1500, (k) => (b.mix = ease(k)))]);
  b.model.visible = false;
  b.reader.group.visible = true;
  updateReaderUi(b);
  readerUi.hidden = false;
  b.busy = false;
}

async function closeReader() {
  const b = reading;
  if (!b || b.busy) return;
  b.busy = true;
  readerUi.hidden = true;
  const flipping = flipTo(b.reader, 0, 160);
  loadLeaves(b, b.reader);
  await flipping;
  b.reader.group.visible = false;
  b.model.visible = true;
  setFrame(b, b.F.readTo);
  await tween(1100, (k) => (b.mix = 1 - ease(k)));
  setFrame(b, b.F.closeFrom);
  await play(b, b.F.closeFrom, b.F.closeTo);
  setFrame(b, b.F.open);
  if (b.cfg.fold) await play(b, b.F.open, b.F.folded);
  document.documentElement.style.overflow = "";
  reading = null;
  b.busy = false;
}

// Sin esperas: cada clic pasa una hoja; si se hace clic rápido, las hojas giran más rápido
function pageStep(step) {
  const b = reading;
  if (!b || b.busy) return;
  const r = b.reader;
  const k = r.k + step;
  if (k < 0 || k > r.leaves.length) return;
  const now = performance.now();
  const gap = now - (r.last || 0);
  r.last = now;
  const ms = clamp(gap * 1.1, 320, 750);
  animLeaf(r.leaves[step > 0 ? r.k : k], step > 0 ? 1 : 0, ms);
  r.k = k;
  restack(r);
  loadLeaves(b, r);
  updateReaderUi(b);
}

readerNext.addEventListener("click", (e) => {
  e.stopPropagation();
  pageStep(1);
});
readerPrev.addEventListener("click", (e) => {
  e.stopPropagation();
  pageStep(-1);
});
readerClose.addEventListener("click", (e) => {
  e.stopPropagation();
  closeReader();
});
addEventListener("keydown", (e) => {
  if (!reading) return;
  if (e.key === "ArrowRight") pageStep(1);
  else if (e.key === "ArrowLeft") pageStep(-1);
  else if (e.key === "Escape") closeReader();
});

// =====================================================================================
// cursor: cercanía, arrastre para girar, clic
// =====================================================================================
const ndc = new THREE.Vector2();
const ray = new THREE.Raycaster();
let held = null;
let grab = null;
let hovered = null;
let mouse = null;

const toNdc = (e) => {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
};

// Detección del cursor contra una caja ajustada al libro en su estado actual (en el espacio del
// libro, así sigue su giro). Un raycast sobre las mallas deformadas recorría ~30 mil caras por cuadro.
const _inv = new THREE.Matrix4();
const _m4 = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _lray = new THREE.Ray();
function hitBox(b) {
  const key = `${b.frame}|${b.mix}|${b.reader?.group.visible}`;
  if (b._boxKey === key) return b._box;
  b._boxKey = key;
  b.outer.updateMatrixWorld(true);
  _inv.copy(b.outer.matrixWorld).invert();
  const box = (b._box ||= new THREE.Box3()).makeEmpty();
  b.outer.traverseVisible((o) => {
    if (!o.isMesh) return;
    _m4.multiplyMatrices(_inv, o.matrixWorld);
    const n = o.geometry.attributes.position.count;
    const step = Math.max(1, Math.floor(n / 600));
    for (let i = 0; i < n; i += step) box.expandByPoint(o.getVertexPosition(i, _v).applyMatrix4(_m4));
  });
  return box;
}
function pick() {
  const b = activeBook();
  if (!b || !b.model || !b.outer.visible) return null;
  ray.setFromCamera(ndc, camera);
  const box = hitBox(b);
  _inv.copy(b.outer.matrixWorld).invert();
  return _lray.copy(ray.ray).applyMatrix4(_inv).intersectsBox(box) ? b : null;
}

const actionFor = (b) => {
  if (!b || b.busy || reading) return "";
  if (b.cfg.fold && b.frame <= b.F.folded + 0.01) return b.cfg.firstLabel || "abrir";
  if (Math.abs(b.frame - b.F.open) < 0.01) return "leer";
  return "";
};

let overCanvas = false;
addEventListener("pointermove", (e) => {
  mouse = { x: e.clientX, y: e.clientY };
  overCanvas = e.target === canvas;
  label.style.transform = `translate3d(${e.clientX + 18}px, ${e.clientY - 30}px, 0)`;
});

canvas.addEventListener("pointermove", (e) => {
  toNdc(e);
  hovered = pick();
  if (!held) return;
  held.ry += (e.clientX - grab.lx) * 0.012;
  held.rx = clamp(held.rx + (e.clientY - grab.ly) * 0.012, -1.3, 1.3);
  grab.lx = e.clientX;
  grab.ly = e.clientY;
  if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 6) grab.moved = true;
});

canvas.addEventListener("pointerdown", (e) => {
  toNdc(e);
  if (reading) return;
  const b = pick();
  if (!b) return;
  held = b;
  hint?.classList.add("projects-hint--used");
  grab = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false };
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener("pointerup", (e) => {
  if (reading) {
    if (!reading.busy && readerUi.hidden === false) pageStep(e.clientX > innerWidth / 2 ? 1 : -1);
    return;
  }
  const b = held;
  held = null;
  if (!b || grab.moved || performance.now() - grab.t > 450) return;
  const act = actionFor(b);
  if (act === "leer") read(b);
  else if (act) unfold(b);
});
canvas.addEventListener("pointercancel", () => (held = null));
canvas.addEventListener("pointerleave", () => ((hovered = null), (overCanvas = false)));
document.documentElement.addEventListener("pointerleave", () => (overCanvas = false));

// =====================================================================================
// cápsulas y línea de tiempo
// =====================================================================================
let shownProject = -1;

let gifTimer = null;

// Evita viudas: una palabra corta (a, al, y, el, de, con…) nunca queda sola al final de la línea;
// se pega con un espacio irrompible a la palabra que sigue.
const noWidows = (html) =>
  html.replace(/(?<=^|[\s>(«"])([\p{L}\p{N}]{1,3}[.,;:]?) +(?=[^\s<])/gu, "$1\u00a0");

// Texto que reacciona al cursor, como la bio del inicio: cada palabra es un span; las cercanas
// al cursor se engrosan (trazo, sin mover el resto del texto) y se apartan un poco.
const wordField = (() => {
  const R = 130;
  let roots = [];
  let words = [];
  let px = null;
  let py = null;
  let raf = null;
  let dirty = true;
  let measuredAt = 0;
  const stale = () => {
    dirty = true;
  };
  addEventListener("scroll", stale, { capture: true, passive: true });
  addEventListener("resize", stale);
  const wrap = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement.closest("button, .capsule__gif") || !n.textContent.trim() ? 2 : 1),
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const frag = document.createDocumentFragment();
      // solo espacios normales: los no separables de noWidows dejan pegadas las palabras cortas
      for (const part of n.textContent.split(/([ \t\n\r]+)/)) {
        if (!part) continue;
        if (/^[ \t\n\r]+$/.test(part)) {
          frag.append(" ");
          continue;
        }
        const w = document.createElement("span");
        w.className = "word";
        w.textContent = part;
        frag.append(w);
        words.push({ el: w, root, k: 0, dx: 0, dy: 0, ux: 0, uy: 0 });
      }
      n.replaceWith(frag);
    }
  };
  const tick = () => {
    raf = null;
    // lecturas primero (posiciones), escrituras después: un solo cálculo de diseño por cuadro
    const live = new Set(
      roots.filter((r) => {
        if (px === null || parseFloat(getComputedStyle(r).opacity) < 0.05) return false;
        const b = r.getBoundingClientRect();
        return px > b.left - R && px < b.right + R && py > b.top - R && py < b.bottom + R;
      })
    );
    // las posiciones se guardan: medir cientos de palabras en cada cuadro era lo más caro.
    // Se vuelven a medir tras un scroll, un cambio de tamaño o cada 300 ms (por las animaciones).
    const now = performance.now();
    if (dirty || now - measuredAt > 300) {
      for (const w of words) {
        if (!live.has(w.root) && w.k === 0) continue;
        const b = w.el.getBoundingClientRect();
        w.cx = b.left + b.width / 2 - w.dx;
        w.cy = b.top + b.height / 2 - w.dy;
      }
      dirty = false;
      measuredAt = now;
    }
    const pos = words.map((w) => (!live.has(w.root) && w.k === 0) || w.cx === undefined ? null : [w.cx, w.cy]);
    let moving = false;
    words.forEach((w, i) => {
      if (!pos[i]) return;
      let target = 0;
      if (live.has(w.root)) {
        const dx = pos[i][0] - px;
        const dy = pos[i][1] - py;
        const d = Math.hypot(dx, dy);
        if (d < R) {
          target = (1 - d / R) ** 2;
          w.ux = dx / (d || 1);
          w.uy = dy / (d || 1);
        }
      }
      const k = w.k + (target - w.k) * 0.18;
      if (target === 0 && k < 0.002) {
        w.k = w.dx = w.dy = 0;
        w.el.style.transform = w.el.style.webkitTextStroke = "";
        return;
      }
      moving = true;
      w.k = k;
      w.dx = w.ux * k * 6;
      w.dy = w.uy * k * 6;
      w.el.style.transform = `translate3d(${w.dx.toFixed(2)}px, ${w.dy.toFixed(2)}px, 0)`;
      w.el.style.webkitTextStroke = `${(k * 0.7).toFixed(2)}px currentColor`;
    });
    if (moving) kick();
  };
  const kick = () => (raf ??= requestAnimationFrame(tick));
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    px = e.clientX;
    py = e.clientY;
    kick();
  });
  document.addEventListener("mouseleave", () => {
    px = py = null;
    kick();
  });
  let fixed = [];
  let fixedWords = [];
  return {
    // textos que cambian con cada proyecto (texto de la izquierda y cápsulas)
    set(...els) {
      dirty = true;
      words = [];
      els.forEach(wrap);
      roots = [...fixed, ...els];
      words = [...fixedWords, ...words];
    },
    // textos que no cambian (colofón)
    keep(...els) {
      dirty = true;
      const before = words;
      words = [];
      els.forEach(wrap);
      fixed.push(...els);
      fixedWords.push(...words);
      roots = [...fixed, ...roots.filter((r) => !fixed.includes(r))];
      words = [...before, ...words];
    },
  };
})();

function renderCapsules(i) {
  const p = PROJECTS[i];
  const info = p.info || {};
  const gif = (t) =>
    p.gif && p.gif.capsule === t
      ? `<div class="capsule__gif${p.gif.fit === "contain" ? " capsule__gif--contain" : ""}${p.gif.ratio && p.gif.ratio.split("/").reduce((a, b) => a / b) < 1 ? " capsule__gif--tall" : ""}"${p.gif.ratio ? ` style="aspect-ratio:${p.gif.ratio}"` : ""}>${Array.from(
          { length: p.gif.count },
          (_, k) => `<img src="${p.gif.dir}${k + 1}.jpg" alt="" loading="lazy" draggable="false"${k ? "" : ' class="is-on"'}>`
        ).join("")}</div>`
      : p.video && p.video.capsule === t
      ? `<div class="capsule__gif capsule__video" style="aspect-ratio:${p.video.ratio}"><video src="${p.video.src}" poster="${p.video.poster}" muted loop playsinline autoplay preload="metadata"></video></div>`
      : "";
  const ficha = p.ficha
    ? `<dl class="ficha">${p.ficha.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`
    : "";
  introText.innerHTML = ficha + noWidows(info[INTRO] || EMPTY_INFO);
  introText.scrollTop = 0;
  capsulesEl.innerHTML = CAPSULES.map(
    (t) => `<div class="capsule">
      <button class="capsule__head" type="button">${t}</button>
      <div class="capsule__body"><div class="capsule__inner"><div class="capsule__scroll">${noWidows(info[t] || EMPTY_INFO)}${gif(t)}</div></div></div>
    </div>`
  ).join("");
  wordField.set(introText, capsulesEl);
  clearInterval(gifTimer);
  // los videos se detienen con el cursor encima (puede haber video y fotos en el mismo proyecto)
  for (const vid of capsulesEl.querySelectorAll(".capsule__video video")) {
    vid.addEventListener("pointerenter", () => vid.pause());
    vid.addEventListener("pointerleave", () => vid.play().catch(() => {}));
  }
  const box = capsulesEl.querySelector(".capsule__gif:not(.capsule__video)");
  if (!box) return;
  let paused = false;
  box.addEventListener("pointerenter", () => (paused = true));
  box.addEventListener("pointerleave", () => (paused = false));
  const imgs = [...box.children];
  let k = 0;
  gifTimer = setInterval(() => {
    if (paused) return;
    imgs[k].classList.remove("is-on");
    k = (k + 1) % imgs.length;
    imgs[k].classList.add("is-on");
  }, GIF_MS);
}
// carrusel inferior: los proyectos van sobre una rueda convexa cuyo eje queda bajo la pantalla
const TICKS = 4; // marcas por cada tramo entre proyectos
const tickRange = [-3 * TICKS, (N + 2) * TICKS];
track.innerHTML =
  '<div class="timeline__arc"></div>' +
  Array.from({ length: tickRange[1] - tickRange[0] + 1 }, (_, k) =>
    (k + tickRange[0]) % TICKS ? `<span class="timeline__tick" data-k="${k + tickRange[0]}"></span>` : ""
  ).join("") +
  PROJECTS.map(
    (p, i) =>
      `<button class="timeline__item" type="button" data-i="${i}"><span class="timeline__dot"></span><span>${p.name}</span></button>`
  ).join("");
const tlArc = track.querySelector(".timeline__arc");
const tlItems = [...track.querySelectorAll(".timeline__item")];
const tlTicks = [...track.querySelectorAll(".timeline__tick")];
const wheel = { w: 0, r: 0, cx: 0, cy: 0, step: 0 };
function layoutWheel() {
  wheel.w = timeline.clientWidth;
  wheel.r = Math.max(wheel.w * 0.95, 1100);
  wheel.cx = wheel.w / 2;
  wheel.cy = 40 + wheel.r; // la cima de la rueda queda a 40 px del borde superior de la barra
  wheel.step = 200 / wheel.r; // 200 px de arco entre proyectos
  Object.assign(tlArc.style, {
    left: `${wheel.cx - wheel.r}px`,
    top: `${wheel.cy - wheel.r}px`,
    width: `${wheel.r * 2}px`,
    height: `${wheel.r * 2}px`,
  });
}
const onWheel = (a, extra = "") =>
  `translate3d(${(wheel.cx + wheel.r * Math.sin(a)).toFixed(1)}px, ${(wheel.cy - wheel.r * Math.cos(a)).toFixed(1)}px, 0) rotate(${a.toFixed(4)}rad)${extra}`;
let wheelDrawn = "";
function drawWheel(tf, ai) {
  const key = `${tf.toFixed(4)}|${ai}|${wheel.step}`;
  if (key === wheelDrawn) return; // sin cambios: no tocar el DOM
  wheelDrawn = key;
  tlItems.forEach((el, i) => {
    const a = (i - tf) * wheel.step;
    el.style.transform = onWheel(a, " translate(-50%, -6.5px)");
    el.style.opacity = String(clamp(1 - Math.abs(i - tf) * 0.38, 0.2, 1));
    el.classList.toggle("timeline__item--active", i === ai);
  });
  tlTicks.forEach((el) => {
    const a = (el.dataset.k / TICKS - tf) * wheel.step;
    el.style.transform = onWheel(a);
  });
}
track.addEventListener("click", (e) => {
  const item = e.target.closest(".timeline__item");
  if (!item || reading) return;
  goTo(Number(item.dataset.i) + 1);
});

// =====================================================================================
// scroll con imán: al soltar se acomoda al libro más cercano
// =====================================================================================
// Navegación por pasos: un gesto corto de rueda o trackpad (vertical u horizontal) pasa al libro
// siguiente o anterior, y el scroll se acomoda solo, como un imán. Encima de PROYECTOS el scroll es libre.
const STEP_MS = 850;
// Imán entre el manifiesto y PROYECTOS: un gesto cruza el tramo entero (flecha, explosión negra
// y la palabra que se arma) y deja la página justo en una de las dos paradas, nunca a medio camino.
const MANI_POS = -1.8; // el manifiesto ya entintado (en pantallas desde PROYECTOS)
const CROSS_MS = 1900;
let crossing = false;
// Bloqueo en PROYECTOS y en el manifiesto: al llegar, la página se queda ahí hasta que la rueda
// se suelta; un scroll fuerte o la inercia del trackpad no se la saltan.
let gate = false;
let gateTimer = null;
const holdGate = () => {
  gate = true;
  clearTimeout(gateTimer);
  gateTimer = setTimeout(() => (gate = false), 420);
};
let goingTo = null;
let wheelIdle = null;
let wheelLocked = false;
let wheelAt = 0; // último evento de rueda
let wheelAbs = 0; // su intensidad
let stepAt = 0; // último paso dado

const releaseWheel = () => {
  if (goingTo !== null) wheelIdle = setTimeout(releaseWheel, 120);
  else wheelLocked = false;
};

function goTo(target, ms = STEP_MS) {
  target = clamp(target, MANI_POS, N + 1);
  goingTo = target;
  const from = scrollY;
  const to = introEnd() + target * innerHeight;
  return tween(ms, (k) => {
    if (goingTo !== target) return;
    scrollTo(0, lerp(from, to, ease(k)));
  }).then(() => {
    if (goingTo !== target) return;
    goingTo = null;
    if (target === 0 || target === MANI_POS) holdGate();
  });
}

addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey) return; // zoom del navegador
    if (reading) return e.preventDefault();
    // dentro de un panel con scroll propio (cápsulas, texto) se deja trabajar a ese panel
    if (e.target.closest?.(".capsule__scroll, .intro-text")) return;
    if (gate) {
      e.preventDefault();
      holdGate(); // mientras siga girando la rueda, la página no se mueve de la parada
      return;
    }
    const pos = goingTo ?? scrollPos();
    if (pos < MANI_POS - 0.02) return; // aún en la intro: scroll normal
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const dir = Math.sign(d);
    const here = Math.round(pos);
    if (pos < -0.05 || (dir < 0 && here === 0) || crossing) {
      // tramo manifiesto ↔ PROYECTOS
      if (dir < 0 && pos <= MANI_POS + 0.02 && goingTo === null) return; // del manifiesto hacia arriba: libre
      e.preventDefault();
      wheelAt = e.timeStamp;
      wheelAbs = Math.abs(d);
      wheelLocked = true;
      clearTimeout(wheelIdle);
      wheelIdle = setTimeout(releaseWheel, 200);
      if (!dir || Math.abs(d) < 2) return;
      const target = dir > 0 ? 0 : MANI_POS;
      if (goingTo === target) return; // ya va hacia allá (la inercia del gesto no suma pasos)
      if (goingTo !== null && !crossing) return; // viene de un libro: primero se detiene en PROYECTOS
      cross(target);
      return;
    }
    e.preventDefault();
    // Un gesto = un paso, pero un empujón nuevo puede dar otro paso aunque el libro aún no llegue,
    // para saltar varios seguidos. Es nuevo si hubo una pausa en la rueda o si el empuje no decae
    // (muescas de rueda seguidas); la inercia del trackpad, que solo decae, no cuenta.
    // timeStamp es la hora del evento en el sistema: no se atrasa si la página va lenta.
    const now = e.timeStamp;
    const a = Math.abs(d);
    const fresh = now - wheelAt > 100 || (a >= 40 && a >= wheelAbs);
    wheelAt = now;
    wheelAbs = a;
    clearTimeout(wheelIdle);
    wheelIdle = setTimeout(releaseWheel, 200);
    if (a < 2 || !dir) return;
    if (wheelLocked && !(fresh && now - stepAt > 110)) return;
    wheelLocked = true;
    stepAt = now;
    goTo(here + dir);
  },
  { passive: false }
);

addEventListener("keydown", (e) => {
  if (reading || scrollPos() < MANI_POS - 0.02) return;
  if (e.altKey || e.metaKey || e.ctrlKey) return; // no robar los atajos del navegador (Alt+← = atrás)
  // dentro de un texto con scroll propio, ↑↓ lo recorren a él
  if (/Arrow(Up|Down)|Page/.test(e.key) && document.activeElement?.closest?.(".capsule__scroll, .intro-text")) return;
  const dir = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (!dir) return;
  const pos = goingTo ?? scrollPos();
  if (pos < -0.05 || (dir < 0 && Math.round(pos) === 0)) {
    if (dir < 0 && pos <= MANI_POS + 0.02) return; // del manifiesto hacia arriba: el navegador
    e.preventDefault();
    cross(dir > 0 ? 0 : MANI_POS);
    return;
  }
  e.preventDefault();
  goTo(Math.round(pos) + dir);
});

function cross(target) {
  crossing = true;
  goTo(target, CROSS_MS).then(() => {
    if (goingTo === null) crossing = false; // el bloqueo de la parada hace el resto
  });
}

// imán de respaldo (barra de scroll, teclado del navegador): al soltar se acomoda al libro más cercano
let snapTimer = null;
let lastY = scrollY;
let lastDir = 1;
addEventListener(
  "scroll",
  () => {
    if (scrollY !== lastY) lastDir = Math.sign(scrollY - lastY);
    lastY = scrollY;
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => {
      if (reading || goingTo !== null) return;
      const pos = scrollPos();
      if (pos < MANI_POS + 0.02) return;
      if (pos < -0.02) {
        // detenido entre el manifiesto y PROYECTOS: sigue hacia donde iba
        return cross(lastDir > 0 ? 0 : MANI_POS);
      }
      const target = clamp(Math.round(pos), 0, N + 1);
      if (Math.abs(pos - target) > 0.002) goTo(target);
    }, 160);
  },
  { passive: true }
);

// sumario del colofón: cada proyecto con su "página" (su número de parada), y lleva de vuelta a él
// Sumario del colofón: cada proyecto en miniatura 3D, colgando de su nombre.
// Arrastrar el libro lo gira; arrastrar el nombre lo mueve por la página; un clic en el nombre
// lleva de vuelta al proyecto. El libro se dibuja en el mismo lienzo 3D, sobre su casilla.
// Miniaturas a escala real entre sí: todas usan los mismos píxeles por metro (los modelos están
// en metros), paradas sobre una misma base, con una regla en centímetros al lado.
const PX_M = 420; // píxeles por metro: la revista (45 cm) mide 189 px
const STAGE_H = 200;
const cm = (m) => String(Math.round(m * 1000) / 10).replace(".", ",");
$("colofon-index").innerHTML =
  `<div class="ruler" style="--cm:${PX_M / 100}px;height:${STAGE_H}px" aria-hidden="true">${[0, 10, 20, 30, 40]
    .map((k) => `<span style="bottom:${(k * PX_M) / 100}px">${k}</span>`)
    .join("")}<em>cm</em></div>` +
  PROJECTS.map((p, i) => {
    const S = books[i].S;
    const gap = Math.max(0, STAGE_H - S.h * PX_M - 6);
    return `<div class="mini" data-i="${i}" style="--gap:${gap}px">
      <button class="mini__tag" type="button"><sup>${String(i + 1).padStart(2, "0")}</sup>${p.name}</button>
      <div class="mini__stage" style="height:${STAGE_H}px" aria-label="Girar ${p.name}"></div>
      <span class="mini__size">${cm(S.w)} × ${cm(S.h)} cm</span>
    </div>`;
  }).join("");
wordField.keep(colofon.querySelector(".colofon__text"));
const minis = [...colofon.querySelectorAll(".mini")].map((el) => {
  const m = { el, stage: el.querySelector(".mini__stage"), x: 0, y: 0, rx: 0, ry: 0, vx: 0, vy: 0, held: false };
  const b = books[+el.dataset.i];
  b.mini = m;
  // girar
  m.stage.addEventListener("pointerdown", (e) => {
    m.stage.setPointerCapture(e.pointerId);
    m.held = { x: e.clientX, y: e.clientY };
    m.vx = m.vy = 0;
  });
  m.stage.addEventListener("pointermove", (e) => {
    if (!m.held) return;
    const dx = e.clientX - m.held.x;
    const dy = e.clientY - m.held.y;
    m.held = { x: e.clientX, y: e.clientY };
    m.vy = dx * 0.012;
    m.vx = dy * 0.012;
    m.ry += m.vy;
    m.rx = clamp(m.rx + m.vx, -1.2, 1.2);
  });
  const drop = () => (m.held = false);
  m.stage.addEventListener("pointerup", drop);
  m.stage.addEventListener("pointercancel", drop);
  // mover (desde el nombre)
  const tag = el.querySelector(".mini__tag");
  let grab = null;
  tag.addEventListener("pointerdown", (e) => {
    tag.setPointerCapture(e.pointerId);
    grab = { x: e.clientX - m.x, y: e.clientY - m.y, moved: 0 };
    el.classList.add("mini--drag");
  });
  tag.addEventListener("pointermove", (e) => {
    if (!grab) return;
    const nx = e.clientX - grab.x;
    const ny = e.clientY - grab.y;
    grab.moved += Math.abs(nx - m.x) + Math.abs(ny - m.y);
    m.x = nx;
    m.y = ny;
    el.style.transform = `translate3d(${m.x}px, ${m.y}px, 0)`;
  });
  const release = () => {
    if (grab && grab.moved < 4) goTo(+el.dataset.i + 1); // fue un clic
    grab = null;
    el.classList.remove("mini--drag");
  };
  tag.addEventListener("pointerup", release);
  tag.addEventListener("pointercancel", () => ((grab = null), el.classList.remove("mini--drag")));
  return m;
});

const activeIndex = () => clamp(Math.round(scrollPos() - 1), 0, N - 1);
const activeBook = () => (scrollPos() > 0.5 ? books[activeIndex()] : null);

// =====================================================================================
// PROYECTOS: el borde difuso hecho de partículas que derivan y se apartan del cursor
// =====================================================================================
const titleCanvas = $("title-particles");
const titleEl = intro.querySelector(".projects-title");
const tctx = titleCanvas.getContext("2d");
let grains = null;
let grainImg = null;

// El título está hecho solo de grano: partículas blancas densas dentro de las letras (se lee
// nítido) y un polvo leve alrededor. Al aparecer llegan dispersas y arman la palabra;
// el cursor las aparta y vuelven a su lugar, igual que las palabras de la bio.
function buildGrains() {
  const w = titleCanvas.clientWidth;
  const h = titleCanvas.clientHeight;
  if (!w || !h) return;
  titleCanvas.width = w;
  titleCanvas.height = h;
  grainImg = tctx.createImageData(w, h);
  const cs = getComputedStyle(titleEl);
  const fs = parseFloat(cs.fontSize);
  const r = titleEl.getBoundingClientRect();
  const cr = titleCanvas.getBoundingClientRect();
  const draw = (blur) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    g.filter = blur ? `blur(${blur}px)` : "none";
    g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    g.letterSpacing = cs.letterSpacing;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#fff";
    g.fillText(titleEl.textContent, r.left - cr.left + r.width / 2, r.top - cr.top + r.height / 2);
    return g.getImageData(0, 0, w, h).data;
  };
  const fill = draw(0);
  const ccx = r.left - cr.left + r.width / 2; // centro de la palabra: desde ahí "explotan"
  const ccy = r.top - cr.top + r.height / 2;
  const reach = Math.hypot(w, h);
  const halo = draw(Math.max(6, fs * 0.06));
  const list = [];
  const step = 2;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const k = (y * w + x) * 4 + 3;
      const inside = fill[k] / 255;
      const a = halo[k] / 255;
      let alpha;
      if (inside > 0.5) alpha = 0.75 + Math.random() * 0.25; // letra: densa y clara
      else if (a > 0.04 && Math.random() < a * 0.18) alpha = 0.25 + a * 0.5; // polvo del borde
      else continue;
      const hx = x + Math.random() * 1.5;
      const hy = y + Math.random() * 1.5;
      // dónde queda la partícula con la palabra explotada: hacia afuera desde el centro,
      // más lejos cuanto más lejos está en la palabra, y con algo de azar
      const ang = Math.atan2(hy - ccy, hx - ccx) + (Math.random() - 0.5) * 0.9;
      const dist = (0.3 + Math.random() * 0.55) * reach * (0.45 + 0.55 * Math.min(1, Math.hypot(hx - ccx, hy - ccy) / (r.width / 2)));
      list.push({
        hx, hy, x: hx, y: hy, vx: 0, vy: 0,
        ox: Math.cos(ang) * dist,
        oy: Math.sin(ang) * dist,
        ph: Math.random() * 6.28,
        sp: 0.25 + Math.random() * 0.55,
        amp: inside > 0.5 ? 0.6 : 2 + Math.random() * 4, // la letra casi quieta, el polvo deriva
        big: inside > 0.5 || Math.random() < 0.3,
        c: ((alpha * 255) << 24) | 0xf2f2f2, // blanco con su alfa (ABGR en little-endian)
      });
    }
  }
  grains = list;
  scatterGrains();
}

// al entrar a PROYECTOS las partículas parten explotadas (fuera de la palabra)
function scatterGrains() {
  if (!grains) return;
  for (const p of grains) {
    p.x = p.hx + p.ox;
    p.y = p.hy + p.oy;
    p.vx = p.vy = 0;
  }
}

// boom: 1 = explotada, 0 = palabra armada (lo maneja el scroll: una explosión en reversa)
function drawGrains(time, boom = 0) {
  if (!grains) return;
  const w = titleCanvas.width;
  const h = titleCanvas.height;
  const data = new Uint32Array(grainImg.data.buffer);
  data.fill(0);
  const cr = titleCanvas.getBoundingClientRect();
  const mx = mouse ? mouse.x - cr.left : -1e4;
  const my = mouse ? mouse.y - cr.top : -1e4;
  const R = 110;
  // mientras se arma, cada partícula va directo a su lugar (sin resorte: no rebota ni gira)
  const gathering = boom > 0.001;
  for (const p of grains) {
    const tx = p.hx + p.ox * boom + Math.sin(time * p.sp + p.ph) * p.amp;
    const ty = p.hy + p.oy * boom + Math.cos(time * p.sp * 0.8 + p.ph * 1.3) * p.amp;
    if (gathering) {
      p.x += (tx - p.x) * 0.2;
      p.y += (ty - p.y) * 0.2;
      p.vx = p.vy = 0;
    }
    let fx = gathering ? 0 : (tx - p.x) * 0.05;
    let fy = gathering ? 0 : (ty - p.y) * 0.05;
    const dx = p.x - mx;
    const dy = p.y - my;
    const d2 = dx * dx + dy * dy;
    if (d2 < R * R && d2 > 0.01) {
      const d = Math.sqrt(d2);
      const f = Math.pow(1 - d / R, 2) * 3.4;
      fx += (dx / d) * f;
      fy += (dy / d) * f;
    }
    p.vx = (p.vx + fx) * 0.84;
    p.vy = (p.vy + fy) * 0.84;
    p.x += p.vx;
    p.y += p.vy;
    const px = p.x | 0;
    const py = p.y | 0;
    if (px < 0 || py < 0 || px >= w - 1 || py >= h - 1) continue;
    const o = py * w + px;
    data[o] = p.c;
    if (p.big) data[o + 1] = data[o + w] = data[o + w + 1] = p.c;
  }
  tctx.putImageData(grainImg, 0, 0);
}

document.fonts.ready.then(buildGrains);
new ResizeObserver(() => {
  buildGrains();
  layout();
}).observe(titleCanvas);

// =====================================================================================
// distribución y bucle
// =====================================================================================
function layout() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  view.w = VIEW_H * camera.aspect;
  layoutWheel();
}
layout();

// tamaño flotando: el libro a BOOK_SCREEN_H de la pantalla, achicándose si el contenedor también debe caber
const floatScale = (b) => Math.min((BOOK_SCREEN_H * VIEW_H) / b.S.h, (0.82 * VIEW_H) / (b.fitH || b.S.h));
const readScale = (b) => Math.min((READ_SCREEN_H * VIEW_H) / b.S.h, (0.9 * view.w) / (2 * b.S.w));

let titleShown = false;
function frame() {
  requestAnimationFrame(frame);
  const now = performance.now();
  for (let i = tweens.length - 1; i >= 0; i--) {
    const t = tweens[i];
    const k = clamp((now - t.t0) / Math.max(t.ms, 1), 0, 1);
    t.fn(k);
    if (k >= 1) {
      tweens.splice(i, 1);
      t.res();
    }
  }
  const sectionOn = section.classList.contains("projects-section--visible");
  if (sectionOn && !titleShown) scatterGrains(); // cada vez que se entra, la palabra se vuelve a armar
  titleShown = sectionOn;
  if (!sectionOn) return;

  const time = now / 1000;
  const pos = scrollPos();
  const f = pos - 1;
  const sway = calm ? 0 : 1;

  // PROYECTOS sube y se desvanece cuando entra el primer libro
  const introK = clamp(pos, 0, 1);
  intro.style.opacity = String(1 - smoothstep(introK, 0.05, 0.6));
  intro.style.transform = `translate3d(0, ${(-introK * innerHeight * 0.5).toFixed(1)}px, 0)`;
  // explosión en reversa: al llegar, las partículas están explotadas y el scroll las junta
  const boom = 1 - smoothstep(pos, -0.9, -0.12);
  if (introK < 0.7) drawGrains(time, boom);
  hint?.style.setProperty("--k", (1 - smoothstep(boom, 0.02, 0.25)).toFixed(3)); // los controles, con la palabra ya armada

  const mix = reading ? reading.mix : 0;
  // texto y cápsulas se apagan mientras los libros se cruzan y vuelven con el siguiente proyecto
  const between = 1 - smoothstep(Math.abs(f - Math.round(f)), 0.06, 0.28);
  let uiK = clamp((pos - 0.45) / 0.4, 0, 1) * (1 - mix) * (pos > 0.75 ? between : 1);
  let wheelK = clamp((pos - 0.45) / 0.4, 0, 1) * (1 - mix);
  // pasado el último libro todo se retira y entra el colofón
  const endK = smoothstep(f - (N - 1), 0.15, 0.6);
  uiK *= 1 - endK;
  wheelK *= 1 - endK;
  const endX = f - (N - 1); // 0 en el último libro, 1 en el colofón
  // explosión blanca: se dispara al pasar el último libro y se recoge al volver (con margen)
  if (!burstOn && endX > 0.4) setBurst(true);
  else if (burstOn && endX < 0.3) setBurst(false);
  colofon.style.opacity = smoothstep(endX, 0.6, 1).toFixed(3);
  colofon.style.pointerEvents = endX > 0.8 ? "auto" : "none";
  colofon.style.transform = `translate3d(-50%, calc(-50% + ${((1 - smoothstep(endX, 0.6, 1)) * 30).toFixed(1)}px), 0)`;
  capsulesEl.style.opacity = uiK.toFixed(3);
  timeline.style.opacity = wheelK.toFixed(3);
  capsulesEl.style.pointerEvents = uiK > 0.5 ? "auto" : "none";
  introText.style.opacity = uiK.toFixed(3);
  introText.style.pointerEvents = uiK > 0.5 ? "auto" : "none";
  timeline.style.pointerEvents = wheelK > 0.5 ? "auto" : "none";

  const ai = activeIndex();
  if (ai !== shownProject) {
    shownProject = ai;
    renderCapsules(ai);
  }
  const tf = clamp(f, 0, N - 1);
  drawWheel(tf, ai);

  // en el colofón los libros dejan la fila y se dibujan en miniatura sobre sus casillas
  const miniK = smoothstep(endX, 0.6, 1);
  canvas.style.pointerEvents = endX > 0.5 ? "none" : "";
  for (const b of books) {
    if (miniK > 0 && b.model && b.mini) {
      const m = b.mini;
      const r = m.stage.getBoundingClientRect();
      b.outer.visible = true;
      b.outer.position.set(
        ((r.left + r.width / 2) / innerWidth - 0.5) * view.w,
        -((r.bottom - ((b.fitH || b.S.h) * PX_M) / 2) / innerHeight - 0.5) * VIEW_H, // parado sobre la base
        0
      );
      if (!m.held) {
        // la inercia del arrastre se apaga y el libro vuelve a mirar de frente (la vuelta completa más cercana)
        m.ry += m.vy;
        m.rx += m.vx;
        m.vy *= 0.92;
        m.vx *= 0.85;
        if (Math.abs(m.vy) < 0.01) m.ry += (Math.round(m.ry / (Math.PI * 2)) * Math.PI * 2 - m.ry) * 0.06;
        m.rx *= 0.93;
      }
      // mismo vaivén suave que los libros flotando
      b.outer.rotation.set(
        m.rx + Math.cos(time * 0.5 + b.phase) * 0.05 * sway,
        m.ry - 0.28 + Math.sin(time * 0.4 + b.phase) * 0.12 * sway,
        0
      );
      b.outer.scale.setScalar(((PX_M / innerHeight) * VIEW_H) * miniK); // misma escala para todos
      if (b.box) {
        b.box.visible = true;
        b.box.material.opacity = 1;
      }
      continue;
    }
    const d = f - b.i;
    b.outer.visible = Math.abs(d) < 1.15 && !!b.model;
    const isActive = pos > 0.5 && b.i === ai;
    if (!isActive && b.cfg.fold && !b.busy && b.frame > b.F.folded && !reading) refold(b);
    if (!b.outer.visible) continue;

    if (b !== held) {
      b.rx *= 0.92;
      b.ry += (Math.round(b.ry / (Math.PI * 2)) * Math.PI * 2 - b.ry) * 0.07;
      b.ry = wrapAngle(b.ry); // una vuelta completa vale 0: así "leer" nunca deshace vueltas enteras
    }
    const m = b.mix;
    const s = lerp(floatScale(b), readScale(b), m);
    const bob = Math.sin(time * 0.6 + b.phase) * 0.12 * sway * (1 - m);
    // los libros van en fila: al bajar con el scroll, el actual sale por la izquierda y el siguiente entra por la derecha
    b.outer.position.set(-d * view.w * 0.8, bob, 0);
    b.outer.rotation.set(
      (b.rx + Math.cos(time * 0.5 + b.phase) * 0.05 * sway) * (1 - m),
      (b.ry - 0.28 + Math.sin(time * 0.4 + b.phase) * 0.08 * sway) * (1 - m),
      0
    );
    b.outer.scale.setScalar(s * (b === held ? 1.04 : 1));
    if (b.box) {
      const o = 1 - smoothstep(m, 0, 0.6);
      b.box.visible = o > 0.01;
      b.box.material.transparent = o < 1;
      b.box.material.opacity = o;
      b.box.material.depthWrite = o >= 1;
    }
  }

  // la etiqueta aparece solo con el cursor sobre la revista (se recalcula también al hacer scroll)
  if (mouse && overCanvas) {
    toNdc({ clientX: mouse.x, clientY: mouse.y });
    if (!held) hovered = pick();
  } else hovered = null;
  const act = actionFor(hovered);
  if (act) label.textContent = act;
  label.classList.toggle("cursor-label--visible", !!act);
  // forma del punto sobre el lienzo: en el lector se pasa de página (clic); un libro se agarra
  window.setCanvasCursor?.(reading ? "link" : held || hovered ? "grab" : "");

  renderer.render(scene, camera);
}
frame();

// =====================================================================================
// cambio de tamaño de la ventana: todo se mide en altos de pantalla, así que se conserva
// la posición en esas unidades (si no, el lector o el libro actual quedaban descuadrados)
// =====================================================================================
let keepFrac = scrollY / innerHeight;
let resizing = 0;
addEventListener("scroll", () => {
  if (!resizing) keepFrac = scrollY / innerHeight;
}, { passive: true });
addEventListener("resize", () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => (resizing = 0), 300);
  scrollTo({ top: keepFrac * innerHeight, behavior: "instant" });
  layout(); // el lector y los libros se reencuadran aunque el título esté oculto
  if (burstOn) setBurst(true);
  for (const b of books) {
    if (!b.mini) continue;
    b.mini.x = b.mini.y = 0; // las miniaturas arrastradas vuelven a su lugar
    b.mini.el.style.transform = "";
  }
});
if (location.search.includes("debug")) window.__books = books; // solo para pruebas
window.__booksReady = true; // script.js muestra las portadas de respaldo si esto no llega
