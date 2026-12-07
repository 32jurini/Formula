const progression = (() => {
  const rounds = ['Opening Round', 'Midseason Round', 'Season Finale'];
  const contracts = ['Development Seat', 'Challenger Seat', 'Factory Seat'];
  const upgrades = {
    hq: {label: 'HQ', name: 'Upgrade HQ', price: 3, max: 3},
    engineer: {label: 'Race engineer', name: 'Hire race engineer', price: 2, max: 1},
    commercial: {label: 'Commercial lead', name: 'Hire commercial lead', price: 2, max: 1},
    teammate: {label: 'Second driver', name: 'Sign Mika Hart', price: 4, max: 1}
  };

  function key(mode) {
    const account = accounts.current();
    return 'formula-progression:' + (account ? 'account:' + account.key : 'guest') + ':' + mode;
  }

  function read(mode) {
    try { return JSON.parse(localStorage.getItem(key(mode))); }
    catch { return null; }
  }

  function write(mode, state) {
    localStorage.setItem(key(mode), JSON.stringify(state));
  }

  function start(mode, name, driver, category) {
    if (read(mode)) return false;
    const season = {season: 1, round: 0, points: 0, wins: 0, titles: 0, history: [], last: null};
    write(mode, mode === 'team'
      ? {...season, name, driver, budget: 15, hq: 0, engineer: 0, commercial: 0, teammate: 0}
      : {...season, driver, category, contract: category === 'F1' ? 1 : 0, offer: null});
    return true;
  }

  function buy(item) {
    const state = read('team'), upgrade = upgrades[item];
    if (!state || !upgrade || state[item] >= upgrade.max || state.budget < upgrade.price) return false;
    state.budget -= upgrade.price;
    state[item]++;
    write('team', state);
    return true;
  }

  function accept() {
    const state = read('career');
    if (!state || state.offer === null) return false;
    state.contract = state.offer;
    state.offer = null;
    write('career', state);
    return true;
  }

  function nextSeason(mode) {
    const state = read(mode);
    if (!state || state.round !== rounds.length) return false;
    Object.assign(state, {season: state.season + 1, round: 0, points: 0, wins: 0, last: null});
    write(mode, state);
    return true;
  }

  function schedule(mode, state) {
    const target = 150 - state.round * 5 - Math.min(4, state.season - 1) * 2;
    return {
      target: mode === 'career' ? target - state.contract * 3 : target,
      round: rounds[state.round]
    };
  }

  function record(mode, season, round, seconds) {
    const state = read(mode);
    if (!state || state.season !== season || state.round !== round ||
        round >= rounds.length || !Number.isFinite(seconds) || seconds <= 0) return null;
    const {target} = schedule(mode, state);
    const points = seconds <= target ? 25 : seconds <= target * 1.08 ? 18 : seconds <= target * 1.2 ? 12 : 8;
    const teammatePoints = mode === 'team' ? 8 + 4 * state.teammate + 2 * state.engineer : 0;
    const income = mode === 'team' ? 2 + state.hq + state.commercial + Number(points === 25) : 0;
    if (mode === 'team') state.budget += income;
    state.last = {seconds, points, teammatePoints, income, round};
    state.points += points + teammatePoints;
    state.wins += Number(points === 25);
    state.round++;
    if (state.round === rounds.length) {
      const champion = state.points >= championshipTarget(mode);
      state.titles += Number(champion);
      state.history.unshift({season, points: state.points, champion});
      state.history = state.history.slice(0, 8);
      if (mode === 'career' && state.points >= 48 && state.contract < contracts.length - 1) {
        state.offer = state.contract + 1;
      }
    }
    write(mode, state);
    return state.last;
  }

  function championshipTarget(mode) { return mode === 'team' ? 78 : 54; }

  return {rounds, contracts, upgrades, read, start, buy, accept, nextSeason, schedule, record, championshipTarget};
})();
