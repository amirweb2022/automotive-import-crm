"use client";

import Link from "next/link";
import { useState } from "react";
import { StartClearanceButton } from "@/components/clearance/actions";

type Kind = "cases" | "voyages" | "trips";
type AnyRecord = Record<string, any>;

const labels: Record<string, string> = {
  RECEIVED_IN_DUBAI: "دریافت‌شده در دبی",
  LOADED_ON_VESSEL: "بارگیری روی شناور",
  AT_SEA: "در مسیر دریایی",
  UNLOADED_AT_LENGEH: "تخلیه‌شده در بندر لنگه",
  WAITING_FOR_CARRIER: "در انتظار حمل زمینی",
  IN_TRANSIT_TO_DESTINATION: "در مسیر مقصد",
  ARRIVED_BEHIND_FENCE: "رسیده پشت فنس",
  IN_CLEARANCE: "در حال ترخیص",
  CLEARED: "ترخیص‌شده",
  OPEN: "باز",
  CLOSED: "بسته",
};

function date(value?: string | Date | null): string {
  if (!value) return "—";
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(parsed);
}

const errorText: Record<string, string> = {
  INELIGIBLE_CASE: "این پرونده شرایط تخصیص به سفر را ندارد.",
  ACTIVE_LEG: "این پرونده در حال حاضر یک مسیر حمل فعال دارد.",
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
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function TransportDetails({ kind, initial }: { kind: Kind; initial: AnyRecord }) {
  const [data, setData] = useState<AnyRecord>(initial);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<AnyRecord[]>([]);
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
  const assignments: AnyRecord[] = (data.assignments ?? []).filter((a: AnyRecord) => !a.removedAt);
  const limit: number = isTrip ? data.carrier.capacity : Infinity;
  const left = limit - assignments.length;
  const departed = (isVoyage || isTrip) && Boolean(data.actualDepartureAt);

  async function refresh() {
    const response = await fetch(endpoint, { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error?.message ?? "دریافت اطلاعات ناموفق بود.");
    setData(body.data);
  }

  async function call(url: string, method: string, body?: AnyRecord) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const code = result.error?.code;
        throw new Error(errorText[code] ?? result.error?.message ?? "عملیات با خطا مواجه شد.");
      }
      await refresh();
      setSelected([]);
      setMatches([]);
      setMoment("");
      setNotice("تغییر با موفقیت ثبت شد.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطای پیش‌بینی‌نشده رخ داد.");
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
      if (!response.ok) throw new Error(body.error?.message ?? "جست‌وجوی پرونده حمل ناموفق بود.");
      const eligible = isVoyage ? "RECEIVED_IN_DUBAI" : "WAITING_FOR_CARRIER";
      const currentIds = new Set(assignments.map((a) => a.shipmentCaseId));
      setMatches(
        (body.data.items ?? []).filter(
          (c: AnyRecord) => c.lifecycle === "OPEN" && c.status === eligible && !currentIds.has(c.id),
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "جست‌وجو انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  const heading = isVoyage
    ? `سفر دریایی ${data.identifier}`
    : isTrip
      ? `سفر زمینی به ${data.destination}`
      : `پرونده ${data.vehicle.vin}`;

  function submitVoyageMilestone(url: string, body: AnyRecord, message: string) {
    const iso = toIso(moment);
    if (!iso) {
      setError("تاریخ و زمان معتبر وارد کنید.");
      return;
    }
    const arrival = body.actualArrivalAt;
    if (arrival && data.actualDepartureAt && new Date(iso) < new Date(data.actualDepartureAt)) {
      setError("زمان رسیدن نمی‌تواند قبل از زمان حرکت باشد.");
      return;
    }
    if (window.confirm(message)) void call(url, "PATCH", body);
  }

  function submitTripDeparture() {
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
    const iso = toIso(moment);
    if (!iso) {
      setError("زمان رسیدن معتبر نیست.");
      return;
    }
    if (!data.actualDepartureAt || new Date(iso) < new Date(data.actualDepartureAt)) {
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
    <main className="vehicle-page transport-details" dir="rtl" aria-busy={busy}>
      <header className="page-heading">
        <div>
          <p className="eyebrow">
            <Link href={isVoyage ? "/voyages" : isTrip ? "/carrier-trips" : "/shipments"}>
              بازگشت به فهرست
            </Link>
          </p>
          <h1>{heading}</h1>
        </div>
      </header>

      {error && <p role="alert" className="form-alert">{error}</p>}
      {notice && <p role="status" className="success-message">{notice}</p>}

      {kind === "cases" && <article className="details-card"><h2>ترخیص</h2>{data.clearanceProcess ? <p>{data.clearanceProcess.completedAt ? "ترخیص تکمیل‌شده" : "ترخیص در حال انجام"} · <Link className="text-link" href={`/clearance/${data.clearanceProcess.id}`}>مشاهده مراحل و سابقه</Link></p> : data.lifecycle === "OPEN" && data.status === "ARRIVED_BEHIND_FENCE" ? <StartClearanceButton shipmentCaseId={data.id}/> : <p>شروع ترخیص پس از رسیدن پشت فنس امکان‌پذیر است.</p>}</article>}

      {isVoyage && (
        <>
          <article className="details-card">
            <h2>اطلاعات سفر دریایی</h2>
            <dl className="details-grid">
              <Detail label="شناور" value={data.vesselName} />
              <Detail label="مسیر" value={`${data.originPort} ← ${data.destinationPort}`} />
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
              <Detail label="تعداد خودروها" value={assignments.length.toLocaleString("fa-IR")} />
            </dl>

            {!departed && (
              <>
                <SearchBox query={query} setQuery={setQuery} search={search} busy={busy} matches={matches} selected={selected} setSelected={setSelected} />
                <button className="primary-button" disabled={busy || !selected.length} onClick={() => void call(`/api/voyages/${data.id}/assignments`, "POST", { shipmentCaseIds: selected })}>
                  تخصیص پرونده‌های انتخاب‌شده
                </button>
              </>
            )}

            {!departed && assignments.some((a) => a.shipmentCase.status === "RECEIVED_IN_DUBAI") && (
              <button className="secondary-button" disabled={busy} onClick={() => {
                if (window.confirm("بارگیری خودروهای تخصیص‌یافته روی شناور را تأیید می‌کنید؟")) {
                  void call(`/api/voyages/${data.id}/loading`, "POST");
                }
              }}>
                ثبت بارگیری روی شناور
              </button>
            )}

            <MilestoneControls
              data={data}
              moment={moment}
              setMoment={setMoment}
              busy={busy}
              onSubmit={submitVoyageMilestone}
            />
          </article>
          <article className="details-card">
            <h2>فهرست خودروها ({assignments.length.toLocaleString("fa-IR")})</h2>
            <Manifest assignments={assignments} canRemove={!departed} busy={busy} onRemove={(a) => {
              if (window.confirm("این تخصیص را حذف می‌کنید؟")) {
                void call(`/api/voyages/${data.id}/assignments`, "DELETE", { assignmentId: a.id });
              }
            }} />
          </article>
        </>
      )}

      {isTrip && (
        <>
          <article className="details-card">
            <h2>اطلاعات سفر زمینی</h2>
            <dl className="details-grid">
              <Detail label="مقصد" value={data.destination} />
              <Detail label="خودروبر" value={`${data.carrier.driverName} · ${data.carrier.registrationPlate}`} />
              <Detail label="ظرفیت خودروبر" value={limit.toLocaleString("fa-IR")} />
              <Detail label="ظرفیت باقی‌مانده" value={Math.max(0, left).toLocaleString("fa-IR")} />
              <Detail label="زمان حرکت" value={date(data.actualDepartureAt)} />
              <Detail label="زمان رسیدن" value={date(data.actualArrivalAt)} />
              <Detail label="محل پارک" value={data.parkingLocation || "ثبت نشده"} />
            </dl>

            {!departed && left > 0 && (
              <>
                <SearchBox query={query} setQuery={setQuery} search={search} busy={busy} matches={matches} selected={selected} setSelected={setSelected} max={left} />
                <button className="primary-button" disabled={busy || !selected.length || selected.length > left} onClick={() => void call(`/api/carrier-trips/${data.id}/assignments`, "POST", { shipmentCaseIds: selected })}>
                  تخصیص پرونده‌های انتخاب‌شده
                </button>
              </>
            )}

            {!departed && (
              <>
                <label className="form-field">
                  زمان حرکت
                  <input type="datetime-local" value={moment} onChange={(e) => setMoment(e.target.value)} />
                </label>
                <button className="primary-button" disabled={busy || !moment || !assignments.length} onClick={submitTripDeparture}>
                  ثبت حرکت
                </button>
              </>
            )}

            {departed && !data.actualArrivalAt && (
              <>
                <label className="form-field">
                  زمان رسیدن
                  <input type="datetime-local" value={moment} onChange={(e) => setMoment(e.target.value)} />
                </label>
                <label className="form-field">
                  محل پارک (اختیاری)
                  <input value={parking} maxLength={500} onChange={(e) => setParking(e.target.value)} />
                </label>
                <button className="primary-button" disabled={busy || !moment} onClick={submitTripArrival}>
                  ثبت رسیدن پشت فنس
                </button>
              </>
            )}
          </article>
          <article className="details-card">
            <h2>پرونده‌های تخصیص‌یافته ({assignments.length.toLocaleString("fa-IR")})</h2>
            <Manifest assignments={assignments} canRemove={!departed} busy={busy} onRemove={(a) => {
              if (window.confirm("این تخصیص را حذف می‌کنید؟")) {
                void call(`/api/carrier-trips/${data.id}/assignments`, "DELETE", { assignmentId: a.id });
              }
            }} />
          </article>
        </>
      )}

      {kind === "cases" && (
        <CaseDetails data={data} busy={busy} onTransition={(status, reason) => {
          if (window.confirm(`وضعیت پرونده به «${labels[status]}» تغییر کند؟`)) {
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
  matches: AnyRecord[];
  selected: string[];
  setSelected: (ids: string[]) => void;
  max?: number;
};

function SearchBox({ query, setQuery, search, busy, matches, selected, setSelected, max = Infinity }: SearchBoxProps) {
  return (
    <div className="assignment-search">
      <h3>جست‌وجو و انتخاب پرونده‌های حمل</h3>
      <label className="form-field">
        شماره شاسی یا نام خودرو
        <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); void search(); }
        }} />
      </label>
      <button className="secondary-button" disabled={busy} onClick={() => void search()}>جست‌وجو</button>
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
              {c.vehicle.vin} · {c.vehicle.manufacturer} {c.vehicle.model} · {labels[c.status] ?? c.status}
            </label>
          </li>
        ))}
      </ul>
      {matches.length === 0 && <p>پرونده‌ای در نتایج جست‌وجو وجود ندارد.</p>}
    </div>
  );
}

type ManifestProps = {
  assignments: AnyRecord[];
  canRemove: boolean;
  busy: boolean;
  onRemove: (assignment: AnyRecord) => void;
};

function Manifest({ assignments, canRemove, busy, onRemove }: ManifestProps) {
  if (!assignments.length) return <p>هنوز خودرویی به این سفر تخصیص داده نشده است.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>شماره شاسی</th><th>خودرو</th><th>وضعیت پرونده</th><th>عملیات</th></tr>
        </thead>
        <tbody>
          {assignments.map((a) => (
            <tr key={a.id}>
              <td dir="ltr">{a.vehicle.vin}</td>
              <td>{a.vehicle.manufacturer} {a.vehicle.model}</td>
              <td>{labels[a.shipmentCase.status] ?? a.shipmentCase.status}</td>
              <td>
                {canRemove && a.shipmentCase.status !== "LOADED_ON_VESSEL" && (
                  <button className="secondary-button" disabled={busy} onClick={() => onRemove(a)}>حذف تخصیص</button>
                )}
                {a.shipmentCaseId && (
                  <Link className="text-link" href={`/shipments/${a.shipmentCaseId}`}>پرونده</Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type MilestoneControlsProps = {
  data: AnyRecord;
  moment: string;
  setMoment: (value: string) => void;
  busy: boolean;
  onSubmit: (url: string, body: AnyRecord, message: string) => void;
};

function MilestoneControls({ data, moment, setMoment, busy, onSubmit }: MilestoneControlsProps) {
  if (data.actualArrivalAt) {
    return <p>رسیدن و تخلیه در بندر لنگه در {date(data.actualArrivalAt)} ثبت شده است.</p>;
  }
  const iso = toIso(moment);
  if (data.actualDepartureAt) {
    const invalidOrder = iso !== null && new Date(iso) < new Date(data.actualDepartureAt);
    return (
      <>
        <label className="form-field">
          زمان واقعی رسیدن و تخلیه در بندر لنگه
          <input type="datetime-local" value={moment} onChange={(e) => setMoment(e.target.value)} />
        </label>
        <button
          className="primary-button"
          disabled={busy || !iso || invalidOrder}
          onClick={() => iso && onSubmit(`/api/voyages/${data.id}/milestones`, { actualArrivalAt: iso }, "رسیدن و تخلیه در بندر لنگه تأیید شود؟")}
        >
          ثبت رسیدن و تخلیه
        </button>
      </>
    );
  }
  const loaded = (data.assignments ?? []).filter((a: AnyRecord) => !a.removedAt);
  const allLoaded = loaded.length > 0 && loaded.every((a: AnyRecord) => a.shipmentCase.status === "LOADED_ON_VESSEL");
  return (
    <>
      <label className="form-field">
        زمان واقعی حرکت
        <input type="datetime-local" value={moment} onChange={(e) => setMoment(e.target.value)} />
      </label>
      <button
        className="primary-button"
        disabled={busy || !iso || !allLoaded}
        onClick={() => iso && onSubmit(`/api/voyages/${data.id}/milestones`, { actualDepartureAt: iso }, "حرکت شناور ثبت شود؟")}
      >
        ثبت حرکت
      </button>
    </>
  );
}

type CaseDetailsProps = {
  data: AnyRecord;
  busy: boolean;
  onTransition: (status: string, reason: string) => void;
};

function CaseDetails({ data, busy, onTransition }: CaseDetailsProps) {
  const allowed: Record<string, string[]> = {
    UNLOADED_AT_LENGEH: ["WAITING_FOR_CARRIER"],
  };
  const legs: AnyRecord[] = data.transportLegs ?? [];
  const history: AnyRecord[] = data.statusHistory ?? [];
  const active = legs.find((leg) => !leg.endedAt);
  return (
    <>
      <article className="details-card">
        <h2>وضعیت و عملیات پرونده</h2>
        <p>وضعیت فعلی: <strong>{labels[data.status] ?? data.status}</strong> · چرخه: {labels[data.lifecycle] ?? data.lifecycle}</p>
        <p>خودرو: {data.vehicle.manufacturer} {data.vehicle.model} · <span dir="ltr">{data.vehicle.vin}</span></p>
        {data.vehicle.customerRelationships?.[0] && <p>مشتری فعلی: <Link className="text-link" href={`/customers/${data.vehicle.customerRelationships[0].customer.id}`}>{data.vehicle.customerRelationships[0].customer.displayName}</Link> · <span dir="ltr">{data.vehicle.customerRelationships[0].customer.phone}</span></p>}
        {(allowed[data.status] ?? []).map((status) => (
          <button key={status} disabled={busy} className="primary-button" onClick={() => onTransition(status, "تغییر وضعیت دستی")}>
            ثبت «{labels[status]}»
          </button>
        ))}
        {data.estimatedArrivalAt && <p>برآورد رسیدن: {date(data.estimatedArrivalAt)}</p>}
      </article>
      <article className="details-card">
        <h2>تاریخچه وضعیت</h2>
        {history.length ? (
          <ol className="timeline">
            {history.map((h) => (
              <li key={h.id}>
                <strong>{h.fromStatus ? `${labels[h.fromStatus] ?? h.fromStatus} ← ` : "شروع پرونده · "}{labels[h.toStatus] ?? h.toStatus}</strong>
                <p>{date(h.occurredAt)} · {h.actor?.fullName ?? "کارمند نامشخص"}{h.reason ? ` · ${h.reason}` : ""}</p>
              </li>
            ))}
          </ol>
        ) : <p>تاریخچه‌ای ثبت نشده است.</p>}
      </article>
      <article className="details-card">
        <h2>مسیرهای حمل</h2>
        {active && (
          <p>
            حمل فعلی: {active.mode === "SEA" ? (
              active.seaAssignment?.voyage?.id ? (
                <Link className="text-link" href={`/voyages/${active.seaAssignment.voyage.id}`}>
                  سفر دریایی {active.seaAssignment.voyage.identifier}
                </Link>
              ) : "سفر دریایی"
            ) : (
              active.roadAssignment?.trip?.id ? (
                <Link className="text-link" href={`/carrier-trips/${active.roadAssignment.trip.id}`}>
                  سفر زمینی به {active.roadAssignment.trip.destination}
                </Link>
              ) : "سفر زمینی"
            )}
          </p>
        )}
        {legs.length ? (
          <ol className="timeline">
            {legs.map((leg) => (
              <li key={leg.id}>
                <strong>
                  {leg.mode === "SEA"
                    ? `دریایی · ${leg.seaAssignment?.voyage?.identifier ?? "نامشخص"}`
                    : `زمینی · ${leg.roadAssignment?.trip?.destination ?? "نامشخص"}`}
                </strong>
                <p>شروع: {date(leg.startedAt)} · پایان: {date(leg.endedAt)}</p>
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
