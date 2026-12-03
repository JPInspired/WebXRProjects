// Where the openings of a small house are, in one place. The painter (textures.js) draws them on the house picture and the builder
// (houseDetail.js) stands solid frames over them, so a frame always sits exactly over the opening it surrounds.
//
// Every opening is a rectangle in a 256 × 256 panel of the house picture (x, y from the top left, then width and height; for windows, the
// number of panes across). A house picture has four panels: the shop front, the home front, a side wall and an upper floor.

/** The nominal house the solid parts are built for: 6.4 m wide, 7.6 m deep, 3.2 m a storey. Each house stretches them to its own size. */
export const NOM = { W: 6.4, D: 7.6, G: 3.2 };

/** Per style ('old' 1945, 'new' 1958, 'modern' today) and per panel. */
export const OPEN = {
  old: {
    shop: { koshi: [20, 110, 100, 130], door: [140, 100, 96, 156], sign: [10, 74, 236, 20] },
    home: { koshiA: [20, 110, 110, 90], koshiB: [144, 96, 92, 160] },
    upper: { koshi: [52, 70, 150, 80] },
    side: { shoji: [76, 28, 104, 62] },
  },
  new: {
    shop: { sign: [8, 46, 240, 28], front: [14, 96, 150, 120, 3], door: [180, 92, 62, 164], awning: [8, 78, 240, 14] },
    home: { winA: [24, 70, 90, 70, 2], winB: [144, 70, 70, 70, 2], door: [156, 156, 56, 100] },
    upper: { winA: [24, 56, 80, 86, 2], winB: [132, 56, 80, 86, 2], balcony: [16, 158, 206, 39] },
    side: { win: [88, 60, 60, 50, 2] },
  },
};
OPEN.modern = OPEN.new;
