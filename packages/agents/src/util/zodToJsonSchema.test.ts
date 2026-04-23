import { describe, it, expect } from "vitest";
import { z } from "zod";
import { zodToJsonSchema } from "./zodToJsonSchema.js";

describe("zodToJsonSchema", () => {
  it("handles scalars", () => {
    expect(zodToJsonSchema(z.string())).toEqual({ type: "string" });
    expect(zodToJsonSchema(z.number())).toEqual({ type: "number" });
    expect(zodToJsonSchema(z.boolean())).toEqual({ type: "boolean" });
  });

  it("handles objects with optional fields", () => {
    const schema = z.object({ a: z.string(), b: z.number().optional() });
    const json = zodToJsonSchema(schema) as Record<string, unknown>;
    expect(json.type).toBe("object");
    expect((json.required as string[]).sort()).toEqual(["a"]);
  });

  it("handles enums as string with enum values", () => {
    const schema = z.enum(["A", "B"]);
    expect(zodToJsonSchema(schema)).toEqual({ type: "string", enum: ["A", "B"] });
  });
});
