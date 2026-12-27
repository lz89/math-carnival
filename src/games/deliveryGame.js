import { h, createSvgFromStatic } from '../core/dom.js';
import { createDeliveryRaces, raceFrame, raceTimes } from '../logic/deliveryRace.js';
import { mountDeliveryPractice } from './deliveryPractice.js';

const choices = { bridge: '小桥车先到', river: '河边车先到', tie: '同时到达' };
const names = { bridge: '小桥车', river: '河边车' };
const colors = { bridge: '#d67538', river: '#347986' };
function truck(color) {
  return `<g stroke="#324958" stroke-width="1.6" stroke-linejoin="round">
    <rect x="-13" y="-12" width="15" height="11" rx="2" fill="${color}"/>
    <path d="M2-9h6l5 5v4H2z" fill="${color}"/><path d="M4-7h3l3 4H4z" fill="#e2f8f6"/>
    <circle cx="-8" cy="0" r="2.8" fill="#3c4754"/><circle cx="8" cy="0" r="2.8" fill="#3c4754"/></g>`;
}

function drawMap(race) {
  const unit = 260 / race.steps;
  const endY = 74 + race.depth * unit;
  const segment = (x,y) => `<circle cx="${x}" cy="${y}" r="2.3" fill="#fdf6df"/>`;
  const markers = [];
  for (let i = 0; i <= race.steps; i++) {
    markers.push(segment(45 + i * unit, 50), segment(45 + i * unit, endY));
  }
  for (let i = 0; i < race.depth; i++) {
    markers.push(segment(45, 74 + i * unit), segment(305, 74 + i * unit));
  }
  // Coordinates are in road units; the same scale drives the animated trucks.
  const board = createSvgFromStatic(`<svg class="race-map" viewBox="0 0 350 ${endY + 20}" role="img" aria-label="两辆车从同一配送站出发，沿小桥路或河边路前往同一家店">
    <rect width="350" height="${endY + 20}" rx="13" fill="#eaf2db"/>
    <path d="M${45+race.stop*unit+15} 0q-25 46-20 91t-19 ${endY}" fill="none" stroke="#a7dbe0" stroke-width="40"/>
    <path d="M45 50H305" fill="none" stroke="#bd865d" stroke-width="10" stroke-linecap="round"/>
    <path d="M45 74V${endY}H305V74" fill="none" stroke="#699c9a" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>
    <rect x="${45+race.stop*unit-13}" y="42" width="26" height="16" rx="3" fill="#c39364" stroke="#7b604c"/>
    ${markers.join('')}
    <g fill="#35575a" font-family="sans-serif" text-anchor="middle" font-size="13" font-weight="700"><text x="45" y="19">配送站</text><text x="305" y="19">小店</text></g>
    <g class="race-truck-bridge">${truck(colors.bridge)}</g><g class="race-truck-river">${truck(colors.river)}</g>
    </svg>`);
  const bridge = board.querySelector('.race-truck-bridge');
  const river = board.querySelector('.race-truck-river');
  return { board, position(frame) {
    bridge.setAttribute('transform', `translate(${45 + frame.bridgeX * unit} 50)`);
    river.setAttribute('transform', `translate(${45 + frame.riverX * unit} ${74 + frame.riverY * unit})`);
  }};
}

export function mountDeliveryGame(container, context) {
  const { sfx, onPass, isModalOpen } = context;
  const root = h('section', { className: 'delivery-station race-station' });
  container.append(root);
  let races, round, score, phase, animation, practiceCleanup, award;
  function restart() {
    cancelAnimationFrame(animation);
    races = createDeliveryRaces(); round = 0; score = 0; award = null;
    showRound();
  }
  function practice() {
    root.hidden = true;
    practiceCleanup = mountDeliveryPractice(container, context, () => {
      practiceCleanup(); practiceCleanup = null;
      root.hidden = false;
      root.querySelector('.race-choices button').focus();
    });
  }
  function showRound() {
    phase = 'predict';
    const race = races[round];
    const { bridge, river, winner } = raceTimes(race);
    const { board, position } = drawMap(race);
    const clock = h('strong', { className: 'race-clock' }, '0 秒');
    const statuses = {};
    function routeCard(id, description) {
      const status = h('strong', { className: 'race-car-status' }, '准备');
      statuses[id] = status;
      return h('div', { className: 'race-card', dataset: { car: id } },
        h('div', {}, h('b', {}, names[id]), status), h('span', {}, description));
    }
    const instructions = round === 0 ? '两辆车每步都走 1 秒。算上等桥的时间，谁先到店？' :
      `还是这两条路。等桥从 ${races[round-1].wait} 秒变成 ${race.wait} 秒，谁先到？`;
    const feedback = h('div', { className: 'race-feedback', role: 'status' });
    const choicesRow = h('div', { className: 'race-choices' });
    const actions = h('div', { className: 'race-next' });
    const warmup = h('button', { type: 'button', className: 'btn btn-ghost btn-sm', onClick: practice }, '练习排箭头');
    function update(t) {
      const frame = raceFrame(race, t);
      position(frame);
      clock.textContent = `${Math.floor(t)} 秒`;
      statuses.bridge.textContent = frame.bridgeArrived ? '已到店' : frame.waitLeft ? `等桥 · ${frame.waitLeft} 秒` : '行驶中';
      statuses.river.textContent = frame.riverArrived ? '已到店' : '行驶中';
    }
    function predict(pick) {
      if (phase !== 'predict') return;
      phase = 'race';
      warmup.disabled = true;
      sfx.click();
      for (const btn of choicesRow.children) {
        btn.disabled = true;
        btn.setAttribute('aria-pressed', String(btn.dataset.pick === pick));
      }
      feedback.textContent = `你预测：${choices[pick]}。两辆车出发啦！`;
      let last = performance.now(), elapsed = 0;
      const duration = Math.max(bridge, river);
      function tick(now) {
        if (!isModalOpen() && !document.hidden) elapsed += Math.max(0, Math.min(now - last, 100)) / 1000;
        last = now;
        update(Math.min(elapsed, duration));
        if (elapsed < duration) animation = requestAnimationFrame(tick);
        else finish(pick);
      }
      update(0);
      animation = requestAnimationFrame(tick);
    }
    function finish(pick) {
      phase = 'result';
      const correct = pick === winner;
      if (correct) { score++; sfx.correct(); } else sfx.tick();
      feedback.dataset.result = correct ? 'correct' : 'wrong';
      const result = h('strong', {}, `${correct ? '猜对啦！' : '这次猜错了。'}${choices[winner]}。`);
      feedback.replaceChildren(result,
        h('div', {}, `小桥车：走 ${race.steps} 秒 + 等 ${race.wait} 秒 = ${bridge} 秒`),
        h('div', {}, `河边车：走 ${river} 秒，不用等。`));
      const final = round === races.length - 1;
      let label = '换个条件，再比一次';
      if (final) {
        const note = `三场预测答对 ${score} 场`;
        feedback.append(h('div', {}, score >= 2 ? note + '，获得送货员印章！' : note + '。再试一组，猜对两场就能集章。'));
        if (score >= 2) award = onPass({ summary: note + '，你会比较走路和等桥的总用时啦！', bestNote: note, score, deferModal: true, onReplay: restart });
        label = award ? '查看印章' : '再比一组';
      }
      const next = h('button', { type: 'button', className: 'btn btn-primary', onClick: () => {
        if (!final) { round++; showRound(); root.querySelector('.race-choices button').focus(); }
        else if (award) award();
        else restart();
      } }, label);
      actions.append(next);
      next.focus({ preventScroll: true });
    }
    for (const [id, label] of Object.entries(choices)) choicesRow.append(h('button', {
      type: 'button', className: 'btn btn-primary', dataset: { pick: id }, 'aria-pressed': 'false', onClick: () => predict(id),
    }, label));
    position(raceFrame(race, 0));
    root.replaceChildren(
      h('header', {}, h('h2', {}, '小小送货员'), warmup),
      h('div', { className: 'race-caption' }, h('strong', {}, `第 ${round+1} / 3 场`), clock),
      board, h('div', { className: 'race-cards' },
        routeCard('bridge', `走 ${race.steps} 步 · 等桥 ${race.wait} 秒`),
        routeCard('river', `走 ${river} 步 · 不用等`)),
      h('h3', {}, instructions), choicesRow, feedback, actions,
    );
  }
  restart();
  return () => { cancelAnimationFrame(animation); practiceCleanup?.(); root.remove(); };
}
