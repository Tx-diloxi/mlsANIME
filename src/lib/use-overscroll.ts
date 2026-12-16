import { useEffect, type RefObject } from "react";

/** Résistance progressive (formule d'Apple) : plus on tire, moins le contenu suit. */
function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  const sign = Math.sign(overshoot);
  const d = Math.abs(overshoot);
  return (sign * (d * dimension * constant)) / (dimension + constant * d);
}

/**
 * Effet ressort en haut et en bas de la page, comme le défilement iOS : au-delà du bord, le contenu
 * suit le doigt (ou le trackpad) avec une résistance croissante, puis revient en rebondissant.
 */
export function useOverscroll(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raw = 0; // dépassement brut, positif au-dessus du haut, négatif sous le bas
    let pos = 0; // décalage affiché
    let vel = 0;
    let holding = false;
    let frame = 0;
    let idle = 0;
    let touchY = 0;
    let lastY = 0;
    let lastT = 0;

    const atTop = () => window.scrollY <= 0;
    const atBottom = () =>
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;

    const paint = () => {
      const el = ref.current;
      if (!el) return;
      el.style.transform = Math.abs(pos) < 0.05 && !holding ? "" : `translate3d(0, ${pos}px, 0)`;
    };

    // Ressort amorti (≈ 0,8) : repart de la position et de la vitesse courantes, donc interruptible.
    const step = (last: number) => (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.032);
      const k = 260;
      const c = 2 * Math.sqrt(k) * 0.9;
      vel += (-k * pos - c * vel) * dt;
      pos += vel * dt;
      if (Math.abs(pos) < 0.05 && Math.abs(vel) < 0.5) {
        pos = 0;
        vel = 0;
        raw = 0;
        paint();
        frame = 0;
        return;
      }
      paint();
      frame = requestAnimationFrame(step(now));
    };
    const release = () => {
      holding = false;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(step(performance.now()));
    };
    const grab = () => {
      holding = true;
      cancelAnimationFrame(frame);
      frame = 0;
      vel = 0;
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      const dy = Math.max(-40, Math.min(40, e.deltaY));
      if (raw === 0) {
        if (atTop() && dy < 0) raw = -dy;
        else if (atBottom() && dy > 0) raw = -dy;
        else return;
      } else {
        const next = raw - dy;
        raw = Math.sign(next) === Math.sign(raw) ? next : 0;
      }
      if (raw === 0) {
        release();
        return;
      }
      e.preventDefault();
      grab();
      pos = rubberband(raw, 300) / 3;
      paint();
      window.clearTimeout(idle);
      idle = window.setTimeout(release, 70);
    };

    const onTouchStart = (e: TouchEvent) => {
      touchY = lastY = e.touches[0].clientY;
      lastT = performance.now();
      if (frame) grab();
    };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0].clientY;
      const dy = y - touchY;
      if (raw === 0 && !((atTop() && dy > 0) || (atBottom() && dy < 0))) return;
      if (raw === 0) touchY = y - 0; // le décalage part du point où on a franchi le bord
      raw = y - touchY;
      if (raw === 0) return;
      if (e.cancelable) e.preventDefault();
      grab();
      pos = rubberband(raw, 300) / 3;
      const now = performance.now();
      vel = (((y - lastY) / Math.max(now - lastT, 1)) * 1000 * 0.4) / 3;
      lastY = y;
      lastT = now;
      paint();
    };
    const onTouchEnd = () => {
      if (raw !== 0 || pos !== 0) release();
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.clearTimeout(idle);
      cancelAnimationFrame(frame);
    };
  }, [ref, enabled]);
}
