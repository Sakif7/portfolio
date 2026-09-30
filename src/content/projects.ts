import type { Project } from "./types";

// Ported from the old portfolio. `featured` is a first pass and years/roles
// are unknown until filled in.
export const projects: Project[] = [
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
    featured: true,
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
    featured: true,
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
    featured: true,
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
      "Lightweight crypto dashboard with real-time prices and market data.",
    description:
      "A lightweight cryptocurrency dashboard providing real-time price tracking and market data. Developed with Next.js, it offers a clean and simple interface for monitoring the volatile crypto market, helping users stay informed with up-to-the-minute information.",
    stack: ["Next.js", "React", "TypeScript"],
    cover: {
      src: "/images/projects/market-watch-lite.webp",
      alt: "Screenshot of the Market Watch Lite dashboard",
      width: 2560,
      height: 1310,
    },
    links: [{ kind: "live", url: "https://market-watch-lite.vercel.app/" }],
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
];
