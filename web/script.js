(() => {
  const logo = document.getElementById("logo");
  const cursor = document.getElementById("cursor");
  const bio = document.getElementById("bio");
  const scrollArrow = document.getElementById("scroll-arrow");
  const arrowCircle = document.getElementById("arrow-circle");
  const arrowFillRect = document.getElementById("arrow-fill-rect");
  const explosion = document.getElementById("explosion");
  const projectsSection = document.getElementById("projects-section");
  const galaxyElements = Array.from(document.querySelectorAll(".galaxy__item"));

  const finePointerQuery = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
  );

  let lastDownTime = 0;
  let releaseTimer = null;
  let pointerX = null;
  let pointerY = null;

  const moveCursor = (clientX, clientY) => {
    if (!cursor || !finePointerQuery.matches) return;
    cursor.style.transform = `translate3d(${clientX}px, ${clientY}px, 0) translate3d(-50%, -50%, 0)`;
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

  window.addEventListener("pointerup", deactivateCursorGlow);
  window.addEventListener("pointercancel", deactivateCursorGlow);
  document.addEventListener("mouseleave", hideCursor);
  window.addEventListener("blur", hideCursor);

  if (!logo) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (edge0, edge1, x) => {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Estado orbital, atracción magnética y arrastre libre sobre la mesa
  const galaxyItems = galaxyElements.map((el, index) => ({
    el,
    axPct: parseFloat(el.dataset.ax || "0"),
    ayPct: parseFloat(el.dataset.ay || "0"),
    depth: parseFloat(el.dataset.depth || "0.8"),
    phase: parseFloat(el.dataset.phase || String(index)),
    speedX: 0.42 + (index % 4) * 0.11,
    speedY: 0.36 + ((index + 2) % 4) * 0.1,
    dragX: 0,
    dragY: 0,
    pullX: 0,
    pullY: 0,
    scale: 1,
  }));

  let draggedItem = null;
  let dragPointerId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragOriginX = 0;
  let dragOriginY = 0;

  const clampDragToViewport = (item, nextDragX, nextDragY) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const halfW = (item.el.offsetWidth || 100) / 2;
    const halfH = (item.el.offsetHeight || 100) / 2;
    const baseX = (item.axPct / 100) * vw;
    const baseY = (item.ayPct / 100) * vh;

    const minX = -vw * 0.5 + halfW + 12 - baseX;
    const maxX = vw * 0.5 - halfW - 12 - baseX;
    const minY = -vh * 0.5 + halfH + 12 - baseY;
    const maxY = vh * 0.5 - halfH - 12 - baseY;

    return {
      x: clamp(nextDragX, minX, maxX),
      y: clamp(nextDragY, minY, maxY),
    };
  };

  const positionStaticGalaxy = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    for (const item of galaxyItems) {
      const baseX = (item.axPct / 100) * vw + item.dragX;
      const baseY = (item.ayPct / 100) * vh + item.dragY;
      const scale = draggedItem === item ? 1.08 : 1;
      item.el.style.transform = `translate3d(calc(-50% + ${baseX.toFixed(
        2
      )}px), calc(-50% + ${baseY.toFixed(2)}px), 0) scale(${scale})`;
    }
  };

  const endDrag = () => {
    if (!draggedItem) return;
    draggedItem.el.classList.remove("galaxy__item--dragging");
    if (
      dragPointerId !== null &&
      typeof draggedItem.el.hasPointerCapture === "function" &&
      draggedItem.el.hasPointerCapture(dragPointerId)
    ) {
      draggedItem.el.releasePointerCapture(dragPointerId);
    }
    draggedItem = null;
    dragPointerId = null;
  };

  for (const item of galaxyItems) {
    item.el.addEventListener("pointerdown", (event) => {
      if (!projectsActive) return;
      event.preventDefault();
      draggedItem = item;
      dragPointerId = event.pointerId;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      dragOriginX = item.dragX;
      dragOriginY = item.dragY;
      item.el.classList.add("galaxy__item--dragging");
      if (typeof item.el.setPointerCapture === "function") {
        item.el.setPointerCapture(event.pointerId);
      }
      if (prefersReducedMotion) {
        positionStaticGalaxy();
      } else {
        startAnimation();
      }
    });
  }

  window.addEventListener("pointermove", (event) => {
    if (!draggedItem) return;
    const dx = event.clientX - dragStartX;
    const dy = event.clientY - dragStartY;
    const clamped = clampDragToViewport(
      draggedItem,
      dragOriginX + dx,
      dragOriginY + dy
    );
    draggedItem.dragX = clamped.x;
    draggedItem.dragY = clamped.y;
    if (prefersReducedMotion) {
      positionStaticGalaxy();
    }
  });

  window.addEventListener("pointerup", () => {
    if (draggedItem) {
      endDrag();
      if (prefersReducedMotion) positionStaticGalaxy();
    }
  });
  window.addEventListener("pointercancel", () => {
    if (draggedItem) {
      endDrag();
      if (prefersReducedMotion) positionStaticGalaxy();
    }
  });
  window.addEventListener("blur", endDrag);

  const updateGalaxy = (timeSec) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const centerX = vw * 0.5;
    const centerY = vh * 0.5;
    const magnetRadius = clamp(Math.min(vw, vh) * 0.55, 240, 440);

    for (const item of galaxyItems) {
      const axisX = (item.axPct / 100) * vw + item.dragX;
      const axisY = (item.ayPct / 100) * vh + item.dragY;
      const isDragging = draggedItem === item;

      // Mientras se arrastra, responde directo a la mano sin flotación ni rebote magnético
      const floatX = isDragging
        ? 0
        : Math.sin(timeSec * item.speedX + item.phase) * 9 * item.depth;
      const floatY = isDragging
        ? 0
        : Math.cos(timeSec * item.speedY + item.phase * 1.3) * 11 * item.depth;

      let targetPullX = 0;
      let targetPullY = 0;
      let targetScale = isDragging ? 1.08 : 1;

      if (!isDragging && pointerX !== null && pointerY !== null) {
        const anchorScreenX = centerX + axisX;
        const anchorScreenY = centerY + axisY;
        const dx = pointerX - anchorScreenX;
        const dy = pointerY - anchorScreenY;
        const dist = Math.hypot(dx, dy);

        if (dist < magnetRadius && dist > 0.001) {
          const proximity = 1 - dist / magnetRadius;
          const strength = Math.pow(proximity, 1.35);
          // Mayor seguimiento alrededor de su eje sin perder el anclaje en la mesa
          const maxPull = 54 * item.depth;
          const pullAmount = strength * maxPull;
          targetPullX = (dx / dist) * pullAmount;
          targetPullY = (dy / dist) * pullAmount;

          if (dist < 84) {
            targetScale = 1.06;
          }
        } else if (dist <= 0.001) {
          targetScale = 1.06;
        }
      }

      const pullLerp = isDragging ? 0.25 : 0.11;
      item.pullX += (targetPullX - item.pullX) * pullLerp;
      item.pullY += (targetPullY - item.pullY) * pullLerp;
      item.scale += (targetScale - item.scale) * 0.14;

      const finalX = axisX + floatX + item.pullX;
      const finalY = axisY + floatY + item.pullY;

      item.el.style.transform = `translate3d(calc(-50% + ${finalX.toFixed(
        2
      )}px), calc(-50% + ${finalY.toFixed(
        2
      )}px), 0) scale(${item.scale.toFixed(3)})`;
    }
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

  const getScrollProgress = () => {
    const maxScroll =
      document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) return 0;
    return clamp(window.scrollY / maxScroll, 0, 1);
  };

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
    endDrag();
    positionExplosionOrigin();
    explosion?.classList.remove("explosion--active");
    scrollArrow?.classList.remove("scroll-arrow--exploded");
    document.body.classList.remove("is-dark");
  };

  // Fases del scroll:
  // 0.00 -> 0.34: el logo sube hasta salir y la flecha sube hasta la parte superior
  // 0.18 -> 0.36: el texto aparece suavemente con opacidad
  // 0.38 -> 0.72: el círculo de la flecha se rellena y explota en negro
  // 0.72 -> 0.82: aparece rápidamente PROYECTOS en blanco puro y la galaxia arrastrable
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

    const travelPhase = clamp(scrollProgress / 0.34, 0, 1);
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
      const bioOpacity = smoothstep(0.18, 0.36, scrollProgress);
      const bioOffset = (1 - bioOpacity) * 10;
      bio.style.opacity = bioOpacity.toFixed(3);
      bio.style.transform = `translate3d(0, ${bioOffset.toFixed(2)}px, 0)`;
    }

    const fillProgress = clamp((scrollProgress - 0.38) / 0.34, 0, 1);
    renderArrowFill(fillProgress);

    if (fillProgress >= 0.992) {
      triggerExplosion();
    } else if (scrollProgress < 0.65 && isExploded) {
      reverseExplosion();
    }

    if (projectsSection) {
      const projectsOpacity = isExploded
        ? smoothstep(0.72, 0.82, scrollProgress)
        : 0;
      projectsActive = projectsOpacity > 0.01;
      projectsSection.classList.toggle("projects-section--visible", projectsActive);
      projectsSection.style.opacity = projectsOpacity.toFixed(3);
    }
  };

  if (prefersReducedMotion) {
    logo.classList.remove("logo--intro");
    scrollArrow?.classList.remove("scroll-arrow--hidden");
    positionStaticGalaxy();

    const syncReducedScroll = () => {
      applyScrollScene(getScrollProgress());
    };

    window.addEventListener("scroll", syncReducedScroll, { passive: true });
    window.addEventListener("resize", () => {
      syncReducedScroll();
      positionStaticGalaxy();
      positionExplosionOrigin();
    });
    syncReducedScroll();
    positionExplosionOrigin();
    return;
  }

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

    if (projectsActive) {
      updateGalaxy(timestamp * 0.001);
    }

    // La galaxia sigue flotando suavemente mientras esté visible en pantalla
    if (!introActive && tiltSettled && scrollSettled && !projectsActive) {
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
