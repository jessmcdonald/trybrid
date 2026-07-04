import { useState, useRef, useEffect } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tag, X } from "lucide-react";

const PRESET_LABELS = ["Travelling", "Deload", "Recovery", "Sick", "Taper", "Race Week"];

interface WeekLabelBadgeProps {
  weekId: string;
  label: string | null;
  onSave: (label: string | null) => void;
}

const WeekLabelBadge = ({ weekId, label, onSave }: WeekLabelBadgeProps) => {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setCustom("");
  }, [open]);

  const handleSelect = (val: string) => {
    onSave(val);
    setOpen(false);
  };

  const handleCustom = () => {
    if (custom.trim()) {
      onSave(custom.trim());
      setOpen(false);
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSave(null);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-1 text-[10px] font-medium rounded-full px-2 py-0.5 transition-colors hover:bg-secondary border border-border"
        >
          {label ? (
            <>
              <Tag className="h-2.5 w-2.5 text-amber-400" />
              <span className="text-amber-400">{label}</span>
              <X className="h-2.5 w-2.5 text-muted-foreground hover:text-destructive ml-0.5" onClick={handleRemove} />
            </>
          ) : (
            <>
              <Tag className="h-2.5 w-2.5 text-muted-foreground" />
              <span className="text-muted-foreground">Label</span>
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-52 p-2 bg-card border-border"
        onClick={(e) => e.stopPropagation()}
        align="start"
      >
        <div className="space-y-2">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Quick labels</p>
          <div className="flex flex-wrap gap-1">
            {PRESET_LABELS.map((l) => (
              <button
                key={l}
                onClick={() => handleSelect(l)}
                className="text-[10px] px-2 py-0.5 rounded-full border border-border bg-secondary/50 text-foreground hover:border-primary/50 transition-colors"
              >
                {l}
              </button>
            ))}
          </div>
          <div className="flex gap-1 pt-1 border-t border-border">
            <Input
              ref={inputRef}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCustom()}
              placeholder="Custom label..."
              className="h-7 text-xs bg-secondary border-border"
            />
            <Button size="sm" variant="outline" className="h-7 text-xs px-2" onClick={handleCustom} disabled={!custom.trim()}>
              Add
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default WeekLabelBadge;
