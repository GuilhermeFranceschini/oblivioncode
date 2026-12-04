/* Stagger Testimonials — porte em JS puro do componente React <StaggerTestimonials>.
   Aprimora progressivamente um container [data-stagger] cujos filhos são <figure class="testimonial">:
   sem JS, os depoimentos continuam na grade original.
   Mesma lógica do original: o card central fica em destaque, os vizinhos se
   espalham com deslocamento alternado e leve rotação; setas ou clique movem a fila. */
(function () {
  var stages = document.querySelectorAll("[data-stagger]");
  if (!stages.length) return;
  var wideMq = window.matchMedia("(min-width: 640px)");

  var CHEVRON = {
    prev: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    next: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'
  };

  function setup(stage) {
    var cards = [].slice.call(stage.querySelectorAll(":scope > .testimonial"));
    var n = cards.length;
    if (n < 2) return;
    var order = cards.map(function (_, i) { return i; });

    stage.classList.add("is-stagger");
    stage.setAttribute("role", "region");
    stage.setAttribute("aria-roledescription", "carrossel");
    stage.setAttribute("aria-label", "Depoimentos de clientes");

    cards.forEach(function (card, i) {
      card.setAttribute("aria-roledescription", "depoimento");
      card.setAttribute("aria-label", (i + 1) + " de " + n);
      var line = document.createElement("span");
      line.className = "stagger-corner";
      line.setAttribute("aria-hidden", "true");
      card.appendChild(line);
      card.addEventListener("click", function () {
        var pos = order.indexOf(i) - Math.floor(n / 2);
        if (pos) move(pos);
      });
    });

    var status = document.createElement("p");
    status.className = "sr-only";
    status.setAttribute("aria-live", "polite");

    var controls = document.createElement("div");
    controls.className = "stagger-controls";
    controls.innerHTML =
      '<button type="button" class="stagger-btn" data-step="-1" aria-label="Depoimento anterior">' + CHEVRON.prev + "</button>" +
      '<button type="button" class="stagger-btn" data-step="1" aria-label="Próximo depoimento">' + CHEVRON.next + "</button>";
    controls.addEventListener("click", function (e) {
      var b = e.target.closest("[data-step]");
      if (b) move(+b.getAttribute("data-step"));
    });
    stage.appendChild(controls);
    stage.appendChild(status);

    stage.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); move(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); move(1); }
    });

    function move(steps) {
      if (steps > 0) for (var i = 0; i < steps; i++) order.push(order.shift());
      else for (var j = 0; j < -steps; j++) order.unshift(order.pop());
      layout(true);
    }

    function layout(announce) {
      var size = wideMq.matches ? 365 : 290;
      stage.style.setProperty("--card-size", size + "px");
      order.forEach(function (cardIndex, idx) {
        var card = cards[cardIndex];
        var pos = idx - Math.floor(n / 2);
        var center = pos === 0;
        var odd = Math.abs(pos) % 2 === 1;
        card.classList.toggle("is-center", center);
        card.setAttribute("aria-current", center ? "true" : "false");
        card.style.zIndex = center ? 10 : 5 - Math.abs(pos);
        card.style.transform =
          "translate(-50%, -50%) translateX(" + (size / 1.5) * pos + "px) " +
          "translateY(" + (center ? -65 : odd ? 15 : -15) + "px) " +
          "rotate(" + (center ? 0 : odd ? 2.5 : -2.5) + "deg)";
        if (center && announce) status.textContent = "Depoimento " + (cardIndex + 1) + " de " + n;
      });
    }

    wideMq.addEventListener("change", function () { layout(false); });
    layout(false);
  }

  stages.forEach(setup);
})();
