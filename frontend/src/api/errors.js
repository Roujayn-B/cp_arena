// Turns Django REST Framework error responses into readable messages.
//
// DRF sends errors in several shapes:
//   {"detail": "Authentication credentials were not provided."}
//   {"non_field_errors": ["This event is full."]}
//   {"email": ["A user with this email already exists."]}
//   {"members": {"0": {"phone": ["Enter a valid phone number."]}}}

function label(key) {
  if (key === "non_field_errors" || key === "detail") return "";
  if (/^\d+$/.test(key)) return `#${Number(key) + 1}`; // list index -> "#1"
  return key.replaceAll("_", " "); // club_name -> "club name"
}

export function flattenErrors(data, prefix = "") {
  if (data == null) return [];
  if (typeof data === "string") return [prefix ? `${prefix}: ${data}` : data];
  if (Array.isArray(data)) return data.flatMap((item) => flattenErrors(item, prefix));
  return Object.entries(data).flatMap(([key, value]) => {
    const part = label(key);
    const next = [prefix, part].filter(Boolean).join(" › ");
    return flattenErrors(value, next);
  });
}

// "Try again in 40 seconds" / "in 12 minutes", from the Retry-After header of a 429.
function retryAfter(response) {
  const seconds = Number(response.headers?.["retry-after"]);
  if (!seconds) return "Please wait a moment and try again.";
  if (seconds < 120) return `Try again in ${seconds} seconds.`;
  return `Try again in ${Math.ceil(seconds / 60)} minutes.`;
}

// A list of messages for any axios error.
export function errorMessages(error) {
  if (!error?.response) return ["Cannot reach the server. Is the backend running?"];
  const { status, data } = error.response;
  if (status === 429) return [`Too many attempts. ${retryAfter(error.response)}`];
  if (status >= 500) return ["Server error. Please try again later."];
  const messages = typeof data === "object" ? flattenErrors(data) : [];
  return messages.length ? messages : [`Request failed (HTTP ${status}).`];
}

// 400-style errors with a body like {"field": ["message"]} (not 429 "too many requests")
function hasFieldErrors(error) {
  const data = error?.response?.data;
  const status = error?.response?.status;
  return status < 500 && status !== 429 && data && typeof data === "object" && !Array.isArray(data);
}

// Team registration errors: {"name": [...]}, {"members": {"0": {"phone": [...]}}},
// {"members": ["handles: User with handle x not found"]}, {"consent": [...]}, {"non_field_errors": [...]}.
// Field errors go next to their inputs, the rest is returned for the top of the form.
export function applyTeamErrors(error, setError) {
  const data = error?.response?.data;
  const isFieldErrors = hasFieldErrors(error);
  if (!isFieldErrors) return errorMessages(error);

  const rest = [];
  const setMemberErrors = (index, memberErrors) => {
    if (!memberErrors || typeof memberErrors !== "object") return;
    for (const [field, value] of Object.entries(memberErrors)) {
      setError(`members.${index}.${field}`, { type: "server", message: flattenErrors(value).join(" ") });
    }
  };

  for (const [key, value] of Object.entries(data)) {
    if (key === "name" || key === "size" || key === "consent") {
      setError(key, { type: "server", message: flattenErrors(value).join(" ") });
    } else if (key === "members" && Array.isArray(value) && value.every((v) => typeof v === "string")) {
      rest.push(...value); // e.g. Codeforces "handle not found"
    } else if (key === "members" && Array.isArray(value)) {
      value.forEach((memberErrors, index) => setMemberErrors(index, memberErrors));
    } else if (key === "members" && typeof value === "object") {
      Object.entries(value).forEach(([index, memberErrors]) => setMemberErrors(index, memberErrors));
    } else {
      rest.push(...flattenErrors(value, label(key)));
    }
  }
  return rest;
}

// For react-hook-form: put field errors next to their inputs and
// return the remaining messages (to show at the top of the form).
export function applyServerErrors(error, setError, fieldNames) {
  const data = error?.response?.data;
  const isFieldErrors = hasFieldErrors(error);
  if (!isFieldErrors) return errorMessages(error);

  const rest = [];
  for (const [key, value] of Object.entries(data)) {
    if (fieldNames.includes(key)) {
      setError(key, { type: "server", message: flattenErrors(value).join(" ") });
    } else {
      rest.push(...flattenErrors(value, label(key)));
    }
  }
  return rest;
}
