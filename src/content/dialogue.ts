import type { Dialogue, DialogueId } from "./types";

// What signs and Sakif say in the world, a page at a time. Sakif's intro is
// his approved bio (2026-10-01), cut into pages for the dialogue box.
export const dialogues: Record<DialogueId, Dialogue> = {
  intro: {
    speaker: "Sakif",
    portrait: true,
    pages: [
      "I'm Sakif. I started programming by tinkering on my own, and since 2022 most of my work has been in health tech.",
      "I founded Zenhcare, where our team of 18 builds a hospital management system, and Telimedo, a white-label telemedicine platform. I'm also CTO at Spiber Med.",
      "Before that I spent two and a half years as a senior developer at Phoenix Occupational Health in the UK.",
      "Outside of that I make games in Unity and model in Blender. Lately I've been bringing real-time 3D to the web, which is what this island runs on.",
      "My work is on the quest board in the plaza. The menu has it too.",
    ],
  },
  signpost: {
    speaker: "Signpost",
    portrait: false,
    pages: [
      "Ahead: the plaza and the quest board.",
      "Right, past the gate: the training yard. Cut what you like. It grows back.",
      "Across the plaza, the steps climb to the shrine. Ring its bell to get in touch.",
    ],
  },
  // From his approved About text.
  teahouse: {
    speaker: "Sakif",
    portrait: true,
    pages: [
      "Right now I'm working on Telimedo's mobile app, and on applied AI, which I've kept up since my MSc in Artificial Intelligence and Data Science at Keele.",
      "People usually come to me for the architecture and the hard technical calls, for turning a loose idea into a product, and for keeping releases going out with tests and CI behind them.",
      "I'm available for freelance projects and full-time roles. Ring the shrine's bell, up the steps, to get in touch.",
    ],
  },
  zangetsu: {
    speaker: "Sakif",
    portrait: true,
    pages: [
      "Zangetsu, Ichigo's sword from Bleach. I modeled it in Blender, and my render of it is inside the armory.",
    ],
  },
  "dragon-slayer": {
    speaker: "Sakif",
    portrait: true,
    pages: [
      "The Dragonslayer, Guts's sword from Berserk. I modeled it in Blender, and my render of it is inside the armory.",
    ],
  },
};
