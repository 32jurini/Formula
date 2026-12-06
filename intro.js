(() => {
  const dialog = document.querySelector('#startup');
  const start = document.querySelector('#play-intro');
  const skip = document.querySelector('#skip-intro');
  const seenKey = 'formula-startup-v2';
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
    const exhaust = sound.createOscillator();
    const intake = sound.createOscillator();
    const filter = sound.createBiquadFilter();
    const output = sound.createGain();
    const pan = sound.createStereoPanner();
    const volume = Math.max(0, Math.min(1, Number(settings.audio) / 100 || 0));

    exhaust.setPeriodicWave(sound.createPeriodicWave(
      new Float32Array(9),
      Float32Array.of(0, .40, .68, .38, .28, .15, .1, .06, .04)
    ));
    intake.type = 'triangle';
    const intakeGain = sound.createGain();
    intakeGain.gain.value = .13;

    // Fast shifts interrupt the climb before the flyby drops away in pitch.
    const revs = [
      [0, 212], [.38, 365], [.64, 510], [.69, 402],
      [1.12, 590], [1.17, 474], [1.65, 705], [1.70, 574],
      [2.02, 790], [2.14, 633], [2.36, 495], [3, 256]
    ];
    for (const [offset, hz] of revs) {
      exhaust.frequency.exponentialRampToValueAtTime(hz, now + offset);
      intake.frequency.exponentialRampToValueAtTime(hz * 2.02, now + offset);
    }

    const noiseBuffer = sound.createBuffer(1, sound.sampleRate * 3, sound.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const airflow = sound.createBufferSource();
    airflow.buffer = noiseBuffer;
    const airFilter = sound.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.value = 1150;
    airFilter.Q.value = .65;
    const airGain = sound.createGain();
    airGain.gain.value = .19;
    airflow.connect(airFilter).connect(airGain).connect(output);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(4900, now + 2);
    filter.frequency.exponentialRampToValueAtTime(780, now + 3);
    exhaust.connect(filter);
    intake.connect(intakeGain).connect(filter);
    filter.connect(output);
    output.gain.setValueAtTime(0, now);
    for (const [offset, gain] of [
      [.45, .06], [.64, .13], [.69, .05], [1.12, .20], [1.17, .09],
      [1.65, .28], [1.70, .15], [2.02, .39], [2.33, .17], [3, 0]
    ]) {
      output.gain.linearRampToValueAtTime(volume * gain, now + offset);
    }

    pan.pan.setValueAtTime(-.65, now);
    pan.pan.linearRampToValueAtTime(-.25, now + 1.8);
    pan.pan.linearRampToValueAtTime(.47, now + 2.18);
    pan.pan.linearRampToValueAtTime(.75, now + 3);
    output.connect(pan).connect(sound.destination);
    for (const source of [exhaust, intake, airflow]) {
      source.start(now);
      source.stop(now + 3);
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
