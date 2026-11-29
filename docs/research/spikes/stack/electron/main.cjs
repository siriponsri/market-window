const { app, BrowserWindow } = require('electron');
const path = require('node:path');

if (process.env.MW_ELECTRON_PROFILE) {
  app.setPath('userData', process.env.MW_ELECTRON_PROFILE);
}

app.whenReady().then(() => {
  const window = new BrowserWindow({
    title: 'MW Electron Spike',
    width: 640,
    height: 400,
    useContentSize: true,
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  window.removeMenu();
  window.loadFile(path.join(__dirname, 'web', 'index.html'));
});
app.on('window-all-closed', () => app.quit());
