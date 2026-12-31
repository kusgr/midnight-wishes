import { useState, useEffect, useRef } from "react";
import QR from "qrcode";
import { Wish, Field, CopyButton } from "./shared";
const styles = [
  "Soft Aesthetic",
  "Luxury Midnight",
  "Romantic Editorial",
  "Digital Scrapbook",
  "Minimal Typography",
  "Playful and Colourful",
  "Cosmic Celebration",
];
function download(src: string, name: string) {
  const a = document.createElement("a");
  a.download = name + ".png";
  a.href = src;
  a.click();
}
export default function Story({ w, close }: { w: Wish; close: () => void }) {
  const url = location.origin + "/w/" + w.token;
  const [i, set] = useState([0, 3, 1, 2, 5, 4][w.style]),
    [text, write] = useState("A little New Year surprise is waiting for you."),
    [qr, toggle] = useState(false),
    [caption, edit] = useState("Your New Year surprise is here ✨"),
    [ready, done] = useState(""),
    [saved, save] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stop = false;
    done("");
    async function draw() {
      await document.fonts.load('italic 500 100px "Cormorant Garamond"');
      await document.fonts.ready;
      const image = new Image(),
        code = new Image();
      image.src = i === 6 ? "/themes.webp" : "/sky.webp";
      code.src = await QR.toDataURL(url, {
        errorCorrectionLevel: "H",
        width: 600,
      });
      await Promise.all([image.decode(), code.decode()]);
      if (stop) return;
      const canvas = ref.current!,
        c = canvas.getContext("2d")!,
        g = c.createLinearGradient(0, 0, 600, 1920);
      g.addColorStop(
        0,
        [
          "#ffe2ec",
          "#090827",
          "#640f36",
          "#ffebcb",
          "#fffbf1",
          "#fe658c",
          "#221051",
        ][i],
      );
      g.addColorStop(
        1,
        [
          "#c2c3fc",
          "#24205b",
          "#240621",
          "#eed5b4",
          "#fffbf1",
          "#ffbd50",
          "#08062a",
        ][i],
      );
      c.fillStyle = g;
      c.fillRect(0, 0, 1080, 1920);
      if (i === 1)
        c.drawImage(
          image,
          0,
          0,
          image.width * 0.57,
          image.height,
          0,
          0,
          1080,
          1920,
        );
      if (i === 6) {
        c.globalAlpha = 0.48;
        c.drawImage(
          image,
          0,
          image.height / 2,
          image.width / 2,
          image.height / 2,
          -420,
          0,
          1920,
          1920,
        );
        c.globalAlpha = 1;
      }
      if (i === 3) {
        c.save();
        c.translate(540, 880);
        c.rotate(-0.05);
        c.fillStyle = "white";
        c.fillRect(-461, -580, 922, 1160);
        c.drawImage(image, -430, -550, 860, 520);
        c.restore();
      }
      if (i === 1 || i === 6) {
        c.fillStyle = "#08072666";
        c.fillRect(0, 0, 1080, 1920);
      }
      c.textAlign = "center";
      const ink = [
        "#552c62",
        "#ffe4ae",
        "#ffddda",
        "#472914",
        "#141219",
        "#331553",
        "#fff5fc",
      ][i];
      function line(t: string, y: number, size: number, serif = false) {
        c.font = serif
          ? "italic 500 " + size + 'px "Cormorant Garamond"'
          : size + 'px "DM Sans"';
        c.fillText(t, 540, y, 790);
      }
      c.fillStyle = ink;
      line("N E W   Y E A R", 260, 36);
      if (i === 3) c.fillStyle = "white";
      line("2027", 615, i === 5 ? 252 : 300, i !== 5);
      c.fillStyle = ink;
      line("For " + w.recipient, 827, 88, true);
      const parts = text.match(/.{1,24}(?:\s|$)|.{1,24}/gu) || [];
      parts.forEach((s, j) => line(s.trim(), 950 + 65 * j, 53));
      if (w.sender) line("From " + w.sender, 1250, 47, true);
      if (qr) c.drawImage(code, 415, 1410, 250, 250);
      line("Midnight Wishes", 1740, 34);
      done(code.src);
    }
    draw();
    return () => {
      stop = true;
    };
  }, [i, text, qr, url, w]);
  return (
    <main>
      <button onClick={close}>Back to studio</button>
      <h2>Instagram Story studio</h2>
      <div className="row">
        <canvas
          ref={ref}
          width="1080"
          height="1920"
          style={{ width: 290, maxWidth: "95%", borderRadius: 16 }}
        />
        <section style={{ maxWidth: 420 }}>
          <Field
            title="Story style"
            options={styles}
            value={styles[i]}
            on={(x) => set(styles.indexOf(x))}
          />
          <Field title="Public teaser" value={text} on={write} max={84} />
          <label>
            <input
              type="checkbox"
              checked={qr}
              onChange={(e) => toggle(e.target.checked)}
            />
            Include QR code
          </label>
          <button
            disabled={!ready}
            className="primary"
            onClick={() => {
              download(ref.current!.toDataURL(), "Midnight-Wishes");
              save(true);
            }}
          >
            Download Story image
          </button>
          <CopyButton value={url} label="Copy wish link" />
          <p>
            <button
              disabled={!ready}
              onClick={() => download(ready, "Wish-QR")}
            >
              Download QR
            </button>
          </p>
          <Field title="Share caption" value={caption} on={edit} max={180} />
          <a
            className="button"
            target="_blank"
            rel="noopener noreferrer"
            href={
              "https://wa.me/?text=" + encodeURIComponent(caption + " " + url)
            }
          >
            WhatsApp
          </a>
          {typeof navigator.share === "function" && (
            <button
              onClick={async () => {
                try {
                  await navigator.share({ text: caption, url });
                } catch (e) {
                  if ((e as Error).name !== "AbortError") throw e;
                }
              }}
            >
              Share link
            </button>
          )}
        </section>
      </div>
      <article>
        <h3>{saved ? "Your Story is almost ready ✨" : "How to share"}</h3>
        Download the image and copy your wish link. Create a Story in Instagram
        with the image. Choose Stickers → Link, paste your URL and label it
        “Open your surprise ✨”.
        <div
          style={{
            border: "1px solid #ccc",
            width: 115,
            height: 188,
            margin: "15px auto",
            paddingTop: 88,
            fontSize: 12,
          }}
        >
          2027
          <div style={{ marginTop: 20, border: "1px dashed gold" }}>
            Link sticker
          </div>
        </div>
        Place the sticker below your signature, above any QR code, then post.
      </article>
    </main>
  );
}
