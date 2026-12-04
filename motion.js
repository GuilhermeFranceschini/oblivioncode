/**
 * Motion — Oblivion Code
 * 1) Magnetic button   → [data-magnetic]   (move só o .btn-inner; a área de clique fica parada)
 * 2) Zoom de entrada   → [data-zoom-in]     (scale .92→1 + opacity 0→1, 550ms, uma vez a 20% visível)
 *
 * Ambos retornam destroy() para remover listeners, observers e frames pendentes.
 */
(function (global) {
  "use strict";

  var reduceMQ = global.matchMedia("(prefers-reduced-motion: reduce)");
  // Efeito magnético só com mouse preciso e hover real (exclui touch / caneta grosseira).
  var finePointerMQ = global.matchMedia("(hover: hover) and (pointer: fine)");

  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }

  /* =====================================================
     1) MAGNETIC BUTTON
     ===================================================== */
  function initMagnetic(options) {
    var cfg = Object.assign({
      selector: "[data-magnetic]",
      innerSelector: ".btn-inner",
      radius: 80,      // px além da borda do botão onde o ímã começa a agir
      strength: 0.35,  // fração da distância cursor→centro aplicada ao deslocamento
      max: 8,          // px máximos por eixo
      stiffness: 0.18, // retorno: maior = volta mais rápido (0.1–0.3)
      damping: 0.72    // amortecimento: menor = menos oscilação (0.6–0.85)
    }, options || {});

    var items = Array.prototype.slice.call(document.querySelectorAll(cfg.selector)).map(function (btn) {
      return { btn: btn, inner: btn.querySelector(cfg.innerSelector), x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    }).filter(function (it) { return it.inner; });

    var rafId = 0;
    var active = false;
    var pointer = null;

    function computeTargets() {
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        it.tx = 0; it.ty = 0;
        if (!pointer) continue;
        var r = it.btn.getBoundingClientRect(); // geometria do botão (não do inner) → alvo estável
        var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var dx = pointer.x - cx, dy = pointer.y - cy;
        var inX = Math.abs(dx) < r.width / 2 + cfg.radius;
        var inY = Math.abs(dy) < r.height / 2 + cfg.radius;
        if (inX && inY) {
          it.tx = clamp(dx * cfg.strength, -cfg.max, cfg.max);
          it.ty = clamp(dy * cfg.strength, -cfg.max, cfg.max);
        }
      }
    }

    function tick() {
      rafId = 0;
      computeTargets();
      var moving = false;
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        // mola amortecida: converge sem oscilar indefinidamente
        it.vx = (it.vx + (it.tx - it.x) * cfg.stiffness) * cfg.damping;
        it.vy = (it.vy + (it.ty - it.y) * cfg.stiffness) * cfg.damping;
        it.x += it.vx; it.y += it.vy;
        if (Math.abs(it.tx - it.x) < 0.05 && Math.abs(it.vx) < 0.05 &&
            Math.abs(it.ty - it.y) < 0.05 && Math.abs(it.vy) < 0.05) {
          it.x = it.tx; it.y = it.ty; it.vx = it.vy = 0;
        } else {
          moving = true;
        }
        it.inner.style.transform = (it.x || it.y)
          ? "translate3d(" + it.x.toFixed(2) + "px," + it.y.toFixed(2) + "px,0)"
          : "";
      }
      if (moving) rafId = global.requestAnimationFrame(tick);
    }

    function schedule() { if (!rafId) rafId = global.requestAnimationFrame(tick); }

    function onMove(e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      pointer = { x: e.clientX, y: e.clientY };
      schedule();
    }
    function onLeave() { pointer = null; schedule(); }

    function enable() {
      if (active) return;
      active = true;
      global.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      global.addEventListener("blur", onLeave);
      global.addEventListener("scroll", onLeave, { passive: true });
    }
    function disable() {
      if (!active) return;
      active = false;
      global.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      global.removeEventListener("blur", onLeave);
      global.removeEventListener("scroll", onLeave);
      if (rafId) { global.cancelAnimationFrame(rafId); rafId = 0; }
      pointer = null;
      items.forEach(function (it) { it.x = it.y = it.vx = it.vy = it.tx = it.ty = 0; it.inner.style.transform = ""; });
    }
    function sync() { (finePointerMQ.matches && !reduceMQ.matches) ? enable() : disable(); }

    finePointerMQ.addEventListener("change", sync);
    reduceMQ.addEventListener("change", sync);
    sync();

    return function destroy() {
      finePointerMQ.removeEventListener("change", sync);
      reduceMQ.removeEventListener("change", sync);
      disable();
    };
  }

  /* =====================================================
     2) ZOOM DE ENTRADA
     O estado oculto só existe sob html.js-zoom (classe posta por JS).
     Sem JS / sem IntersectionObserver / movimento reduzido → conteúdo visível.
     ===================================================== */
  function initZoomIn(options) {
    var cfg = Object.assign({
      selector: "[data-zoom-in]",
      groupSelector: "[data-zoom-group]",
      threshold: 0.2,  // 20% visível
      stagger: 60,     // ms entre itens de um mesmo grupo
      maxDelay: 240    // teto do atraso acumulado
    }, options || {});

    var root = document.documentElement;
    var els = Array.prototype.slice.call(document.querySelectorAll(cfg.selector));
    if (!els.length || !("IntersectionObserver" in global) || reduceMQ.matches) {
      return function () {};
    }

    // atraso por posição dentro do grupo, limitado a maxDelay
    els.forEach(function (el) {
      var group = el.closest(cfg.groupSelector);
      if (!group) return;
      var siblings = Array.prototype.slice.call(group.querySelectorAll(cfg.selector));
      var i = siblings.indexOf(el);
      el.style.setProperty("--zoom-delay", Math.min(i * cfg.stagger, cfg.maxDelay) + "ms");
    });

    root.classList.add("js-zoom");

    // Rede de segurança: se algo travar, revela tudo após 3s.
    var failsafe = global.setTimeout(revealAll, 3000);
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target); // dispara uma única vez
      });
      global.clearTimeout(failsafe);
    }, { threshold: cfg.threshold });

    els.forEach(function (el) { observer.observe(el); });

    function revealAll() { els.forEach(function (el) { el.classList.add("is-in"); }); }
    function onReduce() { if (reduceMQ.matches) { revealAll(); destroy(); } }
    reduceMQ.addEventListener("change", onReduce);

    function destroy() {
      global.clearTimeout(failsafe);
      observer.disconnect();
      reduceMQ.removeEventListener("change", onReduce);
      revealAll();
    }
    return destroy;
  }

  global.initMagnetic = initMagnetic;
  global.initZoomIn = initZoomIn;
})(window);
