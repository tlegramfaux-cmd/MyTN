
const express = require("express");
const { Telegraf } = require("telegraf");

const app = express();
const bot = new Telegraf(process.env.BOT_TOKEN);

app.use(express.json({ limit: "10mb" }));
app.use(express.static("public"));

bot.start((ctx) => {
  ctx.reply("أهلاً بك! افتح تطبيق الكاميرا:", {
    reply_markup: {
      keyboard: [[{
        text: "📸 فتح الكاميرا",
        web_app: {
          url: process.env.APP_URL
        }
      }]],
      resize_keyboard: true
    }
  });
});

app.post("/send-photo", async (req, res) => {
  try {
    const { photo, userId } = req.body;

    if (!photo || !userId || !/^\d+$/.test(String(userId))) {
      return res.status(400).send("Invalid data");
    }

    if (String(userId) !== String(process.env.OWNER_ID)) {
      return res.status(403).send("Not authorized");
    }

    const buffer = Buffer.from(photo, "base64");

    if (buffer.length > 5 * 1024 * 1024) {
      return res.status(413).send("Image too large");
    }

    await bot.telegram.sendPhoto(
      Number(process.env.OWNER_ID),
      { source: buffer }
    );

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false });
  }
});

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log("Server running");
});

bot.launch();
