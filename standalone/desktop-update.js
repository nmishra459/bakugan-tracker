// Desktop only. Native commands own the endpoint, signature check and installation.
(function () {
  const invoke = window.__TAURI__?.core?.invoke;
  if (!window.bkPackagedDesktop || !invoke) return;
  const panel = document.createElement('aside');
  panel.className = 'bk-desktop-update bk-web-footer bk-native-footer';
  panel.setAttribute('aria-label', 'Desktop updates');
  const brand = document.createElement('div'); brand.className = 'bk-update-brand';
  const logo = document.createElement('img'); logo.src = 'favicon.svg'; logo.alt = ''; logo.width = 24; logo.height = 24;
  const title = document.createElement('strong'); title.textContent = 'Bakugan Tracker';
  const version = document.createElement('button'); version.type = 'button'; version.className = 'bk-update-version';
  const identity = document.createElement('div'); identity.className = 'bk-update-identity';
  const heading = document.createElement('div'); heading.className = 'bk-update-heading';
  const credit = document.createElement('span'); credit.className = 'bk-update-credit'; credit.textContent = 'Developed by Poptrop459';
  heading.append(title,version); identity.append(heading,credit); brand.append(logo,identity);
  const actions = document.createElement('div'); actions.className = 'bk-update-actions';
  const status = document.createElement('span'); status.className = 'bk-update-status';
  status.setAttribute('role', 'status');
  const check = document.createElement('button');
  check.type = 'button'; check.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14-5L3 9m0-5v5h5m-4 4a8 8 0 0 0 14 5l3-3m0 5v-5h-5"/></svg><span>Check for updates</span>';
  const install = document.createElement('button');
  install.type = 'button'; install.textContent = 'Update'; install.hidden = true;
  const later = document.createElement('button');
  later.type = 'button'; later.textContent = 'Later'; later.hidden = true;
  actions.append(status, check, install, later); panel.append(brand, actions);
  actions.hidden = true;
  const mount=()=>{
    const footer=document.querySelector('.bk-developer-credit');
    if(footer&&!panel.isConnected)footer.replaceWith(panel);
    if(panel.isConnected)window.bkInstallFooterPicker?.(brand);
    return panel.isConnected&&!!brand.querySelector('.bk-footer-ball');
  };
  const observer=new MutationObserver(()=>{if(mount())observer.disconnect();});
  observer.observe(document.getElementById('dash-root'),{childList:true,subtree:true});
  window.dash?.onData(()=>{if(mount())observer.disconnect();});
  if(mount())observer.disconnect();
  let current = '', candidate = null, busy = false;
  const show = (message) => { version.textContent = current ? 'v' + current : ''; status.textContent = message; };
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
    setBusy(true); show('Updating…');
    try { await invoke('desktop_install_update', {version: candidate}); show('Restarting…'); }
    catch (_) { show('Update failed. Your current installation is unchanged or can be reopened.'); setBusy(false); }
  });
  invoke('desktop_version').then(v => { current = v; show(''); }).catch(() => {});
  invoke('desktop_updates_enabled').then(enabled => {
    if (!enabled) return;
    actions.hidden = false;
    setTimeout(() => checkNow(), 5000);
  }).catch(() => {});
})();
