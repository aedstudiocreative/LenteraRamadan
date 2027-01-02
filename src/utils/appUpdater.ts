import { getNativeAppVersion, openNativeExternalUrl } from './notifications';

export interface AppVersionInfo {
  versionName: string;
  versionCode: number;
  repo: string;
}

export interface AvailableUpdateInfo {
  latestVersion: string;
  tagName: string;
  releaseName: string;
  releaseNotes: string;
  publishedAt: string;
  downloadUrl: string;
  releasePageUrl: string;
  assetName: string | null;
  assetSizeBytes: number | null;
  currentVersion: string;
}

export type UpdateCheckResult =
  | { status: 'available'; update: AvailableUpdateInfo; currentVersion: AppVersionInfo }
  | { status: 'up-to-date'; currentVersion: AppVersionInfo; latestVersion: string }
  | { status: 'unconfigured'; currentVersion: AppVersionInfo }
  | { status: 'skipped'; currentVersion: AppVersionInfo }
  | { status: 'error'; currentVersion: AppVersionInfo; message: string };

const LAST_CHECK_KEY = 'lentera_update_last_check_ms';
const DISMISSED_TAG_KEY = 'lentera_update_dismissed_tag';
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

const DEFAULT_VERSION_NAME = (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim() || '1.0.0';
const DEFAULT_VERSION_CODE = Number.parseInt(
  (import.meta.env.VITE_APP_VERSION_CODE as string | undefined) || '0',
  10
);
const CONFIGURED_REPO = ((import.meta.env.VITE_GITHUB_REPO as string | undefined) || '').trim();

export function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '');
}

/**
 * Compares two dot-separated version strings numerically.
 * Returns >0 if a > b, <0 if a < b, 0 if equal.
 */
export function compareVersions(a: string, b: string): number {
  const cleanA = normalizeVersion(a).split('-')[0].split('.').map((p) => Number.parseInt(p, 10) || 0);
  const cleanB = normalizeVersion(b).split('-')[0].split('.').map((p) => Number.parseInt(p, 10) || 0);
  const maxLen = Math.max(cleanA.length, cleanB.length);
  for (let i = 0; i < maxLen; i++) {
    const numA = cleanA[i] ?? 0;
    const numB = cleanB[i] ?? 0;
    if (numA !== numB) return numA > numB ? 1 : -1;
  }
  return 0;
}

export async function getCurrentAppVersion(): Promise<AppVersionInfo> {
  const native = await getNativeAppVersion();
  if (native) {
    return {
      versionName: normalizeVersion(native.versionName || DEFAULT_VERSION_NAME),
      versionCode: native.versionCode || (Number.isInteger(DEFAULT_VERSION_CODE) ? DEFAULT_VERSION_CODE : 0),
      repo: CONFIGURED_REPO,
    };
  }
  return {
    versionName: normalizeVersion(DEFAULT_VERSION_NAME),
    versionCode: Number.isInteger(DEFAULT_VERSION_CODE) ? DEFAULT_VERSION_CODE : 0,
    repo: CONFIGURED_REPO,
  };
}

export function dismissUpdateTag(tagName: string): void {
  try {
    localStorage.setItem(DISMISSED_TAG_KEY, tagName);
  } catch {
    // Ignore storage errors
  }
}

export function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  published_at?: string;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubReleaseAsset[];
}

export async function checkForAppUpdate(options?: { force?: boolean }): Promise<UpdateCheckResult> {
  const force = options?.force ?? false;
  const currentVersion = await getCurrentAppVersion();

  if (!currentVersion.repo || !/^[^/\s]+\/[^/\s]+$/.test(currentVersion.repo)) {
    return { status: 'unconfigured', currentVersion };
  }

  if (!force) {
    try {
      const lastCheck = Number.parseInt(localStorage.getItem(LAST_CHECK_KEY) || '0', 10);
      if (lastCheck > 0 && Date.now() - lastCheck < CHECK_INTERVAL_MS) {
        return { status: 'skipped', currentVersion };
      }
    } catch {
      // Proceed if storage unavailable
    }
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${currentVersion.repo}/releases/latest`, {
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
      },
    });

    if (res.status === 404) {
      return {
        status: 'up-to-date',
        currentVersion,
        latestVersion: currentVersion.versionName,
      };
    }

    if (!res.ok) {
      return {
        status: 'error',
        currentVersion,
        message: 'Tidak dapat menghubungi GitHub Releases saat ini.',
      };
    }

    const data = (await res.json()) as GitHubReleaseResponse;
    try {
      localStorage.setItem(LAST_CHECK_KEY, String(Date.now()));
    } catch {
      // Ignore
    }

    const tagName = (data.tag_name || '').trim();
    const latestVersion = normalizeVersion(tagName);
    if (!latestVersion || data.draft || data.prerelease) {
      return {
        status: 'up-to-date',
        currentVersion,
        latestVersion: currentVersion.versionName,
      };
    }

    if (compareVersions(latestVersion, currentVersion.versionName) <= 0) {
      return {
        status: 'up-to-date',
        currentVersion,
        latestVersion,
      };
    }

    if (!force) {
      try {
        if (localStorage.getItem(DISMISSED_TAG_KEY) === tagName) {
          return { status: 'skipped', currentVersion };
        }
      } catch {
        // Ignore
      }
    }

    const assets = Array.isArray(data.assets) ? data.assets : [];
    const preferredApk =
      assets.find(
        (a) =>
          typeof a.name === 'string' &&
          a.name.toLowerCase().endsWith('-release.apk') &&
          typeof a.browser_download_url === 'string' &&
          a.browser_download_url.startsWith('https://')
      ) ||
      assets.find(
        (a) =>
          typeof a.name === 'string' &&
          a.name.toLowerCase().endsWith('.apk') &&
          typeof a.browser_download_url === 'string' &&
          a.browser_download_url.startsWith('https://')
      ) ||
      null;

    const releasePageUrl =
      typeof data.html_url === 'string' && data.html_url.startsWith('https://')
        ? data.html_url
        : `https://github.com/${currentVersion.repo}/releases/latest`;

    const downloadUrl = preferredApk?.browser_download_url || releasePageUrl;
    const rawNotes = (data.body || '').trim();
    const releaseNotes = rawNotes.length > 420 ? `${rawNotes.slice(0, 417).trimEnd()}...` : rawNotes;

    return {
      status: 'available',
      currentVersion,
      update: {
        latestVersion,
        tagName,
        releaseName: (data.name || `Lentera Ramadan v${latestVersion}`).trim(),
        releaseNotes,
        publishedAt: data.published_at || '',
        downloadUrl,
        releasePageUrl,
        assetName: preferredApk?.name || null,
        assetSizeBytes: typeof preferredApk?.size === 'number' ? preferredApk.size : null,
        currentVersion: currentVersion.versionName,
      },
    };
  } catch {
    return {
      status: 'error',
      currentVersion,
      message: 'Gagal memeriksa pembaruan. Periksa koneksi internet Anda.',
    };
  }
}

export async function openUpdateDownload(url: string): Promise<void> {
  if (!url.startsWith('https://')) return;
  const openedNative = await openNativeExternalUrl(url);
  if (openedNative) return;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
