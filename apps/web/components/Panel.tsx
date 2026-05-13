import * as React from "react";

type PanelProps = {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

export function Panel({ title, subtitle, right, children, className }: PanelProps) {
  return (
    <section
      className={`rounded-md border border-bg-border bg-bg-panel shadow-panel ${className ?? ""}`}
    >
      <header className="flex items-center justify-between border-b border-bg-border px-3 py-2">
        <div className="flex flex-col">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-muted">
            {title}
          </h2>
          {subtitle ? (
            <p className="text-[11px] text-fg-dim">{subtitle}</p>
          ) : null}
        </div>
        {right}
      </header>
      <div className="p-3">{children}</div>
    </section>
  );
}

export function StatusDot({
  status
}: {
  status: "ok" | "warn" | "err" | "idle";
}) {
  const color =
    status === "ok"
      ? "bg-accent-green"
      : status === "warn"
        ? "bg-accent-amber"
        : status === "err"
          ? "bg-accent-red"
          : "bg-fg-dim";
  return <span className={`inline-block h-2 w-2 rounded-full ${color}`} />;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-[120px] items-center justify-center rounded border border-dashed border-bg-border bg-bg-base/40 p-4 text-center text-[12px] text-fg-muted">
      {children}
    </div>
  );
}
