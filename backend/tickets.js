import { Router } from 'express';
import { db } from './db.js';
import { adminOnly, signedIn, encrypt, decrypt, fail } from './security.js';

export const tickets = Router();
export const admin = Router();
tickets.use(signedIn);
admin.use(signedIn, adminOnly);

function checkId(req, res, next, value) {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) fail(400, 'Invalid ticket number.');
  next();
}
tickets.param('id', checkId);
admin.param('id', checkId);

function ticketFields(body, partial = false) {
  const fields = {};
  for (const [name, limit] of Object.entries({ title: 120, description: 5000, category: 30 })) {
    if (partial && body[name] === undefined) continue;
    const value = typeof body[name] === 'string' ? body[name].trim() : '';
    if (!value || value.length > limit) fail(400, 'Check the ' + name + ' field (maximum ' + limit + ' characters).');
    fields[name] = value;
  }
  if (!Object.keys(fields).length) fail(400, 'Provide a ticket field to update.');
  if (fields.category && !['Wi-Fi', 'Account Access', 'Lab Computer', 'Other'].includes(fields.category)) fail(400, 'Choose a listed category.');
  return fields;
}
function details(row) {
  if (!row) fail(404, 'Ticket could not be found.');
  const { description_encrypted, ...ticket } = row;
  return { ...ticket, description: decrypt(description_encrypted) };
}
tickets.get('/', async (req, res) => {
  const result = await db.query('SELECT id,title,category,status,created_at FROM tickets WHERE user_id=$1 ORDER BY id DESC', [req.user.id]);
  res.json({ data: result.rows });
});
tickets.post('/', async (req, res) => {
  const { title, category, description } = ticketFields(req.body);
  const result = await db.query(
    'INSERT INTO tickets(user_id,title,category,description_encrypted) VALUES ($1,$2,$3,$4) RETURNING *',
    [req.user.id, title, category, encrypt(description)]
  );
  res.status(201).json({ data: details(result.rows[0]) });
});
tickets.get('/:id', async (req, res) => {
  const result = await db.query('SELECT * FROM tickets WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]);
  res.json({ data: details(result.rows[0]) });
});
tickets.patch('/:id', async (req, res) => {
  const { title, category, description } = ticketFields(req.body, true);
  const result = await db.query(
    `UPDATE tickets SET title=COALESCE($1,title), category=COALESCE($2,category),
       description_encrypted=COALESCE($3,description_encrypted), updated_at=now()
     WHERE id=$4 AND user_id=$5 RETURNING *`,
    [title, category, description ? encrypt(description) : null, req.params.id, req.user.id]
  );
  res.json({ data: details(result.rows[0]) });
});
tickets.delete('/:id', async (req, res) => {
  const result = await db.query('DELETE FROM tickets WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]);
  if (!result.rowCount) fail(404, 'Ticket could not be found.');
  res.json({ data: { deleted: true } });
});
admin.get('/tickets', async (req, res) => {
  const result = await db.query('SELECT tickets.*, users.name AS student FROM tickets JOIN users ON users.id=tickets.user_id ORDER BY tickets.id DESC');
  res.json({ data: result.rows.map(details) });
});
admin.patch('/tickets/:id/status', async (req, res) => {
  const { status } = req.body;
  if (!['Open', 'In Progress', 'Resolved'].includes(status)) fail(400, 'Choose a listed status.');
  const result = await db.query('UPDATE tickets SET status=$1, updated_at=now() WHERE id=$2 RETURNING *', [status, req.params.id]);
  res.json({ data: details(result.rows[0]) });
});
