
const express = require("express");
const crypto = require("crypto");
const { Telegraf } = require("telegraf");

const app = express();
const bot = new Telegraf(process.env.BOT_TOKEN);

app.use(express.json({ limit: "8mb" }));
app.use(express.static("public"));

function verifyTelegram(initData) {
  if (!initData || !process.env.BOT_TOKEN) return null;

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");

  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) return null;

  const authDate = Number(params.get("auth_date"));

  if (!authDate || Math.abs(Date.now() / 1000 - authDate) > 86400) {
    return null;
  }

  const data = [...params.entries()]
    .filter(([key]) => key !== "hash")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secret = crypto
    .createHmac("sha256", "WebAppData")
    .update(process.env.BOT_TOKEN)
    .digest();

  const calculated = crypto
    .createHmac("sha256", secret)
    .update(data)
    .digest();

  const received = Buffer.from(hash, "hex");

  if (!crypto.timingSafeEqual(calculated, received)) return null;

  try {
    return JSON.parse(params.get("user"));
  } catch {
    return null;
  }
}

bot.start((ctx) => {
  ctx.reply("مرحباً بك في My Camera Bot 📸", {
    reply_markup: {
      keyboard: [[{
        text: "📸 فتح الكاميرا",
        web_app: { url: process.env.APP_URL }
      }]],
      resize_keyboard: true
    }
  });
});

app.post("/send-photo", async (req, res) => {
  try {
    const user = verifyTelegram(req.body.initData);

    if (!user || String(user.id) !== String(process.env.OWNER_ID)) {
      return res.status(403).send("Unauthorized");
    }

    const photo = req.body.photo;

    if (typeof photo !== "string" ||
        !photo.startsWith("data:image/jpeg;base64,")) {
      return res.status(400).send("Invalid image");
    }

    const buffer = Buffer.from(photo.split(",")[1], "base64");

    if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
      return res.status(413).send("Image too large");
    }

    await bot.telegram.sendPhoto(
      Number(process.env.OWNER_ID),
      { source: buffer }
    );

    res.json({ success: true });

  } catch (error) {
    console.error(error);
    res.status(500).send("Server error");
  }
});

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log("My Camera Bot is running");
});

bot.launch();

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
