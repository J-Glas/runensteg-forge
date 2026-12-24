import { autoUpdater } from 'electron-updater';

export function check() {
  return autoUpdater.checkForUpdates();
}
