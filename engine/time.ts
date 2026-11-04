/**
 * Parse timezone-qualified ISO-8601 timestamps into epoch milliseconds.
 * Calendar and offset validation keeps chronology deterministic across hosts.
 */
export function timestampEpoch(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|([+-])(\d{2}):(\d{2}))$/i);
  if (!match) return null;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText = "0", , , offsetHourText = "0", offsetMinuteText = "0"] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const hour = Number(hourText), minute = Number(minuteText), second = Number(secondText);
  const offsetHour = Number(offsetHourText), offsetMinute = Number(offsetMinuteText);
  if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59 || offsetHour > 23 || offsetMinute > 59) return null;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > daysInMonth) return null;
  const epoch = Date.parse(value);
  return Number.isFinite(epoch) ? epoch : null;
}
