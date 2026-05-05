import { useEffect, useMemo, useState } from 'react';
import type { CommandResult, ProgressEvent, RollbackEntry, UpdateStatus } from '../../shared';

type ButtonConfig = {
  label: string;
  title: string;
  requiresRepo?: boolean;
  highlight?: boolean;
  action: () => Promise<CommandResult | UpdateStatus | RollbackEntry[] | void>;
};

const HELP_TEXT = [
  ['GameData Folder', 'Opens the sm64coopdx game data folder in APPDATA.'],
  ['Run VSCode Here', 'Opens Visual Studio Code in the selected repository folder.'],
  ['Run Cursor Here', 'Opens Cursor in the selected repository folder.'],
  ['Run MSYS2 Here', 'Starts an MSYS2 MinGW64 shell directly inside the selected repository.'],
  ['Create Rollback', 'Creates a rollback backup of the selected repository.'],
  ['Restore Rollback', 'Restores a previously created rollback backup.'],
  ['Delete Build-Folder', 'Deletes the build folder from the selected repository.'],
  ['Cancel Compiling', 'Closes active MSYS2/mintty compile windows.'],
  ['Compile', 'Runs make through MSYS2 to compile the project.'],
  ['Compile & Restart', 'Stops the game, runs make, and starts the game again after a successful build.'],
  ['Quick Compile', 'Runs make -j16 through MSYS2 to compile the project faster.'],
  ['Quick Compile & Restart', 'Stops the game, runs make -j16, and starts the game again after a successful build.'],
  ['Restart Game', 'Stops sm64coopdx.exe and starts it again with console/server arguments.'],
  ['Start Game', 'Starts sm64coopdx.exe with console/server arguments.'],
  ['Stop Game', 'Stops sm64coopdx.exe.'],
  ['Settings Folder', 'Opens the settings folder where the selected repository path is stored.'],
  ['Show Help', 'Shows this explanation window.'],
  ['Check for Updates', 'Checks the latest GitHub release and opens the release page if requested.']
];

function App() {
  const [displayName, setDisplayName] = useState('sm64coopdx DevTools');
  const [repoPath, setRepoPath] = useState<string | null>(null);
  const [repoExists, setRepoExists] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [rollbackChoices, setRollbackChoices] = useState<RollbackEntry[] | null>(null);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null);
  const [progress, setProgress] = useState<ProgressEvent | null>(null);
  const [progressLines, setProgressLines] = useState<string[]>([]);

  useEffect(() => {
    void window.devTools.getInitialState().then((state) => {
      setDisplayName(state.displayName);
      setRepoPath(state.repoPath);
      setRepoExists(state.repoExists);
    });

    void checkUpdates(false);

    return window.devTools.onProgress((event) => {
      setProgress(event);
      setProgressLines((current) => [...current.slice(-200), event.line]);
    });
  }, []);

  const repoReady = Boolean(repoPath && repoExists);

  const rows = useMemo<ButtonConfig[][]>(() => [
    [
      { label: 'GameData Folder', title: 'Open the sm64coopdx game data folder.', action: window.devTools.openGameDataFolder },
      { label: 'Run VSCode Here', title: 'Open VS Code in the selected repository.', requiresRepo: true, action: window.devTools.runVSCode },
      { label: 'Run Cursor Here', title: 'Open Cursor in the selected repository.', requiresRepo: true, action: window.devTools.runCursor },
      { label: 'Run MSYS2 Here', title: 'Open MSYS2 MinGW64 in the selected repository.', requiresRepo: true, action: window.devTools.runMSYS2 }
    ],
    [
      { label: 'Create Rollback', title: 'Create a rollback backup.', requiresRepo: true, action: handleCreateRollback },
      { label: 'Restore Rollback', title: 'Restore an existing rollback backup.', requiresRepo: true, action: handleListRollbacks },
      { label: 'Delete Build-Folder', title: 'Delete the build folder.', requiresRepo: true, action: handleDeleteBuildFolder },
      { label: 'Cancel Compiling', title: 'Close active MSYS2/mintty compile windows.', action: window.devTools.cancelCompiling }
    ],
    [
      { label: 'Compile', title: 'Run make through MSYS2.', requiresRepo: true, action: window.devTools.compile },
      { label: 'Compile & Restart', title: 'Run make and restart the game after success.', requiresRepo: true, action: window.devTools.compileAndRestart },
      { label: 'Quick Compile', title: 'Run make -j16 through MSYS2.', requiresRepo: true, action: window.devTools.quickCompile },
      { label: 'Quick Compile & Restart', title: 'Run make -j16 and restart the game after success.', requiresRepo: true, action: window.devTools.quickCompileAndRestart }
    ],
    [
      { label: 'Restart Game', title: 'Restart sm64coopdx.exe.', requiresRepo: true, action: window.devTools.restartGame },
      { label: 'Start Game', title: 'Start sm64coopdx.exe.', requiresRepo: true, action: window.devTools.startGame },
      { label: 'Stop Game', title: 'Stop sm64coopdx.exe.', action: window.devTools.stopGame }
    ],
    [
      { label: 'Settings Folder', title: 'Open the DevTools settings folder.', action: window.devTools.openSettingsFolder },
      { label: 'Show Help', title: 'Explain all buttons.', action: async () => setHelpOpen(true) },
      {
        label: updateStatus?.updateAvailable ? 'New Update Available' : 'Check for Updates',
        title: 'Check GitHub releases for updates.',
        highlight: updateStatus?.updateAvailable,
        action: () => checkUpdates(true)
      }
    ]
  ], [repoReady, updateStatus]);

  async function runAction(button: ButtonConfig) {
    if (button.requiresRepo && !repoReady) {
      setMessage('Please select a valid sm64coopdx repository first.');
      return;
    }

    try {
      const result = await button.action();
      if (result && 'ok' in result && result.message) {
        setMessage(result.message);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function selectRepo() {
    const result = await window.devTools.selectRepo();
    if (!result) {
      return;
    }

    setRepoPath(result.repoPath);
    setRepoExists(result.repoExists);
  }

  async function openRepo() {
    if (!repoReady) {
      setMessage('Please select a valid sm64coopdx repository first.');
      return;
    }
    await window.devTools.openRepo();
  }

  async function handleDeleteBuildFolder(): Promise<CommandResult> {
    if (!confirm("Delete the selected repository's build folder?")) {
      return { ok: true };
    }
    return window.devTools.deleteBuildFolder();
  }

  async function handleCreateRollback(): Promise<CommandResult> {
    setProgressLines([]);
    return window.devTools.createRollback();
  }

  async function handleListRollbacks(): Promise<RollbackEntry[]> {
    const choices = await window.devTools.listRollbacks();
    if (choices.length === 0) {
      setMessage('There are no existing rollbacks to restore.');
    } else {
      setRollbackChoices(choices);
    }
    return choices;
  }

  async function restoreRollback(folderName: string) {
    setRollbackChoices(null);
    setProgressLines([]);
    try {
      const result = await window.devTools.restoreRollback(folderName);
      if (result.message) {
        setMessage(result.message);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function checkUpdates(userTriggered: boolean): Promise<UpdateStatus> {
    const status = await window.devTools.checkForUpdates();
    setUpdateStatus(status);

    if (status.updateAvailable || userTriggered) {
      setMessage(status.updateAvailable
        ? `New Update Available\nInstalled version: ${status.currentVersion}\nLatest version: ${status.latestVersion ?? 'unknown'}`
        : `Up To Date\nInstalled version: ${status.currentVersion}`);
    }

    return status;
  }

  return (
    <main className="app-shell">
      <header className="titlebar">
        <div className="titlebar-title">{displayName}</div>
        <div className="titlebar-actions">
          <button type="button" onClick={() => window.devTools.minimizeWindow()} title="Minimize">-</button>
          <button type="button" onClick={() => window.devTools.closeWindow()} title="Close">x</button>
        </div>
      </header>

      <section className="content">
        <div className="repo-row">
          <button className="button compact" type="button" onClick={selectRepo} title="Select the local sm64coopdx repository folder.">
            Select Repo
          </button>
          <div className={`repo-path ${repoReady ? 'valid' : 'invalid'}`} title={repoPath ?? 'No repository selected'}>
            {repoPath ?? 'No repository selected'}
          </div>
          <button className="button icon-button" type="button" onClick={openRepo} title="Open the selected repository folder in Windows Explorer.">
            Folder
          </button>
        </div>

        <section className="button-grid">
          {rows.map((row, rowIndex) => (
            <div className="button-row" key={rowIndex}>
              {row.map((button) => (
                <button
                  className={`button ${button.highlight ? 'update-available' : ''}`}
                  disabled={button.requiresRepo && !repoReady}
                  key={button.label}
                  onClick={() => void runAction(button)}
                  title={button.title}
                  type="button"
                >
                  {button.label}
                </button>
              ))}
            </div>
          ))}
        </section>
      </section>

      {message && (
        <Dialog title="sm64coopdx DevTools" onClose={() => setMessage(null)}>
          <pre className="message-text">{message}</pre>
          {message.includes('New Update Available') && (
            <button className="button" type="button" onClick={() => void window.devTools.openLatestRelease()}>
              Open Latest Release
            </button>
          )}
        </Dialog>
      )}

      {helpOpen && (
        <Dialog title="Help" onClose={() => setHelpOpen(false)}>
          <div className="help-list">
            {HELP_TEXT.map(([label, text]) => (
              <div className="help-item" key={label}>
                <strong>{label}</strong>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </Dialog>
      )}

      {rollbackChoices && (
        <Dialog title="Select Rollback" onClose={() => setRollbackChoices(null)}>
          <div className="rollback-list">
            {rollbackChoices.map((choice) => (
              <button className="button" key={choice.folderName} type="button" onClick={() => void restoreRollback(choice.folderName)}>
                {choice.label}
              </button>
            ))}
          </div>
        </Dialog>
      )}

      {progress && (
        <section className="progress-panel">
          <div className="progress-header">
            <strong>{progress.title}</strong>
            <span>{progress.current}/{progress.maximum}</span>
          </div>
          <progress value={progress.current} max={progress.maximum} />
          <div className="progress-log">
            {progressLines.map((line, index) => <div key={`${line}-${index}`}>{line}</div>)}
          </div>
          {progress.current >= progress.maximum && (
            <button className="button compact" type="button" onClick={() => setProgress(null)}>
              Close
            </button>
          )}
        </section>
      )}
    </main>
  );
}

type DialogProps = {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
};

function Dialog({ title, children, onClose }: DialogProps) {
  return (
    <div className="dialog-backdrop">
      <section className="dialog">
        <header>
          <h2>{title}</h2>
          <button type="button" onClick={onClose}>x</button>
        </header>
        <div className="dialog-content">{children}</div>
      </section>
    </div>
  );
}

export default App;
