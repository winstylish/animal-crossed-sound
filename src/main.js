const { app, BrowserWindow, Menu, Tray, globalShortcut, ipcMain, nativeImage, shell, systemPreferences } = require('electron');
const path = require('node:path');
const { uIOhook, UiohookKey } = require('uiohook-napi');
const { createActiveApp } = require('./activeapp.js');
const { createKeyFilter } = require('./keys.js');
const store = require('./settings.js');
const { groupOf } = require('./sounds.js');
const { VOICES } = require('./synth.js');

const isMac = process.platform === 'darwin';
let win;
let tray;
let settings;
let settingsFile;
let quitting = false;
let listening = false;
let listenError = '';
let permissionTimer;
let shortcutError = '';
let activeApp;
let lastApp = ''; // last app in front other than this one; kept in memory only

const send = (channel, value) => {
  if (win && !win.isDestroyed()) win.webContents.send(channel, value);
};
const state = () => ({ settings, listening, listenError, isMac, lastApp, shortcutError, startAtLogin: app.getLoginItemSettings().openAtLogin });

function update(change) {
  settings = store.clean(change, settings);
  try {
    store.save(settingsFile, settings);
  } catch (err) {
    console.error('Could not save settings:', err.message);
  }
  drawTray();
  send('state', state());
}

function watchApps() {
  activeApp.refresh();
  const name = activeApp.current();
  if (!name || BrowserWindow.getFocusedWindow() || name === lastApp) return;
  lastApp = name;
  if (win.isVisible()) send('state', state());
}

function isAllowedHere() {
  if (settings.appMode === 'all' || BrowserWindow.getFocusedWindow()) return true;
  return settings.apps.includes(activeApp.current()) === (settings.appMode === 'only');
}

function useShortcut(shortcut) {
  const old = settings.shortcut;
  const toggle = () => update({ enabled: !settings.enabled });
  const register = (keys) => {
    try {
      return globalShortcut.register(keys, toggle);
    } catch {
      return false;
    }
  };
  globalShortcut.unregisterAll();
  if (store.isShortcut(shortcut) && register(shortcut)) {
    shortcutError = '';
    update({ shortcut });
  } else {
    if (shortcut !== old) register(old);
    shortcutError = 'That shortcut is taken or not allowed. Try another.';
    send('state', state());
  }
}

function startListening() {
  if (listening) return;
  // macOS only delivers keys to apps allowed under Privacy & Security > Accessibility.
  if (isMac && !systemPreferences.isTrustedAccessibilityClient(false)) {
    permissionTimer ??= setInterval(startListening, 2000);
    return;
  }
  clearInterval(permissionTimer);
  try {
    uIOhook.start();
    listening = true;
    listenError = '';
  } catch (err) {
    listenError = err.message;
  }
  send('state', state());
}

function showWindow() {
  win.show();
  win.focus();
}

function drawTray() {
  tray.setToolTip(settings.enabled ? 'Chatterkeys is on' : 'Chatterkeys is muted');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Make sounds', type: 'checkbox', checked: settings.enabled, accelerator: settings.shortcut, registerAccelerator: false, click: () => update({ enabled: !settings.enabled }) },
    {
      label: 'Voice',
      submenu: Object.entries(VOICES).map(([id, v]) => ({
        label: v.label, type: 'radio', checked: settings.voice === id, click: () => update({ voice: id }),
      })),
    },
    { type: 'separator' },
    { label: 'Settings…', click: showWindow },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

function createWindow() {
  win = new BrowserWindow({
    width: 660,
    height: isMac ? 740 : 650, // Mac needs room for the permission message
    useContentSize: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    autoHideMenuBar: true,
    show: false,
    backgroundColor: '#fff6e0',
    icon: path.join(__dirname, '../assets/tray@2x.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      backgroundThrottling: false, // this window plays the sounds, even when hidden
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  if (!process.argv.includes('--hidden')) win.once('ready-to-show', showWindow);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => win && showWindow());
  app.on('activate', () => win && showWindow());
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    if (listening) uIOhook.stop();
  });

  app.whenReady().then(() => {
    settingsFile = path.join(app.getPath('userData'), 'settings.json');
    settings = store.load(settingsFile);

    ipcMain.handle('get-state', state);
    ipcMain.on('update', (_e, change) => update(change));
    ipcMain.on('set-shortcut', (_e, shortcut) => useShortcut(shortcut));
    ipcMain.on('start-at-login', (_e, on) => {
      app.setLoginItemSettings({ openAtLogin: on === true, args: ['--hidden'] });
      send('state', state());
    });
    ipcMain.on('open-permission', () => {
      if (!isMac) return;
      systemPreferences.isTrustedAccessibilityClient(true); // adds the app to the list
      shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
    });

    const image = nativeImage.createFromPath(path.join(__dirname, '../assets', isMac ? 'trayTemplate.png' : 'tray.png'));
    tray = new Tray(image);
    if (!isMac) tray.on('click', showWindow);
    drawTray();
    createWindow();

    activeApp = createActiveApp();
    setInterval(watchApps, 700);
    const filter = createKeyFilter(UiohookKey, (key, info) => {
      if (info.repeat && !settings.repeat) return;
      if (settings.enabled && settings.groups[groupOf(key)] && isAllowedHere()) send('key', { key, ...info });
    }, (key) => send('release', key));
    uIOhook.on('keydown', filter.down);
    uIOhook.on('keyup', filter.up);
    startListening();
    useShortcut(settings.shortcut);
  });
}
