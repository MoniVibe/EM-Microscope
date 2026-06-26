import { describe, expect, it } from "vitest";
import { complex, type Complex } from "../complex";
import {
  cascadeScatteringMatrices,
  cascadeScatteringMatricesRightAssociatedWithDiagnostics,
  cascadeScatteringMatricesWithDiagnostics,
  createDiagonalScatteringMatrix,
  createTransparentScatteringMatrix,
  redhefferDenominatorConditionDiagnostic,
  redhefferStarProduct,
  type RcwaScatteringMatrix
} from "./scatteringMatrix";

describe("RCWA scattering matrix algebra", () => {
  it("uses the transparent network as the Redheffer identity", () => {
    const stage = scalarStage(complex(0.18, 0.02), complex(0.82, -0.01), complex(0.79, 0.03), complex(-0.18, 0.01));
    const leftIdentity = redhefferStarProduct(createTransparentScatteringMatrix(1), stage);
    const rightIdentity = redhefferStarProduct(stage, createTransparentScatteringMatrix(1));

    expectMatrixClose(leftIdentity, stage, 12);
    expectMatrixClose(rightIdentity, stage, 12);
  });

  it("is associative for finite scalar cascades", () => {
    const a = scalarStage(complex(0.1, 0.01), complex(0.92, -0.03), complex(0.9, 0.02), complex(-0.08, 0.04));
    const b = scalarStage(complex(-0.05, 0.02), complex(0.97, 0.01), complex(0.95, -0.02), complex(0.07, -0.01));
    const c = scalarStage(complex(0.03, -0.04), complex(0.89, 0.02), complex(0.91, -0.01), complex(-0.04, 0.03));

    const leftGrouped = redhefferStarProduct(redhefferStarProduct(a, b), c);
    const rightGrouped = redhefferStarProduct(a, redhefferStarProduct(b, c));

    expectMatrixClose(leftGrouped, rightGrouped, 11);
  });

  it("reports finite Redheffer denominator conditioning for transparent cascades", () => {
    const stage = scalarStage(complex(0.18, 0.02), complex(0.82, -0.01), complex(0.79, 0.03), complex(-0.18, 0.01));
    const diagnostic = redhefferDenominatorConditionDiagnostic(createTransparentScatteringMatrix(1), stage);
    const cascade = cascadeScatteringMatricesWithDiagnostics(1, [stage, createTransparentScatteringMatrix(1)]);

    expect(diagnostic.leftDenominatorConditionNumber).toBeCloseTo(1, 12);
    expect(diagnostic.rightDenominatorConditionNumber).toBeCloseTo(1, 12);
    expect(diagnostic.maxDenominatorConditionNumber).toBeCloseTo(1, 12);
    expect(cascade.stageCount).toBe(2);
    expect(cascade.maxRedhefferDenominatorConditionNumber).toBeCloseTo(1, 12);
    expectMatrixClose(cascade.scattering, cascadeScatteringMatrices(1, [stage, createTransparentScatteringMatrix(1)]), 12);
  });

  it("exposes near-singular Redheffer denominator conditioning", () => {
    const left = createDiagonalScatteringMatrix({
      size: 2,
      s22: [complex(1), complex(0)]
    });
    const right = createDiagonalScatteringMatrix({
      size: 2,
      s11: [complex(1 - 1e-8), complex(0)]
    });
    const diagnostic = redhefferDenominatorConditionDiagnostic(left, right);

    expect(diagnostic.leftDenominatorConditionNumber).toBeGreaterThan(1e7);
    expect(diagnostic.rightDenominatorConditionNumber).toBeGreaterThan(1e7);
    expect(diagnostic.maxDenominatorConditionNumber).toBeGreaterThan(1e7);
  });

  it("collects right-associated cascade denominator conditioning", () => {
    const a = scalarStage(complex(0.1, 0.01), complex(0.92, -0.03), complex(0.9, 0.02), complex(-0.08, 0.04));
    const b = scalarStage(complex(-0.05, 0.02), complex(0.97, 0.01), complex(0.95, -0.02), complex(0.07, -0.01));
    const c = scalarStage(complex(0.03, -0.04), complex(0.89, 0.02), complex(0.91, -0.01), complex(-0.04, 0.03));
    const rightAssociated = cascadeScatteringMatricesRightAssociatedWithDiagnostics(1, [a, b, c]);
    const expected = redhefferStarProduct(a, redhefferStarProduct(b, c));

    expect(rightAssociated.stageCount).toBe(3);
    expect(Number.isFinite(rightAssociated.maxRedhefferDenominatorConditionNumber)).toBe(true);
    expectMatrixClose(rightAssociated.scattering, expected, 12);
  });
});

function scalarStage(s11: Complex, s12: Complex, s21: Complex, s22: Complex): RcwaScatteringMatrix {
  return {
    size: 1,
    s11: [[s11]],
    s12: [[s12]],
    s21: [[s21]],
    s22: [[s22]]
  };
}

function expectMatrixClose(actual: RcwaScatteringMatrix, expected: RcwaScatteringMatrix, digits: number): void {
  for (const block of ["s11", "s12", "s21", "s22"] as const) {
    expect(actual[block][0]?.[0]?.re).toBeCloseTo(expected[block][0]?.[0]?.re ?? Number.NaN, digits);
    expect(actual[block][0]?.[0]?.im).toBeCloseTo(expected[block][0]?.[0]?.im ?? Number.NaN, digits);
  }
}
