"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import HeroSketch from "./HeroSketch";
import { useTheme } from "./ThemeToggle";
import type { Phase, SceneHandle } from "./rlc/scene";

/*
 * The hero panel: a 3D model of the Rolex Learning Center at EPFL that builds itself, with the SAIL
 * logo projected above it, then turns slowly. Nothing is written over it: drag to turn it, and zoom
 * with a pinch or the wheel once you have clicked into it. three.js loads after the page, in its own
 * chunk. Without WebGL the panel shows the line drawing instead (HeroSketch).
 *
 * Phones and tablets get a picture of the model first: the model (the page's largest download, and
 * heavy work for a phone) loads when the picture is tapped. Wide screens load it straight away.
 * Below lg the panel fills the rest of the first screen under the hero text.
 */

const vars = (v: Record<string, string | number>) => v as CSSProperties;

const STEPS: Phase[] = ["Setting out", "Floor slab", "Glazing", "Roof", "Landscape"];

const WIDE = "(min-width: 1024px)";
function subscribeWide(notify: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", notify);
  return () => mq.removeEventListener("change", notify);
}

/** Below lg the panel takes the space left on the first screen; from lg it fills the hero's right column */
const PANEL =
  "relative -mx-5 flex min-h-36 flex-1 flex-col border-y border-rule sm:-mx-8 lg:mr-[calc(-1*max(2rem,(100vw-1200px)/2+2rem))] lg:ml-0 lg:border-y-0 lg:border-l";

export default function HeroModel() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneHandle | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hintsShown = useRef(0);
  const theme = useTheme();
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const [phase, setPhase] = useState<Phase | null>(null);
  const [hint, setHint] = useState(false);

  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => false);
  const [tapped, setTapped] = useState(false);
  const armed = wide || tapped;

  // Load three.js and build the scene
  useEffect(() => {
    if (!armed) return;
    let gone = false;
    const canvas = canvasRef.current;
    import("./rlc/scene")
      .then(({ createScene }) => {
        if (gone || !canvas) return;
        sceneRef.current = createScene({
          canvas,
          panel: panelRef.current,
          theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          walkOnDoubleClick: false,
          onReady: () => setStatus("ready"),
          onPhase: setPhase,
          // The wheel was turned over the model: say how to zoom (a few times at most)
          onHint: () => {
            if (hintsShown.current >= 2 && !hintTimer.current) return;
            if (!hintTimer.current) hintsShown.current++;
            setHint(true);
            clearTimeout(hintTimer.current);
            hintTimer.current = setTimeout(() => {
              hintTimer.current = undefined;
              setHint(false);
            }, 1800);
          },
        });
        // In development, expose the scene for testing from the console
        if (process.env.NODE_ENV !== "production")
          (window as unknown as { __rlc?: SceneHandle }).__rlc = sceneRef.current;
      })
      .catch(() => {
        if (!gone) setStatus("fallback"); // no WebGL, or the chunk failed to load
      });
    return () => {
      gone = true;
      clearTimeout(hintTimer.current);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [armed]);

  // Day in the light theme, night in the dark one
  useEffect(() => {
    if (theme) sceneRef.current?.setTheme(theme);
  }, [theme]);

  // Only animate while the panel is on screen and the tab is visible
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    let inView = true;
    const sync = () => sceneRef.current?.setActive(inView && !document.hidden);
    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        sync();
      },
      { rootMargin: "80px" },
    );
    io.observe(panel);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [armed]);

  if (!armed)
    return (
      <div className={`${PANEL} lg:hidden`}>
        <button
          type="button"
          onClick={() => setTapped(true)}
          className="group relative block w-full flex-1 overflow-hidden bg-mist"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
          <img
            src="/home-scene.jpg"
            alt="The Rolex Learning Center at EPFL, with the SAIL logo above it, as a 3D model"
            width={960}
            height={540}
            decoding="async"
            className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
          />
          <span className="label absolute bottom-3 left-3 flex min-h-11 items-center gap-2 bg-paper/95 px-3 text-[11px] text-ink shadow-sm">
            <span aria-hidden="true" className="checker shrink-0" />
            Explore in 3D
            <span aria-hidden="true" className="text-sail-ink">
              →
            </span>
          </span>
        </button>
      </div>
    );
  if (status === "fallback") return <HeroSketch />;

  const ready = status === "ready";
  const step = phase ? STEPS.indexOf(phase) : -1;
  const building = phase !== null && phase !== "Complete";

  return (
    <div ref={panelRef} className={PANEL}>
      <div className="relative min-h-0 flex-1 touch-pan-y overflow-hidden bg-mist">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="application"
          aria-roledescription="3D model"
          aria-label="Rolex Learning Center at EPFL, built tile by tile, then turning slowly. Drag or use the arrow keys to turn it; plus and minus zoom."
          className={`absolute inset-0 size-full touch-pan-y transition-opacity duration-1000 focus-visible:outline-offset-[-3px] ${
            ready ? "opacity-100" : "opacity-0"
          }`}
        />

        {status === "loading" && (
          <span
            className="fade-in label absolute inset-0 grid place-items-center text-[10.5px]"
            style={vars({ "--delay": "400ms" })}
          >
            <span className="flex items-center gap-3">
              <span className="pulse-dot" />
              Loading the model
            </span>
          </span>
        )}

        {hint && (
          <span className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center px-5">
            <span className="fade-in label border border-rule bg-paper/90 px-3 py-2 text-center text-[10.5px] text-ink">
              To zoom, click the model first, or pinch
            </span>
          </span>
        )}

        {/* While it builds: a red rule along the bottom that grows with each step, then fades */}
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[3px] bg-sail transition-[width,opacity] duration-700 ease-[cubic-bezier(0.2,0.75,0.2,1)]"
          style={{
            width: building ? `${((step + 1) / STEPS.length) * 100}%` : phase === "Complete" ? "100%" : "0%",
            opacity: phase === "Complete" ? 0 : 1,
          }}
        />
      </div>
    </div>
  );
}
