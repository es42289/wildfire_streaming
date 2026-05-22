"""Property-based tests for geo_utils using Hypothesis."""
import math

from hypothesis import given, settings, assume
from hypothesis import strategies as st

from geo_utils import (
    point_in_polygon,
    point_in_any_polygon,
    polygon_area_sq_miles,
    validate_geometry,
    compute_centroid,
)

# --- Strategies ---

small_lon = st.floats(min_value=-120, max_value=-80, allow_nan=False, allow_infinity=False)
small_lat = st.floats(min_value=30, max_value=50, allow_nan=False, allow_infinity=False)
small_delta = st.floats(min_value=0.001, max_value=0.05, allow_nan=False, allow_infinity=False)


@st.composite
def rectangle(draw):
    lon = draw(small_lon)
    lat = draw(small_lat)
    dlon = draw(small_delta)
    dlat = draw(small_delta)
    return [
        [lon, lat],
        [lon + dlon, lat],
        [lon + dlon, lat + dlat],
        [lon, lat + dlat],
        [lon, lat],
    ]


@st.composite
def convex_polygon(draw):
    cx = draw(small_lon)
    cy = draw(small_lat)
    r = draw(st.floats(min_value=0.001, max_value=0.03, allow_nan=False, allow_infinity=False))
    n = draw(st.integers(min_value=3, max_value=20))
    verts = []
    for i in range(n):
        angle = 2 * math.pi * i / n
        verts.append([cx + r * math.cos(angle), cy + r * math.sin(angle)])
    verts.append(verts[0][:])
    return verts


# --- PBT-03: Invariant — point_in_polygon ---

@given(rect=rectangle())
@settings(max_examples=100)
def test_pip_vertices_are_inside(rect):
    """All vertices of a polygon are inside that polygon (boundary inclusive)."""
    coords = [rect]
    for v in rect[:-1]:
        assert point_in_polygon(v[1], v[0], coords), \
            f"Vertex ({v[1]}, {v[0]}) should be inside its own polygon"


@given(rect=rectangle(), offset=st.floats(min_value=10, max_value=50, allow_nan=False, allow_infinity=False))
@settings(max_examples=100)
def test_pip_far_points_outside(rect, offset):
    """Points far outside bounding box are always outside."""
    lons = [c[0] for c in rect]
    lats = [c[1] for c in rect]
    far_lat = max(lats) + offset
    far_lon = max(lons) + offset
    coords = [rect]
    assert not point_in_polygon(far_lat, far_lon, coords)


# --- PBT-05: Oracle — point_in_polygon for rectangles ---

@given(rect=rectangle())
@settings(max_examples=100)
def test_pip_rectangle_oracle(rect):
    """For axis-aligned rectangles, PIP matches simple bounds check."""
    min_lon = min(c[0] for c in rect)
    max_lon = max(c[0] for c in rect)
    min_lat = min(c[1] for c in rect)
    max_lat = max(c[1] for c in rect)
    mid_lon = (min_lon + max_lon) / 2
    mid_lat = (min_lat + max_lat) / 2

    coords = [rect]
    assert point_in_polygon(mid_lat, mid_lon, coords), "Center should be inside"

    outside_lat = max_lat + 1
    outside_lon = max_lon + 1
    assert not point_in_polygon(outside_lat, outside_lon, coords), "Far point should be outside"


# --- PBT-03: Invariant — polygon_area_sq_miles ---

@given(rect=rectangle())
@settings(max_examples=100)
def test_area_non_negative(rect):
    """Area is always non-negative."""
    assert polygon_area_sq_miles(rect) >= 0


@given(rect=rectangle(), shift=st.integers(min_value=0, max_value=10))
@settings(max_examples=100)
def test_area_invariant_to_rotation(rect, shift):
    """Area invariant to vertex starting position (ring rotation)."""
    ring = rect[:-1]
    s = shift % len(ring)
    rotated = ring[s:] + ring[:s]
    rotated.append(rotated[0][:])
    original_area = polygon_area_sq_miles(rect)
    rotated_area = polygon_area_sq_miles(rotated)
    assert abs(original_area - rotated_area) < 1e-6, \
        f"Areas differ: {original_area} vs {rotated_area}"


@given(rect=rectangle())
@settings(max_examples=100)
def test_area_invariant_to_direction(rect):
    """Area invariant to ring direction (CW vs CCW)."""
    ring = rect[:-1]
    reversed_ring = list(reversed(ring))
    reversed_ring.append(reversed_ring[0][:])
    original_area = polygon_area_sq_miles(rect)
    reversed_area = polygon_area_sq_miles(reversed_ring)
    assert abs(original_area - reversed_area) < 1e-6, \
        f"Areas differ: {original_area} vs {reversed_area}"


# --- PBT-05: Oracle — polygon_area_sq_miles for rectangles ---

@given(
    lon=small_lon,
    lat=small_lat,
    dlon=st.floats(min_value=0.001, max_value=0.02, allow_nan=False, allow_infinity=False),
    dlat=st.floats(min_value=0.001, max_value=0.02, allow_nan=False, allow_infinity=False),
)
@settings(max_examples=100)
def test_area_rectangle_oracle(lon, lat, dlon, dlat):
    """For rectangles, area matches width * height in miles."""
    rect = [
        [lon, lat],
        [lon + dlon, lat],
        [lon + dlon, lat + dlat],
        [lon, lat + dlat],
        [lon, lat],
    ]
    mid_lat = lat + dlat / 2
    width_km = dlon * 111.32 * math.cos(math.radians(mid_lat))
    height_km = dlat * 111.32
    expected = (width_km * height_km) / 2.58999
    actual = polygon_area_sq_miles(rect)

    if expected > 0.0001:
        rel_error = abs(actual - expected) / expected
        assert rel_error < 0.05, f"Relative error {rel_error:.4f} too large"


# --- PBT-04: Idempotence — validate_geometry ---

@given(rect=rectangle())
@settings(max_examples=50)
def test_validate_geometry_idempotent(rect):
    """Validating a valid polygon twice yields same result."""
    geometry = {"type": "Polygon", "coordinates": [rect]}
    result1 = validate_geometry(geometry)
    result2 = validate_geometry(geometry)
    assert result1 == result2


# --- PBT-03: Invariant — convex polygon not self-intersecting (implicit via PIP) ---

@given(poly=convex_polygon())
@settings(max_examples=50)
def test_pip_convex_centroid_inside(poly):
    """Centroid of a convex polygon is inside that polygon."""
    ring = poly[:-1]
    n = len(ring)
    assume(n >= 3)
    cx = sum(c[0] for c in ring) / n
    cy = sum(c[1] for c in ring) / n
    coords = [poly]
    assert point_in_polygon(cy, cx, coords), \
        f"Centroid ({cy}, {cx}) should be inside convex polygon"


# --- Deterministic edge-case tests ---

def test_pip_simple_square():
    square = [
        [-100, 40], [-99, 40], [-99, 41], [-100, 41], [-100, 40],
    ]
    assert point_in_polygon(40.5, -99.5, [square])
    assert not point_in_polygon(42, -99.5, [square])


def test_pip_multipolygon():
    sq1 = [[-100, 40], [-99, 40], [-99, 41], [-100, 41], [-100, 40]]
    sq2 = [[-90, 40], [-89, 40], [-89, 41], [-90, 41], [-90, 40]]
    geometry = {"type": "MultiPolygon", "coordinates": [[sq1], [sq2]]}
    assert point_in_any_polygon(40.5, -99.5, geometry)
    assert point_in_any_polygon(40.5, -89.5, geometry)
    assert not point_in_any_polygon(40.5, -95, geometry)


def test_validate_geometry_valid():
    geom = {"type": "Polygon", "coordinates": [
        [[-100, 40], [-99.99, 40], [-99.99, 40.01], [-100, 40.01], [-100, 40]]
    ]}
    valid, err = validate_geometry(geom)
    assert valid, err


def test_validate_geometry_too_large():
    geom = {"type": "Polygon", "coordinates": [
        [[-100, 40], [-98, 40], [-98, 42], [-100, 42], [-100, 40]]
    ]}
    valid, err = validate_geometry(geom)
    assert not valid
    assert "exceeds" in err


def test_validate_geometry_bad_type():
    geom = {"type": "Point", "coordinates": [-100, 40]}
    valid, err = validate_geometry(geom)
    assert not valid


def test_compute_centroid():
    square = [[[-100, 40], [-99, 40], [-99, 41], [-100, 41], [-100, 40]]]
    lat, lon = compute_centroid(square)
    assert abs(lat - 40.5) < 0.01
    assert abs(lon - (-99.5)) < 0.01
