import { cadd, cis, cmul, complex, type Complex } from "../../maxwell/complex";
import type { PhysicsComplexVec3 } from "../../physics/fields";

export type PupilFidelityLevel =
  | "synthetic-pupil-aberration"
  | "pupil-misregistration"
  | "physical-prescription"
  | "polarization-aware-prescription";

export type ZernikeTerm = {
  n: number;
  m: number;
  coefficientM: number;
  angular: "cos" | "sin" | "none";
  normalization: "osa-ansi";
  referenceWavelengthM: number;
  label?: string;
};

export type JonesMatrix2 = readonly [
  readonly [Complex, Complex],
  readonly [Complex, Complex]
];

export type PupilMisregistration = {
  dxNormalized?: number;
  dyNormalized?: number;
  apertureScale?: number;
  label: "phenomenological-pupil-shift-not-physical-lens-decenter";
};

export type VectorPupilModel = {
  schema: "emmicro.optics.vectorPupil.v1";
  id: string;
  label: string;
  fidelityLevel: PupilFidelityLevel;
  apertureRadiusNormalized: number;
  amplitudeTransmission: number;
  zernikeTerms: ZernikeTerm[];
  jonesMatrix: JonesMatrix2;
  misregistration?: PupilMisregistration;
  warnings: string[];
};

export type VectorPupilSample = {
  rho: number;
  phiRad: number;
  insideAperture: boolean;
  amplitudeTransmission: number;
  opdM: number;
  phase: Complex;
  jonesMatrix: JonesMatrix2;
  fidelityLevel: PupilFidelityLevel;
  warnings: string[];
};

export const identityJonesMatrix: JonesMatrix2 = [
  [complex(1), complex(0)],
  [complex(0), complex(1)]
];

export const pupilMisregistrationBoundary =
  "Pupil shift, clipping, or shear is a phenomenological misregistration preview; physical lens decenter requires surface or group coordinate-frame perturbations.";

export function createSyntheticVectorPupilModel(input: {
  id: string;
  label: string;
  zernikeTerms?: ZernikeTerm[];
  amplitudeTransmission?: number;
  jonesMatrix?: JonesMatrix2;
  misregistration?: Omit<PupilMisregistration, "label">;
}): VectorPupilModel {
  const fidelityLevel: PupilFidelityLevel = input.misregistration ? "pupil-misregistration" : "synthetic-pupil-aberration";
  return {
    schema: "emmicro.optics.vectorPupil.v1",
    id: input.id,
    label: input.label,
    fidelityLevel,
    apertureRadiusNormalized: input.misregistration?.apertureScale ?? 1,
    amplitudeTransmission: input.amplitudeTransmission ?? 1,
    zernikeTerms: [...(input.zernikeTerms ?? [])],
    jonesMatrix: input.jonesMatrix ?? identityJonesMatrix,
    misregistration: input.misregistration
      ? { ...input.misregistration, label: "phenomenological-pupil-shift-not-physical-lens-decenter" }
      : undefined,
    warnings: input.misregistration ? [pupilMisregistrationBoundary] : []
  };
}

export function evaluateVectorPupil(model: VectorPupilModel, rho: number, phiRad: number, wavelengthM: number): VectorPupilSample {
  if (wavelengthM <= 0 || !Number.isFinite(wavelengthM)) throw new Error("wavelengthM must be positive");
  const shiftedRhoPhi = applyPupilMisregistration(model, rho, phiRad);
  const apertureRadius = model.apertureRadiusNormalized;
  const insideAperture = shiftedRhoPhi.rho <= apertureRadius && shiftedRhoPhi.rho >= 0;
  const opdM = insideAperture
    ? model.zernikeTerms.reduce((sum, term) => sum + evaluateZernikeTerm(term, shiftedRhoPhi.rho, shiftedRhoPhi.phiRad), 0)
    : 0;
  const phase = insideAperture ? cis((2 * Math.PI * opdM) / wavelengthM) : complex(0);
  return {
    rho: shiftedRhoPhi.rho,
    phiRad: shiftedRhoPhi.phiRad,
    insideAperture,
    amplitudeTransmission: insideAperture ? model.amplitudeTransmission : 0,
    opdM,
    phase,
    jonesMatrix: model.jonesMatrix,
    fidelityLevel: model.fidelityLevel,
    warnings: [...model.warnings]
  };
}

export function applyVectorPupilToField(field: PhysicsComplexVec3, sample: VectorPupilSample): PhysicsComplexVec3 {
  if (!sample.insideAperture || sample.amplitudeTransmission === 0) {
    return [complex(0), complex(0), complex(0)];
  }
  const scalar = complex(sample.amplitudeTransmission * sample.phase.re, sample.amplitudeTransmission * sample.phase.im);
  const ex = cmul(scalar, cadd(cmul(sample.jonesMatrix[0][0], field[0]), cmul(sample.jonesMatrix[0][1], field[1])));
  const ey = cmul(scalar, cadd(cmul(sample.jonesMatrix[1][0], field[0]), cmul(sample.jonesMatrix[1][1], field[1])));
  const ez = cmul(scalar, field[2]);
  return [ex, ey, ez];
}

export function evaluateZernikeTerm(term: ZernikeTerm, rho: number, phiRad: number): number {
  if (term.normalization !== "osa-ansi") throw new Error("Only explicit OSA/ANSI Zernike normalization is supported.");
  if (rho < 0 || rho > 1) return 0;
  const absM = Math.abs(term.m);
  if (term.n < 0 || absM > term.n || (term.n - absM) % 2 !== 0) throw new Error(`Invalid Zernike indices n=${term.n}, m=${term.m}`);
  const radial = zernikeRadial(term.n, absM, rho);
  const angular = term.angular === "none"
    ? 1
    : term.angular === "cos"
      ? Math.cos(absM * phiRad)
      : Math.sin(absM * phiRad);
  return term.coefficientM * radial * angular;
}

export function vectorPupilFidelityWarning(level: PupilFidelityLevel): string | null {
  if (level === "synthetic-pupil-aberration") return "Synthetic Zernike/phase pupils are diagnostic aberration models, not physical prescriptions.";
  if (level === "pupil-misregistration") return pupilMisregistrationBoundary;
  return null;
}

function applyPupilMisregistration(model: VectorPupilModel, rho: number, phiRad: number): { rho: number; phiRad: number } {
  if (!model.misregistration) return { rho, phiRad };
  const x = rho * Math.cos(phiRad) - (model.misregistration.dxNormalized ?? 0);
  const y = rho * Math.sin(phiRad) - (model.misregistration.dyNormalized ?? 0);
  return { rho: Math.hypot(x, y), phiRad: Math.atan2(y, x) };
}

function zernikeRadial(n: number, m: number, rho: number): number {
  let sum = 0;
  const maxS = (n - m) / 2;
  for (let s = 0; s <= maxS; s += 1) {
    const numerator = ((s % 2 === 0) ? 1 : -1) * factorial(n - s);
    const denominator = factorial(s) * factorial((n + m) / 2 - s) * factorial((n - m) / 2 - s);
    sum += (numerator / denominator) * rho ** (n - 2 * s);
  }
  return sum;
}

function factorial(value: number): number {
  if (value < 0 || Math.floor(value) !== value) throw new Error(`Invalid factorial argument ${value}`);
  let result = 1;
  for (let index = 2; index <= value; index += 1) result *= index;
  return result;
}
