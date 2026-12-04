/* Text Scramble — porte em JS puro do componente React <TextScramble>.
   Uso: <el data-scramble [data-duration="0.8"] [data-speed="0.04"] [data-chars="..."]
        [data-trigger="load|hover"]>Texto</el>
   Mesma lógica do original: revela o texto da esquerda para a direita,
   embaralhando os caracteres ainda não revelados. */
(function () {
  var DEFAULT_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setup(el) {
    var text = el.textContent.trim();
    var duration = parseFloat(el.dataset.duration) || 0.8;
    var speed = parseFloat(el.dataset.speed) || 0.04;
    var chars = el.dataset.chars || DEFAULT_CHARS;
    var animating = false;

    // Leitor de tela lê sempre o texto final; o embaralhamento é só visual
    el.setAttribute('aria-label', text);
    var out = document.createElement('span');
    out.setAttribute('aria-hidden', 'true');
    out.textContent = text;
    el.textContent = '';
    el.appendChild(out);

    function scramble() {
      if (animating || reduce) return;
      animating = true;
      var steps = duration / speed;
      var step = 0;
      var timer = setInterval(function () {
        var progress = step / steps;
        var s = '';
        for (var i = 0; i < text.length; i++) {
          if (text[i] === ' ') { s += ' '; continue; }
          s += progress * text.length > i ? text[i] : chars[Math.floor(Math.random() * chars.length)];
        }
        out.textContent = s;
        step++;
        if (step > steps) {
          clearInterval(timer);
          out.textContent = text;
          animating = false;
          el.dispatchEvent(new CustomEvent('scramblecomplete'));
        }
      }, speed * 1000);
    }

    if (el.dataset.trigger === 'hover') {
      el.addEventListener('mouseenter', scramble);
      el.addEventListener('focus', scramble);
    } else {
      scramble();
    }
    el.scramble = scramble;
  }

  document.querySelectorAll('[data-scramble]').forEach(setup);
})();
