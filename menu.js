const modes = Array.from(home.querySelectorAll('.mode'));
const modeDescription = home.querySelector('.mode-description');
const descriptions = {
  race: ['Race weekend', 'Choose your circuit, weather and race distance.'],
  career: ['Driver profile', 'Set the name you’ll race under.'],
  garage: ['F-01 prototype', 'Preview the car and choose your livery.'],
  online: ['Online racing', 'Preview private lobbies and planned race formats.'],
  settings: ['Preferences', 'Configure your profile, camera, driving assists and audio.']
};

function previewMode(button) {
  modes.forEach(mode => mode.classList.toggle('current', mode === button));
  const [label, description] = descriptions[button.dataset.page];
  modeDescription.querySelector('span').textContent = label.toUpperCase();
  modeDescription.querySelector('p').textContent = description;
}

modes.forEach(button => {
  button.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !document.activeElement.matches('.mode:focus-visible')) {
      previewMode(button);
    }
  });
  button.addEventListener('focus', () => previewMode(button));
});

document.addEventListener('keydown', event => {
  if (document.querySelector('#startup').open || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (home.hidden) {
    if (event.key === 'Escape' && !event.target.closest('select')) location.hash = 'home';
    return;
  }
  const direction = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
  if (!direction) return;
  event.preventDefault();

  const focusedIndex = modes.indexOf(document.activeElement);
  if (focusedIndex === -1) {
    home.querySelector('.mode.current').focus();
    return;
  }
  modes[(focusedIndex + direction + modes.length) % modes.length].focus();
});
