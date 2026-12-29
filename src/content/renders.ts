import type { RenderFrame, RenderSet } from "./types";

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
          "hall",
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
    title: "Sakif",
    line: "Me, in low poly, with a metal arm that opens into a cannon or folds out into a blade.",
    rows: [
      [
        wide(
          "cannon",
          "The cannon",
          "Sakif fires his metal arm as a cannon: a white and crimson beam across the whole picture",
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
    title: "Four armours",
    line: "In the garden he changes from one into the other, plate by plate.",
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
    title: "Flight suits",
    line: "The same for the whole body, and made to fly.",
    rows: [
      [
        figure(
          "suit-oni",
          "Kuro-Oni",
          "Hovering before a pale moon in white, black and red armour, with two engines and an armoured tail",
        ),
        figure(
          "suit-wings",
          "Knife wings",
          "In flight with two great wings made of black blades with red edges",
        ),
        figure(
          "suit-jet",
          "Jet",
          "From behind, hovering: swept white wings with red fire under them",
        ),
        figure(
          "suit-halo",
          "Halo of blades",
          "Hovering with six long blades standing round him like a halo",
        ),
      ],
    ],
  },
  {
    title: "The sword",
    line: "A clear red blade with its machinery showing, and the scabbard it comes out of.",
    rows: [
      [
        strip(
          "katana",
          "The sword",
          "A katana with a translucent red blade, small machine parts inside it, and its black scabbard below",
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
];
