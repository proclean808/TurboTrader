import { AGENT_REGISTRY } from "@/lib/agents";
import { Panel } from "./Panel";

export function AgentRegistry() {
  return (
    <Panel
      title="Agent Registry"
      subtitle="Static metadata · sub-agents dispatched by the supervisor"
    >
      <div className="scrollbar-thin max-h-[420px] overflow-y-auto">
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wider text-fg-dim">
              <th className="border-b border-bg-border py-1.5 pr-2 font-medium">Agent</th>
              <th className="border-b border-bg-border py-1.5 pr-2 font-medium">Function</th>
              <th className="border-b border-bg-border py-1.5 font-medium">Mutation</th>
            </tr>
          </thead>
          <tbody>
            {AGENT_REGISTRY.map((agent) => (
              <tr key={agent.id} className="border-b border-bg-border/40">
                <td className="py-1.5 pr-2 align-top">
                  <div className="text-fg-primary">{agent.name}</div>
                  <div className="text-[10px] text-fg-dim">{agent.id}</div>
                </td>
                <td className="py-1.5 pr-2 align-top text-fg-muted">
                  {agent.primaryFunction}
                </td>
                <td className="py-1.5 align-top">
                  <span
                    className={
                      agent.mutationRights
                        ? "text-accent-red"
                        : "text-accent-green"
                    }
                  >
                    {agent.mutationRights ? "allowed" : "denied"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
