import { fnv1a64, stableStringify } from "../scene/hashScene";

export type Vec2M = readonly [number, number];
export type Vec3M = readonly [number, number, number];

export type GeometryMaterialRef = {
  materialId: string;
  role?: "background" | "feature" | "substrate" | "superstrate";
};

export type RectangleShape = {
  kind: "rectangle";
  id: string;
  materialId: string;
  centerM: Vec2M;
  sizeM: Vec2M;
  rotationRad?: number;
  priority?: number;
};

export type CircleShape = {
  kind: "circle";
  id: string;
  materialId: string;
  centerM: Vec2M;
  radiusM: number;
  priority?: number;
};

export type EllipseShape = {
  kind: "ellipse";
  id: string;
  materialId: string;
  centerM: Vec2M;
  radiusM: Vec2M;
  rotationRad?: number;
  priority?: number;
};

export type PolygonShape = {
  kind: "polygon";
  id: string;
  materialId: string;
  verticesM: Vec2M[];
  priority?: number;
};

export type RasterMaskShape = {
  kind: "raster-mask";
  id: string;
  materialId: string;
  width: number;
  height: number;
  pitchM: Vec2M;
  originM: Vec2M;
  occupancy: readonly number[];
  priority?: number;
};

export type Shape2D = RectangleShape | CircleShape | EllipseShape | PolygonShape | RasterMaskShape;

export type SidewallProfile =
  | { kind: "vertical" }
  | { kind: "linear-sidewall"; topScale: number; bottomScale: number; sliceCount: number }
  | { kind: "explicit-slices"; zBreaksM: number[] };

export type PatternedLayer = {
  id: string;
  label: string;
  thicknessM: number;
  backgroundMaterialId: string;
  shapes: Shape2D[];
  zProfile?: SidewallProfile;
};

export type PeriodicTarget = {
  schema: "emmicro.geometry.periodicTarget.v1";
  id: string;
  label: string;
  latticeA1M: Vec2M;
  latticeA2M: Vec2M;
  superstrateMaterialId: string;
  substrateMaterialId: string;
  layers: PatternedLayer[];
};

export type FiniteGeometryObject =
  | { kind: "box"; id: string; materialId: string; centerM: Vec3M; sizeM: Vec3M; rotationRad?: Vec3M }
  | { kind: "sphere"; id: string; materialId: string; centerM: Vec3M; radiusM: number }
  | { kind: "extruded-shape"; id: string; materialId: string; shape: Shape2D; zCenterM: number; thicknessM: number };

export type FiniteTarget = {
  schema: "emmicro.geometry.finiteTarget.v1";
  id: string;
  label: string;
  backgroundMaterialId: string;
  domainSizeM: Vec3M;
  objects: FiniteGeometryObject[];
};

export function reciprocalLattice2D(a1: Vec2M, a2: Vec2M): { b1: Vec2M; b2: Vec2M; areaM2: number } {
  const area = a1[0] * a2[1] - a1[1] * a2[0];
  if (!Number.isFinite(area) || Math.abs(area) <= 1e-30) throw new Error("periodic lattice vectors must span a nonzero area");
  const scale = (2 * Math.PI) / area;
  return {
    b1: [scale * a2[1], -scale * a2[0]],
    b2: [-scale * a1[1], scale * a1[0]],
    areaM2: Math.abs(area)
  };
}

export function validatePeriodicTarget(target: PeriodicTarget): string[] {
  const warnings: string[] = [];
  reciprocalLattice2D(target.latticeA1M, target.latticeA2M);
  if (target.layers.length === 0) warnings.push("Periodic target has no layers; this is a bare interface.");
  for (const layer of target.layers) {
    if (!Number.isFinite(layer.thicknessM) || layer.thicknessM <= 0) throw new Error(`patterned layer ${layer.id} thicknessM must be positive`);
    if (layer.shapes.length === 0) warnings.push(`Patterned layer ${layer.id} has no shapes and is effectively homogeneous.`);
    for (const shape of layer.shapes) validateShape(shape);
    if (layer.zProfile?.kind === "linear-sidewall" && layer.zProfile.sliceCount < 1) throw new Error(`layer ${layer.id} sidewall sliceCount must be positive`);
  }
  return warnings;
}

export function periodicTargetHash(target: PeriodicTarget): string {
  validatePeriodicTarget(target);
  return fnv1a64(stableStringify(target));
}

export function periodicTargetMaterialIds(target: PeriodicTarget): string[] {
  return Array.from(new Set([
    target.superstrateMaterialId,
    target.substrateMaterialId,
    ...target.layers.flatMap((layer) => [layer.backgroundMaterialId, ...layer.shapes.map((shape) => shape.materialId)])
  ])).sort();
}

export function isHomogeneousPeriodicTarget(target: PeriodicTarget): boolean {
  return target.layers.every((layer) => layer.shapes.length === 0 || layer.shapes.every((shape) => shape.materialId === layer.backgroundMaterialId));
}

function validateShape(shape: Shape2D): void {
  if (!shape.id || !shape.materialId) throw new Error("shape id and materialId are required");
  if (shape.kind === "rectangle" && (shape.sizeM[0] <= 0 || shape.sizeM[1] <= 0)) throw new Error(`rectangle ${shape.id} size must be positive`);
  if (shape.kind === "circle" && shape.radiusM <= 0) throw new Error(`circle ${shape.id} radius must be positive`);
  if (shape.kind === "ellipse" && (shape.radiusM[0] <= 0 || shape.radiusM[1] <= 0)) throw new Error(`ellipse ${shape.id} radii must be positive`);
  if (shape.kind === "polygon" && shape.verticesM.length < 3) throw new Error(`polygon ${shape.id} needs at least three vertices`);
  if (shape.kind === "raster-mask") {
    if (shape.width <= 0 || shape.height <= 0) throw new Error(`raster mask ${shape.id} dimensions must be positive`);
    if (shape.occupancy.length !== shape.width * shape.height) throw new Error(`raster mask ${shape.id} occupancy length does not match dimensions`);
  }
}
