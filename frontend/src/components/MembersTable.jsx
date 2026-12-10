// Table of team members (used by "My registrations" and the club registrations page).
export default function MembersTable({ members }) {
  return (
    <div className="table-wrap">
      <table className="table table-stack">
        <thead>
          <tr>
            <th>Name</th>
            <th>Codeforces</th>
            <th>University</th>
            <th>Email</th>
            <th>Phone</th>
            <th>Club member</th>
          </tr>
        </thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.id}>
              <td data-label="Name">
                {m.first_name} {m.last_name}
              </td>
              <td data-label="Codeforces">
                <a href={`https://codeforces.com/profile/${m.codeforces_handle}`} target="_blank" rel="noreferrer">
                  {m.codeforces_handle}
                </a>
              </td>
              <td data-label="University">{m.university}</td>
              <td data-label="Email">{m.email}</td>
              <td data-label="Phone">{m.phone}</td>
              <td data-label="Club member">{m.is_club_member ? "Yes" : "No"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
