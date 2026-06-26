import {
  isHomogeneousPeriodicTarget,
  periodicTargetHash,
  validatePeriodicTarget,
  type PeriodicTarget
} from "../geometry/commonGeometry";
import type { CoherentMode } from "../physics/modes";

export type RigorousRcwaRequiredStage =
  | "RCWA-100"
  | "RCWA-200"
  | "RCWA-210"
  | "RCWA-220"
  | "RCWA-230"
  | "RCWA-240"
  | "RCWA-250"
  | "RCWA-300";

export type RigorousRcwaHandoff = {
  schema: "emmicro.maxwell.rigorousRcwaHandoff.v1";
  id: string;
  label: string;
  status: "scaffold-only" | "external-required";
  targetId: string;
  targetHash: string;
  incidentModeCount: number;
  harmonicTruncation: readonly [number, number];
  formulation: "vector-fourier-modal-validation-gated";
  implementedStages: RigorousRcwaRequiredStage[];
  blockedUntil: RigorousRcwaRequiredStage[];
  requiredOutputs: string[];
  forbiddenReuse: string[];
  warnings: string[];
};

export const rigorousRcwaRequiredOutputs = [
  "complex reflected E/H amplitude per diffraction order",
  "complex transmitted E/H amplitude per diffraction order",
  "propagating and evanescent order classification",
  "cross-polarized amplitudes",
  "stable multilayer S-matrix cascade",
  "near-field monitor samples",
  "harmonic and z-slice convergence metadata",
  "energy and boundary residuals"
] as const;

export const rigorousRcwaImplementedStages: RigorousRcwaRequiredStage[] = [
  "RCWA-100",
  "RCWA-200",
  "RCWA-210",
  "RCWA-220",
  "RCWA-230"
];

export const rigorousRcwaExternalGatedStages: RigorousRcwaRequiredStage[] = [
  "RCWA-240",
  "RCWA-250",
  "RCWA-300"
];

export function createRigorousRcwaHandoff(input: {
  id: string;
  label: string;
  target: PeriodicTarget;
  incidentModes?: readonly CoherentMode[];
  harmonicTruncation?: readonly [number, number];
}): RigorousRcwaHandoff {
  const warnings = validatePeriodicTarget(input.target);
  if (isHomogeneousPeriodicTarget(input.target)) {
    warnings.push("Periodic target is homogeneous; use planar TMM as the planar-limit oracle before RCWA.");
  }
  return {
    schema: "emmicro.maxwell.rigorousRcwaHandoff.v1",
    id: input.id,
    label: input.label,
    status: "external-required",
    targetId: input.target.id,
    targetHash: periodicTargetHash(input.target),
    incidentModeCount: input.incidentModes?.length ?? 0,
    harmonicTruncation: input.harmonicTruncation ?? [0, 0],
    formulation: "vector-fourier-modal-validation-gated",
    implementedStages: [...rigorousRcwaImplementedStages],
    blockedUntil: [...rigorousRcwaExternalGatedStages],
    requiredOutputs: [...rigorousRcwaRequiredOutputs],
    forbiddenReuse: [
      "Do not reuse rcwaPreview order weighting in the rigorous path.",
      "Do not return intensity-only diffraction orders.",
      "Do not compose patterned layers with unstable growing transfer matrices."
    ],
    warnings
  };
}

export function assertRigorousRcwaReady(handoff: RigorousRcwaHandoff): never {
  throw new Error(`${handoff.label} is ${handoff.status}; missing stages: ${handoff.blockedUntil.join(", ")}`);
}
