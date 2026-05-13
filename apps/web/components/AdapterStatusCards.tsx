"use client";

import { useEffect, useState } from "react";
import { Panel, StatusDot } from "./Panel";

type Adapter = {
  id: string;
  label: string;
  category: string;
  envVars: string[];
  status: "configured" | "not-configured" | "disabled";
  notes: string;
};

export function AdapterStatusCards() {
  const [adapters, setAdapters] = useState<Adapter[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/adapters/status")
      .then((r) => r.json())
      .then((body) => {
        if (cancelled) return;
        setAdapters(body.adapters ?? []);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "failed to load");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Panel title="Adapter Status" subtitle="Derived from runtime env vars · no fake data">
      {error ? (
        <div className="text-[12px] text-accent-red">Error: {error}</div>
      ) : adapters === null ? (
        <div className="text-[12px] text-fg-muted">Loading adapters…</div>
      ) : adapters.length === 0 ? (
        <div className="text-[12px] text-fg-muted">No adapters declared.</div>
      ) : (
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {adapters.map((a) => {
            const dot =
              a.status === "configured"
                ? "ok"
                : a.status === "disabled"
                  ? "warn"
                  : "err";
            return (
              <div
                key={a.id}
                className="rounded border border-bg-border bg-bg-raised p-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[12px] text-fg-primary">
                    <StatusDot status={dot} />
                    <span>{a.label}</span>
                  </div>
                  <span
                    className={`text-[10px] uppercase tracking-wider ${
                      a.status === "configured"
                        ? "text-accent-green"
                        : a.status === "disabled"
                          ? "text-accent-amber"
                          : "text-accent-red"
                    }`}
                  >
                    {a.status}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-fg-muted">{a.notes}</div>
                {a.envVars.length > 0 ? (
                  <div className="mt-1 text-[10px] text-fg-dim">
                    env: {a.envVars.join(", ")}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
