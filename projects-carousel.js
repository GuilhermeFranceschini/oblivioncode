/* Carrossel de projetos: trilho nativo com scroll-snap + controles, autoplay e escala dinâmica.
   Sem JS o trilho continua rolável. Com "reduzir movimento" não há autoplay nem efeito de escala. */
(function () {
  "use strict";

  var AUTOPLAY_MS = 6000;

  document.querySelectorAll("[data-carousel]").forEach(function (root) {
    var track = root.querySelector(".projects-track");
    var slides = [].slice.call(track.children);
    var controls = root.querySelector(".projects-controls");
    var dotsBox = root.querySelector(".projects-dots");
    var counter = root.querySelector("[data-current]");
    var announce = root.querySelector("[data-announce]");
    var pauseBtn = root.querySelector("[data-pause]");
    var reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (slides.length < 2) return;

    var current = 0, timer = null, userPaused = false, hovering = false, focused = false, inView = false, raf = 0;
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var nameOf = function (s) { return s.querySelector("h3").textContent; };

    // Pontos (um por slide)
    var dots = slides.map(function (s, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "projects-dot";
      b.setAttribute("aria-label", "Ir para o projeto " + (i + 1) + ": " + nameOf(s));
      b.addEventListener("click", function () { goTo(i, true); });
      dotsBox.appendChild(b);
      return b;
    });
    controls.hidden = false;
    root.classList.add("is-ready");
    root.style.setProperty("--autoplay", AUTOPLAY_MS + "ms");

    function leftFor(i) {
      var s = slides[i];
      return s.offsetLeft - (track.clientWidth - s.offsetWidth) / 2;
    }

    function goTo(i, byUser) {
      var n = slides.length;
      i = ((i % n) + n) % n;
      track.scrollTo({ left: leftFor(i), behavior: reduceMq.matches ? "auto" : "smooth" });
      setCurrent(i, byUser);
      if (byUser) restart();
    }

    function setCurrent(i, byUser) {
      if (i === current && dots[i].hasAttribute("aria-current")) return;
      current = i;
      slides.forEach(function (s, k) { s.classList.toggle("is-active", k === i); });
      dots.forEach(function (d, k) { if (k === i) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current"); });
      counter.textContent = pad(i + 1);
      // Reinicia a barra de progresso do ponto ativo
      var active = dots[i]; active.style.animation = "none"; void active.offsetWidth; active.style.animation = "";
      // Só anuncia trocas feitas pela pessoa (o autoplay não fica falando sozinho)
      if (byUser) announce.textContent = "Projeto " + (i + 1) + " de " + slides.length + ": " + nameOf(slides[i]);
    }

    // Escala/opacidade/parallax por slide conforme a distância do centro
    function paint() {
      raf = 0;
      var mid = track.scrollLeft + track.clientWidth / 2;
      var best = 0, bestDist = Infinity;
      slides.forEach(function (s, k) {
        var d = (s.offsetLeft + s.offsetWidth / 2 - mid) / (s.offsetWidth + 24);
        var ad = Math.abs(d);
        if (ad < bestDist) { bestDist = ad; best = k; }
        if (!reduceMq.matches) {
          s.style.setProperty("--d", Math.max(-1.5, Math.min(1.5, d)).toFixed(3));
          s.style.setProperty("--p", Math.max(0, 1 - ad).toFixed(3));
        }
      });
      if (!dragging) setCurrent(best, false);
    }
    function schedule() { if (!raf) raf = requestAnimationFrame(paint); }
    track.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", function () { track.scrollLeft = leftFor(current); schedule(); });

    // Autoplay: pausa com mouse em cima, foco dentro, fora da tela, aba oculta ou pelo botão
    function canPlay() { return !reduceMq.matches && !userPaused && !hovering && !focused && inView && !document.hidden; }
    function sync() {
      clearTimeout(timer);
      var playing = canPlay();
      root.classList.toggle("is-playing", playing);
      root.classList.toggle("is-paused", userPaused);
      if (playing) timer = setTimeout(function () { goTo(current + 1, false); sync(); }, AUTOPLAY_MS);
    }
    function restart() { var d = dots[current]; d.style.animation = "none"; void d.offsetWidth; d.style.animation = ""; sync(); }

    pauseBtn.addEventListener("click", function () {
      userPaused = !userPaused;
      pauseBtn.setAttribute("aria-label", userPaused ? "Retomar troca automática" : "Pausar troca automática");
      sync();
    });
    root.addEventListener("mouseenter", function () { hovering = true; sync(); });
    root.addEventListener("mouseleave", function () { hovering = false; sync(); });
    root.addEventListener("focusin", function () { focused = true; sync(); });
    root.addEventListener("focusout", function (e) { if (!root.contains(e.relatedTarget)) { focused = false; sync(); } });
    document.addEventListener("visibilitychange", sync);
    function applyMotionPref() {
      root.classList.toggle("no-autoplay", reduceMq.matches);
      if (reduceMq.matches) slides.forEach(function (s) { s.style.removeProperty("--p"); s.style.removeProperty("--d"); });
      schedule(); sync();
    }
    reduceMq.addEventListener("change", applyMotionPref);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { inView = en[0].isIntersecting; sync(); }, { threshold: 0.35 }).observe(root);
    } else { inView = true; }

    root.querySelector("[data-prev]").addEventListener("click", function () { goTo(current - 1, true); });
    root.querySelector("[data-next]").addEventListener("click", function () { goTo(current + 1, true); });

    // Teclado: ← → em qualquer ponto do carrossel
    root.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      goTo(current + (e.key === "ArrowRight" ? 1 : -1), true);
    });

    // Foco por Tab num slide lateral: centraliza esse slide
    var pressing = false;
    track.addEventListener("pointerdown", function () { pressing = true; }, true);
    ["pointerup", "pointercancel"].forEach(function (t) {
      window.addEventListener(t, function () { setTimeout(function () { pressing = false; }, 0); });
    });
    track.addEventListener("focusin", function (e) {
      if (pressing) return; // foco vindo de clique: quem decide é o handler de click
      var i = slides.indexOf(e.target.closest(".project-slide"));
      if (i > -1 && i !== current) goTo(i, true);
    });

    // Clique num slide lateral leva até ele (o link "Ver site" só funciona no slide central)
    track.addEventListener("click", function (e) {
      pressing = false;
      if (moved) { e.preventDefault(); e.stopPropagation(); return; }
      var i = slides.indexOf(e.target.closest(".project-slide"));
      if (i > -1 && i !== current) { e.preventDefault(); goTo(i, true); }
    }, true);

    // Arrastar com o mouse (toque e trackpad já rolam nativamente)
    var dragging = false, moved = false, startX = 0, startLeft = 0;
    track.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      dragging = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
    });
    window.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 6) { moved = true; track.classList.add("is-dragging"); }
      if (moved) track.scrollLeft = startLeft - dx;
    });
    window.addEventListener("pointerup", function (e) {
      if (!dragging) return;
      dragging = false;
      if (!moved) return;
      track.classList.remove("is-dragging");
      var dx = e.clientX - startX, i = current;
      // Snap para o slide mais próximo; um puxão curto já passa para o vizinho
      paint();
      if (i === current && Math.abs(dx) > 60) i = current + (dx < 0 ? 1 : -1);
      else i = current;
      goTo(Math.max(0, Math.min(slides.length - 1, i)), true);
      setTimeout(function () { moved = false; }, 0);
    });

    applyMotionPref();
    track.scrollLeft = leftFor(0);
    setCurrent(0, false);
  });
})();
