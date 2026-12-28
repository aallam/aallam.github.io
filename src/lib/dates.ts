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

const DATE_PATTERN =
  /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/;

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

function parseTimezoneOffsetMinutes(timezone: string): number {
  if (timezone === "Z") {
    return 0;
  }

  const sign = timezone.startsWith("-") ? -1 : 1;
  const digits = timezone.slice(1).replace(":", "");
  const hours = Number(digits.slice(0, 2));
  const minutes = Number(digits.slice(2, 4));
  return sign * (hours * 60 + minutes);
}

function parseDateString(value: string): Date | null {
  const match = value.trim().match(DATE_PATTERN);

  if (!match) {
    return null;
  }

  const [, year, month, day, hour = "0", minute = "0", second = "0", fraction = "", timezone] =
    match;
  const milliseconds = fraction ? Number(fraction.slice(0, 3).padEnd(3, "0")) : 0;
  const utcMillis = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
    milliseconds,
  );

  if (timezone) {
    return new Date(utcMillis - parseTimezoneOffsetMinutes(timezone) * 60_000);
  }

  return new Date(utcMillis);
}

/**
 * Parse a legacy post date from front matter or its filename date prefix.
 *
 * Naive front matter timestamps and filename dates are interpreted as UTC so builds stay
 * deterministic across machines and CI environments.
 *
 * @param sourcePath Post source path containing the fallback `YYYY-MM-DD-` filename prefix.
 * @param frontMatterDate Raw front matter date value from the content collection.
 * @returns The resolved publication date.
 */
export function parseLegacyPostDate(sourcePath: string, frontMatterDate?: unknown): Date {
  if (frontMatterDate instanceof Date) {
    return new Date(frontMatterDate.getTime());
  }

  if (typeof frontMatterDate === "string" || typeof frontMatterDate === "number") {
    const parsed = parseDateString(String(frontMatterDate));
    if (!parsed) {
      throw new Error(`Unsupported post date value for ${sourcePath}: ${String(frontMatterDate)}`);
    }
    return parsed;
  } else if (frontMatterDate !== undefined && frontMatterDate !== null) {
    throw new Error(`Unsupported post date value for ${sourcePath}: ${String(frontMatterDate)}`);
  }

  const filename = sourcePath.replace(/\\/g, "/").split("/").pop() ?? sourcePath;
  const match = filename.match(/^(\d{4})-(\d{2})-(\d{2})-/);

  if (!match) {
    throw new Error(`Post ${sourcePath} has no front matter date or filename date prefix`);
  }

  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

/**
 * Format a date using the legacy long article-date style.
 *
 * Matches Jekyll's `%A. %B %d, %Y` output such as `Thursday. August 08, 2019`.
 *
 * @param date Publication date.
 * @returns The human-readable article date.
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
 * Format a date as an XML schema timestamp in UTC, matching Jekyll's `date_to_xmlschema`.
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

const RFC822_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/**
 * Format a date as an RFC 822 timestamp in UTC, matching Jekyll's `date_to_rfc822`.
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
