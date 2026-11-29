export type Role = "couple" | "planner" | "vendor";
export type Priority = "Low" | "Medium" | "High";
export type TaskStatus = "Not Started" | "In Progress" | "Blocked" | "Completed";
export type BookingStatus = "Researching" | "Contacted" | "Negotiating" | "Confirmed" | "Cancelled";
export type VendorCategory =
  | "Venue"
  | "Catering"
  | "Photography"
  | "Decoration"
  | "Makeup"
  | "Entertainment"
  | "Transportation"
  | "Accommodation"
  | "Other";
export type WeddingStyle = "Traditional" | "Modern" | "Destination" | "Intimate" | "Luxury";

export const PRIORITIES: Priority[] = ["Low", "Medium", "High"];
export const STATUSES: TaskStatus[] = ["Not Started", "In Progress", "Blocked", "Completed"];
export const BOOKING_STATUSES: BookingStatus[] = [
  "Researching",
  "Contacted",
  "Negotiating",
  "Confirmed",
  "Cancelled",
];
export const VENDOR_CATEGORIES: VendorCategory[] = [
  "Venue",
  "Catering",
  "Photography",
  "Decoration",
  "Makeup",
  "Entertainment",
  "Transportation",
  "Accommodation",
  "Other",
];
export const CEREMONY_OPTIONS = [
  "Engagement",
  "Haldi",
  "Mehendi",
  "Sangeet",
  "Wedding",
  "Reception",
];
export const STYLES: WeddingStyle[] = [
  "Traditional",
  "Modern",
  "Destination",
  "Intimate",
  "Luxury",
];
export const PLANNING_PRIORITIES = [
  "Budget",
  "Guest Experience",
  "Venue",
  "Photography",
  "Food",
  "Decor",
];

export interface Ceremony {
  name: string;
  date?: string;
}

export interface Wedding {
  id: string;
  owner: Role;
  clientName?: string;
  contactEmail?: string;
  coupleNames: string;
  date: string; // ISO yyyy-mm-dd
  location: string;
  guests: number;
  budget: number;
  ceremonies: Ceremony[];
  style: WeddingStyle;
  planningStart: string;
  priorities: string[];
  notes?: string;
}

export interface Milestone {
  id: string;
  weddingId: string;
  title: string;
  description: string;
  targetDate: string;
}

export interface Task {
  id: string;
  weddingId: string;
  milestoneId: string;
  ceremony?: string;
  title: string;
  description: string;
  owner: string;
  dueDate: string;
  priority: Priority;
  status: TaskStatus;
  dependsOn: string[];
  vendorId?: string;
}

export interface Payment {
  id: string;
  description: string;
  amount: number;
  dueDate: string;
  status: "Pending" | "Paid";
  paidDate?: string;
}

export interface VendorDoc {
  id: string;
  name: string;
  size: number;
  type: string;
  addedAt: string;
}

export interface Vendor {
  id: string;
  weddingId: string;
  name: string;
  category: VendorCategory;
  contact: string;
  phone: string;
  email: string;
  status: BookingStatus;
  quoted: number;
  agreed: number;
  notes: string;
  ceremony?: string;
  payments: Payment[];
  documents: VendorDoc[];
}

export interface Proposal {
  taskId: string;
  taskTitle: string;
  from: string;
  to: string;
  reason: string;
  state: "pending" | "approved" | "rejected";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  cards?: {
    title: string;
    detail: string;
    tone?: "info" | "warning" | "critical" | "success";
    taskId?: string;
  }[];
  proposal?: Proposal;
}

export interface User {
  email: string;
  password: string;
  name: string;
  role: Role;
}
export interface Session {
  email: string;
  name: string;
  role: Role;
}

export type QuoteStatus = "Pending" | "Sent" | "Accepted" | "Rejected";
export const QUOTE_STATUSES: QuoteStatus[] = ["Pending", "Sent", "Accepted", "Rejected"];
export const MARKET_CATEGORIES = [
  "Venue",
  "Catering",
  "Photography",
  "Decoration",
  "Makeup",
  "Mehendi",
  "Entertainment",
  "Transportation",
  "Accommodation",
  "Other",
] as const;
export type MarketCategory = (typeof MARKET_CATEGORIES)[number];

export interface PortfolioItem {
  id: string;
  url: string;
  caption: string;
  displayOrder?: number;
}
export interface CalendarEvent {
  id: string;
  date: string;
  title: string;
}
export interface VendorCalendarEntry extends CalendarEvent {
  type: "event" | "blocked" | "booking";
}

/** A vendor's public business profile in the marketplace. */
export interface VendorProfile {
  id: string;
  cloud?: boolean;
  /** Private owner calendar; never populated from shopper catalog responses. */
  calendarEntries?: VendorCalendarEntry[];
  ownerEmail?: string;
  businessName: string;
  category: MarketCategory;
  city: string;
  contactName: string;
  phone: string;
  email: string;
  years: number;
  weddingsDone: number;
  description: string;
  startingPrice: number;
  portfolio: PortfolioItem[];
  /** Only genuine review data — leave undefined when there are no reviews. */
  rating?: number;
  reviewCount: number;
  /** True only when ID/business documents were actually checked. */
  verified: boolean;
  blockedDates: string[];
  events: CalendarEvent[];
}

export interface Quote {
  id: string;
  profileId: string;
  weddingId: string;
  requesterRole: "couple" | "planner";
  requesterName: string;
  coupleNames: string;
  eventDate: string;
  ceremony: string;
  message: string;
  status: QuoteStatus;
  service?: string;
  price?: number;
  createdAt: string;
  payments: Payment[];
}
