import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader";

// Plain-language privacy note, linked from the team registration form and the footer.
export default function Privacy() {
  return (
    <section className="narrow prose">
      <PageHeader compact title="Privacy" eyebrow="What happens to your details" />

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Your account:</strong> username, email address and password (stored scrambled, nobody can read it).
        </li>
        <li>
          <strong>Each team member:</strong> name, surname, Codeforces handle, university, email address, phone number
          and whether they are a member of the organising club.
        </li>
      </ul>

      <h2>Who can see it</h2>
      <ul>
        <li>
          The <strong>organising club</strong> of the event you register for. It can also download the list as a
          spreadsheet, and may use it only to run that contest.
        </li>
        <li>
          The <strong>person who registered the team</strong>, on their{" "}
          <Link to="/my-registrations">My registrations</Link> page.
        </li>
        <li>Nobody else. Public pages only show how many teams registered, never who.</li>
      </ul>
      <p>
        When you register, the Codeforces handles are checked with Codeforces&apos; public API, so the handles (and only
        the handles) are sent to codeforces.com.
      </p>

      <h2>What it&apos;s used for</h2>
      <ul>
        <li>Running the contest: the club confirms teams and contacts them about the event.</li>
        <li>
          Emails to every team member when the team is registered, confirmed or cancelled. Each member gets their own
          email, so nobody sees the others&apos; addresses.
        </li>
      </ul>
      <p>No ads, no newsletters, and your details are never sold.</p>

      <h2>Registering other people</h2>
      <p>
        Only register teammates who agreed to it. The registration form asks you to confirm that every member agrees to
        share their details with the organising club, and we record when you did.
      </p>

      <h2>How long it&apos;s kept</h2>
      <p>
        Registrations are kept as long as the event exists on CP Arena. Cancelling a registration doesn&apos;t delete
        it: the club keeps the record. When the club deletes the event, all its registrations are deleted.
      </p>

      <h2>Correcting or deleting your details</h2>
      <p>
        Contact the organising club of the event (its Facebook or Instagram post is linked on the event page). The club
        can cancel the registration and pass your request on to the CP Arena administrators, who can correct or delete
        your details.
      </p>
    </section>
  );
}
