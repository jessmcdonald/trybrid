import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Search } from "lucide-react";

interface ExerciseLibraryItem {
  id: number;
  name: string;
  category: string;
  equipment: string;
}

interface ExerciseComboboxProps {
  onSelect: (name: string) => void;
  placeholder?: string;
}

const ExerciseCombobox = ({
  onSelect,
  placeholder = "Search exercises...",
}: ExerciseComboboxProps) => {
  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch exercises library (cached globally)
  const { data: library } = useQuery({
    queryKey: ["exercises-library"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercises_library")
        .select("*")
        .order("category")
        .order("name");
      if (error) throw error;
      return data as ExerciseLibraryItem[];
    },
    staleTime: Infinity, // read-only table, cache forever
  });

  const filtered = useMemo(() => {
    if (!library || query.trim().length === 0) return library ?? [];
    const q = query.toLowerCase();
    return library.filter(
      (ex) =>
        ex.name.toLowerCase().includes(q) ||
        ex.category.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
    );
  }, [library, query]);

  // Group by category
  const grouped = useMemo(() => {
    const map = new Map<string, ExerciseLibraryItem[]>();
    filtered.forEach((ex) => {
      const list = map.get(ex.category) ?? [];
      list.push(ex);
      map.set(ex.category, list);
    });
    return map;
  }, [filtered]);

  const isCustom =
    query.trim().length > 0 &&
    !library?.some((ex) => ex.name.toLowerCase() === query.trim().toLowerCase());

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSelect = (name: string) => {
    onSelect(name);
    setQuery("");
    setShowDropdown(false);
  };

  return (
    <div className="relative">
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowDropdown(true);
            }}
            onFocus={() => setShowDropdown(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && query.trim()) {
                e.preventDefault();
                handleSelect(query.trim());
              }
            }}
            placeholder={placeholder}
            maxLength={100}
            className="bg-secondary border-border pl-9"
          />
        </div>
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={() => {
            if (query.trim()) handleSelect(query.trim());
          }}
          disabled={!query.trim()}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {showDropdown && (query.trim().length > 0 || (library?.length ?? 0) > 0) && (
        <div
          ref={dropdownRef}
          className="absolute z-50 top-full mt-1 w-full bg-card border border-border rounded-lg shadow-lg max-h-56 overflow-y-auto"
        >
          {/* Custom entry option */}
          {isCustom && query.trim().length > 0 && (
            <button
              type="button"
              className="w-full text-left px-3 py-2 text-sm text-primary hover:bg-secondary transition-colors flex items-center gap-2 border-b border-border"
              onClick={() => handleSelect(query.trim())}
            >
              <Plus className="h-3.5 w-3.5" />
              Add "{query.trim()}" as custom
            </button>
          )}

          {/* Grouped library results */}
          {Array.from(grouped.entries()).map(([category, items]) => (
            <div key={category}>
              <div className="px-3 py-1.5 text-[10px] text-muted-foreground uppercase tracking-wider font-semibold bg-secondary/50 sticky top-0">
                {category}
              </div>
              {items.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-secondary transition-colors flex items-center justify-between"
                  onClick={() => handleSelect(ex.name)}
                >
                  <span>{ex.name}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {ex.equipment}
                  </span>
                </button>
              ))}
            </div>
          ))}

          {filtered.length === 0 && !isCustom && (
            <p className="px-3 py-4 text-sm text-muted-foreground text-center">
              No exercises found
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default ExerciseCombobox;
