const responsiveRoom = window.matchMedia('(max-width: 1100px), (max-width: 1366px) and (pointer: coarse)');
const compactRoom = responsiveRoom.matches;

(() => {
  const root = document.documentElement;
  const page = document.querySelector('.page');
  const scenes = Array.from(page.querySelectorAll(':is(section[id], .popcorn-scene, .site-footer)'));
  const canvasWidth = parseFloat(getComputedStyle(root).getPropertyValue('--canvas-width'));
  let updatePending = false;
  let viewWidth;

  // The browser handles loading="lazy". Giving each image a source up front
  // keeps it available after a fast swipe, anchor jump, or background restore.
  for (const image of page.querySelectorAll('img[data-scene-src]')) {
    image.src = (compactRoom && image.dataset.phoneSrc) || image.dataset.sceneSrc;
  }

  function updateScenes() {
    updatePending = false;
    if (!responsiveRoom.matches) return;
    const viewport = window.visualViewport;
    const topEdge = viewport?.offsetTop || 0;
    const bottomEdge = topEdge + (viewport?.height || window.innerHeight);
    const bounds = scenes.map(scene => scene.getBoundingClientRect());
    scenes.forEach((scene, index) => {
      const {top, bottom} = bounds[index];
      const visible = !document.hidden && bottom > topEdge && top < bottomEdge;
      if (scene.hasAttribute('data-scene-visible') === visible) return;
      scene.toggleAttribute('data-scene-visible', visible);
      scene.dispatchEvent(new Event('room-scene-visibility'));
    });
  }

  function scheduleScenes() {
    if (updatePending || !responsiveRoom.matches) return;
    updatePending = true;
    window.setTimeout(updateScenes, 0);
  }

  function fitRoom() {
    const width = root.clientWidth;
    viewWidth = width;
    if (!width || !canvasWidth) return;
    root.style.setProperty('--canvas-scale', width / canvasWidth);
    if (responsiveRoom.matches) {
      root.style.setProperty('--night-tablet-scale', Math.max(520 / 1080, width / canvasWidth));
    }
    scheduleScenes();
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(scheduleScenes);
    scenes.forEach(scene => observer.observe(scene));
  }
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      if (root.clientWidth !== viewWidth) fitRoom();
    }).observe(root);
  }
  window.addEventListener('resize', fitRoom);
  window.addEventListener('load', scheduleScenes, {once: true});
  window.addEventListener('pageshow', scheduleScenes);
  window.addEventListener('scroll', scheduleScenes, {passive: true});
  window.visualViewport?.addEventListener('resize', scheduleScenes);
  document.addEventListener('visibilitychange', scheduleScenes);
  responsiveRoom.addEventListener('change', fitRoom);
  fitRoom();
})();
