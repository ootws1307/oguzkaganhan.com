import { describe, expect, test } from "bun:test";
import { contactLinkInputSchema } from "./entities";

const link = (url: string) => ({ kind: "linkedin", label: "LinkedIn", url, is_visible: true });

describe("contactLinkInputSchema", () => {
  test("accepts an address and trims around it", () => {
    expect(contactLinkInputSchema.parse(link("  https://www.linkedin.com/in/x ")).url).toBe(
      "https://www.linkedin.com/in/x",
    );
  });

  test("refuses an address with a space inside", () => {
    expect(contactLinkInputSchema.safeParse(link("https:// www.linkedin.com/in/x")).success).toBe(
      false,
    );
  });
});
