"use client";

import { useState, type CSSProperties } from "react";
import { sketch } from "./rlc-drawing";

/*
 * The hero panel: an architect's sketch of the Rolex Learning Center at EPFL, drawn
 * stroke by stroke on a Swiss grid. The ground line is SAIL red, with a signal running
 * along it; a small figure walks under the arches. "Redraw" plays the drawing again.
 */

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** A set of strokes that draw in one after the other. */
function Strokes({
  d,
  delay,
  step = 0,
  dur = 1200,
  width,
  className = "",
}: {
  d: readonly string[];
  delay: number;
  step?: number;
  dur?: number;
  width: number;
  className?: string;
}) {
  return (
    <>
      {d.map((path, i) => (
        <path
          key={i}
          d={path}
          pathLength={1}
          strokeWidth={width}
          className={`sk ${className}`}
          style={vars({ "--delay": `${delay + i * step}ms`, "--dur": `${dur}ms` })}
        />
      ))}
    </>
  );
}

function Person({ lines, head, delay }: { lines: readonly string[]; head: readonly number[]; delay?: number }) {
  return (
    <g className={delay !== undefined ? "sk-fade" : undefined} style={vars({ "--delay": `${delay ?? 0}ms` })}>
      {lines.map((l, i) => (
        <path key={i} d={l} className="fill-none stroke-ink" strokeWidth={1.1} strokeLinecap="round" />
      ))}
      <circle cx={head[0]} cy={head[1]} r={head[2]} className="fill-ink" />
    </g>
  );
}

export default function HeroSketch() {
  const [run, setRun] = useState(0);
  const g = sketch.ground;
  const walker = sketch.people[0];

  return (
    <div className="relative -mx-5 aspect-[5/4] overflow-hidden border-y border-rule bg-mist sm:-mx-8 sm:aspect-[16/9] lg:mr-[calc(-1*max(2rem,(100vw-1200px)/2+2rem))] lg:ml-0 lg:aspect-auto lg:border-y-0 lg:border-l">
      {/* The Swiss grid */}
      {[1, 2, 3, 4, 5].map((k) => (
        <span
          key={`v${k}`}
          aria-hidden="true"
          className="draw-in-y absolute inset-y-0 w-px bg-rule/60"
          style={{ left: `${(k * 100) / 6}%`, ...vars({ "--delay": `${k * 60}ms` }) }}
        />
      ))}
      {[1, 2, 3].map((k) => (
        <span
          key={`h${k}`}
          aria-hidden="true"
          className="draw-in-x absolute inset-x-0 h-px bg-rule/60"
          style={{ top: `${k * 25}%`, ...vars({ "--delay": `${200 + k * 60}ms` }) }}
        />
      ))}

      <svg
        key={run}
        viewBox={sketch.viewBox}
        role="img"
        aria-label="Sketch of the Rolex Learning Center at EPFL, with the Alps behind"
        className="absolute top-[54%] left-0 w-full -translate-y-1/2 overflow-visible px-2 sm:px-4"
      >
        <g className="text-ink-2/25">
          <Strokes d={sketch.alpsFar} delay={200} dur={2600} width={0.9} />
        </g>
        <g className="text-ink-2/50">
          <Strokes d={sketch.alps} delay={450} dur={2600} width={1} />
        </g>

        <g className="text-ink-2/55">
          <Strokes d={sketch.contours} delay={2300} step={70} dur={1500} width={0.5} />
        </g>
        <g className="text-ink-2">
          <Strokes d={sketch.mullions} delay={1700} step={14} dur={450} width={0.55} />
          <Strokes d={sketch.patioWalls} delay={3100} step={8} dur={500} width={0.5} />
        </g>
        <g className="text-ink">
          <Strokes d={sketch.outline} delay={800} step={180} dur={1500} width={1.15} />
          <Strokes d={sketch.floor} delay={1100} step={200} dur={1400} width={1.15} />
          <Strokes d={sketch.corners} delay={1500} step={120} dur={400} width={1.15} />
          <Strokes d={sketch.patios} delay={2700} step={110} dur={700} width={1.05} />
          <Strokes d={sketch.trees} delay={2900} step={150} dur={900} width={0.9} />
        </g>

        {/* The ground: SAIL red, with a signal running along it */}
        <path
          d={sketch.ground_[0]}
          pathLength={1}
          strokeWidth={2}
          className="sk text-sail"
          style={vars({ "--delay": "500ms", "--dur": "1600ms" })}
        />
        <rect x={-3} y={g - 3} width={6} height={6} className="sk-signal fill-sail" />

        {/* People for scale, and one walking under the arches */}
        {sketch.people.slice(1).map((p, i) => (
          <Person key={i} lines={p.lines} head={p.head} delay={3300 + i * 120} />
        ))}
        <g className="sk-walker">
          <Person lines={walker.lines} head={walker.head} />
        </g>
      </svg>

      {/* Plate captions, as on a Swiss poster */}
      <span
        className="fade-in label absolute top-5 left-5 max-w-[60%] text-[10.5px]"
        style={vars({ "--delay": "900ms" })}
      >
        Fig. 1 — Rolex Learning Center, EPFL
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="sk-target absolute top-4 right-4 size-6 text-ink-2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
      >
        <circle cx="12" cy="12" r="6.5" pathLength={1} />
        <path d="M12 1v22M1 12h22" pathLength={1} />
      </svg>
      <span
        className="fade-in label absolute bottom-5 left-5 text-[10.5px] leading-relaxed tabular-nums"
        style={vars({ "--delay": "1000ms" })}
      >
        EPFL, Lausanne
        <br />
        46.519° N, 6.567° E
      </span>
      <span className="fade-in absolute right-5 bottom-4 flex items-center gap-4" style={vars({ "--delay": "1100ms" })}>
        <span className="label hidden text-[10.5px] sm:inline">SANAA, 2010</span>
        <button
          type="button"
          onClick={() => setRun((r) => r + 1)}
          className="label -my-2 py-2 text-[10.5px] text-sail-ink transition-colors hover:text-sail-dark"
        >
          Redraw ↻
        </button>
      </span>
    </div>
  );
}
