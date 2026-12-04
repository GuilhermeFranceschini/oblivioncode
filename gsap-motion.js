/* Motion GSAP — Oblivion Code
   Tipografia cinética da hero e dos títulos de seção + contagem dos números.
   Aprimoramento progressivo: o HTML já nasce legível. O estado oculto só existe sob
   html.js-motion (posto por um script no <head>) e é retirado aqui assim que o GSAP
   assume — ou pelo failsafe do <head> se este arquivo/CDN falhar.
   Cards [data-zoom-in] continuam com motion.js; aqui não se toca neles. */
(function () {
  "use strict";
  var root = document.documentElement;
  var gsap = window.gsap;
  var ST = window.ScrollTrigger;
  function release() { root.classList.remove("js-motion"); }

  if (!gsap || !ST || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { release(); return; }
  gsap.registerPlugin(ST);
  var EASE = window.CustomEase ? "main" : "power3.out"; // "main" é criado em main.js

  /* Quebra o texto em palavras mascaradas (.split-word > .split-inner), preservando
     elementos internos como .text-gradient. O leitor de tela lê o texto original via aria-label. */
  function splitWords(el) {
    if (el.dataset.split) return el.querySelectorAll(".split-inner");
    el.dataset.split = "1";
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());

    function walk(node, parent) {
      [].slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { parent.appendChild(document.createTextNode(" ")); return; }
            var w = document.createElement("span"); w.className = "split-word";
            var i = document.createElement("span"); i.className = "split-inner"; i.textContent = part;
            w.appendChild(i); parent.appendChild(w);
          });
        } else if (child.nodeType === 1) {
          var clone = child.cloneNode(false);
          parent.appendChild(clone);
          walk(child, clone);
        }
      });
    }
    var frag = document.createElement("span");
    frag.setAttribute("aria-hidden", "true");
    walk(el, frag);
    el.textContent = "";
    el.appendChild(frag);
    return el.querySelectorAll(".split-inner");
  }

  /* background-clip:text não alcança filhos com transform: cada palavra de um .text-gradient
     recebe a sua fatia do mesmo degradê (tamanho = frase inteira, posição = deslocamento da palavra),
     reproduzindo o desenho original, inclusive quando a frase quebra linha. */
  function sliceGradients(scope) {
    scope.querySelectorAll(".text-gradient").forEach(function (g) {
      var inners = g.querySelectorAll(".split-inner");
      if (!inners.length) return;
      g.classList.add("is-split");
      var space = parseFloat(getComputedStyle(g).fontSize) * 0.26;
      var widths = [].map.call(inners, function (i) { return i.offsetWidth; }); // largura de layout, ignora o transform
      var total = widths.reduce(function (a, b) { return a + b; }, 0) + space * (widths.length - 1);
      var x = 0;
      [].forEach.call(inners, function (i, n) {
        i.style.backgroundSize = total + "px 100%";
        i.style.backgroundPosition = -x + "px 0";
        x += widths[n] + space;
      });
    });
  }

  /* Contagem: "+10" → 0…10 com prefixo; "90%" → 0…90%; "< 2h" → 0…2h. Termina no texto original. */
  function countUp(dd) {
    var original = dd.textContent;
    var m = original.match(/^(\D*?)(\d+)(.*)$/);
    if (!m) return null;
    var obj = { v: 0 }, end = +m[2];
    dd.textContent = m[1] + "0" + m[3];
    return gsap.to(obj, {
      v: end, duration: Math.min(1.6, 0.6 + end * 0.012), ease: "power2.out",
      onUpdate: function () { dd.textContent = m[1] + Math.round(obj.v) + m[3]; },
      onComplete: function () { dd.textContent = original; }
    });
  }

  var mm = gsap.matchMedia();
  mm.add({ motion: "(prefers-reduced-motion: no-preference)" }, function () {
    /* ---------- HERO ---------- */
    var hero = document.querySelector(".hero");
    if (hero) {
      var h1 = hero.querySelector("h1");
      var words = h1 ? splitWords(h1) : [];
      if (h1) {
        sliceGradients(h1);
        var reslice = function () { sliceGradients(h1); };
        window.addEventListener("resize", reslice);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(reslice);
      }
      var q = function (s) { return hero.querySelectorAll(s); };
      var stats = q(".stats > div");

      gsap.set(words, { yPercent: 110, rotate: 4 });
      gsap.set(q(".eyebrow, .lead, .hero-ctas > *, .hero-trust li"), { autoAlpha: 0, y: 18 });
      gsap.set(stats, { autoAlpha: 0, y: 24 });
      // Camadas do palco: palavra gigante, personagem e painel de vidro
      var word = hero.querySelector(".hero-word"), figure = hero.querySelector(".hero-figure-img");
      var panels = q(".hero-copy, .stats");
      // A palavra é centralizada em xPercent (relativo): o GSAP converteria o "translate: -50%"
      // do CSS em pixels fixos, e ela sairia do meio ao redimensionar a tela.
      // O personagem anima só a imagem de dentro; o <figure> fica centrado pelo CSS.
      gsap.set(word, { x: 0, xPercent: -50 });
      gsap.set(word, { autoAlpha: 0, scale: 1.08 });
      gsap.set(figure, { autoAlpha: 0, yPercent: 8 });
      gsap.set(panels, { autoAlpha: 0, y: 28 });
      release();

      var tl = gsap.timeline({ defaults: { ease: EASE }, delay: 0.15 });
      tl.to(word, { autoAlpha: 1, scale: 1, duration: 1.4 })
        .to(figure, { autoAlpha: 1, yPercent: 0, duration: 1.2 }, "-=1.1")
        .to(panels, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.12 }, "-=0.7")
        .to(q(".eyebrow"), { autoAlpha: 1, y: 0, duration: 0.6 }, "-=0.5")
        .to(words, { yPercent: 0, rotate: 0, duration: 0.9, stagger: 0.055 }, "-=0.35")
        .to(q(".lead"), { autoAlpha: 1, y: 0, duration: 0.7 }, "-=0.55")
        .to(q(".hero-ctas > *"), { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08 }, "-=0.45")
        .to(q(".hero-trust li"), { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.06 }, "-=0.4")
        .to(stats, {
          autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08,
          onStart: function () { if (!document.hidden) q(".stats dd").forEach(function (dd) { countUp(dd); }); }
        }, "-=0.3");
      // Aba aberta em segundo plano: o navegador congela o requestAnimationFrame e a hero
      // ficaria oculta até a aba ganhar foco. Nesse caso ela já aparece pronta.
      if (document.hidden) tl.progress(1);

    }

    /* ---------- TÍTULOS DE SEÇÃO ---------- */
    document.querySelectorAll(".section .section-head, .section .cta-copy").forEach(function (head) {
      var kicker = head.querySelector(".kicker");
      var h2 = head.querySelector("h2");
      var sub = head.querySelector(".section-sub");
      var w = h2 ? splitWords(h2) : [];

      var tl = gsap.timeline({
        defaults: { ease: EASE },
        scrollTrigger: { trigger: head, start: "top 85%", toggleActions: "play none none none" }
      });
      if (kicker) tl.from(kicker, { autoAlpha: 0, letterSpacing: "0.42em", duration: 0.9 });
      if (w.length) tl.from(w, { yPercent: 110, rotate: 3, duration: 0.85, stagger: 0.04 }, kicker ? "-=0.6" : 0);
      if (sub) tl.from(sub, { autoAlpha: 0, y: 16, duration: 0.7 }, "-=0.55");
    });

    var cleanups = [];
    function on(el, type, fn) { el.addEventListener(type, fn); cleanups.push(function () { el.removeEventListener(type, fn); }); }

    /* ---------- HERO: profundidade em camadas ao rolar ----------
       Cada bloco recua numa velocidade diferente (yPercent, para não brigar com o y da entrada). */
    if (hero) {
      // Palco: só a palavra afunda devagar. O personagem fica parado ao rolar
      // (o parallax dele brigava com o yPercent da entrada e o fazia escorregar sozinho)
      [[".hero-word", 18, 0.6]].forEach(function (layer) {
        var t = hero.querySelector(layer[0]);
        if (!t) return;
        gsap.to(t, {
          yPercent: layer[1], ease: "none",
          scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: layer[2] }
        });
      });
      // Painéis de vidro ficam parados e 100% visíveis (sem fade nem deslocamento ao rolar)
    }

    /* ---------- ÍCONES DESENHADOS ----------
       pathLength=1 normaliza qualquer forma (path, rect, circle): o traço é "desenhado" de 0 a 1. */
    function drawIcon(svg) {
      var shapes = svg ? svg.querySelectorAll("path, rect, circle, line, polyline") : [];
      [].forEach.call(shapes, function (s) { s.setAttribute("pathLength", "1"); });
      return gsap.fromTo(shapes,
        { strokeDasharray: 1, strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 1.1, ease: "power2.inOut", stagger: 0.12,
          onComplete: function () { gsap.set(shapes, { clearProps: "strokeDasharray,strokeDashoffset" }); } });
    }

    /* ---------- DORES → SOLUÇÃO ----------
       Ícone se desenha, depois o painel "Como resolvemos" abre como uma cortina na direção
       do layout (lateral no desktop, de cima para baixo no mobile) e o texto sobe. */
    document.querySelectorAll(".pain-card").forEach(function (card) {
      var fix = card.querySelector(".fix");
      var row = getComputedStyle(card).flexDirection === "row";
      var tl = gsap.timeline({ defaults: { ease: EASE }, scrollTrigger: { trigger: card, start: "top 80%", toggleActions: "play none none none" } });
      tl.add(drawIcon(card.querySelector(".pain svg")), 0.15);
      if (fix) {
        tl.fromTo(fix, { clipPath: row ? "inset(0% 100% 0% 0%)" : "inset(0% 0% 100% 0%)" },
                       { clipPath: "inset(0% 0% 0% 0%)", duration: 1, clearProps: "clipPath" }, 0.35)
          .from(fix.querySelector(".fix-label"), { autoAlpha: 0, letterSpacing: "0.4em", duration: 0.8 }, 0.6)
          .from(fix.querySelector("p"), { autoAlpha: 0, y: 14, duration: 0.7 }, 0.75);
      }
    });

    /* ---------- SERVIÇOS ----------
       Entrada: ícone desenhado + itens da lista em cascata.
       Ponteiro fino: inclinação 3D que segue o cursor (quickTo = sem criar tweens a cada mousemove). */
    var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    document.querySelectorAll(".service-card").forEach(function (card) {
      var tl = gsap.timeline({ defaults: { ease: EASE }, scrollTrigger: { trigger: card, start: "top 80%", toggleActions: "play none none none" } });
      tl.add(drawIcon(card.querySelector(".service-icon svg")), 0.1)
        .from(card.querySelectorAll(".check-list li"), { autoAlpha: 0, x: -14, duration: 0.55, stagger: 0.07 }, 0.3);

      if (!fine) return;
      // O GSAP passa a controlar o transform (inclusive o -2px do hover); o CSS fica só com a borda
      card.style.transition = "border-color .25s";
      gsap.set(card, { transformPerspective: 900 });
      var rx = gsap.quickTo(card, "rotationX", { duration: 0.6, ease: "power3.out" });
      var ry = gsap.quickTo(card, "rotationY", { duration: 0.6, ease: "power3.out" });
      var ty = gsap.quickTo(card, "y", { duration: 0.6, ease: "power3.out" });
      on(card, "pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        ry(px * 7); rx(-py * 7); ty(-2);
      });
      on(card, "pointerleave", function () { rx(0); ry(0); ty(0); });
    });

    /* ---------- PROCESSO: linha do tempo ligada à rolagem ----------
       Conforme a lista passa pela tela, cada número acende em sequência e o conector
       até a próxima etapa se estende (via --link no ::after). Volta ao rolar para cima. */
    var stepsList = document.querySelector(".steps");
    if (stepsList) {
      var steps = stepsList.querySelectorAll(".step");
      var tlSteps = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: stepsList, start: "top 75%", end: "bottom 55%", scrub: 0.6 }
      });
      [].forEach.call(steps, function (step, i) {
        var num = step.querySelector(".step-num");
        gsap.set(step, { "--link": 0 });
        if (num) {
          tlSteps.to(num, {
            backgroundColor: "rgba(139,92,246,.38)", borderColor: "rgba(180,156,255,.75)", color: "#fff",
            boxShadow: "0 0 28px -6px rgba(139,92,246,.75)", scale: 1.08, duration: 0.6
          }, i)
            .to(num, { scale: 1, duration: 0.4 }, i + 0.6);
        }
        tlSteps.to(step, { "--link": 1, duration: 1 }, i + 0.2);
      });
    }

    /* ---------- FAQ: abertura suave ----------
       Mantém <details>/<summary> nativos (teclado, leitor de tela, busca da página);
       só intercepta o clique para animar a altura antes de fechar e depois de abrir. */
    document.querySelectorAll(".faq-list details").forEach(function (d) {
      var summary = d.querySelector("summary");
      var body = d.querySelector("p");
      if (!summary || !body) return;
      on(summary, "click", function (e) {
        e.preventDefault();
        gsap.killTweensOf(body);
        if (!d.open) {
          d.open = true;
          gsap.fromTo(body, { height: 0, paddingBottom: 0, autoAlpha: 0, y: -6, overflow: "hidden" },
            { height: "auto", paddingBottom: 24, autoAlpha: 1, y: 0, duration: 0.55, ease: EASE, clearProps: "all" });
        } else {
          gsap.to(body, { height: 0, paddingBottom: 0, autoAlpha: 0, y: -6, overflow: "hidden", duration: 0.4, ease: "power2.in",
            onComplete: function () { d.open = false; gsap.set(body, { clearProps: "all" }); } });
        }
      });
    });

    /* ---------- INÉRCIA DA ROLAGEM ----------
       As grades se inclinam levemente na direção e na força da rolagem e voltam ao repouso.
       Limitado a ±2.5° para nunca prejudicar a leitura. */
    var grids = document.querySelectorAll(".pain-grid, .service-grid, .steps");
    if (grids.length) {
      var proxy = { skew: 0 };
      var setSkew = gsap.quickSetter(grids, "skewY", "deg");
      var clampSkew = gsap.utils.clamp(-2.5, 2.5);
      ST.create({
        onUpdate: function (self) {
          var s = clampSkew(self.getVelocity() / -500);
          if (Math.abs(s) > Math.abs(proxy.skew)) {
            proxy.skew = s;
            gsap.to(proxy, { skew: 0, duration: 0.8, ease: "power3.out", overwrite: true,
              onUpdate: function () { setSkew(proxy.skew); } });
          }
        }
      });
      gsap.set(grids, { transformOrigin: "50% 50%", force3D: true });
    }

    return function () {
      cleanups.forEach(function (fn) { fn(); });
      document.querySelectorAll(".service-card").forEach(function (c) { c.style.transition = ""; });
      release();
    };
  });

  // Fontes web mudam a métrica do texto: recalcula os gatilhos quando carregarem
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
})();
