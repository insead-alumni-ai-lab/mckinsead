/**
 * Semantic icon set (Lucide only — sprint 17 removed the FontAwesome CDN).
 * Callers pass a stable key, never a CSS class.
 */
import {
  BarChart3,
  Check,
  CircleHelp,
  ClipboardList,
  Coins,
  Compass,
  Crosshair,
  Dog,
  DoorOpen,
  Dumbbell,
  Factory,
  FileCode2,
  FileOutput,
  FileText,
  Flame,
  Globe2,
  Landmark,
  LayoutGrid,
  Lightbulb,
  Link2,
  type LucideIcon,
  MessagesSquare,
  Microscope,
  Monitor,
  PieChart,
  PiggyBank,
  Presentation,
  Puzzle,
  RefreshCw,
  Scale,
  Search,
  SearchCheck,
  Shield,
  ShoppingCart,
  Sparkles,
  Sprout,
  Star,
  TrendingUp,
  TriangleAlert,
  Users,
  Workflow,
  Wrench,
} from "lucide-react";

const ICONS = {
  // Stages
  scope: Crosshair,
  diagnose: Search,
  hypothesize: Lightbulb,
  analyze: BarChart3,
  synthesize: Puzzle,
  communicate: ClipboardList,
  export: FileOutput,

  // Frameworks
  swot: LayoutGrid,
  pestel: Globe2,
  porter5: Shield,
  bcg: PieChart,
  ansoff: TrendingUp,
  sipoc: Workflow,
  valueChain: Link2,
  rootCause: SearchCheck,

  // SWOT quadrants
  strengths: Dumbbell,
  weaknesses: TriangleAlert,
  opportunities: Star,
  threats: Flame,

  // PESTEL factors
  political: Landmark,
  economic: Coins,
  social: Users,
  technological: Wrench,
  environmental: Sprout,
  legal: Scale,

  // Porter's 5 Forces
  rivalry: Shield,
  newEntrants: DoorOpen,
  buyers: ShoppingCart,
  suppliers: Factory,
  substitutes: RefreshCw,

  // BCG Matrix
  star: Star,
  cashCow: PiggyBank,
  questionMark: CircleHelp,
  dog: Dog,

  // Analysis types
  descriptive: ClipboardList,
  comparative: Scale,
  causal: Microscope,

  // Export formats
  filePdf: FileText,
  fileGlobe: Globe2,
  filePowerpoint: Presentation,
  fileLines: FileText,
  fileDisplay: Monitor,
  fileCode: FileCode2,

  // Misc
  compass: Compass,
  check: Check,
  warning: TriangleAlert,
  sparkles: Sparkles,
  comments: MessagesSquare,
} satisfies Record<string, LucideIcon>;

export type AppIconName = keyof typeof ICONS;

/** Semantic icon names, kept for call sites that build icon maps. */
export const ICON = Object.fromEntries(Object.keys(ICONS).map(k => [k, k])) as {
  [K in AppIconName]: K;
};

export function AppIcon({
  icon,
  className = "",
}: {
  icon: AppIconName | string;
  className?: string;
}) {
  const Cmp = ICONS[icon as AppIconName] ?? Compass;
  return (
    <Cmp
      className={`inline-block size-[1em] shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}
