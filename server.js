import express from "express";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static("."));

async function safeJson(url, options = {}) {
  try {
    const r = await fetch(url, {
      ...options,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json,text/plain,*/*",
        ...(options.headers || {})
      }
    });

    if (!r.ok) {
      console.log("Roblox request failed:", r.status, url);
      return null;
    }

    return await r.json();
  } catch (e) {
    console.log("Roblox request error:", e.message, url);
    return null;
  }
}

async function getAvatar(userId) {
  const urls = [
    `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=150x150&format=Png&isCircular=false`,
    `https://thumbnails.roproxy.com/v1/users/avatar-headshot?userIds=${userId}&size=150x150&format=Png&isCircular=false`
  ];

  for (const url of urls) {
    const j = await safeJson(url);
    const img = j?.data?.[0]?.imageUrl;
    if (img) return img;
  }

  return `https://www.roblox.com/headshot-thumbnail/image?userId=${userId}&width=150&height=150&format=png`;
}

app.get("/api/roblox-users", async (req, res) => {
  const username = String(req.query.username || "").trim();

  if (username.length < 3) {
    return res.json({ users: [] });
  }

  const found = new Map();

  async function add(user) {
    if (!user || !user.id || !user.name || found.has(user.id)) return;

    found.set(user.id, {
      id: user.id,
      name: user.name,
      displayName: user.displayName || user.name,
      avatar: await getAvatar(user.id)
    });
  }

  const exactUrls = [
    "https://users.roblox.com/v1/usernames/users",
    "https://users.roproxy.com/v1/usernames/users"
  ];

  for (const url of exactUrls) {
    const j = await safeJson(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: true })
    });

    for (const u of (j?.data || [])) await add(u);
  }

  const searchUrls = [
    `https://users.roblox.com/v1/users/search?keyword=${encodeURIComponent(username)}&limit=10`,
    `https://users.roproxy.com/v1/users/search?keyword=${encodeURIComponent(username)}&limit=10`
  ];

  for (const url of searchUrls) {
    const j = await safeJson(url);
    for (const u of (j?.data || [])) await add(u);
  }

  res.json({
    users: Array.from(found.values()),
    query: username
  });
});

app.get("*", (req, res) => {
  res.sendFile(process.cwd() + "/index.html");
});

app.listen(PORT, () => {
  console.log("Robux UI server running on port " + PORT);
});