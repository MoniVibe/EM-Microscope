import { cadd, cmul, complex, cscale, type Complex } from "../maxwell/complex";
import { polarizationBasisForK } from "../physics/conventions";
import {
  complexVec3,
  normalizeVec3,
  planeWaveMagneticField,
  scaleComplexVec3,
  type PhysicsComplexVec3,
  type PhysicsVec3
} from "../physics/fields";
import type { CoherentMode } from "../physics/modes";

export type SourceAverageAxis = "wavelength" | "source-angle" | "polarization" | "temporal" | "emitter-orientation" | "detector-exposure";
export type SourceCoherenceKind = "mutually-coherent" | "mutually-incoherent" | "coherent-mode-decomposition";

export type SourcePolarization =
  | { kind: "linear"; angleRad: number }
  | { kind: "jones-sp"; s: Complex; p: Complex }
  | { kind: "circular"; handedness: "left" | "right" }
  | { kind: "unpolarized" };

export type AngularModeSample = {
  kHat: PhysicsVec3;
  weight: number;
  phaseRad?: number;
  polarization?: SourcePolarization;
  statisticalModeIndex?: number;
};

export type SpectralSample = {
  wavelengthM: number;
  weight: number;
};

export type PhysicalSourceBase = {
  id: string;
  label: string;
  referencePlaneId: string;
  powerW?: number;
};

export type MonochromaticLaserSource = PhysicalSourceBase & {
  kind: "monochromatic-laser";
  wavelengthM: number;
  kHat?: PhysicsVec3;
  polarization: SourcePolarization;
  linewidthHz?: number;
};

export type GaussianBeamSource = PhysicalSourceBase & {
  kind: "gaussian-beam";
  wavelengthM: number;
  waistM: number;
  focusPositionM: PhysicsVec3;
  propagationKHat?: PhysicsVec3;
  polarization: SourcePolarization;
  angularSampleCount: number;
  mSquared?: number;
};

export type KohlerIlluminationSource = PhysicalSourceBase & {
  kind: "kohler-illumination";
  wavelengthM: number;
  sourceNA: number;
  condenserNA?: number;
  sampleCount: number;
  polarization: SourcePolarization;
};

export type MeasuredIlluminationSource = PhysicalSourceBase & {
  kind: "measured-illumination";
  coherence: SourceCoherenceKind;
  averageAxes: SourceAverageAxis[];
  samples: Array<AngularModeSample & SpectralSample>;
};

export type ElectricDipoleSource = PhysicalSourceBase & {
  kind: "electric-dipole";
  wavelengthM: number;
  positionM: PhysicsVec3;
  orientation: PhysicsVec3;
  spectrum?: SpectralSample[];
};

export type PhysicalSource =
  | MonochromaticLaserSource
  | GaussianBeamSource
  | KohlerIlluminationSource
  | MeasuredIlluminationSource
  | ElectricDipoleSource;

export type CompiledSourceModeSet = {
  schema: "emmicro.sources.compiledModes.v1";
  sourceId: string;
  sourceKind: PhysicalSource["kind"];
  modes: CoherentMode[];
  coherence: {
    kind: SourceCoherenceKind;
    fieldSummedWithinStatisticalMode: true;
    intensitySummedAcrossStatisticalModes: true;
    averageAxes: SourceAverageAxis[];
  };
  warnings: string[];
};

export function compilePhysicalSourceToCoherentModes(source: PhysicalSource): CompiledSourceModeSet {
  if (source.kind === "electric-dipole") {
    return {
      schema: "emmicro.sources.compiledModes.v1",
      sourceId: source.id,
      sourceKind: source.kind,
      modes: [],
      coherence: {
        kind: "mutually-coherent",
        fieldSummedWithinStatisticalMode: true,
        intensitySummedAcrossStatisticalModes: true,
        averageAxes: ["emitter-orientation"]
      },
      warnings: [
        "Electric dipole sources require an FDTD/current-source backend; no plane-wave coherent modes are emitted by this compiler."
      ]
    };
  }

  const modes = source.kind === "monochromatic-laser"
    ? compileLaser(source)
    : source.kind === "gaussian-beam"
      ? compileGaussianBeam(source)
      : source.kind === "kohler-illumination"
        ? compileKohler(source)
        : compileMeasured(source);
  const averageAxes = sourceAverageAxes(source);
  return {
    schema: "emmicro.sources.compiledModes.v1",
    sourceId: source.id,
    sourceKind: source.kind,
    modes,
    coherence: {
      kind: sourceCoherenceKind(source),
      fieldSummedWithinStatisticalMode: true,
      intensitySummedAcrossStatisticalModes: true,
      averageAxes
    },
    warnings: sourceWarnings(source, modes, averageAxes)
  };
}

export function kHatFromDirectionCosines(kx: number, ky: number, forwardZ = true): PhysicsVec3 {
  const transverse2 = kx * kx + ky * ky;
  if (transverse2 > 1 + 1e-12) throw new Error("direction cosines exceed unit sphere");
  const kz = Math.sqrt(Math.max(0, 1 - transverse2)) * (forwardZ ? 1 : -1);
  return normalizeVec3([kx, ky, kz]);
}

export function polarizationJonesComponents(polarization: SourcePolarization): Array<{ label: string; s: Complex; p: Complex; statisticalOffset: number }> {
  if (polarization.kind === "unpolarized") {
    return [
      { label: "s", s: complex(1), p: complex(0), statisticalOffset: 0 },
      { label: "p", s: complex(0), p: complex(1), statisticalOffset: 1 }
    ];
  }
  if (polarization.kind === "linear") {
    return [{ label: "linear", s: complex(Math.cos(polarization.angleRad)), p: complex(Math.sin(polarization.angleRad)), statisticalOffset: 0 }];
  }
  if (polarization.kind === "circular") {
    const handedness = polarization.handedness === "left" ? 1 : -1;
    return [{ label: polarization.handedness, s: complex(Math.SQRT1_2), p: complex(0, handedness * Math.SQRT1_2), statisticalOffset: 0 }];
  }
  return [{ label: "jones", s: polarization.s, p: polarization.p, statisticalOffset: 0 }];
}

function compileLaser(source: MonochromaticLaserSource): CoherentMode[] {
  return modesForAngularSamples({
    source,
    wavelengthM: source.wavelengthM,
    angularSamples: [{ kHat: source.kHat ?? [0, 0, 1], weight: 1, polarization: source.polarization }],
    statisticalModeForSample: () => 0
  });
}

function compileGaussianBeam(source: GaussianBeamSource): CoherentMode[] {
  if (source.waistM <= 0) throw new Error("gaussian-beam waistM must be positive");
  const count = Math.max(1, Math.round(source.angularSampleCount));
  const k0 = normalizeVec3(source.propagationKHat ?? [0, 0, 1]);
  const divergence = ((source.mSquared ?? 1) * source.wavelengthM) / (Math.PI * source.waistM);
  const samples: AngularModeSample[] = [{ kHat: k0, weight: 1, polarization: source.polarization }];
  if (count > 1 && divergence > 0) {
    const ringCount = count - 1;
    for (let index = 0; index < ringCount; index += 1) {
      const angle = (index / ringCount) * Math.PI * 2;
      samples.push({
        kHat: kHatFromDirectionCosines(divergence * Math.cos(angle), divergence * Math.sin(angle)),
        weight: Math.exp(-1),
        polarization: source.polarization
      });
    }
  }
  return modesForAngularSamples({
    source,
    wavelengthM: source.wavelengthM,
    angularSamples: normalizeAngularWeights(samples),
    statisticalModeForSample: () => 0
  });
}

function compileKohler(source: KohlerIlluminationSource): CoherentMode[] {
  const sampleCount = Math.max(1, Math.round(source.sampleCount));
  const maxNA = Math.max(0, source.condenserNA === undefined ? source.sourceNA : Math.min(source.sourceNA, source.condenserNA));
  const samples = diskAngularSamples(sampleCount, maxNA).map((sample) => ({ ...sample, polarization: source.polarization }));
  return modesForAngularSamples({
    source,
    wavelengthM: source.wavelengthM,
    angularSamples: samples,
    statisticalModeForSample: (sampleIndex, polarizationOffset) => sampleIndex * 8 + polarizationOffset
  });
}

function compileMeasured(source: MeasuredIlluminationSource): CoherentMode[] {
  const samples = normalizeAngularWeights(source.samples.map((sample) => ({ ...sample, polarization: sample.polarization ?? { kind: "linear", angleRad: 0 } })));
  const modes: CoherentMode[] = [];
  samples.forEach((sample, sampleIndex) => {
    const polarizationStates = polarizationJonesComponents(sample.polarization ?? { kind: "linear", angleRad: 0 });
    for (const state of polarizationStates) {
      const statisticalModeIndex = sample.statisticalModeIndex ?? (
        source.coherence === "mutually-coherent" ? state.statisticalOffset : sampleIndex * 8 + state.statisticalOffset
      );
      modes.push(createMode({
        source,
        modeId: `${source.id}:sample:${sampleIndex}:${state.label}`,
        wavelengthM: sample.wavelengthM,
        kHat: sample.kHat,
        weight: sample.weight / polarizationStates.length,
        jones: state,
        phaseRad: sample.phaseRad ?? 0,
        statisticalModeIndex
      }));
    }
  });
  return modes;
}

function modesForAngularSamples(input: {
  source: MonochromaticLaserSource | GaussianBeamSource | KohlerIlluminationSource;
  wavelengthM: number;
  angularSamples: AngularModeSample[];
  statisticalModeForSample: (sampleIndex: number, polarizationOffset: number) => number;
}): CoherentMode[] {
  const modes: CoherentMode[] = [];
  const normalizedSamples = normalizeAngularWeights(input.angularSamples);
  normalizedSamples.forEach((sample, sampleIndex) => {
    const polarizationStates = polarizationJonesComponents(sample.polarization ?? input.source.polarization);
    for (const state of polarizationStates) {
      modes.push(createMode({
        source: input.source,
        modeId: `${input.source.id}:mode:${sampleIndex}:${state.label}`,
        wavelengthM: input.wavelengthM,
        kHat: sample.kHat,
        weight: sample.weight / polarizationStates.length,
        jones: state,
        phaseRad: sample.phaseRad ?? 0,
        statisticalModeIndex: input.statisticalModeForSample(sampleIndex, state.statisticalOffset)
      }));
    }
  });
  return modes;
}

function createMode(input: {
  source: PhysicalSourceBase;
  modeId: string;
  wavelengthM: number;
  kHat: PhysicsVec3;
  weight: number;
  jones: { s: Complex; p: Complex };
  phaseRad: number;
  statisticalModeIndex: number;
}): CoherentMode {
  const kHat = normalizeVec3(input.kHat);
  const electricField = electricFieldFromJones(kHat, input.jones.s, input.jones.p, input.phaseRad);
  return {
    id: input.modeId,
    wavelengthM: input.wavelengthM,
    weight: (input.source.powerW ?? 1) * input.weight,
    normalization: input.source.powerW === undefined ? "unit-power" : "absolute-power-w",
    referencePlaneId: input.source.referencePlaneId,
    kHat,
    electricField,
    magneticField: planeWaveMagneticField(kHat, electricField),
    statisticalModeIndex: input.statisticalModeIndex
  };
}

function electricFieldFromJones(kHat: PhysicsVec3, s: Complex, p: Complex, phaseRad: number): PhysicsComplexVec3 {
  const phase = complex(Math.cos(phaseRad), Math.sin(phaseRad));
  const { sHat, pHat } = polarizationBasisForK(kHat);
  const sField = scaleComplexVec3(complexVec3(complex(sHat[0]), complex(sHat[1]), complex(sHat[2])), 1);
  const pField = scaleComplexVec3(complexVec3(complex(pHat[0]), complex(pHat[1]), complex(pHat[2])), 1);
  return [
    cadd(cmul(sField[0], cmul(s, phase)), cmul(pField[0], cmul(p, phase))),
    cadd(cmul(sField[1], cmul(s, phase)), cmul(pField[1], cmul(p, phase))),
    cadd(cmul(sField[2], cmul(s, phase)), cmul(pField[2], cmul(p, phase)))
  ];
}

function normalizeAngularWeights<T extends { weight: number }>(samples: T[]): T[] {
  const weightSum = samples.reduce((sum, sample) => sum + sample.weight, 0);
  if (samples.length === 0 || weightSum <= 0) throw new Error("source compilation requires at least one positive-weight sample");
  return samples.map((sample) => ({ ...sample, weight: sample.weight / weightSum }));
}

function diskAngularSamples(sampleCount: number, maxNA: number): AngularModeSample[] {
  const clampedNA = Math.min(Math.max(maxNA, 0), 0.999999);
  if (sampleCount === 1 || clampedNA === 0) return [{ kHat: [0, 0, 1], weight: 1 }];
  const samples: AngularModeSample[] = [{ kHat: [0, 0, 1], weight: 1 }];
  const remaining = sampleCount - 1;
  const goldenAngleRad = Math.PI * (3 - Math.sqrt(5));
  for (let index = 0; index < remaining; index += 1) {
    const radius = clampedNA * Math.sqrt((index + 0.5) / remaining);
    const theta = (index + 1) * goldenAngleRad;
    samples.push({ kHat: kHatFromDirectionCosines(radius * Math.cos(theta), radius * Math.sin(theta)), weight: 1 });
  }
  return normalizeAngularWeights(samples);
}

function sourceCoherenceKind(source: PhysicalSource): SourceCoherenceKind {
  if (source.kind === "measured-illumination") return source.coherence;
  if (source.kind === "kohler-illumination") return "mutually-incoherent";
  return "mutually-coherent";
}

function sourceAverageAxes(source: PhysicalSource): SourceAverageAxis[] {
  if (source.kind === "measured-illumination") return [...source.averageAxes];
  if (source.kind === "kohler-illumination") return source.polarization.kind === "unpolarized" ? ["source-angle", "polarization"] : ["source-angle"];
  if (source.kind === "monochromatic-laser" && source.polarization.kind === "unpolarized") return ["polarization"];
  return [];
}

function sourceWarnings(source: PhysicalSource, modes: CoherentMode[], averageAxes: SourceAverageAxis[]): string[] {
  const warnings: string[] = [];
  if (modes.length === 0) warnings.push("Source emitted no coherent modes.");
  if (new Set(modes.map((mode) => mode.statisticalModeIndex)).size > 1 && averageAxes.length === 0) {
    warnings.push("Multiple statistical modes require labelled incoherent averaging axes.");
  }
  if (source.kind === "gaussian-beam") {
    warnings.push("Gaussian beam angular spectrum is a Stage 1 contract approximation, not a validated focused vector beam propagator.");
  }
  return warnings;
}
