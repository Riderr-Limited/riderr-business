// Shapes returned by the Riderr API. See DEVELOPER_PORTAL_API.md and MERCHANT_API.md.

export type Mode = "test" | "live";

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface User {
  _id: string;
  role: string;
  email: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  isVerified?: boolean;
  emailVerified?: boolean;
}

export type AccountStatus = "pending_review" | "active" | "rejected" | "suspended";

export interface KeyInfo {
  prefix: string;
  last4: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface WebhookInfo {
  url: string | null;
  hasSecret: boolean;
}

export interface PickupLocation {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  contactName?: string | null;
  contactPhone: string;
  instructions?: string | null;
  isDefault: boolean;
}

export type OnboardingStepName =
  | "verify_email"
  | "add_pickup_location"
  | "create_test_key"
  | "set_test_webhook"
  | "riderr_approval"
  | "create_live_key"
  | "set_live_webhook";

export interface Account {
  id: string;
  businessName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  website: string | null;
  businessAddress: string | null;
  cacNumber: string | null;
  status: AccountStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  suspendedReason: string | null;
  liveEnabled: boolean;
  keys: Record<Mode, KeyInfo | null>;
  webhooks: Record<Mode, WebhookInfo>;
  pickupLocations: PickupLocation[];
  creditLimit: number;
  createdAt: string;
  emailVerified: boolean;
  onboarding: {
    steps: { step: OnboardingStepName; done: boolean }[];
    nextStep: OnboardingStepName | null;
  };
}

export interface RolledKey extends KeyInfo {
  mode: Mode;
  secretKey: string;
}

export type WebhookEventStatus = "delivered" | "pending" | "sending" | "failed" | "no_endpoint";

export interface WebhookEvent {
  id: string;
  type: string;
  livemode: boolean;
  deliveryId: string | null;
  sequence: number;
  status: WebhookEventStatus;
  attempts: number;
  nextAttemptAt: string | null;
  lastAttemptAt: string | null;
  lastResponseStatus: number | null;
  lastError: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export interface WebhookTestResult {
  delivered: boolean;
  url: string;
  responseStatus: number | null;
  error: string | null;
  eventId: string;
}

export type DeliveryStatus =
  | "searching"
  | "assigned"
  | "picked_up"
  | "delayed"
  | "delivered"
  | "cancelled"
  | "failed";

export interface Place {
  name?: string | null;
  address: string;
  lat: number;
  lng: number;
  phone?: string | null;
  instructions?: string | null;
}

export interface Delivery {
  id: string;
  referenceId: string;
  merchantOrderRef: string | null;
  livemode: boolean;
  status: DeliveryStatus;
  fee: { amount: number; currency: string };
  pickup: Place;
  dropoff: Place;
  recipient: { name: string; phone: string };
  item: { type: string; description?: string | null; weight?: number | null; value?: number | null };
  estimatedDistanceKm: number | null;
  estimatedDurationMin: number | null;
  rider: {
    name: string;
    phone: string;
    vehicle: { type: string; plateNumber: string | null; make: string | null; model: string | null } | null;
    location?: { lat: number; lng: number; updatedAt: string } | null;
  } | null;
  cancellation: { by: "merchant" | "riderr"; reason: string | null; fee: number } | null;
  quoteId: string | null;
  timeline: {
    createdAt: string;
    assignedAt: string | null;
    pickedUpAt: string | null;
    deliveredAt: string | null;
    cancelledAt: string | null;
  };
  updatedAt: string;
}

export interface DeliveryCodes {
  pickup: { code: string; qr: string; who: string };
  dropoff: { code: string; qr: string; who: string };
  pickupVerified?: boolean;
  dropoffVerified?: boolean;
}

export interface Quote {
  quoteId: string;
  livemode: boolean;
  fee: {
    amount: number;
    currency: string;
    breakdown: { baseFare: number; distanceFare: number; weightFare: number; itemSurcharge: number };
  };
  distanceKm: number;
  estimatedDurationMin: number;
  pickup: { pickupLocationId?: string; name?: string; address: string; lat: number; lng: number };
  dropoff: { address: string; lat: number; lng: number };
  item: { type: string; weight: number };
  expiresAt: string;
  createdAt: string;
}

export interface Billing {
  owed: number;
  currency: string;
  totals: {
    deliveryFees: number;
    deliveriesCharged: number;
    cancellationFees: number;
    settled: number;
    adjustments: number;
  };
  inProgress: { orders: number; fees: number };
  creditLimit: number;
  creditAvailable: number | null;
}

export type LedgerType = "delivery_fee" | "cancellation_fee" | "settlement" | "adjustment";

export interface LedgerEntry {
  id: string;
  type: LedgerType;
  amount: number;
  currency: string;
  description: string;
  deliveryId: string | null;
  referenceId: string | null;
  merchantOrderRef: string | null;
  paymentReference: string | null;
  paidAt: string | null;
  note: string | null;
  createdAt: string;
}
