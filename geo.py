"""Geohash encoding and coverage for nearby customer queries."""
import math

ALPHABET = "0123456789bcdefghjkmnpqrstuvwxyz"
EARTH_RADIUS_M = 6371000


def radius_bounds(latitude: float, longitude: float, radius_m: float) -> tuple[float, float, float, float]:
    """Return a spherical circle's bounding box; west > east crosses the dateline."""
    if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
        raise ValueError("Invalid coordinates")
    angular = radius_m / EARTH_RADIUS_M
    lat = math.radians(latitude)
    south, north = max(-math.pi / 2, lat - angular), min(math.pi / 2, lat + angular)
    if south == -math.pi / 2 or north == math.pi / 2:
        west, east = -180.0, 180.0
    else:
        delta = math.degrees(math.asin(min(1, math.sin(angular) / math.cos(lat))))
        west, east = (longitude - delta + 180) % 360 - 180, (longitude + delta + 180) % 360 - 180
    return math.degrees(south), math.degrees(north), west, east


def distance_meters(latitude: float, longitude: float, other_lat: float, other_lon: float) -> float:
    lat, other = math.radians(latitude), math.radians(other_lat)
    haversine = (math.sin((other - lat) / 2) ** 2
                 + math.cos(lat) * math.cos(other) * math.sin(math.radians(other_lon - longitude) / 2) ** 2)
    return 2 * EARTH_RADIUS_M * math.asin(math.sqrt(min(1, max(0, haversine))))


def encode(latitude: float, longitude: float, precision: int = 9) -> str:
    if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
        raise ValueError("Invalid coordinates")
    lat, lon = [-90.0, 90.0], [-180.0, 180.0]
    result, bits, value = "", 0, 0
    even = True
    while len(result) < precision:
        interval = lon if even else lat
        point = longitude if even else latitude
        mid = (interval[0] + interval[1]) / 2
        value = (value << 1) | (point >= mid)
        if point >= mid:
            interval[0] = mid
        else:
            interval[1] = mid
        even = not even
        bits += 1
        if bits == 5:
            result += ALPHABET[value]
            bits, value = 0, 0
    return result


def nearby_prefixes(latitude: float, longitude: float, radius_km: float = 3) -> list[str]:
    """Cover the bounding box using all intersecting precision-5 geohash cells."""
    if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
        raise ValueError("Invalid coordinates")
    lat_step, lon_step = 180 / 4096, 360 / 8192
    lat_delta = radius_km / 110.574
    min_lat = max(-90, latitude - lat_delta)
    max_lat = min(90, latitude + lat_delta)
    min_cos = max(0.000001, math.cos(math.radians(max(abs(min_lat), abs(max_lat)))))
    lon_delta = min(180, radius_km / (111.320 * min_cos))
    min_y = max(0, int((min_lat + 90) / lat_step))
    max_y = min(4095, int((max_lat + 90) / lat_step))
    min_x = math.floor((longitude - lon_delta + 180) / lon_step)
    max_x = math.floor((longitude + lon_delta + 180) / lon_step)
    if (max_x - min_x + 1) * (max_y - min_y + 1) > 500:
        raise ValueError("Location is outside the supported search area")
    return sorted({
        encode(-90 + (y + 0.5) * lat_step, -180 + ((x % 8192) + 0.5) * lon_step, 5)
        for y in range(min_y, max_y + 1)
        for x in range(min_x, max_x + 1)
    })
