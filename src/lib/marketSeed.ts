import type { Quote, VendorProfile, Wedding } from "./types";
import { shift, today, uid } from "./dates";

const img = (key: string, caption: string) => ({ id: uid("img"), url: `asset:${key}`, caption });

export const DEMO_VENDOR_EMAIL = "rajesh@demo.example.invalid";

export function makeMarketSeed(weddings: Wedding[]): { vendorProfiles: VendorProfile[]; quotes: Quote[] } {
  const t0 = today();
  const base = { blockedDates: [] as string[], events: [] as VendorProfile["events"] };
  const profiles: VendorProfile[] = [
    {
      ...base, id: "vp_annapurna", ownerEmail: DEMO_VENDOR_EMAIL, businessName: "Annapurna Royal Caterers", category: "Catering", city: "Delhi NCR",
      contactName: "Rajesh Agarwal", phone: "+91 00000 00000", email: DEMO_VENDOR_EMAIL, years: 14, weddingsDone: 120,
      description: "North Indian, Awadhi and live chaat counters for 100–1,500 guests. Tasting sessions included.", startingPrice: 1450,
      portfolio: [img("catering", "Illustrative catering setup"), img("decor", "Sangeet dinner setup")], rating: 4.6, reviewCount: 38, verified: true,
      blockedDates: [shift(t0, 9), shift(t0, 10)], events: [{ id: uid("ev"), date: shift(t0, 21), title: "Gupta–Bansal wedding (600 guests)" }],
    },
    {
      ...base, id: "vp_frames", businessName: "Kaash Frames", category: "Photography", city: "Delhi NCR", contactName: "Ishaan Bedi",
      phone: "+91 00000 00000", email: "sample-4@example.invalid", years: 8, weddingsDone: 210, startingPrice: 175000,
      description: "Candid photography and cinematic films. Two shooters per event, edited album in 6 weeks.",
      portfolio: [img("photo", "Pheras at golden hour"), img("mehendi", "Mehendi details"), img("makeup", "Bridal portrait")], rating: 4.8, reviewCount: 64, verified: true,
    },
    {
      ...base, id: "vp_genda", businessName: "Genda Phool Decor", category: "Decoration", city: "Jaipur", contactName: "Tara Joshi",
      phone: "+91 00000 00000", email: "sample-5@example.invalid", years: 6, weddingsDone: 75, startingPrice: 350000,
      description: "Marigold and jasmine mandaps, heritage courtyard styling, sustainable florals.",
      portfolio: [img("decor", "Jasmine mandap"), img("venue", "Courtyard aisle")], reviewCount: 0, verified: false,
    },
    {
      ...base, id: "vp_glam", businessName: "Glam by Riya", category: "Makeup", city: "Mumbai", contactName: "Riya Kapoor",
      phone: "+91 00000 00000", email: "sample-6@example.invalid", years: 5, weddingsDone: 140, startingPrice: 45000,
      description: "HD and airbrush bridal makeup, hair styling and draping. Travels across India.",
      portfolio: [img("makeup", "Kundan bridal look")], rating: 4.4, reviewCount: 22, verified: false,
    },
    {
      ...base, id: "vp_haveli", businessName: "Surya Haveli", category: "Venue", city: "Jaipur", contactName: "Vikram Rathore",
      phone: "+91 00000 00000", email: "sample-7@example.invalid", years: 18, weddingsDone: 260, startingPrice: 1200000,
      description: "Restored 19th-century haveli with three lawns and 42 rooms for 150–700 guests.",
      portfolio: [img("venue", "Main courtyard at dusk"), img("decor", "Mandap on the east lawn")], reviewCount: 0, verified: true,
    },
    {
      ...base, id: "vp_mehndi", businessName: "Heena by Farah", category: "Mehendi", city: "Delhi NCR", contactName: "Farah Khan",
      phone: "+91 00000 00000", email: "sample-8@example.invalid", years: 11, weddingsDone: 90, startingPrice: 21000,
      description: "Organic henna, bridal portraits in mehendi, team of 6 artists for guests.",
      portfolio: [img("mehendi", "Bridal mehendi")], rating: 4.7, reviewCount: 15, verified: false,
    },
  ];
  const couple = weddings.find((w) => w.owner === "couple");
  const planner = weddings.find((w) => w.owner === "planner" && w.coupleNames.startsWith("Rohan")) ?? weddings.find((w) => w.owner === "planner");
  const quotes: Quote[] = [];
  if (couple)
    quotes.push({
      id: uid("q"), profileId: "vp_annapurna", weddingId: couple.id, requesterRole: "couple", requesterName: "Meera Kapoor", coupleNames: couple.coupleNames,
      eventDate: couple.date, ceremony: "Sangeet", message: "Sangeet dinner for 250 guests with live chaat counter.", status: "Pending", createdAt: shift(t0, -1), payments: [],
    });
  if (planner)
    quotes.push({
      id: uid("q"), profileId: "vp_annapurna", weddingId: planner.id, requesterRole: "planner", requesterName: "Priya Sharma", coupleNames: planner.coupleNames,
      eventDate: planner.date, ceremony: "Reception", message: "Reception for 450 guests, Rajasthani + continental.", status: "Accepted",
      service: "Reception dinner, 450 guests, 4 live counters, service staff", price: 720000, createdAt: shift(t0, -30),
      payments: [
        { id: uid("p"), description: "Advance (30%)", amount: 216000, dueDate: shift(t0, -25), status: "Paid", paidDate: shift(t0, -26) },
        { id: uid("p"), description: "Second instalment", amount: 288000, dueDate: shift(t0, 5), status: "Pending" },
        { id: uid("p"), description: "Final balance", amount: 216000, dueDate: shift(planner.date, 2), status: "Pending" },
      ],
    });
  return { vendorProfiles: profiles, quotes };
}
