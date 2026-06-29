import { describe, expect, test } from "vitest";
import { handCardStyle } from "../../src/app/GameTable";

describe("mobile hand layout", () => {
  test.each([409, 461, 482, 674])("keeps 20 cards inside a %ipx hand container", (containerWidth) => {
    const first = handCardStyle(0, 20, containerWidth);
    const last = handCardStyle(19, 20, containerWidth);
    expect(Number(first.left)).toBeGreaterThanOrEqual(0);
    expect(Number(last.left) + Number(last.width)).toBeLessThanOrEqual(containerWidth);
  });
});
