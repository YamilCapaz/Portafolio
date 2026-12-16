import * as THREE from "three";

const section = document.getElementById("projects-section");
const canvas = document.getElementById("books");
const reader = document.getElementById("reader");
const pageImg = document.getElementById("reader-img");
const pageCount = document.getElementById("reader-count");
const prevBtn = document.getElementById("reader-prev");
const nextBtn = document.getElementById("reader-next");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Un libro por entrada.
//   at:    posición en % del escenario (0,0 = centro)
//   h:     alto del libro en unidades de escena (el escenario mide 10 de alto)
//   type:  cómo reacciona cuando el cursor se acerca (ver OPEN)
//   pages: nº de páginas del lector
//   dir:   carpeta con 1.jpg, 2.jpg… (sin dir se muestran páginas de prueba)
const BOOKS = [
  { title: "Proyecto 1", at: [-36, -31], h: 2.5, color: "#ef7100", type: "cover", pages: 12 },
  { title: "Proyecto 2", at: [-12, -36], h: 1.7, color: "#f2efe8", type: "ajar", pages: 8 },
  { title: "Proyecto 3", at: [13, -30], h: 2.1, color: "#d9d9d9", type: "cover", pages: 16 },
  { title: "Proyecto 4", at: [37, -35], h: 2.1, color: "#ef7100", type: "ajar", pages: 10 },
  { title: "Proyecto 5", at: [-34, 33], h: 2.1, color: "#f2efe8", type: "cover", pages: 24 },
  { title: "Proyecto 6", at: [-8, 36], h: 1.7, color: "#d9d9d9", type: "ajar", pages: 8 },
  { title: "Proyecto 7", at: [18, 31], h: 2.5, color: "#ef7100", type: "cover", pages: 12 },
  { title: "Proyecto 8", at: [40, 35], h: 1.7, color: "#f2efe8", type: "ajar", pages: 20 },
];

// t va de 0 (cerrado) a 1 (abierto) y lo mueve la cercanía del cursor.
// Con modelos de Blender, aquí t se convierte en el tiempo del clip de animación.
const OPEN = {
  cover: (hinge, t) => (hinge.rotation.y = -2.0 * t),
  ajar: (hinge, t) => {
    hinge.rotation.y = -0.7 * t;
    hinge.rotation.x = 0.1 * t;
  },
};

const { clamp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;
const VIEW_H = 10; // alto visible del escenario en unidades de escena
const FOV = 30;
const RADIUS = 2.6; // distancia a la que un libro empieza a reaccionar al cursor

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
camera.position.z = VIEW_H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
scene.add(new THREE.AmbientLight(0xffffff, 1.1));
const key = new THREE.DirectionalLight(0xffffff, 2.4);
key.position.set(-3, 5, 8);
scene.add(key);

const cream = new THREE.MeshStandardMaterial({ color: "#efe9dc", roughness: 0.9 });

function coverTexture(cfg) {
  const c = document.createElement("canvas");
  c.width = 288;
  c.height = 400;
  const g = c.getContext("2d");
  g.fillStyle = cfg.color;
  g.fillRect(0, 0, 288, 400);
  g.fillStyle = "#111";
  g.font = "600 30px Helvetica, Arial, sans-serif";
  g.fillText(cfg.title, 24, 56);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Libro de prueba. Para usar un modelo real: cargar el .glb con GLTFLoader en lugar de armar las cajas
// (y devolver el mismo objeto: group, hinge para la animación, y el resto de campos).
function makeBook(cfg, i) {
  const w = cfg.h * 0.72;
  const d = cfg.h * 0.09;
  const t = cfg.h * 0.014;
  const paint = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.7 });

  // Caras de la caja: +x, -x, +y, -y, +z, -z → lomo a la izquierda, primera hoja al frente
  const block = new THREE.Mesh(new THREE.BoxGeometry(w, cfg.h, d), [cream, paint, cream, cream, cream, paint]);

  const hinge = new THREE.Group(); // bisagra en el lomo: la portada gira sobre ella
  hinge.position.set(-w / 2, 0, d / 2 + t / 2);
  const front = new THREE.MeshStandardMaterial({ map: coverTexture(cfg), roughness: 0.6 });
  const cover = new THREE.Mesh(new THREE.BoxGeometry(w, cfg.h, t), [paint, paint, paint, paint, front, cream]);
  cover.position.x = w / 2;
  hinge.add(cover);

  const group = new THREE.Group();
  group.add(block, hinge);
  scene.add(group);

  const book = {
    cfg,
    group,
    hinge,
    home: new THREE.Vector3(),
    unit: 1,
    open: 0, // 0 cerrado … 1 abierto
    rx: 0, // giro que el usuario le da con el arrastre
    ry: 0,
    lift: 0, // 0 flotando … 1 sostenido frente a la cámara
    rest: i % 2 ? 0.3 : -0.3, // leve giro de reposo para que se vea el grosor
    phase: i * 1.7,
  };
  group.userData.book = book;
  return book;
}

const books = BOOKS.map(makeBook);
const view = { w: 1 };

function layout() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  view.w = VIEW_H * camera.aspect;
  const unit = Math.min(1, camera.aspect / 1.3); // en pantallas angostas los libros se achican
  books.forEach((b, i) => {
    b.unit = unit;
    const bw = b.cfg.h * unit * 0.72;
    const my = VIEW_H / 2 - b.cfg.h * unit * 0.55;
    b.home.set(
      // más margen a la izquierda: ahí se abre la portada
      clamp((BOOKS[i].at[0] / 100) * view.w, -view.w / 2 + bw * 1.6, view.w / 2 - bw * 0.6),
      clamp((-BOOKS[i].at[1] / 100) * VIEW_H, -my, my),
      0
    );
  });
}
new ResizeObserver(layout).observe(canvas);
layout();

// ---------- interacción: cercanía, arrastre para girar, clic para abrir ----------
const ndc = new THREE.Vector2();
const ray = new THREE.Raycaster();
let pointer = null; // cursor sobre el plano de los libros, en unidades de escena
let held = null;
let grab = null;

const toNdc = (e) => {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
};

function pick() {
  ray.setFromCamera(ndc, camera);
  let o = ray.intersectObjects(books.map((b) => b.group), true)[0]?.object;
  while (o && !o.userData.book) o = o.parent;
  return o?.userData.book;
}

canvas.addEventListener("pointermove", (e) => {
  toNdc(e);
  if (e.pointerType !== "touch") pointer = { x: (ndc.x * view.w) / 2, y: (ndc.y * VIEW_H) / 2 };
  if (!held) return;
  held.ry += (e.clientX - grab.lx) * 0.012;
  held.rx = clamp(held.rx + (e.clientY - grab.ly) * 0.012, -1.3, 1.3);
  grab.lx = e.clientX;
  grab.ly = e.clientY;
  if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 6) grab.moved = true;
});

canvas.addEventListener("pointerdown", (e) => {
  toNdc(e);
  const b = pick();
  if (!b) return;
  held = b;
  grab = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false };
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener("pointerup", () => {
  if (held && !grab.moved && performance.now() - grab.t < 450) openReader(held.cfg);
  held = null;
});
canvas.addEventListener("pointercancel", () => (held = null));
canvas.addEventListener("pointerleave", () => (pointer = null));

// ---------- lector: páginas planas (las imágenes de cada proyecto), solo flechas y contador ----------
let current = null;
let page = 1;
let busy = false;

const placeholder = (n) =>
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1000"><rect width="720" height="1000" fill="#f2efe8"/><text x="360" y="560" font-family="Helvetica,Arial,sans-serif" font-size="180" text-anchor="middle" fill="#c9c3b6">${n}</text></svg>`
  );
const pageSrc = (cfg, n) => (cfg.dir ? `${cfg.dir}${n}.jpg` : placeholder(n));

function render() {
  pageImg.src = pageSrc(current, page);
  pageImg.alt = `${current.title}, página ${page}`;
  pageCount.textContent = `${page} / ${current.pages}`;
  prevBtn.disabled = page === 1;
  nextBtn.disabled = page === current.pages;
  for (const n of [page - 1, page + 1]) if (current.dir && n >= 1 && n <= current.pages) new Image().src = pageSrc(current, n);
}

async function go(step) {
  const n = page + step;
  if (busy || n < 1 || n > current.pages) return;
  busy = true;
  if (!calm)
    await pageImg.animate([{ transform: "rotateY(0)" }, { transform: `rotateY(${-90 * step}deg)` }], { duration: 200, easing: "ease-in" }).finished;
  page = n;
  render();
  await pageImg.decode().catch(() => {});
  if (!calm)
    await pageImg.animate([{ transform: `rotateY(${90 * step}deg)` }, { transform: "rotateY(0)" }], { duration: 200, easing: "ease-out" }).finished;
  busy = false;
}

function openReader(cfg) {
  current = cfg;
  page = 1;
  render();
  reader.hidden = false;
  document.documentElement.style.overflow = "hidden"; // congela el scroll de fondo
}

function closeReader() {
  reader.hidden = true;
  document.documentElement.style.overflow = "";
}

prevBtn.addEventListener("click", () => go(-1));
nextBtn.addEventListener("click", () => go(1));
reader.addEventListener("click", (e) => e.target === reader && closeReader()); // clic en el fondo cierra
addEventListener("keydown", (e) => {
  if (reader.hidden) return;
  if (e.key === "ArrowRight") go(1);
  else if (e.key === "ArrowLeft") go(-1);
  else if (e.key === "Escape") closeReader();
});

// ---------- bucle: solo dibuja cuando la sección de proyectos está a la vista ----------
function frame() {
  requestAnimationFrame(frame);
  if (!section.classList.contains("projects-section--visible")) return;
  const time = performance.now() / 1000;
  const sway = calm ? 0 : 1;

  for (const b of books) {
    const isHeld = b === held;
    const d = pointer ? Math.hypot(pointer.x - b.home.x, pointer.y - b.home.y) : Infinity;
    b.open += ((isHeld ? 0 : 1 - smoothstep(d, RADIUS * 0.3, RADIUS)) - b.open) * 0.1;
    OPEN[b.cfg.type](b.hinge, b.open);

    if (!isHeld) {
      b.rx *= 0.93;
      b.ry += (Math.round(b.ry / TAU) * TAU - b.ry) * 0.07; // vuelve a la vuelta completa más cercana
    }
    b.lift += ((isHeld ? 1 : 0) - b.lift) * 0.12;

    b.group.position.set(b.home.x, b.home.y + Math.sin(time * 0.6 + b.phase) * 0.1 * sway, b.lift * 1.2);
    b.group.rotation.set(
      b.rx + Math.cos(time * 0.5 + b.phase) * 0.05 * sway,
      b.rest + b.ry + Math.sin(time * 0.4 + b.phase) * 0.08 * sway,
      0
    );
    b.group.scale.setScalar(b.unit * (1 + b.lift * 0.15));
  }
  renderer.render(scene, camera);
}
frame();
