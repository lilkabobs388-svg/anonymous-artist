// The built-in prompt library. Add a prompt by adding a line here, then run scripts/prompt-library/build.py
// to make its reference picture and sample drawing.

export const CATEGORIES = ["Animals", "Food", "Things", "Places", "Fantasy"] as const;
export type Category = (typeof CATEGORIES)[number];
export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export type Prompt = { id: string; text: string; category: Category; difficulty: Difficulty };

const LIBRARY: Record<Category, Record<Difficulty, string[]>> = {
  Animals: {
    Easy: ["A snail", "A goldfish", "An owl", "A turtle", "A butterfly", "A giraffe", "A penguin"],
    Medium: [
      "A cat in a party hat",
      "A dog wearing sunglasses",
      "An elephant holding a balloon",
      "A frog on a lily pad",
      "A hedgehog carrying an apple",
      "A duck in rain boots",
      "A bear eating honey",
    ],
    Hard: [
      "A fish riding a bicycle",
      "A giraffe on roller skates",
      "An octopus playing the drums",
      "A penguin surfing a wave",
      "A cow jumping over the moon",
      "A squirrel flying a kite",
    ],
  },
  Food: {
    Easy: ["A slice of pizza", "An ice cream cone", "A banana", "A cupcake", "A fried egg", "A pineapple", "A doughnut"],
    Medium: [
      "The world's tallest sandwich",
      "A bowl of spaghetti",
      "A birthday cake with candles",
      "A burger with fries",
      "A melting popsicle",
      "A stack of pancakes",
      "A teapot pouring tea",
    ],
    Hard: [
      "A pizza delivered by drone",
      "A carrot lifting weights",
      "A hot dog walking a dog",
      "A banana slipping on its own peel",
      "A picnic invaded by ants",
      "A strawberry wearing headphones",
    ],
  },
  Things: {
    Easy: ["An umbrella", "A light bulb", "A key", "A pair of glasses", "A guitar", "A clock", "A paper plane"],
    Medium: [
      "A rocket blasting off",
      "A bicycle with a basket",
      "A hot air balloon",
      "A sailing boat",
      "A toy robot",
      "A backpack full of books",
      "A telescope pointed at the stars",
    ],
    Hard: [
      "A washing machine full of fish",
      "A piano on a skateboard",
      "An umbrella blown inside out",
      "A shopping cart racing downhill",
      "A clock melting off a table",
      "A toaster launching toast into space",
    ],
  },
  Places: {
    Easy: ["A lighthouse", "A tent", "A bridge", "A volcano", "An igloo", "A castle", "A windmill"],
    Medium: [
      "A haunted house",
      "A treehouse",
      "A desert island with one palm tree",
      "A campfire under the stars",
      "A snowy mountain cabin",
      "A busy playground",
      "A farm with a red barn",
    ],
    Hard: [
      "A city floating on clouds",
      "An underwater hotel",
      "A roller coaster on the moon",
      "A library inside a tree",
      "A traffic jam of boats",
      "A lighthouse in a thunderstorm",
    ],
  },
  Fantasy: {
    Easy: ["A dragon", "A unicorn", "A ghost", "A wizard's hat", "A whale", "A robot", "An alien"],
    Medium: [
      "A snowman at the beach",
      "A dragon toasting a marshmallow",
      "A wizard riding a broom",
      "A ghost reading a book",
      "An alien walking a dog",
      "A knight with a tiny sword",
      "A monster under the bed",
    ],
    Hard: [
      "A unicorn stuck in traffic",
      "A robot learning to dance",
      "A pirate ship sailing through space",
      "A giant playing with a train set",
      "A superhero doing laundry",
      "A crocodile at the dentist",
    ],
  },
};

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/^(a|an|the) /, "")
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const PROMPTS: Prompt[] = CATEGORIES.flatMap((category) =>
  DIFFICULTIES.flatMap((difficulty) => LIBRARY[category][difficulty].map((text) => ({ id: slug(text), text, category, difficulty }))),
);

export function promptById(id: string): Prompt | undefined {
  return PROMPTS.find((p) => p.id === id);
}

export type PromptFilter = { category: Category | "Mix"; difficulty: Difficulty | "Mix" };

/** How many prompts match the host's choice exactly. */
export function matchingPrompts(filter: PromptFilter): number {
  return PROMPTS.filter((p) => (filter.category === "Mix" || p.category === filter.category) && (filter.difficulty === "Mix" || p.difficulty === filter.difficulty)).length;
}

/**
 * One prompt per round, never repeated in a game. Prompts that match the host's category and difficulty come first;
 * a game longer than that list is topped up from the same category, then from the rest of the library.
 */
export function pickPrompts(filter: PromptFilter, rounds: number, rand: () => number): Prompt[] {
  const shuffled = [...PROMPTS];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const fit = (p: Prompt) =>
    (filter.category === "Mix" || p.category === filter.category ? 2 : 0) + (filter.difficulty === "Mix" || p.difficulty === filter.difficulty ? 1 : 0);
  // 3: both match. 2: right category. 1: right difficulty. 0: neither.
  return shuffled
    .map((p, order) => ({ p, order, fit: fit(p) }))
    .sort((a, b) => b.fit - a.fit || a.order - b.order)
    .slice(0, rounds)
    .map((x) => x.p);
}
