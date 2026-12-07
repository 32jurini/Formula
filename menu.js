const modes = Array.from(home.querySelectorAll('.mode'));
const modeDescription = home.querySelector('.mode-description');
const descriptions = {
  race: ['Quick session', 'Race the AI or chase your best lap on 23 circuits.'],
  team: ['Owner and team principal', 'Build the 11th team, manage both drivers, and race in the lead seat.'],
  career: ['Career progression', 'Race as yourself or an F1 or F2 driver, earn contracts, and chase titles.']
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
