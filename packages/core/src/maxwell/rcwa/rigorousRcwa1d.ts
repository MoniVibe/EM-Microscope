import { fnv1a64, stableStringify } from "../../scene/hashScene";
import type { SolverWarning } from "../../solvers/Solver";
import { cabs, cabs2, cadd, cmul, complex, cdiv, cround, cscale, csqrt, csub, type Complex } from "../complex";
import { relativePermittivityFromIndex, type MaxwellMaterialSample } from "../materials";
import { runPlanarTmm, type MaxwellPolarization } from "../planarTmm";
import { binaryLamellarConvolutionMatrix, binaryLamellarInversePermittivityConvolutionMatrix } from "./fourierConvolution";
import { createOddHarmonicSet, isPropagatingKz, normalizedKxForOrders, normalizedKz } from "./harmonics";
import { solveTeLayerEigenmodes, solveTmLayerEigenmodes, type RcwaLayerEigenmodes } from "./layerEigenmodes";
import { complexExpI, solveComplexLinearSystem, zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import { createZeroScatteringMatrix, type RcwaScatteringMatrix } from "./scatteringMatrix";

export type RigorousRcwa1dSpec = {
  id: string;
  label: string;
  wavelengthM: number;
  periodM: number;
  dutyCycle: number;
  thicknessM: number;
  angleRad: number;
  polarization: MaxwellPolarization;
  harmonicCount: number;
  superstrate: MaxwellMaterialSample;
  gratingMaterial: MaxwellMaterialSample;
  backgroundMaterial: MaxwellMaterialSample;
  substrate: MaxwellMaterialSample;
  incidentNormalizedKx0?: number;
  tolerance?: number;
};

export type RigorousRcwa1dOrder = {
  order: number;
  normalizedKx: number;
  reflectedAmplitude: Complex;
  transmittedAmplitude: Complex;
  reflectedPower: number;
  transmittedPower: number;
  reflectedPropagating: boolean;
  transmittedPropagating: boolean;
};

export type RigorousRcwa1dResult = {
  schema: "emmicro.maxwell.rigorousRcwa1d.v1";
  id: string;
  label: string;
  status: "computed";
  solverVersion: "emmicro.rigorous-rcwa-1d.te-tm.eigensolver.v0";
  polarization: MaxwellPolarization;
  wavelengthM: number;
  periodM: number;
  harmonicCount: number;
  orders: RigorousRcwa1dOrder[];
  totalReflectance: number;
  totalTransmittance: number;
  totalAbsorbance: number;
  energyBalanceError: number;
  boundaryResidual: RigorousRcwa1dBoundaryResidual;
  layerModes: {
    method: RcwaLayerEigenmodes["method"];
    eigenvalueCount: number;
    sweeps: number;
    maxOffDiagonal: number;
  };
  scattering: {
    method: "direct-boundary-column-solve";
    channelCount: number;
    incidentOrderIndex: number;
    scatteringMatrix: RcwaScatteringMatrix;
  };
  planarLimit?: {
    applicable: boolean;
    reflectanceResidual: number;
    transmittanceResidual: number;
    tmmResultHash: string;
  };
  warnings: SolverWarning[];
  limitations: string[];
  resultHash: string;
};

export type RigorousRcwa1dBoundaryResidualColumn = {
  incidentSide: "left" | "right";
  incidentOrderIndex: number;
  maxAbsResidual: number;
  maxRelativeResidual: number;
};

export type RigorousRcwa1dBoundaryResidual = {
  method: "tangential-boundary-linear-system-residual";
  maxAbsResidual: number;
  maxRelativeResidual: number;
  columns: RigorousRcwa1dBoundaryResidualColumn[];
};

export type RigorousRcwa1dLayerFieldSolution = {
  schema: "emmicro.maxwell.rigorousRcwa1d.layerFieldSolution.v1";
  id: string;
  label: string;
  method: "left-incident-modal-layer-field-solution";
  polarization: MaxwellPolarization;
  wavelengthM: number;
  periodM: number;
  thicknessM: number;
  harmonicCount: number;
  orders: number[];
  normalizedKx: number[];
  incidentOrderIndex: number;
  layerQ: Complex[];
  electricEigenvectors: ComplexMatrix;
  layerAdmittance: ComplexMatrix;
  inverseEpsilonConvolution: ComplexMatrix;
  forwardModalAmplitudes: Complex[];
  backwardModalAmplitudes: Complex[];
  leftOutgoing: Complex[];
  rightOutgoing: Complex[];
  propagationFactors: Complex[];
  boundaryResidual: RigorousRcwa1dBoundaryResidualColumn;
  resultHash: string;
};

export const rigorousRcwa1dLimitations = [
  "This is a rigorous 1D lamellar RCWA eigensolver slice for TE and TM polarization.",
  "It solves one isotropic binary lamellar patterned layer with Fourier convolution; TM uses inverse-epsilon factorization for the magnetic-field eigenproblem.",
  "Lossy TE and TM use a complex shifted-QR eigensolver; lossy TM is currently validated at the homogeneous planar limit and still needs nontrivial grating benchmark coverage.",
  "The result emits a single-layer order-basis S-matrix. Use the 1D stack solver for spacer-separated or directly touching vertical patterned stacks; conical incidence, anisotropy, 2D crossed gratings, and production sidewall validation remain gated.",
  "Use planar TMM validation for homogeneous/no-pattern cases and external references before production claims."
] as const;

export function runRigorousRcwa1d(spec: RigorousRcwa1dSpec): RigorousRcwa1dResult {
  const warnings = validateRigorousRcwa1dSpec(spec);
  const harmonics = createOddHarmonicSet(spec.harmonicCount);
  const normalizedKx = spec.incidentNormalizedKx0 === undefined
    ? normalizedKxForOrders({
      orders: harmonics.orders,
      wavelengthM: spec.wavelengthM,
      periodM: spec.periodM,
      incidentIndex: spec.superstrate.refractiveIndex.n,
      angleRad: spec.angleRad
    })
    : harmonics.orders.map((order) => spec.incidentNormalizedKx0! + order * (spec.wavelengthM / spec.periodM));
  const qIncident = normalizedKx.map((alpha) => normalizedKzForMaterial(spec.superstrate, alpha));
  const qSubstrate = normalizedKx.map((alpha) => normalizedKzForMaterial(spec.substrate, alpha));
  const epsilonConvolution = binaryLamellarConvolutionMatrix(spec, harmonics.orders);
  const inverseEpsilonConvolution = binaryLamellarInversePermittivityConvolutionMatrix(spec, harmonics.orders);
  const layerModes = spec.polarization === "TE"
    ? solveTeLayerEigenmodes({
      epsilonConvolution,
      normalizedKx,
      tolerance: spec.tolerance ?? 1e-11
    })
    : solveTmLayerEigenmodes({
      inverseEpsilonConvolution,
      normalizedKx,
      tolerance: spec.tolerance ?? 1e-11
    });
  const incidentAdmittance = externalAdmittance(qIncident, spec.superstrate, spec.polarization);
  const substrateAdmittance = externalAdmittance(qSubstrate, spec.substrate, spec.polarization);
  const layerAdmittance = layerAdmittanceMatrix(layerModes, inverseEpsilonConvolution, spec.polarization);
  const layerScattering = solveLayerScatteringMatrix({
    normalizedKx,
    incidentAdmittance,
    substrateAdmittance,
    layerModes,
    layerAdmittance,
    wavelengthM: spec.wavelengthM,
    thicknessM: spec.thicknessM
  });
  const scatteringMatrix = layerScattering.scatteringMatrix;
  const boundaryResidual = layerScattering.boundaryResidual;
  const solution = {
    reflected: scatteringMatrix.s11.map((row) => row[harmonics.truncationOrder]!),
    transmitted: scatteringMatrix.s21.map((row) => row[harmonics.truncationOrder]!)
  };
  const scattering = {
    method: "direct-boundary-column-solve" as const,
    channelCount: harmonics.count,
    incidentOrderIndex: harmonics.truncationOrder,
    scatteringMatrix
  };
  const incidentPowerAdmittance = incidentAdmittance[harmonics.truncationOrder]!;
  const orders = harmonics.orders.map((order, index) => {
    const reflectedPropagating = isPropagatingKz(qIncident[index]!);
    const transmittedPropagating = isPropagatingKz(qSubstrate[index]!);
    return {
      order,
      normalizedKx: normalizedKx[index]!,
      reflectedAmplitude: solution.reflected[index]!,
      transmittedAmplitude: solution.transmitted[index]!,
      reflectedPower: reflectedPropagating ? powerRatio(solution.reflected[index]!, incidentAdmittance[index]!, incidentPowerAdmittance) : 0,
      transmittedPower: transmittedPropagating ? powerRatio(solution.transmitted[index]!, substrateAdmittance[index]!, incidentPowerAdmittance) : 0,
      reflectedPropagating,
      transmittedPropagating
    };
  });
  const totalReflectance = orders.reduce((sum, order) => sum + order.reflectedPower, 0);
  const totalTransmittance = orders.reduce((sum, order) => sum + order.transmittedPower, 0);
  const rawAbsorbance = 1 - totalReflectance - totalTransmittance;
  const totalAbsorbance = Math.max(0, rawAbsorbance);
  const energyBalanceError = Math.abs(totalReflectance + totalTransmittance + totalAbsorbance - 1);
  const tolerance = spec.tolerance ?? 1e-6;
  const lossy = hasLoss(spec);
  if (!lossy && Math.abs(rawAbsorbance) > tolerance) {
    warnings.push({
      code: "maxwell.rcwa1d.energyBalance",
      message: `Lossless RCWA energy residual ${Math.abs(rawAbsorbance).toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`
    });
  } else if (lossy && rawAbsorbance < -tolerance) {
    warnings.push({
      code: "maxwell.rcwa1d.negativeAbsorbance",
      message: `Lossy RCWA produced negative absorbance ${rawAbsorbance.toExponential(3)} beyond tolerance.`
    });
  }
  const planarLimit = planarLimitReport(spec, orders);
  if (planarLimit && Math.max(planarLimit.reflectanceResidual, planarLimit.transmittanceResidual) > tolerance) {
    warnings.push({
      code: "maxwell.rcwa1d.planarLimitResidual",
      message: `RCWA planar-limit residual exceeds tolerance: R ${planarLimit.reflectanceResidual.toExponential(3)}, T ${planarLimit.transmittanceResidual.toExponential(3)}.`
    });
  }
  const draft = {
    schema: "emmicro.maxwell.rigorousRcwa1d.v1" as const,
    id: spec.id,
    label: spec.label,
    status: "computed" as const,
    solverVersion: "emmicro.rigorous-rcwa-1d.te-tm.eigensolver.v0" as const,
    polarization: spec.polarization,
    wavelengthM: spec.wavelengthM,
    periodM: spec.periodM,
    harmonicCount: harmonics.count,
    orders,
    totalReflectance,
    totalTransmittance,
    totalAbsorbance,
    energyBalanceError,
    boundaryResidual,
    layerModes: {
      method: layerModes.method,
      eigenvalueCount: layerModes.eigenvalues.length,
      sweeps: layerModes.sweeps,
      maxOffDiagonal: layerModes.maxOffDiagonal
    },
    scattering,
    planarLimit,
    warnings: uniqueWarnings(warnings),
    limitations: [...rigorousRcwa1dLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      orders: draft.orders.map((order) => ({
        ...order,
        reflectedAmplitude: cround(order.reflectedAmplitude),
        transmittedAmplitude: cround(order.transmittedAmplitude),
        reflectedPower: round(order.reflectedPower),
        transmittedPower: round(order.transmittedPower)
      })),
      scattering: {
        ...draft.scattering,
        scatteringMatrix: roundScatteringMatrix(draft.scattering.scatteringMatrix)
      },
      boundaryResidual: roundBoundaryResidual(draft.boundaryResidual)
    }))
  };
}

export function solveRigorousRcwa1dLayerFieldSolution(spec: RigorousRcwa1dSpec): RigorousRcwa1dLayerFieldSolution {
  validateRigorousRcwa1dSpec(spec);
  const harmonics = createOddHarmonicSet(spec.harmonicCount);
  const normalizedKx = spec.incidentNormalizedKx0 === undefined
    ? normalizedKxForOrders({
      orders: harmonics.orders,
      wavelengthM: spec.wavelengthM,
      periodM: spec.periodM,
      incidentIndex: spec.superstrate.refractiveIndex.n,
      angleRad: spec.angleRad
    })
    : harmonics.orders.map((order) => spec.incidentNormalizedKx0! + order * (spec.wavelengthM / spec.periodM));
  const qIncident = normalizedKx.map((alpha) => normalizedKzForMaterial(spec.superstrate, alpha));
  const qSubstrate = normalizedKx.map((alpha) => normalizedKzForMaterial(spec.substrate, alpha));
  const epsilonConvolution = binaryLamellarConvolutionMatrix(spec, harmonics.orders);
  const inverseEpsilonConvolution = binaryLamellarInversePermittivityConvolutionMatrix(spec, harmonics.orders);
  const layerModes = spec.polarization === "TE"
    ? solveTeLayerEigenmodes({
      epsilonConvolution,
      normalizedKx,
      tolerance: spec.tolerance ?? 1e-11
    })
    : solveTmLayerEigenmodes({
      inverseEpsilonConvolution,
      normalizedKx,
      tolerance: spec.tolerance ?? 1e-11
    });
  const incidentAdmittance = externalAdmittance(qIncident, spec.superstrate, spec.polarization);
  const substrateAdmittance = externalAdmittance(qSubstrate, spec.substrate, spec.polarization);
  const layerAdmittance = layerAdmittanceMatrix(layerModes, inverseEpsilonConvolution, spec.polarization);
  const boundarySolution = solveBoundarySystem({
    normalizedKx,
    incidentAdmittance,
    substrateAdmittance,
    layerModes,
    layerAdmittance,
    wavelengthM: spec.wavelengthM,
    thicknessM: spec.thicknessM,
    incidentSide: "left",
    incidentOrderIndex: harmonics.truncationOrder
  });
  const k0d = (2 * Math.PI * spec.thicknessM) / spec.wavelengthM;
  const draft = {
    schema: "emmicro.maxwell.rigorousRcwa1d.layerFieldSolution.v1" as const,
    id: `${spec.id}-layer-field-solution`,
    label: `${spec.label} layer field solution`,
    method: "left-incident-modal-layer-field-solution" as const,
    polarization: spec.polarization,
    wavelengthM: spec.wavelengthM,
    periodM: spec.periodM,
    thicknessM: spec.thicknessM,
    harmonicCount: harmonics.count,
    orders: harmonics.orders,
    normalizedKx,
    incidentOrderIndex: harmonics.truncationOrder,
    layerQ: layerModes.q,
    electricEigenvectors: layerModes.electricEigenvectors,
    layerAdmittance,
    inverseEpsilonConvolution,
    forwardModalAmplitudes: boundarySolution.forwardModalAmplitudes,
    backwardModalAmplitudes: boundarySolution.backwardModalAmplitudes,
    leftOutgoing: boundarySolution.leftOutgoing,
    rightOutgoing: boundarySolution.rightOutgoing,
    propagationFactors: layerModes.q.map((q) => complexExpI(cscale(q, k0d))),
    boundaryResidual: boundarySolution.boundaryResidual
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      layerQ: draft.layerQ.map((value) => cround(value)),
      electricEigenvectors: roundComplexMatrix(draft.electricEigenvectors),
      layerAdmittance: roundComplexMatrix(draft.layerAdmittance),
      inverseEpsilonConvolution: roundComplexMatrix(draft.inverseEpsilonConvolution),
      forwardModalAmplitudes: draft.forwardModalAmplitudes.map((value) => cround(value)),
      backwardModalAmplitudes: draft.backwardModalAmplitudes.map((value) => cround(value)),
      leftOutgoing: draft.leftOutgoing.map((value) => cround(value)),
      rightOutgoing: draft.rightOutgoing.map((value) => cround(value)),
      propagationFactors: draft.propagationFactors.map((value) => cround(value))
    }))
  };
}

function solveLayerScatteringMatrix(input: {
  normalizedKx: readonly number[];
  incidentAdmittance: readonly Complex[];
  substrateAdmittance: readonly Complex[];
  layerModes: RcwaLayerEigenmodes;
  layerAdmittance: ComplexMatrix;
  wavelengthM: number;
  thicknessM: number;
}): { scatteringMatrix: RcwaScatteringMatrix; boundaryResidual: RigorousRcwa1dBoundaryResidual } {
  const n = input.normalizedKx.length;
  const scatteringMatrix = createZeroScatteringMatrix(n);
  const columns: RigorousRcwa1dBoundaryResidualColumn[] = [];
  for (let incidentOrderIndex = 0; incidentOrderIndex < n; incidentOrderIndex += 1) {
    const leftIncident = solveBoundarySystem({
      ...input,
      incidentSide: "left",
      incidentOrderIndex
    });
    const rightIncident = solveBoundarySystem({
      ...input,
      incidentSide: "right",
      incidentOrderIndex
    });
    columns.push(leftIncident.boundaryResidual, rightIncident.boundaryResidual);
    for (let outputOrderIndex = 0; outputOrderIndex < n; outputOrderIndex += 1) {
      scatteringMatrix.s11[outputOrderIndex]![incidentOrderIndex] = leftIncident.leftOutgoing[outputOrderIndex]!;
      scatteringMatrix.s21[outputOrderIndex]![incidentOrderIndex] = leftIncident.rightOutgoing[outputOrderIndex]!;
      scatteringMatrix.s12[outputOrderIndex]![incidentOrderIndex] = rightIncident.leftOutgoing[outputOrderIndex]!;
      scatteringMatrix.s22[outputOrderIndex]![incidentOrderIndex] = rightIncident.rightOutgoing[outputOrderIndex]!;
    }
  }
  return {
    scatteringMatrix,
    boundaryResidual: {
      method: "tangential-boundary-linear-system-residual",
      maxAbsResidual: Math.max(...columns.map((column) => column.maxAbsResidual)),
      maxRelativeResidual: Math.max(...columns.map((column) => column.maxRelativeResidual)),
      columns
    }
  };
}

function solveBoundarySystem(input: {
  normalizedKx: readonly number[];
  incidentAdmittance: readonly Complex[];
  substrateAdmittance: readonly Complex[];
  layerModes: RcwaLayerEigenmodes;
  layerAdmittance: ComplexMatrix;
  wavelengthM: number;
  thicknessM: number;
  incidentSide: "left" | "right";
  incidentOrderIndex: number;
}): {
  leftOutgoing: Complex[];
  rightOutgoing: Complex[];
  forwardModalAmplitudes: Complex[];
  backwardModalAmplitudes: Complex[];
  boundaryResidual: RigorousRcwa1dBoundaryResidualColumn;
} {
  const n = input.normalizedKx.length;
  const systemSize = n * 4;
  const matrix = zeroComplexMatrix(systemSize, systemSize);
  const rhs = Array.from({ length: systemSize }, () => complex(0));
  const k0d = (2 * Math.PI * input.thicknessM) / input.wavelengthM;
  const propagation = input.layerModes.q.map((q) => complexExpI(cscale(q, k0d)));
  const w = input.layerModes.electricEigenvectors;

  for (let harmonic = 0; harmonic < n; harmonic += 1) {
    const incidentDelta = harmonic === input.incidentOrderIndex ? complex(1) : complex(0);
    const leftDelta = input.incidentSide === "left" ? incidentDelta : complex(0);
    const rightDelta = input.incidentSide === "right" ? incidentDelta : complex(0);
    const e0 = harmonic;
    const h0 = n + harmonic;
    const ed = 2 * n + harmonic;
    const hd = 3 * n + harmonic;

    matrix[e0]![harmonic] = complex(1);
    rhs[e0] = cscale(leftDelta, -1);

    matrix[h0]![harmonic] = cscale(input.incidentAdmittance[harmonic]!, -1);
    rhs[h0] = cscale(cmul(input.incidentAdmittance[harmonic]!, leftDelta), -1);

    matrix[ed]![3 * n + harmonic] = complex(1);
    rhs[ed] = cscale(rightDelta, -1);

    matrix[hd]![3 * n + harmonic] = input.substrateAdmittance[harmonic]!;
    rhs[hd] = cmul(input.substrateAdmittance[harmonic]!, rightDelta);

    for (let mode = 0; mode < n; mode += 1) {
      const eigenvector = w[harmonic]![mode]!;
      const admittanceEigenvector = input.layerAdmittance[harmonic]![mode]!;
      const xMode = propagation[mode]!;
      matrix[e0]![n + mode] = cscale(eigenvector, -1);
      matrix[e0]![2 * n + mode] = cscale(cmul(eigenvector, xMode), -1);

      matrix[h0]![n + mode] = cscale(admittanceEigenvector, -1);
      matrix[h0]![2 * n + mode] = cmul(admittanceEigenvector, xMode);

      matrix[ed]![n + mode] = cscale(cmul(eigenvector, xMode), -1);
      matrix[ed]![2 * n + mode] = cscale(eigenvector, -1);

      matrix[hd]![n + mode] = cscale(cmul(admittanceEigenvector, xMode), -1);
      matrix[hd]![2 * n + mode] = admittanceEigenvector;
    }
  }

  const solution = solveComplexLinearSystem(matrix, rhs);
  const boundaryResidual = boundaryResidualForSystem(matrix, solution, rhs, input.incidentSide, input.incidentOrderIndex);
  return {
    leftOutgoing: solution.slice(0, n),
    rightOutgoing: solution.slice(3 * n, 4 * n),
    forwardModalAmplitudes: solution.slice(n, 2 * n),
    backwardModalAmplitudes: solution.slice(2 * n, 3 * n),
    boundaryResidual
  };
}

function boundaryResidualForSystem(
  matrix: ComplexMatrix,
  solution: readonly Complex[],
  rhs: readonly Complex[],
  incidentSide: "left" | "right",
  incidentOrderIndex: number
): RigorousRcwa1dBoundaryResidualColumn {
  let maxAbsResidual = 0;
  let maxScale = 1;
  for (let row = 0; row < matrix.length; row += 1) {
    let lhs = complex(0);
    for (let col = 0; col < solution.length; col += 1) {
      lhs = cadd(lhs, cmul(matrix[row]![col]!, solution[col]!));
    }
    const residual = cabs(csub(lhs, rhs[row]!));
    maxAbsResidual = Math.max(maxAbsResidual, residual);
    maxScale = Math.max(maxScale, cabs(lhs), cabs(rhs[row]!));
  }
  return {
    incidentSide,
    incidentOrderIndex,
    maxAbsResidual,
    maxRelativeResidual: maxAbsResidual / maxScale
  };
}

function validateRigorousRcwa1dSpec(spec: RigorousRcwa1dSpec): SolverWarning[] {
  if (spec.wavelengthM <= 0 || !Number.isFinite(spec.wavelengthM)) throw new Error("rigorous RCWA wavelengthM must be positive");
  if (spec.periodM <= 0 || !Number.isFinite(spec.periodM)) throw new Error("rigorous RCWA periodM must be positive");
  if (spec.thicknessM < 0 || !Number.isFinite(spec.thicknessM)) throw new Error("rigorous RCWA thicknessM must be non-negative");
  if (spec.dutyCycle < 0 || spec.dutyCycle > 1 || !Number.isFinite(spec.dutyCycle)) throw new Error("rigorous RCWA dutyCycle must be between 0 and 1");
  if (!Number.isFinite(spec.angleRad) || Math.abs(spec.angleRad) >= Math.PI / 2) throw new Error("rigorous RCWA angleRad must be finite and below grazing");
  if (spec.incidentNormalizedKx0 !== undefined && !Number.isFinite(spec.incidentNormalizedKx0)) throw new Error("rigorous RCWA incidentNormalizedKx0 must be finite when supplied");
  for (const material of [spec.superstrate, spec.gratingMaterial, spec.backgroundMaterial, spec.substrate]) {
    if (material.refractiveIndex.k < -1e-14) throw new Error("negative extinction coefficients are not supported");
  }
  return [
    {
      code: "maxwell.rcwa1d.scope",
      message: "Rigorous RCWA v0 is a TE/TM, 1D, single-layer eigensolver slice; lossy TE/TM use complex eigensolving while full vector/2D/multilayer patterned S-matrix work remains gated."
    }
  ];
}

function externalAdmittance(q: readonly Complex[], material: MaxwellMaterialSample, polarization: MaxwellPolarization): Complex[] {
  const epsilon = relativePermittivityFromIndex(material.refractiveIndex);
  return q.map((value) => polarization === "TE" ? value : cdiv(value, epsilon));
}

function layerAdmittanceMatrix(layerModes: RcwaLayerEigenmodes, inverseEpsilonConvolution: ComplexMatrix, polarization: MaxwellPolarization): ComplexMatrix {
  const w = layerModes.electricEigenvectors;
  const n = w.length;
  const output = zeroComplexMatrix(n, n);
  for (let row = 0; row < n; row += 1) {
    for (let mode = 0; mode < n; mode += 1) {
      if (polarization === "TE") {
        output[row]![mode] = cmul(w[row]![mode]!, layerModes.q[mode]!);
      } else {
        let sum = complex(0);
        for (let col = 0; col < n; col += 1) {
          sum = cadd(sum, cmul(inverseEpsilonConvolution[row]![col]!, w[col]![mode]!));
        }
        output[row]![mode] = cmul(sum, layerModes.q[mode]!);
      }
    }
  }
  return output;
}

function powerRatio(amplitude: Complex, orderAdmittance: Complex, incidentAdmittance: Complex): number {
  return Math.max(0, (orderAdmittance.re / Math.max(1e-15, incidentAdmittance.re)) * cabs2(amplitude));
}

function planarLimitReport(spec: RigorousRcwa1dSpec, orders: RigorousRcwa1dOrder[]): RigorousRcwa1dResult["planarLimit"] | undefined {
  if (!(spec.dutyCycle === 0 || spec.dutyCycle === 1 || sameIndex(spec.gratingMaterial, spec.backgroundMaterial))) return undefined;
  const material = spec.dutyCycle === 0 ? spec.backgroundMaterial : spec.gratingMaterial;
  const angleRad = planarLimitAngleRad(spec);
  if (angleRad === undefined) return undefined;
  const tmm = runPlanarTmm({
    id: `${spec.id}-planar-limit`,
    label: `${spec.label} planar limit`,
    wavelengthM: spec.wavelengthM,
    angleRad,
    polarization: spec.polarization,
    incidentMedium: spec.superstrate,
    substrateMedium: spec.substrate,
    layers: spec.thicknessM > 0 ? [{ id: "rcwa-layer", label: "RCWA homogeneous layer", material, thicknessM: spec.thicknessM }] : []
  });
  const reflectanceResidual = Math.abs(orders.reduce((sum, order) => sum + order.reflectedPower, 0) - tmm.reflectance);
  const transmittanceResidual = Math.abs(orders.reduce((sum, order) => sum + order.transmittedPower, 0) - tmm.transmittance);
  return {
    applicable: true,
    reflectanceResidual,
    transmittanceResidual,
    tmmResultHash: tmm.resultHash
  };
}

function planarLimitAngleRad(spec: RigorousRcwa1dSpec): number | undefined {
  if (spec.incidentNormalizedKx0 === undefined) return spec.angleRad;
  const ratio = spec.incidentNormalizedKx0 / Math.max(1e-15, spec.superstrate.refractiveIndex.n);
  if (Math.abs(ratio) >= 1) return undefined;
  return Math.asin(ratio);
}

function sameIndex(a: MaxwellMaterialSample, b: MaxwellMaterialSample): boolean {
  return Math.abs(a.refractiveIndex.n - b.refractiveIndex.n) < 1e-14 && Math.abs(a.refractiveIndex.k - b.refractiveIndex.k) < 1e-14;
}

function normalizedKzForMaterial(material: MaxwellMaterialSample, normalizedKx: number): Complex {
  if (material.refractiveIndex.k <= 1e-14) return normalizedKz(material.refractiveIndex.n, normalizedKx);
  const index = complex(material.refractiveIndex.n, Math.abs(material.refractiveIndex.k));
  let value = csqrt(complex(index.re * index.re - index.im * index.im - normalizedKx * normalizedKx, 2 * index.re * index.im));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) value = cscale(value, -1);
  return value;
}

function hasLoss(spec: RigorousRcwa1dSpec): boolean {
  return [spec.superstrate, spec.gratingMaterial, spec.backgroundMaterial, spec.substrate].some((material) => material.refractiveIndex.k > 1e-14);
}

function roundScatteringMatrix(matrix: RcwaScatteringMatrix): RcwaScatteringMatrix {
  return {
    size: matrix.size,
    s11: roundComplexMatrix(matrix.s11),
    s12: roundComplexMatrix(matrix.s12),
    s21: roundComplexMatrix(matrix.s21),
    s22: roundComplexMatrix(matrix.s22)
  };
}

function roundBoundaryResidual(residual: RigorousRcwa1dBoundaryResidual): RigorousRcwa1dBoundaryResidual {
  return {
    method: residual.method,
    maxAbsResidual: round(residual.maxAbsResidual),
    maxRelativeResidual: round(residual.maxRelativeResidual),
    columns: residual.columns.map((column) => ({
      ...column,
      maxAbsResidual: round(column.maxAbsResidual),
      maxRelativeResidual: round(column.maxRelativeResidual)
    }))
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}

function uniqueWarnings(warnings: SolverWarning[]): SolverWarning[] {
  const seen = new Set<string>();
  const output: SolverWarning[] = [];
  for (const warning of warnings) {
    const key = `${warning.code}:${warning.elementId ?? ""}:${warning.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(warning);
  }
  return output;
}
