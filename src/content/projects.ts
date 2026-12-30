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
    built: {
      text: "Every hospital shares one database, and every row carries its hospital's id. The API takes the hospital from the user's own record, never from the login token, and refuses a request for anyone else's data.",
      numbers: [
        { label: "Modules", value: "55" },
        { label: "Data models", value: "127" },
        { label: "Routes audited", value: "454" },
      ],
    },
    featured: true,
    status: "live",
    organization: "Zenhcare",
    year: 2025,
    role: "Founder and CEO, architecture",
    // From the code (read only), not the marketing site: it claims AI and
    // dosage checks that don't exist, and the CI never runs, so neither is
    // claimed here.
    caseStudy: {
      team: "18 people",
      blocks: [
        {
          type: "text",
          heading: "What it does",
          paragraphs: [
            "Zenhcare runs a hospital's departments: outpatients and admissions, theatre, the lab, the pharmacy and stores, billing, finance and HR. That's 55 modules, with a web app, a mobile app and video consultations.",
            "Hospitals, telemedicine centres and private-practice doctors each run as their own tenant on one platform. Each sets its own document numbering, prices and permissions, and the system handles patients with or without an account.",
          ],
        },
        {
          type: "text",
          heading: "One database for every hospital",
          paragraphs: [
            "All the hospitals share one database, and every row carries its hospital's id. The API takes the hospital from the user's stored record, never from their login token, and answers a request for any other hospital's data with a 403.",
            "A module guard sits on top. It checks what the hospital's plan and add-ons include, refuses when it can't tell, and logs every refusal. Permissions come from about 156 keys that each hospital can override or group into its own roles. Prices work the same way, as a shared catalogue with each hospital's prices laid over it.",
          ],
        },
        {
          type: "graph",
          heading: "How a request travels",
          steps: [
            {
              title: "Web and mobile apps",
              detail: "React 19 on the web, Expo and React Native on phones",
            },
            {
              title: "API",
              detail: "Express 5, running as a pm2 cluster",
              aside: {
                title: "Socket.IO and Redis",
                detail:
                  "A room per appointment for video consultations, shared across the cluster",
              },
            },
            {
              title: "Which hospital?",
              detail: "Taken from the user's record, never from the token",
            },
            {
              title: "Does the plan include it?",
              detail:
                "The module guard checks the plan and add-ons, and refuses when unsure",
            },
            {
              title: "May this user do it?",
              detail: "About 156 permission keys and custom roles",
            },
            {
              title: "Services",
              detail: "70 services and 18 scheduled jobs",
              aside: {
                title: "Adapters",
                detail:
                  "Payments (Stripe, SSLCommerz, cash), SMS, email, push notifications and PDFs",
              },
            },
            {
              title: "MongoDB Atlas",
              detail: "One database, with the hospital's id on every row",
            },
          ],
        },
        {
          type: "notes",
          heading: "The hard parts",
          items: [
            {
              title: "Document numbers",
              body: "Each hospital sets its own numbering templates, such as {HOSP}/{FY}/{SEQ:5}, for 12 kinds of document. Atomic counters reset in the hospital's own timezone and fiscal year, and a unique index rules out duplicates. An invoice isn't saved if it can't get a number, and changing a format never renumbers old records.",
            },
            {
              title: "Patients with and without accounts",
              body: "Some patients log in; others exist only in a hospital's records. One identity service resolves both, and 43 files use it.",
            },
            {
              title: "Doctors' shares",
              body: "Doctors are paid by salary, rent, commission or duty shift, with separate shares for consultations, lab referrals, theatre, inpatient stays and registration. One engine works all of it out. Its ledger can be rerun without paying anyone twice, and one theatre invoice can pay several doctors. Shares come off before tax and leave medicines out, and a combined bill splits one payment back across its invoices.",
            },
            {
              title: "Prescriptions and drug data",
              body: "Prescriptions have nine sections, and the outpatient and discharge screens share the same editors. The drug list is Bangladesh's medex dataset: 21,714 brands and 1,711 generics. Its import can run again at any time. It hashes each row to skip what hasn't changed, cleans out the HTML, and matches brands to generics by name, since the source has no shared key.",
            },
            {
              title: "Security",
              body: "The audit log covers 454 routes, and a filter strips MongoDB operators from every request. Twenty test files check for security regressions.",
            },
          ],
        },
        {
          type: "facts",
          heading: "In numbers",
          items: [
            { label: "Modules", value: "55" },
            { label: "Data models", value: "127" },
            { label: "Route handlers", value: "About 990" },
            {
              label: "Screens",
              value: "168 web pages and 41 mobile screens",
            },
            {
              label: "Tests",
              value:
                "About 810 Jest tests in 111 files, plus 12 Playwright files",
            },
            {
              label: "Commits",
              value: "257 by 6 people, from September 2025 to September 2026",
            },
            { label: "Currencies", value: "BDT, USD, EUR and GBP" },
            { label: "SMS", value: "In English and Bengali" },
          ],
        },
      ],
    },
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
    // Until there are product screens to show: the mascot, as the marketing
    // site has him (the render Sakif approved for the 3D page).
    cover: {
      src: "/images/projects/telimedo-buddy.webp",
      alt: "Telimedo's mascot waving: a rounded white head with a smiling screen for a face, a white coat over teal scrubs, and coral shoes",
      width: 1920,
      height: 1080,
    },
    links: [],
    built: {
      text: "One codebase and one database serve every clinic. Branding is applied at runtime, every query is scoped to its tenant, and a cross-tenant test suite has to pass before a release. Video runs on LiveKit's headless client, so patients only ever see the clinic's brand.",
      numbers: [],
    },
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
      "Spiber Med sells medical equipment, runs a multi-vendor marketplace, sells hospital software, trains medical staff and arranges treatment abroad. As CTO I designed and shipped the platform behind all of it: the public storefronts, and an admin where staff run the catalogues, pricing, pages, stock, sales paperwork, HR and mail without a developer.",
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
    built: {
      text: "The shop and the sales desk draw on the same stock. An order only goes through if enough is left, checked in the same write, so two people can't both buy the last one.",
      numbers: [
        { label: "Pages", value: "196" },
        { label: "API routes", value: "256" },
        { label: "Data models", value: "66" },
      ],
    },
    featured: true,
    status: "live",
    organization: "Spiber Med",
    year: 2026,
    role: "Director and CTO",
    // From the code (read only). The CI ran for three days and the tests
    // left git with it, and staff permissions are global, so neither CI,
    // tests nor per-division staff access is claimed here.
    caseStudy: {
      blocks: [
        {
          type: "text",
          heading: "What it does",
          paragraphs: [
            "Spiber Med sells medical equipment, runs a marketplace for other sellers, sells hospital software, trains medical staff and arranges treatment abroad. Each of those has a storefront on spibermed.com: Medtrade, Spiber Kart, Digihealth, MedAcademy and Tourism, with Health Corner still to open.",
            "Behind them is one admin, where staff run the catalogues, prices, pages, stock, sales paperwork, HR and the company's mail without a developer. Sellers on Spiber Kart get a small dashboard of their own, and their listings wait for approval before they go up. All of it works in English, Bangla and Japanese.",
          ],
        },
        {
          type: "graph",
          heading: "How a request travels",
          steps: [
            {
              title: "Pages",
              detail:
                "Storefronts, the admin and the sellers' dashboard on Next.js 16",
            },
            {
              title: "API routes",
              detail: "256 of them, each input checked by a Zod schema",
              aside: {
                title: "Sessions",
                detail:
                  "Signed tokens in httpOnly cookies, which an admin can revoke",
              },
            },
            {
              title: "Services",
              detail: "The business rules, kept out of the routes",
              aside: {
                title: "Documents and mail",
                detail: "PDFs from headless Chromium, mail over IMAP",
              },
            },
            {
              title: "Repositories",
              detail: "The only code that talks to the database",
            },
            {
              title: "MongoDB",
              detail: "66 models through Mongoose",
            },
          ],
        },
        {
          type: "notes",
          heading: "The hard parts",
          items: [
            {
              title: "Stock that can't be oversold",
              body: "Online orders and the sales desk draw on the same stock. A change only goes through if enough unreserved stock is left, checked in the same write, so two orders can't both take the last unit, and no database transaction is needed. Every change also adds a row to an append-only ledger. A sales order reserves its stock when it's invoiced and writes it off when the delivery note goes out.",
            },
            {
              title: "Paperwork as data",
              body: "Sales paperwork prints from block-based templates stored as data. Publishing a template freezes that version, so a reprint comes out exactly like the original.",
            },
            {
              title: "A word processor in the admin",
              body: "Staff write documents in a TipTap editor laid out as A4 pages, with comments, e-signatures, and Word import and export. The PDFs come from headless Chromium, because react-pdf set Bangla text incorrectly.",
            },
            {
              title: "The company's mail",
              body: "The admin has its own mail client. It reads the mailboxes over IMAP through a Dovecot master account and streams new mail to the browser as it arrives. The stream is padded: without that, Traefik's gzip held the updates back until enough had piled up.",
            },
            {
              title: "Three languages",
              body: "Content fields hold English, Bangla and Japanese, and fall back to English where a translation is missing. The interface has 1,950 strings in each language.",
            },
            {
              title: "A vault for private files",
              body: "Private documents are stored encrypted, with AES-256-GCM.",
            },
          ],
        },
        {
          type: "facts",
          heading: "In numbers",
          items: [
            {
              label: "Pages",
              value: "196: 83 public, 105 in the admin, 7 for sellers",
            },
            { label: "API routes", value: "256" },
            { label: "Data models", value: "66" },
            { label: "Code", value: "About 187,000 lines of TypeScript" },
            { label: "Commits", value: "126, from May to September 2026" },
            { label: "Languages", value: "English, Bangla and Japanese" },
          ],
        },
      ],
    },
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
      focus: 49,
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
      focus: 30,
    },
    links: [],
    featured: false,
    status: "live",
  },
  {
    slug: "crimson-katana",
    title: "Crimson katana",
    category: "3d",
    summary: "My own sword: clear red glass with its machinery inside.",
    description:
      "My own sword. The blade is clear red, and you can see the machinery inside it.",
    stack: ["Blender"],
    cover: {
      src: "/images/projects/crimson-katana.webp",
      alt: "Render of a katana with a clear red blade standing in a rock at the edge of a lake, a full moon behind it, its black scabbard lying at its foot",
      width: 2560,
      height: 1440,
      focus: 51,
      level: 24,
    },
    links: [],
    featured: false,
    status: "live",
  },
  {
    slug: "telimedo-buddy",
    title: "Telimedo buddy",
    category: "3d",
    summary: "Telimedo's mascot, built in Blender with 14 animation clips.",
    description: "Telimedo's mascot, with 14 animation clips.",
    stack: ["Blender"],
    // Rendered from his file in its own studio and Wave pose (2026-10-03,
    // approved by Sakif).
    cover: {
      src: "/images/projects/telimedo-buddy.webp",
      alt: "Render of Telimedo's mascot waving: a rounded white head with a smiling screen for a face, a white coat over teal scrubs, and coral shoes",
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
      "The site for my own wedding: a sliding-door intro, the events in order, and the venue and time for each.",
    stack: ["Next.js", "Motion", "Lenis", "Tailwind CSS"],
    links: [],
    featured: false,
    status: "in-progress",
  },
];
