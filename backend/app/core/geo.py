"""Distances between GeoJSON points."""

from math import asin, cos, radians, sin, sqrt


def distance_m(origin: dict, destination: dict) -> float:
    lon, lat = map(radians, origin["coordinates"])
    other_lon, other_lat = map(radians, destination["coordinates"])
    haversine = sin((other_lat - lat) / 2) ** 2
    haversine += cos(lat) * cos(other_lat) * sin((other_lon - lon) / 2) ** 2
    return 12_742_000 * asin(min(1, sqrt(haversine)))
