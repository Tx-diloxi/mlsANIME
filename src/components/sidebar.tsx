import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Compass,
  Heart,
  Home,
  Bookmark,
  Search,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useLiquidGlass, type LensHandle } from "@/components/liquid-glass";
import { useLibraryStore } from "@/lib/anime/library-store";
import { useTodayFollowed } from "@/lib/use-today";
import { cn } from "@/lib/utils";

const NAV: {
  to: "/" | "/search" | "/planning" | "/library" | "/settings";
  label: string;
  icon: LucideIcon;
}[] = [
  { to: "/", label: "Accueil", icon: Home },
  { to: "/search", label: "Explorer", icon: Compass },
  { to: "/planning", label: "Calendrier", icon: CalendarDays },
  { to: "/library", label: "Suivi", icon: Bookmark },
  { to: "/settings", label: "Réglages", icon: Settings },
];

/** « Accueil » ne doit s'allumer que sur « / » ; les autres onglets couvrent leurs sous-pages. */
const isActive = (pathname: string, to: string) =>
  to === "/" ? pathname === "/" : pathname.startsWith(to);

function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="mlsANIME, accueil"
      className={cn("wordmark flex min-h-11 items-center rounded-full", className)}
    >
      <span>mls</span>ANIME
    </Link>
  );
}

/** Champ de recherche de la barre latérale : valider ouvre Explorer avec la requête. */
function SidebarSearch() {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [shortcut, setShortcut] = useState("Ctrl K");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut("⌘ K");
  }, []);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void navigate({ to: "/search", search: { q: value.trim() } });
  };
  return (
    <form onSubmit={submit} role="search" className="relative mb-2">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Rechercher"
        aria-label="Rechercher un anime"
        className="h-11 w-full rounded-full bg-fill pr-16 pl-11 text-[15px] text-fg shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] transition-[background-color,box-shadow] duration-[var(--motion-quick)] outline-none placeholder:text-muted hover:bg-fill-hover focus-visible:ring-2 focus-visible:ring-accent/70"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 rounded-md bg-fill px-1.5 py-0.5 font-mono text-[12px] text-muted">
        {shortcut}
      </kbd>
    </form>
  );
}

/** Barre latérale flottante en verre : navigation, recherche, favoris. Devient la barre d'onglets sous 768 px. */
export function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const favoriteCount = useLibraryStore((s) => Object.keys(s.favorites).length);
  const todayCount = useTodayFollowed().length;
  const ref = useRef<HTMLElement>(null);
  useLiquidGlass(
    ref,
    { tint: "rgba(24, 24, 30, 0.3)", frost: 3, bevelDepth: 0.05 },
    true,
    pathname,
  );

  return (
    <aside
      ref={ref}
      data-chrome
      className="glass-pane fixed top-4 bottom-4 left-4 z-40 hidden w-[calc(var(--sidebar-w)-16px)] flex-col gap-1.5 rounded-[32px] px-3 pt-5 pb-3 text-fg md:flex"
    >
      <Logo className="px-3 pb-2" />
      <SidebarSearch />
      <nav className="flex flex-col gap-1.5" aria-label="Navigation principale">
        {NAV.map(({ to, label, icon: Icon }) => {
          const active = isActive(pathname, to);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-12 items-center gap-3 rounded-full px-3.5 text-[16px] font-semibold transition-colors duration-[var(--motion-quick)] hover:bg-fill-soft active:bg-fill",
                active ? "bg-fill text-accent" : "text-fg/85",
              )}
            >
              <Icon className="size-[22px]" strokeWidth={1.8} />
              {label}
              {to === "/planning" && todayCount > 0 ? (
                <span className="ml-auto rounded-full bg-accent px-2 text-[12px] font-semibold text-accent-fg tabular-nums">
                  {todayCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-2">
        <Link
          to="/library"
          className="flex h-14 items-center gap-3 rounded-full bg-fill-soft px-2.5 transition-colors hover:bg-fill"
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-accent text-accent-fg">
            <Heart className="size-[18px] fill-current" />
          </span>
          <span className="text-[15px] font-semibold">Favoris</span>
          <span className="ml-auto pr-2 text-muted tabular-nums">{favoriteCount}</span>
        </Link>
        <p className="px-3 text-[12px] leading-snug text-subtle">
          Aucun contenu vidéo hébergé : seulement des liens publiés par des sites tiers.
        </p>
      </div>
    </aside>
  );
}

/** En-tête compact pour petits écrans : le wordmark, la recherche et les favoris. */
export function MobileHeader() {
  const favoriteCount = useLibraryStore((s) => Object.keys(s.favorites).length);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Sur une grande image (accueil, fiche), l'en-tête reste blanc tant qu'on n'a pas défilé.
  const overMedia = !scrolled && (pathname === "/" || pathname.startsWith("/anime/"));
  const searchRef = useRef<HTMLAnchorElement>(null);
  const favoritesRef = useRef<HTMLAnchorElement>(null);
  const lens = { tint: "rgba(255, 255, 255, 0.07)", frost: 0, bevelDepth: 0.03, shadow: false };
  useLiquidGlass(searchRef, lens, true, pathname);
  useLiquidGlass(favoritesRef, lens, true, pathname);
  const button = cn(
    overMedia ? "glass-media" : "glass-thin text-fg",
    "sticky top-0 flex size-11 items-center justify-center rounded-full transition-[transform] duration-[var(--motion-quick)] active:scale-[0.92]",
  );
  return (
    <header
      data-chrome
      className={cn(
        "sticky top-0 z-30 flex h-[calc(var(--nav-h)+env(safe-area-inset-top))] shrink-0 items-center justify-between px-[var(--gutter)] pt-[env(safe-area-inset-top)] transition-[background-color] duration-[var(--motion-fast)] md:hidden",
        scrolled &&
          "bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--color-bg)_85%,transparent),transparent)]",
        overMedia && "text-white [&_.wordmark]:text-white",
      )}
    >
      <Logo />
      <div className="flex items-center gap-2">
        <Link
          ref={searchRef}
          to="/search"
          search={{ q: "" }}
          aria-label="Rechercher"
          className={button}
        >
          <Search className="size-5" />
        </Link>
        <Link
          ref={favoritesRef}
          to="/library"
          aria-label={`Favoris, ${favoriteCount} animes`}
          className={button}
        >
          <Heart className="size-5" />
        </Link>
      </div>
    </header>
  );
}

/**
 * Barre d'onglets mobile, sur le modèle de la démo « menu bar » de liquidGL : une barre pleine,
 * et une lentille de verre liquide qu'on peut faire glisser, qui se cale sur l'onglet actif.
 */
export function MobileNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const todayCount = useTodayFollowed().length;
  const lens = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const tabs = useRef<(HTMLAnchorElement | null)[]>([]);
  const active = NAV.findIndex(({ to }) => isActive(pathname, to));
  const [box, setBox] = useState({ left: 0, width: 0 });

  // La lentille prend la place de l'onglet actif (et la reprend si la fenêtre change de taille).
  useLayoutEffect(() => {
    const place = () => {
      const tab = tabs.current[active];
      if (tab) setBox({ left: tab.offsetLeft, width: tab.offsetWidth });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [active]);

  const press = (on: boolean) => {
    if (lens.current) lens.current.style.scale = on ? "1.2" : "1";
  };

  useLiquidGlass(
    lens,
    {
      resolution: 4,
      refraction: 0.016,
      aberration: 1,
      bevelDepth: 0.014,
      bevelWidth: 0.071,
      frost: 0,
      shadow: true,
      specular: true,
      tilt: false,
      tiltFactor: 5,
      tiltEase: 400,
      draggable: true,
      interaction: "fluid",
      interactionStrength: 0.5,
      interactionRadius: 3,
      interactionViscosity: 0.25,
      magnify: 1.05,
      tint: "rgba(234, 234, 236, 0.24)",
      helper: false,
      on: {
        dragstart: () => press(true),
        dragend: ((handle: LensHandle) => {
          const el = lens.current;
          const barBox = bar.current?.getBoundingClientRect();
          if (!el || !barBox) return;
          const rect = el.getBoundingClientRect();
          const center = rect.left + rect.width / 2;
          handle.clearDrag?.();
          // La lentille repart de l'endroit où on l'a lâchée, puis se cale sur l'onglet le plus proche.
          el.style.transform = "";
          el.style.left = `${rect.left - barBox.left - 1}px`;
          let nearest = 0;
          let best = Infinity;
          tabs.current.forEach((tab, i) => {
            if (!tab) return;
            const r = tab.getBoundingClientRect();
            const d = Math.abs(r.left + r.width / 2 - center);
            if (d < best) {
              best = d;
              nearest = i;
            }
          });
          press(false);
          const target = tabs.current[nearest];
          if (target) {
            requestAnimationFrame(() => {
              el.style.left = `${target.offsetLeft}px`;
              el.style.width = `${target.offsetWidth}px`;
            });
            setBox({ left: target.offsetLeft, width: target.offsetWidth });
          }
          if (nearest !== active) void navigate({ to: NAV[nearest].to });
        }) as never,
      },
    },
    active >= 0 && box.width > 0,
    pathname,
  );

  return (
    <nav
      ref={bar}
      data-chrome
      aria-label="Navigation principale"
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 grid h-16 grid-cols-[repeat(5,minmax(0,1fr))] rounded-full border border-white/10 bg-[#17171c]/90 p-1 shadow-[0_10px_40px_rgba(0,0,0,0.35)] md:hidden"
    >
      {NAV.map(({ to, label, icon: Icon }, i) => (
        <Link
          key={to}
          ref={(node) => {
            tabs.current[i] = node;
          }}
          to={to}
          aria-current={i === active ? "page" : undefined}
          onPointerDown={() => press(true)}
          onPointerUp={() => press(false)}
          onPointerCancel={() => press(false)}
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 rounded-full text-[12px] font-semibold transition-colors duration-[var(--motion-quick)]",
            i === active ? "text-accent" : "text-fg/75",
          )}
        >
          <span className="relative">
            <Icon className="size-6" strokeWidth={1.8} />
            {to === "/planning" && todayCount > 0 ? (
              <span
                className="absolute -top-0.5 -right-1 size-2 rounded-full bg-accent"
                aria-label={`${todayCount} sorties aujourd’hui`}
              />
            ) : null}
          </span>
          {label}
        </Link>
      ))}
      {/* La lentille de verre : seule cible de liquidGL, posée sur l'onglet actif. */}
      <div
        ref={lens}
        aria-hidden
        className="absolute top-1 bottom-1 z-10 rounded-full bg-white/10"
        style={{
          left: box.left,
          width: box.width,
          transition:
            "left 600ms cubic-bezier(0.34, 1.4, 0.64, 1), width 600ms cubic-bezier(0.34, 1.4, 0.64, 1), scale 500ms cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
      />
    </nav>
  );
}
