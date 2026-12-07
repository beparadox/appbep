/**
 * The card's background music. It loops, fades out while a video plays its own sound
 * ("ducking"), and fades back in after.
 *
 * Fading needs the Web Audio API: iPhones ignore an <audio> element's volume, so the
 * music is routed through a gain node instead. If Web Audio isn't available it still
 * works, just with a cut instead of a fade.
 *
 * A card can have a second song, for the club interlude: club(true) fades the card's song
 * out (it waits where it was) and the club song in from clubStart; club(false) goes back.
 * set(club, hushed) does the same, and can also fade both out for a moment's silence
 * (the interlude's text screens).
 */

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

const FADE = 0.5;
/** Switching between the card's song and the club song takes a little longer. */
const CROSSFADE = 1.2;

interface Track {
  el: HTMLAudioElement;
  gain: GainNode | null;
  pauseTimer: number;
}

export class Music {
  private main: Track;
  private alt: Track | null;
  private ctx: AudioContext | null = null;
  private muted = false;
  private ducked = false;
  private inClub = false;
  private hushed = false;
  private clubStart: number;
  /** The club song is playing silently for a moment at the start (see start()). */
  private priming = false;

  /**
   * thenClub: the card's song plays once instead of looping, and if it runs out the club
   * song takes over (the club song comes back at the end of the show anyway: the encore).
   */
  constructor(src: string, clubSrc?: string | null, clubStart = 0, thenClub = false) {
    this.clubStart = clubStart;
    this.main = track(src);
    this.alt = clubSrc ? track(clubSrc) : null;
    if (thenClub && this.alt) {
      this.main.el.loop = false;
      this.main.el.addEventListener('ended', () => this.set(true, false));
    }
  }

  /** The card's song from the top next time it plays (watching the show again). */
  rewind(): void {
    this.main.el.currentTime = 0;
  }

  /** Start the music. Must be called from inside a tap or click (browsers insist). */
  start(): void {
    // On iPhones, Web Audio is silenced by the ring/silent switch unless the page says
    // it's playing media, like a music app (Safari 17+).
    try {
      const nav = navigator as AudioSessionNavigator;
      if (nav.audioSession) nav.audioSession.type = 'playback';
    } catch {
      /* not supported: fine */
    }
    // Opened from a file (the offline keepsake), browsers silence Web Audio from a media
    // element as "cross-origin", so play it plainly: cuts instead of fades.
    if (location.protocol !== 'file:') {
      try {
        const ctx = new AudioContext();
        for (const t of this.tracks()) {
          t.gain = ctx.createGain();
          ctx.createMediaElementSource(t.el).connect(t.gain).connect(ctx.destination);
        }
        this.alt?.gain?.gain.setValueAtTime(0, 0);
        void ctx.resume();
        this.ctx = ctx;
      } catch {
        this.ctx = null;
        for (const t of this.tracks()) t.gain = null;
      }
    }
    void this.main.el.play().catch(() => {});
    // Started and stopped inside the tap, so phones let it play later.
    if (this.alt) {
      const el = this.alt.el;
      el.muted = true;
      this.priming = true;
      el.play()
        .then(() => {
          if (!this.inClub) el.pause();
        })
        .catch(() => {})
        .finally(() => {
          el.muted = false;
          this.priming = false;
        });
    }
  }

  /** Fade out for a video with sound (true), or back in after it (false). */
  duck(on: boolean): void {
    this.ducked = on;
    this.apply(FADE);
  }

  setMuted(on: boolean): void {
    this.muted = on;
    this.apply(FADE);
  }

  /** Into the club interlude (true), with its own song if there is one, or back out (false). */
  club(on: boolean): void {
    this.set(on, false);
  }

  /**
   * Which song plays: the club song (club) or the card's, or neither for now (hushed:
   * both fade out and wait where they were). The club song starts again from clubStart
   * each time it comes back in.
   */
  set(club: boolean, hushed: boolean): void {
    const inClub = club && !!this.alt;
    if (inClub === this.inClub && hushed === this.hushed) return;
    // From clubStart, unless it's still playing (back out and straight in again, as the
    // show ends into the encore): then it carries on. Playing only to get ready, it hasn't
    // really started, so it goes from clubStart too.
    if (inClub && !this.inClub && this.alt && (this.alt.el.paused || this.priming)) {
      this.alt.el.currentTime = this.clubStart;
    }
    this.inClub = inClub;
    this.hushed = hushed;
    this.apply(CROSSFADE);
  }

  stop(): void {
    for (const t of this.tracks()) {
      clearTimeout(t.pauseTimer);
      t.el.pause();
    }
    void this.ctx?.close().catch(() => {});
  }

  private tracks(): Track[] {
    return this.alt ? [this.main, this.alt] : [this.main];
  }

  private apply(fade: number): void {
    const on = this.muted || this.ducked || this.hushed ? 0 : 1;
    const playing = this.inClub && this.alt ? this.alt : this.main;
    for (const t of this.tracks()) {
      const level = t === playing ? on : 0;
      if (this.ctx && t.gain) {
        const now = this.ctx.currentTime;
        const g = t.gain.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(level, now + fade);
      } else {
        t.el.volume = level;
      }
      clearTimeout(t.pauseTimer);
      if (level === 0) {
        // Pause once faded, so it's silent even where the volume can't be changed, and
        // so it picks up where it left off.
        t.pauseTimer = window.setTimeout(() => t.el.pause(), fade * 1000 + 50);
      } else if (t.el.paused) {
        void t.el.play().catch(() => {});
      }
    }
  }
}

function track(src: string): Track {
  const el = new Audio(src);
  el.loop = true;
  el.preload = 'auto';
  return { el, gain: null, pauseTimer: 0 };
}
