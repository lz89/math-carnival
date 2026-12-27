import { h, createSvgFromStatic } from '../core/dom.js';

const skies = {
  reef: ['#90dedb', '#236b83'], sea: ['#aad9ed', '#fff3d3'], lake: ['#afdddf', '#f7edcf'],
  meadow: ['#c2e2ed', '#fff2cf'], pond: ['#b8e0e8', '#e4f0ce'], road: ['#bcdde7', '#ffefc9'],
  rail: ['#b7dce4', '#ffe9cb'], sky: ['#80bddf', '#e8f5f4'], space: ['#182947', '#515377'],
};

function backdrop(scene) {
  const [top, bottom] = skies[scene];
  const clouds = '<g fill="#fff" opacity=".76"><path d="M20 48q4-12 15-10 7-16 23-12 11 2 14 14 12-3 17 8z"/><path d="M246 32q4-11 15-8 14-17 28 1 9-1 12 7z"/><path d="M348 68q3-8 12-7 10-13 20-1 11-2 15 8z"/></g>';
  const hills = '<path d="M0 110Q52 58 106 97T209 89T317 87T400 90V180H0" fill="#91bda9"/><path d="M0 111Q70 87 145 110T281 104T400 100V180H0" fill="#729f80"/>';
  const water = '<path d="M0 109Q65 104 127 110T260 108T400 109V180H0" fill="url(#mosaic-water)"/><path d="M10 126q17 3 36 0m44 13q15 3 30 0m38-19q20 3 36 0m43 26q18 3 38 0m49-19q20 3 42 0M26 162q21 3 44 0m74-9q16 3 38 0m118 9q27 5 58 0" fill="none" stroke="#c8f0e5" stroke-width="1.8"/>';
  const grass = '<path d="M0 129Q95 109 200 126T400 122V180H0" fill="#a8be78"/><path d="M0 159Q75 140 163 155T305 154T400 151V180H0" fill="#87a966"/>';
  const flowers = [15,42,78,194,271,352,378].map((x,i) => `<g transform="translate(${x} ${150+(i%3)*9})"><path d="M0 8V0m0 4 4-3" stroke="#618453"/><circle r="3" fill="${i%2?'#f6ca65':'#fbecd2'}"/></g>`).join('');
  let ground;
  switch (scene) {
    case 'space':
      ground = '<circle cx="321" cy="42" r="17" fill="#ecd7a8"/><path d="M297 48q20 0 47-12" fill="none" stroke="#bea787" stroke-width="3"/>' +
        Array.from({length: 40}, (_,i) => `<circle cx="${(i*83+14)%400}" cy="${(i*i*7+13)%160}" r="${i%3===0?1.3:.7}" fill="#fff1c8"/>`).join(''); break;
    case 'reef':
      ground = '<path d="M55 0l-55 125v-30L35 0zm87 0L72 153l27-9L159 0z" fill="#e2ffff" opacity=".14"/><path d="M0 155q80-20 160 3t240-5v27H0" fill="#d4c293"/><g fill="none" stroke="#447e69" stroke-width="5"><path d="M25 162q-14-22 1-44m8 43q11-12 5-24m316 20q-10-25 4-45m4 45q16-18 11-33"/></g><g fill="none" stroke="#cdf2e7" opacity=".8"><circle cx="66" cy="91" r="4"/><circle cx="70" cy="77" r="2"/><circle cx="329" cy="74" r="5"/><circle cx="325" cy="60" r="2"/></g>'; break;
    case 'sea': ground = clouds + '<path d="M280 107l44-14 28 8 48-11v23H280" fill="#9dbbb4"/>' + water; break;
    case 'lake': case 'pond':
      ground = clouds + hills + water + '<g fill="#7f9e5c"><ellipse cx="29" cy="155" rx="15" ry="4"/><ellipse cx="367" cy="146" rx="16" ry="4"/></g>'; break;
    case 'road': ground = clouds + hills + grass + '<path d="M0 122H400V165H0z" fill="#777e80"/><path d="M0 149H400" stroke="#efe5bc" stroke-width="2" stroke-dasharray="18 13"/>'; break;
    case 'rail': ground = clouds + hills + grass + '<path d="M0 135H400" stroke="#836f59" stroke-width="7" stroke-dasharray="5 7"/><path d="M0 132H400" stroke="#596268" stroke-width="3"/>'; break;
    case 'sky': ground = clouds + '<path d="M0 180v-10l48-22 35 12 53-23 81 30 52-22 49 14 47-23 35 13v31" fill="#a2c7bb"/>'; break;
    default: ground = clouds + hills + grass + flowers;
  }
  return createSvgFromStatic(`<svg class="mosaic-landscape" viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="mosaic-light" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
    <linearGradient id="mosaic-water" x2="0" y2="1"><stop stop-color="#7bc6c5"/><stop offset="1" stop-color="#4b9aa9"/></linearGradient></defs>
    <path fill="url(#mosaic-light)" d="M0 0H400V180H0z"/>${ground}</svg>`);
}

export function createMosaicScene(puzzle) {
  const scene = h('div', { className: 'mosaic-scene', 'aria-hidden': 'true', dataset: { motion: puzzle.motion } });
  const picture = h('img', {
    alt: '', draggable: false,
    onLoad: () => scene.classList.add('ready'),
    src: `./src/assets/mosaic/${puzzle.id}.webp?v=1.5.2`,
  });
  scene.append(backdrop(puzzle.scene),
    h('div', { className: 'mosaic-traveller' }, h('div', { className: 'mosaic-facing' }, picture)));
  return scene;
}
