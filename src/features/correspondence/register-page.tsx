import { Download, ListOrdered } from "lucide-react";
import { useMemo, useState } from "react";
import { toCsv } from "@shared/csv";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SearchBox, TableShell, Td, Th } from "@/components/ui/misc";
import { QueryState } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { useGatewayQuery } from "@/hooks/use-gateway";
import { saveText } from "@/lib/files";
import { formatDateTime } from "@/lib/format";
import { t } from "@/i18n";

export function RegisterPage() {
  const q = useGatewayQuery("ref.register", {});
  const [search, setSearch] = useState("");
  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (q.data ?? []).filter(
      (r) =>
        !s ||
        `${r.referenceNumber} ${r.subject} ${r.recipient} ${r.letterType}`
          .toLowerCase()
          .includes(s),
    );
  }, [q.data, search]);

  return (
    <section aria-labelledby="reg-h" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="reg-h" className="sr-only">
          {t("Daftar nombor rujukan")}
        </h2>
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder={t("Cari nombor, tajuk, penerima…")}
        />
        <Button
          variant="secondary"
          disabled={!rows.length}
          onClick={() =>
            saveText(
              "daftar-nombor-rujukan.csv",
              "text/csv",
              toCsv(
                [
                  "Nombor",
                  "Tajuk",
                  "Penerima",
                  "Jenis",
                  "Dikeluarkan",
                  "Oleh",
                  "Status",
                  "Sebab batal",
                ],
                rows.map((r) => [
                  r.referenceNumber,
                  r.subject,
                  r.recipient,
                  r.letterType,
                  r.issuedAt,
                  r.issuedBy,
                  r.voidedAt ? t("Dibatalkan") : t("Sah"),
                  r.voidReason,
                ]),
              ),
            )
          }
        >
          <Download />
          {t("Eksport CSV")}
        </Button>
      </div>
      <Card className="overflow-hidden">
        <QueryState
          query={q}
          isEmpty={() => rows.length === 0}
          empty={{
            icon: ListOrdered,
            title: t("Belum ada nombor dikeluarkan"),
            description: t(
              "Nombor rasmi dipaparkan di sini selepas SUAK meluluskan permohonan.",
            ),
          }}
        >
          {() => (
            <>
              <ul className="divide-y divide-line md:hidden">
                {rows.map((r) => (
                  <li key={r.id} className="space-y-1.5 px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`break-all font-mono text-caption font-semibold ${r.voidedAt ? "text-red line-through" : "text-heading"}`}
                      >
                        {r.referenceNumber}
                      </span>
                      {r.voidedAt ? (
                        <StatusBadge tone="rejected">
                          {t("Dibatalkan")}
                        </StatusBadge>
                      ) : (
                        <StatusBadge tone="issued">{t("Sah")}</StatusBadge>
                      )}
                    </div>
                    <p className="font-semibold text-heading">{r.subject}</p>
                    <p className="text-caption text-slate">{r.recipient}</p>
                    <p className="text-micro text-slate">
                      {formatDateTime(r.issuedAt)} · {r.issuedBy}
                    </p>
                    {r.voidedAt && (
                      <p className="text-micro text-slate">{r.voidReason}</p>
                    )}
                  </li>
                ))}
              </ul>
              <div className="hidden md:block">
                <TableShell minWidth="46rem">
                  <thead>
                    <tr>
                      <Th>{t("Nombor rujukan")}</Th>
                      <Th>{t("Tajuk / penerima")}</Th>
                      <Th>{t("Dikeluarkan")}</Th>
                      <Th>{t("Status")}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <Td
                          className={`font-mono font-semibold ${r.voidedAt ? "text-red line-through" : "text-heading"}`}
                        >
                          {r.referenceNumber}
                        </Td>
                        <Td>
                          <p className="font-semibold text-heading">
                            {r.subject}
                          </p>
                          <p className="text-slate">{r.recipient}</p>
                        </Td>
                        <Td className="whitespace-nowrap">
                          {formatDateTime(r.issuedAt)}
                          <p className="text-micro text-slate">{r.issuedBy}</p>
                        </Td>
                        <Td>
                          {r.voidedAt ? (
                            <>
                              <StatusBadge tone="rejected">
                                {t("Dibatalkan")}
                              </StatusBadge>
                              <p className="mt-1 max-w-[14rem] text-micro text-slate">
                                {r.voidReason}
                              </p>
                            </>
                          ) : (
                            <StatusBadge tone="issued">{t("Sah")}</StatusBadge>
                          )}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </TableShell>
              </div>
            </>
          )}
        </QueryState>
      </Card>
      <p className="text-micro text-slate">
        {t(
          "Daftar tidak boleh disunting; pembatalan hanya menambah status dan sebab.",
        )}
      </p>
    </section>
  );
}
