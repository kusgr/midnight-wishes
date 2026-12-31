import { Envelope, design, Download } from "./Letter";
import { World } from "./World";
import { useEffect, useState } from "react";
import { api, remaining, Art, Clock, Wish, sync, CopyButton } from "./shared";
export const actions = [
  "Launch fireworks",
  "Open your letter",
  "Release a lantern",
  "Light the stars",
  "Unwrap your gift",
];
export default function Greeting({
  wish,
  token,
  close,
  view = "start",
}: {
  wish?: Wish;
  token?: string;
  view?: string;
  close?: () => void;
}) {
  const [w, set] = useState(wish),
    [stage, step] = useState(view === "Letter" ? 2 : 0),
    [exploring, explore] = useState(view === "Lanterns" || view === "start"),
    [error, fail] = useState(""),
    [show, toggle] = useState(false);
  useEffect(() => {
    if (!token) return;
    let stop = false,
      t: number;
    async function load() {
      try {
        await sync();
        const data = await api("w/" + token);
        if (stop) return;
        set(data);
        if (data.locked)
          t = window.setTimeout(
            load,
            Math.min(30000, Math.max(200, remaining - performance.now() + 25)),
          );
      } catch (e) {
        fail((e as Error).message);
      }
    }
    load();
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [token]);
  useEffect(() => {
    if (stage !== 1) return;
    const t = setTimeout(() => step(2), (wish || w)?.theme === 1 ? 2020 : 850);
    return () => clearTimeout(t);
  }, [stage]);
  const current = wish || w;
  if (error || !current)
    return (
      <main>
        {error || "Opening…"}
        <p>
          <a href="/">Midnight Wishes</a>
        </p>
      </main>
    );
  const i = current.theme,
    d = design(current),
    open = () =>
      step(matchMedia("(prefers-reduced-motion: reduce)").matches ? 2 : 1);
  return (
    <section
      className={
        "scene g" + i + " s" + current.style + (stage === 1 ? " opening" : "")
      }
    >
      <div>
        {exploring && !current.locked && current.world !== undefined ? (
          <World w={current} finish={() => explore(false)} />
        ) : stage < 2 ? (
          <>
            {i === 1 ? (
              <Envelope
                locked={!!current.locked || view === "Countdown"}
                opening={stage === 1}
                open={open}
              />
            ) : (
              <Art i={i} />
            )}
            <h2>{current.recipient || "For you"}, a little surprise awaits</h2>
            {current.sender && <p>From {current.sender}</p>}
            {current.locked || view === "Countdown" ? (
              <>
                <p>Opens 1 January 2027 at midnight IST</p>
                <Clock />
              </>
            ) : (
              <button
                className="primary"
                onClick={stage === 1 ? () => step(2) : open}
              >
                {stage === 1 ? "Skip animation" : actions[i]}
              </button>
            )}
          </>
        ) : (
          <>
            <article
              className="stationery"
              style={{
                backgroundColor: d.bg,
                color: d.ink,
                textAlign: d.align,
                fontFamily: d.font,
                fontSize: d.size,
              }}
            >
              <div className="ornament">{d.mark}</div>
              <small>{current.date}</small>
              {current.recipient && <small>For {current.recipient}</small>}
              <h2>
                {current.intro ||
                  "Happy New Year, " + (current.recipient || "you") + "!"}
              </h2>
              <div className="ink" key={current.message}>
                {current.message}
              </div>
              {current.photos?.map((src, j) => (
                <img key={j} src={src} alt={"Memory " + (j + 1)} />
              ))}
              {current.note &&
                (current.extra && !show ? (
                  <button className="primary" onClick={() => toggle(true)}>
                    Reveal a little note
                  </button>
                ) : (
                  <p>{current.note}</p>
                ))}
              {current.closing && <p>{current.closing}</p>}
              {current.sender && <h3>{current.sender}</h3>}
              {[current.voice, current.music].map(
                (src, j) =>
                  src && (
                    <div key={j}>
                      {j ? "Music" : "Voice message"}
                      <br />
                      <audio controls src={src} />
                    </div>
                  ),
              )}
              <div className="ornament">{d.mark}</div>
            </article>
            {current.note && current.extra && !show ? (
              <small>Reveal the note to download the complete letter.</small>
            ) : (
              <Download w={current} />
            )}
            <button
              onClick={() => {
                step(0);
                explore(false);
                toggle(false);
              }}
            >
              Replay
            </button>
            {current.world !== undefined && (
              <button
                onClick={() => {
                  step(0);
                  explore(true);
                  toggle(false);
                }}
              >
                Replay Lanterns
              </button>
            )}
            {token && (
              <>
                <CopyButton label="Copy wish link" value={location.href} />
                <a className="button" href="/">
                  Make a wish in return
                </a>
              </>
            )}
          </>
        )}
        {stage > 0 &&
          Array.from({ length: 65 }, (_, j) => (
            <span
              aria-hidden
              className="burst"
              key={j}
              style={
                {
                  "--x": Math.sin(j) * (10 + (j % 43)) + "vw",
                  "--y": Math.cos(j) * (10 + (j % 43)) + "vh",
                  animationDelay: j * 0.016 + "s",
                } as React.CSSProperties
              }
            >
              ✦
            </span>
          ))}
        {close && (
          <p>
            <button onClick={close}>Close preview</button>
          </p>
        )}
      </div>
    </section>
  );
}

