const defaults={circuit:'Aster Coast',laps:'15',difficulty:'Professional',weather:'Dynamic',assists:'Authentic',camera:'Cockpit',audio:'80',driver:'NIKO',livery:'crimson'};
let settings={...defaults};try{settings={...defaults,...JSON.parse(localStorage.getItem('formula-settings')||'{}')}}catch{}
const save=()=>{try{localStorage.setItem('formula-settings',JSON.stringify(settings))}catch{}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const field=(label,key,items)=>'<label class="field"><span>'+label+'</span><select data-setting="'+key+'">'+items.map(x=>'<option '+(settings[key]===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>';
const panel=(title,body)=>'<section class="panel"><h3>'+title+'</h3>'+body+'</section>';
const note=s=>'<p class="note">'+s+'</p>';
const badge='<span class="badge">PLANNED FEATURE</span>';
const playerProgress = {tier: 'Rookie', level: 1};
const pages={
hub: ['PADDOCK', 'Player Hub', 'Manage your driver profile and view your current standing.', () =>
  panel('Driver profile',
    '<label class="field">Driver name<input data-setting="driver" maxlength="24" value="' +
    esc(settings.driver) + '"></label>') +
  panel('Driver standing',
    '<div class="field"><span>Tier</span><strong>' + playerProgress.tier + '</strong></div>' +
    '<div class="field"><span>Level</span><strong>' + playerProgress.level + '</strong></div>' +
    note('Career progression is planned for a future build.'))
],
race:['01 / COMPETE','Race weekend','Prepare your Grand Prix. Your selections are saved for the upcoming driving build.',()=>panel('Session configuration',field('Circuit','circuit',['Aster Coast','Granite Valley','Solstice Park'])+field('Race laps','laps',['5','15','30','Full distance'])+field('AI difficulty','difficulty',['Rookie','Club','Professional','Elite'])+field('Weather','weather',['Clear','Dynamic','Rain'])+'<button class="primary" id="saveRace">SAVE RACE SETUP <span>✓</span></button>')+panel('Race control',badge+note('Practice, qualifying and race sessions are planned for the next gameplay phase. This build supports session setup.'))],
career:['02 / PROGRESS','Driver career','Your journey from rookie to champion starts here.',()=>panel('Driver identity','<label class="field">Driver name<input data-setting="driver" maxlength="24" value="'+esc(settings.driver)+'"></label>'+note('Your driver name is saved locally.'))+panel('Career roadmap',badge+note('Team contracts, season calendars, rivalries, driver ratings and championship progression will arrive with the career system.'))],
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
  document.querySelector('.profile b').textContent = name;
  document.querySelector('.avatar').textContent = Array.from(name)[0].toUpperCase();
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
  } else if (button.dataset.livery) {
    settings.livery = button.dataset.livery;
    save();
    show('garage');
    panelContent.querySelector('.swatch.selected').focus();
  } else if (button.id === 'reset') {
    settings = {...defaults};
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
  const saveRace = document.querySelector('#saveRace');
  if (saveRace) saveRace.textContent = 'SAVE RACE SETUP ✓';
});

window.addEventListener('hashchange', () => show(location.hash.slice(1), true));
show(location.hash.slice(1));
