import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useParams } from "react-router-dom";
import { getEvent, updateEvent } from "../../api/events";
import { applyServerErrors, errorMessages } from "../../api/errors";
import CopyButton from "../../components/CopyButton";
import ErrorList from "../../components/ErrorList";
import Field from "../../components/Field";
import PageHeader from "../../components/PageHeader";
import { useAuth } from "../../context/useAuth";
import { buildCaption, countChars, INSTAGRAM_CAPTION_LIMIT } from "../../utils/caption";
import { formatDateTime } from "../../utils/format";

const URL_PATTERN = /^https?:\/\/\S+$/i;

// 1. The link with a preview (title, date, poster) to put in posts.
function ShareLink({ event }) {
  return (
    <section className="card share-step">
      <h2>1. Event link</h2>
      <p className="muted">
        Put this link in your posts: Facebook, Instagram, WhatsApp and Discord show the event&apos;s title, date and
        poster when it is pasted. Opening it leads to the event page.
      </p>
      <div className="copy-row">
        <input type="text" readOnly value={event.share_url} aria-label="Event link" onFocus={(e) => e.target.select()} />
        <CopyButton text={event.share_url} label="Copy link" />
      </div>
    </section>
  );
}

// 2. Ready-to-paste caption, editable before copying.
function CaptionEditor({ event }) {
  const original = buildCaption(event);
  const [caption, setCaption] = useState(original);
  const [copyFailed, setCopyFailed] = useState(false);
  const length = countChars(caption);
  const tooLong = length > INSTAGRAM_CAPTION_LIMIT;

  return (
    <section className="card share-step">
      <h2>2. Post caption</h2>
      <p className="muted">
        Ready to paste into Facebook or Instagram; you can edit it here first. Links in Instagram captions can&apos;t
        be clicked, so also put the event link in your bio or story.
      </p>
      <textarea
        rows={16}
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        aria-label="Post caption"
        aria-describedby="caption-count"
      />
      <p id="caption-count" className={`small ${tooLong ? "text-danger" : "muted"}`}>
        {length} / {INSTAGRAM_CAPTION_LIMIT} characters{tooLong && " (too long for Instagram)"}
      </p>
      {copyFailed && (
        <p className="small text-danger" role="alert">
          Couldn&apos;t copy automatically: select the text above and copy it by hand.
        </p>
      )}
      <div className="form-actions">
        <CopyButton
          text={caption}
          label="Copy caption"
          className="btn btn-primary"
          onResult={(ok) => setCopyFailed(!ok)}
        />
        <button type="button" className="btn btn-ghost" onClick={() => setCaption(original)} disabled={caption === original}>
          Reset
        </button>
      </div>
    </section>
  );
}

// 3. Once posted, save the post's link: the event page shows "View the announcement post".
function SocialPostForm({ event }) {
  const queryClient = useQueryClient();
  const [serverErrors, setServerErrors] = useState([]);
  const [saved, setSaved] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({ defaultValues: { social_post_url: event.social_post_url } });

  const onSubmit = async (values) => {
    setServerErrors([]);
    setSaved(false);
    const body = new FormData();
    body.append("social_post_url", values.social_post_url.trim());
    try {
      const updated = await updateEvent(event.id, body);
      reset({ social_post_url: updated.social_post_url });
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ["event", String(event.id)] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["club-events"] });
    } catch (error) {
      setServerErrors(applyServerErrors(error, setError, ["social_post_url"]));
    }
  };

  return (
    <section className="card share-step">
      <h2>3. Link your post</h2>
      <p className="muted">
        After publishing on Facebook or Instagram, paste the post&apos;s link here. The event page will show a
        &ldquo;View the announcement post&rdquo; button.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <ErrorList messages={serverErrors} />
        <Field label="Facebook / Instagram post" error={errors.social_post_url} hint="Leave empty to remove the link.">
          <input
            type="url"
            placeholder="https://www.facebook.com/…"
            {...register("social_post_url", {
              validate: (value) =>
                !value.trim() || URL_PATTERN.test(value.trim()) || "Enter a full link starting with https://",
            })}
          />
        </Field>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? "Saving…" : "Save link"}
          </button>
          {saved && !isDirty && (
            <span className="saved-note" role="status">
              Saved ✓
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

export default function ShareEvent() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: event, isPending, error } = useQuery({ queryKey: ["event", id], queryFn: () => getEvent(id) });

  let body;
  if (isPending) body = <p className="muted">Loading…</p>;
  else if (error) body = <ErrorList messages={errorMessages(error)} />;
  else if (event.club !== user.club_profile?.id) body = <p className="notice">You can only share your own events.</p>;
  else {
    body = (
      // key: fresh caption and form state when switching to another event
      <div className="stack" key={event.id}>
        <p className="muted share-subtitle">
          <Link to={`/events/${event.id}`}>{event.title}</Link> · {formatDateTime(event.start_at)}
        </p>
        {!event.is_published && (
          <div className="alert alert-warning" role="status">
            This event is a draft, so its link shows &ldquo;not found&rdquo; until you publish it.{" "}
            <Link to={`/club/events/${event.id}/edit`}>Edit the event</Link> and tick &ldquo;Published&rdquo;.
          </div>
        )}
        <ShareLink event={event} />
        <CaptionEditor event={event} />
        <SocialPostForm event={event} />
      </div>
    );
  }

  return (
    <section className="narrow">
      <Link to="/club" className="back-link">
        ← Dashboard
      </Link>
      <PageHeader compact title="Share event" />
      {body}
    </section>
  );
}
