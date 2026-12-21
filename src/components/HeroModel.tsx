"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type Ref } from "react";
import HeroSketch from "./HeroSketch";
import { useTheme } from "./ThemeToggle";
import type { Destination, Hotspot, Mode, Phase, PlanMap, SceneHandle } from "./rlc/scene";

/*
 * The hero panel: a 3D model of the Rolex Learning Center at EPFL that builds itself, then turns
 * slowly. Drag to turn it; zoom with the buttons, a pinch, or the wheel once you have clicked into
 * it. Three modes: look inside (the roof lifts off), street view (walking round the campus at eye
 * level, with a plan that follows you) and the projection (a small neural network projected onto
 * the building). The button in the top corner puts it full screen. three.js loads after the page,
 * in its own chunk. Without WebGL the panel shows the line drawing instead (HeroSketch).
 *
 * Layout: on phones the buttons sit in a bar under the picture, so nothing covers the building;
 * from sm up they sit in the corners of the plate, like the captions.
 */

const vars = (v: Record<string, string | number>) => v as CSSProperties;

const STEPS: Phase[] = ["Setting out", "Floor slab", "Glazing", "Roof", "Landscape"];

/** A small square toggle with a mark that fills red when it is on, like a legend entry */
function Toggle({ on, onClick, long, short }: { on: boolean; onClick: () => void; long: string; short: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={long}
      onClick={onClick}
      className={`label flex h-10 shrink-0 items-center gap-2 border bg-paper/85 px-2 text-[10.5px] sm:px-2.5 backdrop-blur-[2px] transition-colors duration-300 sm:h-8 pointer-coarse:h-10 ${
        on ? "border-ink text-ink" : "border-rule hover:border-ink-2 hover:text-ink"
      }`}
    >
      <span
        aria-hidden="true"
        className={`size-[7px] shrink-0 border transition-colors duration-300 ${on ? "border-sail bg-sail" : "border-current"}`}
      />
      <span aria-hidden="true" className="sm:hidden">
        {short}
      </span>
      <span aria-hidden="true" className="hidden sm:inline">
        {long}
      </span>
    </button>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-10 shrink-0 place-items-center border border-rule bg-paper/85 text-ink-2 backdrop-blur-[2px] transition-colors duration-300 hover:border-ink-2 hover:text-ink sm:size-8 pointer-coarse:size-10"
    >
      {children}
    </button>
  );
}

const Plus = ({ minus = false }: { minus?: boolean }) => (
  <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.25">
    <path d={minus ? "M1 6h10" : "M1 6h10M6 1v10"} />
  </svg>
);

/** The walking buttons of the street view: hold one down to turn or to walk (a cross from sm up, a row on phones, left to right) */
const PAD = [
  {
    key: "arrowleft",
    label: "Turn left",
    d: "M9.5 10.5V7a3 3 0 0 0-3-3h-5M4.5 1 1.5 4l3 3",
    at: "col-start-1 row-start-2",
  },
  { key: "w", label: "Walk forward", d: "M6 10.5v-9M2.5 5 6 1.5 9.5 5", at: "col-start-2 row-start-1" },
  { key: "s", label: "Walk back", d: "M6 1.5v9M2.5 7 6 10.5 9.5 7", at: "col-start-2 row-start-3" },
  {
    key: "arrowright",
    label: "Turn right",
    d: "M2.5 10.5V7a3 3 0 0 1 3-3h5M7.5 1l3 3-3 3",
    at: "col-start-3 row-start-2",
  },
];

function WalkPad({ press, className }: { press: (key: string, down: boolean) => void; className: string }) {
  return (
    <div role="group" aria-label="Walk" className={className}>
      {PAD.map((b) => (
        <button
          key={b.key}
          type="button"
          aria-label={b.label}
          title={b.label}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            press(b.key, true);
          }}
          onPointerUp={() => press(b.key, false)}
          onPointerCancel={() => press(b.key, false)}
          onLostPointerCapture={() => press(b.key, false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              press(b.key, true);
            }
          }}
          onKeyUp={() => press(b.key, false)}
          onBlur={() => press(b.key, false)}
          onContextMenu={(e) => e.preventDefault()}
          className={`grid size-10 shrink-0 touch-none place-items-center border border-rule bg-paper/85 text-ink-2 backdrop-blur-[2px] transition-colors duration-300 select-none hover:border-ink-2 hover:text-ink active:border-ink active:text-ink sm:size-8 pointer-coarse:size-10 ${b.at}`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 12 12"
            className="size-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          >
            <path d={b.d} />
          </svg>
        </button>
      ))}
    </div>
  );
}

/** The plan's colours: the theme's paper, tinted */
const tint = (hex: string, k: number) => `color-mix(in srgb, ${hex} ${k}%, var(--color-paper))`;

/**
 * The places to go to, as a menu: a button that opens a list grouped by where they are (upwards
 * from sm up, where the plan sits at the bottom of the picture; downwards on phones).
 */
function GoTo({ places, here, onGo }: { places: Destination[]; here: string | null; onGo: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // A press anywhere else closes it
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [open]);
  const groups = [...new Set(places.map((p) => p.group))];
  return (
    <div
      ref={rootRef}
      data-own-keys
      className="relative border-b border-rule"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          buttonRef.current?.focus();
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`label flex h-8 w-full items-center justify-between gap-2 px-2 text-[10.5px] outline-offset-[-2px] transition-colors pointer-coarse:h-10 ${
          open ? "bg-ink text-paper" : "text-ink hover:text-sail-ink"
        }`}
      >
        Go to…
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className={`size-2.5 transition-transform duration-200 ${open ? "rotate-180 sm:rotate-0" : "sm:rotate-180"}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
        >
          <path d="M2 4.5 6 8.5l4-4" />
        </svg>
      </button>
      {open && (
        <div
          className="fade-in absolute top-full -right-px z-10 mt-px max-h-52 w-60 sm:max-h-[min(62vh,320px)] overflow-y-auto border border-ink bg-paper py-1.5 shadow-[0_6px_24px_rgb(0_0_0/0.12)] sm:top-auto sm:bottom-full sm:mt-0 sm:mb-px"
          style={vars({ "--delay": "0ms" })}
        >
          {groups.map((g) => (
            <div key={g} role="group" aria-labelledby={`goto-${g}`}>
              <p id={`goto-${g}`} className="label px-3 pt-2 pb-1 text-[9.5px] text-ink-2">
                {g}
              </p>
              {places
                .filter((p) => p.group === g)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-current={here === p.id ? "location" : undefined}
                    onClick={() => {
                      setOpen(false);
                      onGo(p.id);
                    }}
                    className="group flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-[13px] leading-snug text-ink outline-offset-[-2px] hover:bg-mist pointer-coarse:py-2.5"
                  >
                    <span
                      aria-hidden="true"
                      className={`size-[7px] shrink-0 border border-sail transition-colors ${
                        here === p.id ? "bg-sail" : "group-hover:bg-sail"
                      }`}
                    />
                    {p.label}
                  </button>
                ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** A small north-up plan of the campus for the street view. The scene keeps its view on you and turns your arrow. */
function Plan({
  map,
  places,
  svgRef,
  meRef,
  onGo,
  onWalk,
}: {
  map: PlanMap;
  places: Destination[];
  svgRef: Ref<SVGSVGElement>;
  meRef: Ref<SVGGElement>;
  onGo: (id: string) => void;
  onWalk: (u: number, v: number) => void;
}) {
  const thin = { vectorEffect: "non-scaling-stroke" } as const;
  // The place last chosen (from the list or a dot); walking off by a click on the plan forgets it
  const [here, setHere] = useState<string | null>(null);
  const go = (id: string) => {
    setHere(id);
    onGo(id);
  };
  return (
    <div className="relative w-28 border border-rule bg-paper/90 backdrop-blur-[2px] sm:w-36 lg:w-48">
      <GoTo places={places} here={here} onGo={go} />
      <svg
        ref={svgRef}
        viewBox={`0 0 ${map.window} ${map.window}`}
        role="img"
        aria-label="Plan of the campus, north up. Click it to walk there."
        className="block aspect-square w-full cursor-crosshair touch-none"
        onClick={(e) => {
          const ctm = e.currentTarget.getScreenCTM();
          if (!ctm) return;
          const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
          setHere(null);
          onWalk(q.x, q.y);
        }}
      >
        <path d={map.green} style={{ fill: tint("#5f8f4e", 20) }} />
        <path d={map.lake} style={{ fill: tint("#3d7ea6", 26) }} />
        <path d={map.squares} style={{ fill: tint("#7a7a7a", 12) }} />
        <path
          d={map.roads}
          fill="none"
          style={{ ...thin, stroke: tint("#7a7a7a", 40) }}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <path d={map.paths} fill="none" style={{ ...thin, stroke: tint("#7a7a7a", 28) }} strokeWidth={1} />
        <path
          d={map.rail}
          fill="none"
          style={{ ...thin, stroke: "var(--color-ink-2)" }}
          strokeWidth={1}
          strokeDasharray="3 2"
        />
        <path d={map.houses} style={{ fill: tint("#5e5e5e", 30) }} />
        <path d={map.blocks} style={{ fill: tint("#5e5e5e", 45) }} />
        <path d={map.building} fillRule="evenodd" style={{ fill: "var(--color-sail)" }} />
        {/* The places to go to: a click on one goes there */}
        {places.map((p) => (
          <circle
            key={p.id}
            cx={-p.eye[0]}
            cy={-p.eye[1]}
            r={9}
            className="cursor-pointer"
            style={{
              ...thin,
              fill: here === p.id ? "var(--color-ink)" : "var(--color-paper)",
              stroke: "var(--color-ink)",
            }}
            strokeWidth={1.25}
            onClick={(e) => {
              e.stopPropagation();
              go(p.id);
            }}
          >
            <title>{p.label}</title>
          </circle>
        ))}
        <g ref={meRef} style={{ pointerEvents: "none" }}>
          <circle r={34} style={{ fill: "var(--color-sail)", opacity: 0.12 }} />
          <path
            d="M0 -20 L13 15 L0 8 L-13 15Z"
            style={{ ...thin, fill: "var(--color-ink)", stroke: "var(--color-paper)" }}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        </g>
      </svg>
      <span
        aria-hidden="true"
        className="label pointer-events-none absolute top-10 left-1.5 text-[9px] text-ink-2 pointer-coarse:top-12"
      >
        N ↑
      </span>
    </div>
  );
}

// Phones and tablets get a picture of the model first: the model (three.js, the page's largest
// download, and heavy work for a phone) loads when it is tapped. Wide screens load it straight away.
const WIDE = "(min-width: 1024px)";
function subscribeWide(notify: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", notify);
  return () => mq.removeEventListener("change", notify);
}

export default function HeroModel() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneHandle | null>(null);
  const markerRefs = useRef(new Map<string, HTMLButtonElement>());
  const planRef = useRef<SVGSVGElement>(null);
  const meRef = useRef<SVGGElement>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hintsShown = useRef(0);
  const theme = useTheme();
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const [phase, setPhase] = useState<Phase | null>(null);
  const [turned, setTurned] = useState(false);
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [mode, setMode] = useState<Mode>("orbit");
  const [lens, setLens] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [hint, setHint] = useState(false);
  const [place, setPlace] = useState<string | null>(null);
  // Full screen: the browser's ("api"), or the page's own where there is none, as on iPhones ("css")
  const [full, setFull] = useState<"off" | "api" | "css">("off");
  // The plan and the places to go to, from the scene's chunk (built the first time the street view needs them)
  const [nav, setNav] = useState<{ plan: () => PlanMap; places: () => Destination[] } | null>(null);

  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => false);
  const [tapped, setTapped] = useState(false);
  const armed = wide || tapped;

  // Load three.js and build the scene
  useEffect(() => {
    if (!armed) return;
    let gone = false;
    const canvas = canvasRef.current;
    import("./rlc/scene")
      .then(({ createScene, HOTSPOTS, getPlanMap, getDestinations }) => {
        if (gone || !canvas) return;
        setHotspots(HOTSPOTS);
        setNav({ plan: getPlanMap, places: getDestinations });
        sceneRef.current = createScene({
          canvas,
          panel: panelRef.current,
          theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onReady: () => setStatus("ready"),
          onPhase: setPhase,
          onInteract: () => setTurned(true),
          onState: (s) => {
            setMode(s.mode);
            if (s.mode !== "inside") setPlace(null); // however it was left (button, Esc, reset), forget the place
            setLens(s.lens);
            setEngaged(s.engaged);
          },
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

  // Full screen: follow the browser (Esc, or its own controls, can end it)
  useEffect(() => {
    const sync = () =>
      setFull((f) => (document.fullscreenElement === panelRef.current ? "api" : f === "api" ? "off" : f));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  // The page's own full screen: Esc leaves it, and the page under it does not scroll
  useEffect(() => {
    if (full !== "css") return;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull("off");
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [full]);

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

  // The hotspots belong to "Look inside"; leaving it takes them away. The scene moves them every frame.
  const ready = status === "ready";
  const showMarkers = ready && mode === "inside";
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const list = showMarkers
      ? hotspots.flatMap((h) => {
          const el = markerRefs.current.get(h.id);
          return el ? [{ el, x: h.x, z: h.z }] : [];
        })
      : [];
    // After the labels and the note have changed, so the scene measures them again
    const clear = [...(panelRef.current?.querySelectorAll<HTMLElement>("[data-keep-clear]") ?? [])];
    scene.setMarkers(list, clear);
  }, [showMarkers, hotspots, lens, place, mode]);

  // The street view's plan: the scene keeps it centred on you, and turns your arrow, while it is shown
  const walking = ready && mode === "street" && nav !== null;
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !walking) return;
    scene.setPlan(planRef.current, meRef.current);
    return () => {
      scene.setPlan(null, null);
      for (const b of PAD) scene.press(b.key, false); // a button held down as the view changed
    };
  }, [walking]);

  if (!armed)
    return (
      <div className="relative -mx-5 border-y border-rule sm:-mx-8 lg:hidden">
        <button
          type="button"
          onClick={() => setTapped(true)}
          className="group relative block aspect-[16/9] w-full overflow-hidden bg-mist"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
          <img
            src="/home-scene.jpg"
            alt="The Rolex Learning Center at EPFL, with the SAIL logo above it, as a 3D model"
            width={960}
            height={540}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
          />
          <span className="label absolute bottom-3 left-3 flex min-h-11 items-center gap-2 bg-paper/95 px-3 text-[11px] text-ink shadow-sm">
            <span aria-hidden="true" className="checker shrink-0" />
            Explore the campus in 3D
            <span aria-hidden="true" className="text-sail-ink">
              →
            </span>
          </span>
        </button>
      </div>
    );
  if (status === "fallback") return <HeroSketch />;

  const step = phase ? STEPS.indexOf(phase) : -1;
  const building = phase !== null && phase !== "Complete";
  const spot = showMarkers && place ? hotspots.find((h) => h.id === place) : undefined;

  const toggleMode = (m: Mode) => {
    setPlace(null);
    sceneRef.current?.setMode(mode === m ? "orbit" : m);
  };
  const toggleFull = () => {
    const panel = panelRef.current;
    if (!panel) return;
    if (full === "api") void document.exitFullscreen();
    else if (full === "css") setFull("off");
    else if (document.fullscreenEnabled && panel.requestFullscreen)
      panel.requestFullscreen().catch(() => setFull("css"));
    else setFull("css");
  };
  const isFull = full !== "off";
  const visit = (id: string) => {
    setPlace(id);
    sceneRef.current?.flyTo(id);
  };

  // A short note for the current mode: what you are looking at, and how to move
  let note: { head: ReactNode; text: ReactNode } | null = null;
  if (spot)
    note = {
      head: spot.label,
      text: spot.note,
    };
  else if (lens)
    note = {
      head: <span className="text-sail-ink">Projection</span>,
      text: "A toy neural network’s activations, projected onto the building. As it settles, the circuit we can read lights up: the SAIL logo, in the sky.",
    };
  else if (mode === "street")
    note = {
      head: "Street view",
      text: (
        <>
          Walk round the campus.{" "}
          <span className="pointer-coarse:hidden">
            Drag to look round. Click the ground or the plan to walk there, or use the arrow keys.
          </span>
          <span className="hidden pointer-coarse:inline">
            Swipe to look round; tap the ground or the plan to walk there.
          </span>
        </>
      ),
    };
  else if (mode === "inside")
    note = {
      head: "Look inside",
      text: (
        <>
          The roof lifted off. Pick a place to fly to it
          <span className="pointer-coarse:hidden">, or double-click the floor to walk there</span>.
        </>
      ),
    };

  const shown = ready ? "fade-in" : "invisible";

  return (
    <div
      ref={panelRef}
      className={`relative -mx-5 border-y border-rule sm:-mx-8 lg:mr-[calc(-1*max(2rem,(100vw-1200px)/2+2rem))] lg:ml-0 lg:flex lg:flex-col lg:border-y-0 lg:border-l ${
        isFull ? "fixed! inset-0 z-[100] m-0! flex flex-col border-0! bg-paper" : ""
      }`}
    >
      <div
        className={`relative aspect-[5/4] touch-pan-y overflow-hidden bg-mist sm:aspect-[16/9] lg:aspect-auto lg:flex-1 ${
          isFull ? "aspect-auto! min-h-0 flex-1" : ""
        }`}
      >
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

        {/* Ruler ticks round the edge of the plate */}
        {[1, 2, 3, 4, 5].map((k) => (
          <span key={`t${k}`} aria-hidden="true">
            <span
              className="draw-in-y pointer-events-none absolute top-0 h-2.5 w-px bg-ink-2/50"
              style={{ left: `${(k * 100) / 6}%`, ...vars({ "--delay": `${300 + k * 60}ms` }) }}
            />
            <span
              className="draw-in-y pointer-events-none absolute bottom-0 h-2.5 w-px origin-bottom bg-ink-2/50"
              style={{ left: `${(k * 100) / 6}%`, ...vars({ "--delay": `${300 + k * 60}ms` }) }}
            />
          </span>
        ))}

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

        {/* Hotspots: placed by the scene every frame (it writes their transform and data-state) */}
        <div
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
            showMarkers ? "opacity-100" : "opacity-0"
          }`}
        >
          {hotspots.map((h) => (
            <button
              key={h.id}
              ref={(node) => {
                if (node) markerRefs.current.set(h.id, node);
                else markerRefs.current.delete(h.id);
              }}
              type="button"
              data-state="off"
              onClick={() => visit(h.id)}
              className="group pointer-events-auto absolute top-0 left-0 -mt-3 -ml-3 grid size-6 place-items-center focus-visible:outline-offset-0 data-[state=off]:invisible pointer-coarse:-mt-5 pointer-coarse:-ml-5 pointer-coarse:size-10"
            >
              <span
                aria-hidden="true"
                className={`size-2 bg-sail ring-[1.5px] ring-paper transition-transform duration-300 group-hover:scale-125 ${
                  place === h.id ? "scale-150" : ""
                }`}
              />
              <span
                data-label
                className="label absolute top-[calc(50%-9px)] left-[calc(50%+10px)] border-l border-sail bg-paper/90 px-1.5 py-[3px] text-left text-[10px] leading-[12px] whitespace-nowrap text-ink transition-opacity duration-300 group-data-[side=l]:right-[calc(50%+10px)] group-data-[side=l]:left-auto group-data-[side=l]:border-r group-data-[side=l]:border-l-0 group-data-[side=l]:text-right [[data-state=dot]:not(:hover):not(:focus-visible)>&]:opacity-0"
              >
                {h.label}
              </span>
            </button>
          ))}
        </div>

        {/* Plate captions, as on a Swiss poster */}
        <span
          data-keep-clear
          className="fade-in label pointer-events-none absolute top-4 left-3 max-w-[calc(100%-128px)] bg-paper/75 px-2 py-0.5 text-[10.5px] leading-relaxed backdrop-blur-[2px]"
          style={vars({ "--delay": "900ms" })}
        >
          Fig. 1 — Rolex Learning Center<span className="hidden sm:inline">, EPFL</span>
          <span className="hidden font-medium text-ink-2/80 tabular-nums sm:block">Lausanne · 46.519° N, 6.567° E</span>
        </span>
        <button
          type="button"
          data-keep-clear
          aria-label="Reset view"
          title="Reset view"
          onClick={() => {
            setPlace(null);
            sceneRef.current?.resetView();
          }}
          className="absolute top-2 right-2 grid size-10 place-items-center text-ink-2 transition-colors duration-300 hover:text-sail-ink"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="sk-target size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          >
            <circle cx="12" cy="12" r="6.5" pathLength={1} />
            <path d="M12 1v22M1 12h22" pathLength={1} />
          </svg>
        </button>

        <button
          type="button"
          data-keep-clear
          aria-label={isFull ? "Exit full screen" : "Full screen"}
          aria-pressed={isFull}
          title={isFull ? "Exit full screen (Esc)" : "Full screen"}
          onClick={toggleFull}
          className={`absolute top-2 right-12 grid size-10 place-items-center text-ink-2 transition-colors duration-300 hover:text-sail-ink ${shown}`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          >
            <path
              d={
                isFull
                  ? "M5.5 1v4.5H1M10.5 1v4.5H15M15 10.5h-4.5V15M1 10.5h4.5V15"
                  : "M1 5.5V1h4.5M10.5 1H15v4.5M15 10.5V15h-4.5M5.5 15H1v-4.5"
              }
            />
          </svg>
        </button>

        {hint && (
          <span className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center px-5">
            <span className="fade-in label border border-rule bg-paper/90 px-3 py-2 text-center text-[10.5px] text-ink">
              To zoom, click the model first, or pinch
            </span>
          </span>
        )}

        <span
          data-keep-clear
          className="absolute right-3 bottom-3 flex items-center gap-4 bg-paper/80 px-2 backdrop-blur-[2px]"
        >
          {/* While it builds: the current step and a red progress rule. Then the architects. */}
          <span className="label hidden text-[10.5px] tabular-nums sm:inline" aria-live="polite">
            {building ? (
              <span key={phase} className="fade-in inline-flex items-center gap-2" style={vars({ "--delay": "0ms" })}>
                <span className="text-sail-ink">
                  {String(step + 1).padStart(2, "0")}/{String(STEPS.length).padStart(2, "0")}
                </span>
                {phase}
              </span>
            ) : phase === "Complete" ? (
              <span key="done" className="fade-in" style={vars({ "--delay": "0ms" })}>
                {engaged ? (
                  <span className="hidden pointer-fine:inline">Scroll to zoom · Esc to stop</span>
                ) : (
                  !turned && <span className="hidden pointer-fine:inline">Drag to turn · Double-click to walk · </span>
                )}
                <span className={engaged ? "pointer-fine:hidden" : ""}>SANAA, 2010</span>
              </span>
            ) : null}
          </span>
          <button
            type="button"
            onClick={() => {
              setPhase(null);
              setPlace(null);
              sceneRef.current?.replay();
            }}
            className="fade-in label -my-2 py-3 text-[10.5px] text-sail-ink transition-colors hover:text-sail-dark"
            style={vars({ "--delay": "1100ms" })}
          >
            Rebuild ↻
          </button>
        </span>
        {walking && nav && (
          <div
            data-keep-clear
            className="fade-in absolute top-14 right-3 flex items-end gap-2 sm:top-auto sm:bottom-12"
            style={vars({ "--delay": "0ms" })}
          >
            <WalkPad
              press={(k, down) => sceneRef.current?.press(k, down)}
              className="hidden grid-cols-3 grid-rows-3 gap-1 sm:grid"
            />
            <Plan
              map={nav.plan()}
              places={nav.places()}
              svgRef={planRef}
              meRef={meRef}
              onGo={(id) => sceneRef.current?.goTo(id)}
              onWalk={(u, v) => sceneRef.current?.walkTo(-u, -v)}
            />
          </div>
        )}

        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[3px] bg-sail transition-[width,opacity] duration-700 ease-[cubic-bezier(0.2,0.75,0.2,1)]"
          style={{
            width: building ? `${((step + 1) / STEPS.length) * 100}%` : phase === "Complete" ? "100%" : "0%",
            opacity: phase === "Complete" ? 0 : 1,
          }}
        />
      </div>

      {/* Controls: a bar under the picture on phones; in the corners of the plate from sm up */}
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2.5 border-t border-rule bg-paper px-4 py-2.5 sm:contents">
        <div
          data-keep-clear
          role="group"
          aria-label="View"
          className={`flex gap-1.5 sm:absolute sm:bottom-4 sm:left-4 sm:flex-col sm:items-start sm:gap-1 ${shown}`}
        >
          <Toggle on={mode === "inside"} onClick={() => toggleMode("inside")} long="Look inside" short="Inside" />
          <Toggle on={mode === "street"} onClick={() => toggleMode("street")} long="Street view" short="Street" />
          <Toggle
            on={lens}
            onClick={() => {
              setPlace(null);
              sceneRef.current?.setLensOn(!lens);
            }}
            long="Projection"
            short="Projection"
          />
        </div>
        <div
          data-keep-clear
          role="group"
          aria-label="Zoom"
          className={`ml-auto flex gap-1.5 sm:absolute sm:top-14 sm:right-3 sm:flex-col sm:gap-1 ${shown}`}
        >
          <IconButton label="Zoom in" onClick={() => sceneRef.current?.zoomBy(1.4)}>
            <Plus />
          </IconButton>
          <IconButton label="Zoom out" onClick={() => sceneRef.current?.zoomBy(1 / 1.4)}>
            <Plus minus />
          </IconButton>
        </div>
        {walking && (
          <WalkPad
            press={(k, down) => sceneRef.current?.press(k, down)}
            className="flex w-full justify-center gap-1.5 sm:hidden"
          />
        )}
        <p
          data-keep-clear
          aria-live="polite"
          className="w-full text-[13px] leading-snug text-ink-2 empty:hidden sm:pointer-events-none sm:absolute sm:top-[64px] sm:left-3 sm:w-auto sm:max-w-[min(290px,calc(100%-96px))] sm:border-l-2 sm:border-sail sm:bg-paper/85 sm:py-1.5 sm:pr-3 sm:pl-3 sm:text-[12.5px] sm:backdrop-blur-[2px]"
        >
          {note && (
            <span key={`${mode}-${lens}-${place}`} className="fade-in block" style={vars({ "--delay": "0ms" })}>
              <span className="label block text-[10.5px] text-ink">{note.head}</span>
              <span className="mt-0.5 block">{note.text}</span>
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
