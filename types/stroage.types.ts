/**
 * types/storage.types.ts
 *
 * Shared type contracts and error classes for HYDROZEN's storage & media
 * infrastructure. Every module under lib/cloudflare and services/uploads
 * imports its shapes from here rather than redefining them.
 *
 * `StorageFolder`, `SupportedImageFormat`, and `ImageDimensionConfig` are
 * defined canonically in config/storage.ts (generated first in this build
 * sequence) and re-exported here so the rest of the codebase can import
 * either from config/storage.ts or types/storage.types.ts without drift.
 */

export type {
  StorageFolder,
  SupportedImageFormat,
  ImageDimensionConfig,
  StorageRuntimeConfig,
} from '../config/storage';

// ============================================================
// Branded primitives
// ============================================================

/**
 * Branded type for a fully-qualified R2 object key, e.g.
 * `prompts/2026/07/9f2c1a-cover.webp`. Branding prevents accidentally
 * passing an arbitrary string (a filename, a URL) where a validated,
 * already-namespaced object key is expected.
 */
export type ObjectKey = string & { readonly __brand: 'ObjectKey' };

/**
 * Branded type for a filename that has already passed through
 * `sanitizeFilename()`. Prevents unsanitized user input from reaching
 * path-construction logic.
 */
export type SanitizedFilename = string & { readonly __brand: 'SanitizedFilename' };

/** Wraps a raw string as an `ObjectKey`. Callers are responsible for having validated it first. */
export function asObjectKey(key: string): ObjectKey {
  return key as ObjectKey;
}

/** Wraps a raw string as a `SanitizedFilename`. Callers are responsible for having sanitized it first. */
export function asSanitizedFilename(name: string): SanitizedFilename {
  return name as SanitizedFilename;
}

// ============================================================
// Upload requests / results
// ============================================================

/** Input describing a client's intent to upload a file, before any signed URL is generated. */
export interface PresignedUploadRequest {
  /** Destination logical folder. */
  readonly folder: import('../config/storage').StorageFolder;
  /** Original filename as provided by the browser (will be sanitized). */
  readonly filename: string;
  /** Declared MIME type of the file being uploaded. */
  readonly mimeType: string;
  /** Declared size of the file, in bytes, used for a pre-emptive size check. */
  readonly sizeBytes: number;
  /** Optional owner/user id, embedded into the object key for traceability. */
  readonly ownerId?: string;
  /** Override for the default presigned URL expiry, in seconds. */
  readonly expiresInSeconds?: number;
}

/** Result of generating a presigned upload URL. */
export interface PresignedUploadResult {
  /** The signed PUT URL the browser uploads directly to. */
  readonly uploadUrl: string;
  /** The object key the file will land at once uploaded. */
  readonly objectKey: ObjectKey;
  /** Public (non-CDN) URL, valid once the object exists. */
  readonly publicUrl: string;
  /** CDN-fronted URL, preferred for all client rendering. */
  readonly cdnUrl: string;
  /** Absolute expiry timestamp (ms since epoch) of `uploadUrl`. */
  readonly expiresAt: number;
  /** HTTP headers the browser must send with the PUT request (e.g. Content-Type). */
  readonly requiredHeaders: Readonly<Record<string, string>>;
}

/** Result of a completed direct (single-part) upload performed server-side. */
export interface UploadResult {
  readonly objectKey: ObjectKey;
  readonly publicUrl: string;
  readonly cdnUrl: string;
  readonly sizeBytes: number;
  readonly mimeType: string;
  readonly etag: string;
}

/** Initialization result for a multipart upload. */
export interface MultipartUploadInit {
  readonly objectKey: ObjectKey;
  readonly uploadId: string;
}

/** A single completed part within a multipart upload. */
export interface MultipartUploadPart {
  readonly partNumber: number;
  readonly etag: string;
}

/** Input required to complete a previously-initiated multipart upload. */
export interface CompleteMultipartUploadInput {
  readonly objectKey: ObjectKey;
  readonly uploadId: string;
  readonly parts: readonly MultipartUploadPart[];
}

/** Progress callback shape used by multipart/streaming upload operations. */
export interface UploadProgressEvent {
  readonly loadedBytes: number;
  readonly totalBytes: number;
  /** 0–100, rounded to the nearest integer. */
  readonly percent: number;
}

export type UploadProgressHandler = (event: UploadProgressEvent) => void;

// ============================================================
// Object metadata & mutation operations
// ============================================================

/** Metadata describing an object already stored in R2. */
export interface ObjectMetadata {
  readonly objectKey: ObjectKey;
  readonly sizeBytes: number;
  readonly mimeType: string;
  readonly etag: string;
  readonly lastModified: Date;
  readonly cacheControl?: string;
}

/** Options for renaming an object in place (same folder, new filename). */
export interface RenameOptions {
  readonly sourceKey: ObjectKey;
  /** New filename, unsanitized — will be run through `sanitizeFilename()`. */
  readonly newFilename: string;
}

/** Options for moving an object between folders/keys. */
export interface MoveOptions {
  readonly sourceKey: ObjectKey;
  readonly destinationKey: ObjectKey;
  /** If false (default), the operation fails when `destinationKey` already exists. */
  readonly overwrite?: boolean;
}

/** Options for copying an object to a new key, leaving the source intact. */
export interface CopyOptions {
  readonly sourceKey: ObjectKey;
  readonly destinationKey: ObjectKey;
  readonly overwrite?: boolean;
}

// ============================================================
// Image validation
// ============================================================

/** Pixel dimensions of a decoded image. */
export interface ImageDimensions {
  readonly width: number;
  readonly height: number;
}

/** Machine-readable codes for image validation failures. */
export type ImageValidationIssueCode =
  | 'MIME_TYPE_NOT_ALLOWED'
  | 'EXTENSION_NOT_ALLOWED'
  | 'EXTENSION_MIME_MISMATCH'
  | 'FILE_TOO_LARGE'
  | 'RESOLUTION_TOO_SMALL'
  | 'RESOLUTION_TOO_LARGE'
  | 'ASPECT_RATIO_MISMATCH'
  | 'CORRUPT_OR_UNREADABLE_IMAGE'
  | 'UNSAFE_FILENAME';

/** A single validation failure, with both a machine code and a human-readable message. */
export interface ImageValidationIssue {
  readonly code: ImageValidationIssueCode;
  readonly message: string;
}

/** Aggregate result of running all image validation checks. */
export interface ImageValidationResult {
  readonly valid: boolean;
  readonly issues: readonly ImageValidationIssue[];
  /** Populated when validation succeeded far enough to decode dimensions. */
  readonly dimensions?: ImageDimensions;
}

/** Input bundle for `validateImage()` — everything needed to run every sub-check in one pass. */
export interface ImageValidationInput {
  readonly folder: import('../config/storage').StorageFolder;
  readonly filename: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  /** Raw image bytes, needed for resolution/aspect-ratio checks. */
  readonly buffer: Uint8Array;
}

// ============================================================
// Responsive images / thumbnails
// ============================================================

/** One entry in a generated responsive image set. */
export interface ResponsiveImageVariant {
  readonly width: number;
  readonly objectKey: ObjectKey;
  readonly cdnUrl: string;
}

/** Full set of derived assets generated for a single source upload. */
export interface DerivedImageSet {
  readonly original: ResponsiveImageVariant;
  readonly thumbnail: ResponsiveImageVariant;
  readonly responsive: readonly ResponsiveImageVariant[];
  /** Base64-encoded low-res placeholder (e.g. for CSS background or blur-up `<img>`). */
  readonly blurPlaceholder: string;
}

// ============================================================
// Error codes
// ============================================================

/** Machine-readable error codes surfaced across all storage error classes. */
export type StorageErrorCode =
  | 'ENV_MISCONFIGURED'
  | 'OBJECT_NOT_FOUND'
  | 'OBJECT_ALREADY_EXISTS'
  | 'ACCESS_DENIED'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'ABORTED'
  | 'UPLOAD_FAILED'
  | 'MULTIPART_INIT_FAILED'
  | 'MULTIPART_PART_FAILED'
  | 'MULTIPART_COMPLETE_FAILED'
  | 'VALIDATION_FAILED'
  | 'CDN_URL_GENERATION_FAILED'
  | 'UNKNOWN';

// ============================================================
// Error classes
// ============================================================

/**
 * Base class for every error raised by the storage subsystem.
 * Always carries a machine-readable `code` and, where available, the
 * underlying `cause` so upstream logging can distinguish "R2 said no"
 * from "our own validation said no".
 */
export class StorageError extends Error {
  public readonly code: StorageErrorCode;
  public override readonly cause?: unknown;

  constructor(message: string, code: StorageErrorCode = 'UNKNOWN', cause?: unknown) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
    this.cause = cause;
    Object.setPrototypeOf(this, StorageError.prototype);
  }
}

/** Raised for any failure during upload, multipart upload, or presigned URL generation. */
export class UploadError extends StorageError {
  constructor(message: string, code: StorageErrorCode = 'UPLOAD_FAILED', cause?: unknown) {
    super(message, code, cause);
    this.name = 'UploadError';
    Object.setPrototypeOf(this, UploadError.prototype);
  }
}

/**
 * Raised when an image fails one or more validation checks
 * (MIME type, extension, resolution, aspect ratio, size, filename safety).
 */
export class ImageValidationError extends StorageError {
  public readonly issues: readonly ImageValidationIssue[];

  constructor(issues: readonly ImageValidationIssue[], message = 'Image failed validation') {
    super(message, 'VALIDATION_FAILED');
    this.name = 'ImageValidationError';
    this.issues = issues;
    Object.setPrototypeOf(this, ImageValidationError.prototype);
  }
}

/** Raised for CDN URL construction/resolution failures (e.g. missing CDN domain config). */
export class CDNError extends StorageError {
  constructor(message: string, code: StorageErrorCode = 'CDN_URL_GENERATION_FAILED', cause?: unknown) {
    super(message, code, cause);
    this.name = 'CDNError';
    Object.setPrototypeOf(this, CDNError.prototype);
  }
}

/** Type guard narrowing an unknown catch value to `StorageError` (or a subclass). */
export function isStorageError(error: unknown): error is StorageError {
  return error instanceof StorageError;
}
