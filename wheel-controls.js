export const controls = [
  {id:'radio', label:'RADIO', name:'Radio', key:'T', x:.183,y:.084,color:'#286a7b', use:'Ask the engineer for session or car information.'},
  {id:'drs', label:'DRS', name:'DRS', key:'F', x:.139,y:.086,color:'#216b62', use:'Open the rear wing on a marked straight at speed. Braking closes it.'},
  {id:'pit', label:'PIT', name:'Pit Confirm', key:'P', x:.179,y:.035,color:'#963d25', use:'Call the crew before entering the marked pit lane.'},
  {id:'drink', label:'DRINK', name:'Drink', key:'H', x:.174,y:-.013,color:'#5b526f', use:'Send a short drink pulse when you have a moment on a straight.'},
  {id:'mark', label:'MARK', name:'Mark / Accept', key:'M', x:.159,y:-.058,color:'#3d713f', use:'Save an adjustment or tag a telemetry sample for review.'},
  {id:'cancel', label:'X', name:'Cancel / Reset', key:'X', x:.145,y:-.100,color:'#71433f', use:'Discard the pending adjustment or clear the wheel message.'},
  {id:'pls', label:'PLS', name:'Pit Limiter', key:'L', x:-.139,y:.086,color:'#a53c38', use:'Engage before crossing the pit entry line. Release it after the exit.'},
  {id:'ot', label:'OT', name:'Overtake', key:'Space', x:-.183,y:.084,color:'#2868ad', use:'Hold for extra hybrid power when accelerating. Watch the battery.'},
  {id:'neutral', label:'N', name:'Neutral', key:'N', x:-.179,y:.035,color:'#577148', use:'Select neutral when stopped or moving slowly in the pits.'},
  {id:'plus', label:'+1', name:'+1', key:'=', x:-.174,y:-.013,color:'#577148', use:'Increase the selected setting by one step.'},
  {id:'minus', label:'−1', name:'−1', key:'-', x:-.162,y:-.054,color:'#5e6372', use:'Decrease the selected setting by one step.'},
  {id:'ten', label:'+10', name:'+10', key:'0', x:-.150,y:-.096,color:'#887740', use:'Increase the selected setting by ten steps.'},
  {id:'bb', label:'BB', name:'Brake Balance', key:'B', x:.095,y:-.092,color:'#289d79', dial:true, use:'Move brake balance forward for stability or rearward to help rotation.'},
  {id:'diff', label:'DIFF', name:'Differential', key:'J', x:.031,y:-.092,color:'#a380c5', dial:true, use:'Adjust how strongly the rear wheels are coupled through a corner.'},
  {id:'strat', label:'STRAT', name:'Strat / Engine Mode', key:'K', x:-.034,y:-.092,color:'#5489c8', dial:true, use:'Select Save, Balanced, or Attack deployment.'},
  {id:'menu', label:'MENU', name:'Menu', key:'U', x:-.099,y:-.092,color:'#b29347', dial:true, use:'Cycle through display page, brightness, and radio volume.'},
  {id:'up', label:'UP', name:'Right Gear Paddle', key:'E', x:-.211,y:.024, paddle:true, use:'Upshift as the shift lights fill. First pull switches to manual.'},
  {id:'down', label:'DOWN', name:'Left Gear Paddle', key:'Q', x:.211,y:.024, paddle:true, use:'Downshift under braking to match corner speed.'},
  {id:'clutchLeft', label:'CL', name:'Left Clutch Paddle', key:'[', x:.204,y:-.048,paddle:true, use:'Hold to disconnect drive during a start. Release to engage.'},
  {id:'clutchRight', label:'CL', name:'Right Clutch Paddle', key:']', x:-.204,y:-.048,paddle:true, use:'Hold to disconnect drive during a pit exit. Release to engage.'}
];

const bounds = {
  bb: [50, 66, 1, '% front'],
  diff: [20, 100, 5, '% lock'],
  strat: [0, 2, 1, ''],
  page: [0, 2, 1, ''],
  brightness: [25, 100, 5, '%'],
  volume: [0, 100, 5, '%']
};
const labels = {bb:'Brake balance', diff:'Differential', strat:'Engine mode',
  page:'Display page', brightness:'Brightness', volume:'Radio volume'};
const maps = ['Save','Balanced','Attack'];
const pages = ['Race','Energy','Telemetry'];
const upSpeeds = [85,119,154,193,231,270,307,354];

export function createWheelControls(tell, animate, radio) {
  const values = {bb:58, diff:55, strat:1, page:0, brightness:85, volume:60};
  const data = {gear:1, manual:false, battery:100, drs:false, eligible:false, limiter:false,
    pit:false, clutch:0, revs:0, drinks:5, markers:0, lastMark:null, values, editing:null, draft:0};
  const held = new Set();
  let environment = {speed:0, lap:null, zone:false, inPit:false};
  let gearLock = 0, drinkLock = 0, pitHold = 0, menuIndex = -1;
  const menuItems = ['page','brightness','volume'];

  function format(key, value) {
    if (key === 'strat') return maps[value];
    if (key === 'page') return pages[value];
    return value + bounds[key][3];
  }

  function edit(key) {
    data.editing = key;
    data.draft = values[key];
    tell(labels[key] + ' · ' + format(key,data.draft) + ' · +/−, then MARK');
  }

  function press(id) {
    if (held.has(id)) return;
    animate(id);
    if (['ot','clutchLeft','clutchRight'].includes(id)) held.add(id);
    switch (id) {
      case 'radio': {
        const message = data.pit ? 'Box this lap. Engage the limiter at the entry line.' :
          data.battery < 25 ? 'Low battery. Brake to harvest and use Save mode.' :
          environment.zone ? 'DRS available on this straight. Close it before the corner.' :
          'Brake balance ' + values.bb + ' percent front. Battery ' + Math.round(data.battery) + ' percent.';
        tell('Engineer · ' + message);
        radio(message, values.volume);
        break;
      }
      case 'pls':
        data.limiter = !data.limiter;
        if(data.limiter) data.drs = false;
        tell(data.limiter ? 'Pit limiter · 80 km/h' : 'Pit limiter off');
        break;
      case 'ot':
        tell(data.battery > 2 ? 'Overtake held · deploys under throttle' : 'Overtake unavailable · battery low');
        break;
      case 'drs':
        if (data.drs) { data.drs = false; tell('DRS closed'); }
        else if(data.eligible) { data.drs = true; tell('DRS open'); }
        else tell('DRS unavailable · designated straight, 90 km/h, no braking');
        break;
      case 'pit':
        data.pit = !data.pit;
        tell(data.pit ? 'Box confirmed · follow the pit lane on the start straight' : 'Pit request cancelled');
        break;
      case 'drink':
        if(drinkLock > 0) break;
        if(data.drinks > 0) { data.drinks--; drinkLock = 3; tell('Drink pump · ' + data.drinks + ' doses left'); }
        else tell('Drinks reservoir empty');
        break;
      case 'neutral':
        if (environment.speed * 3.6 > 30) { tell('Neutral locked above 30 km/h'); break; }
        data.manual = true; data.gear = 0; tell('Neutral selected');
        break;
      case 'up':
      case 'down': {
        if (gearLock > 0) break;
        const gear = Math.min(8,Math.max(1,data.gear + (id === 'up' ? 1 : -1)));
        if (id === 'down' && gear < data.gear && environment.speed * 3.6 > upSpeeds[gear-1] * 1.09) {
          tell('Downshift blocked · revs too high'); break;
        }
        data.manual = true; data.gear = gear; gearLock = .14;
        break;
      }
      case 'bb':
      case 'diff':
      case 'strat': edit(id); break;
      case 'menu':
        menuIndex = (menuIndex + 1) % menuItems.length;
        edit(menuItems[menuIndex]);
        break;
      case 'plus':
      case 'minus':
      case 'ten':
        if (!data.editing) { tell('Select BB, DIFF, STRAT or MENU first'); break; }
        {
          const [low,high,step] = bounds[data.editing];
          data.draft = Math.min(high,Math.max(low,data.draft + step * (id === 'ten' ? 10 : id === 'minus' ? -1 : 1)));
          tell(labels[data.editing] + ' · ' + format(data.editing,data.draft));
        }
        break;
      case 'mark':
        if(data.editing) {
          values[data.editing] = data.draft;
          tell(labels[data.editing] + ' set · ' + format(data.editing,data.draft));
          data.editing = null;
        } else {
          data.markers++;
          data.lastMark = {speed:Math.round(environment.speed * 3.6), lap:environment.lap, gear:data.gear};
          tell('Telemetry marked · #' + data.markers);
        }
        break;
      case 'cancel':
        data.editing = null;
        tell('');
        break;
      case 'clutchLeft':
      case 'clutchRight': tell('Clutch pulled'); break;
    }
  }

  function update(dt, race) {
    environment = race;
    gearLock = Math.max(0, gearLock-dt);
    drinkLock = Math.max(0, drinkLock-dt);
    const kph = race.speed*3.6;
    const clutched = held.has('clutchLeft') || held.has('clutchRight');
    data.clutch = clutched ? 1 : Math.max(0, data.clutch - dt*3.8);
    if (!data.manual) {
      const previous = data.gear;
      while (data.gear < 8 && kph > upSpeeds[data.gear-1]) data.gear++;
      while (data.gear > 1 && kph < upSpeeds[data.gear-2]-12) data.gear--;
      if(previous !== data.gear) { animate(previous < data.gear ? 'up':'down'); gearLock = .10; }
    }
    const ceiling = upSpeeds[data.gear-1] ?? upSpeeds[0];
    const floor = (upSpeeds[data.gear-2] ?? 0)*.78;
    data.revs = Math.min(1,Math.max(.12,(kph-floor)/(ceiling-floor)));
    data.eligible = race.zone && !race.inPit && !data.limiter && race.brake < .03 && kph >= 90;
    if (!data.eligible) data.drs = false;
    const boost = held.has('ot') && data.battery > 2 && race.throttle > .35 &&
      !race.inPit && !data.limiter && data.gear > 0 && data.clutch < .15;
    const deployment = boost ? 15 : values.strat === 2 && race.throttle > .75 ? 4 : 0;
    data.battery = Math.min(100,Math.max(0,data.battery + dt*(race.brake*(values.strat === 0 ? 11 : 7) - deployment)));
    data.boost = boost;
    if (race.inBox && data.pit && kph < 2) {
      pitHold += dt;
      if (pitHold >= (race.serviceTime ?? 2.5)) {
        data.pit = false; data.battery = 100; data.drinks = 5;
        tell('Pit service complete · release limiter at exit');
      }
    } else pitHold = 0;

    return {
      power: (data.gear ? 1 : 0)*(1-data.clutch)*(gearLock ? .28 : 1) *
        (data.revs >= 1 && data.manual && data.gear < 8 ? .12 : 1) *
        (values.strat === 0 ? .91 : values.strat === 2 && data.battery > 2 ? 1.05 : 1),
      boost: boost ? 3.2 : 0,
      brake: 1 - Math.abs(values.bb-58)*.013,
      rotation: 1 + (55-values.diff)*.0025 + (58-values.bb)*.006*race.brake
    };
  }

  function reset() {
    Object.assign(data,{gear:1,manual:false,battery:100,drs:false,limiter:false,pit:false,clutch:0,
      drinks:5,markers:0,lastMark:null,editing:null});
    held.clear(); gearLock=drinkLock=pitHold=0;
    tell('');
  }
  return {data,press,update,reset,release:id=>held.delete(id),releaseAll:()=>held.clear(),format};
}
