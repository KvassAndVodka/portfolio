"use client";

import { format } from "date-fns";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { FaArrowRight, FaRotateRight } from "react-icons/fa6";

import NoteSkeleton from "@/components/NoteSkeleton";
import Pagination, { paginate } from "@/components/Pagination";
import { useTimedFetch } from "@/hooks/useTimedFetch";
import { contourLevels, seedHills } from "@/lib/contours";
import { scrollBelowHeader } from "@/lib/lenis";
import type { PostPreview } from "@/lib/posts";

const PAGE_SIZE = 9;
const pad = (value: number) => String(value).padStart(2, "0");

type NotesIndexProps = Readonly<{
  initialNotes?: PostPreview[];
}>;

function NoteTopoPlate({ slug, thumbnail }: Readonly<{ slug: string; thumbnail?: string }>) {
  if (thumbnail) {
    return (
      <div className="note-topo-plate" aria-hidden="true">
        <Image
          src={thumbnail}
          alt=""
          fill
          unoptimized
          sizes="(max-width: 860px) calc(100vw - 2rem), 22.5rem"
          className="object-cover"
        />
      </div>
    );
  }
  const levels = contourLevels(seedHills(slug), { width: 1200, height: 630, step: 22 });
  return (
    <div className="note-topo-plate" aria-hidden="true">
      <svg viewBox="580 60 620 500" preserveAspectRatio="xMidYMid slice">
        {levels.map((level) => (
          <path className={level.index ? "is-index" : undefined} d={level.d} key={level.elevation} />
        ))}
      </svg>
      <span className="note-topo-dot" />
    </div>
  );
}

/** Lead feature card + 2-column compact ledger with optional category filter. */
export default function NotesIndex({ initialNotes }: NotesIndexProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(1);
  const [activeCategory, setActiveCategory] = useState("All");
  const { data, retry, status } = useTimedFetch<{ notes: PostPreview[] }>(
    "/api/notes",
    4_000,
    initialNotes === undefined ? undefined : { notes: initialNotes },
  );

  const notes = useMemo(() => data?.notes ?? [], [data]);
  const categories = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set(
          notes
            .map((note) => note.category?.trim())
            .filter((category): category is string => Boolean(category)),
        ),
      ),
    ],
    [notes],
  );
  const selectedCategory = categories.includes(activeCategory) ? activeCategory : "All";
  const filteredNotes = useMemo(
    () =>
      selectedCategory === "All"
        ? notes
        : notes.filter((note) => note.category?.trim() === selectedCategory),
    [notes, selectedCategory],
  );

  if (status === "loading") {
    return (
      <div aria-busy="true" aria-label="Loading notes">
        {Array.from({ length: 4 }, (_, index) => (
          <NoteSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (status === "timeout" || status === "error") {
    return (
      <output className="empty-state">
        <h2>{status === "timeout" ? "Notes took too long to load." : "Notes are unavailable right now."}</h2>
        <p>This page could not reach the writing archive. Try the request again in a moment.</p>
        <button className="postcard-button mt-6" type="button" onClick={retry}>
          <FaRotateRight aria-hidden="true" />
          Try again
        </button>
      </output>
    );
  }

  if (notes.length === 0) {
    return (
      <output className="empty-state notes-empty">
        <h2>No notes published yet.</h2>
        <p>
          This space is ready for technical write-ups, project retrospectives, and lessons worth keeping.
        </p>
      </output>
    );
  }

  const shown = paginate(filteredNotes, page, PAGE_SIZE);
  const leadNote = shown.page === 1 ? shown.items[0] : undefined;
  const ledgerItems = shown.page === 1 ? shown.items.slice(1) : shown.items;

  const changePage = (next: number) => {
    setPage(next);
    if (sheetRef.current) scrollBelowHeader(sheetRef.current);
  };

  const changeCategory = (category: string) => {
    setActiveCategory(category);
    setPage(1);
  };

  return (
    <div ref={sheetRef}>
      {categories.length > 2 && (
        <div className="notes-toolbar">
          <fieldset className="filter-tabs">
            <legend className="sr-only">Filter notes by category</legend>
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => changeCategory(category)}
                aria-pressed={selectedCategory === category}
              >
                <span>{category}</span>
                {selectedCategory === category && <span aria-hidden="true" className="filter-active-indicator" />}
              </button>
            ))}
          </fieldset>
          <p className="project-result-count" aria-live="polite">
            Showing {pad(filteredNotes.length)} of {pad(notes.length)}
          </p>
        </div>
      )}

      {leadNote && (
        <article className="note-lead">
          <Link className="note-lead-link" href={`/notes/${leadNote.slug}`}>
            <div className="note-lead-body">
              <p className="note-lead-meta">
                <span>Latest · No. {pad(notes.length - notes.indexOf(leadNote))}</span>
                {leadNote.category && <span>{leadNote.category}</span>}
              </p>
              <h2>
                {leadNote.title}
                <span className="title-dot">.</span>
              </h2>
              <p className="note-lead-summary">{leadNote.summary}</p>
              <div className="note-lead-footer">
                <span>
                  <time dateTime={leadNote.publishedAt}>{format(new Date(leadNote.publishedAt), "d MMM yyyy")}</time>
                  {" · "}
                  {leadNote.readTime}
                </span>
                <span className="note-lead-cta">
                  Read note
                  <FaArrowRight aria-hidden="true" />
                </span>
              </div>
            </div>
            <NoteTopoPlate slug={leadNote.slug} thumbnail={leadNote.thumbnail} />
          </Link>
        </article>
      )}

      {ledgerItems.length > 0 && (
        <ol className="notes-ledger" key={shown.page}>
          {ledgerItems.map((note) => (
            <li key={note.slug}>
              <Link className="note-ledger-card" href={`/notes/${note.slug}`}>
                <p className="note-ledger-meta">
                  <span>No. {pad(notes.length - notes.indexOf(note))}</span>
                  {note.category && <span>{note.category}</span>}
                </p>
                <h2>
                  {note.title}
                  <span className="title-dot">.</span>
                </h2>
                <p className="note-ledger-summary">{note.summary}</p>
                <div className="note-ledger-footer">
                  <span>
                    <time dateTime={note.publishedAt}>{format(new Date(note.publishedAt), "d MMM yyyy")}</time>
                    {" · "}
                    {note.readTime}
                  </span>
                  <FaArrowRight aria-hidden="true" />
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}

      <Pagination label="Note pages" page={shown.page} pages={shown.pages} onChange={changePage} />
    </div>
  );
}
