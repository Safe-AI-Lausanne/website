/*
 * The EPFL campus round the Rolex Learning Center, as data: building footprints, roads, paths,
 * the m1 metro, lawns and squares, traced from the EPFL campus map. campus.ts builds them;
 * site.ts paints roads and areas into the ground and keeps trees off the buildings.
 *
 * Coordinates are scene metres with the Rolex Learning Center centred at the origin:
 * x grows to the WEST, z grows to the NORTH (see plan.ts).
 *
 * Source: the EPFL campus map (plan.epfl.ch, OpenStreetMap base, north up), 1536 x 864 px screenshot.
 * Footprints were traced from the map's building colour, cut into the map's labelled buildings
 * by hand, with courtyards opened into U-shapes (outlines have no holes); lawns, sports fields,
 * fields and plazas come from the map's colours; roads, paths and the metro are hand-traced centrelines.
 * Heights, storeys and facades are estimates (storeys x about 4 m), not survey data.
 *
 * Calibration (map pixel (px, py) to scene metres):
 *   x = -(px - 1022.5) * 1.11,   z = -(py - 723) * 1.11
 * The RLC's outline on the map spans px 947..1098 and py 668..778 (151 x 110 px with its 1 px
 * outline stroke, about 150 x 109.5 px without it), centre (1022.5, 723). The building is
 * 166.5 x 121.5 m, which gives 1.110 m/px east-west and 1.110 m/px north-south: one uniform scale,
 * as it must be on a north-up web map. (The scene's shell is 166 x 125 m, so its north and south
 * edges sit about 2 m beyond the map's.) The map covers scene x -570..+1135, z -157..+740;
 * campus data spans about x -570..+650, z -157..+740.
 */

/** A building: a footprint polygon extruded to a height */
export interface Block {
  /** Map label, e.g. "BC", "CE", "SG", "STCC". Several blocks can share a label (wings of one building). */
  name: string;
  /** Full name or what it is, when known */
  title?: string;
  /** Footprint polygon in scene metres (x, z), counter-clockwise seen from above (signed area in (x, z) < 0) */
  outline: [number, number][];
  /** Height to the roof in metres */
  h: number;
  /** What it is, for its look */
  kind?: "faculty" | "lab" | "housing" | "sport" | "service" | "landmark";
  /** Facade hint */
  look?: "glass" | "metal" | "concrete" | "brick" | "white" | "wood";
  /** Roof shape (default flat) */
  roof?: "flat" | "wave" | "sawtooth" | "dome";
  /** Number of storeys, if known (for the window rows) */
  storeys?: number;
}

export interface Road {
  name: string;
  kind: "road" | "path" | "rail" | "square";
  /** Width in metres (ignored for squares) */
  width: number;
  /** Polyline in scene metres (x, z); for squares, a closed polygon */
  points: [number, number][];
}

/** A surface on the ground */
export interface Area {
  name: string;
  kind: "lawn" | "plaza" | "sport" | "parking" | "water" | "field";
  /** Wooded (trees drawn on the map): good for dense trees */
  wooded?: boolean;
  /** Closed polygon in scene metres (x, z) */
  outline: [number, number][];
}

/** A metro station: a point on the m1 track and the direction of the track there */
export interface Station {
  name: string;
  x: number;
  z: number;
  /** Direction of the track, radians, measured from +x towards +z */
  heading: number;
}

/** A house round the campus: a box centred at (x, z), w along the direction angle, d across it */
export interface House {
  x: number;
  z: number;
  w: number;
  d: number;
  /** Direction of the w side, radians, measured from +x towards +z */
  angle: number;
  /** Height to the eaves in metres (one or two storeys, more for small apartment blocks) */
  h: number;
}

/** [x0, z0, x1, z1, ...] to [[x0, z0], [x1, z1], ...] */
function pts(a: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < a.length; i += 2) out.push([a[i], a[i + 1]]);
  return out;
}

/** Footprints of the campus buildings */
export const CAMPUS_BLOCKS: Block[] = [
  {
    name: "BAP",
    h: 11,
    storeys: 3,
    kind: "service",
    look: "concrete",
    outline: pts([
      338, 709.3, 333.6, 711.5, 333.6, 714.8, 335.8, 716, 334.7, 722.6, 346.9, 728.2, 352.4, 719.3, 352.4, 714.8, 360.2,
      716, 360.2, 707.1, 356.9, 706, 359.1, 700.4, 350.2, 696, 344.7, 697.1, 340.2, 694.9,
    ]),
  },
  {
    name: "TRI C",
    title: "Les Triaudes",
    h: 14,
    storeys: 4,
    kind: "housing",
    look: "concrete",
    outline: pts([
      239.2, 734.8, 230.3, 734.8, 229.2, 724.8, 231.4, 721.5, 239.2, 722.6, 239.2, 704.9, 241.4, 704.9, 241.4, 694.9,
      239.2, 693.8, 239.2, 684.9, 219.2, 683.8, 219.2, 722.6, 221.4, 723.7, 219.2, 723.7, 219.2, 725.9, 223.7, 724.8,
      223.7, 730.4, 219.2, 730.4, 219.2, 740.4, 239.2, 740.4,
    ]),
  },
  {
    name: "TRI",
    title: "Les Triaudes",
    h: 15,
    storeys: 4,
    kind: "housing",
    look: "concrete",
    outline: pts([
      203.7, 707.1, 199.2, 706, 199.2, 661.6, 203.7, 660.5, 203.7, 662.7, 207, 662.7, 207, 660.5, 204.8, 660.5, 203.7,
      658.2, 203.7, 622.7, 184.8, 622.7, 184.8, 713.7, 190.4, 714.8, 190.4, 740.4, 203.7, 740.4,
    ]),
  },
  {
    name: "TRI",
    title: "Les Triaudes",
    h: 14,
    storeys: 4,
    kind: "housing",
    look: "concrete",
    outline: pts([
      141.5, 729.3, 141.5, 731.5, 143.7, 731.5, 144.9, 729.3, 156, 723.7, 168.2, 722.6, 168.2, 723.7, 173.7, 723.7,
      174.8, 722.6, 175.9, 712.6, 158.2, 711.5, 158.2, 712.6, 147.1, 714.8, 143.7, 718.2, 141.5, 718.2, 138.2, 721.5,
      138.2, 725.9,
    ]),
  },
  {
    name: "BAC",
    h: 9,
    storeys: 2,
    kind: "service",
    look: "concrete",
    outline: pts([451.2, 606.1, 433.5, 601.6, 429, 616.1, 437.9, 618.3, 439, 622.7, 446.8, 623.8]),
  },
  {
    name: "BAC",
    h: 11,
    storeys: 3,
    kind: "service",
    look: "concrete",
    outline: pts([
      435.7, 633.8, 436.8, 624.9, 432.3, 624.9, 429, 636, 411.3, 630.5, 410.1, 628.3, 416.8, 613.8, 416.8, 608.3, 401.3,
      603.8, 390.2, 637.1, 409, 644.9, 419, 642.7, 430.1, 647.1,
    ]),
  },
  {
    name: "pavilion",
    h: 4,
    storeys: 1,
    kind: "service",
    look: "wood",
    outline: pts([
      276.9, 663.8, 275.8, 660.5, 262.5, 656, 260.3, 653.8, 253.6, 652.7, 250.3, 663.8, 269.2, 671.6, 273.6, 671.6,
    ]),
  },
  {
    name: "pavilion",
    h: 4,
    storeys: 1,
    kind: "service",
    look: "wood",
    outline: pts([268.1, 678.2, 254.7, 674.9, 253.6, 680.4, 268.1, 684.9]),
  },
  {
    name: "TRI",
    title: "Les Triaudes",
    h: 14,
    storeys: 4,
    kind: "housing",
    look: "concrete",
    outline: pts([
      141.5, 690.4, 141.5, 693.8, 143.7, 693.8, 146, 690.4, 154.8, 686, 170.4, 684.9, 170.4, 686, 173.7, 686, 174.8,
      684.9, 175.9, 674.9, 156, 673.8, 156, 674.9, 151.5, 674.9, 151.5, 676, 143.7, 678.2, 140.4, 682.7, 137.1, 683.8,
      137.1, 686,
    ]),
  },
  {
    name: "TRI",
    title: "Les Triaudes",
    h: 14,
    storeys: 4,
    kind: "housing",
    look: "concrete",
    outline: pts([
      139.3, 651.6, 141.5, 657.1, 143.7, 657.1, 150.4, 651.6, 157.1, 650.5, 157.1, 649.4, 174.8, 649.4, 175.9, 638.2,
      158.2, 637.1, 158.2, 638.2, 150.4, 639.4, 141.5, 643.8, 137.1, 648.2, 137.1, 650.5,
    ]),
  },
  {
    name: "BAC",
    h: 9,
    storeys: 2,
    kind: "service",
    look: "concrete",
    outline: pts([442.3, 559.4, 432.3, 558.3, 429, 571.7, 440.1, 573.9]),
  },
  {
    name: "STCC",
    title: "SwissTech Convention Center",
    h: 26,
    storeys: 4,
    kind: "landmark",
    look: "glass",
    outline: pts([311.4, 549.5, 302.5, 481.7, 301.4, 479.5, 254.7, 479.5, 244.8, 548.3, 264.7, 593.9, 290.3, 595]),
  },
  {
    name: "CL",
    title: "Quartier Nord: student housing, SwissTech Hotel",
    h: 21,
    storeys: 6,
    kind: "housing",
    look: "wood",
    outline: pts([201.5, 444, 183.7, 444, 183.7, 517.3, 189.3, 516.2, 192.6, 519.5, 200.4, 519.5]),
  },
  {
    name: "CL",
    title: "Quartier Nord: student housing, SwissTech Hotel",
    h: 21,
    storeys: 6,
    kind: "housing",
    look: "wood",
    outline: pts([
      227, 535, 167.1, 533.9, 167.1, 468.4, 164.8, 467.3, 164.8, 441.8, 149.3, 441.8, 149.3, 551.7, 210.3, 550.6, 209.2,
      583.9, 179.3, 583.9, 178.2, 572.8, 175.9, 569.4, 178.2, 558.3, 163.7, 558.3, 163.7, 597.2, 227, 597.2,
    ]),
  },
  {
    name: "BM",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      227, 253.1, 238.1, 254.2, 225.9, 254.2, 225.9, 309.7, 223.7, 309.7, 223.7, 325.2, 225.9, 325.2, 225.9, 330.8,
      221.4, 330.8, 221.4, 336.3, 225.9, 336.3, 225.9, 404, 243.6, 404, 243.6, 240.9, 227, 240.9,
    ]),
  },
  {
    name: "m1 depot",
    title: "Metro m1 depot",
    h: 5,
    storeys: 1,
    kind: "service",
    look: "metal",
    outline: pts([133.8, 492.8, 68.3, 494, 69.4, 497.3, 134.9, 497.3]),
  },
  {
    name: "m1 depot",
    title: "Metro m1 depot",
    h: 10,
    storeys: 1,
    kind: "service",
    look: "metal",
    outline: pts([
      121.5, 447.3, 134.9, 446.2, 134.9, 438.5, 39.4, 439.6, 39.4, 445.1, 42.7, 448.4, 64.9, 448.4, 66, 446.2, 69.4,
      447.3, 69.4, 474, 120.4, 474,
    ]),
  },
  {
    name: "CCT",
    h: 11,
    storeys: 3,
    kind: "service",
    look: "concrete",
    outline: pts([-264.7, 406.3, -239.2, 406.3, -238.1, 398.5, -207, 398.5, -208.1, 380.7, -264.7, 380.7]),
  },
  {
    name: "CP1",
    title: "UNIL Amphipole",
    h: 16,
    storeys: 4,
    kind: "faculty",
    look: "concrete",
    outline: pts([-517.8, 384.1, -537.8, 383, -537.8, 450.7, -517.8, 450.7]),
  },
  {
    name: "CP1",
    title: "UNIL Amphipole",
    h: 13,
    storeys: 3,
    kind: "faculty",
    look: "concrete",
    outline: pts([-564.4, 405.2, -566.7, 405.2, -567.8, 407.4, -570, 407.4, -570, 461.8, -564.4, 461.8]),
  },
  {
    name: "AAD",
    title: "Architecture studios",
    h: 8,
    storeys: 2,
    kind: "faculty",
    look: "metal",
    roof: "sawtooth",
    outline: pts([341.3, 317.5, 413.5, 317.5, 413.5, 303, 341.3, 303]),
  },
  {
    name: "SG",
    title: "Architecture",
    h: 16,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      341.3, 290.8, 324.7, 290.8, 322.5, 295.3, 316.9, 295.3, 315.8, 293, 313.6, 293, 312.5, 295.3, 306.9, 295.3, 303.6,
      290.8, 286.9, 290.8, 285.8, 317.5, 341.3, 317.5,
    ]),
  },
  {
    name: "BP",
    h: 12,
    storeys: 3,
    kind: "service",
    look: "metal",
    outline: pts([275.8, 303, 260.3, 303, 259.2, 324.1, 275.8, 324.1]),
  },
  {
    name: "BP",
    h: 12,
    storeys: 3,
    kind: "service",
    look: "metal",
    outline: pts([274.7, 324.1, 259.2, 324.1, 259.2, 397.4, 275.8, 397.4]),
  },
  {
    name: "GC",
    title: "Civil engineering",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      82.7, 260.9, 98.2, 260.9, 98.2, 255.3, 100.5, 253.1, 111.6, 254.2, 111.6, 273.1, 104.9, 274.2, 104.9, 289.7,
      111.6, 289.7, 111.6, 306.4, 128.2, 306.4, 128.2, 296.4, 140.4, 296.4, 140.4, 306.4, 157.1, 306.4, 157.1, 296.4,
      184.8, 296.4, 184.8, 289.7, 198.1, 289.7, 198.1, 296.4, 213.7, 296.4, 214.8, 289.7, 222.6, 290.8, 223.7, 275.3,
      221.4, 275.3, 220.3, 273.1, 214.8, 274.2, 213.7, 272, 213.7, 255.3, 215.9, 253.1, 221.4, 253.1, 221.4, 249.8,
      219.2, 248.6, 217, 243.1, 218.1, 230.9, 202.6, 230.9, 205.9, 238.7, 205.9, 243.1, 202.6, 249.8, 198.1, 253.1, 197,
      274.2, 184.8, 273.1, 184.8, 254.2, 177, 249.8, 174.8, 238.7, 177, 232, 168.2, 230.9, 168.2, 224.2, 163.7, 224.2,
      163.7, 249.8, 169.3, 249.8, 169.3, 266.4, 128.2, 266.4, 129.3, 253.1, 156, 253.1, 157.1, 250.9, 82.7, 250.9,
    ]),
  },
  {
    name: "GC",
    title: "Civil engineering",
    h: 23,
    storeys: 6,
    kind: "faculty",
    look: "metal",
    outline: pts([
      184.8, 353, 163.7, 351.9, 163.7, 316.4, 157.1, 316.4, 157.1, 306.4, 141.5, 306.4, 140.4, 316.4, 128.2, 316.4,
      128.2, 306.4, 111.6, 306.4, 111.6, 316.4, 97.1, 317.5, 97.1, 383, 140.4, 383, 141.5, 397.4, 184.8, 397.4,
    ]),
  },
  {
    name: "LE",
    h: 12,
    storeys: 3,
    kind: "faculty",
    look: "metal",
    outline: pts([84.9, 357.4, 61.6, 356.3, 61.6, 397.4, 84.9, 397.4]),
  },
  {
    name: "pavilion",
    h: 6,
    storeys: 1,
    kind: "service",
    look: "concrete",
    outline: pts([45, 368.5, 29.4, 369.6, 30.5, 385.2, 46.1, 385.2]),
  },
  {
    name: "GR",
    title: "Rural engineering",
    h: 18,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([
      41.6, 340.8, 49.4, 338.6, 49.4, 309.7, 18.3, 309.7, 18.3, 339.7, 26.1, 340.8, 26.1, 354.1, 40.5, 354.1,
    ]),
  },
  {
    name: "SPN",
    h: 8,
    storeys: 2,
    kind: "service",
    look: "concrete",
    outline: pts([
      -19.4, 338.6, -33.9, 338.6, -33.9, 340.8, -31.6, 340.8, -31.6, 351.9, -33.9, 353, -33.9, 361.9, -19.4, 361.9,
    ]),
  },
  {
    name: "PO",
    title: "Polydome",
    h: 13,
    storeys: 1,
    kind: "landmark",
    look: "wood",
    roof: "dome",
    outline: pts([
      -39.4, 357.4, -37.2, 356.3, -37.2, 336.3, -42.7, 330.8, -63.8, 330.8, -69.4, 336.3, -68.3, 357.4, -66, 357.4,
      -62.7, 361.9, -41.6, 361.9,
    ]),
  },
  {
    name: "PH",
    title: "Physics",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      -43.8, 318.6, -37.2, 317.5, -37.2, 286.4, -74.9, 286.4, -74.9, 289.7, -67.2, 290.8, -67.2, 318.6, -60.5, 319.7,
      -60.5, 325.2, -45, 325.2,
    ]),
  },
  {
    name: "PH",
    title: "Physics",
    h: 19,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([
      -88.2, 309.7, -101.6, 309.7, -102.7, 300.8, -119.3, 300.8, -118.2, 309.7, -130.4, 309.7, -130.4, 289.7, -110.4,
      287.5, -109.3, 291.9, -107.1, 291.9, -104.9, 287.5, -102.7, 287.5, -100.5, 289.7, -74.9, 289.7, -74.9, 267.5,
      -88.2, 267.5, -90.5, 274.2, -117.1, 274.2, -117.1, 263.1, -147.1, 263.1, -147.1, 273.1, -153.7, 274.2, -153.7,
      289.7, -147.1, 289.7, -147.1, 309.7, -190.4, 309.7, -190.4, 339.7, -146, 339.7, -146, 323, -132.6, 321.9, -132.6,
      339.7, -117.1, 339.7, -117.1, 321.9, -103.8, 321.9, -103.8, 339.7, -88.2, 339.7,
    ]),
  },
  {
    name: "BSP",
    title: "UNIL Cubotron",
    h: 17,
    storeys: 4,
    kind: "faculty",
    look: "concrete",
    outline: pts([
      -291.4, 285.3, -360.2, 285.3, -360.2, 310.8, -362.4, 310.8, -362.4, 315.2, -360.2, 316.4, -360.2, 345.2, -291.4,
      345.2,
    ]),
  },
  {
    name: "Amphimax",
    title: "UNIL Amphimax",
    h: 16,
    storeys: 3,
    kind: "faculty",
    look: "concrete",
    outline: pts([
      -486.7, 320.8, -482.3, 320.8, -482.3, 357.4, -421.2, 357.4, -421.2, 304.1, -480.1, 304.1, -482.3, 305.2, -482.3,
      310.8, -486.7, 310.8,
    ]),
  },
  {
    name: "CP1",
    title: "UNIL Amphipole",
    h: 13,
    storeys: 3,
    kind: "faculty",
    look: "concrete",
    outline: pts([
      -570, 324.1, -560, 324.1, -560, 330.8, -570, 331.9, -570, 387.4, -560, 388.5, -570, 388.5, -570, 396.3, -543.3,
      396.3, -542.2, 373, -522.3, 373, -520, 365.2, -492.3, 365.2, -493.4, 325.2, -491.2, 320.8, -486.7, 320.8, -486.7,
      310.8, -542.2, 310.8, -543.3, 303, -560, 303, -560, 309.7, -570, 309.7,
    ]),
  },
  {
    name: "AI",
    h: 14,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      463.4, 203.1, 465.6, 200.9, 469, 200.9, 469, 198.7, 465.6, 197.6, 467.9, 190.9, 471.2, 188.7, 471.2, 179.8, 378,
      180.9, 378, 205.4, 464.5, 206.5,
    ]),
  },
  {
    name: "AAB",
    title: "Architecture studios",
    h: 8,
    storeys: 2,
    kind: "faculty",
    look: "metal",
    roof: "sawtooth",
    outline: pts([341.3, 273.1, 430.1, 270.8, 429, 258.6, 341.3, 258.6]),
  },
  {
    name: "AI",
    h: 12,
    storeys: 3,
    kind: "faculty",
    look: "metal",
    outline: pts([
      257, 244.2, 449, 244.2, 449, 237.5, 451.2, 237.5, 451.2, 232, 454.5, 229.8, 453.4, 220.9, 407.9, 220.9, 406.8,
      229.8, 343.5, 229.8, 342.4, 214.2, 328, 214.2, 326.9, 229.8, 257, 229.8,
    ]),
  },
  {
    name: "AAC",
    title: "Architecture studios",
    h: 8,
    storeys: 2,
    kind: "faculty",
    look: "metal",
    roof: "sawtooth",
    outline: pts([341.3, 296.4, 419, 295.3, 419, 281.9, 342.4, 281.9, 341.3, 279.7]),
  },
  {
    name: "AI",
    h: 14,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      319.1, 206.5, 328, 206.5, 328, 214.2, 342.4, 214.2, 342.4, 206.5, 378, 205.4, 378, 180.9, 354.6, 182, 354.6,
      179.8, 352.4, 179.8, 346.9, 182, 319.1, 182,
    ]),
  },
  {
    name: "SG",
    title: "Architecture",
    h: 16,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      341.3, 258.6, 286.9, 258.6, 286.9, 290.8, 303.6, 290.8, 303.6, 286.4, 325.8, 286.4, 324.7, 290.8, 341.3, 290.8,
    ]),
  },
  {
    name: "CO",
    title: "La Coupole",
    h: 10,
    storeys: 2,
    kind: "service",
    look: "glass",
    outline: pts([
      313.6, 206.5, 314.7, 187.6, 308, 182, 308, 173.2, 299.1, 165.4, 292.5, 165.4, 284.7, 173.2, 276.9, 173.2, 270.3,
      178.7, 270.3, 182, 273.6, 182, 275.8, 185.4, 275.8, 189.8, 272.5, 194.3, 257, 194.3, 257, 206.5, 259.2, 209.8,
      311.4, 209.8,
    ]),
  },
  {
    name: "CM",
    title: "Centre Midi",
    h: 14,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      212.6, 186.5, 219.2, 183.2, 230.3, 185.4, 235.9, 190.9, 237, 200.9, 245.9, 194.3, 255.9, 194.3, 252.5, 188.7,
      249.2, 188.7, 249.2, 176.5, 242.5, 176.5, 242.5, 172.1, 234.8, 165.4, 223.7, 165.4, 215.9, 173.2, 214.8, 179.8,
      212.6, 179.8,
    ]),
  },
  {
    name: "ME",
    title: "Mechanical engineering",
    h: 11,
    storeys: 3,
    kind: "faculty",
    look: "metal",
    outline: pts([
      130.4, 250.9, 163.7, 249.8, 163.7, 224.2, 157.1, 223.1, 157.1, 216.5, 140.4, 216.5, 140.4, 223.1, 130.4, 223.1,
    ]),
  },
  {
    name: "ME",
    title: "Mechanical engineering",
    h: 18,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([
      157.1, 203.1, 162.6, 203.1, 162.6, 187.6, 157.1, 187.6, 156, 179.8, 141.5, 179.8, 140.4, 187.6, 129.3, 187.6,
      128.2, 177.6, 111.6, 177.6, 112.7, 182, 110.4, 187.6, 99.3, 187.6, 99.3, 177.6, 82.7, 177.6, 82.7, 187.6, 69.4,
      187.6, 69.4, 203.1, 110.4, 203.1, 110.4, 216.5, 128.2, 216.5, 128.2, 203.1, 140.4, 203.1, 140.4, 216.5, 157.1,
      216.5,
    ]),
  },
  {
    name: "ME",
    title: "Mechanical engineering",
    h: 11,
    storeys: 3,
    kind: "faculty",
    look: "metal",
    outline: pts([129.3, 216.5, 60.5, 216.5, 60.5, 250.9, 130.4, 250.9]),
  },
  {
    name: "GR",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      70.5, 289.7, 77.1, 289.7, 77.1, 274.2, 70.5, 274.2, 70.5, 260.9, 82.7, 260.9, 82.7, 250.9, 48.3, 250.9, 48.3,
      253.1, 54.9, 254.2, 54.9, 272, 53.8, 274.2, 48.3, 274.2, 48.3, 296.4, 70.5, 296.4,
    ]),
  },
  {
    name: "MA",
    title: "Mathematics",
    h: 11,
    storeys: 3,
    kind: "faculty",
    look: "metal",
    outline: pts([60.5, 216.5, 8.3, 216.5, 8.3, 250.9, 60.5, 250.9]),
  },
  {
    name: "GR",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      29.4, 258.6, 26.1, 260.9, 26.1, 273.1, 18.3, 274.2, 18.3, 289.7, 25, 289.7, 27.2, 297.5, 48.3, 296.4, 48.3, 274.2,
      41.6, 273.1, 41.6, 254.2, 48.3, 253.1, 48.3, 250.9, 32.7, 250.9,
    ]),
  },
  {
    name: "MA",
    title: "Mathematics",
    h: 19,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([
      18.3, 129.9, 11.7, 129.9, 11.7, 145.4, 18.3, 146.5, 18.3, 157.6, 11.7, 158.7, 11.7, 174.3, 18.3, 175.4, 18.3,
      186.5, 11.7, 187.6, 11.7, 203.1, 26.1, 204.2, 26.1, 215.3, 21.6, 216.5, 41.6, 216.5, 42.7, 203.1, 56.1, 203.1,
      56.1, 108.8, 49.4, 108.8, 48.3, 101, 18.3, 101,
    ]),
  },
  {
    name: "GR",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([25, 250.9, 8.3, 250.9, 8.3, 253.1, 25, 253.1]),
  },
  {
    name: "PH",
    title: "Physics",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([-38.3, 253.1, -25, 253.1, -25, 250.9, -74.9, 250.9, -74.9, 286.4, -37.2, 286.4]),
  },
  {
    name: "BI",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      -23.9, 202, -43.8, 202, -43.8, 189.8, -30.5, 189.8, -30.5, 173.2, -39.4, 173.2, -39.4, 178.7, -43.8, 179.8, -43.8,
      176.5, -58.3, 176.5, -58.3, 173.2, -60.5, 173.2, -60.5, 178.7, -64.9, 179.8, -66, 173.2, -74.9, 173.2, -74.9,
      188.7, -60.5, 189.8, -60.5, 215.3, -62.7, 216.5, -23.9, 216.5,
    ]),
  },
  {
    name: "CE",
    title: "Centre Est",
    h: 10,
    storeys: 2,
    kind: "faculty",
    look: "metal",
    outline: pts([
      -91.6, 250.9, -25, 250.9, -25, 253.1, -13.9, 254.2, 8.3, 253.1, 8.3, 216.5, -74.9, 216.5, -72.7, 220.9, -60.5,
      222, -60.5, 236.4, -69.4, 237.5, -72.7, 243.1, -80.5, 246.4, -80.5, 216.5, -91.6, 216.5,
    ]),
  },
  {
    name: "PH",
    title: "Physics",
    h: 19,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([-74.9, 250.9, -91.6, 250.9, -91.6, 253.1, -74.9, 254.2]),
  },
  {
    name: "CE",
    title: "Centre Est",
    h: 13,
    storeys: 3,
    kind: "faculty",
    look: "metal",
    outline: pts([
      -91.6, 214.2, -97.1, 214.2, -97.1, 216.5, -102.7, 215.3, -101.6, 203.1, -123.8, 203.1, -123.8, 220.9, -118.2,
      220.9, -118.2, 232, -98.2, 232, -97.1, 228.7, -97.1, 232, -91.6, 232,
    ]),
  },
  {
    name: "CE",
    title: "Centre Est",
    h: 13,
    storeys: 3,
    kind: "faculty",
    look: "metal",
    outline: pts([
      -123.8, 263.1, -117.1, 263.1, -116, 253.1, -91.6, 253.1, -91.6, 232, -118.2, 232, -119.3, 237.5, -123.8, 237.5,
    ]),
  },
  {
    name: "CH",
    title: "Chemistry",
    h: 22,
    storeys: 6,
    kind: "lab",
    look: "metal",
    outline: pts([
      -94.9, 187.6, -102.7, 186.5, -102.7, 174.3, -118.2, 174.3, -118.2, 179.8, -130.4, 179.8, -130.4, 174.3, -138.2,
      174.3, -138.2, 203.1, -94.9, 203.1,
    ]),
  },
  {
    name: "CE",
    title: "Centre Est",
    h: 13,
    storeys: 3,
    kind: "faculty",
    look: "metal",
    outline: pts([
      -123.8, 237.5, -130.4, 237.5, -130.4, 220.9, -123.8, 220.9, -123.8, 203.1, -152.6, 203.1, -152.6, 220.9, -147.1,
      220.9, -147.1, 229.8, -152.6, 229.8, -152.6, 253.1, -147.1, 254.2, -147.1, 263.1, -123.8, 263.1,
    ]),
  },
  {
    name: "CH",
    title: "Chemistry",
    h: 22,
    storeys: 6,
    kind: "lab",
    look: "metal",
    outline: pts([
      -138.2, 174.3, -147.1, 174.3, -147.1, 179.8, -159.3, 179.8, -159.3, 174.3, -175.9, 174.3, -175.9, 180.9, -158.2,
      180.9, -158.2, 203.1, -138.2, 203.1,
    ]),
  },
  {
    name: "CE",
    title: "Centre Est",
    h: 13,
    storeys: 3,
    kind: "faculty",
    look: "metal",
    outline: pts([
      -158.2, 253.1, -152.6, 253.1, -152.6, 229.8, -159.3, 229.8, -159.3, 220.9, -152.6, 220.9, -152.6, 203.1, -158.2,
      203.1, -158.2, 208.7, -175.9, 208.7, -175.9, 223.1, -202.6, 223.1, -202.6, 260.9, -189.3, 260.9, -189.3, 254.2,
      -177, 253.1, -175.9, 260.9, -160.4, 260.9,
    ]),
  },
  {
    name: "STT",
    h: 15,
    storeys: 4,
    kind: "lab",
    look: "metal",
    outline: pts([
      -158.2, 180.9, -175.9, 180.9, -177, 187.6, -178.2, 185.4, -203.7, 185.4, -204.8, 203.1, -175.9, 203.1, -175.9,
      208.7, -158.2, 208.7,
    ]),
  },
  {
    name: "BS",
    h: 18,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([
      -231.4, 289.7, -224.8, 289.7, -224.8, 267.5, -218.1, 267.5, -218.1, 265.3, -224.8, 264.2, -224.8, 254.2, -222.6,
      253.1, -221.4, 255.3, -218.1, 255.3, -215.9, 253.1, -204.8, 253.1, -204.8, 259.7, -202.6, 260.9, -202.6, 223.1,
      -211.5, 223.1, -211.5, 229.8, -213.7, 230.9, -217, 230.9, -217, 228.7, -224.8, 229.8, -224.8, 187.6, -231.4,
      187.6, -232.5, 179.8, -247, 179.8, -248.1, 187.6, -254.7, 187.6, -254.7, 203.1, -247, 204.2, -247, 220.9, -248.1,
      223.1, -264.7, 223.1, -264.7, 254.2, -247, 255.3, -247, 272, -248.1, 274.2, -254.7, 274.2, -254.7, 289.7, -247,
      290.8, -248.1, 296.4, -231.4, 296.4,
    ]),
  },
  {
    name: "BCH",
    title: "UNIL Batochime",
    h: 20,
    storeys: 5,
    kind: "lab",
    look: "concrete",
    outline: pts([
      -303.6, 65.5, -319.1, 65.5, -319.1, 117.7, -383.5, 117.7, -384.6, 124.3, -382.4, 124.3, -382.4, 144.3, -319.1,
      144.3, -319.1, 149.9, -335.8, 148.7, -336.9, 163.2, -331.3, 177.6, -322.5, 176.5, -319.1, 173.2, -319.1, 213.1,
      -302.5, 214.2, -292.5, 212, -293.6, 194.3, -291.4, 193.1, -291.4, 197.6, -286.9, 197.6, -286.9, 190.9, -288,
      188.7, -292.5, 188.7, -293.6, 154.3, -291.4, 153.2, -291.4, 157.6, -288, 158.7, -286.9, 152.1, -288, 148.7,
      -292.5, 149.9, -291.4, 135.4, -289.2, 135.4, -289.2, 127.7, -291.4, 126.5, -293.6, 111, -293.6, 88.8, -291.4,
      88.8, -290.3, 93.2, -286.9, 93.2, -286.9, 86.6, -288, 83.3, -292.5, 84.4, -293.6, 63.3, -301.4, 63.3,
    ]),
  },
  {
    name: "MXH",
    title: "Materials science",
    h: 17,
    storeys: 4,
    kind: "lab",
    look: "metal",
    outline: pts([
      423.5, 115.4, 427.9, 115.4, 427.9, 118.8, 431.2, 119.9, 431.2, 134.3, 451.2, 134.3, 451.2, 119.9, 476.7, 118.8,
      476.7, 91, 429, 91, 429, 96.6, 423.5, 97.7,
    ]),
  },
  {
    name: "MXE",
    title: "Materials science",
    h: 17,
    storeys: 4,
    kind: "lab",
    look: "metal",
    outline: pts([
      476.7, 136.5, 451.2, 136.5, 451.2, 134.3, 431.2, 134.3, 431.2, 136.5, 427.9, 137.6, 427.9, 141, 423.5, 141, 423.5,
      157.6, 427.9, 158.7, 429, 165.4, 475.6, 165.4,
    ]),
  },
  {
    name: "MXD",
    title: "Materials science",
    h: 17,
    storeys: 4,
    kind: "lab",
    look: "metal",
    outline: pts([
      369.1, 156.5, 374.6, 156.5, 374.6, 159.8, 423.5, 158.7, 423.5, 141, 374.6, 141, 373.5, 143.2, 369.1, 143.2,
    ]),
  },
  {
    name: "MXG",
    title: "Materials science",
    h: 17,
    storeys: 4,
    kind: "lab",
    look: "metal",
    outline: pts([
      358, 115.4, 423.5, 115.4, 423.5, 97.7, 381.3, 97.7, 381.3, 108.8, 374.6, 108.8, 374.6, 97.7, 358, 97.7,
    ]),
  },
  {
    name: "MXC",
    title: "Materials science",
    h: 17,
    storeys: 4,
    kind: "lab",
    look: "metal",
    outline: pts([
      308, 151, 313.6, 156.5, 320.2, 156.5, 321.3, 159.8, 364.6, 159.8, 365.7, 156.5, 369.1, 156.5, 369.1, 143.2, 365.7,
      143.2, 364.6, 141, 320.2, 141, 320.2, 143.2, 312.5, 143.2, 312.5, 145.4, 310.2, 145.4, 308, 148.7,
    ]),
  },
  {
    name: "ELD",
    title: "Electrical engineering",
    h: 18,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([
      274.7, 112.1, 274.7, 99.9, 276.9, 99.9, 276.9, 102.1, 322.5, 102.1, 322.5, 99.9, 325.8, 99.9, 325.8, 97.7, 329.1,
      94.4, 333.6, 92.1, 329.1, 84.4, 325.8, 83.3, 324.7, 75.5, 321.3, 75.5, 321.3, 79.9, 293.6, 79.9, 292.5, 75.5,
      273.6, 75.5, 273.6, 82.1, 271.4, 81, 271.4, 112.1,
    ]),
  },
  {
    name: "ELA",
    title: "Electrical engineering",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([300.3, 115.4, 274.7, 115.4, 273.6, 112.1, 273.6, 141, 300.3, 141]),
  },
  {
    name: "ELB",
    title: "Electrical engineering",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      220.3, 135.4, 227, 141, 227, 145.4, 267, 145.4, 270.3, 141, 273.6, 139.9, 269.2, 129.9, 269.2, 125.4, 273.6,
      125.4, 273.6, 112.1, 271.4, 112.1, 270.3, 123.2, 227, 123.2, 227, 127.7, 220.3, 133.2,
    ]),
  },
  {
    name: "ELE",
    title: "Electrical engineering",
    h: 18,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([
      271.4, 79.9, 233.7, 79.9, 232.5, 91, 232.5, 79.9, 227, 79.9, 227, 84.4, 221.4, 88.8, 221.4, 93.2, 227, 97.7, 227,
      102.1, 271.4, 103.2,
    ]),
  },
  {
    name: "ArtLab",
    title: "ArtLab (Kengo Kuma, 2016)",
    h: 8,
    storeys: 1,
    kind: "landmark",
    look: "wood",
    roof: "wave",
    outline: pts([
      200.4, 146.5, 202.6, 144.3, 202.6, -53.3, 201.5, -64.4, 197, -64.4, 185.9, -56.6, 184.8, -53.3, 183.7, -8.9,
      188.1, 33.3, 187, 43.3, 199.2, 43.3, 197, 48.8, 190.4, 47.7, 188.1, 52.2, 194.8, 146.5, 198.1, 152.1, 202.6,
      152.1,
    ]),
  },
  {
    name: "ME",
    title: "Mechanical engineering",
    h: 18,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([
      68.3, 165.4, 71.6, 167.6, 82.7, 167.6, 82.7, 177.6, 99.3, 177.6, 99.3, 167.6, 111.6, 167.6, 111.6, 177.6, 128.2,
      177.6, 128.2, 167.6, 142.6, 166.5, 142.6, 108.8, 69.4, 108.8,
    ]),
  },
  {
    name: "BI",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      -30.5, 129.9, -39.4, 129.9, -39.4, 145.4, -60.5, 144.3, -60.5, 157.6, -74.9, 158.7, -74.9, 173.2, -66, 173.2, -66,
      167.6, -62.7, 166.5, -60.5, 168.7, -60.5, 173.2, -58.3, 173.2, -58.3, 164.3, -50.5, 163.2, -50.5, 165.4, -52.7,
      166.5, -51.6, 173.2, -30.5, 173.2,
    ]),
  },
  {
    name: "CH",
    title: "Chemistry",
    h: 22,
    storeys: 6,
    kind: "lab",
    look: "metal",
    outline: pts([
      -138.2, 124.3, -132.6, 124.3, -132.6, 143.2, -138.2, 144.3, -138.2, 174.3, -130.4, 174.3, -130.4, 167.6, -118.2,
      167.6, -118.2, 174.3, -102.7, 174.3, -102.7, 168.7, -94.9, 167.6, -94.9, 108.8, -138.2, 108.8,
    ]),
  },
  {
    name: "CH",
    title: "Chemistry",
    h: 22,
    storeys: 6,
    kind: "lab",
    look: "metal",
    outline: pts([
      -138.2, 144.3, -146, 143.2, -146, 125.4, -138.2, 124.3, -138.2, 108.8, -159.3, 108.8, -160.4, 104.3, -170.4,
      104.3, -171.5, 108.8, -175.9, 108.8, -175.9, 151, -203.7, 151, -204.8, 166.5, -202.6, 168.7, -178.2, 167.6,
      -175.9, 174.3, -159.3, 174.3, -159.3, 168.7, -150.4, 167.6, -147.1, 170.9, -147.1, 174.3, -138.2, 174.3,
    ]),
  },
  {
    name: "GA",
    h: 15,
    storeys: 4,
    kind: "lab",
    look: "metal",
    outline: pts([-217, 106.6, -247, 105.5, -249.2, 127.7, -249.2, 158.7, -217, 159.8]),
  },
  {
    name: "Genopode",
    title: "UNIL Genopode",
    h: 18,
    storeys: 5,
    kind: "lab",
    look: "concrete",
    outline: pts([
      -419, 148.7, -402.4, 147.6, -402.4, 104.3, -470.1, 103.2, -470.1, 142.1, -453.4, 142.1, -453.4, 167.6, -419,
      167.6,
    ]),
  },
  {
    name: "pavilion",
    h: 5,
    storeys: 1,
    kind: "service",
    look: "concrete",
    outline: pts([
      -523.4, 99.9, -521.1, 104.3, -516.7, 104.3, -510, 101, -514.5, 92.1, -517.8, 92.1, -521.1, 95.5, -523.4, 95.5,
    ]),
  },
  {
    name: "BC",
    title: "Computer and communication sciences",
    h: 22,
    storeys: 6,
    kind: "faculty",
    look: "glass",
    outline: pts([
      512.3, -6.7, 480.1, -6.7, 479, 13.3, 475.6, 6.7, 475.6, -0, 479, -6.7, 471.2, -6.7, 471.2, -2.2, 466.8, -1.1,
      466.8, 7.8, 471.2, 8.9, 471.2, 41.1, 466.8, 42.2, 466.8, 51.1, 471.2, 51.1, 471.2, 64.4, 511.2, 65.5,
    ]),
  },
  {
    name: "INR",
    title: "Computer science",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      466.8, 14.4, 465.6, -6.7, 421.2, -6.7, 420.1, -1.1, 415.7, 2.2, 415.7, 14.4, 420.1, 11.1, 421.2, 16.7, 464.5,
      16.7,
    ]),
  },
  {
    name: "INN",
    title: "Computer science",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      465.6, 36.6, 421.2, 36.6, 420.1, 41.1, 417.9, 41.1, 417.9, 38.9, 415.7, 37.7, 415.7, 42.2, 417.9, 43.3, 415.7,
      45.5, 415.7, 50, 420.1, 53.3, 420.1, 57.7, 422.4, 58.8, 465.6, 58.8,
    ]),
  },
  {
    name: "INM",
    title: "Computer science, auditoriums",
    h: 12,
    storeys: 3,
    kind: "faculty",
    look: "metal",
    outline: pts([
      372.4, 28.9, 374.6, 27.8, 381.3, 35.5, 383.5, 35.5, 394.6, 47.7, 397.9, 46.6, 407.9, 35.5, 411.3, 35.5, 413.5,
      31.1, 416.8, 30, 419, 24.4, 412.4, 18.9, 413.5, 16.7, 409, 15.5, 395.7, 1.1, 374.6, 22.2, 372.4, 21.1, 369.1,
      24.4,
    ]),
  },
  {
    name: "INJ",
    title: "Computer science",
    h: 18,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([
      373.5, 28.9, 369.1, 24.4, 373.5, 21.1, 373.5, 12.2, 371.3, 11.1, 374.6, 10, 375.7, 6.7, 378, 6.7, 378, 3.3, 372.4,
      -2.2, 372.4, -6.7, 326.9, -5.6, 326.9, -1.1, 321.3, 3.3, 322.5, 7.8, 324.7, 8.9, 324.7, 36.6, 373.5, 36.6,
    ]),
  },
  {
    name: "INF",
    title: "Computer science",
    h: 18,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([373.5, 42.2, 371.3, 41.1, 371.3, 36.6, 325.8, 36.6, 326.9, 58.8, 372.4, 58.8]),
  },
  {
    name: "INF",
    title: "Computer science",
    h: 18,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([
      325.8, 51.1, 322.5, 48.8, 322.5, 46.6, 325.8, 44.4, 325.8, 36.6, 324.7, 38.9, 322.5, 38.9, 321.3, 36.6, 321.3,
      69.9, 324.7, 69.9,
    ]),
  },
  {
    name: "ELG",
    title: "Electrical engineering",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([
      271.4, 56.6, 273.6, 56.6, 273.6, 75.5, 292.5, 75.5, 293.6, 58.8, 321.3, 58.8, 321.3, 36.6, 276.9, 36.6, 276.9,
      38.9, 271.4, 40,
    ]),
  },
  {
    name: "ELH",
    title: "Electrical engineering",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "metal",
    outline: pts([227, 58.8, 234.8, 59.9, 234.8, 75.5, 253.6, 75.5, 253.6, 58.8, 271.4, 58.8, 271.4, 33.3, 227, 33.3]),
  },
  {
    name: "ELE",
    title: "Electrical engineering",
    h: 18,
    storeys: 5,
    kind: "faculty",
    look: "metal",
    outline: pts([253.6, 75.5, 234.8, 75.5, 234.8, 77.7, 253.6, 77.7]),
  },
  {
    name: "ELL",
    title: "Electrical engineering",
    h: 12,
    storeys: 3,
    kind: "lab",
    look: "metal",
    outline: pts([250.3, -6.7, 227, -6.7, 227, 16.7, 250.3, 16.7]),
  },
  {
    name: "(unlabelled)",
    title: "Unlabelled building on the campus map",
    h: 8,
    storeys: 2,
    kind: "service",
    look: "concrete",
    outline: pts([
      -94.9, 54.4, -107.1, 54.4, -108.2, 52.2, -113.8, 52.2, -114.9, 54.4, -131.5, 54.4, -131.5, 66.6, -94.9, 66.6,
    ]),
  },
  {
    name: "(unlabelled)",
    title: "Unlabelled building on the campus map",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "glass",
    outline: pts([
      -152.6, 22.2, -175.9, 22.2, -175.9, 51.1, -182.6, 50, -182.6, 58.8, -175.9, 57.7, -175.9, 73.3, -153.7, 73.3,
    ]),
  },
  {
    name: "(unlabelled)",
    title: "Unlabelled building on the campus map",
    h: 15,
    storeys: 4,
    kind: "faculty",
    look: "glass",
    outline: pts([
      -189.3, 57.7, -182.6, 58.8, -182.6, 50, -189.3, 50, -189.3, 36.6, -211.5, 36.6, -211.5, 73.3, -189.3, 73.3,
    ]),
  },
  {
    name: "ODY",
    title: "Odyssea",
    h: 12,
    storeys: 3,
    kind: "service",
    look: "glass",
    outline: pts([
      -265.8, 2.2, -262.5, 3.3, -261.4, 10, -251.4, 10, -250.3, 4.4, -240.3, 3.3, -240.3, -3.3, -237, -4.4, -235.9, -10,
      -238.1, -13.3, -241.4, -13.3, -240.3, -23.3, -241.4, -23.3, -241.4, -26.6, -242.5, -25.5, -265.8, -25.5,
    ]),
  },
  {
    name: "pavilion",
    h: 5,
    storeys: 1,
    kind: "service",
    look: "concrete",
    outline: pts([
      -505.6, 89.9, -502.3, 96.6, -492.3, 92.1, -493.4, 87.7, -495.6, 86.6, -495.6, 83.3, -498.9, 83.3, -505.6, 86.6,
    ]),
  },
  {
    name: "PSEL",
    title: "EPFL Innovation Park",
    h: 14,
    storeys: 4,
    kind: "lab",
    look: "glass",
    outline: pts([648.8, -77.7, 623.3, -85.5, 601.1, -12.2, 627.7, -5.6]),
  },
  {
    name: "QIG",
    title: "Quartier de l'Innovation",
    h: 18,
    storeys: 5,
    kind: "lab",
    look: "glass",
    outline: pts([545.6, -115.4, 521.1, -115.4, 521.1, -47.7, 545.6, -47.7]),
  },
  {
    name: "PSEB",
    title: "EPFL Innovation Park",
    h: 15,
    storeys: 4,
    kind: "lab",
    look: "glass",
    outline: pts([508.9, -65.5, 472.3, -65.5, 472.3, -50, 508.9, -50]),
  },
  {
    name: "QID",
    title: "Quartier de l'Innovation",
    h: 18,
    storeys: 5,
    kind: "lab",
    look: "glass",
    outline: pts([505.6, -122.1, 474.5, -122.1, 474.5, -91, 505.6, -91]),
  },
  {
    name: "PSEA",
    title: "EPFL Innovation Park",
    h: 15,
    storeys: 4,
    kind: "lab",
    look: "glass",
    outline: pts([459, -65.5, 421.2, -65.5, 421.2, -50, 459, -50]),
  },
  {
    name: "PSE",
    title: "EPFL Innovation Park",
    h: 15,
    storeys: 4,
    kind: "lab",
    look: "glass",
    outline: pts([
      440.1, -101, 446.8, -101, 446.8, -109.9, 444.6, -109.9, 444.6, -106.6, 440.1, -105.5, 440.1, -133.2, 421.2,
      -133.2, 421.2, -76.6, 440.1, -76.6,
    ]),
  },
  {
    name: "PPH",
    h: 11,
    storeys: 3,
    kind: "lab",
    look: "metal",
    outline: pts([
      321.3, -72.2, 315.8, -72.2, 315.8, -69.9, 288, -69.9, 288, -83.3, 298, -83.3, 299.1, -79.9, 302.5, -79.9, 302.5,
      -83.3, 306.9, -83.3, 308, -79.9, 311.4, -79.9, 312.5, -84.4, 322.5, -84.4, 321.3, -108.8, 284.7, -108.8, 284.7,
      -45.5, 292.5, -45.5, 293.6, -48.8, 315.8, -48.8, 316.9, -45.5, 321.3, -45.5,
    ]),
  },
  {
    name: "TCV",
    title: "Swiss Plasma Center, TCV tokamak hall",
    h: 22,
    storeys: 4,
    kind: "lab",
    look: "metal",
    outline: pts([
      271.4, -96.6, 241.4, -96.6, 241.4, -98.8, 235.9, -99.9, 234.8, -77.7, 259.2, -77.7, 259.2, -69.9, 261.4, -69.9,
      261.4, -65.5, 234.8, -65.5, 234.8, -46.6, 241.4, -45.5, 243.6, -48.8, 247, -48.8, 261.4, -47.7, 262.5, -45.5,
      271.4, -45.5,
    ]),
  },
  {
    name: "TCV",
    h: 12,
    storeys: 3,
    kind: "lab",
    look: "metal",
    outline: pts([229.2, -85.5, 220.3, -85.5, 219.2, -46.6, 228.1, -45.5]),
  },
  {
    name: "QI",
    title: "Quartier de l'Innovation",
    h: 18,
    storeys: 5,
    kind: "lab",
    look: "glass",
    outline: pts([587.7, -156.5, 564.4, -156.5, 564.4, -131, 587.7, -131]),
  },
  {
    name: "QI",
    title: "Quartier de l'Innovation",
    h: 18,
    storeys: 5,
    kind: "lab",
    look: "glass",
    outline: pts([531.1, -156.5, 500.1, -156.5, 500.1, -152.1, 530, -152.1]),
  },
  {
    name: "QIE",
    title: "Quartier de l'Innovation",
    h: 18,
    storeys: 5,
    kind: "lab",
    look: "glass",
    outline: pts([484.5, -156.5, 453.4, -156.5, 453.4, -134.3, 484.5, -134.3]),
  },
  {
    name: "PPB",
    h: 9,
    storeys: 2,
    kind: "lab",
    look: "metal",
    outline: pts([
      295.8, -144.3, 283.6, -143.2, 275.8, -139.9, 271.4, -136.5, 272.5, -132.1, 264.7, -126.5, 263.6, -122.1, 260.3,
      -119.9, 262.5, -116.6, 270.3, -114.3, 283.6, -114.3, 293.6, -111,
    ]),
  },
];

/** Roads, paths, squares and the metro. Squares first, then roads, the rail, footpaths. */
export const ROADS: Road[] = [
  {
    name: "Avenue du Tir-Federal",
    kind: "road",
    width: 14,
    points: pts([
      272.5, 740.4, 285.8, 708.2, 297.5, 680.4, 309.1, 652.7, 320.2, 624.9, 332.4, 597.2, 344.1, 569.4, 354.6, 541.7,
      364.6, 513.9, 376.8, 486.2, 387.9, 458.4, 398.5, 430.7, 408.5, 402.9, 422.4, 375.2, 433.5, 347.4, 445.1, 319.7,
      456.8, 291.9, 468.4, 264.2, 480.1, 236.4, 490.6, 208.7, 502.8, 180.9, 513.9, 153.2, 523.9, 125.4, 536.1, 97.7,
      544.5, 69.9, 554.4, 42.2, 563.3, 14.4, 573.3, -13.3, 583.3, -41.1, 597.2, -96.6, 611.1, -152.1, 612.2, -156.5,
    ]),
  },
  {
    name: "Route Cantonale",
    kind: "road",
    width: 17,
    points: pts([
      271.4, -156.5, 224.8, -142.1, 180.4, -135.4, 136, -135.4, 91.6, -133.2, 47.2, -127.7, 2.8, -121, -41.6, -112.1,
      -86, -105.5, -130.4, -94.4, -174.8, -83.3, -219.2, -64.4, -263.6, -44.4, -308, -28.9, -352.4, -10, -396.8, 6.7,
      -441.2, 24.4, -485.6, 43.3, -530, 59.9, -570, 75.5,
    ]),
  },
  {
    name: "Route de la Sorge",
    kind: "road",
    width: 10,
    points: pts([
      389.1, 456.2, 352.4, 440.7, 313.6, 429.6, 269.2, 420.7, 224.8, 415.1, 158.2, 412.9, 99.3, 410.7, 47.2, 407.4, 6.1,
      401.8, -25, 391.8, -49.4, 378.5, -77.1, 368.5, -104.9, 361.9, -141.5, 356.3, -174.8, 354.1, -230.3, 355.2, -274.7,
      356.3, -330.2, 358.5, -360.2, 360.8, -376.8, 369.6, -392.4, 387.4, -405.7, 408.5, -415.7, 429.6, -435.7, 451.8,
      -460.1, 474, -483.4, 496.2, -505.6, 517.3, -535.6, 540.6, -570, 566.1,
    ]),
  },
  {
    name: "Route Louis-Favre",
    kind: "road",
    width: 8,
    points: pts([
      313.6, 445.1, 318, 469.5, 320.2, 497.3, 318, 525, 312.5, 556.1, 300.3, 586.1, 280.3, 606.1, 247, 613.8, 208.1,
      614.9, 169.3, 616.1, 136, 616.1,
    ]),
  },
  {
    name: "Chemin des Triaudes",
    kind: "road",
    width: 6,
    points: pts([208.1, 614.9, 208.1, 669.3, 209.2, 713.7, 210.3, 740.4]),
  },
  {
    name: "Avenue Jean-Rodolphe Perronet",
    kind: "road",
    width: 7,
    points: pts([
      352.4, 436.2, 365.7, 425.1, 371.3, 408.5, 382.4, 389.6, 399, 375.2, 406.8, 358.5, 413.5, 341.9, 421.2, 325.2,
      426.8, 308.6, 435.7, 289.7, 445.7, 264.2, 455.7, 236.4, 465.6, 208.7, 475.6, 186.5, 485.6, 164.3, 494.5, 142.1,
      501.2, 125.4, 507.8, 108.8, 514.5, 92.1, 523.4, 69.9, 526.7, 42.2, 524.5, 20, 524.5, 1.1, 530, -16.7,
    ]),
  },
  {
    name: "Rue Jean-Daniel Colladon",
    kind: "road",
    width: 8,
    points: pts([571.1, -18.9, 530, -18.9, 469, -21.1, 358, -23.3, 269.2, -25.5, 209.2, -27.8]),
  },
  {
    name: "Allee de Savoie",
    kind: "road",
    width: 7,
    points: pts([209.2, 161, 209.2, 81, 209.2, -30, 209.2, -85.5, 208.1, -132.1]),
  },
  { name: "Chemin du Barrage", kind: "road", width: 6, points: pts([218.1, 411.8, 218.1, 358.5, 218.1, 300.8]) },
  {
    name: "Campus road",
    kind: "road",
    width: 9,
    points: pts([-1.7, 402.9, -1.7, 336.3, -2.8, 250.9, -3.9, 180.9, -5, 119.9, -10.5, 101, -25, 96.6]),
  },
  {
    name: "Route des Noyerettes",
    kind: "road",
    width: 8,
    points: pts([-276.9, 93.2, -197, 94.4, -86, 95.5, -25, 96.6, 25, 97.7, 63.8, 97.7]),
  },
  {
    name: "Avenue Auguste-Piccard",
    kind: "road",
    width: 7,
    points: pts([-215.9, 354.1, -215.9, 280.8, -212.6, 225.3, -212.6, 180.9, -211.5, 136.5, -210.3, 95.5]),
  },
  {
    name: "Avenue F.-A. Forel",
    kind: "road",
    width: 9,
    points: pts([-272.5, 356.3, -273.6, 247.5, -275.8, 136.5, -278.1, 93.2, -281.4, 36.6, -289.2, -15.5]),
  },
  {
    name: "Road (UNIL Dorigny)",
    kind: "road",
    width: 8,
    points: pts([-281.4, 45.5, -330.2, 38.9, -374.6, 40, -419, 50, -449, 58.8, -507.8, 81, -570, 103.2]),
  },
  {
    name: "Road to the sports grounds",
    kind: "road",
    width: 7,
    points: pts([
      -199.2, 355.2, -199.2, 402.9, -202.6, 430.7, -213.7, 441.8, -241.4, 445.1, -261.4, 439.6, -265.8, 427.4,
    ]),
  },
  {
    name: "Road (Vortex)",
    kind: "road",
    width: 8,
    points: pts([-439, 740.4, -445.7, 691.5, -463.4, 636, -485.6, 580.5, -501.2, 541.7, -505.6, 517.3]),
  },
  { name: "UNIL road", kind: "road", width: 7, points: pts([-411.3, 419.6, -412.4, 358.5, -413.5, 300.8]) },
  {
    name: "Chemin de la Raye",
    kind: "road",
    width: 7,
    points: pts([646.6, 666, 580, 677.1, 513.4, 691.5, 439, 703.7, 402.4, 707.1, 387.9, 713.7, 384.6, 740.4]),
  },
  {
    name: "Chemin de la Raye",
    kind: "road",
    width: 7,
    points: pts([427.9, 699.3, 396.8, 688.2, 365.7, 673.8, 321.3, 643.8, 300.3, 624.9, 280.3, 611.6]),
  },
  {
    name: "Diagonale (DIA)",
    kind: "path",
    width: 7,
    points: pts([283.6, 151, 311.4, 129.9, 341.3, 103.2, 369.1, 81, 396.8, 61.1, 411.3, 47.7]),
  },
  { name: "Chemin Alan Turing", kind: "path", width: 4, points: pts([513.4, 79.9, 469, 81, 424.6, 78.8, 393.5, 63.3]) },
  { name: "GC footpath", kind: "path", width: 4, points: pts([88.2, 407.4, 88.2, 336.3, 88.2, 306.4]) },
  { name: "Footpath (SKIL)", kind: "path", width: 4, points: pts([188.1, 410.7, 188.1, 358.5, 188.1, 307.5]) },
  {
    name: "Core footpath",
    kind: "path",
    width: 4,
    points: pts([222.6, 306.4, 158.2, 306.4, 91.6, 306.4, 51.6, 306.4]),
  },
  {
    name: "Route des Noyerettes (footpath)",
    kind: "path",
    width: 4,
    points: pts([63.8, 97.7, 108.2, 99.9, 149.3, 108.8, 178.2, 125.4]),
  },
  {
    name: "Sorge riverside path",
    kind: "path",
    width: 3,
    points: pts([
      130.4, 697.1, 122.7, 647.1, 102.7, 597.2, 69.4, 563.9, 41.6, 536.1, 19.4, 497.3, -13.9, 469.5, -52.7, 445.1,
      -97.1, 427.4, -152.6, 421.8, -200.4, 459.5, -274.7, 469.5, -360.2, 488.4, -419, 511.7, -477.9, 551.7,
    ]),
  },
  {
    name: "Sports grounds path",
    kind: "path",
    width: 3,
    points: pts([-74.9, 643.8, -152.6, 653.8, -230.3, 664.9, -308, 674.9, -433.5, 692.6]),
  },
  {
    name: "UNIL promenade",
    kind: "path",
    width: 5,
    points: pts([-360.2, 297.5, -419, 297.5, -485.6, 296.4, -570, 296.4]),
  },
  {
    name: "UNIL diagonal",
    kind: "path",
    width: 5,
    points: pts([-389.1, 294.2, -365.7, 258.6, -344.7, 217.6, -344.7, 180.9, -344.7, 155.4]),
  },
  { name: "UNIL path", kind: "path", width: 5, points: pts([-289.2, 218.7, -344.7, 217.6]) },
  { name: "UNIL path", kind: "path", width: 5, points: pts([-455.7, 294.2, -455.7, 225.3, -455.7, 153.2]) },
  { name: "UNIL path", kind: "path", width: 5, points: pts([-344.7, 155.4, -396.8, 154.3, -455.7, 153.2]) },
  {
    name: "Esplanade",
    kind: "square",
    width: 0,
    points: pts([
      222.6, 208.7, 212.6, 200.9, 212.6, 164.3, 204.8, 151, 184.8, 151, 171.5, 161, 162.6, 186.5, 162.6, 230.9, 222.6,
      230.9,
    ]),
  },
  { name: "Place AN", kind: "square", width: 0, points: pts([284.7, 248.6, 244.8, 248.6, 244.8, 300.8, 284.7, 300.8]) },
  {
    name: "m1",
    kind: "rail",
    width: 6,
    points: pts([
      262.5, 740.4, 268.1, 729.3, 275.8, 709.3, 285.8, 682.7, 296.9, 653.8, 308, 624.9, 320.2, 596.1, 331.3, 567.2,
      342.4, 536.1, 344.7, 510.6, 339.1, 481.7, 324.7, 455.1, 299.1, 437.3, 276.9, 430.7, 224.8, 429.6, 163.7, 429.6,
      91.6, 430.7, 25, 431.8, -11.7, 424, -49.4, 402.9, -86, 381.8, -122.7, 369.6, -152.6, 367.4, -208.1, 369.6, -263.6,
      373, -319.1, 395.2, -360.2, 417.4, -404.6, 447.3, -435.7, 471.8, -466.8, 499.5, -522.3, 538.4, -570, 573.9,
    ]),
  },
];

/** Lawns, squares, sports grounds, car parks, ponds; in painting order (fields and woods first, water last) */
export const AREAS: Area[] = [
  {
    name: "Farmland",
    kind: "field",
    outline: pts([
      419, 414, 415.7, 415.1, 419, 422.9, 410.1, 425.1, 401.3, 457.3, 384.6, 491.7, 386.8, 507.3, 381.3, 503.9, 373.5,
      521.7, 405.7, 532.8, 407.9, 537.2, 429, 543.9, 432.3, 549.5, 466.8, 561.7, 466.8, 570.5, 450.1, 586.1, 441.2,
      589.4, 441.2, 599.4, 459, 602.7, 460.1, 609.4, 452.3, 630.5, 447.9, 631.6, 447.9, 642.7, 435.7, 666, 432.3, 681.5,
      442.3, 687.1, 474.5, 680.4, 484.5, 641.6, 490.1, 595, 494.5, 595, 494.5, 590.5, 491.2, 590.5, 493.4, 576.1, 500.1,
      571.7, 501.2, 563.9, 506.7, 563.9, 505.6, 550.6, 510, 548.3, 513.4, 523.9, 518.9, 520.6, 520, 507.3, 524.5, 507.3,
      521.1, 505.1, 521.1, 496.2, 524.5, 496.2, 524.5, 487.3, 517.8, 488.4, 515.6, 479.5, 517.8, 475.1, 527.8, 471.8,
      527.8, 479.5, 535.6, 475.1, 546.7, 479.5, 546.7, 471.8, 541.1, 474, 543.3, 468.4, 503.4, 469.5, 496.7, 467.3,
      497.8, 460.7, 534.5, 461.8, 555.6, 457.3, 552.2, 448.4, 548.9, 458.4, 531.1, 455.1, 495.6, 456.2, 497.8, 449.6,
      547.8, 448.4, 547.8, 445.1, 513.4, 434, 513.4, 429.6, 479, 416.3, 477.9, 411.8, 469, 410.7, 466.8, 406.3, 425.7,
      392.9,
    ]),
  },
  {
    name: "Farmland",
    kind: "field",
    outline: pts([
      -479, 576.1, -469, 577.2, -433.5, 569.4, -416.8, 570.5, -411.3, 569.4, -411.3, 566.1, -372.4, 563.9, -372.4,
      560.6, -315.8, 556.1, -197, 537.2, -204.8, 474, -239.2, 470.6, -245.9, 475.1, -257, 474, -260.3, 478.4, -269.2,
      476.2, -296.9, 480.6, -296.9, 484, -326.9, 484, -335.8, 486.2, -335.8, 489.5, -341.3, 486.2, -343.5, 490.6,
      -363.5, 490.6, -368, 498.4, -381.3, 505.1, -381.3, 509.5, -397.9, 517.3, -396.8, 522.8, -403.5, 520.6, -405.7,
      526.1, -413.5, 523.9, -432.3, 533.9, -445.7, 531.7, -446.8, 536.1, -453.4, 535, -462.3, 539.5, -463.4, 545, -479,
      548.3, -485.6, 556.1, -485.6, 562.8,
    ]),
  },
  {
    name: "Farmland",
    kind: "field",
    outline: pts([
      -564.4, 113.2, -568.9, 113.2, -568.9, 254.2, -464.5, 254.2, -465.6, 214.2, -469, 208.7, -474.5, 209.8, -476.7,
      196.5, -481.2, 196.5, -485.6, 182, -489, 180.9, -486.7, 175.4, -492.3, 175.4, -508.9, 137.6, -526.7, 108.8,
      -525.6, 102.1, -533.4, 98.8, -562.2, 107.7,
    ]),
  },
  {
    name: "Farmland",
    kind: "field",
    outline: pts([
      754.2, -16.7, 765.3, -23.3, 774.2, -23.3, 779.8, -28.9, 789.8, -64.4, 687.6, -71, 676.5, -69.9, 659.9, -24.4,
    ]),
  },
  {
    name: "Farmland",
    kind: "field",
    outline: pts([
      662.1, 242, 673.2, 225.3, 600, 184.3, 592.2, 184.3, 562.2, 163.2, 550, 159.8, 550, 169.8, 543.3, 170.9, 534.5,
      189.8, 535.6, 195.4, 562.2, 208.7, 570, 208.7, 601.1, 228.7, 607.7, 223.1, 616.6, 224.2, 625.5, 242, 651, 256.4,
      657.7, 256.4,
    ]),
  },
  {
    name: "Farmland",
    kind: "field",
    outline: pts([
      536.7, 149.9, 554.4, 127.7, 555.6, 121, 562.2, 116.6, 564.4, 107.7, 575.5, 97.7, 581.1, 84.4, 590, 76.6, 592.2,
      66.6, 596.6, 66.6, 605.5, 53.3, 606.6, 44.4, 612.2, 43.3, 614.4, 31.1, 619.9, 28.9, 619.9, 24.4, 609.9, 22.2,
      609.9, 18.9, 601.1, 22.2, 597.7, 15.5, 582.2, 11.1, 577.8, 11.1, 574.4, 16.7, 572.2, 31.1, 566.7, 37.7, 567.8,
      45.5, 564.4, 45.5, 558.9, 59.9, 561.1, 67.7, 556.7, 69.9, 556.7, 85.5, 544.5, 99.9, 534.5, 135.4, 522.3, 156.5,
      515.6, 183.2, 510, 187.6, 510, 195.4, 505.6, 197.6, 495.6, 224.2, 496.7, 232,
    ]),
  },
  {
    name: "Farmland",
    kind: "field",
    outline: pts([
      728.7, 666, 716.5, 671.6, 675.4, 667.1, 675.4, 670.4, 665.4, 672.7, 667.7, 679.3, 663.2, 681.5, 663.2, 688.2,
      642.1, 729.3, 648.8, 729.3, 648.8, 724.8, 653.2, 724.8, 655.5, 729.3, 687.6, 732.6, 701, 729.3, 709.8, 711.5,
      715.4, 709.3, 743.1, 666,
    ]),
  },
  {
    name: "Farmland",
    kind: "field",
    outline: pts([
      541.1, 402.9, 495.6, 379.6, 486.7, 379.6, 485.6, 375.2, 462.3, 363, 451.2, 365.2, 444.6, 388.5, 527.8, 428.5,
    ]),
  },
  {
    name: "Farmland",
    kind: "field",
    outline: pts([-225.9, -123.2, -219.2, -125.4, -220.3, -117.7, -139.3, -147.6, -140.4, -155.4, -249.2, -155.4]),
  },
  {
    name: "Sorge woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      -490.1, 547.2, -483.4, 547.2, -463.4, 537.2, -463.4, 530.6, -452.3, 530.6, -433.5, 518.4, -432.3, 512.8, -421.2,
      510.6, -370.2, 478.4, -215.9, 456.2, -92.7, 452.9, -31.6, 485.1, -19.4, 498.4, 0.6, 499.5, 23.9, 519.5, 23.9,
      526.1, 28.3, 526.1, 28.3, 538.4, 40.5, 568.3, 45, 595, 45, 607.2, 38.3, 609.4, 38.3, 614.9, 48.3, 714.8, 53.8,
      719.3, 69.4, 719.3, 72.7, 731.5, 92.7, 731.5, 92.7, 710.4, 110.4, 702.6, 126, 683.8, 123.8, 651.6, 129.3, 650.5,
      130.4, 618.3, 126, 597.2, 116, 587.2, 111.6, 558.3, 92.7, 522.8, 86, 521.7, 84.9, 513.9, 64.9, 507.3, 58.3, 499.5,
      29.4, 485.1, -3.9, 437.3, -15, 434, -19.4, 422.9, -25, 422.9, -32.7, 414, -32.7, 406.3, -86, 381.8, -141.5, 373,
      -193.7, 371.9, -202.6, 412.9, -217, 430.7, -219.2, 440.7, -233.7, 445.1, -233.7, 451.8, -251.4, 451.8, -251.4,
      447.3, -258.1, 447.3, -273.6, 432.9, -283.6, 437.3, -296.9, 436.2, -296.9, 430.7, -303.6, 425.1, -332.4, 430.7,
      -335.8, 419.6, -341.3, 417.4, -350.2, 428.5, -370.2, 429.6, -422.4, 469.5, -460.1, 500.6, -462.3, 507.3, -467.9,
      507.3, -469, 513.9, -473.4, 513.9, -482.3, 531.7, -490.1, 537.2,
    ]),
  },
  {
    name: "Woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      683.2, 205.4, 689.9, 199.8, 691, 189.8, 695.4, 189.8, 695.4, 180.9, 668.8, 169.8, 664.3, 163.2, 655.5, 164.3,
      653.2, 156.5, 627.7, 147.6, 618.8, 137.6, 600, 132.1, 594.4, 125.4, 578.9, 118.8, 568.9, 136.5, 562.2, 137.6,
      556.7, 157.6, 675.4, 223.1,
    ]),
  },
  {
    name: "Sorge woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      -463.4, 537.2, -463.4, 530.6, -431.2, 527.2, -430.1, 523.9, -396.8, 513.9, -376.8, 491.7, -363.5, 484, -349.1,
      482.9, -345.8, 478.4, -329.1, 479.5, -321.3, 475.1, -265.8, 469.5, -263.6, 466.2, -229.2, 465.1, -208.1, 451.8,
      -208.1, 448.4, -219.2, 449.6, -225.9, 452.9, -230.3, 461.8, -283.6, 461.8, -285.8, 466.2, -324.7, 465.1, -344.7,
      470.6, -356.9, 456.2, -354.6, 448.4, -362.4, 448.4, -389.1, 480.6, -396.8, 478.4, -404.6, 481.7, -406.8, 499.5,
      -410.1, 499.5, -410.1, 507.3, -416.8, 513.9, -459, 519.5, -473.4, 513.9, -489, 537.2, -486.7, 547.2,
    ]),
  },
  {
    name: "Woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      593.3, 613.8, 596.6, 613.8, 600, 631.6, 605.5, 637.1, 607.7, 652.7, 609.9, 656, 612.2, 652.7, 616.6, 654.9, 614.4,
      661.6, 635.5, 659.3, 663.2, 638.2, 663.2, 632.7, 646.6, 627.2, 651, 605, 598.8, 588.3, 593.3, 592.7,
    ]),
  },
  {
    name: "Sorge woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      -565.5, 542.8, -558.9, 542.8, -523.4, 515, -520, 486.2, -514.5, 484, -505.6, 467.3, -533.4, 469.5, -548.9, 474,
      -553.3, 480.6, -565.5, 480.6,
    ]),
  },
  {
    name: "Woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      631, 319.7, 621, 331.9, 622.2, 336.3, 629.9, 337.4, 648.8, 350.8, 661, 353, 664.3, 359.6, 671, 357.4, 671, 349.7,
      676.5, 347.4, 676.5, 337.4, 681, 336.3, 681, 326.3, 636.6, 303,
    ]),
  },
  {
    name: "Woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      763.1, 658.2, 758.7, 663.8, 748.7, 663.8, 747.6, 671.6, 742, 673.8, 709.8, 719.3, 714.3, 721.5, 715.4, 729.3,
      709.8, 730.4, 708.7, 724.8, 704.3, 727.1, 705.4, 733.7, 722.1, 731.5, 724.3, 723.7, 734.3, 718.2, 746.5, 699.3,
      772, 673.8, 777.6, 660.5,
    ]),
  },
  {
    name: "Woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      -404.6, 309.7, -403.5, 350.8, -391.3, 356.3, -379.1, 349.7, -376.8, 343, -383.5, 335.2, -385.7, 323, -372.4,
      321.9, -372.4, 308.6, -394.6, 301.9,
    ]),
  },
  {
    name: "Woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      -250.3, 44.4, -258.1, 47.7, -261.4, 44.4, -262.5, 68.8, -258.1, 68.8, -258.1, 56.6, -253.6, 55.5, -247, 68.8,
      -222.6, 69.9, -222.6, 84.4, -205.9, 82.1, -205.9, 77.7, -212.6, 78.8, -217, 73.3, -217, 52.2, -225.9, 52.2,
      -230.3, 43.3, -240.3, 40, -243.6, 30, -249.2, 30,
    ]),
  },
  {
    name: "Woods",
    kind: "lawn",
    wooded: true,
    outline: pts([359.1, 414, 356.9, 405.2, 343.5, 401.8, 329.1, 406.3, 326.9, 417.4, 330.2, 420.7, 353.5, 427.4]),
  },
  {
    name: "Woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      -181.5, 84.4, -152.6, 85.5, -151.5, 81, -106, 83.3, -106, 79.9, -118.2, 76.6, -132.6, 76.6, -136, 69.9, -143.7,
      71, -137.1, 73.3, -137.1, 77.7, -178.2, 75.5, -179.3, 63.3, -182.6, 63.3,
    ]),
  },
  {
    name: "Sorge woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      -372.4, 405.2, -365.7, 396.3, -356.9, 395.2, -361.3, 378.5, -354.6, 377.4, -349.1, 387.4, -343.5, 387.4, -348,
      369.6, -361.3, 370.7, -370.2, 379.6, -369.1, 392.9, -375.7, 394.1, -376.8, 402.9,
    ]),
  },
  {
    name: "Woods",
    kind: "lawn",
    wooded: true,
    outline: pts([714.3, 606.1, 676.5, 642.7, 679.9, 650.5, 671, 648.2, 671, 656, 679.9, 659.3]),
  },
  {
    name: "Woods",
    kind: "lawn",
    wooded: true,
    outline: pts([796.4, 611.6, 795.3, 602.7, 766.5, 640.5, 767.6, 643.8, 779.8, 644.9]),
  },
  {
    name: "Sorge woods",
    kind: "lawn",
    wooded: true,
    outline: pts([13.9, 652.7, 10.5, 652.7, 16.1, 721.5, 10.5, 721.5, 10.5, 729.3, 22.8, 734.8]),
  },
  {
    name: "Woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      181.5, 331.9, 177, 323, 181.5, 318.6, 175.9, 313, 168.2, 313, 170.4, 329.7, 167.1, 344.1, 171.5, 350.8, 177,
      350.8,
    ]),
  },
  {
    name: "Sorge woods",
    kind: "lawn",
    wooded: true,
    outline: pts([16.1, 369.6, 9.4, 364.1, 9.4, 358.5, 5, 358.5, 2.8, 386.3, 16.1, 395.2]),
  },
  {
    name: "Sorge woods",
    kind: "lawn",
    wooded: true,
    outline: pts([
      5, 349.7, 22.8, 366.3, 23.9, 375.2, 29.4, 367.4, 45, 366.3, 39.4, 360.8, 23.9, 361.9, 18.3, 357.4, 12.8, 338.6,
      6.1, 341.9,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      -383.5, 156.5, -383.5, 159.8, -389.1, 161, -414.6, 161, -416.8, 169.8, -449, 169.8, -449, 285.3, -397.9, 283.1,
      -389.1, 264.2, -384.6, 257.5, -381.3, 257.5, -379.1, 246.4, -373.5, 244.2, -372.4, 237.5, -368, 235.3, -355.8,
      213.1, -354.6, 197.6, -351.3, 193.1, -353.5, 156.5,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      2.8, 658.2, -1.7, 647.1, -1.7, 637.1, -3.9, 637.1, -1.7, 627.2, -6.1, 613.8, -11.7, 613.8, -9.4, 628.3, -16.1,
      631.6, -49.4, 633.8, -58.3, 638.2, -67.2, 636, -67.2, 640.5, -71.6, 639.4, -71.6, 633.8, -78.3, 634.9, -87.1,
      630.5, -143.7, 638.2, -148.2, 618.3, -148.2, 601.6, -151.5, 597.2, -150.4, 587.2, -153.7, 585, -158.2, 536.1,
      -154.8, 532.8, -149.3, 533.9, -148.2, 530.6, -139.3, 533.9, -98.2, 525, -94.9, 528.4, -91.6, 559.4, -89.4, 559.4,
      -86, 600.5, -82.7, 610.5, -74.9, 609.4, -77.1, 595, -82.7, 595, -81.6, 590.5, -77.1, 590.5, -77.1, 582.8, -87.1,
      518.4, -93.8, 515, -101.6, 516.2, -103.8, 519.5, -124.9, 519.5, -124.9, 525, -131.5, 520.6, -146, 525, -161.5,
      523.9, -163.7, 527.2, -171.5, 528.4, -188.1, 528.4, -190.4, 525, -190.4, 509.5, -198.1, 466.2, -185.9, 464,
      -185.9, 461.8, -157.1, 460.7, -150.4, 456.2, -122.7, 456.2, -122.7, 454, -107.1, 452.9, -101.6, 449.6, -91.6, 454,
      -92.7, 466.2, -90.5, 466.2, -89.4, 489.5, -84.9, 502.8, -87.1, 516.2, -69.4, 513.9, -74.9, 506.2, -74.9, 486.2,
      -81.6, 442.9, -184.8, 456.2, -202.6, 461.8, -202.6, 471.8, -199.2, 471.8, -200.4, 495.1, -197, 498.4, -192.6,
      538.4, -189.3, 540.6, -171.5, 536.1, -167.1, 542.8, -163.7, 542.8, -165.9, 553.9, -162.6, 553.9, -164.8, 563.9,
      -161.5, 570.5, -162.6, 586.1, -159.3, 592.7, -153.7, 632.7, -156, 642.7, -214.8, 649.4, -219.2, 642.7, -223.7,
      642.7, -223.7, 649.4, -231.4, 652.7, -258.1, 653.8, -262.5, 657.1, -284.7, 659.3, -288, 654.9, -294.7, 595,
      -299.1, 592.7, -292.5, 651.6, -290.3, 651.6, -292.5, 660.5, -334.7, 666, -344.7, 668.2, -344.7, 670.4, -353.5,
      669.3, -353.5, 676, -348, 676, -348, 681.5, -343.5, 681.5, -340.2, 676, -330.2, 678.2, -329.1, 674.9, -324.7,
      674.9, -323.6, 678.2, -318, 678.2, -315.8, 671.6, -295.8, 673.8, -294.7, 669.3, -289.2, 669.3, -288, 673.8,
      -282.5, 673.8, -282.5, 667.1, -276.9, 667.1, -276.9, 671.6, -270.3, 671.6, -270.3, 664.9, -258.1, 669.3, -257,
      663.8, -247, 667.1, -245.9, 662.7, -233.7, 666, -233.7, 661.6, -229.2, 661.6, -229.2, 666, -224.8, 666, -221.4,
      659.3, -210.3, 662.7, -209.2, 657.1, -204.8, 657.1, -201.5, 661.6, -198.1, 660.5, -198.1, 654.9, -190.4, 654.9,
      -190.4, 659.3, -185.9, 659.3, -185.9, 654.9, -180.4, 653.8, -179.3, 657.1, -173.7, 657.1, -171.5, 651.6, -167.1,
      652.7, -167.1, 657.1, -163.7, 657.1, -159.3, 650.5, -154.8, 651.6, -154.8, 654.9, -149.3, 654.9, -149.3, 649.4,
      -137.1, 652.7, -136, 647.1, -129.3, 649.4, -128.2, 641.6, -124.9, 641.6, -124.9, 646, -119.3, 646, -119.3, 649.4,
      -114.9, 649.4, -111.6, 642.7, -108.2, 642.7, -107.1, 648.2, -102.7, 648.2, -101.6, 642.7, -94.9, 642.7, -94.9,
      647.1, -89.4, 647.1, -92.7, 641.6, -71.6, 642.7, -71.6, 657.1, -10.5, 644.9, -3.9, 650.5, 6.1, 729.3, 11.7, 729.3,
    ]),
  },
  {
    name: "Lawn, RLC",
    kind: "lawn",
    outline: pts([
      -59.4, -74.4, -48.3, -74.4, -46.1, -81, -27.2, -89.9, 10.5, -92.1, 32.7, -85.5, 32.7, -82.1, 41.6, -74.4, 46.1,
      -74.4, 47.2, -78.8, 54.9, -82.1, 83.8, -84.4, 99.3, -79.9, 99.3, -76.6, 116, -66.6, 130.4, -68.8, 129.3, -121,
      56.1, -109.9, 56.1, -107.7, 47.2, -107.7, 47.2, -104.3, 35, -106.6, 35, -104.3, 28.3, -105.5, -69.4, -89.9,
    ]),
  },
  {
    name: "Lawn, RLC east",
    kind: "lawn",
    outline: pts([
      -175.9, -57.7, -162.6, -37.7, -159.3, -23.3, -146, -23.3, -150.4, -28.9, -152.6, -42.2, -149.3, -53.3, -130.4,
      -55.5, -120.4, -53.3, -123.8, -66.6, -120.4, -66.6, -118.2, -72.2, -74.9, -73.3, -74.9, -75.5, -69.4, -73.3,
      -73.8, -83.3, -79.4, -87.7, -91.6, -87.7, -94.9, -83.3, -106, -81, -123.8, -84.4, -126, -81, -136, -79.9, -136,
      -76.6, -162.6, -72.2, -163.7, -68.8, -172.6, -65.5, -181.5, -65.5, -181.5, -61.1,
    ]),
  },
  {
    name: "Lawn, RLC east",
    kind: "lawn",
    outline: pts([-90.5, 23.3, -87.1, 23.3, -87.1, -10, -124.9, -12.2, -126, 44.4, -92.7, 45.5]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      -568.9, 274.2, -565.5, 274.2, -565.5, 278.6, -568.9, 280.8, -563.3, 284.2, -551.1, 284.2, -547.8, 266.4, -501.2,
      265.3, -496.7, 267.5, -496.7, 274.2, -494.5, 274.2, -496.7, 287.5, -463.4, 286.4, -464.5, 258.6, -568.9, 257.5,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      -224.8, 677.1, -218.1, 684.9, -218.1, 708.2, -212.6, 709.3, -212.6, 713.7, -217, 713.7, -214.8, 729.3, -204.8,
      729.3, -212.6, 680.4, -209.2, 672.7, -172.6, 670.4, -172.6, 667.1, -158.2, 666, -149.3, 667.1, -150.4, 673.8,
      -148.2, 673.8, -147.1, 682.7, -142.6, 683.8, -146, 698.2, -141.5, 728.2, -131.5, 728.2, -139.3, 666, -129.3,
      663.8, -129.3, 656, -143.7, 657.1, -144.9, 660.5, -197, 663.8, -205.9, 668.2, -214.8, 667.1, -224.8, 670.4,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      170.4, -63.3, 174.8, -61.1, 178.2, -65.5, 200.4, -76.6, 202.6, -112.1, 200.4, -119.9, 183.7, -124.3, 183.7,
      -126.5, 170.4, -127.7,
    ]),
  },
  {
    name: "Lawn, RLC",
    kind: "lawn",
    outline: pts([
      151.5, 66.6, 151.5, 51.1, 133.8, 51.1, 122.7, 47.7, 97.1, 48.8, 96, 63.3, 104.9, 64.4, 103.8, 78.8, 106, 82.1,
      141.5, 83.3,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      -351.3, 720.4, -358, 689.3, -387.9, 690.4, -384.6, 720.4, -390.2, 720.4, -391.3, 697.1, -392.4, 693.8, -396.8,
      693.8, -396.8, 708.2, -392.4, 710.4, -392.4, 713.7, -393.5, 720.4, -400.2, 720.4, -401.3, 709.3, -399, 707.1,
      -402.4, 707.1, -401.3, 699.3, -406.8, 693.8, -405.7, 707.1, -411.3, 710.4, -404.6, 710.4, -402.4, 721.5, -409,
      725.9, -386.8, 722.6, -382.4, 723.7, -382.4, 729.3, -379.1, 730.4, -352.4, 730.4,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      322.5, 136.5, 325.8, 137.6, 417.9, 136.5, 416.8, 119.9, 372.4, 122.1, 371.3, 118.8, 333.6, 118.8, 322.5, 132.1,
    ]),
  },
  {
    name: "Lawn, RLC",
    kind: "lawn",
    outline: pts([
      -84.9, 84.4, -71.6, 82.1, -66, 85.5, -17.2, 84.4, -17.2, 86.6, -10.5, 86.6, -2.8, 84.4, -2.8, 71, -66, 71, -66,
      66.6, -72.7, 78.8, -77.1, 78.8, -77.1, 71, -81.6, 71, -82.7, 78.8, -86, 78.8,
    ]),
  },
  {
    name: "Lawn, RLC east",
    kind: "lawn",
    outline: pts([
      -117.1, -50, -113.8, -38.9, -104.9, -41.1, -89.4, -38.9, -87.1, -41.1, -87.1, -64.4, -56.1, -64.4, -56.1, -66.6,
      -73.8, -69.9, -116, -67.7, -116, -53.3, -120.4, -51.1,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      179.3, 141, 187, 135.4, 183.7, 104.3, 179.3, 94.4, 159.3, 94.4, 158.2, 98.8, 162.6, 103.2, 161.5, 124.3, 174.8,
      132.1, 172.6, 147.6, 177, 149.9,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      -224.8, 578.3, -230.3, 578.3, -231.4, 575, -231.4, 571.7, -227, 571.7, -230.3, 546.1, -239.2, 547.2, -239.2,
      549.5, -233.7, 549.5, -233.7, 552.8, -237, 552.8, -235.9, 578.3, -233.7, 591.6, -230.3, 591.6, -230.3, 609.4,
      -224.8, 640.5, -219.2, 638.2, -217, 642.7,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      -8.3, 576.1, -11.7, 572.8, -11.7, 556.1, -17.2, 541.7, -15, 535, -17.2, 518.4, -20.5, 506.2, -26.1, 506.2, -27.2,
      510.6, -22.8, 511.7, -25, 529.5, -22.8, 529.5, -16.1, 571.7, -16.1, 593.9, -12.8, 609.4, -6.1, 610.5,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      -457.9, 586.1, -456.8, 595, -453.4, 597.2, -451.2, 632.7, -449, 632.7, -447.9, 644.9, -445.7, 644.9, -445.7,
      639.4, -439, 641.6, -445.7, 588.3, -449, 585, -446.8, 577.2, -454.5, 576.1,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      -416.8, 683.8, -414.6, 688.2, -397.9, 684.9, -397.9, 690.4, -395.7, 690.4, -393.5, 682.7, -389.1, 682.7, -385.7,
      687.1, -385.7, 681.5, -370.2, 680.4, -370.2, 683.8, -366.9, 683.8, -366.9, 679.3, -360.2, 679.3, -363.5, 662.7,
      -366.9, 662.7, -368, 671.6, -421.2, 678.2, -432.3, 683.8,
    ]),
  },
  {
    name: "Lawn, RLC",
    kind: "lawn",
    outline: pts([5, 82.1, 13.9, 85.5, 47.2, 85.5, 54.9, 81, 54.9, 75.5, 50.5, 73.3, 9.4, 73.3, 5, 75.5]),
  },
  {
    name: "Lawn, RLC",
    kind: "lawn",
    outline: pts([28.3, -78.8, 7.2, -85.5, -26.1, -83.3, -35, -77.7, -29.4, -74.4, 27.2, -74.4]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      429, 22.2, 427.9, 27.8, 423.5, 30, 426.8, 34.4, 452.3, 33.3, 451.2, 22.2, 461.2, 22.2, 461.2, 18.9, 424.6, 20,
    ]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([169.3, 518.4, 178.2, 515, 181.5, 507.3, 180.4, 490.6, 173.7, 484, 172.6, 471.8, 170.4, 471.8]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([405.7, -135.4, 409, -137.6, 402.4, -143.2, 384.6, -144.3, 366.9, -139.9, 348, -139.9, 342.4, -136.5]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      -267, 683.8, -228.1, 676, -228.1, 670.4, -251.4, 671.6, -252.5, 673.8, -258.1, 672.7, -259.2, 678.2, -270.3, 676,
      -278.1, 678.2, -280.3, 682.7,
    ]),
  },
  { name: "Lawn, RLC east", kind: "lawn", outline: pts([-117.1, -22.2, -87.1, -23.3, -89.4, -35.5, -117.1, -34.4]) },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([-77.1, 656, -77.1, 650.5, -83.8, 648.2, -89.4, 652.7, -122.7, 652.7, -126, 660.5]),
  },
  {
    name: "Lawn",
    kind: "lawn",
    outline: pts([
      152.6, 143.2, 148.2, 141, 148.2, 137.6, 153.7, 139.9, 151.5, 129.9, 153.7, 117.7, 148.2, 103.2, 143.7, 103.2,
      147.1, 115.4, 144.9, 118.8, 146, 147.6, 142.6, 147.6, 142.6, 151, 147.1, 151,
    ]),
  },
  {
    name: "Lawn, RLC",
    kind: "lawn",
    outline: pts([109.3, 6.7, 110.4, 14.4, 122.7, 17.8, 127.1, 14.4, 127.1, -0, 112.7, -2.2]),
  },
  { name: "Lawn", kind: "lawn", outline: pts([553.3, -155.4, 542.2, -155.4, 543.3, -129.9, 552.2, -129.9]) },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([-68.3, 631.6, -66, 633.8, -47.2, 632.7, -47.2, 630.5, -15, 626, -29.4, 512.8, -82.7, 519.5]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([
      -361.3, 628.3, -358, 634.9, -359.1, 651.6, -356.9, 651.6, -354.6, 663.8, -321.3, 661.6, -293.6, 654.9, -298,
      631.6, -296.9, 619.4, -300.3, 619.4, -301.4, 614.9, -303.6, 582.8, -308, 561.7, -366.9, 568.3,
    ]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([-430.1, 676, -370.2, 667.1, -372.4, 634.9, -376.8, 621.6, -383.5, 571.7, -443.4, 579.4]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([
      -146, 593.9, -143.7, 632.7, -138.2, 634.9, -120.4, 631.6, -110.4, 632.7, -103.8, 629.4, -84.9, 627.2, -83.8,
      617.2, -87.1, 613.8, -87.1, 595, -90.5, 591.6, -92.7, 560.6, -96, 553.9, -98.2, 531.7, -154.8, 538.4,
    ]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([
      -184.8, 523.9, -89.4, 511.7, -97.1, 455.1, -138.2, 461.8, -162.6, 461.8, -162.6, 464, -170.4, 466.2, -190.4,
      467.3, -192.6, 469.5,
    ]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([
      -219.2, 613.8, -215.9, 618.3, -212.6, 642.7, -189.3, 642.7, -188.1, 640.5, -158.2, 636, -158.2, 614.9, -160.4,
      614.9, -162.6, 606.1, -170.4, 542.8, -190.4, 542.8, -224.8, 548.3,
    ]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([
      -295.8, 576.1, -293.6, 576.1, -291.4, 588.3, -283.6, 653.8, -275.8, 654.9, -258.1, 650.5, -245.9, 651.6, -244.8,
      648.2, -229.2, 646, -234.8, 596.1, -235.9, 590.5, -238.1, 590.5, -239.2, 552.8, -295.8, 557.2,
    ]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([
      -66, 662.7, -63.8, 664.9, -59.4, 710.4, -53.8, 733.7, -51.6, 735.9, -37.2, 735.9, -37.2, 731.5, -16.1, 731.5, -15,
      735.9, -6.1, 735.9, -6.1, 733.7, 2.8, 732.6, -9.4, 650.5, -63.8, 657.1,
    ]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([
      -71.6, 720.4, -81.6, 660.5, -136, 668.2, -132.6, 700.4, -124.9, 735.9, -122.7, 735.9, -122.7, 731.5, -90.5, 731.5,
      -90.5, 734.8, -76, 733.7, -76, 735.9, -72.7, 735.9,
    ]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([
      -199.2, 733.7, -197, 731.5, -180.4, 731.5, -180.4, 735.9, -177, 735.9, -177, 731.5, -163.7, 731.5, -163.7, 734.8,
      -144.9, 734.8, -143.7, 727.1, -148.2, 713.7, -153.7, 670.4, -180.4, 671.6, -182.6, 674.9, -208.1, 678.2,
    ]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([
      -348, 727.1, -343.5, 735.9, -336.9, 732.6, -336.9, 734.8, -329.1, 735.9, -324.7, 734.8, -324.7, 731.5, -299.1,
      731.5, -299.1, 735.9, -283.6, 733.7, -289.2, 679.3, -353.5, 686,
    ]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([
      -220.3, 699.3, -224.8, 693.8, -224.8, 680.4, -280.3, 688.2, -275.8, 714.8, -276.9, 728.2, -273.6, 728.2, -272.5,
      734.8, -262.5, 735.9, -261.4, 731.5, -255.9, 731.5, -255.9, 735.9, -250.3, 735.9, -250.3, 731.5, -228.1, 731.5,
      -228.1, 734.8, -225.9, 734.8, -225.9, 731.5, -221.4, 731.5, -221.4, 735.9, -218.1, 735.9,
    ]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([-544.5, 284.2, -501.2, 283.1, -501.2, 270.8, -503.4, 269.7, -544.5, 270.8]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([537.8, 582.8, 541.1, 582.8, 541.1, 585, 551.1, 583.9, 554.4, 562.8, 543.3, 560.6]),
  },
  {
    name: "Sports field",
    kind: "sport",
    outline: pts([541.1, 538.4, 543.3, 540.6, 552.2, 539.5, 556.7, 520.6, 555.6, 518.4, 544.5, 518.4]),
  },
  { name: "Parking (UNIL)", kind: "parking", outline: pts([-421.2, 363, -515.6, 363, -515.6, 456.2, -421.2, 456.2]) },
  { name: "Parking (PSE)", kind: "parking", outline: pts([417.9, -132.1, 326.9, -132.1, 326.9, -50, 417.9, -50]) },
  { name: "Parking (AAD)", kind: "parking", outline: pts([407.9, 325.2, 291.4, 325.2, 291.4, 367.4, 393.5, 367.4]) },
  { name: "Parking (BS)", kind: "parking", outline: pts([-200.4, 288.6, -232.5, 288.6, -232.5, 351.9, -200.4, 351.9]) },
  {
    name: "Parking (Forel)",
    kind: "parking",
    outline: pts([-296.9, -2.2, -308, -2.2, -363.5, 25.5, -369.1, 36.6, -296.9, 33.3]),
  },
  { name: "Parking (PH)", kind: "parking", outline: pts([-149.3, 262, -194.8, 262, -194.8, 291.9, -149.3, 291.9]) },
  {
    name: "Place Cosandey",
    kind: "plaza",
    outline: pts([
      134.9, -78.8, 141.5, -76.6, 142.6, -40, 138.2, -40, 133.8, -34.4, 133.8, -30, 142.6, -26.6, 142.6, -23.3, 133.8,
      -24.4, 132.6, -18.9, 130.4, -18.9, 130.4, -11.1, 127.1, -11.1, 127.1, -4.4, 130.4, -4.4, 133.8, 10, 129.3, 23.3,
      142.6, 23.3, 142.6, 26.6, 147.1, 30, 156, 27.8, 156, 36.6, 165.9, 35.5, 168.2, 30, 178.2, 24.4, 179.3, 18.9,
      183.7, 17.8, 183.7, 4.4, 178.2, 3.3, 172.6, -4.4, 168.2, -5.6, 168.2, -10, 181.5, -11.1, 181.5, -23.3, 167.1,
      -23.3, 165.9, -35.5, 171.5, -37.7, 173.7, -42.2, 182.6, -42.2, 182.6, -53.3, 174.8, -53.3, 165.9, -62.2, 161.5,
      -62.2, 161.5, -65.5, 165.9, -65.5, 165.9, -72.2, 153.7, -74.4, 153.7, -69.9, 149.3, -69.9, 147.1, -76.6, 149.3,
      -76.6, 149.3, -79.9, 157.1, -79.9, 157.1, -86.6, 141.5, -84.4, 140.4, -116.6, 134.9, -116.6,
    ]),
  },
  {
    name: "Pedestrian area",
    kind: "plaza",
    outline: pts([
      -506.7, 299.7, -506.7, 308.6, -501.2, 308.6, -497.8, 298.6, -422.4, 297.5, -421.2, 303, -417.9, 304.1, -417.9,
      310.8, -413.5, 310.8, -413.5, 299.7, -410.1, 299.7, -410.1, 297.5, -363.5, 294.2, -363.5, 289.7, -385.7, 287.5,
      -385.7, 280.8, -378, 273.1, -378, 268.6, -374.6, 267.5, -371.3, 255.3, -375.7, 255.3, -376.8, 263.1, -383.5,
      265.3, -383.5, 272, -389.1, 275.3, -390.2, 280.8, -394.6, 283.1, -396.8, 288.6, -455.7, 289.7, -455.7, 284.2,
      -452.3, 284.2, -453.4, 194.3, -455.7, 194.3, -455.7, 172.1, -460.1, 172.1, -460.1, 289.7, -520, 291.9, -521.1,
      298.6,
    ]),
  },
  {
    name: "Pedestrian area",
    kind: "plaza",
    outline: pts([
      -354.6, 151, -348, 152.1, -348, 184.3, -345.8, 184.3, -345.8, 188.7, -349.1, 193.1, -350.2, 210.9, -359.1, 225.3,
      -359.1, 230.9, -351.3, 229.8, -351.3, 224.2, -346.9, 218.7, -319.1, 219.8, -320.2, 213.1, -323.6, 212, -343.5,
      212, -340.2, 188.7, -341.3, 152.1, -338, 151, -338, 146.5, -354.6, 146.5,
    ]),
  },
  {
    name: "Pedestrian area",
    kind: "plaza",
    outline: pts([-400.2, 157.6, -376.8, 152.1, -358, 151, -358, 146.5, -385.7, 146.5, -416.8, 151, -416.8, 156.5]),
  },
  {
    name: "Place Cosandey",
    kind: "plaza",
    outline: pts([
      94.9, 22.2, 90.5, 22.2, 89.4, 36.6, 103.8, 32.2, 104.9, 28.9, 111.6, 26.6, 111.6, 22.2, 103.8, 22.2, 102.7, 3.3,
      94.9, 3.3,
    ]),
  },
  {
    name: "Pedestrian area",
    kind: "plaza",
    outline: pts([
      164.8, -103.2, 160.4, -103.2, 157.1, -117.7, 141.5, -118.8, 141.5, -114.3, 149.3, -113.2, 148.2, -103.2, 153.7,
      -103.2, 154.8, -92.1, 164.8, -92.1,
    ]),
  },
  {
    name: "Pedestrian area",
    kind: "plaza",
    outline: pts([188.1, 66.6, 179.3, 66.6, 180.4, 89.9, 184.8, 98.8, 189.3, 98.8]),
  },
  {
    name: "Pedestrian area",
    kind: "plaza",
    outline: pts([
      150.4, 93.2, 154.8, 93.2, 158.2, 88.8, 175.9, 89.9, 175.9, 84.4, 164.8, 84.4, 160.4, 78.8, 152.6, 78.8, 152.6,
      84.4, 149.3, 84.4,
    ]),
  },
  {
    name: "Place Cosandey",
    kind: "plaza",
    outline: pts([
      159.3, 75.5, 161.5, 64.4, 173.7, 64.4, 173.7, 59.9, 167.1, 57.7, 163.7, 52.2, 159.3, 52.2, 153.7, 75.5,
    ]),
  },
  {
    name: "La Sorge",
    kind: "water",
    outline: pts([
      75.2, 740.4, 75.1, 704.3, 85.4, 693.4, 106.9, 678.6, 119.6, 648.7, 118.3, 617.3, 93.5, 591.1, 74.3, 564.2, 49.1,
      552.3, 41.7, 524, 26.7, 501, -3.2, 480, -26.3, 445.9, -46.7, 418.8, -76.5, 402.8, -119.1, 400.4, -163.1, 397.2,
      -187.5, 415.5, -206.3, 434.2, -231, 449.4, -277.1, 453.7, -318, 455.9, -342.8, 453.8, -362.9, 443.7, -385.2,
      462.1, -411.9, 486.7, -429.1, 507.3, -452.1, 509.2, -473.1, 503, -491.5, 482.7, -524, 487.1, -570.7, 500.4,
      -569.3, 505.2, -522.8, 491.9, -493.1, 487.5, -475.9, 507.2, -452.5, 514.2, -426.7, 511.7, -408.3, 490.1, -381.8,
      465.9, -361.9, 448.7, -344.2, 458.6, -318, 460.9, -276.7, 458.7, -229.6, 454.2, -203.3, 438.2, -184.3, 419.3,
      -162.1, 402, -119.5, 405.4, -77.7, 407.6, -49.9, 422.6, -30.3, 448.7, -6.8, 483.4, 23.3, 504.6, 37.1, 526, 45.3,
      555.5, 71.1, 568, 89.7, 594.3, 113.7, 619.3, 114.6, 647.7, 102.9, 675.6, 82.2, 689.6, 70.3, 703.1, 70.2, 740.4,
    ]),
  },
  {
    name: "La Sorge",
    kind: "water",
    outline: pts([
      213.7, 367.4, 214.8, 360.8, 212.6, 347.4, 215.9, 336.3, 213.7, 334.1, 210.3, 334.1, 208.1, 337.4, 205.9, 337.4,
      207, 346.3, 210.3, 346.3, 211.5, 353, 211.5, 359.6, 209.2, 361.9, 209.2, 365.2, 204.8, 366.3, 204.8, 373, 208.1,
      373,
    ]),
  },
];

/** [x, z, w, d, angle, h, ...] to houses */
function houses(a: number[]): House[] {
  const out: House[] = [];
  for (let i = 0; i + 5 < a.length; i += 6)
    out.push({ x: a[i], z: a[i + 1], w: a[i + 2], d: a[i + 3], angle: a[i + 4], h: a[i + 5] });
  return out;
}

/**
 * Houses of Ecublens (west of Avenue du Tir-Federal) and of Saint-Sulpice and Chavannes (south of Route
 * Cantonale), from the map's house shapes: not campus buildings, just the town round it. Optional to draw.
 */
export const HOUSES: House[] = houses([
  743.0, 727.8, 25.5, 22.6, 1.27, 12, 634.8, 734.8, 11.3, 7.0, 2.47, 7, 612.7, 730.9, 23.3, 14.4, 3.14, 12, 562.7,
  733.1, 19.0, 10.3, 0.03, 9, 539.6, 732.1, 13.8, 8.9, 0.93, 7, 408.6, 724.4, 15.5, 6.5, 0.4, 7, 430.4, 716.4, 19.7,
  17.6, 2.1, 12, 456.4, 710.7, 21.5, 18.4, 2.17, 12, 631.6, 699.2, 40.6, 23.8, 1.92, 12, 482.2, 707.4, 19.9, 17.5, 2.14,
  12, 579.6, 703.0, 26.8, 16.3, 1.88, 12, 775.5, 689.3, 16.0, 9.3, 1.49, 7, 776.3, 672.8, 12.2, 8.8, 1.77, 7, 748.2,
  662.6, 11.3, 6.0, 2.5, 7, 733.2, 662.3, 9.7, 7.6, 0.61, 7, 702.9, 645.2, 19.2, 16.8, 2.35, 12, 796.4, 627.1, 26.7,
  11.2, 1.57, 9, 554.5, 631.5, 19.9, 15.2, 0.73, 9, 671.6, 626.3, 8.6, 7.6, 1.08, 7, 673.4, 607.8, 21.8, 19.6, 2.0, 12,
  797.0, 596.3, 16.0, 11.5, 1.92, 9, 505.3, 589.3, 11.0, 6.7, 0.39, 7, 643.4, 565.7, 16.6, 8.5, 0.2, 7, 770.6, 552.6,
  20.9, 15.7, 0.21, 12, 561.7, 556.1, 6.7, 5.5, 1.57, 7, 782.7, 536.3, 25.8, 16.5, 1.22, 12, 747.8, 521.7, 26.1, 17.8,
  0.09, 12, 792.0, 508.3, 21.3, 20.3, 2.61, 12, 545.5, 501.8, 34.5, 23.4, 0.47, 12, 721.4, 504.1, 24.4, 22.5, 2.76, 12,
  597.4, 490.0, 21.5, 18.0, 2.68, 12, 681.2, 481.6, 33.0, 24.0, 2.64, 12, 796.5, 485.4, 12.0, 11.0, 0.46, 7, 762.8,
  477.4, 28.7, 20.7, 2.6, 12, 569.7, 484.2, 12.0, 8.9, 0.37, 7, 798.9, 474.6, 9.6, 7.6, 2.05, 7, 725.6, 466.2, 12.2,
  11.6, 0.98, 7, 610.0, 458.7, 18.6, 12.6, 1.34, 9, 779.8, 458.5, 8.9, 7.4, 2.29, 7, 705.6, 448.8, 26.7, 18.3, 0.69, 12,
  578.4, 444.0, 23.2, 13.2, 0.55, 9, 744.9, 426.0, 33.4, 15.6, 2.03, 12, 549.2, 430.4, 20.0, 16.0, 0.78, 9, 660.4,
  423.1, 20.0, 19.0, 1.9, 12, 517.7, 428.1, 18.0, 6.2, 0.48, 7, 719.3, 417.3, 24.8, 21.6, 1.52, 12, 619.9, 419.1, 18.3,
  16.3, 0.11, 9, 696.0, 412.9, 12.2, 8.9, 3.14, 7, 488.7, 414.1, 10.0, 6.3, 0.37, 7, 591.0, 400.0, 28.4, 16.3, 1.52, 12,
  564.8, 400.4, 21.4, 15.9, 0.75, 12, 675.2, 393.6, 27.6, 18.3, 2.12, 12, 538.9, 391.3, 22.3, 22.4, 0.79, 12, 764.3,
  384.4, 27.0, 16.5, 1.77, 12, 634.6, 382.9, 29.5, 20.6, 0.96, 12, 733.7, 379.0, 12.7, 11.4, 2.12, 7, 516.0, 375.7,
  20.4, 16.9, 0.64, 12, 583.6, 366.2, 30.3, 16.3, 0.1, 12, 654.3, 364.1, 24.3, 19.4, 2.64, 12, 793.2, 361.8, 22.5, 18.0,
  1.67, 12, 493.6, 362.1, 24.2, 16.5, 0.18, 12, 742.0, 357.0, 22.6, 19.3, 3.09, 12, 463.6, 348.8, 14.7, 12.5, 2.17, 9,
  548.9, 343.3, 29.8, 19.9, 2.91, 12, 710.6, 339.7, 25.9, 15.1, 0.46, 12, 599.9, 338.3, 26.8, 15.9, 0.04, 12, 798.2,
  333.0, 17.8, 7.9, 1.59, 7, 756.4, 325.2, 26.8, 17.9, 1.68, 12, 517.3, 327.8, 26.7, 15.6, 0.17, 12, 571.9, 315.3, 21.8,
  16.0, 0.36, 12, 677.3, 308.5, 24.5, 19.4, 0.71, 12, 609.0, 309.5, 29.7, 17.3, 0.52, 12, 490.2, 304.9, 30.9, 15.6,
  1.43, 12, 724.7, 306.3, 24.0, 17.6, 1.72, 12, 536.4, 302.9, 27.8, 18.7, 0.32, 12, 586.9, 285.5, 21.5, 17.6, 2.36, 12,
  690.4, 279.7, 25.4, 20.7, 2.35, 12, 562.3, 278.8, 21.5, 14.3, 1.8, 9, 732.6, 280.1, 13.0, 7.0, 0.31, 7, 706.0, 254.3,
  24.1, 18.3, 2.29, 12, 526.6, 254.3, 30.6, 16.9, 0.52, 12, 781.6, 241.9, 18.8, 18.1, 1.74, 12, 724.2, 224.2, 23.1,
  18.5, 2.34, 12, 797.2, 203.1, 20.4, 11.1, 1.65, 9, 737.9, 195.6, 27.9, 16.7, 2.11, 12, 687.4, 164.4, 36.2, 22.5, 0.58,
  12, 799.3, 168.7, 11.3, 6.0, 1.63, 7, 753.7, 164.8, 19.5, 14.6, 1.83, 9, 650.5, 142.7, 27.8, 23.3, 0.75, 12, 766.1,
  140.6, 20.5, 14.7, 1.34, 9, 715.4, 142.2, 18.1, 14.2, 2.79, 9, 722.9, 124.2, 16.1, 13.6, 0.08, 9, 668.3, 118.2, 20.9,
  10.4, 0.55, 9, 608.2, 114.6, 26.4, 18.8, 0.27, 12, 748.7, 99.7, 28.7, 16.0, 2.43, 12, 720.4, 94.1, 27.4, 24.2, 1.66,
  12, 678.1, 99.1, 20.6, 15.3, 0.28, 9, 629.4, 99.8, 14.6, 9.0, 0.42, 7, 640.0, 79.7, 20.9, 14.6, 0.64, 9, 691.3, 76.4,
  24.4, 19.2, 2.18, 12, 796.8, 74.4, 26.0, 14.5, 1.25, 12, 767.1, 71.4, 27.0, 18.3, 0.6, 12, 664.6, 60.7, 19.5, 13.1,
  2.06, 9, 781.1, 47.0, 30.5, 16.8, 1.3, 12, 640.5, 53.2, 22.4, 13.9, 2.27, 9, 735.0, 39.2, 29.6, 16.3, 1.85, 12,
  -552.6, 43.5, 27.4, 19.7, 2.73, 12, 658.3, 46.3, 9.6, 6.2, 1.09, 7, 711.6, 34.6, 27.8, 17.4, 2.0, 12, -522.5, 28.6,
  17.6, 13.7, 0.79, 9, 674.0, 23.2, 20.8, 13.8, 0.42, 9, 780.2, 12.8, 19.1, 14.9, 1.67, 9, 748.3, 12.8, 19.9, 13.4,
  1.46, 9, 689.3, 1.6, 53.8, 17.4, 0.19, 12, -559.2, 7.3, 10.6, 6.2, 1.01, 7, -512.0, -11.4, 26.7, 15.3, 0.29, 12,
  -414.8, -13.3, 20.5, 14.8, 2.61, 9, -566.2, -11.1, 9.0, 5.7, 1.54, 7, -386.5, -25.8, 22.1, 16.5, 2.41, 12, -410.4,
  -29.7, 10.5, 8.2, 0.79, 7, -439.8, -33.0, 19.0, 15.9, 2.82, 9, -557.2, -34.3, 14.5, 13.4, 0.04, 9, -347.9, -39.9,
  14.3, 12.0, 0.39, 9, -535.2, -40.8, 15.5, 14.8, 1.14, 9, -329.3, -48.0, 18.1, 17.0, 0.1, 9, -371.4, -52.4, 17.9, 13.6,
  1.14, 9, -413.2, -56.4, 16.6, 13.9, 2.26, 9, -447.8, -58.6, 18.1, 15.4, 2.91, 9, -536.3, -67.3, 41.8, 17.8, 2.39, 12,
  -348.5, -66.8, 20.0, 18.2, 1.91, 12, -303.9, -64.3, 15.9, 12.6, 2.86, 9, -476.4, -69.8, 22.9, 18.0, 2.66, 12, -390.7,
  -69.0, 12.4, 9.1, 3.07, 7, -432.2, -74.3, 14.6, 12.9, 2.22, 9, -270.5, -79.0, 25.1, 20.3, 2.95, 12, 776.3, -79.3,
  12.9, 9.5, 1.68, 7, 763.7, -77.9, 13.7, 11.6, 2.61, 7, -321.5, -84.6, 15.5, 14.0, 2.69, 9, -563.1, -91.3, 21.9, 17.3,
  0.9, 12, -454.8, -91.8, 14.6, 11.9, 1.81, 9, -420.4, -94.0, 21.1, 13.0, 0.33, 9, -344.8, -101.0, 20.1, 13.5, 1.61, 9,
  -205.7, -99.9, 23.3, 12.0, 2.52, 9, -301.8, -97.2, 15.9, 13.5, 2.44, 9, 792.5, -101.6, 19.0, 10.1, 3.13, 9, -387.2,
  -102.4, 15.2, 11.3, 2.3, 9, -284.7, -108.7, 22.7, 16.5, 1.83, 12, 742.6, -103.8, 16.7, 10.0, 3.13, 9, 706.0, -104.9,
  19.1, 10.6, 0.04, 9, -483.3, -110.7, 27.1, 13.8, 3.04, 12, -545.1, -115.4, 17.8, 15.3, 2.41, 9, -413.6, -118.6, 25.2,
  16.1, 1.86, 12, -442.2, -111.6, 13.7, 10.2, 0.21, 7, -141.2, -122.1, 46.5, 19.6, 2.84, 12, 657.8, -119.1, 18.3, 13.3,
  1.37, 9, -324.2, -117.3, 13.7, 11.8, 1.03, 9, -252.7, -121.0, 15.7, 13.5, 2.52, 9, 767.3, -126.8, 27.4, 22.3, 2.19,
  12, -365.3, -122.6, 15.0, 14.8, 1.63, 9, 740.3, -125.8, 25.2, 20.4, 0.35, 12, 712.7, -132.8, 32.1, 16.4, 1.69, 12,
  -464.5, -128.8, 14.5, 10.5, 1.11, 7, -94.4, -133.4, 21.7, 15.7, 2.76, 12, -304.5, -138.7, 24.5, 18.0, 1.28, 12,
  -525.4, -135.8, 21.3, 15.4, 2.9, 12, -344.4, -142.5, 17.7, 14.3, 2.16, 9, -440.0, -143.3, 17.0, 15.5, 1.99, 9, -269.6,
  -147.3, 22.3, 15.4, 2.59, 12, -66.8, -147.5, 19.1, 17.2, 1.07, 12, -399.6, -148.9, 16.4, 11.9, 1.99, 9, -40.6, -148.7,
  15.8, 13.6, 0.03, 9, -468.0, -150.7, 16.1, 12.3, 0.21, 9, -506.5, -151.5, 11.6, 9.6, 2.74, 7, 675.5, -152.2, 11.3,
  6.8, 3.1, 7, -5.6, -152.6, 16.7, 5.5, 0.0, 7,
]);

/** m1 metro stations on the map (EPFL, UNIL-Sorge, and Bassenges at the map's north edge) */
export const M1_STATIONS: Station[] = [
  { name: "EPFL", x: 163.7, z: 429.6, heading: 3.142 },
  { name: "UNIL-Sorge", x: -355.4, z: 414.8, heading: 2.646 },
  { name: "Bassenges", x: 268.1, z: 729.3, heading: -1.104 },
];

/** Is (x, z) inside a polygon? */
export function insidePolygon(poly: [number, number][], x: number, z: number) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const BOXES = CAMPUS_BLOCKS.map((b) => {
  const xs = b.outline.map((p) => p[0]);
  const zs = b.outline.map((p) => p[1]);
  return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
});

/** Is (x, z) inside a building footprint, or within m metres of one (m is applied as a box margin)? */
export function insideBlock(x: number, z: number, m = 0) {
  return CAMPUS_BLOCKS.some((b, i) => {
    const [x0, x1, z0, z1] = BOXES[i];
    if (x < x0 - m || x > x1 + m || z < z0 - m || z > z1 + m) return false;
    if (m <= 0) return insidePolygon(b.outline, x, z);
    return (
      insidePolygon(b.outline, x, z) ||
      insidePolygon(b.outline, x - m, z) ||
      insidePolygon(b.outline, x + m, z) ||
      insidePolygon(b.outline, x, z - m) ||
      insidePolygon(b.outline, x, z + m)
    );
  });
}
