(function () {
  'use strict';
  window.bkCreateDrawScheduler = function (readData) {
  // ---- drawings ----
  const draws = new Map(), made = new WeakMap(), widths = new WeakMap();
  let pending = null, frame = 0;
  const ro = window.ResizeObserver ? new ResizeObserver((es) => {
    es.forEach((e) => {
      const w = Math.round(e.contentRect.width), last = widths.get(e.target);
      if (last !== undefined && last !== w && w > 0) schedule(e.target.dataset.draw, e.target);
      widths.set(e.target, w);
    });
  }) : null;

  const visible = (el) => !el.closest('[hidden]');
  const nested = (el) => el.parentElement && el.parentElement.closest('[data-draw]');
  const run = (el) => {
    const spec = draws.get(el.dataset.draw);
    if (!spec || !visible(el) || nested(el)) return;
    try {
      if (typeof spec === 'function') spec(el);
      else {
        if (!made.has(el)) { el.replaceChildren(); made.set(el, spec.mount ? spec.mount(el) : undefined); }
        if (spec.update) spec.update(el, made.get(el));
      }
      const src = (el.dataset.source || '').split(/\s+/).filter(Boolean);
      if (src.length && src.every((s) => readData(s).status === 'ok')) el.classList.remove('dash-skeleton');
    } catch (e) {
      console.error('draw ' + el.dataset.draw, e);
      if (typeof spec === 'object' && spec.unmount) { try { spec.unmount(el, made.get(el)); } catch (_) {} }
      made.delete(el);
    }
    if (ro && !widths.has(el)) { widths.set(el, Math.round(el.getBoundingClientRect().width)); ro.observe(el); }
  };
  const flush = () => {
    frame = 0;
    const p = pending; pending = null;
    const all = [...document.querySelectorAll('[data-draw]')];
    if (p === 'all') all.forEach(run);
    else if (p) all.filter((el) => p.names.has(el.dataset.draw) || p.els.has(el)).forEach(run);
  };
  function schedule(name, el) {
    if (pending !== 'all') {
      if (!name) pending = 'all';
      else {
        pending = pending || {names: new Set(), els: new Set()};
        if (el) pending.els.add(el); else pending.names.add(name);
      }
    }
    if (!frame) frame = requestAnimationFrame(flush);
  }
    return Object.freeze({schedule,visible,register:(name,spec)=>{if(spec!==undefined)draws.set(name,spec);schedule(name);}});
  };
})();
