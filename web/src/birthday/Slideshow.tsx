import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type TouchEvent,
} from 'react';
import type { Music } from './music';
import type { ShowSlide } from './types';

interface Props {
  slides: ShowSlide[];
  base: string;
  photoSeconds: number;
  /**
   * The club interlude: slides[from] up to (not including) slides[to] play to the club song,
   * each photo for `seconds`, under sweeping lights, and `title` flashes up as it starts.
   */
  club?: { from: number; to: number; seconds: number; title?: string | null } | null;
  music: Music | null;
  /**
   * One <video> element for every clip. It was started inside the tap that opened the
   * card, which is what lets phones play later clips with sound.
   */
  video: HTMLVideoElement;
  /** Extra buttons for the control bar (the music's mute). */
  extra?: ReactNode;
  onDone: () => void;
  onClose: () => void;
  /** The slide to start from (0, the first, if not given). */
  start?: number;
}

const FADE_MS = 700;
/** In the club the photos come faster, so they cross-fade faster too. */
const CLUB_FADE_MS = 400;
const CHROME_MS = 3000;
/** How many slides ahead to load. */
const AHEAD = 5;
/** The longest a photo waits for the next one to load before moving on anyway. */
const WAIT_MS = 2500;

/**
 * Full-screen slideshow. Photos show for photoSeconds each with a slow zoom, cross-fading
 * into the next; video clips play to the end with their sound while the music steps
 * aside. Pause, back, forward; swipe or arrow keys too.
 */
export default function Slideshow({
  slides,
  base,
  photoSeconds,
  club,
  music,
  video,
  extra,
  onDone,
  onClose,
  start = 0,
}: Props) {
  const [i, setI] = useState(() => Math.max(0, Math.min(start, slides.length - 1)));
  const [prev, setPrev] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [tapForSound, setTapForSound] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const chromeTimer = useRef(0);
  const touchX = useRef<number | null>(null);
  const slide = slides[i];
  const inClub = !!club && i >= club.from && i < club.to;
  const seconds = inClub ? club.seconds : photoSeconds;

  // The club song plays while the interlude does, and the card's song again after (or
  // when the show is closed). Both hush for a text screen.
  const hushed = slide?.type === 'text';
  useEffect(() => {
    music?.set(inClub, hushed);
  }, [music, inClub, hushed]);
  useEffect(() => () => music?.club(false), [music]);

  const go = useCallback(
    (n: number) => {
      if (n < 0) return;
      setPrev(i);
      setI(n);
    },
    [i],
  );

  /** Show the controls for a few seconds. */
  const wake = useCallback(() => {
    setChrome(true);
    clearTimeout(chromeTimer.current);
    chromeTimer.current = window.setTimeout(() => setChrome(false), CHROME_MS);
  }, []);
  useEffect(() => {
    wake();
    return () => clearTimeout(chromeTimer.current);
  }, [wake]);

  // Past the last slide: the end.
  useEffect(() => {
    if (i >= slides.length) onDone();
  }, [i, slides.length, onDone]);

  // The previous slide stays underneath until the new one has faded in.
  useEffect(() => {
    if (prev == null) return;
    const t = setTimeout(() => setPrev(null), (inClub ? CLUB_FADE_MS : FADE_MS) + 50);
    return () => clearTimeout(t);
  }, [prev, i, inClub]);

  // Photos loaded (and decoded) ahead of time, kept so the browser doesn't drop them.
  const loaded = useRef(new Map<string, Promise<void>>());
  const load = useCallback(
    (s: ShowSlide | undefined): Promise<void> => {
      if (!s || s.type === 'text') return Promise.resolve();
      const url = base + (s.type === 'photo' ? s.src : s.poster);
      let p = loaded.current.get(url);
      if (!p) {
        const img = new Image();
        img.src = url;
        p = img.decode().catch(() => {});
        loaded.current.set(url, p);
      }
      return p;
    },
    [base],
  );

  // Photos and text screens move on by themselves: once their time is up and the next
  // slide is ready (so it fades in whole, not as a blank), or after WAIT_MS at most.
  useEffect(() => {
    if (!slide || slide.type === 'video' || paused) return;
    let gone = false;
    let wait = 0;
    const t = setTimeout(
      () => {
        const ready = load(slides[i + 1]);
        const later = new Promise<void>((done) => {
          wait = window.setTimeout(done, WAIT_MS);
        });
        void Promise.race([ready, later]).then(() => {
          if (!gone) go(i + 1);
        });
      },
      (slide.type === 'text' ? slide.seconds : seconds) * 1000,
    );
    return () => {
      gone = true;
      clearTimeout(t);
      clearTimeout(wait);
    };
  }, [slide, slides, paused, i, seconds, go, load]);

  // Load the next few slides ahead of time, and let go of ones further back (a phone's
  // memory won't hold a whole show of decoded photos).
  useEffect(() => {
    const near = slides.slice(Math.max(0, i - 1), i + 1 + AHEAD);
    for (const s of near) void load(s);
    const keep = new Set(
      near.map((s) =>
        s.type === 'photo' ? base + s.src : s.type === 'video' ? base + s.poster : '',
      ),
    );
    for (const url of loaded.current.keys()) if (!keep.has(url)) loaded.current.delete(url);
  }, [i, slides, load, base]);

  // A video clip: put the shared <video> on stage and play it to the end.
  useEffect(() => {
    if (slide?.type !== 'video' || !host.current) return;
    const v = video;
    host.current.append(v);
    v.className = 'bd-video';
    v.poster = base + slide.poster;
    v.src = base + slide.src;
    v.muted = !slide.sound;
    if (slide.sound) music?.duck(true);
    const ended = () => go(i + 1);
    v.addEventListener('ended', ended);
    v.play().catch(() => {
      // The phone wouldn't play it with sound: play it silently, and offer the sound.
      if (!slide.sound) return;
      v.muted = true;
      music?.duck(false);
      setTapForSound(true);
      void v.play().catch(() => {});
    });
    return () => {
      v.removeEventListener('ended', ended);
      v.pause();
      v.remove();
      setTapForSound(false);
      if (slide.sound) music?.duck(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per slide
  }, [i]);

  // Pausing pauses the clip too.
  useEffect(() => {
    if (slide?.type !== 'video') return;
    if (paused) video.pause();
    else if (video.paused && !video.ended) void video.play().catch(() => {});
  }, [paused, slide, video]);

  // Keyboard: arrows, space, escape.
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'ArrowRight') go(i + 1);
      else if (e.key === 'ArrowLeft') go(i - 1);
      else if (e.key === ' ') setPaused((p) => !p);
      else if (e.key === 'Escape') onClose();
      else return;
      e.preventDefault();
      wake();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [i, go, onClose, wake]);

  function soundOn() {
    video.muted = false;
    music?.duck(true);
    setTapForSound(false);
    void video.play().catch(() => {});
  }

  function touchStart(e: TouchEvent) {
    touchX.current = e.touches[0]?.clientX ?? null;
  }
  function touchEnd(e: TouchEvent) {
    const start = touchX.current;
    const end = e.changedTouches[0]?.clientX;
    touchX.current = null;
    if (start == null || end == null) return;
    if (end - start < -50) go(i + 1);
    else if (end - start > 50) go(i - 1);
  }

  if (!slide) return <div className="bd-show" />;

  return (
    <div
      className={`bd-show${chrome ? '' : ' bd-chrome-hidden'}${paused ? ' bd-paused' : ''}`}
      onClick={() => (chrome ? setChrome(false) : wake())}
      onMouseMove={wake}
      onTouchStart={touchStart}
      onTouchEnd={touchEnd}
    >
      {prev != null && slides[prev] && (
        <SlideView key={`s${prev}`} slide={slides[prev]} base={base} seconds={seconds} />
      )}
      <SlideView key={`s${i}`} slide={slide} base={base} seconds={seconds} entering quick={inClub}>
        {slide.type === 'video' && <div ref={host} className="bd-video-host" />}
      </SlideView>

      {inClub && <ClubLights />}
      {club?.title && i === club.from && (
        <div className="bd-club-title" aria-live="polite">
          {club.title}
        </div>
      )}

      {tapForSound && (
        <button
          type="button"
          className="bd-pill bd-sound-tap"
          onClick={(e) => {
            e.stopPropagation();
            soundOn();
          }}
        >
          🔊 Tap for sound
        </button>
      )}

      <div className="bd-bar" onClick={(e) => e.stopPropagation()}>
        <button type="button" aria-label="Back" onClick={() => go(i - 1)} disabled={i === 0}>
          ◀
        </button>
        <button
          type="button"
          aria-label={paused ? 'Play' : 'Pause'}
          onClick={() => {
            setPaused((p) => !p);
            wake();
          }}
        >
          {paused ? '▶' : '❚❚'}
        </button>
        <button type="button" aria-label="Next" onClick={() => go(i + 1)}>
          ▶▶
        </button>
        <span className="bd-count">
          {i + 1} / {slides.length}
        </span>
        <span className="bd-bar-gap" />
        {extra}
        <button type="button" aria-label="Close the slideshow" onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="bd-progress" style={{ width: `${((i + 1) / slides.length) * 100}%` }} />
    </div>
  );
}

const CLUB_COLORS = ['#22d3ee', '#e879f9', '#a3e635', '#facc15', '#f43f5e'];

/**
 * Coloured beams sweeping back and forth over the club interlude, from above and from
 * each side. Nothing flashes (flashing lights can set off seizures).
 */
function ClubLights() {
  return (
    <div className="bd-club-lights" aria-hidden="true">
      <i className="bd-club-side bd-club-left" />
      <i className="bd-club-side bd-club-right" />
      {CLUB_COLORS.map((c, n) => (
        <span
          key={c}
          style={
            {
              '--c': c,
              '--dur': `${1.6 + n * 0.45}s`,
              '--delay': `${-n * 0.7}s`,
              left: `${10 + n * 20}%`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** One slide: a blurred copy filling the screen behind the whole picture. */
function SlideView({
  slide,
  base,
  seconds,
  entering,
  quick,
  children,
}: {
  slide: ShowSlide;
  base: string;
  seconds: number;
  entering?: boolean;
  /** A quicker fade in (the club's). */
  quick?: boolean;
  children?: ReactNode;
}) {
  const fade = entering ? ` bd-slide-in${quick ? ' bd-slide-quick' : ''}` : '';
  if (slide.type === 'text') {
    return (
      <div className={`bd-slide bd-bulletin${fade}`}>
        <p className="bd-bulletin-text">{slide.text}</p>
      </div>
    );
  }
  const still = base + (slide.type === 'photo' ? slide.src : slide.poster);
  return (
    <div className={`bd-slide${fade}`}>
      <img className="bd-slide-blur" src={still} alt="" />
      {slide.type === 'photo' ? (
        <img
          className="bd-slide-photo"
          src={still}
          alt=""
          style={{ animationDuration: `${seconds + 1}s` }}
        />
      ) : (
        children
      )}
    </div>
  );
}
