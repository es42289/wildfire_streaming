export type Coord = [number, number]; // [lon, lat] — GeoJSON convention

export function polygonAreaSqMi(coords: Coord[]): number {
  if (coords.length < 4) return 0;
  let area = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    area += coords[i][0] * coords[i + 1][1];
    area -= coords[i + 1][0] * coords[i][1];
  }
  area = Math.abs(area) / 2;
  const ring = coords.slice(0, -1);
  const midLat = ring.reduce((s, c) => s + c[1], 0) / ring.length;
  const sqKm = area * 111.32 ** 2 * Math.cos((midLat * Math.PI) / 180);
  return sqKm / 2.58999;
}

export function autoCloseRing(coords: Coord[]): Coord[] {
  if (coords.length < 2) return coords;
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) return coords;
  return [...coords, [first[0], first[1]]];
}

export function validateCoordinateRanges(coords: Coord[]): boolean {
  return coords.every(
    ([lon, lat]) =>
      lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90,
  );
}

export function computeCentroid(coords: Coord[]): Coord {
  const ring = coords[coords.length - 1][0] === coords[0][0] &&
    coords[coords.length - 1][1] === coords[0][1]
    ? coords.slice(0, -1)
    : coords;
  const n = ring.length;
  if (n === 0) return [0, 0];
  const lon = ring.reduce((s, c) => s + c[0], 0) / n;
  const lat = ring.reduce((s, c) => s + c[1], 0) / n;
  return [lon, lat];
}

function cross(o: Coord, a: Coord, b: Coord): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function onSegment(p: Coord, q: Coord, r: Coord): boolean {
  return (
    Math.min(p[0], r[0]) <= q[0] &&
    q[0] <= Math.max(p[0], r[0]) &&
    Math.min(p[1], r[1]) <= q[1] &&
    q[1] <= Math.max(p[1], r[1])
  );
}

function segmentsIntersect(
  a1: Coord,
  a2: Coord,
  b1: Coord,
  b2: Coord,
): boolean {
  const d1 = cross(b1, b2, a1);
  const d2 = cross(b1, b2, a2);
  const d3 = cross(a1, a2, b1);
  const d4 = cross(a1, a2, b2);

  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
      ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }

  if (d1 === 0 && onSegment(b1, a1, b2)) return true;
  if (d2 === 0 && onSegment(b1, a2, b2)) return true;
  if (d3 === 0 && onSegment(a1, b1, a2)) return true;
  if (d4 === 0 && onSegment(a1, b2, a2)) return true;

  return false;
}

export function isSelfIntersecting(coords: Coord[]): boolean {
  const n = coords.length;
  if (n < 4) return false;
  for (let i = 0; i < n - 1; i++) {
    for (let j = i + 2; j < n - 1; j++) {
      if (i === 0 && j === n - 2) continue;
      if (segmentsIntersect(coords[i], coords[i + 1], coords[j], coords[j + 1])) {
        return true;
      }
    }
  }
  return false;
}
