import { useState, useEffect } from "react";
import { api, CopyButton, Field, themes } from "./shared";
type Profile = {
  id: number;
  name: string;
  phone: string;
  paused: number;
  count: number;
};
type Entry = {
  id: number;
  theme: number;
  created: number;
  token: string | null;
};
export default function Admin() {
  const [users, set] = useState<Profile[]>([]),
    [user, select] = useState<Profile>(),
    [query, search] = useState(""),
    [items, list] = useState<Entry[]>([]);
  async function refresh() {
    set(await api("admin/users"));
  }
  useEffect(() => {
    refresh();
  }, []);
  async function act(action: string) {
    if (!user) return;
    if (
      action !== "save" &&
      !confirm("Confirm " + action + " for " + user.name + "?")
    )
      return;
    await api("admin/users/" + user.id, {
      action,
      name: user.name,
      phone: user.phone,
    });
    select(undefined);
    await refresh();
  }
  return (
    <main>
      <h2>Creator administration</h2>
      <button
        onClick={async () => {
          await api("admin/logout", {});
          location.reload();
        }}
      >
        Sign out
      </button>
      {user ? (
        <section className="panel">
          <h3>Profile #{user.id}</h3>
          <Field
            title="Display name"
            value={user.name}
            on={(name) => select({ ...user, name })}
          />
          <Field
            title="Mobile number"
            value={user.phone}
            on={(phone) => select({ ...user, phone })}
          />
          <button className="primary" onClick={() => act("save")}>
            Save profile
          </button>
          <button onClick={() => act("logout")}>End sessions</button>
          <button onClick={() => act(user.paused ? "resume" : "suspend")}>
            {user.paused ? "Resume" : "Suspend"}
          </button>
          <button onClick={() => select(undefined)}>All users</button>
          <h3>Wishes · {items.length}</h3>
          {items.map((i) => {
            const url = i.token ? location.origin + "/w/" + i.token : null;
            return (
              <article key={i.id}>
                <strong>
                  Wish #{i.id} · {themes[i.theme]}
                </strong>
                <p>
                  {new Date(i.created).toLocaleDateString()} ·{" "}
                  {url ? "Published" : "Draft"}
                </p>
                {url && (
                  <>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ overflowWrap: "anywhere", color: "inherit" }}
                    >
                      {url}
                    </a>
                    <div>
                      <CopyButton value={url} label="Copy wish link" />
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </section>
      ) : (
        <section className="panel">
          <Field
            title={"Search " + users.length + " users by name or phone"}
            value={query}
            on={search}
          />
          {users
            .filter((u) =>
              (u.name + " " + u.phone)
                .toLowerCase()
                .includes(query.toLowerCase()),
            )
            .map((u) => (
              <div className="row" key={u.id}>
                <b>{u.name}</b>
                {u.phone} · {u.count} wishes {u.paused ? " · Suspended" : ""}
                <button
                  onClick={async () => {
                    list(await api("admin/users/" + u.id));
                    select(u);
                  }}
                >
                  View profile
                </button>
              </div>
            ))}
        </section>
      )}
    </main>
  );
}
