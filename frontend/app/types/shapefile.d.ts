declare module "shapefile" {
  interface Feature {
    type: string;
    geometry: GeoJSON.Geometry | null;
    properties: Record<string, unknown>;
  }

  interface ReadResult {
    done: boolean;
    value: Feature | null;
  }

  interface Source {
    read(): Promise<ReadResult>;
  }

  export function open(
    shp: ArrayBuffer | string,
    dbf?: ArrayBuffer | string,
    options?: Record<string, unknown>,
  ): Promise<Source>;
}
