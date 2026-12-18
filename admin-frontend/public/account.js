/* CB Perfume admin: "Admin logins" page (admin/account.html).
   Create new admin email + password, change your own email and password, list and remove admins. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const date = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

  async function api(url, { method = 'GET', body } = {}) {
    const headers = { 'X-Requested-With': 'cb-fetch' };
    if (body) headers['Content-Type'] = 'application/json';
    const r = await fetch(url, { method, headers, credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) {
      showSignedOut();
      throw new Error(data.error || 'Please sign in.');
    }
    if (!r.ok) throw new Error(data.error || 'Request failed.');
    return data;
  }

  const toast = (m) => {
    const t = $('#toast');
    t.textContent = m;
    t.classList.add('show');
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.remove('show'), 2600);
  };

  function showSignedOut() {
    $('#page').hidden = true;
    $('#signedOut').hidden = false;
  }

  // Run a form's submit through fn, showing any error inside the form.
  function bind(id, fn) {
    const f = $('#' + id);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const err = f.querySelector('.err');
      const btn = f.querySelector('button[type=submit]');
      err.hidden = true;
      btn.disabled = true;
      try {
        await fn(Object.fromEntries(new FormData(f)), f);
      } catch (ex) {
        err.textContent = ex.message;
        err.hidden = false;
      } finally {
        btn.disabled = false;
      }
    };
  }

  let me = null;

  async function loadAdmins() {
    const { admins } = await api('/api/admin/admins');
    $('#adminList').innerHTML = `<table><tr><th>Name</th><th>Email</th><th>Created</th><th>Last sign in</th><th></th></tr>
      ${admins
        .map(
          (a) => `<tr><td>${esc(a.name)}${a.isMe ? ' <span class="pill">You</span>' : ''}</td><td>${esc(a.email)}</td><td>${date(a.createdAt)}</td><td>${date(a.lastLoginAt)}</td>
          <td>${a.isMe || admins.length <= 1 ? '' : `<button class="btn sm danger" data-remove="${esc(a.id)}" data-email="${esc(a.email)}">Remove</button>`}</td></tr>`
        )
        .join('')}</table>`;
  }

  $('#adminList').onclick = async (e) => {
    const b = e.target.closest('[data-remove]');
    if (!b) return;
    if (!confirm(`Remove admin login ${b.dataset.email}? They will no longer be able to sign in.`)) return;
    try {
      await api(`/api/admin/admins/${encodeURIComponent(b.dataset.remove)}`, { method: 'DELETE' });
      toast('Admin removed');
      loadAdmins();
    } catch (ex) {
      toast(ex.message);
    }
  };

  bind('newAdmin', async (d, f) => {
    if (d.password !== d.confirm) throw new Error('The two passwords don’t match.');
    const r = await api('/api/admin/admins', { method: 'POST', body: { name: d.name, email: d.email, password: d.password } });
    f.reset();
    toast(`Admin login created for ${r.admin.email}`);
    loadAdmins();
  });

  bind('myEmail', async (d, f) => {
    const r = await api('/api/me/email', { method: 'POST', body: d });
    me = r.user;
    $('#meEmail').textContent = me.email;
    f.password.value = '';
    toast('Email changed. Use it next time you sign in.');
    loadAdmins();
  });

  bind('myPassword', async (d, f) => {
    if (d.next !== d.confirm) throw new Error('The two new passwords don’t match.');
    await api('/api/me/password', { method: 'POST', body: { current: d.current, next: d.next } });
    f.reset();
    toast('Password changed');
  });

  $('#logout').onclick = async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    location.href = '/';
  };

  // Start: only admins see the page.
  fetch('/api/me', { credentials: 'same-origin' })
    .then((r) => r.json())
    .then((d) => {
      if (!d.user || d.user.role !== 'admin') return showSignedOut();
      me = d.user;
      $('#meEmail').textContent = me.email;
      $('#myEmail').email.value = me.email;
      $('#signedOut').hidden = true;
      $('#page').hidden = false;
      return loadAdmins();
    })
    .catch(showSignedOut);
})();
