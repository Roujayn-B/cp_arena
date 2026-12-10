import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { contestsQuery } from "../api/events";
import { errorMessages } from "../api/errors";
import ContestTable from "../components/ContestTable";
import ErrorList from "../components/ErrorList";
import PageHeader from "../components/PageHeader";
import { platformName } from "../utils/format";

const PLATFORMS = ["all", "codeforces", "leetcode", "atcoder", "codechef"];

export default function Contests() {
  const [platform, setPlatform] = useState("all");
  const { data: contests, isPending, error } = useQuery(contestsQuery);

  const countFor = (p) => (p === "all" ? contests.length : contests.filter((c) => c.platform === p).length);
  const shown = contests ? contests.filter((c) => platform === "all" || c.platform === platform) : [];

  return (
    <section>
      <PageHeader
        title="Online contests"
        lead="Upcoming rounds on the big judges. Times are shown in your local time zone."
      />

      {isPending && <p className="muted">Loading contests…</p>}
      {error && <ErrorList messages={errorMessages(error)} />}

      {contests && (
        <>
          <div className="tabs" role="tablist">
            {PLATFORMS.map((p) => (
              <button
                key={p}
                type="button"
                role="tab"
                aria-selected={p === platform}
                className={`tab${p === platform ? " active" : ""}`}
                onClick={() => setPlatform(p)}
              >
                {p === "all" ? "All" : platformName(p)} <span className="tab-count">{countFor(p)}</span>
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <p className="empty">
              No upcoming contests{platform !== "all" && ` on ${platformName(platform)}`} right now.
            </p>
          ) : (
            <ContestTable contests={shown} />
          )}
        </>
      )}
    </section>
  );
}
