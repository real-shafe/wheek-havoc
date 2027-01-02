// Which robots come in each wave of each sector.

export const WAVES = [
  [
    { tech: 5, intern: 3 },
    { tech: 8, intern: 6 },
    { tech: 9, intern: 8, drone: 2 },
  ],
  [
    { tech: 10, drone: 3 },
    { tech: 9, intern: 11, brute: 1 },
    { tech: 12, drone: 4, brute: 2, intern: 7 },
  ],
  [
    { tech: 13, brute: 2, drone: 4 },
    { intern: 20, drone: 5, tech: 7 },
    { tech: 14, brute: 3, drone: 6, intern: 9 },
  ],
  [{ boss: 1 }],
];
