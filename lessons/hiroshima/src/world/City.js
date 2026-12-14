import * as THREE from 'three';
import { FarView, HILL_HAZE } from './farView.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  WATER_Y, FORK_Z, TRAM_STOPS, OTA, MOTOYASU, HONKAWA, ISLAND, BRIDGE, HALL, HYPO, PARK, AIOI_ST, EAST_STREETS, ISLAND_STREETS,
  BOUNDS, inWater, onStreet, rng, WalkMap,
} from './layout.js';
import { houseTextures, townHouseTextures, facadeTexture, barkTextures, leafTextures, mossTexture, detail } from './textures.js';
import { trunkGeometry, limbGeometry, clusterGeometry } from './treeParts.js';
import { Puffs } from './Puffs.js';
import { hallIntact, hallRuin, hallFootprint } from './Hall.js';
import { detailGeometry, detailMaterials } from './houseDetail.js';
import { NOM } from './openings.js';
import { tramCar } from './tram.js';
import { aftermath } from './Aftermath.js';
import { Crowd } from './People.js';
import { carParts, lightCarParts } from './car.js';
import { mergeStill } from './mergeStill.js';
import { bridgeFrame, bollardGeometry } from './bridgeDetail.js';
import { merge as mergeFlat, utilityPoleGeometry, utilityPoleFarGeometry, postBoxGeometry, lampStandard, trafficSignal, shelterGeometries, binGeometry, vendingTexture } from './furniture.js';
import { parkMaterials, museumParts, cenotaphShell, craneGeometry, figureGeometry, boothFrame, flameStone, flameGeometry, bellGeometry } from './parkDetail.js';

const DETAIL_CELL = 128; // the solid parts of the houses (frames, sills, lattices) are grouped in squares this wide...
const DETAIL_RADIUS = 130; // ...and only the squares this near the viewer are drawn (the painted front does the rest at a distance)
const HEADSET_CARS = 12; // in the headset, parked cars further off than this are drawn with their light shape
const HEADSET_REACH = 0.35; // in the headset the house detail (and the garden shrubs) shows only about a third as far off as on a computer
const SHRUB_RADIUS = 100; // the garden shrubs (80 triangles each) are drawn only this near
const POLE_RADIUS = 100; // the utility poles are drawn in full only this near (a thin pole of 30 triangles stands in for them further out)
const ROOF_RADIUS = 90; // (the tile columns on the roofs only show fairly close up)

// The city around the hall, built in code, once per moment:
//   before   the wooden city of 1945: about 2,700 houses and shops near you, thousands more further out
//   after    the same streets as rubble, charred posts, burnt trees, the gutted concrete buildings and the ruin
//   rebuilt  1958: new low houses on the east bank, the island turned into the Peace Memorial Park
//   today    a modern city of offices and flats, the park's trees grown, the Flame of Peace and the Peace Bell
// Everything that repeats (houses, roofs, trees, posts) is instanced, so the whole city is a few dozen draw calls.

const NEAR = { x0: BOUNDS.x0 - 70, x1: BOUNDS.x1 + 70, z0: BOUNDS.z0 - 70, z1: BOUNDS.z1 + 70 };
const FAR_R = 950; // houses (as larger clusters) reach this far from the hall
const HALL_AREA = { x0: -6, x1: 30, z0: -24, z1: 28 }; // the hall and its garden: no houses
const HYPO_SITE = { x0: 98, x1: 126, z0: 94, z1: 117 }; // Shima Hospital's plot

// ───────────── shared materials ─────────────

let M = null;
function mats() {
  if (M) return M;
  const roof = detail('roof_d', 5, 3); // (real tiles: CC0, Poly Haven)
  const wall = detail('concrete_n', 2, 2); // the relief of real concrete, over every concrete wall
  const relief = (scale) => ({ normalScale: new THREE.Vector2(scale, scale) });
  // asphalt, grey (the picture is brownish: the colour is mixed towards grey in the shader), tinted per moment
  const bridgeRoad = (color) => {
    const m = new THREE.MeshLambertMaterial({ color, map: detail('asphalt_d'), normalMap: detail('asphalt_n'), ...relief(0.9) });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), diffuseColor.rgb, 0.12);');
    };
    m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; // (a thin layer over the bridge's slab: drawn in front of it)
    return m;
  };
  const fronts = houseTextures(false);
  const newFronts = townHouseTextures('new'), modernFronts = townHouseTextures('modern');
  const barkLive = barkTextures(false), barkChar = barkTextures(true);
  const boatPlanks = boatPlankTexture();
  const foliage = (kind) => thinFar(new THREE.MeshLambertMaterial({ color: 0xffffff, map: leafTextures(kind), vertexColors: true, alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide }), kind === 'leafy' ? 0.45 : 0.65, kind === 'leafy' ? 1.4 : 1.2);
  M = {
    house: new THREE.MeshLambertMaterial({ map: fronts.map, bumpMap: fronts.bump, bumpScale: 1.4 }),
    plinth: new THREE.MeshLambertMaterial({ color: 0x77716a, normalMap: wall, ...relief(1) }), // the stone footing of a house
    ridge: new THREE.MeshLambertMaterial({ color: 0xffffff, normalMap: detail('roof_n', 4, 1), ...relief(0.8) }), // the tiles along a roof's ridge
    kerb: new THREE.MeshLambertMaterial({ color: 0x8a867d }), // the stone kerb along every pavement
    pavement: { before: pavementMaterial('#c9c2b2', 12), rebuilt: pavementMaterial('#bdbab1', 5), today: pavementMaterial('#b3b2ad', 7) }, // the raised pavements: paving flags, one look for all of them
    stopSign: new THREE.MeshLambertMaterial({ color: 0x1f4e8c }), // the tram stop signs
    tuft: new THREE.MeshLambertMaterial({ map: tuftTexture(), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }), // grass against the walls
    tallGrass: new THREE.MeshLambertMaterial({ map: tallTexture(false), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }), // tall grass along fences and walls
    reed: new THREE.MeshLambertMaterial({ map: tallTexture(true), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }), // reeds along the river banks
    beds: [['#d8344f', '#e9667f', '#f4a0b0'], ['#f2c230', '#f08a24', '#f7dc6a'], ['#f4f1ea', '#e8e2cf'], ['#8a58c4', '#b48ae0', '#e9667f']].map((cols, i) => new THREE.MeshLambertMaterial({ map: bedTexture(cols, 140 + i), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide })), // flower beds in the park: red and pink, yellow and orange, white, purple
    flowers: new THREE.MeshLambertMaterial({ map: flowerTexture(), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }), // wild flowers in the grass
    pebble: new THREE.MeshLambertMaterial({ color: 0x8d877d, flatShading: true }), // loose stones
    puddle: new THREE.MeshLambertMaterial({ color: 0x222d34, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), // wet patches in the road
    fence: new THREE.MeshLambertMaterial({ map: fenceTexture(), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }), // the plank fences in front of the houses
    interior: new THREE.MeshBasicMaterial({ map: shopInteriorTexture(), color: 0xb8b8b8 }), // a shop seen through its open door, dimly lit
    bicycle: new THREE.MeshLambertMaterial({ map: bicycleTexture(), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }), // bicycles leaning on walls
    cloth: new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), // bedding airing over fences (coloured one by one)
    hedge: new THREE.MeshLambertMaterial({ map: hedgeTexture(), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }), // clipped hedges behind the fences
    shrub: new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), // garden shrubs (coloured one by one)
    blockWall: new THREE.MeshLambertMaterial({ map: blockWallTexture(), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }), // the block walls and hedges in front of houses today
    houseNew: new THREE.MeshLambertMaterial({ map: newFronts.map, bumpMap: newFronts.bump, bumpScale: 1 }), // the small houses and shops of 1958
    houseModern: new THREE.MeshLambertMaterial({ map: modernFronts.map, bumpMap: modernFronts.bump, bumpScale: 0.8 }), // and of today
    paving: new THREE.MeshLambertMaterial({ color: 0x544f49, normalMap: wall, ...relief(1) }), // the flat stone at a gate
    lantern: new THREE.MeshBasicMaterial({ color: 0xe2552b, side: THREE.DoubleSide }), // glowing paper (not lit: it makes its own light)
    contact: new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: null, map: contactTexture(), transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide }), // the dark ground round a house's foot
    fascia: new THREE.MeshLambertMaterial({ color: 0x3d3027, side: THREE.DoubleSide }), // the boards along the eaves (and the underside of the roof)
    eave: new THREE.MeshLambertMaterial({ map: roof, normalMap: detail('roof_n', 5, 3), ...relief(1), side: THREE.DoubleSide }), // the little eave over a shop front, seen from below too
    roof: new THREE.MeshLambertMaterial({ map: roof, normalMap: detail('roof_n', 5, 3), ...relief(1) }),
    concrete: facadeFit(new THREE.MeshLambertMaterial({ map: facadeTexture('old'), normalMap: wall, ...relief(0.6) })),
    concreteBurnt: facadeFit(new THREE.MeshLambertMaterial({ map: facadeTexture('burnt'), normalMap: wall, ...relief(0.9) })),
    concreteNew: facadeFit(new THREE.MeshLambertMaterial({ map: facadeTexture('new'), normalMap: wall, ...relief(0.5) })),
    modern: facadeFit(new THREE.MeshLambertMaterial({ map: facadeTexture('modern'), normalMap: wall, ...relief(0.4) })),
    flatRoof: new THREE.MeshLambertMaterial({ color: 0x77736c }),
    rubble: new THREE.MeshLambertMaterial({ color: 0x8c8278, map: detail('debris_d', 2, 2), normalMap: detail('debris_n', 2, 2), ...relief(1) }),
    tileScrap: new THREE.MeshLambertMaterial({ map: roof, side: THREE.DoubleSide }), // loose roof tiles lying on the ruins
    sheetScrap: new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), // bent sheets of rusty iron
    char: new THREE.MeshLambertMaterial({ color: 0x1c1816 }),
    bark: new THREE.MeshLambertMaterial({ map: barkLive.map, bumpMap: barkLive.bump, bumpScale: 2 }),
    barkBurnt: new THREE.MeshLambertMaterial({ map: barkChar.map, bumpMap: barkChar.bump, bumpScale: 2 }),
    foliage: { leafy: foliage('leafy'), pine: foliage('pine'), ginkgo: foliage('ginkgo'), cypress: foliage('cypress'), willow: foliage('willow') }, // the leaves of each kind of tree
    stone: new THREE.MeshLambertMaterial({ map: detail('stone_d'), normalMap: detail('stone_n'), ...relief(0.9) }),
    deck: new THREE.MeshLambertMaterial({ color: 0x8f8a80 }), // the bridge's concrete slab
    bridgeRoad: { before: bridgeRoad(0xcfcbc2), rebuilt: bridgeRoad(0xe6e4de), today: bridgeRoad(0xdcdee4), after: bridgeRoad(0x7a746c) }, // its road surface
    moss: new THREE.MeshLambertMaterial({ map: mossTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), // moss on the river walls, above the stain
    waterline: new THREE.MeshLambertMaterial({ color: 0x35402f, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), // the green stain along the river walls
    pole: new THREE.MeshLambertMaterial({ color: 0x4a443e }),
    baluster: new THREE.MeshLambertMaterial({ map: balusterTexture(), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }), // the bridge's balustrade
    globe: new THREE.MeshLambertMaterial({ color: 0xf1ecda, emissive: 0x6b6450 }), // the glass globes of the bridge's lamps
    iron: new THREE.MeshLambertMaterial({ color: 0x2b2b2d }), // drain grates and manhole covers
    postBox: new THREE.MeshLambertMaterial({ color: 0xa8231c }), // the red pillar post boxes
    tinted: new THREE.MeshLambertMaterial({ color: 0xffffff }), // plain boxes coloured one by one: vending machines, shop signs
    benchWood: new THREE.MeshLambertMaterial({ color: 0x7d5c3d }), // park benches
    soil: new THREE.MeshLambertMaterial({ color: 0x4a3a2b, flatShading: true }), // tilled ridges in the vegetable plots
    crop: new THREE.MeshLambertMaterial({ map: cropTexture(), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }), // leafy vegetables, sweet potato and pumpkin vines
    brickStack: new THREE.MeshLambertMaterial({ color: 0xa8654a, flatShading: true }), // a bathhouse's brick chimney
    boatWood: new THREE.MeshLambertMaterial({ color: 0x5f4a38, map: boatPlanks, side: THREE.DoubleSide }), // river boats: tarred planking
    boatTan: new THREE.MeshLambertMaterial({ color: 0x9a7b56, map: boatPlanks, side: THREE.DoubleSide }), // and weathered, unpainted planking
    boatFit: new THREE.MeshLambertMaterial({ color: 0xa88458 }), // their seats, oars and poles: pale wood
    boatWhite: new THREE.MeshLambertMaterial({ color: 0xe6e6e0, map: boatPlanks, side: THREE.DoubleSide }), // and today's, painted white
    boatWhiteFit: new THREE.MeshLambertMaterial({ color: 0xd8d8d2 }),
    boatMotor: new THREE.MeshLambertMaterial({ color: 0x3a3d42 }), // an outboard motor
    signalRed: new THREE.MeshBasicMaterial({ color: 0xc8322a }),
    signalGreen: new THREE.MeshBasicMaterial({ color: 0x2fae6a }),
    signalAmber: new THREE.MeshBasicMaterial({ color: 0xe8a317 }),
    vending: new THREE.MeshBasicMaterial({ map: vendingTexture(), color: 0xdcdcdc }), // the lit fronts of vending machines
    glassPane: new THREE.MeshLambertMaterial({ color: 0xb9d0da, transparent: true, opacity: 0.3, depthWrite: false }), // shelter glass
    wire: new THREE.LineBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.6 }),
    carBody: new THREE.MeshLambertMaterial({ color: 0xffffff }), // car paint (coloured one by one)
    carDark: new THREE.MeshLambertMaterial({ color: 0x16181b }), // car tyres, arches, grilles and trim
    carGlass: new THREE.MeshLambertMaterial({ color: 0x4b5d6e }), // car windows
    carChrome: new THREE.MeshLambertMaterial({ color: 0xcdd0d4 }), // bumpers, rims, trim
    carFront: new THREE.MeshBasicMaterial({ color: 0xfff2c8 }),
    carRear: new THREE.MeshBasicMaterial({ color: 0xa81818 }),
    setts: new THREE.MeshLambertMaterial({ map: settsTexture(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), // the granite setts the tram tracks are laid in (a thin layer over the road: drawn in front of it, so they never flicker through it at a distance)
    railSteel: new THREE.MeshLambertMaterial({ color: 0x6a6a6e }), // the tram rails
    white: new THREE.MeshLambertMaterial({ color: 0xe6e2d8 }),
    concreteLight: new THREE.MeshLambertMaterial({ color: 0xd2cdc2 }),
    darkStone: new THREE.MeshLambertMaterial({ color: 0x5f5d58 }),
    granite: new THREE.MeshStandardMaterial({ color: 0x9a958d, roughness: 0.6 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x6a5a3a, roughness: 0.45, metalness: 0.7 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xb89a4e, roughness: 0.35, metalness: 0.8 }),
    flower: new THREE.MeshLambertMaterial({ color: 0xd8485f }),
  };
  return M;
}

// ───────────── unit shapes (1 m, scaled per instance) ─────────────

/** A quad from four corners with its own UV rectangle. */
function quad(a, b, c, d, u0, v0, u1, v1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1], 2));
  g.computeVertexNormals();
  return g;
}

/**
 * A house's walls: 1 m cube, base at 0, front facing +z. `front`: the u range of the street front in the house
 * texture (shop or home). Two storeys: the upper half of the front uses the upper-floor panel.
 */
function houseBody(front, storeys) {
  const [f0, f1] = front;
  const qs = [];
  if (storeys === 1) qs.push(quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5], f0, 0, f1, 1));
  else {
    qs.push(quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5], f0, 0, f1, 1));
    qs.push(quad([-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5], 0.76, 0, 0.99, 1));
  }
  qs.push(quad([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5], 0.51, 0, 0.74, 1)); // back
  qs.push(quad([0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5], 0.51, 0, 0.74, 1)); // sides
  qs.push(quad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5], 0.51, 0, 0.74, 1));
  return mergeGeometries(qs, false);
}

/**
 * A roof's tint (it multiplies the tile picture), from two random numbers. 'old' (1945): mostly grey-black kawara tiles, some weathered
 * brown, some charcoal and a few pale tin or ash-coated ones. 'new' (1958): fresher tiles too, with some terracotta and green glaze.
 * 'today': greys and slate with now and then a dull red or green.
 */
function roofTone(a, b, kind) {
  const c = new THREE.Color();
  if (kind === 'old') {
    if (a < 0.58) return c.setHSL(0.6, 0.05 + b * 0.07, 0.44 + b * 0.14);
    if (a < 0.74) return c.setHSL(0.06, 0.22 + b * 0.12, 0.42 + b * 0.12); // weathered brown
    if (a < 0.88) return c.setHSL(0.62, 0.05, 0.28 + b * 0.08); // charcoal
    return c.setHSL(0.1, 0.04, 0.62 + b * 0.1); // pale tin
  }
  if (kind === 'new') {
    if (a < 0.5) return c.setHSL(0.6, 0.08, 0.46 + b * 0.16);
    if (a < 0.75) return c.setHSL(0.04, 0.42 + b * 0.1, 0.5 + b * 0.1); // terracotta
    if (a < 0.88) return c.setHSL(0.4, 0.2, 0.42 + b * 0.1); // green glaze
    return c.setHSL(0.6, 0.12, 0.3 + b * 0.08);
  }
  if (a < 0.7) return c.setHSL(0.6, 0.08, 0.4 + b * 0.14);
  if (a < 0.85) return c.setHSL(0.02, 0.32, 0.42 + b * 0.1);
  return c.setHSL(0.38, 0.16, 0.4 + b * 0.1);
}

/** A gable roof: ridge along x, 1 m wide, 1 m deep, 1 m high, its base at 0. */
function gableRoof() {
  const qs = [
    quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0], [-0.5, 1, 0], 0, 0, 1, 1),
    quad([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, 0], [0.5, 1, 0], 0, 0, 1, 1),
  ];
  // the gable ends (triangles), as dark boards
  const tri = (a, b, c) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0.52, 0.6, 0.6, 0.6, 0.56, 0.95], 2));
    g.computeVertexNormals();
    return g;
  };
  qs.push(tri([0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, 0]), tri([-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0]));
  return mergeGeometries(qs, false);
}

/**
 * The tile columns of a gable roof, laid just over the flat roof near the viewer: the same two slopes as gableRoof (ridge along x, 1 m wide,
 * 1 m deep, 1 m high), but each slope runs in `columns` rounded ridges from eave to ridge, so the lower edge is scalloped like a real tiled
 * roof and the light catches every column. The humps are 2 cm high on the unit roof (about 5 cm on a real one).
 */
function roofTiles(columns = 18) {
  const qs = [];
  const amp = 0.02;
  for (const side of [1, -1]) {
    for (let i = 0; i < columns; i++) {
      const x0 = -0.5 + i / columns, x1 = -0.5 + (i + 1) / columns, xm = (x0 + x1) / 2;
      const strip = (a, b, ya, yb) => qs.push(side > 0
        ? quad([a, ya, 0.5], [b, yb, 0.5], [b, yb + 1, 0], [a, ya + 1, 0], i / columns, 0, (i + 1) / columns, 1)
        : quad([b, yb, -0.5], [a, ya, -0.5], [a, ya + 1, 0], [b, yb + 1, 0], i / columns, 0, (i + 1) / columns, 1));
      strip(x0, xm, 0, amp);
      strip(xm, x1, amp, 0);
    }
  }
  return mergeGeometries(qs, false);
}

/**
 * The finishing of a gable roof's edges, seen only close up (same unit roof as gableRoof): a board along each sloping edge of both gable ends
 * (the verge) and a blocky cap on each end of the ridge, standing a little above it.
 */
function roofTrim() {
  const parts = [];
  const b = 0.09; // (the board's height, straight up from the slope, in unit roof heights)
  for (const x of [-0.508, 0.508]) {
    parts.push(quad([x, 0, 0.5], [x, 1, 0], [x, 1 + b, 0], [x, b, 0.5], 0, 0, 1, 1));
    parts.push(quad([x, 1, 0], [x, 0, -0.5], [x, b, -0.5], [x, 1 + b, 0], 0, 0, 1, 1));
  }
  for (const x of [-0.5, 0.5]) parts.push(new THREE.BoxGeometry(0.035, 0.2, 0.09).translate(x * 0.985, 1.02, 0));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
}

// The trim of a house is on every small house in the city (about two thousand), so each part is made from the fewest faces.

/** A house's stone footing: the four outside faces of a 1 m box (no top or bottom: 8 triangles). */
function plinth() {
  return mergeGeometries([
    quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5], 0, 0, 1, 1),
    quad([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5], 0, 0, 1, 1),
    quad([0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5], 0, 0, 1, 1),
    quad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5], 0, 0, 1, 1),
  ], false);
}

/** The ridge tiles: a low peaked prism along x, 1 m wide, 1 m across, 1 m high (two sloping faces and two ends: 6 triangles). */
function ridge() {
  const end = (a, b, c) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
    g.computeVertexNormals();
    return g;
  };
  return mergeGeometries([
    quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0], [-0.5, 1, 0], 0, 0, 4, 1),
    quad([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, 0], [0.5, 1, 0], 0, 0, 4, 1),
    end([0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, 0]),
    end([-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0]),
  ], false);
}

/** The underside of a roof where it overhangs the walls (the roof's own faces are one-sided, so without this you see straight through under the eaves): a 1 m square facing down, at the base. */
function soffit() {
  return quad([-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], 0, 0, 1, 1);
}

/** Granite setts: small square-cut stones laid in staggered rows, a 1.2 m square to the repeat, each stone its own shade, in dark joints. */
function settsTexture() {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = rng(61);
  g.fillStyle = '#2a2826';
  g.fillRect(0, 0, S, S);
  const stone = S / 12; // 10 cm stones
  for (let row = 0; row < 12; row++) {
    for (let i = -1; i < 12; i++) {
      const x = i * stone + (row % 2) * (stone / 2), v = 82 + r() * 46;
      g.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
      g.fillRect(x + 1.5, row * stone + 1.5, stone - 3, stone - 3);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** A tuft of grass: two crossed 0.5 m cards (4 triangles), 0.4 m tall, base at 0. */
function tuft() {
  return mergeGeometries([
    quad([-0.25, 0, 0], [0.25, 0, 0], [0.25, 0.4, 0], [-0.25, 0.4, 0], 0, 0, 1, 1),
    quad([0, 0, 0.25], [0, 0, -0.25], [0, 0.4, -0.25], [0, 0.4, 0.25], 0, 0, 1, 1),
  ], false);
}

/**
 * A bed of flowers, see-through round them: leaves at the foot, thin stems, and a dozen blooms (six or seven petals round a centre) in the given
 * colours (hex strings). Stamped as crossed cards, so a bed seen from any side is a mass of blossom.
 */
function bedTexture(colours, seed) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = rng(seed);
  for (let i = 0; i < 20; i++) { // leaves
    g.fillStyle = `hsl(${95 + r() * 30}, ${38 + r() * 22}%, ${20 + r() * 18}%)`;
    g.beginPath();
    g.ellipse(8 + r() * 112, 118 - r() * 34, 5 + r() * 3, 13 + r() * 8, (r() - 0.5) * 1.3, 0, Math.PI * 2);
    g.fill();
  }
  const blooms = Array.from({ length: 11 }, () => [14 + r() * 100, 18 + r() * 54, 7 + r() * 5]);
  blooms.sort((a, b) => a[1] - b[1]);
  for (const [bx, by, R] of blooms) {
    g.strokeStyle = 'hsl(105, 40%, 24%)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(bx + (r() - 0.5) * 16, 124);
    g.quadraticCurveTo(bx + (r() - 0.5) * 8, (124 + by) / 2, bx, by);
    g.stroke();
    const col = colours[Math.floor(r() * colours.length)];
    const petals = 6 + Math.floor(r() * 2);
    for (let k = 0; k < petals; k++) {
      const a = (k / petals) * Math.PI * 2 + r() * 0.3;
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(bx + Math.cos(a) * R * 0.6, by + Math.sin(a) * R * 0.6, R * 0.62, R * 0.36, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(70, 40, 10, 0.75)';
    g.beginPath();
    g.arc(bx, by, R * 0.28, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A pigeon standing, 0.4 m long, facing +x: a plump body, a head on a short neck with a beak, a tail, and thin legs (about 80 triangles). */
function pigeonGeometry() {
  const parts = [
    new THREE.SphereGeometry(0.5, 8, 5).scale(0.34, 0.2, 0.22).translate(0, 0.19, 0), // the body
    new THREE.SphereGeometry(0.5, 6, 4).scale(0.16, 0.2, 0.14).translate(0.13, 0.27, 0), // the neck and breast
    new THREE.SphereGeometry(0.5, 6, 4).scale(0.11, 0.1, 0.1).translate(0.18, 0.32, 0), // the head
    new THREE.ConeGeometry(0.014, 0.05, 4).rotateZ(-Math.PI / 2).translate(0.27, 0.315, 0), // the beak
    new THREE.BoxGeometry(0.16, 0.012, 0.11).rotateZ(0.25).translate(-0.24, 0.17, 0), // the tail
    new THREE.CylinderGeometry(0.006, 0.006, 0.1, 4).translate(0.02, 0.05, 0.045),
    new THREE.CylinderGeometry(0.006, 0.006, 0.1, 4).translate(0.02, 0.05, -0.045),
  ].map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; });
  return mergeGeometries(parts, false);
}

/** The picture of a vegetable plant: a few broad leaves on short stalks (sweet potato, pumpkin, radish tops), see-through round them. */
function cropTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const rand = rng(61);
  for (let i = 0; i < 7; i++) {
    const x = 12 + rand() * 40, y = 18 + rand() * 40, w = 8 + rand() * 8, h = 6 + rand() * 6;
    g.strokeStyle = '#4a6a2a';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(32, 64);
    g.lineTo(x, y);
    g.stroke();
    g.fillStyle = `hsl(${88 + rand() * 30}, ${40 + rand() * 20}%, ${28 + rand() * 20}%)`;
    g.beginPath();
    g.ellipse(x, y, w, h, (rand() - 0.5) * 1.6, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The picture of a tuft: a handful of blades, see-through round them (alpha-tested). */
function tuftTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const rand = rng(31);
  for (let i = 0; i < 11; i++) {
    const x = 8 + rand() * 48, lean = (rand() - 0.5) * 22, h = 30 + rand() * 30;
    g.fillStyle = `hsl(${72 + rand() * 30}, ${32 + rand() * 20}%, ${34 + rand() * 24}%)`;
    g.beginPath();
    g.moveTo(x - 3, 64);
    g.lineTo(x + lean, 64 - h);
    g.lineTo(x + 3, 64);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A clump of tall grass: three crossed cards (6 triangles), 1 m tall, base at 0. */
function clump() {
  const card = (a) => {
    const c = Math.cos(a) * 0.45, s = Math.sin(a) * 0.45;
    return quad([-c, 0, -s], [c, 0, s], [c, 1, s], [-c, 1, -s], 0, 0, 1, 1);
  };
  return mergeGeometries([card(0), card(Math.PI / 3), card(-Math.PI / 3)], false);
}

/** The picture of tall grass and reeds: long, narrow blades bending over, some with a seed head. */
function tallTexture(reed) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  const rand = rng(reed ? 47 : 43);
  for (let i = 0; i < (reed ? 14 : 18); i++) {
    const x = 6 + rand() * 52, lean = (rand() - 0.5) * (reed ? 14 : 30), h = (reed ? 80 : 56) + rand() * (reed ? 44 : 60);
    g.fillStyle = reed ? `hsl(${58 + rand() * 24}, ${24 + rand() * 16}%, ${30 + rand() * 22}%)` : `hsl(${70 + rand() * 32}, ${30 + rand() * 22}%, ${30 + rand() * 26}%)`;
    g.beginPath();
    g.moveTo(x - 2.5, 128);
    g.quadraticCurveTo(x + lean * 0.3, 128 - h * 0.6, x + lean, 128 - h);
    g.quadraticCurveTo(x + lean * 0.3 + 1, 128 - h * 0.6, x + 2.5, 128);
    g.fill();
    if (rand() < (reed ? 0.5 : 0.35)) { // a seed head
      g.fillStyle = reed ? `hsl(${34 + rand() * 12}, 38%, ${34 + rand() * 18}%)` : `hsl(${48 + rand() * 14}, 34%, ${46 + rand() * 18}%)`;
      g.beginPath();
      g.ellipse(x + lean, 128 - h - 6, 2.4, 8, lean * 0.02, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The picture of a few wild flowers (clover, daisies, buttercups) on short stems in the grass. */
function flowerTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const rand = rng(53);
  const colours = ['#f6f2e6', '#f3d23b', '#c9a1e8', '#ee8fb0', '#ffffff'];
  for (let i = 0; i < 9; i++) {
    const x = 6 + rand() * 52, h = 22 + rand() * 30, lean = (rand() - 0.5) * 8;
    g.strokeStyle = `hsl(${85 + rand() * 25}, 40%, ${30 + rand() * 14}%)`;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, 64);
    g.quadraticCurveTo(x + lean * 0.5, 64 - h * 0.5, x + lean, 64 - h);
    g.stroke();
    g.fillStyle = colours[Math.floor(rand() * colours.length)];
    g.beginPath();
    g.arc(x + lean, 64 - h, 3 + rand() * 2.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 200, 40, 0.9)';
    g.beginPath();
    g.arc(x + lean, 64 - h, 1.2, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Paving flags, one metre each, in a 4 m square tile: pale stone or concrete with thin joints and a slight difference between flags. */
function pavementMaterial(base, wear) {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rgb = base.match(/\w\w/g).map((h) => parseInt(h, 16));
  const flag = S / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const d = (Math.random() - 0.5) * 16;
    g.fillStyle = `rgb(${rgb.map((v) => Math.max(0, Math.min(255, v + d))).join(',')})`;
    g.fillRect(i * flag, j * flag, flag, flag);
  }
  const img = g.getImageData(0, 0, S, S);
  for (let n = 0; n < img.data.length; n += 4) { const d = (Math.random() - 0.5) * 14; img.data[n] += d; img.data[n + 1] += d; img.data[n + 2] += d; }
  g.putImageData(img, 0, 0);
  g.fillStyle = 'rgba(60,56,50,0.55)'; // the joints
  for (let k = 0; k < 4; k++) { g.fillRect(0, k * flag, S, 3); g.fillRect(k * flag, 0, 3, S); }
  // wear: stains where water and mud have lain, and cracks that wander across a flag (`wear` is how many of each)
  for (let n = 0; n < wear; n++) {
    const x = Math.random() * S, y = Math.random() * S, r = 18 + Math.random() * 30;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(70,62,52,0.22)'); grad.addColorStop(1, 'rgba(70,62,52,0)');
    g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.strokeStyle = 'rgba(52,47,41,0.6)'; g.lineWidth = 1.4; g.lineCap = 'round';
  for (let n = 0; n < wear; n++) {
    let x = Math.random() * S, y = Math.random() * S, a = Math.random() * Math.PI * 2;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { a += (Math.random() - 0.5) * 1.2; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshLambertMaterial({ map: tex });
}

/** Lays the paving out in real metres (a flag is 1 m, a texture tile 4 m), whatever size the slab is. */
function pavingUV(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4);
    else uv.setXY(i, (p.getX(i) + p.getZ(i)) / 4, p.getY(i) / 4);
  }
  return geo;
}

/** A fence panel: a 1 m wide, 1 m high flat sheet, front facing +z (the picture has the slats and gaps: see fenceTexture). */
function fence() {
  return quad([-0.5, 0, 0], [0.5, 0, 0], [0.5, 1, 0], [-0.5, 1, 0], 0, 0, 1, 1);
}

/** The picture of a plank fence: a post at each end, two rails and upright slats with gaps (the gaps are see-through: alpha-tested). */
function fenceTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  const wood = (x, y, w, h, l) => { g.fillStyle = `hsl(28, 28%, ${l}%)`; g.fillRect(x, y, w, h); };
  for (let x = 22; x < 234; x += 21) wood(x, 14 + (x % 3) * 2, 14, 100, 30 + (x * 7) % 9); // slats, a little uneven
  wood(0, 6, 256, 12, 22); // top rail
  wood(0, 86, 256, 12, 22); // bottom rail
  wood(0, 0, 15, 128, 26); // the posts at each end
  wood(241, 0, 15, 128, 26);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A low wall of concrete blocks with a hedge growing over it: the front of a house today. */
function blockWallTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  const r = rng(31);
  g.fillStyle = '#a9a59b';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = 'rgba(60,56,50,0.55)'; // the mortar: rows of blocks, each row shifted half a block
  for (let row = 0; row < 4; row++) {
    g.fillRect(0, row * 32, 256, 2);
    for (let x = (row % 2) * 32; x < 256; x += 64) g.fillRect(x, row * 32, 2, 32);
  }
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${0.05 * r()})`; g.fillRect(r() * 256, r() * 128, 3, 3); }
  for (let i = 0; i < 260; i++) { g.fillStyle = `hsl(${95 + r() * 30}, ${35 + r() * 20}%, ${20 + r() * 22}%)`; g.beginPath(); g.arc(r() * 256, r() * 34, 5 + r() * 6, 0, Math.PI * 2); g.fill(); } // the hedge along the top
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** On the bridge's deck, pavements included (onBridge is only the roadway). */
function onDeck(x, z) {
  const s = BRIDGE.stem;
  return (Math.abs(z - BRIDGE.z) < BRIDGE.w / 2 + 0.5 && x > BRIDGE.x0 && x < BRIDGE.x1) || (Math.abs(x - s.x) < s.w / 2 + 0.5 && z > s.z0 && z < s.z1);
}

/** A shop's inside seen through its door: a dark room, shelves of jars and boxes, a counter, a warm lamp. */
function shopInteriorTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const r = rng(71);
  const wall = g.createLinearGradient(0, 0, 0, 128);
  wall.addColorStop(0, '#3a2a1c'); wall.addColorStop(1, '#1a120b');
  g.fillStyle = wall;
  g.fillRect(0, 0, 128, 128);
  for (const y of [18, 48, 78]) { // three shelves of goods
    g.fillStyle = '#5a4128'; g.fillRect(6, y + 22, 116, 4);
    for (let x = 10; x < 116; x += 11) { g.fillStyle = `hsl(${Math.floor(r() * 360)}, ${25 + r() * 25}%, ${28 + r() * 24}%)`; g.fillRect(x, y + 6 + r() * 6, 8, 16 - r() * 6); }
  }
  g.fillStyle = '#6b4a2e'; g.fillRect(0, 104, 128, 24); // the counter
  g.fillStyle = '#8c6a44'; g.fillRect(0, 104, 128, 4);
  const lamp = g.createRadialGradient(64, 8, 2, 64, 8, 70); // a warm lamp overhead
  lamp.addColorStop(0, 'rgba(255,214,140,0.8)'); lamp.addColorStop(1, 'rgba(255,214,140,0)');
  g.fillStyle = lamp; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A bicycle seen from the side: two wheels, a frame, handlebars and a saddle, dark on see-through (alpha-tested). */
function bicycleTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 150;
  const g = c.getContext('2d');
  g.strokeStyle = '#1c1b1a';
  g.fillStyle = '#1c1b1a';
  g.lineWidth = 6;
  for (const x of [58, 198]) { g.beginPath(); g.arc(x, 92, 46, 0, Math.PI * 2); g.stroke(); } // the wheels
  g.lineWidth = 7;
  g.beginPath(); // the frame
  g.moveTo(58, 92); g.lineTo(106, 44); g.lineTo(168, 44); g.lineTo(198, 92); // rear wheel to saddle post, top bar, fork
  g.moveTo(106, 44); g.lineTo(122, 92); g.lineTo(58, 92); // seat stay, chain stay
  g.moveTo(122, 92); g.lineTo(168, 44); // down tube
  g.stroke();
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(168, 44); g.lineTo(176, 18); g.lineTo(196, 14); g.stroke(); // the handlebars
  g.fillRect(92, 32, 30, 9); // the saddle
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The planks of a river boat: lengthwise boards with dark seams between them, grain and a few nail heads. White, so each material tints it. */
function boatPlankTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const r = rng(61);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 256, 256);
  const rows = 6, h = 256 / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * h;
    g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.12})`; // each board a little darker or lighter
    g.fillRect(0, y, 256, h);
    for (let k = 0; k < 30; k++) { // grain
      g.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.1})`;
      g.lineWidth = 1;
      const yy = y + 4 + r() * (h - 7);
      g.beginPath();
      g.moveTo(0, yy);
      g.bezierCurveTo(80, yy + r() * 3 - 1.5, 170, yy + r() * 3 - 1.5, 256, yy + r() * 2 - 1);
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.6)'; // the seam
    g.fillRect(0, y, 256, 3);
    g.fillStyle = 'rgba(0,0,0,0.35)'; // nail heads along the seam
    for (let x = 14; x < 256; x += 42) g.fillRect(x + r() * 4, y + 6, 3, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/**
 * A small river boat, 4.6 m long, 1.2 m across, its bottom at y 0 and its length along x (bow at +x). Built from stations: a flat bottom, flared planked
 * sides, a lip along the top, a bow that sweeps up (and a pointed stern, or a flat transom when `blunt`). Returns the planked hull, the fittings (thwarts,
 * floor boards, stem posts), an oar and a pole lying along it (`stow`), and
 * an outboard motor (`motor`). About 500 triangles for the hull.
 */
function boatParts(blunt) {
  const N = 18, L = 2.3;
  const shape = (u) => {
    const a = Math.abs(u);
    let gw = u > 0 ? 0.6 * Math.pow(1 - Math.pow(u, 2.2), 0.6) : 0.6 * Math.pow(1 - Math.pow(a, 3), 0.5);
    if (blunt && u < 0) gw = Math.max(gw, 0.3);
    const yb = Math.pow(Math.max(0, a - 0.62), 2) * (u > 0 ? 1.5 : 0.8);
    const top = 0.5 + yb + 0.34 * Math.pow(a, 3) * (u > 0 ? 1.2 : 0.6);
    return { gw, yb, top };
  };
  // one cross-section: seven points (left gunwale to right gunwale) as [z, y]; `inset` gives the inner face of the planking
  const section = (u, inset) => {
    const { gw, yb, top } = shape(u);
    const k = inset ? 0.04 : 0;
    const up = inset ? 0.035 : 0;
    const right = [[0, yb + up], [0.5 * gw - k * 0.7, yb + 0.03 + up], [0.82 * gw - k, yb + 0.4 * (top - yb) + up * 0.5], [gw - k, top]];
    return [...right.slice(1).reverse().map(([z, y]) => [-z, y]), ...right];
  };
  const pos = [], uv = [], idx = [];
  const ring = (inset, vOffset) => {
    const start = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const x = -L + (2 * L * i) / N;
      section(x / L, inset).forEach(([z, y], j) => {
        pos.push(x, y, z);
        uv.push((i / N) * 2, vOffset + j / 6);
      });
    }
    return start;
  };
  const outer = ring(false, 0), inner = ring(true, 0);
  const W = 7;
  const face = (base, flip) => {
    for (let i = 0; i < N; i++) for (let j = 0; j < W - 1; j++) {
      const a = base + i * W + j, b = a + 1, c = a + W, d = c + 1;
      if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  };
  face(outer, false);
  face(inner, true);
  for (const j of [0, W - 1]) { // the lip along each side's top
    for (let i = 0; i < N; i++) {
      const a = outer + i * W + j, b = outer + (i + 1) * W + j, c = inner + i * W + j, d = inner + (i + 1) * W + j;
      idx.push(a, b, c, b, d, c);
    }
  }
  if (blunt) { // the flat transom: a fan across the stern's cross-section
    const base = pos.length / 3;
    const pts = section(-1, false);
    pts.forEach(([z, y]) => { pos.push(-L, y, z); uv.push(0, 0.5); });
    pos.push(-L, shape(-1).top, 0);
    uv.push(0, 0.5);
    const mid = base + pts.length;
    for (let j = 0; j < pts.length - 1; j++) idx.push(base + j, base + j + 1, mid);
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hull.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  hull.setIndex(idx);
  hull.computeVertexNormals();
  // fittings
  const box = (w, h, d, x, y, z, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z).toNonIndexed();
  const cyl = (r, len, x, y, z, rz = Math.PI / 2, ry = 0) => new THREE.CylinderGeometry(r, r, len, 6).rotateZ(rz).rotateY(ry).translate(x, y, z).toNonIndexed();
  const fit = [];
  for (const x of [-0.9, 0.2, 1.2]) { // seats across the boat, under the gunwales
    const s = shape(x / L);
    fit.push(box(0.17, 0.05, s.gw * 1.78, x, s.yb + 0.34, 0));
    for (const side of [-1, 1]) fit.push(box(0.1, 0.12, 0.05, x, s.yb + 0.29, side * (s.gw * 0.84))); // the knees under each end
  }
  fit.push(box(3.0, 0.02, 0.4, 0.1, 0.075, 0)); // floor boards
  fit.push(box(1.2, 0.02, 0.5, -0.7, 0.075, 0.05, 0.1));
  const bow = shape(0.97);
  fit.push(box(0.06, 0.36, 0.1, L - 0.07, bow.top + 0.1, 0, 0, -0.35)); // the stem post, leaning forward
  if (!blunt) fit.push(box(0.06, 0.3, 0.1, -L + 0.08, shape(-0.97).top + 0.08, 0, 0, 0.3));
  for (let i = 1; i < N; i += 2) { // ribs inside, every 0.5 m, on both sides
    const u = -1 + (2 * i) / N, s = shape(u);
    if (s.gw < 0.2) continue;
    for (const side of [-1, 1]) fit.push(box(0.05, s.top - s.yb - 0.08, 0.03, u * L, (s.top + s.yb) / 2, side * (s.gw * 0.82 - 0.04), 0, 0));
  }
  const oarPole = (len, x, y, z, ry) => cyl(0.028, len, x, y, z, Math.PI / 2, ry);
  const stow = [oarPole(2.8, 0.1, 0.5, 0.2, 0.08), box(0.75, 0.012, 0.16, 1.5, 0.5, 0.3, 0.08), cyl(0.02, 3.3, 0.0, 0.46, -0.22, Math.PI / 2, -0.05)]; // an oar, with its blade, and a bamboo pole
  const motor = [box(0.3, 0.42, 0.24, -L - 0.14, 0.62, 0), box(0.07, 0.62, 0.1, -L - 0.12, 0.2, 0), box(0.2, 0.08, 0.05, -L - 0.12, -0.12, 0), box(0.12, 0.06, 0.32, -L - 0.05, 0.5, 0)];
  return {
    hull,
    fit: mergeGeometries(fit, false),
    stow: mergeGeometries(stow, false),
    motor: mergeGeometries(motor, false),
  };
}

/** A clipped hedge: dense dark leaves with an uneven top edge, see-through above it (alpha-tested). */
function hedgeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  const r = rng(53);
  g.fillStyle = '#254a22';
  g.fillRect(0, 14, 256, 50);
  for (let x = 0; x < 256; x += 5) { g.fillStyle = '#254a22'; g.beginPath(); g.arc(x, 14 + r() * 6, 7 + r() * 3, 0, Math.PI * 2); g.fill(); } // the top edge
  for (let i = 0; i < 700; i++) { g.fillStyle = `hsl(${90 + r() * 40}, ${35 + r() * 25}%, ${14 + r() * 22}%)`; g.beginPath(); g.arc(r() * 256, 12 + r() * 52, 2 + r() * 4, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A row of concrete balusters with see-through gaps (a bridge's balustrade): the gaps are alpha-tested. */
function balusterTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  for (let x = 6; x < 256; x += 16) {
    g.fillStyle = '#cdc8bb';
    g.fillRect(x, 0, 9, 64); // the shaft
    g.fillStyle = '#e2ddd0';
    g.fillRect(x - 1, 0, 11, 6); // the head
    g.fillRect(x - 1, 58, 11, 6); // the foot
    g.fillStyle = '#b3aea1';
    g.fillRect(x + 7, 6, 2, 52); // the shaded side
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The soft dark patch on the ground round a house's foot (where the walls meet the ground): a 1 m square facing up. */
function contact() {
  return quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], 0, 0, 1, 1);
}

/** The picture of that patch: black, soft at the edges, so it fades into the ground. */
function contactTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.filter = 'blur(5px)';
  g.fillStyle = '#000';
  g.fillRect(17, 17, 30, 30);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The boards along a roof's front and back edges: a front face and a thin top face on each (8 triangles), 1 m wide, deep and high. */
function fascia() {
  const t = 0.012;
  return mergeGeometries([
    quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5], 0, 0, 1, 1),
    quad([-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, 0.5 - t], [-0.5, 1, 0.5 - t], 0, 0, 1, 0.02),
    quad([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5], 0, 0, 1, 1),
    quad([0.5, 1, -0.5], [-0.5, 1, -0.5], [-0.5, 1, -0.5 + t], [0.5, 1, -0.5 + t], 0, 0, 1, 0.02),
  ], false);
}

/** A little sloping eave over a two-storey house's ground floor (hisashi), on its street front. */
function eave() {
  return quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0.25, 0], [-0.5, 0.25, 0], 0, 0, 1, 0.25);
}

/** A park bench, 1.8 m long, its back towards -z: four seat slats, three back slats, two cast ends each with a leg, a back leg and an armrest. */
function benchGeometry() {
  const parts = [];
  for (let i = 0; i < 4; i++) parts.push(new THREE.BoxGeometry(1.8, 0.035, 0.1).translate(0, 0.46, -0.16 + i * 0.11)); // the seat slats
  for (let i = 0; i < 3; i++) parts.push(new THREE.BoxGeometry(1.8, 0.1, 0.03).rotateX(-0.15).translate(0, 0.62 + i * 0.14, -0.24 - i * 0.02)); // the back slats, leaning back
  for (const s of [-1, 1]) {
    const x = s * 0.82;
    parts.push(new THREE.BoxGeometry(0.06, 0.45, 0.06).translate(x, 0.225, 0.2)); // the front leg
    parts.push(new THREE.BoxGeometry(0.06, 0.45, 0.06).translate(x, 0.225, -0.2)); // the back leg
    parts.push(new THREE.BoxGeometry(0.06, 0.55, 0.05).rotateX(-0.15).translate(x, 0.74, -0.25)); // the upright of the back
    parts.push(new THREE.BoxGeometry(0.06, 0.04, 0.5).translate(x, 0.7, 0)); // the armrest
    parts.push(new THREE.BoxGeometry(0.06, 0.25, 0.04).translate(x, 0.58, 0.22)); // the arm's front post
    parts.push(new THREE.BoxGeometry(0.06, 0.06, 0.46).translate(x, 0.18, 0)); // the cross-bar under the seat
  }
  return mergeGeometries(parts.map((g) => g.toNonIndexed()), false);
}

/** A garden shrub, 1 m across: a twice-divided icosahedron with each point pushed in or out by a value worked out from where it is, flat-shaded for a leafy lumpiness (80 triangles). */
function shrubGeometry() {
  const g = new THREE.IcosahedronGeometry(0.5, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.16 * Math.sin(x * 17 + z * 9) * Math.sin(z * 13 - y * 11) + 0.08 * Math.sin(y * 23 + x * 5);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  const n = g.toNonIndexed();
  n.deleteAttribute('uv');
  n.computeVertexNormals();
  return n;
}

/**
 * A rubble heap, 1 m across and about 1 m high at most: a craggy mound of broken stuff. Each point is pushed in or out by a value worked out from
 * where it is (so the seam of the sphere stays closed), with the ridges sharpened, and each facet is flat-shaded so the heap looks like lumps of
 * brick and timber, not a smooth hill. `rings` of 1 gives the far city's cheap cone.
 */
function rubbleHeap(across = 10, rings = 4) {
  let g = new THREE.SphereGeometry(0.5, across, rings, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position;
  const bump = (x, y, z) => {
    const n = Math.sin(x * 23.1 + z * 11.7) * Math.sin(z * 19.3 - y * 13.1) + 0.6 * Math.sin(y * 29.7 + x * 7.3 + z * 17.9);
    return 1 + n * 0.22;
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = bump(x, y, z);
    const lump = 0.8 + 0.4 * Math.abs(Math.sin(Math.atan2(z, x) * 3 + 1.3));
    p.setXYZ(i, x * k, y * 2 * lump * (rings > 1 ? k : 1), z * k);
  }
  if (rings > 1) { g = g.toNonIndexed(); }
  g.computeVertexNormals();
  return g;
}

// ───────────── instancing helpers ─────────────

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Makes a building's walls repeat their windows by the metre: the box is one unit cube stretched to the building's size, so the picture would
 * stretch with it. Here each instance's size sets how many bays (3.5 m) and storeys (3.4 m) the picture holds (a whole number of each, so no
 * window is cut), and the concrete relief repeats about every 1.5 m.
 */
function facadeFit(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 fitSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        float fitAcross = abs(normal.x) > 0.5 ? fitSize.z : fitSize.x;
        vec2 fitBays = vec2(max(1.0, floor(fitAcross / 3.5 + 0.5)), max(1.0, floor(fitSize.y / 3.4 + 0.5)));
        vMapUv *= fitBays / 4.0;
        vNormalMapUv *= vec2(fitAcross, fitSize.y) / 3.0;
      #endif`);
  };
  return m;
}

function instanced(geo, mat, list, { color = null } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  mesh.count = list.length;
  const anyColour = !!color || list.some((it) => it.c != null);
  list.forEach((it, i) => {
    _q.setFromAxisAngle(UP, it.ry ?? 0);
    if (it.tilt) _q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(it.tilt[0], 0, it.tilt[1])));
    mesh.setMatrixAt(i, _m.compose(_p.set(it.x, it.y ?? 0, it.z), _q, _s.set(it.sx, it.sy, it.sz)));
    if (anyColour) mesh.setColorAt(i, new THREE.Color(it.c ?? color ?? 0xffffff));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false; // spread over the whole city: never culled as one
  mesh.userData.still = true; // (its places never change, except in 8:15: FarView may leave the far ones out)
  return mesh;
}

/**
 * Joins a car's or tram's parts into one shape for the lit surfaces and one for the lamps, so a vehicle is two draws instead of up to nine.
 * Each corner carries its part's colour; `paint` marks the parts that take each vehicle's own colour (a car's body).
 */
function joinVehicle(parts) { // [[geometry, material, painted]]
  const lit = [], lamps = [];
  for (const [geo, mat, painted = false] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const n = g.attributes.position.count, colour = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) mat.color.toArray(colour, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    g.setAttribute('paint', new THREE.BufferAttribute(new Float32Array(n).fill(painted ? 1 : 0), 1));
    (mat.isMeshBasicMaterial ? lamps : lit).push(g);
  }
  return { lit: mergeGeometries(lit, false), lamps: lamps.length ? mergeGeometries(lamps, false) : null }; // (a light car has no lamps)
}

const THIN = { value: 0 }; // 1 in the headset (City.update)

/**
 * In the headset, a clump of leaves more than 40 m away is drawn with only the share `keep` of its cards, each `grow` times the size, so
 * that it covers much the same with far fewer pixels to paint. (The cards left out shrink to a point: see clusterGeometry for heart and rank.)
 */
function thinFar(material, keep, grow) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { thin: THIN, keep: { value: keep }, grow: { value: grow } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float thin; uniform float keep; uniform float grow; attribute vec3 heart; attribute float rank;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (thin > 0.5 && distance((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, cameraPosition) > 40.0)
          transformed = rank < keep ? heart + (transformed - heart) * grow : vec3(0.0);`);
  };
  return material;
}

let VEHICLE = null;
function vehicleMaterials() {
  if (VEHICLE) return VEHICLE;
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true });
  lit.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float paint;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb = color.rgb * mix(vec3(1.0), instanceColor.rgb, paint); // (only the painted parts take the vehicle's colour)
        #endif`);
  };
  return (VEHICLE = { lit, lamps: new THREE.MeshBasicMaterial({ vertexColors: true }) });
}

/**
 * Things that move (boats, trams, cars): one instanced mesh for each part and material, so a whole fleet costs a few draw calls. Each mover is
 * { x, y, z, ry, rz, scale }; sail writes their places again. They are left out of the sun's shadows, which are only redrawn now and then
 * (see Atmosphere.update), except where they hardly move (noShadow false).
 */
function fleet(group, geometry, material, movers, { noShadow = true, blob = false } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, movers.length);
  mesh.frustumCulled = false;
  Object.assign(mesh.userData, { movers, noShadow, blob });
  group.add(mesh);
  return mesh;
}
function sail(meshes) {
  for (const mesh of meshes) {
    const { movers, blob } = mesh.userData;
    movers.forEach((o, i) => {
      // (a blob is the soft dark patch under a vehicle: its picture is dark in the middle 1/1.6 of the square)
      if (blob) _s.set(o.len * 1.6, 1, o.wide * 1.6);
      else _s.setScalar(o.scale);
      _q.setFromEuler(_e.set(0, o.ry, blob ? 0 : o.rz));
      mesh.setMatrixAt(i, _m.compose(_p.set(o.x, blob ? 0.065 : o.y, o.z), _q, _s));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The rectangle [x0, z0, x1, z1] round the places of a list of things. */
function around(list) {
  const r = [Infinity, Infinity, -Infinity, -Infinity];
  for (const it of list) r.splice(0, 4, Math.min(r[0], it.x), Math.min(r[1], it.z), Math.max(r[2], it.x), Math.max(r[3], it.z));
  return r;
}

/**
 * Splits one citywide set (its mesh, its list of places and its flags) into squares of the city, so that the graphics card can leave out the
 * squares that are not in view (and, for the sun's shadows, not near you), and a square can be left out altogether beyond `radius` metres
 * (see City.update). The squares keep the set's flags and each its own list, so the blast can move them one by one. The bounds are padded:
 * a house tipping over in the blast leaves its square.
 */
function intoSquares(set, size, { radius = null, noShadow = false } = {}) {
  const cells = new Map();
  for (const it of set.list) {
    const key = `${Math.floor(it.x / size)},${Math.floor(it.z / size)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(it);
  }
  return [...cells.entries()].map(([key, items]) => {
    const [ix, iz] = key.split(',').map(Number);
    const mesh = instanced(set.mesh.geometry, set.mesh.material, items);
    mesh.frustumCulled = true;
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 20;
    if (noShadow) mesh.userData.noShadow = true;
    const cx = items.reduce((s, it) => s + it.x, 0) / items.length, cz = items.reduce((s, it) => s + it.z, 0) / items.length;
    const { mesh: _, list: __, ...flags } = set;
    return { ...flags, mesh, list: items, cx, cz, rect: [ix * size, iz * size, (ix + 1) * size, (iz + 1) * size], ...(radius != null ? { radius } : {}) };
  });
}

// ───────────── where the buildings go ─────────────

/**
 * Plots for buildings, on a lattice that is finer near you and coarser further out, kept off the streets, the
 * rivers, the hall's garden and anything else in `skip(x, z)`. Each plot faces its nearest street.
 */
function plots(seed, skip) {
  const r = rng(seed);
  const out = [];
  const lattice = (x0, x1, z0, z1, sx, sz, far) => {
    for (let z = z0; z < z1; z += sz) {
      for (let x = x0; x < x1; x += sx) {
        const px = x + (r() - 0.5) * 1.2, pz = z + (r() - 0.5) * 1.2;
        if (far) {
          const d = Math.hypot(px - 40, pz - 80);
          if (d > FAR_R || (px > NEAR.x0 && px < NEAR.x1 && pz > NEAR.z0 && pz < NEAR.z1)) continue;
          if (r() < 0.12) continue;
        } else if (r() < 0.03) continue; // the odd gap: a yard, a lot being cleared
        const half = far ? 9 : 5;
        if (inWater(px, pz) || inWater(px + half, pz) || inWater(px - half, pz) || inWater(px, pz + half) || inWater(px, pz - half)) continue;
        if (onStreet(px, pz) || onStreet(px + 2.6, pz) || onStreet(px - 2.6, pz) || onStreet(px, pz + 3.2) || onStreet(px, pz - 3.2)) continue;
        if (skip(px, pz)) continue;
        out.push({ x: px, z: pz, far, facing: facing(px, pz), r: r() });
      }
    }
  };
  lattice(NEAR.x0, NEAR.x1, NEAR.z0, NEAR.z1, 7.6, 9.4, false);
  lattice(-FAR_R + 40, FAR_R + 40, -FAR_R + 80, FAR_R + 80, 19, 23, true);
  return out;
}

/** Which way a plot faces: towards the nearest street (0 = south, π = north, ±π/2 = east / west). */
function facing(x, z) {
  const island = x < MOTOYASU.x0 && x > HONKAWA.x1 && z > FORK_Z;
  const S = island ? ISLAND_STREETS : EAST_STREETS;
  let best = Infinity, ry = 0;
  for (const sx of S.ns) { const d = Math.abs(x - sx); if (d < best) { best = d; ry = x < sx ? Math.PI / 2 : -Math.PI / 2; } }
  for (const sz of [...S.ew, AIOI_ST.z]) { const d = Math.abs(z - sz); if (d < best) { best = d; ry = z < sz ? 0 : Math.PI; } }
  return best < 30 ? ry : (Math.floor(x / 7 + z / 13) % 2 ? 0 : Math.PI);
}

const inRect = (x, z, R, m = 0) => x > R.x0 - m && x < R.x1 + m && z > R.z0 - m && z < R.z1 + m;
const onIsland = (x, z) => x > ISLAND.x0 && x < ISLAND.x1 && z > ISLAND.z0;
// the park's gravel paths (the ground picture paints them, and the benches and lamps stand along them): from, to, width
const PARK_PATHS = [
  { from: PARK.museum, to: PARK.cenotaph, w: 6 },
  { from: PARK.cenotaph, to: [-72, 171], w: 6 },
  { from: [-180, FORK_Z + 10], to: PARK.monument, w: 3.5 },
  { from: PARK.monument, to: PARK.bell, w: 3.5 },
  { from: PARK.bell, to: [-80, 150], w: 3.5 },
  { from: PARK.monument, to: [-150, 230], w: 3.5 },
  { from: [-215, 100], to: [-140, 300], w: 3.5 },
];
const PARK_AREA = { x0: ISLAND.x0, x1: ISLAND.x1, z0: FORK_Z, z1: 360 };

// ───────────── the city ─────────────

export class City {
  constructor(app) {
    this.far = new FarView();
    this.app = app;
    this.root = new THREE.Group();
    app.scene.add(this.root);
    this.smoke = new Puffs(900); // chimney smoke (see chimneys and update)
    this.test = { smoke: true, trees: true, plants: true, houses: true, details: true, people: true }; // the frame-rate test: each part can be switched off to see what it costs (see App.setTest)
    this.root.add(this.smoke.mesh);
    mats();
    this.geo = {
      body: [[0, 0.25], [0.25, 0.5]].flatMap((front) => [1, 2].map((st) => houseBody(front, st))), // shop 1F, shop 2F, home 1F, home 2F
      roof: gableRoof(),
      roofTiles: roofTiles(),
      roofTrim: roofTrim(),
      crane: craneGeometry(),
      eave: eave(),
      box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      plinth: plinth(),
      ridge: ridge(),
      fascia: fascia(),
      soffit: soffit(),
      contact: contact(),
      fence: fence(),
      tuft: tuft(),
      clump: clump(),
      utilityPoleFar: utilityPoleFarGeometry(), // (the same from far away: see furniture)
      utilityPole: utilityPoleGeometry(), // (a pole with two cross-arms, braces, insulators and step bolts, the top arm along x)
      postBox: postBoxGeometry(), // (a red pillar post box)
      bin: binGeometry(),
      panel: new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      stone: new THREE.IcosahedronGeometry(0.5, 0), // (a loose stone: 20 triangles)
      puddle: new THREE.CircleGeometry(0.5, 9).rotateX(-Math.PI / 2), // (flat water: 9 triangles)
      lantern: new THREE.CylinderGeometry(0.5, 0.42, 1, 6, 1, true), // (a paper lantern: six sides, open ends, 1 m tall at scale 1)
      heap: rubbleHeap(),
      bench: benchGeometry(), // (a park bench, its back to -z: slatted seat and back, cast-iron ends with arms)
      shrub: shrubGeometry(), // (a garden shrub: a lumpy flat-shaded mound of leaves)
      parkLampPole: mergeGeometries([ // (a cast-iron post: a fluted base, a slim shaft, collars and a cup for the globe)
        new THREE.CylinderGeometry(0.06, 0.09, 3.6, 8).translate(0, 1.8, 0),
        new THREE.CylinderGeometry(0.15, 0.19, 0.5, 8).translate(0, 0.25, 0),
        new THREE.CylinderGeometry(0.11, 0.15, 0.1, 8).translate(0, 0.55, 0),
        new THREE.CylinderGeometry(0.09, 0.09, 0.06, 8).translate(0, 3.2, 0),
        new THREE.CylinderGeometry(0.2, 0.07, 0.18, 8).translate(0, 3.57, 0),
      ].map((g) => g.index ? g.toNonIndexed() : g), false),
      parkLampGlobe: new THREE.SphereGeometry(0.28, 8, 6).translate(0, 3.75, 0),
      stump: new THREE.CylinderGeometry(0.4, 0.55, 1, 6).translate(0, 0.5, 0), // (a chimney stump, such as a bathhouse's: 24 triangles)
      heapFar: rubbleHeap(6, 1), // the far city's mounds: seen from hundreds of metres, so a six-sided cone (6 triangles)
      trunk: trunkGeometry(),
      limb: limbGeometry(),
      canopy: { leafy: clusterGeometry('leafy'), pine: clusterGeometry('pine'), ginkgo: clusterGeometry('ginkgo'), cypress: clusterGeometry('cypress'), willow: clusterGeometry('willow') },
    };
    this.buildStatic();
    this.eras = {};
    this.current = null;
  }

  // ───────────── what never changes: rivers, embankments, hills ─────────────

  buildStatic() {
    const g = new THREE.Group();
    this.root.add(g);
    // the rivers' water: a gently moving surface (see water())
    this.water = water();
    for (const [x0, x1, z0, z1] of [[OTA.x0, OTA.x1, -2500, FORK_Z], [MOTOYASU.x0, MOTOYASU.x1, FORK_Z, 2500], [HONKAWA.x0, HONKAWA.x1, FORK_Z, 2500]]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, WATER_Y, (z0 + z1) / 2), this.water);
      g.add(p);
    }
    // the stone embankments down to the water, with a coping along the top
    const walls = [];
    const stains = [];
    const coping = [];
    const moss = [];
    const bank = (x0, z0, x1, z1, cuts = []) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const h = -WATER_Y + 1.2;
      const w = new THREE.PlaneGeometry(len, h);
      const uv = w.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 4, uv.getY(i) * h / 4);
      w.rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate((x0 + x1) / 2, WATER_Y - 1.2 + h / 2, (z0 + z1) / 2);
      walls.push(w);
      // the stain and the moss lie just off the wall on both sides (the plane's front is not always the side the water is on, and the land side is buried)
      for (const side of [1, -1]) {
        const nx = -(z1 - z0) / len * 0.04 * side, nz = (x1 - x0) / len * 0.04 * side, yaw = -Math.atan2(z1 - z0, x1 - x0) + (side < 0 ? Math.PI : 0);
        stains.push(new THREE.PlaneGeometry(len, 1).rotateY(yaw).translate((x0 + x1) / 2 + nx, WATER_Y + 0.2, (z0 + z1) / 2 + nz));
        const mw = new THREE.PlaneGeometry(len, 2); // (the moss climbs the wall, thick near the water)
        const mu = mw.attributes.uv;
        for (let i = 0; i < mu.count; i++) mu.setX(i, mu.getX(i) * len / 7 + ((x0 + z0) % 5));
        moss.push(mw.rotateY(yaw).translate((x0 + x1) / 2 + nx * 1.5, WATER_Y + 1, (z0 + z1) / 2 + nz * 1.5));
      }
      // the coping, in pieces: it stops where a bridge's road crosses the wall (a 25 cm step across the road otherwise)
      const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), a0 = Math.min(alongX ? x0 : z0, alongX ? x1 : z1), a1 = Math.max(alongX ? x0 : z0, alongX ? x1 : z1);
      let from = a0;
      for (const [c0, c1] of [...cuts, [a1, a1]].sort((p, q) => p[0] - q[0])) {
        if (c0 > from) {
          const mid = (from + c0) / 2, span = c0 - from;
          coping.push(alongX ? new THREE.BoxGeometry(span, 0.25, 0.6).translate(mid, 0.02, z0) : new THREE.BoxGeometry(0.6, 0.25, span).translate(x0, 0.02, mid));
        }
        from = Math.max(from, c1);
      }
    };
    const deckCut = [[BRIDGE.z - BRIDGE.w / 2 - 0.5, BRIDGE.z + BRIDGE.w / 2 + 0.5]], stemCut = [[BRIDGE.stem.x - BRIDGE.stem.w / 2 - 0.5, BRIDGE.stem.x + BRIDGE.stem.w / 2 + 0.5]];
    // (each wall faces the water: the plane's front is to the left of the direction drawn)
    bank(OTA.x1, FORK_Z, OTA.x1, -2500, deckCut); // east bank, north of the fork
    bank(MOTOYASU.x1, 2500, MOTOYASU.x1, FORK_Z); // east bank, south
    bank(MOTOYASU.x0, FORK_Z, MOTOYASU.x0, 2500); // island, east side
    bank(HONKAWA.x1, 2500, HONKAWA.x1, FORK_Z); // island, west side
    bank(HONKAWA.x1, FORK_Z, MOTOYASU.x0, FORK_Z, stemCut); // the island's tip
    bank(HONKAWA.x0, FORK_Z, HONKAWA.x0, 2500); // west bank, south
    bank(OTA.x0, -2500, OTA.x0, FORK_Z, deckCut); // west bank, north
    bank(OTA.x0, FORK_Z, HONKAWA.x0, FORK_Z);
    const wm = M.stone.clone();
    wm.side = THREE.DoubleSide;
    g.add(new THREE.Mesh(mergeGeometries(walls.map((x) => x.toNonIndexed()), false), wm));
    g.add(new THREE.Mesh(mergeGeometries(coping.map((x) => x.toNonIndexed()), false), M.concreteLight), new THREE.Mesh(mergeGeometries(stains.map((x) => x.toNonIndexed()), false), M.waterline), new THREE.Mesh(mergeGeometries(moss.map((x) => x.toNonIndexed()), false), M.moss));
    // stone landing steps down to the water at intervals (Hiroshima's river banks had them for the boats), each 3 m wide, ten steps
    const steps = [];
    this.landings = []; // (where boats are moored: see moor)
    const bollards = [];
    const landing = (x, z, away, width = 3, boats = true) => {
      if (boats) for (const dz of [-2.1, 2.1]) bollards.push(bollardGeometry().translate(x - away * 0.7, 0, z + dz)); // mooring bollards on the bank beside the steps
      if (boats) this.landings.push({ x, z, away }); // away: +1 if the water lies to the east of the wall at x, -1 if to the west
      for (let i = 0; i < 10; i++) {
        const top = -i * 0.25, hgt = top - (WATER_Y - 1.2);
        steps.push(new THREE.BoxGeometry(0.32, hgt, width).translate(x + away * (0.16 + i * 0.32), top - hgt / 2, z));
      }
    };
    for (const z of [-170, -120, 10, 100, 190, 280, 370]) landing(OTA.x1, z, -1); // east bank
    for (const z of [30, 130, 230, 330]) landing(MOTOYASU.x0, z, 1); // the island, east side
    for (const z of [40, 160, 280]) landing(HONKAWA.x1, z, -1); // the island, west side
    for (const z of [90, 220]) landing(HONKAWA.x0, z, 1); // west bank
    // and many more flights of steps between them, every 30 m or so along every bank: mostly narrow, now and then a wide stepped
    // stair (the "gangi" of Hiroshima's river banks, where people sat, washed vegetables and waited for the ferry). No boats moor at these.
    {
      const sr = rng(88), taken = this.landings.map((L) => [L.x, L.z]);
      const banks = [[OTA.x1, -1, -420, 420], [MOTOYASU.x0, 1, FORK_Z, 420], [HONKAWA.x1, -1, FORK_Z, 420], [HONKAWA.x0, 1, FORK_Z, 420], [OTA.x0, 1, -420, FORK_Z]];
      for (const [x, away, z0, z1] of banks) {
        for (let z = z0 + 14 + sr() * 16; z < z1 - 10; z += 24 + sr() * 14) {
          if (Math.abs(z - FORK_Z) < 24 || Math.abs(z - BRIDGE.z) < 28) continue;
          if (taken.some(([tx, tz]) => Math.abs(tx - x) < 1 && Math.abs(tz - z) < 12)) continue;
          landing(x, z, away, sr() < 0.22 ? 8 + sr() * 5 : 2.6 + sr() * 1.6, false);
          taken.push([x, z]);
        }
      }
    }
    g.add(new THREE.Mesh(mergeGeometries(steps, false), M.stone), new THREE.Mesh(mergeGeometries(bollards, false), M.iron));
    // the mountains round the city (Hiroshima sits in a bowl of hills, open to the sea in the south)
    g.add(hills());
    // the bridge's girders and piers stand in every moment, and so do the joints across its road
    const frame = bridgeFrame(BRIDGE, WATER_Y);
    g.add(new THREE.Mesh(frame.concrete, M.darkStone), new THREE.Mesh(frame.joints, M.iron));
    this.static = g;
    mergeStill(g);
  }

  // ───────────── one moment ─────────────

  /** Show one moment (building it the first time). Returns its walk map. */
  show(era) {
    for (const other of Object.values(this.eras)) other.group.removeFromParent(); // (out of the scene, not just hidden: hidden things still cost time every frame)
    const e = (this.eras[era] ??= this.build(era));
    this.root.add(e.group);
    e.group.visible = true;
    this.current = e;
    this.letGo(e);
    return e;
  }

  /**
   * Lets go of the ground pictures of the moments that are not showing (the headset's memory is small: each moment has a 3072-pixel street
   * picture and up to six 2048-pixel maps). A picture that is needed again is simply sent to the graphics card once more when its moment
   * comes back. Maps the shown moment also uses are kept.
   */
  letGo(shown) {
    const keep = new Set(Object.values(shown.ground.material.uniforms).map((u) => u.value));
    for (const other of Object.values(this.eras)) {
      if (other === shown) continue;
      for (const u of Object.values(other.ground.material.uniforms)) if (u.value?.isTexture && !keep.has(u.value)) u.value.dispose();
    }
  }

  build(era) {
    const group = new THREE.Group();
    const walk = new WalkMap();
    const e = { era, group, walk, ground: null, trams: [], fires: [], chimneys: [], update: null };
    e.ground = ground(era);
    group.add(e.ground);
    group.add(this.bridge(era));
    if (era !== 'after') this.moor(e);
    if (era === 'before' || era === 'blast') this.buildBefore(e);
    else if (era === 'after') this.buildAfter(e);
    else this.buildPeace(e, era);
    // the buildings and trees throw shadows and catch them (the ground has its own shader: see Atmosphere.js)
    group.traverse((o) => {
      if (!o.isMesh || o === e.ground || !o.material.isMeshLambertMaterial) return;
      o.castShadow = !o.userData.noShadow && !o.material.alphaTest && ![M.plinth, M.ridge, M.fascia, M.eave].includes(o.material); // (the small trim is too fine to be worth drawing twice)
      o.receiveShadow = true;
    });
    if (era !== 'after') {
      group.add(...this.clutter(walk, era));
      this.furniture(e, era);
    }
    mergeStill(group, [e.ground, e.hall, e.hallRuin, e.aftermath, this.bellBody, this.bellLog].filter(Boolean)); // (kept apart: what the blast or a setting changes, and the bell)
    return e;
  }

  /**
   * The street furniture: a pole with a cross-arm every 26 m along the side streets (on alternate sides, with wires between them, as the
   * city's electric and telephone lines ran), and the tram stops along Aioi-dori (a sign on each pavement).
   * The poles fall with the blast like the houses, and the wires snap as the wave reaches them (see addWires).
   */
  furniture(e, era) {
    const { walk, group } = e;
    const W = EAST_STREETS.width, A = AIOI_ST;
    const poles = [], wires = [];
    // (not at a junction with a street that crosses, and not on Aioi-dori, which has its own poles)
    const clearNS = (x, z) => walk.ok(x, z) && !EAST_STREETS.ew.some((sz) => Math.abs(z - sz) < W / 2 + 1.5) && Math.abs(z - A.z) > A.w / 2 + 2;
    const clearEW = (x, z) => walk.ok(x, z) && !EAST_STREETS.ns.some((sx) => Math.abs(x - sx) < W / 2 + 1.5) && Math.abs(z - A.z) > A.w / 2 + 2;
    const add = (x, z, ry) => {
      walk.block(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 0);
      poles.push({ x, z, y: 0, sx: 1, sy: 1, sz: 1, ry, dist: Math.hypot(x - HYPO.x, z - HYPO.z) });
    };
    EAST_STREETS.ns.forEach((sx, i) => {
      const x = sx + (i % 2 ? 1 : -1) * (W / 2 - 0.7);
      let last = null;
      for (let z = -110; z < 330; z += 26) {
        if (!clearNS(x, z)) { last = null; continue; }
        add(x, z, 0);
        if (last != null) for (const dx of [-0.65, 0.65]) wires.push(x + dx, 6.45, last, x + dx, 6.45, z);
        last = z;
      }
    });
    EAST_STREETS.ew.forEach((sz, i) => {
      const z = sz + (i % 2 ? 1 : -1) * (W / 2 - 0.7);
      let last = null;
      for (let x = -4; x < 420; x += 26) {
        if (!clearEW(x, z)) { last = null; continue; }
        add(x, z, Math.PI / 2);
        if (last != null) for (const dz of [-0.65, 0.65]) wires.push(last, 6.45, z + dz, x, 6.45, z + dz);
        last = x;
      }
    });
    // every pole as the thin far model (always drawn), and the full model on top of it in the squares near the viewer
    const far = { mesh: instanced(this.geo.utilityPoleFar, M.pole, poles), list: poles, roof: true };
    const near = intoSquares({ mesh: instanced(this.geo.utilityPole, M.pole, poles), list: poles.map((p) => ({ ...p })), roof: true }, 96, { radius: POLE_RADIUS, noShadow: true });
    for (const s of [far, ...near]) group.add(s.mesh);
    for (const square of near) square.fine = true;
    e.houses?.push(far, ...near);
    e.details = [...(e.details ?? []), ...near];
    this.addWires(e, wires);
    // the pavements stand a step above the road: Aioi-dori in every moment, the side streets too in 1958 and today
    // every pavement is one continuous strip with the same paving and a stone kerb along the road edge, so they all match
    const KB = 0.14, FA = 3, FW = 2, KW = 0.2;
    const OUT = 0.02, IN = 0.01; // the kerb stands 2 cm proud of the pavement edge and 1 cm short of its ends: faces on the same plane would flicker
    const slabs = [], edges = [];
    const slab = (x0, x1, z0, z1, roadSide) => {
      if (x1 - x0 < 0.5 || z1 - z0 < 0.5) return;
      slabs.push(pavingUV(new THREE.BoxGeometry(x1 - x0, KB, z1 - z0).translate((x0 + x1) / 2, KB / 2, (z0 + z1) / 2)));
      // the kerb: a stone strip along the edge facing the road (roadSide is -1 for the low side, 1 for the high side, on the axis across the pavement)
      const along = x1 - x0 > z1 - z0 ? 'x' : 'z';
      if (along === 'x') edges.push(pavingUV(new THREE.BoxGeometry(x1 - x0 - 2 * IN, KB + 0.02, KW + OUT).translate((x0 + x1) / 2, (KB + 0.02) / 2, roadSide < 0 ? z0 + KW / 2 - OUT / 2 : z1 - KW / 2 + OUT / 2)));
      else edges.push(pavingUV(new THREE.BoxGeometry(KW + OUT, KB + 0.02, z1 - z0 - 2 * IN).translate(roadSide < 0 ? x0 + KW / 2 - OUT / 2 : x1 - KW / 2 + OUT / 2, (KB + 0.02) / 2, (z0 + z1) / 2)));
    };
    // runs along an axis, minus the places where a street crosses: [from, to] pieces
    const pieces = (from, to, gaps) => {
      const out = [];
      let at = from;
      for (const [g0, g1] of [...gaps].sort((a, b) => a[0] - b[0])) { if (g0 > at) out.push([at, Math.min(g0, to)]); at = Math.max(at, g1); }
      if (at < to) out.push([at, to]);
      return out.filter(([a, b]) => b > a);
    };
    // a dropped kerb at each place a street crosses: a short slope from the pavement down to the road (RL long), across the pavement's width
    const RL = 0.7;
    const wedge = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(RL, 0), new THREE.Vector2(0, KB)]), { depth: 1, bevelEnabled: false });
    const ramp = (axis, at, dir, across0, across1) => {
      const g = wedge.clone().translate(0, 0, -0.5).scale(1, 1, across1 - across0); // x: away from the pavement end, y: height, z: across
      g.computeVertexNormals();
      if (axis === 'x') { if (dir < 0) g.rotateY(Math.PI); g.translate(at, 0, (across0 + across1) / 2); }
      else { g.rotateY(dir > 0 ? -Math.PI / 2 : Math.PI / 2); g.translate((across0 + across1) / 2, 0, at); }
      slabs.push(pavingUV(g));
    };
    const nsGaps = EAST_STREETS.ns.map((sx) => [sx - W / 2, sx + W / 2]);
    const ewGaps = EAST_STREETS.ew.map((sz) => [sz - W / 2, sz + W / 2]).concat([[A.z - A.w / 2, A.z + A.w / 2]]);
    // a strip of pavement along x (or z) from `from` to `to`, minus the crossings, each end that meets a crossing getting a ramp
    const strips = (axis, from, to, gaps, across0, across1, roadSide) => {
      for (const [a, b] of pieces(from, to, gaps)) {
        if (axis === 'x') slab(a, b, across0, across1, roadSide); else slab(across0, across1, a, b, roadSide);
        if (a > from + 0.5) ramp(axis, a, -1, across0, across1);
        if (b < to - 0.5) ramp(axis, b, 1, across0, across1);
      }
    };
    strips('x', -4, 420, nsGaps, A.z - A.w / 2, A.z - A.w / 2 + FA, 1);
    strips('x', -4, 420, nsGaps, A.z + A.w / 2 - FA, A.z + A.w / 2, -1);
    if (era === 'rebuilt' || era === 'today') {
      for (const sx of EAST_STREETS.ns) {
        if (sx < 0) continue;
        strips('z', -120, 330, ewGaps, sx - W / 2, sx - W / 2 + FW, 1);
        strips('z', -120, 330, ewGaps, sx + W / 2 - FW, sx + W / 2, -1);
      }
      for (const sz of EAST_STREETS.ew) {
        if (Math.abs(sz - A.z) < 1) continue;
        strips('x', -4, 420, nsGaps, sz - W / 2, sz - W / 2 + FW, 1);
        strips('x', -4, 420, nsGaps, sz + W / 2 - FW, sz + W / 2, -1);
      }
    }
    if (slabs.length) {
      const flat = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false); // (boxes and ramps are built differently: make them alike to join them)
      const top = new THREE.Mesh(flat(slabs), M.pavement[era]);
      const kerb = new THREE.Mesh(flat(edges), M.kerb);
      top.receiveShadow = kerb.receiveShadow = true;
      group.add(top, kerb);
    }
    // the tram stops (where the trams wait: see update): a blue sign on a mast on each pavement (the pavement is the platform)
    const masts = [], signs = [];
    for (const x of TRAM_STOPS) {
      for (const side of [-1, 1]) {
        const z = A.z + side * (A.w / 2 - 1.5);
        masts.push(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 6).translate(x + 5, 1.5, z));
        signs.push(new THREE.BoxGeometry(0.1, 0.7, 0.9).translate(x + 5, 2.9, z));
      }
    }
    group.add(new THREE.Mesh(mergeGeometries(masts, false), M.pole), new THREE.Mesh(mergeGeometries(signs, false), M.stopSign));

    // ───── the small things along Aioi-dori's pavements ─────
    const stops = TRAM_STOPS;
    const inGap = (x) => nsGaps.some(([g0, g1]) => x > g0 - 1 && x < g1 + 1);
    const free = (x) => x > 0 && x < 410 && !inGap(x) && !stops.some((s) => Math.abs(x - s) < 9); // not at a crossing, not at a tram stop
    const edgeZ = (side, out) => A.z + side * (A.w / 2 - out); // out = how far in from the building side of the pavement
    // drain grates by the kerb and manhole covers in the road, all along the street
    const irons = [];
    for (let x = 14; x < 410; x += 30) {
      if (inGap(x)) continue;
      for (const side of [-1, 1]) irons.push(new THREE.BoxGeometry(0.8, 0.03, 0.34).translate(x, 0.015, A.z + side * (A.w / 2 - FA - 0.3)));
    }
    for (let x = 60; x < 410; x += 90) irons.push(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 12).translate(x, 0.015, A.z + (x % 180 === 60 ? -4.2 : 4.2)));
    group.add(new THREE.Mesh(mergeGeometries(irons, false), M.iron));
    // pillar post boxes: they fall with the blast like the houses
    const boxes = [];
    for (const [x, side] of [[96, -1], [150, 1], [278, -1], [330, 1]]) {
      if (!free(x)) continue;
      const z = edgeZ(side, 0.7);
      walk.block(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0);
      boxes.push({ x, z, y: 0, sx: 1, sy: 1, sz: 1, ry: 0, dist: Math.hypot(x - HYPO.x, z - HYPO.z) });
    }
    if (boxes.length) {
      const set = { mesh: instanced(this.geo.postBox, M.postBox, boxes), list: boxes, roof: true };
      group.add(set.mesh);
      e.houses?.push(set);
    }
    if (era === 'rebuilt' || era === 'today') {
      // road markings as real thin shapes (sharp at any distance): a dashed line down each side of the tram lanes, and zebra crossings at every junction
      const marks = [];
      const bar = (x0, x1, z0, z1) => marks.push(new THREE.BoxGeometry(x1 - x0, 0.012, z1 - z0).translate((x0 + x1) / 2, 0.006, (z0 + z1) / 2));
      // dashes only on the open stretches between junctions
      for (const dz of [-6.9, 6.9]) for (let x = 0; x < 410; x += 6) if (!nsGaps.some(([g0, g1]) => x + 3 > g0 - 1.5 && x < g1 + 1.5)) bar(x, x + 3, A.z + dz - 0.125, A.z + dz + 0.125);
      // a zebra crossing over each side street's mouth, exactly where the pavement ends with its dropped kerbs (RL 0.7 m into the gap): bars run along the side street, across the pavement's depth
      for (const [g0, g1] of nsGaps) {
        if (g0 < 0 || g1 > 410) continue;
        const n = Math.floor((g1 - g0 - 2 * 0.9) / 1);
        const x0 = (g0 + g1) / 2 - n / 2;
        for (const [zOut, zIn] of [[A.z - A.w / 2, A.z - A.w / 2 + FA], [A.z + A.w / 2 - FA, A.z + A.w / 2]]) {
          const zA = Math.min(zOut, zIn) + 0.35, zB = Math.max(zOut, zIn) - 0.35;
          for (let i = 0; i < n; i++) bar(x0 + i + 0.25, x0 + i + 0.75, zA, zB);
        }
      }
      const worn = era === 'today' ? 0xeeeeea : 0xc9c6b8;
      const markMat = new THREE.MeshLambertMaterial({ color: worn, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      group.add(new THREE.Mesh(mergeFlat(marks), markMat));
      // street lamps on alternate sides every 40 m: a pole, an arm over the road and a lamp head
      const lampPoles = [], lampHeads = [];
      for (let x = 20, n = 0; x < 410; x += 40, n++) {
        if (!free(x)) continue;
        const side = n % 2 ? 1 : -1;
        const z = edgeZ(side, 0.5), h = era === 'today' ? 7.5 : 6;
        const [pole, head] = lampStandard(x, z, h, side, era === 'today');
        lampPoles.push(...pole);
        lampHeads.push(...head);
        walk.block(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 0);
      }
      if (lampPoles.length) group.add(new THREE.Mesh(mergeFlat(lampPoles), M.pole), new THREE.Mesh(mergeFlat(lampHeads), M.white));
      // tram-stop shelters with a glass back and a bench
      const sh = shelterGeometries(), shelterFrame = [], shelterGlass = [];
      for (const x of stops) for (const side of [-1, 1]) {
        const z = A.z + side * (A.w / 2 - 1.5);
        for (const [list, src] of [[shelterFrame, sh.frame], [shelterGlass, sh.glass]]) for (const g of src) { const c = g.clone(); if (side > 0) c.rotateY(Math.PI); c.translate(x - 1, KB, z); list.push(c); }
      }
      group.add(new THREE.Mesh(mergeFlat(shelterFrame), M.pole), new THREE.Mesh(mergeFlat(shelterGlass), M.glassPane));
    }
    if (era === 'today') {
      // traffic lights at the corners of every crossing, vending machines against the buildings
      const masts = [], heads = [], reds = [], ambers = [], greens = [];
      for (const [g0, g1] of nsGaps) {
        for (const side of [-1, 1]) {
          const z = edgeZ(side, 0.5);
          for (const x of [g0 - 0.5, g1 + 0.5]) {
            if (x < 0 || x > 410) continue;
            const t = trafficSignal(x, z, -side);
            masts.push(...t.mast);
            heads.push(...t.caseG, ...t.ped);
            reds.push(...t.red);
            ambers.push(...t.amber);
            greens.push(...t.green);
            walk.block(x - 0.1, z - 0.1, x + 0.1, z + 0.1, 0);
          }
        }
      }
      if (masts.length) group.add(new THREE.Mesh(mergeFlat(masts), M.pole), new THREE.Mesh(mergeFlat(heads), M.iron), new THREE.Mesh(mergeFlat(reds), M.signalRed), new THREE.Mesh(mergeFlat(ambers), M.signalAmber), new THREE.Mesh(mergeFlat(greens), M.signalGreen));
      // litter bins along the pavements
      const bins = [];
      for (const [x, side] of [[55, -1], [118, 1], [185, -1], [255, 1], [325, -1], [392, 1]]) {
        if (!free(x)) continue;
        const z = edgeZ(side, 0.9);
        bins.push({ x, z, y: 0, sx: 1, sy: 1, sz: 1, ry: 0, c: new THREE.Color(0x3b4a40) });
        walk.block(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0);
      }
      if (bins.length) group.add(instanced(this.geo.bin, M.tinted, bins));
      const machines = [], panels = [];
      const hues = [0xc8322a, 0x2d68b0, 0xe8e6df, 0x2e8b57];
      for (const [x, side] of [[70, -1], [71, -1], [130, 1], [131, 1], [132, 1], [240, -1], [241, -1], [305, 1], [306, 1]]) {
        if (!free(x)) continue;
        const z = edgeZ(side, 0.45);
        machines.push({ x: x + 0.45 * (x % 3), z, y: 0, sx: 0.72, sy: 1.8, sz: 0.62, ry: 0, c: new THREE.Color(hues[Math.floor(Math.abs(x * 7)) % hues.length]) });
        walk.block(x - 0.2, z - 0.4, x + 0.9, z + 0.4, 0);
        panels.push({ x: machines.at(-1).x, z: z - side * 0.32, y: 0.2, sx: 0.6, sy: 1.5, sz: 1, ry: side < 0 ? 0 : Math.PI });
      }
      if (machines.length) group.add(instanced(this.geo.box, M.tinted, machines), instanced(this.geo.panel, M.vending, panels));
    }
  }

  /**
   * The small things that stop the ground looking swept: grass along the foot of the walls and fences, loose stones and puddles in the
   * road. Scattered over the walkable ground (the walk map says where the walls are), a few thousand triangles in all.
   */
  clutter(walk, era) {
    const r = rng(era === 'before' ? 91 : era === 'rebuilt' ? 92 : 93);
    const tufts = [], stones = [], puddles = [], clumps = [], reeds = [], flowers = [];
    const wild = era === 'today' ? 0.35 : 1; // (kept tidy today)
    const open = (i, j) => i >= 0 && j >= 0 && i < walk.w && j < walk.h && walk.cells[j * walk.w + i] === 1;
    for (let j = 1; j < walk.h - 1; j++) {
      for (let i = 1; i < walk.w - 1; i++) {
        if (!open(i, j)) continue;
        const x = BOUNDS.x0 + i + r(), z = BOUNDS.z0 + j + r();
        if (onDeck(x, z)) continue; // nothing grows or pools on the bridge's concrete
        const paved = onStreet(x, z); // nor on the asphalt and pavements: only stones and puddles lie there
        const byWall = !open(i + 1, j) || !open(i - 1, j) || !open(i, j + 1) || !open(i, j - 1);
        if (byWall && !paved) {
          const wet = inWater(x + 1.6, z) || inWater(x - 1.6, z) || inWater(x, z + 1.6) || inWater(x, z - 1.6);
          if (wet && r() < 0.3) reeds.push({ x, z, y: 0, sx: (1.6 + r()) / 7, sy: (1.4 + r() * 1.1) / 7, sz: 1, ry: r() * Math.PI, c: new THREE.Color().setHSL(0.15 + r() * 0.05, 0.2, 0.7 + r() * 0.3) });
          else if (!wet && r() < 0.03 * wild) clumps.push({ x, z, y: 0, sx: 0.9 + r() * 0.7, sy: 0.6 + r() * 0.8, sz: 1, ry: r() * Math.PI, c: new THREE.Color().setHSL(0.2 + r() * 0.06, 0.25, 0.7 + r() * 0.3) });
        } else if (!byWall && !paved && r() < 0.0022 * wild) flowers.push({ x, z, y: 0, sx: 0.8 + r() * 0.8, sy: 0.7 + r() * 0.8, sz: 1, ry: r() * Math.PI });
        if (byWall && !paved && r() < 0.08) tufts.push({ x, z, y: 0, sx: 1.3 + r() * 1.1, sy: 1 + r() * 1.1, sz: 1, ry: r() * Math.PI, c: new THREE.Color().setHSL(0.2 + r() * 0.06, 0.3, 0.42 + r() * 0.25) });
        else if (r() < 0.005) stones.push({ x, z, y: 0.02, sx: 0.12 + r() * 0.26, sy: 0.07 + r() * 0.12, sz: 0.12 + r() * 0.26, ry: r() * Math.PI, c: new THREE.Color().setHSL(0.09, 0.07, 0.4 + r() * 0.25) });
        else if (!byWall && r() < 0.0006) puddles.push({ x, z, y: 0.03, sx: 1.2 + r() * 2.4, sy: 1, sz: 0.9 + r() * 1.6, ry: r() * Math.PI });
      }
    }
    return [
      instanced(this.geo.tuft, M.tuft, tufts),
      instanced(this.geo.clump, M.tallGrass, clumps),
      instanced(this.geo.clump, M.reed, reeds),
      instanced(this.geo.tuft, M.flowers, flowers),
      instanced(this.geo.stone, M.pebble, stones),
      instanced(this.geo.puddle, M.puddle, puddles),
    ];
  }

  // ───────────── 1945, the morning ─────────────

  buildBefore(e) {
    const { group, walk } = e;
    const hall = hallIntact();
    group.add(hall);
    e.hall = hall;
    e.hallRuin = hallRuin(false); // (shown when the blast reaches it)
    e.hallRuin.visible = false;
    group.add(e.hallRuin);
    hallFootprint(walk, false);
    const list = plots(1, (x, z) => inRect(x, z, HALL_AREA) || inRect(x, z, HYPO_SITE, 4));
    const bodies = [[], [], [], []];
    const roofs = [], eaves = [], concrete = [], flat = [];
    const r = rng(2);
    for (const p of list) {
      const conc = !p.far && (Math.abs(p.z - AIOI_ST.z) < 30 || (p.x > 60 && p.x < 180 && p.z > 20 && p.z < 140)) && p.r < 0.12;
      const turned = Math.abs(Math.sin(p.facing)) > 0.5;
      if (conc) {
        const w = 7 + r() * 0.5, d = 8.6 + r() * 0.5, h = 8 + Math.floor(r() * 3) * 4;
        concrete.push({ x: p.x, z: p.z, sx: w, sy: h, sz: d, ry: p.facing });
        flat.push({ x: p.x, y: h, z: p.z, sx: w + 0.4, sy: 0.4, sz: d + 0.4, ry: p.facing });
        walk.block(p.x - (turned ? d : w) / 2, p.z - (turned ? w : d) / 2, p.x + (turned ? d : w) / 2, p.z + (turned ? w : d) / 2);
        continue;
      }
      const w = p.far ? 15 + r() * 3 : 5.6 + r() * 1.6;
      const d = p.far ? 18 + r() * 4 : (turned ? 6.0 : 7.2) + r() * 1.6;
      const st = p.far ? 1 + (r() < 0.3) : r() < 0.45 ? 2 : 1;
      const h = st === 2 ? 5.6 + r() * 0.6 : 3.1 + r() * 0.4;
      const shop = !p.far && (onStreet(p.x, p.z + 7) || onStreet(p.x, p.z - 7) || onStreet(p.x + 7, p.z) || onStreet(p.x - 7, p.z)) && r() < 0.6;
      const tone = new THREE.Color().setHSL(0.07 + r() * 0.03, 0.18 + r() * 0.12, 0.62 + r() * 0.25);
      bodies[(shop ? 0 : 2) + (st - 1)].push({ x: p.x, z: p.z, sx: w, sy: h, sz: d, ry: p.facing, c: tone, dist: Math.hypot(p.x - HYPO.x, p.z - HYPO.z) });
      const rt = roofTone(r(), r(), 'old');
      roofs.push({ x: p.x, y: h, z: p.z, sx: w + 0.7, sy: 1.6 + d * 0.12, sz: d + 0.9, ry: p.facing, c: rt, dist: Math.hypot(p.x - HYPO.x, p.z - HYPO.z) });
      if (st === 2 && !p.far) {
        const off = new THREE.Vector3(0, 0, d / 2 + 0.35).applyAxisAngle(UP, p.facing);
        eaves.push({ x: p.x + off.x, y: 2.7, z: p.z + off.z, sx: w + 0.3, sy: 1, sz: 1.4, ry: p.facing, c: rt, dist: Math.hypot(p.x - HYPO.x, p.z - HYPO.z) });
      }
      if (!p.far) walk.block(p.x - (turned ? d : w) / 2, p.z - (turned ? w : d) / 2, p.x + (turned ? d : w) / 2, p.z + (turned ? w : d) / 2);
    }
    // Shima Hospital: a two-storey brick building in its own plot
    concrete.push({ x: 112, z: 106, sx: 22, sy: 8, sz: 16, ry: 0, c: 0xd9b9a0 });
    flat.push({ x: 112, y: 8, z: 106, sx: 22.6, sy: 0.5, sz: 16.6, ry: 0 });
    walk.block(101, 98, 123, 114);
    const stacks = this.chimneys(e, list, 311, 0.003, 0.12); // bathhouse chimneys, and the thin smoke of the morning's cooking fires
    this.vegetablePlots(e);
    const houses = [];
    bodies.forEach((b, i) => { if (b.length) houses.push({ mesh: instanced(this.geo.body[i], M.house, b), list: b, house: 'wall' }); });
    houses.push({ mesh: instanced(this.geo.roof, M.roof, roofs), list: roofs, roof: true, house: 'roof' });
    houses.push({ mesh: instanced(this.geo.eave, M.eave, eaves), list: eaves, roof: true, house: 'bits' });
    const trim = this.houseTrim(bodies, roofs, walk, true).map((h) => Object.assign(h, { house: 'bits' })); // (the blast breaks a house into pieces: see Blast.js)
    houses.push(...trim);
    e.details = [...this.houseDetail('old', bodies, roofs).map((h) => Object.assign(h, { house: 'bits' })), ...trim.filter((h) => h.radius)].map((h) => Object.assign(h, { fine: true }));
    houses.push(...e.details);
    houses.push({ mesh: instanced(this.geo.box, M.concrete, concrete), list: concrete, concrete: true });
    houses.push({ mesh: instanced(this.geo.box, M.flatRoof, flat), list: flat, concrete: true });
    houses.push({ mesh: instanced(this.geo.stump, M.brickStack, stacks), list: stacks }); // (the blast brings them down like the houses)
    for (const h of houses) group.add(h.mesh);
    e.houses = houses; // (the blast moves these: see Blast.js)
    e.trees = this.trees(e, 'before');
    this.trams(e, 'before');
    e.group.add((e.crowd = new Crowd('before')).group); // (the townspeople on their way to work)
    this.wires(e);
  }

  /**
   * The finishing touches on every near (small) wooden house: its stone footing, the ridge tiles along the top of the roof and the boards
   * along the eaves. They share each house's place and turn, so they fall with it when the blast wave reaches it (Blast.js).
   */
  houseTrim(bodies, roofs, walk, lanterns = false, fenceMaterial = M.fence) {
    const plinths = [], ridges = [], fascias = [], soffits = [], contacts = [], fences = [], paving = [], lamps = [], hedges = [], shrubs = [], interiors = [], bikes = [], cloths = [], crates = [];
    const gardenHedges = fenceMaterial !== M.blockWall; // (today's walls come with their own hedge)
    for (const b of bodies.flat()) if (b.sx < 10) contacts.push({ x: b.x, z: b.z, y: 0.04, sx: (b.sx + 2.4) * 2, sy: 1, sz: (b.sz + 2.4) * 2, ry: b.ry, dist: b.dist });
    // a low plank fence across the front of each house, with a gap in the middle for the gate: walkers go through the gate, not the fence
    for (const b of bodies.flat()) {
      if (b.sx >= 10) continue;
      const GATE = 2.4, W = b.sx + 0.6, L = (W - GATE) / 2, out = b.sz / 2 + 1;
      const ax = Math.cos(b.ry), az = -Math.sin(b.ry), fx = Math.sin(b.ry), fz = Math.cos(b.ry); // the house's own x and front directions
      // a flat stone slab at the gate, and (in 1945) a paper lantern hanging under the eave by the front corner
      paving.push({ x: b.x + fx * (out + 0.2), z: b.z + fz * (out + 0.2), y: 0.07, sx: GATE, sy: 1, sz: 1.5, ry: b.ry, dist: b.dist });
      if (lanterns && (Math.abs(b.x * 7 + b.z * 13) | 0) % 4 !== 0) {
        const lx = b.x + ax * (b.sx / 2 - 0.55) + fx * (b.sz / 2 + 0.16);
        const lz = b.z + az * (b.sx / 2 - 0.55) + fz * (b.sz / 2 + 0.16);
        lamps.push({ x: lx, z: lz, y: b.sy - 1.05, sx: 0.36, sy: 0.42, sz: 0.36, ry: b.ry, dist: b.dist });
      }
      // the garden behind the fence: a clipped hedge along some fences, and a shrub or two in the yard (each house its own mix)
      const mix = Math.abs(b.x * 7 + b.z * 13) | 0;
      for (const side of [-1, 1]) {
        const along = side * (GATE / 2 + L / 2);
        const x = b.x + ax * along + fx * out, z = b.z + az * along + fz * out;
        fences.push({ x, z, y: 0, sx: L, sy: 1, sz: 1, ry: b.ry, dist: b.dist });
        if (gardenHedges && mix % 5 < 3) hedges.push({ x: x - fx * 0.25, z: z - fz * 0.25, y: 0, sx: L, sy: 0.6 + (mix % 4) * 0.12, sz: 1, ry: b.ry, dist: b.dist });
        if (mix % 3 === (side > 0 ? 0 : 1)) shrubs.push({ x: x - fx * 0.5 - ax * side * 0.4, z: z - fz * 0.5 - az * side * 0.4, y: 0.2, sx: 0.8 + (mix % 5) * 0.1, sy: 0.6 + (mix % 3) * 0.15, sz: 0.8 + (mix % 4) * 0.1, ry: mix, c: new THREE.Color().setHSL(0.24 + (mix % 7) * 0.012, 0.35, 0.16 + (mix % 5) * 0.03), dist: b.dist });
        const hx = Math.abs(ax) * L / 2 + Math.abs(fx) * 0.15, hz = Math.abs(az) * L / 2 + Math.abs(fz) * 0.15;
        walk?.block(x - hx, z - hz, x + hx, z + hz, 0);
      }
    }
    // life in the street in 1945 (the same flag as the lanterns): shop doors standing open on a lit shelf and counter, produce crates
    // by the shops, bicycles leaning on walls, bedding airing over the fences. They stand on each house's place, so they fall with it.
    if (lanterns) {
      bodies.forEach((list, kind) => {
        const shop = kind < 2; // (the first two kinds of house are shops)
        for (const b of list) {
          if (b.sx >= 10) continue;
          const ax = Math.cos(b.ry), az = -Math.sin(b.ry), fx = Math.sin(b.ry), fz = Math.cos(b.ry);
          const mix = Math.abs(b.x * 7 + b.z * 13) | 0;
          const front = (lat, out) => ({ x: b.x + ax * lat + fx * (b.sz / 2 + out), z: b.z + az * lat + fz * (b.sz / 2 + out) });
          if (shop) {
            const doorH = 0.414 * (b.sy > 4 ? b.sy / 2 : b.sy); // (the doorway's height in the shop-front picture)
            interiors.push({ ...front(0.234 * b.sx, 0.03), y: 0, sx: 0.36 * b.sx, sy: doorH, sz: 1, ry: b.ry, dist: b.dist });
            if (mix % 3 === 0) {
              const p = front(-0.2 * b.sx, 0.55);
              crates.push({ ...p, y: 0, sx: 0.8, sy: 0.32, sz: 0.55, ry: b.ry, c: new THREE.Color(0x6b5238), dist: b.dist });
              crates.push({ ...p, y: 0.32, sx: 0.7, sy: 0.14, sz: 0.46, ry: b.ry, c: new THREE.Color([0x4f8a3a, 0xd9822b, 0xb83a2e, 0x6fa04a][mix % 4]), dist: b.dist });
            }
          } else if (mix % 6 === 1) {
            bikes.push({ ...front(-(b.sx / 2 - 1.3), 0.12), y: 0, sx: 1.7, sy: 1.0, sz: 1, ry: b.ry, dist: b.dist });
          }
          if (mix % 8 === 2) { // bedding over the fence rail, to the left of the gate
            const GATE = 2.4, L = (b.sx + 0.6 - GATE) / 2;
            const p = front(-(GATE / 2 + L / 2), 1.0);
            cloths.push({ ...p, y: 0.4, sx: Math.min(L * 0.8, 1.4), sy: 0.75, sz: 1, ry: b.ry, c: new THREE.Color([0x2b3f6b, 0xe8e4d8, 0xc4637a, 0xd1a23a][(mix >> 3) % 4]), dist: b.dist });
          }
        }
      });
    }
    for (const b of bodies.flat()) if (b.sx < 10) plinths.push({ x: b.x, z: b.z, y: 0, sx: b.sx + 0.26, sy: 0.42, sz: b.sz + 0.26, ry: b.ry, dist: b.dist });
    for (const rf of roofs) {
      if (rf.sx >= 10) continue;
      ridges.push({ x: rf.x, z: rf.z, y: rf.y + rf.sy - 0.2, sx: rf.sx + 0.3, sy: 0.5, sz: 0.7, ry: rf.ry, c: rf.c.clone().multiplyScalar(0.5), dist: rf.dist });
      fascias.push({ x: rf.x, z: rf.z, y: rf.y - 0.14, sx: rf.sx, sy: 0.3, sz: rf.sz, ry: rf.ry, dist: rf.dist });
      soffits.push({ x: rf.x, z: rf.z, y: rf.y - 0.04, sx: rf.sx, sy: 1, sz: rf.sz, ry: rf.ry, dist: rf.dist });
    }
    return [
      { mesh: instanced(this.geo.contact, M.contact, contacts), list: contacts, roof: true },
      { mesh: instanced(this.geo.fence, fenceMaterial, fences), list: fences, roof: true },
      { mesh: instanced(this.geo.fence, M.hedge, hedges), list: hedges, roof: true },
      ...intoSquares({ mesh: instanced(this.geo.shrub, M.shrub, shrubs), list: shrubs, roof: true }, 128, { radius: SHRUB_RADIUS, noShadow: true }), // (80 triangles each: only the near ones are drawn)
      { mesh: instanced(this.geo.fence, M.interior, interiors), list: interiors, roof: true },
      { mesh: instanced(this.geo.fence, M.bicycle, bikes), list: bikes, roof: true },
      { mesh: instanced(this.geo.fence, M.cloth, cloths), list: cloths, roof: true },
      { mesh: instanced(this.geo.box, M.tinted, crates), list: crates, roof: true },
      { mesh: instanced(this.geo.contact, M.paving, paving), list: paving, roof: true },
      { mesh: instanced(this.geo.lantern, M.lantern, lamps), list: lamps, roof: true },
      { mesh: instanced(this.geo.plinth, M.plinth, plinths), list: plinths, roof: true },
      { mesh: instanced(this.geo.ridge, M.ridge, ridges), list: ridges, roof: true },
      { mesh: instanced(this.geo.fascia, M.fascia, fascias), list: fascias, roof: true },
      { mesh: instanced(this.geo.soffit, M.fascia, soffits), list: soffits, roof: true },
    ].filter((s) => s.list.length);
  }

  /**
   * The solid parts of every near house's front and sides (houseDetail.js): frames, sills, lintels, the lattice, awnings, balconies. They
   * are the costly part of a house (a few hundred triangles each), so they are grouped in squares of the city and only the squares near the
   * viewer are drawn (see update). Each stands on its house's place and size, so in 1945 it falls with the house when the blast reaches it.
   */
  houseDetail(style, bodies, roofs) {
    const sets = [], materials = detailMaterials(style), white = new THREE.Color(0xffffff);
    // the tile columns on the roofs, a little way over the flat roof (they show only close up, so they have a nearer limit)
    const cells = new Map();
    for (const rf of roofs) {
      if (rf.sx >= 10) continue;
      const key = `${Math.floor(rf.x / DETAIL_CELL)},${Math.floor(rf.z / DETAIL_CELL)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push({ ...rf, y: rf.y + 0.04 });
    }
    for (const items of cells.values()) {
      const mesh = instanced(this.geo.roofTiles, M.roof, items);
      mesh.receiveShadow = true;
      const cx = items.reduce((s, it) => s + it.x, 0) / items.length, cz = items.reduce((s, it) => s + it.z, 0) / items.length;
      sets.push({ mesh, list: items, roof: true, cx, cz, radius: ROOF_RADIUS });
      sets.push({ mesh: instanced(this.geo.roofTrim, M.fascia, items), list: items, roof: true, cx, cz, radius: ROOF_RADIUS });
    }
    bodies.forEach((list, kind) => {
      const cells = new Map();
      for (const b of list) {
        if (b.sx >= 10) continue; // (the far clusters are too far to show any)
        const key = `${Math.floor(b.x / DETAIL_CELL)},${Math.floor(b.z / DETAIL_CELL)}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push({ x: b.x, y: 0, z: b.z, sx: b.sx / NOM.W, sy: (kind % 2 ? b.sy / 2 : b.sy) / NOM.G, sz: b.sz / NOM.D, ry: b.ry, c: white, dist: b.dist });
      }
      if (!cells.size) return;
      const geo = detailGeometry(style, kind);
      for (const items of cells.values()) {
        const mesh = instanced(geo, materials, items);
        mesh.receiveShadow = true;
        const cx = items.reduce((s, it) => s + it.x, 0) / items.length, cz = items.reduce((s, it) => s + it.z, 0) / items.length;
        sets.push({ mesh, list: items, roof: true, cx, cz });
      }
    });
    return sets;
  }

  /**
   * Cars parked along the kerbs (1958: a few small ones; today: many), all standing in the road's parking lane beside the pavement, along
   * the street. Grouped in squares like the house detail, so only the near ones are drawn.
   */
  /**
   * Chimneys: a few tall brick bathhouse stacks (with strong smoke) and, with a small chance for each house, a thin trickle of smoke from a roof.
   * Taken from the plots with a generator of their own, so the city's layout does not change. Returns the stacks to draw.
   */
  chimneys(e, list, seed, stackChance, wisp) {
    const c = rng(seed), stacks = [];
    for (const p of list) {
      if (p.far) continue;
      const side = new THREE.Vector3(2.2, 0, 2.6).applyAxisAngle(UP, p.facing);
      const dist = Math.hypot(p.x - HYPO.x, p.z - HYPO.z);
      if (c() < stackChance) {
        stacks.push({ x: p.x + side.x, z: p.z + side.z, sx: 1.5, sy: 14 + c() * 3, sz: 1.5, ry: p.facing, dist });
        e.chimneys.push({ x: p.x + side.x, y: 14.5 + c() * 3, z: p.z + side.z, size: 1.7, strong: true, ph: c() });
        e.walk.block(p.x + side.x - 0.8, p.z + side.z - 0.8, p.x + side.x + 0.8, p.z + side.z + 0.8);
      } else if (c() < wisp) {
        e.chimneys.push({ x: p.x + side.x * 0.3, y: 5.4, z: p.z + side.z * 0.3, size: 0.45, strong: false, ph: c() });
      }
    }
    return stacks;
  }

  /** Chimney smoke, as puffs near the viewer: a slow rising column bent by the wind, pale for a cooking fire, dark for a bathhouse furnace. */
  chimneySmoke(e, dt, t) {
    const sm = this.smoke;
    sm.clear();
    const list = e.chimneys;
    if (list?.length && this.test.smoke && !this.app.blast?.running) {
      const v = this.app.viewerHead(), fog = this.app.scene.fog;
      for (const c of list) {
        if (Math.hypot(c.x - v.x, c.z - v.z) > 320) continue;
        const n = c.strong ? 16 : 7, rise = c.strong ? 34 : 13, drift = c.strong ? 26 : 9;
        for (let k = 0; k < n; k++) {
          const age = (t / (c.strong ? 16 : 11) + c.ph + k / n) % 1;
          const g = c.strong ? 0.2 + age * 0.2 : 0.6 + age * 0.15;
          sm.add(c.x + 0.9 * drift * age + Math.sin(t * 0.5 + c.ph * 9 + k) * 0.4 * age * 3, c.y + age * rise, c.z + 0.4 * drift * age, c.size * (0.5 + age * 3.4), [g, g, g * 0.96], (1 - age) * (c.strong ? 0.5 : 0.26) * Math.min(1, age * 8), c.ph * 6 + age);
        }
      }
      sm.fog(fog.color, fog.density);
    }
    sm.commit();
  }

  /**
   * Vegetable plots: in the war, people grew sweet potato, pumpkin and greens on any open ground. Rows of tilled ridges with leafy plants on
   * them, on free ground off the streets (found with a generator of their own).
   */
  vegetablePlots(e) {
    const { walk } = e, c = rng(321), ridges = [], crops = [], taken = [];
    for (let attempt = 0; attempt < 30000 && taken.length < 45; attempt++) {
      const x = BOUNDS.x0 + 20 + c() * (BOUNDS.x1 - BOUNDS.x0 - 40), z = BOUNDS.z0 + 20 + c() * (BOUNDS.z1 - BOUNDS.z0 - 40);
      if (inRect(x, z, HALL_AREA, 8) || inRect(x, z, HYPO_SITE, 6) || taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < 14)) continue;
      let free = true;
      for (let dx = -3.6; dx <= 3.6 && free; dx += 1.2) for (let dz = -2.7; dz <= 2.7 && free; dz += 1.35) free = walk.ok(x + dx, z + dz) && !onStreet(x + dx, z + dz) && !inWater(x + dx, z + dz) && !onDeck(x + dx, z + dz);
      if (!free) continue;
      taken.push([x, z]);
      for (let row = -2; row <= 2; row++) {
        const rz = z + row * 1.15;
        ridges.push({ x, z: rz, y: 0, sx: 7, sy: 0.24, sz: 0.55, ry: 0, c: new THREE.Color().setHSL(0.07, 0.3, 0.14 + c() * 0.06) });
        for (let k = 0; k < 7; k++) crops.push({ x: x - 3 + k * 1 + (c() - 0.5) * 0.2, z: rz, y: 0.18, sx: 1.1 + c() * 0.6, sy: 1 + c() * 0.7, sz: 1, ry: c() * Math.PI, c: new THREE.Color().setHSL(0.22 + c() * 0.08, 0.35, 0.6 + c() * 0.35) });
      }
    }
    e.plotsAt = taken;
    e.group.add(instanced(this.geo.box, M.soil, ridges), instanced(this.geo.tuft, M.crop, crops));
  }

  /** A few cars driving along Aioi-dori (on the left, as in Japan), outside the tram lanes: they go round and round from the bridge to the far end. */
  traffic(e, era) {
    const today = era === 'today', style = today ? 'modern' : 'classic';
    const shape = this.carShape(style), V = vehicleMaterials();
    const palette = today ? [0xf2f2f0, 0xd7d9dc, 0x2a2c30, 0xb3262a, 0x2f5f9a, 0x7c8087, 0xe8e2cf] : [0x2b2b2b, 0x77746d, 0xd9d0b4, 0x3f6a4c, 0x7a2c2c, 0x5c6f86];
    const r = rng(today ? 81 : 82);
    const n = today ? 5 : 2;
    const span = 520 - (BRIDGE.x0 - 20);
    e.traffic = [];
    const colours = [];
    for (const dir of [1, -1]) {
      const speed = (today ? 10.5 : 7.5) * (dir > 0 ? 1 : 1.06);
      for (let k = 0; k < n; k++) {
        colours.push(new THREE.Color(palette[Math.floor(r() * palette.length)]));
        const scale = (today ? 3.6 + r() * 0.9 : 3.7 + r() * 0.5) / 4.2;
        e.traffic.push({ x: BRIDGE.x0 - 20 + ((k + r() * 0.4) / n) * span, y: 0, z: AIOI_ST.z + (dir > 0 ? -1 : 1) * 5.7, ry: dir > 0 ? 0 : Math.PI, rz: 0, scale, len: 4.2 * scale, wide: 1.7 * scale, dir, speed }); // (eastbound on the north side: they drive on the left)
      }
    }
    const body = fleet(e.group, shape.lit, V.lit, e.traffic);
    colours.forEach((c, i) => body.setColorAt(i, c)); // (painted one by one)
    e.trafficMeshes = [body, fleet(e.group, shape.lamps, V.lamps, e.traffic), fleet(e.group, this.geo.contact, M.contact, e.traffic, { blob: true })];
    sail(e.trafficMeshes);
  }

  carShape(style) {
    const made = (this.geo.carShapes ??= {});
    if (!made[style]) {
      const parts = carParts(style);
      made[style] = joinVehicle([['body', M.carBody, true], ['glass', M.carGlass], ['dark', M.carDark], ['chrome', M.carChrome], ['front', M.carFront], ['rear', M.carRear]].map(([name, mat, painted]) => [parts[name], mat, painted]));
    }
    return made[style];
  }

  lightCarShape(style) {
    const made = (this.geo.lightCarShapes ??= {});
    if (!made[style]) {
      const parts = lightCarParts(style);
      made[style] = joinVehicle([[parts.body, M.carBody, true], [parts.glass, M.carGlass], [parts.dark, M.carDark]]).lit;
    }
    return made[style];
  }

  cars(e, era) {
    const { walk, group } = e;
    const today = era === 'today', r = rng(today ? 71 : 72);
    const W = EAST_STREETS.width, A = AIOI_ST;
    const palette = today ? [0xf2f2f0, 0xd7d9dc, 0x2a2c30, 0xb3262a, 0x2f5f9a, 0x7c8087, 0xe8e2cf] : [0x2b2b2b, 0x77746d, 0xd9d0b4, 0x3f6a4c, 0x7a2c2c, 0x5c6f86];
    const density = today ? 0.5 : 0.16;
    const items = [];
    const put = (x, z, ry) => {
      const len = (today ? 3.6 + r() * 0.9 : 3.7 + r() * 0.5) / 4.2;
      const ax = Math.abs(Math.cos(ry)), az = Math.abs(Math.sin(ry)); // (which way it lies)
      const hx = ax * 2.1 * len + az * 0.95, hz = az * 2.1 * len + ax * 0.95;
      // (it must stand on a street and clear of anything built: the gaps between houses are open ground but not roads)
      for (const [px, pz] of [[x, z], [x + ax * 2 * len, z + az * 2 * len], [x - ax * 2 * len, z - az * 2 * len]]) {
        if (!walk.ok(px, pz) || !onStreet(px, pz)) return;
      }
      walk.block(x - hx, z - hz, x + hx, z + hz, 0);
      items.push({ x, y: 0, z, sx: len, sy: len, sz: len, ry, c: new THREE.Color(palette[Math.floor(r() * palette.length)]) });
    };
    // down each side street, beside the kerb (the road is 5 m between 2 m pavements: a car's middle is about 1.55 m off the centre line)
    const crossesEW = (z) => EAST_STREETS.ew.some((sz) => Math.abs(z - sz) < W / 2 + 3) || Math.abs(z - A.z) < A.w / 2 + 3;
    const crossesNS = (x) => EAST_STREETS.ns.some((sx) => Math.abs(x - sx) < W / 2 + 3);
    for (const sx of EAST_STREETS.ns.slice(1)) { // (the first is the riverside path)
      for (let z = -100; z < 320; z += 9 + r() * 14) {
        if (r() > density || crossesEW(z)) continue;
        const side = r() < 0.5 ? -1 : 1;
        put(sx + side * 1.55, z, side > 0 ? Math.PI / 2 : -Math.PI / 2);
      }
    }
    for (const sz of EAST_STREETS.ew) {
      for (let x = 20; x < 330; x += 9 + r() * 14) {
        if (r() > density || crossesNS(x)) continue;
        const side = r() < 0.5 ? -1 : 1;
        put(x, sz + side * 1.55, side > 0 ? Math.PI : 0);
      }
    }
    // and along Aioi-dori, in the parking lane beside each pavement
    for (let x = 20; x < 480; x += 12 + r() * 20) {
      if (r() > density * 1.2 || crossesNS(x)) continue;
      const side = r() < 0.5 ? -1 : 1;
      put(x, A.z + side * (A.w / 2 - 3.9), side > 0 ? Math.PI : 0);
    }
    if (!items.length) return;
    const style = today ? 'modern' : 'classic', shape = this.carShape(style), light = this.lightCarShape(style), V = vehicleMaterials();
    const cells = new Map();
    for (const it of items) {
      const key = `${Math.floor(it.x / DETAIL_CELL)},${Math.floor(it.z / DETAIL_CELL)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(it);
    }
    for (const list of cells.values()) {
      const cx = list.reduce((s, it) => s + it.x, 0) / list.length, cz = list.reduce((s, it) => s + it.z, 0) / list.length;
      for (const mesh of [instanced(shape.lit, V.lit, list), instanced(shape.lamps, V.lamps, list.map(({ c, ...rest }) => rest))]) {
        group.add(mesh);
        (e.details ??= []).push({ mesh, list, cx, cz, car: 'full' });
      }
      const far = instanced(light, V.lit, list); // (in the headset, for cars some way off)
      group.add(far);
      (e.details ??= []).push({ mesh: far, list, cx, cz, car: 'light' });
    }
  }

  /** Small pieces in squares, each drawn only when the viewer is within `radius` of it: sets is [[geometry, material, items]]. */
  nearSets(e, sets, radius) {
    for (const [geo, mat, items] of sets) {
      const cells = new Map();
      for (const it of items) {
        const key = `${Math.floor(it.x / DETAIL_CELL)},${Math.floor(it.z / DETAIL_CELL)}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(it);
      }
      for (const list of cells.values()) {
        const cx = list.reduce((a, it) => a + it.x, 0) / list.length, cz = list.reduce((a, it) => a + it.z, 0) / list.length;
        const mesh = instanced(geo, mat, list);
        e.group.add(mesh);
        (e.details ??= []).push({ mesh, list, cx, cz, radius });
      }
    }
  }

  // ───────────── 1945, the afternoon ─────────────

  buildAfter(e) {
    const { group, walk } = e;
    group.add(hallRuin(false));
    hallFootprint(walk, true);
    const list = plots(1, (x, z) => inRect(x, z, HALL_AREA) || inRect(x, z, HYPO_SITE, 4));
    const heaps = [], farHeaps = [], posts = [], shells = [], tiles = [], sheets = [], beams = [], stumps = [], chunks = [], footings = [], laths = [];
    const r = rng(2), sr = rng(5);
    for (const p of list) {
      const conc = !p.far && (Math.abs(p.z - AIOI_ST.z) < 30 || (p.x > 60 && p.x < 180 && p.z > 20 && p.z < 140)) && p.r < 0.12;
      const turned = Math.abs(Math.sin(p.facing)) > 0.5;
      if (conc) {
        // concrete buildings: many stood as gutted shells
        const w = 7 + r() * 0.5, d = 8.6 + r() * 0.5, h = 8 + Math.floor(r() * 3) * 4;
        shells.push({ x: p.x, z: p.z, sx: w, sy: h * (0.6 + r() * 0.4), sz: d, ry: p.facing });
        walk.block(p.x - (turned ? d : w) / 2, p.z - (turned ? w : d) / 2, p.x + (turned ? d : w) / 2, p.z + (turned ? w : d) / 2);
        continue;
      }
      const w = p.far ? 15 + r() * 3 : 5.6 + r() * 1.6;
      const d = p.far ? 18 + r() * 4 : 7 + r() * 1.6;
      const kindOf = r(); // what burnt here: black char, grey ash, rust-red brick and tile dust
      const tone = kindOf < 0.5 ? new THREE.Color().setHSL(0.06, 0.08 + r() * 0.1, 0.18 + r() * 0.22)
        : kindOf < 0.8 ? new THREE.Color().setHSL(0.08, 0.04, 0.4 + r() * 0.16)
          : new THREE.Color().setHSL(0.03, 0.34 + r() * 0.1, 0.26 + r() * 0.1);
      const heap ={ x: p.x, z: p.z, sx: w * 1.1, sy: 0.6 + r() * 1.1, sz: d * 1.05, ry: p.facing + (r() - 0.5) * 0.4, c: tone };
      (p.far ? farHeaps : heaps).push(heap);
      if (!p.far) { // what the fire left lying on each ruin: roof tiles, rusty iron, charred beams, and now and then a bathhouse chimney
        const spot = () => { // a place on the mound: its position and the height of the mound there
          const u = (sr() - 0.5) * 1.5, v = (sr() - 0.5) * 1.5;
          const lx = u * heap.sx / 2, lz = v * heap.sz / 2;
          return { x: heap.x + Math.cos(heap.ry) * lx + Math.sin(heap.ry) * lz, z: heap.z - Math.sin(heap.ry) * lx + Math.cos(heap.ry) * lz, y: heap.sy * Math.sqrt(Math.max(0, 1 - (u * u + v * v) * 0.6)) * 0.85 };
        };
        for (let k = 0; k < 5; k++) {
          const s = spot(), q = 0.6 + sr() * 0.7;
          tiles.push({ ...s, y: s.y + 0.04, sx: q, sy: 1, sz: q * 0.8, ry: sr() * 3, tilt: [(sr() - 0.5) * 0.9, (sr() - 0.5) * 0.9], c: new THREE.Color().setHSL(0.6, 0.06, 0.2 + sr() * 0.2) });
        }
        for (let k = 0; k < 2; k++) {
          if (sr() < 0.4) continue;
          const s = spot();
          sheets.push({ ...s, y: s.y + 0.05, sx: 1.4 + sr(), sy: 1, sz: 0.9 + sr() * 0.5, ry: sr() * 3, tilt: [(sr() - 0.5) * 1.2, (sr() - 0.5) * 1.2], c: new THREE.Color().setHSL(0.05 + sr() * 0.03, 0.4, 0.08 + sr() * 0.08) });
        }
        // broken brick, stone and concrete lying in the heap, in the colours of what burnt and what did not
        for (let k = 0; k < 16; k++) {
          const s = spot(), q = 0.12 + sr() * sr() * 0.55;
          const kind = sr();
          chunks.push({ ...s, y: s.y - q * 0.1, sx: q * (0.8 + sr() * 0.9), sy: q * (0.5 + sr() * 0.6), sz: q * (0.8 + sr() * 0.9), ry: sr() * 6, tilt: [(sr() - 0.5) * 1.4, (sr() - 0.5) * 1.4], c: kind < 0.35 ? new THREE.Color().setHSL(0.03 + sr() * 0.03, 0.4, 0.2 + sr() * 0.12) : kind < 0.75 ? new THREE.Color().setHSL(0.09, 0.05, 0.28 + sr() * 0.2) : new THREE.Color().setHSL(0.07, 0.1, 0.08 + sr() * 0.07) });
        }
        // what is left of the house's stone footing: a few low wall stubs along its edges, broken off at different heights
        {
          const c = Math.cos(heap.ry), n = Math.sin(heap.ry);
          for (const [u, v, len, along] of [[0, -0.5, heap.sx * 0.9, 0], [0, 0.5, heap.sx * 0.9, 0], [-0.5, 0, heap.sz * 0.9, 1], [0.5, 0, heap.sz * 0.9, 1]]) {
            if (sr() < 0.3) continue;
            const l = len * (0.25 + sr() * 0.5), off = (sr() - 0.5) * (len - l);
            const lx = u * heap.sx + (along ? 0 : off), lz = v * heap.sz + (along ? off : 0);
            footings.push({ x: heap.x + c * lx + n * lz, z: heap.z - n * lx + c * lz, sx: along ? 0.32 : l, sy: 0.15 + sr() * 0.45, sz: along ? l : 0.32, ry: heap.ry, c: new THREE.Color().setHSL(0.1, 0.05, 0.22 + sr() * 0.1) });
          }
        }
        // charred timbers, a few leaning on one another
        for (let k = 0; k < 3; k++) { if (sr() < 0.35) continue; const s = spot(); laths.push({ ...s, sx: 1.2 + sr() * 2.4, sy: 0.1, sz: 0.1, ry: sr() * 3, tilt: [(sr() - 0.5) * 1.1, (sr() - 0.5) * 1.1] }); }
        if (sr() < 0.55) { const s = spot(); beams.push({ ...s, sx: 2.5 + sr() * 3, sy: 0.17, sz: 0.2, ry: sr() * 3, tilt: [(sr() - 0.5) * 0.7, (sr() - 0.5) * 0.7] }); }
        if (sr() < 0.07) { const s = spot(); stumps.push({ ...s, y: 0, sx: 1, sy: 2.2 + sr() * 2.5, sz: 1, ry: sr() * 3, tilt: [(sr() - 0.5) * 0.12, (sr() - 0.5) * 0.12] }); }
      }
      if (!p.far && r() < 0.35) {
        for (let k = 0; k < 2; k++) posts.push({ x: p.x + (r() - 0.5) * w * 0.7, z: p.z + (r() - 0.5) * d * 0.7, sx: 0.16, sy: 1.5 + r() * 2.2, sz: 0.16, ry: r() * 3, tilt: [(r() - 0.5) * 0.7, (r() - 0.5) * 0.7] });
      }
      if (!p.far) walk.block(p.x - (turned ? d : w) / 2 + 0.8, p.z - (turned ? w : d) / 2 + 0.8, p.x + (turned ? d : w) / 2 - 0.8, p.z + (turned ? w : d) / 2 - 0.8);
    }
    shells.push({ x: 112, z: 106, sx: 22, sy: 4.5, sz: 16, ry: 0 });
    walk.block(101, 98, 123, 114);
    group.add(instanced(this.geo.heap, M.rubble, heaps), instanced(this.geo.heapFar, M.rubble, farHeaps));
    group.add(instanced(this.geo.box, M.char, posts));
    group.add(instanced(this.geo.contact, M.tileScrap, tiles), instanced(this.geo.contact, M.sheetScrap, sheets), instanced(this.geo.box, M.char, beams), instanced(this.geo.stump, M.char, stumps));
    group.add(instanced(this.geo.box, M.concreteBurnt, shells));
    // the small pieces are drawn only near the viewer (in squares, like the houses' solid parts)
    this.nearSets(e, [[this.geo.stone, M.rubble, chunks], [this.geo.box, M.darkStone, footings], [this.geo.box, M.char, laths]], 90);
    e.trees = this.trees(e, 'after');
    this.trams(e, 'after');
    // fires still burning here and there, and their smoke (drawn by Smoke.js, placed here)
    const fr = rng(12);
    for (let i = 0; i < 80; i++) {
      const p = list[Math.floor(fr() * list.length)];
      if (Math.hypot(p.x, p.z) > 600) continue;
      e.fires.push({ x: p.x, z: p.z, size: p.far ? 3 : 1.5 + fr() * 1.5 });
    }
    // small fires smouldering low in the rubble near the hypocentre, each with its own thin column of smoke
    for (let i = 0, n = 0; i < 400 && n < 24; i++) {
      const p = list[Math.floor(fr() * list.length)];
      if (p.far || Math.hypot(p.x - HYPO.x, p.z - HYPO.z) > 260) continue;
      e.fires.push({ x: p.x, z: p.z, size: 0.5 + fr() * 0.3 });
      n++;
    }
    // what the bomb left of the people (the lesson can hide it)
    e.aftermath = aftermath();
    group.add(e.aftermath);
  }

  // ───────────── 1958 and today ─────────────

  buildPeace(e, era) {
    const { group, walk } = e;
    const today = era === 'today';
    group.add(hallRuin(true));
    hallFootprint(walk, true);
    // the east bank and the far city: new houses in 1958; offices and flats today
    const list = plots(today ? 5 : 4, (x, z) => inRect(x, z, HALL_AREA, 6) || inRect(x, z, PARK_AREA) || (onIsland(x, z) && z < 1400 && z > FORK_Z && x > ISLAND.x0 && x < ISLAND.x1 && z < 420));
    const r = rng(today ? 6 : 3);
    const bodies = [[], [], [], []], roofs = [], blocks = [], flat = [];
    for (const p of list) {
      const turned = Math.abs(Math.sin(p.facing)) > 0.5;
      const big = today ? r() < (p.far ? 0.5 : 0.55) : r() < (Math.abs(p.z - AIOI_ST.z) < 40 ? 0.45 : 0.12);
      if (big) {
        const storeys = today ? 4 + Math.floor(r() * r() * 12) : 3 + Math.floor(r() * 2);
        const w = p.far ? 17 : 7 + r() * 0.8, d = p.far ? 19 : 8.6 + r() * 0.6, h = storeys * 3.4;
        blocks.push({ x: p.x, z: p.z, sx: w, sy: h, sz: d, ry: p.facing, c: today ? new THREE.Color().setHSL([0.08, 0.1, 0.58, 0.0][Math.floor(r() * 4)], 0.08 + r() * 0.12, 0.62 + r() * 0.3) : new THREE.Color().setHSL(0.1, 0.1, 0.78 + r() * 0.15) });
        flat.push({ x: p.x, y: h, z: p.z, sx: w + 0.3, sy: 0.3, sz: d + 0.3, ry: p.facing });
        if (!p.far) walk.block(p.x - (turned ? d : w) / 2, p.z - (turned ? w : d) / 2, p.x + (turned ? d : w) / 2, p.z + (turned ? w : d) / 2);
        continue;
      }
      const w = p.far ? 15 : 5.8 + r() * 1.6, d = p.far ? 18 : 7 + r() * 1.6;
      const st = r() < 0.5 ? 2 : 1;
      const h = st === 2 ? 5.8 : 3.3;
      const tone = new THREE.Color().setHSL(0.08, 0.15, today ? 0.85 : 0.75 + r() * 0.2);
      bodies[(r() < 0.4 ? 0 : 2) + (st - 1)].push({ x: p.x, z: p.z, sx: w, sy: h, sz: d, ry: p.facing, c: tone });
      roofs.push({ x: p.x, y: h, z: p.z, sx: w + 0.6, sy: 1.5 + d * 0.1, sz: d + 0.8, ry: p.facing, c: roofTone(r(), r(), today ? 'today' : 'new') });
      if (!p.far) walk.block(p.x - (turned ? d : w) / 2, p.z - (turned ? w : d) / 2, p.x + (turned ? d : w) / 2, p.z + (turned ? w : d) / 2);
    }
    const front = today ? M.houseModern : M.houseNew;
    bodies.forEach((b, i) => { if (b.length) group.add(instanced(this.geo.body[i], front, b)); });
    group.add(instanced(this.geo.roof, M.roof, roofs));
    group.add(instanced(this.geo.stump, M.brickStack, this.chimneys(e, list, 411, today ? 0.0015 : 0.004, today ? 0 : 0.05))); // (a few bathhouse stacks still stand; in 1958 coal still heats some homes)
    const trim = this.houseTrim(bodies, roofs, walk, false, today ? M.blockWall : M.fence);
    for (const s of trim) group.add(s.mesh);
    e.details = [...this.houseDetail(today ? 'modern' : 'new', bodies, roofs), ...trim.filter((s) => s.radius)].map((s) => Object.assign(s, { fine: true }));
    for (const s of e.details) if (!trim.includes(s)) group.add(s.mesh);
    // the shops (the first two kinds of house) hang a projecting sign over the street at the front corner
    const signs = [], sr = rng(today ? 41 : 42);
    const hues = today ? [0xd9362c, 0x1f6fc4, 0xf2c230, 0x2a9d5a, 0xf0f0ec] : [0xa83a2e, 0x2f5a8a, 0xe6dcc0, 0x3d6a46];
    for (const b of [...bodies[0], ...bodies[1]]) {
      if (b.sx >= 10) continue;
      const ax = Math.cos(b.ry), az = -Math.sin(b.ry), fx = Math.sin(b.ry), fz = Math.cos(b.ry);
      const along = (sr() < 0.5 ? -1 : 1) * (b.sx / 2 - 0.6);
      signs.push({ x: b.x + ax * along + fx * (b.sz / 2 + 0.36), z: b.z + az * along + fz * (b.sz / 2 + 0.36), y: 2.5 + sr() * 0.6, sx: 0.1, sy: 1.1 + sr() * 0.5, sz: 0.7, ry: b.ry, c: new THREE.Color(hues[Math.floor(sr() * hues.length)]) });
    }
    if (signs.length) group.add(instanced(this.geo.box, M.tinted, signs));
    group.add(instanced(this.geo.box, today ? M.modern : M.concreteNew, blocks));
    group.add(instanced(this.geo.box, M.flatRoof, flat));
    const park = this.park(walk, era);
    group.add(park);
    e.parkPlants = park.userData.plants;
    this.parkLawn(e, era);
    e.trees = this.trees(e, era);
    this.trams(e, era);
    this.cars(e, era);
    this.traffic(e, era);
    e.group.add((e.crowd = new Crowd(era)).group);
    this.wires(e);
  }

  /**
   * The park's lawns, seen close: long grass and clover with daisies across the open ground (not on the paths), and pigeons round the
   * Cenotaph's plaza. All in squares near the viewer only (nearSets), so they cost nothing from afar.
   */
  parkLawn(e, era) {
    const today = era === 'today', r = rng(today ? 66 : 67), { walk } = e;
    const tufts = [], flowers = [], pigeons = [];
    const farFromPaths = (x, z) => PARK_PATHS.every(({ from: a, to: b, w }) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)) > w / 2 + 0.5;
    });
    const ok = (x, z) => walk.ok(x, z) && !inWater(x, z) && !onStreet(x, z) && farFromPaths(x, z) && Math.hypot(x - PARK.cenotaph[0], z - PARK.cenotaph[1]) > 9;
    for (let i = 0; i < 6000 && tufts.length < 2600; i++) {
      const x = ISLAND.x0 + 3 + r() * (ISLAND.x1 - ISLAND.x0 - 6), z = FORK_Z + 6 + r() * 300;
      if (!ok(x, z)) continue;
      tufts.push({ x, z, y: 0, sx: 1.3 + r() * 1.2, sy: 0.9 + r() * 1.1, sz: 1, ry: r() * Math.PI, c: new THREE.Color().setHSL(0.2 + r() * 0.06, 0.3, 0.4 + r() * 0.25) });
      if (r() < 0.38) flowers.push({ x: x + (r() - 0.5) * 2, z: z + (r() - 0.5) * 2, y: 0, sx: 0.8 + r() * 0.8, sy: 0.7 + r() * 0.8, sz: 1, ry: r() * Math.PI });
    }
    for (let i = 0; i < 34; i++) { // pigeons, in loose groups on the plaza's paving
      const gx = PARK.cenotaph[0] + (i % 4 - 1.5) * 9 + (r() - 0.5) * 6, gz = PARK.cenotaph[1] + (Math.floor(i / 12) - 1) * 10 + (r() - 0.5) * 6;
      const x = gx + (r() - 0.5) * 3, z = gz + (r() - 0.5) * 3, ry = r() * 6, g = 0.45 + r() * 0.3;
      if (!walk.ok(x, z) || inWater(x, z)) continue;
      const col = new THREE.Color(g, g, g * 1.05);
      pigeons.push({ x, z, y: 0, sx: 1, sy: 1, sz: 1, ry, c: col });
    }
    this.nearSets(e, [[this.geo.tuft, M.tuft, tufts], [this.geo.tuft, M.flowers, flowers.map(({ c, ...f }) => f)], [(this.geo.pigeon ??= pigeonGeometry()), M.tinted, pigeons]], 70);
  }

  /** The Peace Memorial Park on the island: museum, Cenotaph, the Children's Peace Monument, and (from 1964) the Flame and the Bell. */
  park(walk, era) {
    const today = era === 'today';
    const g = new THREE.Group();
    const axis = new THREE.Vector2(HALL.tower[0] - PARK.cenotaph[0], HALL.tower[1] - PARK.cenotaph[1]).normalize();
    const ry = Math.atan2(-axis.x, -axis.y); // turns −z (forward) to look along the axis towards the Dome
    const place = (obj, [x, z], rot = ry) => { obj.position.set(x, 0, z); obj.rotation.y = rot; g.add(obj); return obj; };
    const P = parkMaterials();
    // the museum: a long building raised on pillars, across the axis, with concrete fins along its long faces
    const museum = new THREE.Group();
    const mp = museumParts(82, 18, 6.5, 7, 20);
    museum.add(new THREE.Mesh(mp.body, P.museumWall));
    museum.add(new THREE.Mesh(mp.fins, P.concrete));
    museum.add(new THREE.Mesh(mp.slab, P.concrete));
    museum.add(new THREE.Mesh(mp.pillars, M.concreteLight));
    museum.add(new THREE.Mesh(new THREE.BoxGeometry(83, 0.5, 19).translate(0, 6.5 + 7.25, 0), M.concreteLight)); // the roof slab
    place(museum, PARK.museum);
    walk.block(PARK.museum[0] - 6, PARK.museum[1] - 6, PARK.museum[0] + 6, PARK.museum[1] + 6); // (only its middle: the pillars are open between)
    // the Cenotaph: a saddle-shaped concrete shell over a stone chest carrying the register of the dead
    const cen = new THREE.Group();
    cen.add(new THREE.Mesh(cenotaphShell(), P.concrete));
    cen.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 1.2).translate(0, 0.65, 0), [P.chestSide, P.chestSide, P.chestSide, P.chestSide, P.chestFace, P.chestFace]));
    cen.add(new THREE.Mesh(new THREE.BoxGeometry(10, 0.15, 5).translate(0, 0.07, 0), M.granite));
    cen.add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 2.0).translate(0, 0.15, 0), M.granite));
    place(cen, PARK.cenotaph, ry); // (you look through it along the axis, to the Dome)
    walk.block(PARK.cenotaph[0] - 4.5, PARK.cenotaph[1] - 2.5, PARK.cenotaph[0] + 4.5, PARK.cenotaph[1] + 2.5);
    // the pond on the axis between the Cenotaph and the Flame, with a stone kerb round it
    const pond = new THREE.Mesh(new THREE.PlaneGeometry(9, 22).rotateX(-Math.PI / 2), this.water);
    pond.position.set((PARK.cenotaph[0] + PARK.flame[0]) / 2, 0.03, (PARK.cenotaph[1] + PARK.flame[1]) / 2);
    pond.rotation.y = ry;
    g.add(pond);
    const kerb = new THREE.Group();
    for (const [w, d, x, z] of [[9.8, 0.4, 0, -11.2], [9.8, 0.4, 0, 11.2], [0.4, 22, -4.7, 0], [0.4, 22, 4.7, 0]]) kerb.add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d).translate(x, 0.15, z), M.granite));
    kerb.position.copy(pond.position);
    kerb.position.y = 0;
    kerb.rotation.y = ry;
    g.add(kerb);
    // the Children's Peace Monument: three legs, the girl holding up a golden crane with two children beside her, the crane booths beside it
    const mon = new THREE.Group();
    // three slender legs arching up from a wide stance to meet under the statue (an open, bell-like frame)
    const legs = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const pts = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const rad = 2.7 * Math.cos(t * Math.PI * 0.5) ** 0.8 + 0.25;
        pts.push(new THREE.Vector3(Math.cos(a) * rad, 1.2 + t * 6.0, Math.sin(a) * rad));
      }
      legs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.32, 8, false));
    }
    mon.add(new THREE.Mesh(mergeGeometries(legs.map((g) => g.toNonIndexed()), false), M.granite));
    // the small bronze bell hanging inside (with the crane-shaped gong)
    mon.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.6, 14).translate(0, 4.4, 0), M.bronze));
    mon.add(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.16, 14).translate(0, 7.28, 0), M.granite)); // the platform where the legs meet
    const statues = [[0, 2.3, 0.2, 0], [-0.95, 1.55, 0.7, 0.4], [0.95, 1.55, 0.7, -0.4]]; // x, height, arms, turn
    for (const [x, h, arm] of statues) {
      const f = new THREE.Mesh(figureGeometry(h, arm), M.bronze);
      f.position.set(x, 7.36, 0);
      mon.add(f);
    }
    const goldCrane = new THREE.Mesh(this.geo.crane, P.craneGold);
    goldCrane.position.set(0, 9.95, 0);
    goldCrane.scale.setScalar(1.3);
    goldCrane.rotation.y = 0.5;
    mon.add(goldCrane);
    mon.add(new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3, 1.2, 16).translate(0, 0.6, 0), M.granite));
    mon.add(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.2, 24).translate(0, 0.1, 0), M.granite)); // the low step round the foot
    place(mon, PARK.monument, 0);
    walk.block(PARK.monument[0] - 3.3, PARK.monument[1] - 3.3, PARK.monument[0] + 3.3, PARK.monument[1] + 3.3);
    // glass booths for the paper cranes, behind the monument: each a frame round glass, with strings of coloured cranes hanging inside
    const booths = new THREE.Group();
    const glassMat = new THREE.MeshLambertMaterial({ color: 0xb9c7cf, transparent: true, opacity: 0.28, depthWrite: false });
    const frameGeo = boothFrame();
    const threads = [], craneList = [];
    const br = rng(today ? 71 : 72);
    const palette = [0xe8465a, 0xf2c230, 0xf5f2e8, 0x4a90d9, 0x58b368, 0xf08ab4, 0xff8a3d, 0x8f6ad1].map((c) => new THREE.Color(c));
    for (let i = 0; i < 5; i++) {
      const bx = PARK.monument[0] - 6 + i * 3, bz = PARK.monument[1] - 7;
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.1, 1.1).translate(0, 1.35, 0), glassMat);
      b.position.set(-6 + i * 3, 0, -7);
      booths.add(b);
      const fr = new THREE.Mesh(frameGeo, P.frame);
      fr.position.copy(b.position);
      booths.add(fr);
      for (let s = 0; s < 5; s++) { // the strings
        const sx = bx - 0.95 + s * 0.475, sz = bz + (s % 2 ? 0.25 : -0.25);
        threads.push(new THREE.BoxGeometry(0.012, 1.95, 0.012).translate(sx, 1.38, sz));
        for (let y = 2.25; y > 0.55; y -= 0.24 + br() * 0.06) craneList.push({ x: sx, y, z: sz, sx: 0.4, sy: 0.4, sz: 0.4, ry: br() * 6.3, tilt: (br() - 0.5) * 0.3, c: palette[Math.floor(br() * palette.length)] });
      }
    }
    booths.position.set(PARK.monument[0], 0, PARK.monument[1]);
    g.add(booths);
    g.add(new THREE.Mesh(mergeGeometries(threads.map((t) => t.toNonIndexed()), false), P.thread), instanced(this.geo.crane, P.crane, craneList));
    walk.block(PARK.monument[0] - 7.5, PARK.monument[1] - 8, PARK.monument[0] + 7.5, PARK.monument[1] - 6);
    this.craneAnchor = new THREE.Vector3(PARK.monument[0], 0, PARK.monument[1] - 7); // the booths' middle
    if (today) {
      // the Flame of Peace: a stone basin like two hands held open, with its flame
      const flame = new THREE.Group();
      flame.add(new THREE.Mesh(flameStone(), M.granite));
      flame.add(new THREE.Mesh(flameGeometry(false), P.flameOuter), new THREE.Mesh(flameGeometry(true), P.flameInner));
      place(flame, PARK.flame, 0);
      walk.block(PARK.flame[0] - 2, PARK.flame[1] - 2, PARK.flame[0] + 2, PARK.flame[1] + 2);
      // the Peace Bell under its little dome roof, hung from a chain, with the log to ring it
      const bell = new THREE.Group();
      bell.add(new THREE.Mesh(new THREE.SphereGeometry(3, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).translate(0, 4.4, 0), M.concreteLight));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        bell.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.4, 0.4).translate(Math.cos(a) * 2.3, 2.2, Math.sin(a) * 2.3), M.concreteLight));
      }
      bell.add(new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.2, 0.2, 24).translate(0, 0.1, 0), M.granite)); // the stepped floor
      bell.add(new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 0.2, 24).translate(0, 0.3, 0), M.granite));
      bell.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6).translate(0, 3.9, 0), P.frame)); // the chain
      const b = new THREE.Mesh(bellGeometry(), M.bronze);
      b.position.y = 3.4; // (swings from its crown)
      bell.add(b);
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.8, 10).rotateZ(Math.PI / 2).translate(-1.9, 2.2, 0), M.bark);
      log.userData.bell = true;
      bell.add(log);
      place(bell, PARK.bell, 0);
      walk.block(PARK.bell[0] - 2.6, PARK.bell[1] - 2.6, PARK.bell[0] + 2.6, PARK.bell[1] + 2.6);
      this.bellLog = log;
      this.bellBody = b;
    }
    // benches and lamps along the gravel paths, on alternate sides (benches face the path), and flower beds round the plaza
    const benches = [], lampPosts = [], soil = [], plants = [[], [], [], []];
    const pr = rng(today ? 61 : 62);
    for (const { from: a, to: b, w } of PARK_PATHS) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
      let side = 1;
      for (let t = 14 + pr() * 6; t < len - 8; t += 22 + pr() * 6, side = -side) {
        const px = a[0] + dx * t, pz = a[1] + dz * t;
        const nx = -dz * side, nz = dx * side; // the side the bench stands on
        const x = px + nx * (w / 2 + 0.9), z = pz + nz * (w / 2 + 0.9);
        if (!walk.ok(x, z) || inWater(x, z) || onStreet(x, z)) continue;
        benches.push({ x, z, y: 0, sx: 1, sy: 1, sz: 1, ry: Math.atan2(-nx, -nz) });
        walk.block(x - 0.9, z - 0.5, x + 0.9, z + 0.5, 0);
        if (pr() < 0.5) {
          const lx = px - nx * (w / 2 + 0.6) + dx * 3, lz = pz - nz * (w / 2 + 0.6) + dz * 3;
          if (walk.ok(lx, lz) && !inWater(lx, lz)) { lampPosts.push({ x: lx, z: lz, y: 0, sx: 1, sy: 1, sz: 1, ry: 0 }); walk.block(lx - 0.12, lz - 0.12, lx + 0.12, lz + 0.12, 0); }
        }
      }
    }
    for (let i = 0; i < 18; i++) { // flower beds in a ring round the plaza
      const a = (i / 18) * Math.PI * 2 + pr() * 0.2, rad = 1.12 + pr() * 0.08;
      const x = PARK.cenotaph[0] + Math.cos(a) * 22 * rad, z = PARK.cenotaph[1] + Math.sin(a) * 16 * rad;
      if (!walk.ok(x, z) || inWater(x, z)) continue;
      soil.push({ x, z, y: 0, sx: 2.6, sy: 0.3, sz: 2.6, ry: pr() * 6, c: new THREE.Color().setHSL(0.07, 0.35, 0.1 + pr() * 0.05) }); // (a low mound of dark earth)
      const pal = Math.floor(pr() * 4);
      for (let k = 0; k < 10; k++) {
        const a = pr() * Math.PI * 2, d = Math.sqrt(pr()) * 1.15, q = 1.5 + pr() * 0.8;
        plants[pal].push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: 0.1, sx: q, sy: q * (0.8 + pr() * 0.3), sz: 1, ry: pr() * 3 });
      }
    }
    if (benches.length) g.add(instanced(this.geo.bench, M.benchWood, benches));
    if (lampPosts.length) g.add(instanced(this.geo.parkLampPole, M.concreteLight, lampPosts), instanced(this.geo.parkLampGlobe, M.globe, lampPosts));
    if (soil.length) g.add(instanced(this.geo.stone, M.tinted, soil));
    g.userData.plants = []; // (the park's flower beds, bushes and blossoms: one switch in the frame test)
    plants.forEach((list, i) => { if (list.length) g.userData.plants.push(g.add(instanced(this.geo.tuft, M.beds[i], list)).children.at(-1)); });
    // oleanders in flower along the riverside
    const bushes = [], blossoms = [];
    const fr = rng(today ? 8 : 9);
    for (let z = FORK_Z + 20; z < 330; z += 7) {
      for (const x of [ISLAND.x1 - 4, ISLAND.x0 + 4]) {
        if (fr() < 0.35) continue;
        const bx = x + (fr() - 0.5) * 2;
        const w = 0.9 + fr() * 0.4;
        bushes.push({ x: bx, y: 0.85, z, sx: w, sy: 0.8, sz: w, ry: fr() * 6, c: new THREE.Color().setHSL(0.3, 0.38, 0.12 + fr() * 0.06) });
        const pink = fr() < 0.5 ? 0xd8485f : 0xe98aa0;
        for (let k = 0; k < 10; k++) {
          const d = new THREE.Vector3(fr() * 2 - 1, fr() * 1.2 - 0.2, fr() * 2 - 1).normalize();
          blossoms.push({ x: bx + d.x * w * 0.95, y: 0.85 + d.y * 0.8 * 0.9, z: z + d.z * w * 0.95, sx: 0.11, sy: 0.11, sz: 0.11, c: pink });
        }
      }
    }
    // azaleas and clipped shrubs in low clumps along the gravel paths (red, pink, white), on the other side from the benches
    for (const { from: a, to: b, w } of PARK_PATHS) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
      for (let t = 6 + fr() * 6; t < len - 4; t += 9 + fr() * 9) {
        const side = fr() < 0.5 ? -1 : 1, off = w / 2 + 1.1 + fr() * 1.4;
        const bx = a[0] + dx * t - dz * side * off, bz = a[1] + dz * t + dx * side * off;
        if (!walk.ok(bx, bz) || inWater(bx, bz) || onStreet(bx, bz)) continue;
        const n = 2 + Math.floor(fr() * 3), hue = [0xd8485f, 0xe98aa0, 0xf4efe8, 0xb83a6e][Math.floor(fr() * 4)];
        for (let k = 0; k < n; k++) {
          const px = bx + (fr() - 0.5) * 2.4, pz = bz + (fr() - 0.5) * 2.4, s = 0.55 + fr() * 0.45;
          bushes.push({ x: px, y: s * 0.6, z: pz, sx: s, sy: s * 0.6, sz: s, ry: fr() * 6, c: new THREE.Color().setHSL(0.3, 0.4, 0.1 + fr() * 0.06) });
          for (let q = 0; q < 12; q++) {
            const d = new THREE.Vector3(fr() * 2 - 1, fr() * 0.9, fr() * 2 - 1).normalize();
            blossoms.push({ x: px + d.x * s * 0.95, y: s * 0.6 + d.y * s * 0.55, z: pz + d.z * s * 0.95, sx: 0.09, sy: 0.09, sz: 0.09, c: hue });
          }
        }
      }
    }
    const bushMesh = instanced(this.geo.canopy.leafy, M.foliage.leafy, bushes), blossomMesh = instanced(new THREE.OctahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), blossoms);
    blossomMesh.castShadow = false; // (a thousand specks the size of a thumb: no shadows worth drawing)
    g.add(bushMesh, blossomMesh);
    g.userData.plants.push(bushMesh, blossomMesh);
    return g;
  }

  // ───────────── trees ─────────────

  trees(e, era) {
    const r = rng(era === 'today' ? 15 : 14);
    const list = [];
    // the kinds in the streets and the park: mostly broad camphor-like trees, with pines, tall narrow cypresses and yellow-green ginkgos
    const pick = (v) => (v < 0.28 ? 'pine' : v < 0.4 ? 'cypress' : v < 0.52 ? 'ginkgo' : 'leafy');
    // willows and pines along the riverside paths, a few in the hall's garden and in the streets
    for (let z = -140; z < 330; z += 20 + r() * 10) list.push({ x: -16.2 + r() * 0.8, z, kind: 'willow' });
    for (let x = -4; x < 26; x += 7) list.push({ x, z: -20 + r() * 2, kind: 'pine' }), list.push({ x, z: 25 + r() * 2, kind: 'pine' });
    for (let i = 0; i < 140; i++) {
      const x = -10 + r() * 260, z = -140 + r() * 460;
      if (onStreet(x, z) || inWater(x, z) || r() < 0.6) continue;
      list.push({ x, z, kind: pick(r()) });
    }
    if (era === 'rebuilt' || era === 'today') {
      // the park's trees (young in 1958, grown today)
      for (let i = 0; i < 260; i++) {
        const x = ISLAND.x0 + 6 + r() * (ISLAND.x1 - ISLAND.x0 - 12), z = FORK_Z + 10 + r() * 330;
        const nearAxis = Math.abs((x - PARK.cenotaph[0]) * 0.92 + (z - PARK.cenotaph[1]) * 0.39) < 22;
        if (nearAxis || r() < 0.3 || Math.hypot(x - PARK.monument[0], z - PARK.monument[1]) < 14 || Math.hypot(x - PARK.bell[0], z - PARK.bell[1]) < 8) continue;
        list.push({ x, z, kind: pick(r() * 0.75), park: true });
      }
    }
    const trunks = [], limbs = [];
    const crownsBy = { leafy: [], pine: [], ginkgo: [], cypress: [], willow: [] };
    const burnt = era === 'after';
    const white = new THREE.Color(0xffffff);
    // a limb from (x0, y0, z0) out to (x1, y1, z1), `radius` thick at the trunk
    const limb = (x0, y0, z0, x1, y1, z1, radius) => {
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz);
      limbs.push({ x: x0, y: y0, z: z0, sx: radius, sy: len, sz: radius, ry: Math.atan2(dx, dz), tilt: [Math.acos(dy / len), 0], c: white });
    };
    for (const t of list) {
      const young = era === 'rebuilt' && t.park;
      const s = (young ? 0.45 : 1) * (0.8 + r() * 0.5);
      const h = ({ pine: 7, willow: 6, cypress: 10, ginkgo: 9 }[t.kind] ?? 8) * s;
      if (burnt) {
        // the blast stripped and charred the trees; many were snapped, and only stumps of limbs are left
        const sy = h * (0.35 + r() * 0.5);
        trunks.push({ x: t.x, z: t.z, sx: 0.28 * s, sy, sz: 0.28 * s, ry: r() * 6, tilt: [(r() - 0.5) * 0.3, (r() - 0.5) * 0.3] });
        if (sy > 2.5 && r() < 0.7) for (let k = 0, n = 1 + Math.floor(r() * 2); k < n; k++) {
          const a = r() * Math.PI * 2, y0 = sy * (0.45 + r() * 0.4), l = 0.5 + r() * 1.0;
          limb(t.x, y0, t.z, t.x + Math.cos(a) * l * 0.8, y0 + l * 0.6, t.z + Math.sin(a) * l * 0.8, 0.07 * s);
        }
        continue;
      }
      trunks.push({ x: t.x, z: t.z, sx: 0.25 * s, sy: h * 0.7, sz: 0.25 * s, ry: r() * 6 });
      // Leaf tones: darker than they look on paper (strong sun on flat-shaded leaves bleaches them), each tree its own
      // shade (deep blue-green camphor and pine, olive, a few fresher greens; willows lighter), each clump a little
      // lighter or darker than its tree.
      const base = t.kind === 'pine' ? [0.34 + r() * 0.06, 0.32 + r() * 0.12, 0.12 + r() * 0.06]
        : t.kind === 'willow' ? [0.21 + r() * 0.04, 0.34 + r() * 0.12, 0.22 + r() * 0.07]
          : t.kind === 'cypress' ? [0.36 + r() * 0.04, 0.3 + r() * 0.1, 0.1 + r() * 0.04]
            : t.kind === 'ginkgo' ? [0.17 + r() * 0.03, 0.45 + r() * 0.12, 0.2 + r() * 0.06]
          : [0.23 + r() * 0.12, 0.3 + r() * 0.2, 0.13 + r() * 0.09];
      if (era === 'today') base[2] += 0.02;
      const tone = () => new THREE.Color().setHSL(base[0] + (r() - 0.5) * 0.025, base[1], Math.max(0.07, base[2] + (r() - 0.5) * 0.07));
      const clumps = t.kind === 'pine' ? 5 : t.kind === 'cypress' ? 5 : 6;
      const into = crownsBy[t.kind === 'leafy' ? 'leafy' : t.kind];
      const foot = h * (0.36 + r() * 0.12); // where the limbs leave the trunk
      for (let k = 0; k < clumps; k++) {
        const a = r() * Math.PI * 2, o = (k === 0 ? 0 : 0.9 + r() * 0.5) * s;
        let c;
        if (t.kind === 'willow') c = { x: t.x + Math.cos(a) * o, y: h * (0.45 + r() * 0.2), z: t.z + Math.sin(a) * o, sx: 1.5 * s, sy: s, sz: 1.5 * s, ry: r() * 6, c: tone() }; // hanging strands
        else if (t.kind === 'cypress') c = { x: t.x + Math.cos(a) * o * 0.3, y: h * (0.3 + k * 0.14), z: t.z + Math.sin(a) * o * 0.3, sx: 1.05 * s, sy: 1.9 * s, sz: 1.05 * s, ry: r() * 6, c: tone() }; // a tall narrow column
        else if (t.kind === 'ginkgo') c = { x: t.x + Math.cos(a) * o * 0.8, y: h * (0.5 + r() * 0.35), z: t.z + Math.sin(a) * o * 0.8, sx: 1.4 * s, sy: 2.1 * s, sz: 1.4 * s, ry: r() * 6, c: tone() }; // an upright oval
        else if (t.kind === 'pine') c = { x: t.x + Math.cos(a) * o * 1.6, y: h * (0.62 + k * 0.1), z: t.z + Math.sin(a) * o * 1.6, sx: 1.6 * s, sy: s, sz: 1.5 * s, ry: r() * 6, c: tone() }; // flat pads
        else c = { x: t.x + Math.cos(a) * o * 1.2, y: h * (0.62 + r() * 0.3), z: t.z + Math.sin(a) * o * 1.2, sx: 1.7 * s, sy: 1.4 * s, sz: 1.7 * s, ry: r() * 6, c: tone() };
        into.push(c);
        if (k > 0 && t.kind !== 'cypress') limb(t.x, foot + r() * h * 0.1, t.z, c.x, c.y - 0.2 * s, c.z, 0.11 * s); // a limb out to the clump
      }
      e.walk.block(t.x - 0.3, t.z - 0.3, t.x + 0.3, t.z + 0.3, 0.1);
    }
    const dist = (it) => (it.dist = Math.hypot(it.x - HYPO.x, it.z - HYPO.z));
    trunks.forEach(dist);
    limbs.forEach(dist);
    const trunkMesh = instanced(this.geo.trunk, burnt ? M.barkBurnt : M.bark, trunks);
    e.group.add(trunkMesh);
    e.treeMeshes = [{ mesh: trunkMesh, list: trunks, tree: true }];
    for (const [kind, crowns] of Object.entries(crownsBy)) {
      if (!crowns.length) continue;
      crowns.forEach(dist);
      const crownMesh = instanced(this.geo.canopy[kind], M.foliage[kind], crowns);
      e.group.add(crownMesh);
      e.treeMeshes.push({ mesh: crownMesh, list: crowns, crown: true });
    }
    // the limbs, in squares so that only those near the viewer are drawn (like the house detail)
    const cells = new Map();
    for (const it of limbs) {
      const key = `${Math.floor(it.x / DETAIL_CELL)},${Math.floor(it.z / DETAIL_CELL)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(it);
    }
    for (const list of cells.values()) {
      const cx = list.reduce((a, it) => a + it.x, 0) / list.length, cz = list.reduce((a, it) => a + it.z, 0) / list.length;
      const mesh = instanced(this.geo.limb, burnt ? M.barkBurnt : M.bark, list);
      e.group.add(mesh);
      (e.details ??= []).push({ mesh, list, cx, cz, radius: 110 });
      e.treeMeshes.push({ mesh, list, crown: true });
    }
    return list;
  }

  // ───────────── the bridge, the trams and their wires ─────────────

  bridge(era) {
    const g = new THREE.Group();
    const broken = era === 'after';
    const z = BRIDGE.z, w = BRIDGE.w, s = BRIDGE.stem;
    // the slab (the girders and piers under it are in buildStatic) and the road surface on it, in asphalt
    const slab = [new THREE.BoxGeometry(BRIDGE.x1 - BRIDGE.x0, 0.5, w).translate((BRIDGE.x0 + BRIDGE.x1) / 2, -0.32, z), new THREE.BoxGeometry(s.w, 0.5, s.z1 - s.z0 - w / 2).translate(s.x, -0.32, (s.z0 + w / 2 + s.z1) / 2)];
    g.add(new THREE.Mesh(mergeGeometries(slab, false), M.deck));
    const surface = (cx, cz, sx, sz) => {
      const p = new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2).translate(cx, 0.03, cz);
      const uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx / 4, uv.getY(i) * sz / 4);
      return p;
    };
    const road = new THREE.Mesh(mergeGeometries([surface((BRIDGE.x0 + BRIDGE.x1) / 2, z, BRIDGE.x1 - BRIDGE.x0, w), surface(s.x, (z + w / 2 + s.z1) / 2, s.w, s.z1 - z - w / 2)], false), M.bridgeRoad[era === 'blast' ? 'before' : era]);
    road.receiveShadow = true;
    g.add(road);
    // painted dashes down each side of the tram lanes in 1958 and today, as on Aioi-dori
    if (era === 'rebuilt' || era === 'today') {
      const dashes = [];
      for (const dz of [-6.9, 6.9]) for (let x = BRIDGE.x0 + 1; x < BRIDGE.x1 - 3; x += 6) if (dz < 0 || Math.abs(x + 1.5 - s.x) > s.w / 2 + 1) dashes.push(new THREE.BoxGeometry(3, 0.012, 0.25).translate(x + 1.5, 0.045, z + dz));
      g.add(new THREE.Mesh(mergeFlat(dashes), new THREE.MeshLambertMaterial({ color: era === 'today' ? 0xeeeeea : 0xc9c6b8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
    }
    // the tram tracks down the middle
    // (a band of granite setts for each track, with the two steel rails standing a little proud of it)
    const tracks = [], rails = [];
    const bandLen = BRIDGE.x1 - BRIDGE.x0 + 520, bandX = (BRIDGE.x0 + BRIDGE.x1 + 520) / 2;
    for (const dz of [-2.4, 2.4]) {
      const band = new THREE.PlaneGeometry(bandLen, 1.9).rotateX(-Math.PI / 2).translate(bandX, 0.05, z + dz);
      const uv = band.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (bandLen / 1.2), uv.getY(i) * (1.9 / 1.2));
      tracks.push(band);
      for (const rz of [-0.7175, 0.7175]) rails.push(new THREE.BoxGeometry(bandLen, 0.12, 0.07).translate(bandX, 0.1, z + dz + rz));
    }
    g.add(new THREE.Mesh(mergeGeometries(tracks, false), M.setts), new THREE.Mesh(mergeGeometries(rails, false), M.railSteel));
    // the balustrades (the blast tore long stretches of them away): a low plinth, a row of balusters, a top rail, and a taller post every four panels
    const solid = [], panels = [], pave = [], kerbs = [], posts = [], globes = [];
    const r = rng(era.length);
    const PANEL = 2.2, PAVE = 2.4;
    const lampAt = (x, zz) => {
      if (broken && r() < 0.5) return; // some lamps were broken in the blast
      posts.push(new THREE.CylinderGeometry(0.09, 0.14, 4.2, 8).translate(x, 2.1, zz), new THREE.BoxGeometry(0.5, 0.4, 0.5).translate(x, 0.2, zz));
      globes.push(new THREE.SphereGeometry(0.3, 8, 6).translate(x, 4.4, zz));
    };
    // a run of balustrade from (x0, z0) to (x1, z1); the pavement lies on the side the arrow (inX, inZ) points to
    const run = (x0, z0, x1, z1, inX, inZ) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.floor(len / PANEL);
      const ry = -Math.atan2(z1 - z0, x1 - x0);
      const at = (t) => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
      for (let i = 0; i < n; i++) {
        if (broken && r() < 0.45) continue;
        const [px, pz] = at((i + 0.5) / n);
        const seg = len / n;
        panels.push({ x: px, y: 0.22, z: pz, sx: seg - 0.5, sy: 0.75, sz: 1, ry });
        solid.push(
          new THREE.BoxGeometry(seg, 0.22, 0.36).rotateY(ry).translate(px, 0.11, pz), // the plinth
          new THREE.BoxGeometry(seg, 0.18, 0.42).rotateY(ry).translate(px, 1.06, pz), // the top rail
        );
      }
      for (let i = 0; i <= n; i += 4) {
        if (broken && r() < 0.4) continue;
        const [px, pz] = at(i / n);
        solid.push(new THREE.BoxGeometry(0.5, 1.2, 0.5).translate(px, 0.6, pz), new THREE.BoxGeometry(0.66, 0.12, 0.66).translate(px, 1.26, pz));
      }
      // the pavement along the inside of the balustrade, with a kerb on its road side
      const cx = (x0 + x1) / 2 + inX * (PAVE / 2 + 0.2), cz = (z0 + z1) / 2 + inZ * (PAVE / 2 + 0.2);
      pave.push(pavingUV(new THREE.BoxGeometry(len, 0.14, PAVE).rotateY(ry).translate(cx, 0.06, cz)));
      kerbs.push(pavingUV(new THREE.BoxGeometry(len, 0.16, 0.2).rotateY(ry).translate((x0 + x1) / 2 + inX * (PAVE + 0.3), 0.07, (z0 + z1) / 2 + inZ * (PAVE + 0.3))));
    };
    run(BRIDGE.x0, z - w / 2 + 0.2, BRIDGE.x1, z - w / 2 + 0.2, 0, 1);
    run(BRIDGE.x0, z + w / 2 - 0.2, s.x - s.w / 2, z + w / 2 - 0.2, 0, -1);
    run(s.x + s.w / 2, z + w / 2 - 0.2, BRIDGE.x1, z + w / 2 - 0.2, 0, -1);
    run(s.x - s.w / 2 + 0.2, z + w / 2, s.x - s.w / 2 + 0.2, s.z1, 1, 0);
    run(s.x + s.w / 2 - 0.2, z + w / 2, s.x + s.w / 2 - 0.2, s.z1, -1, 0);
    // lamps between the tram poles, on both sides of the bridge and down the stem
    for (let x = BRIDGE.x0 + 12.5; x < BRIDGE.x1 - 4; x += 25) {
      for (const side of [-1, 1]) {
        if (side > 0 && Math.abs(x - s.x) < s.w / 2 + 1) continue;
        lampAt(x, z + side * (w / 2 - 0.45));
      }
    }
    for (let zz = z + w / 2 + 12; zz < s.z1 - 4; zz += 22) for (const side of [-1, 1]) lampAt(s.x + side * (s.w / 2 - 0.45), zz);
    g.add(instanced(this.geo.fence, M.baluster, panels));
    g.add(new THREE.Mesh(mergeGeometries(solid, false), M.concreteLight));
    const pavement = new THREE.Mesh(mergeGeometries(pave.map((p) => p.toNonIndexed()), false), M.pavement[era === 'after' ? 'before' : era]);
    pavement.receiveShadow = true;
    g.add(pavement, new THREE.Mesh(mergeGeometries(kerbs.map((p) => p.toNonIndexed()), false), M.kerb));
    if (posts.length) g.add(new THREE.Mesh(mergeGeometries(posts, false), M.concreteLight), new THREE.Mesh(mergeGeometries(globes, false), M.globe));
    return g;
  }

  /** Trams along Aioi-dori and over the bridge: running in the morning, a burnt-out one after, running again later. */
  trams(e, era) {
    if (era === 'after') {
      const t = tramCar(era);
      t.position.set(-70, 0, BRIDGE.z + 2.4);
      t.rotation.z = 0.02;
      e.group.add(t);
      e.walk.block(-77, BRIDGE.z + 1, -63, BRIDGE.z + 3.8);
      return;
    }
    const car = tramCar(era), size = new THREE.Box3().setFromObject(car).getSize(new THREE.Vector3());
    for (const [x, dir, lane] of [[-200, 1, 2.4], [140, -1, -2.4]]) { // (the trolley pole trails behind)
      e.trams.push({ x, y: 0, z: BRIDGE.z + lane, ry: dir < 0 ? Math.PI : 0, rz: 0, scale: 1, len: size.x, wide: 2.4, dir, speed: 5 + Math.random() * 2, wait: 0 });
    }
    const shape = joinVehicle(car.children.map((part) => [part.geometry, part.material])), V = vehicleMaterials();
    e.tramMeshes = [fleet(e.group, shape.lit, V.lit, e.trams), fleet(e.group, shape.lamps, V.lamps, e.trams), fleet(e.group, this.geo.contact, M.contact, e.trams, { blob: true })];
    sail(e.tramMeshes);
  }

  /** Tram poles and overhead wires along Aioi-dori and the bridge. */
  wires(e) {
    const poles = [];
    const pts = [];
    for (let x = BRIDGE.x0; x < 520; x += 25) {
      for (const dz of [-BRIDGE.w / 2 + 0.6, BRIDGE.w / 2 - 0.6]) poles.push(new THREE.CylinderGeometry(0.12, 0.16, 7.5, 6).translate(x, 3.75, BRIDGE.z + dz));
      for (const dz of [-2.4, 2.4]) pts.push(x, 6.4, BRIDGE.z + dz, x + 25, 6.4, BRIDGE.z + dz);
      pts.push(x, 6.9, BRIDGE.z - BRIDGE.w / 2 + 0.6, x, 6.9, BRIDGE.z + BRIDGE.w / 2 - 0.6);
    }
    e.group.add(new THREE.Mesh(mergeGeometries(poles, false), M.pole));
    this.addWires(e, pts);
  }

  /**
   * Overhead wires (pairs of points: x, y, z, x, y, z). The segments are stored farthest-first from the explosion, with their
   * distances, so the blast (Blast.js) can snap each wire as the wave reaches it by drawing fewer segments.
   */
  addWires(e, pts) {
    if (!pts.length) return;
    const segs = [];
    for (let i = 0; i < pts.length; i += 6) {
      const mx = (pts[i] + pts[i + 3]) / 2, mz = (pts[i + 2] + pts[i + 5]) / 2;
      segs.push({ at: pts.slice(i, i + 6), dist: Math.hypot(mx - HYPO.x, mz - HYPO.z) });
    }
    segs.sort((a, b) => b.dist - a.dist);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(segs.flatMap((s) => s.at), 3));
    e.group.add(new THREE.LineSegments(geo, M.wire));
    (e.wireSets ??= []).push({ geo, dists: segs.map((s) => s.dist) });
  }

  /** Every frame: the water moves, the trams run. */
  /** One boat's parts and their materials: a planked hull (tarred, weathered or white), its fittings, and an oar and pole lying in it, or today a motor. */
  boatPieces(era, k) {
    const today = era === 'today';
    const parts = ((this.geo.boatParts ??= {})[today ? 'blunt' : 'sharp'] ??= boatParts(today));
    return [
      [parts.hull, today ? M.boatWhite : k % 3 === 0 ? M.boatTan : M.boatWood],
      [parts.fit, today ? M.boatWhiteFit : M.boatFit],
      today ? [parts.motor, M.boatMotor] : [parts.stow, M.boatFit],
    ];
  }

  /** Boats moored by the landing steps (not after the blast), riding the water a little. */
  moor(e) {
    e.boats = [];
    const sets = new Map(); // (each part and material, and the boats that have it)
    this.landings.forEach((L, i) => {
      for (const k of [0, 1]) {
        if ((i + k) % 3 === 2) continue; // not every mooring has a boat
        const boat = { x: L.x + L.away * (4.4 + k * 0.5), y: WATER_Y - 0.12, z: L.z + (k ? -4.6 : 4.2), ry: Math.PI / 2 + (((i * 7 + k * 3) % 5) - 2) * 0.05, rz: 0, scale: 1, phase: i * 1.7 + k }; // lying along the bank
        e.boats.push(boat);
        for (const [geo, mat] of this.boatPieces(e.era, i + k)) {
          const key = geo.uuid + mat.uuid;
          if (!sets.has(key)) sets.set(key, { geo, mat, movers: [] });
          sets.get(key).movers.push(boat);
        }
      }
    });
    e.boatMeshes = [...sets.values()].map((s) => fleet(e.group, s.geo, s.mat, s.movers, { noShadow: false }));
    sail(e.boatMeshes);
  }

  /** In the headset, the haze draws in and what lies beyond it is left out; not during 8:15, when the whole city is seen. */
  viewDistance(e) {
    const hazy = this.app.presenting && !this.app.blast.running, atmos = this.app.atmos;
    if (atmos.hazy !== hazy) { atmos.hazy = hazy; atmos.apply(); }
    const p = this.app.viewerHead();
    if (hazy ? this.far.update([e.group, this.static], p.x, p.z) : this.far.restore()) atmos.shadowStale = true;
  }

  update(dt, t) {
    this.water.uniforms.time.value = t;
    THIN.value = this.app.presenting ? 1 : 0;
    const e = this.current;
    if (!e) return;
    this.viewDistance(e);
    // only the squares of house detail near the viewer are drawn (checked five times a second, and at once when the moment changes)
    this.cullTimer = (this.cullTimer ?? 0) - dt;
    if (this.cullTimer <= 0 || this.culled !== e) {
      this.cullTimer = 0.2;
      this.culled = e;
      const p = this.app.viewerHead();
      for (const s of e.details ?? []) {
        const [x0, z0, x1, z1] = (s.rect ??= around(s.list)); // (the distance is to the edge of what the square holds)
        const d = Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(z0 - p.z, 0, p.z - z1));
        const headset = this.app.presenting;
        let near = d < (s.radius ?? DETAIL_RADIUS) * (s.fine && headset ? HEADSET_REACH : 1);
        if (s.car === 'full') near &&= !headset || d < HEADSET_CARS;
        if (s.car === 'light') near &&= headset && d >= HEADSET_CARS;
        near &&= this.test.details;
        if (s.mesh.visible !== near) { s.mesh.visible = near; this.app.atmos.shadowStale = true; }
      }
    }
    // (the squares of detail are shown by distance, above, and by their own switch: not by these)
    const near = (e.nearSquares ??= new Set((e.details ?? []).map((d) => d.mesh)));
    for (const m of e.parkPlants ?? []) m.visible = this.test.plants;
    for (const s of e.treeMeshes ?? []) if (!near.has(s.mesh)) s.mesh.visible = this.test.trees;
    for (const s of e.houses ?? []) if (!near.has(s.mesh)) s.mesh.visible = this.test.houses;
    for (const b of e.boats ?? []) { // the moored boats ride the water
      b.y = WATER_Y - 0.12 + Math.sin(t * 0.9 + b.phase) * 0.035;
      b.rz = Math.sin(t * 0.7 + b.phase * 2) * 0.02;
    }
    sail(e.boatMeshes ?? []);
    this.chimneySmoke(e, dt, t);
    if (e.crowd) e.crowd.headset = this.app.presenting;
    e.crowd?.update(dt, t, !this.app.blast.running && this.test.people, this.app.camera); // (nobody is drawn during the blast)
    for (const c of e.traffic ?? []) {
      c.x += c.dir * c.speed * dt;
      if (c.x > 520) c.x = BRIDGE.x0 - 20;
      if (c.x < BRIDGE.x0 - 20) c.x = 520;
    }
    sail(e.trafficMeshes ?? []);
    for (const tr of e.trams) {
      if (tr.wait > 0) { tr.wait -= dt; continue; }
      tr.x += tr.dir * tr.speed * dt;
      if (tr.x > 520) tr.x = BRIDGE.x0 - 20;
      if (tr.x < BRIDGE.x0 - 20) tr.x = 520;
      // stop for a moment at the stops along the street
      if (Math.abs(((tr.x + 1000) % 160) - 80) < tr.speed * dt && Math.random() < 0.7) tr.wait = 6;
    }
    sail(e.tramMeshes ?? []);
  }
}

// ───────────── the ground ─────────────

/**
 * What the streets are made of, painted on the ground picture. In 1945 only the main road (Aioi-dori, with the trams) was paved, with
 * a pavement on each side; the side streets were packed earth with an open drain along each edge and two worn wheel tracks. In 1958
 * and today every street is paved, with a kerb and a pavement on each side.
 */
function streetDetail(g, X, Z, k, era, road) {
  const W = EAST_STREETS.width, A = AIOI_ST;
  const modern = era === 'rebuilt' || era === 'today';
  const burnt = era === 'after';
  // the raised pavements (paving and kerb) are real geometry in furniture(), so nothing is painted for them, except the rubble-covered ones after the blast
  const pave = '#7b7168';
  const kerb = '#2f2a27';
  const drain = burnt ? '#3d342e' : '#645a4a';
  const rut = burnt ? '#5d544c' : '#9a8d78';
  const asphalt = burnt ? '#4a4540' : era === 'today' ? '#6a6c72' : era === 'rebuilt' ? '#7c7b76' : '#6a665f';
  const v = (x, w, col) => { g.fillStyle = col; g.fillRect(X(x), 0, w * k, g.canvas.height); }; // a strip running north–south
  const h = (z, w, col) => { g.fillStyle = col; g.fillRect(X(-18), Z(z), g.canvas.width, w * k); }; // a strip running east–west
  const KB = 0.35;
  for (const sx of EAST_STREETS.ns) {
    if (!modern) {
      v(sx - W / 2, 0.8, drain); v(sx + W / 2 - 0.8, 0.8, drain); // the open drains
      v(sx - 1.7, 0.7, rut); v(sx + 1, 0.7, rut); // the wheel tracks
    }
  }
  for (const sz of EAST_STREETS.ew) {
    if (!modern) {
      h(sz - W / 2, 0.8, drain); h(sz + W / 2 - 0.8, 0.8, drain);
      h(sz - 1.7, 0.7, rut); h(sz + 1, 0.7, rut);
    }
  }
  // the junctions are plain road: no pavement or drain across them
  g.fillStyle = modern ? asphalt : road;
  for (const sx of EAST_STREETS.ns) for (const sz of EAST_STREETS.ew) g.fillRect(X(sx - W / 2), Z(sz - W / 2), W * k, W * k);
  // Aioi-dori: paved in every moment, with a pavement and a kerb on each side
  g.fillStyle = asphalt;
  g.fillRect(0, Z(A.z - A.w / 2), g.canvas.width, A.w * k);
  const FA = 3;
  if (burnt) {
    h(A.z - A.w / 2, FA, pave); h(A.z + A.w / 2 - FA, FA, pave);
    h(A.z - A.w / 2 + FA - KB, KB, kerb); h(A.z + A.w / 2 - FA, KB, kerb);
  }
  // where a side street meets Aioi-dori only the pavements are cut (they give way to the street's own surface); the roadway stays asphalt all the way across
  g.fillStyle = modern ? asphalt : road;
  for (const sx of EAST_STREETS.ns) for (const zz of [A.z - A.w / 2, A.z + A.w / 2 - FA]) g.fillRect(X(sx - W / 2), Z(zz), W * k, FA * k);
}

/**
 * The ground for a moment: one big flat area with the streets, gardens and park drawn onto it (a picture of the
 * near city, 1 px ≈ 0.35 m), fading into a coarser picture of the far city and the fields. Rivers are cut out.
 */
const GROUND_MAPS = {};
/** One of the 2048-pixel ground maps, loaded once and shared by every moment that uses it (the morning and the flash share the earth, 1958 and today the asphalt). */
const groundMap = (name) => (GROUND_MAPS[name] ??= detail(name));

function ground(era) {
  const R = { x0: -320, x1: 420, z0: -220, z1: 520 };
  const S = 3072;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const k = S / (R.x1 - R.x0);
  const X = (x) => (x - R.x0) * k, Z = (z) => (z - R.z0) * k;
  const r = rng(era.length + 3);
  const base = { before: '#8d8576', blast: '#8d8576', after: '#5a514a', rebuilt: '#8f8a80', today: '#8a8984' }[era];
  const street = { before: '#a79a84', blast: '#a79a84', after: '#6e655c', rebuilt: '#85847e', today: '#6e7075' }[era];
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  // streets
  g.fillStyle = street;
  for (const sx of EAST_STREETS.ns) g.fillRect(X(sx - EAST_STREETS.width / 2), 0, EAST_STREETS.width * k, S);
  for (const sz of EAST_STREETS.ew) g.fillRect(X(-18), Z(sz - EAST_STREETS.width / 2), S, EAST_STREETS.width * k);
  g.fillRect(0, Z(AIOI_ST.z - AIOI_ST.w / 2), S, AIOI_ST.w * k);
  streetDetail(g, X, Z, k, era, street);
  const park = era === 'rebuilt' || era === 'today';
  if (!park) {
    for (const sx of ISLAND_STREETS.ns) g.fillRect(X(sx - ISLAND_STREETS.width / 2), Z(FORK_Z), ISLAND_STREETS.width * k, S);
    for (const sz of ISLAND_STREETS.ew) g.fillRect(X(ISLAND.x0), Z(sz - ISLAND_STREETS.width / 2), (ISLAND.x1 - ISLAND.x0) * k, ISLAND_STREETS.width * k);
  } else {
    // the park: lawns, gravel paths, the wide plaza along the axis
    g.fillStyle = era === 'today' ? '#6f8f4e' : '#7f8f58';
    g.fillRect(X(ISLAND.x0), Z(FORK_Z), (ISLAND.x1 - ISLAND.x0) * k, (360 - FORK_Z) * k);
    g.strokeStyle = '#c9bfa6';
    g.fillStyle = '#c9bfa6';
    g.beginPath();
    g.ellipse(X(PARK.cenotaph[0]), Z(PARK.cenotaph[1]), 22 * k, 16 * k, 0, 0, Math.PI * 2);
    g.fill();
    for (const { from: a, to: b, w } of PARK_PATHS) {
      g.lineWidth = w * k;
      g.beginPath();
      g.moveTo(X(a[0]), Z(a[1]));
      g.lineTo(X(b[0]), Z(b[1]));
      g.stroke();
    }
    for (const [x, z, rad] of [[...PARK.monument, 16], [...PARK.bell, 7]]) {
      g.beginPath();
      g.arc(X(x), Z(z), rad * k, 0, Math.PI * 2);
      g.fill();
    }
  }
  // the riverside path on the east bank, and the hall's garden
  g.fillStyle = era === 'after' ? '#62584f' : '#a99d86';
  g.fillRect(X(-18), 0, 6 * k, S);
  g.fillStyle = era === 'after' ? '#4d453f' : park ? '#7f8f58' : '#8b8d62';
  g.fillRect(X(-5), Z(-22), 32 * k, 50 * k);
  // grain, and scorch marks after the bomb
  for (let i = 0; i < 200000; i++) {
    const v = r();
    g.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    g.fillRect(r() * S, r() * S, 3 + r() * 4, 3 + r() * 4);
  }
  if (era === 'after') {
    for (let i = 0; i < 400; i++) {
      const x = r() * S, z = r() * S, rad = 10 + r() * 60;
      const grad = g.createRadialGradient(x, z, 0, x, z, rad);
      grad.addColorStop(0, 'rgba(10,8,6,0.35)');
      grad.addColorStop(1, 'rgba(10,8,6,0)');
      g.fillStyle = grad;
      g.fillRect(x - rad, z - rad, rad * 2, rad * 2);
    }
  }
  const near = new THREE.CanvasTexture(c);
  near.colorSpace = THREE.SRGBColorSpace;
  near.flipY = false; // (so the picture lies the same way as the world: north–south was mirrored before, and the streets drawn on it were in the wrong place)
  near.anisotropy = 8;

  // the far city and fields: one shader over a big disc, so the edge of the near picture never shows
  const far = { before: [0.55, 0.5, 0.43], blast: [0.55, 0.5, 0.43], after: [0.3, 0.27, 0.24], rebuilt: [0.56, 0.54, 0.5], today: [0.55, 0.55, 0.55] }[era];
  // two kinds of real ground, each with colour, relief and roughness (CC0, Poly Haven): A is the main one (earth, asphalt, burnt earth),
  // B is grass (or, in the ruins, patches of rubble)
  const SURFACES = {
    before: [['dirt_d', 'dirt_n', 'dirt_r'], ['grass_d', 'grass_n', 'grass_r']],
    after: [['burned_d', 'burned_n', 'burned_r'], ['debris_d', 'debris_n', 'debris_r']],
    rebuilt: [['asphalt_d', 'asphalt_n', 'asphalt_r'], ['grass_d', 'grass_n', 'grass_r']],
    today: [['asphalt_d', 'asphalt_n', 'asphalt_r'], ['grass_d', 'grass_n', 'grass_r']],
  };
  SURFACES.blast = SURFACES.before;
  const [[dA, nA, rA], [dB, nB, rB]] = SURFACES[era];
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      near: { value: near },
      dA: { value: groundMap(dA) },
      nA: { value: groundMap(nA) },
      rA: { value: groundMap(rA) },
      dB: { value: groundMap(dB) },
      nB: { value: groundMap(nB) },
      rB: { value: groundMap(rB) },
      patches: { value: era === 'after' ? 1 : 0 },
      desat: { value: era === 'rebuilt' || era === 'today' ? 0.15 : 1 }, // (the asphalt picture is brown: asphalt is grey)
      detailK: { value: { before: 0.6, blast: 0.6, after: 0.75, rebuilt: 0.75, today: 0.7 }[era] },
      region: { value: new THREE.Vector4(R.x0, R.z0, R.x1 - R.x0, R.z1 - R.z0) },
      farColor: { value: new THREE.Color(...far) },
      fieldColor: { value: new THREE.Color(era === 'after' ? 0x3d3a30 : 0x5d7040) },
      light: { value: new THREE.Color(1, 1, 1) },
      sunDirW: { value: new THREE.Vector3(0, 1, 0) },
      sunCol: { value: new THREE.Color(0, 0, 0) },
      fogColor: { value: new THREE.Color() },
      fogDensity: { value: 0 },
      cloudShade: { value: 0 }, // how much the clouds shade the ground (Atmosphere.js)
      skyTime: { value: 0 },
    },
    vertexShader: `varying vec3 vW; varying float vD;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float cloudShade; uniform float skyTime; uniform sampler2D near; uniform sampler2D dA; uniform sampler2D nA; uniform sampler2D rA; uniform sampler2D dB; uniform sampler2D nB; uniform sampler2D rB;
      uniform float detailK; uniform float desat; uniform float patches; uniform vec4 region; uniform vec3 farColor; uniform vec3 fieldColor; uniform vec3 light; uniform vec3 sunDirW; uniform vec3 sunCol;
      uniform vec3 fogColor; uniform float fogDensity; varying vec3 vW; varying float vD;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float hash2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 uv = (vW.xz - region.xy) / region.zw;
        float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        float edge = inside * smoothstep(0.0, 0.04, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
        // (textures read inside an "if" are given their slopes by hand, so they look the same)
        vec2 duv = vW.xz / 4.0, uvx = dFdx(uv), uvy = dFdy(uv), dx = dFdx(duv), dy = dFdy(duv);
        vec3 col = textureGrad(near, uv, uvx, uvy).rgb;
        if (edge < 1.0) { // (the far city and fields: only where the picture of the streets does not cover the ground)
        vec3 painted = col;
        // the far city: blocks of roofs, a little lighter or darker each
        vec2 cell = floor(vW.xz / 14.0);
        float hc = hash(cell), ht = hash(cell + 3.0);
        vec3 city = farColor * 0.62 * (0.7 + 0.55 * hc) * (ht < 0.3 ? vec3(1.0, 0.9, 0.8) : ht < 0.6 ? vec3(0.9, 0.95, 1.04) : vec3(1.0));
        // streets every 56 m between the blocks, and now and then a block of open green (a park, a school ground, a field)
        vec2 sb = abs(fract(vW.xz / 56.0 + 0.5) - 0.5) * 56.0;
        float road = (1.0 - smoothstep(1.0, 2.6, min(sb.x, sb.y))) * (1.0 - smoothstep(500.0, 1500.0, vD));
        city = mix(city, farColor * 0.8, road * 0.45);
        float parkCell = step(hash2(floor(vW.xz / 112.0) + 5.0), 0.07);
        city = mix(city, fieldColor * (0.8 + 0.4 * hc), parkCell * (1.0 - road));
        float r = length(vW.xz - vec2(60.0, 150.0));
        // beyond the city: a patchwork of paddies and fields (green, some paler or ploughed) with little villages among them
        vec2 fq = mat2(0.92, -0.39, 0.39, 0.92) * vW.xz / 70.0;
        float fh = hash2(floor(fq));
        vec3 fcol = fieldColor * (0.72 + 0.55 * fh);
        fcol = mix(fcol, vec3(0.5, 0.45, 0.27) * (0.8 + 0.4 * fh), step(0.86, fh));
        vec2 fe = abs(fract(fq) - 0.5) * 2.0;
        fcol *= 0.82 + 0.18 * smoothstep(0.0, 0.08, 1.0 - max(fe.x, fe.y));
        float village = smoothstep(0.6, 0.68, vnoise(vW.xz * 0.0024 + 9.0));
        float toField = smoothstep(1800.0, 3200.0, r) * (1.0 - 0.9 * village);
        col = mix(mix(city, fcol, toField), painted, edge);
        }
        float n = vnoise(vW.xz * 1.7) * 0.4 + vnoise(vW.xz * 0.35) * 0.4 + vnoise(vW.xz * 0.06) * 0.2;
        col *= 0.9 + 0.2 * n;
        // real ground close by (one repeat every 4 m), fading out with distance: grass where the picture is green, and in the ruins patches of rubble
        float green = clamp((col.g - col.r) * 9.0, 0.0, 1.0);
        float useB = green;
        if (patches > 0.0) useB = mix(green, smoothstep(0.5, 0.62, vnoise(vW.xz * 0.045) * 0.7 + vnoise(vW.xz * 0.2) * 0.3), patches);
        float dk = detailK * (1.0 - smoothstep(40.0, 220.0, vD));
        vec3 nm = vec3(0.0, 0.0, 1.0);
        float rough = 1.0;
        if (vD < 220.0) { // (further off the detail, the relief and the sheen have all faded away)
          vec3 sa = textureGrad(dA, duv, dx, dy).rgb; sa = mix(vec3(dot(sa, vec3(0.333))), sa, desat);
          vec3 dt = mix(sa, textureGrad(dB, duv, dx, dy).rgb, useB);
          nm = mix(textureGrad(nA, duv, dx, dy).xyz, textureGrad(nB, duv, dx, dy).xyz, useB) * 2.0 - 1.0;
          rough = mix(textureGrad(rA, duv, dx, dy).r, textureGrad(rB, duv, dx, dy).r, useB);
          col = mix(col, col * dt * 2.2, dk);
        }
        // and a finer repeat of the same ground close to your feet (every 0.9 m), for crisp grains, pebbles and blades where you stand
        float fk = 1.0 - smoothstep(6.0, 26.0, vD);
        if (fk > 0.0) {
          // grit and patches in the surface, at the grain of real asphalt and earth (centimetres), fading out with distance
          float g1 = hash2(floor(vW.xz * 48.0)), g2 = hash2(floor(vW.xz * 12.0) + 7.0), g3 = hash2(floor(vW.xz * 2.5) + 19.0);
          // each layer fades out as its cells shrink towards a pixel: a hash cell smaller than a pixel flickers and crawls as you walk
          float px = length(fwidth(vW.xz));
          float f1 = 1.0 - smoothstep(0.25, 0.7, px * 48.0), f2 = 1.0 - smoothstep(0.25, 0.7, px * 12.0);
          col *= 1.0 + ((g1 - 0.5) * 0.5 * f1 + (g2 - 0.5) * 0.26 * f2 + (g3 - 0.5) * 0.12 + step(0.94, g1) * 0.3 * f1) * fk;
          vec2 fuv = vW.xz / 0.9 + vec2(0.37, 0.61);
          vec3 sf = texture2D(dA, fuv).rgb; sf = mix(vec3(dot(sf, vec3(0.333))), sf, desat);
          vec3 dtf = mix(sf, texture2D(dB, fuv).rgb, useB);
          vec3 nmf = mix(texture2D(nA, fuv).xyz, texture2D(nB, fuv).xyz, useB) * 2.0 - 1.0;
          col = mix(col, col * dtf * 2.2, dk * fk * 0.8);
          nm.xy += nmf.xy * fk * 0.9;
        }
        // relief: the sun rakes across the bumps (flat again in the distance), and a faint sheen where the ground is smooth
        float rk = 1.0 - smoothstep(25.0, 140.0, vD);
        vec3 N = normalize(vec3(nm.x * rk, max(nm.z, 0.2), nm.y * rk));
        vec3 L = normalize(sunDirW);
        float relief = clamp(mix(1.0, max(dot(N, L), 0.0) / max(L.y, 0.05), 0.7 * rk), 0.35, 1.6);
        // the shadows of the clouds drifting over the ground (they move with the wind, as the clouds do)
        if (cloudShade > 0.0) {
          float cs = vnoise(vW.xz * 0.0035 + vec2(skyTime * 0.025, skyTime * 0.008)) * 0.65 + vnoise(vW.xz * 0.009 + vec2(skyTime * 0.03, skyTime * 0.01) + 7.0) * 0.35;
          col *= 1.0 - cloudShade * 0.32 * smoothstep(0.5, 0.72, cs);
        }
        col *= light * relief;
        vec3 H = normalize(L + normalize(cameraPosition - vW));
        col += sunCol * pow(max(dot(N, H), 0.0), 28.0) * (1.0 - rough) * (1.0 - smoothstep(30.0, 180.0, vD)) * 0.22;
        float f = 1.0 - exp(-fogDensity * fogDensity * vD * vD);
        gl_FragColor = vec4(mix(col, fogColor, f), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // the land between the rivers (the rivers themselves are left open)
  const parts = [];
  const rect = (x0, x1, z0, z1) => parts.push(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2));
  rect(OTA.x1, 9000, -9000, 9000); // east bank
  rect(ISLAND.x0, ISLAND.x1, FORK_Z, 9000); // the island
  rect(-9000, HONKAWA.x0, FORK_Z, 9000); // west bank, south of the fork
  rect(-9000, OTA.x0, -9000, FORK_Z); // west bank, north
  rect(HONKAWA.x0, OTA.x0, FORK_Z - 0.01, FORK_Z); // (closes the corner)
  const mesh = new THREE.Mesh(mergeGeometries(parts, false), mat);
  mesh.userData.ground = true;
  mesh.renderOrder = 5; // (after the buildings: the graphics card then skips the ground they hide)
  return mesh;
}

// ───────────── water ─────────────

let waterMat = null;
function water() {
  if (waterMat) return waterMat;
  waterMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      deep: { value: new THREE.Color(0x2c4a52) },
      top: { value: new THREE.Color() },
      horizon: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      sunCol: { value: new THREE.Color() },
      fogColor: { value: new THREE.Color() },
      fogDensity: { value: 0 },
      ripples: { value: detail('water_n') }, // a tileable relief map for the small ripples (three.js examples, MIT)
      bed: { value: detail('riverbed_d') }, // the riverbed seen through the water (Poly Haven river_small_rocks, CC0)
      bedRelief: { value: detail('riverbed_n') },
      // the three stretches of river (x0, x1, z0, z1), for the foam along their banks
      reaches: { value: [[OTA.x0, OTA.x1, -2500, FORK_Z], [MOTOYASU.x0, MOTOYASU.x1, FORK_Z, 2500], [HONKAWA.x0, HONKAWA.x1, FORK_Z, 2500]].map((r) => new THREE.Vector4(...r)) },
    },
    vertexShader: `varying vec3 vW; varying float vD;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    // The surface: five broad waves (their slopes added up) and, close up, two layers of the ripple map drifting different ways. Looking down you
    // see through to the pebbly bed (bent by the ripples, dimmed and tinted by the depth of water between); looking along it you see the sky,
    // more and more of it (Fresnel), and the sun glitters. A fringe of foam breathes along the banks. Far away the small ripples fade out, or
    // they would shimmer.
    fragmentShader: `uniform float time; uniform vec3 deep; uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 fogColor; uniform float fogDensity;
      uniform sampler2D ripples; uniform sampler2D bed; uniform sampler2D bedRelief; uniform vec4 reaches[3];
      varying vec3 vW; varying float vD;
      const float DEPTH = 1.2; // the water over the bed, in metres (the river walls stand on the bed)
      vec2 wave(vec2 p, vec2 dir, float freq, float speed, float amp){ return normalize(dir) * freq * amp * cos(dot(p, normalize(dir)) * freq + time * speed); }
      vec2 slope(vec2 uv){ vec3 s = texture2D(ripples, uv).xyz * 2.0 - 1.0; return s.xy / max(s.z, 0.3); }
      float bankDistance(vec2 p){
        float d = 1000.0;
        for (int i = 0; i < 3; i++) {
          vec4 r = reaches[i];
          if (p.x > r.x && p.x < r.y && p.y > r.z && p.y < r.w) d = min(d, min(p.x - r.x, r.y - p.x));
        }
        return d;
      }
      void main(){
        float lod = 1.0 / (1.0 + vD * 0.012);
        float fine = 1.0 - smoothstep(30.0, 260.0, vD);
        vec2 g = wave(vW.xz, vec2(1.0, 0.35), 0.55, 0.9, 0.040) + wave(vW.xz, vec2(-0.4, 1.0), 0.83, 1.1, 0.030);
        g += lod * (wave(vW.xz, vec2(0.8, -0.9), 1.7, 1.5, 0.018) + wave(vW.xz, vec2(-1.0, -0.3), 3.1, 1.9, 0.010));
        g += fine * (slope(vW.xz * 0.11 + vec2(time * 0.011, time * 0.006)) * 0.17 + slope(vW.xz * 0.37 + vec2(-time * 0.019, time * 0.013)) * 0.11);
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 v = normalize(cameraPosition - vW);
        vec3 r = reflect(-v, n);
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        // what lies under the surface: the ray bent into the water, down to the bed
        vec3 rf = refract(-v, n, 0.75);
        float run = DEPTH / max(-rf.y, 0.12);
        vec2 bedUv = (vW.xz + rf.xz * run) * 0.34;
        vec3 bedCol = texture2D(bed, bedUv).rgb;
        vec3 bn = texture2D(bedRelief, bedUv).xyz * 2.0 - 1.0;
        float lit = 0.62 + 0.38 * clamp(dot(normalize(vec3(bn.x, bn.z, bn.y)), normalize(sunDir)), 0.0, 1.0);
        vec3 seen = bedCol * lit * exp(-run * vec3(0.95, 0.5, 0.42));
        vec3 body = mix(deep, seen + deep * 0.35, exp(-run * 0.55));
        vec3 skyCol = mix(horizon, top, smoothstep(0.0, 0.7, r.y));
        vec3 col = mix(body, skyCol, clamp(fres, 0.0, 1.0));
        float s = max(dot(r, normalize(sunDir)), 0.0);
        col += sunCol * (pow(s, 400.0) * 1.6 + pow(s, 50.0) * 0.1);
        // foam along the banks, breaking up and coming and going
        float e = bankDistance(vW.xz);
        float broken = texture2D(ripples, vW.xz * 0.19 + vec2(time * 0.017, -time * 0.01)).y;
        float foam = smoothstep(0.5, 0.85, broken + 0.25 * sin(time * 0.6 + vW.z * 0.2)) * (1.0 - smoothstep(0.0, 1.0, e)) * fine;
        col = mix(col, mix(horizon, vec3(1.0), 0.6) * 0.9, foam * 0.55);
        float f = 1.0 - exp(-fogDensity * fogDensity * vD * vD);
        gl_FragColor = vec4(mix(col, fogColor, f), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return waterMat;
}

// ───────────── the hills ─────────────

/** Integer-hashed value noise in two dimensions (fast: no sine), smooth between the lattice points. */
const ihash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise2(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = ihash(xi, yi, s), b = ihash(xi + 1, yi, s), c = ihash(xi, yi + 1, s), d = ihash(xi + 1, yi + 1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
/** Ridged noise: sharp crests with the valleys between them, each octave's crests weighted by the one before (so spurs and side ridges branch off the main ones). */
function ridged(x, y, octaves, s) {
  let v = 0, amp = 0.5, f = 1, w = 1;
  for (let o = 0; o < octaves; o++) {
    let n = 1 - Math.abs(2 * noise2(x * f, y * f, s + o) - 1);
    n *= n * w;
    w = Math.min(1, n * 2.2);
    v += n * amp;
    f *= 2.07;
    amp *= 0.5;
  }
  return v;
}
const smooth01 = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

/** What the hills' colour is at a height (metres) and a noise value: farmland and villages low down, forest on the slopes, paler scrub high up. */
function hillColour(c, y, n, m) {
  const f = Math.min(1, y / 800);
  if (f < 0.1) c.setHSL(0.19 + 0.04 * n, 0.32, 0.38 + 0.09 * m, THREE.SRGBColorSpace);
  else c.setHSL(0.27 + 0.04 * n - 0.03 * f, 0.38, (0.24 + 0.1 * m) * (1 - 0.25 * f) + 0.04 * f, THREE.SRGBColorSpace);
  return c;
}

/**
 * The hills are one dense heightfield on a polar grid, cut into sectors that are drawn only when in view. Heights come from ridged noise
 * under an envelope that is highest to the north and low to the south (where the bay is); normals come from the whole grid so the sectors
 * join without seams. The material adds the fine detail by position: a canopy of tree-sized blotches, bare rock on steep slopes with strata,
 * and a thin haze of its own (the scene's fog would hide them completely at that distance).
 */
const HILL = { SEG: 768, ROWS: 48, SECTORS: 24, R0: 4200, R1: 9200 }; // (about 74k triangles in all, of which the ones in view are drawn: raise SEG and ROWS for finer, lower them to trim)

function hillMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n varying vec3 vHillPos; varying vec3 vHillN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vHillPos = (modelMatrix * vec4(position, 1.0)).xyz; vHillN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vHillPos; varying vec3 vHillN;
        float hh(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float hn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float steep = 1.0 - clamp(vHillN.y, 0.0, 1.0);
          float near = 1.0 - smoothstep(1500.0, 7000.0, vFogDepth);
          float b1 = hn(vHillPos.xz * 0.004), b2 = hn(vHillPos.xz * 0.017 + 7.0), b3 = hn(vHillPos.xz * 0.07 + 3.0), b4 = hn(vHillPos.xz * 0.28 + 11.0);
          float canopy = 0.72 + 0.4 * b2 + near * (0.3 * (b3 - 0.5) + 0.2 * (b4 - 0.5));
          float strata = 0.88 + 0.12 * sin(vHillPos.y * 0.45 + b1 * 8.0);
          vec3 rock = vec3(0.12, 0.105, 0.09) * (0.7 + 0.6 * b2) * strata;
          float bare = smoothstep(0.30, 0.52, steep + 0.14 * (b1 - 0.5) + 0.05 * (b3 - 0.5));
          vec3 hillCol = mix(diffuseColor.rgb * canopy, rock, bare);
          // the foot of the hills: paddies and fields in a patchwork like the plain's, with small villages (grey roofs) among them
          float lowland = (1.0 - smoothstep(40.0, 170.0, vHillPos.y)) * (1.0 - smoothstep(0.1, 0.3, steep));
          vec2 fq = mat2(0.92, -0.39, 0.39, 0.92) * vHillPos.xz / 70.0;
          float fh = hh(floor(fq));
          vec3 fcol = vec3(0.34, 0.45, 0.17) * (0.72 + 0.55 * fh);
          fcol = mix(fcol, vec3(0.5, 0.45, 0.27) * (0.8 + 0.4 * fh), step(0.86, fh));
          vec2 fe = abs(fract(fq) - 0.5) * 2.0;
          fcol *= 0.82 + 0.18 * smoothstep(0.0, 0.08, 1.0 - max(fe.x, fe.y));
          float village = smoothstep(0.6, 0.68, hn(vHillPos.xz * 0.0024 + 9.0));
          vec2 hp = vHillPos.xz / 18.0;
          float roof = step(0.5, hh(floor(hp) + 3.0)) * step(0.2, fract(hp.x)) * step(fract(hp.x), 0.8) * step(0.2, fract(hp.y)) * step(fract(hp.y), 0.8);
          fcol = mix(fcol, vec3(0.3, 0.29, 0.28) * (0.8 + 0.5 * hh(floor(hp))), village * roof);
          fcol = mix(fcol, vec3(0.4, 0.38, 0.3), village * (1.0 - roof) * 0.6);
          diffuseColor.rgb = mix(hillCol, fcol, lowland * 0.85);
        }`)
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        float valley = 1.0 - smoothstep(0.0, 450.0, vHillPos.y);
        float haze = 1.0 - exp(-fogDensity * hazeScale * (0.24 + 0.1 * valley) * vFogDepth);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze);
      #endif`);
    sh.uniforms.hazeScale = HILL_HAZE;
    sh.fragmentShader = 'uniform float hazeScale;\n' + sh.fragmentShader;
  };
  return m;
}

/** A hill near the city: a fan of rings, with ridged noise for its shape and the same colours. */
function mound(cx, cz, radius, height, seed, material) {
  const SEG = 96, ROWS = 32, pos = [], col = [], idx = [], c = new THREE.Color();
  for (let j = 0; j <= ROWS; j++) {
    const t = j / ROWS;
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const wob = 1 + 0.3 * (noise2(Math.cos(a) * 1.5 + seed, Math.sin(a) * 1.5, seed) - 0.5);
      const x = cx + Math.cos(a) * radius * t * wob, z = cz + Math.sin(a) * radius * t * wob;
      const body = Math.exp(-3.2 * t * t);
      const h = height * body * (0.55 + 0.9 * ridged(x / 500, z / 500, 5, seed)) - (j === ROWS ? 8 : 0);
      pos.push(x, h, z);
      hillColour(c, h, noise2(x / 120, z / 120, seed), noise2(x / 300, z / 300, seed + 4));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < SEG; i++) {
    const a = j * SEG + i, b = j * SEG + (i + 1) % SEG, d = (j + 1) * SEG + i, e = (j + 1) * SEG + (i + 1) % SEG;
    idx.push(a, b, d, b, e, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

function hills() {
  const { SEG, ROWS, SECTORS, R0, R1 } = HILL;
  const COLS = SEG + 1, N = COLS * (ROWS + 1);
  const P = new Float32Array(N * 3), C = new Float32Array(N * 3), V = new Float32Array(N * 3);
  const c = new THREE.Color();
  const at = (i, j) => (j * COLS + (i % SEG)) * 3;
  for (let j = 0; j <= ROWS; j++) {
    const t = j / ROWS;
    const rr = R0 + (R1 - R0) * Math.pow(t, 1.2);
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const north = Math.max(0, -sa), south = Math.max(0, sa);
      const rad = rr + 260 * Math.sin(a * 5 + j * 0.15);
      const wx = 60 + ca * rad, wz = 150 + sa * rad;
      // the envelope: ranges to the north and the east and west, low ground and the bay to the south, rising out of the plain
      const env = (220 + 900 * Math.pow(north, 1.2) * (0.75 + 0.5 * noise2(ca * 2.5, sa * 2.5, 91)) + 160 * Math.sin(a * 6 + 1.3) ** 2) * (1 - 0.82 * Math.pow(south, 3)) * smooth01(t * 1.7) * (1 - 0.35 * smooth01((t - 0.75) * 4));
      // the shape: domain-warped ridged noise, so the crests wander and branch
      const warpX = wx / 3200 + 0.35 * (noise2(wx / 1600, wz / 1600, 5) - 0.5), warpZ = wz / 3200 + 0.35 * (noise2(wz / 1600 + 9, wx / 1600, 6) - 0.5);
      const r = ridged(warpX, warpZ, 8, 17);
      const h = j === 0 ? -8 : Math.max(-8, env * (0.12 + 1.35 * r));
      const k = at(i, j);
      P[k] = wx; P[k + 1] = h; P[k + 2] = wz;
      hillColour(c, h, noise2(wx / 160, wz / 160, 3), noise2(wx / 420, wz / 420, 8));
      C[k] = c.r; C[k + 1] = c.g; C[k + 2] = c.b;
    }
  }
  // normals from the neighbours on the whole grid (round the circle, clamped at the two edges)
  for (let j = 0; j <= ROWS; j++) {
    for (let i = 0; i <= SEG; i++) {
      const il = at((i + SEG - 1) % SEG, j), ir = at((i + 1) % SEG, j), jd = at(i, Math.max(0, j - 1)), ju = at(i, Math.min(ROWS, j + 1));
      const ax = P[ir] - P[il], ay = P[ir + 1] - P[il + 1], az = P[ir + 2] - P[il + 2];
      const bx = P[ju] - P[jd], by = P[ju + 1] - P[jd + 1], bz = P[ju + 2] - P[jd + 2];
      let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax;
      if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.hypot(nx, ny, nz) || 1;
      const k = at(i, j);
      V[k] = nx / l; V[k + 1] = ny / l; V[k + 2] = nz / l;
    }
  }
  const material = hillMaterial();
  const g = new THREE.Group();
  const W = SEG / SECTORS;
  for (let s = 0; s < SECTORS; s++) {
    const pos = [], col = [], nor = [], idx = [];
    for (let j = 0; j <= ROWS; j++) {
      for (let i = s * W; i <= (s + 1) * W; i++) {
        const k = at(i, j); // (the last column of the last sector is the first column again)
        pos.push(P[k], P[k + 1], P[k + 2]);
        col.push(C[k], C[k + 1], C[k + 2]);
        nor.push(V[k], V[k + 1], V[k + 2]);
      }
    }
    const row = W + 1;
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < W; i++) {
      const a = j * row + i, b = a + row;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setIndex(idx);
    g.add(new THREE.Mesh(geo, material));
  }
  // two hills near the city: Hijiyama to the south-east and Mount Futaba to the east-north-east (positions and heights approximate)
  for (const [x, z, r, h, seed] of [[2300, 1500, 900, 70, 5], [1900, -900, 800, 140, 8]]) g.add(mound(x, z, r, h, seed, material));
  g.userData.hills = true;
  return g;
}

export { M as cityMaterials };
