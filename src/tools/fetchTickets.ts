import { z } from "zod";
import { DEFAULT_TICKET_LIMIT, MAX_TICKET_LIMIT } from "../config.js";
import { ZendeskApiClient } from "../api/client.js";
import { TicketWithTranscript } from "../types.js";
import { parseDateFilter } from "../utils/dateFilter.js";
import { formatTicketsForLLM } from "../utils/formatter.js";

export const fetchTicketsInputSchema = {
  start_date: z
    .string()
    .optional()
    .describe(
      'Start date filter. Supports relative dates like "past month", "past week", "past 7 days", "today", "yesterday", or ISO dates like "2026-03-01". Only tickets created on or after this date are returned.'
    ),
  end_date: z
    .string()
    .optional()
    .describe(
      'End date filter. Same formats as start_date. Only tickets created on or before this date are returned. Defaults to today if start_date is provided.'
    ),
  status: z
    .array(z.enum(["new", "open", "pending", "hold", "solved", "closed"]))
    .optional()
    .describe(
      'Filter by ticket status. Provide one or more statuses. Example: ["open", "pending"]. If omitted, all statuses are returned.'
    ),
  limit: z
    .number()
    .int()
    .min(1)
    .max(MAX_TICKET_LIMIT)
    .default(DEFAULT_TICKET_LIMIT)
    .describe(
      `Maximum number of tickets to return (default: ${DEFAULT_TICKET_LIMIT}, max: ${MAX_TICKET_LIMIT}). Higher limits take longer due to per-ticket comment fetching.`
    ),
};

export const fetchTicketsDescription =
  "Fetch Zendesk support tickets with full conversation transcripts for trend analysis. " +
  "Filters by date range and ticket status. Returns ticket metadata (subject, status, priority, tags, dates) " +
  "and the complete conversation transcript for each ticket. " +
  "Use for analyzing support trends, common issues, and customer sentiment.";

export async function executeFetchTickets(
  client: ZendeskApiClient,
  params: {
    start_date?: string;
    end_date?: string;
    status?: string[];
    limit: number;
  },
  onProgress?: (completed: number, total: number) => void
): Promise<string> {
  // Parse dates
  const startDate = params.start_date
    ? parseDateFilter(params.start_date)
    : undefined;
  const endDate = params.end_date
    ? parseDateFilter(params.end_date)
    : params.start_date
      ? parseDateFilter("today")
      : undefined;

  // Search tickets
  const tickets = await client.searchTickets({
    startDate,
    endDate,
    statuses: params.status,
    limit: params.limit,
  });

  if (tickets.length === 0) {
    return "No tickets found matching the specified filters.";
  }

  // Fetch comments for all tickets with concurrency control
  const allComments = await client.getCommentsForTickets(
    tickets,
    onProgress
  );

  // Combine tickets with their comments
  const ticketsWithTranscripts: TicketWithTranscript[] = tickets.map(
    (ticket, i) => ({
      ticket,
      comments: allComments[i],
    })
  );

  // Format for LLM consumption
  return formatTicketsForLLM(ticketsWithTranscripts, {
    startDate,
    endDate,
    statuses: params.status,
  });
}
