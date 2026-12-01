/**
 * Local tangent-plane projection used by both the OSM importer and the renderer.
 * Output is metres relative to the city centre: x = east, z = south.
 */
export type LatLon = [lat: number, lon: number];
export type XZ = [x: number, z: number];

const M_PER_DEG_LAT = 110_574;
const M_PER_DEG_LON_EQ = 111_320;

export function makeProjection(center: LatLon) {
  const [lat0, lon0] = center;
  const kx = M_PER_DEG_LON_EQ * Math.cos((lat0 * Math.PI) / 180);
  return {
    toXZ([lat, lon]: LatLon): XZ {
      return [(lon - lon0) * kx, -(lat - lat0) * M_PER_DEG_LAT];
    },
    toLatLon([x, z]: XZ): LatLon {
      return [lat0 - z / M_PER_DEG_LAT, lon0 + x / kx];
    },
  };
}
