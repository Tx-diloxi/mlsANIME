import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Palette as PaletteIcon, Search, Settings } from "lucide-react";
import { fetchSearch, fetchToonakiSearch } from "@/lib/anime/functions";
import { toonakiRawSlug } from "@/lib/anime/sources";
import { useLibraryStore } from "@/lib/anime/library-store";
import { resumeItems, resumeTarget } from "@/lib/anime/resume";
import { useSettingsStore } from "@/lib/settings-store";
import { useDebounced } from "@/lib/use-debounced";
import { cn } from "@/lib/utils";

type Entry = { key: string; label: string; hint?: string; icon?: typeof Search; run: () => void };

/** Palette façon Spotlight : Ctrl K (ou Cmd K) la présente, Échap la ferme. */
export function CommandPalette() {
  const [open, setOpen] = useState(false);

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

  // Le contenu n'existe que ouvert : ses abonnements au stockage ne tournent pas le reste du temps.
  return open ? <PaletteDialog close={() => setOpen(false)} /> : null;
}

function PaletteDialog({ close }: { close: () => void }) {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const debounced = useDebounced(value, 250);
  const query = debounced.trim();

  const progress = useLibraryStore((s) => s.progress);
  const reading = useLibraryStore((s) => s.reading);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const theme = useSettingsStore((s) => s.theme);

  useEffect(() => {
    requestAnimationFrame(() => input.current?.focus());
  }, []);

  const results = useQuery({
    queryKey: ["search", query],
    queryFn: () => fetchSearch({ data: { query } }),
    enabled: query.length > 1,
  });
  const toonaki = useQuery({
    queryKey: ["toonaki-search", query],
    queryFn: () => fetchToonakiSearch({ data: { query } }),
    enabled: query.length > 1,
  });

  const go = (fn: () => void) => () => {
    close();
    fn();
  };

  const resumable = resumeItems(progress, reading);
  const matches = [...(results.data ?? []), ...(toonaki.data ?? [])].slice(0, 6);
  const entries: Entry[] =
    query.length > 1
      ? matches.map((a) => {
          const last = resumable.find((r) => r.slug === a.slug);
          return {
            key: a.slug,
            label: a.title,
            hint: last ? `Reprendre ${last.caption}` : undefined,
            run: go(() =>
              last
                ? void navigate(resumeTarget(last))
                : a.source === "toonaki"
                  ? void navigate({
                      to: "/toonaki/$slug",
                      params: { slug: toonakiRawSlug(a.slug) },
                    })
                  : void navigate({
                      to: "/anime/$slug",
                      params: { slug: a.slug },
                      search: { season: "" },
                    }),
            ),
          };
        })
      : [
          ...resumable.slice(0, 4).map<Entry>((r) => ({
            key: `r-${r.key}`,
            label: r.title,
            hint: `Reprendre ${r.caption}`,
            run: go(() => void navigate(resumeTarget(r))),
          })),
          {
            key: "a-search",
            label: "Explorer le catalogue",
            icon: Search,
            run: go(() => void navigate({ to: "/search", search: { q: "" } })),
          },
          {
            key: "a-plan",
            label: "Voir le planning",
            icon: CalendarDays,
            run: go(() => void navigate({ to: "/planning" })),
          },
          {
            key: "a-import",
            label: "Importer une sauvegarde",
            icon: Settings,
            run: go(() => void navigate({ to: "/settings" })),
          },
          {
            key: "a-theme",
            label: "Changer de thème",
            icon: PaletteIcon,
            run: go(() => setTheme(theme === "light" ? "dark" : "light")),
          },
        ];

  return (
    <div
      className="fixed inset-0 z-50 flex overscroll-contain items-start justify-center bg-black/55 px-4 pt-[15vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Recherche rapide"
        className="w-full max-w-[520px] surface overflow-hidden rounded-panel"
      >
        <input
          ref={input}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setCursor(0);
          }}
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
          placeholder="Rechercher un anime ou une action…"
          aria-label="Rechercher un anime ou une action"
          className="h-16 w-full border-b border-border bg-transparent px-6 text-[17px] outline-none placeholder:text-muted"
        />
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {query.length > 1 && (results.isFetching || toonaki.isFetching) ? (
            <li className="px-3 py-3 text-[14px] text-muted">Recherche…</li>
          ) : null}
          {query.length > 1 &&
          !results.isFetching &&
          !toonaki.isFetching &&
          !results.data?.length &&
          !toonaki.data?.length ? (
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
                    "flex min-h-11 w-full items-center gap-3 rounded-full px-4 text-left text-[15px]",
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
