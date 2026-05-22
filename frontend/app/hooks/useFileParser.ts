"use client";

import { useState, useCallback } from "react";
import {
  polygonAreaSqMi,
  isSelfIntersecting,
  autoCloseRing,
  validateCoordinateRanges,
  type Coord,
} from "../utils/geometry";

export interface ParsedPolygon {
  geometry: GeoJSON.Polygon;
  areaSqMi: number;
  valid: boolean;
  error: string | null;
  source: "drawn" | "uploaded";
}

export interface ParseResult {
  polygons: ParsedPolygon[];
  errors: string[];
  fileName: string;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsText(file);
  });
}

function readAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsArrayBuffer(file);
  });
}

function extractPolygons(geojson: unknown): GeoJSON.Polygon[] {
  const polygons: GeoJSON.Polygon[] = [];

  function processGeometry(geom: GeoJSON.Geometry) {
    if (geom.type === "Polygon") {
      polygons.push(geom);
    } else if (geom.type === "MultiPolygon") {
      for (const coords of geom.coordinates) {
        polygons.push({ type: "Polygon", coordinates: coords });
      }
    } else if (geom.type === "GeometryCollection") {
      for (const g of geom.geometries) {
        processGeometry(g);
      }
    }
  }

  const obj = geojson as Record<string, unknown>;
  if (obj.type === "FeatureCollection") {
    const fc = obj as unknown as GeoJSON.FeatureCollection;
    for (const feature of fc.features) {
      if (feature.geometry) processGeometry(feature.geometry);
    }
  } else if (obj.type === "Feature") {
    const f = obj as unknown as GeoJSON.Feature;
    if (f.geometry) processGeometry(f.geometry);
  } else if (obj.type === "GeometryCollection") {
    processGeometry(obj as unknown as GeoJSON.GeometryCollection);
  } else if (obj.type === "Polygon" || obj.type === "MultiPolygon") {
    processGeometry(obj as unknown as GeoJSON.Geometry);
  }

  return polygons;
}

function parseGeoJSON(text: string): GeoJSON.Polygon[] {
  const parsed = JSON.parse(text);
  return extractPolygons(parsed);
}

async function parseKML(text: string): Promise<GeoJSON.Polygon[]> {
  const { kml } = await import("@tmcw/togeojson");
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, "text/xml");
  const fc = kml(doc);
  return extractPolygons(fc);
}

async function parseShapefile(buffer: ArrayBuffer): Promise<GeoJSON.Polygon[]> {
  const JSZip = (await import("jszip")).default;
  const shp = await import("shapefile");

  const zip = await JSZip.loadAsync(buffer);
  let shpFile: ArrayBuffer | null = null;
  let dbfFile: ArrayBuffer | null = null;

  for (const [name, entry] of Object.entries(zip.files)) {
    const lower = name.toLowerCase();
    if (lower.endsWith(".shp") && !shpFile) {
      shpFile = await entry.async("arraybuffer");
    } else if (lower.endsWith(".dbf") && !dbfFile) {
      dbfFile = await entry.async("arraybuffer");
    }
  }

  if (!shpFile) throw new Error("No .shp file found in archive");

  const source = await shp.open(shpFile, dbfFile ?? undefined);
  const polygons: GeoJSON.Polygon[] = [];

  let result = await source.read();
  while (!result.done) {
    if (result.value?.geometry) {
      const geom = result.value.geometry;
      if (geom.type === "Polygon") {
        polygons.push(geom as GeoJSON.Polygon);
      } else if (geom.type === "MultiPolygon") {
        for (const coords of (geom as GeoJSON.MultiPolygon).coordinates) {
          polygons.push({ type: "Polygon", coordinates: coords });
        }
      }
    }
    result = await source.read();
  }

  return polygons;
}

function validatePolygon(polygon: GeoJSON.Polygon): ParsedPolygon {
  const coords = polygon.coordinates[0] as Coord[];

  if (!coords || coords.length < 4) {
    return {
      geometry: polygon,
      areaSqMi: 0,
      valid: false,
      error: "Polygon must have at least 3 unique vertices",
      source: "uploaded",
    };
  }

  const closed = autoCloseRing(coords);
  if (!validateCoordinateRanges(closed)) {
    return {
      geometry: polygon,
      areaSqMi: 0,
      valid: false,
      error: "Coordinates out of range (lon: -180..180, lat: -90..90)",
      source: "uploaded",
    };
  }

  if (isSelfIntersecting(closed)) {
    return {
      geometry: { type: "Polygon", coordinates: [closed] },
      areaSqMi: polygonAreaSqMi(closed),
      valid: false,
      error: "Polygon is self-intersecting",
      source: "uploaded",
    };
  }

  const area = polygonAreaSqMi(closed);
  if (area > 1.0) {
    return {
      geometry: { type: "Polygon", coordinates: [closed] },
      areaSqMi: area,
      valid: false,
      error: `Polygon area (${area.toFixed(2)} sq mi) exceeds 1 sq mi limit`,
      source: "uploaded",
    };
  }

  return {
    geometry: { type: "Polygon", coordinates: [closed, ...polygon.coordinates.slice(1)] },
    areaSqMi: area,
    valid: true,
    error: null,
    source: "uploaded",
  };
}

function getExtension(name: string): string {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

export function useFileParser() {
  const [parsing, setParsing] = useState(false);

  const parse = useCallback(async (file: File): Promise<ParseResult> => {
    setParsing(true);
    const errors: string[] = [];
    const fileName = file.name;

    try {
      if (file.size > MAX_FILE_SIZE) {
        return { polygons: [], errors: ["File exceeds 5 MB size limit"], fileName };
      }

      const ext = getExtension(file.name);
      let rawPolygons: GeoJSON.Polygon[];

      if (ext === "geojson" || ext === "json") {
        const text = await readAsText(file);
        rawPolygons = parseGeoJSON(text);
      } else if (ext === "kml") {
        const text = await readAsText(file);
        rawPolygons = await parseKML(text);
      } else if (ext === "zip") {
        const buffer = await readAsArrayBuffer(file);
        rawPolygons = await parseShapefile(buffer);
      } else {
        return {
          polygons: [],
          errors: [`Unsupported file format: .${ext}. Supports: .geojson, .kml, .zip (shapefile)`],
          fileName,
        };
      }

      if (rawPolygons.length === 0) {
        return { polygons: [], errors: ["No polygon geometries found in file"], fileName };
      }

      const validated = rawPolygons.map((p) => validatePolygon(p));
      for (const p of validated) {
        if (!p.valid && p.error) errors.push(p.error);
      }

      const validPolygons = validated.filter((p) => p.valid);
      if (validPolygons.length === 0 && validated.length > 0) {
        errors.unshift("All polygons failed validation");
      }

      return { polygons: validated, errors, fileName };
    } catch (e) {
      return {
        polygons: [],
        errors: [e instanceof Error ? e.message : "Failed to parse file"],
        fileName,
      };
    } finally {
      setParsing(false);
    }
  }, []);

  return { parse, parsing };
}
