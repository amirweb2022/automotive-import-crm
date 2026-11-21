
import Link from "next/link";
import { CreateFormClient } from "@/components/transport/create-form-client";
import { requireAuth } from "@/lib/auth";
import { transportService } from "@/lib/transport/service";
import { pageSchema } from "@/lib/transport/validation";

type Kind = "cases" | "voyages" | "carriers" | "trips";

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

const dt = (date: Date | string | null | undefined) =>
  date
    ? new Intl.DateTimeFormat("fa-IR", {
        dateStyle: "medium",
        timeZone: "Asia/Tehran",
      }).format(new Date(date))
    : "—";

const configs = {
  cases: {
    title: "پرونده‌های حمل",
    new: "پرونده جدید",
    href: "/shipments/new",
  },
  voyages: {
    title: "سفرهای دریایی",
    new: "سفر دریایی جدید",
    href: "/voyages/new",
  },
  carriers: {
    title: "حامل‌ها",
    new: "حامل جدید",
    href: "/carriers/new",
  },
  trips: {
    title: "سفرهای زمینی",
    new: "سفر زمینی جدید",
    href: "/carrier-trips/new",
  },
} as const;

type ListPageProps = {
  kind: Kind;
  searchParams: Promise<{
    q?: string;
    page?: string;
  }>;
};

export async function ListPage({
  kind,
  searchParams,
}: ListPageProps) {
  await requireAuth();

  const params = await searchParams;

  const parsed = pageSchema.safeParse({
    q: params.q ?? "",
    page: params.page ?? 1,
    pageSize: 10,
  });

  const query = parsed.success
    ? parsed.data
    : { q: "", page: 1, pageSize: 10 };

  const result =
    kind === "cases"
      ? await transportService.listCases(
          query.q,
          query.page,
          query.pageSize
        )
      : kind === "voyages"
        ? await transportService.listVoyages(
            query.q,
            query.page,
            query.pageSize
          )
        : kind === "carriers"
          ? await transportService.listCarriers(
              query.q,
              query.page,
              query.pageSize
            )
          : await transportService.listTrips(
              query.q,
              query.page,
              query.pageSize
            );

  const config = configs[kind];

  return (
    <section className="vehicle-page" dir="rtl">
      <div className="page-heading">
        <div>
          <h1>{config.title}</h1>
          <p className="subtitle">
            مدیریت اطلاعات و سوابق عملیات حمل
          </p>
        </div>

        <Link className="primary-button" href={config.href}>
          {config.new}
        </Link>
      </div>

      <form className="search-form" method="get">
        <label htmlFor="q">جست‌وجو</label>

        <div>
          <input
            id="q"
            name="q"
            defaultValue={query.q}
            placeholder="شناسه، شماره شاسی یا مقصد"
          />

          <button className="secondary-button" type="submit">
            جست‌وجو
          </button>
        </div>
      </form>

      {result.items.length === 0 ? (
        <div className="state-panel">
          <h2>موردی ثبت نشده است</h2>
          <p>برای شروع اطلاعات جدید ثبت کنید.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {kind === "cases" ? (
                  <>
                    <th>شناسه</th>
                    <th>خودرو</th>
                    <th>وضعیت</th>
                    <th>چرخه پرونده</th>
                    <th>برآورد رسیدن</th>
                  </>
                ) : kind === "voyages" ? (
                  <>
                    <th>شناسه سفر</th>
                    <th>شناور</th>
                    <th>مبدأ ← مقصد</th>
                    <th>تاریخ حرکت</th>
                    <th>تعداد خودرو</th>
                  </>
                ) : kind === "carriers" ? (
                  <>
                    <th>شناسه</th>
                    <th>پلاک</th>
                    <th>راننده</th>
                    <th>ظرفیت</th>
                    <th>وضعیت</th>
                  </>
                ) : (
                  <>
                    <th>حامل</th>
                    <th>مقصد</th>
                    <th>حرکت برنامه‌ریزی‌شده</th>
                    <th>خودروها</th>
                  </>
                )}
              </tr>
            </thead>

            <tbody>
              {result.items.map((raw) => {
                const row = raw as Record<string, any>;

                const href =
                  kind === "cases"
                    ? `/shipments/${row.id}`
                    : kind === "voyages"
                      ? `/voyages/${row.id}`
                      : kind === "carriers"
                        ? `/carriers/${row.id}`
                        : `/carrier-trips/${row.id}`;

                return (
                  <tr key={row.id}>
                    <td>
                      <Link className="text-link" href={href}>
                        {kind === "cases"
                          ? row.vehicle.vin
                          : kind === "voyages"
                            ? row.identifier
                            : kind === "carriers"
                              ? row.identifier
                              : row.carrier.registrationPlate}
                      </Link>
                    </td>

                    {kind === "cases" ? (
                      <>
                        <td>
                          {row.vehicle.manufacturer}{" "}
                          {row.vehicle.model}
                        </td>

                        <td>
                          <span className="status-badge">
                            {labels[row.status] ?? row.status}
                          </span>
                        </td>

                        <td>
                          {labels[row.lifecycle] ?? row.lifecycle}
                        </td>

                        <td>{dt(row.estimatedArrivalAt)}</td>
                      </>
                    ) : kind === "voyages" ? (
                      <>
                        <td>{row.vesselName}</td>

                        <td>
                          {row.originPort} ← {row.destinationPort}
                        </td>

                        <td>{dt(row.estimatedDepartureAt)}</td>

                        <td>
                          {row._count.assignments.toLocaleString(
                            "fa-IR"
                          )}
                        </td>
                      </>
                    ) : kind === "carriers" ? (
                      <>
                        <td dir="ltr">{row.registrationPlate}</td>

                        <td>{row.driverName}</td>

                        <td>
                          {row.capacity.toLocaleString("fa-IR")}
                        </td>

                        <td>
                          {row.isActive ? "فعال" : "غیرفعال"}
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{row.carrier.registrationPlate}</td>

                        <td>{row.destination}</td>

                        <td>{dt(row.plannedDepartureAt)}</td>

                        <td>
                          {row._count.assignments.toLocaleString(
                            "fa-IR"
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="pagination">
        <span>
          صفحه {query.page.toLocaleString("fa-IR")} از{" "}
          {result.totalPages.toLocaleString("fa-IR")}
        </span>

        <div>
          {query.page > 1 && (
            <Link
              className="secondary-button"
              href={`?q=${encodeURIComponent(query.q)}&page=${query.page - 1}`}
            >
              قبلی
            </Link>
          )}

          {query.page < result.totalPages && (
            <Link
              className="secondary-button"
              href={`?q=${encodeURIComponent(query.q)}&page=${query.page + 1}`}
            >
              بعدی
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

type DetailPageProps = {
  kind: Kind;
  id: string;
};

export async function DetailPage({
  kind,
  id,
}: DetailPageProps) {
  await requireAuth();

  const data =
    kind === "cases"
      ? await transportService.getCase(id)
      : kind === "voyages"
        ? await transportService.getVoyage(id)
        : kind === "carriers"
          ? await transportService.getCarrier(id)
          : await transportService.getTrip(id);

  if (!data) {
    return (
      <section className="state-panel" dir="rtl">
        <h1>مورد پیدا نشد</h1>
        <Link href="/shipments">بازگشت</Link>
      </section>
    );
  }

  if (
    kind === "cases" ||
    kind === "voyages" ||
    kind === "trips"
  ) {
    const { TransportDetails } = await import(
      "@/components/transport/transport-details"
    );

    return (
      <TransportDetails
        kind={kind}
        initial={JSON.parse(JSON.stringify(data))}
      />
    );
  }

  const carrier = data as {
    identifier: string;
    trips?: Array<{
      id: string;
      destination: string;
    }>;
  };

  return (
    <section className="vehicle-page" dir="rtl">
      <div className="page-heading">
        <div>
          <p className="eyebrow">
            <Link href="/carriers">
              بازگشت به فهرست
            </Link>
          </p>

          <h1>حامل {carrier.identifier}</h1>
        </div>
      </div>

      <article className="details-card">
        <h2>سفرهای ثبت‌شده</h2>

        {carrier.trips?.length ? (
          carrier.trips.map((trip) => (
            <p key={trip.id}>
              <Link
                className="text-link"
                href={`/carrier-trips/${trip.id}`}
              >
                {trip.destination}
              </Link>
            </p>
          ))
        ) : (
          <p>سفری ثبت نشده است.</p>
        )}
      </article>
    </section>
  );
}

export function CreateForm({ kind }: { kind: Kind }) {
  const forms = {
    cases: {
      title: "ایجاد پرونده حمل",
      endpoint: "/api/shipment-cases",
      fields: [
        ["vehicleId", "شناسه خودروی موردنظر"],
        ["estimatedArrivalAt", "تاریخ تخمینی رسیدن", "datetime-local"],
        ["clearanceResponsibility", "مسئول ترخیص (اختیاری)", "responsibility"],
        ["notes", "توضیحات", "textarea"],
      ],
    },

    voyages: {
      title: "ایجاد سفر دریایی",
      endpoint: "/api/voyages",
      fields: [
        ["identifier", "شناسه سفر"],
        ["vesselName", "نام شناور"],
        ["estimatedDepartureAt", "تاریخ تخمینی حرکت", "datetime-local"],
        ["estimatedArrivalAt", "تاریخ تخمینی رسیدن", "datetime-local"],
        ["notes", "توضیحات", "textarea"],
      ],
    },

    carriers: {
      title: "ایجاد خودروبر",
      endpoint: "/api/carriers",
      fields: [
        ["identifier", "شناسه خودروبر"],
        ["registrationPlate", "شماره پلاک"],
        ["driverName", "نام راننده"],
        ["driverPhone", "شماره تماس راننده"],
        ["capacity", "ظرفیت خودروبر"],
        ["notes", "توضیحات", "textarea"],
      ],
    },

    trips: {
      title: "ایجاد سفر زمینی",
      endpoint: "/api/carrier-trips",
      fields: [
        ["carrierId", "شناسه خودروبر"],
        ["destination", "مقصد", "select"],
        ["plannedDepartureAt", "تاریخ برنامه‌ریزی‌شده حرکت", "datetime-local"],
        ["estimatedArrivalAt", "تاریخ تخمینی رسیدن", "datetime-local"],
        ["notes", "توضیحات", "textarea"],
      ],
    },
  } as const;

  return <CreateFormClient kind={kind} config={forms[kind]} />;
}
