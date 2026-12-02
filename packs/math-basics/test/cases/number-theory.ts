import { arabicToRoman, baseToDecimal, binaryToDecimal, decimalToBinary, divisors, greatestCommonDivisor, leastCommonMultiple, longMultiplication, multiples, primeFactorization, primes, romanToArabic } from "../../src/index.js";
import type { Case, RigorSpec } from "../harness.js";
import {
  arabicToRomanOracle,
  baseReadOracle,
  binaryWriteOracle,
  divisorsOracle,
  gcdOracle,
  lcmOracle,
  longMultiplicationOracle,
  multiplesOracle,
  primeFactorizationOracle,
  primesOracle,
  romanToArabicOracle,
} from "../oracles/number-theory.js";

/** Whole numbers only: no decimal places at any level, and no trivial answers (0, 1, or a number copied from the question). */
const whole = (levels: number): RigorSpec => ({ reach: Array.from({ length: levels }, () => [0, 1] as [number, number]), maxPlaces: Array(levels).fill(0), maxTrivial: 0 });

/** Numeral systems and number theory (grade 6). */
export const numberTheoryCases: Case[] = [
  { def: romanToArabic, oracle: romanToArabicOracle, minDistinct: [100, 800, 1500, 750, 1800], kinds: { 0: ["standard"], 1: ["standard"], 2: ["standard"], 3: ["standard"], 4: ["vinculum"] }, rigor: whole(5) },
  { def: arabicToRoman, oracle: arabicToRomanOracle, minDistinct: [100, 400, 1400, 750, 350], kinds: { 0: ["standard"], 3: ["pairs"], 4: ["pairs"] } },
  { def: binaryToDecimal, oracle: baseReadOracle, minDistinct: [45, 550, 1500, 1800, 1800], rigor: whole(5) },
  { def: decimalToBinary, oracle: binaryWriteOracle, minDistinct: [33, 550, 1150, 1700, 1800] },
  { def: baseToDecimal, oracle: baseReadOracle, minDistinct: [420, 1300, 1500, 1500, 1800], kinds: { 0: ["digits"], 1: ["digits"], 2: ["digits"], 3: ["digits", "hex"], 4: ["digits", "hex", "letters"] }, rigor: whole(5) },
  { def: longMultiplication, oracle: longMultiplicationOracle, minDistinct: [1100, 1500, 1500, 1500, 1500], kinds: { 0: ["2x1"], 1: ["2x2"], 2: ["3x2"], 3: ["3x3"], 4: ["4x3", "4x4", "5x3", "5x4"] }, rigor: whole(5) },
  { def: multiples, oracle: multiplesOracle, minDistinct: [1500, 1500, 1500, 1500, 1500] },
  { def: divisors, oracle: divisorsOracle, minDistinct: [1500, 1500, 1500, 1500, 1500] },
  { def: primes, oracle: primesOracle, minDistinct: [120, 320, 800, 1300, 1500], formatMinDistinct: { "multi-select": [1500, 1500, 1500, 1500, 1500] }, kinds: { all: ["next", "previous"] }, rigor: whole(5) },
  { def: primeFactorization, oracle: primeFactorizationOracle, minDistinct: [33, 50, 130, 430, 850] },
  { def: greatestCommonDivisor, oracle: gcdOracle, minDistinct: [480, 1050, 1300, 1500, 1500], kinds: { 0: ["two"], 1: ["two"], 2: ["word"], 3: ["three"], 4: ["two"] }, rigor: whole(5) },
  { def: leastCommonMultiple, oracle: lcmOracle, minDistinct: [65, 480, 1000, 1000, 1450], kinds: { 0: ["two"], 1: ["word"], 2: ["word"], 3: ["word"], 4: ["two"] }, rigor: whole(5) },
];
