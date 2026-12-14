(() => {
  const room = document.querySelector('#good-night');
  const bed = room.querySelector('[data-bedtime]');
  const dialogue = room.querySelector('[data-night-dialogue]');
  const title = room.querySelector('[data-night-title]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const visibilityThreshold = .35;
  let timer;

  function showTiredness() {
    if (bed.disabled) return;
    dialogue.hidden = false;

    if (reducedMotion.matches) {
      timer = window.setTimeout(returnToAwake, 3900);
      return;
    }

    room.dataset.pose = 'yawn';
    timer = window.setTimeout(() => {
      room.dataset.pose = 'rub';
      timer = window.setTimeout(returnToAwake, 2750);
    }, 1150);
  }

  function returnToAwake() {
    dialogue.hidden = true;
    room.dataset.pose = 'awake';
  }

  bed.addEventListener('click', () => {
    window.clearTimeout(timer);
    dialogue.hidden = true;
    bed.disabled = true;

    if (reducedMotion.matches) {
      room.dataset.pose = 'sleep';
      title.hidden = false;
      return;
    }

    room.setAttribute('data-settling', '');
    room.dataset.pose = 'rub';
    window.setTimeout(() => {
      room.dataset.pose = 'sleep';
      window.setTimeout(() => {
        room.removeAttribute('data-settling');
        title.hidden = false;
      }, 720);
    }, 570);
  });

  for (const light of room.querySelectorAll('[data-night-light]')) {
    light.addEventListener('click', () => {
      const lit = togglePressed(light);
      room.toggleAttribute('data-' + light.dataset.nightLight + '-off', !lit);
    });
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < visibilityThreshold) return;
      observer.disconnect();
      if (!bed.disabled) timer = window.setTimeout(showTiredness, 260);
    }, {threshold: visibilityThreshold});
    observer.observe(bed);
  } else {
    const showWhenVisible = () => {
      const bounds = bed.getBoundingClientRect();
      if (bounds.top + bounds.height * visibilityThreshold >= window.innerHeight) return;
      window.removeEventListener('scroll', showWhenVisible);
      if (!bed.disabled) timer = window.setTimeout(showTiredness, 260);
    };

    window.addEventListener('scroll', showWhenVisible, {passive: true});
    showWhenVisible();
  }
})();
