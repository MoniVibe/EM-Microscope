import { describe, expect, it } from "vitest";
import type { PhysicsComplexVec3 } from "../../physics/fields";
import { cabs, cmul, complex, cscale, csub, type Complex } from "../complex";
import { l4MaterialSamples } from "../materials";
import { runPlanarTmm } from "../planarTmm";
import { runVectorRcwa2dPlanar } from "./vectorRcwa2dPlanar";

describe("2D vector RCWA planar order contract", () => {
  it("matches planar TMM for the zero order and leaves nonzero planar orders dark", () => {
    const spec = {
      id: "vector-planar",
      label: "Vector planar",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.12,
      phiRad: 0.35,
      polarization: "TE" as const,
      harmonicCountX: 3,
      harmonicCountY: 3,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.bk7,
      layers: [{ id: "sio2", label: "SiO2", material: l4MaterialSamples.sio2, thicknessM: 90e-9 }],
      tolerance: 1e-8
    };
    const result = runVectorRcwa2dPlanar(spec);
    const tmm = runPlanarTmm({
      id: "vector-planar-tmm",
      label: "Vector planar TMM",
      wavelengthM: spec.wavelengthM,
      angleRad: spec.thetaRad,
      polarization: spec.polarization,
      incidentMedium: spec.superstrate,
      substrateMedium: spec.substrate,
      layers: spec.layers,
      tolerance: spec.tolerance
    });
    const zero = result.orders[result.lattice.zeroOrderIndex]!;
    const nonzero = result.orders.filter((order) => order.m !== 0 || order.n !== 0);

    expect(result.schema).toBe("emmicro.maxwell.rcwa.vector2dPlanar.v1");
    expect(result.orders).toHaveLength(9);
    expect(result.planarLimit.reflectanceResidual).toBeLessThan(1e-12);
    expect(result.planarLimit.transmittanceResidual).toBeLessThan(1e-12);
    expect(result.totalReflectance).toBeCloseTo(tmm.reflectance, 12);
    expect(result.totalTransmittance).toBeCloseTo(tmm.transmittance, 12);
    expect(zero.reflectedAmplitude.re).toBeCloseTo(tmm.amplitudeReflection.re, 12);
    expect(zero.transmittedAmplitude.re).toBeCloseTo(tmm.amplitudeTransmission.re, 12);
    expect(nonzero.every((order) => order.reflectedPower === 0 && order.transmittedPower === 0)).toBe(true);
    expect(nonzero.every((order) => order.reflectedElectricField.every((component) => component.re === 0 && component.im === 0))).toBe(true);
  });

  it("emits complex vector E/H fields for conical TM zero-order amplitudes", () => {
    const result = runVectorRcwa2dPlanar({
      id: "vector-planar-tm",
      label: "Vector planar TM",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.18,
      phiRad: 0.8,
      polarization: "TM",
      harmonicCountX: 3,
      harmonicCountY: 3,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.bk7,
      layers: [{ id: "mgf2", label: "MgF2", material: l4MaterialSamples.mgf2, thicknessM: 120e-9 }],
      tolerance: 1e-8
    });
    const zero = result.orders[result.lattice.zeroOrderIndex]!;

    expect(zero.normalizedKx).toBeCloseTo(Math.sin(0.18) * Math.cos(0.8), 12);
    expect(zero.normalizedKy).toBeCloseTo(Math.sin(0.18) * Math.sin(0.8), 12);
    expect(zero.reflectedElectricField.some((component) => Math.hypot(component.re, component.im) > 0)).toBe(true);
    expect(zero.reflectedMagneticField.some((component) => Math.hypot(component.re, component.im) > 0)).toBe(true);
    expect(complexVec3Residual(
      zero.reflectedMagneticField,
      crossComplexVec3(
        [complex(zero.normalizedKx), complex(zero.normalizedKy), cscale(zero.reflectedNormalizedKz, -1)],
        zero.reflectedElectricField
      )
    )).toBeLessThan(1e-12);
    expect(complexVec3Residual(
      zero.transmittedMagneticField,
      crossComplexVec3(
        [complex(zero.normalizedKx), complex(zero.normalizedKy), zero.transmittedNormalizedKz],
        zero.transmittedElectricField
      )
    )).toBeLessThan(1e-12);
    expect(result.limitations.join(" ")).toContain("Patterned 2D vector eigensolving");
  });
});

function crossComplexVec3(a: PhysicsComplexVec3, b: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [
    csub(cmul(a[1], b[2]), cmul(a[2], b[1])),
    csub(cmul(a[2], b[0]), cmul(a[0], b[2])),
    csub(cmul(a[0], b[1]), cmul(a[1], b[0]))
  ];
}

function complexVec3Residual(a: PhysicsComplexVec3, b: PhysicsComplexVec3): number {
  return Math.max(complexResidual(a[0], b[0]), complexResidual(a[1], b[1]), complexResidual(a[2], b[2]));
}

function complexResidual(a: Complex, b: Complex): number {
  return cabs(csub(a, b));
}
