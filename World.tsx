import { useState } from "react";
import { Field, Wish } from "./shared";
import "./world.css";
const sets = [
  ["My favourite memory", "Your superpower", "Our 2027 plan"],
  ["One thing I love", "One thing I miss", "One promise"],
  ["A little joy", "An adventure", "A wish for us"],
];
const vibes = ["Best moments", "Love notes", "New beginnings"];
const covers = ["Northern lights", "Afterglow", "Blue hour"];
const stamps = ["✦", "♡", "☾"];
export function JourneyEditor({
  w,
  update,
  extras,
}: {
  w: Wish;
  update: (p: Partial<Wish>) => void;
  extras: boolean;
}) {
  return extras ? (
    <>
      {sets[w.friend].map((label, i) => (
        <Field
          key={i}
          title={label}
          value={w.lines[i]}
          max={72}
          on={(v) =>
            update({ lines: w.lines.map((s, j) => (i === j ? v : s)) })
          }
        />
      ))}
    </>
  ) : (
    <>
      <p>
        Each lantern holds a little message. Light all three, then send them
        into the night together.
      </p>
      {[vibes, covers, stamps].map((choices, k) => (
        <div key={k}>
          <h3>{["Message prompts", "Night sky", "Embers"][k]}</h3>
          <div className="choices">
            {choices.map((name, i) => (
              <button
                key={name}
                aria-pressed={[w.friend, w.world, w.item][k] === i}
                onClick={() => update({ [["friend", "world", "item"][k]]: i })}
              >
                {k === 1 && (
                  <span
                    className="landscape"
                    style={{ backgroundPosition: i * 50 + "% center" }}
                  />
                )}
                {name}
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
export function World({ w, finish }: { w: Wish; finish: () => void }) {
  const [lit, set] = useState<number[]>([]),
    [current, show] = useState(-1),
    [released, release] = useState(false);
  const mark = stamps[w.item];
  function light(i: number) {
    if (!lit.includes(i)) set([...lit, i]);
    show(i);
  }
  return (
    <div className={"festival" + (released ? " released" : "")}>
      <div
        className="night"
        style={{ backgroundPosition: w.world * 50 + "% center" }}
      />
      {Array.from({ length: 24 }, (_, j) => (
        <i
          aria-hidden
          className="ember"
          key={j}
          style={{
            left: ((j * 37) % 100) + "%",
            animationDelay: -j * 0.87 + "s",
            animationDuration: 6 + (j % 7) + "s",
          }}
        >
          {j % 4 ? "·" : mark}
        </i>
      ))}
      <div
        className="whisper"
        aria-live="polite"
        key={released ? "end" : current}
      >
        <small>
          {released
            ? "2027"
            : current < 0
              ? "For " + (w.recipient || "you")
              : sets[w.friend][current]}
        </small>
        <em>
          {released
            ? "May they all come true."
            : current < 0
              ? "I saved three little lights for you."
              : w.lines[current] || "May this year be kind to you."}
        </em>
        {released && w.sender && <span>With love, {w.sender}</span>}
      </div>
      <div className="lights">
        {w.lines.map((_, i) => (
          <button
            key={i}
            disabled={released}
            className={"lamp " + (lit.includes(i) ? "burning" : "")}
            aria-label={"Light lantern " + (i + 1)}
            aria-pressed={lit.includes(i)}
            onClick={() => light(i)}
          >
            <span>
              <i />
            </span>
          </button>
        ))}
      </div>
      {released &&
        Array.from({ length: 14 }, (_, i) => (
          <span
            className="fleet"
            aria-hidden
            key={i}
            style={{
              left: ((i * 43) % 96) + "%",
              animationDelay: i * 0.14 + "s",
              width: 4 + (i % 5) + "%",
            }}
          >
            <i />
          </span>
        ))}
      <div className="ceremony">
        {released ? (
          <>
            <button className="primary" onClick={finish}>
              Continue to your wish
            </button>
            <button
              onClick={() => {
                release(false);
                set([]);
                show(-1);
              }}
            >
              Light them again
            </button>
          </>
        ) : (
          <>
            {lit.length === 3 ? (
              <button className="primary" onClick={() => release(true)}>
                Release the lanterns
              </button>
            ) : (
              <p>Tap a lantern to light it　{lit.length} / 3</p>
            )}
            <button onClick={finish}>Skip to wish</button>
          </>
        )}
      </div>
    </div>
  );
}
