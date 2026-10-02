const MONTHS = [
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
];

/** "2025-09" as "September 2025". */
export function month(iso: string) {
  const [year, monthNumber] = iso.split("-");
  return `${MONTHS[Number(monthNumber) - 1]} ${year}`;
}

/** A stretch of time: "November 2022 to May 2025", or "Since June 2026". */
export function span(start: string, end?: string) {
  return end ? `${month(start)} to ${month(end)}` : `Since ${month(start)}`;
}

/**
 * The same, to end a sentence: "from November 2022 to May 2025", or "since
 * June 2026".
 */
export function during(start: string, end?: string) {
  return end
    ? `from ${month(start)} to ${month(end)}`
    : `since ${month(start)}`;
}
