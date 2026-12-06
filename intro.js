(() => {
  const dialog = document.querySelector('#startup');
  const start = document.querySelector('#play-intro');
  const skip = document.querySelector('#skip-intro');
  const seenKey = 'formula-startup-v1';
  let sound;
  let finishTimer;

  function stop() {
    clearTimeout(finishTimer);
    if (sound && sound.state !== 'closed') sound.close().catch(() => {});
    if (!dialog.open) return;
    dialog.close();
    try { sessionStorage.setItem(seenKey, '1'); } catch {}
    if (!home.hidden) home.querySelector('.mode.current').focus({preventScroll: true});
  }

  function playEngine() {
    if (!window.AudioContext) return;
    sound = new AudioContext();
    sound.resume().catch(() => {});
    const now = sound.currentTime;
    const engine = sound.createOscillator();
    const harmonic = sound.createOscillator();
    const filter = sound.createBiquadFilter();
    const output = sound.createGain();
    engine.type = 'sawtooth';
    harmonic.type = 'triangle';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(470, now);
    filter.frequency.exponentialRampToValueAtTime(1850, now + 2.2);
    const revs = [[0, 75], [.43, 143], [.66, 106], [1.16, 220], [1.28, 154], [1.9, 325], [2.23, 385], [2.32, 190], [2.95, 82]];
    for (const [offset, hz] of revs) {
      engine.frequency.exponentialRampToValueAtTime(hz, now + offset);
      harmonic.frequency.exponentialRampToValueAtTime(hz * 2.01, now + offset);
    }
    const volume = Math.max(0, Math.min(1, Number(settings.audio) / 100 || 0));
    output.gain.setValueAtTime(0, now);
    output.gain.linearRampToValueAtTime(volume * .12, now + .44);
    output.gain.linearRampToValueAtTime(volume * .21, now + 1.95);
    output.gain.linearRampToValueAtTime(0, now + 2.95);
    engine.connect(filter);
    harmonic.connect(filter);
    filter.connect(output);
    output.connect(sound.destination);
    for (const oscillator of [engine, harmonic]) {
      oscillator.start(now);
      oscillator.stop(now + 3);
    }
  }

  start.addEventListener('click', () => {
    dialog.classList.add('playing');
    start.disabled = true;
    skip.focus();
    try { playEngine(); } catch {}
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
