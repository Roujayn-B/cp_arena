import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { createEvent, getEvent, updateEvent } from "../../api/events";
import { applyServerErrors, errorMessages } from "../../api/errors";
import ErrorList from "../../components/ErrorList";
import PageHeader from "../../components/PageHeader";
import Field from "../../components/Field";
import { useAuth } from "../../context/useAuth";
import { fromInputDateTime, toInputDateTime } from "../../utils/format";

const SERVER_FIELDS = [
  "title", "description", "rules", "start_at", "duration_minutes", "registration_deadline",
  "location", "fee", "fee_details", "max_teams", "poster", "social_post_url", "is_published",
];
const TEXT_FIELDS = ["title", "description", "rules", "location", "fee_details", "social_post_url"];

function initialValues(event) {
  if (!event) {
    return {
      title: "", description: "", rules: "", start_at: "", duration_minutes: "180",
      registration_deadline: "", location: "", fee: "0", fee_details: "", max_teams: "",
      social_post_url: "", is_published: true, poster: undefined, remove_poster: false,
    };
  }
  return {
    title: event.title,
    description: event.description,
    rules: event.rules,
    start_at: toInputDateTime(event.start_at),
    duration_minutes: String(event.duration_minutes),
    registration_deadline: toInputDateTime(event.registration_deadline),
    location: event.location,
    fee: event.fee,
    fee_details: event.fee_details,
    max_teams: event.max_teams == null ? "" : String(event.max_teams),
    social_post_url: event.social_post_url,
    is_published: event.is_published,
    poster: undefined,
    remove_poster: false,
  };
}

// Multipart body (needed for the poster). When editing, only changed fields are sent,
// so editing e.g. the Facebook link of an event that already started is still allowed.
function buildFormData(values, dirtyFields, isEdit) {
  const data = new FormData();
  const include = (name) => !isEdit || dirtyFields[name];

  TEXT_FIELDS.forEach((name) => include(name) && data.append(name, values[name].trim()));
  ["start_at", "registration_deadline"].forEach(
    (name) => include(name) && data.append(name, fromInputDateTime(values[name])),
  );
  if (include("duration_minutes")) data.append("duration_minutes", String(values.duration_minutes).trim());
  if (include("fee")) data.append("fee", String(values.fee).trim() || "0");
  if (include("max_teams")) data.append("max_teams", String(values.max_teams).trim()); // "" = no limit
  if (include("is_published")) data.append("is_published", values.is_published ? "true" : "false");

  const file = values.poster?.[0];
  if (file) data.append("poster", file);
  else if (isEdit && values.remove_poster) data.append("poster", ""); // "" clears the image
  return data;
}

function EventFormFields({ event }) {
  const isEdit = Boolean(event);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [serverErrors, setServerErrors] = useState([]);
  const {
    register,
    handleSubmit,
    getValues,
    getFieldState,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({ defaultValues: initialValues(event) });

  const onSubmit = async (values) => {
    setServerErrors([]);
    const body = buildFormData(values, dirtyFields, isEdit);
    try {
      const saved = isEdit ? await updateEvent(event.id, body) : await createEvent(body);
      queryClient.invalidateQueries({ queryKey: ["club-events"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["event", String(saved.id)] });
      navigate("/club");
    } catch (error) {
      setServerErrors(applyServerErrors(error, setError, SERVER_FIELDS));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const required = (label) => ({ required: `${label} is required.` });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="card">
      <ErrorList messages={serverErrors} />

      <Field label="Title" error={errors.title}>
        <input {...register("title", required("Title"))} />
      </Field>
      <Field label="Details" error={errors.description} hint="Format, problems, prizes… everything participants need.">
        <textarea rows={6} {...register("description", required("Details"))} />
      </Field>
      <Field label="Rules" error={errors.rules} hint="Optional">
        <textarea rows={4} {...register("rules")} />
      </Field>

      <div className="form-row">
        <Field label="Start" error={errors.start_at}>
          <input
            type="datetime-local"
            {...register("start_at", {
              required: "Start date is required.",
              validate: (value) =>
                (isEdit && !getFieldState("start_at").isDirty) ||
                new Date(fromInputDateTime(value)) > new Date() ||
                "Must be in the future.",
            })}
          />
        </Field>
        <Field label="Duration (minutes)" error={errors.duration_minutes}>
          <input
            type="number"
            min={1}
            {...register("duration_minutes", {
              required: "Duration is required.",
              min: { value: 1, message: "At least 1 minute." },
            })}
          />
        </Field>
      </div>

      <div className="form-row">
        <Field label="Registration deadline" error={errors.registration_deadline}>
          <input
            type="datetime-local"
            {...register("registration_deadline", {
              required: "Registration deadline is required.",
              validate: (value) => {
                const start = getValues("start_at");
                return (
                  !start || fromInputDateTime(value) <= fromInputDateTime(start) || "Must be before the contest starts."
                );
              },
            })}
          />
        </Field>
        <Field label="Location" error={errors.location}>
          <input {...register("location", required("Location"))} />
        </Field>
      </div>

      <div className="form-row">
        <Field label="Fee" error={errors.fee} hint="0 = free">
          <input
            type="number"
            min={0}
            step="0.01"
            {...register("fee", { min: { value: 0, message: "The fee can't be negative." } })}
          />
        </Field>
        <Field label="Fee details" error={errors.fee_details} hint='e.g. "TND per team, free for club members"'>
          <input {...register("fee_details")} />
        </Field>
      </div>

      <div className="form-row">
        <Field label="Maximum number of teams" error={errors.max_teams} hint="Leave empty for no limit.">
          <input
            type="number"
            min={1}
            {...register("max_teams", { min: { value: 1, message: "At least 1 team (or leave empty)." } })}
          />
        </Field>
        <Field label="Facebook / Instagram post" error={errors.social_post_url} hint="Optional link to your announcement.">
          <input type="url" placeholder="https://" {...register("social_post_url")} />
        </Field>
      </div>

      <Field label="Poster" error={errors.poster} hint="Optional image (PNG, JPG…).">
        <input type="file" accept="image/*" {...register("poster")} />
      </Field>
      {isEdit && event.poster && (
        <div className="current-poster">
          <img src={event.poster} alt="Current poster" />
          <label className="checkbox">
            <input type="checkbox" {...register("remove_poster")} />
            Remove the current poster
          </label>
        </div>
      )}

      <label className="checkbox">
        <input type="checkbox" {...register("is_published")} />
        Published (visible to everyone). Untick to save as a draft.
      </label>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : isEdit ? "Save changes" : "Create event"}
        </button>
        <Link to="/club" className="btn btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}

export default function EventForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const { data: event, isPending, error } = useQuery({
    queryKey: ["event", id],
    queryFn: () => getEvent(id),
    enabled: isEdit,
  });

  let body;
  if (isEdit && isPending) body = <p className="muted">Loading…</p>;
  else if (isEdit && error) body = <ErrorList messages={errorMessages(error)} />;
  else if (isEdit && event.club !== user.club_profile?.id) body = <p className="notice">You can only edit your own events.</p>;
  // key: a fresh form when switching between events
  else body = <EventFormFields key={id ?? "new"} event={isEdit ? event : null} />;

  return (
    <section className="narrow">
      <Link to="/club" className="back-link">
        ← Dashboard
      </Link>
      <PageHeader compact title={isEdit ? "Edit event" : "New event"} />
      {body}
    </section>
  );
}
