"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Gives each card the pointer position, relative to the card, in --x / --y. */
function placeLight(board: HTMLElement, p: { x: number; y: number }) {
  for (const card of Array.from(board.children) as HTMLElement[]) {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--x", `${p.x - r.left}px`);
    card.style.setProperty("--y", `${p.y - r.top}px`);
  }
}

/**
 * The list of team cards. With a mouse or pen, a soft light follows the pointer across the board
 * and lights the card edges near it (each card gets the pointer position in --x / --y, and the
 * board .is-lit). Nothing changes on touch screens.
 */
export default function TeamBoardFx({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const frame = useRef(0);
  const pointer = useRef<{ x: number; y: number } | null>(null);

  // Place the light where the pointer is: as it moves, and after a scroll (the cards move under it)
  useEffect(() => {
    const update = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        if (pointer.current && ref.current)
          placeLight(ref.current, pointer.current);
      });
    };
    const board = ref.current;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer.current = { x: e.clientX, y: e.clientY };
      board?.classList.add("is-lit");
      update();
    };
    const onLeave = () => {
      pointer.current = null;
      board?.classList.remove("is-lit");
    };
    const onScroll = () => pointer.current && update();
    board?.addEventListener("pointermove", onMove);
    board?.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      board?.removeEventListener("pointermove", onMove);
      board?.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  return (
    <ul ref={ref} className={className}>
      {children}
    </ul>
  );
}
