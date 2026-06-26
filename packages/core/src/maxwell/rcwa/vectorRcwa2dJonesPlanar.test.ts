import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { l4MaterialSamples } from "../materials";
import { runVectorRcwa2dPlanar } from "./vectorRcwa2dPlanar";
import { runVectorRcwa2dJonesPlanar } from "./vectorRcwa2dJonesPlanar";

describe("2D vector RCWA Jones planar contract", () => {
  it("reduces to the TE planar order contract for pure s polarization", () => {
    const common = {
      id: "jones-te",
      label: "Jones TE",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.12,
      phiRad: 0.35,
      harmonicCountX: 3,
      harmonicCountY: 3,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.bk7,
      layers: [{ id: "sio2", label: "SiO2", material: l4MaterialSamples.sio2, thicknessM: 90e-9 }],
      tolerance: 1e-8
    };
    const te = runVectorRcwa2dPlanar({ ...common, polarization: "TE" });
    const jones = runVectorRcwa2dJonesPlanar({
      ...common,
      incidentJones: { s: complex(1), p: complex(0) }
    });
    const zero = jones.orders[jones.lattice.zeroOrderIndex]!;
    const teZero = te.orders[te.lattice.zeroOrderIndex]!;

    expect(jones.schema).toBe("emmicro.maxwell.rcwa.vector2dJonesPlanar.v1");
    expect(jones.totalReflectance).toBeCloseTo(te.totalReflectance, 12);
    expect(jones.totalTransmittance).toBeCloseTo(te.totalTransmittance, 12);
    expect(zero.reflectionJones[0][0].re).toBeCloseTo(teZero.reflectedAmplitude.re, 12);
    expect(zero.reflectionJones[1][1].re).not.toBeCloseTo(teZero.reflectedAmplitude.re, 6);
    expect(jones.polarizationScattering.crossPolarizationLeakage).toBe(0);
  });

  it("weights coherent s/p incident Jones power without cross-polar leakage in planar isotropic stacks", () => {
    const common = {
      id: "jones-mixed",
      label: "Jones mixed",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.18,
      phiRad: 0.8,
      harmonicCountX: 3,
      harmonicCountY: 3,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.bk7,
      layers: [{ id: "mgf2", label: "MgF2", material: l4MaterialSamples.mgf2, thicknessM: 120e-9 }],
      tolerance: 1e-8
    };
    const te = runVectorRcwa2dPlanar({ ...common, polarization: "TE" });
    const tm = runVectorRcwa2dPlanar({ ...common, polarization: "TM" });
    const jones = runVectorRcwa2dJonesPlanar({
      ...common,
      incidentJones: { s: complex(1, 0.5), p: complex(0.25, -0.75) }
    });
    const sPower = 1 ** 2 + 0.5 ** 2;
    const pPower = 0.25 ** 2 + 0.75 ** 2;
    const expectedReflectance = (sPower * te.totalReflectance + pPower * tm.totalReflectance) / (sPower + pPower);
    const expectedTransmittance = (sPower * te.totalTransmittance + pPower * tm.totalTransmittance) / (sPower + pPower);
    const zero = jones.orders[jones.lattice.zeroOrderIndex]!;

    expect(jones.incidentJonesPower).toBeCloseTo(sPower + pPower, 12);
    expect(jones.totalReflectance).toBeCloseTo(expectedReflectance, 12);
    expect(jones.totalTransmittance).toBeCloseTo(expectedTransmittance, 12);
    expect(jones.polarizationScattering.crossPolarizationLeakage).toBe(0);
    expect(zero.reflectedElectricField.some((component) => Math.hypot(component.re, component.im) > 0)).toBe(true);
    expect(jones.limitations.join(" ")).toContain("cross-polarized patterned S-matrices");
  });

  it("rejects a zero-power incident Jones vector", () => {
    expect(() => runVectorRcwa2dJonesPlanar({
      id: "zero-jones",
      label: "Zero Jones",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.1,
      phiRad: 0,
      harmonicCountX: 3,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.bk7,
      layers: [],
      incidentJones: { s: complex(0), p: complex(0) }
    })).toThrow("nonzero power");
  });
});
