import { Zap, Bot, ShieldCheck, DollarSign } from "lucide-react";
import { useGetAIUsageStats, useListAIInteractions } from "@workspace/api-client-react";
import { StatCard } from "@/components/ui/stat-card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export default function AdminAIUsage() {
  const { data: stats, isLoading: loadingStats } = useGetAIUsageStats();
  const { data: interactions, isLoading: loadingInteractions } = useListAIInteractions();

  const usagePct = stats?.usagePercentage ?? 0;
  const barColor = usagePct > 80 ? "#ef4444" : usagePct > 60 ? "#f59e0b" : "hsl(var(--primary))";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">AI Usage Monitor</h1>
        <p className="text-sm text-muted-foreground">Track token consumption and infrastructure costs</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {loadingStats ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)
        ) : (
          <>
            <StatCard title="Tokens This Month" value={(stats?.totalTokensThisMonth ?? 0).toLocaleString()} icon={Zap} variant="primary" data-testid="stat-tokens" />
            <StatCard title="Estimated Cost" value={`$${stats?.totalCostUsd?.toFixed(2) ?? "0.00"}`} icon={DollarSign} data-testid="stat-cost" />
            <StatCard title="Study Companion" value={stats?.studyCompanionCalls ?? 0} icon={Bot} data-testid="stat-study-calls" />
            <StatCard title="Integrity Checks" value={stats?.integrityCheckCalls ?? 0} icon={ShieldCheck} data-testid="stat-integrity-calls" />
          </>
        )}
      </div>

      {/* Monthly usage meter */}
      {!loadingStats && (
        <div className="bg-card border border-card-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-foreground">Monthly Limit Usage</h3>
            <span className={`text-sm font-bold tabular-nums ${usagePct > 80 ? "text-red-500" : usagePct > 60 ? "text-amber-500" : "text-emerald-500"}`}>
              {usagePct.toFixed(1)}%
            </span>
          </div>
          <div className="h-3 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${Math.min(100, usagePct)}%`, backgroundColor: barColor }}
            />
          </div>
          <div className="flex justify-between mt-1.5">
            <span className="text-xs text-muted-foreground">{(stats?.totalTokensThisMonth ?? 0).toLocaleString()} used</span>
            <span className="text-xs text-muted-foreground">Limit: {(stats?.monthlyLimit ?? 0).toLocaleString()}</span>
          </div>
        </div>
      )}

      {/* Daily token chart */}
      <div className="bg-card border border-card-border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4">Daily Token Usage (7 days)</h3>
        {loadingStats ? (
          <Skeleton className="h-48" />
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={stats?.dailyBreakdown ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => v.slice(5)} />
              <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
              <Tooltip
                contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: 12 }}
                formatter={(v: number) => [v.toLocaleString(), "Tokens"]}
              />
              <Bar dataKey="tokens" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Interactions log */}
      <div className="bg-card border border-card-border rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-sm font-semibold text-foreground">Recent AI Interactions</h3>
        </div>
        <div className="divide-y divide-border">
          {loadingInteractions ? (
            <div className="p-5 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : interactions?.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">No AI interactions yet</div>
          ) : (
            interactions?.slice(0, 20).map((item) => (
              <div key={item.id} className="flex items-center justify-between px-5 py-3 hover:bg-muted/20" data-testid={`row-ai-interaction-${item.id}`}>
                <div className="flex items-center gap-3">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center ${item.type === "study_companion" ? "bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300" : "bg-purple-100 text-purple-600 dark:bg-purple-900/40 dark:text-purple-300"}`}>
                    {item.type === "study_companion" ? <Bot className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{item.userName ?? `User #${item.userId}`}</p>
                    <p className="text-xs text-muted-foreground capitalize">{item.type.replace(/_/g, " ")}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium tabular-nums">{item.tokensUsed.toLocaleString()} tokens</p>
                  <p className="text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
