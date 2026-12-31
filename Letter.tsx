import { useState, useRef, useEffect } from "react";
import { Field, Wish } from "./shared";
import "./letter.css";
export const papers = [
  "Classic ivory",
  "Romantic blush",
  "Vintage parchment",
  "Midnight luxury",
  "Minimal editorial",
  "Digital scrapbook",
];
const colors = [
  ["#fff3d9", "#472816", "✦"],
  ["#ffe5eb", "#722344", "❀"],
  ["#e7c28a", "#512d14", "❦"],
  ["#101633", "#ffe2a7", "✧"],
  ["#faf9f3", "#252329", "—"],
  ["#fff1bf", "#44334b", "☆"],
];
const fonts = [
  "Georgia, serif",
  '"Cormorant Garamond", serif',
  '"DM Sans", sans-serif',
  '"Segoe Print", cursive',
];
const sizes = [18, 21, 24];
export function design(w: Wish) {
  const index = w.paper ?? [1, 5, 3, 1, 5, 4][w.style ?? 2];
  const [bg, ink, mark] = colors[index];
  return {
    bg,
    ink,
    mark,
    font: fonts[w.face ?? [0, 1, 0, 1, 0, 3][index]],
    size: sizes[w.scale ?? 1],
    align: w.align || ("left" as const),
  };
}
export function Writer({
  w,
  update,
}: {
  w: Wish;
  update: (patch: Partial<Wish>) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const d = design(w);
  return (
    <>
      <div
        className="cosmos"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty(
            "--tilt",
            ((e.clientX - r.left) / r.width - 0.5) * 7 + "deg",
          );
        }}
      >
        {["Love", "Memories", "Forever", "Thank you"].map((s, i) => (
          <button
            key={s}
            className={"orbit orbit" + i}
            onClick={() => {
              const t = ref.current!;
              t.focus();
              if (t.value.length + s.length <= 4000)
                document.execCommand("insertText", false, s + " ");
            }}
          >
            {s}
          </button>
        ))}
        <div className="desk" style={{ backgroundColor: d.bg, color: d.ink }}>
          <span>✧　{w.recipient || "2027"}　✧</span>
          <textarea
            ref={ref}
            aria-label="Personal message"
            placeholder="What would you like them to remember?"
            maxLength={4000}
            value={w.message}
            style={{ fontFamily: d.font, fontSize: d.size, textAlign: d.align }}
            onChange={(e) => update({ message: e.target.value })}
          />
          <small>{w.message.length} / 4000</small>
          {Array.from({ length: 6 }, (_, i) => (
            <b
              aria-hidden
              key={i + "-" + w.message.length}
              style={{
                left: 12 + i * 15 + "%",
                animationDelay: i * 0.05 + "s",
              }}
            >
              ✦
            </b>
          ))}
        </div>
      </div>
      <div className="settings">
        {(
          [
            ["Letter paper", papers, "paper"],
            [
              "Typography",
              ["Classic serif", "Literary", "Modern", "Handwriting"],
              "face",
            ],
            ["Text size", ["Small", "Medium", "Large"], "scale"],
          ] as const
        ).map(([label, options, key]) => (
          <Field
            key={key}
            title={label}
            options={[...options]}
            value={
              options[
                w[key] ??
                  (key === "paper"
                    ? [1, 5, 3, 1, 5, 4][w.style ?? 2]
                    : key === "face"
                      ? fonts.indexOf(d.font)
                      : 1)
              ]
            }
            on={(v) =>
              update({ [key]: [...options].findIndex((x) => x === v) })
            }
          />
        ))}
        <Field
          title="Alignment"
          options={["left", "center", "right"]}
          value={d.align}
          on={(v) => update({ align: v as Wish["align"] })}
        />
        <Field
          title="Closing phrase"
          value={w.closing || ""}
          on={(closing) => update({ closing })}
        />
        <Field
          title="Date (optional)"
          value={w.date || ""}
          on={(date) => update({ date })}
        />
      </div>
    </>
  );
}
export function Envelope({
  open,
  locked,
  opening,
}: {
  open: () => void;
  locked: boolean;
  opening: boolean;
}) {
  return (
    <button
      className="envelope"
      disabled={locked || opening}
      aria-label="Break the seal"
      onClick={open}
    >
      <i className="flap" />
      <i className="sheet">❦</i>
      <i className="pocket" />
      <i className="seal">✦</i>
    </button>
  );
}
export function Download({ w }: { w: Wish }) {
  const [status, set] = useState(""),
    [pages, total] = useState(0),
    [page, choose] = useState(1),
    [story, format] = useState(false);
  useEffect(() => {
    total(0);
    set("");
    choose(1);
  }, [w]);
  async function save(vertical: boolean, n = 1) {
    set("Preparing…");
    format(vertical);
    choose(n);
    try {
      const d = design(w),
        canvas = document.createElement("canvas"),
        width = (canvas.width = vertical ? 1080 : 1600),
        height = (canvas.height = vertical ? 1920 : 2200),
        c = canvas.getContext("2d")!;
      const unit = width / 640,
        H = height / unit;
      c.scale(unit, unit);
      await Promise.all([
        document.fonts.load("500 30px " + d.font),
        document.fonts.load('italic 500 38px "Cormorant Garamond"'),
      ]);
      await document.fonts.ready;
      c.fillStyle = d.bg;
      c.fillRect(0, 0, 640, H);
      c.fillStyle = d.ink;
      c.globalAlpha = 0.08;
      for (let j = 1; j < 70000; j++)
        c.fillRect((j * 7.193) % 640, (j * j * 0.973) % H, 0.7, 0.7);
      c.globalAlpha = 0.55;
      c.strokeStyle = d.ink;
      for (const m of [25, 30]) c.strokeRect(m, m, 640 - 2 * m, H - 2 * m);
      c.globalAlpha = 1;
      c.textAlign = "center";
      c.font = "28px Georgia";
      c.fillText(d.mark, 320, 72);
      const shortLetter = [
        w.intro,
        w.message,
        w.note,
        w.sender,
        w.closing,
        w.date,
        w.recipient,
      ].join("");
      let y =
          shortLetter.length < 160 && !shortLetter.includes("\n")
            ? H * 0.29
            : 114,
        p = 1;
      function block(text: string, size: number, heading = false) {
        if (!text) return;
        c.font = heading
          ? "italic 500 " + size + 'px "Cormorant Garamond"'
          : "500 " + size + "px " + d.font;
        c.textAlign = d.align;
        function line(s: string) {
          if (y > H - 92) {
            p++;
            y = 114;
          }
          if (p === n)
            c.fillText(
              s,
              d.align === "left" ? 66 : d.align === "right" ? 574 : 320,
              y,
              508,
            );
          y += size * 1.55;
        }
        for (const para of text.split(/\r?\n/)) {
          let row = "";
          for (const word of para.split(/(\s+)/u)) {
            if (c.measureText(row + word).width > 508 && row) {
              line(row);
              row = "";
            }
            if (c.measureText(word).width > 508) {
              for (const char of word) {
                if (c.measureText(row + char).width > 508) {
                  line(row);
                  row = "";
                }
                row += char;
              }
            } else row += word;
          }
          line(row);
        }
        y += 14;
      }
      block(w.date || "", 16);
      block(w.recipient ? "For " + w.recipient : "", 18);
      block(
        w.intro || "Happy New Year, " + (w.recipient || "you") + "!",
        35,
        true,
      );
      block(w.message, d.size);
      block(w.note, d.size);
      block(w.closing || "", 19);
      block(w.sender, 32, true);
      total(p);
      c.textAlign = "center";
      c.font = "16px Georgia";
      c.fillText(p > 1 ? n + " / " + p : d.mark, 320, H - 49);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve),
      );
      if (!blob) throw Error();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = (vertical ? "letter-story" : "letter") + "-" + n + ".png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      set("PNG ready · " + n + " of " + p);
    } catch {
      set("Export failed. Please retry.");
    }
  }
  return (
    <div className="downloads">
      <button onClick={() => save(false)}>Download My Letter</button>
      <button onClick={() => save(true)}>Letter Story PNG</button>
      {pages > 1 && (
        <label>
          Download another page
          <select value={page} onChange={(e) => choose(+e.target.value)}>
            {Array.from({ length: pages }, (_, i) => (
              <option key={i}>{i + 1}</option>
            ))}
          </select>
          <button onClick={() => save(story, page)}>
            Download page {page}
          </button>
        </label>
      )}
      <small role="status">{status}</small>
    </div>
  );
}
