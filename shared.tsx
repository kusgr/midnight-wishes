import { useState, useEffect } from "react";
import { ArrowUpRight, Copy } from "lucide-react";
export const themes = [
  "Midnight Fireworks",
  "The Golden Letter",
  "Sky Lanterns",
  "A New Beginning",
  "The Surprise Box",
];
export const styles = [
  "Dreamy & Soft",
  "Nostalgic Scrapbook",
  "Midnight Luxury",
  "Modern Romance",
  "Playful",
  "Minimal Editorial",
];
export const blank = {
  recipient: "",
  sender: "",
  relation: "Best friend",
  tone: "Heart-touching",
  theme: 0,
  style: 2,
  intro: "",
  message: "",
  note: "",
  extra: true,
  world: 0,
  friend: 2,
  item: 0,
  lines: [
    "More mornings that start with a smile.",
    "More adventures worth telling twice.",
    "More time together in 2027.",
  ],
};
export type Wish = typeof blank & {
  photos?: string[];
  voice?: string;
  music?: string;
  paper?: number;
  face?: number;
  align?: "left" | "center" | "right";
  scale?: number;
  date?: string;
  closing?: string;
  id?: number;
  token?: string;
  created?: number;
  locked?: boolean;
};
export async function api(
  path: string,
  data?: unknown,
  method = data ? "POST" : "GET",
) {
  const r = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Error(
      result.error ||
        (
          {
            401: "Sign in again to continue.",
            429: "Too many attempts. Please try later.",
            404: "This wish is unavailable or has been revoked.",
          } as Record<number, string>
        )[r.status] ||
        "Please try again.",
    );
  return result;
}
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [status, set] = useState("");
  return (
    <>
      <button
        type="button"
        className="primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set("Copied!");
            setTimeout(() => set(""), 2500);
          } catch {
            set("manual");
          }
        }}
      >
        <Copy size={16} />
        {status === "Copied!" ? status : label}
      </button>
      {status === "manual" && (
        <label>
          Copy this manually
          <input readOnly onFocus={(e) => e.target.select()} value={value} />
        </label>
      )}
    </>
  );
}
export function Credit() {
  return (
    <a
      className="credit"
      href="https://kusgr.com"
      target="_blank"
      rel="noopener noreferrer"
    >
      Made with care by Kusgr <ArrowUpRight aria-hidden size={14} />
    </a>
  );
}
export let remaining = Infinity;
export async function sync() {
  const start = performance.now(),
    data = await api("time");
  remaining = data.unlock - data.now + (start + performance.now()) / 2;
  return data.admin ? true : data.name;
}
export function Clock({ finish }: { finish?: () => void }) {
  const [secs, set] = useState(Infinity);
  useEffect(() => {
    function tick() {
      const n = Math.ceil((remaining - performance.now()) / 1000);
      set(n);
      if (n <= 0) {
        clearInterval(id);
        finish?.();
      }
    }
    const id = setInterval(tick, 250);
    tick();
    return () => clearInterval(id);
  }, [finish]);
  if (secs <= 0) return <h3>Happy New Year!</h3>;
  return (
    <div className="clock" aria-label="Countdown to midnight in India">
      {["Days", "Hours", "Minutes", "Seconds"].map((x, i) => (
        <div key={x}>
          {isFinite(secs)
            ? String(
                Math.floor(secs / [86400, 3600, 60, 1][i]) %
                  (i === 0 ? Infinity : i === 1 ? 24 : 60),
              ).padStart(2, "0")
            : "–"}
          <small>{x}</small>
        </div>
      ))}
    </div>
  );
}
export function Art({ i }: { i: number }) {
  return <div className={"art t" + i} role="img" aria-label={themes[i]} />;
}
export function Field({
  title,
  value,
  on,
  options,
  max = 64,
}: {
  title: string;
  value: string;
  on: (x: string) => void;
  options?: string[];
  max?: number;
}) {
  return (
    <label>
      {title}
      {options ? (
        <select value={value} onChange={(e) => on(e.target.value)}>
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : max > 200 ? (
        <textarea
          rows={5}
          maxLength={max}
          value={value}
          onChange={(e) => on(e.target.value)}
        />
      ) : (
        <input
          value={value}
          maxLength={max}
          onChange={(e) => on(e.target.value)}
        />
      )}
    </label>
  );
}
