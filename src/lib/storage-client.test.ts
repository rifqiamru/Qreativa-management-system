import { describe, expect, it } from "vitest";
import { safeFileName } from "./storage-client";

describe("safeFileName", () => {
  it("strips path traversal and unsafe characters", () => {
    expect(safeFileName("../../etc/passwd")).toBe("etc-passwd");
    expect(safeFileName("Desain Final (rev 2).PDF")).toBe("Desain-Final-rev-2.pdf");
    expect(safeFileName("")).toBe("file");
  });
});
