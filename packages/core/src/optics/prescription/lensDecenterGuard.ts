import type { Vec3M } from "../../geometry/commonGeometry";

export type RigidTransform = {
  translationM: Vec3M;
  rotationRad: Vec3M;
};

export type OpticalTolerance =
  | { kind: "surface-decenter"; surfaceId: string; dxM: number; dyM: number }
  | { kind: "surface-tilt"; surfaceId: string; tipRad: number; tiltRad: number }
  | { kind: "group-pose"; groupId: string; transform: RigidTransform }
  | { kind: "spacing-error"; surfaceId: string; deltaM: number }
  | { kind: "index-perturbation"; materialId: string; deltaN: number }
  | { kind: "surface-figure-error"; surfaceId: string; rmsM: number }
  | { kind: "sensor-tilt"; detectorId: string; tipRad: number; tiltRad: number };

export type OpticalPrescriptionSurface = {
  id: string;
  label: string;
  radiusM: number | "plane";
  conic?: number;
  thicknessToNextM?: number;
  materialAfterId: string;
  apertureRadiusM: number;
  localPose: RigidTransform;
};

export type LensPrescriptionHandoff = {
  schema: "emmicro.optics.lensPrescriptionHandoff.v1";
  id: string;
  label: string;
  status: "scaffold-only";
  surfaceCount: number;
  toleranceCount: number;
  toleranceKinds: OpticalTolerance["kind"][];
  requiredOutputs: string[];
  blockedUntil: string[];
  warnings: string[];
};

export const physicalLensDecenterBoundary =
  "Physical lens decenter requires surface or group coordinate-frame perturbations and ray-traced pupil/OPD/Jones output; final image translation or pupil shift alone is not a physical decenter model.";

export function createLensPrescriptionHandoff(input: {
  id: string;
  label: string;
  surfaces: OpticalPrescriptionSurface[];
  tolerances?: OpticalTolerance[];
}): LensPrescriptionHandoff {
  const warnings = validatePrescriptionSurfaces(input.surfaces);
  const tolerances = input.tolerances ?? [];
  if (tolerances.some((tolerance) => tolerance.kind === "surface-decenter" || tolerance.kind === "group-pose")) {
    warnings.push(physicalLensDecenterBoundary);
  }
  return {
    schema: "emmicro.optics.lensPrescriptionHandoff.v1",
    id: input.id,
    label: input.label,
    status: "scaffold-only",
    surfaceCount: input.surfaces.length,
    toleranceCount: tolerances.length,
    toleranceKinds: Array.from(new Set(tolerances.map((tolerance) => tolerance.kind))).sort(),
    requiredOutputs: [
      "geometric image location",
      "distortion and vignetting",
      "pupil-coordinate mapping",
      "field- and wavelength-dependent OPD",
      "amplitude apodization",
      "exit-pupil direction",
      "chief-ray and marginal-ray data",
      "polarization Jones pupil for Level D"
    ],
    blockedUntil: ["OPT-100", "OPT-200", "LENS-200", "LENS-300"],
    warnings
  };
}

export function assertPhysicalLensDecenterReady(handoff: LensPrescriptionHandoff): never {
  throw new Error(`${handoff.label} is ${handoff.status}; ${physicalLensDecenterBoundary}`);
}

function validatePrescriptionSurfaces(surfaces: OpticalPrescriptionSurface[]): string[] {
  const warnings: string[] = [];
  if (surfaces.length === 0) warnings.push("Optical prescription has no surfaces.");
  const ids = new Set<string>();
  for (const surface of surfaces) {
    if (ids.has(surface.id)) throw new Error(`duplicate optical surface id: ${surface.id}`);
    ids.add(surface.id);
    if (surface.apertureRadiusM <= 0 || !Number.isFinite(surface.apertureRadiusM)) throw new Error(`surface ${surface.id} apertureRadiusM must be positive`);
    if (surface.radiusM !== "plane" && !Number.isFinite(surface.radiusM)) throw new Error(`surface ${surface.id} radiusM must be finite or plane`);
  }
  return warnings;
}
