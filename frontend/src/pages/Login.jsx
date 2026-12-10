import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useLocation } from "react-router-dom";
import { errorMessages } from "../api/errors";
import ErrorList from "../components/ErrorList";
import Field from "../components/Field";
import { homePathFor, useAuth } from "../context/useAuth";

export default function Login() {
  const { user, login } = useAuth();
  const location = useLocation();
  const [serverErrors, setServerErrors] = useState([]);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { email: "", password: "" } });

  // Already logged in (or just logged in): go back where the user came from, or to their home page.
  if (user) {
    const from = location.state?.from;
    const target = from ? `${from.pathname}${from.search ?? ""}` : homePathFor(user);
    return <Navigate to={target} replace />;
  }

  const onSubmit = async ({ email, password }) => {
    setServerErrors([]);
    try {
      await login(email, password);
    } catch (error) {
      setServerErrors(
        error.response?.status === 401 ? ["Wrong email or password."] : errorMessages(error),
      );
    }
  };

  return (
    <section className="auth-card card">
      <p className="eyebrow">Welcome back</p>
      <h1>Log in</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <ErrorList messages={serverErrors} />
        <Field label="Email" error={errors.email}>
          <input
            type="email"
            autoComplete="email"
            {...register("email", { required: "Email is required." })}
          />
        </Field>
        <Field label="Password" error={errors.password}>
          <input
            type="password"
            autoComplete="current-password"
            {...register("password", { required: "Password is required." })}
          />
        </Field>
        <button type="submit" className="btn btn-primary btn-block" disabled={isSubmitting}>
          {isSubmitting ? "Logging in…" : "Log in"}
        </button>
      </form>
      <p className="muted">
        No account yet? <Link to="/signup">Sign up</Link>
      </p>
    </section>
  );
}
