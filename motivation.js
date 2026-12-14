(() => {
  const section = document.querySelector('#motivation');
  const track = section.querySelector('[data-motivation-track]');
  const template = section.querySelector('[data-motivation-slide]');
  const previous = section.querySelector('[data-motivation-step="-1"]');
  const next = section.querySelector('[data-motivation-step="1"]');
  const quote = section.querySelector('[data-motivation-quote]');
  const status = section.querySelector('[data-motivation-status]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clipCount = 20;
  const assets = 'assets/motivation/';
  const quotes = [
    quote.textContent,
    'One rep at a time. You’ve got this!',
    'Small steps still count.',
    'Good on ya for showing up!',
  ];

  let active;
  let quoteIndex = 0;

  function nextQuote() {
    quoteIndex = (quoteIndex + 1) % quotes.length;
    quote.textContent = quotes[quoteIndex];
    quote.removeAttribute('data-changing');
    quote.getBoundingClientRect();
    quote.setAttribute('data-changing', '');
  }

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function updateNavigation() {
    previous.disabled = track.scrollLeft <= 1;
    next.disabled = track.scrollWidth - track.clientWidth - track.scrollLeft <= 1;

    if (active) {
      const card = active.getBoundingClientRect();
      const lane = track.getBoundingClientRect();
      if (card.right <= lane.left || card.left >= lane.right) active.pause();
    }
  }

  function browse(direction) {
    if ((direction < 0 ? previous : next).disabled) return;
    const [first, second] = track.children;
    const step = second.offsetLeft - first.offsetLeft;
    track.scrollBy({left: direction * step, behavior: reducedMotion.matches ? 'auto' : 'smooth'});
    nextQuote();
  }

  function wirePlayback(slide, number, file) {
    const video = slide.querySelector('video');
    const button = slide.querySelector('button');
    function showControl(playing) {
      button.toggleAttribute('data-playing', playing);
      button.setAttribute('aria-label', (playing ? 'Pause' : 'Play') + ' workout clip ' + number);
    }

    showControl(false);
    button.addEventListener('click', async () => {
      if (!video.paused) {
        video.pause();
        return;
      }
      active?.pause();
      active = video;
      showStatus('');
      if (!video.hasAttribute('src')) video.src = file;
      try {
        await video.play();
      } catch (error) {
        if (error.name === 'AbortError' || active !== video) return;
        active = undefined;
        video.hidden = true;
        video.removeAttribute('src');
        showControl(false);
        showStatus('This clip couldn’t play. Try again.');
      }
    });

    video.addEventListener('playing', () => {
      if (active !== video) return;
      video.hidden = false;
      if (!button.hasAttribute('data-playing')) nextQuote();
      showControl(true);
    });

    video.addEventListener('pause', () => {
      if (video.paused) showControl(false);
    });

    video.addEventListener('ended', () => {
      video.hidden = true;
      showControl(false);
    });
  }

  for (let index = 1; index <= clipCount; index++) {
    const slide = template.content.firstElementChild.cloneNode(true);
    const assetNumber = String(index).padStart(2, '0');
    slide.querySelector('img').src = assets + 'poster-' + assetNumber + '.webp';
    wirePlayback(slide, index, assets + 'clip-' + assetNumber + '.mp4');
    track.append(slide);
  }

  previous.addEventListener('click', () => browse(-1));
  next.addEventListener('click', () => browse(1));
  track.addEventListener('scroll', updateNavigation, {passive: true});
  section.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    browse(event.key === 'ArrowLeft' ? -1 : 1);
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) active?.pause();
    }).observe(section);
  }

  section.addEventListener('room-scene-visibility', () => {
    if (!section.hasAttribute('data-scene-visible')) active?.pause();
  });

  window.addEventListener('resize', updateNavigation);
  updateNavigation();
})();
