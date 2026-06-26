import { fnv1a64, stableStringify } from "../../scene/hashScene";
import type { SolverWarning } from "../../solvers/Solver";
import { cabs, cabs2, cadd, cdiv, cmul, complex, cround, cscale, csqrt, csub, type Complex } from "../complex";
import { complexIndex, relativePermittivityFromIndex, type MaxwellMaterialSample } from "../materials";
import { runPlanarTmm, type MaxwellPolarization, type PlanarTmmLayer } from "../planarTmm";
import { binaryLamellarConvolutionMatrix, binaryLamellarInversePermittivityConvolutionMatrix } from "./fourierConvolution";
import { createOddHarmonicSet, isPropagatingKz } from "./harmonics";
import { solveTeLayerEigenmodes, solveTmLayerEigenmodes, type RcwaLayerEigenmodes } from "./layerEigenmodes";
import { complexExpI, identityComplexMatrix, solveComplexLinearSystem, zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import { runRigorousRcwa1d, type RigorousRcwa1dBoundaryResidual, type RigorousRcwa1dResult } from "./rigorousRcwa1d";
import {
  createDiagonalScatteringMatrix,
  createTransparentScatteringMatrix,
  createZeroScatteringMatrix,
  maxComplexMatrixAbs,
  redhefferStarProduct,
  subtractComplexMatrices,
  type RcwaScatteringMatrix
} from "./scatteringMatrix";

export type RigorousRcwa1dPatternedStackLayer = {
  kind: "patterned-layer";
  id: string;
  label: string;
  dutyCycle: number;
  thicknessM: number;
  gratingMaterial: MaxwellMaterialSample;
  backgroundMaterial: MaxwellMaterialSample;
};

export type RigorousRcwa1dHomogeneousStackLayer = {
  kind: "homogeneous-spacer";
  id: string;
  label: string;
  material: MaxwellMaterialSample;
  thicknessM: number;
};

export type RigorousRcwa1dStackLayer = RigorousRcwa1dPatternedStackLayer | RigorousRcwa1dHomogeneousStackLayer;

export type RigorousRcwa1dStackSpec = {
  id: string;
  label: string;
  wavelengthM: number;
  periodM: number;
  angleRad: number;
  polarization: MaxwellPolarization;
  harmonicCount: number;
  superstrate: MaxwellMaterialSample;
  substrate: MaxwellMaterialSample;
  layers: RigorousRcwa1dStackLayer[];
  tolerance?: number;
};

export type RigorousRcwa1dStackOrder = {
  order: number;
  normalizedKx: number;
  reflectedAmplitude: Complex;
  transmittedAmplitude: Complex;
  reflectedPower: number;
  transmittedPower: number;
  reflectedPropagating: boolean;
  transmittedPropagating: boolean;
};

export type RigorousRcwa1dStackBlockedResult = {
  schema: "emmicro.maxwell.rigorousRcwa1dStack.v1";
  id: string;
  label: string;
  status: "blocked";
  blockers: string[];
  warnings: SolverWarning[];
  limitations: string[];
  resultHash: string;
};

export type RigorousRcwa1dStackComputedResult = {
  schema: "emmicro.maxwell.rigorousRcwa1dStack.v1";
  id: string;
  label: string;
  status: "computed";
  solverVersion: "emmicro.rigorous-rcwa-1d.stack.spacer-separated.smatrix.v0" | "emmicro.rigorous-rcwa-1d.stack.direct-modal-boundary.v0";
  polarization: MaxwellPolarization;
  wavelengthM: number;
  periodM: number;
  harmonicCount: number;
  layerCount: number;
  orders: RigorousRcwa1dStackOrder[];
  totalReflectance: number;
  totalTransmittance: number;
  totalAbsorbance: number;
  rawAbsorbance: number;
  energyBalanceError: number;
  scattering: {
    method: "redheffer-star-product" | "direct-global-boundary-solve";
    channelCount: number;
    incidentOrderIndex: number;
    cascadeStageCount?: number;
    boundaryEquationCount?: number;
    globalScatteringMatrix: RcwaScatteringMatrix;
  };
  patternedInterfaceCascade?: {
    method: "modal-interface-redheffer-cascade";
    cascadeStageCount: number;
    directScatteringResidual: number;
    cascadeScatteringMatrixHash: string;
  };
  patternedLayerResults: Array<{
    id: string;
    resultHash?: string;
    boundaryResidual?: RigorousRcwa1dBoundaryResidual;
  }>;
  modalLayerResults?: Array<{
    id: string;
    kind: RigorousRcwa1dStackLayer["kind"];
    modeMethod: RcwaLayerEigenmodes["method"] | "homogeneous-diagonal";
    eigenvalueCount: number;
    sweeps: number;
    maxOffDiagonal: number;
  }>;
  stackBoundaryResidual?: RigorousRcwa1dBoundaryResidual;
  planarLimit?: {
    applicable: true;
    reflectanceResidual: number;
    transmittanceResidual: number;
    tmmResultHash: string;
  };
  warnings: SolverWarning[];
  limitations: string[];
  resultHash: string;
};

export type RigorousRcwa1dStackResult = RigorousRcwa1dStackComputedResult | RigorousRcwa1dStackBlockedResult;

export type RigorousRcwa1dStackLayerFieldLayerSolution = {
  id: string;
  label: string;
  kind: RigorousRcwa1dStackLayer["kind"];
  thicknessM: number;
  zStartM: number;
  zEndM: number;
  layerQ: Complex[];
  electricEigenvectors: ComplexMatrix;
  layerAdmittance: ComplexMatrix;
  inverseEpsilonConvolution: ComplexMatrix;
  forwardModalAmplitudes: Complex[];
  backwardModalAmplitudes: Complex[];
  propagationFactors: Complex[];
};

export type RigorousRcwa1dStackLayerFieldSolution = {
  schema: "emmicro.maxwell.rigorousRcwa1dStack.layerFieldSolution.v1";
  id: string;
  label: string;
  method: "left-incident-direct-modal-stack-field-solution";
  polarization: MaxwellPolarization;
  wavelengthM: number;
  periodM: number;
  totalThicknessM: number;
  harmonicCount: number;
  orders: number[];
  normalizedKx: number[];
  incidentOrderIndex: number;
  layers: RigorousRcwa1dStackLayerFieldLayerSolution[];
  leftOutgoing: Complex[];
  rightOutgoing: Complex[];
  boundaryResidual: RigorousRcwa1dBoundaryResidual["columns"][number];
  resultHash: string;
};

export const rigorousRcwa1dStackLimitations = [
  "Spacer-separated 1D patterned layers use Redheffer S-matrix composition over a shared global diffraction-order basis.",
  "Directly touching 1D vertical patterned layers use a direct global modal-boundary solve and emit modal-interface Redheffer cascade agreement evidence.",
  "Tapered sidewall z-slices are handled through the direct global modal-boundary solve; external sidewall benchmark agreement is still pending.",
  "2D vector RCWA, conical incidence, anisotropy, and production validation still remain gated."
] as const;

export function runRigorousRcwa1dStack(spec: RigorousRcwa1dStackSpec): RigorousRcwa1dStackResult {
  const validation = validateStackSpec(spec);
  if (validation.blockers.length > 0) {
    const draft = {
      schema: "emmicro.maxwell.rigorousRcwa1dStack.v1" as const,
      id: spec.id,
      label: spec.label,
      status: "blocked" as const,
      blockers: validation.blockers,
      warnings: validation.warnings,
      limitations: [...rigorousRcwa1dStackLimitations]
    };
    return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
  }
  if (hasAdjacentPatternedLayers(spec.layers)) {
    return runDirectModalBoundaryStack(spec, validation.warnings);
  }

  const harmonics = createOddHarmonicSet(spec.harmonicCount);
  const alpha0 = spec.superstrate.refractiveIndex.n * Math.sin(spec.angleRad);
  const normalizedKx = harmonics.orders.map((order) => alpha0 + order * (spec.wavelengthM / spec.periodM));
  const incidentOrderIndex = harmonics.truncationOrder;
  const incidentAdmittance = admittanceFor(spec.superstrate, normalizedKx, spec.polarization);
  const substrateAdmittance = admittanceFor(spec.substrate, normalizedKx, spec.polarization);
  let currentMedium = spec.superstrate;
  let cascade = createTransparentScatteringMatrix(harmonics.count);
  let cascadeStageCount = 0;
  const patternedLayerResults: RigorousRcwa1dStackComputedResult["patternedLayerResults"] = [];
  const warnings: SolverWarning[] = [...validation.warnings];

  for (let index = 0; index < spec.layers.length; index += 1) {
    const layer = spec.layers[index]!;
    if (layer.kind === "homogeneous-spacer") {
      if (!sameMaterial(currentMedium, layer.material)) {
        cascade = redhefferStarProduct(cascade, interfaceScatteringMatrix(currentMedium, layer.material, normalizedKx, spec.polarization));
        cascadeStageCount += 1;
      }
      cascade = redhefferStarProduct(cascade, propagationScatteringMatrix(layer.material, normalizedKx, spec.polarization, layer.thicknessM, spec.wavelengthM));
      cascadeStageCount += 1;
      currentMedium = layer.material;
      continue;
    }

    const rightPort = nextPortMedium(spec.layers, index, spec.substrate);
    const layerResult = runRigorousRcwa1d({
      id: `${spec.id}-${layer.id}`,
      label: `${spec.label} ${layer.label}`,
      wavelengthM: spec.wavelengthM,
      periodM: spec.periodM,
      dutyCycle: layer.dutyCycle,
      thicknessM: layer.thicknessM,
      angleRad: spec.angleRad,
      incidentNormalizedKx0: alpha0,
      polarization: spec.polarization,
      harmonicCount: harmonics.count,
      superstrate: currentMedium,
      gratingMaterial: layer.gratingMaterial,
      backgroundMaterial: layer.backgroundMaterial,
      substrate: rightPort,
      tolerance: spec.tolerance
    });
    cascade = redhefferStarProduct(cascade, layerResult.scattering.scatteringMatrix);
    cascadeStageCount += 1;
    patternedLayerResults.push({ id: layer.id, resultHash: layerResult.resultHash, boundaryResidual: layerResult.boundaryResidual });
    warnings.push(...layerResult.warnings);
    currentMedium = rightPort;
  }

  if (!sameMaterial(currentMedium, spec.substrate)) {
    cascade = redhefferStarProduct(cascade, interfaceScatteringMatrix(currentMedium, spec.substrate, normalizedKx, spec.polarization));
    cascadeStageCount += 1;
  }

  const orders = harmonics.orders.map((order, index) => {
    const reflectedAmplitude = cascade.s11[index]![incidentOrderIndex]!;
    const transmittedAmplitude = cascade.s21[index]![incidentOrderIndex]!;
    const qIncident = normalizedKzForMaterial(spec.superstrate, normalizedKx[index]!);
    const qSubstrate = normalizedKzForMaterial(spec.substrate, normalizedKx[index]!);
    return {
      order,
      normalizedKx: normalizedKx[index]!,
      reflectedAmplitude,
      transmittedAmplitude,
      reflectedPower: isPropagatingKz(qIncident) ? powerRatio(reflectedAmplitude, incidentAdmittance[index]!, incidentAdmittance[incidentOrderIndex]!) : 0,
      transmittedPower: isPropagatingKz(qSubstrate) ? powerRatio(transmittedAmplitude, substrateAdmittance[index]!, incidentAdmittance[incidentOrderIndex]!) : 0,
      reflectedPropagating: isPropagatingKz(qIncident),
      transmittedPropagating: isPropagatingKz(qSubstrate)
    };
  });
  const totalReflectance = orders.reduce((sum, order) => sum + order.reflectedPower, 0);
  const totalTransmittance = orders.reduce((sum, order) => sum + order.transmittedPower, 0);
  const rawAbsorbance = 1 - totalReflectance - totalTransmittance;
  const totalAbsorbance = Math.max(0, rawAbsorbance);
  const energyBalanceError = Math.abs(totalReflectance + totalTransmittance + totalAbsorbance - 1);
  const planarLimit = planarLimitReport(spec, totalReflectance, totalTransmittance);

  const draft = {
    schema: "emmicro.maxwell.rigorousRcwa1dStack.v1" as const,
    id: spec.id,
    label: spec.label,
    status: "computed" as const,
    solverVersion: "emmicro.rigorous-rcwa-1d.stack.spacer-separated.smatrix.v0" as const,
    polarization: spec.polarization,
    wavelengthM: spec.wavelengthM,
    periodM: spec.periodM,
    harmonicCount: harmonics.count,
    layerCount: spec.layers.length,
    orders,
    totalReflectance,
    totalTransmittance,
    totalAbsorbance,
    rawAbsorbance,
    energyBalanceError,
    scattering: {
      method: "redheffer-star-product" as const,
      channelCount: harmonics.count,
      incidentOrderIndex,
      cascadeStageCount,
      globalScatteringMatrix: cascade
    },
    patternedLayerResults,
    planarLimit,
    warnings: uniqueWarnings(warnings),
    limitations: [...rigorousRcwa1dStackLimitations]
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
        globalScatteringMatrix: roundScatteringMatrix(draft.scattering.globalScatteringMatrix)
      }
    }))
  };
}

type ModalStackLayer = {
  id: string;
  label: string;
  kind: RigorousRcwa1dStackLayer["kind"];
  thicknessM: number;
  q: Complex[];
  electricEigenvectors: ComplexMatrix;
  admittanceMatrix: ComplexMatrix;
  inverseEpsilonConvolution: ComplexMatrix;
  propagation: Complex[];
  modeMethod: RcwaLayerEigenmodes["method"] | "homogeneous-diagonal";
  sweeps: number;
  maxOffDiagonal: number;
};

type DirectModalBoundarySolution = {
  leftOutgoing: Complex[];
  rightOutgoing: Complex[];
  layerModalAmplitudes: Array<{
    forward: Complex[];
    backward: Complex[];
  }>;
  boundaryResidual: RigorousRcwa1dBoundaryResidual["columns"][number];
};

function runDirectModalBoundaryStack(spec: RigorousRcwa1dStackSpec, validationWarnings: readonly SolverWarning[]): RigorousRcwa1dStackComputedResult {
  const harmonics = createOddHarmonicSet(spec.harmonicCount);
  const alpha0 = spec.superstrate.refractiveIndex.n * Math.sin(spec.angleRad);
  const normalizedKx = harmonics.orders.map((order) => alpha0 + order * (spec.wavelengthM / spec.periodM));
  const incidentOrderIndex = harmonics.truncationOrder;
  const incidentAdmittance = admittanceFor(spec.superstrate, normalizedKx, spec.polarization);
  const substrateAdmittance = admittanceFor(spec.substrate, normalizedKx, spec.polarization);
  const modalLayers = spec.layers.map((layer) => buildModalStackLayer(layer, spec, normalizedKx, harmonics.orders));
  const direct = solveDirectModalStackScattering({
    normalizedKx,
    incidentAdmittance,
    substrateAdmittance,
    modalLayers
  });
  const interfaceCascade = solveModalInterfaceCascade({
    incidentAdmittance,
    substrateAdmittance,
    modalLayers
  });
  const orders = harmonics.orders.map((order, index) => {
    const reflectedAmplitude = direct.scatteringMatrix.s11[index]![incidentOrderIndex]!;
    const transmittedAmplitude = direct.scatteringMatrix.s21[index]![incidentOrderIndex]!;
    const qIncident = normalizedKzForMaterial(spec.superstrate, normalizedKx[index]!);
    const qSubstrate = normalizedKzForMaterial(spec.substrate, normalizedKx[index]!);
    return {
      order,
      normalizedKx: normalizedKx[index]!,
      reflectedAmplitude,
      transmittedAmplitude,
      reflectedPower: isPropagatingKz(qIncident) ? powerRatio(reflectedAmplitude, incidentAdmittance[index]!, incidentAdmittance[incidentOrderIndex]!) : 0,
      transmittedPower: isPropagatingKz(qSubstrate) ? powerRatio(transmittedAmplitude, substrateAdmittance[index]!, incidentAdmittance[incidentOrderIndex]!) : 0,
      reflectedPropagating: isPropagatingKz(qIncident),
      transmittedPropagating: isPropagatingKz(qSubstrate)
    };
  });
  const totalReflectance = orders.reduce((sum, order) => sum + order.reflectedPower, 0);
  const totalTransmittance = orders.reduce((sum, order) => sum + order.transmittedPower, 0);
  const rawAbsorbance = 1 - totalReflectance - totalTransmittance;
  const totalAbsorbance = Math.max(0, rawAbsorbance);
  const energyBalanceError = Math.abs(totalReflectance + totalTransmittance + totalAbsorbance - 1);
  const planarLimit = planarLimitReport(spec, totalReflectance, totalTransmittance);
  const warnings: SolverWarning[] = [
    ...validationWarnings,
    {
      code: "maxwell.rcwa1dStack.directModeMatching",
      message: "Adjacent 1D patterned layers were solved with a direct global modal-boundary system; stable patterned-interface S-matrix cascading is still a later validation target."
    }
  ];

  const draft: Omit<RigorousRcwa1dStackComputedResult, "resultHash"> = {
    schema: "emmicro.maxwell.rigorousRcwa1dStack.v1",
    id: spec.id,
    label: spec.label,
    status: "computed",
    solverVersion: "emmicro.rigorous-rcwa-1d.stack.direct-modal-boundary.v0",
    polarization: spec.polarization,
    wavelengthM: spec.wavelengthM,
    periodM: spec.periodM,
    harmonicCount: harmonics.count,
    layerCount: spec.layers.length,
    orders,
    totalReflectance,
    totalTransmittance,
    totalAbsorbance,
    rawAbsorbance,
    energyBalanceError,
    scattering: {
      method: "direct-global-boundary-solve",
      channelCount: harmonics.count,
      incidentOrderIndex,
      boundaryEquationCount: direct.boundaryEquationCount,
      globalScatteringMatrix: direct.scatteringMatrix
    },
    patternedInterfaceCascade: {
      method: "modal-interface-redheffer-cascade",
      cascadeStageCount: interfaceCascade.cascadeStageCount,
      directScatteringResidual: scatteringResidual(direct.scatteringMatrix, interfaceCascade.scatteringMatrix),
      cascadeScatteringMatrixHash: fnv1a64(stableStringify(roundScatteringMatrix(interfaceCascade.scatteringMatrix)))
    },
    patternedLayerResults: modalLayers
      .filter((layer) => layer.kind === "patterned-layer")
      .map((layer) => ({ id: layer.id })),
    modalLayerResults: modalLayers.map((layer) => ({
      id: layer.id,
      kind: layer.kind,
      modeMethod: layer.modeMethod,
      eigenvalueCount: layer.q.length,
      sweeps: layer.sweeps,
      maxOffDiagonal: layer.maxOffDiagonal
    })),
    stackBoundaryResidual: direct.boundaryResidual,
    planarLimit,
    warnings: uniqueWarnings(warnings),
    limitations: [...rigorousRcwa1dStackLimitations]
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
        globalScatteringMatrix: roundScatteringMatrix(draft.scattering.globalScatteringMatrix)
      },
      patternedInterfaceCascade: draft.patternedInterfaceCascade ? {
        ...draft.patternedInterfaceCascade,
        directScatteringResidual: round(draft.patternedInterfaceCascade.directScatteringResidual)
      } : undefined,
      stackBoundaryResidual: roundBoundaryResidual(draft.stackBoundaryResidual)
    }))
  };
}

function buildModalStackLayer(
  layer: RigorousRcwa1dStackLayer,
  spec: RigorousRcwa1dStackSpec,
  normalizedKx: readonly number[],
  orders: readonly number[]
): ModalStackLayer {
  if (layer.kind === "homogeneous-spacer") {
    const q = normalizedKx.map((alpha) => normalizedKzForMaterial(layer.material, alpha));
    const admittance = admittanceFor(layer.material, normalizedKx, spec.polarization);
    const admittanceMatrix = zeroComplexMatrix(normalizedKx.length, normalizedKx.length);
    for (let index = 0; index < normalizedKx.length; index += 1) admittanceMatrix[index]![index] = admittance[index]!;
    return {
      id: layer.id,
      label: layer.label,
      kind: layer.kind,
      thicknessM: layer.thicknessM,
      q,
      electricEigenvectors: identityComplexMatrix(normalizedKx.length),
      admittanceMatrix,
      inverseEpsilonConvolution: homogeneousInverseEpsilonConvolution(layer.material, normalizedKx.length),
      propagation: layerPropagation(q, layer.thicknessM, spec.wavelengthM),
      modeMethod: "homogeneous-diagonal",
      sweeps: 0,
      maxOffDiagonal: 0
    };
  }

  const epsilonConvolution = binaryLamellarConvolutionMatrix(layer, orders);
  const inverseEpsilonConvolution = binaryLamellarInversePermittivityConvolutionMatrix(layer, orders);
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
  return {
    id: layer.id,
    label: layer.label,
    kind: layer.kind,
    thicknessM: layer.thicknessM,
    q: layerModes.q,
    electricEigenvectors: layerModes.electricEigenvectors,
    admittanceMatrix: modalLayerAdmittanceMatrix(layerModes, inverseEpsilonConvolution, spec.polarization),
    inverseEpsilonConvolution,
    propagation: layerPropagation(layerModes.q, layer.thicknessM, spec.wavelengthM),
    modeMethod: layerModes.method,
    sweeps: layerModes.sweeps,
    maxOffDiagonal: layerModes.maxOffDiagonal
  };
}

export function solveRigorousRcwa1dDirectStackLayerFieldSolution(spec: RigorousRcwa1dStackSpec): RigorousRcwa1dStackLayerFieldSolution {
  return solveRigorousRcwa1dStackLayerFieldSolution(spec);
}

export function solveRigorousRcwa1dStackLayerFieldSolution(spec: RigorousRcwa1dStackSpec): RigorousRcwa1dStackLayerFieldSolution {
  const validation = validateStackSpec(spec);
  if (validation.blockers.length > 0) throw new Error(`RCWA stack field solution is blocked: ${validation.blockers.join("; ")}`);
  const harmonics = createOddHarmonicSet(spec.harmonicCount);
  const alpha0 = spec.superstrate.refractiveIndex.n * Math.sin(spec.angleRad);
  const normalizedKx = harmonics.orders.map((order) => alpha0 + order * (spec.wavelengthM / spec.periodM));
  const incidentOrderIndex = harmonics.truncationOrder;
  const incidentAdmittance = admittanceFor(spec.superstrate, normalizedKx, spec.polarization);
  const substrateAdmittance = admittanceFor(spec.substrate, normalizedKx, spec.polarization);
  const modalLayers = spec.layers.map((layer) => buildModalStackLayer(layer, spec, normalizedKx, harmonics.orders));
  const boundarySolution = solveDirectModalBoundarySystem({
    normalizedKx,
    incidentAdmittance,
    substrateAdmittance,
    modalLayers,
    incidentSide: "left",
    incidentOrderIndex
  });
  let zCursorM = 0;
  const layers = modalLayers.map((layer, layerIndex): RigorousRcwa1dStackLayerFieldLayerSolution => {
    const zStartM = zCursorM;
    zCursorM += layer.thicknessM;
    return {
      id: layer.id,
      label: layer.label,
      kind: layer.kind,
      thicknessM: layer.thicknessM,
      zStartM,
      zEndM: zCursorM,
      layerQ: layer.q,
      electricEigenvectors: layer.electricEigenvectors,
      layerAdmittance: layer.admittanceMatrix,
      inverseEpsilonConvolution: layer.inverseEpsilonConvolution,
      forwardModalAmplitudes: boundarySolution.layerModalAmplitudes[layerIndex]!.forward,
      backwardModalAmplitudes: boundarySolution.layerModalAmplitudes[layerIndex]!.backward,
      propagationFactors: layer.propagation
    };
  });
  const draft = {
    schema: "emmicro.maxwell.rigorousRcwa1dStack.layerFieldSolution.v1" as const,
    id: `${spec.id}-direct-stack-field-solution`,
    label: `${spec.label} direct stack field solution`,
    method: "left-incident-direct-modal-stack-field-solution" as const,
    polarization: spec.polarization,
    wavelengthM: spec.wavelengthM,
    periodM: spec.periodM,
    totalThicknessM: zCursorM,
    harmonicCount: harmonics.count,
    orders: harmonics.orders,
    normalizedKx,
    incidentOrderIndex,
    layers,
    leftOutgoing: boundarySolution.leftOutgoing,
    rightOutgoing: boundarySolution.rightOutgoing,
    boundaryResidual: boundarySolution.boundaryResidual
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      layers: draft.layers.map((layer) => ({
        ...layer,
        zStartM: round(layer.zStartM),
        zEndM: round(layer.zEndM),
        layerQ: layer.layerQ.map((value) => cround(value)),
        electricEigenvectors: roundComplexMatrix(layer.electricEigenvectors),
        layerAdmittance: roundComplexMatrix(layer.layerAdmittance),
        inverseEpsilonConvolution: roundComplexMatrix(layer.inverseEpsilonConvolution),
        forwardModalAmplitudes: layer.forwardModalAmplitudes.map((value) => cround(value)),
        backwardModalAmplitudes: layer.backwardModalAmplitudes.map((value) => cround(value)),
        propagationFactors: layer.propagationFactors.map((value) => cround(value))
      })),
      leftOutgoing: draft.leftOutgoing.map((value) => cround(value)),
      rightOutgoing: draft.rightOutgoing.map((value) => cround(value)),
      boundaryResidual: roundBoundaryResidualColumn(draft.boundaryResidual)
    }))
  };
}

function layerPropagation(q: readonly Complex[], thicknessM: number, wavelengthM: number): Complex[] {
  const k0d = (2 * Math.PI * thicknessM) / wavelengthM;
  return q.map((value) => complexExpI(cscale(value, k0d)));
}

function solveDirectModalStackScattering(input: {
  normalizedKx: readonly number[];
  incidentAdmittance: readonly Complex[];
  substrateAdmittance: readonly Complex[];
  modalLayers: readonly ModalStackLayer[];
}): { scatteringMatrix: RcwaScatteringMatrix; boundaryResidual: RigorousRcwa1dBoundaryResidual; boundaryEquationCount: number } {
  const n = input.normalizedKx.length;
  const scatteringMatrix = createZeroScatteringMatrix(n);
  const columns: RigorousRcwa1dBoundaryResidual["columns"] = [];
  for (let incidentOrderIndex = 0; incidentOrderIndex < n; incidentOrderIndex += 1) {
    const leftIncident = solveDirectModalBoundarySystem({
      ...input,
      incidentSide: "left",
      incidentOrderIndex
    });
    const rightIncident = solveDirectModalBoundarySystem({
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
    },
    boundaryEquationCount: n * 2 * (input.modalLayers.length + 1)
  };
}

function solveModalInterfaceCascade(input: {
  incidentAdmittance: readonly Complex[];
  substrateAdmittance: readonly Complex[];
  modalLayers: readonly ModalStackLayer[];
}): { scatteringMatrix: RcwaScatteringMatrix; cascadeStageCount: number } {
  const n = input.incidentAdmittance.length;
  const stages: RcwaScatteringMatrix[] = [];
  stages.push(interfaceScatteringFromBases(homogeneousModalBasis(input.incidentAdmittance), modalInterfaceBasis(input.modalLayers[0]!)));
  for (let layerIndex = 0; layerIndex < input.modalLayers.length; layerIndex += 1) {
    stages.push(modalPropagationScatteringMatrix(input.modalLayers[layerIndex]!));
    if (layerIndex < input.modalLayers.length - 1) {
      stages.push(interfaceScatteringFromBases(
        modalInterfaceBasis(input.modalLayers[layerIndex]!),
        modalInterfaceBasis(input.modalLayers[layerIndex + 1]!)
      ));
    }
  }
  stages.push(interfaceScatteringFromBases(
    modalInterfaceBasis(input.modalLayers[input.modalLayers.length - 1]!),
    homogeneousModalBasis(input.substrateAdmittance)
  ));
  return {
    scatteringMatrix: stages.reduce((cascade, stage) => redhefferStarProduct(cascade, stage), createTransparentScatteringMatrix(n)),
    cascadeStageCount: stages.length
  };
}

type ModalInterfaceBasis = {
  electricEigenvectors: ComplexMatrix;
  admittanceMatrix: ComplexMatrix;
};

function modalInterfaceBasis(layer: ModalStackLayer): ModalInterfaceBasis {
  return {
    electricEigenvectors: layer.electricEigenvectors,
    admittanceMatrix: layer.admittanceMatrix
  };
}

function homogeneousModalBasis(admittance: readonly Complex[]): ModalInterfaceBasis {
  const basis = identityComplexMatrix(admittance.length);
  const admittanceMatrix = zeroComplexMatrix(admittance.length, admittance.length);
  for (let index = 0; index < admittance.length; index += 1) admittanceMatrix[index]![index] = admittance[index]!;
  return {
    electricEigenvectors: basis,
    admittanceMatrix
  };
}

function interfaceScatteringFromBases(left: ModalInterfaceBasis, right: ModalInterfaceBasis): RcwaScatteringMatrix {
  const n = left.electricEigenvectors.length;
  const system = zeroComplexMatrix(2 * n, 2 * n);
  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) {
      system[row]![col] = left.electricEigenvectors[row]![col]!;
      system[row]![col + n] = cscale(right.electricEigenvectors[row]![col]!, -1);
      system[row + n]![col] = cscale(left.admittanceMatrix[row]![col]!, -1);
      system[row + n]![col + n] = cscale(right.admittanceMatrix[row]![col]!, -1);
    }
  }
  const scattering = createZeroScatteringMatrix(n);
  for (let incident = 0; incident < n; incident += 1) {
    const leftRhs = Array.from({ length: 2 * n }, () => complex(0));
    const rightRhs = Array.from({ length: 2 * n }, () => complex(0));
    for (let row = 0; row < n; row += 1) {
      leftRhs[row] = cscale(left.electricEigenvectors[row]![incident]!, -1);
      leftRhs[row + n] = cscale(left.admittanceMatrix[row]![incident]!, -1);
      rightRhs[row] = right.electricEigenvectors[row]![incident]!;
      rightRhs[row + n] = cscale(right.admittanceMatrix[row]![incident]!, -1);
    }
    const leftSolution = solveComplexLinearSystem(system, leftRhs);
    const rightSolution = solveComplexLinearSystem(system, rightRhs);
    for (let output = 0; output < n; output += 1) {
      scattering.s11[output]![incident] = leftSolution[output]!;
      scattering.s21[output]![incident] = leftSolution[output + n]!;
      scattering.s12[output]![incident] = rightSolution[output]!;
      scattering.s22[output]![incident] = rightSolution[output + n]!;
    }
  }
  return scattering;
}

function modalPropagationScatteringMatrix(layer: ModalStackLayer): RcwaScatteringMatrix {
  return createDiagonalScatteringMatrix({
    size: layer.propagation.length,
    s12: layer.propagation,
    s21: layer.propagation
  });
}

function solveDirectModalBoundarySystem(input: {
  normalizedKx: readonly number[];
  incidentAdmittance: readonly Complex[];
  substrateAdmittance: readonly Complex[];
  modalLayers: readonly ModalStackLayer[];
  incidentSide: "left" | "right";
  incidentOrderIndex: number;
}): DirectModalBoundarySolution {
  const n = input.normalizedKx.length;
  const layerCount = input.modalLayers.length;
  if (layerCount === 0) throw new Error("direct modal stack solve requires at least one layer");
  const systemSize = n * (2 * layerCount + 2);
  const matrix = zeroComplexMatrix(systemSize, systemSize);
  const rhs = Array.from({ length: systemSize }, () => complex(0));

  let rowOffset = 0;
  writeExternalLeftBoundaryRows(matrix, rhs, rowOffset, input);
  rowOffset += 2 * n;
  for (let layerIndex = 0; layerIndex < layerCount - 1; layerIndex += 1) {
    writeInternalBoundaryRows(matrix, rowOffset, input.modalLayers[layerIndex]!, input.modalLayers[layerIndex + 1]!, layerIndex, n);
    rowOffset += 2 * n;
  }
  writeExternalRightBoundaryRows(matrix, rhs, rowOffset, input);

  const solution = solveComplexLinearSystem(matrix, rhs);
  return {
    leftOutgoing: solution.slice(0, n),
    rightOutgoing: solution.slice(transmittedOffset(n, layerCount), transmittedOffset(n, layerCount) + n),
    layerModalAmplitudes: input.modalLayers.map((_, layerIndex) => ({
      forward: solution.slice(forwardOffset(n, layerIndex), forwardOffset(n, layerIndex) + n),
      backward: solution.slice(backwardOffset(n, layerIndex), backwardOffset(n, layerIndex) + n)
    })),
    boundaryResidual: boundaryResidualForSystem(matrix, solution, rhs, input.incidentSide, input.incidentOrderIndex)
  };
}

function writeExternalLeftBoundaryRows(
  matrix: ComplexMatrix,
  rhs: Complex[],
  rowOffset: number,
  input: {
    incidentAdmittance: readonly Complex[];
    modalLayers: readonly ModalStackLayer[];
    incidentSide: "left" | "right";
    incidentOrderIndex: number;
  }
): void {
  const n = input.incidentAdmittance.length;
  const first = input.modalLayers[0]!;
  for (let harmonic = 0; harmonic < n; harmonic += 1) {
    const incidentDelta = harmonic === input.incidentOrderIndex ? complex(1) : complex(0);
    const leftDelta = input.incidentSide === "left" ? incidentDelta : complex(0);
    const eRow = rowOffset + harmonic;
    const hRow = rowOffset + n + harmonic;

    matrix[eRow]![harmonic] = complex(1);
    rhs[eRow] = cscale(leftDelta, -1);

    matrix[hRow]![harmonic] = cscale(input.incidentAdmittance[harmonic]!, -1);
    rhs[hRow] = cscale(cmul(input.incidentAdmittance[harmonic]!, leftDelta), -1);

    for (let mode = 0; mode < n; mode += 1) {
      const forward = forwardOffset(n, 0) + mode;
      const backward = backwardOffset(n, 0) + mode;
      const w = first.electricEigenvectors[harmonic]![mode]!;
      const v = first.admittanceMatrix[harmonic]![mode]!;
      const x = first.propagation[mode]!;
      matrix[eRow]![forward] = cscale(w, -1);
      matrix[eRow]![backward] = cscale(cmul(w, x), -1);
      matrix[hRow]![forward] = cscale(v, -1);
      matrix[hRow]![backward] = cmul(v, x);
    }
  }
}

function writeInternalBoundaryRows(
  matrix: ComplexMatrix,
  rowOffset: number,
  leftLayer: ModalStackLayer,
  rightLayer: ModalStackLayer,
  layerIndex: number,
  n: number
): void {
  for (let harmonic = 0; harmonic < n; harmonic += 1) {
    const eRow = rowOffset + harmonic;
    const hRow = rowOffset + n + harmonic;
    for (let mode = 0; mode < n; mode += 1) {
      const leftForward = forwardOffset(n, layerIndex) + mode;
      const leftBackward = backwardOffset(n, layerIndex) + mode;
      const rightForward = forwardOffset(n, layerIndex + 1) + mode;
      const rightBackward = backwardOffset(n, layerIndex + 1) + mode;
      const wl = leftLayer.electricEigenvectors[harmonic]![mode]!;
      const vl = leftLayer.admittanceMatrix[harmonic]![mode]!;
      const xl = leftLayer.propagation[mode]!;
      const wr = rightLayer.electricEigenvectors[harmonic]![mode]!;
      const vr = rightLayer.admittanceMatrix[harmonic]![mode]!;
      const xr = rightLayer.propagation[mode]!;

      matrix[eRow]![leftForward] = cmul(wl, xl);
      matrix[eRow]![leftBackward] = wl;
      matrix[eRow]![rightForward] = cscale(wr, -1);
      matrix[eRow]![rightBackward] = cscale(cmul(wr, xr), -1);

      matrix[hRow]![leftForward] = cmul(vl, xl);
      matrix[hRow]![leftBackward] = cscale(vl, -1);
      matrix[hRow]![rightForward] = cscale(vr, -1);
      matrix[hRow]![rightBackward] = cmul(vr, xr);
    }
  }
}

function writeExternalRightBoundaryRows(
  matrix: ComplexMatrix,
  rhs: Complex[],
  rowOffset: number,
  input: {
    substrateAdmittance: readonly Complex[];
    modalLayers: readonly ModalStackLayer[];
    incidentSide: "left" | "right";
    incidentOrderIndex: number;
  }
): void {
  const n = input.substrateAdmittance.length;
  const layerCount = input.modalLayers.length;
  const last = input.modalLayers[layerCount - 1]!;
  const rightOutgoingOffset = transmittedOffset(n, layerCount);
  for (let harmonic = 0; harmonic < n; harmonic += 1) {
    const incidentDelta = harmonic === input.incidentOrderIndex ? complex(1) : complex(0);
    const rightDelta = input.incidentSide === "right" ? incidentDelta : complex(0);
    const eRow = rowOffset + harmonic;
    const hRow = rowOffset + n + harmonic;

    matrix[eRow]![rightOutgoingOffset + harmonic] = complex(1);
    rhs[eRow] = cscale(rightDelta, -1);

    matrix[hRow]![rightOutgoingOffset + harmonic] = input.substrateAdmittance[harmonic]!;
    rhs[hRow] = cmul(input.substrateAdmittance[harmonic]!, rightDelta);

    for (let mode = 0; mode < n; mode += 1) {
      const forward = forwardOffset(n, layerCount - 1) + mode;
      const backward = backwardOffset(n, layerCount - 1) + mode;
      const w = last.electricEigenvectors[harmonic]![mode]!;
      const v = last.admittanceMatrix[harmonic]![mode]!;
      const x = last.propagation[mode]!;
      matrix[eRow]![forward] = cscale(cmul(w, x), -1);
      matrix[eRow]![backward] = cscale(w, -1);
      matrix[hRow]![forward] = cscale(cmul(v, x), -1);
      matrix[hRow]![backward] = v;
    }
  }
}

function forwardOffset(n: number, layerIndex: number): number {
  return n + layerIndex * 2 * n;
}

function backwardOffset(n: number, layerIndex: number): number {
  return forwardOffset(n, layerIndex) + n;
}

function transmittedOffset(n: number, layerCount: number): number {
  return n + layerCount * 2 * n;
}

function boundaryResidualForSystem(
  matrix: ComplexMatrix,
  solution: readonly Complex[],
  rhs: readonly Complex[],
  incidentSide: "left" | "right",
  incidentOrderIndex: number
): RigorousRcwa1dBoundaryResidual["columns"][number] {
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

function modalLayerAdmittanceMatrix(layerModes: RcwaLayerEigenmodes, inverseEpsilonConvolution: ComplexMatrix, polarization: MaxwellPolarization): ComplexMatrix {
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

function homogeneousInverseEpsilonConvolution(material: MaxwellMaterialSample, size: number): ComplexMatrix {
  const matrix = zeroComplexMatrix(size, size);
  const inverseEpsilon = cdiv(complex(1), relativePermittivityFromIndex(material.refractiveIndex));
  for (let index = 0; index < size; index += 1) matrix[index]![index] = inverseEpsilon;
  return matrix;
}

function validateStackSpec(spec: RigorousRcwa1dStackSpec): { blockers: string[]; warnings: SolverWarning[] } {
  if (spec.wavelengthM <= 0 || !Number.isFinite(spec.wavelengthM)) throw new Error("RCWA stack wavelengthM must be positive");
  if (spec.periodM <= 0 || !Number.isFinite(spec.periodM)) throw new Error("RCWA stack periodM must be positive");
  if (!Number.isFinite(spec.angleRad) || Math.abs(spec.angleRad) >= Math.PI / 2) throw new Error("RCWA stack angleRad must be finite and below grazing");
  if (!Number.isFinite(spec.harmonicCount) || spec.harmonicCount < 1) throw new Error("RCWA stack harmonicCount must be positive");
  const blockers: string[] = [];
  const warnings: SolverWarning[] = [{
    code: "maxwell.rcwa1dStack.scope",
    message: "1D patterned stack v0 supports spacer-separated Redheffer cascading and direct global-boundary mode matching for adjacent vertical patterned layers."
  }];
  for (let index = 0; index < spec.layers.length; index += 1) {
    const layer = spec.layers[index]!;
    if (layer.thicknessM <= 0 || !Number.isFinite(layer.thicknessM)) throw new Error(`RCWA stack layer ${layer.id} thicknessM must be positive`);
    if (layer.kind === "patterned-layer" && (layer.dutyCycle < 0 || layer.dutyCycle > 1 || !Number.isFinite(layer.dutyCycle))) throw new Error(`RCWA stack patterned layer ${layer.id} dutyCycle must be between 0 and 1`);
  }
  return { blockers, warnings };
}

function hasAdjacentPatternedLayers(layers: readonly RigorousRcwa1dStackLayer[]): boolean {
  return layers.some((layer, index) => layer.kind === "patterned-layer" && layers[index + 1]?.kind === "patterned-layer");
}

function nextPortMedium(layers: readonly RigorousRcwa1dStackLayer[], patternedIndex: number, substrate: MaxwellMaterialSample): MaxwellMaterialSample {
  for (let index = patternedIndex + 1; index < layers.length; index += 1) {
    const layer = layers[index]!;
    if (layer.kind === "homogeneous-spacer") return layer.material;
    if (layer.kind === "patterned-layer") break;
  }
  return substrate;
}

function interfaceScatteringMatrix(left: MaxwellMaterialSample, right: MaxwellMaterialSample, normalizedKx: readonly number[], polarization: MaxwellPolarization): RcwaScatteringMatrix {
  const leftAdmittance = admittanceFor(left, normalizedKx, polarization);
  const rightAdmittance = admittanceFor(right, normalizedKx, polarization);
  const s11: Complex[] = [];
  const s12: Complex[] = [];
  const s21: Complex[] = [];
  const s22: Complex[] = [];
  for (let index = 0; index < normalizedKx.length; index += 1) {
    const yl = leftAdmittance[index]!;
    const yr = rightAdmittance[index]!;
    const denominator = cadd(yl, yr);
    s11.push(cdiv(csub(yl, yr), denominator));
    s21.push(cdiv(cscale(yl, 2), denominator));
    s12.push(cdiv(cscale(yr, 2), denominator));
    s22.push(cdiv(csub(yr, yl), denominator));
  }
  return createDiagonalScatteringMatrix({ size: normalizedKx.length, s11, s12, s21, s22 });
}

function propagationScatteringMatrix(material: MaxwellMaterialSample, normalizedKx: readonly number[], polarization: MaxwellPolarization, thicknessM: number, wavelengthM: number): RcwaScatteringMatrix {
  const q = normalizedKx.map((alpha) => normalizedKzForMaterial(material, alpha));
  const k0d = (2 * Math.PI * thicknessM) / wavelengthM;
  const phase = q.map((value) => complexExpI(cscale(value, k0d)));
  return createDiagonalScatteringMatrix({ size: normalizedKx.length, s12: phase, s21: phase });
}

function admittanceFor(material: MaxwellMaterialSample, normalizedKx: readonly number[], polarization: MaxwellPolarization): Complex[] {
  const index = propagationIndex(material);
  return normalizedKx.map((alpha) => {
    const q = normalizedKzForMaterial(material, alpha);
    return polarization === "TE" ? q : cdiv(q, relativePermittivityFromIndex(material.refractiveIndex));
  });
}

function normalizedKzForMaterial(material: MaxwellMaterialSample, normalizedKx: number): Complex {
  const index = propagationIndex(material);
  let value = csqrt(csub(cmul(index, index), complex(normalizedKx * normalizedKx)));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) value = cscale(value, -1);
  return value;
}

function propagationIndex(material: MaxwellMaterialSample): Complex {
  const index = complexIndex(material);
  return complex(index.re, Math.abs(index.im));
}

function powerRatio(amplitude: Complex, orderAdmittance: Complex, incidentAdmittance: Complex): number {
  return Math.max(0, (orderAdmittance.re / Math.max(1e-15, incidentAdmittance.re)) * cabs2(amplitude));
}

function planarLimitReport(spec: RigorousRcwa1dStackSpec, totalReflectance: number, totalTransmittance: number): RigorousRcwa1dStackComputedResult["planarLimit"] | undefined {
  const layers: PlanarTmmLayer[] = [];
  for (const layer of spec.layers) {
    if (layer.kind === "homogeneous-spacer") {
      layers.push({ id: layer.id, label: layer.label, material: layer.material, thicknessM: layer.thicknessM });
      continue;
    }
    const material = planarEquivalentMaterial(layer);
    if (!material) return undefined;
    layers.push({ id: layer.id, label: layer.label, material, thicknessM: layer.thicknessM });
  }
  const tmm = runPlanarTmm({
    id: `${spec.id}-planar-limit`,
    label: `${spec.label} planar limit`,
    wavelengthM: spec.wavelengthM,
    angleRad: spec.angleRad,
    polarization: spec.polarization,
    incidentMedium: spec.superstrate,
    substrateMedium: spec.substrate,
    layers
  });
  return {
    applicable: true,
    reflectanceResidual: Math.abs(totalReflectance - tmm.reflectance),
    transmittanceResidual: Math.abs(totalTransmittance - tmm.transmittance),
    tmmResultHash: tmm.resultHash
  };
}

function planarEquivalentMaterial(layer: RigorousRcwa1dPatternedStackLayer): MaxwellMaterialSample | undefined {
  if (layer.dutyCycle === 1) return layer.gratingMaterial;
  if (layer.dutyCycle === 0) return layer.backgroundMaterial;
  if (sameMaterial(layer.gratingMaterial, layer.backgroundMaterial)) return layer.gratingMaterial;
  return undefined;
}

function sameMaterial(a: MaxwellMaterialSample, b: MaxwellMaterialSample): boolean {
  return Math.abs(a.refractiveIndex.n - b.refractiveIndex.n) < 1e-14 && Math.abs(a.refractiveIndex.k - b.refractiveIndex.k) < 1e-14;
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

function scatteringResidual(left: RcwaScatteringMatrix, right: RcwaScatteringMatrix): number {
  return Math.max(
    maxComplexMatrixAbs(subtractComplexMatrices(left.s11, right.s11)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s12, right.s12)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s21, right.s21)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s22, right.s22))
  );
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function roundBoundaryResidual(residual: RigorousRcwa1dBoundaryResidual | undefined): RigorousRcwa1dBoundaryResidual | undefined {
  if (!residual) return undefined;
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

function roundBoundaryResidualColumn(column: RigorousRcwa1dBoundaryResidual["columns"][number]): RigorousRcwa1dBoundaryResidual["columns"][number] {
  return {
    ...column,
    maxAbsResidual: round(column.maxAbsResidual),
    maxRelativeResidual: round(column.maxRelativeResidual)
  };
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
