export const PAGE_SIZE = 20;
const MAX_OFFSET = 10_000;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });

export function readAdminPage(response, page) {
  if (
    response?.page !== page ||
    response.limit !== PAGE_SIZE ||
    (response.has_more !== undefined && typeof response.has_more !== "boolean") ||
    !Array.isArray(response.data) ||
    response.data.length > PAGE_SIZE ||
    response.data.some((row) => !row || typeof row !== "object" || Array.isArray(row))
  ) {
    throw new Error("The server did not return a valid page of results.");
  }
  return response.data;
}

export function hasNextPage(page, hasMore) {
  return hasMore && page * PAGE_SIZE <= MAX_OFFSET;
}

export function filterRows(rows, fields, search) {
  const term = search.trim().toLowerCase();
  if (!term) return rows;
  return rows.filter((row) =>
    fields.some((field) => String(row[field] ?? "").toLowerCase().includes(term))
  );
}

export function displayId(value) {
  if (typeof value === "string" && /^\d+$/.test(value)) return value;
  if (Number.isSafeInteger(value) && value >= 0) return String(value);
  return "Unavailable";
}

export function dateLabel(value) {
  if (typeof value !== "string" || !value.trim()) return "Unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unavailable" : dateFormat.format(date);
}

export function amountLabel(amount, currency) {
  if (typeof amount !== "string" || !/^-?\d+\.\d{2}$/.test(amount)) return "Unavailable";
  return currency ? `${amount} ${currency}` : `${amount} (currency unavailable)`;
}

export function activeLabel(value) {
  if (value === true || value === 1) return "Active";
  if (value === false || value === 0) return "Inactive";
  return "Unavailable";
}
