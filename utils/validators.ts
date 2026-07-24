/**
 * @file utils/validators.ts
 * @description Central input validation and sanitization layer. Every
 * repository/service that accepts user input (prompt titles, slugs, tags,
 * markdown content, URLs, image metadata, model/category references)
 * validates through the functions here rather than inlining regex checks
 * — this keeps the validation rules auditable in one place and guarantees
 * repositories never write unvalidated data to Supabase.
 *
 * SECURITY NOTE ON MARKDOWN/HTML: `sanitizeUserContent()` below is a
 * defense-in-depth pre-write filter that strips the most dangerous
 * constructs (script tags, event handler attributes, javascript: URIs)
 * before content ever reaches the database. It is NOT a substitute for
 * sanitizing again at render time — the markdown renderer (e.g.
 * react-markdown + rehype-sanitize) MUST also sanitize on output, since
 * this is the layer that has full knowledge of the final DOM context.
 */

import { ValidationError } from "./errors";
import { isValidModelId } from "../config/models";

// ============================================================
// LENGTH / FORMAT CONSTANTS
// ============================================================
// These are validation-specific limits. `constants.ts` (built later in
// the utils layer) re-exports the subset of these that the UI needs for
// things like character counters, rather than duplicating the numbers.

export const TITLE_MIN_LENGTH = 3;
export const TITLE_MAX_LENGTH = 120;

export const DESCRIPTION_MAX_LENGTH = 500;

export const SLUG_MIN_LENGTH = 3;
export const SLUG_MAX_LENGTH = 120;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const TAG_MIN_LENGTH = 2;
export const TAG_MAX_LENGTH = 30;
export const MAX_TAGS_PER_PROMPT = 10;
export const TAG_PATTERN = /^[a-z0-9]+(?:[-\s][a-z0-9]+)*$/;

export const PROMPT_CONTENT_MIN_LENGTH = 10;
export const PROMPT_CONTENT_MAX_LENGTH = 20_000;

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const ALLOWED_IMAGE_MIME_TYPES: readonly string[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

// ============================================================
// STRING / TITLE / DESCRIPTION
// ============================================================

/**
 * Validates and normalizes a prompt (or collection) title. Trims
 * whitespace, collapses internal whitespace runs, and enforces length
 * bounds. Throws `ValidationError` on failure.
 */
export function validateTitle(value: unknown): string {
  if (typeof value !== "string") {
    throw new ValidationError("Title must be a string.", { field: "title" });
  }
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (trimmed.length < TITLE_MIN_LENGTH) {
    throw new ValidationError(
      `Title must be at least ${TITLE_MIN_LENGTH} characters.`,
      { field: "title" },
    );
  }
  if (trimmed.length > TITLE_MAX_LENGTH) {
    throw new ValidationError(
      `Title must be no more than ${TITLE_MAX_LENGTH} characters.`,
      { field: "title" },
    );
  }
  if (containsControlCharacters(trimmed)) {
    throw new ValidationError("Title contains invalid characters.", {
      field: "title",
    });
  }
  return trimmed;
}

/**
 * Validates and normalizes an optional description. Returns `null` for
 * empty/undefined input rather than throwing, since descriptions are
 * optional across prompts and collections.
 */
export function validateDescription(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") {
    throw new ValidationError("Description must be a string.", {
      field: "description",
    });
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > DESCRIPTION_MAX_LENGTH) {
    throw new ValidationError(
      `Description must be no more than ${DESCRIPTION_MAX_LENGTH} characters.`,
      { field: "description" },
    );
  }
  return sanitizeUserContent(trimmed);
}

// ============================================================
// SLUG
// ============================================================

/**
 * Validates a slug against the canonical pattern (lowercase alphanumeric
 * segments joined by single hyphens, no leading/trailing hyphen).
 */
export function validateSlug(value: unknown): string {
  if (typeof value !== "string") {
    throw new ValidationError("Slug must be a string.", { field: "slug" });
  }
  const trimmed = value.trim().toLowerCase();
  if (trimmed.length < SLUG_MIN_LENGTH || trimmed.length > SLUG_MAX_LENGTH) {
    throw new ValidationError(
      `Slug must be between ${SLUG_MIN_LENGTH} and ${SLUG_MAX_LENGTH} characters.`,
      { field: "slug" },
    );
  }
  if (!SLUG_PATTERN.test(trimmed)) {
    throw new ValidationError(
      "Slug may only contain lowercase letters, numbers, and single hyphens.",
      { field: "slug" },
    );
  }
  return trimmed;
}

/**
 * Derives a URL-safe slug candidate from an arbitrary title. This is a
 * best-effort generator for the create-prompt flow — the caller is still
 * responsible for running the result through `validateSlug()` and
 * resolving collisions (e.g. appending `-2`) via the repository layer.
 */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip diacritics
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, "");
}

// ============================================================
// TAGS
// ============================================================

/**
 * Validates and normalizes a prompt's tag list: trims, lowercases,
 * de-duplicates, enforces per-tag length/pattern rules, and caps the
 * total count. Throws `ValidationError` if any tag is malformed or the
 * list exceeds `MAX_TAGS_PER_PROMPT`.
 */
export function validateTags(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new ValidationError("Tags must be an array of strings.", {
      field: "tags",
    });
  }

  const normalized = new Set<string>();
  for (const rawTag of value) {
    if (typeof rawTag !== "string") {
      throw new ValidationError("Each tag must be a string.", {
        field: "tags",
      });
    }
    const tag = rawTag.trim().toLowerCase().replace(/\s+/g, " ");
    if (tag.length === 0) continue;
    if (tag.length < TAG_MIN_LENGTH || tag.length > TAG_MAX_LENGTH) {
      throw new ValidationError(
        `Each tag must be between ${TAG_MIN_LENGTH} and ${TAG_MAX_LENGTH} characters.`,
        { field: "tags", tag },
      );
    }
    if (!TAG_PATTERN.test(tag)) {
      throw new ValidationError(
        "Tags may only contain lowercase letters, numbers, spaces, and hyphens.",
        { field: "tags", tag },
      );
    }
    normalized.add(tag);
  }

  const result = Array.from(normalized);
  if (result.length > MAX_TAGS_PER_PROMPT) {
    throw new ValidationError(
      `A prompt may have at most ${MAX_TAGS_PER_PROMPT} tags.`,
      { field: "tags", count: result.length },
    );
  }
  return result;
}

// ============================================================
// PROMPT CONTENT / MARKDOWN
// ============================================================

/**
 * Validates prompt body content (the actual prompt text/markdown),
 * enforcing length bounds and running it through `sanitizeUserContent()`.
 */
export function validatePromptContent(value: unknown): string {
  if (typeof value !== "string") {
    throw new ValidationError("Prompt content must be a string.", {
      field: "content",
    });
  }
  const trimmed = value.trim();
  if (trimmed.length < PROMPT_CONTENT_MIN_LENGTH) {
    throw new ValidationError(
      `Prompt content must be at least ${PROMPT_CONTENT_MIN_LENGTH} characters.`,
      { field: "content" },
    );
  }
  if (trimmed.length > PROMPT_CONTENT_MAX_LENGTH) {
    throw new ValidationError(
      `Prompt content must be no more than ${PROMPT_CONTENT_MAX_LENGTH} characters.`,
      { field: "content" },
    );
  }
  return sanitizeUserContent(trimmed);
}

/**
 * Returns true if the given string contains constructs that should never
 * be persisted verbatim: script/style/iframe/object/embed/base tags,
 * inline event handler attributes, or javascript:/data:text/html URIs.
 */
export function containsDangerousMarkup(value: string): boolean {
  const DANGEROUS_PATTERNS: readonly RegExp[] = [
    /<\s*script[\s>/]/i,
    /<\s*iframe[\s>/]/i,
    /<\s*object[\s>/]/i,
    /<\s*embed[\s>/]/i,
    /<\s*base[\s>/]/i,
    /<\s*style[\s>/]/i,
    /\son[a-z]+\s*=/i, // onclick=, onerror=, onload=, ...
    /javascript\s*:/i,
    /data\s*:\s*text\/html/i,
    /vbscript\s*:/i,
  ];
  return DANGEROUS_PATTERNS.some((pattern) => pattern.test(value));
}

/**
 * Strips the dangerous constructs identified by `containsDangerousMarkup`
 * from a string, in place of rejecting it outright — user-authored prompt
 * markdown legitimately contains lots of benign HTML-like text (e.g.
 * "<style>" as a literal example in a prompt about CSS), so we sanitize
 * rather than reject wholesale. This is the pre-write pass; the renderer
 * must still sanitize at render time (see file header note).
 */
export function sanitizeUserContent(value: string): string {
  return value
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, "")
    .replace(/<\s*style[^>]*>[\s\S]*?<\s*\/\s*style\s*>/gi, "")
    .replace(/<\s*(iframe|object|embed|base)\b[^>]*>/gi, "")
    .replace(/<\s*\/\s*(iframe|object|embed|base)\s*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, "")
    .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/vbscript\s*:/gi, "")
    .replace(/data\s*:\s*text\/html/gi, "");
}

/**
 * Removes control characters (except newline/tab) that shouldn't appear
 * in single-line text fields like titles.
 */
function containsControlCharacters(value: string): boolean {
  // eslint-disable-next-line no-control-regex
  return /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value);
}

// ============================================================
// URLS
// ============================================================

/**
 * Validates that a value is a well-formed, safe URL: must parse via the
 * URL constructor, must use http/https, and must not contain a
 * javascript:/data: scheme (defense-in-depth beyond the protocol check,
 * since some browsers historically tolerated whitespace-obfuscated
 * schemes).
 */
export function validateUrl(
  value: unknown,
  options: { fieldName?: string; requireHttps?: boolean } = {},
): string {
  const fieldName = options.fieldName ?? "url";
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ValidationError(`${fieldName} must be a non-empty string.`, {
      field: fieldName,
    });
  }

  const trimmed = value.trim();
  if (/javascript\s*:/i.test(trimmed) || /^data\s*:/i.test(trimmed)) {
    throw new ValidationError(`${fieldName} contains a disallowed scheme.`, {
      field: fieldName,
    });
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ValidationError(`${fieldName} is not a valid URL.`, {
      field: fieldName,
    });
  }

  const allowedProtocols = options.requireHttps ? ["https:"] : ["https:", "http:"];
  if (!allowedProtocols.includes(parsed.protocol)) {
    throw new ValidationError(
      `${fieldName} must use ${allowedProtocols.join(" or ")}.`,
      { field: fieldName },
    );
  }

  return parsed.toString();
}

/**
 * Validates a URL that is specifically expected to point at an image
 * (cover images, avatars). Enforces HTTPS in addition to the base URL
 * checks — HYDROZEN never serves user-facing images over plain HTTP.
 */
export function validateImageUrl(value: unknown, fieldName = "imageUrl"): string {
  return validateUrl(value, { fieldName, requireHttps: true });
}

// ============================================================
// IDENTIFIERS (UUID, model id, category id)
// ============================================================

/** Returns true if the given value is a syntactically valid UUID (v1-v5). */
export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

/**
 * Validates that a value is a well-formed UUID, for use validating
 * foreign-key references (categoryId, modelId, promptId, etc.) before
 * they're passed to a repository. Existence of the referenced row is
 * still the repository/DB's responsibility (FK constraint or explicit
 * lookup) — this only guarantees the shape is safe to query with.
 */
export function validateUuid(value: unknown, fieldName: string): string {
  if (!isValidUuid(value)) {
    throw new ValidationError(`${fieldName} must be a valid identifier.`, {
      field: fieldName,
    });
  }
  return value;
}

/**
 * Validates a model identifier against the static catalog in
 * `config/models.ts`. Throws if the id is not one of the known models.
 */
export function validateModelId(value: unknown): string {
  if (typeof value !== "string" || !isValidModelId(value)) {
    throw new ValidationError("Unrecognized model.", { field: "modelId" });
  }
  return value;
}

// ============================================================
// IMAGES
// ============================================================

/** Metadata describing an uploaded file, prior to it being sent to R2. */
export interface ImageFileMeta {
  readonly mimeType: string;
  readonly sizeBytes: number;
}

/**
 * Validates an image file's declared MIME type and size against
 * HYDROZEN's upload limits. Does not (and cannot, at this layer) inspect
 * actual file bytes for magic-number spoofing — `UploadService` is
 * responsible for that deeper check before writing to R2.
 */
export function validateImageMeta(meta: ImageFileMeta): ImageFileMeta {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(meta.mimeType)) {
    throw new ValidationError(
      `Unsupported image type "${meta.mimeType}". Allowed types: ${ALLOWED_IMAGE_MIME_TYPES.join(", ")}.`,
      { field: "mimeType" },
    );
  }
  if (meta.sizeBytes <= 0) {
    throw new ValidationError("Image file appears to be empty.", {
      field: "sizeBytes",
    });
  }
  if (meta.sizeBytes > MAX_IMAGE_SIZE_BYTES) {
    throw new ValidationError(
      `Image must be smaller than ${Math.floor(MAX_IMAGE_SIZE_BYTES / (1024 * 1024))}MB.`,
      { field: "sizeBytes", maxBytes: MAX_IMAGE_SIZE_BYTES },
    );
  }
  return meta;
}
