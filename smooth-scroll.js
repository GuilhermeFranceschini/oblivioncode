/* Rolagem principal com inércia (Lenis) no documento (<html>).
   - Uma única instância (window.lenis); carregar o script duas vezes não cria outra.
   - Touch, teclado, foco e barra de rolagem continuam nativos; só a roda/trackpad ganha inércia.
   - "Reduzir movimento" ligado (inclusive se mudar com a página aberta) → instância destruída, rolagem nativa.
   - window.smoothScroll.destroy() / .init() para desmontar e remontar; pagehide limpa tudo. */
(function () {
  "use strict";

  var Lenis = window.Lenis, gsap = window.gsap, ST = window.ScrollTrigger;
  if (!Lenis || window.smoothScroll) return; // sem a lib ou já inicializado

  /* ===== AJUSTES =====================================================
     lerp            0.1   fração percorrida por quadro. Menor = desliza mais
                           (0.08 longo · 0.1 equilibrado · 0.12 curto). Evite < 0.06 ou > 0.15.
     wheelMultiplier 1     distância por "clique" da roda (0.8 a 1.2).
     anchorDuration  1.1   segundos de uma âncora (0.9 a 1.4).
     anchorEasing    expo.out: arranca rápido e freia aos poucos.
     prevent         áreas com rolagem própria que o Lenis não deve capturar.
     =================================================================== */
  var CONFIG = {
    lerp: 0.1,
    wheelMultiplier: 1,
    anchorDuration: 1.1,
    anchorEasing: function (t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); },
    prevent: ".menu-panel, [data-lenis-prevent], dialog, [aria-modal='true']"
  };

  var root = document.documentElement;
  var reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  var lenis = null, observer = null, rafId = 0;

  function tick(time) { lenis.raf(time * 1000); }          // gsap.ticker entrega segundos
  function rafLoop(t) { lenis.raf(t); rafId = requestAnimationFrame(rafLoop); }
  function syncMenu() { if (!lenis) return; if (root.classList.contains("menu-open")) lenis.stop(); else lenis.start(); }

  function init() {
    if (lenis || reduceMq.matches) return;
    lenis = new Lenis({
      lerp: CONFIG.lerp,
      wheelMultiplier: CONFIG.wheelMultiplier,
      smoothWheel: true,
      syncTouch: false,   // touch fica 100% nativo
      autoRaf: false,     // quem dirige é o ticker abaixo (evita dois loops)
      prevent: function (node) { return !!(node.closest && node.closest(CONFIG.prevent)); }
    });
    window.lenis = lenis;

    if (gsap && ST) {
      lenis.on("scroll", ST.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    } else {
      rafId = requestAnimationFrame(rafLoop);
    }

    // Menu mobile aberto (html.menu-open) → pausa a página
    observer = new MutationObserver(syncMenu);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    syncMenu();
    if (ST) ST.refresh();
  }

  function destroy() {
    if (!lenis) return;
    if (gsap && ST) { lenis.off && lenis.off("scroll", ST.update); gsap.ticker.remove(tick); gsap.ticker.lagSmoothing(500, 33); }
    cancelAnimationFrame(rafId); rafId = 0;
    if (observer) { observer.disconnect(); observer = null; }
    lenis.destroy();      // remove os listeners do Lenis e as classes .lenis do <html>
    lenis = null; window.lenis = null;
    if (ST) ST.refresh();
  }

  // Altura do cabeçalho fixo (o mesmo valor do scroll-padding-top do CSS)
  function headerOffset() {
    var h = parseFloat(getComputedStyle(root).scrollPaddingTop);
    return isNaN(h) ? 0 : h;
  }

  // Âncoras internas: com Lenis, mesma curva da rolagem; sem Lenis, o navegador cuida (scroll-padding)
  function onClick(e) {
    if (!lenis || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href");
    var target = id === "#" || id === "#top" ? root : document.getElementById(decodeURIComponent(id.slice(1)));
    if (!target) return;
    e.preventDefault();
    // Link do menu mobile: o menu acabou de fechar; retoma já, senão o start() do observer
    // (que roda depois deste clique) zeraria a animação em andamento
    if (!root.classList.contains("menu-open")) lenis.start();
    lenis.scrollTo(target === root ? 0 : target, {
      offset: target === root ? 0 : -headerOffset(),
      duration: CONFIG.anchorDuration,
      easing: CONFIG.anchorEasing,
      force: true,
      onComplete: function () {
        if (target === root) return;
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true }); // o próximo Tab parte da seção de destino
      }
    });
    if (history.pushState && id !== "#") history.pushState(null, "", id);
  }

  // Voltar/avançar e hash digitado: o navegador já posiciona; só zera a animação pendente
  // para o Lenis não "puxar" a página de volta ao alvo antigo
  function onHistory() {
    if (!lenis) return;
    lenis.stop(); syncMenu(); // stop() descarta o alvo pendente; syncMenu() retoma (ou mantém parado com o menu aberto)
  }

  function onMotionChange() { if (reduceMq.matches) destroy(); else init(); }
  function onLoad() { if (lenis) lenis.resize(); if (ST) ST.refresh(); } // fontes/imagens mudam a altura

  function teardown(e) {
    if (e && e.persisted) return; // página indo para o bfcache: mantém para quando voltar
    destroy();
    document.removeEventListener("click", onClick);
    window.removeEventListener("popstate", onHistory);
    window.removeEventListener("hashchange", onHistory);
    window.removeEventListener("load", onLoad);
    window.removeEventListener("pagehide", teardown);
    reduceMq.removeEventListener("change", onMotionChange);
  }

  document.addEventListener("click", onClick);
  window.addEventListener("popstate", onHistory);
  window.addEventListener("hashchange", onHistory);
  window.addEventListener("load", onLoad);
  window.addEventListener("pagehide", teardown);
  reduceMq.addEventListener("change", onMotionChange);

  if (gsap && ST) gsap.registerPlugin(ST);
  init();

  window.smoothScroll = { init: init, destroy: destroy, teardown: teardown, config: CONFIG };
})();
