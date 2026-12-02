import React from 'react';
import { api } from './api';

export function AccountForm({ page, go, onLogin, run, busy }) {
  const register = page === 'register';
  const change = page === 'password';
  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    await run(async () => {
      if (change) {
        await api('/auth/password', 'PATCH', fields);
        go('list', 'Password updated.');
      } else if (register) {
        await api('/auth/register', 'POST', fields);
        go('login', 'Your account is ready. Sign in to open a ticket.');
      } else {
        onLogin(await api('/auth/login', 'POST', fields));
      }
    });
  }
  return <section className="account">
    <div className="paper">
      <h1>{change ? 'Change password' : register ? 'Create an account' : 'Welcome back.'}</h1>
      <p>{change ? 'Choose a new password for your helpdesk account.' : register ? 'Create a student account to request IT support.' : 'Sign in to your campus helpdesk account.'}</p>
      <form onSubmit={submit}>
        {register && <label>Full name<input required name="name" autoComplete="name" maxLength={80}/></label>}
        {!change && <label>Email address<input required type="email" name="email" autoComplete="email" maxLength={254} placeholder="you@campus.edu"/></label>}
        {change && <label>Current password<input required type="password" name="currentPassword" autoComplete="current-password"/></label>}
        <label>{change ? 'New password' : 'Password'}<input required type="password" name={change ? 'newPassword' : 'password'}
          minLength={register || change ? 8 : 1} autoComplete={register || change ? 'new-password' : 'current-password'}/>
          {(register || change) && <small>Use at least 8 characters.</small>}
        </label>
        <button className="primary wide" disabled={busy}>{change ? 'Save password' : register ? 'Create account' : 'Sign in'} <span aria-hidden="true">→</span></button>
      </form>
      {change ? <button className="link" onClick={() => go('list')}>Back to tickets</button> :
        <p className="switch">{register ? 'Already registered?' : 'New to the helpdesk?'} <button className="link" onClick={() => go(register ? 'login' : 'register')}>{register ? 'Sign in' : 'Create an account'}</button></p>}
    </div>
  </section>;
}
export function Poster() {
  return <aside className="poster">
    <div className="poster-title">Campus<br/>IT Helpdesk<span>.</span></div>
    <p>Report an IT issue and follow its progress, from your first request to resolution.</p>
    <div className="ticket-art" aria-hidden="true">
      <div className="stub"><span>Campus IT</span><span>↗</span></div>
      <strong>Support ticket</strong><div className="rule"/><div className="rule short"/>
      <div className="perforation"/><div className="bar-code"/><span className="serial">IT / 0001</span>
    </div>
  </aside>;
}
