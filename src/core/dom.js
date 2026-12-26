// Safe DOM helper utilities (textContent by default to avoid XSS)

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs || {})) {
    if (val === undefined || val === null) continue;
    if (key === 'draggable') {
      // HTML `draggable` is an enumerated attribute ("true" | "false"), NOT a boolean attribute
      el.draggable = Boolean(val);
      el.setAttribute('draggable', val ? 'true' : 'false');
    } else if (val === false) {
      continue;
    } else if (key === 'className') {
      el.className = val;
    } else if (key === 'dataset' && typeof val === 'object') {
      for (const [dk, dv] of Object.entries(val)) {
        if (dv !== undefined && dv !== null) el.dataset[dk] = String(dv);
      }
    } else if (key === 'style' && typeof val === 'object') {
      for (const [sk, sv] of Object.entries(val)) {
        if (sv === undefined || sv === null) continue;
        if (sk.startsWith('--')) {
          el.style.setProperty(sk, String(sv));
        } else {
          el.style[sk] = sv;
        }
      }
    } else if (key.startsWith('on') && typeof val === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), val);
    } else if (val === true) {
      el.setAttribute(key, '');
    } else {
      el.setAttribute(key, String(val));
    }
  }

  for (const child of children.flat(Infinity)) {
    if (child === undefined || child === null || child === false) continue;
    if (child instanceof Node) {
      el.appendChild(child);
    } else {
      el.appendChild(document.createTextNode(String(child)));
    }
  }
  return el;
}

export function clearEl(el) {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

export function createSvgFromStatic(svgMarkup) {
  const tpl = document.createElement('template');
  tpl.innerHTML = svgMarkup.trim();
  return tpl.content.firstElementChild;
}

// Helper for keyboard-accessible role="button" elements
export function onKeyActivate(handler) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handler(e);
    }
  };
}
