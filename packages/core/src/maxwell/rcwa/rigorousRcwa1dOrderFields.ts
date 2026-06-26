import type { PhysicsComplexVec3 } from "../../physics/fields";
import { poyntingFluxThroughNormal } from "../../physics/fields";
import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createFieldResidualArtifact,
  type FieldResidualArtifact
} from "../../validation/solverContracts";
import { cabs, cadd, cdiv, cmul, complex, cround, cscale, csqrt, csub, type Complex } from "../complex";
import { complexIndex, relativePermittivityFromIndex, type MaxwellMaterialSample } from "../materials";
import type { MaxwellPolarization } from "../planarTmm";
import { isPropagatingKz } from "./harmonics";
import { runRigorousRcwa1d, type RigorousRcwa1dOrder, type RigorousRcwa1dResult, type RigorousRcwa1dSpec } from "./rigorousRcwa1d";
import {
  runRigorousRcwa1dStack,
  type RigorousRcwa1dStackComputedResult,
  type RigorousRcwa1dStackOrder,
  type RigorousRcwa1dStackSpec
} from "./rigorousRcwa1dStack";

export type RigorousRcwa1dOrderField = {
  order: number;
  direction: "reflection" | "transmission";
  polarization: MaxwellPolarization;
  normalizedK: PhysicsComplexVec3;
  primaryAmplitude: Complex;
  electricField: PhysicsComplexVec3;
  magneticField: PhysicsComplexVec3;
  powerFlux: number;
  powerFraction: number;
  solverPowerFraction: number;
  propagating: boolean;
  transversalityResidual: number;
  powerFractionResidual: number;
};

export type RigorousRcwa1dOrderFieldsDiagnostic = {
  schema: "emmicro.maxwell.rcwa.rigorous1dOrderFieldsDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rigorous-rcwa-1d.order-fields.v0";
  sourceSolverVersion: RigorousRcwa1dResult["solverVersion"] | RigorousRcwa1dStackComputedResult["solverVersion"];
  sourceKind: "single-layer" | "stack";
  sourceResultHash: string;
  polarization: MaxwellPolarization;
  wavelengthM: number;
  periodM: number;
  harmonicCount: number;
  incidentPowerFlux: number;
  reflectedOrders: RigorousRcwa1dOrderField[];
  transmittedOrders: RigorousRcwa1dOrderField[];
  totals: {
    reflectedPower: number;
    transmittedPower: number;
    rawAbsorbance: number;
    energyBalanceResidual: number;
  };
  residuals: {
    maxOrderPowerFractionResidual: number;
    reflectedPowerResidual: number;
    transmittedPowerResidual: number;
    maxTransversalityResidual: number;
    sourceEnergyResidual: number;
  };
  warnings: string[];
  limitations: string[];
  resultHash: string;
};

export type RigorousRcwa1dOrderFieldsInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dSpec;
  result?: RigorousRcwa1dResult;
  tolerance?: number;
};

export type RigorousRcwa1dStackOrderFieldsInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dStackSpec;
  result?: RigorousRcwa1dStackComputedResult;
  tolerance?: number;
};

export type RigorousRcwa1dOrderFieldsResidualArtifactInput =
  | (RigorousRcwa1dOrderFieldsInput & { stack?: false })
  | (RigorousRcwa1dStackOrderFieldsInput & { stack: true });

export const rigorousRcwa1dOrderFieldsLimitations = [
  "This reconstructs exterior 1D reflected/transmitted complex E/H diffraction-order fields from the rigorous RCWA order amplitudes and exterior admittance convention.",
  "The 1D TE/TM contract has no cross-polarized components; full vector cross-polarized 2D order fields remain gated separately.",
  "Near fields inside patterned layers are not emitted by this exterior order-field diagnostic."
] as const;

export function diagnoseRigorousRcwa1dOrderFields(input: RigorousRcwa1dOrderFieldsInput): RigorousRcwa1dOrderFieldsDiagnostic {
  const result = input.result ?? runRigorousRcwa1d(input.spec);
  return diagnoseOrderFields({
    id: input.id,
    label: input.label,
    sourceKind: "single-layer",
    sourceResult: result,
    polarization: input.spec.polarization,
    wavelengthM: input.spec.wavelengthM,
    periodM: input.spec.periodM,
    harmonicCount: input.spec.harmonicCount,
    superstrate: input.spec.superstrate,
    substrate: input.spec.substrate,
    tolerance: input.tolerance ?? input.spec.tolerance ?? 1e-9
  });
}

export function diagnoseRigorousRcwa1dStackOrderFields(input: RigorousRcwa1dStackOrderFieldsInput): RigorousRcwa1dOrderFieldsDiagnostic {
  const result = input.result ?? requireComputedStack(runRigorousRcwa1dStack(input.spec));
  return diagnoseOrderFields({
    id: input.id,
    label: input.label,
    sourceKind: "stack",
    sourceResult: result,
    polarization: input.spec.polarization,
    wavelengthM: input.spec.wavelengthM,
    periodM: input.spec.periodM,
    harmonicCount: input.spec.harmonicCount,
    superstrate: input.spec.superstrate,
    substrate: input.spec.substrate,
    tolerance: input.tolerance ?? input.spec.tolerance ?? 1e-9
  });
}

export function createRigorousRcwa1dOrderFieldsResidualArtifact(input: RigorousRcwa1dOrderFieldsResidualArtifactInput): FieldResidualArtifact {
  const diagnostic = input.stack
    ? diagnoseRigorousRcwa1dStackOrderFields(input)
    : diagnoseRigorousRcwa1dOrderFields(input);
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "flux-balance",
    metrics: [
      {
        id: "rcwa-1d-order-field-power-residual",
        label: "1D RCWA order-field power residual",
        value: diagnostic.residuals.maxOrderPowerFractionResidual,
        tolerance,
        unit: "fraction"
      },
      {
        id: "rcwa-1d-order-field-reflectance-residual",
        label: "1D RCWA order-field reflected-power residual",
        value: diagnostic.residuals.reflectedPowerResidual,
        tolerance,
        unit: "fraction"
      },
      {
        id: "rcwa-1d-order-field-transmittance-residual",
        label: "1D RCWA order-field transmitted-power residual",
        value: diagnostic.residuals.transmittedPowerResidual,
        tolerance,
        unit: "fraction"
      },
      {
        id: "rcwa-1d-order-field-transversality-residual",
        label: "1D RCWA order-field transversality residual",
        value: diagnostic.residuals.maxTransversalityResidual,
        tolerance,
        unit: "normalized"
      }
    ],
    diagnostics: [diagnosticsFor(diagnostic)],
    warnings: diagnostic.warnings
  });
}

function diagnoseOrderFields(input: {
  id: string;
  label: string;
  sourceKind: "single-layer" | "stack";
  sourceResult: RigorousRcwa1dResult | RigorousRcwa1dStackComputedResult;
  polarization: MaxwellPolarization;
  wavelengthM: number;
  periodM: number;
  harmonicCount: number;
  superstrate: MaxwellMaterialSample;
  substrate: MaxwellMaterialSample;
  tolerance: number;
}): RigorousRcwa1dOrderFieldsDiagnostic {
  const zeroOrder = input.sourceResult.orders.find((order) => order.order === 0);
  if (!zeroOrder) throw new Error("1D RCWA order-field reconstruction requires a zero diffraction order");
  const incidentPowerFlux = Math.max(1e-15, Math.abs(planeWaveFieldFor({
    direction: "transmission",
    polarization: input.polarization,
    material: input.superstrate,
    normalizedKx: zeroOrder.normalizedKx,
    amplitude: complex(1)
  }).powerFlux));
  const reflectedOrders = input.sourceResult.orders.map((order) => orderFieldFor({
    order,
    direction: "reflection",
    polarization: input.polarization,
    material: input.superstrate,
    amplitude: order.reflectedAmplitude,
    solverPowerFraction: order.reflectedPower,
    incidentPowerFlux
  }));
  const transmittedOrders = input.sourceResult.orders.map((order) => orderFieldFor({
    order,
    direction: "transmission",
    polarization: input.polarization,
    material: input.substrate,
    amplitude: order.transmittedAmplitude,
    solverPowerFraction: order.transmittedPower,
    incidentPowerFlux
  }));
  const reflectedPower = reflectedOrders.reduce((sum, order) => sum + order.powerFraction, 0);
  const transmittedPower = transmittedOrders.reduce((sum, order) => sum + order.powerFraction, 0);
  const rawAbsorbance = 1 - reflectedPower - transmittedPower;
  const residuals = {
    maxOrderPowerFractionResidual: Math.max(
      ...reflectedOrders.map((order) => order.powerFractionResidual),
      ...transmittedOrders.map((order) => order.powerFractionResidual)
    ),
    reflectedPowerResidual: Math.abs(reflectedPower - input.sourceResult.totalReflectance),
    transmittedPowerResidual: Math.abs(transmittedPower - input.sourceResult.totalTransmittance),
    maxTransversalityResidual: Math.max(
      ...reflectedOrders.map((order) => order.transversalityResidual),
      ...transmittedOrders.map((order) => order.transversalityResidual)
    ),
    sourceEnergyResidual: input.sourceResult.energyBalanceError
  };
  const residualWarningList = residualWarnings(residuals, input.tolerance);
  const warnings = [
    ...input.sourceResult.warnings.map((warning) => `${warning.code}: ${warning.message}`),
    ...residualWarningList
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.rigorous1dOrderFieldsDiagnostic.v1" as const,
    id: input.id,
    label: input.label,
    status: residualWarningList.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rigorous-rcwa-1d.order-fields.v0" as const,
    sourceSolverVersion: input.sourceResult.solverVersion,
    sourceKind: input.sourceKind,
    sourceResultHash: input.sourceResult.resultHash,
    polarization: input.polarization,
    wavelengthM: input.wavelengthM,
    periodM: input.periodM,
    harmonicCount: input.harmonicCount,
    incidentPowerFlux,
    reflectedOrders,
    transmittedOrders,
    totals: {
      reflectedPower,
      transmittedPower,
      rawAbsorbance,
      energyBalanceResidual: Math.abs(reflectedPower + transmittedPower + Math.max(0, rawAbsorbance) - 1)
    },
    residuals,
    warnings,
    limitations: [...rigorousRcwa1dOrderFieldsLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      incidentPowerFlux: round(draft.incidentPowerFlux),
      reflectedOrders: draft.reflectedOrders.map(roundOrder),
      transmittedOrders: draft.transmittedOrders.map(roundOrder),
      totals: roundTotals(draft.totals),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function orderFieldFor(input: {
  order: RigorousRcwa1dOrder | RigorousRcwa1dStackOrder;
  direction: "reflection" | "transmission";
  polarization: MaxwellPolarization;
  material: MaxwellMaterialSample;
  amplitude: Complex;
  solverPowerFraction: number;
  incidentPowerFlux: number;
}): RigorousRcwa1dOrderField {
  const wave = planeWaveFieldFor({
    direction: input.direction,
    polarization: input.polarization,
    material: input.material,
    normalizedKx: input.order.normalizedKx,
    amplitude: input.amplitude
  });
  const powerFraction = wave.propagating ? Math.abs(wave.powerFlux) / input.incidentPowerFlux : 0;
  const maxTransversalityResidual = Math.max(
    transversalityResidual(wave.normalizedK, wave.electricField),
    transversalityResidual(wave.normalizedK, wave.magneticField)
  );
  return {
    order: input.order.order,
    direction: input.direction,
    polarization: input.polarization,
    normalizedK: wave.normalizedK,
    primaryAmplitude: input.amplitude,
    electricField: wave.electricField,
    magneticField: wave.magneticField,
    powerFlux: wave.powerFlux,
    powerFraction,
    solverPowerFraction: input.solverPowerFraction,
    propagating: wave.propagating,
    transversalityResidual: maxTransversalityResidual,
    powerFractionResidual: Math.abs(powerFraction - input.solverPowerFraction)
  };
}

function planeWaveFieldFor(input: {
  direction: "reflection" | "transmission";
  polarization: MaxwellPolarization;
  material: MaxwellMaterialSample;
  normalizedKx: number;
  amplitude: Complex;
}): {
  normalizedK: PhysicsComplexVec3;
  electricField: PhysicsComplexVec3;
  magneticField: PhysicsComplexVec3;
  powerFlux: number;
  propagating: boolean;
} {
  const directionSign = input.direction === "reflection" ? -1 : 1;
  const kzMagnitude = normalizedKzForMaterial(input.material, input.normalizedKx);
  const signedKz = cscale(kzMagnitude, directionSign);
  const normalizedK: PhysicsComplexVec3 = [complex(input.normalizedKx), complex(0), signedKz];
  const fields = input.polarization === "TE"
    ? teFields(input.normalizedKx, signedKz, input.amplitude)
    : tmFields(input.material, input.normalizedKx, signedKz, input.amplitude);
  return {
    normalizedK,
    ...fields,
    powerFlux: poyntingFluxThroughNormal(fields.electricField, fields.magneticField, [0, 0, 1]),
    propagating: isPropagatingKz(kzMagnitude)
  };
}

function teFields(normalizedKx: number, signedKz: Complex, amplitude: Complex): { electricField: PhysicsComplexVec3; magneticField: PhysicsComplexVec3 } {
  return {
    electricField: [complex(0), amplitude, complex(0)],
    magneticField: [
      cscale(cmul(signedKz, amplitude), -1),
      complex(0),
      cscale(amplitude, normalizedKx)
    ]
  };
}

function tmFields(
  material: MaxwellMaterialSample,
  normalizedKx: number,
  signedKz: Complex,
  amplitude: Complex
): { electricField: PhysicsComplexVec3; magneticField: PhysicsComplexVec3 } {
  const epsilon = relativePermittivityFromIndex(material.refractiveIndex);
  return {
    electricField: [
      cmul(cdiv(signedKz, epsilon), amplitude),
      complex(0),
      cscale(cdiv(amplitude, epsilon), -normalizedKx)
    ],
    magneticField: [complex(0), amplitude, complex(0)]
  };
}

function normalizedKzForMaterial(material: MaxwellMaterialSample, normalizedKx: number): Complex {
  const index = complexIndex(material);
  const propagationIndex = complex(index.re, Math.abs(index.im));
  let value = csqrt(csub(cmul(propagationIndex, propagationIndex), complex(normalizedKx * normalizedKx)));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) value = cscale(value, -1);
  return value;
}

function transversalityResidual(k: PhysicsComplexVec3, field: PhysicsComplexVec3): number {
  return cabs(cadd(cadd(cmul(k[0], field[0]), cmul(k[1], field[1])), cmul(k[2], field[2])));
}

function residualWarnings(residuals: RigorousRcwa1dOrderFieldsDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.maxOrderPowerFractionResidual > tolerance) warnings.push(`1D order-field power residual ${residuals.maxOrderPowerFractionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.reflectedPowerResidual > tolerance) warnings.push(`1D order-field reflected-power residual ${residuals.reflectedPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.transmittedPowerResidual > tolerance) warnings.push(`1D order-field transmitted-power residual ${residuals.transmittedPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxTransversalityResidual > tolerance) warnings.push(`1D order-field transversality residual ${residuals.maxTransversalityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function diagnosticsFor(diagnostic: RigorousRcwa1dOrderFieldsDiagnostic) {
  const truncationOrder = Math.floor(diagnostic.harmonicCount / 2);
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: diagnostic.totals.energyBalanceResidual,
    boundaryResidual: diagnostic.residuals.maxTransversalityResidual,
    harmonicTruncation: [-truncationOrder, truncationOrder],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function requireComputedStack(result: ReturnType<typeof runRigorousRcwa1dStack>): RigorousRcwa1dStackComputedResult {
  if (result.status === "blocked") throw new Error(`1D RCWA stack order-field reconstruction requires a computed stack: ${result.blockers.join("; ")}`);
  return result;
}

function roundOrder(order: RigorousRcwa1dOrderField): RigorousRcwa1dOrderField {
  return {
    ...order,
    normalizedK: roundComplexVec3(order.normalizedK),
    primaryAmplitude: cround(order.primaryAmplitude),
    electricField: roundComplexVec3(order.electricField),
    magneticField: roundComplexVec3(order.magneticField),
    powerFlux: round(order.powerFlux),
    powerFraction: round(order.powerFraction),
    solverPowerFraction: round(order.solverPowerFraction),
    transversalityResidual: round(order.transversalityResidual),
    powerFractionResidual: round(order.powerFractionResidual)
  };
}

function roundComplexVec3(value: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cround(value[0]), cround(value[1]), cround(value[2])];
}

function roundTotals(totals: RigorousRcwa1dOrderFieldsDiagnostic["totals"]): RigorousRcwa1dOrderFieldsDiagnostic["totals"] {
  return {
    reflectedPower: round(totals.reflectedPower),
    transmittedPower: round(totals.transmittedPower),
    rawAbsorbance: round(totals.rawAbsorbance),
    energyBalanceResidual: round(totals.energyBalanceResidual)
  };
}

function roundResiduals(residuals: RigorousRcwa1dOrderFieldsDiagnostic["residuals"]): RigorousRcwa1dOrderFieldsDiagnostic["residuals"] {
  return {
    maxOrderPowerFractionResidual: round(residuals.maxOrderPowerFractionResidual),
    reflectedPowerResidual: round(residuals.reflectedPowerResidual),
    transmittedPowerResidual: round(residuals.transmittedPowerResidual),
    maxTransversalityResidual: round(residuals.maxTransversalityResidual),
    sourceEnergyResidual: round(residuals.sourceEnergyResidual)
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
