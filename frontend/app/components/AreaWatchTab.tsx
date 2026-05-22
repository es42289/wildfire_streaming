"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import styles from "./WatchLocationModal.module.css";
import { useFileParser, type ParsedPolygon } from "../hooks/useFileParser";
import { polygonAreaSqMi, type Coord } from "../utils/geometry";

const API_URL = "https://bpo9lw77k1.execute-api.us-east-1.amazonaws.com";

interface AreaWatchTabProps {
  onDrawOnMap: () => void;
  drawnPolygon: GeoJSON.Polygon | null;
  onPreviewPolygons: (fc: GeoJSON.FeatureCollection | null) => void;
}

export default function AreaWatchTab({
  onDrawOnMap,
  drawnPolygon,
  onPreviewPolygons,
}: AreaWatchTabProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [polygons, setPolygons] = useState<ParsedPolygon[]>([]);
  const [error, setError] = useState("");
  const [submitState, setSubmitState] = useState<"idle" | "loading" | "success">("idle");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { parse, parsing } = useFileParser();

  useEffect(() => {
    if (drawnPolygon) {
      const coords = drawnPolygon.coordinates[0] as Coord[];
      const area = polygonAreaSqMi(coords);
      const drawn: ParsedPolygon = {
        geometry: drawnPolygon,
        areaSqMi: area,
        valid: true,
        error: null,
        source: "drawn",
      };
      setPolygons((prev) => {
        const withoutOldDrawn = prev.filter((p) => p.source !== "drawn");
        return [...withoutOldDrawn, drawn];
      });
    }
  }, [drawnPolygon]);

  useEffect(() => {
    const validPolygons = polygons.filter((p) => p.valid);
    if (validPolygons.length > 0) {
      onPreviewPolygons({
        type: "FeatureCollection",
        features: validPolygons.map((p) => ({
          type: "Feature" as const,
          geometry: p.geometry,
          properties: {},
        })),
      });
    } else {
      onPreviewPolygons(null);
    }
  }, [polygons, onPreviewPolygons]);

  const handleFile = useCallback(
    async (file: File) => {
      setError("");
      const result = await parse(file);
      if (result.errors.length > 0 && result.polygons.filter((p) => p.valid).length === 0) {
        setError(result.errors.join("; "));
        return;
      }
      if (result.errors.length > 0) {
        setError(`Warning: ${result.errors.join("; ")}`);
      }
      setPolygons((prev) => {
        const drawn = prev.filter((p) => p.source === "drawn");
        return [...drawn, ...result.polygons.filter((p) => p.valid)];
      });
    },
    [parse],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
      e.target.value = "";
    },
    [handleFile],
  );

  const handleRemove = useCallback((index: number) => {
    setPolygons((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleSubmit = async () => {
    setError("");
    if (!name.trim()) { setError("Name is required"); return; }
    if (name.trim().length > 100) { setError("Name must be 100 characters or less"); return; }

    const validPolygons = polygons.filter((p) => p.valid);
    if (validPolygons.length === 0) { setError("At least one polygon is required"); return; }
    if (!email.trim() || !email.includes("@")) { setError("Valid email is required"); return; }

    let geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon;
    if (validPolygons.length === 1) {
      geometry = validPolygons[0].geometry;
    } else {
      geometry = {
        type: "MultiPolygon",
        coordinates: validPolygons.map((p) => p.geometry.coordinates),
      };
    }

    setSubmitState("loading");
    try {
      const res = await fetch(`${API_URL}/alerts/watch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          watch_type: "polygon",
          geometry,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || data.errors?.join(", ") || "Something went wrong");
        setSubmitState("idle");
        return;
      }
      setSubmitState("success");
    } catch {
      setError("Network error — please try again");
      setSubmitState("idle");
    }
  };

  if (submitState === "success") {
    return (
      <div className={styles.success}>
        <div className={styles.successIcon}>&#9993;</div>
        <p className={styles.successTitle}>Check Your Email</p>
        <p className={styles.successMsg}>
          We sent a verification link to <strong>{email}</strong>. Click it to
          activate alerts for <strong>{name}</strong>.
        </p>
      </div>
    );
  }

  const validCount = polygons.filter((p) => p.valid).length;

  return (
    <>
      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.field}>
        <label className={styles.label}>Location Name</label>
        <input
          data-testid="area-watch-name-input"
          className={styles.input}
          placeholder="e.g. North Parcel, Fire Zone A"
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label}>Define Area</label>
        <div
          data-testid="area-watch-file-dropzone"
          className={`${styles.dropZone} ${dragOver ? styles.dropZoneActive : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          {parsing ? (
            <span>Parsing file...</span>
          ) : (
            <>
              <span>Drop a file here or click to browse</span>
              <span className={styles.dropZoneHint}>
                Supports: .geojson, .kml, .zip (shapefile)
              </span>
            </>
          )}
        </div>
        <input
          data-testid="area-watch-file-input"
          ref={fileInputRef}
          type="file"
          accept=".geojson,.json,.kml,.zip"
          style={{ display: "none" }}
          onChange={handleFileInput}
        />
      </div>

      <div className={styles.divider}>
        <span>or</span>
      </div>

      <button
        data-testid="area-watch-draw-btn"
        className={styles.drawBtn}
        onClick={onDrawOnMap}
      >
        &#9998; Draw on Map
      </button>

      {polygons.length > 0 && (
        <div className={styles.field}>
          <label className={styles.label}>
            Polygons ({validCount}):
          </label>
          <div data-testid="area-watch-polygon-list" className={styles.polygonList}>
            {polygons.map((p, i) => (
              <div
                key={i}
                className={`${styles.polygonItem} ${!p.valid ? styles.polygonItemInvalid : ""}`}
              >
                <span>
                  Polygon {i + 1} — {p.areaSqMi.toFixed(2)} sq mi
                  {p.source === "drawn" ? " (drawn)" : ""}
                  {!p.valid && p.error ? ` ⚠ ${p.error}` : ""}
                </span>
                <button
                  data-testid={`area-watch-polygon-remove-${i}`}
                  className={styles.removeBtn}
                  onClick={() => handleRemove(i)}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className={styles.field}>
        <label className={styles.label}>Email</label>
        <input
          data-testid="area-watch-email-input"
          className={styles.input}
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <button
        data-testid="area-watch-submit-btn"
        className={styles.submitBtn}
        onClick={handleSubmit}
        disabled={submitState === "loading"}
      >
        {submitState === "loading" ? "Submitting..." : "Create Watch Area"}
      </button>
    </>
  );
}
