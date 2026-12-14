import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Palette, Search, Settings } from "lucide-react";
import { fetchSearch } from "@/lib/anime/functions";
import { continueWatching, useLibraryStore } from "@/lib/anime/library-store";
import { useSettingsStore } from "@/lib/settings-store";
import { useDebounced } from "@/lib/use-debounced";
import { cn } from "@/lib/utils";

type Entry = { key: string; label: string; hint?: string; icon?: typeof Search; run: () => void };

/** Palette façon Spotlight : Ctrl K (ou Cmd K) la présente, Échap la ferme. */
export function CommandPalette() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const debounced = useDebounced(value, 250);
  const query = debounced.trim();

  const progress = useLibraryStore((s) => s.progress);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const theme = useSettingsStore((s) => s.theme);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setValue("");
      setCursor(0);
      requestAnimationFrame(() => input.current?.focus());
    }
  }, [open]);

  const results = useQuery({
    queryKey: ["search", query],
    queryFn: () => fetchSearch({ data: { query } }),
    enabled: open && query.length > 1,
  });

  const close = () => setOpen(false);
  const go = (fn: () => void) => () => {
    close();
    fn();
  };

  const entries = useMemo<Entry[]>(() => {
    if (query.length > 1) {
      return (results.data ?? []).slice(0, 6).map((a) => {
        const last = continueWatching(progress).find((p) => p.slug === a.slug);
        return {
          key: a.slug,
          label: a.title,
          hint: last ? `Reprendre E${last.label}` : undefined,
          run: go(() =>
            last
              ? void navigate({ to: "/watch", search: { id: last.episodeId, lang: last.lang } })
              : void navigate({ to: "/anime/$slug", params: { slug: a.slug }, search: { season: "" } }),
          ),
        };
      });
    }
    const recents = continueWatching(progress)
      .slice(0, 4)
      .map<Entry>((p) => ({
        key: `r-${p.slug}`,
        label: p.animeTitle,
        hint: `Reprendre E${p.label}`,
        run: go(() => void navigate({ to: "/watch", search: { id: p.episodeId, lang: p.lang } })),
      }));
    const actions: Entry[] = [
      { key: "a-search", label: "Explorer le catalogue", icon: Search, run: go(() => void navigate({ to: "/search", search: { q: "" } })) },
      { key: "a-plan", label: "Voir le planning", icon: CalendarDays, run: go(() => void navigate({ to: "/planning" })) },
      { key: "a-import", label: "Importer une sauvegarde", icon: Settings, run: go(() => void navigate({ to: "/settings" })) },
      {
        key: "a-theme",
        label: "Changer de thème",
        icon: Palette,
        run: go(() => setTheme(theme === "light" ? "dark" : "light")),
      },
    ];
    return [...recents, ...actions];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, results.data, progress, theme]);

  useEffect(() => setCursor(0), [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[15vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Recherche rapide"
        className="w-full max-w-[520px] overflow-hidden rounded-2xl border border-border bg-elevated shadow-[0_24px_64px_-12px_rgba(0,0,0,0.6)]"
      >
        <input
          ref={input}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") close();
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setCursor((c) => Math.min(entries.length - 1, c + 1));
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              setCursor((c) => Math.max(0, c - 1));
            }
            if (event.key === "Enter") entries[cursor]?.run();
          }}
          placeholder="Rechercher un anime ou une action"
          aria-label="Rechercher un anime ou une action"
          className="h-14 w-full border-b border-border bg-transparent px-5 text-[17px] outline-none placeholder:text-muted"
        />
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {query.length > 1 && results.isFetching ? (
            <li className="px-3 py-3 text-[14px] text-muted">Recherche…</li>
          ) : null}
          {query.length > 1 && results.data && !results.data.length ? (
            <li className="px-3 py-3 text-[14px] text-muted">Aucun résultat</li>
          ) : null}
          {entries.map((entry, i) => {
            const Icon = entry.icon;
            return (
              <li key={entry.key}>
                <button
                  type="button"
                  onMouseEnter={() => setCursor(i)}
                  onClick={entry.run}
                  className={cn(
                    "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-[14px]",
                    i === cursor && "bg-fill",
                  )}
                >
                  {Icon ? <Icon className="size-5 text-muted" /> : null}
                  <span className="min-w-0 flex-1 truncate font-medium">{entry.label}</span>
                  {entry.hint ? <span className="text-muted">{entry.hint}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
