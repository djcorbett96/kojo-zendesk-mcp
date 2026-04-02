/**
 * Date filtering utilities for Zendesk API
 * Converts user-friendly date expressions to YYYY-MM-DD format
 */

export function parseDateFilter(dateExpression: string | Date): string {
  if (dateExpression instanceof Date) {
    return formatDate(dateExpression);
  }

  const expression = dateExpression.toLowerCase().trim();

  if (expression === "today") {
    return formatDate(new Date());
  }

  if (expression === "yesterday") {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return formatDate(d);
  }

  if (expression.startsWith("past ")) {
    return parseRelativeDate(expression);
  }

  // Try parsing as ISO date string
  const date = new Date(dateExpression);
  if (!isNaN(date.getTime())) {
    return formatDate(date);
  }

  throw new Error(
    `Invalid date expression: "${dateExpression}". Use formats like "today", "yesterday", "past month", "past 7 days", or ISO dates like "2026-03-01"`
  );
}

function parseRelativeDate(expression: string): string {
  const now = new Date();
  const target = new Date(now);
  const rest = expression.substring(5).trim();

  if (rest === "month" || rest === "1 month") {
    target.setMonth(now.getMonth() - 1);
  } else if (rest === "week" || rest === "1 week") {
    target.setDate(now.getDate() - 7);
  } else if (rest === "day" || rest === "1 day") {
    target.setDate(now.getDate() - 1);
  } else if (rest === "year" || rest === "1 year") {
    target.setFullYear(now.getFullYear() - 1);
  } else if (/^\d+\s*days?$/.test(rest)) {
    const days = parseInt(rest, 10);
    target.setDate(now.getDate() - days);
  } else if (/^\d+\s*weeks?$/.test(rest)) {
    const weeks = parseInt(rest, 10);
    target.setDate(now.getDate() - weeks * 7);
  } else if (/^\d+\s*months?$/.test(rest)) {
    const months = parseInt(rest, 10);
    target.setMonth(now.getMonth() - months);
  } else {
    throw new Error(`Invalid relative date: "past ${rest}"`);
  }

  return formatDate(target);
}

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
