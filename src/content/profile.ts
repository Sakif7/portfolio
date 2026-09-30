import type { Profile } from "./types";

export const profile: Profile = {
  name: "Saadman Sakif",
  shortName: "Sakif",
  handle: "Soundreaver",
  role: "Software and game developer",
  tagline: "Software and game developer. I also make the 3D.",
  availability: "Available for freelance projects and full-time roles.",
  location: "Chittagong, Bangladesh",
  email: "saadmansakif7@gmail.com",
  phone: { display: "+880 1837-574124", tel: "+8801837574124" },
  description:
    "Saadman Sakif is a software and game developer in Chittagong, Bangladesh. He builds web apps and games, and models the 3D for them in Blender.",
  portrait: {
    src: "/images/about/portrait.webp",
    alt: "Sakif sitting on a wooden bench by a lake, looking at his phone",
    width: 1200,
    height: 1600,
  },
  // Copy from the old site, kept verbatim until it is rewritten.
  bio: [
    "I'm a passionate software developer with a deep love for creating robust, scalable applications and immersive gaming experiences. With expertise in multiple programming languages and frameworks, I build solutions that combine technical excellence with creative problem-solving.",
    "I build enterprise solutions using PHP, Laravel, .Net, React, and Python, with a focus on Next.js. In my free time, I create engaging games with Unity and C#.",
  ],
  capabilities: [
    {
      name: "Software",
      skills: [
        "React",
        "Next.js",
        "TypeScript",
        "Node.js",
        "Express",
        "PHP / Laravel",
        ".NET",
        "Python",
        "PostgreSQL",
        "Supabase",
        "React Native / Expo",
      ],
    },
    {
      name: "Games and 3D",
      skills: [
        "Unity",
        "C#",
        "Three.js",
        "Blender",
        "Shader programming",
        "Game design",
        "OpenCV",
      ],
    },
    {
      name: "Tools",
      skills: ["Git", "Docker", "AWS", "Figma", "Jira"],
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
