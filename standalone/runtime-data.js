(function () {
  'use strict';
  window.bkCreateRuntimeData = function (schedule) {
  // ---- data: loaders turn each snapshot into rows; calcs combine them ----
  const loaders = {}, calcs = {}, onData = [], model = window.bkModel.createStore();
  const storageKey = 'bk-collection-restore-v1';
  let version = 0;
  const calcCache = {};
  const state = model.state;
  const rowsOf = (out) => (Array.isArray(out) ? out : out && Array.isArray(out.rows) ? out.rows : out && Array.isArray(out.data) ? out.data : out && out.data ? [out.data] : []);

  const calcState = (id, seen) => {
    const c = calcs[id];
    const hit = calcCache[id];
    if (hit && hit.version === version) return hit.result;
    seen = seen || new Set();
    if (seen.has(id)) return {status: 'error', data: null, error: 'Calculation loop'};
    seen.add(id);
    const ins = (c.inputs || []).map((i) => (calcs[i] ? calcState(i, new Set(seen)) : state(i)));
    let result;
    if (ins.some((x) => x.status === 'error')) result = {status: 'error', data: null};
    else if (ins.some((x) => x.status !== 'ok')) result = {status: 'loading', data: null};
    else {
      try { result = {status: 'ok', data: c.fn(...ins.map((x) => x.data))}; }
      catch (e) { console.error('calc ' + id, e); result = {status: 'error', data: null, error: String(e)}; }
    }
    calcCache[id] = {version, result};
    return result;
  };

  const dataChanged = () => {
    version++;
    onData.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    schedule();
  };
  const parseDataset = async (id, snapshot) => {
    const answer = window.bkModel.validate(id, snapshot);
    const out = await loaders[id].fn({answer, items: [answer], args: {}, call: async () => { throw new Error('Not available offline'); }, read: {}});
    return {id, answer, data: rowsOf(out)};
  };
  const prepare = (datasets) => Promise.all(window.bkModel.allNames.map(id => parseDataset(id, datasets[id])));
  const apply = (prepared) => { prepared.forEach(({id,answer,data}) => model.set(id,answer,data)); dataChanged(); };
    return Object.freeze({loaders,calcs,onData,model,state,calcState,dataChanged,parseDataset,prepare,apply});
  };
})();
