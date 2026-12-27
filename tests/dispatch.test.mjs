import test from 'node:test';
import assert from 'node:assert/strict';
import { createDispatchMissions, checkDispatch, MAX_DELAY } from '../src/logic/deliveryDispatch.js';

test('Every dispatch mission has a solution; dispatching both trucks immediately onto the bridge fails', () => {
  let seed = 71;
  const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  for (let batch = 0; batch < 120; batch++) {
    for (const mission of createDispatchMissions(rng)) {
      const options = [];
      for (const route of mission.detour ? ['bridge','river'] : ['bridge']) {
        for (let delay=0; delay<=MAX_DELAY; delay++) options.push({route,delay});
      }
      const solutions = [];
      for (const a of options) for (const b of options) {
        const {issue} = checkDispatch(mission,[a,b]);
        if (!issue) solutions.push([a,b]);
      }
      assert.ok(solutions.length);
      assert.ok(checkDispatch(mission,[options[0],options[0]]).issue);
      if (mission.level===0) assert.ok(solutions.every(([a,b])=>Math.abs(a.delay-b.delay)>=2));
      if (mission.level===1) assert.ok(solutions.every(([a,b])=>a.route!==b.route));
      if (mission.level===2) assert.ok(solutions.every(pair=>pair.some(p=>p.delay>0)));
    }
  }
});

test('Bridge occupancy, closures and collection times use exact minute boundaries', () => {
  const m = { approach:1, exit:1, detour:6, closure:null, orders:[{due:8},{due:8}] };
  const bridge = delay=>({route:'bridge',delay});
  const river = delay=>({route:'river',delay});
  assert.equal(checkDispatch(m,[bridge(0),bridge(1)]).issue.kind,'crowded');
  assert.equal(checkDispatch(m,[bridge(0),bridge(2)]).issue,null);
  m.closure=[3,4];
  assert.equal(checkDispatch(m,[bridge(0),river(0)]).issue,null);
  assert.equal(checkDispatch(m,[bridge(2),river(0)]).issue.kind,'closed');
  assert.equal(checkDispatch(m,[bridge(3),river(0)]).issue,null);
  m.orders[1]={exact:true,due:7};
  assert.equal(checkDispatch(m,[bridge(0),river(0)]).issue.kind,'early');
  assert.equal(checkDispatch(m,[bridge(0),river(2)]).issue.kind,'late');
  assert.equal(checkDispatch(m,[bridge(0),river(1)]).issue,null);
});
