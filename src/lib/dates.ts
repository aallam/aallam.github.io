const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const RFC822_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Format a date using the site's long article-date style.
 *
 * @param date Publication date.
 * @returns The human-readable article date such as `Thursday. August 08, 2019`.
 */
export function formatPostDate(date: Date, style: "long" | "short"): string {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = padTwo(date.getUTCDate());

  if (style === "long") {
    return `${WEEKDAY_NAMES[date.getUTCDay()]}. ${MONTH_NAMES[month]} ${day}, ${year}`;
  }

  return `${SHORT_MONTH_NAMES[month]} ${day} ${year}`;
}

/**
 * Format a date as an ISO calendar day in UTC.
 *
 * @param date Publication date.
 * @returns A `YYYY-MM-DD` date string.
 */
export function formatIsoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${padTwo(date.getUTCMonth() + 1)}-${padTwo(date.getUTCDate())}`;
}

/**
 * Format a date as an XML schema timestamp in UTC.
 *
 * @param date Publication date.
 * @returns A timestamp such as `2019-08-08T16:16:00+00:00`.
 */
export function formatXmlSchemaDate(date: Date): string {
  const hours = padTwo(date.getUTCHours());
  const minutes = padTwo(date.getUTCMinutes());
  const seconds = padTwo(date.getUTCSeconds());
  return `${formatIsoDate(date)}T${hours}:${minutes}:${seconds}+00:00`;
}

/**
 * Format a date as an RFC 822 timestamp in UTC.
 *
 * @param date Publication or build date.
 * @returns A timestamp such as `Mon, 28 Dec 2026 10:25:58 +0000`.
 */
export function formatRfc822Date(date: Date): string {
  const hours = padTwo(date.getUTCHours());
  const minutes = padTwo(date.getUTCMinutes());
  const seconds = padTwo(date.getUTCSeconds());
  return `${RFC822_WEEKDAYS[date.getUTCDay()]}, ${padTwo(date.getUTCDate())} ${SHORT_MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCFullYear()} ${hours}:${minutes}:${seconds} +0000`;
}
