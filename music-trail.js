(() => {
  const trail = document.querySelector('.music-trail');
  if (!trail) return;

  const cards = trail.querySelectorAll('.trail-card');
  const wolf = trail.querySelector('.trail-wolf');
  const art = trail.querySelector('.trail-art');
  const armSlot = wolf.querySelector('.trail-arm-slot');
  const armStyle = getComputedStyle(wolf.querySelector('.trail-arm'));
  const shoulderX = parseFloat(armStyle.getPropertyValue('--shoulder-x')) / 100;
  const shoulderY = parseFloat(armStyle.getPropertyValue('--shoulder-y')) / 100;
  const lensX = parseFloat(armStyle.getPropertyValue('--lens-x')) / 100;
  const lensY = parseFloat(armStyle.getPropertyValue('--lens-y')) / 100;
  const restingAngle = -56;
  const degrees = 180 / Math.PI;

  let hovered;
  let focused;
  let active;
  let touchTimer;

  function aim() {
    const card = hovered ?? focused;
    if (card !== active) {
      active?.removeAttribute('data-lit');
      card?.setAttribute('data-lit', '');
      active = card;
    }

    wolf.toggleAttribute('data-aiming', Boolean(card));
    if (!card) {
      wolf.style.removeProperty('--arm-turn');
      wolf.style.removeProperty('--head-turn');
      return;
    }

    const target = card.getBoundingClientRect();
    const arm = armSlot.getBoundingClientRect();
    // Rectangles use viewport pixels. The beam is drawn in canvas pixels.
    const canvas = art.offsetWidth ? art : trail;
    const scale = canvas.getBoundingClientRect().width / canvas.offsetWidth;
    const targetX = target.left + target.width / 2;
    const targetY = target.top + target.height / 2;
    const shoulder = {x: arm.left + arm.width * shoulderX, y: arm.top + arm.height * shoulderY};
    const reach = {x: arm.width * (lensX - shoulderX), y: arm.height * (lensY - shoulderY)};
    const direction = Math.atan2(targetY - shoulder.y - reach.y, targetX - shoulder.x - reach.x) * degrees;
    const armTurn = Math.max(-34, Math.min(29, direction - restingAngle));
    const rotation = armTurn / degrees;
    const lens = {
      x: shoulder.x + reach.x * Math.cos(rotation) - reach.y * Math.sin(rotation),
      y: shoulder.y + reach.x * Math.sin(rotation) + reach.y * Math.cos(rotation),
    };
    const beamX = targetX - lens.x;
    const beamY = targetY - lens.y;
    const beamAngle = Math.atan2(beamY, beamX) * degrees - armTurn;

    wolf.style.setProperty('--arm-turn', armTurn + 'deg');
    wolf.style.setProperty('--head-turn', armTurn * .24 + 'deg');
    wolf.style.setProperty('--beam-angle', beamAngle + 'deg');
    wolf.style.setProperty('--beam-distance', Math.hypot(beamX, beamY) / scale + 'px');
    const minimumBeamWidth = canvas.offsetWidth * 38 / 1920;
    wolf.style.setProperty('--beam-width', Math.max(minimumBeamWidth, Math.min(target.width, target.height) * .75 / scale) + 'px');
  }

  for (const card of cards) {
    card.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch') return;
      window.clearTimeout(touchTimer);
      hovered = card;
      aim();
    });

    card.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'touch' || hovered !== card) return;
      hovered = undefined;
      aim();
    });

    card.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch') return;
      window.clearTimeout(touchTimer);
      hovered = card;
      aim();
      touchTimer = window.setTimeout(() => {
        hovered = undefined;
        aim();
      }, 380);
    });

    card.addEventListener('pointercancel', (event) => {
      if (event.pointerType !== 'touch' || hovered !== card) return;
      window.clearTimeout(touchTimer);
      hovered = undefined;
      aim();
    });

    card.addEventListener('focus', () => {
      if (!card.matches(':focus-visible')) return;
      focused = card;
      aim();
    });

    card.addEventListener('blur', () => {
      if (focused !== card) return;
      focused = undefined;
      aim();
    });
  }

  window.addEventListener('resize', () => {
    if (active) aim();
  });
})();
