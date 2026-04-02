import { MAX_RATE_LIMIT_RETRIES, COMMENTS_CONCURRENCY, DEFAULT_PERMISSION_GROUP_ID } from "../config.js";
import {
  ZendeskConfig,
  ZendeskTicket,
  ZendeskComment,
  ZendeskArticle,
  ZendeskSection,
  ZendeskSearchResponse,
  ZendeskCommentsResponse,
  ZendeskArticlesResponse,
  ZendeskArticleResponse,
  ZendeskArticleSearchResponse,
  ZendeskSectionsResponse,
} from "../types.js";

export class ZendeskApiClient {
  private config: ZendeskConfig;

  constructor(config: ZendeskConfig) {
    this.config = config;
  }

  /**
   * Search tickets using the Zendesk Search API.
   * Builds a query like: type:ticket created>=2026-03-01 created<=2026-03-30 status:open
   */
  async searchTickets(params: {
    startDate?: string;
    endDate?: string;
    statuses?: string[];
    limit: number;
  }): Promise<ZendeskTicket[]> {
    const queryParts = ["type:ticket"];

    if (params.startDate) {
      queryParts.push(`created>=${params.startDate}`);
    }
    if (params.endDate) {
      queryParts.push(`created<=${params.endDate}`);
    }
    if (params.statuses && params.statuses.length > 0) {
      // Multiple status clauses are OR'd by Zendesk
      for (const status of params.statuses) {
        queryParts.push(`status:${status}`);
      }
    }

    const query = queryParts.join(" ");
    const tickets: ZendeskTicket[] = [];
    let url: string | null =
      `${this.config.baseUrl}/search.json?query=${encodeURIComponent(query)}&sort_by=created_at&sort_order=asc&per_page=100`;

    while (url && tickets.length < params.limit) {
      const response = await this.fetchWithRateLimit(url);
      const data: ZendeskSearchResponse = await response.json();

      for (const ticket of data.results) {
        if (tickets.length >= params.limit) break;
        tickets.push(ticket);
      }

      url = data.next_page;
    }

    return tickets;
  }

  /**
   * Fetch all comments for a single ticket.
   */
  async getTicketComments(ticketId: number): Promise<ZendeskComment[]> {
    const comments: ZendeskComment[] = [];
    let url: string | null =
      `${this.config.baseUrl}/tickets/${ticketId}/comments.json`;

    while (url) {
      const response = await this.fetchWithRateLimit(url);

      if (response.status === 404) {
        return [];
      }

      const data: ZendeskCommentsResponse = await response.json();
      comments.push(...data.comments);
      url = data.next_page;
    }

    return comments;
  }

  /**
   * Fetch comments for multiple tickets with controlled concurrency.
   * Returns results in the same order as input tickets.
   * Calls onProgress after each batch completes.
   */
  async getCommentsForTickets(
    tickets: ZendeskTicket[],
    onProgress?: (completed: number, total: number) => void
  ): Promise<ZendeskComment[][]> {
    const results: ZendeskComment[][] = new Array(tickets.length);
    let completed = 0;

    for (let i = 0; i < tickets.length; i += COMMENTS_CONCURRENCY) {
      const batch = tickets.slice(i, i + COMMENTS_CONCURRENCY);
      const batchResults = await Promise.all(
        batch.map((ticket) => this.getTicketComments(ticket.id))
      );

      for (let j = 0; j < batchResults.length; j++) {
        results[i + j] = batchResults[j];
      }

      completed += batch.length;
      onProgress?.(completed, tickets.length);
    }

    return results;
  }

  /**
   * Fetch with automatic rate limit handling (429 + Retry-After).
   */
  // --- Help Center (Guide) methods ---

  /**
   * Full-text search across Help Center articles.
   */
  async searchArticles(params: {
    query: string;
    label_names?: string;
    locale?: string;
    per_page?: number;
  }): Promise<ZendeskArticle[]> {
    const searchParams = new URLSearchParams({ query: params.query });
    if (params.label_names) searchParams.set("label_names", params.label_names);
    if (params.locale) searchParams.set("locale", params.locale);
    searchParams.set("per_page", String(params.per_page || 25));

    const url = `${this.config.baseUrl}/help_center/articles/search.json?${searchParams}`;
    const response = await this.fetchWithRateLimit(url);
    const data: ZendeskArticleSearchResponse = await response.json();
    return data.results;
  }

  /**
   * List articles, optionally filtered by section.
   */
  async listArticles(params: {
    section_id?: number;
    label_names?: string;
    sort_by?: string;
    sort_order?: string;
    per_page?: number;
    locale?: string;
  }): Promise<ZendeskArticle[]> {
    const searchParams = new URLSearchParams();
    if (params.label_names) searchParams.set("label_names", params.label_names);
    if (params.sort_by) searchParams.set("sort_by", params.sort_by);
    if (params.sort_order) searchParams.set("sort_order", params.sort_order);
    if (params.locale) searchParams.set("locale", params.locale);
    searchParams.set("per_page", String(params.per_page || 25));

    const basePath = params.section_id
      ? `help_center/sections/${params.section_id}/articles.json`
      : "help_center/articles.json";

    const url = `${this.config.baseUrl}/${basePath}?${searchParams}`;
    const response = await this.fetchWithRateLimit(url);
    const data: ZendeskArticlesResponse = await response.json();
    return data.articles;
  }

  /**
   * Get a single article by ID.
   */
  async getArticle(articleId: number): Promise<ZendeskArticle | null> {
    const url = `${this.config.baseUrl}/help_center/articles/${articleId}.json`;
    const response = await this.fetchWithRateLimit(url);
    if (response.status === 404) return null;
    const data: ZendeskArticleResponse = await response.json();
    return data.article;
  }

  /**
   * List all Help Center sections (auto-paginates).
   */
  async listSections(): Promise<ZendeskSection[]> {
    const sections: ZendeskSection[] = [];
    let url: string | null = `${this.config.baseUrl}/help_center/sections.json?per_page=100`;

    while (url) {
      const response = await this.fetchWithRateLimit(url);
      const data: ZendeskSectionsResponse = await response.json();
      sections.push(...data.sections);
      url = data.next_page;
    }

    return sections;
  }

  /**
   * Create a new article in a section.
   */
  async createArticle(
    sectionId: number,
    articleData: {
      title: string;
      body: string;
      locale?: string;
      draft?: boolean;
      permission_group_id?: number;
      user_segment_id?: number;
      label_names?: string[];
    },
    notifySubscribers: boolean = false
  ): Promise<ZendeskArticle> {
    const url = `${this.config.baseUrl}/help_center/sections/${sectionId}/articles.json?notify_subscribers=${notifySubscribers}`;
    // Remove undefined values so they don't overwrite defaults
    const cleanedData = Object.fromEntries(
      Object.entries(articleData).filter(([, v]) => v !== undefined)
    );
    const baseArticle: Record<string, unknown> = {
      locale: "en-us",
      user_segment_id: null,
      ...cleanedData,
    };
    if (DEFAULT_PERMISSION_GROUP_ID) {
      baseArticle.permission_group_id = DEFAULT_PERMISSION_GROUP_ID;
    }
    const payload = { article: baseArticle };
    const response = await this.fetchWithRateLimit(url, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const data: ZendeskArticleResponse = await response.json();
    return data.article;
  }

  /**
   * Update article content via the Translations API.
   * The standard PUT /articles/{id} only updates metadata (promoted, position).
   * Title, body, and draft status live on translations.
   */
  async updateArticleTranslation(
    articleId: number,
    locale: string,
    translationData: { title?: string; body?: string; draft?: boolean }
  ): Promise<ZendeskArticle> {
    const url = `${this.config.baseUrl}/help_center/articles/${articleId}/translations/${locale}.json`;
    const response = await this.fetchWithRateLimit(url, {
      method: "PUT",
      body: JSON.stringify({ translation: translationData }),
    });
    const data = await response.json();
    // The translations endpoint returns the full article in the response
    return data.translation ?? data.article;
  }

  private async fetchWithRateLimit(
    url: string,
    options?: { method?: string; body?: string },
    retries: number = MAX_RATE_LIMIT_RETRIES
  ): Promise<Response> {
    const response = await fetch(url, {
      method: options?.method || "GET",
      headers: {
        Authorization: this.config.authHeader,
        "Content-Type": "application/json",
      },
      ...(options?.body ? { body: options.body } : {}),
    });

    if (response.status === 429 && retries > 0) {
      const retryAfter = parseInt(
        response.headers.get("Retry-After") || "60",
        10
      );
      await new Promise((resolve) =>
        setTimeout(resolve, retryAfter * 1000)
      );
      return this.fetchWithRateLimit(url, options, retries - 1);
    }

    if (!response.ok && response.status !== 404) {
      const body = await response.text();
      throw new Error(
        `Zendesk API error ${response.status}: ${body}`
      );
    }

    return response;
  }
}
