const express = require('express');
const path = require('path');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
// public papkasidagi index.html faylini ko‘rsatish
app.use(express.static(path.join(__dirname, 'public')));

// Render PostgreSQL bazasiga ulanish (agar DATABASE_URL bo‘lsa)
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false }
    })
  : null;

// Jadvallarni avtomatik yaratish
async function initDB() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS knowledge_logs (
      id SERIAL PRIMARY KEY,
      topic VARCHAR(120),
      content TEXT NOT NULL,
      xp_earned INT DEFAULT 10,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', db: Boolean(pool) });
});

app.get('/api/logs', async (req, res) => {
  if (!pool) return res.json([]);
  const result = await pool.query('SELECT * FROM knowledge_logs ORDER BY created_at DESC LIMIT 50');
  res.json(result.rows);
});

app.post('/api/logs', async (req, res) => {
  const { topic, content } = req.body;
  if (!content || content.trim().length < 5) {
    return res.status(400).json({ error: 'Ma’lumot juda qisqa!' });
  }
  if (!pool) return res.json({ message: 'Baza ulanmagan (mahalliy rejim)' });

  const xp = Math.min(50, Math.floor(content.trim().length / 5));
  const result = await pool.query(
    'INSERT INTO knowledge_logs (topic, content, xp_earned) VALUES ($1, $2, $3) RETURNING *',
    [topic || 'Umumiy', content.trim(), xp]
  );
  res.json(result.rows[0]);
});

initDB().then(() => {
  app.listen(PORT, () => console.log(`Server ${PORT}-portda ishlamoqda`));
});
