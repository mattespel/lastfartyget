/* ports.js: goods, ports and trade rules for the shipping simulator.
 *
 * Load with a classic <script src="ports.js"></script> before the game script. It defines:
 *   GOODS  - what can be traded
 *   PORTS  - the ports (what each one sells, what each one buys)
 *   Ports  - small helpers: byId, nearest, buyPrice, sellPrice, distanceKm
 *
 * Money is in euros. GOODS[good].basePrice is euros per tonne, loosely proportional to real value density.
 * A port's price for a good is basePrice * priceMult per tonne.
 *
 * Trading is done in slots: one slot holds SLOT_T tonnes. Stock levels are counted in slots, and
 * Ports.buyPrice / Ports.sellPrice return the price of one slot.
 */
(function(){
'use strict';

var SLOT_T = 100;            // tonnes in one trade slot

/* ---------- Goods ----------
 * category decides which ships can carry it later: 'container' | 'bulk' | 'liquid' */
var GOODS = {
  electronics:    { name: 'Electronics',    emoji: '\uD83D\uDCBB', category: 'container', basePrice: 12000 },
  machinery:      { name: 'Machinery',      emoji: '\u2699\uFE0F', category: 'container', basePrice: 6000 },
  consumer_goods: { name: 'Consumer goods', emoji: '\uD83D\uDCE6', category: 'container', basePrice: 3000 },
  chemicals:      { name: 'Chemicals',      emoji: '\uD83E\uDDEA', category: 'liquid',    basePrice: 900 },
  fuel:           { name: 'Refined fuel',   emoji: '\u26FD',       category: 'liquid',    basePrice: 650 },
  crude_oil:      { name: 'Crude oil',      emoji: '\uD83D\uDEE2\uFE0F', category: 'liquid', basePrice: 480 },
  grain:          { name: 'Grain',          emoji: '\uD83C\uDF3E', category: 'bulk',      basePrice: 250 },
  timber:         { name: 'Timber',         emoji: '\uD83E\uDEB5', category: 'bulk',      basePrice: 180 }
};

/* ---------- Ports ----------
 * lat, lon     sea approach point: the router sails here (open water just off the port)
 * dockRadiusKm the ship may dock when this close to the approach point
 * utcOffset    standard time, hours from UTC
 * maxDraftM    deepest ship the port accepts (approximate real values)
 * berths       ships that can load at once (for queues later)
 * portFee      euros charged per visit
 * bunkerPrice  euros per tonne of ship fuel
 * sells[]      the port sells to the player: priceMult < 1 means cheap, because it is made or shipped out here
 *                stock = most it holds (slots), restockPerDay = slots it regains per game day
 * buys[]       the port buys from the player: priceMult > 1 means it pays well, because demand is high
 */
var PORTS = [
  {
    id: 'gdansk', name: 'Gda\u0144sk', country: 'Poland', region: 'Baltic Sea',
    lat: 54.45, lon: 18.75, dockRadiusKm: 25, utcOffset: 1,
    size: 'medium', maxDraftM: 15, berths: 6, portFee: 6000, bunkerPrice: 640,
    about: 'The Baltic\u2019s deep-water gateway. Ships out timber, grain and refined fuel; takes in oil and manufactured goods.',
    sells: [
      { good: 'timber', priceMult: 0.70, stock: 40, restockPerDay: 3 },
      { good: 'grain',  priceMult: 0.75, stock: 30, restockPerDay: 2.5 },
      { good: 'fuel',   priceMult: 0.90, stock: 25, restockPerDay: 2 }
    ],
    buys: [
      { good: 'crude_oil',      priceMult: 1.15 },
      { good: 'electronics',    priceMult: 1.20 },
      { good: 'machinery',      priceMult: 1.15 },
      { good: 'consumer_goods', priceMult: 1.15 },
      { good: 'chemicals',      priceMult: 1.10 }
    ]
  },
  {
    id: 'rotterdam', name: 'Rotterdam', country: 'Netherlands', region: 'North Sea',
    lat: 51.98, lon: 3.95, dockRadiusKm: 25, utcOffset: 1,
    size: 'mega', maxDraftM: 24, berths: 20, portFee: 15000, bunkerPrice: 610,
    about: 'Europe\u2019s biggest port and its oil and chemicals hub. Cheap fuel and chemicals; hungry for crude, timber and consumer goods.',
    sells: [
      { good: 'fuel',      priceMult: 0.80, stock: 40, restockPerDay: 4 },
      { good: 'chemicals', priceMult: 0.75, stock: 35, restockPerDay: 3.5 },
      { good: 'machinery', priceMult: 0.90, stock: 20, restockPerDay: 1.5 }
    ],
    buys: [
      { good: 'crude_oil',      priceMult: 1.20 },
      { good: 'timber',         priceMult: 1.20 },
      { good: 'grain',          priceMult: 1.10 },
      { good: 'electronics',    priceMult: 1.15 },
      { good: 'consumer_goods', priceMult: 1.20 }
    ]
  },
  {
    id: 'jebel_ali', name: 'Dubai (Jebel Ali)', country: 'United Arab Emirates', region: 'Persian Gulf',
    lat: 25.10, lon: 54.95, dockRadiusKm: 25, utcOffset: 4,
    size: 'large', maxDraftM: 17, berths: 14, portFee: 11000, bunkerPrice: 590,
    about: 'The Gulf\u2019s main trade hub. Oil and petrochemicals go out; almost everything else, food and timber included, comes in.',
    sells: [
      { good: 'crude_oil', priceMult: 0.70, stock: 40, restockPerDay: 4 },
      { good: 'chemicals', priceMult: 0.80, stock: 30, restockPerDay: 2.5 }
    ],
    buys: [
      { good: 'grain',          priceMult: 1.30 },
      { good: 'timber',         priceMult: 1.35 },
      { good: 'fuel',           priceMult: 1.15 },
      { good: 'electronics',    priceMult: 1.20 },
      { good: 'machinery',      priceMult: 1.15 },
      { good: 'consumer_goods', priceMult: 1.20 }
    ]
  },
  {
    id: 'singapore', name: 'Singapore', country: 'Singapore', region: 'Strait of Malacca',
    lat: 1.22, lon: 103.80, dockRadiusKm: 25, utcOffset: 8,
    size: 'mega', maxDraftM: 18, berths: 18, portFee: 14000, bunkerPrice: 600,
    about: 'The world\u2019s busiest transshipment port and bunkering hub. Cheap fuel, chemicals and chips; imports food, timber and crude.',
    sells: [
      { good: 'fuel',        priceMult: 0.75, stock: 40, restockPerDay: 4 },
      { good: 'chemicals',   priceMult: 0.80, stock: 30, restockPerDay: 3 },
      { good: 'electronics', priceMult: 0.80, stock: 20, restockPerDay: 1.5 }
    ],
    buys: [
      { good: 'crude_oil',      priceMult: 1.20 },
      { good: 'grain',          priceMult: 1.25 },
      { good: 'timber',         priceMult: 1.25 },
      { good: 'machinery',      priceMult: 1.10 },
      { good: 'consumer_goods', priceMult: 1.10 }
    ]
  },
  {
    id: 'shanghai', name: 'Shanghai', country: 'China', region: 'East China Sea',
    lat: 30.55, lon: 122.15, dockRadiusKm: 25, utcOffset: 8,
    size: 'mega', maxDraftM: 16, berths: 22, portFee: 15000, bunkerPrice: 620,
    about: 'The world\u2019s largest container port. Makes consumer goods, electronics and machinery; imports crude, grain, timber and chemicals.',
    sells: [
      { good: 'consumer_goods', priceMult: 0.70, stock: 40, restockPerDay: 4 },
      { good: 'electronics',    priceMult: 0.75, stock: 30, restockPerDay: 2.5 },
      { good: 'machinery',      priceMult: 0.80, stock: 30, restockPerDay: 2.5 }
    ],
    buys: [
      { good: 'crude_oil', priceMult: 1.20 },
      { good: 'grain',     priceMult: 1.20 },
      { good: 'timber',    priceMult: 1.25 },
      { good: 'chemicals', priceMult: 1.20 },
      { good: 'fuel',      priceMult: 1.10 }
    ]
  }
];

/* ---------- Helpers ---------- */
var R = Math.PI / 180, EARTH_KM = 6371;

function distanceKm(aLat, aLon, bLat, bLon){
  var s1 = Math.sin((bLat - aLat) * R / 2), s2 = Math.sin((bLon - aLon) * R / 2);
  var h = s1 * s1 + Math.cos(aLat * R) * Math.cos(bLat * R) * s2 * s2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function byId(id){
  for(var i = 0; i < PORTS.length; i++) if(PORTS[i].id === id) return PORTS[i];
  return null;
}

/* The port whose approach point is closest to (lat, lon), with the distance in km. null if none within maxKm. */
function nearest(lat, lon, maxKm){
  var best = null, bestKm = Infinity;
  PORTS.forEach(function(p){
    var km = distanceKm(lat, lon, p.lat, p.lon);
    if(km < bestKm){ bestKm = km; best = p; }
  });
  return best && bestKm <= (maxKm == null ? Infinity : maxKm) ? { port: best, km: bestKm } : null;
}

function find(list, good){
  for(var i = 0; i < list.length; i++) if(list[i].good === good) return list[i];
  return null;
}

/* Euros the player pays for one slot of `good` here, or null if this port doesn't sell it */
function buyPrice(portId, good){
  var p = byId(portId), e = p && find(p.sells, good);
  return e ? Math.round(GOODS[good].basePrice * e.priceMult) * SLOT_T : null;
}

/* Euros the player receives for selling one slot of `good` here, or null if this port doesn't buy it */
function sellPrice(portId, good){
  var p = byId(portId), e = p && find(p.buys, good);
  return e ? Math.round(GOODS[good].basePrice * e.priceMult) * SLOT_T : null;
}

window.GOODS = GOODS;
window.PORTS = PORTS;
window.Ports = { SLOT_T: SLOT_T, byId: byId, nearest: nearest, buyPrice: buyPrice, sellPrice: sellPrice, distanceKm: distanceKm };
})();
