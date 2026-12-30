import { h } from '../core/dom.js';
import { exportProgress, validateTransfer, mergeProgress } from '../core/transfer.js?v=2.5.0';

const destination = 'https://playlearn.lzhang.xyz';
const sources = new Map([
  ['https://math-carnival.lzhang.xyz', '/transfer.html'],
  ['https://lz89.github.io', '/math-carnival/transfer.html'],
]);
const controls = document.querySelector('#transfer-controls');
const status = document.querySelector('#transfer-status');
const button = (label, onClick) => h('button', { type: 'button', onClick }, label);
const tell = message => { status.textContent = message; };
const summary = data => Object.keys(data.stamps).length + ' 枚数学印章、' + data.cards.length + ' 张英语词卡、' + Object.keys(data.recitations).length + ' 篇背诵记录、' + data.forest.length + ' 张语文闯关卡';
const ready = 'playlearn:ready:1';
const send = 'playlearn:transfer:1';
const isDestination = location.origin === destination;
const requestedSource = new URLSearchParams(location.search).get('from');
const sourcePath = sources.get(location.origin);
const isSource = Boolean(sourcePath && [sourcePath, sourcePath.slice(0, -5)].includes(location.pathname));
let target, outgoing, downloadUrl, probe;

function readSource() {
  try { return exportProgress(localStorage); }
  catch { tell('读取学习记录失败，请检查浏览器是否允许保存网站数据。'); }
}

function download() {
  const data = readSource();
  if (!data) return;
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  const link = h('a', { href: downloadUrl, download: '小天地学习进度.json' });
  document.body.append(link);
  link.click();
  link.remove();
  tell('已准备进度文件。在新站选择这个文件，即可合并。');
}

function preview(data) {
  try { data = validateTransfer(data); }
  catch { tell('无法识别这份进度。请选择从旧站导出的文件。'); return; }
  const apply = button('合并到这个浏览器', () => {
    try { mergeProgress(localStorage, data); }
    catch (error) {
      tell(error instanceof SyntaxError || error.message === '这个浏览器的学习记录格式异常。' ?
        '新站已有的学习记录无法读取。请保留进度文件，联系家长检查。' :
        '保存未完成。请检查浏览器存储空间和权限，再点一次合并。');
      return;
    }
    controls.replaceChildren(h('a', { className: 'transfer-action', href: './index.html' }, '回首页看我的进度'));
    tell('进度已合并。以后用这个浏览器打开新网址，就可以接着玩。');
  });
  tell('待迁移：' + summary(data) + '。旧站记录会保留。');
  controls.replaceChildren(apply, button('取消', () => location.reload()));
  apply.focus();
}

function receive(event) {
  if (isSource && target && outgoing && event.source === target && event.origin === destination && event.data === ready) {
    target.postMessage({ type: send, data: outgoing }, destination);
    outgoing = null;
    tell('请在新站核对数量，点「合并到这个浏览器」。');
  } else if (isDestination && window.opener && event.source === window.opener &&
      sources.has(event.origin) && event.origin === requestedSource && event.data?.type === send) {
    preview(event.data.data);
  }
}

async function readFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 65536) { tell('进度文件过大，请选择旧站导出的 JSON 文件。'); return; }
  try { preview(JSON.parse(await file.text())); }
  catch { tell('读取失败，请重新选择旧站导出的 JSON 文件。'); }
}

function start() {
  outgoing = readSource();
  if (!outgoing) return;
  const url = new URL('/transfer.html', destination);
  url.searchParams.set('from', location.origin);
  target = window.open(url.href, '_blank');
  tell(target ? '正在打开新站。如果没有出现合并按钮，可以下载进度文件，稍后到新站导入。' :
    '浏览器拦住了新窗口。请允许打开新站，或下载进度文件。');
}
function mount() {
  window.addEventListener('message', receive);
  if (isDestination) {
    controls.replaceChildren(
      h('a', { className: 'transfer-action', href: 'https://math-carnival.lzhang.xyz/transfer.html' }, '去旧站取进度'),
      h('a', { href: 'https://lz89.github.io/math-carnival/transfer.html' }, '以前在备用站玩？去备用站取进度'),
      h('label', {}, '已有进度文件', h('input', { type: 'file', accept: '.json,application/json', onChange: readFile })));
    if (window.opener && sources.has(requestedSource)) window.opener.postMessage(ready, requestedSource);
  } else {
    const move = button('正在检查新网址…', start);
    move.disabled = true;
    controls.replaceChildren(...(isSource ? [move] : []), button('下载进度文件', download));
    if (isSource) {
      probe = new Image();
      probe.referrerPolicy = 'no-referrer';
      probe.onload = () => { move.disabled = false; move.textContent = '打开新站并迁移'; };
      probe.onerror = () => { move.textContent = '新站暂时连不上，可先下载进度'; };
      probe.src = destination + '/src/assets/transfer-ready.svg?v=2.1.0';
    }
    const data = readSource();
    if (data) tell('这个浏览器里有 ' + summary(data) + '。');
  }
}
mount();
window.addEventListener('pagehide', () => {
  window.removeEventListener('message', receive);
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = null;
  if (probe) probe.onload = probe.onerror = null;
  target = outgoing = probe = null;
});
window.addEventListener('pageshow', event => { if (event.persisted) mount(); });
