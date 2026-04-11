import { Skeleton } from "@/components/ui/skeleton";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string;
  trend?: { value: number; label: string };
  color?: "blue" | "green" | "orange" | "red" | "purple";
  isLoading?: boolean;
}

export function StatCard({
  title,
  value,
  icon: Icon,
  description,
  trend,
  color = "blue",
  isLoading,
}: StatCardProps) {
  if (isLoading) {
    return (
      <div
        className="p-5 rounded-xl"
        style={{
          background: 'linear-gradient(145deg, #FFFFFF, #F0F4F8)',
          border: '1px solid rgba(0,0,0,0.06)',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="space-y-2 flex-1">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-7 w-14" />
            <Skeleton className="h-3 w-28" />
          </div>
          <Skeleton className="w-10 h-10 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div
      className="p-5 rounded-xl transition-all duration-200 hover:shadow-md group cursor-default"
      style={{
        background: 'linear-gradient(145deg, #FFFFFF, #F0F4F8)',
        border: '1px solid rgba(0,0,0,0.06)',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.02)',
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-medium text-[#8A96A8] mb-1.5">{title}</p>
          <p
            className="text-[26px] font-bold text-[#0D1117] leading-none"
            style={{
              fontFamily: "-apple-system, 'SF Pro Display', 'Inter', sans-serif",
              letterSpacing: '-0.03em',
            }}
          >
            {value}
          </p>
          {description && (
            <p className="text-[11px] text-[#8A96A8] mt-1.5 font-medium">{description}</p>
          )}
          {trend && (
            <div className="flex items-center gap-1 mt-1.5">
              <span
                className="text-[11px] font-semibold"
                style={{ color: trend.value >= 0 ? '#00C48C' : '#F0384A' }}
              >
                {trend.value >= 0 ? "+" : ""}
                {trend.value}%
              </span>
              <span className="text-[11px] text-[#8A96A8]">{trend.label}</span>
            </div>
          )}
        </div>
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-200 group-hover:scale-105"
          style={{
            background: 'rgba(10,110,250,0.08)',
          }}
        >
          <Icon className="w-5 h-5 text-[#0A6EFA]" />
        </div>
      </div>
    </div>
  );
}
