import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { runPlanarTmm } from "../planarTmm";
import {
  binaryLamellarConvolutionMatrix,
  binaryLamellarInversePermittivityConvolutionMatrix,
  binaryLamellarInversePermittivityCoefficient,
  binaryLamellarPermittivityCoefficient
} from "./fourierConvolution";
import { createOddHarmonicSet, normalizedKxForOrders } from "./harmonics";
import { solveTeLayerEigenmodes, solveTmLayerEigenmodes } from "./layerEigenmodes";
import { runRigorousRcwa1d } from "./rigorousRcwa1d";

describe("rigorous 1D RCWA TE/TM eigensolver slice", () => {
  it("builds binary lamellar epsilon and inverse-epsilon Fourier convolution matrices", () => {
    const coefficient = binaryLamellarPermittivityCoefficient({
      dutyCycle: 0.5,
      gratingMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air
    }, 1);
    const inverseCoefficient = binaryLamellarInversePermittivityCoefficient({
      dutyCycle: 0.5,
      gratingMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air
    }, 1);
    const matrix = binaryLamellarConvolutionMatrix({
      dutyCycle: 1,
      gratingMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air
    }, [-1, 0, 1]);
    const inverseMatrix = binaryLamellarInversePermittivityConvolutionMatrix({
      dutyCycle: 1,
      gratingMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air
    }, [-1, 0, 1]);

    expect(coefficient.re).toBeGreaterThan(0);
    expect(inverseCoefficient.re).toBeLessThan(0);
    expect(matrix[0]?.[0]?.re).toBeCloseTo(l4MaterialSamples.sio2.refractiveIndex.n ** 2, 12);
    expect(inverseMatrix[0]?.[0]?.re).toBeCloseTo(1 / (l4MaterialSamples.sio2.refractiveIndex.n ** 2), 12);
    expect(matrix[0]?.[1]?.re).toBeCloseTo(0, 12);
  });

  it("solves homogeneous TE and TM layer eigenmodes with expected normalized kz values", () => {
    const harmonics = createOddHarmonicSet(3);
    const normalizedKx = normalizedKxForOrders({
      orders: harmonics.orders,
      wavelengthM: 500e-9,
      periodM: 1e-6,
      incidentIndex: 1,
      angleRad: 0
    });
    const eps = binaryLamellarConvolutionMatrix({
      dutyCycle: 1,
      gratingMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air
    }, harmonics.orders);
    const epsInv = binaryLamellarInversePermittivityConvolutionMatrix({
      dutyCycle: 1,
      gratingMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air
    }, harmonics.orders);
    const modes = solveTeLayerEigenmodes({ epsilonConvolution: eps, normalizedKx });
    const tmModes = solveTmLayerEigenmodes({ inverseEpsilonConvolution: epsInv, normalizedKx });

    expect(modes.q.map((q) => q.re).sort((a, b) => b - a)[0]).toBeCloseTo(l4MaterialSamples.sio2.refractiveIndex.n, 12);
    expect(tmModes.q.map((q) => q.re).sort((a, b) => b - a)[0]).toBeCloseTo(l4MaterialSamples.sio2.refractiveIndex.n, 12);
    expect(modes.eigenvalueCount ?? modes.eigenvalues.length).toBe(3);
    expect(tmModes.method).toBe("generalized-real-symmetric-jacobi");
  });

  it.each(["TE", "TM"] as const)("matches planar TMM for no-pattern homogeneous %s layers", (polarization) => {
    const spec = {
      id: `rcwa-planar-${polarization}`,
      label: `RCWA planar limit ${polarization}`,
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      dutyCycle: 1,
      thicknessM: 120e-9,
      angleRad: 0.12,
      polarization,
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      gratingMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      substrate: l4MaterialSamples.bk7,
      tolerance: 1e-8
    };
    const rcwa = runRigorousRcwa1d(spec);
    const tmm = runPlanarTmm({
      id: "tmm-planar",
      label: "TMM planar",
      wavelengthM: spec.wavelengthM,
      angleRad: spec.angleRad,
      polarization,
      incidentMedium: spec.superstrate,
      substrateMedium: spec.substrate,
      layers: [{ id: "film", label: "Film", material: spec.gratingMaterial, thicknessM: spec.thicknessM }]
    });

    expect(rcwa.planarLimit?.reflectanceResidual).toBeLessThan(1e-8);
    expect(rcwa.planarLimit?.transmittanceResidual).toBeLessThan(1e-8);
    expect(rcwa.totalReflectance).toBeCloseTo(tmm.reflectance, 8);
    expect(rcwa.totalTransmittance).toBeCloseTo(tmm.transmittance, 8);
  });

  it("computes a patterned lossless grating with propagating order amplitudes and bounded energy residual", () => {
    const result = runRigorousRcwa1d({
      id: "rcwa-patterned",
      label: "Patterned RCWA",
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      dutyCycle: 0.5,
      thicknessM: 150e-9,
      angleRad: 0,
      polarization: "TE",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      gratingMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      substrate: l4MaterialSamples.air,
      tolerance: 1e-6
    });

    expect(result.status).toBe("computed");
    expect(result.orders).toHaveLength(5);
    expect(result.scattering.method).toBe("direct-boundary-column-solve");
    expect(result.scattering.channelCount).toBe(5);
    expect(result.scattering.scatteringMatrix.size).toBe(5);
    expect(result.boundaryResidual.method).toBe("tangential-boundary-linear-system-residual");
    expect(result.boundaryResidual.columns).toHaveLength(10);
    expect(result.boundaryResidual.maxRelativeResidual).toBeLessThan(1e-8);
    expect(result.orders.some((order) => Math.abs(order.order) === 1 && (order.reflectedPropagating || order.transmittedPropagating))).toBe(true);
    expect(result.totalReflectance + result.totalTransmittance).toBeCloseTo(1, 6);
    expect(result.limitations.join(" ")).toContain("2D crossed gratings");
  });

  it("ties reflected and transmitted order amplitudes to the zero-order S-matrix column", () => {
    const result = runRigorousRcwa1d({
      id: "rcwa-scattering-contract",
      label: "RCWA scattering contract",
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      dutyCycle: 0.45,
      thicknessM: 140e-9,
      angleRad: 0,
      polarization: "TE",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      gratingMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      substrate: l4MaterialSamples.air,
      tolerance: 1e-6
    });
    const incidentColumn = result.scattering.incidentOrderIndex;

    for (let index = 0; index < result.orders.length; index += 1) {
      expect(result.orders[index]?.reflectedAmplitude.re).toBeCloseTo(result.scattering.scatteringMatrix.s11[index]?.[incidentColumn]?.re ?? Number.NaN, 12);
      expect(result.orders[index]?.reflectedAmplitude.im).toBeCloseTo(result.scattering.scatteringMatrix.s11[index]?.[incidentColumn]?.im ?? Number.NaN, 12);
      expect(result.orders[index]?.transmittedAmplitude.re).toBeCloseTo(result.scattering.scatteringMatrix.s21[index]?.[incidentColumn]?.re ?? Number.NaN, 12);
      expect(result.orders[index]?.transmittedAmplitude.im).toBeCloseTo(result.scattering.scatteringMatrix.s21[index]?.[incidentColumn]?.im ?? Number.NaN, 12);
    }
    expect(result.scattering.scatteringMatrix.s12[incidentColumn]?.[incidentColumn]?.re).toBeCloseTo(result.scattering.scatteringMatrix.s21[incidentColumn]?.[incidentColumn]?.re ?? Number.NaN, 10);
    expect(result.scattering.scatteringMatrix.s22[incidentColumn]?.[incidentColumn]?.re).toBeCloseTo(result.scattering.scatteringMatrix.s11[incidentColumn]?.[incidentColumn]?.re ?? Number.NaN, 10);
  });

  it("computes a patterned lossless TM grating with bounded energy residual", () => {
    const result = runRigorousRcwa1d({
      id: "rcwa-patterned-tm",
      label: "Patterned RCWA TM",
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      dutyCycle: 0.5,
      thicknessM: 150e-9,
      angleRad: 0,
      polarization: "TM",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      gratingMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      substrate: l4MaterialSamples.air,
      tolerance: 1e-6
    });

    expect(result.polarization).toBe("TM");
    expect(result.layerModes.method).toBe("generalized-real-symmetric-jacobi");
    expect(result.totalReflectance + result.totalTransmittance).toBeCloseTo(1, 6);
  });

  it("supports lossy TE planar-limit cases with complex eigenmodes and absorption", () => {
    const spec = {
      id: "rcwa-lossy-te",
      label: "Lossy TE",
      wavelengthM: 550e-9,
      periodM: 1e-6,
      dutyCycle: 1,
      thicknessM: 100e-9,
      angleRad: 0,
      polarization: "TE",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      gratingMaterial: l4MaterialSamples.chromiumLossy,
      backgroundMaterial: l4MaterialSamples.air,
      substrate: l4MaterialSamples.air,
      tolerance: 1e-5
    } as const;
    const rcwa = runRigorousRcwa1d(spec);
    const tmm = runPlanarTmm({
      id: "tmm-lossy-te",
      label: "TMM lossy TE",
      wavelengthM: spec.wavelengthM,
      angleRad: spec.angleRad,
      polarization: "TE",
      incidentMedium: spec.superstrate,
      substrateMedium: spec.substrate,
      layers: [{ id: "lossy", label: "Lossy", material: spec.gratingMaterial, thicknessM: spec.thicknessM }]
    });

    expect(rcwa.layerModes.method).toBe("complex-shifted-qr");
    expect(rcwa.totalAbsorbance).toBeGreaterThan(0);
    expect(rcwa.planarLimit?.reflectanceResidual).toBeLessThan(1e-5);
    expect(rcwa.planarLimit?.transmittanceResidual).toBeLessThan(1e-5);
    expect(rcwa.totalAbsorbance).toBeCloseTo(tmm.absorbance, 5);
  });

  it("supports lossy TM planar-limit cases with complex generalized inverse-epsilon modes", () => {
    const spec = {
      id: "rcwa-lossy-tm",
      label: "Lossy TM",
      wavelengthM: 550e-9,
      periodM: 1e-6,
      dutyCycle: 1,
      thicknessM: 100e-9,
      angleRad: 0,
      polarization: "TM",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      gratingMaterial: l4MaterialSamples.chromiumLossy,
      backgroundMaterial: l4MaterialSamples.air,
      substrate: l4MaterialSamples.air,
      tolerance: 1e-5
    } as const;
    const rcwa = runRigorousRcwa1d(spec);
    const tmm = runPlanarTmm({
      id: "tmm-lossy-tm",
      label: "TMM lossy TM",
      wavelengthM: spec.wavelengthM,
      angleRad: spec.angleRad,
      polarization: "TM",
      incidentMedium: spec.superstrate,
      substrateMedium: spec.substrate,
      layers: [{ id: "lossy", label: "Lossy", material: spec.gratingMaterial, thicknessM: spec.thicknessM }]
    });

    expect(rcwa.layerModes.method).toBe("complex-shifted-qr");
    expect(rcwa.totalAbsorbance).toBeGreaterThan(0);
    expect(rcwa.planarLimit?.reflectanceResidual).toBeLessThan(1e-5);
    expect(rcwa.planarLimit?.transmittanceResidual).toBeLessThan(1e-5);
    expect(rcwa.totalAbsorbance).toBeCloseTo(tmm.absorbance, 5);
  });
});
