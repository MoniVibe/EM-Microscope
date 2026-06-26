import { complex, type Complex } from "./complex";
import { complexIndex } from "./materials";
import { runPlanarTmm, type MaxwellPolarization, type PlanarTmmInput, type PlanarTmmResult } from "./planarTmm";
import { runRcwaPreview, type RcwaPreviewResult, type RcwaPreviewSpec } from "./rcwaPreview";
import type { Fdtd2dState } from "../fdtd/fdtd2dSandbox";
import {
  diffractionOrderWavevector,
  polarizationBasisForK,
  type ComplexRefractiveIndexLike
} from "../physics/conventions";
import {
  complexVec3,
  normalizeVec3,
  planeWaveMagneticField,
  poyntingFluxThroughNormal,
  realVectorToComplexVec3,
  type PhysicsComplexVec3,
  type PhysicsVec3
} from "../physics/fields";
import {
  createModalScatteringResult,
  createSolverDiagnostics,
  type CoherentMode,
  type ComplexFieldMonitorSample,
  type DiffractionOrderAmplitude,
  type ModalScatteringResult,
  type SolverDiagnostics
} from "../physics/modes";

export type Fdtd2dFieldContract = {
  schema: "emmicro.physics.fdtd2dFieldContract.v1";
  sceneHash: string;
  step: number;
  polarization: "TMz";
  samples: ComplexFieldMonitorSample[];
  diagnostics: SolverDiagnostics;
};

export function planarTmmToModalScattering(input: PlanarTmmInput, result: PlanarTmmResult = runPlanarTmm(input)): ModalScatteringResult {
  const incidentIndex = complexIndex(input.incidentMedium);
  const substrateIndex = complexIndex(input.substrateMedium);
  const angle = input.angleRad;
  const incidentMode = coherentPlaneWaveMode({
    id: `${input.id}-incident-mode`,
    wavelengthM: input.wavelengthM,
    polarization: input.polarization,
    refractiveIndex: { n: incidentIndex.re, k: Math.abs(incidentIndex.im) },
    angleRad: angle,
    direction: "transmission",
    amplitude: complex(1),
    referencePlaneId: input.id
  });
  const reflected = orderFromPlanarAmplitude({
    id: `${input.id}-r00`,
    wavelengthM: input.wavelengthM,
    polarization: input.polarization,
    refractiveIndex: { n: incidentIndex.re, k: Math.abs(incidentIndex.im) },
    angleRad: angle,
    direction: "reflection",
    amplitude: result.amplitudeReflection,
    powerFraction: result.reflectance
  });
  const transmitted = orderFromPlanarAmplitude({
    id: `${input.id}-t00`,
    wavelengthM: input.wavelengthM,
    polarization: input.polarization,
    refractiveIndex: { n: substrateIndex.re, k: Math.abs(substrateIndex.im) },
    angleRad: angle,
    direction: "transmission",
    amplitude: result.amplitudeTransmission,
    powerFraction: result.transmittance
  });
  return createModalScatteringResult({
    id: `${input.id}-modal-contract`,
    label: `${input.label} modal field contract`,
    incidentModes: [incidentMode],
    reflectedOrders: [reflected],
    transmittedOrders: [transmitted],
    sourceResultHash: result.resultHash,
    diagnostics: createSolverDiagnostics({
      solverKind: "planar-tmm",
      solverVersion: "planarTmm.contract.v1",
      energyResidual: result.energyBalanceError,
      warnings: [
        ...result.warnings.map((warning) => warning.message),
        "Planar adapter exposes only the specular m=0,n=0 order because TMM has no lateral periodicity."
      ],
      approximationLabels: ["planar-multilayer-special-case"]
    })
  });
}

export function rcwaPreviewToModalScattering(input: RcwaPreviewSpec, result: RcwaPreviewResult = runRcwaPreview(input)): ModalScatteringResult {
  const incidentMode = coherentPlaneWaveMode({
    id: `${input.id}-incident-mode`,
    wavelengthM: input.wavelengthM,
    polarization: input.polarization,
    refractiveIndex: input.superstrate.refractiveIndex,
    angleRad: input.angleRad,
    direction: "transmission",
    amplitude: complex(1),
    referencePlaneId: input.id
  });
  const reflectedOrders = result.orders.map((order) => orderFromRcwaPreview(input, order.order, "reflection", order.reflectedEfficiency, order.reflectedStatus === "propagating"));
  const transmittedOrders = result.orders.map((order) => orderFromRcwaPreview(input, order.order, "transmission", order.transmittedEfficiency, order.transmittedStatus === "propagating"));
  return createModalScatteringResult({
    id: `${input.id}-modal-contract`,
    label: `${input.label} heuristic RCWA modal field contract`,
    incidentModes: [incidentMode],
    reflectedOrders,
    transmittedOrders,
    sourceResultHash: result.resultHash,
    diagnostics: createSolverDiagnostics({
      solverKind: "heuristic-preview",
      solverVersion: "rcwaPreview.contract.v1",
      energyResidual: result.energyBalanceError,
      harmonicTruncation: [result.harmonicCount, 1],
      warnings: [
        ...result.warnings.map((warning) => warning.message),
        "Not a Maxwell RCWA solution: existing preview has no complex phase per order, so adapter uses real-amplitude placeholders from order power."
      ],
      approximationLabels: ["heuristic-order-power-redistribution", "effective-layer-tmm-bridge"]
    })
  });
}

export function fdtd2dStateToFieldContract(
  state: Fdtd2dState,
  options: { stride?: number; maxSamples?: number; zM?: number } = {}
): Fdtd2dFieldContract {
  const stride = Math.max(1, Math.floor(options.stride ?? Math.ceil(Math.sqrt((state.scene.grid.nx * state.scene.grid.ny) / 256))));
  const maxSamples = Math.max(1, Math.floor(options.maxSamples ?? 512));
  const samples: ComplexFieldMonitorSample[] = [];
  for (let y = 0; y < state.scene.grid.ny && samples.length < maxSamples; y += stride) {
    for (let x = 0; x < state.scene.grid.nx && samples.length < maxSamples; x += stride) {
      const index = y * state.scene.grid.nx + x;
      const electricField = complexVec3(complex(0), complex(0), complex(state.ez[index] ?? 0));
      const magneticField = complexVec3(complex(state.hx[index] ?? 0), complex(state.hy[index] ?? 0), complex(0));
      samples.push({
        id: `fdtd2d-${x}-${y}`,
        positionM: [x * state.scene.grid.dxUm * 1e-6, y * state.scene.grid.dxUm * 1e-6, options.zM ?? 0],
        electricField,
        magneticField,
        normal: [1, 0, 0],
        normalizedFlux: poyntingFluxThroughNormal(electricField, magneticField, [1, 0, 0]),
        materialId: materialLabel(state.material[index] ?? 0)
      });
    }
  }
  return {
    schema: "emmicro.physics.fdtd2dFieldContract.v1",
    sceneHash: state.scene.sceneHash,
    step: state.step,
    polarization: "TMz",
    samples,
    diagnostics: createSolverDiagnostics({
      solverKind: "fdtd",
      solverVersion: "fdtd2dSandbox.contract.v1",
      spatialResolutionM: state.scene.grid.dxUm * 1e-6,
      warnings: [
        ...state.warnings.map((warning) => warning.message),
        "2D FDTD contract exports instantaneous real TMz Ez/Hx/Hy samples with zero imaginary phase; this is not a frequency-domain near-to-far E/H export."
      ],
      approximationLabels: ["bounded-2d-tmz-diagnostic", "instantaneous-real-field"]
    })
  };
}

function coherentPlaneWaveMode(input: {
  id: string;
  wavelengthM: number;
  polarization: MaxwellPolarization;
  refractiveIndex: ComplexRefractiveIndexLike;
  angleRad: number;
  direction: "reflection" | "transmission";
  amplitude: Complex;
  referencePlaneId: string;
}): CoherentMode {
  const sign = input.direction === "reflection" ? -1 : 1;
  const kHat: PhysicsVec3 = normalizeVec3([Math.sin(input.angleRad), 0, sign * Math.cos(input.angleRad)]);
  const electricField = electricFieldForPolarization(input.polarization, input.amplitude, kHat);
  return {
    id: input.id,
    wavelengthM: input.wavelengthM,
    weight: 1,
    normalization: "unit-power",
    referencePlaneId: input.referencePlaneId,
    kHat,
    electricField,
    magneticField: planeWaveMagneticField(kHat, electricField, Math.max(1e-9, input.refractiveIndex.n)),
    statisticalModeIndex: 0
  };
}

function orderFromPlanarAmplitude(input: {
  id: string;
  wavelengthM: number;
  polarization: MaxwellPolarization;
  refractiveIndex: ComplexRefractiveIndexLike;
  angleRad: number;
  direction: "reflection" | "transmission";
  amplitude: Complex;
  powerFraction: number;
}): DiffractionOrderAmplitude {
  const k0 = (2 * Math.PI) / input.wavelengthM;
  const kx = input.refractiveIndex.n * k0 * Math.sin(input.angleRad);
  const wavevector = diffractionOrderWavevector({
    wavelengthM: input.wavelengthM,
    refractiveIndex: input.refractiveIndex,
    incidentKParallel: [kx, 0],
    reciprocalLattice1: [0, 0],
    reciprocalLattice2: [0, 0],
    order: [0, 0],
    direction: input.direction
  });
  const sign = input.direction === "reflection" ? -1 : 1;
  const kHat = normalizeVec3([Math.sin(input.angleRad), 0, sign * Math.cos(input.angleRad)]);
  const electricField = electricFieldForPolarization(input.polarization, input.amplitude, kHat);
  return {
    m: 0,
    n: 0,
    k: wavevector.k,
    electricField,
    magneticField: planeWaveMagneticField(kHat, electricField, Math.max(1e-9, input.refractiveIndex.n)),
    propagating: wavevector.propagating,
    direction: input.direction,
    powerFraction: input.powerFraction,
    basis: "cartesian"
  };
}

function orderFromRcwaPreview(
  input: RcwaPreviewSpec,
  order: number,
  direction: "reflection" | "transmission",
  powerFraction: number,
  propagating: boolean
): DiffractionOrderAmplitude {
  const medium = direction === "reflection" ? input.superstrate : input.substrate;
  const k0 = (2 * Math.PI) / input.wavelengthM;
  const incidentKx = input.superstrate.refractiveIndex.n * k0 * Math.sin(input.angleRad);
  const wavevector = diffractionOrderWavevector({
    wavelengthM: input.wavelengthM,
    refractiveIndex: medium.refractiveIndex,
    incidentKParallel: [incidentKx, 0],
    reciprocalLattice1: [(2 * Math.PI) / input.periodM, 0],
    reciprocalLattice2: [0, 0],
    order: [order, 0],
    direction
  });
  const amplitude = complex(Math.sqrt(Math.max(0, powerFraction)));
  const kHat = normalizeVec3([wavevector.k[0].re, wavevector.k[1].re, wavevector.k[2].re], [0, 0, direction === "reflection" ? -1 : 1]);
  const electricField = electricFieldForPolarization(input.polarization, amplitude, kHat);
  return {
    m: order,
    n: 0,
    k: wavevector.k,
    electricField,
    magneticField: planeWaveMagneticField(kHat, electricField, Math.max(1e-9, medium.refractiveIndex.n)),
    propagating,
    direction,
    powerFraction,
    basis: "cartesian",
    approximation: "real-amplitude placeholder; RCWA preview does not compute complex order phase"
  };
}

function electricFieldForPolarization(polarization: MaxwellPolarization, amplitude: Complex, kHat: PhysicsVec3): PhysicsComplexVec3 {
  const { sHat, pHat } = polarizationBasisForK(kHat);
  const basis = polarization === "TE" ? sHat : pHat;
  const basisField = realVectorToComplexVec3(basis);
  return [
    { re: basisField[0].re * amplitude.re - basisField[0].im * amplitude.im, im: basisField[0].re * amplitude.im + basisField[0].im * amplitude.re },
    { re: basisField[1].re * amplitude.re - basisField[1].im * amplitude.im, im: basisField[1].re * amplitude.im + basisField[1].im * amplitude.re },
    { re: basisField[2].re * amplitude.re - basisField[2].im * amplitude.im, im: basisField[2].re * amplitude.im + basisField[2].im * amplitude.re },
  ];
}

function materialLabel(value: number): string {
  if (value === 1) return "dielectric";
  if (value === 2) return "absorbing";
  if (value === 3) return "pec";
  return "background";
}
