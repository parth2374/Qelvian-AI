import { cn } from "@/lib/utils";

export default function UsageBar({
  percent,
  barClassName,
}: {
  percent: number;
  barClassName?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));

  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all",
          percent >= 100 ? "bg-red-500" : (barClassName ?? "bg-primary")
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}