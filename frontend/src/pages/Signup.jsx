import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link, Navigate } from "react-router-dom";
import { applyServerErrors } from "../api/errors";
import ErrorList from "../components/ErrorList";
import Field from "../components/Field";
import { homePathFor, useAuth } from "../context/useAuth";

// Fields the backend may return errors for (shown next to the input).
const SERVER_FIELDS = ["username", "email", "password", "role", "club_name", "university"];

export default function Signup() {
  const { user, signup } = useAuth();
  const [serverErrors, setServerErrors] = useState([]);
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      role: "PARTICIPANT",
      username: "",
      email: "",
      password: "",
      confirm: "",
      club_name: "",
      university: "",
    },
  });
  const role = useWatch({ control, name: "role" });
  const isClub = role === "CLUB";

  if (user) return <Navigate to={homePathFor(user)} replace />;

  const onSubmit = async (values) => {
    setServerErrors([]);
    const payload = {
      username: values.username.trim(),
      email: values.email.trim().toLowerCase(),
      password: values.password,
      role: values.role,
    };
    // Only clubs send club fields (the API rejects club_name: null).
    if (values.role === "CLUB") {
      payload.club_name = values.club_name.trim();
      payload.university = values.university.trim();
    }
    try {
      await signup(payload);
    } catch (error) {
      setServerErrors(applyServerErrors(error, setError, SERVER_FIELDS));
    }
  };

  return (
    <section className="auth-card card">
      <p className="eyebrow">Join the board</p>
      <h1>Create an account</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <ErrorList messages={serverErrors} />

        <fieldset className="role-picker">
          <legend className="field-label">I am a…</legend>
          <label className={`role-option${!isClub ? " selected" : ""}`}>
            <input type="radio" value="PARTICIPANT" {...register("role")} />
            <strong>Participant</strong>
            <span className="muted">Browse events and register teams</span>
          </label>
          <label className={`role-option${isClub ? " selected" : ""}`}>
            <input type="radio" value="CLUB" {...register("role")} />
            <strong>Club</strong>
            <span className="muted">Publish and manage contests</span>
          </label>
          {errors.role && <span className="field-error">{errors.role.message}</span>}
        </fieldset>

        {isClub && (
          <>
            <Field label="Club name" error={errors.club_name}>
              <input {...register("club_name", { required: "Club name is required." })} />
            </Field>
            <Field label="University" error={errors.university} hint="Optional">
              <input {...register("university")} />
            </Field>
          </>
        )}

        <Field label="Username" error={errors.username}>
          <input autoComplete="username" {...register("username", { required: "Username is required." })} />
        </Field>
        <Field label="Email" error={errors.email}>
          <input
            type="email"
            autoComplete="email"
            {...register("email", {
              required: "Email is required.",
              pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email address." },
            })}
          />
        </Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters, not only numbers.">
          <input
            type="password"
            autoComplete="new-password"
            {...register("password", {
              required: "Password is required.",
              minLength: { value: 8, message: "At least 8 characters." },
            })}
          />
        </Field>
        <Field label="Confirm password" error={errors.confirm}>
          <input
            type="password"
            autoComplete="new-password"
            {...register("confirm", {
              validate: (value) => value === getValues("password") || "Passwords do not match.",
            })}
          />
        </Field>

        <button type="submit" className="btn btn-primary btn-block" disabled={isSubmitting}>
          {isSubmitting ? "Creating account…" : "Create account"}
        </button>
        {isClub && (
          <p className="muted small">
            New club accounts must be verified by an administrator before they can publish events.
          </p>
        )}
      </form>
      <p className="muted">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </section>
  );
}
