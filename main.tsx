import Admin from "./Admin";
import { createRoot } from "react-dom/client";
import { lazy, Suspense, useEffect, useState } from "react";
import { MoonStar, Sparkles, KeyRound, ArrowRight } from "lucide-react";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "./style.css";
import {
  Credit,
  Clock,
  CopyButton,
  sync,
  api,
  themes,
  Art,
  blank,
} from "./shared";
import Greeting from "./Greeting";
const Studio = lazy(() => import("./Studio"));
const token = location.pathname.split("/")[2];
function Landing({ go }: { go: (s: string) => void }) {
  const [demo, set] = useState(-1);
  if (demo >= 0)
    return (
      <Greeting
        wish={{
          ...blank,
          theme: demo,
          world: demo % 3,
          friend: (demo + 2) % 3,
          item: demo % 3,
          recipient: "Mira",
          sender: "Aarav",
          intro: "Happy New Year, Mira",
          message:
            "I still smile when I think of us missing the last bus and walking home singing. Here’s to another year of taking the long way together.",
        }}
        close={() => set(-1)}
      />
    );
  return (
    <>
      <section
        className="hero"
        onPointerMove={(e) =>
          e.currentTarget.style.setProperty(
            "--drift",
            (e.clientX / innerWidth - 0.5) * 12 + "px",
          )
        }
      >
        <div className="stars">
          {Array.from({ length: 80 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 71) % 100) + "%",
                top: ((i * 43) % 81) + "%",
                animationDelay: -i * 0.33 + "s",
              }}
            />
          ))}
        </div>
        <header>
          <a className="logo" href="/">
            <MoonStar />
            Midnight Wishes
          </a>
          <nav>
            <a href="#themes">Themes</a>
            <a href="#how">How it works</a>
            <button onClick={() => go("login")}>
              <KeyRound size={16} />
              Access code
            </button>
          </nav>
        </header>
        <div className="center">
          <div className="year" aria-hidden>
            2027
          </div>
          <h1>
            Make Someone’s First Moment
            <br /> of 2027 <em>Unforgettable.</em>
          </h1>
          <p>
            Some wishes deserve more than a message.
            <br />
            Create a little moment they’ll remember.
          </p>
          <button className="primary big" onClick={() => go("register")}>
            <Sparkles size={20} />
            Create Your Wish
            <ArrowRight size={19} />
          </button>
          <Clock />
        </div>
      </section>
      <section className="wide" id="themes">
        <h2>Preview a wish</h2>
        <div className="cards">
          {themes.map((x, i) => (
            <button
              key={x}
              onClick={() => {
                set(i);
                scrollTo(0, 0);
              }}
            >
              <Art i={i} />
              {x}
            </button>
          ))}
        </div>
        <h2 id="how">How it works</h2>
        <div className="steps">
          {[
            "Choose a theme and someone special.",
            "Write a wish and hide three messages in glowing lanterns.",
            "Share the link. It opens at midnight on 1 January 2027, India time.",
          ].map((x, i) => (
            <p key={x}>
              <em>0{i + 1}</em>
              {x}
            </p>
          ))}
        </div>
        <button onClick={() => go("login")}>
          Already have an access code?
        </button>
      </section>
    </>
  );
}
function Auth({ mode, go }: { mode: string; go: (s: string) => void }) {
  const [code, set] = useState(""),
    login = mode === "login";
  return (
    <main>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          const { code } = await api("auth", data);
          code ? set(code) : location.reload();
        }}
      >
        <MoonStar size={44} />
        {code ? (
          <>
            <h2>Keep your access code</h2>
            <p>Save this now. Without it you can lose access permanently.</p>
            <code>{code}</code>
            <CopyButton value={code} label="Copy code" />
            <a className="button" href="/">
              Open studio
            </a>
          </>
        ) : (
          <>
            <h2>{login ? "Welcome back" : "Create your studio"}</h2>
            {login ? (
              <label>
                Access code
                <input
                  required
                  type="password"
                  name="code"
                  autoComplete="current-password"
                />
              </label>
            ) : (
              <>
                <label>
                  Your name
                  <input name="name" required maxLength={48} />
                </label>
                <label>
                  Mobile number
                  <input
                    type="tel"
                    name="phone"
                    required
                    pattern="[+]?[0-9]{7,15}"
                    title="7 to 15 digits, optionally starting with +"
                  />
                </label>
                <p>Keep your code safe. There’s no phone recovery.</p>
              </>
            )}
            <button className="primary">
              {login ? "Sign in" : "Get my access code"}
            </button>
            <button
              type="button"
              onClick={() => go(login ? "register" : "login")}
            >
              {login ? "Create a profile" : "Already have an access code?"}
            </button>
          </>
        )}
      </form>
      <a href="/">Back home</a>
    </main>
  );
}
function App() {
  const [mode, go] = useState("home"),
    [name, set] = useState(""),
    [error, warn] = useState("");
  useEffect(() => {
    window.onunhandledrejection = (e) => {
      e.preventDefault();
      warn(e.reason.message);
    };
    sync().then((n) => (n === true ? go("admin") : set(n || "")));
    const id = setInterval(sync, 60000);
    return () => clearInterval(id);
  }, []);
  return (
    <Suspense fallback={<main>Loading…</main>}>
      {error && (
        <button role="alert" className="error" onClick={() => warn("")}>
          {error} ×
        </button>
      )}
      {token ? (
        <Greeting token={token} />
      ) : mode === "admin" ? (
        <Admin />
      ) : name ? (
        <Studio name={name} />
      ) : mode === "home" ? (
        <Landing go={go} />
      ) : (
        <Auth mode={mode} go={go} />
      )}
      <footer>
        {!token && (
          <>
            <button
              onClick={() =>
                alert(
                  "We store your name, phone, wishes and media on this server. An essential cookie keeps you signed in for seven days. Link holders see the recipient, theme and visible signature before midnight and all greeting content afterwards. Delete wishes or your account in the studio. Shared copies may persist.",
                )
              }
            >
              Privacy
            </button>
            <button
              onClick={() =>
                alert(
                  "Only upload content you have permission to share. Keep access codes private and share links carefully. Do not post harmful or unlawful material. You can revoke links by returning wishes to drafts.",
                )
              }
            >
              Terms
            </button>
          </>
        )}
        <Credit />
      </footer>
    </Suspense>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

