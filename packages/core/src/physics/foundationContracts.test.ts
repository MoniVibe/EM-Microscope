import { describe, expect, it } from "vitest";
import { complex } from "../maxwell/complex";
import {
  assertCanonicalPhysicsConventions,
  canonicalPhysicsConventions,
  diffractionOrderId,
  diffractionOrderWavevector,
  polarizationBasisForK,
  relativePermittivityFromNPlusIK
} from "./conventions";
import { complexVec3, poyntingFluxThroughNormal, timeAveragePoyntingVector, vec3 } from "./fields";
import {
  createConvergenceReport,
  createSolverComparisonArtifact
} from "../validation/solverContracts";
import { createSolverDiagnostics, totalPropagatingPower } from "./modes";
import { constantIndexMaterial, evaluateMaterialAtWavelength } from "../materials/materialModel";
import {
  isHomogeneousPeriodicTarget,
  periodicTargetHash,
  periodicTargetMaterialIds,
  reciprocalLattice2D,
  validatePeriodicTarget,
  type PeriodicTarget
} from "../geometry/commonGeometry";

describe("Stage 0 physics conventions and field contracts", () => {
  it("freezes global physics conventions and basic material sign rules", () => {
    expect(() => assertCanonicalPhysicsConventions(canonicalPhysicsConventions)).not.toThrow();
    expect(canonicalPhysicsConventions.phasorConvention).toBe("exp(-i omega t)");
    expect(canonicalPhysicsConventions.poyntingFluxConvention).toContain("E-cross-H");

    const eps = relativePermittivityFromNPlusIK({ n: 1.5, k: 0.1 });
    expect(eps.re).toBeCloseTo(2.24, 2);
    expect(eps.im).toBeCloseTo(0.3, 6);
  });

  it("computes diffraction order wavevectors and stable polarization bases", () => {
    const order = diffractionOrderWavevector({
      wavelengthM: 500e-9,
      refractiveIndex: { n: 1, k: 0 },
      incidentKParallel: [0, 0],
      reciprocalLattice1: [(2 * Math.PI) / 1000e-9, 0],
      reciprocalLattice2: [0, (2 * Math.PI) / 1000e-9],
      order: [1, 0],
      direction: "transmission"
    });
    expect(order.propagating).toBe(true);
    expect(order.k[0].re).toBeCloseTo((2 * Math.PI) / 1000e-9, 3);
    expect(diffractionOrderId(1, -2)).toBe("1,-2");

    const basis = polarizationBasisForK([0, 0, 1]);
    expect(Math.hypot(...basis.sHat)).toBeCloseTo(1, 12);
    expect(Math.hypot(...basis.pHat)).toBeCloseTo(1, 12);
  });

  it("keeps complex E/H fields and Poynting flux explicit", () => {
    const electric = complexVec3(complex(1), complex(0), complex(0));
    const magnetic = complexVec3(complex(0), complex(1), complex(0));
    const poynting = timeAveragePoyntingVector(electric, magnetic);

    expect(vec3(0, 0, 1)).toEqual([0, 0, 1]);
    expect(poynting[2]).toBeCloseTo(0.5, 12);
    expect(poyntingFluxThroughNormal(electric, magnetic, [0, 0, 1])).toBeCloseTo(0.5, 12);
  });
});

describe("Stage 0 material and geometry IR", () => {
  it("evaluates constant and tabulated materials with provenance warnings", () => {
    const constant = evaluateMaterialAtWavelength(constantIndexMaterial({ id: "sio2", label: "SiO2", n: 1.46 }), 550e-9);
    expect(constant.refractiveIndex.n).toBeCloseTo(1.46, 12);
    expect(constant.passive).toBe(true);
    expect(constant.materialHash).toHaveLength(16);

    const tabulated = evaluateMaterialAtWavelength({
      schema: "emmicro.materialModel.v1",
      id: "tabulated",
      label: "Tabulated glass",
      validWavelengthRangeM: [400e-9, 700e-9],
      model: {
        kind: "tabulated-index",
        interpolation: "linear",
        extrapolation: "clamp-with-warning",
        samples: [
          { wavelengthM: 500e-9, n: 1.5, k: 0 },
          { wavelengthM: 600e-9, n: 1.6, k: 0.01 }
        ]
      },
      provenance: { sourceName: "unit-test" }
    }, 450e-9);
    expect(tabulated.refractiveIndex.n).toBeCloseTo(1.5, 12);
    expect(tabulated.warnings.join(" ")).toContain("clamped");
  });

  it("validates periodic geometry and reciprocal lattice metadata", () => {
    const lattice = reciprocalLattice2D([1e-6, 0], [0, 2e-6]);
    expect(lattice.areaM2).toBeCloseTo(2e-12, 20);
    expect(lattice.b1[0]).toBeCloseTo((2 * Math.PI) / 1e-6, 3);

    const target: PeriodicTarget = {
      schema: "emmicro.geometry.periodicTarget.v1",
      id: "periodic-test",
      label: "Periodic test",
      latticeA1M: [1e-6, 0],
      latticeA2M: [0, 1e-6],
      superstrateMaterialId: "air",
      substrateMaterialId: "glass",
      layers: [{
        id: "l1",
        label: "Layer 1",
        thicknessM: 100e-9,
        backgroundMaterialId: "air",
        shapes: [{ kind: "rectangle", id: "bar", materialId: "sio2", centerM: [0, 0], sizeM: [200e-9, 500e-9] }]
      }]
    };

    expect(validatePeriodicTarget(target)).toEqual([]);
    expect(periodicTargetHash(target)).toHaveLength(16);
    expect(periodicTargetMaterialIds(target)).toEqual(["air", "glass", "sio2"]);
    expect(isHomogeneousPeriodicTarget(target)).toBe(false);
  });
});

describe("Stage 0 validation contracts", () => {
  it("creates convergence and comparison artifacts with explicit status", () => {
    const diagnostics = createSolverDiagnostics({
      solverKind: "planar-tmm",
      solverVersion: "test",
      warnings: [],
      approximationLabels: ["unit-test"]
    });
    const report = createConvergenceReport({
      id: "conv",
      label: "Convergence",
      solverKind: "planar-tmm",
      tolerance: 0.01,
      rows: [
        { parameter: "harmonics", value: 3, diagnostics, observables: [{ id: "r", label: "R", kind: "reflectance", value: 0.1 }] },
        { parameter: "harmonics", value: 5, diagnostics, observables: [{ id: "r", label: "R", kind: "reflectance", value: 0.105 }] }
      ]
    });
    expect(report.status).toBe("pass");
    expect(report.maxDeltaByObservable[0]?.maxDelta).toBeCloseTo(0.005, 12);

    const comparison = createSolverComparisonArtifact({
      id: "cmp",
      label: "Comparison",
      candidateSolver: "planar-tmm",
      referenceSolver: "analytic",
      diagnostics: [diagnostics],
      metrics: [{ observableId: "r", candidateValue: 0.1, referenceValue: 0.11, residual: 0.01, tolerance: 0.02 }]
    });
    expect(comparison.status).toBe("pass");
    expect(totalPropagatingPower([{ m: 0, n: 0, k: complexVec3(), electricField: complexVec3(), magneticField: complexVec3(), propagating: true, direction: "transmission", powerFraction: 0.4, basis: "cartesian" }])).toBeCloseTo(0.4, 12);
  });
});
