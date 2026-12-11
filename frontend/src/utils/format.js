import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

dayjs.extend(relativeTime);
dayjs.extend(utc);
dayjs.extend(timezone);

// Every date in the app is shown and entered in Tunisia time, wherever the visitor is.
// Must match TIME_ZONE in backend/config/settings.py.
export const APP_TIME_ZONE = "Africa/Tunis";
const inAppZone = (iso) => dayjs(iso).tz(APP_TIME_ZONE);

// Must match REST_FRAMEWORK["PAGE_SIZE"] in backend/config/settings.py
export const PAGE_SIZE = 12;

// ---- dates (shown in Tunisia time) ------------------------------------------
export const formatDateTime = (iso) => inAppZone(iso).format("ddd D MMM YYYY, HH:mm");
export const formatDate = (iso) => inAppZone(iso).format("D MMM YYYY");
export const formatShortDateTime = (iso) => inAppZone(iso).format("ddd D MMM · HH:mm");
export const fromNow = (iso) => dayjs(iso).fromNow();
// For the big date blocks: "07" and "Dec 2026 · 14:00"
export const dayOfMonth = (iso) => inAppZone(iso).format("DD");
export const monthYearTime = (iso) => inAppZone(iso).format("MMM YYYY · HH:mm");

// A duration in milliseconds as "1d 04h", "3h 12m" or "12m"
export function formatCountdown(ms) {
  const minutes = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  const pad = (n) => String(n).padStart(2, "0");
  if (days) return `${days}d ${pad(hours)}h`;
  if (hours) return `${hours}h ${pad(rest)}m`;
  return `${rest}m`;
}

// <input type="datetime-local"> works with "YYYY-MM-DDTHH:mm" strings
// (the value typed in the form is Tunisia time, whatever the computer's time zone)
export const toInputDateTime = (iso) => (iso ? inAppZone(iso).format("YYYY-MM-DDTHH:mm") : "");
export const fromInputDateTime = (value) => dayjs.tz(value, APP_TIME_ZONE).toISOString();

export function formatDuration(minutes) {
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

// ---- events ----------------------------------------------------------------
export function formatFee(fee, details) {
  const amount = Number(fee);
  if (!amount) return "Free";
  const text = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  return details ? `${text} · ${details}` : text;
}

export const isFull = (event) => event.max_teams != null && event.teams_count >= event.max_teams;

// "open" | "full" | "closed"
export function registrationState(event) {
  if (!event.is_registration_open) return "closed";
  if (isFull(event)) return "full";
  return "open";
}

// Colour of an event's date block: open events rotate through the accents,
// full ones are ink, closed ones and drafts are greyed out.
const OPEN_TONES = ["lime", "blue", "tomato"];
export function eventTone(event) {
  if (!event.is_published) return "muted";
  const state = registrationState(event);
  if (state === "full") return "ink";
  if (state === "closed") return "muted";
  return OPEN_TONES[event.id % OPEN_TONES.length];
}

// ---- external contests -----------------------------------------------------
const PLATFORM_NAMES = {
  codeforces: "Codeforces",
  leetcode: "LeetCode",
  atcoder: "AtCoder",
  codechef: "CodeChef",
};
export const platformName = (platform) => PLATFORM_NAMES[platform] ?? platform;

// Google Calendar wants UTC times like 20261215T143500Z
const calendarTime = (date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function googleCalendarUrl(contest) {
  const start = new Date(contest.start_at);
  const end = new Date(start.getTime() + contest.duration_seconds * 1000);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: contest.name,
    dates: `${calendarTime(start)}/${calendarTime(end)}`,
    details: contest.url,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
