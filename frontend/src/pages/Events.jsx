import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { getEvents } from "../api/events";
import { errorMessages } from "../api/errors";
import ErrorList from "../components/ErrorList";
import EventCard from "../components/EventCard";
import PageHeader from "../components/PageHeader";
import Pagination from "../components/Pagination";
import WhenTabs from "../components/WhenTabs";

export default function Events() {
  // Page, search and tab live in the URL (?page=2&search=icpc&past=1),
  // so they survive a reload and the browser's back button works.
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const search = searchParams.get("search") ?? "";
  const past = searchParams.get("past") === "1";

  const params = {
    page,
    ...(search && { search }),
    ...(past ? { past: 1 } : { upcoming: 1 }), // past: most recent first
  };
  const { data, isPending, isFetching, error } = useQuery({
    queryKey: ["events", params],
    queryFn: () => getEvents(params),
    placeholderData: keepPreviousData, // keep the old page visible while the next one loads
  });

  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, String(value)) : next.delete(key)));
    if (!("page" in changes)) next.delete("page"); // new search/filter -> back to page 1
    setSearchParams(next);
  };

  const onSearch = (e) => {
    e.preventDefault();
    updateParams({ search: String(new FormData(e.currentTarget).get("search")).trim() });
  };

  let content;
  if (isPending) {
    content = <p className="muted">Loading events…</p>;
  } else if (error) {
    content = <ErrorList messages={errorMessages(error)} />;
  } else if (data.results.length === 0) {
    content = (
      <p className="empty">
        {search ? `No events match “${search}”.` : past ? "No past events." : "No upcoming events yet."}
      </p>
    );
  } else {
    content = (
      <>
        <div className={`event-grid${isFetching ? " is-fetching" : ""}`}>
          {data.results.map((event, i) => (
            <EventCard key={event.id} event={event} index={i} />
          ))}
        </div>
        <Pagination page={page} count={data.count} onChange={(p) => updateParams({ page: p })} />
      </>
    );
  }

  return (
    <section>
      <PageHeader
        title="Events"
        lead="Contests run by competitive programming clubs. Pick one and register your team."
      />
      <div className="filters">
        <form className="toolbar" role="search" onSubmit={onSearch}>
          <input
            key={search}
            name="search"
            type="search"
            defaultValue={search}
            placeholder="Search by title, club or location…"
            aria-label="Search events"
          />
          <button type="submit" className="btn">
            Search
          </button>
        </form>
        <WhenTabs past={past} onChange={(value) => updateParams({ past: value ? 1 : null })} />
      </div>
      {content}
    </section>
  );
}
