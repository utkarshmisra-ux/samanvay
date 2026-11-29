import { describe, expect, it } from "vitest";
import { assertStagingConfig, STAGING_SUPABASE_URL } from "./stagingConfig";
const key = (role: string, ref = "nsazrpclkscyzicgmrif") => `header.${btoa(JSON.stringify({ role, ref }))}.signature`;

describe("staging configuration boundary", () => {
  it("accepts only public credentials and the exact approved origin", () => {
    expect(() => assertStagingConfig(STAGING_SUPABASE_URL, key("anon"))).not.toThrow();
    expect(() => assertStagingConfig(STAGING_SUPABASE_URL, "sb_publishable_example")).not.toThrow();
    for (const url of [undefined, "https://other.supabase.co", `${STAGING_SUPABASE_URL}.attacker.example`])
      expect(() => assertStagingConfig(url, key("anon"))).toThrow();
    for (const credential of [undefined, "sb_secret_example", key("service_role"), key("anon", "another-project")])
      expect(() => assertStagingConfig(STAGING_SUPABASE_URL, credential)).toThrow();
  });
});
