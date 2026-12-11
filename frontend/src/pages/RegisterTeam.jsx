import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getEvent, registerTeam } from "../api/events";
import { applyTeamErrors, errorMessages } from "../api/errors";
import ErrorList from "../components/ErrorList";
import Field from "../components/Field";
import PageHeader from "../components/PageHeader";
import { formatDateTime, registrationState } from "../utils/format";

const PHONE = /^\+?[0-9 ]{8,15}$/; // same rule as the backend
const EMAIL = /^\S+@\S+\.\S+$/;

const emptyMember = (university = "") => ({
  first_name: "",
  last_name: "",
  codeforces_handle: "",
  university,
  email: "",
  phone: "",
  is_club_member: false,
});

function TeamForm({ event }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [serverErrors, setServerErrors] = useState([]);
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { name: "", size: 1, members: [emptyMember()], consent: false } });
  const { fields, append, remove } = useFieldArray({ control, name: "members" });

  // Keep exactly `size` member blocks. New members start with member 1's university.
  const onSizeChange = (e) => {
    const size = Number(e.target.value);
    const current = getValues("members").length;
    if (size > current) {
      const university = getValues("members.0.university");
      append(Array.from({ length: size - current }, () => emptyMember(university)));
    } else if (size < current) {
      remove(Array.from({ length: current - size }, (_, i) => size + i));
    }
  };

  const onSubmit = async (values) => {
    setServerErrors([]);
    const payload = {
      name: values.name.trim(),
      size: values.members.length,
      members: values.members.map((m) => ({
        first_name: m.first_name.trim(),
        last_name: m.last_name.trim(),
        codeforces_handle: m.codeforces_handle.trim(),
        university: m.university.trim(),
        email: m.email.trim().toLowerCase(),
        phone: m.phone.trim(),
        is_club_member: m.is_club_member,
      })),
      consent: values.consent,
    };
    try {
      const team = await registerTeam(event.id, payload);
      queryClient.invalidateQueries({ queryKey: ["my-registrations"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["event", String(event.id)] });
      navigate("/my-registrations", { state: { registered: { team: team.name, event: event.title } } });
    } catch (error) {
      setServerErrors(applyTeamErrors(error, setError));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="team-form">
      <ErrorList messages={serverErrors} />

      <div className="form-row card">
        <Field label="Team name" error={errors.name}>
          <input {...register("name", { required: "Team name is required." })} />
        </Field>
        <Field label="Number of participants" error={errors.size}>
          <select {...register("size", { onChange: onSizeChange })}>
            <option value={1}>1 participant</option>
            <option value={2}>2 participants</option>
            <option value={3}>3 participants</option>
          </select>
        </Field>
      </div>

      {fields.map((field, i) => {
        const e = errors.members?.[i] ?? {};
        const name = (key) => `members.${i}.${key}`;
        return (
          <fieldset key={field.id} className="member card">
            <legend>Member {i + 1}</legend>
            <div className="form-row">
              <Field label="Name" error={e.first_name}>
                <input autoComplete="off" {...register(name("first_name"), { required: "Name is required." })} />
              </Field>
              <Field label="Surname" error={e.last_name}>
                <input autoComplete="off" {...register(name("last_name"), { required: "Surname is required." })} />
              </Field>
            </div>
            <div className="form-row">
              <Field label="Codeforces handle" error={e.codeforces_handle}>
                <input
                  autoComplete="off"
                  {...register(name("codeforces_handle"), {
                    required: "Codeforces handle is required.",
                    maxLength: { value: 24, message: "At most 24 characters." },
                    pattern: { value: /^\S+$/, message: "No spaces allowed." },
                  })}
                />
              </Field>
              <Field label="University" error={e.university}>
                <input {...register(name("university"), { required: "University is required." })} />
              </Field>
            </div>
            <div className="form-row">
              <Field label="Email" error={e.email}>
                <input
                  type="email"
                  autoComplete="off"
                  {...register(name("email"), {
                    required: "Email is required.",
                    pattern: { value: EMAIL, message: "Enter a valid email address." },
                  })}
                />
              </Field>
              <Field label="Phone" error={e.phone} hint="e.g. +216 12 345 678">
                <input
                  type="tel"
                  autoComplete="off"
                  {...register(name("phone"), {
                    required: "Phone is required.",
                    pattern: { value: PHONE, message: "8 to 15 digits, optionally starting with +." },
                  })}
                />
              </Field>
            </div>
            <label className="checkbox">
              <input type="checkbox" {...register(name("is_club_member"))} />
              Member of the organising club
            </label>
          </fieldset>
        );
      })}

      <div className={`consent card${errors.consent ? " consent-invalid" : ""}`}>
        <label className="checkbox">
          <input
            type="checkbox"
            {...register("consent", { required: "Tick this box to register: the club needs these details." })}
          />
          <span>
            Every member agrees to share the details above with <strong>{event.club_name}</strong>, the organising club,
            so it can run this contest. Each member gets a confirmation email.{" "}
            <Link to="/privacy" target="_blank" rel="noreferrer">
              Privacy note
            </Link>
          </span>
        </label>
        {errors.consent && <span className="field-error">{errors.consent.message}</span>}
      </div>

      <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
        {isSubmitting ? "Registering… (checking Codeforces handles)" : "Register team"}
      </button>
    </form>
  );
}

export default function RegisterTeam() {
  const { id } = useParams();
  const { data: event, isPending, error } = useQuery({ queryKey: ["event", id], queryFn: () => getEvent(id) });

  if (isPending) return <p className="muted">Loading…</p>;
  if (error) {
    return (
      <section className="narrow">
        <Link to="/events" className="back-link">
          ← All events
        </Link>
        <PageHeader compact title="Register a team" />
        <ErrorList messages={errorMessages(error)} />
      </section>
    );
  }

  const state = registrationState(event);
  return (
    <section className="narrow">
      <Link to={`/events/${event.id}`} className="back-link">
        ← {event.title}
      </Link>
      <PageHeader
        compact
        title="Register a team"
        eyebrow={`${event.title} · ${formatDateTime(event.start_at)} · ${event.location}`}
        lead="One to three members. Codeforces handles are checked when you submit."
      />
      {state === "open" ? (
        <TeamForm event={event} />
      ) : (
        <p className="notice">{state === "full" ? "This event is full." : "Registration is closed for this event."}</p>
      )}
    </section>
  );
}
