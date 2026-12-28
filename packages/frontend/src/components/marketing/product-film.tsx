'use client';
import * as React from 'react';
import { Play } from 'lucide-react';
import { PRODUCT_FILM } from '@/components/marketing/product-film.constants';

/**
 * Home page product video. A silent loop plays only while it is on screen (nothing is downloaded before it scrolls
 * into view, and under reduced motion it stays on its poster); "Play with sound" swaps in the narrated cut with
 * controls and captions. The 16:9 box is reserved up front so nothing shifts.
 */
export function ProductFilm() {
  const loopRef = React.useRef<HTMLVideoElement>(null);
  const fullRef = React.useRef<HTMLVideoElement>(null);
  const [full, setFull] = React.useState(false);
  const [near, setNear] = React.useState(false);

  React.useEffect(() => {
    const el = loopRef.current;
    if (!el || full) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setNear(true);
      if (still) return;
      if (e.isIntersecting) el.play().catch(() => {});
      else el.pause();
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [full]);

  React.useEffect(() => {
    if (full) fullRef.current?.play().catch(() => {});
  }, [full]);

  return (
    <div className="relative mx-auto mt-12 aspect-video max-w-[1024px] overflow-hidden rounded-lg bg-primary shadow-product">
      {full ? (
        // a separate element (key) with its own src: swapping <source> children on the loop's element would not reload it
        <video key="full" ref={fullRef} src={PRODUCT_FILM.full} className="h-full w-full" controls playsInline preload="auto" width={1280} height={720} poster={PRODUCT_FILM.poster} aria-label={PRODUCT_FILM.label}>
          <track kind="captions" src={PRODUCT_FILM.captions} srcLang="en" label="English" default />
        </video>
      ) : (
        <>
          <video key="loop" ref={loopRef} className="h-full w-full" muted loop playsInline preload="none" width={1280} height={720} poster={PRODUCT_FILM.poster} aria-label={PRODUCT_FILM.label}>
            {near && <source src={PRODUCT_FILM.loop} type="video/mp4" />}
          </video>
          <button type="button" onClick={() => setFull(true)}
            className="absolute bottom-4 left-4 inline-flex h-11 items-center gap-2 rounded-full bg-background px-5 text-body-strong text-foreground transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:bottom-6 sm:left-6">
            <Play className="h-4 w-4 fill-current" aria-hidden />Play with sound · 28 s
          </button>
        </>
      )}
    </div>
  );
}
