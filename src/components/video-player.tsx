import { useCallback, useEffect, useRef, useState } from "react";
import { FastForward, PictureInPicture2 } from "lucide-react";
import type Hls from "hls.js";
import { useLibraryStore } from "@/lib/anime/library-store";
import { INTRO_SECONDS, useSettingsStore } from "@/lib/settings-store";
import type { StreamSource } from "@/lib/anime/types";

const RATES = [0.75, 1, 1.25, 1.5, 2];

const isTyping = (target: EventTarget | null) =>
  target instanceof Element &&
  Boolean(target.closest("input, select, textarea, [contenteditable]"));

export function VideoPlayer({
  source,
  slug,
  startAt,
  onProgress,
  onEnded,
  onError,
  onNext,
  onPrev,
}: {
  source: StreamSource;
  /** Série en cours : la vitesse de lecture est mémorisée par série. */
  slug: string;
  startAt: number;
  onProgress: (time: number, duration: number) => void;
  onEnded: () => void;
  onError: (message: string) => void;
  /** Épisode suivant / précédent, pour les raccourcis N et P. */
  onNext?: () => void;
  onPrev?: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const autoSkip = useSettingsStore((s) => s.autoSkipIntro);
  const autoSkipRef = useRef(autoSkip);
  autoSkipRef.current = autoSkip;
  const hlsHeight = useSettingsStore((s) => s.hlsHeight);
  const setHlsHeight = useSettingsStore((s) => s.setHlsHeight);
  const setRate = useLibraryStore((s) => s.setRate);
  const rate = useLibraryStore((s) => s.rates[slug] ?? 1);
  // Le bouton « Passer le générique » n'est utile que dans les premières minutes.
  const [introWindow, setIntroWindow] = useState(false);
  // Hauteurs disponibles (720, 1080…) quand le flux est adaptatif.
  const [heights, setHeights] = useState<number[]>([]);
  const callbacks = useRef({ onProgress, onEnded, onError, onNext, onPrev });
  callbacks.current = { onProgress, onEnded, onError, onNext, onPrev };
  const rateRef = useRef(rate);
  rateRef.current = rate;
  const heightRef = useRef(hlsHeight);
  heightRef.current = hlsHeight;

  /** Niveau le plus haut qui ne dépasse pas la hauteur choisie (0 = automatique, sinon le plus bas). */
  const levelFor = (levels: { height?: number }[], height: number) => {
    if (!height) return -1;
    const sorted = levels
      .map((level, i) => ({ i, h: level.height ?? 0 }))
      .filter((l) => l.h)
      .sort((a, b) => a.h - b.h);
    const fit = sorted.filter((l) => l.h <= height).pop() ?? sorted[0];
    return fit ? fit.i : -1;
  };

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let cancelled = false;
    let lastSaved = 0;

    const resume = () => {
      video.playbackRate = rateRef.current;
      if (startAt > 5 && Number.isFinite(video.duration) && startAt < video.duration * 0.95) {
        video.currentTime = startAt;
      }
    };
    let autoSkipped = false;
    const onTime = () => {
      const inWindow = video.currentTime < 300;
      setIntroWindow((was) => (was === inWindow ? was : inWindow));
      // Saut automatique : une seule fois, au tout début d'un épisode lancé de zéro.
      if (autoSkipRef.current && !autoSkipped && startAt <= 5 && video.currentTime < 5) {
        autoSkipped = true;
        video.currentTime = INTRO_SECONDS;
      }
      const now = Date.now();
      if (now - lastSaved < 5000) return;
      lastSaved = now;
      callbacks.current.onProgress(video.currentTime, video.duration);
    };
    const onPause = () => callbacks.current.onProgress(video.currentTime, video.duration);
    const finished = () => callbacks.current.onEnded();
    const failed = () => callbacks.current.onError("La lecture a échoué sur cette source.");
    // La vitesse choisie dans le menu natif du navigateur est mémorisée aussi.
    const onRate = () => setRate(slug, video.playbackRate);

    video.addEventListener("loadedmetadata", resume, { once: true });
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("pause", onPause);
    video.addEventListener("ended", finished);
    video.addEventListener("error", failed);
    video.addEventListener("ratechange", onRate);

    if (source.kind === "iframe") return;

    if (source.kind === "hls" && !video.canPlayType("application/vnd.apple.mpegurl")) {
      void import("hls.js").then(({ default: HlsLib }) => {
        if (cancelled) return;
        if (!HlsLib.isSupported()) {
          failed();
          return;
        }
        const instance = new HlsLib();
        instance.on(HlsLib.Events.ERROR, (_event, data) => {
          if (data.fatal) failed();
        });
        instance.on(HlsLib.Events.MANIFEST_PARSED, (_event, data) => {
          const found = [...new Set(data.levels.map((l) => l.height).filter(Boolean))].sort(
            (a, b) => b - a,
          );
          setHeights(found);
          instance.currentLevel = levelFor(data.levels, heightRef.current);
        });
        instance.loadSource(source.url);
        instance.attachMedia(video);
        hlsRef.current = instance;
      });
    } else {
      video.src = source.url;
    }

    return () => {
      cancelled = true;
      video.removeEventListener("loadedmetadata", resume);
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("ended", finished);
      video.removeEventListener("error", failed);
      video.removeEventListener("ratechange", onRate);
      hlsRef.current?.destroy();
      hlsRef.current = null;
      setHeights([]);
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
    // startAt n'est lu qu'au chargement de la source.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source.url, source.kind]);

  const skipIntro = useCallback(() => {
    const video = ref.current;
    if (video)
      video.currentTime = Math.min(video.currentTime + INTRO_SECONDS, video.duration || Infinity);
  }, []);

  // Raccourcis : espace/K lecture, ←/→ ±5 s, J/L ±10 s, ↑/↓ volume, M muet, F plein écran,
  // I passer le générique, N/P épisode suivant/précédent, < et > vitesse.
  useEffect(() => {
    if (source.kind === "iframe") return;
    const onKey = (event: KeyboardEvent) => {
      const video = ref.current;
      if (!video || isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey)
        return;
      const seek = (delta: number) => {
        video.currentTime = Math.max(
          0,
          Math.min(video.currentTime + delta, video.duration || Infinity),
        );
      };
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      let handled = true;
      if (key === " " || key === "k") void (video.paused ? video.play() : video.pause());
      else if (key === "ArrowRight") seek(5);
      else if (key === "ArrowLeft") seek(-5);
      else if (key === "l") seek(10);
      else if (key === "j") seek(-10);
      else if (key === "ArrowUp") video.volume = Math.min(1, video.volume + 0.1);
      else if (key === "ArrowDown") video.volume = Math.max(0, video.volume - 0.1);
      else if (key === "m") video.muted = !video.muted;
      else if (key === "f") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void video.requestFullscreen?.();
      } else if (key === "i") skipIntro();
      else if (key === "n") callbacks.current.onNext?.();
      else if (key === "p") callbacks.current.onPrev?.();
      else if (key === ">" || key === "<") {
        const i = RATES.indexOf(video.playbackRate);
        const next =
          RATES[Math.max(0, Math.min(RATES.length - 1, (i < 0 ? 1 : i) + (key === ">" ? 1 : -1)))];
        video.playbackRate = next;
      } else handled = false;
      if (handled) event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [source.kind, skipIntro]);

  if (source.kind === "iframe") {
    return (
      <iframe
        src={source.url}
        title={source.host}
        allow="autoplay; fullscreen; picture-in-picture"
        allowFullScreen
        className="aspect-video w-full rounded-panel bg-black shadow-[0_24px_64px_-16px_rgba(0,0,0,0.9)] max-md:rounded-none"
      />
    );
  }

  const canPip = typeof document !== "undefined" && document.pictureInPictureEnabled;
  const togglePip = () => {
    const video = ref.current;
    if (!video) return;
    if (document.pictureInPictureElement) void document.exitPictureInPicture();
    else void video.requestPictureInPicture?.().catch(() => undefined);
  };

  const selectClass =
    "h-11 rounded-full bg-fill px-4 text-[14px] font-semibold text-fg outline-none focus-visible:ring-2 focus-visible:ring-accent/70";

  return (
    <div>
      <div className="relative">
        <video
          ref={ref}
          controls
          autoPlay
          playsInline
          className="aspect-video w-full rounded-panel bg-black shadow-[0_24px_64px_-16px_rgba(0,0,0,0.9)] max-md:rounded-none"
        />
        {introWindow ? (
          <button
            type="button"
            onClick={skipIntro}
            className="glass absolute right-4 bottom-16 flex min-h-11 items-center gap-2 rounded-full px-4 text-[14px] font-medium text-fg transition-transform duration-[var(--motion-quick)] active:scale-[0.96] max-md:bottom-14"
          >
            <FastForward className="size-4" />
            Passer le générique
          </button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3 md:px-0">
        <label className="sr-only" htmlFor="player-rate">
          Vitesse de lecture
        </label>
        <select
          id="player-rate"
          value={rate}
          onChange={(event) => {
            const value = Number(event.target.value);
            if (ref.current) ref.current.playbackRate = value;
            setRate(slug, value);
          }}
          className={selectClass}
        >
          {RATES.map((r) => (
            <option key={r} value={r}>
              {r === 1 ? "Vitesse normale" : `Vitesse ×${r}`}
            </option>
          ))}
        </select>
        {heights.length > 1 ? (
          <>
            <label className="sr-only" htmlFor="player-quality">
              Qualité
            </label>
            <select
              id="player-quality"
              value={hlsHeight}
              onChange={(event) => {
                const value = Number(event.target.value);
                setHlsHeight(value);
                const hls = hlsRef.current;
                if (hls) hls.currentLevel = levelFor(hls.levels, value);
              }}
              className={selectClass}
            >
              <option value={0}>Qualité auto</option>
              {heights.map((h) => (
                <option key={h} value={h}>
                  {h}p
                </option>
              ))}
            </select>
          </>
        ) : null}
        {canPip ? (
          <button
            type="button"
            onClick={togglePip}
            aria-label="Image dans l’image"
            className="chip px-4"
          >
            <PictureInPicture2 className="size-5" />
            <span className="max-sm:hidden">Mini-lecteur</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
