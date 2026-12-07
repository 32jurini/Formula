const defaults={session:'Grid Race',circuit:circuits[0],laps:'15',difficulty:'Professional',weather:'Dynamic',assists:'Authentic',camera:'Cockpit',audio:'80',driver:'NIKO',livery:'crimson'};
function settingsKey() {
  const account = accounts.current();
  return account ? 'formula-settings:' + account.key : 'formula-settings';
}

function loadSettings() {
  const account = accounts.current();
  const profileDefaults = {...defaults, driver: account?.username ?? defaults.driver};
  try {
    const saved = {...profileDefaults, ...JSON.parse(localStorage.getItem(settingsKey()) || '{}')};
    if (!circuits.includes(saved.circuit)) saved.circuit = circuits[0];
    return saved;
  } catch {
    return profileDefaults;
  }
}

let settings = loadSettings();
const save = () => {
  try { localStorage.setItem(settingsKey(), JSON.stringify(settings)); } catch {}
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const field=(label,key,items)=>'<label class="field"><span>'+label+'</span><select data-setting="'+key+'">'+items.map(x=>'<option '+(settings[key]===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>';
const panel=(title,body)=>'<section class="panel"><h3>'+title+'</h3>'+body+'</section>';
const note=s=>'<p class="note">'+s+'</p>';
const badge='<span class="badge">PLANNED FEATURE</span>';
const playerProgress = {tier: 'Rookie', level: 1};
function accountForm(create) {
  const title = create ? 'Create account' : 'Sign in';
  return `<section class="panel auth-panel">
    <form id="account-form" method="post" data-create="${create}" aria-label="${title}">
      <label>Username
        <input name="username" autocomplete="username" required minlength="3" maxlength="24"
          pattern="[A-Za-z0-9_]{3,24}" aria-describedby="username-help">
      </label>
      <p id="username-help">3–24 letters, numbers, or underscores.</p>
      <label>Password
        <input name="password" type="password" required ${create ? 'minlength="8"' : ''}
          maxlength="128" autocomplete="${create ? 'new-password' : 'current-password'}">
      </label>
      ${create ? '<p>Use at least 8 characters and choose a password unique to FORMULA.</p>' : ''}
      <p class="auth-error" role="alert"></p>
      <button type="submit" class="primary">${title} <span aria-hidden="true">›</span></button>
    </form>
    <button class="auth-switch" data-page="${create ? 'signin' : 'create'}">
      ${create ? 'Already have a profile? Sign in' : 'New driver? Create an account'}
    </button>
  </section>`;
}

function sessionLink() {
  const track = trackCatalog.find(item => item.name === settings.circuit);
  const query = new URLSearchParams({track:track.id, session:settings.session === 'Grid Race' ? 'race' : 'trial', difficulty:settings.difficulty});
  return './time-trial.html?' + query;
}

const pages={
signin: ['PLAYER HUB', 'Sign in', 'Your FORMULA profile is stored in this browser.', () => accountForm(false)],
create: ['PLAYER HUB', 'Create account', 'Create a FORMULA profile for this browser.', () => accountForm(true)],
hub: ['PADDOCK', 'Player Hub', 'Manage your driver profile and view your current standing.', () =>
  panel('Driver profile',
    '<label class="field">Driver name<input data-setting="driver" maxlength="24" value="' +
    esc(settings.driver) + '"></label>' + (accounts.current() ? '<button id="signOut" class="auth-switch">Sign out</button>' : '<button class="auth-switch" data-page="signin">Sign in</button>')) +
  panel('Driver standing',
    '<div class="field"><span>Tier</span><strong>' + playerProgress.tier + '</strong></div>' +
    '<div class="field"><span>Level</span><strong>' + playerProgress.level + '</strong></div>' +
    note('Career progression is planned for a future build.'))
],
race: ['01 / COMPETE', 'Play Now', 'Choose a circuit, then set up your car in the pit lane.', () =>
  panel('Session setup', field('Circuit', 'circuit', circuits) +
    field('Session', 'session', ['Grid Race', 'Time Trial']) +
    field('AI difficulty', 'difficulty', ['Rookie','Club','Professional','Elite']) +
    '<a id="drive-selected" class="primary" href="' + esc(sessionLink()) + '">Enter pit lane <span aria-hidden="true">›</span></a>') +
  panel('Race formats', note('Grid Race: three laps against seven AI opponents. Difficulty changes their braking and pace.') +
    note('Time Trial: solo laps and a separate personal best at each circuit.'))],
team: ['02 / MANAGE', 'My Team', 'Run the 11th team as owner and team principal, and take its lead seat.', () => renderProgression('team')],
career: ['03 / PROGRESS', 'Driver Career', 'Earn contracts and chase championships across multiple seasons.', () => renderProgression('career')],
garage:['03 / ENGINEERING','The garage','Configure the visual identity of your F-01 prototype.',()=>panel('F-01 prototype','<img class="preview-car" src="car.svg" alt="F-01 concept" style="filter:'+({crimson:'none',blue:'hue-rotate(210deg)',gold:'hue-rotate(45deg)',silver:'grayscale(1)'}[settings.livery])+'">')+panel('Livery concept','<div class="swatches">'+Object.entries({crimson:'#fa394b',blue:'#438cff',gold:'#e5b546',silver:'#aeb6c4'}).map(([k,v])=>'<button class="swatch '+(settings.livery===k?'selected':'')+'" aria-pressed="'+(settings.livery===k)+'" aria-label="'+k+'" data-livery="'+k+'" style="background:'+v+'"></button>').join('')+'</div>'+note('Your livery preference is stored. Mechanical adjustments will be introduced with vehicle physics.'))],
online:['04 / CONNECT','Multiplayer','The paddock is better with friends.',()=>panel('Private lobbies',badge+note('Online sessions, friend invitations and dedicated race synchronization are planned. Multiplayer is in development.'))+panel('Race formats',note('Future formats: sprint races, full Grand Prix weekends and private championships.'))],
settings:['05 / CONFIGURE','Settings','Personalize your Formula experience.',()=>panel('Driving preferences',field('Driving assists','assists',['Authentic','Balanced','Full assists'])+field('Default camera','camera',['Cockpit','TV pod','Chase'])+field('AI difficulty','difficulty',['Rookie','Club','Professional','Elite']))+panel('Profile & audio','<label class="field">Driver name<input data-setting="driver" maxlength="24" value="'+esc(settings.driver)+'"></label><label class="field">Master volume<input type="range" min="0" max="100" data-setting="audio" value="'+esc(settings.audio)+'"></label>'+note('Changes are saved automatically. Driving and audio preferences will be applied when gameplay is added.')+'<button class="primary" id="reset">RESET SETTINGS</button>')]
};

const home = document.querySelector('#home');
const detail = document.querySelector('#detail');
const navigation = document.querySelector('#nav');
const sectionTitle = document.querySelector('#sectionTitle');
const panelContent = document.querySelector('#panel');
document.querySelector('[data-player-tier]').textContent = playerProgress.tier;
document.querySelector('[data-player-level]').textContent = playerProgress.level;

function updateProfile() {
  const name = String(settings.driver ?? "").trim() || defaults.driver;
  const profile = document.querySelector('.profile');
  const signedIn = Boolean(accounts.current());
  profile.dataset.page = signedIn ? 'hub' : 'signin';
  profile.setAttribute('aria-label', signedIn ? 'Open driver profile' : 'Sign in');
  profile.querySelector('b').textContent = signedIn ? name : 'Sign in';
  profile.querySelector('.avatar').textContent = signedIn ? Array.from(name)[0].toUpperCase() : '↗';
}

function show(page, moveFocus = false) {
  if (!Object.hasOwn(pages, page)) page = 'home';
  const isHome = page === 'home';
  home.hidden = !isHome;
  detail.hidden = isHome;
  navigation.hidden = isHome;
  navigation.querySelectorAll('button').forEach(button => {
    const active = button.dataset.page === page;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });

  if (!isHome) {
    const [tag, title, description, render] = pages[page];
    document.querySelector('#sectionTag').textContent = tag;
    sectionTitle.textContent = title;
    document.querySelector('#sectionDesc').textContent = description;
    panelContent.innerHTML = render();
  }

  const hubLink = document.querySelector('.hub-link');
  if (page === 'hub') hubLink.setAttribute('aria-current', 'page');
  else hubLink.removeAttribute('aria-current');
  updateProfile();
  if (moveFocus) {
    const target = isHome ? home.querySelector('.mode.current') : sectionTitle;
    target.focus({preventScroll: true});
    window.scrollTo(0, 0);
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;

  if (button.dataset.page !== undefined) {
    const page = button.dataset.page;
    if (location.hash !== '#' + page) location.hash = page;
  } else if (button.id === 'signOut') {
    accounts.signOut();
    settings = loadSettings();
    location.hash = 'home';
  } else if (button.dataset.livery) {
    settings.livery = button.dataset.livery;
    save();
    show('garage');
    panelContent.querySelector('.swatch.selected').focus();
  } else if (button.id === 'reset') {
    settings = {...defaults, driver: accounts.current()?.username ?? defaults.driver};
    save();
    show('settings');
    document.querySelector('#reset').focus();
  } else if (button.id === 'saveRace') {
    save();
    button.textContent = 'RACE SETUP SAVED ✓';
  }
});

document.addEventListener('change', event => {
  const key = event.target.dataset.setting;
  if (!Object.hasOwn(defaults, key)) return;
  settings[key] = event.target.value;
  save();
  updateProfile();
  const drive = document.querySelector('#drive-selected');
  if (drive) drive.href = sessionLink();
  const saveRace = document.querySelector('#saveRace');
  if (saveRace) saveRace.textContent = 'SAVE RACE SETUP ✓';
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'account-form') return;
  event.preventDefault();
  const button = form.querySelector('[type=submit]');
  if (button.disabled) return;

  const message = form.querySelector('.auth-error');
  const fields = new FormData(form);
  message.textContent = '';
  button.disabled = true;
  try {
    const error = await accounts.authenticate(
      fields.get('username'), fields.get('password'), form.dataset.create === 'true'
    );
    if (error) {
      message.textContent = error;
      return;
    }
    settings = loadSettings();
    location.hash = 'hub';
  } catch {
    message.textContent = 'Unable to access this browser’s local profile storage.';
  } finally {
    button.disabled = false;
  }
});

window.addEventListener('hashchange', () => show(location.hash.slice(1), true));
show(location.hash.slice(1));
