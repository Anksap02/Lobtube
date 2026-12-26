const sideways = () => {
  const o = screen.orientation && screen.orientation.type;
  document.documentElement.classList.toggle(
    "land",
    innerWidth > innerHeight || (o ? o.startsWith("landscape") : screen.width > screen.height)
  );
};
addEventListener("resize", sideways);
screen.orientation?.addEventListener?.("change", sideways);
sideways();

let liked = {}, dis = {}, me = "local_user", ch = {}, open = null;

try {
  const saved = JSON.parse(localStorage.lob || "{}");
  liked = saved.liked || {};
  dis = saved.dis || {};
  ch = saved.ch || {};
} catch (e) {}

const save = () => {
  try {
    const cleanCh = JSON.parse(JSON.stringify(ch));
    for (const u in cleanCh) {
      if (cleanCh[u].videos) {
        cleanCh[u].videos = cleanCh[u].videos.filter(v => !v.isSessionBlob);
      }
    }
    localStorage.lob = JSON.stringify({ liked, dis, ch: cleanCh });
  } catch (e) {}
};

const $ = s => document.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};
const say = t => ($("#msg").textContent = t);

let inn = false;
try {
  inn = localStorage.lobin === "1";
} catch (e) {}

const account = () => ch[me] && ch[me].user && ch[me].name;
const mine = () => inn && account();

function setIn(on) {
  inn = on;
  try {
    localStorage.lobin = on ? "1" : "";
  } catch (e) {}
  header();
}

const person = '<svg width="72" height="72" viewBox="0 0 72 72" fill="currentColor" aria-hidden="true"><circle cx="36" cy="28" r="13"/><path d="M11 72c2-17 12-25 25-25s23 8 25 25z"/></svg>';

function side() {
  const n = mine();
  const av = el("div", "av");
  const b = el("button", "", n ? "Log out" : "Log in");

  if (n) av.textContent = String(n)[0].toUpperCase();
  else av.innerHTML = person;

  b.onclick = n
    ? () => {
        setIn(false);
        say("Logged out.");
        home();
      }
    : loginScreen;

  const items = [av, el("b", "", n ? String(n) : "Guest mode"), b];

  if (n) {
    const plus = el("button", "plus", "+");
    plus.setAttribute("aria-label", "Post a video");
    plus.onclick = () => $("#file").click();
    items.unshift(plus);
  }
  $("#side").replaceChildren(...items);
}

async function hash(pw, salt) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 200000, hash: "SHA-256" },
    k,
    256
  );
  return Array.from(new Uint8Array(bits), x => x.toString(16).padStart(2, "0")).join("");
}

function field(label, type) {
  const i = el("input");
  i.type = type || "text";
  i.placeholder = label;
  i.setAttribute("aria-label", label);
  i.style.cssText = "display:block;width:100%;margin-bottom:10px;border:1px solid var(--mute)";
  return i;
}

function form(title, fields, label, submit, note, linkText, go) {
  open = null;
  say("");
  const w = el("div", "watch");
  const b = el("button", "on", label);
  const p = el("p", "m", note);
  const l = el("button", "link", linkText);

  b.onclick = async () => {
    b.disabled = true;
    try {
      const err = await submit();
      if (err) say(err);
      else {
        setIn(true);
        say("You’re logged in.");
        home();
      }
    } catch (e) {
      say("Something went wrong. Please try again.");
    }
    b.disabled = false;
  };

  l.onclick = go;
  const foot = el("p", "m");
  foot.append(l);

  const back = el("button", "", "← Back");
  back.setAttribute("aria-label", "Back to all videos");
  back.onclick = () => {
    say("");
    home();
  };

  w.append(back, el("h2", "", title), p, ...fields, b, foot);
  $("#view").replaceChildren(w);
}

function loginScreen() {
  const u = field("Username");
  const pw = field("Password", "password");
  pw.maxLength = 20;

  form(
    "Log in",
    [u, pw],
    "Log in",
    async () => {
      if (!account() || !ch[me].auth) return "No account yet. Choose Sign up.";
      const a = ch[me].auth;
      if (
        u.value.trim().toLowerCase() !== String(ch[me].user).toLowerCase() ||
        (await hash(pw.value, a.salt)) !== a.hash
      ) {
        return "Wrong username or password.";
      }
    },
    "",
    "New here? Sign up",
    signupScreen
  );
}

function signupScreen() {
  const u = field("Username");
  const n = field("Display name");
  const pw = field("Password (8 to 20 characters)", "password");
  u.maxLength = 20;
  n.maxLength = 40;
  pw.maxLength = 20;

  form(
    "Sign up",
    [u, n, pw],
    "Create account",
    async () => {
      const user = u.value.trim();
      const name = n.value.trim();
      if (!/^[A-Za-z0-9_.]{3,20}$/.test(user)) {
        return "Usernames are 3 to 20 letters, numbers, dots or underscores.";
      }
      if (!name) return "Enter a display name.";
      if (pw.value.length < 8 || pw.value.length > 20) {
        return "Passwords must be 8 to 20 characters.";
      }
      if (account()) return "You already have an account. Choose Log in.";

      const salt = crypto.randomUUID();
      const hashed = await hash(pw.value, salt);

      update(me, d => {
        d.user = user;
        d.name = name;
        d.auth = { salt, hash: hashed };
      });
    },
    "Don’t reuse a password from another site.",
    "Already have an account? Log in",
    loginScreen
  );
}

const nameOf = id => String((ch[id] && ch[id].name) || "LobTube");

function videos() {
  const a = [];
  for (const [u, c] of Object.entries(ch)) {
    for (const v of c.videos || []) {
      a.push({ ...v, by: u });
    }
  }
  return a.sort((x, y) => y.at - x.at);
}

function update(uid, fn) {
  if (!ch[uid]) ch[uid] = {};
  fn(ch[uid]);
  save();
}

const thumbIcon = down =>
  `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-4px;margin-right:6px${down ? ";transform:rotate(180deg)" : ""}"><path d="M3 10h4v11H3zM7 11l4-8c2 0 3 1 3 3l-1 3h6c1 0 2 1 2 2l-2 8c0 1-1 2-2 2H7"/></svg>`;

function header() {
  side();
}

function home() {
  open = null;
  const q = $("#q").value.toLowerCase();
  const g = el("div", "grid");
  const list = videos().filter(v => (v.t + nameOf(v.by)).toLowerCase().includes(q));

  for (const v of list) {
    const b = el("button", "v");
    const t = el("div", "th", "▶");
    t.style.background = "linear-gradient(135deg,#4a7bd0,#022d74)";
    b.append(t, el("b", "", String(v.t)), el("span", "m", nameOf(v.by)));
    b.onclick = () => watch(v);
    g.append(b);
  }

  if (!list.length) {
    g.append(el("p", "m", q ? "No matches. Try another search." : "No videos yet. Log in and click + to post one!"));
  }
  $("#view").replaceChildren(g);
}

function comments() {
  if (!open) return;
  const all = [];
  for (const [u, c] of Object.entries(ch)) {
    for (const m of c.comments || []) {
      if (m.v === open) all.push({ ...m, u });
    }
  }

  $("#list").replaceChildren(
    ...all
      .sort((a, b) => b.at - a.at)
      .map(m => {
        const p = el("p");
        p.append(el("b", "", nameOf(m.u)), el("br"), String(m.text));
        return p;
      })
  );

  if (!all.length) $("#list").append(el("p", "m", "No comments yet."));
}

function watch(v) {
  open = v.id;
  const w = el("div", "watch");
  const p = el("video");
  p.src = v.url;
  p.controls = true;

  const acts = el("div", "acts");
  const l = el("button");
  const d = el("button");

  const paint = () => {
    for (const [b, on, label, down] of [
      [l, liked[v.id], "Like", false],
      [d, dis[v.id], "Dislike", true]
    ]) {
      b.innerHTML = thumbIcon(down) + label;
      b.className = on ? "on" : "";
      b.setAttribute("aria-pressed", !!on);
    }
  };

  l.onclick = () => {
    liked[v.id] = !liked[v.id];
    delete dis[v.id];
    save();
    paint();
  };
  d.onclick = () => {
    dis[v.id] = !dis[v.id];
    delete liked[v.id];
    save();
    paint();
  };
  paint();
  acts.append(l, d);

  if (inn && (!v.by || v.by === me)) {
    const x = el("button", "", "Delete video");
    let sure = false;
    x.onclick = () => {
      if (!sure) {
        sure = true;
        x.textContent = "Delete video?";
        return;
      }
      if (v.url && v.isSessionBlob) URL.revokeObjectURL(v.url);
      if (v.by) {
        update(v.by, c => (c.videos = (c.videos || []).filter(a => a.id !== v.id)));
      }
      home();
    };
    acts.append(x);
  }

  const row = el("div", "acts");
  if (mine()) {
    const i = el("input");
    const b = el("button", "on", "Post comment");
    i.placeholder = "Add a comment";
    i.maxLength = 500;
    i.setAttribute("aria-label", "Comment");

    b.onclick = () => {
      const text = i.value.trim();
      if (!text) return;
      update(me, c => (c.comments = [...(c.comments || []), { v: v.id, text, at: Date.now() }]));
      i.value = "";
      comments();
    };
    row.append(i, b);
  } else {
    const b = el("button", "on", "Log in to comment");
    b.onclick = loginScreen;
    row.append(b);
  }

  const list = el("div");
  list.id = "list";
  const back = el("button", "", "← Back");
  back.setAttribute("aria-label", "Back to all videos");
  back.style.marginBottom = "12px";
  back.onclick = home;

  w.append(back, p, el("h2", "", String(v.t)), el("div", "m", nameOf(v.by)), acts, el("h3", "", "Comments"), row, list);
  $("#view").replaceChildren(w);
  comments();
  scrollTo(0, 0);
}

$("#home").onclick = () => {
  $("#q").value = "";
  home();
};
$("#q").oninput = home;

$("#file").onchange = async e => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f || !mine()) return;

  const secs = await new Promise(done => {
    const m = document.createElement("video");
    const u = URL.createObjectURL(f);
    const end = d => {
      URL.revokeObjectURL(u);
      done(d);
    };
