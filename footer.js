(() => {
  const footer = document.querySelector('#credits');
  const lamp = footer.querySelector('[data-footer-lamp]');

  lamp.addEventListener('click', () => {
    footer.classList.toggle('lava-off', !togglePressed(lamp));
  });

  for (const button of document.querySelectorAll('[data-policy]')) {
    const dialog = document.getElementById(button.dataset.policy);

    button.addEventListener('click', () => {
      if (controls.contains(button)) closeMenu();
      dialog.showModal();
    });
  }

  for (const dialog of document.querySelectorAll('.policy-dialog')) {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      const outside = event.clientX < bounds.left || event.clientX > bounds.right
        || event.clientY < bounds.top || event.clientY > bounds.bottom;
      if (outside) dialog.close();
    });
  }
})();
