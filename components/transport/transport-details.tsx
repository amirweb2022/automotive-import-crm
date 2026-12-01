"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { useToast } from "@/components/ui/toast-provider";
import { destinationLabel, portLabel, transportStatusLabels } from "@/lib/transport/presentation";
import { userFacingError } from "@/lib/http/error-message";
import { canStartClearance } from "@/lib/clearance/rules";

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

function date(value?: string | Date | null): string {
  if (!value) return "—";
  const text = value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10);
  const parsed = new Date(`${text}T12:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeZone: "UTC",
    calendar: "persian",
  }).format(parsed);
}

function dateTime(value?: string | Date | null): string {
  if (!value) return "—";
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran", calendar: "persian" }).format(parsed);
}

const errorText: Record<string, string> = {
  INELIGIBLE_CASE: "این پرونده شرایط تخصیص به سفر را ندارد.",
  ACTIVE_LEG: "این پرونده در حال حاضر یک مسیر حمل فعال دارد.",
  DUPLICATE_VEHICLE: "هر خودرو فقط یک‌بار می‌تواند در فهرست این سفر باشد.",
  CAPACITY_EXCEEDED: "ظرفیت خودروبر برای این تعداد خودرو کافی نیست.",
  TRIP_DEPARTED: "سفر زمینی قبلاً حرکت کرده است.",
  VOYAGE_DEPARTED: "سفر دریایی قبلاً حرکت کرده است.",
  INVALID_TRANSITION: "تغییر وضعیت در این مرحله مجاز نیست.",
  ALREADY_LOADED: "بارگیری این خودرو قبلاً ثبت شده است.",
  CARRIER_INACTIVE: "خودروبر غیرفعال است.",
  ALREADY_DEPARTED: "حرکت قبلاً ثبت شده است.",
  NOT_FOUND: "اطلاعات موردنظر پیدا نشد.",
  EMPTY_MANIFEST: "برای این سفر هنوز خودرویی تخصیص داده نشده است.",
  INVALID_ARRIVAL: "زمان رسیدن معتبر نیست.",
};

function toIso(value: string): string | null {
  return isDateOnly(value) ? value : null;
}

export function TransportDetails({ kind, initial }: { kind: Kind; initial: TransportData }) {
  const [data, setData] = useState<TransportData>(initial);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<CaseSearchResult[]>([]);
  const [selected, setSelected] = useState<CaseSearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [moment, setMoment] = useState("");
  const [parking, setParking] = useState("");
  const [assignmentDialog, setAssignmentDialog] = useState<"voyage" | "trip" | null>(null);
  const toast = useToast();

  const isVoyage = kind === "voyages";
  const isTrip = kind === "trips";
  const endpoint = isVoyage
    ? `/api/voyages/${data.id}`
    : isTrip
      ? `/api/carrier-trips/${data.id}`
      : `/api/shipment-cases/${data.id}`;
  const assignments: Assignment[] = ("assignments" in data ? data.assignments : []).filter((a) => !a.removedAt);
  const limit: number = isTripData(data) ? data.carrier.capacity : Infinity;
  const assignedVehicleCount = assignments.reduce((sum, assignment) => sum + assignment.shipmentCase.vehicles.length, 0);
  const selectedVehicleCount = selected.reduce((sum, item) => sum + item.vehicles.length, 0);
  const left = limit - assignedVehicleCount;
  const departed = (isVoyageData(data) || isTripData(data)) && Boolean(data.actualDepartureAt);

  async function refresh() {
    const response = await fetch(endpoint, { cache: "no-store" });
    const body: { data?: unknown; error?: { message?: string } } = await response.json();
    if (!response.ok) throw new Error(userFacingError(body, response.status));
    if (body.data && typeof body.data === "object") {
      if ((kind === "cases" && isCaseData(body.data)) || (kind === "voyages" && isVoyageData(body.data)) || (kind === "trips" && isTripData(body.data))) setData(body.data);
    }
  }

  async function call(url: string, method: string, body?: object): Promise<boolean> {
    if (busy) return false;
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
        throw new Error((code ? errorText[code] : undefined) ?? userFacingError(result, response.status));
      }
      setSelected([]);
      setMatches([]);
      setMoment("");
      setNotice("تغییر با موفقیت ثبت شد.");
      toast.success("تغییر با موفقیت ثبت شد.");
      try { await refresh(); } catch { setError("تغییر ثبت شد؛ بازبارگذاری اطلاعات ناموفق بود."); }
      return true;
    } catch (e) {
      const message = userFacingError({ message: e instanceof Error ? e.message : undefined }, 0);
      setError(message);
      toast.error(message);
      return false;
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
      if (!response.ok) throw new Error(userFacingError(body, response.status));
      const eligible = isVoyage ? "RECEIVED_IN_DUBAI" : "WAITING_FOR_CARRIER";
      const currentIds = new Set([...assignments.map((a) => a.shipmentCaseId), ...selected.map(item => item.id)]);
      setMatches(
        (body.data.items ?? []).filter(
          (c: CaseSearchResult) => c.lifecycle === "OPEN" && c.status === eligible && !currentIds.has(c.id),
        ),
      );
    } catch (e) {
      const message = userFacingError({ message: e instanceof Error ? e.message : undefined }, 0);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  const heading = isVoyageData(data)
    ? `سفر دریایی ${data.identifier}`
    : isTripData(data)
      ? `سفر زمینی به ${destinationLabel(data.destination)}`
      : isCaseData(data) ? `پرونده ${data.vehicles.map(({ vehicle }) => vehicle.vin).join("، ")}` : "پرونده حمل";

  function submitVoyageMilestone(url: string, body: object, message: string) {
    const iso = toIso(moment);
    if (!iso) {
      setError("تاریخ و زمان معتبر وارد کنید.");
      return;
    }
    const arrival = "actualArrivalAt" in body ? body.actualArrivalAt : undefined;
    if (arrival && isVoyageData(data) && data.actualDepartureAt && iso < data.actualDepartureAt) {
      setError("زمان رسیدن نمی‌تواند قبل از زمان حرکت باشد.");
      return;
    }
    if (window.confirm(message)) void call(url, "PATCH", body);
  }

  function submitTripDeparture() {
    if (!isTripData(data)) return;
    const iso = toIso(moment);
    if (!iso) {
      setError("زمان حرکت معتبر نیست.");
      return;
    }
    if (window.confirm("حرکت سفر را ثبت می‌کنید؟ وضعیت پرونده‌های تخصیص‌یافته تغییر می‌کند.")) {
      void call(`/api/carrier-trips/${data.id}/departure`, "POST", { actualDepartureAt: iso });
    }
  }

  function submitTripArrival() {
    if (!isTripData(data)) return;
    const iso = toIso(moment);
    if (!iso) {
      setError("زمان رسیدن معتبر نیست.");
      return;
    }
    if (!data.actualDepartureAt || iso < data.actualDepartureAt) {
      setError("زمان رسیدن نمی‌تواند قبل از زمان حرکت باشد.");
      return;
    }
    if (window.confirm("رسیدن پشت فنس را تأیید می‌کنید؟ وضعیت پرونده‌های سفر تغییر می‌کند.")) {
      void call(`/api/carrier-trips/${data.id}/arrival`, "POST", {
        actualArrivalAt: iso,
        parkingLocation: parking,
      });
    }
  }

  return (
    <main className="mx-auto grid w-full max-w-7xl gap-5 px-4 py-6 sm:px-6 lg:px-8" dir="rtl" aria-busy={busy}>
      <PageHeader title={heading} actions={<Link className="text-sm font-semibold text-indigo-700 hover:underline" href={isVoyage ? "/voyages" : isTrip ? "/carrier-trips" : "/shipments"}>بازگشت به فهرست</Link>} />

      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {busy && <p className="text-sm text-slate-500" role="status">در حال دریافت یا ثبت اطلاعات…</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      {isCaseData(data) && <article className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><h2 className="font-bold text-slate-900">ترخیص</h2>{data.clearanceProcess ? <p>{data.clearanceProcess.completedAt ? "ترخیص تکمیل‌شده" : "ترخیص در حال انجام"} · <Link className="font-semibold text-indigo-700 hover:underline" href={`/clearance/${data.clearanceProcess.id}`}>مشاهده مراحل و سابقه</Link></p> : canStartClearance({ lifecycle: data.lifecycle, status: data.status, clearanceResponsibility: data.clearanceResponsibility, hasProcess: false }) ? <StartClearanceButton shipmentCaseId={data.id}/> : data.status === "ARRIVED_BEHIND_FENCE" && data.clearanceResponsibility === "CUSTOMER" ? <p>ترخیص بر عهده مشتری است؛ پس از تحویل مدارک می‌توانید پرونده را ببندید.</p> : <p>شروع ترخیص پس از رسیدن پشت گمرک و تعیین مسئولیت ترخیص شرکت امکان‌پذیر است.</p>}</article>}

      {isVoyageData(data) && (
        <>
          <Card className="grid gap-5">
            <h2>اطلاعات سفر دریایی</h2>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="شناور" value={data.vesselName} />
              <Detail label="مسیر" value={`${portLabel(data.originPort)} ← ${portLabel(data.destinationPort)}`} />
              <Detail
                label="وضعیت"
                value={
                  data.actualArrivalAt
                    ? "رسیده و تخلیه‌شده"
                    : data.actualDepartureAt
                      ? "در مسیر دریایی"
                      : assignments.length > 0 && assignments.every((a) => a.shipmentCase.status === "LOADED_ON_VESSEL")
                        ? "بارگیری خودروها تکمیل شده است"
                        : assignments.length
                          ? "در انتظار تکمیل بارگیری"
                          : "هنوز خودرویی تخصیص داده نشده است"
                }
              />
              <Detail label="زمان حرکت واقعی" value={date(data.actualDepartureAt)} />
              <Detail label="زمان رسیدن واقعی" value={date(data.actualArrivalAt)} />
              <Detail label="تعداد خودروها" value={assignedVehicleCount.toLocaleString("fa-IR")} />
            </dl>

            {!departed && (
              <>
                <Dialog open={assignmentDialog==="voyage"} onOpenChange={open=>setAssignmentDialog(open?"voyage":null)}><DialogTrigger asChild><Button variant="secondary">جست‌وجو و افزودن پرونده</Button></DialogTrigger><DialogContent dir="rtl"><DialogHeader><div><DialogTitle>افزودن پرونده حمل</DialogTitle><DialogDescription>پرونده‌های واجد شرایط را جست‌وجو و انتخاب کنید.</DialogDescription></div></DialogHeader><SearchBox query={query} setQuery={setQuery} search={search} busy={busy} matches={matches} selected={selected} setSelected={setSelected}/><Button disabled={busy || !selected.length} onClick={() => void call(`/api/voyages/${data.id}/assignments`, "POST", { shipmentCaseIds: selected.map(item => item.id) }).then(ok=>{if(ok)setAssignmentDialog(null);})}>تخصیص پرونده‌های انتخاب‌شده</Button></DialogContent></Dialog>
              </>
            )}

            {!departed && assignments.some((a) => a.shipmentCase.status === "RECEIVED_IN_DUBAI") && (
              <AlertDialog title="تأیید بارگیری" description="بارگیری خودروهای تخصیص‌یافته روی شناور ثبت شود؟" trigger={<Button variant="secondary" disabled={busy}>ثبت بارگیری روی شناور</Button>} onConfirm={() => void call(`/api/voyages/${data.id}/loading`, "POST")} />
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
            <h2>فهرست خودروها ({assignedVehicleCount.toLocaleString("fa-IR")})</h2>
            <Manifest assignments={assignments} canRemove={!departed} busy={busy} onRemove={(a) => {
              if (window.confirm("این تخصیص را حذف می‌کنید؟")) {
                void call(`/api/voyages/${data.id}/assignments`, "DELETE", { assignmentId: a.id });
              }
            }} />
          </Card>
        </>
      )}

      {isTripData(data) && (
        <>
          <Card className="grid gap-5">
            <h2>اطلاعات سفر زمینی</h2>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="مقصد" value={destinationLabel(data.destination)} />
              <Detail label="خودروبر" value={`${data.carrier.driverName} · ${data.carrier.registrationPlate}`} />
              <Detail label="ظرفیت خودروبر" value={limit.toLocaleString("fa-IR")} />
              <Detail label="ظرفیت باقی‌مانده" value={Math.max(0, left).toLocaleString("fa-IR")} />
              <Detail label="زمان حرکت" value={date(data.actualDepartureAt)} />
              <Detail label="زمان رسیدن" value={date(data.actualArrivalAt)} />
              <Detail label="محل پارک" value={data.parkingLocation || "ثبت نشده"} />
            </dl>

            {!departed && left > 0 && (
              <>
                <Dialog open={assignmentDialog==="trip"} onOpenChange={open=>setAssignmentDialog(open?"trip":null)}><DialogTrigger asChild><Button variant="secondary">جست‌وجو و افزودن پرونده</Button></DialogTrigger><DialogContent dir="rtl"><DialogHeader><div><DialogTitle>افزودن پرونده به سفر</DialogTitle><DialogDescription>ظرفیت باقی‌مانده: {Math.max(0, left).toLocaleString("fa-IR")}</DialogDescription></div></DialogHeader><SearchBox query={query} setQuery={setQuery} search={search} busy={busy} matches={matches} selected={selected} setSelected={setSelected} max={left}/><Button disabled={busy || !selected.length || selectedVehicleCount > left} onClick={() => void call(`/api/carrier-trips/${data.id}/assignments`, "POST", { shipmentCaseIds: selected.map(item => item.id) }).then(ok=>{if(ok)setAssignmentDialog(null);})}>تخصیص پرونده‌های انتخاب‌شده</Button></DialogContent></Dialog>
              </>
            )}

            {!departed && (
              <>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  زمان حرکت
                  <JalaliDatePicker value={moment} onChange={value => setMoment(value ?? "")} />
                </label>
                <Button disabled={busy || !moment || !assignments.length} onClick={submitTripDeparture}>
                  ثبت حرکت
                </Button>
              </>
            )}

            {departed && !data.actualArrivalAt && (
              <>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  زمان رسیدن
                  <JalaliDatePicker value={moment} onChange={value => setMoment(value ?? "")} />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  محل پارک (اختیاری)
                  <Input value={parking} maxLength={500} onChange={(e) => setParking(e.target.value)} />
                </label>
                <Button disabled={busy || !moment} onClick={submitTripArrival}>
                  ثبت رسیدن پشت فنس
                </Button>
              </>
            )}
          </Card>
          <Card>
            <h2>پرونده‌های تخصیص‌یافته ({assignments.length.toLocaleString("fa-IR")})</h2>
            <Manifest assignments={assignments} canRemove={!departed} busy={busy} onRemove={(a) => {
              if (window.confirm("این تخصیص را حذف می‌کنید؟")) {
                void call(`/api/carrier-trips/${data.id}/assignments`, "DELETE", { assignmentId: a.id });
              }
            }} />
          </Card>
        </>
      )}

      {isCaseData(data) && (
        <CaseDetails data={data} busy={busy} onTransition={(status, reason) => {
          if (window.confirm(`وضعیت پرونده به «${transportStatusLabels[status]}» تغییر کند؟`)) {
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
  selected: CaseSearchResult[];
  setSelected: (items: CaseSearchResult[]) => void;
  max?: number;
};

function SearchBox({ query, setQuery, search, busy, matches, selected, setSelected, max = Infinity }: SearchBoxProps) {
  const selectedVehicleCount = selected.reduce((sum, item) => sum + item.vehicles.length, 0);
  return (
    <div className="grid gap-3 border-y border-slate-200 py-4">
      <h3 className="font-bold text-slate-900">جست‌وجو و انتخاب پرونده‌های حمل</h3>
      <label className="grid gap-2 text-sm font-semibold text-slate-700">
        شماره شاسی یا نام خودرو
        <Input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); void search(); }
        }} />
      </label>
      <Button variant="secondary" disabled={busy} onClick={() => void search()}>جست‌وجو</Button>
      <ul>
        {matches.map((c) => (
          <li key={c.id}>
            <label>
              <input
                type="checkbox"
                checked={selected.some(item => item.id === c.id)}
                disabled={!selected.some(item => item.id === c.id) && selectedVehicleCount + c.vehicles.length > max}
                onChange={(e) => setSelected(e.target.checked ? [...selected, c] : selected.filter((item) => item.id !== c.id))}
              />
              {c.vehicles.map(({ vehicle }) => `${vehicle.vin} · ${vehicle.manufacturer ?? ""} ${vehicle.model ?? ""}`).join(" / ")} · {transportStatusLabels[c.status] ?? c.status}
            </label>
          </li>
        ))}
      </ul>
      {matches.length === 0 && <p>پرونده‌ای در نتایج جست‌وجو وجود ندارد.</p>}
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
  if (!assignments.length) return <p>هنوز خودرویی به این سفر تخصیص داده نشده است.</p>;
  return (
    <Table>
        <thead>
          <TableRow><TableHead>شماره شاسی خودروها</TableHead><TableHead>خودروها</TableHead><TableHead>وضعیت پرونده</TableHead><TableHead>عملیات</TableHead></TableRow>
        </thead>
        <TableBody>
          {assignments.map((a) => (
            <TableRow key={a.id}>
              <TableCell dir="ltr">{a.shipmentCase.vehicles.map(({ vehicle }) => vehicle.vin).join("، ")}</TableCell>
              <TableCell>{a.shipmentCase.vehicles.map(({ vehicle }) => `${vehicle.manufacturer ?? ""} ${vehicle.model ?? ""}`.trim()).join("، ")}</TableCell>
              <TableCell><StatusBadge>{transportStatusLabels[a.shipmentCase.status] ?? a.shipmentCase.status}</StatusBadge></TableCell>
              <TableCell>
                {canRemove && a.shipmentCase.status !== "LOADED_ON_VESSEL" && (
                  <Button variant="secondary" size="sm" disabled={busy} onClick={() => onRemove(a)}>حذف تخصیص</Button>
                )}
                {a.shipmentCaseId && (
                  <Link className="font-semibold text-indigo-700 hover:underline" href={`/shipments/${a.shipmentCaseId}`}>پرونده</Link>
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
    return <p>رسیدن و تخلیه در بندر لنگه در {date(data.actualArrivalAt)} ثبت شده است.</p>;
  }
  const iso = toIso(moment);
  if (data.actualDepartureAt) {
    const invalidOrder = iso !== null && iso < data.actualDepartureAt;
    return (
      <>
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          زمان واقعی رسیدن و تخلیه در بندر لنگه
          <JalaliDatePicker value={moment} onChange={value => setMoment(value ?? "")} />
        </label>
        <Button
          disabled={busy || !iso || invalidOrder}
          onClick={() => iso && onSubmit(`/api/voyages/${data.id}/milestones`, { actualArrivalAt: iso }, "رسیدن و تخلیه در بندر لنگه تأیید شود؟")}
        >
          ثبت رسیدن و تخلیه
        </Button>
      </>
    );
  }
  const loaded = data.assignments.filter((a) => !a.removedAt);
  const allLoaded = loaded.length > 0 && loaded.every((a) => a.shipmentCase.status === "LOADED_ON_VESSEL");
  return (
    <>
      <label className="grid gap-2 text-sm font-semibold text-slate-700">
        زمان واقعی حرکت
        <JalaliDatePicker value={moment} onChange={value => setMoment(value ?? "")} />
      </label>
      <Button
        disabled={busy || !iso || !allLoaded}
        onClick={() => iso && onSubmit(`/api/voyages/${data.id}/milestones`, { actualDepartureAt: iso }, "حرکت شناور ثبت شود؟")}
      >
        ثبت حرکت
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
  const toast = useToast();
  const router = useRouter();
  const [responsibility, setResponsibility] = useState(data.clearanceResponsibility ?? "");
  const [recipientName, setRecipientName] = useState("");
  const [handoverAt, setHandoverAt] = useState("");
  const [eta, setEta] = useState("");
  const [etaReason, setEtaReason] = useState("");
  const [parkingValue, setParkingValue] = useState("");
  const [parkingReason, setParkingReason] = useState("");
  const [closureReason, setClosureReason] = useState("");
  const [closeAfterHandover, setCloseAfterHandover] = useState(false);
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
  const responsibilityLabel = data.clearanceResponsibility === "CUSTOMER" ? "مشتری" : data.clearanceResponsibility === "COMPANY" ? "شرکت" : "تعیین نشده";
  const handover = data.handovers?.[0];
  const workflowStages = [
    ["RECEIVED_IN_DUBAI", "دریافت در دبی"], ["LOADED_ON_VESSEL", "بارگیری روی شناور"],
    ["AT_SEA", "در مسیر دریایی"], ["UNLOADED_AT_LENGEH", "تخلیه در بندر لنگه"],
    ["WAITING_FOR_CARRIER", "انتظار حمل زمینی"], ["IN_TRANSIT_TO_DESTINATION", "در مسیر مقصد"],
    ["ARRIVED_BEHIND_FENCE", "رسیده پشت فنس"],
    ...(data.clearanceResponsibility === "COMPANY" ? [["IN_CLEARANCE", "در حال ترخیص"], ["CLEARED", "ترخیص‌شده"]] : []),
  ] as const;
  const currentStageIndex = workflowStages.findIndex(([status]) => status === data.status);
  const latestParking = data.parkingHistory?.at(-1)?.newValue;
  const canCloseAfterHandover = data.status === "ARRIVED_BEHIND_FENCE" && data.clearanceResponsibility === "CUSTOMER" || data.status === "CLEARED" && data.clearanceResponsibility === "COMPANY" && Boolean(data.clearanceProcess?.completedAt);
  const canClose = data.status === "ARRIVED_BEHIND_FENCE" && data.clearanceResponsibility === "CUSTOMER" && Boolean(handover)
    || data.status === "CLEARED" && data.clearanceResponsibility === "COMPANY" && Boolean(data.clearanceProcess?.completedAt) && Boolean(handover);
  async function caseAction(path: string, body: object) {
    setCaseBusy(true); setCaseError(""); setCaseNotice("");
    try {
      const response = await fetch(`/api/shipment-cases/${data.id}/${path}`, { method: path === "handover" || path === "close" ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) { const message = userFacingError(result, response.status); setCaseError(message); toast.error(message); return; }
      router.refresh();
    } catch (error) { const message = userFacingError({ message: error instanceof Error ? error.message : undefined }, 0); setCaseError(message); toast.error(message); }
    finally { setCaseBusy(false); }
  }
  return (
    <>
      <article className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-label="مراحل پیشرفت پرونده">
          {workflowStages.map(([status, title], index) => { const complete = index < currentStageIndex || closed; const current = index === currentStageIndex; return <li key={status} className={`flex min-h-16 items-center gap-3 rounded-xl border p-3 ${complete ? "border-emerald-200 bg-emerald-50/70" : current ? "border-indigo-200 bg-indigo-50" : "border-slate-200 bg-slate-50"}`} aria-current={current ? "step" : undefined}>
            <span className={`grid size-8 shrink-0 place-items-center rounded-full border text-xs font-bold ${complete ? "border-emerald-200 bg-white text-emerald-800" : current ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-500"}`} aria-hidden="true">{complete ? "✓" : index + 1}</span>
            <span className="grid gap-1"><strong className="text-sm text-slate-900">{title}</strong><small className="text-xs text-slate-500">{complete ? "تکمیل‌شده" : current ? "مرحله فعلی" : "در انتظار"}</small></span>
          </li>; })}
        </ol>
        <h2 className="text-lg font-bold text-slate-900">وضعیت و عملیات پرونده</h2>
        <p className="text-sm leading-7 text-slate-700">وضعیت فعلی: <strong>{transportStatusLabels[data.status] ?? data.status}</strong> · چرخه: {transportStatusLabels[data.lifecycle] ?? data.lifecycle}</p>
        <h3 className="font-semibold">خودروهای این پرونده ({data.vehicles.length.toLocaleString("fa-IR")})</h3>
        <ul className="grid gap-2">{data.vehicles.map(({ vehicle }) => <li key={vehicle.id}><Link className="font-semibold text-indigo-700 hover:underline" href={`/vehicles/${vehicle.id}`}><span dir="ltr">{vehicle.vin}</span> · {vehicle.manufacturer} {vehicle.model}</Link>{vehicle.customerRelationships?.[0] && <> · مشتری فعلی: <Link className="font-semibold text-indigo-700 hover:underline" href={`/customers/${vehicle.customerRelationships[0].customer.id}`}>{vehicle.customerRelationships[0].customer.displayName}</Link> · <span dir="ltr">{vehicle.customerRelationships[0].customer.phone}</span></>}</li>)}</ul>
        {(allowed[data.status] ?? []).map((status) => (
          <Button key={status} disabled={busy} onClick={() => onTransition(status, "تغییر وضعیت دستی")}>
            ثبت «{transportStatusLabels[status]}»
          </Button>
        ))}
        <p>مسئول ترخیص: {responsibilityLabel}</p>
        {!closed && data.status === "RECEIVED_IN_DUBAI" && <Link className="inline-flex min-h-10 items-center justify-center self-start rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" href={`/voyages/new?shipmentCaseId=${data.id}`}>ایجاد سفر دریایی برای این پرونده</Link>}{!closed && data.status === "WAITING_FOR_CARRIER" && <Link className="inline-flex min-h-10 items-center justify-center self-start rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" href={`/carrier-trips/new?shipmentCaseId=${data.id}`}>ایجاد سفر حمل برای این پرونده</Link>}{data.estimatedArrivalAt && <p>زمان تخمینی رسیدن (برآورد دستی، نه رهگیری زنده): {date(data.estimatedArrivalAt)}</p>}
        {latestParking && <p>آخرین محل پارک ثبت‌شده: {latestParking}</p>}
        {handover && <p>تحویل مدارک به {handover.recipientName} در {date(handover.handedOverAt)} · ثبت‌کننده: {handover.createdBy?.fullName}</p>}
        {closed && <p role="status">پرونده در {dateTime(data.closedAt)} توسط {data.closedBy?.fullName} بسته شد{data.closureReason ? ` · دلیل: ${data.closureReason}` : ""}</p>}
        {caseError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{caseError}</p>}{caseNotice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{caseNotice}</p>}
        {!closed && <>
          <label className="grid gap-2 text-sm font-semibold text-slate-700">مسئول ترخیص<select className="min-h-11 rounded-xl border border-slate-300 bg-white px-3" value={responsibility} disabled={caseBusy} onChange={event => setResponsibility(event.target.value)}><option value="">انتخاب مسئول</option><option value="CUSTOMER">مشتری</option><option value="COMPANY">شرکت</option></select></label>
          <label className="grid gap-2 text-sm font-semibold text-slate-700">دلیل تعیین یا تغییر مسئول ترخیص<Input value={etaReason} maxLength={1000} onChange={event => setEtaReason(event.target.value)} /></label>
          <Button type="button" variant="secondary" disabled={caseBusy || !responsibility || !etaReason.trim() || responsibility === data.clearanceResponsibility} onClick={() => void caseAction("clearance-responsibility", { responsibility, reason: etaReason })}>ثبت مسئول ترخیص</Button>
          <label className="grid gap-2 text-sm font-semibold text-slate-700">زمان تخمینی رسیدن (دستی)<JalaliDatePicker value={eta} onChange={value => setEta(value ?? "")} /></label>
          <label className="grid gap-2 text-sm font-semibold text-slate-700">دلیل اصلاح زمان تخمینی (اختیاری)<Input value={etaReason} maxLength={1000} onChange={event => setEtaReason(event.target.value)} /></label>
          <Button type="button" variant="secondary" disabled={caseBusy || !eta} onClick={() => void caseAction("eta", { estimatedArrivalAt: eta, reason: etaReason })}>ثبت زمان تخمینی</Button>
          {["ARRIVED_BEHIND_FENCE", "IN_CLEARANCE", "CLEARED"].includes(data.status) && <>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">محل پارک<textarea className="min-h-24 rounded-xl border border-slate-300 px-3 py-2 text-sm" value={parkingValue} maxLength={500} onChange={event => setParkingValue(event.target.value)} /></label>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">دلیل ثبت یا اصلاح محل پارک<Input value={parkingReason} maxLength={1000} onChange={event => setParkingReason(event.target.value)} /></label>
            <Button type="button" variant="secondary" disabled={caseBusy || !parkingValue.trim() || (Boolean(latestParking) && !parkingReason.trim())} onClick={() => void caseAction("parking", { parkingLocation: parkingValue, reason: parkingReason })}>ثبت محل پارک</Button>
          </>}
          {!handover && <>{canCloseAfterHandover && <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={closeAfterHandover} onChange={event => setCloseAfterHandover(event.target.checked)} />پس از تحویل، پرونده بسته شود</label>}<h3 className="font-bold text-slate-900">ثبت تحویل مدارک</h3><label className="grid gap-2 text-sm font-semibold text-slate-700">نام تحویل‌گیرنده<Input value={recipientName} maxLength={160} onChange={event => setRecipientName(event.target.value)} /></label><label className="grid gap-2 text-sm font-semibold text-slate-700">تاریخ تحویل<JalaliDatePicker value={handoverAt} onChange={value => setHandoverAt(value ?? "")} /></label><Button type="button" variant="secondary" disabled={caseBusy || !recipientName.trim() || !handoverAt} onClick={() => void caseAction("handover", { recipientName, handedOverAt: handoverAt, closeCase: closeAfterHandover, closureReason })}>ثبت تحویل مدارک</Button></>}
          <label className="grid gap-2 text-sm font-semibold text-slate-700">دلیل بستن پرونده (اختیاری)<Input value={closureReason} maxLength={1000} onChange={event => setClosureReason(event.target.value)} /></label>
          <p>{canClose ? "شرایط بستن پرونده برقرار است." : data.status !== "ARRIVED_BEHIND_FENCE" && data.status !== "CLEARED" ? "ابتدا رسیدن پشت گمرک را ثبت کنید." : !data.clearanceResponsibility ? "ابتدا مسئول ترخیص را مشخص کنید." : !handover ? "ثبت تحویل مدارک برای بستن پرونده لازم است." : data.clearanceResponsibility === "COMPANY" ? "تکمیل ترخیص شرکت و وضعیت ترخیص‌شده لازم است." : ""}</p>
          <Button type="button" disabled={caseBusy || !canClose} onClick={() => { if (window.confirm("پس از بستن، پرونده فقط‌خواندنی می‌شود. ادامه می‌دهید؟")) void caseAction("close", { reason: closureReason }); }}>بستن پرونده</Button>
        </>}
      </article>
      <article className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><h2 className="font-bold text-slate-900">سوابق مسئولیت، زمان تخمینی، محل پارک و تحویل مدارک</h2>
        {[...data.clearanceResponsibilityHistory.map((h) => ({ ...h, kind: "مسئولیت ترخیص", at: h.occurredAt, detail: `${h.previousValue ?? "تعیین‌نشده"} ← ${h.newValue} · ${h.reason}` })), ...data.etaHistory.map((h) => ({ ...h, kind: "اصلاح زمان تخمینی", at: h.occurredAt, detail: `${date(h.previousValue)} ← ${date(h.newValue)}${h.reason ? ` · ${h.reason}` : ""}` })), ...data.parkingHistory.map((h) => ({ ...h, kind: "محل پارک", at: h.occurredAt, detail: `${h.previousValue ?? "ثبت اولیه"} ← ${h.newValue}${h.reason ? ` · ${h.reason}` : ""}` })), ...data.handovers.map((h) => ({ ...h, kind: "تحویل مدارک", at: h.createdAt, detail: `${h.recipientName} · ${date(h.handedOverAt)}` }))].map((h) => <p key={`${h.kind}-${h.id}`}>{h.kind}: {h.detail} · {date(h.at)} · {"actor" in h ? h.actor.fullName : h.createdBy.fullName}</p>)}
      </article>
      <article className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="font-bold text-slate-900">تاریخچه وضعیت</h2>
        {history.length ? (
          <ol className="grid gap-3 border-r-2 border-indigo-100 py-1 pe-5">
            {history.map((h) => (
              <li className="relative grid gap-1 text-sm before:absolute before:-end-[1.55rem] before:top-1.5 before:size-2 before:rounded-full before:bg-indigo-500" key={h.id}>
                <strong className="text-slate-900">{h.fromStatus ? `${transportStatusLabels[h.fromStatus] ?? h.fromStatus} ← ` : "شروع پرونده · "}{transportStatusLabels[h.toStatus] ?? h.toStatus}</strong>
                <p className="text-xs leading-6 text-slate-500">{date(h.occurredAt)} · {h.actor?.fullName ?? "کارمند نامشخص"}{h.reason ? ` · ${h.reason}` : ""}</p>
              </li>
            ))}
          </ol>
        ) : <p>تاریخچه‌ای ثبت نشده است.</p>}
      </article>
      <article className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="font-bold text-slate-900">مسیرهای حمل</h2>
        {active && (
          <p>
            حمل فعلی: {active.mode === "SEA" ? (
              active.seaAssignment?.voyage?.id ? (
                <Link className="font-semibold text-indigo-700 hover:underline" href={`/voyages/${active.seaAssignment.voyage.id}`}>
                  سفر دریایی {active.seaAssignment.voyage.identifier}
                </Link>
              ) : "سفر دریایی"
            ) : (
              active.roadAssignment?.trip?.id ? (
                <Link className="font-semibold text-indigo-700 hover:underline" href={`/carrier-trips/${active.roadAssignment.trip.id}`}>
                  سفر زمینی به {destinationLabel(active.roadAssignment.trip.destination)}
                </Link>
              ) : "سفر زمینی"
            )}
          </p>
        )}
        {legs.length ? (
          <ol className="grid gap-3 border-r-2 border-indigo-100 py-1 pe-5">
            {legs.map((leg) => (
              <li className="relative grid gap-1 text-sm before:absolute before:-end-[1.55rem] before:top-1.5 before:size-2 before:rounded-full before:bg-indigo-500" key={leg.id}>
                <strong className="text-slate-900">
                  {leg.mode === "SEA"
                    ? `دریایی · ${leg.seaAssignment?.voyage?.identifier ?? "نامشخص"}`
                    : `زمینی · ${destinationLabel(leg.roadAssignment?.trip?.destination ?? "نامشخص")}`}
                </strong>
                <p className="text-xs leading-6 text-slate-500">شروع: {date(leg.startedAt)} · پایان: {date(leg.endedAt)}</p>
              </li>
            ))}
          </ol>
        ) : <p>هنوز مسیری برای حمل ثبت نشده است.</p>}
      </article>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>;
}
