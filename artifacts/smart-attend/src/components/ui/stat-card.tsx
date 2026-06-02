import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  trend?: "up" | "down" | "neutral";
  trendValue?: string;
  variant?: "default" | "success" | "warning" | "danger" | "primary";
  className?: string;
  "data-testid"?: string;
}

const variantStyles = {
  default: "bg-card border-card-border",
  success: "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800/50",
  warning: "bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800/50",
  danger: "bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800/50",
  primary: "bg-primary/5 border-primary/20",
};

const iconVariantStyles = {
  default: "bg-muted text-muted-foreground",
  success: "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400",
  warning: "bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400",
  danger: "bg-red-100 text-red-600 dark:bg-red-900/50 dark:text-red-400",
  primary: "bg-primary/10 text-primary",
};

export function StatCard({
  title, value, subtitle, icon: Icon, variant = "default", trendValue, className, "data-testid": testId
}: StatCardProps) {
  return (
    <div
      className={cn("rounded-xl border p-5 shadow-sm", variantStyles[variant], className)}
      data-testid={testId}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1 flex-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{title}</p>
          <p className="text-2xl font-bold text-foreground tabular-nums">{value}</p>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center shrink-0", iconVariantStyles[variant])}>
            <Icon className="w-4.5 h-4.5" />
          </div>
        )}
      </div>
      {trendValue && (
        <p className="mt-2 text-xs text-muted-foreground">{trendValue}</p>
      )}
    </div>
  );
}
