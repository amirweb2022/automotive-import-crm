"use client";

import Link from "next/link";
import { useState } from "react";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { isDateOnly } from "@/lib/date-only";
import { StartClearanceButton } from "@/components/clearance/actions";
import type { transportService } from "@/lib/transport/service";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui/table";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PageHeader } from "@/components/ui/page-header";

type Kind = "cases" | "voyages" | "trips";
type Jsonified<T> = T extends Date
  ? string
  : T extends (infer Item)[]
    ? Jsonified<Item>[]
    : T extends object
      ? { [Key in keyof T]: Jsonified<T[Key]> }
      : T;
type CaseData = Jsonified<NonNullable<Awaited<ReturnType<typeof transportService.getCase>>>>;
type VoyageData = Jsonified<NonNullable<Awaited<ReturnType<typeof transportService.getVoyage>>>>;
type TripData = Jsonified<NonNullable<Awaited<ReturnType<typeof transportService.getTrip>>>>;
type TransportData = CaseData | VoyageData | TripData;
type CaseSearchResult = Jsonified<Awaited<ReturnType<typeof transportService.listCases>>["items"][number]>;
type Assignment = VoyageData["assignments"][number] | TripData["assignments"][number];

function isCaseData(data: unknown): data is CaseData {
  return typeof data === "object" && data !== null && "transportLegs" in data;
}

function isVoyageData(data: unknown): data is VoyageData {
  return typeof data === "object" && data !== null && "identifier" in data && "vesselName" in data;
}

function isTripData(data: unknown): data is TripData {
  return typeof data === "object" && data !== null && "carrier" in data && "destination" in data;
}

const labels: Record<string, string> = {
  RECEIVED_IN_DUBAI: "Ø¯Ø±ÛŒØ§ÙØªâ€ŒØ´Ø¯Ù‡ Ø¯Ø± Ø¯Ø¨ÛŒ",
  LOADED_ON_VESSEL: "Ø¨Ø§Ø±Ú¯ÛŒØ±ÛŒ Ø±ÙˆÛŒ Ø´Ù†Ø§ÙˆØ±",
  AT_SEA: "Ø¯Ø± Ù…Ø³ÛŒØ± Ø¯Ø±ÛŒØ§ÛŒÛŒ",
  UNLOADED_AT_LENGEH: "ØªØ®Ù„ÛŒÙ‡â€ŒØ´Ø¯Ù‡ Ø¯Ø± Ø¨Ù†Ø¯Ø± Ù„Ù†Ú¯Ù‡",
  WAITING_FOR_CARRIER: "Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø± Ø­Ù…Ù„ Ø²Ù…ÛŒÙ†ÛŒ",
  IN_TRANSIT_TO_DESTINATION: "Ø¯Ø± Ù…Ø³ÛŒØ± Ù…Ù‚ØµØ¯",
  ARRIVED_BEHIND_FENCE: "Ø±Ø³ÛŒØ¯Ù‡ Ù¾Ø´Øª ÙÙ†Ø³",
  IN_CLEARANCE: "Ø¯Ø± Ø­Ø§Ù„ ØªØ±Ø®ÛŒØµ",
  CLEARED: "ØªØ±Ø®ÛŒØµâ€ŒØ´Ø¯Ù‡",
  OPEN: "Ø¨Ø§Ø²",
  CLOSED: "Ø¨Ø³ØªÙ‡",
};

function date(value?: string | Date | null): string {
  if (!value) return "â€”";
  const text = value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10);
  const parsed = new Date(`${text}T12:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return "â€”";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeZone: "UTC",
    calendar: "persian",
  }).format(parsed);
}

function dateTime(value?: string | Date | null): string {
  if (!value) return "â€”";
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? "â€”" : new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran", calendar: "persian" }).format(parsed);
}

const errorText: Record<string, string> = {
  INELIGIBLE_CASE: "Ø§ÛŒÙ† Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Ø´Ø±Ø§ÛŒØ· ØªØ®ØµÛŒØµ Ø¨Ù‡ Ø³ÙØ± Ø±Ø§ Ù†Ø¯Ø§Ø±Ø¯.",
  ACTIVE_LEG: "Ø§ÛŒÙ† Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Ø¯Ø± Ø­Ø§Ù„ Ø­Ø§Ø¶Ø± ÛŒÚ© Ù…Ø³ÛŒØ± Ø­Ù…Ù„ ÙØ¹Ø§Ù„ Ø¯Ø§Ø±Ø¯.",
  CAPACITY_EXCEEDED: "Ø¸Ø±ÙÛŒØª Ø®ÙˆØ¯Ø±ÙˆØ¨Ø± Ø¨Ø±Ø§ÛŒ Ø§ÛŒÙ† ØªØ¹Ø¯Ø§Ø¯ Ø®ÙˆØ¯Ø±Ùˆ Ú©Ø§ÙÛŒ Ù†ÛŒØ³Øª.",
  TRIP_DEPARTED: "Ø³ÙØ± Ø²Ù…ÛŒÙ†ÛŒ Ù‚Ø¨Ù„Ø§Ù‹ Ø­Ø±Ú©Øª Ú©Ø±Ø¯Ù‡ Ø§Ø³Øª.",
  VOYAGE_DEPARTED: "Ø³ÙØ± Ø¯Ø±ÛŒØ§ÛŒÛŒ Ù‚Ø¨Ù„Ø§Ù‹ Ø­Ø±Ú©Øª Ú©Ø±Ø¯Ù‡ Ø§Ø³Øª.",
  INVALID_TRANSITION: "ØªØºÛŒÛŒØ± ÙˆØ¶Ø¹ÛŒØª Ø¯Ø± Ø§ÛŒÙ† Ù…Ø±Ø­Ù„Ù‡ Ù…Ø¬Ø§Ø² Ù†ÛŒØ³Øª.",
  ALREADY_LOADED: "Ø¨Ø§Ø±Ú¯ÛŒØ±ÛŒ Ø§ÛŒÙ† Ø®ÙˆØ¯Ø±Ùˆ Ù‚Ø¨Ù„Ø§Ù‹ Ø«Ø¨Øª Ø´Ø¯Ù‡ Ø§Ø³Øª.",
  CARRIER_INACTIVE: "Ø®ÙˆØ¯Ø±ÙˆØ¨Ø± ØºÛŒØ±ÙØ¹Ø§Ù„ Ø§Ø³Øª.",
  ALREADY_DEPARTED: "Ø­Ø±Ú©Øª Ù‚Ø¨Ù„Ø§Ù‹ Ø«Ø¨Øª Ø´Ø¯Ù‡ Ø§Ø³Øª.",
  NOT_FOUND: "Ø§Ø·Ù„Ø§Ø¹Ø§Øª Ù…ÙˆØ±Ø¯Ù†Ø¸Ø± Ù¾ÛŒØ¯Ø§ Ù†Ø´Ø¯.",
  EMPTY_MANIFEST: "Ø¨Ø±Ø§ÛŒ Ø§ÛŒÙ† Ø³ÙØ± Ù‡Ù†ÙˆØ² Ø®ÙˆØ¯Ø±ÙˆÛŒÛŒ ØªØ®ØµÛŒØµ Ø¯Ø§Ø¯Ù‡ Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª.",
  INVALID_ARRIVAL: "Ø²Ù…Ø§Ù† Ø±Ø³ÛŒØ¯Ù† Ù…Ø¹ØªØ¨Ø± Ù†ÛŒØ³Øª.",
};

function toIso(value: string): string | null {
  return isDateOnly(value) ? value : null;
}

export function TransportDetails({ kind, initial }: { kind: Kind; initial: TransportData }) {
  const [data, setData] = useState<TransportData>(initial);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<CaseSearchResult[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [moment, setMoment] = useState("");
  const [parking, setParking] = useState("");

  const isVoyage = kind === "voyages";
  const isTrip = kind === "trips";
  const endpoint = isVoyage
    ? `/api/voyages/${data.id}`
    : isTrip
      ? `/api/carrier-trips/${data.id}`
      : `/api/shipment-cases/${data.id}`;
  const assignments: Assignment[] = ("assignments" in data ? data.assignments : []).filter((a) => !a.removedAt);
  const limit: number = isTripData(data) ? data.carrier.capacity : Infinity;
  const left = limit - assignments.length;
  const departed = (isVoyageData(data) || isTripData(data)) && Boolean(data.actualDepartureAt);

  async function refresh() {
    const response = await fetch(endpoint, { cache: "no-store" });
    const body: { data?: unknown; error?: { message?: string } } = await response.json();
    if (!response.ok) throw new Error(body.error?.message ?? "Ø¯Ø±ÛŒØ§ÙØª Ø§Ø·Ù„Ø§Ø¹Ø§Øª Ù†Ø§Ù…ÙˆÙÙ‚ Ø¨ÙˆØ¯.");
    if (body.data && typeof body.data === "object") {
      if ((kind === "cases" && isCaseData(body.data)) || (kind === "voyages" && isVoyageData(body.data)) || (kind === "trips" && isTripData(body.data))) setData(body.data);
    }
  }

  async function call(url: string, method: string, body?: object) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      const result: { error?: { code?: string; message?: string } } = await response.json().catch(() => ({}));
      if (!response.ok) {
        const code = result.error?.code;
        throw new Error((code ? errorText[code] : undefined) ?? result.error?.message ?? "Ø¹Ù…Ù„ÛŒØ§Øª Ø¨Ø§ Ø®Ø·Ø§ Ù…ÙˆØ§Ø¬Ù‡ Ø´Ø¯.");
      }
      await refresh();
      setSelected([]);
      setMatches([]);
      setMoment("");
      setNotice("ØªØºÛŒÛŒØ± Ø¨Ø§ Ù…ÙˆÙÙ‚ÛŒØª Ø«Ø¨Øª Ø´Ø¯.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ø®Ø·Ø§ÛŒ Ù¾ÛŒØ´â€ŒØ¨ÛŒÙ†ÛŒâ€ŒÙ†Ø´Ø¯Ù‡ Ø±Ø® Ø¯Ø§Ø¯.");
    } finally {
      setBusy(false);
    }
  }

  async function search() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/shipment-cases?q=${encodeURIComponent(query)}&pageSize=50`,
        { cache: "no-store" },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? "Ø¬Ø³Øªâ€ŒÙˆØ¬ÙˆÛŒ Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Ø­Ù…Ù„ Ù†Ø§Ù…ÙˆÙÙ‚ Ø¨ÙˆØ¯.");
      const eligible = isVoyage ? "RECEIVED_IN_DUBAI" : "WAITING_FOR_CARRIER";
      const currentIds = new Set(assignments.map((a) => a.shipmentCaseId));
      setMatches(
        (body.data.items ?? []).filter(
          (c: CaseSearchResult) => c.lifecycle === "OPEN" && c.status === eligible && !currentIds.has(c.id),
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ø¬Ø³Øªâ€ŒÙˆØ¬Ùˆ Ø§Ù†Ø¬Ø§Ù… Ù†Ø´Ø¯.");
    } finally {
      setBusy(false);
    }
  }

  const heading = isVoyageData(data)
    ? `Ø³ÙØ± Ø¯Ø±ÛŒØ§ÛŒÛŒ ${data.identifier}`
    : isTripData(data)
      ? `Ø³ÙØ± Ø²Ù…ÛŒÙ†ÛŒ Ø¨Ù‡ ${data.destination}`
      : `Ù¾Ø±ÙˆÙ†Ø¯Ù‡ ${data.vehicle.vin}`;

  function submitVoyageMilestone(url: string, body: object, message: string) {
    const iso = toIso(moment);
    if (!iso) {
      setError("ØªØ§Ø±ÛŒØ® Ùˆ Ø²Ù…Ø§Ù† Ù…Ø¹ØªØ¨Ø± ÙˆØ§Ø±Ø¯ Ú©Ù†ÛŒØ¯.");
      return;
    }
    const arrival = "actualArrivalAt" in body ? body.actualArrivalAt : undefined;
    if (arrival && isVoyageData(data) && data.actualDepartureAt && iso < data.actualDepartureAt) {
      setError("Ø²Ù…Ø§Ù† Ø±Ø³ÛŒØ¯Ù† Ù†Ù…ÛŒâ€ŒØªÙˆØ§Ù†Ø¯ Ù‚Ø¨Ù„ Ø§Ø² Ø²Ù…Ø§Ù† Ø­Ø±Ú©Øª Ø¨Ø§Ø´Ø¯.");
      return;
    }
    if (window.confirm(message)) void call(url, "PATCH", body);
  }

  function submitTripDeparture() {
    if (!isTripData(data)) return;
    const iso = toIso(moment);
    if (!iso) {
      setError("Ø²Ù…Ø§Ù† Ø­Ø±Ú©Øª Ù…Ø¹ØªØ¨Ø± Ù†ÛŒØ³Øª.");
      return;
    }
    if (window.confirm("Ø­Ø±Ú©Øª Ø³ÙØ± Ø±Ø§ Ø«Ø¨Øª Ù…ÛŒâ€ŒÚ©Ù†ÛŒØ¯ØŸ ÙˆØ¶Ø¹ÛŒØª Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒÙ‡Ø§ÛŒ ØªØ®ØµÛŒØµâ€ŒÛŒØ§ÙØªÙ‡ ØªØºÛŒÛŒØ± Ù…ÛŒâ€ŒÚ©Ù†Ø¯.")) {
      void call(`/api/carrier-trips/${data.id}/departure`, "POST", { actualDepartureAt: iso });
    }
  }

  function submitTripArrival() {
    if (!isTripData(data)) return;
    const iso = toIso(moment);
    if (!iso) {
      setError("Ø²Ù…Ø§Ù† Ø±Ø³ÛŒØ¯Ù† Ù…Ø¹ØªØ¨Ø± Ù†ÛŒØ³Øª.");
      return;
    }
    if (!data.actualDepartureAt || iso < data.actualDepartureAt) {
      setError("Ø²Ù…Ø§Ù† Ø±Ø³ÛŒØ¯Ù† Ù†Ù…ÛŒâ€ŒØªÙˆØ§Ù†Ø¯ Ù‚Ø¨Ù„ Ø§Ø² Ø²Ù…Ø§Ù† Ø­Ø±Ú©Øª Ø¨Ø§Ø´Ø¯.");
      return;
    }
    if (window.confirm("Ø±Ø³ÛŒØ¯Ù† Ù¾Ø´Øª ÙÙ†Ø³ Ø±Ø§ ØªØ£ÛŒÛŒØ¯ Ù…ÛŒâ€ŒÚ©Ù†ÛŒØ¯ØŸ ÙˆØ¶Ø¹ÛŒØª Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒÙ‡Ø§ÛŒ Ø³ÙØ± ØªØºÛŒÛŒØ± Ù…ÛŒâ€ŒÚ©Ù†Ø¯.")) {
      void call(`/api/carrier-trips/${data.id}/arrival`, "POST", {
        actualArrivalAt: iso,
        parkingLocation: parking,
      });
    }
  }

  return (
    <main className="mx-auto grid w-full max-w-7xl gap-5 px-4 py-6 sm:px-6 lg:px-8" dir="rtl" aria-busy={busy}>
      <PageHeader title={heading} actions={<Link className="text-sm font-semibold text-indigo-700 hover:underline" href={isVoyage ? "/voyages" : isTrip ? "/carrier-trips" : "/shipments"}>Ø¨Ø§Ø²Ú¯Ø´Øª Ø¨Ù‡ ÙÙ‡Ø±Ø³Øª</Link>} />

      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {busy && <p className="text-sm text-slate-500" role="status">Ø¯Ø± Ø­Ø§Ù„ Ø¯Ø±ÛŒØ§ÙØª ÛŒØ§ Ø«Ø¨Øª Ø§Ø·Ù„Ø§Ø¹Ø§Øªâ€¦</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      {isCaseData(data) && <article className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><h2 className="font-bold text-slate-900">ØªØ±Ø®ÛŒØµ</h2>{data.clearanceProcess ? <p>{data.clearanceProcess.completedAt ? "ØªØ±Ø®ÛŒØµ ØªÚ©Ù…ÛŒÙ„â€ŒØ´Ø¯Ù‡" : "ØªØ±Ø®ÛŒØµ Ø¯Ø± Ø­Ø§Ù„ Ø§Ù†Ø¬Ø§Ù…"} Â· <Link className="font-semibold text-indigo-700 hover:underline" href={`/clearance/${data.clearanceProcess.id}`}>Ù…Ø´Ø§Ù‡Ø¯Ù‡ Ù…Ø±Ø§Ø­Ù„ Ùˆ Ø³Ø§Ø¨Ù‚Ù‡</Link></p> : data.lifecycle === "OPEN" && data.status === "ARRIVED_BEHIND_FENCE" ? <StartClearanceButton shipmentCaseId={data.id}/> : <p>Ø´Ø±ÙˆØ¹ ØªØ±Ø®ÛŒØµ Ù¾Ø³ Ø§Ø² Ø±Ø³ÛŒØ¯Ù† Ù¾Ø´Øª Ú¯Ù…Ø±Ú© Ø§Ù…Ú©Ø§Ù†â€ŒÙ¾Ø°ÛŒØ± Ø§Ø³Øª.</p>}</article>}

      {isVoyageData(data) && (
        <>
          <Card className="grid gap-5">
            <h2>Ø§Ø·Ù„Ø§Ø¹Ø§Øª Ø³ÙØ± Ø¯Ø±ÛŒØ§ÛŒÛŒ</h2>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Ø´Ù†Ø§ÙˆØ±" value={data.vesselName} />
              <Detail label="Ù…Ø³ÛŒØ±" value={`${data.originPort} â† ${data.destinationPort}`} />
              <Detail
                label="ÙˆØ¶Ø¹ÛŒØª"
                value={
                  data.actualArrivalAt
                    ? "Ø±Ø³ÛŒØ¯Ù‡ Ùˆ ØªØ®Ù„ÛŒÙ‡â€ŒØ´Ø¯Ù‡"
                    : data.actualDepartureAt
                      ? "Ø¯Ø± Ù…Ø³ÛŒØ± Ø¯Ø±ÛŒØ§ÛŒÛŒ"
                      : assignments.length > 0 && assignments.every((a) => a.shipmentCase.status === "LOADED_ON_VESSEL")
                        ? "Ø¨Ø§Ø±Ú¯ÛŒØ±ÛŒ Ø®ÙˆØ¯Ø±ÙˆÙ‡Ø§ ØªÚ©Ù…ÛŒÙ„ Ø´Ø¯Ù‡ Ø§Ø³Øª"
                        : assignments.length
                          ? "Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø± ØªÚ©Ù…ÛŒÙ„ Ø¨Ø§Ø±Ú¯ÛŒØ±ÛŒ"
                          : "Ù‡Ù†ÙˆØ² Ø®ÙˆØ¯Ø±ÙˆÛŒÛŒ ØªØ®ØµÛŒØµ Ø¯Ø§Ø¯Ù‡ Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª"
                }
              />
              <Detail label="Ø²Ù…Ø§Ù† Ø­Ø±Ú©Øª ÙˆØ§Ù‚Ø¹ÛŒ" value={date(data.actualDepartureAt)} />
              <Detail label="Ø²Ù…Ø§Ù† Ø±Ø³ÛŒØ¯Ù† ÙˆØ§Ù‚Ø¹ÛŒ" value={date(data.actualArrivalAt)} />
              <Detail label="ØªØ¹Ø¯Ø§Ø¯ Ø®ÙˆØ¯Ø±ÙˆÙ‡Ø§" value={assignments.length.toLocaleString("fa-IR")} />
            </dl>

            {!departed && (
              <>
                <Dialog><DialogTrigger asChild><Button variant="secondary">Ø¬Ø³Øªâ€ŒÙˆØ¬Ùˆ Ùˆ Ø§ÙØ²ÙˆØ¯Ù† Ù¾Ø±ÙˆÙ†Ø¯Ù‡</Button></DialogTrigger><DialogContent dir="rtl"><DialogHeader><div><DialogTitle>Ø§ÙØ²ÙˆØ¯Ù† Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Ø­Ù…Ù„</DialogTitle><DialogDescription>Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒÙ‡Ø§ÛŒ ÙˆØ§Ø¬Ø¯ Ø´Ø±Ø§ÛŒØ· Ø±Ø§ Ø¬Ø³Øªâ€ŒÙˆØ¬Ùˆ Ùˆ Ø§Ù†ØªØ®Ø§Ø¨ Ú©Ù†ÛŒØ¯.</DialogDescription></div></DialogHeader><SearchBox query={query} setQuery={setQuery} search={search} busy={busy} matches={matches} selected={selected} setSelected={setSelected}/><Button disabled={busy || !selected.length} onClick={() => void call(`/api/voyages/${data.id}/assignments`, "POST", { shipmentCaseIds: selected })}>ØªØ®ØµÛŒØµ Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒÙ‡Ø§ÛŒ Ø§Ù†ØªØ®Ø§Ø¨â€ŒØ´Ø¯Ù‡</Button></DialogContent></Dialog>
              </>
            )}

            {!departed && assignments.some((a) => a.shipmentCase.status === "RECEIVED_IN_DUBAI") && (
              <AlertDialog title="ØªØ£ÛŒÛŒØ¯ Ø¨Ø§Ø±Ú¯ÛŒØ±ÛŒ" description="Ø¨Ø§Ø±Ú¯ÛŒØ±ÛŒ Ø®ÙˆØ¯Ø±ÙˆÙ‡Ø§ÛŒ ØªØ®ØµÛŒØµâ€ŒÛŒØ§ÙØªÙ‡ Ø±ÙˆÛŒ Ø´Ù†Ø§ÙˆØ± Ø«Ø¨Øª Ø´ÙˆØ¯ØŸ" trigger={<Button variant="secondary" disabled={busy}>Ø«Ø¨Øª Ø¨Ø§Ø±Ú¯ÛŒØ±ÛŒ Ø±ÙˆÛŒ Ø´Ù†Ø§ÙˆØ±</Button>} onConfirm={() => void call(`/api/voyages/${data.id}/loading`, "POST")} />
            )}

            <MilestoneControls
              data={data}
              moment={moment}
              setMoment={setMoment}
              busy={busy}
              onSubmit={submitVoyageMilestone}
            />
          </Card>
          <Card>
            <h2>ÙÙ‡Ø±Ø³Øª Ø®ÙˆØ¯Ø±ÙˆÙ‡Ø§ ({assignments.length.toLocaleString("fa-IR")})</h2>
            <Manifest assignments={assignments} canRemove={!departed} busy={busy} onRemove={(a) => {
              if (window.confirm("Ø§ÛŒÙ† ØªØ®ØµÛŒØµ Ø±Ø§ Ø­Ø°Ù Ù…ÛŒâ€ŒÚ©Ù†ÛŒØ¯ØŸ")) {
                void call(`/api/voyages/${data.id}/assignments`, "DELETE", { assignmentId: a.id });
              }
            }} />
          </Card>
        </>
      )}

      {isTripData(data) && (
        <>
          <Card className="grid gap-5">
            <h2>Ø§Ø·Ù„Ø§Ø¹Ø§Øª Ø³ÙØ± Ø²Ù…ÛŒÙ†ÛŒ</h2>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Ù…Ù‚ØµØ¯" value={data.destination} />
              <Detail label="Ø®ÙˆØ¯Ø±ÙˆØ¨Ø±" value={`${data.carrier.driverName} Â· ${data.carrier.registrationPlate}`} />
              <Detail label="Ø¸Ø±ÙÛŒØª Ø®ÙˆØ¯Ø±ÙˆØ¨Ø±" value={limit.toLocaleString("fa-IR")} />
              <Detail label="Ø¸Ø±ÙÛŒØª Ø¨Ø§Ù‚ÛŒâ€ŒÙ…Ø§Ù†Ø¯Ù‡" value={Math.max(0, left).toLocaleString("fa-IR")} />
              <Detail label="Ø²Ù…Ø§Ù† Ø­Ø±Ú©Øª" value={date(data.actualDepartureAt)} />
              <Detail label="Ø²Ù…Ø§Ù† Ø±Ø³ÛŒØ¯Ù†" value={date(data.actualArrivalAt)} />
              <Detail label="Ù…Ø­Ù„ Ù¾Ø§Ø±Ú©" value={data.parkingLocation || "Ø«Ø¨Øª Ù†Ø´Ø¯Ù‡"} />
            </dl>

            {!departed && left > 0 && (
              <>
                <Dialog><DialogTrigger asChild><Button variant="secondary">Ø¬Ø³Øªâ€ŒÙˆØ¬Ùˆ Ùˆ Ø§ÙØ²ÙˆØ¯Ù† Ù¾Ø±ÙˆÙ†Ø¯Ù‡</Button></DialogTrigger><DialogContent dir="rtl"><DialogHeader><div><DialogTitle>Ø§ÙØ²ÙˆØ¯Ù† Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Ø¨Ù‡ Ø³ÙØ±</DialogTitle><DialogDescription>Ø¸Ø±ÙÛŒØª Ø¨Ø§Ù‚ÛŒâ€ŒÙ…Ø§Ù†Ø¯Ù‡: {Math.max(0, left).toLocaleString("fa-IR")}</DialogDescription></div></DialogHeader><SearchBox query={query} setQuery={setQuery} search={search} busy={busy} matches={matches} selected={selected} setSelected={setSelected} max={left}/><Button disabled={busy || !selected.length || selected.length > left} onClick={() => void call(`/api/carrier-trips/${data.id}/assignments`, "POST", { shipmentCaseIds: selected })}>ØªØ®ØµÛŒØµ Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒÙ‡Ø§ÛŒ Ø§Ù†ØªØ®Ø§Ø¨â€ŒØ´Ø¯Ù‡</Button></DialogContent></Dialog>
              </>
            )}

            {!departed && (
              <>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Ø²Ù…Ø§Ù† Ø­Ø±Ú©Øª
                  <JalaliDatePicker value={moment} onChange={value => setMoment(value ?? "")} />
                </label>
                <Button disabled={busy || !moment || !assignments.length} onClick={submitTripDeparture}>
                  Ø«Ø¨Øª Ø­Ø±Ú©Øª
                </Button>
              </>
            )}

            {departed && !data.actualArrivalAt && (
              <>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Ø²Ù…Ø§Ù† Ø±Ø³ÛŒØ¯Ù†
                  <JalaliDatePicker value={moment} onChange={value => setMoment(value ?? "")} />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Ù…Ø­Ù„ Ù¾Ø§Ø±Ú© (Ø§Ø®ØªÛŒØ§Ø±ÛŒ)
                  <Input value={parking} maxLength={500} onChange={(e) => setParking(e.target.value)} />
                </label>
                <Button disabled={busy || !moment} onClick={submitTripArrival}>
                  Ø«Ø¨Øª Ø±Ø³ÛŒØ¯Ù† Ù¾Ø´Øª ÙÙ†Ø³
                </Button>
              </>
            )}
          </Card>
          <Card>
            <h2>Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒÙ‡Ø§ÛŒ ØªØ®ØµÛŒØµâ€ŒÛŒØ§ÙØªÙ‡ ({assignments.length.toLocaleString("fa-IR")})</h2>
            <Manifest assignments={assignments} canRemove={!departed} busy={busy} onRemove={(a) => {
              if (window.confirm("Ø§ÛŒÙ† ØªØ®ØµÛŒØµ Ø±Ø§ Ø­Ø°Ù Ù…ÛŒâ€ŒÚ©Ù†ÛŒØ¯ØŸ")) {
                void call(`/api/carrier-trips/${data.id}/assignments`, "DELETE", { assignmentId: a.id });
              }
            }} />
          </Card>
        </>
      )}

      {isCaseData(data) && (
        <CaseDetails data={data} busy={busy} onTransition={(status, reason) => {
          if (window.confirm(`ÙˆØ¶Ø¹ÛŒØª Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Ø¨Ù‡ Â«${labels[status]}Â» ØªØºÛŒÛŒØ± Ú©Ù†Ø¯ØŸ`)) {
            void call(`/api/shipment-cases/${data.id}/status`, "POST", { status, reason });
          }
        }} />
      )}
    </main>
  );
}

type SearchBoxProps = {
  query: string;
  setQuery: (value: string) => void;
  search: () => Promise<void>;
  busy: boolean;
  matches: CaseSearchResult[];
  selected: string[];
  setSelected: (ids: string[]) => void;
  max?: number;
};

function SearchBox({ query, setQuery, search, busy, matches, selected, setSelected, max = Infinity }: SearchBoxProps) {
  return (
    <div className="grid gap-3 border-y border-slate-200 py-4">
      <h3 className="font-bold text-slate-900">Ø¬Ø³Øªâ€ŒÙˆØ¬Ùˆ Ùˆ Ø§Ù†ØªØ®Ø§Ø¨ Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒÙ‡Ø§ÛŒ Ø­Ù…Ù„</h3>
      <label className="grid gap-2 text-sm font-semibold text-slate-700">
        Ø´Ù…Ø§Ø±Ù‡ Ø´Ø§Ø³ÛŒ ÛŒØ§ Ù†Ø§Ù… Ø®ÙˆØ¯Ø±Ùˆ
        <Input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); void search(); }
        }} />
      </label>
      <Button variant="secondary" disabled={busy} onClick={() => void search()}>Ø¬Ø³Øªâ€ŒÙˆØ¬Ùˆ</Button>
      <ul>
        {matches.map((c) => (
          <li key={c.id}>
            <label>
              <input
                type="checkbox"
                checked={selected.includes(c.id)}
                disabled={!selected.includes(c.id) && selected.length >= max}
                onChange={(e) => setSelected(e.target.checked ? [...selected, c.id] : selected.filter((id) => id !== c.id))}
              />
              {c.vehicle.vin} Â· {c.vehicle.manufacturer} {c.vehicle.model} Â· {labels[c.status] ?? c.status}
            </label>
          </li>
        ))}
      </ul>
      {matches.length === 0 && <p>Ù¾Ø±ÙˆÙ†Ø¯Ù‡â€ŒØ§ÛŒ Ø¯Ø± Ù†ØªØ§ÛŒØ¬ Ø¬Ø³Øªâ€ŒÙˆØ¬Ùˆ ÙˆØ¬ÙˆØ¯ Ù†Ø¯Ø§Ø±Ø¯.</p>}
    </div>
  );
}

type ManifestProps = {
  assignments: Assignment[];
  canRemove: boolean;
  busy: boolean;
  onRemove: (assignment: Assignment) => void;
};

function Manifest({ assignments, canRemove, busy, onRemove }: ManifestProps) {
  if (!assignments.length) return <p>Ù‡Ù†ÙˆØ² Ø®ÙˆØ¯Ø±ÙˆÛŒÛŒ Ø¨Ù‡ Ø§ÛŒÙ† Ø³ÙØ± ØªØ®ØµÛŒØµ Ø¯Ø§Ø¯Ù‡ Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª.</p>;
  return (
    <Table>
        <thead>
          <TableRow><TableHead>Ø´Ù…Ø§Ø±Ù‡ Ø´Ø§Ø³ÛŒ</TableHead><TableHead>Ø®ÙˆØ¯Ø±Ùˆ</TableHead><TableHead>ÙˆØ¶Ø¹ÛŒØª Ù¾Ø±ÙˆÙ†Ø¯Ù‡</TableHead><TableHead>Ø¹Ù…Ù„ÛŒØ§Øª</TableHead></TableRow>
        </thead>
        <TableBody>
          {assignments.map((a) => (
            <TableRow key={a.id}>
              <TableCell dir="ltr">{a.vehicle.vin}</TableCell>
              <TableCell>{a.vehicle.manufacturer} {a.vehicle.model}</TableCell>
              <TableCell><StatusBadge>{labels[a.shipmentCase.status] ?? a.shipmentCase.status}</StatusBadge></TableCell>
              <TableCell>
                {canRemove && a.shipmentCase.status !== "LOADED_ON_VESSEL" && (
                  <Button variant="secondary" size="sm" disabled={busy} onClick={() => onRemove(a)}>Ø­Ø°Ù ØªØ®ØµÛŒØµ</Button>
                )}
                {a.shipmentCaseId && (
                  <Link className="font-semibold text-indigo-700 hover:underline" href={`/shipments/${a.shipmentCaseId}`}>Ù¾Ø±ÙˆÙ†Ø¯Ù‡</Link>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
    </Table>
  );
}

type MilestoneControlsProps = {
  data: VoyageData;
  moment: string;
  setMoment: (value: string) => void;
  busy: boolean;
  onSubmit: (url: string, body: object, message: string) => void;
};

function MilestoneControls({ data, moment, setMoment, busy, onSubmit }: MilestoneControlsProps) {
  if (data.actualArrivalAt) {
    return <p>Ø±Ø³ÛŒØ¯Ù† Ùˆ ØªØ®Ù„ÛŒÙ‡ Ø¯Ø± Ø¨Ù†Ø¯Ø± Ù„Ù†Ú¯Ù‡ Ø¯Ø± {date(data.actualArrivalAt)} Ø«Ø¨Øª Ø´Ø¯Ù‡ Ø§Ø³Øª.</p>;
  }
  const iso = toIso(moment);
  if (data.actualDepartureAt) {
    const invalidOrder = iso !== null && iso < data.actualDepartureAt;
    return (
      <>
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          Ø²Ù…Ø§Ù† ÙˆØ§Ù‚Ø¹ÛŒ Ø±Ø³ÛŒØ¯Ù† Ùˆ ØªØ®Ù„ÛŒÙ‡ Ø¯Ø± Ø¨Ù†Ø¯Ø± Ù„Ù†Ú¯Ù‡
          <JalaliDatePicker value={moment} onChange={value => setMoment(value ?? "")} />
        </label>
        <Button
          disabled={busy || !iso || invalidOrder}
          onClick={() => iso && onSubmit(`/api/voyages/${data.id}/milestones`, { actualArrivalAt: iso }, "Ø±Ø³ÛŒØ¯Ù† Ùˆ ØªØ®Ù„ÛŒÙ‡ Ø¯Ø± Ø¨Ù†Ø¯Ø± Ù„Ù†Ú¯Ù‡ ØªØ£ÛŒÛŒØ¯ Ø´ÙˆØ¯ØŸ")}
        >
          Ø«Ø¨Øª Ø±Ø³ÛŒØ¯Ù† Ùˆ ØªØ®Ù„ÛŒÙ‡
        </Button>
      </>
    );
  }
  const loaded = data.assignments.filter((a) => !a.removedAt);
  const allLoaded = loaded.length > 0 && loaded.every((a) => a.shipmentCase.status === "LOADED_ON_VESSEL");
  return (
    <>
      <label className="grid gap-2 text-sm font-semibold text-slate-700">
        Ø²Ù…Ø§Ù† ÙˆØ§Ù‚Ø¹ÛŒ Ø­Ø±Ú©Øª
        <JalaliDatePicker value={moment} onChange={value => setMoment(value ?? "")} />
      </label>
      <Button
        disabled={busy || !iso || !allLoaded}
        onClick={() => iso && onSubmit(`/api/voyages/${data.id}/milestones`, { actualDepartureAt: iso }, "Ø­Ø±Ú©Øª Ø´Ù†Ø§ÙˆØ± Ø«Ø¨Øª Ø´ÙˆØ¯ØŸ")}
      >
        Ø«Ø¨Øª Ø­Ø±Ú©Øª
      </Button>
    </>
  );
}

type CaseDetailsProps = {
  data: CaseData;
  busy: boolean;
  onTransition: (status: string, reason: string) => void;
};

function CaseDetails({ data, busy, onTransition }: CaseDetailsProps) {
  const [responsibility, setResponsibility] = useState(data.clearanceResponsibility ?? "");
  const [recipientName, setRecipientName] = useState("");
  const [handoverAt, setHandoverAt] = useState("");
  const [eta, setEta] = useState("");
  const [etaReason, setEtaReason] = useState("");
  const [parkingValue, setParkingValue] = useState("");
  const [parkingReason, setParkingReason] = useState("");
  const [closureReason, setClosureReason] = useState("");
  const [caseBusy, setCaseBusy] = useState(false);
  const [caseError, setCaseError] = useState("");
  const [caseNotice, setCaseNotice] = useState("");
  const allowed: Record<string, string[]> = {
    UNLOADED_AT_LENGEH: ["WAITING_FOR_CARRIER"],
  };
  const legs = data.transportLegs;
  const history = data.statusHistory;
  const active = legs.find((leg) => !leg.endedAt);
  const closed = data.lifecycle === "CLOSED";
  const responsibilityLabel = data.clearanceResponsibility === "CUSTOMER" ? "Ù…Ø´ØªØ±ÛŒ" : data.clearanceResponsibility === "COMPANY" ? "Ø´Ø±Ú©Øª" : "ØªØ¹ÛŒÛŒÙ† Ù†Ø´Ø¯Ù‡";
  const handover = data.handovers?.[0];
  const workflowStages = [
    ["RECEIVED_IN_DUBAI", "Ø¯Ø±ÛŒØ§ÙØª Ø¯Ø± Ø¯Ø¨ÛŒ"], ["LOADED_ON_VESSEL", "Ø¨Ø§Ø±Ú¯ÛŒØ±ÛŒ Ø±ÙˆÛŒ Ø´Ù†Ø§ÙˆØ±"],
    ["AT_SEA", "Ø¯Ø± Ù…Ø³ÛŒØ± Ø¯Ø±ÛŒØ§ÛŒÛŒ"], ["UNLOADED_AT_LENGEH", "ØªØ®Ù„ÛŒÙ‡ Ø¯Ø± Ø¨Ù†Ø¯Ø± Ù„Ù†Ú¯Ù‡"],
    ["WAITING_FOR_CARRIER", "Ø§Ù†ØªØ¸Ø§Ø± Ø­Ù…Ù„ Ø²Ù…ÛŒÙ†ÛŒ"], ["IN_TRANSIT_TO_DESTINATION", "Ø¯Ø± Ù…Ø³ÛŒØ± Ù…Ù‚ØµØ¯"],
    ["ARRIVED_BEHIND_FENCE", "Ø±Ø³ÛŒØ¯Ù‡ Ù¾Ø´Øª ÙÙ†Ø³"],
    ...(data.clearanceResponsibility === "COMPANY" ? [["IN_CLEARANCE", "Ø¯Ø± Ø­Ø§Ù„ ØªØ±Ø®ÛŒØµ"], ["CLEARED", "ØªØ±Ø®ÛŒØµâ€ŒØ´Ø¯Ù‡"]] : []),
  ] as const;
  const currentStageIndex = workflowStages.findIndex(([status]) => status === data.status);
  const latestParking = data.parkingHistory?.at(-1)?.newValue;
  const canClose = data.status === "ARRIVED_BEHIND_FENCE" && data.clearanceResponsibility === "CUSTOMER" && Boolean(handover)
    || data.status === "CLEARED" && data.clearanceResponsibility === "COMPANY" && Boolean(data.clearanceProcess?.completedAt) && Boolean(handover);
  async function caseAction(path: string, body: object) {
    setCaseBusy(true); setCaseError(""); setCaseNotice("");
    try {
      const response = await fetch(`/api/shipment-cases/${data.id}/${path}`, { method: path === "handover" || path === "close" ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Ø«Ø¨Øª ØªØºÛŒÛŒØ± Ø§Ù†Ø¬Ø§Ù… Ù†Ø´Ø¯.");
      window.location.reload();
    } catch (error) { setCaseError(error instanceof Error ? error.message : "Ø«Ø¨Øª ØªØºÛŒÛŒØ± Ø§Ù†Ø¬Ø§Ù… Ù†Ø´Ø¯."); }
    finally { setCaseBusy(false); }
  }
  return (
    <>
      <article className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ù…Ø±Ø§Ø­Ù„ Ù¾ÛŒØ´Ø±ÙØª Ù¾Ø±ÙˆÙ†Ø¯Ù‡">
          {workflowStages.map(([status, title], index) => { const complete = index < currentStageIndex || closed; const current = index === currentStageIndex; return <li key={status} className={`flex min-h-16 items-center gap-3 rounded-xl border p-3 ${complete ? "border-emerald-200 bg-emerald-50/70" : current ? "border-indigo-200 bg-indigo-50" : "border-slate-200 bg-slate-50"}`} aria-current={current ? "step" : undefined}>
            <span className={`grid size-8 shrink-0 place-items-center rounded-full border text-xs font-bold ${complete ? "border-emerald-200 bg-white text-emerald-800" : current ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-500"}`} aria-hidden="true">{complete ? "âœ“" : index + 1}</span>
            <span className="grid gap-1"><strong className="text-sm text-slate-900">{title}</strong><small className="text-xs text-slate-500">{complete ? "ØªÚ©Ù…ÛŒÙ„â€ŒØ´Ø¯Ù‡" : current ? "Ù…Ø±Ø­Ù„Ù‡ ÙØ¹Ù„ÛŒ" : "Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø±"}</small></span>
          </li>; })}
        </ol>
        <h2 className="text-lg font-bold text-slate-900">ÙˆØ¶Ø¹ÛŒØª Ùˆ Ø¹Ù…Ù„ÛŒØ§Øª Ù¾Ø±ÙˆÙ†Ø¯Ù‡</h2>
        <p className="text-sm leading-7 text-slate-700">ÙˆØ¶Ø¹ÛŒØª ÙØ¹Ù„ÛŒ: <strong>{labels[data.status] ?? data.status}</strong> Â· Ú†Ø±Ø®Ù‡: {labels[data.lifecycle] ?? data.lifecycle}</p>
        <p>Ø®ÙˆØ¯Ø±Ùˆ: {data.vehicle.manufacturer} {data.vehicle.model} Â· <span dir="ltr">{data.vehicle.vin}</span></p>
        {data.vehicle.customerRelationships?.[0] && <p>Ù…Ø´ØªØ±ÛŒ ÙØ¹Ù„ÛŒ: <Link className="font-semibold text-indigo-700 hover:underline" href={`/customers/${data.vehicle.customerRelationships[0].customer.id}`}>{data.vehicle.customerRelationships[0].customer.displayName}</Link> Â· <span dir="ltr">{data.vehicle.customerRelationships[0].customer.phone}</span></p>}
        {(allowed[data.status] ?? []).map((status) => (
          <Button key={status} disabled={busy} onClick={() => onTransition(status, "ØªØºÛŒÛŒØ± ÙˆØ¶Ø¹ÛŒØª Ø¯Ø³ØªÛŒ")}>
            Ø«Ø¨Øª Â«{labels[status]}Â»
          </Button>
        ))}
        <p>Ù…Ø³Ø¦ÙˆÙ„ ØªØ±Ø®ÛŒØµ: {responsibilityLabel}</p>
        {data.estimatedArrivalAt && <p>Ø²Ù…Ø§Ù† ØªØ®Ù…ÛŒÙ†ÛŒ Ø±Ø³ÛŒØ¯Ù† (Ø¨Ø±Ø¢ÙˆØ±Ø¯ Ø¯Ø³ØªÛŒØŒ Ù†Ù‡ Ø±Ù‡Ú¯ÛŒØ±ÛŒ Ø²Ù†Ø¯Ù‡): {date(data.estimatedArrivalAt)}</p>}
        {latestParking && <p>Ø¢Ø®Ø±ÛŒÙ† Ù…Ø­Ù„ Ù¾Ø§Ø±Ú© Ø«Ø¨Øªâ€ŒØ´Ø¯Ù‡: {latestParking}</p>}
        {handover && <p>ØªØ­ÙˆÛŒÙ„ Ù…Ø¯Ø§Ø±Ú© Ø¨Ù‡ {handover.recipientName} Ø¯Ø± {date(handover.handedOverAt)} Â· Ø«Ø¨Øªâ€ŒÚ©Ù†Ù†Ø¯Ù‡: {handover.createdBy?.fullName}</p>}
        {closed && <p role="status">Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Ø¯Ø± {dateTime(data.closedAt)} ØªÙˆØ³Ø· {data.closedBy?.fullName} Ø¨Ø³ØªÙ‡ Ø´Ø¯{data.closureReason ? ` Â· Ø¯Ù„ÛŒÙ„: ${data.closureReason}` : ""}</p>}
        {caseError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{caseError}</p>}{caseNotice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{caseNotice}</p>}
        {!closed && <>
          <label className="grid gap-2 text-sm font-semibold text-slate-700">Ù…Ø³Ø¦ÙˆÙ„ ØªØ±Ø®ÛŒØµ<select className="min-h-11 rounded-xl border border-slate-300 bg-white px-3" value={responsibility} disabled={caseBusy} onChange={event => setResponsibility(event.target.value)}><option value="">Ø§Ù†ØªØ®Ø§Ø¨ Ù…Ø³Ø¦ÙˆÙ„</option><option value="CUSTOMER">Ù…Ø´ØªØ±ÛŒ</option><option value="COMPANY">Ø´Ø±Ú©Øª</option></select></label>
          <label className="grid gap-2 text-sm font-semibold text-slate-700">Ø¯Ù„ÛŒÙ„ ØªØ¹ÛŒÛŒÙ† ÛŒØ§ ØªØºÛŒÛŒØ± Ù…Ø³Ø¦ÙˆÙ„ ØªØ±Ø®ÛŒØµ<Input value={etaReason} maxLength={1000} onChange={event => setEtaReason(event.target.value)} /></label>
          <Button type="button" variant="secondary" disabled={caseBusy || !responsibility || !etaReason.trim() || responsibility === data.clearanceResponsibility} onClick={() => void caseAction("clearance-responsibility", { responsibility, reason: etaReason })}>Ø«Ø¨Øª Ù…Ø³Ø¦ÙˆÙ„ ØªØ±Ø®ÛŒØµ</Button>
          <label className="grid gap-2 text-sm font-semibold text-slate-700">Ø²Ù…Ø§Ù† ØªØ®Ù…ÛŒÙ†ÛŒ Ø±Ø³ÛŒØ¯Ù† (Ø¯Ø³ØªÛŒ)<JalaliDatePicker value={eta} onChange={value => setEta(value ?? "")} /></label>
          <label className="grid gap-2 text-sm font-semibold text-slate-700">Ø¯Ù„ÛŒÙ„ Ø§ØµÙ„Ø§Ø­ Ø²Ù…Ø§Ù† ØªØ®Ù…ÛŒÙ†ÛŒ (Ø§Ø®ØªÛŒØ§Ø±ÛŒ)<Input value={etaReason} maxLength={1000} onChange={event => setEtaReason(event.target.value)} /></label>
          <Button type="button" variant="secondary" disabled={caseBusy || !eta} onClick={() => void caseAction("eta", { estimatedArrivalAt: eta, reason: etaReason })}>Ø«Ø¨Øª Ø²Ù…Ø§Ù† ØªØ®Ù…ÛŒÙ†ÛŒ</Button>
          {["ARRIVED_BEHIND_FENCE", "IN_CLEARANCE", "CLEARED"].includes(data.status) && <>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">Ù…Ø­Ù„ Ù¾Ø§Ø±Ú©<textarea className="min-h-24 rounded-xl border border-slate-300 px-3 py-2 text-sm" value={parkingValue} maxLength={500} onChange={event => setParkingValue(event.target.value)} /></label>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">Ø¯Ù„ÛŒÙ„ Ø«Ø¨Øª ÛŒØ§ Ø§ØµÙ„Ø§Ø­ Ù…Ø­Ù„ Ù¾Ø§Ø±Ú©<Input value={parkingReason} maxLength={1000} onChange={event => setParkingReason(event.target.value)} /></label>
            <Button type="button" variant="secondary" disabled={caseBusy || !parkingValue.trim() || (Boolean(latestParking) && !parkingReason.trim())} onClick={() => void caseAction("parking", { parkingLocation: parkingValue, reason: parkingReason })}>Ø«Ø¨Øª Ù…Ø­Ù„ Ù¾Ø§Ø±Ú©</Button>
          </>}
          {!handover && <><h3 className="font-bold text-slate-900">Ø«Ø¨Øª ØªØ­ÙˆÛŒÙ„ Ù…Ø¯Ø§Ø±Ú©</h3><label className="grid gap-2 text-sm font-semibold text-slate-700">Ù†Ø§Ù… ØªØ­ÙˆÛŒÙ„â€ŒÚ¯ÛŒØ±Ù†Ø¯Ù‡<Input value={recipientName} maxLength={160} onChange={event => setRecipientName(event.target.value)} /></label><label className="grid gap-2 text-sm font-semibold text-slate-700">ØªØ§Ø±ÛŒØ® ØªØ­ÙˆÛŒÙ„<JalaliDatePicker value={handoverAt} onChange={value => setHandoverAt(value ?? "")} /></label><Button type="button" variant="secondary" disabled={caseBusy || !recipientName.trim() || !handoverAt} onClick={() => void caseAction("handover", { recipientName, handedOverAt: handoverAt })}>Ø«Ø¨Øª ØªØ­ÙˆÛŒÙ„ Ù…Ø¯Ø§Ø±Ú©</Button></>}
          <label className="grid gap-2 text-sm font-semibold text-slate-700">Ø¯Ù„ÛŒÙ„ Ø¨Ø³ØªÙ† Ù¾Ø±ÙˆÙ†Ø¯Ù‡ (Ø§Ø®ØªÛŒØ§Ø±ÛŒ)<Input value={closureReason} maxLength={1000} onChange={event => setClosureReason(event.target.value)} /></label>
          <p>{canClose ? "Ø´Ø±Ø§ÛŒØ· Ø¨Ø³ØªÙ† Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Ø¨Ø±Ù‚Ø±Ø§Ø± Ø§Ø³Øª." : data.status !== "ARRIVED_BEHIND_FENCE" && data.status !== "CLEARED" ? "Ø§Ø¨ØªØ¯Ø§ Ø±Ø³ÛŒØ¯Ù† Ù¾Ø´Øª Ú¯Ù…Ø±Ú© Ø±Ø§ Ø«Ø¨Øª Ú©Ù†ÛŒØ¯." : !data.clearanceResponsibility ? "Ø§Ø¨ØªØ¯Ø§ Ù…Ø³Ø¦ÙˆÙ„ ØªØ±Ø®ÛŒØµ Ø±Ø§ Ù…Ø´Ø®Øµ Ú©Ù†ÛŒØ¯." : !handover ? "Ø«Ø¨Øª ØªØ­ÙˆÛŒÙ„ Ù…Ø¯Ø§Ø±Ú© Ø¨Ø±Ø§ÛŒ Ø¨Ø³ØªÙ† Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Ù„Ø§Ø²Ù… Ø§Ø³Øª." : data.clearanceResponsibility === "COMPANY" ? "ØªÚ©Ù…ÛŒÙ„ ØªØ±Ø®ÛŒØµ Ø´Ø±Ú©Øª Ùˆ ÙˆØ¶Ø¹ÛŒØª ØªØ±Ø®ÛŒØµâ€ŒØ´Ø¯Ù‡ Ù„Ø§Ø²Ù… Ø§Ø³Øª." : ""}</p>
          <Button type="button" disabled={caseBusy || !canClose} onClick={() => { if (window.confirm("Ù¾Ø³ Ø§Ø² Ø¨Ø³ØªÙ†ØŒ Ù¾Ø±ÙˆÙ†Ø¯Ù‡ ÙÙ‚Ø·â€ŒØ®ÙˆØ§Ù†Ø¯Ù†ÛŒ Ù…ÛŒâ€ŒØ´ÙˆØ¯. Ø§Ø¯Ø§Ù…Ù‡ Ù…ÛŒâ€ŒØ¯Ù‡ÛŒØ¯ØŸ")) void caseAction("close", { reason: closureReason }); }}>Ø¨Ø³ØªÙ† Ù¾Ø±ÙˆÙ†Ø¯Ù‡</Button>
        </>}
      </article>
      <article className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><h2 className="font-bold text-slate-900">Ø³ÙˆØ§Ø¨Ù‚ Ù…Ø³Ø¦ÙˆÙ„ÛŒØªØŒ Ø²Ù…Ø§Ù† ØªØ®Ù…ÛŒÙ†ÛŒØŒ Ù…Ø­Ù„ Ù¾Ø§Ø±Ú© Ùˆ ØªØ­ÙˆÛŒÙ„ Ù…Ø¯Ø§Ø±Ú©</h2>
        {[...data.clearanceResponsibilityHistory.map((h) => ({ ...h, kind: "Ù…Ø³Ø¦ÙˆÙ„ÛŒØª ØªØ±Ø®ÛŒØµ", at: h.occurredAt, detail: `${h.previousValue ?? "ØªØ¹ÛŒÛŒÙ†â€ŒÙ†Ø´Ø¯Ù‡"} â† ${h.newValue} Â· ${h.reason}` })), ...data.etaHistory.map((h) => ({ ...h, kind: "Ø§ØµÙ„Ø§Ø­ Ø²Ù…Ø§Ù† ØªØ®Ù…ÛŒÙ†ÛŒ", at: h.occurredAt, detail: `${date(h.previousValue)} â† ${date(h.newValue)}${h.reason ? ` Â· ${h.reason}` : ""}` })), ...data.parkingHistory.map((h) => ({ ...h, kind: "Ù…Ø­Ù„ Ù¾Ø§Ø±Ú©", at: h.occurredAt, detail: `${h.previousValue ?? "Ø«Ø¨Øª Ø§ÙˆÙ„ÛŒÙ‡"} â† ${h.newValue}${h.reason ? ` Â· ${h.reason}` : ""}` })), ...data.handovers.map((h) => ({ ...h, kind: "ØªØ­ÙˆÛŒÙ„ Ù…Ø¯Ø§Ø±Ú©", at: h.createdAt, detail: `${h.recipientName} Â· ${date(h.handedOverAt)}` }))].map((h) => <p key={`${h.kind}-${h.id}`}>{h.kind}: {h.detail} Â· {date(h.at)} Â· {"actor" in h ? h.actor.fullName : h.createdBy.fullName}</p>)}
      </article>
      <article className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="font-bold text-slate-900">ØªØ§Ø±ÛŒØ®Ú†Ù‡ ÙˆØ¶Ø¹ÛŒØª</h2>
        {history.length ? (
          <ol className="grid gap-3 border-r-2 border-indigo-100 py-1 pe-5">
            {history.map((h) => (
              <li className="relative grid gap-1 text-sm before:absolute before:-end-[1.55rem] before:top-1.5 before:size-2 before:rounded-full before:bg-indigo-500" key={h.id}>
                <strong className="text-slate-900">{h.fromStatus ? `${labels[h.fromStatus] ?? h.fromStatus} â† ` : "Ø´Ø±ÙˆØ¹ Ù¾Ø±ÙˆÙ†Ø¯Ù‡ Â· "}{labels[h.toStatus] ?? h.toStatus}</strong>
                <p className="text-xs leading-6 text-slate-500">{date(h.occurredAt)} Â· {h.actor?.fullName ?? "Ú©Ø§Ø±Ù…Ù†Ø¯ Ù†Ø§Ù…Ø´Ø®Øµ"}{h.reason ? ` Â· ${h.reason}` : ""}</p>
              </li>
            ))}
          </ol>
        ) : <p>ØªØ§Ø±ÛŒØ®Ú†Ù‡â€ŒØ§ÛŒ Ø«Ø¨Øª Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª.</p>}
      </article>
      <article className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="font-bold text-slate-900">Ù…Ø³ÛŒØ±Ù‡Ø§ÛŒ Ø­Ù…Ù„</h2>
        {active && (
          <p>
            Ø­Ù…Ù„ ÙØ¹Ù„ÛŒ: {active.mode === "SEA" ? (
              active.seaAssignment?.voyage?.id ? (
                <Link className="font-semibold text-indigo-700 hover:underline" href={`/voyages/${active.seaAssignment.voyage.id}`}>
                  Ø³ÙØ± Ø¯Ø±ÛŒØ§ÛŒÛŒ {active.seaAssignment.voyage.identifier}
                </Link>
              ) : "Ø³ÙØ± Ø¯Ø±ÛŒØ§ÛŒÛŒ"
            ) : (
              active.roadAssignment?.trip?.id ? (
                <Link className="font-semibold text-indigo-700 hover:underline" href={`/carrier-trips/${active.roadAssignment.trip.id}`}>
                  Ø³ÙØ± Ø²Ù…ÛŒÙ†ÛŒ Ø¨Ù‡ {active.roadAssignment.trip.destination}
                </Link>
              ) : "Ø³ÙØ± Ø²Ù…ÛŒÙ†ÛŒ"
            )}
          </p>
        )}
        {legs.length ? (
          <ol className="grid gap-3 border-r-2 border-indigo-100 py-1 pe-5">
            {legs.map((leg) => (
              <li className="relative grid gap-1 text-sm before:absolute before:-end-[1.55rem] before:top-1.5 before:size-2 before:rounded-full before:bg-indigo-500" key={leg.id}>
                <strong className="text-slate-900">
                  {leg.mode === "SEA"
                    ? `Ø¯Ø±ÛŒØ§ÛŒÛŒ Â· ${leg.seaAssignment?.voyage?.identifier ?? "Ù†Ø§Ù…Ø´Ø®Øµ"}`
                    : `Ø²Ù…ÛŒÙ†ÛŒ Â· ${leg.roadAssignment?.trip?.destination ?? "Ù†Ø§Ù…Ø´Ø®Øµ"}`}
                </strong>
                <p className="text-xs leading-6 text-slate-500">Ø´Ø±ÙˆØ¹: {date(leg.startedAt)} Â· Ù¾Ø§ÛŒØ§Ù†: {date(leg.endedAt)}</p>
              </li>
            ))}
          </ol>
        ) : <p>Ù‡Ù†ÙˆØ² Ù…Ø³ÛŒØ±ÛŒ Ø¨Ø±Ø§ÛŒ Ø­Ù…Ù„ Ø«Ø¨Øª Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª.</p>}
      </article>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>;
}
