/**
 * Parallax em camadas — Oblivion Code
 *
 * Marcação:
 *   <section data-parallax>                          ← contêiner (overflow: hidden)
 *     <div class="parallax-layer" data-parallax-layer="24" aria-hidden="true">…</div>
 *   </section>
 *
 * - data-parallax-layer = deslocamento MÁXIMO em px no eixo Y (ex.: 12, 24, 36).
 * - Progresso contínuo: 0 quando o topo da seção entra pela base da viewport,
 *   1 quando a base da seção sai pelo topo. Mapeado para -max … +max.
 * - Só camadas decorativas se movem (transform: translate3d). Texto/botões ficam estáveis.
 * - Scroll listener passivo apenas agenda 1 rAF por frame; nada de estado por pixel.
 * - Só seções visíveis (IntersectionObserver) são calculadas.
 * - prefers-reduced-motion: reduce → todas as camadas na posição base, sem listeners.
 * - Mobile (<= mobileBreakpoint): deslocamentos multiplicados por mobileFactor (0 desliga).
 * - initParallax() retorna destroy(): remove observers/listeners e reseta as camadas.
 */
(function (global) {
  "use strict";

  var DEFAULTS = {
    containerSelector: "[data-parallax]",
    layerSelector: "[data-parallax-layer]",
    mobileBreakpoint: 767,
    mobileFactor: 0.5
  };

  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }

  function onMQChange(mq, fn) {
    if (mq.addEventListener) mq.addEventListener("change", fn); else mq.addListener(fn);
    return function () {
      if (mq.removeEventListener) mq.removeEventListener("change", fn); else mq.removeListener(fn);
    };
  }

  function initParallax(options) {
    var cfg = Object.assign({}, DEFAULTS, options || {});
    var containers = Array.prototype.slice.call(document.querySelectorAll(cfg.containerSelector));
    if (!containers.length || !("IntersectionObserver" in global)) return function () {};

    var reduceMQ = global.matchMedia("(prefers-reduced-motion: reduce)");
    var mobileMQ = global.matchMedia("(max-width: " + cfg.mobileBreakpoint + "px)");

    var items = containers.map(function (el) {
      return {
        el: el,
        visible: false,
        layers: Array.prototype.slice.call(el.querySelectorAll(cfg.layerSelector)).map(function (layer) {
          return { el: layer, max: Math.abs(parseFloat(layer.getAttribute("data-parallax-layer")) || 0), last: null };
        })
      };
    });

    var enabled = false;
    var rafId = 0;
    var observer = null;

    function update() {
      rafId = 0;
      var vh = global.innerHeight || document.documentElement.clientHeight;
      var factor = mobileMQ.matches ? cfg.mobileFactor : 1;

      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (!item.visible) continue;
        var rect = item.el.getBoundingClientRect();
        var progress = clamp((vh - rect.top) / (vh + rect.height), 0, 1); // 0 → 1
        var t = progress * 2 - 1;                                           // -1 → 1

        for (var j = 0; j < item.layers.length; j++) {
          var layer = item.layers[j];
          var y = clamp(-t * layer.max * factor, -layer.max, layer.max);
          var rounded = Math.round(y * 10) / 10;
          if (rounded === layer.last) continue; // evita escrita desnecessária
          layer.last = rounded;
          layer.el.style.transform = "translate3d(0," + rounded + "px,0)";
        }
      }
    }

    function schedule() {
      if (!enabled || rafId) return;
      rafId = global.requestAnimationFrame(update);
    }

    function resetLayers() {
      items.forEach(function (item) {
        item.layers.forEach(function (layer) { layer.el.style.transform = ""; layer.last = null; });
      });
    }

    function enable() {
      if (enabled) return;
      enabled = true;
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          for (var i = 0; i < items.length; i++) {
            if (items[i].el === entry.target) { items[i].visible = entry.isIntersecting; break; }
          }
        });
        schedule();
      }, { rootMargin: "15% 0px 15% 0px" });
      items.forEach(function (item) { observer.observe(item.el); });
      global.addEventListener("scroll", schedule, { passive: true });
      global.addEventListener("resize", schedule, { passive: true });
      schedule();
    }

    function disable() {
      if (!enabled) return;
      enabled = false;
      if (rafId) { global.cancelAnimationFrame(rafId); rafId = 0; }
      if (observer) { observer.disconnect(); observer = null; }
      global.removeEventListener("scroll", schedule);
      global.removeEventListener("resize", schedule);
      items.forEach(function (item) { item.visible = false; });
      resetLayers();
    }

    function sync() {
      if (reduceMQ.matches || (mobileMQ.matches && cfg.mobileFactor === 0)) disable();
      else { enable(); items.forEach(function (it) { it.layers.forEach(function (l) { l.last = null; }); }); schedule(); }
    }

    var offReduce = onMQChange(reduceMQ, sync);
    var offMobile = onMQChange(mobileMQ, sync);
    sync();

    return function destroy() {
      offReduce();
      offMobile();
      disable();
    };
  }

  global.initParallax = initParallax;
})(window);
