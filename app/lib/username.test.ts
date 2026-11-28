import { describe, expect, it } from "vitest";
import { isValidUsername } from "./username";

describe("isValidUsername", () => {
  it("accepts 3–30 letters, numbers, dots, and underscores", () => {
    expect(isValidUsername("minh_anh")).toBe(true);
    expect(isValidUsername("abc")).toBe(true);
    expect(isValidUsername("a".repeat(30))).toBe(true);
  });

  it("rejects values outside the allowed length or characters", () => {
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("a".repeat(31))).toBe(false);
    expect(isValidUsername("minh anh")).toBe(false);
  });
});
