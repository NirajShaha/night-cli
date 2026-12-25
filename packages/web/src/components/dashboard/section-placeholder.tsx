import type { LucideIcon } from "lucide-react";

export function SectionPlaceholder({
  icon: Icon,
  title,
  description,
  note,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  note: string;
}) {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em]">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>

      <div className="flex flex-col items-center rounded-2xl border border-dashed border-border/70 bg-card/30 px-6 py-16 text-center backdrop-blur">
        <span className="flex size-11 items-center justify-center rounded-xl border border-border/70 bg-muted/40 text-muted-foreground">
          <Icon className="size-5" />
        </span>
        <p className="mt-4 text-sm font-medium">Almost there</p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
          {note}
        </p>
      </div>
    </div>
  );
}
