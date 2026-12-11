import api from "./client";

// ---- events ----------------------------------------------------------------
export const getEvents = (params) => api.get("/events/", { params }).then((r) => r.data);

export const getEvent = (id) => api.get(`/events/${id}/`).then((r) => r.data);

// formData: a FormData object (needed for the poster upload)
export const createEvent = (formData) => api.post("/events/", formData).then((r) => r.data);

export const updateEvent = (id, formData) => api.patch(`/events/${id}/`, formData).then((r) => r.data);

export const deleteEvent = (id) => api.delete(`/events/${id}/`);

// ---- teams -----------------------------------------------------------------
export const registerTeam = (eventId, payload) => api.post(`/events/${eventId}/register/`, payload).then((r) => r.data);

export const getRegistrations = (eventId) => api.get(`/events/${eventId}/registrations/`).then((r) => r.data);

export async function downloadRegistrationsCsv(eventId) {
  const { data } = await api.get(`/events/${eventId}/registrations/export/`, { responseType: "blob" });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `event-${eventId}-registrations.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// club: "CONFIRMED", "PENDING" or "CANCELLED" (members get an email when confirmed or cancelled)
export const setTeamStatus = (eventId, teamId, status) =>
  api.post(`/events/${eventId}/registrations/${teamId}/status/`, { status }).then((r) => r.data);

export const getMyTeams = (page) => api.get("/my-registrations/", { params: { page } }).then((r) => r.data);

export const cancelTeam = (teamId) => api.post(`/my-registrations/${teamId}/cancel/`).then((r) => r.data);

// ---- external contests -----------------------------------------------------
export const getContests = () => api.get("/contests/").then((r) => r.data);

// Shared by the contests page, the home page and the "Next up" bar (one request, one cache).
export const contestsQuery = {
  queryKey: ["contests"],
  queryFn: getContests,
  staleTime: 5 * 60 * 1000, // the backend refreshes this list every few hours
};
