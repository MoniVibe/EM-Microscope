import { type OpticalPrescriptionSurface, physicalLensDecenterBoundary } from "./lensDecenterGuard";
import type { Vec3M } from "../../geometry/commonGeometry";
import { fnv1a64, stableStringify } from "../../scene/hashScene";

export type PrescriptionRay = {
  id: string;
  originM: Vec3M;
  direction: Vec3M;
  wavelengthM: number;
  mediumId: string;
  opticalPathLengthM?: number;
};

export type PrescriptionSurfaceHit = {
  surfaceId: string;
  pointM: Vec3M;
  localPointM: Vec3M;
  normalM: Vec3M;
  incidentDirection: Vec3M;
  outgoingDirection: Vec3M;
  distanceM: number;
  opticalPathIncrementM: number;
  interaction: "refracted" | "reflected-tir" | "missed-aperture";
};

export type SequentialPrescriptionTrace = {
  schema: "emmicro.optics.sequentialPrescriptionTrace.v1";
  id: string;
  label: string;
  status: "trace-computed" | "blocked";
  inputRayId: string;
  outputRay?: PrescriptionRay;
  hits: PrescriptionSurfaceHit[];
  warnings: string[];
  traceHash: string;
};

export function traceSequentialPrescription(input: {
  id: string;
  label: string;
  ray: PrescriptionRay;
  surfaces: readonly OpticalPrescriptionSurface[];
  materialIndices: Record<string, number>;
}): SequentialPrescriptionTrace {
  if (input.surfaces.length === 0) throw new Error("sequential prescription trace requires at least one surface");
  let ray: PrescriptionRay = {
    ...input.ray,
    direction: normalize3(input.ray.direction),
    opticalPathLengthM: input.ray.opticalPathLengthM ?? 0
  };
  const hits: PrescriptionSurfaceHit[] = [];
  const warnings = new Set<string>([
    "Sequential prescription tracing is a geometric ray scaffold; it does not yet compute full pupil OPD maps, Jones transport, PSF, or MTF."
  ]);
  if (input.surfaces.some((surface) => Math.hypot(surface.localPose.translationM[0], surface.localPose.translationM[1]) > 0)) {
    warnings.add(physicalLensDecenterBoundary);
  }

  for (const surface of input.surfaces) {
    const intersection = intersectSurface(ray, surface);
    if (!intersection) {
      warnings.add(`Ray missed surface ${surface.id}.`);
      break;
    }
    const n1 = materialIndexFor(ray.mediumId, input.materialIndices);
    const n2 = materialIndexFor(surface.materialAfterId, input.materialIndices);
    const refraction = refractOrReflect(ray.direction, intersection.normalM, n1, n2);
    const opticalPathIncrementM = intersection.distanceM * n1;
    const hit: PrescriptionSurfaceHit = {
      surfaceId: surface.id,
      pointM: intersection.pointM,
      localPointM: intersection.localPointM,
      normalM: intersection.normalM,
      incidentDirection: ray.direction,
      outgoingDirection: refraction.direction,
      distanceM: intersection.distanceM,
      opticalPathIncrementM,
      interaction: refraction.kind
    };
    hits.push(hit);
    if (intersection.apertureMissed) {
      warnings.add(`Ray intersects surface ${surface.id} outside the clear aperture.`);
      break;
    }
    ray = {
      id: `${ray.id}->${surface.id}`,
      originM: add3(intersection.pointM, scale3(refraction.direction, 1e-12)),
      direction: refraction.direction,
      wavelengthM: ray.wavelengthM,
      mediumId: refraction.kind === "refracted" ? surface.materialAfterId : ray.mediumId,
      opticalPathLengthM: (ray.opticalPathLengthM ?? 0) + opticalPathIncrementM
    };
  }

  const draft = {
    schema: "emmicro.optics.sequentialPrescriptionTrace.v1" as const,
    id: input.id,
    label: input.label,
    status: hits.length === input.surfaces.length ? "trace-computed" as const : "blocked" as const,
    inputRayId: input.ray.id,
    outputRay: hits.length > 0 ? ray : undefined,
    hits,
    warnings: Array.from(warnings).sort()
  };
  return {
    ...draft,
    traceHash: fnv1a64(stableStringify(draft))
  };
}

function intersectSurface(ray: PrescriptionRay, surface: OpticalPrescriptionSurface): {
  pointM: Vec3M;
  localPointM: Vec3M;
  normalM: Vec3M;
  distanceM: number;
  apertureMissed: boolean;
} | null {
  const localOrigin = worldPointToLocal(ray.originM, surface);
  const localDirection = worldDirectionToLocal(ray.direction, surface);
  const t = surface.radiusM === "plane"
    ? intersectLocalPlane(localOrigin, localDirection)
    : intersectLocalSphere(localOrigin, localDirection, surface.radiusM);
  if (t === null || t <= 1e-15) return null;
  const localPoint = add3(localOrigin, scale3(localDirection, t));
  const localNormal = surface.radiusM === "plane"
    ? [0, 0, -1] as Vec3M
    : normalize3(sub3(localPoint, [0, 0, surface.radiusM]));
  const point = localPointToWorld(localPoint, surface);
  const normal = normalize3(localDirectionToWorld(localNormal, surface));
  return {
    pointM: point,
    localPointM: localPoint,
    normalM: normal,
    distanceM: Math.hypot(point[0] - ray.originM[0], point[1] - ray.originM[1], point[2] - ray.originM[2]),
    apertureMissed: Math.hypot(localPoint[0], localPoint[1]) > surface.apertureRadiusM
  };
}

function intersectLocalPlane(origin: Vec3M, direction: Vec3M): number | null {
  if (Math.abs(direction[2]) < 1e-15) return null;
  return -origin[2] / direction[2];
}

function intersectLocalSphere(origin: Vec3M, direction: Vec3M, radiusM: number): number | null {
  const center: Vec3M = [0, 0, radiusM];
  const oc = sub3(origin, center);
  const b = 2 * dot3(oc, direction);
  const c = dot3(oc, oc) - radiusM * radiusM;
  const discriminant = b * b - 4 * c;
  if (discriminant < 0) return null;
  const root = Math.sqrt(discriminant);
  const t1 = (-b - root) / 2;
  const t2 = (-b + root) / 2;
  const candidates = [t1, t2].filter((value) => value > 1e-15).sort((a, bValue) => a - bValue);
  return candidates[0] ?? null;
}

function refractOrReflect(incidentInput: Vec3M, normalInput: Vec3M, n1: number, n2: number): { kind: "refracted" | "reflected-tir"; direction: Vec3M } {
  const incident = normalize3(incidentInput);
  let normal = normalize3(normalInput);
  if (dot3(incident, normal) > 0) normal = scale3(normal, -1);
  const eta = n1 / n2;
  const cosI = Math.min(1, Math.max(-1, -dot3(normal, incident)));
  const sin2T = eta * eta * (1 - cosI * cosI);
  if (sin2T > 1) {
    return { kind: "reflected-tir", direction: normalize3(add3(incident, scale3(normal, 2 * cosI))) };
  }
  return {
    kind: "refracted",
    direction: normalize3(add3(scale3(incident, eta), scale3(normal, eta * cosI - Math.sqrt(1 - sin2T))))
  };
}

function materialIndexFor(materialId: string, materialIndices: Record<string, number>): number {
  const index = materialIndices[materialId];
  if (index === undefined || index <= 0 || !Number.isFinite(index)) throw new Error(`missing positive refractive index for material ${materialId}`);
  return index;
}

function worldPointToLocal(point: Vec3M, surface: OpticalPrescriptionSurface): Vec3M {
  return rotateInverse(sub3(point, surface.localPose.translationM), surface.localPose.rotationRad);
}

function worldDirectionToLocal(direction: Vec3M, surface: OpticalPrescriptionSurface): Vec3M {
  return normalize3(rotateInverse(direction, surface.localPose.rotationRad));
}

function localPointToWorld(point: Vec3M, surface: OpticalPrescriptionSurface): Vec3M {
  return add3(rotateForward(point, surface.localPose.rotationRad), surface.localPose.translationM);
}

function localDirectionToWorld(direction: Vec3M, surface: OpticalPrescriptionSurface): Vec3M {
  return normalize3(rotateForward(direction, surface.localPose.rotationRad));
}

function rotateForward(value: Vec3M, rotationRad: Vec3M): Vec3M {
  return rotateZ(rotateY(rotateX(value, rotationRad[0]), rotationRad[1]), rotationRad[2]);
}

function rotateInverse(value: Vec3M, rotationRad: Vec3M): Vec3M {
  return rotateX(rotateY(rotateZ(value, -rotationRad[2]), -rotationRad[1]), -rotationRad[0]);
}

function rotateX(value: Vec3M, angle: number): Vec3M {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [value[0], c * value[1] - s * value[2], s * value[1] + c * value[2]];
}

function rotateY(value: Vec3M, angle: number): Vec3M {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c * value[0] + s * value[2], value[1], -s * value[0] + c * value[2]];
}

function rotateZ(value: Vec3M, angle: number): Vec3M {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c * value[0] - s * value[1], s * value[0] + c * value[1], value[2]];
}

function normalize3(value: Vec3M): Vec3M {
  const length = Math.hypot(value[0], value[1], value[2]);
  if (length <= 0 || !Number.isFinite(length)) throw new Error("cannot normalize zero or non-finite vector");
  return [value[0] / length, value[1] / length, value[2] / length];
}

function dot3(a: Vec3M, b: Vec3M): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function add3(a: Vec3M, b: Vec3M): Vec3M {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub3(a: Vec3M, b: Vec3M): Vec3M {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale3(a: Vec3M, scale: number): Vec3M {
  return [a[0] * scale, a[1] * scale, a[2] * scale];
}
