(function () {
  "use strict";

  /* ---------- Parallax ---------- */
  // Ajuste aqui: mobileFactor 0.5 = metade do movimento em telas <= 767px; 0 desliga no mobile.
  var destroyParallax = window.initParallax({ mobileBreakpoint: 767, mobileFactor: 0.5 });
  // Magnetic: raio 80px, força 0.35, máx. 8px/eixo. Zoom: 20% visível, atraso 60ms/item até 240ms.
  var destroyMagnetic = window.initMagnetic({ radius: 80, strength: 0.35, max: 8 });
  var destroyZoom = window.initZoomIn({ threshold: 0.2, stagger: 60, maxDelay: 240 });
  // Limpeza ao sair da página (em SPA, chame os destroy*() no unmount do componente).
  window.addEventListener("pagehide", function (e) {
    if (e.persisted) return;
    destroyParallax(); destroyMagnetic(); destroyZoom();
  });

  /* ---------- Menu: painel cinético abaixo de 1024px (porte do sterling-gate-kinetic-navigation) ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("menu-principal");
  var mobileMq = window.matchMedia("(max-width: 1023px)");
  var reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  var gsap = window.gsap;
  var tl = null;

  var q = function (sel) { return nav.querySelectorAll(sel); };
  var overlay = nav.querySelector(".nav-overlay");
  var panel = nav.querySelector(".menu-panel");
  var animated = [overlay, panel].concat([].slice.call(q(".backdrop-layer, .nav-link, [data-menu-fade], .shape-element")));

  if (gsap) {
    try {
      if (window.CustomEase) { gsap.registerPlugin(window.CustomEase); window.CustomEase.create("main", "0.65, 0.01, 0.05, 0.99"); }
      gsap.defaults({ ease: window.CustomEase ? "main" : "power2.out", duration: 0.7 });
    } catch (err) { gsap.defaults({ ease: "power2.out", duration: 0.7 }); }
  }

  function isOpen() { return toggle.getAttribute("aria-expanded") === "true"; }

  function resetMenu() {
    nav.classList.remove("is-open");
    q(".bg-shape").forEach(function (s) { s.classList.remove("active"); });
    if (gsap) gsap.set(animated, { clearProps: "all" });
  }

  function setMenu(open) {
    if (open === isOpen()) return;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    var animate = gsap && mobileMq.matches && !reduceMq.matches;
    if (tl) tl.kill();

    if (open) {
      nav.classList.add("is-open");
      document.documentElement.classList.add("menu-open");
      if (animate) {
        tl = gsap.timeline()
          .fromTo(overlay, { autoAlpha: 0 }, { autoAlpha: 1 })
          .set(panel, { xPercent: 0 }, "<")
          .fromTo(q(".backdrop-layer"), { xPercent: 101 }, { xPercent: 0, stagger: 0.12, duration: 0.575 }, "<")
          .fromTo(q(".nav-link"), { yPercent: 140, rotate: 10 }, { yPercent: 0, rotate: 0, stagger: 0.05 }, "<+=0.35")
          .fromTo(q("[data-menu-fade]"), { autoAlpha: 0, yPercent: 50 }, { autoAlpha: 1, yPercent: 0, clearProps: "all" }, "<+=0.2");
      }
      if (mobileMq.matches) { var first = nav.querySelector(".nav-link"); if (first) first.focus({ preventScroll: true }); }
    } else {
      document.documentElement.classList.remove("menu-open");
      if (animate) {
        tl = gsap.timeline({ onComplete: resetMenu })
          .to(overlay, { autoAlpha: 0 })
          .to(panel, { xPercent: 120 }, "<");
      } else { resetMenu(); }
    }
  }

  toggle.addEventListener("click", function () { setMenu(!isOpen()); });
  overlay.addEventListener("click", function () { setMenu(false); });
  nav.addEventListener("click", function (e) {
    if (e.target.closest("a") && mobileMq.matches) setMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (!isOpen()) return;
    if (e.key === "Escape") { setMenu(false); toggle.focus(); return; }
    // Menu mobile aberto: Tab circula entre o botão de fechar e os itens do painel
    if (e.key !== "Tab" || !mobileMq.matches) return;
    var items = [toggle].concat([].slice.call(panel.querySelectorAll("a[href], button:not([disabled])")));
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (items.indexOf(document.activeElement) === -1) { e.preventDefault(); first.focus(); }
  });
  mobileMq.addEventListener("change", function (mq) {
    if (mq.matches) return;
    if (tl) tl.kill();
    if (isOpen()) setMenu(false); else resetMenu(); // também limpa um fechamento interrompido
  });

  // Formas ambiente: cada link acende a sua ao passar o mouse ou focar
  q(".main-nav li[data-shape], li[data-shape]").forEach(function (item) {
    var shape = nav.querySelector(".bg-shape-" + item.getAttribute("data-shape"));
    if (!shape) return;
    var els = shape.querySelectorAll(".shape-element");
    function enter() {
      if (!mobileMq.matches) return;
      q(".bg-shape").forEach(function (s) { if (s !== shape) s.classList.remove("active"); });
      shape.classList.add("active");
      if (gsap && !reduceMq.matches) {
        gsap.fromTo(els, { scale: 0.5, opacity: 0, rotation: -10, transformOrigin: "50% 50%" },
          { scale: 1, opacity: 1, rotation: 0, duration: 0.6, stagger: 0.08, ease: "back.out(1.7)", overwrite: "auto" });
      }
    }
    function leave() {
      if (!gsap || reduceMq.matches) { shape.classList.remove("active"); return; }
      gsap.to(els, { scale: 0.8, opacity: 0, duration: 0.3, ease: "power2.in", overwrite: "auto",
        onComplete: function () { shape.classList.remove("active"); } });
    }
    item.addEventListener("mouseenter", enter);
    item.addEventListener("mouseleave", leave);
    item.addEventListener("focusin", enter);
    item.addEventListener("focusout", leave);
  });

  /* ---------- Scroll-spy: marca no menu a seção que está na tela ---------- */
  var spyLinks = [].slice.call(document.querySelectorAll("a[data-spy]"));
  var spyTargets = spyLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  if ("IntersectionObserver" in window && spyTargets.every(Boolean)) {
    var visible = new Map();
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { visible.set(en.target, en.isIntersecting); });
      var current = null;
      spyTargets.forEach(function (t) { if (visible.get(t)) current = current || t; });
      spyLinks.forEach(function (a, i) {
        if (spyTargets[i] === current) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    }, { rootMargin: "-40% 0px -55% 0px" }); // faixa fina perto do centro da tela
    spyTargets.forEach(function (t) { spy.observe(t); });
  }

  /* ---------- Formulário de contato ---------- */
  // A seção de contato foi retirada (contratação só pelo card de Sites); o bloco só roda se o formulário voltar
  if (document.getElementById("form-contato")) (function () {
    var form = document.getElementById("form-contato");
    var status = form.querySelector(".form-status");
    var submitBtn = form.querySelector('button[type="submit"]');
    var waLink = document.querySelector('.site-footer a[href^="https://wa.me/"]') || document.querySelector('a[href^="https://wa.me/"]:not([data-checkout])'); // número só no href do rodapé

    function setStatus(msg, isError) {
      status.textContent = msg;
      status.classList.toggle("is-error", !!isError);
    }

    function whatsappText(d) {
      var lines = ["Olá! Vim pelo site da Oblivion Code.", "", "Nome: " + d.nome, "E-mail: " + d.email];
      if (d.empresa) lines.push("Empresa: " + d.empresa);
      lines.push("Tipo de projeto: " + d.tipo);
      if (d.mensagem) lines.push("", d.mensagem);
      return lines.join("\n");
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.getAttribute("aria-busy") === "true") return;
      var firstInvalid = null;
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.willValidate) return;
        var ok = el.checkValidity();
        el.setAttribute("aria-invalid", String(!ok));
        if (!ok && !firstInvalid) firstInvalid = el;
      });

      if (firstInvalid) {
        setStatus("Preencha nome, e-mail válido e tipo de projeto.", true);
        firstInvalid.focus();
        return;
      }

      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = String(v).trim(); });
      if (data._gotcha) { form.reset(); return; } // robô: descarta em silêncio
      delete data._gotcha;

      var endpoint = (form.getAttribute("data-endpoint") || "").trim();

      // Sem serviço de formulário configurado: entrega pelo WhatsApp, com a mensagem pronta
      if (!endpoint) {
        if (!waLink) { setStatus("Não foi possível enviar agora. Fale com a gente pelo Instagram.", true); return; }
        var url = waLink.href.split("?")[0] + "?text=" + encodeURIComponent(whatsappText(data));
        var win = window.open(url, "_blank", "noopener");
        if (!win) window.location.href = url; // pop-up bloqueado
        setStatus("Abrimos o WhatsApp com a sua mensagem pronta. É só tocar em enviar.");
        return;
      }

      form.setAttribute("aria-busy", "true");
      submitBtn.disabled = true;
      setStatus("Enviando…");
      fetch(endpoint, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          setStatus("Mensagem enviada! Respondemos em até 24 horas úteis.");
          form.reset();
          Array.prototype.forEach.call(form.elements, function (el) { el.removeAttribute("aria-invalid"); });
        })
        .catch(function () {
          setStatus("Não conseguimos enviar agora. Tente de novo ou use o WhatsApp no rodapé.", true);
        })
        .then(function () {
          form.removeAttribute("aria-busy");
          submitBtn.disabled = false;
        });
    });

    // Corrige o campo e o erro some na hora
    form.addEventListener("input", function (e) {
      if (e.target.getAttribute("aria-invalid") === "true" && e.target.checkValidity()) e.target.setAttribute("aria-invalid", "false");
    });
  })();

  /* ---------- Ano no rodapé ---------- */
  document.getElementById("ano").textContent = new Date().getFullYear();
})();
