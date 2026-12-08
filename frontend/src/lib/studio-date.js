const studioDateFormat = new Intl.DateTimeFormat("en", {
  timeZone: "Africa/Kampala",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function todayInKampala() {
  const parts = studioDateFormat.formatToParts(new Date());
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type).value).join("-");
}
