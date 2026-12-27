const { app, BrowserWindow } = require('electron');
const path = require('node:path');

app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 440, height: 640, autoHideMenuBar: true });
  win.loadFile(path.join(__dirname, 'index.html'));
});
