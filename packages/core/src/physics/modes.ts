import type { PhysicsConventions, PhysicsFieldNormalization } from "./conventions";
import { canonicalPhysicsConventions } from "./conventions";
import type { PhysicsComplexVec3, PhysicsVec3 } from "./fields";

export type PhysicsSolverKind = "planar-tmm" | "rigorous-rcwa" | "fdtd" | "heuristic-preview" | "scalar-optics";

export type CoherentMode = {
  id: string;
  wavelengthM: number;
  weight: number;
  normalization: PhysicsFieldNormalization;
  referencePlaneId: string;
  kHat: PhysicsVec3;
  electricField: PhysicsComplexVec3;
  magneticField?: PhysicsComplexVec3;
  statisticalModeIndex: number;
};

export type DiffractionOrderAmplitude = {
  m: number;
  n: number;
  k: PhysicsComplexVec3;
  electricField: PhysicsComplexVec3;
  magneticField: PhysicsComplexVec3;
  propagating: boolean;
  direction: "reflection" | "transmission";
  powerFraction: number;
  basis: "cartesian";
  approximation?: string;
};

export type ComplexFieldMonitorSample = {
  id: string;
  positionM: PhysicsVec3;
  electricField: PhysicsComplexVec3;
  magneticField: PhysicsComplexVec3;
  normal?: PhysicsVec3;
  normalizedFlux?: number;
  materialId?: string;
};

export type SolverDiagnostics = {
  solverKind: PhysicsSolverKind;
  solverVersion: string;
  energyResidual?: number;
  convergenceEstimate?: number;
  boundaryResidual?: number;
  harmonicTruncation?: readonly [number, number];
  spatialResolutionM?: number;
  warnings: string[];
  approximationLabels: string[];
};

export type ModalScatteringResult = {
  schema: "emmicro.physics.modalScattering.v1";
  id: string;
  label: string;
  conventions: PhysicsConventions;
  incidentModes: CoherentMode[];
  reflectedOrders: DiffractionOrderAmplitude[];
  transmittedOrders: DiffractionOrderAmplitude[];
  diagnostics: SolverDiagnostics;
  sourceResultHash?: string;
};

export function createSolverDiagnostics(input: Partial<SolverDiagnostics> & Pick<SolverDiagnostics, "solverKind" | "solverVersion">): SolverDiagnostics {
  return {
    solverKind: input.solverKind,
    solverVersion: input.solverVersion,
    energyResidual: input.energyResidual,
    convergenceEstimate: input.convergenceEstimate,
    boundaryResidual: input.boundaryResidual,
    harmonicTruncation: input.harmonicTruncation,
    spatialResolutionM: input.spatialResolutionM,
    warnings: [...(input.warnings ?? [])],
    approximationLabels: [...(input.approximationLabels ?? [])]
  };
}

export function createModalScatteringResult(input: Omit<ModalScatteringResult, "schema" | "conventions"> & Partial<Pick<ModalScatteringResult, "conventions">>): ModalScatteringResult {
  return {
    schema: "emmicro.physics.modalScattering.v1",
    conventions: input.conventions ?? canonicalPhysicsConventions,
    id: input.id,
    label: input.label,
    incidentModes: input.incidentModes,
    reflectedOrders: input.reflectedOrders,
    transmittedOrders: input.transmittedOrders,
    diagnostics: input.diagnostics,
    sourceResultHash: input.sourceResultHash
  };
}

export function totalPropagatingPower(orders: readonly DiffractionOrderAmplitude[]): number {
  return orders.reduce((sum, order) => sum + (order.propagating ? order.powerFraction : 0), 0);
}

export function modalEnergyResidual(result: Pick<ModalScatteringResult, "reflectedOrders" | "transmittedOrders">, absorbance = 0): number {
  return Math.abs(totalPropagatingPower(result.reflectedOrders) + totalPropagatingPower(result.transmittedOrders) + absorbance - 1);
}

export function assertNoIntensityOnlyDiffractionOrders(result: ModalScatteringResult): void {
  for (const order of [...result.reflectedOrders, ...result.transmittedOrders]) {
    if (!order.electricField || !order.magneticField) throw new Error(`diffraction order ${order.m},${order.n} is missing complex E/H fields`);
  }
}
