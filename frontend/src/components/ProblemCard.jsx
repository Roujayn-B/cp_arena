import { Link } from "react-router-dom";

const SAMPLE_INPUT = `segfault_survivors
3
amira    amira_cf
youssef  yb2004
salma    salma.k`;

// The hero's side card: how registration works, written as a contest problem statement.
export default function ProblemCard() {
  return (
    <aside className="statement" aria-label="Problem A: Assemble your team">
      <div className="statement-bar">
        <span>Problem A</span>
        <span className="statement-tag">Div. everyone</span>
      </div>

      <div className="statement-body">
        <header className="statement-header">
          <p className="statement-title">A. Assemble your team</p>
          <p className="statement-limits">
            time limit per test: until the registration deadline
            <br />
            team size limit: 3 programmers
          </p>
        </header>

        <p>
          There are <var>n</var> contests coming up, run by clubs and by the online judges. You and up to two friends
          want to compete in one of them. Pick a contest and register your team before registration closes.
        </p>

        <p className="statement-section">Input</p>
        <p>
          The first line contains the team name. The second line contains <var>k</var> (1 ≤ <var>k</var> ≤ 3), the
          number of members. Each of the next <var>k</var> lines describes a member: name and Codeforces handle.
        </p>

        <p className="statement-section">Output</p>
        <p>
          Print <code>Registered</code> if the team signed up in time.
        </p>

        <p className="statement-section">Example</p>
        <div className="statement-samples">
          <div className="sample">
            <span className="sample-label">input</span>
            <pre>{SAMPLE_INPUT}</pre>
          </div>
          <div className="sample">
            <span className="sample-label">output</span>
            <pre>Registered</pre>
          </div>
        </div>
      </div>

      <div className="statement-foot">
        <span className="verdict-stamp">Accepted</span>
        <Link to="/events" className="btn btn-primary btn-small">
          Submit →
        </Link>
      </div>
    </aside>
  );
}
