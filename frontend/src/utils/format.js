import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

// Must match REST_FRAMEWORK["PAGE_SIZE"] in backend/config/settings.py
export const PAGE_SIZE = 12;

// ---- dates (the API sends UTC, these show the user's local time) -----------
export const formatDateTime = (iso) => dayjs(iso).format("ddd D MMM YYYY, HH:mm");
export const formatDate = (iso) => dayjs(iso).format("D MMM YYYY");
export const fromNow = (iso) => dayjs(iso).fromNow();

// <input type="datetime-local"> works with "YYYY-MM-DDTHH:mm" in local time
export const toInputDateTime = (iso) => (iso ? dayjs(iso).format("YYYY-MM-DDTHH:mm") : "");
export const fromInputDateTime = (value) => new Date(value).toISOString();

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
