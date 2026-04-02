import { z } from "zod";
import { DEFAULT_ARTICLE_LOCALE } from "../config.js";
import { ZendeskApiClient } from "../api/client.js";

export const updateArticleInputSchema = {
  article_id: z.number().int().describe("ID of the article to update."),
  locale: z
    .string()
    .default(DEFAULT_ARTICLE_LOCALE)
    .describe(
      `Locale of the translation to update (default: "${DEFAULT_ARTICLE_LOCALE}").`
    ),
  title: z
    .string()
    .optional()
    .describe("New article title. Omit to keep current title."),
  body: z
    .string()
    .optional()
    .describe("New article body content (HTML). Omit to keep current body."),
  draft: z
    .boolean()
    .optional()
    .describe(
      "Set to true to make article a draft, false to publish. Omit to keep current status."
    ),
};

export const updateArticleDescription =
  "Update an existing Zendesk Help Center article's content (title, body, draft status). " +
  "Uses the Zendesk Translations API to modify content for the specified locale. " +
  "At least one of title, body, or draft must be provided.";

export async function executeUpdateArticle(
  client: ZendeskApiClient,
  params: {
    article_id: number;
    locale: string;
    title?: string;
    body?: string;
    draft?: boolean;
  }
): Promise<string> {
  const updates: { title?: string; body?: string; draft?: boolean } = {};
  if (params.title !== undefined) updates.title = params.title;
  if (params.body !== undefined) updates.body = params.body;
  if (params.draft !== undefined) updates.draft = params.draft;

  if (Object.keys(updates).length === 0) {
    throw new Error(
      "At least one of title, body, or draft must be provided."
    );
  }

  await client.updateArticleTranslation(
    params.article_id,
    params.locale,
    updates
  );

  // Fetch the updated article to confirm changes
  const article = await client.getArticle(params.article_id);

  const lines = ["Article updated successfully.", ""];
  if (article) {
    lines.push(`ID: ${article.id}`);
    lines.push(`Title: ${article.title}`);
    lines.push(`URL: ${article.html_url}`);
    lines.push(`Draft: ${article.draft}`);
    lines.push(`Locale: ${article.locale}`);
    lines.push(`Updated: ${article.updated_at}`);
  } else {
    lines.push(`Article #${params.article_id} updated but could not be re-fetched.`);
  }

  return lines.join("\n");
}
