import type { Project } from "./types";

// Selected work first, in order; then the index. Case-study copy describes
// what the code shows, which isn't always what a CV or marketing page says.
export const projects: Project[] = [
  {
    slug: "zenhcare",
    title: "Zenhcare",
    category: "web",
    summary:
      "A multi-tenant hospital management system, from the wards and theatre to the lab, pharmacy and billing.",
    description:
      "Hospitals, telemedicine centres and private-practice doctors each run as their own tenant on one platform, with their own document numbering, prices and permissions, and patients are handled whether or not they have an account. It covers 55 modules across outpatients, inpatients, theatre, lab, pharmacy, stores, billing, finance and HR, with a web app, a mobile app and video consultations.",
    stack: [
      "React",
      "Express",
      "MongoDB",
      "React Native",
      "Socket.IO",
      "Redis",
    ],
    cover: {
      src: "/images/projects/zenhcare.webp",
      alt: "Zenhcare's homepage, with the hospital dashboard and the patient app on a phone",
      width: 1900,
      height: 1080,
    },
    links: [{ kind: "live", url: "https://zenhcare.com" }],
    featured: true,
    status: "live",
    organization: "Zenhcare",
    year: 2025,
    role: "Founder and CEO; set the architecture",
  },
  {
    slug: "telimedo",
    title: "Telimedo",
    category: "web",
    summary:
      "White-label telemedicine: clinics and employers run their own branded service from one multi-tenant codebase.",
    description:
      "Each clinic or employer gets its own branded telehealth service on its own subdomain, from a single codebase and database. Branding is applied at runtime, every query is scoped to its tenant, and a cross-tenant test suite has to pass before release. Video consultations run on LiveKit's headless client, so patients only ever see the clinic's brand. The marketing site tells the story in 3D with Telimedo's mascot, built in Blender with 14 animation clips.",
    stack: ["React", "Express", "MongoDB", "LiveKit", "Next.js", "three.js"],
    links: [],
    featured: true,
    status: "in-progress",
    organization: "Zenhcare",
    role: "Founder",
  },
  {
    slug: "spiber-med",
    title: "Spiber Med",
    category: "web",
    summary:
      "One platform for Spiber Med's storefronts and back office, in English, Bangla and Japanese.",
    description:
      "Spiber Med sells medical equipment, runs a multi-vendor marketplace, sells hospital software, trains medical staff and arranges treatment abroad. I built the platform behind all of it: the public storefronts, and an admin where staff run the catalogues, pricing, pages, stock, sales paperwork, HR and mail without a developer.",
    stack: [
      "Next.js",
      "MongoDB",
      "next-intl",
      "TipTap",
      "Vitest",
      "Playwright",
    ],
    cover: {
      src: "/images/projects/spiber-med.webp",
      alt: "The Spiber Med homepage, with tiles for medical equipment, hospital software, training, an online shop, medical tourism and health products",
      width: 1900,
      height: 1080,
    },
    links: [{ kind: "live", url: "https://spibermed.com" }],
    featured: true,
    status: "live",
    organization: "Spiber Med",
    year: 2026,
    role: "Director and CTO",
  },
  {
    slug: "crown-and-capture",
    title: "Crown and Capture",
    category: "game",
    summary:
      "Chess with RPG mechanics: pieces carry health, mana and special abilities.",
    description:
      "A unique twist on the classic game of chess, Crown and Capture introduces RPG elements to the board.",
    stack: ["Next.js", "React", "TypeScript", "Zustand", "Three.js"],
    cover: {
      src: "/images/projects/crown-and-capture.webp",
      alt: "Crown and Capture start screen with the Classic, Blitz, Campaign and Practice game modes",
      width: 2560,
      height: 1298,
    },
    links: [{ kind: "live", url: "https://crown-capture.vercel.app/" }],
    featured: false,
    status: "live",
  },
  {
    slug: "visualite",
    title: "Visualite",
    category: "web",
    summary:
      "Data visualization platform for turning raw data into customizable charts.",
    description:
      "An interactive data visualization platform that transforms raw data into insightful charts and graphs. Built with React, it offers a user-friendly interface for creating and customizing various visualizations, making complex data more accessible and understandable.",
    stack: ["React", "TypeScript", "Express"],
    cover: {
      src: "/images/projects/visualite.webp",
      alt: "Screenshot of the Visualite chart builder",
      width: 2560,
      height: 1297,
    },
    links: [{ kind: "live", url: "https://visualite.vercel.app/" }],
    featured: false,
    status: "live",
  },
  {
    slug: "table-tennis-opencv",
    title: "Table Tennis with OpenCV",
    category: "game",
    summary:
      "Table tennis played with your fingers, tracked in real time by OpenCV.",
    description:
      "A personal project demonstrating the application of computer vision in interactive gaming. This table tennis game utilizes OpenCV to capture and interpret real-time finger movements, translating them into paddle controls. The project highlights a practical use case for object detection and motion tracking in a simple, yet engaging, user interface.",
    stack: ["Unity", "C#", "OpenCV", "Python"],
    cover: {
      src: "/images/projects/table-tennis-opencv.webp",
      alt: "Screenshot of the table tennis game controlled by hand tracking",
      width: 1875,
      height: 960,
    },
    links: [{ kind: "video", url: "https://youtu.be/xhTgTIPRL_w" }],
    featured: false,
    status: "live",
  },
  {
    slug: "3d-model-viewer",
    title: "3D Model Viewer",
    category: "web",
    summary: "Web viewer for 3D models, with files stored on Cloudflare R2.",
    description: "A project for viewing 3D models.",
    stack: ["React", "TypeScript", "Express", "Cloudflare R2", "Three.js"],
    cover: {
      src: "/images/projects/3d-model-viewer.webp",
      alt: "Screenshot of the 3D model viewer",
      width: 1681,
      height: 1165,
    },
    links: [{ kind: "live", url: "https://model-showcase-sigma.vercel.app" }],
    featured: false,
    status: "live",
  },
  {
    slug: "medical-document-extractor",
    title: "Medical Document Extractor",
    category: "web",
    summary:
      "Pulls key details out of unstructured medical documents to cut manual data entry.",
    description:
      "An intelligent document processing tool designed to extract key information from medical documents. Leveraging Next.js, it streamlines the process of data entry by automatically identifying and pulling relevant details from unstructured text, improving efficiency and accuracy.",
    stack: ["Next.js", "React", "TypeScript"],
    cover: {
      src: "/images/projects/medical-document-extractor.webp",
      alt: "Screenshot of the Medical Document Extractor",
      width: 1617,
      height: 790,
    },
    links: [
      {
        kind: "live",
        url: "https://soundreaver.github.io/MedDocExtractor/",
      },
    ],
    featured: false,
    status: "live",
  },
  {
    slug: "market-watch-lite",
    title: "Market Watch Lite",
    category: "web",
    summary:
      "Crypto dashboard with live prices, charts and AI analysis of candlestick patterns.",
    description:
      "Tracks cryptocurrency prices in real time with interactive charts. Ask about a candle and it sends the chart data, with recent news from CryptoCompare as context, to Google's Gemini for an analysis.",
    stack: ["Next.js", "TanStack Query", "lightweight-charts", "Gemini API"],
    cover: {
      src: "/images/projects/market-watch-lite.webp",
      alt: "Screenshot of the Market Watch Lite dashboard",
      width: 2560,
      height: 1310,
    },
    links: [
      { kind: "live", url: "https://market-watch-lite.vercel.app/" },
      { kind: "repo", url: "https://github.com/Soundreaver/MarketWatchLite" },
    ],
    featured: false,
    status: "live",
  },
  {
    slug: "tyrian-tracker",
    title: "Tyrian Tracker",
    category: "web",
    summary:
      "Guild Wars 2 dashboard that shows your account stats from the official API.",
    description:
      "A dashboard for the game Guild Wars 2 where a user can input their official API and view their stats. This is still a work in progress",
    stack: ["React", "TypeScript", "Express"],
    cover: {
      src: "/images/projects/tyrian-tracker.webp",
      alt: "Screenshot of the Tyrian Tracker dashboard",
      width: 2560,
      height: 1313,
    },
    links: [{ kind: "live", url: "https://tyrian-tracker-omega.vercel.app" }],
    featured: false,
    status: "in-progress",
  },
  {
    slug: "medical-billing-tracker",
    title: "Medical Billing Tracker",
    category: "software",
    summary: "Billing tracker built for a medical client.",
    description:
      "A project for tracking medical billing for a client. It's a work in progress and not live but you can set it up yourself from the github repo.",
    stack: ["React", "TypeScript", "Express", "PostgreSQL", "Supabase"],
    cover: {
      src: "/images/projects/medical-billing-tracker.webp",
      alt: "Screenshot of the Medical Billing Tracker",
      width: 2560,
      height: 1295,
    },
    links: [
      {
        kind: "repo",
        url: "https://github.com/Soundreaver/MedicalBillingTracker",
      },
    ],
    featured: false,
    status: "in-progress",
  },
  {
    slug: "budget-tracker",
    title: "Budget Tracker",
    category: "mobile",
    summary:
      "Expo app for tracking expenses, budgets and savings goals, with biometric lock.",
    description:
      "A comprehensive React Native budget tracking application built with Expo, designed to help users manage their finances, track expenses, set budgets, and achieve savings goals. Features include transaction management, budget planning, statistics & analytics, savings goals, and biometric authentication.",
    stack: ["React Native", "TypeScript", "Expo", "SQLite", "Zustand"],
    cover: {
      src: "/images/projects/budget-tracker.webp",
      alt: "Screenshot of the Budget Tracker app",
      width: 487,
      height: 423,
    },
    links: [
      { kind: "repo", url: "https://github.com/Soundreaver/BudgetTracker" },
    ],
    featured: false,
    status: "live",
  },
  {
    slug: "super-tic-tac-toe",
    title: "Super Tic Tac Toe",
    category: "game",
    summary: "Tic-tac-toe played on a 3×3 grid of tic-tac-toe boards.",
    description:
      "A game of super tic tac toe. The game board is a 3x3 grid, where each square contains a smaller, regular Tic-Tac-Toe board. The objective is to win three of these smaller boards in a row, column, or diagonal on the main grid.",
    stack: ["JavaScript", "HTML", "CSS"],
    cover: {
      src: "/images/projects/super-tic-tac-toe.webp",
      alt: "Super Tic Tac Toe board in play",
      width: 718,
      height: 654,
    },
    links: [
      { kind: "demo", url: "https://codepen.io/Soundreaver/pen/ExqPOYB" },
    ],
    featured: false,
    status: "live",
  },
  {
    slug: "zangetsu",
    title: "Zangetsu",
    category: "3d",
    summary: "Ichigo's sword from Bleach, modeled and rendered in Blender.",
    description: "Ichigo's sword from Bleach.",
    stack: ["Blender"],
    cover: {
      src: "/images/projects/zangetsu.webp",
      alt: "Render of Zangetsu, a black and silver blade wrapped in white cloth, standing in a rock at sea",
      width: 1920,
      height: 1080,
    },
    links: [],
    featured: false,
    status: "live",
  },
  {
    slug: "dragonslayer",
    title: "Dragonslayer",
    category: "3d",
    summary: "Guts's sword from Berserk, modeled and rendered in Blender.",
    description: "Guts's sword from Berserk.",
    stack: ["Blender"],
    cover: {
      src: "/images/projects/dragonslayer.webp",
      alt: "Render of the Dragonslayer greatsword lying on a wooden floor",
      width: 1920,
      height: 1080,
    },
    links: [],
    featured: false,
    status: "live",
  },
  {
    slug: "zenhousing",
    title: "Zenhousing",
    category: "web",
    summary:
      "Condo and tenant management for small landlords, condo boards and property managers.",
    description:
      "Leases, rent collection, maintenance requests and a tenant portal in one place, with payments through Stripe.",
    stack: ["Next.js", "Supabase", "Drizzle", "Stripe"],
    links: [],
    featured: false,
    status: "in-progress",
  },
  {
    slug: "pagecraft",
    title: "PageCraft",
    category: "web",
    summary: "Drag-and-drop website builder with a built-in code editor.",
    description:
      "Drag blocks onto a canvas to build a page, with a Monaco code editor alongside.",
    stack: ["Next.js", "dnd-kit", "Zustand", "Monaco Editor"],
    links: [
      { kind: "live", url: "https://page-craft-two.vercel.app" },
      { kind: "repo", url: "https://github.com/Soundreaver/PageCraft" },
    ],
    featured: false,
    status: "live",
  },
  {
    slug: "rubiks-cube-solver",
    title: "Rubik's Cube Solver",
    category: "web",
    summary:
      "A 3D Rubik's cube in the browser that solves itself and lists the moves.",
    description:
      "Turn the cube yourself, or run a solving algorithm and follow the moves it lists.",
    stack: ["Next.js", "React Three Fiber", "Three.js", "Zustand"],
    links: [{ kind: "repo", url: "https://github.com/Soundreaver/RubixAI" }],
    featured: false,
    status: "live",
  },
  // Client work below: generic titles, never the client's name.
  {
    slug: "ai-consultancy-site",
    title: "AI consultancy site",
    category: "web",
    summary:
      "Marketing site for an AI consultancy, with interactive 3D hero sections and a blog.",
    description:
      "A site for a firm that builds AI products and SaaS, with WebGL hero scenes and a blog.",
    stack: ["Next.js", "React Three Fiber", "GSAP", "Supabase"],
    links: [{ kind: "live", url: "https://synqlabs.vercel.app" }],
    featured: false,
    status: "live",
  },
  {
    slug: "image-consultancy-site",
    title: "Men's image consultancy site",
    category: "web",
    summary:
      "Landing site for a men's image consultancy, with a contact form and a blog the owner edits.",
    description:
      "A luxury landing site with a contact form, plus a small CMS for the blog and gallery built on Supabase and a Tiptap editor.",
    stack: ["Next.js", "Supabase", "Tiptap", "Tailwind CSS"],
    links: [{ kind: "live", url: "https://www.theambitiousgent.com" }],
    featured: false,
    status: "live",
  },
  {
    slug: "photographer-portfolio",
    title: "Photographer's portfolio",
    category: "web",
    summary:
      "Portfolio site for a photographer, with carousels and a contact form.",
    description:
      "Galleries in swipeable carousels and a contact form, for a working photographer.",
    stack: ["Next.js", "Embla Carousel", "React Hook Form", "Tailwind CSS"],
    links: [{ kind: "live", url: "https://riponbarua-portfolio.vercel.app" }],
    featured: false,
    status: "live",
  },
  {
    slug: "wedding-site",
    title: "Wedding site",
    category: "web",
    summary:
      "A wedding website you scroll through, with a sliding-door intro and a timeline of the events.",
    description:
      "Built for my own wedding: a sliding-door intro, the events in order, and the venue and time for each.",
    stack: ["Next.js", "Motion", "Lenis", "Tailwind CSS"],
    links: [],
    featured: false,
    status: "in-progress",
  },
];
