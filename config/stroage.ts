/**
 * config/storage.ts
 *
 * Single source of truth for HYDROZEN's storage & media infrastructure.
 *
 * Scope:
 *  - Bucket / folder naming
 *  - Allowed MIME types & extensions
 *  - Per-folder image dimension constraints
 *  - Upload size limits
 *  - CDN domain configuration
 *
 * Nothing in this file talks to R2 directly (see lib/cloudflare/r2.client.ts).
 * This file only defines and validates configuration values.
 *
 * NOTE ON TYPES: `StorageFolder`, `ImageDimensionConfig`, and
 * `SupportedImageFormat` are defined locally here (config is generated
 * before types/storage.types.ts in the build sequence). Once
 * types/storage.types.ts exists it re-exports these same shapes so the
 * rest of the codebase can import from either module without drift.
 */

// ============================================================
// Local type definitions (canonical source for this build step)
// ============================================================

/** Logical top-level folders inside the R2 bucket. */
export type StorageFolder =
  | 'avatars'
  | 'creators'
  | 'prompts'
  | 'covers'
  | 'collections'
  | 'temporary';

/** Image formats HYDROZEN is willing to accept and serve. */
export type SupportedImageFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'svg';

/** Dimension and aspect-ratio constraints enforced per folder. */
export interface ImageDimensionConfig {
  /** Minimum accepted width, in pixels. */
  readonly minWidth: number;
  /** Minimum accepted height, in pixels. */
  readonly minHeight: number;
  /** Maximum accepted width, in pixels. */
  readonly maxWidth: number;
  /** Maximum accepted height, in pixels. */
  readonly maxHeight: number;
  /** Required width/height ratio, if this folder enforces one (e.g. 1 for square avatars). */
  readonly aspectRatio?: number;
  /** Allowed fractional deviation from `aspectRatio` (e.g. 0.05 = ±5%). Ignored if `aspectRatio` is unset. */
  readonly aspectRatioTolerance?: number;
}

/** Fully resolved, validated runtime configuration for R2 + CDN. */
export interface StorageRuntimeConfig {
  readonly accountId: string;
  readonly bucketName: string;
  readonly endpoint: string;
  readonly cdnDomain: string;
  readonly cdnUseHttps: boolean;
}

// ============================================================
// Env helpers
// ============================================================

/**
 * Reads a required environment variable.
 * Throws immediately with a descriptive error rather than allowing a
 * malformed/empty value to silently propagate into an R2 call.
 */
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`[config/storage] Missing required environment variable: ${name}`);
  }
  return value.trim();
}

/** Reads an optional environment variable, falling back to `fallback` when unset/empty. */
function optionalEnv(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value.trim() : fallback;
}

/** Reads an integer environment variable, falling back to `fallback` when unset/invalid/non-positive. */
function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Reads a boolean environment variable ("true"/"1" => true), falling back to `fallback` when unset. */
function boolEnv(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw.trim().length === 0) return fallback;
  return raw.trim().toLowerCase() === 'true' || raw.trim() === '1';
}

// ============================================================
// Folders
// ============================================================

/** Canonical folder name constants — use these instead of raw string literals. */
export const STORAGE_FOLDERS = {
  AVATARS: 'avatars',
  CREATORS: 'creators',
  PROMPTS: 'prompts',
  COVERS: 'covers',
  COLLECTIONS: 'collections',
  TEMPORARY: 'temporary',
} as const satisfies Record<string, StorageFolder>;

/** All valid folder names, used for path/prefix validation. */
export const ALL_STORAGE_FOLDERS: readonly StorageFolder[] = Object.values(STORAGE_FOLDERS);

/**
 * Folders whose contents are treated as ephemeral. Objects under these
 * prefixes are eligible for lifecycle expiry (configured on the R2 bucket
 * itself) and must never be treated as a permanent, public reference.
 */
export const EPHEMERAL_STORAGE_FOLDERS: readonly StorageFolder[] = [STORAGE_FOLDERS.TEMPORARY];

// ============================================================
// MIME types & extensions
// ============================================================

const BASE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;
const BASE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.avif'] as const;

/**
 * SVG is opt-in and OFF by default. SVG can embed <script>, event handlers,
 * and external references, making it a real XSS vector if served from the
 * same origin/CDN as the app. Only flip this on if upload.service's
 * sanitization step strips scripts/handlers/external refs before the file
 * ever reaches R2.
 */
export const ALLOW_SVG_UPLOADS: boolean = boolEnv('STORAGE_ALLOW_SVG', false);

/** MIME types accepted for image uploads, resolved against `ALLOW_SVG_UPLOADS`. */
export const ALLOWED_MIME_TYPES: readonly string[] = ALLOW_SVG_UPLOADS
  ? [...BASE_MIME_TYPES, 'image/svg+xml']
  : [...BASE_MIME_TYPES];

/** File extensions accepted for image uploads (checked case-insensitively), resolved against `ALLOW_SVG_UPLOADS`. */
export const ALLOWED_EXTENSIONS: readonly string[] = ALLOW_SVG_UPLOADS
  ? [...BASE_EXTENSIONS, '.svg']
  : [...BASE_EXTENSIONS];

/** Maps a MIME type to its canonical extension, for filename normalization. */
export const MIME_TO_EXTENSION: Readonly<Record<string, string>> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif',
  'image/svg+xml': '.svg',
};

// ============================================================
// Upload size limits
// ============================================================

/** Default maximum upload size (bytes) applied when a folder has no override. Defaults to 10 MiB. */
export const DEFAULT_MAX_UPLOAD_SIZE_BYTES: number = intEnv(
  'STORAGE_MAX_UPLOAD_SIZE_BYTES',
  10 * 1024 * 1024,
);

/** Per-folder maximum upload size overrides (bytes). Falls back to `DEFAULT_MAX_UPLOAD_SIZE_BYTES` when absent. */
export const MAX_UPLOAD_SIZE_BYTES_BY_FOLDER: Readonly<Partial<Record<StorageFolder, number>>> = {
  avatars: intEnv('STORAGE_MAX_UPLOAD_SIZE_AVATARS', 4 * 1024 * 1024),
  creators: intEnv('STORAGE_MAX_UPLOAD_SIZE_CREATORS', 4 * 1024 * 1024),
  prompts: intEnv('STORAGE_MAX_UPLOAD_SIZE_PROMPTS', 15 * 1024 * 1024),
  covers: intEnv('STORAGE_MAX_UPLOAD_SIZE_COVERS', 8 * 1024 * 1024),
  collections: intEnv('STORAGE_MAX_UPLOAD_SIZE_COLLECTIONS', 8 * 1024 * 1024),
  temporary: intEnv('STORAGE_MAX_UPLOAD_SIZE_TEMPORARY', 15 * 1024 * 1024),
};

/** Resolves the effective max upload size (bytes) for a given folder. */
export function getMaxUploadSizeBytes(folder: StorageFolder): number {
  return MAX_UPLOAD_SIZE_BYTES_BY_FOLDER[folder] ?? DEFAULT_MAX_UPLOAD_SIZE_BYTES;
}

// ============================================================
// Image dimension constraints
// ============================================================

/** Per-folder minimum/maximum dimensions and, where relevant, required aspect ratio. */
export const IMAGE_DIMENSIONS: Readonly<Record<StorageFolder, ImageDimensionConfig>> = {
  avatars: {
    minWidth: 128,
    minHeight: 128,
    maxWidth: 4096,
    maxHeight: 4096,
    aspectRatio: 1,
    aspectRatioTolerance: 0.05,
  },
  creators: {
    minWidth: 128,
    minHeight: 128,
    maxWidth: 4096,
    maxHeight: 4096,
    aspectRatio: 1,
    aspectRatioTolerance: 0.05,
  },
  prompts: {
    minWidth: 256,
    minHeight: 256,
    maxWidth: 8192,
    maxHeight: 8192,
  },
  covers: {
    minWidth: 640,
    minHeight: 360,
    maxWidth: 8192,
    maxHeight: 8192,
    aspectRatio: 16 / 9,
    aspectRatioTolerance: 0.1,
  },
  collections: {
    minWidth: 320,
    minHeight: 320,
    maxWidth: 4096,
    maxHeight: 4096,
    aspectRatio: 1,
    aspectRatioTolerance: 0.1,
  },
  temporary: {
    minWidth: 16,
    minHeight: 16,
    maxWidth: 8192,
    maxHeight: 8192,
  },
};

// ============================================================
// Thumbnail & responsive breakpoints
// ============================================================

/** Widths (px) generated for responsive image sets, largest first is NOT assumed — consumers should sort as needed. */
export const RESPONSIVE_WIDTHS: readonly number[] = [320, 640, 960, 1280, 1920];

/** Width (px) used for the standard thumbnail variant. */
export const THUMBNAIL_WIDTH = 256;

/** Width (px) used for the tiny blur-placeholder variant. */
export const BLUR_PLACEHOLDER_WIDTH = 24;

// ============================================================
// R2 / CDN runtime config (validated lazily, not at import time)
// ============================================================

let cachedConfig: StorageRuntimeConfig | null = null;

/**
 * Resolves and validates the R2/CDN runtime configuration from environment
 * variables. Validation is deferred to first call (rather than run at
 * module import time) so this module can be safely imported during
 * static analysis, linting, or partial builds without every env var
 * being present. Result is cached after the first successful call.
 *
 * @throws Error if a required environment variable is missing.
 */
export function getStorageConfig(): StorageRuntimeConfig {
  if (cachedConfig) return cachedConfig;

  const accountId = requireEnv('R2_ACCOUNT_ID');
  const bucketName = requireEnv('R2_BUCKET_NAME');
  const endpoint = optionalEnv('R2_ENDPOINT', `https://${accountId}.r2.cloudflarestorage.com`);
  const cdnDomain = requireEnv('R2_CDN_DOMAIN');
  const cdnUseHttps = boolEnv('R2_CDN_USE_HTTPS', true);

  cachedConfig = {
    accountId,
    bucketName,
    endpoint,
    cdnDomain,
    cdnUseHttps,
  };

  return cachedConfig;
}

/**
 * Clears the cached runtime config. Exists solely for test suites that
 * mutate `process.env` between cases; production code should never call this.
 */
export function __resetStorageConfigCacheForTests(): void {
  cachedConfig = null;
}

// ============================================================
// Presigned URL defaults
// ============================================================

/** Default expiry (seconds) for presigned upload URLs. Defaults to 5 minutes. */
export const PRESIGNED_UPLOAD_URL_EXPIRY_SECONDS: number = intEnv(
  'STORAGE_PRESIGNED_UPLOAD_EXPIRY_SECONDS',
  5 * 60,
);

/** Default expiry (seconds) for presigned download URLs (used for private-object access, not public CDN URLs). */
export const PRESIGNED_DOWNLOAD_URL_EXPIRY_SECONDS: number = intEnv(
  'STORAGE_PRESIGNED_DOWNLOAD_EXPIRY_SECONDS',
  60 * 60,
);
