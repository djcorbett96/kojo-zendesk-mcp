import { z } from "zod";
import {
  DEFAULT_ARTICLES_PER_PAGE,
  MAX_ARTICLES_PER_PAGE,
} from "../config.js";
import { ZendeskApiClient } from "../api/client.js";
import {
  formatArticleForLLM,
  formatArticlesListForLLM,
  formatSectionsForLLM,
} from "../utils/formatter.js";

export const readArticlesInputSchema = {
  mode: z
    .enum(["search", "list", "get", "sections"])
    .describe(
      'Operation mode. "search": full-text search across articles. ' +
        '"list": browse articles, optionally filtered by section or labels. ' +
        '"get": retrieve a single article by ID with full content. ' +
        '"sections": list all Help Center sections (lightweight, no articles fetched).'
    ),
  query: z
    .string()
    .optional()
    .describe('Search query string. Required when mode is "search".'),
  article_id: z
    .number()
    .int()
    .optional()
    .describe('Article ID. Required when mode is "get".'),
  section_id: z
    .number()
    .int()
    .optional()
    .describe('Filter articles by section ID. Used with mode "list".'),
  label_names: z
    .string()
    .optional()
    .describe(
      'Comma-separated label names to filter by. Used with "search" and "list" modes.'
    ),
  locale: z
    .string()
    .optional()
    .describe(
      'Locale code (e.g., "en-us"). Defaults to the Help Center default locale.'
    ),
  sort_by: z
    .enum(["created_at", "updated_at", "position", "title"])
    .optional()
    .describe('Sort field. Used with mode "list". Default: position.'),
  sort_order: z
    .enum(["asc", "desc"])
    .optional()
    .describe("Sort order. Default: asc."),
  per_page: z
    .number()
    .int()
    .min(1)
    .max(MAX_ARTICLES_PER_PAGE)
    .default(DEFAULT_ARTICLES_PER_PAGE)
    .describe(
      `Number of articles to return (max ${MAX_ARTICLES_PER_PAGE}, default ${DEFAULT_ARTICLES_PER_PAGE}).`
    ),
  include_sections: z
    .boolean()
    .default(false)
    .describe(
      "When true, also returns a list of all Help Center sections. " +
        "Useful for discovering section IDs before creating articles."
    ),
};

export const readArticlesDescription =
  "Read articles from the Zendesk Help Center (Guide). Supports four modes: " +
  '"search" for full-text search, "list" to browse articles by section or labels, ' +
  '"get" to retrieve a single article by ID with full content, and ' +
  '"sections" to list all Help Center sections (lightweight — use this to discover section IDs before creating articles).';

export async function executeReadArticles(
  client: ZendeskApiClient,
  params: {
    mode: "search" | "list" | "get" | "sections";
    query?: string;
    article_id?: number;
    section_id?: number;
    label_names?: string;
    locale?: string;
    sort_by?: string;
    sort_order?: string;
    per_page: number;
    include_sections: boolean;
  }
): Promise<string> {
  const parts: string[] = [];

  switch (params.mode) {
    case "sections": {
      const sections = await client.listSections();
      parts.push(formatSectionsForLLM(sections));
      break;
    }
    case "search": {
      if (!params.query) {
        throw new Error('The "query" parameter is required when mode is "search".');
      }
      const articles = await client.searchArticles({
        query: params.query,
        label_names: params.label_names,
        locale: params.locale,
        per_page: params.per_page,
      });
      if (articles.length === 0) {
        parts.push(`No articles found matching query: "${params.query}"`);
      } else {
        parts.push(
          formatArticlesListForLLM(articles, `Search: "${params.query}"`)
        );
      }
      break;
    }
    case "list": {
      const articles = await client.listArticles({
        section_id: params.section_id,
        label_names: params.label_names,
        sort_by: params.sort_by,
        sort_order: params.sort_order,
        per_page: params.per_page,
        locale: params.locale,
      });
      if (articles.length === 0) {
        parts.push("No articles found matching the specified filters.");
      } else {
        const context = params.section_id
          ? `Section: ${params.section_id}`
          : "All sections";
        parts.push(formatArticlesListForLLM(articles, context));
      }
      break;
    }
    case "get": {
      if (!params.article_id) {
        throw new Error(
          'The "article_id" parameter is required when mode is "get".'
        );
      }
      const article = await client.getArticle(params.article_id);
      if (!article) {
        parts.push(`Article #${params.article_id} not found.`);
      } else {
        parts.push(formatArticleForLLM(article));
      }
      break;
    }
  }

  if (params.include_sections) {
    const sections = await client.listSections();
    parts.push("");
    parts.push(formatSectionsForLLM(sections));
  }

  return parts.join("\n\n");
}
