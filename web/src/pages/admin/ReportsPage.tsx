import IconFlag from "@tabler/icons-react/icons/IconFlag";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";

import {
  getRecentAudit,
  getReports,
  REPORT_FILTERS,
  type AdminReport,
  type ReportStatusTab,
} from "../../api/admin";
import { useAuth } from "../../auth/AuthProvider";
import { AdminPage } from "../../components/admin/AdminPage";
import { Button } from "../../components/ui/Button";
import { StatusPill } from "../../components/ui/Pill";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { Tabs } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/Toast";
import { formatDate, titleCase } from "../../lib/format";
import { ReportDecisionDialog } from "./ReportDecisionDialog";
import styles from "./reports.module.css";

const EMPTY_COPY: Record<ReportStatusTab, { title: string; description: string }> = {
  open: {
    title: "No open reports",
    description:
      "Reports from learners appear here. A quiet inbox means the library is healthy.",
  },
  reviewing: {
    title: "No reports in review",
    description: "Reports a moderator is actively checking will appear here.",
  },
  resolved: {
    title: "No resolved reports",
    description: "Reports you resolve will be kept here as a decision record.",
  },
  dismissed: {
    title: "No dismissed reports",
    description: "Dismissed reports appear here with the note that explains why.",
  },
  all: {
    title: "No reports yet",
    description: "When a learner reports a resource, it will show up here.",
  },
};

function ReportCard({
  report,
  onReview,
}: {
  report: AdminReport;
  onReview: (report: AdminReport) => void;
}) {
  const open = report.status === "open" || report.status === "reviewing";
  return (
    <article className={styles.card}>
      <div className={styles.cardHead}>
        <div className={styles.cardCopy}>
          <h2 className={styles.cardTitle}>
            <Link to={`/resources/${report.resource_id}`}>{report.resource_title}</Link>
          </h2>
          <p className={styles.cardMeta}>
            Reported by {report.reporter_display_name} ·{" "}
            {formatDate(report.created_at)}
          </p>
        </div>
        <StatusPill status={report.status} />
      </div>

      <p className={styles.reason}>
        <strong>{titleCase(report.reason)}</strong>
        {report.details ? ` — ${report.details}` : ""}
      </p>

      {report.resolved_at ? (
        <div className={styles.resolution}>
          <p>
            <strong>{titleCase(report.status)}</strong> by{" "}
            {report.resolved_by_display_name ?? "a moderator"} on{" "}
            {formatDate(report.resolved_at)}
          </p>
          {report.resolution_note ? <p>{report.resolution_note}</p> : null}
        </div>
      ) : null}

      {open ? (
        <div className={styles.cardActions}>
          <Button onClick={() => onReview(report)}>
            Review {report.resource_title}
          </Button>
        </div>
      ) : null}
    </article>
  );
}

function AuditPanel() {
  const audit = useQuery({
    queryKey: ["admin-audit-recent"],
    queryFn: ({ signal }) => getRecentAudit(6, signal),
  });

  return (
    <section className={styles.audit} aria-labelledby="audit-title">
      <h2 id="audit-title" className={styles.auditTitle}>
        Recent audit actions
      </h2>
      {audit.isPending ? <p className={styles.auditMuted}>Loading actions…</p> : null}
      {audit.isError ? (
        <p className={styles.auditMuted}>Could not load the audit trail.</p>
      ) : null}
      {audit.data && audit.data.length === 0 ? (
        <p className={styles.auditMuted}>No admin actions recorded yet.</p>
      ) : null}
      {audit.data && audit.data.length > 0 ? (
        <ol className={styles.auditList}>
          {audit.data.map((item) => (
            <li key={item.id}>
              <strong>{titleCase(item.action.replaceAll("_", " "))}</strong>
              <span>
                {item.moderator_display_name ?? "System"} ·{" "}
                {formatDate(item.created_at)}
              </span>
              {item.notes ? <span>{item.notes}</span> : null}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

export function ReportsPage() {
  const { me } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [status, setStatus] = useState<ReportStatusTab>("open");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminReport | null>(null);

  const reports = useQuery({
    queryKey: ["admin-reports", status, page],
    queryFn: ({ signal }) => getReports(status, page, 8, signal),
  });

  function chooseStatus(next: ReportStatusTab) {
    setStatus(next);
    setPage(1);
  }

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["admin-reports"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-audit-recent"] });
  }

  function decided(message: string) {
    setSelected(null);
    showToast(message);
    refresh();
  }

  function resourceChanged(message: string) {
    showToast(message);
    refresh();
  }

  const items = reports.data?.items ?? [];
  const meta = reports.data?.meta;

  return (
    <AdminPage
      title="Reports inbox"
      lede="Read what learners flagged, decide each report and keep a record of the outcome."
    >
      <Tabs
        label="Filter reports by status"
        items={REPORT_FILTERS.map(([id, label]) => ({ id, label }))}
        value={status}
        onChange={chooseStatus}
      />

      {reports.isPending ? (
        <div className={styles.list} aria-label="Loading reports">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : null}

      {reports.isError ? (
        <ErrorState
          title="Reports unavailable"
          description={
            reports.error instanceof Error
              ? reports.error.message
              : "Could not load the reports inbox."
          }
          onRetry={() => void reports.refetch()}
        />
      ) : null}

      {!reports.isPending && !reports.isError && items.length === 0 ? (
        <EmptyState
          icon={<IconFlag size={28} aria-hidden="true" />}
          title={EMPTY_COPY[status].title}
          description={EMPTY_COPY[status].description}
          action={
            status === "all" ? undefined : (
              <Button variant="secondary" onClick={() => chooseStatus("all")}>
                See all reports
              </Button>
            )
          }
        />
      ) : null}

      {items.length > 0 && !reports.isError ? (
        <div className={styles.list}>
          {items.map((report) => (
            <ReportCard key={report.id} report={report} onReview={setSelected} />
          ))}
        </div>
      ) : null}

      {meta && meta.total_pages > 1 ? (
        <nav className={styles.pager} aria-label="Report pages">
          <Button
            variant="secondary"
            onClick={() => setPage(page - 1)}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <span>
            Page {meta.page} of {meta.total_pages} · {meta.total}{" "}
            {meta.total === 1 ? "report" : "reports"}
          </span>
          <Button
            variant="secondary"
            onClick={() => setPage(page + 1)}
            disabled={page >= meta.total_pages}
          >
            Next
          </Button>
        </nav>
      ) : null}

      {me?.user.role === "admin" ? <AuditPanel /> : null}

      <ReportDecisionDialog
        report={selected}
        onClose={() => setSelected(null)}
        onDecided={decided}
        onResourceAction={resourceChanged}
      />
    </AdminPage>
  );
}
