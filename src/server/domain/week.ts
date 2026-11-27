import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import "dayjs/locale/fr.js";

dayjs.extend(utc);
dayjs.extend(timezone);

export const TZ = "Europe/Paris";

/** Monday (YYYY-MM-DD, Paris time) of the week containing `date`. */
export function weekOf(date: Date): string {
  const d = dayjs(date).tz(TZ);
  const offset = (d.day() + 6) % 7; // Monday = 0
  return d.subtract(offset, "day").format("YYYY-MM-DD");
}

export function weekLabel(weekOfIso: string): string {
  const start = dayjs.tz(weekOfIso, TZ).locale("fr");
  const end = start.add(6, "day");
  return `Semaine du ${start.format("D MMMM")} au ${end.format("D MMMM YYYY")}`;
}
