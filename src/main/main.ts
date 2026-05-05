import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import {
  APP_VERSION,
  DISPLAY_NAME,
  LATEST_RELEASE_API_URL,
  LATEST_RELEASE_URL,
  type CommandResult,
  type ProgressEvent,
  type RollbackEntry,
  type UpdateStatus
} from '../shared.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEV_SERVER_URL = 'http://127.0.0.1:5173/';
const MSYS2_SHELL = 'C:\\msys64\\msys2_shell.cmd';
const GAME_EXE = 'build/us_pc/sm64coopdx.exe';
const SETTINGS_DIR = path.join(app.getPath('appData'), 'sm64coopdxDevTools');
const SETTINGS_FILE = path.join(SETTINGS_DIR, 'config.txt');
const GAME_DATA_DIR = path.join(app.getPath('appData'), 'sm64coopdx');
const APP_ICON = path.join(__dirname, '../../resources/appicon.png');

let mainWindow: BrowserWindow | null = null;
let currentRepo: string | null = null;

function canReachDevServer(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(
      DEV_SERVER_URL,
      { timeout: 600 },
      (res) => {
        res.resume();
        resolve(res.statusCode !== undefined && res.statusCode >= 200 && res.statusCode < 500);
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
    req.on('error', () => resolve(false));
  });
}

async function loadRenderer(window: BrowserWindow): Promise<void> {
  const rendererHtml = path.join(__dirname, '../renderer/index.html');

  if (app.isPackaged) {
    await window.loadFile(rendererHtml);
    return;
  }

  // Unpacked: prefer Vite when `npm run dev` is active, otherwise use the built files (`npm start` after `npm run build`).
  if (await canReachDevServer()) {
    await window.loadURL(DEV_SERVER_URL);
    return;
  }

  await window.loadFile(rendererHtml);
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 940,
    height: 442,
    minWidth: 880,
    minHeight: 442,
    frame: false,
    icon: APP_ICON,
    backgroundColor: '#0a182f',
    title: DISPLAY_NAME,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  void loadRenderer(mainWindow);
}

app.whenReady().then(async () => {
  currentRepo = await loadRepoPath();
  registerIpcHandlers();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

function registerIpcHandlers(): void {
  ipcMain.handle('app:get-initial-state', async () => ({
    displayName: DISPLAY_NAME,
    version: APP_VERSION,
    repoPath: currentRepo,
    repoExists: currentRepo ? await pathExists(currentRepo) : false
  }));

  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:close', () => mainWindow?.close());

  ipcMain.handle('repo:select', async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      title: 'Select sm64coopdx repository',
      properties: ['openDirectory'],
      defaultPath: currentRepo ?? app.getPath('home')
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    currentRepo = result.filePaths[0];
    await saveRepoPath(currentRepo);
    return { repoPath: currentRepo, repoExists: await pathExists(currentRepo) };
  });

  ipcMain.handle('repo:open', () => openPath(requireRepo()));
  ipcMain.handle('folder:gameData', () => openPath(GAME_DATA_DIR));
  ipcMain.handle('folder:settings', async () => {
    await fs.mkdir(SETTINGS_DIR, { recursive: true });
    return openPath(SETTINGS_DIR);
  });

  ipcMain.handle('tools:vscode', () => runDetached('code .', requireRepo()));
  ipcMain.handle('tools:cursor', () => runDetached('cursor .', requireRepo()));
  ipcMain.handle('tools:msys2', () => runMsys2Shell());

  ipcMain.handle('build:compile', () => runCompile('make', false));
  ipcMain.handle('build:quickCompile', () => runCompile('make -j16', false));
  ipcMain.handle('build:compileRestart', () => runCompile('make', true));
  ipcMain.handle('build:quickCompileRestart', () => runCompile('make -j16', true));
  ipcMain.handle('build:cancel', () => runDetached('taskkill /F /IM mintty.exe && echo Process mintty.exe terminated || echo Process mintty.exe not found.'));

  ipcMain.handle('game:start', () => runDetached(`start ${GAME_EXE} --console --server 7777`, requireRepo()));
  ipcMain.handle('game:restart', () => runDetached(`taskkill /F /IM sm64coopdx.exe && start ${GAME_EXE} --console --server 7777`, requireRepo()));
  ipcMain.handle('game:stop', () => runDetached('taskkill /F /IM sm64coopdx.exe && echo Process sm64coopdx.exe terminated || echo Process sm64coopdx.exe not found.'));

  ipcMain.handle('repo:deleteBuild', () => deleteBuildFolder());
  ipcMain.handle('rollback:create', () => createRollback());
  ipcMain.handle('rollback:list', () => listRollbacks());
  ipcMain.handle('rollback:restore', (_event, folderName: string) => restoreRollback(folderName));
  ipcMain.handle('updates:check', () => checkForUpdates());
  ipcMain.handle('updates:openLatest', () => shell.openExternal(LATEST_RELEASE_URL));
}

async function loadRepoPath(): Promise<string | null> {
  try {
    const content = await fs.readFile(SETTINGS_FILE, 'utf8');
    return content.trim() || null;
  } catch {
    return null;
  }
}

async function saveRepoPath(repoPath: string): Promise<void> {
  await fs.mkdir(SETTINGS_DIR, { recursive: true });
  await fs.writeFile(SETTINGS_FILE, repoPath, 'utf8');
}

function requireRepo(): string {
  if (!currentRepo) {
    throw new Error('No repository selected.');
  }
  return currentRepo;
}

async function pathExists(inputPath: string): Promise<boolean> {
  try {
    await fs.access(inputPath);
    return true;
  } catch {
    return false;
  }
}

async function openPath(targetPath: string): Promise<CommandResult> {
  await fs.mkdir(targetPath, { recursive: true }).catch(() => undefined);
  const error = await shell.openPath(targetPath);
  return error ? { ok: false, message: error } : { ok: true };
}

function runDetached(command: string, cwd?: string): CommandResult {
  spawn('cmd.exe', ['/c', command], {
    cwd,
    detached: true,
    stdio: 'ignore',
    windowsHide: false
  }).unref();
  return { ok: true };
}

function toUnixPath(inputPath: string): string {
  return inputPath.replace(/\\/g, '/');
}

function runMsys2Shell(): CommandResult {
  const repo = requireRepo();
  const unixRepo = toUnixPath(repo);
  return runDetached(`start "" "${MSYS2_SHELL}" -mingw64 -c "echo '[sm64coopdx DevTools] Action: Open MSYS2 shell'; echo '[sm64coopdx DevTools] Command: cd '${unixRepo}' && exec bash'; cd '${unixRepo}' && exec bash"`);
}

function runCompile(makeCommand: string, restart: boolean): CommandResult {
  const repo = requireRepo();
  const unixRepo = toUnixPath(repo);
  const action = restart ? 'Compile & Restart' : 'Compile';
  const shellCommand = restart
    ? `echo '[sm64coopdx DevTools] Action: ${action}'; echo '[sm64coopdx DevTools] Command: ${makeCommand}'; ${makeCommand}; if [ $? -ne 0 ]; then echo ' '; echo '----------------------------------------'; echo '[BUILDING/COMPILING FAILED]'; echo '----------------------------------------'; else echo ' '; echo '++++++++++++++++++++++++++++++++++++++++'; echo '[BUILDING/COMPILING SUCCESSFUL]'; echo '++++++++++++++++++++++++++++++++++++++++'; start ${GAME_EXE} --console --server 7777; fi; read -p 'Press [Enter] to close...'`
    : `echo '[sm64coopdx DevTools] Action: ${action}'; echo '[sm64coopdx DevTools] Command: cd '${unixRepo}' && ${makeCommand}'; cd '${unixRepo}' && ${makeCommand} && read -p 'Press [Enter] to close...'`;

  if (restart) {
    runDetached(`taskkill /F /IM sm64coopdx.exe && echo Process sm64coopdx.exe terminated || echo Process sm64coopdx.exe not found && taskkill /F /IM mintty.exe && echo Process mintty.exe terminated || echo Process mintty.exe not found && "${MSYS2_SHELL}" -mingw64 -where "${unixRepo}" -c "${shellCommand}"`, repo);
    return { ok: true };
  }

  return runDetached(`start "" "${MSYS2_SHELL}" -mingw64 -c "${shellCommand}"`, repo);
}

async function deleteBuildFolder(): Promise<CommandResult> {
  const buildPath = path.join(requireRepo(), 'build');
  if (!(await pathExists(buildPath))) {
    return { ok: false, message: "'build' folder does not exist." };
  }

  await fs.rm(buildPath, { recursive: true, force: true });
  return { ok: true, message: "'build' folder was successfully deleted." };
}

async function listRollbacks(): Promise<RollbackEntry[]> {
  const repo = requireRepo();
  const entries = await fs.readdir(repo, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('[ROLLBACK]['))
    .map((entry) => entry.name)
    .sort()
    .reverse()
    .map((folderName, index) => ({ folderName, label: `(${index + 1})  ${folderName}` }));
}

async function createRollback(): Promise<CommandResult> {
  const repo = requireRepo();
  const target = await getRollbackTarget(repo);
  const sources = await collectPaths(repo);
  emitProgress({ title: 'Creating Rollback...', current: 0, maximum: sources.length, line: 'Starting rollback creation...' });

  let current = 0;
  for (const source of sources) {
    current++;
    const relative = path.relative(repo, source);
    if (isRollbackPath(relative)) {
      emitProgress({ title: 'Creating Rollback...', current, maximum: sources.length, line: `[${current}/${sources.length}] SKIPPED: ${source}` });
      continue;
    }

    const destination = path.join(target, relative);
    const stat = await fs.stat(source);
    if (stat.isDirectory()) {
      await fs.mkdir(destination, { recursive: true });
    } else {
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.copyFile(source, destination);
    }
    emitProgress({ title: 'Creating Rollback...', current, maximum: sources.length, line: `[${current}/${sources.length}] COPIED: ${source}` });
  }

  return { ok: true, message: 'Rollback was successfully created.' };
}

async function restoreRollback(folderName: string): Promise<CommandResult> {
  const repo = requireRepo();
  const rollback = path.join(repo, folderName);
  const repoFiles = await collectRelativePaths(repo);
  const rollbackFiles = await collectRelativePaths(rollback);
  const repoRemaining = new Set(repoFiles);
  const operations: Array<() => Promise<string>> = [];

  for (const fileName of rollbackFiles) {
    const repoFile = path.join(repo, fileName);
    const rollbackFile = path.join(rollback, fileName);
    const stat = await fs.stat(rollbackFile);
    if (repoRemaining.has(fileName)) {
      repoRemaining.delete(fileName);
      if (stat.isFile() && !(await sameChecksum(repoFile, rollbackFile))) {
        operations.push(async () => {
          await fs.mkdir(path.dirname(repoFile), { recursive: true });
          await fs.copyFile(rollbackFile, repoFile);
          return `MODIFIED: ${repoFile}`;
        });
      }
      continue;
    }

    if (stat.isDirectory()) {
      operations.push(async () => {
        await fs.mkdir(repoFile, { recursive: true });
        return `CREATED: ${repoFile}`;
      });
    } else if (stat.isFile()) {
      operations.push(async () => {
        await fs.mkdir(path.dirname(repoFile), { recursive: true });
        await fs.copyFile(rollbackFile, repoFile);
        return `CREATED: ${repoFile}`;
      });
    }
  }

  for (const fileName of repoRemaining) {
    const repoFile = path.join(repo, fileName);
    operations.push(async () => {
      await fs.rm(repoFile, { recursive: true, force: true });
      return `DELETED: ${repoFile}`;
    });
  }

  if (operations.length === 0) {
    return { ok: true, message: 'No changes have been found.' };
  }

  emitProgress({ title: 'Restoring Rollback...', current: 0, maximum: operations.length, line: 'Starting rollback restore...' });
  for (let i = 0; i < operations.length; i++) {
    const line = await operations[i]();
    emitProgress({ title: 'Restoring Rollback...', current: i + 1, maximum: operations.length, line: `[${i + 1}/${operations.length}] ${line}` });
  }

  return { ok: true, message: 'Rollback was successfully restored.' };
}

async function getRollbackTarget(repo: string): Promise<string> {
  const timestamp = new Date()
    .toISOString()
    .replace(/-/g, ',')
    .replace('T', '_')
    .replace(/:/g, ';')
    .replace('Z', '');
  const baseName = `[ROLLBACK][${timestamp}]`;
  let target = path.join(repo, baseName);
  let count = 1;

  while (await pathExists(target)) {
    target = path.join(repo, `${baseName}_${count}`);
    count++;
  }

  return target;
}

async function collectPaths(root: string): Promise<string[]> {
  const result: string[] = [root];
  async function walk(current: string): Promise<void> {
    const entries = await fs.readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      result.push(fullPath);
      if (entry.isDirectory()) {
        await walk(fullPath);
      }
    }
  }
  await walk(root);
  return result;
}

async function collectRelativePaths(root: string): Promise<string[]> {
  const paths = await collectPaths(root);
  return paths
    .filter((entry) => entry !== root)
    .map((entry) => path.relative(root, entry))
    .filter((entry) => !isRollbackPath(entry));
}

function isRollbackPath(relativePath: string): boolean {
  return relativePath.split(/[\\/]/)[0]?.startsWith('[ROLLBACK][') ?? false;
}

async function sameChecksum(firstFile: string, secondFile: string): Promise<boolean> {
  try {
    const [first, second] = await Promise.all([checksum(firstFile), checksum(secondFile)]);
    return first === second;
  } catch {
    return false;
  }
}

async function checksum(filePath: string): Promise<string> {
  const buffer = await fs.readFile(filePath);
  return createHash('sha256').update(buffer).digest('hex');
}

function emitProgress(progress: ProgressEvent): void {
  mainWindow?.webContents.send('progress:event', progress);
}

async function checkForUpdates(): Promise<UpdateStatus> {
  const response = await fetch(LATEST_RELEASE_API_URL, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'sm64coopdx-devtools'
    }
  });

  if (response.status === 404) {
    return { updateAvailable: false, currentVersion: APP_VERSION, latestVersion: null, releaseUrl: LATEST_RELEASE_URL };
  }

  if (!response.ok) {
    throw new Error(`GitHub returned HTTP ${response.status}`);
  }

  const data = (await response.json()) as { tag_name?: string };
  const latestVersion = data.tag_name ?? null;
  return {
    updateAvailable: latestVersion ? compareVersions(latestVersion, APP_VERSION) > 0 : false,
    currentVersion: APP_VERSION,
    latestVersion,
    releaseUrl: LATEST_RELEASE_URL
  };
}

function compareVersions(firstVersion: string, secondVersion: string): number {
  const first = parseVersion(firstVersion);
  const second = parseVersion(secondVersion);
  const maxLength = Math.max(first.length, second.length);
  for (let i = 0; i < maxLength; i++) {
    const firstPart = first[i] ?? 0;
    const secondPart = second[i] ?? 0;
    if (firstPart !== secondPart) {
      return firstPart - secondPart;
    }
  }
  return 0;
}

function parseVersion(version: string): number[] {
  return version
    .trim()
    .replace(/^[vV]/, '')
    .split(/[^0-9]+/)
    .map((part) => Number.parseInt(part || '0', 10));
}
