// Starlume configuration: the world, its systems and what each is worth.
// Every name, place and yield below is original to this game.

// Canvas the game draws into.
export const VIEW = { width: 1280, height: 800 };
// The star map is bigger than one screen; the camera follows the ship.
export const WORLD = { width: 2600, height: 1800 };

export const SHIP = {
  radius: 14,
  thrust: 190,        // px / s^2
  maxSpeed: 300,      // px / s
  drag: 0.45,         // 1 / s
  startFuel: 100,
  scanCost: 5,        // fuel spent per scan
  scanRange: 120,     // px from a planet's edge
  startX: 520,
  startY: 900,
};

export const GOAL = {
  systemsToChart: 5,
  dataToWin: 100,
};

// One chartable system: a star, one planet worth reaching, and a reason to go.
export const SYSTEMS = [
  {
    id: 'aurelia', name: 'AURELIA', star: 'Solenne', starColor: '#ffd9a0',
    x: 430, y: 420, radius: 58, color: '#3fa7c9', land: '#2e7f9e',
    blurb: 'Ocean world — song-whales sing in the deep trenches.',
    find: 'Song-whale chorus recorded',
    data: 20, crystals: 0,
  },
  {
    id: 'cinderfell', name: 'CINDERFELL', star: 'Ember', starColor: '#ffb37a',
    x: 2150, y: 380, radius: 52, color: '#c95f3f', land: '#8f3a22',
    blurb: 'Volcanic world — ember crystals grow in the cooling lava flows.',
    find: 'Ember crystal vein mapped',
    data: 10, crystals: 15,
  },
  {
    id: 'thessaly', name: 'THESSALY DEEP', star: 'Hollow', starColor: '#c9b8ff',
    x: 2180, y: 1420, radius: 46, color: '#8f7fd4', land: '#5d4f9e',
    blurb: 'A derelict archive ship orbits here, still broadcasting.',
    find: 'Derelict archive recovered',
    data: 30, crystals: 5,
  },
  {
    id: 'pale-mire', name: 'PALE MIRE', star: 'Frost', starColor: '#bfe6ff',
    x: 480, y: 1450, radius: 62, color: '#cfe8ef', land: '#8fb8c4',
    blurb: 'Ice world — a frozen signal repeats under the glaciers.',
    find: 'Frozen signal decoded',
    data: 25, crystals: 0,
  },
  {
    id: 'kestrel', name: "KESTREL'S VEIL", star: 'Veil', starColor: '#ff9ecf',
    x: 1300, y: 900, radius: 40, color: '#d47fb0', land: '#9e4f7e',
    blurb: 'A nebula nursery — newborn stars ignite inside the veil.',
    find: 'Protostar ignition charted',
    data: 20, crystals: 10,
  },
];

// The depot is not chartable: it refuels the ship.
export const DEPOT = {
  name: 'HELIOS GATE', x: 1300, y: 240, radius: 34,
  blurb: 'Fuel depot — dock close to refuel.',
  refuelRange: 150,
};

// Drifting fuel pods, worth +20 fuel each.
export const POD_SPOTS = [
  { x: 900, y: 650 }, { x: 1750, y: 700 }, { x: 1750, y: 1150 },
  { x: 900, y: 1250 }, { x: 1300, y: 1650 }, { x: 650, y: 900 },
];

// Deterministic starfield seed so staged screenshots are stable.
export const STAR_SEED = 20261204;
