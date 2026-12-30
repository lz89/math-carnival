import { h } from '../core/dom.js';
import { subjects } from './subjects.js?v=2.3.0';

const header = document.querySelector('.world-header');
const current = header.dataset.page;
function navLink(id, page, label) {
  return h('a', { href: './' + page, 'aria-current': current === id ? 'page' : null }, label);
}
header.replaceChildren(h('div', { className: 'world-header-inner' },
  h('a', { className: 'world-brand', href: './index.html' },
    h('span', { className: 'book-mark', 'aria-hidden': 'true' }), '边玩边学小天地'),
  h('nav', { 'aria-label': '全站导航' }, navLink('home', 'index.html', '首页'),
    ...subjects.map(s => navLink(s.id, s.page, s.nav)))));
