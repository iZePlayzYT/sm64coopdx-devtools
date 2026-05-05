import { contextBridge, ipcRenderer } from 'electron';
import type { CommandResult, ProgressEvent, RollbackEntry, UpdateStatus } from '../shared';

const api = {
  getInitialState: () => ipcRenderer.invoke('app:get-initial-state') as Promise<{
    displayName: string;
    version: string;
    repoPath: string | null;
    repoExists: boolean;
  }>,
  minimizeWindow: () => ipcRenderer.invoke('window:minimize') as Promise<void>,
  closeWindow: () => ipcRenderer.invoke('window:close') as Promise<void>,
  selectRepo: () => ipcRenderer.invoke('repo:select') as Promise<{ repoPath: string; repoExists: boolean } | null>,
  openRepo: () => ipcRenderer.invoke('repo:open') as Promise<CommandResult>,
  openGameDataFolder: () => ipcRenderer.invoke('folder:gameData') as Promise<CommandResult>,
  openSettingsFolder: () => ipcRenderer.invoke('folder:settings') as Promise<CommandResult>,
  runVSCode: () => ipcRenderer.invoke('tools:vscode') as Promise<CommandResult>,
  runCursor: () => ipcRenderer.invoke('tools:cursor') as Promise<CommandResult>,
  runMSYS2: () => ipcRenderer.invoke('tools:msys2') as Promise<CommandResult>,
  compile: () => ipcRenderer.invoke('build:compile') as Promise<CommandResult>,
  quickCompile: () => ipcRenderer.invoke('build:quickCompile') as Promise<CommandResult>,
  compileAndRestart: () => ipcRenderer.invoke('build:compileRestart') as Promise<CommandResult>,
  quickCompileAndRestart: () => ipcRenderer.invoke('build:quickCompileRestart') as Promise<CommandResult>,
  cancelCompiling: () => ipcRenderer.invoke('build:cancel') as Promise<CommandResult>,
  startGame: () => ipcRenderer.invoke('game:start') as Promise<CommandResult>,
  restartGame: () => ipcRenderer.invoke('game:restart') as Promise<CommandResult>,
  stopGame: () => ipcRenderer.invoke('game:stop') as Promise<CommandResult>,
  deleteBuildFolder: () => ipcRenderer.invoke('repo:deleteBuild') as Promise<CommandResult>,
  createRollback: () => ipcRenderer.invoke('rollback:create') as Promise<CommandResult>,
  listRollbacks: () => ipcRenderer.invoke('rollback:list') as Promise<RollbackEntry[]>,
  restoreRollback: (folderName: string) => ipcRenderer.invoke('rollback:restore', folderName) as Promise<CommandResult>,
  checkForUpdates: () => ipcRenderer.invoke('updates:check') as Promise<UpdateStatus>,
  openLatestRelease: () => ipcRenderer.invoke('updates:openLatest') as Promise<void>,
  onProgress: (callback: (progress: ProgressEvent) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: ProgressEvent) => callback(progress);
    ipcRenderer.on('progress:event', listener);
    return () => ipcRenderer.removeListener('progress:event', listener);
  }
};

contextBridge.exposeInMainWorld('devTools', api);

export type DevToolsApi = typeof api;
