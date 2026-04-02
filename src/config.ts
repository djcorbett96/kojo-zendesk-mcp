import { ZendeskConfig } from "./types.js";

export const DEFAULT_TICKET_LIMIT = 100;
export const MAX_TICKET_LIMIT = 1000;
export const COMMENTS_CONCURRENCY = 5;
export const MAX_RATE_LIMIT_RETRIES = 3;

// Help Center (Guide) constants
export const DEFAULT_ARTICLES_PER_PAGE = 25;
export const MAX_ARTICLES_PER_PAGE = 100;
export const DEFAULT_ARTICLE_LOCALE = "en-us";
export const DEFAULT_PERMISSION_GROUP_ID = process.env.ZENDESK_DEFAULT_PERMISSION_GROUP_ID
  ? parseInt(process.env.ZENDESK_DEFAULT_PERMISSION_GROUP_ID, 10)
  : undefined;

export function getZendeskConfig(): ZendeskConfig {
  const subdomain = process.env.ZENDESK_SUBDOMAIN;
  const email = process.env.ZENDESK_EMAIL;
  const apiToken = process.env.ZENDESK_API_TOKEN;

  if (!subdomain) {
    throw new Error(
      "ZENDESK_SUBDOMAIN environment variable is required. Set it to your Zendesk subdomain (e.g., 'mycompany' for mycompany.zendesk.com)"
    );
  }
  if (!email) {
    throw new Error(
      "ZENDESK_EMAIL environment variable is required. Set it to the email of a Zendesk user with API access."
    );
  }
  if (!apiToken) {
    throw new Error(
      "ZENDESK_API_TOKEN environment variable is required. Generate one in Zendesk Admin > Channels > API."
    );
  }

  const baseUrl = `https://${subdomain}.zendesk.com/api/v2`;
  const authHeader =
    "Basic " + Buffer.from(`${email}/token:${apiToken}`).toString("base64");

  return { subdomain, email, apiToken, baseUrl, authHeader };
}
