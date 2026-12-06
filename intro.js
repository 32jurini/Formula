(() => {
  const dialog = document.querySelector('#startup');
  const start = document.querySelector('#play-intro');
  const skip = document.querySelector('#skip-intro');
  const seenKey = 'formula-startup-v3';
  let finishTimer;

  function stop() {
    clearTimeout(finishTimer);
    if (!dialog.open) return;
    dialog.close();
    try { sessionStorage.setItem(seenKey, '1'); } catch {}
    if (!home.hidden) home.querySelector('.mode.current').focus({preventScroll: true});
  }

  start.addEventListener('click', () => {
    dialog.classList.add('playing');
    start.disabled = true;
    skip.focus();
    finishTimer = window.setTimeout(stop, 3150);
  });
  skip.addEventListener('click', stop);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    stop();
  });

  let seen = false;
  try { seen = sessionStorage.getItem(seenKey) === '1'; } catch {}
  if (!seen && (!location.hash || location.hash === '#home')) dialog.showModal();
})();
