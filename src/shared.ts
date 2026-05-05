export const APP_VERSION = '1.2.0';
export const APP_AUTHOR = 'iZePlayz';
export const APP_NAME = 'sm64coopdx DevTools';
export const DISPLAY_NAME = `${APP_NAME} v${APP_VERSION} by ${APP_AUTHOR}`;
export const GITHUB_REPOSITORY_URL = 'https://github.com/iZePlayzYT/sm64coopdx-devtools';
export const LATEST_RELEASE_URL = `${GITHUB_REPOSITORY_URL}/releases/latest`;
export const LATEST_RELEASE_API_URL = 'https://api.github.com/repos/iZePlayzYT/sm64coopdx-devtools/releases/latest';

export type UpdateStatus = {
  updateAvailable: boolean;
  currentVersion: string;
  latestVersion: string | null;
  releaseUrl: string;
};

export type CommandResult = {
  ok: boolean;
  message?: string;
};

export type RollbackEntry = {
  label: string;
  folderName: string;
};

export type ProgressEvent = {
  title: string;
  current: number;
  maximum: number;
  line: string;
};
