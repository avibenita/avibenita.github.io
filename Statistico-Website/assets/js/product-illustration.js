(() => {
  const visibilityThreshold = 0.15;

  window.StatisticoProductIllustration = (dialog) => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let current = null;
    let visible = false;
    let manualPause = false;
    let wantsMotion = false;
    let frame = 0;
    let run = null;

    const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver((entries) => {
      const entry = entries.find((item) => item.target === current?.button);
      if (!entry) return;
      visible = entry.intersectionRatio >= visibilityThreshold;
      sync();
    }, { threshold: visibilityThreshold }) : null;

    function cancelFrame() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }

    function clearMotion() {
      cancelFrame();
      if (!run) return;
      run.animation.onfinish = null;
      run.animation.cancel();
      run.highlight.remove();
      run = null;
    }

    function canPlay() {
      return current && !current.button.disabled && wantsMotion && !manualPause && visible && !document.hidden && !dialog.open;
    }

    function start() {
      frame = 0;
      if (!canPlay()) return;
      const { accent } = current;
      const length = accent.getTotalLength();
      if (!(length > 0)) {
        wantsMotion = false;
        sync();
        return;
      }

      const highlight = accent.cloneNode(false);
      highlight.removeAttribute('data-illustration-accent');
      highlight.setAttribute('class', 'product-illustration-highlight');
      highlight.setAttribute('stroke-dasharray', `${length} ${length}`);
      accent.after(highlight);
      const animation = highlight.animate([
        { strokeDashoffset: length, opacity: 0 },
        { strokeDashoffset: 0, opacity: 1, offset: 0.72 },
        { strokeDashoffset: 0, opacity: 0 }
      ], { duration: 1450, easing: 'ease-out' });
      run = { animation, highlight };
      animation.onfinish = () => {
        wantsMotion = false;
        clearMotion();
        sync();
      };
    }

    function sync() {
      if (!current) return;
      const { button, title, accent } = current;
      button.disabled = !observer || reduced.matches || typeof accent?.animate !== 'function' || typeof accent.getTotalLength !== 'function';
      const action = wantsMotion && !manualPause ? 'Pause' : run ? 'Resume' : 'Play';
      button.dataset.action = action.toLowerCase();
      button.setAttribute('aria-label', button.disabled ? `${title} illustration` : `${action} ${title} illustration`);

      if (!canPlay()) {
        cancelFrame();
        if (run?.animation.playState === 'running') run.animation.pause();
      } else if (run) {
        if (run.animation.playState === 'paused') run.animation.play();
      } else if (!frame) {
        // Let the still illustration and the newly selected card paint first.
        frame = requestAnimationFrame(() => { frame = requestAnimationFrame(start); });
      }
    }

    function select(button, title, accent) {
      if (current?.button === button) return;
      if (current) {
        observer?.unobserve(current.button);
        current.button.onclick = null;
      }
      clearMotion();
      current = { button, title, accent };
      visible = false;
      wantsMotion = !manualPause && !reduced.matches;
      button.onclick = () => {
        manualPause = wantsMotion && !manualPause;
        if (!manualPause) wantsMotion = true;
        sync();
      };
      observer?.observe(button);
      sync();
    }

    reduced.addEventListener('change', () => {
      if (reduced.matches) {
        wantsMotion = false;
        clearMotion();
      }
      sync();
    });
    document.addEventListener('visibilitychange', sync);
    dialog.addEventListener('close', sync);
    return { select, sync };
  };
})();
