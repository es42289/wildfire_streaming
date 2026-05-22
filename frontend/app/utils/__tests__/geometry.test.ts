import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  polygonAreaSqMi,
  isSelfIntersecting,
  autoCloseRing,
  validateCoordinateRanges,
  type Coord,
} from "../geometry";

function makeClosedRing(vertices: Coord[]): Coord[] {
  return [...vertices, [vertices[0][0], vertices[0][1]]];
}

function rotateRing(coords: Coord[], n: number): Coord[] {
  const ring = coords.slice(0, -1);
  const shift = ((n % ring.length) + ring.length) % ring.length;
  const rotated = [...ring.slice(shift), ...ring.slice(0, shift)];
  return [...rotated, [rotated[0][0], rotated[0][1]]];
}

function reverseRing(coords: Coord[]): Coord[] {
  const ring = coords.slice(0, -1);
  const reversed = [...ring].reverse();
  return [...reversed, [reversed[0][0], reversed[0][1]]];
}

const arbSmallLon = fc.double({ min: -120, max: -80, noNaN: true });
const arbSmallLat = fc.double({ min: 30, max: 50, noNaN: true });

const arbRectangle = fc
  .tuple(arbSmallLon, arbSmallLat, fc.double({ min: 0.001, max: 0.05, noNaN: true }), fc.double({ min: 0.001, max: 0.05, noNaN: true }))
  .map(([lon, lat, dLon, dLat]): Coord[] => [
    [lon, lat],
    [lon + dLon, lat],
    [lon + dLon, lat + dLat],
    [lon, lat + dLat],
    [lon, lat],
  ]);

const arbTriangle = fc
  .tuple(arbSmallLon, arbSmallLat, fc.double({ min: 0.001, max: 0.05, noNaN: true }), fc.double({ min: 0.001, max: 0.05, noNaN: true }))
  .map(([lon, lat, dLon, dLat]): Coord[] => [
    [lon, lat],
    [lon + dLon, lat],
    [lon + dLon / 2, lat + dLat],
    [lon, lat],
  ]);

const arbConvexPolygon = fc
  .tuple(arbSmallLon, arbSmallLat, fc.double({ min: 0.001, max: 0.03, noNaN: true }), fc.integer({ min: 3, max: 20 }))
  .map(([cx, cy, r, n]): Coord[] => {
    const verts: Coord[] = [];
    for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * i) / n;
      verts.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
    }
    return makeClosedRing(verts);
  });

describe("polygonAreaSqMi", () => {
  it("PBT-03: area is always non-negative", () => {
    fc.assert(
      fc.property(arbRectangle, (coords) => {
        expect(polygonAreaSqMi(coords)).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it("PBT-03: area invariant to vertex starting position (ring rotation)", () => {
    fc.assert(
      fc.property(arbRectangle, fc.integer({ min: 0, max: 10 }), (coords, shift) => {
        const rotated = rotateRing(coords, shift);
        expect(polygonAreaSqMi(rotated)).toBeCloseTo(polygonAreaSqMi(coords), 6);
      }),
    );
  });

  it("PBT-03: area invariant to ring direction (CW vs CCW)", () => {
    fc.assert(
      fc.property(arbRectangle, (coords) => {
        const reversed = reverseRing(coords);
        expect(polygonAreaSqMi(reversed)).toBeCloseTo(polygonAreaSqMi(coords), 6);
      }),
    );
  });

  it("PBT-05: for rectangles, area matches width * height in miles", () => {
    fc.assert(
      fc.property(
        arbSmallLon,
        arbSmallLat,
        fc.double({ min: 0.001, max: 0.02, noNaN: true }),
        fc.double({ min: 0.001, max: 0.02, noNaN: true }),
        (lon, lat, dLon, dLat) => {
          const coords: Coord[] = [
            [lon, lat],
            [lon + dLon, lat],
            [lon + dLon, lat + dLat],
            [lon, lat + dLat],
            [lon, lat],
          ];
          const midLat = lat + dLat / 2;
          const widthKm = dLon * 111.32 * Math.cos((midLat * Math.PI) / 180);
          const heightKm = dLat * 111.32;
          const expectedSqMi = (widthKm * heightKm) / 2.58999;
          const actual = polygonAreaSqMi(coords);
          if (expectedSqMi > 0.0001) {
            expect(Math.abs(actual - expectedSqMi) / expectedSqMi).toBeLessThan(0.05);
          }
        },
      ),
    );
  });
});

describe("isSelfIntersecting", () => {
  it("PBT-03: convex polygon is never self-intersecting", () => {
    fc.assert(
      fc.property(arbConvexPolygon, (coords) => {
        expect(isSelfIntersecting(coords)).toBe(false);
      }),
    );
  });

  it("detects a bowtie (known self-intersecting shape)", () => {
    const bowtie: Coord[] = [
      [0, 0],
      [1, 1],
      [1, 0],
      [0, 1],
      [0, 0],
    ];
    expect(isSelfIntersecting(bowtie)).toBe(true);
  });

  it("simple triangle is not self-intersecting", () => {
    fc.assert(
      fc.property(arbTriangle, (coords) => {
        expect(isSelfIntersecting(coords)).toBe(false);
      }),
    );
  });
});

describe("autoCloseRing", () => {
  it("PBT-04: closing an already-closed ring yields same ring", () => {
    fc.assert(
      fc.property(arbRectangle, (coords) => {
        const result = autoCloseRing(coords);
        expect(result).toEqual(coords);
      }),
    );
  });

  it("closes an open ring", () => {
    const open: Coord[] = [
      [0, 0],
      [1, 0],
      [1, 1],
    ];
    const result = autoCloseRing(open);
    expect(result[result.length - 1]).toEqual([0, 0]);
  });
});

describe("round-trip", () => {
  it("PBT-02: JSON.parse(JSON.stringify(polygon)) == polygon", () => {
    fc.assert(
      fc.property(arbRectangle, (coords) => {
        const polygon = { type: "Polygon" as const, coordinates: [coords] };
        const roundTripped = JSON.parse(JSON.stringify(polygon));
        expect(roundTripped).toEqual(polygon);
      }),
    );
  });
});

describe("validateCoordinateRanges", () => {
  it("accepts valid CONUS coordinates", () => {
    const coords: Coord[] = [
      [-100, 40],
      [-99, 40],
      [-99, 41],
      [-100, 41],
      [-100, 40],
    ];
    expect(validateCoordinateRanges(coords)).toBe(true);
  });

  it("rejects out-of-range longitude", () => {
    const coords: Coord[] = [
      [-200, 40],
      [-99, 40],
      [-99, 41],
      [-200, 40],
    ];
    expect(validateCoordinateRanges(coords)).toBe(false);
  });

  it("rejects out-of-range latitude", () => {
    const coords: Coord[] = [
      [-100, 100],
      [-99, 40],
      [-99, 41],
      [-100, 100],
    ];
    expect(validateCoordinateRanges(coords)).toBe(false);
  });
});
