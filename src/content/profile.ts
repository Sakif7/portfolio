import type { Profile } from "./types";

// From Sakif's CV (September 2026) and his answers on 2026-10-01.
export const profile: Profile = {
  name: "Saadman Sakif",
  shortName: "Sakif",
  handle: "Soundreaver",
  // A software developer by profession; games and 3D are his hobby (his
  // words, 2026-10-03).
  role: "Software developer",
  tagline:
    "Founder of Zenhcare and CTO at Spiber Med. In my spare time I make games and model in Blender.",
  availability: "Available for freelance projects and full-time roles.",
  location: "Chattogram, Bangladesh",
  email: "saadmansakif7@gmail.com",
  phones: [
    { label: "Bangladesh", display: "+880 1837 574124", tel: "+8801837574124" },
    { label: "UK", display: "+44 7342 135842", tel: "+447342135842" },
  ],
  description:
    "Saadman Sakif is a software developer in Chattogram, Bangladesh, the founder of Zenhcare and CTO at Spiber Med. In his spare time he makes games and models in Blender.",
  portrait: {
    src: "/images/about/portrait.webp",
    alt: "Sakif sitting on a wooden bench by a lake, looking at his phone",
    width: 1200,
    height: 1600,
  },
  // Professional first person (his choice, 2026-10-03): the work first, the
  // games and 3D last, as the hobby they are.
  bio: [
    "Most of my work since 2022 has been in health tech. I founded Zenhcare, where our team of 18 builds two products: a hospital management system that covers everything from the wards and theatres to the lab, pharmacy and billing, and Telimedo, a white-label telemedicine platform. I'm also CTO at Spiber Med, and before that I spent two and a half years as a senior developer at Phoenix Occupational Health in the UK.",
    "My part is usually the architecture and the hard technical decisions, turning a loose idea into a product, and keeping releases going out with tests and CI behind them. At the moment I'm working on Telimedo's mobile app and on applied AI, the subject of my MSc in Artificial Intelligence and Data Science at Keele.",
    "In my spare time I make games in Unity and C# and model in Blender, and lately real-time 3D for the web, which is what this site runs on.",
  ],
  experience: [
    {
      role: "Director and CTO",
      organization: "Spiber Med",
      location: "Dhaka, Bangladesh",
      start: "2026-06",
      summary:
        "Built and shipped the platform behind its five business lines, in English, Bangla and Japanese.",
    },
    {
      role: "Founder and CEO",
      organization: "Zenhcare",
      location: "Chattogram, Bangladesh",
      start: "2025-09",
      summary:
        "Lead a team of 18 building a multi-tenant hospital management system and Telimedo, a white-label telemedicine platform.",
    },
    {
      role: "Senior Software Developer",
      organization: "Phoenix Occupational Health",
      location: "Stoke-on-Trent, UK",
      start: "2022-11",
      end: "2025-05",
      summary:
        "Built the in-house and CRM applications in PHP and Laravel, and led the migration off the legacy systems.",
    },
    {
      role: "Software Engineer",
      organization: "Pacific Jeans",
      location: "Chattogram, Bangladesh",
      start: "2020-09",
      end: "2021-10",
      summary:
        "Full-stack developer and database analyst, on Oracle databases and internal .NET MVC applications.",
    },
  ],
  education: [
    {
      degree: "MSc Artificial Intelligence and Data Science",
      institution: "Keele University, UK",
      start: "2021-09",
      end: "2022-10",
      note: "Distinction",
    },
    {
      degree: "BSc Computer Science and Engineering",
      institution: "Chittagong Independent University",
      start: "2014-10",
      end: "2019-01",
    },
  ],
  awards: [
    {
      title: "NASA Space Apps Challenge, regional winner and global nominee",
      year: 2016,
      detail: "With Project Jade",
      url: "https://2016.spaceappschallenge.org/challenges/earth/aircheck/projects/project-jade",
    },
  ],
  resume: { src: "/Saadman_Sakif_CV.pdf", label: "CV (PDF)" },
  // From his bio and his CV, nothing more.
  services: [
    {
      title: "Architecture and the hard calls",
      body: "I set the architecture and make the hard technical decisions, as I did for Zenhcare's multi-tenant hospital system and the platform behind Spiber Med's five business lines.",
    },
    {
      title: "From idea to product",
      body: "I take a loose idea to a working product: storefronts and the admin behind them, a white-label telemedicine platform and its mobile app.",
    },
    {
      title: "Steady releases",
      body: "I keep releases going out with tests and CI behind them, and I led the migration off the legacy systems at Phoenix Occupational Health.",
    },
  ],
  capabilities: [
    {
      name: "Software",
      skills: [
        "PHP and Laravel",
        "C# and .NET",
        "TypeScript",
        "Next.js and React",
        "Node.js and Express",
        "Svelte",
        "React Native and Expo",
        "Electron",
        "Python",
      ],
    },
    {
      name: "Data and delivery",
      skills: [
        "MySQL",
        "MSSQL",
        "Oracle",
        "PostgreSQL",
        "MongoDB",
        "AWS",
        "Docker",
        "Linux servers",
        "GitHub Actions",
        "Vitest and Playwright",
      ],
    },
    {
      name: "Games, 3D and AI",
      skills: [
        "Unity and C#",
        "Game AI and pathfinding",
        "Blender",
        "Three.js",
        "React Three Fiber",
        "OpenCV",
        "Machine learning in Python",
      ],
    },
  ],
  socials: [
    { label: "GitHub", url: "https://github.com/Soundreaver" },
    {
      label: "LinkedIn",
      url: "https://www.linkedin.com/in/saadman-sakif-19b088140",
    },
  ],
};
