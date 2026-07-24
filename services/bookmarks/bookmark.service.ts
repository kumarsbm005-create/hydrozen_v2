/**
 * @file services/bookmarks/bookmark.service.ts
 * @description Business-logic layer over `BookmarkRepository`. As noted
 * in that file's header, `BookmarkRepository` only ever returns raw
 * `(user_id, prompt_id)` rows — this service is where those ids get
 * hydrated into full `PromptRow`s via `PromptService`, and where the
 * "save"/"unsave" actions are made idempotent from the caller's point of
 * view (clicking an already-pressed bookmark button should never surface
 * an error to the user).
 */

import type { PromptRow } from "../../types/database.types";
import { BookmarkRepository, type BookmarkListOptions } from "./bookmark.repository";
import { PromptService } from "../prompts/prompts.service";
import { AnalyticsService } from "../analytics/analytics.service";
import { ConflictError } from "../../utils/errors";
import { logger } from "../../utils/logger";

export class BookmarkService {
  constructor(
    private readonly bookmarkRepository: BookmarkRepository,
    private readonly promptService: PromptService,
    private readonly analyticsService: AnalyticsService,
  ) {}

  /**
   * Bookmarks a prompt for a user. Confirms the prompt actually exists
   * first (via `PromptService`, surfacing `NotFoundError` for a bad id)
   * before writing anything. Idempotent: if the pair is already
   * bookmarked, `BookmarkRepository.create()`'s `ConflictError` is
   * swallowed here rather than propagated — from the user's perspective,
   * pressing "save" on an already-saved prompt should just succeed, not
   * error. Also logs a `bookmark` analytics event on a genuinely new save.
   */
  public async addBookmark(userId: string, promptId: string): Promise<void> {
    await this.promptService.getPromptById(promptId);

    try {
      await this.bookmarkRepository.create(userId, promptId);
    } catch (error) {
      if (error instanceof ConflictError) {
        logger.debug("Bookmark already existed — treating as a no-op", { userId, promptId });
        return;
      }
      throw error;
    }

    await this.analyticsService.recordBookmark(promptId, userId);
  }

  /**
   * Removes a bookmark. Already idempotent at the repository level
   * (deleting something absent just succeeds), so this is a thin
   * pass-through.
   */
  public async removeBookmark(userId: string, promptId: string): Promise<void> {
    await this.bookmarkRepository.delete(userId, promptId);
  }

  /**
   * Toggles a user's bookmark on a prompt: removes it if present, adds
   * it if absent. Returns the resulting state (`true` = now bookmarked)
   * so a "save" button component can update its own UI state from a
   * single call instead of a separate `isBookmarked()` round trip.
   */
  public async toggleBookmark(userId: string, promptId: string): Promise<boolean> {
    const currentlyBookmarked = await this.bookmarkRepository.exists(userId, promptId);

    if (currentlyBookmarked) {
      await this.removeBookmark(userId, promptId);
      return false;
    }

    await this.addBookmark(userId, promptId);
    return true;
  }

  /** Returns whether a user has bookmarked a given prompt. */
  public async isBookmarked(userId: string, promptId: string): Promise<boolean> {
    return this.bookmarkRepository.exists(userId, promptId);
  }

  /**
   * Returns a user's bookmarked prompts, newest-saved first, as fully
   * hydrated `PromptRow`s. Prompts that no longer resolve (e.g. hard-deleted
   * since being bookmarked) are silently skipped rather than surfacing an
   * error for the whole list.
   */
  public async getUserBookmarks(
    userId: string,
    options: BookmarkListOptions = {},
  ): Promise<PromptRow[]> {
    const promptIds = await this.bookmarkRepository.getPromptIdsForUser(userId, options);
    if (promptIds.length === 0) return [];

    const resolved = await Promise.all(
      promptIds.map((promptId) =>
        this.promptService.getPromptById(promptId).catch((error: unknown) => {
          logger.debug("BookmarkService: skipping unresolvable bookmarked prompt", {
            promptId,
            reason: error instanceof Error ? error.message : String(error),
          });
          return null;
        }),
      ),
    );

    return resolved.filter((prompt): prompt is PromptRow => prompt !== null);
  }

  /** Returns how many users have bookmarked a given prompt (e.g. for a "X saves" badge). */
  public async getBookmarkCountForPrompt(promptId: string): Promise<number> {
    return this.bookmarkRepository.countForPrompt(promptId);
  }

  /** Returns how many prompts a given user has bookmarked in total. */
  public async getBookmarkCountForUser(userId: string): Promise<number> {
    return this.bookmarkRepository.countForUser(userId);
  }
}
