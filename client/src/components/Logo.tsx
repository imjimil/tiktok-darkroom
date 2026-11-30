// The mark: two slides of a slideshow, circled in grease pencil the way
// photographers mark the frames worth keeping on a contact sheet.
// The loop is generated (pressure-tapered, a little off-round) so it reads
// as a hand, not a compass.

import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const LOOP = "M37.3 13.6L36.2 12.4L34.9 11.3L33.5 10.3L31.9 9.5L30.1 8.8L28.3 8.4L26.5 8.3L24.6 8.4L22.7 8.7L21 9.1L19.2 9.7L17.6 10.5L16.1 11.3L14.6 12.3L13.3 13.3L12.1 14.4L10.9 15.7L9.9 16.9L9 18.3L8.3 19.7L7.7 21.2L7.3 22.8L7.1 24.3L7.1 25.9L7.3 27.5L7.7 29L8.3 30.4L9 31.7L9.9 33L11 34.1L12.1 35.1L13.3 36L14.6 36.8L15.9 37.5L17.3 38.2L18.8 38.7L20.4 39.1L22 39.5L23.6 39.6L25.4 39.7L27.1 39.6L28.9 39.3L30.7 38.8L32.4 38.2L34 37.3L35.5 36.3L36.9 35.2L38.2 33.9L39.3 32.5L40.2 31L41 29.5L41.6 27.9L42.1 26.3L42.4 24.6L42.5 23L42.5 21.3L42.3 19.6L41.7 17.9L41.1 16.3L40.3 14.8L39.2 13.3L38 12L36.6 10.8L35 9.9L33.3 9.1L31.5 8.5L29.6 8L27.7 7.8L25.8 7.8L23.9 7.9L22 8.2L20.1 8.6A0.4 0.4 0 0 1 20.2 9.3L22.1 9.1L23.9 8.9L25.8 8.9L27.6 9.1L29.3 9.4L31 9.9L32.6 10.6L34.1 11.4L35.4 12.3L36.5 13.4L37.5 14.6L38.3 15.9L38.9 17.3L39.3 18.6L39.4 20.1L39.6 21.5L39.6 22.9L39.5 24.3L39.3 25.6L38.9 27L38.4 28.3L37.7 29.6L36.9 30.9L36 32L35 33.1L33.8 34.1L32.6 34.9L31.2 35.6L29.8 36.2L28.3 36.6L26.8 36.9L25.3 37L23.8 37L22.4 36.9L20.9 36.6L19.6 36.3L18.3 35.8L17 35.3L15.8 34.7L14.7 34L13.6 33.2L12.6 32.4L11.8 31.4L11 30.4L10.4 29.4L9.9 28.2L9.5 27L9.4 25.8L9.4 24.5L9.6 23.2L9.9 21.9L10.4 20.7L11 19.5L11.8 18.3L12.7 17.2L13.7 16.1L14.8 15.1L16 14.2L17.3 13.4L18.7 12.6L20.1 12L21.6 11.5L23.2 11.1L24.8 10.9L26.4 10.9L28 11L29.6 11.2L31.1 11.6L32.5 12.1L33.9 12.8L35.1 13.7L36.2 14.7A0.7 0.7 0 0 1 37.3 13.6Z";
// Centerline of the loop, used as a mask so it can draw itself on.
const STROKE = "M36.7 14.1L35.6 13L34.4 12.1L33 11.2L31.5 10.5L29.8 10L28.2 9.7L26.4 9.6L24.7 9.7L23 9.9L21.3 10.3L19.7 10.9L18.1 11.6L16.7 12.4L15.3 13.2L14.1 14.2L12.9 15.3L11.8 16.4L10.9 17.6L10 18.9L9.3 20.2L8.8 21.6L8.4 23L8.2 24.4L8.2 25.8L8.4 27.2L8.8 28.6L9.3 29.9L10 31.1L10.8 32.2L11.8 33.2L12.8 34.2L14 35L15.2 35.8L16.5 36.4L17.8 37L19.2 37.5L20.7 37.9L22.2 38.2L23.7 38.3L25.3 38.4L27 38.2L28.6 38L30.2 37.5L31.8 36.9L33.3 36.1L34.7 35.2L36 34.1L37.1 33L38.1 31.7L39 30.3L39.7 28.9L40.2 27.5L40.7 26L40.9 24.4L41.1 22.9L41.1 21.4L40.9 19.8L40.5 18.3L40 16.8L39.3 15.3L38.4 14L37.3 12.7L36 11.6L34.5 10.6L32.9 9.8L31.2 9.2L29.5 8.7L27.6 8.5L25.8 8.4L23.9 8.4L22 8.6L20.2 9";

export function Mark({ className = '', draw = 0 }: { className?: string; draw?: number }) {
  const id = useId().replace(/:/g, '');
  const reduce = useReducedMotion();
  return (
    <svg viewBox='0 0 48 48' className={className} aria-hidden>
      <mask id={`m${id}`} maskUnits='userSpaceOnUse'>
        <motion.path
          key={draw}
          d={STROKE}
          fill='none'
          stroke='#fff'
          strokeWidth={4.5}
          strokeLinecap='round'
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, delay: 0.15, ease: [0.65, 0, 0.35, 1] }}
        />
      </mask>
      <rect x='21' y='10.5' width='13.5' height='18' rx='1.1' fill='var(--dk-accent)' transform='rotate(9 27.5 19.5)' />
      <rect x='16' y='15' width='14' height='19' rx='1.1' fill='var(--dk-silver)' transform='rotate(-5 23 24.5)' />
      <path d={LOOP} fill='var(--dk-rose)' mask={`url(#m${id})`} />
    </svg>
  );
}

/** Mark + wordmark. The loop redraws whenever `draw` changes. */
export function Logo({ draw = 0, size = 'lg' }: { draw?: number; size?: 'lg' | 'sm' }) {
  const lg = size === 'lg';
  return (
    <span className={`inline-flex items-center ${lg ? 'gap-2' : 'gap-1'}`}>
      <Mark draw={draw} className={lg ? 'w-[3.25rem] h-[3.25rem] -ml-2' : 'w-10 h-10 -ml-1.5'} />
      <span
        className={`${lg ? 'text-[1.7rem]' : 'text-[1.35rem]'} leading-none text-dk-silver`}
        style={{ fontStretch: '125%', fontWeight: 720, letterSpacing: '-0.055em' }}
      >
        darkroom
      </span>
    </span>
  );
}
