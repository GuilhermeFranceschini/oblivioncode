/* Entrada em cascata (stagger) para os filhos de [data-reveal-stagger].
   - Cada item vai de translateY(18px)/opacity 0 para o lugar, uma única vez, ao entrar na tela.
   - Itens que entram juntos são ordenados pela posição visual (linha, depois coluna); o DOM não muda.
   - O atraso cresce 80 ms por item e para em 480 ms. Item que só aparece mais abaixo
     começa a própria sequência quando chega, sem esperar a fila inteira.
   - Itens adicionados depois (MutationObserver) entram do mesmo jeito; removidos deixam de ser observados.
   - O estado oculto só é aplicado pelo JS. Sem JS, com "reduzir movimento", sem IntersectionObserver
     ou se algo falhar, tudo fica visível. Foco por teclado dentro da lista revela tudo na hora.
   - window.staggerReveal.destroy() desmonta (e mostra tudo); .init() monta de novo. */
(function () {
  "use strict";
  if (window.staggerReveal) return;

  /* ===== AJUSTES =====================================================
     container  quem dispara a entrada (atributo no HTML)
     items      filhos animados, relativo ao contêiner (data-reveal-items sobrescreve)
     distance   deslocamento inicial em px
     duration   duração de cada item (ms)
     step       intervalo entre itens (ms)
     maxDelay   teto do atraso acumulado (ms)
     easing     curva da entrada
     rootMargin / threshold   quando um item conta como "na tela"
     =================================================================== */
  var CONFIG = {
    container: "[data-reveal-stagger]",
    items: ":scope > *",
    distance: 18,
    duration: 450,
    step: 80,
    maxDelay: 480,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    rootMargin: "0px 0px -8% 0px",
    threshold: 0.1
  };

  var PENDING = "reveal-pending";
  var reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  var io = null, mo = null, containers = [], queue = [], flushRaf = 0, running = [];

  function itemsOf(c) {
    try { return [].slice.call(c.querySelectorAll(c.getAttribute("data-reveal-items") || CONFIG.items)); }
    catch (e) { return [].slice.call(c.children); }
  }

  function show(el) {
    el.classList.remove(PENDING);
    if (io) io.unobserve(el);
  }

  function prepare(el) {
    if (el.dataset.revealed || el.classList.contains(PENDING)) return;
    el.classList.add(PENDING);
    io.observe(el);
  }

  // Revela um lote: ordem visual (topo, depois esquerda), atraso limitado
  function flush() {
    flushRaf = 0;
    var batch = queue.splice(0);
    batch.sort(function (a, b) {
      var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return Math.abs(ra.top - rb.top) > 4 ? ra.top - rb.top : ra.left - rb.left;
    });
    batch.forEach(function (el, i) {
      var delay = Math.min(i * CONFIG.step, CONFIG.maxDelay);
      el.dataset.revealed = "1";
      show(el);
      if (!el.animate) return;
      try {
        var anim = el.animate(
          [{ opacity: 0, transform: "translateY(" + CONFIG.distance + "px)" }, { opacity: 1, transform: "translateY(0)" }],
          { duration: CONFIG.duration, delay: delay, easing: CONFIG.easing, fill: "backwards" }
        );
        running.push(anim);
        anim.onfinish = anim.oncancel = function () { running.splice(running.indexOf(anim), 1); };
      } catch (e) { /* sem animação: o item já está visível */ }
    });
  }

  function onIntersect(entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting || en.target.dataset.revealed) return;
      io.unobserve(en.target);
      queue.push(en.target);
    });
    if (queue.length && !flushRaf) flushRaf = requestAnimationFrame(flush);
  }

  // Lista mudou: novos itens entram na fila de observação; removidos saem
  function onMutate(records) {
    records.forEach(function (r) {
      var c = r.target.closest ? r.target.closest(CONFIG.container) : null;
      if (c) itemsOf(c).forEach(prepare);
      [].forEach.call(r.removedNodes, function (n) {
        if (n.nodeType !== 1) return;
        io.unobserve(n);
        var q = queue.indexOf(n); if (q > -1) queue.splice(q, 1);
      });
    });
  }

  // Teclado/leitor de tela chegou à lista antes da animação: mostra tudo já
  function onFocusIn(e) {
    var c = e.currentTarget;
    itemsOf(c).forEach(function (el) { el.dataset.revealed = "1"; show(el); });
    running.slice().forEach(function (a) { if (c.contains(a.effect && a.effect.target)) a.finish(); });
  }

  function init() {
    if (io || reduceMq.matches || !("IntersectionObserver" in window)) return;
    try {
      containers = [].slice.call(document.querySelectorAll(CONFIG.container));
      if (!containers.length) return;
      io = new IntersectionObserver(onIntersect, { rootMargin: CONFIG.rootMargin, threshold: CONFIG.threshold });
      mo = new MutationObserver(onMutate);
      containers.forEach(function (c) {
        itemsOf(c).forEach(prepare);
        mo.observe(c, { childList: true });
        c.addEventListener("focusin", onFocusIn);
      });
    } catch (e) { destroy(); }
  }

  function destroy() {
    cancelAnimationFrame(flushRaf); flushRaf = 0; queue = [];
    running.slice().forEach(function (a) { a.finish(); }); running = [];
    if (io) { io.disconnect(); io = null; }
    if (mo) { mo.disconnect(); mo = null; }
    containers.forEach(function (c) {
      c.removeEventListener("focusin", onFocusIn);
      [].forEach.call(c.querySelectorAll("." + PENDING), function (el) { el.classList.remove(PENDING); });
    });
    containers = [];
  }

  function onMotionChange() { if (reduceMq.matches) destroy(); else init(); }
  function teardown(e) {
    if (e && e.persisted) return;
    destroy();
    reduceMq.removeEventListener("change", onMotionChange);
    window.removeEventListener("pagehide", teardown);
  }

  reduceMq.addEventListener("change", onMotionChange);
  window.addEventListener("pagehide", teardown);
  init();

  window.staggerReveal = { init: init, destroy: destroy, teardown: teardown, config: CONFIG };
})();
