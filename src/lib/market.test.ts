import { describe, expect, it } from "vitest";
import { busyDates, rankScore } from "./market";
import type { Quote, VendorProfile } from "./types";

const P = (p: Partial<VendorProfile> = {}): VendorProfile => ({
  id: "v",
  businessName: "B",
  category: "Catering",
  city: "Delhi",
  contactName: "A",
  phone: "1",
  email: "a@b.in",
  years: 20,
  weddingsDone: 200,
  description: "d",
  startingPrice: 1000,
  portfolio: Array.from({ length: 6 }, (_, i) => ({ id: String(i), url: "", caption: "" })),
  reviewCount: 0,
  verified: false,
  blockedDates: [],
  events: [],
  ...p,
});

describe("vendor ranking", () => {
  it("weights weddings 40%, years 20%, portfolio 20%, rating 20% when reviews exist", () => {
    const r = rankScore(P({ weddingsDone: 0, rating: 5, reviewCount: 10 }));
    expect(r.parts.map((x) => Math.round(x.weight * 100))).toEqual([40, 20, 20, 20]);
    expect(r.score).toBe(60);
  });
  it("redistributes the rating weight when there are no reviews", () => {
    const r = rankScore(P({ weddingsDone: 0, rating: 5, reviewCount: 0 }));
    expect(r.hasRating).toBe(false);
    expect(r.parts.map((x) => Math.round(x.weight * 100))).toEqual([50, 25, 25]);
    expect(r.score).toBe(50);
  });
  it("normalises metrics so values above the cap do not exceed 100", () => {
    expect(rankScore(P({ weddingsDone: 900, years: 50 })).score).toBe(100);
  });
});

describe("availability", () => {
  it("accepted bookings and blocked dates make a date busy", () => {
    const q = { profileId: "v", status: "Accepted", eventDate: "2030-02-01" } as Quote;
    const pending = { profileId: "v", status: "Sent", eventDate: "2030-02-05" } as Quote;
    const s = busyDates(P({ blockedDates: ["2030-02-03"] }), [q, pending]);
    expect([...s].sort()).toEqual(["2030-02-01", "2030-02-03"]);
  });
});

describe("cloud calendar and public ranking inputs", () => {
  it("keeps informational events available while booking rows block dates", () => {
    const s = busyDates(
      P({
        events: [{ id: "info", date: "2030-02-01", title: "Meeting" }],
        calendarEntries: [{ id: "booking", date: "2030-02-02", title: "Private", type: "booking" }],
      }),
      [],
    );
    expect([...s]).toEqual(["2030-02-02"]);
  });
  it("does not penalize a cloud business for contact fields deliberately omitted from the catalog", () => {
    const owner = P({ cloud: true });
    const catalog = { ...owner, contactName: "", phone: "", email: "" };
    expect(rankScore(catalog).score).toBe(rankScore(owner).score);
  });
});
