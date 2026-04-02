import {
  ZendeskComment,
  TicketWithTranscript,
  ZendeskArticle,
  ZendeskSection,
} from "../types.js";

/**
 * Format a collection of tickets with transcripts into LLM-optimized text.
 */
export function formatTicketsForLLM(
  ticketsWithTranscripts: TicketWithTranscript[],
  filters: { startDate?: string; endDate?: string; statuses?: string[] }
): string {
  const header = buildHeader(ticketsWithTranscripts.length, filters);
  const ticketBlocks = ticketsWithTranscripts.map(formatSingleTicket);
  return [header, ...ticketBlocks].join("\n\n---\n\n");
}

function buildHeader(
  count: number,
  filters: { startDate?: string; endDate?: string; statuses?: string[] }
): string {
  const parts = ["ZENDESK TICKETS REPORT", "======================"];

  const filterParts: string[] = [];
  if (filters.startDate || filters.endDate) {
    filterParts.push(
      `Date range: ${filters.startDate || "any"} to ${filters.endDate || "today"}`
    );
  }
  if (filters.statuses && filters.statuses.length > 0) {
    filterParts.push(`Status: ${filters.statuses.join(", ")}`);
  }
  if (filterParts.length > 0) {
    parts.push(filterParts.join(" | "));
  }

  parts.push(`Total tickets: ${count}`);
  return parts.join("\n");
}

function formatSingleTicket({ ticket, comments }: TicketWithTranscript): string {
  const lines: string[] = [];

  // Header line
  const headerParts = [`TICKET ${ticket.id}`];
  headerParts.push(`Status: ${ticket.status}`);
  if (ticket.priority) headerParts.push(`Priority: ${ticket.priority}`);
  lines.push(headerParts.join(" | "));

  // Subject
  if (ticket.subject) {
    lines.push(`Subject: ${ticket.subject}`);
  }

  // Tags
  if (ticket.tags && ticket.tags.length > 0) {
    lines.push(`Tags: ${ticket.tags.join(", ")}`);
  }

  // People
  const peopleParts: string[] = [];
  peopleParts.push(`Requester: ${ticket.requester_id}`);
  if (ticket.assignee_id) peopleParts.push(`Assignee: ${ticket.assignee_id}`);
  if (ticket.organization_id) peopleParts.push(`Org: ${ticket.organization_id}`);
  lines.push(peopleParts.join(" | "));

  // Dates
  const dateParts: string[] = [];
  dateParts.push(`Created: ${ticket.created_at.slice(0, 10)}`);
  dateParts.push(`Updated: ${ticket.updated_at.slice(0, 10)}`);
  if (ticket.solved_at) dateParts.push(`Solved: ${ticket.solved_at.slice(0, 10)}`);
  lines.push(dateParts.join(" | "));

  // Transcript
  if (comments.length > 0) {
    lines.push("");
    lines.push("TRANSCRIPT:");
    for (const comment of comments) {
      lines.push(formatComment(comment));
    }
  } else {
    lines.push("");
    lines.push("TRANSCRIPT: (no comments)");
  }

  return lines.join("\n");
}

function formatComment(comment: ZendeskComment): string {
  const date = comment.created_at.slice(0, 10);
  const visibility = comment.public ? "Public" : "Internal";
  // Prefer plain_body (no HTML), fall back to body with tags stripped
  const body = (comment.plain_body || stripHtml(comment.body)).replace(
    /\n/g,
    " "
  ).trim();
  return `[${date}] (${visibility}) Author ${comment.author_id}: ${body}`;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").trim();
}

// --- Help Center (Guide) formatters ---

/**
 * Convert HTML article body to clean text for LLM consumption.
 * Preserves paragraph structure and converts links to "text (url)" format.
 */
export function stripHtmlForLLM(html: string): string {
  let text = html;
  // Convert block elements to newlines
  text = text.replace(/<br\s*\/?>/gi, "\n");
  text = text.replace(/<\/?(p|div|h[1-6]|li|tr|blockquote)[^>]*>/gi, "\n");
  text = text.replace(/<\/?[uo]l[^>]*>/gi, "\n");
  // Preserve link text with URL
  text = text.replace(/<a[^>]+href="([^"]*)"[^>]*>(.*?)<\/a>/gi, "$2 ($1)");
  // Remove remaining tags
  text = text.replace(/<[^>]*>/g, "");
  // Decode common HTML entities
  text = text.replace(/&amp;/g, "&");
  text = text.replace(/&lt;/g, "<");
  text = text.replace(/&gt;/g, ">");
  text = text.replace(/&quot;/g, '"');
  text = text.replace(/&#39;/g, "'");
  text = text.replace(/&nbsp;/g, " ");
  // Collapse excessive whitespace
  text = text.replace(/\n{3,}/g, "\n\n");
  return text.trim();
}

export function formatArticleForLLM(article: ZendeskArticle): string {
  const lines: string[] = [];

  lines.push(`ARTICLE ${article.id}`);
  lines.push(`Title: ${article.title}`);
  lines.push(`URL: ${article.html_url}`);
  lines.push(`Section ID: ${article.section_id} | Locale: ${article.locale}`);
  lines.push(`Draft: ${article.draft} | Promoted: ${article.promoted}`);
  if (article.label_names && article.label_names.length > 0) {
    lines.push(`Labels: ${article.label_names.join(", ")}`);
  }
  lines.push(
    `Created: ${article.created_at.slice(0, 10)} | Updated: ${article.updated_at.slice(0, 10)}`
  );
  lines.push("");
  lines.push("CONTENT:");
  lines.push(article.body ? stripHtmlForLLM(article.body) : "(empty)");

  return lines.join("\n");
}

export function formatArticlesListForLLM(
  articles: ZendeskArticle[],
  context: string
): string {
  const header = [
    "ZENDESK HELP CENTER ARTICLES",
    "============================",
    context,
    `Total articles: ${articles.length}`,
  ].join("\n");

  const articleBlocks = articles.map(formatArticleForLLM);
  return [header, ...articleBlocks].join("\n\n---\n\n");
}

export function formatSectionsForLLM(sections: ZendeskSection[]): string {
  const header = [
    "ZENDESK HELP CENTER SECTIONS",
    "============================",
    `Total sections: ${sections.length}`,
    "",
  ].join("\n");

  const lines = sections.map(
    (s) =>
      `Section ${s.id}: ${s.name} (category: ${s.category_id}, locale: ${s.locale})`
  );
  return header + lines.join("\n");
}
