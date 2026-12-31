import {
  Activity,
  ChartColumn,
  Clock,
  Download,
  Globe,
  Layers,
  MousePointerClick,
  ShoppingBag,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { IconKey } from "../i18n/types";

export const ICONS: Record<IconKey, LucideIcon> = {
  users: Users,
  layers: Layers,
  clock: Clock,
  sparkles: Sparkles,
  builder: MousePointerClick,
  globe: Globe,
  bag: ShoppingBag,
  activity: Activity,
  chart: ChartColumn,
  download: Download,
};

export const ICON_STROKE = 1.7;
