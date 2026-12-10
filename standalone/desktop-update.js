// Desktop only. Native commands own the endpoint, signature check and installation.
(function () {
  const invoke = window.__TAURI__?.core?.invoke;
  if (!window.bkPackagedDesktop || !invoke) return;
  const panel = document.createElement('aside');
  panel.className = 'bk-desktop-update';
  panel.setAttribute('aria-label', 'Desktop updates');
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  const check = document.createElement('button');
  check.type = 'button'; check.textContent = 'Check for updates';
  const install = document.createElement('button');
  install.type = 'button'; install.textContent = 'Update & restart'; install.hidden = true;
  const later = document.createElement('button');
  later.type = 'button'; later.textContent = 'Later'; later.hidden = true;
  panel.append(status, check, install, later);
  panel.hidden = true;
  document.body.append(panel);
  let current = '', candidate = null, busy = false;
  const show = (message) => { status.textContent = current ? 'v' + current + ' · ' + message : message; };
  const setBusy = value => { busy = value; check.disabled = value; install.disabled = value; later.disabled = value; };
  const checkNow = async (manual = false) => {
    if (busy) return;
    setBusy(true);
    candidate = null; install.hidden = later.hidden = true;
    if (manual) show('Checking…');
    try {
      candidate = await invoke('desktop_check_update');
      if (candidate) { show('Update ' + candidate + ' available'); install.hidden = later.hidden = false; }
      else show(manual ? 'No update available' : '');
    } catch (_) { show(manual ? 'Unable to check for updates. Try again when online.' : ''); }
    finally { setBusy(false); }
  };
  check.addEventListener('click', () => checkNow(true));
  later.addEventListener('click', () => { install.hidden = later.hidden = true; show('Update deferred'); });
  install.addEventListener('click', async () => {
    if (busy || !candidate) return;
    setBusy(true); show('Downloading and verifying update…');
    try { await invoke('desktop_install_update', {version: candidate}); show('Installing update…'); }
    catch (_) { show('Update failed. Your current installation is unchanged or can be reopened.'); setBusy(false); }
  });
  invoke('desktop_version').then(v => { current = v; show(''); }).catch(() => {});
  invoke('desktop_updates_enabled').then(enabled => {
    if (!enabled) return;
    panel.hidden = false;
    setTimeout(() => checkNow(), 5000);
  }).catch(() => {});
})();
