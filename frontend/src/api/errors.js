// Turns Django REST Framework error responses into readable messages.
//
// DRF sends errors in several shapes:
//   {"detail": "Authentication credentials were not provided."}
//   {"non_field_errors": ["This event is full."]}
//   {"email": ["A user with this email already exists."]}
//   {"members": {"0": {"phone": ["Enter a valid phone number."]}}}

function label(key) {
  if (key === "non_field_errors" || key === "detail") return "";
  if (/^\d+$/.test(key)) return `#${Number(key) + 1}`;          // list index -> "#1"
  return key.replaceAll("_", " ");                              // club_name -> "club name"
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

// A list of messages for any axios error.
export function errorMessages(error) {
  if (!error?.response) return ["Cannot reach the server. Is the backend running?"];
  const { status, data } = error.response;
  if (status >= 500) return ["Server error. Please try again later."];
  const messages = typeof data === "object" ? flattenErrors(data) : [];
  return messages.length ? messages : [`Request failed (HTTP ${status}).`];
}

// Team registration errors: {"name": [...]}, {"members": {"0": {"phone": [...]}}},
// {"members": ["handles: User with handle x not found"]}, {"non_field_errors": [...]}.
// Field errors go next to their inputs, the rest is returned for the top of the form.
export function applyTeamErrors(error, setError) {
  const data = error?.response?.data;
  const isFieldErrors =
    error?.response && error.response.status < 500 && data && typeof data === "object" && !Array.isArray(data);
  if (!isFieldErrors) return errorMessages(error);

  const rest = [];
  const setMemberErrors = (index, memberErrors) => {
    if (!memberErrors || typeof memberErrors !== "object") return;
    for (const [field, value] of Object.entries(memberErrors)) {
      setError(`members.${index}.${field}`, { type: "server", message: flattenErrors(value).join(" ") });
    }
  };

  for (const [key, value] of Object.entries(data)) {
    if (key === "name" || key === "size") {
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
  const isFieldErrors =
    error?.response && error.response.status < 500 && data && typeof data === "object" && !Array.isArray(data);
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
