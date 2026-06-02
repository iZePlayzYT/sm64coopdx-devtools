# sm64coopdx DevTools

sm64coopdx DevTools is a small Windows desktop utility by iZePlayz for simplifying common sm64coopdx development tasks.
Instead of typing the same CMD and MSYS2 commands manually, the tool provides one-click buttons for opening tools, building the game, managing rollback backups, and controlling the game process during testing.

Current version: `1.2.1`

## Features

- Select and remember your local sm64coopdx repository folder.
- Open the selected repository directly in Windows Explorer.
- Open the sm64coopdx game data folder from `%APPDATA%`.
- Launch VS Code in the selected repository.
- Launch Cursor in the selected repository.
- Start an MSYS2 MinGW64 shell directly inside the repository folder.
- Create rollback backups of the repository.
- Restore existing rollback backups through a selectable dialog.
- Delete the repository `build` folder from the GUI.
- Cancel active MSYS2/mintty compile windows.
- Compile the project through MSYS2 using `make`.
- Compile and restart the game automatically after a successful normal build.
- Quick compile the project through MSYS2 using `make -j16`.
- Quick compile and restart the game automatically after a successful `make -j16` build.
- Start, restart, or stop `sm64coopdx.exe` for quick testing.
- Open the settings folder where the selected repository path is stored.
- Show a built-in help window that explains every button.
- Check GitHub releases for updates on startup or manually through the update button.
- Highlight the update button when a newer release is available.

## Requirements

- Node.js 22 or newer
- npm
- Windows
- MSYS2 installed at `C:\msys64`
- VS Code available on `PATH` for the `Run VSCode Here` button
- Cursor available on `PATH` for the `Run Cursor Here` button
- A local sm64coopdx repository
- Internet access for the update checker

## Development

Install all dependencies after cloning or downloading the project:

```powershell
.\setup.bat
```

Start the app in development mode:

```powershell
.\dev.bat
```

This starts the Vite React dev server and then opens the Electron window.

If you only want to run an already built version from `dist/`, use:

```powershell
npm.cmd start
```

## Project Structure

```text
src/main/       Electron main process, Windows actions, IPC, rollback logic
src/preload/    Secure IPC bridge exposed to React
src/renderer/   React UI, title bar, dialogs, progress overlay
src/shared.ts   Shared constants and TypeScript types
```

## Build

Compile the Electron main process and build the React frontend:

```powershell
npm.cmd run build
```

Build output is written to `dist/`:

```text
dist/main/      Compiled Electron main process
dist/preload/   Compiled preload bridge
dist/renderer/  Built React frontend
```

Create installer and portable Windows executables:

```powershell
.\release.bat
```

Packaged builds are written to `release/`.
The portable executable is named like this:

```text
release/sm64coopdx-devtools-v1.2.1-portable.exe
```

To create both installer and portable builds:

```powershell
npm.cmd run dist
```

## Common Workflow

```powershell
.\setup.bat
.\dev.bat
```

For a release build:

```powershell
.\release.bat
```

Then upload the generated `.exe` from `release/` to a GitHub Release.

## Available Scripts

- `.\setup.bat` installs all dependencies through `npm.cmd`.
- `.\dev.bat` starts the React dev server and Electron app.
- `npm.cmd run build` compiles TypeScript and builds the React frontend.
- `.\release.bat` creates Windows installer and portable executables.
- `npm.cmd start` starts Electron using the existing compiled files in `dist/`.
- `npm.cmd run dist` creates Windows installer and portable builds.

If PowerShell blocks `npm` with an execution policy error, use `npm.cmd` or the provided `.bat` files.

## Notes

- The window title is `sm64coopdx DevTools v1.2.1 by iZePlayz`.
- Settings are stored in `%APPDATA%\sm64coopdxDevTools\config.txt`.
- Rollback folders are created inside the selected repository and start with `[ROLLBACK][...]`.
- Updates are checked through the latest release of `https://github.com/iZePlayzYT/sm64coopdx-devtools`.
- The app is now native Electron/React. No Java runtime or jar build is required.
