// Respaldo: si los libros 3D no pudieron arrancar (sin WebGL o sin three.js), se muestran
// las portadas y el PDF. books.js marca window.__booksReady al terminar de arrancar.
window.addEventListener("load", () => {
  if (window.__booksReady) return;
  document.documentElement.classList.add("sin-3d");
  document.getElementById("fallback")?.removeAttribute("hidden");
  const space = document.querySelector(".scroll-space");
  if (space) space.style.height = "600vh"; // la intro (5 pantallas) y una para las portadas
});

(() => {
  const logo = document.getElementById("logo");
  const cursor = document.getElementById("cursor");
  const bio = document.getElementById("bio");
  const scrollArrow = document.getElementById("scroll-arrow");
  const arrowCircle = document.getElementById("arrow-circle");
  const arrowFillRect = document.getElementById("arrow-fill-rect");
  const explosion = document.getElementById("explosion");
  const projectsSection = document.getElementById("projects-section");

  const finePointerQuery = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
  );

  let lastDownTime = 0;
  let releaseTimer = null;
  let pointerX = null;
  let pointerY = null;

  const moveCursor = (clientX, clientY) => {
    if (!cursor || !finePointerQuery.matches) return;
    cursor.style.translate = `${clientX}px ${clientY}px`;
    cursor.classList.add("cursor--visible");
  };

  const activateCursorGlow = (clientX, clientY) => {
    if (!cursor || !finePointerQuery.matches) return;
    if (releaseTimer !== null) {
      window.clearTimeout(releaseTimer);
      releaseTimer = null;
    }
    moveCursor(clientX, clientY);
    lastDownTime = performance.now();
    cursor.classList.add("cursor--active");
  };

  const deactivateCursorGlow = () => {
    if (!cursor) return;
    const elapsed = performance.now() - lastDownTime;
    const remaining = Math.max(0, 140 - elapsed);

    if (releaseTimer !== null) {
      window.clearTimeout(releaseTimer);
      releaseTimer = null;
    }

    if (remaining === 0) {
      cursor.classList.remove("cursor--active");
      return;
    }

    releaseTimer = window.setTimeout(() => {
      cursor.classList.remove("cursor--active");
      releaseTimer = null;
    }, remaining);
  };

  const hideCursor = () => {
    pointerX = null;
    pointerY = null;
    if (!cursor) return;
    if (releaseTimer !== null) {
      window.clearTimeout(releaseTimer);
      releaseTimer = null;
    }
    cursor.classList.remove("cursor--active", "cursor--visible");
  };

  window.addEventListener("pointermove", (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (event.pointerType === "mouse" || finePointerQuery.matches) {
      moveCursor(event.clientX, event.clientY);
    }
  });

  window.addEventListener("pointerdown", (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (event.pointerType === "mouse" || finePointerQuery.matches) {
      activateCursorGlow(event.clientX, event.clientY);
    }
  });

  // Forma del punto según lo que hay debajo. Se calcula solo cuando el cursor entra a otro
  // elemento (pointerover), no en cada movimiento. Sobre el lienzo 3D decide books.js.
  const GRAB = ".mini__stage, .mini__tag";
  const LINK = "a, button, [role='button'], label, select, summary";
  const TEXT = "p, li, h1, h2, h3, h4, blockquote, figcaption, input, textarea";
  let domKind = "";
  let canvasKind = "";
  let onCanvas = false;
  let pressed = false;
  let shownKind = "";
  const applyKind = () => {
    let k = onCanvas ? canvasKind : domKind;
    if (pressed && k === "grab") k = "grabbing";
    if (k === shownKind || !cursor) return;
    if (shownKind) cursor.classList.remove(`cursor--${shownKind}`);
    if (k) cursor.classList.add(`cursor--${k}`);
    shownKind = k;
  };
  const kindOf = (el) => {
    if (!el || !el.closest) return "";
    if (el.closest(GRAB)) return "grab";
    if (el.closest(LINK)) return "link";
    if (el.closest(TEXT) && getComputedStyle(el).userSelect !== "none") return "text";
    return "";
  };
  window.addEventListener("pointerover", (event) => {
    if (pressed) return; // mientras se arrastra, la forma no cambia
    onCanvas = event.target.tagName === "CANVAS";
    domKind = onCanvas ? "" : kindOf(event.target);
    applyKind();
  });
  window.addEventListener("pointerdown", () => {
    pressed = true;
    applyKind();
  });
  const release = () => {
    pressed = false;
    applyKind();
  };
  // books.js avisa qué hay bajo el cursor en el lienzo: "grab", "link" o ""
  window.setCanvasCursor = (k) => {
    if (k === canvasKind) return;
    canvasKind = k;
    applyKind();
  };

  window.addEventListener("pointerup", (e) => (deactivateCursorGlow(e), release()));
  window.addEventListener("pointercancel", (e) => (deactivateCursorGlow(e), release()));
  document.addEventListener("mouseleave", hideCursor);
  window.addEventListener("blur", hideCursor);

  if (!logo) return;

  // Grosor: copias del isotipo apiladas hacia atrás, cada una más oscura; se ven al inclinarse.
  // Sombra: una copia negra desenfocada detrás, que se desplaza en sentido contrario a la inclinación.
  const LAYERS = 10;
  const use = (cls, style) =>
    `<svg class="${cls}" viewBox="0 0 229.27 239.97" aria-hidden="true" style="${style}"><use href="#logo-path"/></svg>`;
  logo.insertAdjacentHTML(
    "afterbegin",
    use("logo__shadow", "") +
      Array.from({ length: LAYERS }, (_, i) =>
        use("logo__depth", `color:hsl(30 100% ${46 - i * 2.4}%);transform:translateZ(${-(i + 1) * 2}px)`)
      ).join("")
  );
  const logoShadow = logo.querySelector(".logo__shadow");

  // ---- Bio: cada palabra es un span, para entintarla con el scroll y moverla con el cursor ----
  const bioText = bio?.querySelector(".bio__text");
  const KEYWORDS = /^(editorial|retícula|respirar|gente|error|práctica)\b/i;
  const words = [];
  if (bioText) {
    const split = (node, accent) => {
      const out = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) return out.append(" ");
        const w = document.createElement("span");
        w.className = "bio__word";
        w.textContent = part;
        words.push({ el: w, accent: accent || KEYWORDS.test(part), ink: -1, cx: 0, cy: 0, k: 0 });
        out.append(w);
      });
      return out;
    };
    [...bioText.childNodes].forEach((n) => {
      if (n.nodeType === 3) n.replaceWith(split(n, false));
      else if (n.classList?.contains("bio__accent")) n.replaceWith(split(n, true));
    });
  }
  // tinta: gris claro → negro (o naranja en las palabras clave), palabra por palabra
  const PAPER = [200, 200, 200];
  const INK = [0, 0, 0];
  const ORANGE = [239, 113, 0];
  const setInk = (progress) => {
    const n = words.length;
    const head = progress * (n + 8); // un frente de tinta que avanza con algunas palabras de difuminado
    for (let i = 0; i < n; i++) {
      const w = words[i];
      const k = Math.round(clamp((head - i) / 8, 0, 1) * 40) / 40;
      if (k === w.ink) continue;
      w.ink = k;
      const to = w.accent ? ORANGE : INK;
      w.el.style.color = `rgb(${PAPER.map((p, j) => Math.round(p + (to[j] - p) * k)).join(",")})`;
    }
  };

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (edge0, edge1, x) => {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Posiciona la explosión negra exactamente en el centro del círculo de la flecha
  const positionExplosionOrigin = () => {
    if (!explosion || !arrowCircle) return;
    const rect = arrowCircle.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const maxDistX = Math.max(cx, window.innerWidth - cx);
    const maxDistY = Math.max(cy, window.innerHeight - cy);
    const diameter = Math.hypot(maxDistX, maxDistY) * 2.08;

    explosion.style.left = `${cx}px`;
    explosion.style.top = `${cy}px`;
    explosion.style.width = `${diameter}px`;
    explosion.style.height = `${diameter}px`;
  };

  // La intro (logo → bio → explosión → PROYECTOS) ocupa INTRO_VH pantallas de scroll (books.js usa la misma cifra);
  // lo que sigue lo usa books.js para pasar de un libro a otro.
  const INTRO_VH = 5.0;
  const getScrollProgress = () =>
    clamp(window.scrollY / (window.innerHeight * INTRO_VH), 0, 1);

  const renderArrowFill = (fillProgress) => {
    if (!arrowFillRect) return;
    const fillHeight = clamp(fillProgress, 0, 1) * 20;
    const fillY = 24 - fillHeight;
    arrowFillRect.setAttribute("y", fillY.toFixed(2));
    arrowFillRect.setAttribute("height", fillHeight.toFixed(2));
  };

  let isExploded = false;
  let projectsActive = false;

  const triggerExplosion = () => {
    if (isExploded) return;
    isExploded = true;
    positionExplosionOrigin();
    explosion?.classList.add("explosion--active");
    scrollArrow?.classList.add("scroll-arrow--exploded");
    document.body.classList.add("is-dark");
  };

  const reverseExplosion = () => {
    if (!isExploded) return;
    isExploded = false;
    positionExplosionOrigin();
    explosion?.classList.remove("explosion--active");
    scrollArrow?.classList.remove("scroll-arrow--exploded");
    document.body.classList.remove("is-dark");
  };

  // Fases del scroll (fracción de la intro):
  // (fracciones de INTRO_VH = 5 pantallas)
  // 0.000 -> 0.231: el logo sube hasta salir y la flecha sube hasta la parte superior
  // 0.122 -> 0.245: el manifiesto aparece suavemente con opacidad
  // 0.163 -> 0.635: el manifiesto se entinta palabra por palabra; luego queda un rato completo
  // 0.580 -> 0.811: el círculo de la flecha se rellena y explota en negro
  // 0.811 -> 0.879: aparece PROYECTOS y los libros 3D (books.js)
  const applyScrollScene = (
    scrollProgress,
    introScale = 1,
    tiltX = 0,
    tiltY = 0,
    tiltShiftX = 0,
    tiltShiftY = 0
  ) => {
    const vh = window.innerHeight;
    const logoWidth = logo.offsetWidth || 300;

    const travelPhase = clamp(scrollProgress / 0.2312, 0, 1);
    const logoVisible = travelPhase < 1;
    logo.style.visibility = logoVisible ? "visible" : "hidden";

    if (logoVisible) {
      const logoExitDistance = vh * 0.42 + logoWidth * 0.72;
      const logoScrollY = -travelPhase * logoExitDistance;

      logo.style.transform = `translate3d(calc(-50% + ${tiltShiftX.toFixed(
        2
      )}px), calc(-50% + ${(tiltShiftY + logoScrollY).toFixed(
        2
      )}px), 0) perspective(900px) rotateX(${tiltX.toFixed(
        2
      )}deg) rotateY(${tiltY.toFixed(2)}deg) scale(${introScale.toFixed(4)})`;

      logoShadow.style.transform = `translate3d(${(-tiltShiftX * 1.6).toFixed(
        2
      )}px, ${(26 - tiltShiftY * 0.9).toFixed(2)}px, -24px)`;
    }

    if (scrollArrow) {
      const startTop = Math.min(
        Math.max(vh * 0.42 + logoWidth * 0.55 + 68, vh * 0.72),
        vh - 104
      );
      const dockedTop = clamp(vh * 0.045, 24, 44);
      const arrowTop = lerp(startTop, dockedTop, travelPhase);
      scrollArrow.style.transform = `translate3d(-50%, ${arrowTop.toFixed(
        2
      )}px, 0)`;
    }

    if (bio) {
      const bioOpacity = smoothstep(0.1224, 0.2448, scrollProgress);
      const bioOffset = (1 - bioOpacity) * 10;
      bio.style.opacity = bioOpacity.toFixed(3);
      bio.style.transform = `translate3d(0, ${bioOffset.toFixed(2)}px, 0)`;
      setInk(clamp((scrollProgress - 0.1632) / 0.472, 0, 1));
    }

    const fillProgress = clamp((scrollProgress - 0.58) / 0.2312, 0, 1);
    renderArrowFill(fillProgress);

    if (fillProgress >= 0.992) {
      triggerExplosion();
    } else if (scrollProgress < 0.764 && isExploded) {
      reverseExplosion();
    }

    if (projectsSection) {
      const projectsOpacity = isExploded
        ? smoothstep(0.8112, 0.8792, scrollProgress)
        : 0;
      projectsActive = projectsOpacity > 0.01;
      projectsSection.classList.toggle("projects-section--visible", projectsActive);
      projectsSection.style.opacity = projectsOpacity.toFixed(3);
    }
  };

  if (prefersReducedMotion) {
    logo.classList.remove("logo--intro");
    scrollArrow?.classList.remove("scroll-arrow--hidden");

    const syncReducedScroll = () => {
      applyScrollScene(getScrollProgress());
    };

    window.addEventListener("scroll", syncReducedScroll, { passive: true });
    window.addEventListener("resize", () => {
      syncReducedScroll();
      positionExplosionOrigin();
    });
    syncReducedScroll();
    positionExplosionOrigin();
    return;
  }

  // Palabras de la bio que reaccionan al cursor, como el grano del título PROYECTOS:
  // se engrosan (trazo, sin mover el resto del texto) y se apartan un poco.
  const measureWords = () => {
    for (const w of words) {
      const r = w.el.getBoundingClientRect(); // se descuenta lo que ya está apartada
      w.cx = r.left + r.width / 2 - (w.dx || 0);
      w.cy = r.top + r.height / 2 - (w.dy || 0);
    }
  };
  let wordsMeasured = false;
  let wordsRaf = null;
  const R = 150;
  const wordsFrame = () => {
    wordsRaf = null;
    const near = pointerX !== null && bio && parseFloat(bio.style.opacity || "0") > 0.05;
    if (near && !wordsMeasured) {
      measureWords();
      wordsMeasured = true;
    }
    let moving = false;
    for (const w of words) {
      let target = 0;
      let ux = 0;
      let uy = 0;
      if (near) {
        const dx = w.cx - pointerX;
        const dy = w.cy - pointerY;
        const d = Math.hypot(dx, dy);
        if (d < R) {
          target = Math.pow(1 - d / R, 2);
          ux = dx / (d || 1);
          uy = dy / (d || 1);
        }
      }
      const k = w.k + (target - w.k) * 0.18;
      if (Math.abs(k - w.k) < 0.002 && target === 0 && w.k < 0.002) {
        if (w.k !== 0) {
          w.k = 0;
          w.el.style.transform = "";
          w.el.style.webkitTextStroke = "";
        }
        continue;
      }
      moving = true;
      w.k = k;
      if (target > 0) {
        w.ux = ux;
        w.uy = uy;
      }
      w.dx = (w.ux || 0) * k * 7;
      w.dy = (w.uy || 0) * k * 7;
      w.el.style.transform = `translate3d(${w.dx.toFixed(2)}px, ${w.dy.toFixed(2)}px, 0)`;
      w.el.style.webkitTextStroke = `${(k * 0.9).toFixed(2)}px currentColor`;
    }
    if (moving) wordsRaf = requestAnimationFrame(wordsFrame);
  };
  const kickWords = () => {
    if (wordsRaf === null && words.length) wordsRaf = requestAnimationFrame(wordsFrame);
  };
  window.addEventListener("pointermove", kickWords);
  window.addEventListener("scroll", () => (wordsMeasured = false), { passive: true });
  window.addEventListener("resize", () => (wordsMeasured = false));
  document.addEventListener("mouseleave", kickWords);

  // El logo permanece centrado al inicio y se inclina en 3D mirando hacia el cursor
  const CONFIG = {
    ease: 0.12, // Suavidad de la inclinación al seguir el cursor
    scrollEase: 0.18, // Suavidad de la respuesta al scroll
    maxRotateX: 24, // Grados máximos de inclinación vertical
    maxRotateY: 24, // Grados máximos de inclinación horizontal
    maxShift: 14, // Desplazamiento sutil en píxeles sin salir del centro
    introHoldMs: 120, // Breve instante inicial con el logo cubriendo toda la pantalla
    introDuration: 1800, // Duración de la transición de escala hasta el tamaño final
    introShadowReveal: 0.45, // Progreso de la transición en el que aparece la sombra oscura
  };

  let targetNormX = 0;
  let targetNormY = 0;
  let currentNormX = 0;
  let currentNormY = 0;
  let targetScroll = getScrollProgress();
  let currentScroll = targetScroll;
  let rafId = null;

  const baseWidth = logo.offsetWidth || 300;
  const maxCornerDist = Math.hypot(
    window.innerWidth * 0.5,
    window.innerHeight * 0.6
  );
  const introStartScale = Math.max(
    36,
    (maxCornerDist / (baseWidth * 0.13)) * 1.15
  );

  let introActive = true;
  let introStartTime = null;
  let shadowRevealed = false;
  let arrowRevealed = false;

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const updateTargetFromPoint = (clientX, clientY) => {
    const centerX = window.innerWidth / 2 || 1;
    const centerY = window.innerHeight / 2 || 1;
    targetNormX = clamp((clientX - centerX) / centerX, -1, 1);
    targetNormY = clamp((clientY - centerY) / centerY, -1, 1);
    startAnimation();
  };

  const resetToCenter = () => {
    targetNormX = 0;
    targetNormY = 0;
    startAnimation();
  };

  const animate = (timestamp) => {
    let scale = 1;
    let tiltWeight = 1;

    if (introActive) {
      if (introStartTime === null) {
        introStartTime = timestamp;
      }

      const elapsed = timestamp - introStartTime;
      const transitionElapsed = Math.max(0, elapsed - CONFIG.introHoldMs);
      const progress = clamp(transitionElapsed / CONFIG.introDuration, 0, 1);
      const eased = easeOutCubic(progress);

      scale = Math.pow(introStartScale, 1 - eased);
      tiltWeight = smoothstep(0.65, 1, progress);

      if (!shadowRevealed && progress >= CONFIG.introShadowReveal) {
        shadowRevealed = true;
        logo.classList.remove("logo--intro");
      }

      if (!arrowRevealed && progress >= 0.72) {
        arrowRevealed = true;
        scrollArrow?.classList.remove("scroll-arrow--hidden");
      }

      if (progress >= 1) {
        introActive = false;
        scale = 1;
        tiltWeight = 1;
      }
    }

    const dx = targetNormX - currentNormX;
    const dy = targetNormY - currentNormY;

    currentNormX += dx * CONFIG.ease;
    currentNormY += dy * CONFIG.ease;

    const tiltSettled = Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001;
    if (tiltSettled) {
      currentNormX = targetNormX;
      currentNormY = targetNormY;
    }

    const dScroll = targetScroll - currentScroll;
    currentScroll += dScroll * CONFIG.scrollEase;

    const scrollSettled = Math.abs(dScroll) < 0.001;
    if (scrollSettled) {
      currentScroll = targetScroll;
    }

    const shiftX = currentNormX * CONFIG.maxShift * tiltWeight;
    const shiftY = currentNormY * CONFIG.maxShift * tiltWeight;
    const rotateY = currentNormX * CONFIG.maxRotateY * tiltWeight;
    const rotateX = -currentNormY * CONFIG.maxRotateX * tiltWeight;

    applyScrollScene(currentScroll, scale, rotateX, rotateY, shiftX, shiftY);

    if (!introActive && tiltSettled && scrollSettled) {
      rafId = null;
      return;
    }

    rafId = window.requestAnimationFrame(animate);
  };

  const startAnimation = () => {
    if (rafId === null) {
      rafId = window.requestAnimationFrame(animate);
    }
  };

  window.addEventListener("pointermove", (event) => {
    updateTargetFromPoint(event.clientX, event.clientY);
  });

  window.addEventListener(
    "scroll",
    () => {
      targetScroll = getScrollProgress();
      startAnimation();
    },
    { passive: true }
  );

  document.addEventListener("mouseleave", resetToCenter);
  window.addEventListener("blur", resetToCenter);
  window.addEventListener("resize", () => {
    resetToCenter();
    positionExplosionOrigin();
  });

  applyScrollScene(currentScroll, introStartScale);
  startAnimation();
})();
