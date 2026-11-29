import { makeMarketSeed } from "@/lib/marketSeed";
import { beforeEach, describe, expect, it } from "vitest";
import { useStore } from "./store";
import { makeSeed } from "./seed";
const initial = useStore.getInitialState();
const weddings = makeSeed();
const demo = { ...weddings, ...makeMarketSeed(weddings.weddings) };
const account = {
  id: "vendor-a",
  role: "vendor" as const,
  name: "Private cloud name",
  email: "cloud@example.test",
};
const profile = {
  ...demo.vendorProfiles[0],
  id: "cloud-business",
  businessName: "Cloud private business",
  cloud: true,
};
beforeEach(() => {
  localStorage.clear();
  useStore.setState({ ...initial, ...demo, ready: true }, true);
});
describe("vendor cloud/demo isolation", () => {
  it("never matches a cloud vendor to a demo email and keeps cloud data out of localStorage", () => {
    useStore.getState().setSupabaseSession(account);
    expect(useStore.getState().session).toBeNull();
    expect(useStore.getState().vendorProfiles).toEqual([]);
    expect(useStore.getState().quotes).toEqual([]);
    expect(useStore.getState().weddings).toEqual([]);
    useStore.getState().setCloudVendor(profile, account);
    expect(localStorage.getItem("samanvay-demo-v1")).not.toContain("Cloud private");
    useStore.getState().setSupabaseSession(null);
    expect(useStore.getState().cloudVendor).toBeNull();
    expect(useStore.getState().vendorProfiles).toEqual(demo.vendorProfiles);
    expect(useStore.getState().weddings).toEqual(demo.weddings);
  });
  it("rejects late results across account changes, even returning to the same UID", () => {
    useStore.getState().setSupabaseSession(account);
    useStore.getState().setCloudVendor(profile, account);
    useStore.getState().setSupabaseSession({ ...account, id: "vendor-b" });
    expect(useStore.getState().cloudVendor).toBeNull();
    expect(() => useStore.getState().setCloudVendor(profile, account)).toThrow("Account changed");
    useStore.getState().setSupabaseSession({ ...account });
    expect(() => useStore.getState().setCloudVendor(profile, account)).toThrow("Account changed");
  });
  it("scopes catalog state to shoppers and guards demo mutation paths during a cloud session", () => {
    useStore.getState().setSupabaseSession(account);
    expect(() => useStore.getState().setVendorCatalog([profile], account)).toThrow();
    expect(() => useStore.getState().upsertProfile(profile)).toThrow("vendor service");
    expect(() => useStore.getState().upsertQuote(demo.quotes[0])).toThrow("not available");
    const shopper = { ...account, role: "couple" as const };
    useStore.getState().setSupabaseSession(shopper);
    useStore.getState().setVendorCatalog([profile], shopper);
    expect(useStore.getState().vendorProfiles).toEqual([profile]);
    expect(localStorage.getItem("samanvay-demo-v1")).not.toContain("Cloud private business");
    useStore.getState().setSupabaseSession(null);
    useStore.getState().upsertProfile(profile);
    expect(useStore.getState().vendorProfiles).toContainEqual(profile);
  });
});
