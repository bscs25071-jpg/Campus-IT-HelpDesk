import React from 'react';

const categories = ['Wi-Fi', 'Account Access', 'Lab Computer', 'Other'];
const statuses = ['Open', 'In Progress', 'Resolved'];
const date = value => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

export function Badge({ value }) {
  return <span className={'badge ' + value.toLowerCase().replace(' ', '-')}>{value}</span>;
}
export function TicketList({ rows, admin, create, open, busy }) {
  return <section>
    <div className="section-head"><div><h1>{admin ? 'Ticket queue' : 'My tickets'}</h1>
      <p>{admin ? 'Review requests from across campus.' : 'Your campus IT requests and their latest updates.'}</p></div>
      {!admin && <button className="primary" onClick={create}>＋ New ticket</button>}</div>
    {rows === null ? <p role="status">Loading tickets…</p> : rows.length === 0 ?
      <div className="empty"><div className="empty-icon" aria-hidden="true">✉</div><h2>{admin ? 'The queue is empty' : 'No tickets yet'}</h2>
        <p>{admin ? 'Student requests will appear here.' : 'Use New ticket to tell the IT team what you need.'}</p></div> :
      <div className="list">{rows.map(ticket => <button className="ticket-row" key={ticket.id} disabled={busy} onClick={() => open(ticket)}>
        <span><small>#{ticket.id} · {ticket.category}</small><strong>{ticket.title}</strong>
          <small>{admin && ticket.student + ' · '}{date(ticket.created_at)}</small></span>
        <Badge value={ticket.status}/><span aria-hidden="true">↗</span></button>)}</div>}
  </section>;
}
export function TicketForm({ ticket, save, cancel, busy }) {
  return <section className="editor"><button className="link" onClick={cancel}>← Back</button>
    <h1>{ticket ? 'Edit ticket' : 'New ticket'}</h1>
    <form onSubmit={event => { event.preventDefault(); save(Object.fromEntries(new FormData(event.currentTarget))); }}>
      <label>Title<input name="title" required maxLength={120} defaultValue={ticket?.title} placeholder="A short summary of the issue"/></label>
      <label>Category<select name="category" required defaultValue={ticket?.category || ''}><option value="" disabled>Select a category</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Issue description<textarea name="description" required maxLength={5000} rows={6} defaultValue={ticket?.description} placeholder="Where did it happen, and what did you see?"/></label>
      <button disabled={busy} className="primary">{ticket ? 'Save changes' : 'Submit ticket'}</button>
    </form></section>;
}
export function TicketDetail({ ticket, admin, back, edit, remove, update, busy }) {
  return <section className="editor"><button className="link" onClick={back}>← Back to tickets</button>
    <small className="meta">Ticket #{ticket.id} · {ticket.category} · {date(ticket.created_at)}</small>
    <h1>{ticket.title}</h1><Badge value={ticket.status}/>
    {admin && <p>Submitted by {ticket.student}</p>}
    <h2>Issue description</h2><p className="description">{ticket.description}</p>
    {admin ? <label>Status<select value={ticket.status} disabled={busy} onChange={e => update(e.target.value)}>{statuses.map(s => <option key={s}>{s}</option>)}</select></label> :
      <div className="actions"><button className="primary" onClick={edit}>Edit ticket</button><button className="danger" disabled={busy} onClick={remove}>Delete ticket</button></div>}
  </section>;
}
