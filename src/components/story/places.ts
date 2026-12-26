import type { StoryPlace } from "./StoryJourney";

// Chronological: internship, USTP teaching, current role.
export const places: StoryPlace[] = [
  {
    id: "meldcx",
    name: "meldCX PH",
    short: "Interned",
    area: "Uptown, Cagayan de Oro",
    coordinates: [124.621206, 8.4418157],
    period: "Jun - Jul 2025",
    role: "ML/AI Intern",
    organization: "meldCX",
    detail:
      "Turned a 30-day internship into a working real-time license plate recognition pipeline: learned AI from first principles, trained and benchmarked YOLO and PaddleOCR models, then optimized and containerized the whole thing with OpenVINO and Docker.",
    url: "https://www.meldcx.com/",
  },
  {
    id: "ustp-teaching",
    name: "University of Science and Technology of Southern Philippines",
    short: "Taught",
    area: "Cagayan de Oro",
    coordinates: [124.6566, 8.4855],
    period: "Aug - Dec 2026",
    role: "Part-time Faculty",
    organization: "USTP Cagayan de Oro · Department of Computer Science",
    detail:
      "Taught Fundamentals of Database Systems, lecture and lab, to 91 students alongside full-time development work. Advised 17 student teams building PostgreSQL apps for local businesses, reviewing their papers and code over several rounds before their final project presentations.",
    url: "https://www.ustp.edu.ph/cdeo/citc/cs-dept/",
  },
  {
    id: "house",
    name: "2nd Congressional District Office of Misamis Oriental - House of Representatives",
    pinLabel: "House of Representatives",
    short: "Developing",
    area: "Tagoloan, Misamis Oriental",
    coordinates: [124.7526363, 8.5333436],
    period: "Jun - Dec 2026",
    role: "Software Developer",
    organization: "2nd Congressional District Office of Misamis Oriental - House of Representatives",
    detail:
      "Got an internal mapping system handed to me a month shy of graduation and went straight to work: organizing project data from the House and DPWH, then improving and hardening the system as I learned it.",
    current: true,
  },
];
