import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/montserrat/latin-900.css';
import './style.css';
import { api } from './api';
import { AccountForm, Poster } from './Accounts';
import { TicketDetail, TicketForm, TicketList } from './Tickets';

function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('loading');
  const [rows, setRows] = useState(null);
  const [ticket, setTicket] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const admin = user?.role === 'admin';
  function go(next, message = '') {
    setPage(next);
    setNotice(message);
  }
  function onLogin(account) {
    setRows(null);
    setUser(account);
    go('list');
  }
  function signedOut(message) {
    setUser(null);
    setTicket(null);
    setRows(null);
    go('login', message);
  }
  async function run(action) {
    setBusy(true);
    setNotice('');
    try { await action(); }
    catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    api('/auth/me').then(onLogin).catch(error => go('login', error.status === 401 ? '' : error.message));
    const expired = () => signedOut('Your session expired. Sign in again.');
    window.addEventListener('session-expired', expired);
    return () => window.removeEventListener('session-expired', expired);
  }, []);
  useEffect(() => {
    if (!user || page !== 'list') return;
    let active = true;
    setRows(null);
    api(admin ? '/admin/tickets' : '/tickets')
      .then(data => { if (active) setRows(data); })
      .catch(error => { if (active) { setRows(undefined); setNotice(error.message); } });
    return () => { active = false; };
  }, [user, page, admin]);
  function open(row) {
    run(async () => {
      setTicket(admin ? row : await api('/tickets/' + row.id));
      go('detail');
    });
  }
  function save(fields) {
    run(async () => {
      await api(ticket ? '/tickets/' + ticket.id : '/tickets', ticket ? 'PATCH' : 'POST', fields);
      go('list', ticket ? 'Ticket updated.' : 'Ticket submitted.');
    });
  }
  function remove() {
    if (!window.confirm('Delete this ticket permanently?')) return;
    run(async () => { await api('/tickets/' + ticket.id, 'DELETE'); go('list', 'Ticket deleted.'); });
  }
  function update(status) {
    run(async () => {
      const updated = await api('/admin/tickets/' + ticket.id + '/status', 'PATCH', { status });
      setTicket({ ...ticket, ...updated });
      setNotice('Status updated.');
    });
  }
  return <>
    <header><div className="brand"><span className="mark" aria-hidden="true">↗</span>Campus IT</div>
      {user && <nav aria-label="Account"><button disabled={busy} onClick={() => go('password')}>Change password</button>
        <button disabled={busy} onClick={() => run(async () => { await api('/auth/logout', 'POST'); signedOut('Signed out.'); })}>Sign out</button></nav>}</header>
    {notice && <div className="notice" role="status">{notice}</div>}
    {page === 'loading' ? <main>Opening helpdesk…</main> : !user ? <main className="auth-layout"><Poster/>
      <AccountForm key={page} {...{ page, go, run, onLogin, busy }}/></main> :
      <main className="workspace"><small className="eyebrow">{admin ? 'Administrator' : 'Student workspace'} / {user.name}</small>
        {page === 'list' && (rows === undefined ? <button onClick={() => setUser({ ...user })}>Retry loading tickets</button> :
          <TicketList {...{ rows, admin, busy, open }} create={() => { setTicket(null); go('form'); }}/>)}
        {page === 'form' && <TicketForm {...{ ticket, save, busy }} cancel={() => go(ticket ? 'detail' : 'list')}/>}
        {page === 'detail' && <TicketDetail {...{ ticket, admin, busy, remove, update }} back={() => go('list')} edit={() => go('form')}/>}
        {page === 'password' && <AccountForm {...{ page, go, run, onLogin, busy }}/>}
      </main>}
  </>;
}
createRoot(document.getElementById('root')).render(<App/>);
