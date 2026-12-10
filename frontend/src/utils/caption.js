import { formatDateTime, formatDuration, formatFee } from "./format";

// Instagram cuts captions at 2,200 characters (Facebook allows far more).
export const INSTAGRAM_CAPTION_LIMIT = 2200;
const MAX_DESCRIPTION = 400;

// Counts what people see as characters, so an emoji counts once.
export const countChars = (text) => Array.from(text).length;

function shorten(text, max) {
  const chars = Array.from(text.trim());
  if (chars.length <= max) return chars.join("");
  return `${chars.slice(0, max).join("").trimEnd()}…`;
}

// Ready-to-paste text for a Facebook / Instagram post about the event.
// Dates are in the club's local time (the browser's time zone).
export function buildCaption(event) {
  const teams = event.max_teams != null ? `Teams of 1 to 3 · ${event.max_teams} teams max` : "Teams of 1 to 3";
  const lines = [
    `🏆 ${event.title}`,
    "",
    `📅 ${formatDateTime(event.start_at)}`,
    `⏱️ Duration: ${formatDuration(event.duration_minutes)}`,
    `📍 ${event.location}`,
    `💰 Fee: ${formatFee(event.fee, event.fee_details)}`,
    `👥 ${teams}`,
    `⏳ Register before ${formatDateTime(event.registration_deadline)}`,
  ];
  // Forms send line breaks as \r\n; keep plain \n like the caption box does.
  const about = shorten(event.description.replace(/\r\n?/g, "\n"), MAX_DESCRIPTION);
  if (about) lines.push("", about);
  lines.push(
    "",
    `👉 Register your team: ${event.share_url}`,
    "",
    `Organised by ${event.club_name}`,
    "#competitiveprogramming #codeforces #icpc",
  );
  return lines.join("\n");
}
