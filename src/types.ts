export interface ZendeskConfig {
  subdomain: string;
  email: string;
  apiToken: string;
  baseUrl: string;
  authHeader: string;
}

export interface ZendeskTicket {
  id: number;
  subject: string | null;
  description: string | null;
  status: string;
  priority: string | null;
  type: string | null;
  tags: string[];
  requester_id: number;
  assignee_id: number | null;
  organization_id: number | null;
  created_at: string;
  updated_at: string;
  solved_at?: string | null;
}

export interface ZendeskComment {
  id: number;
  author_id: number;
  body: string;
  plain_body: string;
  public: boolean;
  created_at: string;
}

export interface ZendeskSearchResponse {
  results: ZendeskTicket[];
  next_page: string | null;
  count: number;
}

export interface ZendeskCommentsResponse {
  comments: ZendeskComment[];
  next_page: string | null;
}

export interface TicketWithTranscript {
  ticket: ZendeskTicket;
  comments: ZendeskComment[];
}

// --- Help Center (Guide) types ---

export interface ZendeskArticle {
  id: number;
  title: string;
  body: string | null;
  locale: string;
  author_id: number;
  draft: boolean;
  promoted: boolean;
  position: number;
  section_id: number;
  permission_group_id: number;
  user_segment_id: number | null;
  created_at: string;
  updated_at: string;
  label_names: string[];
  html_url: string;
}

export interface ZendeskSection {
  id: number;
  name: string;
  description: string | null;
  locale: string;
  category_id: number;
  position: number;
  created_at: string;
  updated_at: string;
  html_url: string;
}

export interface ZendeskArticlesResponse {
  articles: ZendeskArticle[];
  next_page: string | null;
  count: number;
}

export interface ZendeskArticleResponse {
  article: ZendeskArticle;
}

export interface ZendeskArticleSearchResponse {
  results: ZendeskArticle[];
  next_page: string | null;
  count: number;
}

export interface ZendeskSectionsResponse {
  sections: ZendeskSection[];
  next_page: string | null;
  count: number;
}
