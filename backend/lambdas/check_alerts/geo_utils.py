import json
import math


def point_in_polygon(lat, lon, polygon_coords):
    """Ray casting PIP with boundary inclusion.

    polygon_coords: list of rings, each ring is list of [lon, lat] pairs.
    First ring is exterior, subsequent are holes.
    """
    exterior = polygon_coords[0]
    if not _point_in_ring(lat, lon, exterior):
        return False

    for hole in polygon_coords[1:]:
        if _point_in_ring(lat, lon, hole):
            return False

    return True


def _point_in_ring(lat, lon, ring):
    n = len(ring)
    inside = False

    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]  # lon, lat
        xj, yj = ring[j][0], ring[j][1]

        if _point_on_segment(lon, lat, xi, yi, xj, yj):
            return True

        if ((yi > lat) != (yj > lat)) and (
            lon < (xj - xi) * (lat - yi) / (yj - yi) + xi
        ):
            inside = not inside

        j = i

    return inside


def _point_on_segment(px, py, ax, ay, bx, by):
    """Check if point (px, py) lies on segment (ax,ay)-(bx,by) within epsilon."""
    eps = 1e-9

    cross = (py - ay) * (bx - ax) - (px - ax) * (by - ay)
    if abs(cross) > eps * max(abs(bx - ax), abs(by - ay), 1e-12):
        return False

    if min(ax, bx) - eps <= px <= max(ax, bx) + eps and \
       min(ay, by) - eps <= py <= max(ay, by) + eps:
        return True

    return False


def point_in_any_polygon(lat, lon, geometry):
    """Test point against Polygon or MultiPolygon geometry dict."""
    if isinstance(geometry, str):
        geometry = json.loads(geometry)

    geom_type = geometry.get("type")
    coords = geometry.get("coordinates")

    if geom_type == "Polygon":
        return point_in_polygon(lat, lon, coords)
    elif geom_type == "MultiPolygon":
        return any(point_in_polygon(lat, lon, poly_coords) for poly_coords in coords)

    return False


def polygon_area_sq_miles(polygon_coords):
    """Shoelace formula with latitude correction.

    polygon_coords: single ring as list of [lon, lat] pairs.
    """
    coords = polygon_coords
    n = len(coords)
    if n < 4:
        return 0.0

    area = 0.0
    for i in range(n - 1):
        area += coords[i][0] * coords[i + 1][1]
        area -= coords[i + 1][0] * coords[i][1]
    area = abs(area) / 2.0

    ring = coords[:-1] if (coords[0][0] == coords[-1][0] and coords[0][1] == coords[-1][1]) else coords
    mid_lat = sum(c[1] for c in ring) / len(ring)
    sq_km = area * (111.32 ** 2) * math.cos(math.radians(mid_lat))
    return sq_km / 2.58999


def validate_geometry(geometry):
    """Validate GeoJSON geometry for polygon watch location.

    Returns (valid: bool, error: str or None).
    """
    if isinstance(geometry, str):
        try:
            geometry = json.loads(geometry)
        except (json.JSONDecodeError, TypeError):
            return False, "Invalid JSON in geometry field"

    if not isinstance(geometry, dict):
        return False, "Geometry must be a JSON object"

    geom_type = geometry.get("type")
    if geom_type not in ("Polygon", "MultiPolygon"):
        return False, f"Geometry type must be Polygon or MultiPolygon, got: {geom_type}"

    coords = geometry.get("coordinates")
    if not coords:
        return False, "Geometry missing coordinates"

    polygons = [coords] if geom_type == "Polygon" else coords

    for idx, poly_coords in enumerate(polygons):
        if not poly_coords or not poly_coords[0]:
            return False, f"Polygon {idx + 1}: empty coordinates"

        exterior = poly_coords[0]
        if len(exterior) < 4:
            return False, f"Polygon {idx + 1}: must have at least 3 unique vertices (4 coordinates with closing)"

        for coord in exterior:
            if len(coord) < 2:
                return False, f"Polygon {idx + 1}: invalid coordinate"
            lon, lat = coord[0], coord[1]
            if not (-180 <= lon <= 180):
                return False, f"Polygon {idx + 1}: longitude {lon} out of range [-180, 180]"
            if not (-90 <= lat <= 90):
                return False, f"Polygon {idx + 1}: latitude {lat} out of range [-90, 90]"

        area = polygon_area_sq_miles(exterior)
        if area > 1.0:
            return False, f"Polygon {idx + 1}: area ({area:.2f} sq mi) exceeds 1 sq mi limit"

    return True, None


def compute_centroid(polygon_coords):
    """Compute centroid of exterior ring. Returns (lat, lon)."""
    exterior = polygon_coords[0]
    ring = exterior[:-1] if (
        len(exterior) > 1 and
        exterior[0][0] == exterior[-1][0] and
        exterior[0][1] == exterior[-1][1]
    ) else exterior

    n = len(ring)
    if n == 0:
        return 0.0, 0.0

    avg_lon = sum(c[0] for c in ring) / n
    avg_lat = sum(c[1] for c in ring) / n
    return avg_lat, avg_lon
