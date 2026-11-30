import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { calendarPages } from './calendar';
import { TRACK } from './music';
import {
  BankScene,
  CalendarScene,
  Defs,
  EndScene,
  GasScene,
  MailScene,
  NightScene,
  OfficeScene,
  StoopScene,
  StreetScene,
  type SceneProps,
} from './scenes';
import './payday.css';

interface Scene {
  Art: ComponentType<SceneProps>;
  ms: number;
  caption: string;
  /** A second caption, `at` ms into the scene. */
  then?: { at: number; caption: string };
  alt: string;
}

/** How the check arrives: by mail, or from the boss's hand. Plays take turns, mail first. */
const BY_MAIL: Scene = {
  Art: MailScene,
  ms: 10500,
  caption: '…and the mailman brings the check, right on time.',
  alt: 'A mail carrier walks up to the mailbox outside a brownstone on a city street, drops in an envelope and raises the red flag. Our man in a ballcap and football jersey comes out the front door and down the stoop, pulls the envelope out: a check made out to You, for one month’s worth (barely), signed Uncle Sam. He jumps for joy.',
};

/** The short film, scene by scene: how long each plays, and what the narrator says. */
const SCENES: Scene[] = [
  {
    Art: NightScene,
    ms: 7800,
    caption: 'The night before the 1st, he’s already dreaming of coming up…',
    alt: 'Night over the city. We push in through a brownstone window to find him asleep in bed, snoring, his ballcap on the bedpost and his gold watch on the nightstand. A dream bubble shows him on the stoop at sundown with his boombox and a 40.',
  },
  {
    Art: CalendarScene,
    ms: 7500,
    caption: 'Another month comes to an end…',
    alt: 'A tear-off calendar on the wall. The last days of the month fly off, the 1st lands in red. Written on the wall either side: It’s the 1st of the Month. Time to cash your checks and come up!',
  },
  {
    Art: OfficeScene,
    ms: 7500,
    caption: '…and at five o’clock sharp, the boss hands out the paychecks.',
    alt: 'A man in a ballcap and football jersey walks up to the boss’s desk. The boss hands him an envelope: a check made out to You, for one month’s worth (barely), signed Uncle Sam. He jumps for joy.',
  },
  {
    Art: StreetScene,
    ms: 6800,
    caption: 'Straight down to the bank. They close at three!',
    alt: 'He whistles his way down the street to the Bank of the 1st, and the big door swings open for him.',
  },
  {
    Art: BankScene,
    ms: 9000,
    caption: 'Cash, please. Small bills.',
    // When the cash comes across the counter.
    then: { at: 5600, caption: 'I’ve come up!' },
    alt: 'At the teller’s window he slides the check across. The teller stamps it CASHED and counts out a stack of bills, which he throws in the air: he’s come up!',
  },
  {
    Art: GasScene,
    ms: 7800,
    caption: 'Then a stop at the filling station: lotto tickets, a 40 and a cigar.',
    alt: 'At the filling station counter, under a GAS · BEER · LOTTO banner, he pays the clerk and gets some lotto tickets, a forty-ounce bottle of beer and a cigar.',
  },
  {
    Art: StoopScene,
    ms: 12000,
    caption: 'And home to the stoop, with the box turned up.',
    alt: 'At sundown Grandpa sits on the brownstone stoop in his green-and-gold jersey, gold watch and gold chain, next to a giant boombox with its speakers thumping and music notes floating up. He nods along, sips his 40 and puffs smoke rings off his cigar, the lotto tickets on the step beside him, the city skyline lit up behind.',
  },
];

const END = SCENES.length;
const withMail = (scenes: Scene[]) => scenes.map((sc) => (sc.Art === OfficeScene ? BY_MAIL : sc));

export default function FirstOfTheMonth() {
  /** -1 before it starts, then a scene index, then END. `run` replays from the top. */
  const [step, setStep] = useState(-1);
  const [run, setRun] = useState(0);
  const [muted, setMuted] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const pages = useMemo(() => calendarPages(new Date()), []);
  const byMail = run % 2 === 1;
  const scenes = useMemo(() => (byMail ? withMail(SCENES) : SCENES), [byMail]);

  useEffect(() => {
    if (step < 0 || step >= END) return;
    const t = setTimeout(() => setStep(step + 1), scenes[step].ms);
    return () => clearTimeout(t);
  }, [step, run, scenes]);

  /** Whether this scene has moved on to its second caption. */
  const [later, setLater] = useState(false);
  useEffect(() => {
    setLater(false);
    const then = step >= 0 && step < END ? scenes[step].then : undefined;
    if (!then) return;
    const t = setTimeout(() => setLater(true), then.at);
    return () => clearTimeout(t);
  }, [step, run, scenes]);

  useEffect(() => () => audio.current?.pause(), []);

  function play() {
    setRun((r) => r + 1);
    setStep(0);
    if (TRACK) {
      audio.current ??= new Audio(TRACK.src);
      audio.current.currentTime = 0;
      audio.current.muted = muted;
      // Browsers only allow sound after a click, which this is.
      audio.current.play().catch(() => {});
    }
  }

  function toggleMute() {
    const m = !muted;
    setMuted(m);
    if (audio.current) audio.current.muted = m;
  }

  const scene = step >= 0 && step < END ? scenes[step] : null;
  const Art = step === END ? EndScene : (scene ?? SCENES[0]).Art;
  const alt =
    step === END
      ? 'It’s the 1st of the month! Money rains down behind a calendar page: cash your checks and come up!'
      : (scene ?? SCENES[0]).alt;

  return (
    <main className="fotm-page">
      <title>1st of the Month</title>
      <meta name="robots" content="noindex" />
      <h1 className="fotm-title">1st of the Month</h1>

      <div className="fotm-stage">
        <svg viewBox="0 0 800 450" role="img" aria-label={alt}>
          <Defs />
          <g key={`${run}-${step}`} className={step < 0 ? 'fotm-paused' : undefined}>
            <Art pages={pages} />
          </g>
        </svg>
        {step < 0 && (
          <div className="fotm-start">
            <button type="button" className="fotm-btn" onClick={play}>
              ▶ Come Up
            </button>
          </div>
        )}
      </div>

      <p className="fotm-caption" key={`c-${run}-${step}-${later}`} aria-live="polite">
        {(later && scene?.then?.caption) ||
          scene?.caption ||
          (step === END ? 'Great job coming up on the 1st of the month!' : '')}
      </p>

      {step >= 0 && (
        <div className="fotm-controls">
          {step === END ? (
            <button type="button" className="fotm-btn" onClick={play}>
              ↻ Again
            </button>
          ) : (
            <button type="button" className="fotm-btn" onClick={() => setStep(END)}>
              Skip ▸▸
            </button>
          )}
          {TRACK && (
            <button type="button" className="fotm-btn" onClick={toggleMute} aria-pressed={!muted}>
              {muted ? '🔇 muted' : '🔊 sound'}
            </button>
          )}
        </div>
      )}

      {TRACK?.credit && step === END && (
        <p className="fotm-credit">
          Music: {TRACK.credit}
          {TRACK.license && (
            <>
              , licensed under{' '}
              <a href={TRACK.license.url} rel="license noreferrer" target="_blank">
                {TRACK.license.name}
              </a>
            </>
          )}
        </p>
      )}
    </main>
  );
}
