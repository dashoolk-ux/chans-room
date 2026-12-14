const scene = document.querySelector('.scene');
const toolbar = document.querySelector('[data-room-toolbar]');
const controls = toolbar.querySelector('[data-controls]');
const menuToggle = controls.querySelector('summary');
const replay = controls.querySelector('[data-replay]');
const pause = controls.querySelector('[data-pause]');
const switches = scene.querySelector('[data-switches]');
const chair = scene.querySelector('.chair');

let chairX = 0;
let chairY = 0;
let chairDrag;
let introRun = 0;

const chairDirections = new Map([
  ['ArrowLeft', [-28, 0]],
  ['ArrowRight', [28, 0]],
  ['ArrowUp', [0, -28]],
  ['ArrowDown', [0, 28]],
]);

function placeChair(x, y) {
  const left = chair.offsetLeft;
  const top = chair.offsetTop;
  chairX = Math.max(-left, Math.min(x, scene.clientWidth - left - chair.offsetWidth));
  chairY = Math.max(-top, Math.min(y, scene.clientHeight - top - chair.offsetHeight));

  // Translation remains separate from the transform used by the entrance animation.
  chair.style.translate = `${chairX}px ${chairY}px`;
}

function finishChairDrag() {
  if (!chairDrag) return;
  const {id} = chairDrag;
  chairDrag = undefined;
  chair.removeAttribute('data-dragging');
  if (chair.hasPointerCapture(id)) chair.releasePointerCapture(id);
}

function enableChairAfterIntro() {
  const run = ++introRun;
  // The ambient lights run indefinitely. Wait only for the finite effects.
  const entrance = scene.getAnimations({subtree: true}).filter(animation =>
    Number.isFinite(animation.effect.getComputedTiming().endTime));

  Promise.allSettled(entrance.map(animation => animation.finished)).then(() => {
    if (run !== introRun) return;
    if (responsiveRoom.matches) scene.classList.remove('intro');
    chair.setAttribute('data-movable', '');
    chair.tabIndex = 0;
  });
}

function followChairPointer(event) {
  if (chairDrag?.id !== event.pointerId) return;
  const scale = scene.getBoundingClientRect().width / scene.clientWidth;
  placeChair(
    chairDrag.x + (event.clientX - chairDrag.startX) / scale,
    chairDrag.y + (event.clientY - chairDrag.startY) / scale,
  );
}

function togglePressed(button) {
  const pressed = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', String(pressed));
  return pressed;
}

function playIntro() {
  finishChairDrag();
  chair.removeAttribute('data-movable');
  chair.removeAttribute('tabindex');
  placeChair(0, 0);
  scene.classList.remove('intro');
  // Start a fresh CSS animation timeline, including when replay is clicked mid-intro.
  scene.getBoundingClientRect();
  scene.classList.add('intro');
  enableChairAfterIntro();
}

chair.addEventListener('pointerdown', event => {
  if (chairDrag || !chair.hasAttribute('data-movable') || !event.isPrimary || event.button !== 0) return;
  chair.setPointerCapture(event.pointerId);
  chairDrag = {id: event.pointerId, startX: event.clientX, startY: event.clientY, x: chairX, y: chairY};
  chair.setAttribute('data-dragging', '');
});

chair.addEventListener('pointermove', followChairPointer);
chair.addEventListener('pointerup', event => {
  if (chairDrag?.id !== event.pointerId) return;
  followChairPointer(event);
  finishChairDrag();
});
for (const eventName of ['pointercancel', 'lostpointercapture']) {
  chair.addEventListener(eventName, event => {
    if (chairDrag?.id === event.pointerId) finishChairDrag();
  });
}

chair.addEventListener('keydown', event => {
  if (!chair.hasAttribute('data-movable') || chairDrag || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = chairDirections.get(event.key);
  if (!direction) return;
  event.preventDefault();
  placeChair(chairX + direction[0], chairY + direction[1]);
});

function closeMenu() {
  controls.open = false;
  menuToggle.focus();
}

replay.addEventListener('click', () => {
  closeMenu();
  window.scrollTo(0, 0);
  playIntro();
});

for (const link of controls.querySelectorAll('.menu a')) {
  link.addEventListener('click', () => {
    controls.open = false;
  });
}

controls.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && controls.open) {
    event.preventDefault();
    closeMenu();
  }
});

document.addEventListener('click', (event) => {
  if (controls.open && !controls.contains(event.target)) {
    controls.open = false;
  }
});

for (const button of switches.querySelectorAll('[data-light]')) {
  button.addEventListener('click', () => {
    const lightOn = togglePressed(button);
    scene.classList.toggle(button.dataset.light + '-off', !lightOn);
  });
}

pause.addEventListener('click', () => {
  scene.closest('.page').classList.toggle('ambient-paused', togglePressed(pause));
});

function prepareTagline() {
  const caption = scene.querySelector('.tagline');
  const text = caption.querySelector('.tagline-source').textContent;
  const typing = document.createElement('span');
  typing.className = 'tagline-typing';
  typing.setAttribute('aria-hidden', 'true');

  let index = 0;
  for (const word of text.split(/(\s+)/)) {
    if (/^\s+$/.test(word)) {
      typing.append(word);
      index++;
      continue;
    }
    const group = document.createElement('span');
    group.className = 'tagline-word';
    for (const letter of word) {
      const glyph = document.createElement('span');
      glyph.className = 'tagline-letter';
      glyph.style.setProperty('--letter', String(index++));
      glyph.textContent = letter;
      group.append(glyph);
    }
    typing.append(group);
  }

  caption.append(typing);
  caption.classList.add('tagline--typed');
}

prepareTagline();
switches.hidden = false;
toolbar.hidden = false;
enableChairAfterIntro();

if (typeof finishRoomLoading === 'function') {
  const artwork = Array.from(scene.querySelectorAll('.figma-room-art, .chair, .portrait'), image => image.decode?.());
  Promise.allSettled(artwork).then(finishRoomLoading);
}
