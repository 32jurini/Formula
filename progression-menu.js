const careerDrivers = [
  ['Max Verstappen', 'F1'], ['Lando Norris', 'F1'], ['Kimi Antonelli', 'F1'],
  ['Freddie Slater', 'F2'], ['Joshua Dürksen', 'F2'], ['Ritomo Miyata', 'F2']
];

function setupProgression(mode) {
  const isTeam = mode === 'team';
  return panel(isTeam ? 'Found your team' : 'Choose your driver', `
    <form id="progression-form" data-mode="${mode}" method="post" class="progression-form">
      ${isTeam ? '<label class="field"><span>Team name</span><input name="teamName" required maxlength="28" placeholder="Your team name"></label>' : ''}
      <label class="field"><span>${isTeam ? 'Lead driver' : 'Driver name for My Driver'}</span>
        <input name="driver" ${isTeam ? 'required' : ''} maxlength="24" value="${esc(settings.driver)}">
      </label>
      ${isTeam ? '' : `<label class="field"><span>Race as</span><select name="selection">
        <option value="self">My Driver</option>${careerDrivers.map(([name, series], index) =>
          `<option value="${index}">${esc(name)} · ${series}</option>`).join('')}
        </select></label>`}
      <p class="progression-message" role="alert"></p>
      <button class="primary" type="submit">${isTeam ? 'Create team' : 'Start career'} <span aria-hidden="true">›</span></button>
    </form>`) + panel(isTeam ? 'Your 11th team' : 'Career format',
      note(isTeam
        ? 'Start with a $15M budget and two drivers. Invest in your HQ, hire staff, and score as a team.'
        : 'Run timed rounds, earn contract offers, and chase a title across multiple seasons.') +
      note('This build uses three solo Albert Park rounds per season. Your progress is saved in this browser.'));
}

function seasonPanel(mode, state) {
  const complete = state.round === progression.rounds.length;
  const {target, round} = progression.schedule(mode, state);
  const goal = progression.championshipTarget(mode);
  const last = state.last;
  return panel('Season ' + state.season, `
    <div class="progression-stats">
      <div><strong>${state.points}</strong><span>Points</span></div>
      <div><strong>${state.wins}</strong><span>Round wins</span></div>
      <div><strong>${state.titles}</strong><span>Titles</span></div>
    </div>
    ${last ? note('Last round: ' + last.seconds.toFixed(3) + 's · ' + last.points + ' driver points' +
      (mode === 'team' ? ' + ' + last.teammatePoints + ' teammate points · $' + last.income + 'M income' : '')) : ''}
    ${complete
      ? note(state.points >= goal ? 'Championship won with ' + state.points + ' points.' : 'Season complete. Title target: ' + goal + ' points.') +
        '<button class="primary" data-progression="next">Start next season <span aria-hidden="true">›</span></button>'
      : note(round + ' · Albert Park · Win target: ' + target + ' seconds. Season title target: ' + goal + ' points.') +
        `<a class="primary" href="./time-trial.html?mode=${mode}">Drive round <span aria-hidden="true">›</span></a>`}
    ${state.history.length ? '<details><summary>Season history</summary><ul>' + state.history.map(item =>
      '<li>Season ' + item.season + ' · ' + item.points + ' points' + (item.champion ? ' · Champion' : '') + '</li>').join('') + '</ul></details>' : ''}
  `);
}

function teamPanel(state) {
  const effects = {
    hq: '$1M more income per round per upgrade',
    engineer: '+2 simulated teammate points per round',
    commercial: '+$1M income per round',
    teammate: '+4 simulated teammate points per round'
  };
  const items = Object.entries(progression.upgrades).map(([key, item]) => {
    const done = state[key] >= item.max;
    return `<div class="management-row">
      <div><strong>${item.label}</strong><small>${effects[key]}</small></div>
      <button class="back" data-progression="${key}" ${done || state.budget < item.price ? 'disabled' : ''}>
        ${done ? (key === 'hq' ? 'Max level' : 'Signed') : item.name + ' · $' + item.price + 'M'}
      </button>
    </div>`;
  }).join('');
  return panel(esc(state.name), `
    <div class="progression-stats">
      <div><strong>$${state.budget}M</strong><span>Budget</span></div>
      <div><strong>${state.hq + 1}</strong><span>HQ level</span></div>
    </div>
    <div class="field"><span>Lead driver</span><strong>${esc(state.driver)}</strong></div>
    <div class="field"><span>Second driver</span><strong>${state.teammate ? 'Mika Hart' : 'Alex Vale'}</strong></div>
    ${items}
    <p class="progression-message" role="status"></p>
  `);
}

function driverPanel(state) {
  return panel(esc(state.driver), `
    <div class="field"><span>Contract</span><strong>${progression.contracts[state.contract]}</strong></div>
    ${state.offer !== null
      ? note('New offer: ' + progression.contracts[state.offer]) + '<button class="primary" data-progression="accept">Accept contract <span aria-hidden="true">›</span></button>'
      : note('Score at least 48 points in a season to qualify for the next contract tier.')}
    <p class="progression-message" role="status"></p>
  `);
}

function renderProgression(mode) {
  const state = progression.read(mode);
  if (!state) return setupProgression(mode);
  return seasonPanel(mode, state) + (mode === 'team' ? teamPanel(state) : driverPanel(state));
}

document.addEventListener('submit', event => {
  if (event.target.id !== 'progression-form') return;
  event.preventDefault();
  const form = event.target;
  const {mode} = form.dataset;
  const values = new FormData(form);
  const driver = String(values.get('driver')).trim();
  const name = String(values.get('teamName') ?? '').trim();
  const selected = mode === 'career' && values.get('selection') !== 'self'
    ? careerDrivers[Number(values.get('selection'))] : null;
  const message = form.querySelector('.progression-message');
  if ((!driver && !selected) || (mode === 'team' && !name)) {
    message.textContent = 'Enter a name to continue.';
    return;
  }
  try {
    progression.start(mode, name, selected?.[0] ?? driver, selected?.[1] ?? 'My Driver');
    show(mode, true);
  } catch {
    message.textContent = 'This browser could not save your progress.';
  }
});

document.addEventListener('click', event => {
  const button = event.target.closest('[data-progression]');
  if (!button || button.disabled) return;
  const action = button.dataset.progression;
  const mode = location.hash.slice(1);
  try {
    if (action === 'next') progression.nextSeason(mode);
    else if (action === 'accept') progression.accept();
    else progression.buy(action);
    show(mode, true);
  } catch {
    const message = document.querySelector('.progression-message');
    if (message) message.textContent = 'This browser could not save your progress.';
  }
});

window.addEventListener('pageshow', event => {
  const mode = location.hash.slice(1);
  if (event.persisted && (mode === 'team' || mode === 'career')) show(mode);
});
