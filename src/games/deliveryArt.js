import { createSvgFromStatic } from '../core/dom.js';

const art = {
  ice: '<path d="m4 24 13-15 26 5-12 25-22-3Z" fill="#b8edff"/><path d="m11 25 11-12m1 16 9-11" stroke="#fff" stroke-width="4"/>',
  truck: '<path fill="#ffcb55" d="M5 13h24v20H5z"/><path fill="#ea7955" d="M29 18h8l7 10v5H29z"/><path fill="#d8f5f2" d="M32 21h4l4 6h-8z"/><path d="M9 18h12m-12 5h8" stroke="#ba843d"/><circle cx="13" cy="34" r="4" fill="#526777"/><circle cx="36" cy="34" r="4" fill="#526777"/>',
  tree: '<path fill="#a47950" d="M21 25h6v16h-6z"/><path fill="#71a77a" d="M10 29q-7-7 1-14 0-8 8-8 6-8 13-1 9 0 8 9 8 10-1 15-7 3-14-1-8 5-15 0z"/>',
  goal: '<path fill="#fff3d1" d="M8 19h32v22H8z"/><path fill="#f19777" d="M5 19l7-12h24l7 12v4H5z"/><path d="M17 9l-3 11m13-11v11m5-11 3 11" stroke="#fff1cc" stroke-width="4"/><path fill="#74a89e" d="M13 28h22v10H13z"/>',
  pickup: '<path fill="#e2a76b" d="M5 15l19-8 19 8v21l-19 8-19-9z"/><path fill="#f6ce87" d="M5 15l19 8 19-8-19-8z"/><path d="M24 23v20m-9-32 18 8v8" fill="none"/>',
};

export function deliveryIcon(name) {
  return createSvgFromStatic(`<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#355563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${art[name]}</g></svg>`);
}
