"use client";

import Image from "next/image";
import Link from "next/link";
import { FaArrowRight, FaArrowUpRightFromSquare, FaGithub } from "react-icons/fa6";

import AsciiPlate, { PLATE_TONES } from "@/components/AsciiPlate";
import useScrollReveal from "@/hooks/useScrollReveal";
import { formatProjectCategory } from "@/lib/projectCategory";
import type { ProjectPreview } from "@/lib/projects";

type ProjectCardProps = Readonly<{
  /** The project's place in the whole list, 0-based, for its figure number and plate. */
  index: number;
  total: number;
  /** Its place on the current page, for the reveal stagger. */
  position?: number;
  project: ProjectPreview;
}>;

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * Horizontal dossier row for /projects: specs, outcome, stack, and links on the left;
 * 16:10 screenshot or AsciiPlate on the right.
 */
export default function ProjectCard({ index, total, position = 0, project }: ProjectCardProps) {
  const liveProjectUrl = project.projectUrl || project.demoUrl;
  const revealRef = useScrollReveal<HTMLElement>({
    from: { autoAlpha: 0, y: 12 },
    duration: 0.45,
    delay: (position % 3) * 0.05,
    start: "top 92%",
  });

  return (
    <article
      className="project-card project-dossier"
      ref={revealRef}
      aria-labelledby={`project-${project.slug}`}
    >
      <div className="project-dossier-content">
        <p className="project-dossier-meta">
          <span className="project-dossier-num">{pad(index + 1)}</span>
          <span>{formatProjectCategory(project.category)}</span>
          {project.year && <span>{project.year}</span>}
        </p>

        <h2 id={`project-${project.slug}`}>
          <Link href={`/projects/${project.slug}`}>
            {project.title}
            <span className="title-dot">.</span>
          </Link>
        </h2>

        <p className="project-dossier-summary">{project.summary}</p>

        {project.outcome && <p className="project-dossier-outcome">{project.outcome}</p>}

        <div className="project-dossier-footer">
          {project.techStack.length > 0 && (
            <ul className="project-dossier-stack" aria-label="Technologies">
              {project.techStack.slice(0, 5).map((tool) => (
                <li key={tool}>{tool}</li>
              ))}
            </ul>
          )}

          <nav className="project-dossier-links" aria-label={`${project.title} links`}>
            <Link className="project-dossier-primary" href={`/projects/${project.slug}`}>
              Case study
              <FaArrowRight aria-hidden="true" />
            </Link>
            {liveProjectUrl && (
              <a
                href={liveProjectUrl}
                aria-label={`${project.title} live project (opens in a new tab)`}
                rel="noreferrer"
                target="_blank"
              >
                Live
                <FaArrowUpRightFromSquare aria-hidden="true" />
              </a>
            )}
            {project.githubUrl && (
              <a
                href={project.githubUrl}
                aria-label={`${project.title} code on GitHub (opens in a new tab)`}
                rel="noreferrer"
                target="_blank"
              >
                <FaGithub aria-hidden="true" />
                Code
              </a>
            )}
          </nav>
        </div>
      </div>

      <Link
        className="project-dossier-media"
        href={`/projects/${project.slug}`}
        tabIndex={-1}
        aria-hidden="true"
      >
        {project.thumbnail ? (
          <Image
            src={project.thumbnail}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 860px) calc(100vw - 2rem), 30rem"
            className="object-cover"
          />
        ) : (
          <AsciiPlate
            pattern={index}
            color={PLATE_TONES[index % PLATE_TONES.length]}
            className="text-[clamp(4px,0.58vw,7.5px)] max-md:text-[clamp(4px,1.2vw,7px)]"
          />
        )}
        <span className="project-dossier-plate-tag">
          Fig. {pad(index + 1)} / {pad(total)}
        </span>
      </Link>
    </article>
  );
}
