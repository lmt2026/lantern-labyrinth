// levels.js — the five-maze campaign. Each maze grows, gains hazards and
// shifts its night-garden palette, so progress is visible at a glance.
// par = the time a tidy run should beat for the second star.

export const LEVELS = [
  {
    name: "Firefly Hollow",
    cols: 11, rows: 9,
    fireflies: 5, thorns: 0, wasps: 0, needKey: false,
    par: 45, braid: 0.18,
    palette: { hedge: "#2e6b3e", hedgeDark: "#1d4a2a", leaf: "#57a05e", floor: "#3d4a3a", floorAlt: "#35422f" },
    blurb: "A gentle first garden. Learn the lantern, gather the fireflies.",
  },
  {
    name: "Bramble Bend",
    cols: 13, rows: 11,
    fireflies: 7, thorns: 4, wasps: 1, needKey: false,
    par: 70, braid: 0.15,
    palette: { hedge: "#2a6448", hedgeDark: "#1a4230", leaf: "#4f9a6d", floor: "#3a463c", floorAlt: "#313d33" },
    blurb: "Thorns creep in and a wasp patrols the loops.",
  },
  {
    name: "The Sunken Gate",
    cols: 15, rows: 13,
    fireflies: 9, thorns: 6, wasps: 1, needKey: true,
    par: 105, braid: 0.14,
    palette: { hedge: "#275f52", hedgeDark: "#173d34", leaf: "#47957e", floor: "#37423e", floorAlt: "#2e3833" },
    blurb: "The gate is locked. The brass key hides in a dead end.",
  },
  {
    name: "Waspwood Deep",
    cols: 19, rows: 15,
    fireflies: 12, thorns: 10, wasps: 2, needKey: true,
    par: 150, braid: 0.13,
    palette: { hedge: "#2b5a63", hedgeDark: "#1a3940", leaf: "#4a8b93", floor: "#36424a", floorAlt: "#2d3840" },
    blurb: "Two wasps, tighter turns, a longer dark.",
  },
  {
    name: "Heart of the Labyrinth",
    cols: 23, rows: 17,
    fireflies: 15, thorns: 14, wasps: 3, needKey: true,
    par: 200, braid: 0.12,
    palette: { hedge: "#3a4a7a", hedgeDark: "#232f52", leaf: "#5f74b8", floor: "#3c3f52", floorAlt: "#323446" },
    blurb: "The great maze. Three wasps guard the way home.",
  },
];
