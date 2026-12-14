(() => {
  const kitchen = document.querySelector('#gods-menu');
  const dishes = Array.from(kitchen.querySelectorAll('[data-dish]'));
  const wolf = kitchen.querySelector('[data-gods-wolf]');
  const mouth = kitchen.querySelector('[data-gods-mouth]');
  const speech = kitchen.querySelector('[data-gods-speech]');
  const quote = speech.querySelector('p');
  const status = kitchen.querySelector('[data-gods-status]');
  const popup = kitchen.querySelector('[data-gods-popup]');
  const close = popup.querySelector('[data-gods-close]');
  const video = popup.querySelector('video');
  const poster = popup.querySelector('.gods-poster');
  const videoStatus = popup.querySelector('.gods-video-status');
  const assets = 'assets/gods-menu/';

  const reactions = {
    noodles: {pose: 'noodles', clip: true, x: 218, y: 347},
    burger: {pose: 'burger', clip: true, x: 179, y: 417},
    pavlova: {pose: 'pavlova', clip: true, x: 1135, y: 441},
    pancakes: {pose: 'pancakes', clip: true, x: 1100, y: 393},
    curry: {pose: 'love', quote: 'That’s unreal!\nIs it your mum’s curry?'},
    fries: {pose: 'fries', quote: 'How good are\nhot chips?', size: 48},
    juice: {pose: 'love', quote: 'Oh!\nI like pineapples\nlike this!', side: 'left', top: 69},
    steak: {pose: 'steak', quote: 'That’s a ripper\nof a steak!', side: 'left', top: 91},
  };

  let remaining = dishes.length;
  let selection;
  let drag;
  let reactionTimer;
  let showingClip;

  kitchen.addEventListener('room-scene-visibility', () => {
    if (!kitchen.hasAttribute('data-scene-visible')) video.pause();
  });

  function setPose(pose) {
    wolf.src = assets + 'wolf-' + pose + '.webp';
  }

  function say(message, {side = 'right', top = 91, size = 40} = {}) {
    speech.dataset.side = side;
    speech.style.setProperty('--quote-top', top + 'px');
    speech.style.setProperty('--quote-size', size + 'px');
    quote.textContent = message;
    speech.hidden = false;
    status.textContent = message.replaceAll('\n', ' ');
  }

  function endReaction() {
    if (remaining === 0) {
      setPose('full');
      say('I’m stuffed, mate!\nNo more, please.');
    } else {
      speech.hidden = true;
      setPose('idle');
    }
  }

  function focusNextDish() {
    const next = dishes.find(dish => !dish.hidden) ?? kitchen.querySelector('h2');
    next.focus({preventScroll: true});
  }

  function closeClip() {
    if (popup.hidden) return;
    const restoreFocus = popup.contains(document.activeElement);
    showingClip = undefined;
    popup.hidden = true;
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (restoreFocus) focusNextDish();
    endReaction();
  }

  function showClip(key, dish, reaction) {
    showingClip = key;
    poster.src = assets + 'poster-' + key + '.webp';
    poster.hidden = true;
    videoStatus.hidden = true;
    video.hidden = false;
    video.poster = poster.src;
    video.setAttribute('aria-label', dish.getAttribute('aria-label') + ' reaction');
    popup.setAttribute('aria-label', dish.getAttribute('aria-label') + ' video reaction');
    popup.style.setProperty('--popup-x', reaction.x + 'px');
    popup.style.setProperty('--popup-y', reaction.y + 'px');
    popup.hidden = false;
    video.src = assets + 'clip-' + key + '.mp4';
    status.textContent = dish.getAttribute('aria-label') + ' video reaction opened.';
    close.focus({preventScroll: true});
    // Some browsers require a second gesture before playing video with audio.
    video.play().catch(() => {});
  }

  function clearSelection() {
    selection?.setAttribute('aria-pressed', 'false');
    selection = undefined;
    mouth.disabled = true;
    mouth.removeAttribute('data-drop-ready');
  }

  function select(dish) {
    closeClip();
    window.clearTimeout(reactionTimer);
    clearSelection();
    selection = dish;
    dish.setAttribute('aria-pressed', 'true');
    mouth.disabled = false;
    speech.hidden = true;
    setPose('open');
    status.textContent = dish.getAttribute('aria-label') + ' selected. Feed Wolf Chan.';
  }

  function feed(dish) {
    if (!dish || dish.hidden) return;
    const restoreFocus = dish === document.activeElement || mouth === document.activeElement;
    clearSelection();
    dish.hidden = true;
    remaining--;
    const key = dish.dataset.dish;
    const reaction = reactions[key];
    setPose(reaction.pose);
    if (reaction.clip) {
      showClip(key, dish, reaction);
    } else {
      if (restoreFocus) focusNextDish();
      say(reaction.quote, reaction);
      reactionTimer = window.setTimeout(endReaction, 4100);
    }
  }

  function onMouth(x, y) {
    const bounds = mouth.getBoundingClientRect();
    const dx = (x - bounds.left - bounds.width / 2) / (bounds.width / 2);
    const dy = (y - bounds.top - bounds.height / 2) / (bounds.height / 2);
    return Math.hypot(dx, dy) <= 1;
  }

  function resetDrag() {
    if (!drag) return;
    const {dish, id} = drag;
    drag = undefined;
    dish.removeAttribute('data-dragging');
    dish.style.removeProperty('--drag-x');
    dish.style.removeProperty('--drag-y');
    mouth.removeAttribute('data-drop-ready');
    if (dish.hasPointerCapture(id)) dish.releasePointerCapture(id);
  }

  function cancelSelection() {
    resetDrag();
    clearSelection();
    endReaction();
    status.textContent = 'Dish returned to the table.';
  }

  for (const dish of dishes) {
    dish.addEventListener('pointerdown', event => {
      if (drag || !event.isPrimary || event.button !== 0) return;
      const alreadySelected = selection === dish;
      select(dish);
      const scale = dish.getBoundingClientRect().width / parseFloat(getComputedStyle(dish).width);
      drag = {dish, scale, alreadySelected, id: event.pointerId, x: event.clientX, y: event.clientY, moved: false};
      dish.setAttribute('data-dragging', '');
      dish.setPointerCapture(event.pointerId);
    });

    dish.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag.moved ||= Math.hypot(dx, dy) > 4;
      if (!drag.moved) return;
      dish.style.setProperty('--drag-x', dx / drag.scale + 'px');
      dish.style.setProperty('--drag-y', dy / drag.scale + 'px');
      mouth.toggleAttribute('data-drop-ready', onMouth(event.clientX, event.clientY));
    });

    dish.addEventListener('pointerup', event => {
      if (drag?.id !== event.pointerId) return;
      const {alreadySelected, moved} = drag;
      resetDrag();
      if (moved && onMouth(event.clientX, event.clientY)) feed(dish);
      else if (moved || alreadySelected) cancelSelection();
    });

    for (const eventName of ['pointercancel', 'lostpointercapture']) {
      dish.addEventListener(eventName, event => {
        if (drag?.id === event.pointerId) cancelSelection();
      });
    }

    dish.addEventListener('click', event => {
      if (event.detail !== 0 || dish.hidden) return;
      if (selection === dish) {
        cancelSelection();
      } else {
        select(dish);
        mouth.focus({preventScroll: true});
      }
    });
  }

  mouth.addEventListener('click', () => {
    if (!drag) feed(selection);
  });
  close.addEventListener('click', closeClip);
  video.addEventListener('ended', closeClip);
  video.addEventListener('error', () => {
    if (!showingClip) return;
    video.hidden = true;
    poster.hidden = false;
    videoStatus.textContent = 'This clip could not play.';
    videoStatus.hidden = false;
    status.textContent = videoStatus.textContent;
  });

  kitchen.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!popup.hidden) {
      event.preventDefault();
      closeClip();
    } else if (selection) {
      event.preventDefault();
      const dish = selection;
      cancelSelection();
      dish.focus({preventScroll: true});
    }
  });

  if (!compactRoom && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      const poses = new Set(['open', 'full', ...Object.values(reactions).map(reaction => reaction.pose)]);
      for (const pose of poses) new Image().src = assets + 'wolf-' + pose + '.webp';
    }, {rootMargin: '600px'});
    observer.observe(kitchen);
  }
})();
