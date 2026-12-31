import { Writer, Download } from "./Letter";
import { useState, useEffect, lazy } from "react";
import {
  api,
  blank,
  Wish,
  themes,
  styles,
  Field,
  Art,
  Clock,
  CopyButton,
  remaining,
} from "./shared";
import Greeting from "./Greeting";
import { JourneyEditor } from "./World";
const Story = lazy(() => import("./Story"));
const relations = [
  "Best friend",
  "Sister",
  "Brother",
  "Partner",
  "Someone special",
  "Mother",
  "Father",
  "Family",
  "Colleague",
  "Other",
];
const tones = [
  "Heart-touching",
  "Deeply emotional",
  "Romantic",
  "Grateful",
  "Nostalgic",
  "Supportive",
  "Inspirational",
  "Funny and playful",
  "Cute and wholesome",
  "Soft and comforting",
  "Hopeful and healing",
  "A little dramatic",
];
const messages = [
  "You made ordinary days worth remembering.",
  "You’re one of the reasons I made it through this year.",
  "My favourite place in 2027 will still be next to you.",
  "Thank you for showing up on the small days too.",
  "If I could keep one sound from this year, it would be us laughing.",
  "When January feels heavy, call me. I’ll be there.",
  "Here’s to starting the thing you keep dreaming about.",
  "Let’s make one resolution we can keep. Brunch?",
  "Sending a pocketful of tiny good days your way.",
  "I hope this year feels like a slow Sunday morning.",
  "May 2027 give you room to begin again.",
  "I’d relive the whole chaotic year just for our best five minutes.",
];
export default function Studio({ name }: { name: string }) {
  const [tab, selectTab] = useState(""),
    [list, load] = useState<Wish[]>([]),
    [edit, set] = useState<Wish>(),
    [preview, see] = useState<Wish>(),
    [story, share] = useState<Wish>(),
    [step, next] = useState(0),
    [query, search] = useState(""),
    [filter, choose] = useState("All"),
    [sort, order] = useState("Newest"),
    [saveError, setSaveError] = useState(""),
    [busy, wait] = useState(false),
    [unlocked, unlock] = useState(remaining <= performance.now());
  const [key, keyFor] = useState(""),
    [saved, report] = useState("");
  useEffect(() => {
    api("time").then(({ studioId }) => {
      if (!studioId) return;
      const k = "writing-" + studioId;
      keyFor(k);
      const old = sessionStorage.getItem(k);
      if (old && !edit) {
        set(JSON.parse(old));
        next(2);
      }
    });
  }, []);
  useEffect(() => {
    if (!key || !edit) return;
    try {
      const { photos, music, voice, ...draft } = edit;
      sessionStorage.setItem(key, JSON.stringify(draft));
      report("Autosaved in this tab");
    } catch {
      report("Autosave unavailable · save a draft");
    }
  }, [edit, key]);
  function finish() {
    setSaveError("");
    sessionStorage.removeItem(key);
    set(undefined);
  }
  async function refresh() {
    load(await api("list"));
  }
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    selectTab("");
    window.scrollTo(0, 0);
  }, [step, preview, story, !!edit]);
  const status = (w: Wish) =>
    !w.token ? "Drafts" : unlocked ? "Unlocked" : "Scheduled";
  const items = list.filter(
    (w) =>
      (filter === "All" || status(w) === filter) &&
      [w.recipient, w.relation, themes[w.theme]]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  if (sort === "Oldest") items.reverse();
  if (sort === "Name")
    items.sort((a, b) => a.recipient.localeCompare(b.recipient));
  if (preview) return <Greeting wish={preview} close={() => see(undefined)} />;
  if (story) return <Story w={story} close={() => share(undefined)} />;
  if (edit) {
    const w = edit,
      update = (patch: Partial<Wish>) => set({ ...w, ...patch });
    const field = (
      k:
        | "recipient"
        | "relation"
        | "sender"
        | "intro"
        | "message"
        | "note"
        | "tone",
      title: string,
      options?: string[],
      max = 64,
    ) => (
      <Field
        title={title}
        value={w[k]}
        options={options}
        max={max}
        on={(v) => {
          update({ [k]: v });
          selectTab(
            ["sender", "recipient"].includes(k) ? "Countdown" : "Letter",
          );
        }}
      />
    );
    const missingStep = !w.recipient.trim() ? 0 : !w.message.trim() ? 2 : null;
    async function save(publish: boolean) {
      if (publish && missingStep !== null) {
        next(missingStep);
        return;
      }
      if (
        !publish &&
        w.token &&
        !confirm("Revoke this link and return to drafts?")
      )
        return;
      setSaveError("");
      wait(true);
      try {
        const { photos, voice, music, ...fields } = w;
        const meta = await api("save", { ...fields, publish });
        if (!meta.id || (publish && !meta.token))
          throw new Error(
            "Save could not be confirmed. Check your studio before retrying.",
          );
        finish();
        if (publish) share({ ...w, ...meta });
        // A list refresh is independent of the confirmed save.
        const item = { created: Date.now(), ...fields, ...meta };
        load((items) => [item, ...items.filter((wish) => wish.id !== item.id)]);
        refresh().catch(() => {
          // Keep the saved item available while offline.
        });
      } catch (error) {
        setSaveError(
          error instanceof TypeError
            ? "Connection lost. Your wish is still here. Check your studio before retrying."
            : error instanceof Error
              ? error.message
              : "Could not save your wish.",
        );
      } finally {
        wait(false);
      }
    }
    const mode =
      tab ||
      ["Countdown", "Reveal", "Letter", "Lanterns", "Lanterns", "Lanterns"][
        step
      ];
    const everyone = w.relation === "Everyone";
    const suggestion =
      (everyone
        ? "To all of you"
        : w.relation === "Other"
          ? "Dear " + w.recipient
          : "To my " + w.relation.toLowerCase()) +
      ", " +
      messages[tones.indexOf(w.tone)];
    return (
      <main className="maker">
        <button
          onClick={() => {
            if (confirm("Discard unsaved changes?")) finish();
          }}
        >
          Back to studio
        </button>
        <button onClick={() => see(w)}>Preview as recipient</button>
        <button
          onClick={() => document.getElementById("live")?.scrollIntoView()}
        >
          Live preview
        </button>
        <div className="workspace" id="settings">
          <section className="panel">
            Step {step + 1} of 6
            <h2>
              {
                [
                  "Who is this for?",
                  "Choose the experience",
                  "Write your wish",
                  "A sky full of wishes",
                  "Write the reveals",
                  "Ready for midnight?",
                ][step]
              }
            </h2>
            {step === 0 && (
              <>
                <button
                  className={!everyone ? "primary" : ""}
                  onClick={() =>
                    everyone &&
                    update({ relation: "Best friend", recipient: "" })
                  }
                >
                  Individual wish
                </button>
                <button
                  className={everyone ? "primary" : ""}
                  onClick={() =>
                    update({ relation: "Everyone", recipient: "Everyone" })
                  }
                >
                  Wish for everyone
                </button>
                {!everyone && (
                  <>
                    {field("recipient", "Recipient name")}
                    {field("relation", "Relationship", relations)}
                  </>
                )}
                {field(
                  "sender",
                  "Signature visible on the countdown · leave blank to hide",
                )}
                {field("intro", "Opening line", undefined, 180)}
              </>
            )}
            {step === 1 && (
              <>
                <div className="cards">
                  {themes.map((x, i) => (
                    <div key={x}>
                      <Art i={i} />
                      <button
                        className={i === w.theme ? "primary" : ""}
                        onClick={() => {
                          update({ theme: i });
                          selectTab("Reveal");
                        }}
                      >
                        {x}
                      </button>
                      <button onClick={() => see({ ...w, theme: i })}>
                        Preview
                      </button>
                    </div>
                  ))}
                </div>
                <Field
                  title="Wish aesthetic"
                  value={styles[w.style]}
                  options={styles}
                  on={(v) => {
                    update({ style: styles.indexOf(v) });
                    selectTab("Letter");
                  }}
                />
              </>
            )}
            {step === 2 && (
              <>
                {field("tone", "Tone", tones)}
                <p>{suggestion}</p>
                <button
                  onClick={() =>
                    update({
                      message: [w.message, suggestion]
                        .filter(Boolean)
                        .join("\n")
                        .slice(0, 4000),
                    })
                  }
                >
                  Append suggestion
                </button>
                {field("intro", "Opening line", undefined, 180)}
                <Writer
                  w={w}
                  update={(patch) => {
                    update(patch);
                    selectTab("Letter");
                  }}
                />
                <small>{saved}</small>
                {field("note", "Additional note", undefined, 600)}
              </>
            )}
            {step === 3 && (
              <JourneyEditor
                w={w}
                update={(patch) => {
                  selectTab("Lanterns");
                  update(patch);
                }}
                extras={false}
              />
            )}
            {step === 4 && (
              <>
                <JourneyEditor
                  w={w}
                  update={(patch) => {
                    selectTab("Lanterns");
                    update(patch);
                  }}
                  extras
                />
                {field("note", "A little note", undefined, 600)}
                <label>
                  <input
                    type="checkbox"
                    checked={w.extra}
                    onChange={(e) => {
                      update({ extra: e.target.checked });
                      selectTab("Letter");
                    }}
                  />
                  Hide this note until tapped
                </label>
              </>
            )}
            {step === 5 && (
              <>
                <h3>{w.recipient}</h3>
                <p>{themes[w.theme]} · Opens 1 January 2027 at midnight IST</p>
              </>
            )}
            <hr />
            <button
              className="jump"
              onClick={() => document.getElementById("live")?.scrollIntoView()}
            >
              See changes
            </button>
            {missingStep === step && (
              <p role="alert">
                {step === 0
                  ? "Enter a recipient name or choose Wish for everyone."
                  : "Write a personal message in the letter or tap Append suggestion."}
              </p>
            )}
            {saveError && <p role="alert">{saveError}</p>}
            {step > 0 && <button onClick={() => next(step - 1)}>Back</button>}
            <button disabled={busy} onClick={() => save(false)}>
              Save draft
            </button>
            {step < 5 ? (
              <button
                className="primary"
                disabled={busy || missingStep === step}
                onClick={async (e) => {
                  if (
                    step === 2 &&
                    !matchMedia("(prefers-reduced-motion: reduce)").matches
                  ) {
                    wait(true);
                    await document
                      .querySelector(".cosmos")
                      ?.animate(
                        [
                          { opacity: 1 },
                          {
                            opacity: 0,
                            transform:
                              "perspective(700px) rotateX(46deg) scale(.7)",
                          },
                        ],
                        360,
                      )
                      .finished.catch(() => {});
                    wait(false);
                  }
                  next(step + 1);
                }}
              >
                Continue
              </button>
            ) : (
              <button
                className="primary"
                disabled={busy}
                onClick={() => save(true)}
              >
                Publish wish
              </button>
            )}
          </section>
          <aside id="live" className="live">
            <h3>Live preview</h3>
            <div className="modes">
              {["Countdown", "Lanterns", "Reveal", "Letter"].map((x) => (
                <button
                  key={x}
                  aria-pressed={mode === x}
                  onClick={() => selectTab(x)}
                >
                  {x}
                </button>
              ))}
            </div>
            <Greeting
              key={[mode, w.theme, w.world, w.item, w.friend, w.extra].join(
                "-",
              )}
              wish={w}
              view={mode}
            />
            {(step === 0 || step === 2) && <p>Suggested line · {suggestion}</p>}
            <button onClick={() => see(w)}>Play from the start</button>
            <button
              className="jump"
              onClick={() =>
                document.getElementById("settings")?.scrollIntoView()
              }
            >
              Back to options
            </button>
          </aside>
        </div>
      </main>
    );
  }
  return (
    <main>
      <h2>Welcome back, {name} ✨</h2>
      <Clock finish={() => unlock(true)} />
      <p>
        <button
          className="primary big"
          onClick={() => {
            next(0);
            set({ ...blank, sender: name });
          }}
        >
          Create new wish
        </button>
      </p>
      <div className="row">
        {["All", "Drafts", "Scheduled", "Unlocked"].map((x) => (
          <button
            key={x}
            className={filter === x ? "primary" : ""}
            onClick={() => choose(x)}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="row">
        <Field title="Search wishes" value={query} on={search} />
        <Field
          title="Sort by"
          value={sort}
          options={["Newest", "Oldest", "Name"]}
          on={order}
        />
      </div>
      {!items.length && (
        <article>
          <h3>{list.length ? "No matches" : "Your first wish starts here"}</h3>
          <p>
            {list.length
              ? "Try another name or filter."
              : "Think of someone who made this year brighter."}
          </p>
        </article>
      )}
      {items.map((w) => {
        const path = "item/" + w.id;
        return (
          <article key={w.id}>
            <h3>{w.recipient || "Untitled"}</h3>
            <p>
              {w.relation} · {themes[w.theme]} ·{" "}
              {new Date(w.created!).toLocaleDateString()} ·{" "}
              {w.token ? status(w) : "Draft"}
            </p>
            <Download w={w} />
            <button onClick={async () => see(await api(path))}>Preview</button>
            <button
              onClick={async () => {
                next(0);
                set({ ...blank, ...(await api(path)) });
              }}
            >
              Edit
            </button>
            <button
              onClick={async () => {
                await api("save", {
                  ...w,
                  duplicateOf: w.id,
                  id: undefined,
                  publish: false,
                });
                choose("All");
                search("");
                refresh();
              }}
            >
              Duplicate
            </button>
            {w.token && (
              <>
                <button onClick={() => share(w)}>Share & download Story</button>
                <CopyButton
                  label="Copy link"
                  value={location.origin + "/w/" + w.token}
                />
              </>
            )}
            <button
              onClick={async () => {
                if (confirm("Delete wish and revoke its link?")) {
                  await api(path, {}, "DELETE");
                  refresh();
                }
              }}
            >
              Delete
            </button>
          </article>
        );
      })}
      <button
        onClick={async () => {
          sessionStorage.removeItem(key);
          await api("logout", {});
          location.reload();
        }}
      >
        Sign out
      </button>
      <button
        onClick={async () => {
          if (confirm("Permanently delete your account and all wishes?")) {
            sessionStorage.removeItem(key);
            await api("account", {}, "DELETE");
            location.reload();
          }
        }}
      >
        Delete account
      </button>
    </main>
  );
}
