import type { RenderFrame, RenderSet, WallItem, WallRow } from "./types";

const at = (file: string) => `/images/renders/${file}.webp`;
/** Across the whole page. */
const wide = (file: string, name: string, alt: string): RenderFrame => ({
  src: at(file),
  name,
  alt,
  width: 2560,
  height: 1440,
});
/** Something long and low, such as a sword. */
const strip = (file: string, name: string, alt: string): RenderFrame => ({
  ...wide(file, name, alt),
  height: 1000,
});
/** One figure among others. */
const figure = (file: string, name: string, alt: string): RenderFrame => ({
  src: at(file),
  name,
  alt,
  width: 1200,
  height: 1500,
});

// What stands, walks and fights in the garden. The figures and machines are
// rendered in Blender; the places are pictures of the garden as it runs.
export const renders: RenderSet[] = [
  {
    title: "The places",
    line: "A house by a pond with a workshop, a hall underground, a dojo on the hill, a lake at night and a festival street. These pictures come straight from the garden as it runs in the browser.",
    rows: [
      [
        wide(
          "over-the-garden",
          "Over the garden",
          "The garden from the air in morning haze: the house and the workshop between cherry trees, the lake with its great gate behind them",
        ),
      ],
      [
        wide(
          "house-in-the-evening",
          "The house in the evening",
          "The house behind the pond at dusk, its paper windows lit, with lanterns floating on the water",
        ),
        wide(
          "workshop",
          "The workshop",
          "Inside the workshop: a forge, gears and a copper boiler on wooden walls",
        ),
      ],
      [
        wide(
          "the-hall",
          "The hall",
          "The hall under the workshop: Kuro-Oni on its platform before a round window, between red lamps",
        ),
      ],
      [
        wide(
          "dojo",
          "The dojo",
          "The dojo on the hill at sunset, with a wooden terrace and a cherry tree",
        ),
        wide(
          "lake",
          "The lake",
          "The lake by night, with stone lanterns and a great gate standing in the water",
        ),
      ],
      [
        wide(
          "festival",
          "The festival",
          "The festival at night: a drum tower under strings of paper lanterns, people in kimonos dancing round it",
        ),
        wide(
          "market",
          "The night market",
          "The street of the night market: stalls, banners and lanterns, mirrored in the wet paving",
        ),
      ],
    ],
  },
  {
    title: "The lab",
    line: "Under the workshop, behind the lift: a dock where the suits wait in glass, and machines that build machines.",
    rows: [
      [
        wide(
          "dock",
          "The dock",
          "A round hall underground: four suits in glass cases round a lit platform, robot arms folded under the ceiling, a red reactor at the back",
        ),
      ],
      [
        wide(
          "robot-arms",
          "Robot arms",
          "Two red robot arms weld a small samurai machine together behind a railing",
        ),
        wide(
          "table-of-light",
          "The table of light",
          "A round table draws Kuro-Oni in red lines of light; model kits stand in the cabinet behind it",
        ),
      ],
      [
        wide(
          "desk",
          "The desk",
          "A desk with three screens: a wire drawing of Kuro-Oni, lines of code, and the gauges of the lab",
        ),
        wide(
          "test-range",
          "The test range",
          "Sakif throws a red crescent of light down a shooting range, and the targets swing",
        ),
      ],
    ],
  },
  {
    title: "Sakif",
    line: "Me, in low poly, with a metal arm that opens into a cannon or folds out into a blade.",
    rows: [
      [
        wide(
          "cannon-braced",
          "The cannon",
          "Sakif fires his metal arm as a cannon, the arm straight and his other hand holding it down: a white and crimson beam",
        ),
      ],
      [
        figure(
          "palm",
          "The palm",
          "A blast of red light out of the palm of his metal hand",
        ),
        figure(
          "arm-blade",
          "The blade",
          "The metal arm folded out into a long curved blade, held before his face",
        ),
        figure(
          "both-blades",
          "Both blades",
          "Standing with the red sword in his right hand and the blade of his metal arm on the left",
        ),
        figure(
          "cloak",
          "The cloak",
          "In a torn black cloak with its hood up, a mask over his mouth",
        ),
      ],
    ],
  },
  {
    title: "Four suits",
    line: "Each is a whole set, with its own arms and legs, its own way to fly and a cannon of its own. At the dock they form on him out of splinters.",
    rows: [
      [
        wide(
          "power-up",
          "Powering up",
          "Sakif low in his iai stance on the platform: red splinters run over his arms and legs and lock into armour, robot hands above him",
        ),
      ],
      [
        figure(
          "set-oni",
          "Kuro-Oni",
          "In the air before a pale moon, in white, black and red armour with claws for feet, a broad cleaver on his shoulder",
        ),
        figure(
          "set-wings",
          "Knife wings",
          "In flight with two great wings made of black blades, a sword like a spine in his hand",
        ),
        figure(
          "set-jet",
          "Jet",
          "Hovering on swept black wings, a long curved sabre in both hands",
        ),
        figure(
          "set-halo",
          "Halo of blades",
          "Hovering with six long blades round him like a halo, scales on his arms and legs, an open frame of a sword in his hand",
        ),
      ],
    ],
  },
  {
    title: "The swords",
    line: "His katana has a clear red blade with its machinery showing. With a suit on, it grows into one of the four big ones.",
    rows: [
      [
        strip(
          "katana",
          "The katana",
          "A katana with a translucent red blade, small machine parts inside it, and its black scabbard below",
        ),
      ],
      [
        wide(
          "four-swords",
          "Long sabre, frame blade, spine blade, cleaver",
          "Four swords almost as long as a man, one above the other: a curved sabre, an open frame, a row of vertebrae and a broad cleaver",
        ),
      ],
    ],
  },
  {
    title: "The mask",
    line: "Four designs for a mask that grows out of the collar in splinters. The first one is in the garden.",
    rows: [
      [
        figure(
          "mask-fang",
          "Fang",
          "A black faceted mask over nose and mouth, with a line of red light that has two fangs",
        ),
        figure(
          "mask-tusk",
          "Tusk",
          "A mask with one jagged red line across it, rising to a point in the middle",
        ),
        figure(
          "mask-blades",
          "Blades",
          "A mask made of long plates, with two red lines across it",
        ),
        figure(
          "mask-splinter",
          "Splinter",
          "A mask whose one side breaks into glowing splinters towards the ear",
        ),
      ],
    ],
  },
  {
    title: "Four armours",
    line: "The arms and legs that came before the suits. Crimson is what he still wears every day.",
    rows: [
      [
        figure(
          "armour-crimson",
          "Crimson",
          "The Crimson armour: a slim steel arm and shin plates with thin red lines",
        ),
        figure(
          "armour-blades",
          "Blades",
          "The Blades armour: the arm is made of long knives that fan out at the shoulder",
        ),
        figure(
          "armour-dragon",
          "Dragon",
          "The Dragon armour: scales and claws, with horns at the shoulder",
        ),
        figure(
          "armour-oni",
          "Oni",
          "The Oni armour: red glowing bands, with golden horns at shoulder and knee",
        ),
      ],
    ],
  },
  {
    title: "Kuro-Oni",
    line: "The war machine in the hall under the workshop. Its greatsword is also the sheath of a katana.",
    rows: [
      [
        wide(
          "kuro-oni",
          "Kuro-Oni",
          "A tall, lean black and white war machine with red lines, horns and a bladed tail, its katana drawn and the greatsword in the other hand",
        ),
      ],
      [
        figure(
          "kuro-oni-rest",
          "At rest",
          "Kuro-Oni standing, the tip of its greatsword on the ground",
        ),
        figure(
          "kuro-oni-cannons",
          "Cannons out",
          "Kuro-Oni crouching, two long cannons folded forward over its shoulders",
        ),
        figure(
          "kuro-oni-head",
          "Up close",
          "The head of Kuro-Oni: two red horns, narrow eyes and a white crest",
        ),
      ],
      [
        wide(
          "kuro-oni-lake",
          "On the lake",
          "Kuro-Oni from behind, wading through the lake at night towards the great gate, its greatsword on its shoulder, the moon above",
        ),
      ],
      [
        strip(
          "kuro-oni-blades",
          "Greatsword and katana",
          "A greatsword full of machinery, and below it the katana that sits inside",
        ),
      ],
    ],
  },
  {
    title: "Six machines",
    line: "Model kits on the workbench, opponents in the dojo.",
    rows: [
      [
        figure(
          "kite",
          "Kite",
          "A white and red machine with two tall fins on its back and a rifle",
        ),
        figure(
          "bastion",
          "Bastion",
          "A heavy green and sand machine with a cannon over its shoulder and a shield",
        ),
        figure(
          "mantis",
          "Mantis",
          "A slim purple machine with long horns and green blades at its wrists",
        ),
        figure(
          "ronin",
          "Ronin",
          "A machine in blue and red samurai armour with golden antlers and two swords",
        ),
        figure(
          "barrage",
          "Barrage",
          "A yellow and grey machine with a gun with many barrels in each hand",
        ),
        figure(
          "wraith",
          "Wraith",
          "A dark green machine with glowing cyan blades on its arms and legs",
        ),
      ],
    ],
  },
  {
    title: "The gate bearer",
    line: "A giant at the bottom of the lake: old bones grown together with sunken wrecks, the beam of a gate for horns and a red lantern for a heart.",
    rows: [
      [
        wide(
          "gate-bearer",
          "The gate bearer",
          "A skeleton as tall as a tower rises out of the lake at night, the beam of a red gate as its horns, an anchor flying on its chain. Kuro-Oni stands before it and reaches up to its hips",
        ),
      ],
      [
        figure(
          "gate-bearer-front",
          "From the front",
          "The gate bearer from the front: a dragon's skull under curved red horns, a black sail with a red sun on its back, a rope across its ribs",
        ),
        figure(
          "gate-bearer-side",
          "From the side",
          "The gate bearer from the side: long jaws, red light between its ribs, one great hand of bone reaching down",
        ),
        figure(
          "gate-bearer-head",
          "Its head",
          "The skull of the gate bearer up close, with narrow yellow eyes and open jaws",
        ),
      ],
    ],
  },
  {
    title: "Two more giants",
    line: "Made for the same lake: one that fishes with a light, and one that was a swordsman.",
    rows: [
      [
        wide(
          "lure",
          "The lure",
          "A long skull with open jaws lies on the water, a glowing paper lantern hangs before it from a pole; Kuro-Oni raises its greatsword",
        ),
        wide(
          "drowned-ronin",
          "The drowned ronin",
          "A giant skeleton under a pagoda roof, one hand on the grip of a sword longer than the gate is wide",
        ),
      ],
      [
        figure(
          "lure-front",
          "On four arms",
          "The lure crawls on four arms of bone, a lit ship on its back",
        ),
        figure(
          "lure-head",
          "Its jaws",
          "The skull of the lure up close, the red lantern behind its ribs",
        ),
        figure(
          "drowned-ronin-front",
          "About to draw",
          "The drowned ronin bends over its sheathed sword, with black and red cloth hanging from its shoulders",
        ),
        figure(
          "drowned-ronin-head",
          "Under the roof",
          "The skull of the drowned ronin under the tiles of its pagoda roof",
        ),
      ],
    ],
  },
];

/** A picture from the sets above, by its file. */
function show(
  file: string,
  title: string,
  line: string,
  crop: Pick<WallItem, "at" | "wide"> = {},
): WallItem {
  const frame = renders
    .flatMap((set) => set.rows.flat())
    .find((f) => f.src === at(file));
  if (!frame) throw new Error(`No render called ${file}`);
  return { frame, title, line, ...crop };
}
/** The same, with its figure cut free of the background. */
const step = (
  file: string,
  figure: string,
  width: number,
  height: number,
  title: string,
  line: string,
): WallItem => ({
  ...show(file, title, line),
  figure: { src: at(`figures/${figure}`), width, height },
});

// What the front page shows of all this. The rest is at /3d.
export const wall: WallRow[] = [
  {
    kind: "giant",
    items: [
      step(
        "kuro-oni",
        "kuro-oni",
        2053,
        1240,
        "Kuro-Oni",
        "My war machine. Its greatsword is the sheath of a katana.",
      ),
    ],
  },
  {
    kind: "line-up",
    items: [
      step(
        "set-wings",
        "suit-knife-wings",
        1060,
        1240,
        "Knife wings",
        "Two wings made of black blades.",
      ),
      step(
        "set-oni",
        "suit-kuro-oni",
        640,
        1202,
        "Kuro-Oni suit",
        "Claws for feet, a cleaver on the shoulder.",
      ),
      step(
        "set-jet",
        "suit-jet",
        972,
        1240,
        "Jet",
        "Swept wings and a long sabre.",
      ),
      step(
        "set-halo",
        "suit-halo",
        1062,
        1075,
        "Halo of blades",
        "Six long blades that circle him.",
      ),
    ],
  },
  {
    kind: "line-up",
    items: [
      step(
        "four-swords",
        "sword-sabre",
        531,
        1240,
        "Long sabre",
        "For the jet.",
      ),
      step(
        "four-swords",
        "sword-frame",
        569,
        1240,
        "Frame blade",
        "For the halo of blades.",
      ),
      step(
        "four-swords",
        "sword-spine",
        562,
        1240,
        "Spine blade",
        "For the knife wings.",
      ),
      step(
        "four-swords",
        "sword-cleaver",
        598,
        1240,
        "Cleaver",
        "For the Kuro-Oni suit.",
      ),
      step(
        "kuro-oni-blades",
        "sword-greatsword",
        524,
        1240,
        "Greatsword",
        "For Kuro-Oni itself.",
      ),
    ],
  },
  {
    kind: "windows",
    items: [
      show(
        "power-up",
        "The dock",
        "The suits form on him here, out of splinters.",
        { at: [38, 45] },
      ),
      show("mask-fang", "The mask", "It grows out of his collar.", {
        at: [50, 42],
        wide: 1.25,
      }),
      show("cannon-braced", "The cannon", "His metal arm opens, and fires.", {
        at: [58, 46],
        wide: 2.2,
      }),
      show("palm", "The palm", "The quick way to fire.", {
        at: [46, 40],
        wide: 1.1,
      }),
      show("arm-blade", "The blade", "Or the arm folds out into one.", {
        at: [54, 38],
        wide: 1.1,
      }),
    ],
  },
  {
    kind: "line-up",
    items: [
      step(
        "armour-crimson",
        "armour-crimson",
        658,
        1240,
        "Crimson",
        "What he wears every day.",
      ),
      step(
        "armour-blades",
        "armour-blades",
        629,
        1240,
        "Blades",
        "An arm of long knives.",
      ),
      step(
        "armour-dragon",
        "armour-dragon",
        641,
        1240,
        "Dragon",
        "Scales, claws and a horn.",
      ),
      step(
        "armour-oni",
        "armour-oni",
        639,
        1240,
        "Oni",
        "Red bands, golden horns.",
      ),
      step(
        "both-blades",
        "both-blades",
        1026,
        1151,
        "Both blades",
        "The sword, and the arm.",
      ),
      step("cloak", "cloak", 622, 1240, "The cloak", "Hood up, mask on."),
    ],
  },
  {
    kind: "line-up",
    items: [
      step("kite", "kite", 640, 1240, "Kite", "Two tall fins and a rifle."),
      step(
        "bastion",
        "bastion",
        749,
        1240,
        "Bastion",
        "A cannon on the shoulder, and a shield.",
      ),
      step(
        "mantis",
        "mantis",
        677,
        1240,
        "Mantis",
        "Long horns, and blades at the wrists.",
      ),
      step(
        "ronin",
        "ronin",
        677,
        1240,
        "Ronin",
        "Samurai armour, antlers and two swords.",
      ),
      step(
        "barrage",
        "barrage",
        1052,
        1232,
        "Barrage",
        "Many barrels in each hand.",
      ),
      step(
        "wraith",
        "wraith",
        880,
        1240,
        "Wraith",
        "Glowing blades on arms and legs.",
      ),
    ],
  },
  {
    kind: "windows",
    items: [
      show(
        "gate-bearer",
        "The gate bearer",
        "Old bones and sunken wrecks, as tall as a tower.",
        { at: [60, 36] },
      ),
      show("drowned-ronin", "The drowned ronin", "A swordsman once.", {
        at: [52, 34],
      }),
      show("lure", "The lure", "It fishes with a light.", { at: [45, 44] }),
    ],
  },
  {
    kind: "windows",
    items: [
      show("robot-arms", "The robot arms", "They weld the machines together.", {
        at: [50, 48],
      }),
      show(
        "table-of-light",
        "The table of light",
        "It draws what comes next.",
        { at: [52, 45] },
      ),
      show("desk", "The desk", "Where all of it is planned.", { at: [50, 42] }),
      show("test-range", "The test range", "For trying out a new blade.", {
        at: [42, 48],
      }),
    ],
  },
  {
    kind: "windows",
    items: [
      show(
        "house-in-the-evening",
        "The house",
        "By a pond, with lanterns on the water.",
        { at: [44, 55] },
      ),
      show("dojo", "The dojo", "Duels with the machines.", { at: [60, 50] }),
      show("festival", "The festival", "Ramen, goldfish and fireworks.", {
        at: [46, 40],
      }),
      show("market", "The night market", "Open until late.", { at: [52, 50] }),
      show("the-hall", "The hall", "Where Kuro-Oni stands.", { at: [50, 38] }),
    ],
  },
];
