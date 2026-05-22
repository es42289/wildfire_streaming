import json
import math
import os
import re
import uuid
from datetime import datetime, timezone

import boto3

ddb = boto3.resource("dynamodb")
ses = boto3.client("ses")
table = ddb.Table(os.environ["WATCH_LOCATIONS_TABLE"])

ALERT_FROM_EMAIL = os.environ["ALERT_FROM_EMAIL"]
SITE_URL = os.environ["SITE_URL"]

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MAX_LOCATIONS_PER_EMAIL = 5


def lambda_handler(event, context):
    try:
        body = json.loads(event.get("body") or "{}")
    except json.JSONDecodeError:
        return _resp(400, {"error": "Invalid JSON body"})

    watch_type = body.get("watch_type", "point")
    if watch_type not in ("point", "polygon"):
        return _resp(400, {"error": "watch_type must be 'point' or 'polygon'"})

    name = (body.get("name") or "").strip()
    email = (body.get("email") or "").strip().lower()

    errors = []
    if not name or len(name) > 100:
        errors.append("name is required (max 100 chars)")
    if not email or not EMAIL_RE.match(email):
        errors.append("valid email is required")

    if watch_type == "point":
        lat = body.get("lat")
        lon = body.get("lon")
        radius_miles = body.get("radius_miles")

        if lat is None or not (-90 <= float(lat) <= 90):
            errors.append("lat must be between -90 and 90")
        if lon is None or not (-180 <= float(lon) <= 180):
            errors.append("lon must be between -180 and 180")
        if radius_miles is None or not (0 < float(radius_miles) <= 100):
            errors.append("radius_miles must be between 0 and 100")

        if errors:
            return _resp(400, {"errors": errors})

        lat = float(lat)
        lon = float(lon)
        radius_miles = float(radius_miles)

    elif watch_type == "polygon":
        geometry = body.get("geometry")
        if not geometry:
            errors.append("geometry is required for polygon watch type")
            return _resp(400, {"errors": errors})

        valid, geo_error = _validate_polygon_geometry(geometry)
        if not valid:
            errors.append(geo_error)

        if errors:
            return _resp(400, {"errors": errors})

        lat, lon = _compute_centroid(geometry)
        radius_miles = None

    # Rate limit: max locations per email
    existing = table.query(
        IndexName="email-index",
        KeyConditionExpression=boto3.dynamodb.conditions.Key("email").eq(email),
        Select="COUNT",
        FilterExpression=boto3.dynamodb.conditions.Attr("status").ne("deleted"),
    )
    if existing["Count"] >= MAX_LOCATIONS_PER_EMAIL:
        return _resp(429, {"error": f"Maximum {MAX_LOCATIONS_PER_EMAIL} watch locations per email"})

    location_id = str(uuid.uuid4())
    verification_token = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()

    item = {
        "location_id": location_id,
        "name": name,
        "lat": str(lat),
        "lon": str(lon),
        "email": email,
        "status": "unverified",
        "verified": False,
        "verification_token": verification_token,
        "watch_type": watch_type,
        "subscription_id": None,
        "subscription_status": "free",
        "created_at": now,
    }

    if watch_type == "point":
        item["radius_miles"] = str(radius_miles)
    elif watch_type == "polygon":
        item["geometry"] = json.dumps(geometry) if isinstance(geometry, dict) else geometry

    table.put_item(Item=item)

    domain = event.get("requestContext", {}).get("domainName", "")
    api_url = f"https://{domain}" if domain else SITE_URL

    verify_url = f"{api_url}/alerts/verify?token={verification_token}"

    if watch_type == "point":
        email_html = _verification_email_html_point(name, lat, lon, radius_miles, verify_url)
    else:
        email_html = _verification_email_html_polygon(name, verify_url)

    ses.send_email(
        Source=ALERT_FROM_EMAIL,
        Destination={"ToAddresses": [email]},
        Message={
            "Subject": {"Data": f"Verify your watch location: {name}"},
            "Body": {"Html": {"Data": email_html}},
        },
    )

    return _resp(201, {"location_id": location_id, "message": "Check your email to verify this watch location"})


def _validate_polygon_geometry(geometry):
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
            return False, f"Polygon {idx + 1}: must have at least 3 unique vertices"

        for coord in exterior:
            if len(coord) < 2:
                return False, f"Polygon {idx + 1}: invalid coordinate"
            clon, clat = coord[0], coord[1]
            if not (-180 <= clon <= 180):
                return False, f"Polygon {idx + 1}: longitude {clon} out of range"
            if not (-90 <= clat <= 90):
                return False, f"Polygon {idx + 1}: latitude {clat} out of range"

        area = _polygon_area_sq_miles(exterior)
        if area > 1.0:
            return False, f"Polygon {idx + 1}: area ({area:.2f} sq mi) exceeds 1 sq mi limit"

    return True, None


def _polygon_area_sq_miles(coords):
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


def _compute_centroid(geometry):
    if isinstance(geometry, str):
        geometry = json.loads(geometry)
    geom_type = geometry.get("type")
    coords = geometry.get("coordinates")
    if geom_type == "Polygon":
        exterior = coords[0]
    else:
        exterior = coords[0][0]

    ring = exterior[:-1] if (
        len(exterior) > 1 and
        exterior[0][0] == exterior[-1][0] and
        exterior[0][1] == exterior[-1][1]
    ) else exterior
    n = len(ring)
    if n == 0:
        return 0.0, 0.0
    avg_lat = sum(c[1] for c in ring) / n
    avg_lon = sum(c[0] for c in ring) / n
    return avg_lat, avg_lon


def _verification_email_html_point(name, lat, lon, radius_miles, verify_url):
    return f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#0d0d1a;font-family:Arial,sans-serif;">
<div style="max-width:500px;margin:40px auto;background:#16162a;border:1px solid #2a2a4a;border-radius:12px;padding:32px;">
  <h1 style="color:#ff6b35;font-size:20px;margin:0 0 8px;">Wildfire Live Map</h1>
  <h2 style="color:#e0e0e0;font-size:16px;margin:0 0 24px;">Verify Watch Location</h2>
  <div style="background:#1a1a2e;border-radius:8px;padding:16px;margin-bottom:24px;">
    <p style="color:#aaa;margin:0 0 4px;font-size:13px;">Location: <strong style="color:#e0e0e0;">{name}</strong></p>
    <p style="color:#aaa;margin:0 0 4px;font-size:13px;">Coordinates: {lat:.4f}, {lon:.4f}</p>
    <p style="color:#aaa;margin:0;font-size:13px;">Radius: {radius_miles:.0f} miles</p>
  </div>
  <a href="{verify_url}" style="display:inline-block;background:#ff6b35;color:#fff;text-decoration:none;padding:12px 32px;border-radius:6px;font-weight:bold;font-size:14px;">Verify &amp; Activate</a>
  <p style="color:#666;font-size:11px;margin-top:24px;">If you didn't request this, ignore this email.</p>
</div>
</body>
</html>"""


def _verification_email_html_polygon(name, verify_url):
    return f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#0d0d1a;font-family:Arial,sans-serif;">
<div style="max-width:500px;margin:40px auto;background:#16162a;border:1px solid #2a2a4a;border-radius:12px;padding:32px;">
  <h1 style="color:#ff6b35;font-size:20px;margin:0 0 8px;">Wildfire Live Map</h1>
  <h2 style="color:#e0e0e0;font-size:16px;margin:0 0 24px;">Verify Watch Area</h2>
  <div style="background:#1a1a2e;border-radius:8px;padding:16px;margin-bottom:24px;">
    <p style="color:#aaa;margin:0;font-size:13px;">Watch Area: <strong style="color:#e0e0e0;">{name}</strong></p>
  </div>
  <a href="{verify_url}" style="display:inline-block;background:#ff6b35;color:#fff;text-decoration:none;padding:12px 32px;border-radius:6px;font-weight:bold;font-size:14px;">Verify &amp; Activate</a>
  <p style="color:#666;font-size:11px;margin-top:24px;">If you didn't request this, ignore this email.</p>
</div>
</body>
</html>"""


def _resp(status, body):
    return {
        "statusCode": status,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(body),
    }
