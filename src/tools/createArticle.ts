import { z } from "zod";
import { DEFAULT_ARTICLE_LOCALE } from "../config.js";
import { ZendeskApiClient } from "../api/client.js";

export const createArticleInputSchema = {
  section_id: z
    .number()
    .int()
    .describe(
      "ID of the section to create the article in. Use read_articles with include_sections=true to discover section IDs."
    ),
  title: z.string().min(1).describe("Article title."),
  body: z.string().min(1).describe("Article body content. Supports HTML formatting."),
  locale: z
    .string()
    .default(DEFAULT_ARTICLE_LOCALE)
    .describe(`Article locale (default: "${DEFAULT_ARTICLE_LOCALE}").`),
  draft: z
    .boolean()
    .default(true)
    .describe(
      "Whether the article should be created as a draft (default: true for safety)."
    ),
  label_names: z
    .array(z.string())
    .optional()
    .describe("Labels to apply to the article."),
  permission_group_id: z
    .number()
    .int()
    .optional()
    .describe("Permission group ID. If omitted, uses the default."),
  notify_subscribers: z
    .boolean()
    .default(false)
    .describe("Whether to notify section subscribers (default: false)."),
};

export const createArticleDescription =
  "Create a new article in the Zendesk Help Center. The article is created as a draft by default " +
  "to allow review before publishing. Requires a section_id — use read_articles with " +
  "include_sections=true to discover available sections.";

export async function executeCreateArticle(
  client: ZendeskApiClient,
  params: {
    section_id: number;
    title: string;
    body: string;
    locale: string;
    draft: boolean;
    label_names?: string[];
    permission_group_id?: number;
    notify_subscribers: boolean;
  }
): Promise<string> {
  const article = await client.createArticle(
    params.section_id,
    {
      title: params.title,
      body: params.body,
      locale: params.locale,
      draft: params.draft,
      label_names: params.label_names,
      permission_group_id: params.permission_group_id,
    },
    params.notify_subscribers
  );

  const lines = [
    "Article created successfully.",
    "",
    `ID: ${article.id}`,
    `Title: ${article.title}`,
    `URL: ${article.html_url}`,
    `Section ID: ${article.section_id}`,
    `Draft: ${article.draft}`,
    `Locale: ${article.locale}`,
  ];

  return lines.join("\n");
}
