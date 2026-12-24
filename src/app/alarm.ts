// The evening reminder for a calendar. It rings without internet, and even without Olympus.
const two = (n: number): string => String(n).padStart(2, '0');
/** `minute`: of the evening, on the clock of whoever reads it. The hour belongs to no time zone: it follows me when I travel. */
export function alarmFile(today: string, minute: number, now: number): string {
  const m = ((minute % 1440) + 1440) % 1440, day = today.replaceAll('-', ''), stamp = new Date(now).toISOString().replace(/[-:]|\.\d+/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Olympus//Evening//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', 'UID:olympus-evening@olympus.invalid', `DTSTAMP:${stamp}`, `DTSTART:${day}T${two(Math.floor(m / 60))}${two(m % 60)}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY', 'SUMMARY:Zeus is waiting for your day', 'DESCRIPTION:Open Olympus and tell your day. One minute.', 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Zeus is waiting for your day', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
