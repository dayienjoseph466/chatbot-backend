const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const axios = require('axios');

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

// MongoDB connection
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log("✅ MongoDB connected"))
  .catch(err => console.error("❌ DB Error:", err));

// Schema
const AnswerSchema = new mongoose.Schema({
  question: String,
  answer: String
});
const Answer = mongoose.model('Answer', AnswerSchema);

// POST /api/chat - Fetch + Refine Answer
app.post('/api/chat', async (req, res) => {
  const userQuestion = req.body.question;

  try {
    const matched = await Answer.findOne({
      question: { $regex: userQuestion, $options: 'i' }
    });

    if (!matched) {
      return res.json({ reply: "Sorry, I couldn't find a match in the database." });
    }

    // Send answer to ChatGPT for refinement
    const gptRes = await axios.post('https://api.openai.com/v1/chat/completions', {
      model: "gpt-3.5-turbo",
      messages: [
        { role: "system", content: "You are a helpful support assistant." },
        { role: "user", content: `Please improve and rephrase this answer in clear and professional English: "${matched.answer}"` }
      ],
      temperature: 0.7,
      max_tokens: 150
    }, {
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    const reply = gptRes.data.choices[0].message.content.trim();
    res.json({ reply });

  } catch (err) {
    console.error("❌ Chat error:", err.response?.data || err.message);
    res.status(500).json({ reply: "Something went wrong. Try again later." });
  }
});

// POST /api/add - Add Q&A to DB
app.post('/api/add', async (req, res) => {
  try {
    const { question, answer } = req.body;
    const newQA = new Answer({ question, answer });
    await newQA.save();
    res.status(200).json({ message: 'Entry added successfully' });
  } catch (err) {
    console.error("❌ Add error:", err);
    res.status(500).json({ error: 'Failed to add entry' });
  }
});

// Start server
const PORT = process.env.PORT || 5000;
const HOST = '0.0.0.0'; // Added for Render compatibility

app.listen(PORT, HOST, () => console.log(`🚀 Server running at http://${HOST}:${PORT}`));







