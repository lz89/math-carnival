import { h, createSvgFromStatic } from '../core/dom.js';
import { MAX_DELAY, CROSSING, createDispatchMissions, checkDispatch, dispatchTrip } from '../logic/deliveryDispatch.js';
import { mountDeliveryGame as mountPredictionRace } from './deliveryGame.js?v=1.7.0';

const cars = ['橙车', '蓝车'];
const titles = ['窄桥会车', '两份急单', '修桥日'];
const inks = ['#e38743', '#3e879e'];
const roads = { bridge: '窄桥', river: '河岸路' };
const button = (text, fn, css = 'btn btn-ghost') => h('button', { type: 'button', className: css, onClick: fn }, text);

function dispatchBoard(mission) {
  const truck = i => `<g class="dispatch-truck"><g transform="scale(${i ? -1 : 1} 1)" stroke="#344752" stroke-linejoin="round" stroke-width="1.5">
    <rect x="-14" y="-13" width="16" height="12" rx="2" fill="${inks[i]}"/><path d="M2-10h6l5 6v4H2z" fill="${inks[i]}"/>
    <path d="M4-8h3l3 4H4z" fill="#e3f2ef"/><circle cx="-9" r="2.7" fill="#374457"/><circle cx="8" r="2.7" fill="#374457"/></g></g>`;
  const board = createSvgFromStatic(`<svg class="dispatch-map" viewBox="0 0 360 138" role="img" aria-label="两辆车从河的两岸出发，橙车向右，蓝车向左，中间共用一座窄桥。">
    <rect width="360" height="138" rx="12" fill="#e9efda"/><path d="M158 0q27 37 6 78t-4 60h41q-11-39 8-68t-3-70" fill="#a5d5d9"/>
    ${mission.detour ? '<path d="M26 51l39 59h230l39-59" fill="none" stroke="#829c88" stroke-width="10" stroke-linejoin="round"/><text x="177" y="129" text-anchor="middle" fill="#394d46" font-size="11">河岸路</text>' : ''}
    <path d="M24 51H336" stroke="#bbaa89" stroke-width="13" stroke-linecap="round"/>
    <rect x="143" y="43" width="74" height="16" rx="2" fill="#cfa572" stroke="#876546" stroke-width="2"/>
    <path d="M150 44v14m10-14v14m10-14v14m10-14v14m10-14v14m10-14v14m10-14v14" stroke="#a57e55"/>
    <g font-size="12" font-family="sans-serif" font-weight="bold" text-anchor="middle" fill="#415855">
    <text x="30" y="19">${mission.orders[1].name}</text><text x="330" y="19">${mission.orders[0].name}</text>
    <text class="bridge-sign" x="180" y="29">窄桥</text></g>
    ${truck(0)}${truck(1)}</svg>`);
  const markers = [...board.querySelectorAll('.dispatch-truck')];
  const sign = board.querySelector('.bridge-sign');
  function draw(trips, time) {
    markers.forEach((node,i) => {
      const trip = trips?.[i];
      let x = 26, y = 51;
      if (trip?.route === 'river') {
        const progress = Math.max(0, Math.min(1, (time - trip.delay) / mission.detour));
        const corner = Math.min(1, progress / .18, (1-progress) / .18);
        if (progress < .18) x += corner * 39;
        else if (progress > .82) x = 334 - corner * 39;
        else x = 65 + (progress - .18) / .64 * 230;
        y += corner * 59;
      } else if (trip) {
        const approach = Math.min(1, Math.max(0, time-trip.delay) / mission.approach);
        const crossing = Math.min(1, Math.max(0, time-trip.entry) / CROSSING);
        const exit = Math.min(1, Math.max(0, time-trip.leave) / mission.exit);
        x += 117 * approach + 74 * crossing + 117 * exit;
      }
      node.setAttribute('transform', `translate(${i ? 360-x : x} ${y + (i ? 4 : -3)})`);
    });
    const closed = mission.closure && time >= mission.closure[0] && time < mission.closure[1];
    sign.textContent = closed ? '施工封桥' : '窄桥';
  }
  draw(null,0);
  return { board, draw };
}

function report(mission, { issue, trips }) {
  if (!issue) return `两份货都准时送到了！橙车在第 ${trips[0].arrival} 分钟到店，蓝车在第 ${trips[1].arrival} 分钟到店。`;
  const car = cars[issue.car];
  if (issue.kind === 'crowded') return `第 ${issue.time} 分钟，两辆车都要用桥。让一辆晚点出发，或者走另一条可用的路。`;
  if (issue.kind === 'closed') return `第 ${issue.time} 分钟，${car}要用的桥正在施工。要让整段过桥时间都避开施工。`;
  if (issue.kind === 'early') return `${car}第 ${issue.time} 分钟就到了，可是冷藏站要到第 ${mission.orders[issue.car].due} 分钟才接货。试试晚一点出发。`;
  return `第 ${issue.time} 分钟，${car}的交货时间到了。按这张计划，它要第 ${trips[issue.car].arrival} 分钟才到店。`;
}

export function mountDeliveryDispatch(container, context) {
  const { sfx, onPass, isModalOpen } = context;
  const root = h('section', { className: 'delivery-station dispatch-station' });
  container.append(root);
  let missions, level, plans, phase, frameId, raceCleanup, returnBar;
  function reset() {
    cancelAnimationFrame(frameId);
    missions = createDispatchMissions();
    start(0);
  }
  function prediction() {
    root.hidden = true;
    const back = button('返回调度挑战', () => {
      raceCleanup(); raceCleanup = null;
      returnBar.remove(); root.hidden = false;
      root.querySelector('header button').focus();
    });
    returnBar = h('div', { className: 'dispatch-return' }, back);
    container.append(returnBar);
    raceCleanup = mountPredictionRace(container, context);
  }
  function start(index) {
    level = index;
    phase = 'plan';
    plans = cars.map(() => ({ route: 'bridge', delay: 0 }));
    render();
  }
  function render() {
    const m = missions[level];
    const { board, draw } = dispatchBoard(m);
    const clock = h('strong', {}, '第 0 分钟');
    const result = h('div', { className: 'dispatch-result', role: 'status' });
    const selectors = [];
    const race = button('玩预测赛', prediction, 'btn btn-ghost btn-sm');
    const timetable = h('table', { className: 'dispatch-table', 'aria-label': '按分钟对照两辆车的计划' });
    function updateTable() {
      const trips = plans.map(plan => dispatchTrip(m,plan));
      const end = Math.max(...trips.map(trip => trip.arrival));
      const times = Array.from({length:end+1},(_,i)=>i);
      const rows = trips.map((trip,i) => h('tr', {}, h('th',{scope:'row'},cars[i]), ...times.map(t => {
        const word = t < trip.delay ? '等' : t === trip.arrival ? '到' : t > trip.arrival ? '·' :
          trip.entry !== null && t >= trip.entry && t < trip.leave ? '桥' : '路';
        return h('td', {className:word === '桥' ? 'on-bridge' : ''},word);
      })));
      timetable.replaceChildren(h('thead',{},h('tr',{},h('th',{scope:'col'},'分钟'),
        ...times.map(t=>h('th',{scope:'col'},t)))), h('tbody',{},...rows));
    }
    const planCards = cars.map((car,i) => {
      const order = m.orders[i];
      function select(label, options, key) {
        const field = h('select', { 'aria-label': car + label }, ...options.map(([value,text]) => h('option', { value }, text)));
        field.value = String(plans[i][key]);
        field.addEventListener('change', () => {
          plans[i][key] = key === 'delay' ? Number(field.value) : field.value;
          result.replaceChildren();
          updateTable();
          draw(null,0); clock.textContent = '第 0 分钟';
        });
        selectors.push(field);
        return h('label', {}, label, field);
      }
      const routeOptions = Object.entries(roads).filter(([id]) => m.detour !== null || id === 'bridge');
      return h('div', { className: 'dispatch-order', dataset: { car:i } },
        h('strong', {}, `${car} → ${order.name}`),
        h('p', {}, order.exact ? `只在第 ${order.due} 分钟接货` : `最晚第 ${order.due} 分钟送到`),
        m.detour ? select('路线',routeOptions,'route') : h('span', {}, '路线：窄桥'),
        select('发车',Array.from({length:MAX_DELAY+1},(_,n)=>[n,n ? `第 ${n} 分钟` : '马上（第 0 分钟）']), 'delay'));
    });
    updateTable();
    const go = button('按计划发车', () => {
      if (phase === 'done') {
        if (level < 2) start(level+1); else reset();
        return;
      }
      if (phase !== 'plan') return;
      const run = checkDispatch(m, plans);
      phase = 'running';
      sfx.click();
      go.disabled = race.disabled = true;
      selectors.forEach(f => { f.disabled = true; });
      result.textContent = '正在按你的时间表送货……';
      let elapsed = 0, last = performance.now();
      function tick(now) {
        if (!isModalOpen() && !document.hidden) elapsed += Math.max(0,Math.min(100,now-last)) / 650;
        last = now;
        const t = Math.min(elapsed,run.end);
        draw(run.trips,t);
        clock.textContent = `第 ${Math.floor(t)} 分钟`;
        if (t < run.end) { frameId = requestAnimationFrame(tick); return; }
        const message = report(m,run);
        const timeline = run.trips.map((trip,i) => `${cars[i]}：${trip.delay} 分发车 → ${trip.entry === null ? '走河岸路' : `${trip.entry} 分上桥，${trip.leave} 分下桥`} → ${trip.arrival} 分到店`);
        result.replaceChildren(h('strong', {}, message), ...timeline.map(line=>h('p',{},line)));
        race.disabled = go.disabled = false;
        if (run.issue) {
          phase = 'plan';
          selectors.forEach(f => { f.disabled = false; });
          sfx.wrong();
          context.showModal({ badge:'🚚', title:'这趟送货遇到了问题', desc:message,
            actions:[{label:'回去改计划', className:'btn-primary'}] });
          return;
        }
        phase = 'done';
        sfx.correct();
        go.textContent = level === 2 ? '再调度一轮' : '接下一单';
        if (level === 2) onPass({summary:'你安排了两辆车的路线和发车时间，让三组订单都准时送达！',
          bestNote:'调度挑战 · 三单准时送达', onReplay:reset});
        else go.focus({preventScroll:true});
      }
      frameId = requestAnimationFrame(tick);
    },'btn btn-primary');
    root.replaceChildren(
      h('header', {}, h('h2', {}, '小小送货员'), race),
      h('div', { className:'race-caption' }, h('strong',{},`第 ${level+1} / 3 单 · ${titles[level]}`),clock),
      board, h('p',{className:'dispatch-rule'}, '两车从河的两岸互送包裹。窄桥一次只能过一辆，前车下桥，后车就能上桥。'),
      h('div',{className:'dispatch-roads'},h('div',{},`窄桥：到桥 ${m.approach} 分 ＋ 过桥 ${CROSSING} 分 ＋ 到店 ${m.exit} 分`),
        m.detour ? h('div',{},`河岸路：从出发到店共 ${m.detour} 分，不用过桥。`) : null,
        m.closure ? h('strong',{},`施工：第 ${m.closure[0]} 分钟封桥，第 ${m.closure[1]} 分钟重新开放。`) : null),
      h('div',{className:'dispatch-orders'},...planCards),
      h('details',{className:'dispatch-planner'},h('summary',{},'看我的时间条'),
        h('p',{},'从第 0 分钟读起，每一列看同一分钟。上下都是“桥”，两辆车就会抢桥。'), timetable),
      h('div',{className:'dispatch-actions'},go),result);
  }
  reset();
  return () => { cancelAnimationFrame(frameId); raceCleanup?.(); returnBar?.remove(); root.remove(); };
}
