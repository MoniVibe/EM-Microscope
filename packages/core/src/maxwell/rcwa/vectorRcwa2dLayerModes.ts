import type { PhysicsComplexVec3 } from "../../physics/fields";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cadd, cdiv, cmul, complex, cround, cscale, csqrt, csub, type Complex } from "../complex";
import { complexIndex, type MaxwellMaterialSample } from "../materials";
import {
  createRectangularHarmonicLattice2D,
  isPropagatingKz2D,
  normalizedTransverseWavevectors2D,
  type RcwaHarmonicLattice2D
} from "./harmonics2d";

export type VectorRcwa2dHomogeneousLayerMode = {
  harmonicIndex: number;
  m: number;
  n: number;
  polarization: "s" | "p";
  normalizedKx: number;
  normalizedKy: number;
  normalizedKz: Complex;
  eigenvalue: Complex;
  electricField: PhysicsComplexVec3;
  magneticField: PhysicsComplexVec3;
  modalAdmittance: Complex;
  propagating: boolean;
  transversalityResidual: number;
};

export type VectorRcwa2dHomogeneousLayerModesSpec = {
  id: string;
  label: string;
  wavelengthM: number;
  periodXM: number;
  periodYM: number;
  thetaRad: number;
  phiRad: number;
  harmonicCountX: number;
  harmonicCountY?: number;
  incidentMedium: MaxwellMaterialSample;
  layerMaterial: MaxwellMaterialSample;
};

export type VectorRcwa2dHomogeneousLayerModes = {
  schema: "emmicro.maxwell.rcwa.vector2dHomogeneousLayerModes.v1";
  id: string;
  label: string;
  status: "computed";
  solverVersion: "emmicro.rcwa-2d.homogeneous-vector-modes.v0";
  method: "analytic-homogeneous-isotropic-vector-modes";
  wavelengthM: number;
  periodXM: number;
  periodYM: number;
  thetaRad: number;
  phiRad: number;
  lattice: RcwaHarmonicLattice2D;
  scalarModeCount: number;
  vectorModeCount: number;
  modes: VectorRcwa2dHomogeneousLayerMode[];
  maxTransversalityResidual: number;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dHomogeneousLayerModeLimitations = [
  "This is the analytic homogeneous-isotropic 2D vector RCWA layer-mode reference.",
  "It provides two s/p vector modes per 2D harmonic and validates k dot E transversality.",
  "Patterned 2D Fourier-modal eigensolving, anisotropy, Li factorization validation, and stable patterned S-matrix construction remain gated."
] as const;

export function solveHomogeneousVectorRcwa2dLayerModes(spec: VectorRcwa2dHomogeneousLayerModesSpec): VectorRcwa2dHomogeneousLayerModes {
  validateSpec(spec);
  const lattice = createRectangularHarmonicLattice2D({
    countX: spec.harmonicCountX,
    countY: spec.harmonicCountY ?? spec.harmonicCountX
  });
  const transverse = normalizedTransverseWavevectors2D({
    lattice,
    wavelengthM: spec.wavelengthM,
    periodXM: spec.periodXM,
    periodYM: spec.periodYM,
    incidentIndex: spec.incidentMedium.refractiveIndex.n,
    thetaRad: spec.thetaRad,
    phiRad: spec.phiRad
  });
  const layerIndex = propagationIndex(spec.layerMaterial);
  const epsilon = cmul(layerIndex, layerIndex);
  const modes = transverse.flatMap((wavevector, harmonicIndex) => {
    const q = outgoingNormalizedKz(layerIndex, wavevector.normalizedKx, wavevector.normalizedKy);
    const eigenvalue = cmul(q, q);
    const sElectric = sElectricField(wavevector.normalizedKx, wavevector.normalizedKy);
    const pElectric = pElectricField(wavevector.normalizedKx, wavevector.normalizedKy, q, layerIndex);
    return [
      modeFor({
        harmonicIndex,
        m: wavevector.mx,
        n: wavevector.my,
        polarization: "s",
        normalizedKx: wavevector.normalizedKx,
        normalizedKy: wavevector.normalizedKy,
        normalizedKz: q,
        eigenvalue,
        electricField: sElectric,
        magneticField: magneticFieldFor(wavevector.normalizedKx, wavevector.normalizedKy, q, sElectric),
        modalAdmittance: q
      }),
      modeFor({
        harmonicIndex,
        m: wavevector.mx,
        n: wavevector.my,
        polarization: "p",
        normalizedKx: wavevector.normalizedKx,
        normalizedKy: wavevector.normalizedKy,
        normalizedKz: q,
        eigenvalue,
        electricField: pElectric,
        magneticField: magneticFieldFor(wavevector.normalizedKx, wavevector.normalizedKy, q, pElectric),
        modalAdmittance: cdiv(q, epsilon)
      })
    ];
  });
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dHomogeneousLayerModes.v1" as const,
    id: spec.id,
    label: spec.label,
    status: "computed" as const,
    solverVersion: "emmicro.rcwa-2d.homogeneous-vector-modes.v0" as const,
    method: "analytic-homogeneous-isotropic-vector-modes" as const,
    wavelengthM: spec.wavelengthM,
    periodXM: spec.periodXM,
    periodYM: spec.periodYM,
    thetaRad: spec.thetaRad,
    phiRad: spec.phiRad,
    lattice,
    scalarModeCount: lattice.count,
    vectorModeCount: modes.length,
    modes,
    maxTransversalityResidual: Math.max(...modes.map((mode) => mode.transversalityResidual)),
    limitations: [...vectorRcwa2dHomogeneousLayerModeLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      modes: draft.modes.map(roundMode),
      maxTransversalityResidual: round(draft.maxTransversalityResidual)
    }))
  };
}

function modeFor(input: Omit<VectorRcwa2dHomogeneousLayerMode, "propagating" | "transversalityResidual">): VectorRcwa2dHomogeneousLayerMode {
  return {
    ...input,
    propagating: isPropagatingKz2D(input.normalizedKz),
    transversalityResidual: transversalityResidual(input.normalizedKx, input.normalizedKy, input.normalizedKz, input.electricField)
  };
}

function sElectricField(normalizedKx: number, normalizedKy: number): PhysicsComplexVec3 {
  const transverse = Math.hypot(normalizedKx, normalizedKy);
  if (transverse <= 1e-14) return [complex(0), complex(1), complex(0)];
  return [
    complex(-normalizedKy / transverse),
    complex(normalizedKx / transverse),
    complex(0)
  ];
}

function pElectricField(normalizedKx: number, normalizedKy: number, normalizedKz: Complex, index: Complex): PhysicsComplexVec3 {
  const transverse = Math.hypot(normalizedKx, normalizedKy);
  if (transverse <= 1e-14) return [cdiv(normalizedKz, index), complex(0), complex(0)];
  return [
    cdiv(cscale(normalizedKz, normalizedKx / transverse), index),
    cdiv(cscale(normalizedKz, normalizedKy / transverse), index),
    cdiv(complex(-transverse), index)
  ];
}

function magneticFieldFor(normalizedKx: number, normalizedKy: number, normalizedKz: Complex, electricField: PhysicsComplexVec3): PhysicsComplexVec3 {
  const k: PhysicsComplexVec3 = [complex(normalizedKx), complex(normalizedKy), normalizedKz];
  return crossComplexVec3(k, electricField);
}

function crossComplexVec3(a: PhysicsComplexVec3, b: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [
    csub(cmul(a[1], b[2]), cmul(a[2], b[1])),
    csub(cmul(a[2], b[0]), cmul(a[0], b[2])),
    csub(cmul(a[0], b[1]), cmul(a[1], b[0]))
  ];
}

function transversalityResidual(normalizedKx: number, normalizedKy: number, normalizedKz: Complex, electricField: PhysicsComplexVec3): number {
  const dot = cadd(
    cadd(cscale(electricField[0], normalizedKx), cscale(electricField[1], normalizedKy)),
    cmul(normalizedKz, electricField[2])
  );
  return cabs(dot);
}

function outgoingNormalizedKz(index: Complex, normalizedKx: number, normalizedKy: number): Complex {
  let value = csqrt(csub(cmul(index, index), complex(normalizedKx * normalizedKx + normalizedKy * normalizedKy)));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) value = cscale(value, -1);
  return value;
}

function propagationIndex(material: MaxwellMaterialSample): Complex {
  const index = complexIndex(material);
  return complex(index.re, Math.abs(index.im));
}

function validateSpec(spec: VectorRcwa2dHomogeneousLayerModesSpec): void {
  if (spec.wavelengthM <= 0 || !Number.isFinite(spec.wavelengthM)) throw new Error("2D homogeneous vector modes wavelengthM must be positive");
  if (spec.periodXM <= 0 || !Number.isFinite(spec.periodXM)) throw new Error("2D homogeneous vector modes periodXM must be positive");
  if (spec.periodYM <= 0 || !Number.isFinite(spec.periodYM)) throw new Error("2D homogeneous vector modes periodYM must be positive");
  if (!Number.isFinite(spec.thetaRad) || Math.abs(spec.thetaRad) >= Math.PI / 2) throw new Error("2D homogeneous vector modes thetaRad must be finite and below grazing");
  if (!Number.isFinite(spec.phiRad)) throw new Error("2D homogeneous vector modes phiRad must be finite");
}

function roundMode(mode: VectorRcwa2dHomogeneousLayerMode): VectorRcwa2dHomogeneousLayerMode {
  return {
    ...mode,
    normalizedKx: round(mode.normalizedKx),
    normalizedKy: round(mode.normalizedKy),
    normalizedKz: cround(mode.normalizedKz),
    eigenvalue: cround(mode.eigenvalue),
    electricField: roundComplexVec3(mode.electricField),
    magneticField: roundComplexVec3(mode.magneticField),
    modalAdmittance: cround(mode.modalAdmittance),
    transversalityResidual: round(mode.transversalityResidual)
  };
}

function roundComplexVec3(value: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cround(value[0]), cround(value[1]), cround(value[2])];
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
