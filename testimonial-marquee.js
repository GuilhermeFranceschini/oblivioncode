/* Mural 3D de depoimentos — porte em JS puro do <Marquee> (3d-testimonials) + demo.
   Lê os <figure class="testimonial"> de [data-marquee-3d] e monta 4 colunas verticais
   rolando em sentidos alternados dentro de um plano inclinado em 3D.
   O mural é decorativo (aria-hidden): a lista original continua no DOM como .sr-only,
   então o leitor de tela lê cada depoimento uma vez, não 12 cópias. */
(function () {
  var COLUMNS = 4, REPEAT = 3;
  var ICON_PAUSE = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>';
  var ICON_PLAY = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z"/></svg>';

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function readTestimonial(fig) {
    var lines = fig.querySelector("figcaption span:last-child").innerHTML.split(/<br\s*\/?>/i);
    var tmp = el("div");
    tmp.innerHTML = lines[1] || "";
    return {
      quote: fig.querySelector("blockquote").textContent.trim(),
      initials: (fig.querySelector(".avatar") || {}).textContent || "",
      name: fig.querySelector("figcaption strong").textContent.trim(),
      role: tmp.textContent.trim()
    };
  }

  function card(t) {
    var c = el("div", "wall-card");
    var head = el("div", "wall-card-head");
    head.appendChild(el("span", "avatar", t.initials));
    var who = el("div");
    who.appendChild(el("strong", "", t.name));
    if (t.role) who.appendChild(el("span", "", t.role));
    head.appendChild(who);
    c.appendChild(head);
    c.appendChild(el("p", "wall-card-quote", t.quote));
    return c;
  }

  document.querySelectorAll("[data-marquee-3d]").forEach(function (source) {
    var data = [].map.call(source.querySelectorAll(".testimonial"), readTestimonial);
    if (!data.length) return;

    var wall = el("div", "testimonial-wall");
    var visual = el("div", "testimonial-wall-visual");
    visual.setAttribute("aria-hidden", "true");
    var track = el("div", "testimonial-wall-track");

    for (var c = 0; c < COLUMNS; c++) {
      var col = el("div", "marquee" + (c % 2 ? " is-reverse" : ""));
      // Cada coluna começa num depoimento diferente para as linhas não se alinharem
      var ordered = data.slice(c % data.length).concat(data.slice(0, c % data.length));
      for (var r = 0; r < REPEAT; r++) {
        var group = el("div", "marquee-group");
        ordered.forEach(function (t) { group.appendChild(card(t)); });
        col.appendChild(group);
      }
      track.appendChild(col);
    }
    visual.appendChild(track);
    ["top", "bottom", "left", "right"].forEach(function (side) {
      visual.appendChild(el("div", "wall-fade wall-fade-" + side));
    });
    wall.appendChild(visual);

    // Conteúdo que se move sozinho por mais de 5s precisa de pausa acessível (WCAG 2.2.2)
    var toggle = el("button", "wall-toggle");
    toggle.type = "button";
    toggle.setAttribute("aria-pressed", "false");
    toggle.setAttribute("aria-label", "Pausar animação dos depoimentos");
    toggle.innerHTML = ICON_PAUSE;
    toggle.addEventListener("click", function () {
      var paused = wall.classList.toggle("is-paused");
      toggle.setAttribute("aria-pressed", String(paused));
      toggle.setAttribute("aria-label", paused ? "Retomar animação dos depoimentos" : "Pausar animação dos depoimentos");
      toggle.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
    });
    wall.appendChild(toggle);

    source.parentNode.insertBefore(wall, source);
    source.classList.add("sr-only");
    // O zoom de entrada (motion.js) já registrou a lista original; o mural entra por CSS
    source.removeAttribute("data-zoom-in");
  });
})();
