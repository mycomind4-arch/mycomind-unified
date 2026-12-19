import * as React from "react";
import { Calendar, CalendarRange, Check, ChevronDown, ChevronUp, CircleHelp, CirclePlus, type LucideProps } from "lucide-react";

const iconMap: Record<string, React.ComponentType<LucideProps>> = {
  CalendarIcon: Calendar,
  CalendarRangeIcon: CalendarRange,
  CheckIcon: Check,
  CirclePlusIcon: CirclePlus,
  ChevronDownIcon: ChevronDown,
  ChevronUpIcon: ChevronUp,
};

export type IconPlaceholderProps = Omit<LucideProps, "ref"> & {
  lucide?: string;
  tabler?: string;
  hugeicons?: string;
  phosphor?: string;
  remixicon?: string;
};

/** MyComind compatibility shim for ReUI examples that expect the upstream app's icon selector. */
export function IconPlaceholder({ lucide, tabler, hugeicons, phosphor, remixicon, ...props }: IconPlaceholderProps) {
  const Icon = (lucide && iconMap[lucide]) || CircleHelp;
  return <Icon {...props} />;
}
