'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { api } from './api';
import type { Choice, ManagedUser, ManagedDepartment } from '@/lib/user-management';

type Form = {
  id: string;
  username: string;
  fullName: string;
  role: 'admin' | 'user';
  departmentId: string;
  accessGroupId: string;
  password: string;
  isActive: boolean;
  hasPassword: boolean;
};
const blank = (): Form => ({
  id: '',
  username: '',
  fullName: '',
  role: 'user',
  departmentId: '',
  accessGroupId: '',
  password: '',
  isActive: true,
  hasPassword: false,
});
export function UserSettings({
  currentUserId,
  users: initialUsers,
  departments: initialDepartments,
  accessGroups,
  allDepartments: initialAllDepartments,
}: {
  currentUserId: string;
  users: ManagedUser[];
  departments: Choice[];
  accessGroups: Choice[];
  allDepartments: ManagedDepartment[];
}) {
  const [users, setUsers] = useState(initialUsers);
  const [departments, setDepartments] = useState(initialDepartments);
  const [allDepartments, setAllDepartments] = useState(initialAllDepartments);
  const [form, setForm] = useState<Form>(blank);
  const [query, setQuery] = useState('');
  const [deptForm, setDeptForm] = useState({ name: '', description: '' });
  const [editDepartment, setEditDepartment] = useState<ManagedDepartment | null>(null);
  const [editDeptForm, setEditDeptForm] = useState({ name: '', description: '', isActive: true });
  const editDeptDialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [target, setTarget] = useState<ManagedUser | null>(null);
  const [deleteDeptTarget, setDeleteDeptTarget] = useState<ManagedDepartment | null>(null);
  const usernameInput = useRef<HTMLInputElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const confirmDept = useRef<HTMLDialogElement>(null);
  const addDeptDialog = useRef<HTMLDialogElement>(null);
  function reset() {
    setForm(blank());
    setError('');
    usernameInput.current?.focus();
  }
  function openAddDepartment() {
    setDeptForm({ name: '', description: '' });
    addDeptDialog.current?.showModal();
  }
  function edit(user: ManagedUser) {
    setForm({
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
      departmentId: user.department_id || '',
      accessGroupId: user.access_group_id || '',
      password: '',
      isActive: user.is_active,
      hasPassword: user.has_password,
    });
    setError('');
    setSuccess('');
    usernameInput.current?.focus();
    usernameInput.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  async function refreshUsers() {
    const data = (await api('/api/users', 'GET', undefined)) as {
      users: ManagedUser[];
      departments: Choice[];
      allDepartments?: ManagedDepartment[];
    };
    setUsers(data.users);
    setDepartments(data.departments);
    if (data.allDepartments) setAllDepartments(data.allDepartments);
  }
  async function refreshDepartments() {
    try {
      const response = await fetch('/api/users');
      const data = await response.json();
      if (data.departments) setDepartments(data.departments);
      if (data.allDepartments) setAllDepartments(data.allDepartments);
    } catch (e) {
      console.error('Failed to refresh departments', e);
    }
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        username: form.username,
        fullName: form.fullName,
        role: form.role,
        departmentId: form.departmentId || null,
        accessGroupId: form.accessGroupId || null,
        password: form.password,
        ...(form.id ? { isActive: form.isActive } : {}),
      };
      await api(
        form.id ? '/api/users/' + encodeURIComponent(form.id) : '/api/users',
        form.id ? 'PATCH' : 'POST',
        payload,
      );
      setForm(blank());
      setSuccess('Pengguna berhasil disimpan.');
      await refreshUsers();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function addDepartment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const result = (await api('/api/departments', 'POST', deptForm)) as {
        department: Choice;
      };
      setDepartments((existing) =>
        [...existing, result.department].sort((a, b) => a.name.localeCompare(b.name, 'id')),
      );
      setForm((existing) => ({ ...existing, departmentId: result.department.id }));
      setDeptForm({ name: '', description: '' });
      addDeptDialog.current?.close();
      setSuccess('Departemen baru berhasil ditambahkan.');
      await refreshDepartments();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!target || busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api('/api/users/' + encodeURIComponent(target.id), 'DELETE', {});
      if (form.id === target.id) setForm(blank());
      confirm.current?.close();
      setTarget(null);
      setSuccess('Pengguna dinonaktifkan dan sesi login-nya dicabut.');
      await refreshUsers();
    } catch (e) {
      setError((e as Error).message);
      confirm.current?.close();
    } finally {
      setBusy(false);
    }
  }
  const currentDepartmentMissing =
    form.departmentId && !departments.some((department) => department.id === form.departmentId);
  const currentGroupMissing =
    form.accessGroupId && !accessGroups.some((group) => group.id === form.accessGroupId);
  const normalizedQuery = query.trim().toLowerCase();
  const visibleUsers = normalizedQuery
    ? users.filter((user) =>
        [user.full_name, user.username, user.department, user.access_group]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(normalizedQuery)),
      )
    : users;
  return (
    <div className="container settings">
      <div className="section-heading">
        <h1>Kelola Pengguna</h1>
        <div className="heading-actions">
          <Link className="button secondary" href="/setting">
            Katalog Dashboard
          </Link>
          <Link className="button secondary" href="/setting/grup-akses">
            Kelola Grup Akses
          </Link>
          <button className="button blue" onClick={reset} disabled={busy}>
            + Tambah Pengguna
          </button>
        </div>
      </div>
      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="notice success" role="status">
          {success}
        </div>
      )}
      <div className="settings-grid">
        <section className="editor panel">
          <h2>{form.id ? 'Edit Pengguna' : 'Tambah Pengguna'}</h2>
          <form onSubmit={save} className="form-stack">
            <fieldset disabled={busy}>
              <label>
                Username <span>*</span>
                <input
                  ref={usernameInput}
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  maxLength={100}
                  autoComplete="off"
                  required
                />
              </label>
              <label>
                Nama lengkap <span>*</span>
                <input
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  maxLength={160}
                  required
                />
              </label>
              <label>
                Role <span>*</span>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as Form['role'] })}
                >
                  <option value="user">Pengguna</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
              <label>
                Departemen
                <select
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                >
                  <option value="">Tanpa departemen</option>
                  {currentDepartmentMissing && (
                    <option value={form.departmentId}>Departemen lama (tidak aktif)</option>
                  )}
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Grup akses
                <select
                  value={form.accessGroupId}
                  onChange={(e) => setForm({ ...form, accessGroupId: e.target.value })}
                >
                  <option value="">Tanpa akses kategori laporan</option>
                  {currentGroupMissing && (
                    <option value={form.accessGroupId}>Grup lama (tidak aktif)</option>
                  )}
                  {accessGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {form.id ? 'Password baru (opsional)' : 'Password awal'}{' '}
                {!form.id && <span>*</span>}
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  minLength={5}
                  maxLength={128}
                  autoComplete="new-password"
                  required={!form.id || (form.isActive && !form.hasPassword)}
                />
              </label>
              <p className="field-hint">
                {form.id
                  ? 'Kosongkan jika tidak ingin mengganti password. Mengganti password akan mencabut sesi lama.'
                  : 'Minimal 5 karakter. Berikan password awal kepada pengguna secara aman.'}
              </p>
              {form.id && (
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    disabled={form.id === currentUserId}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  />
                  Akun aktif
                </label>
              )}
              <button className="button blue wide" disabled={busy}>
                {busy ? 'Memproses…' : 'Simpan Pengguna'}
              </button>
              {form.id && (
                <button type="button" className="button secondary wide" onClick={reset}>
                  Batal Edit
                </button>
              )}
            </fieldset>
          </form>
        </section>
        <section className="panel table-panel" aria-label="Daftar departemen">
          <div className="panel-header">
            <div>
              <h2>Departemen</h2>
              <p>{allDepartments.length} departemen terdaftar</p>
            </div>
            <button className="button secondary" onClick={openAddDepartment} disabled={busy}>
              + Tambah
            </button>
          </div>
          <div className="table-scroll">
            <table className="users-table">
              <thead>
                <tr>
                  <th>Departemen</th>
                  <th>Status</th>
                  <th className="right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {allDepartments.map((dept) => (
                  <tr key={dept.id}>
                    <td>
                      <strong>{dept.name}</strong>
                      {dept.description && <small>{dept.description}</small>}
                    </td>
                    <td>
                      <span
                        className={dept.is_active ? 'badge badge-active' : 'badge badge-inactive'}
                      >
                        {dept.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="actions">
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={() => {
                          setEditDepartment(dept);
                          setEditDeptForm({
                            name: dept.name,
                            description: dept.description || '',
                            isActive: dept.is_active,
                          });
                          editDeptDialog.current?.showModal();
                        }}
                      >
                        Edit
                      </button>
                      {dept.is_active && (
                        <button
                          className="text-button danger"
                          disabled={busy}
                          onClick={() => {
                            setDeleteDeptTarget(dept);
                            confirmDept.current?.showModal();
                          }}
                        >
                          Hapus
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {!allDepartments.length && (
                  <tr>
                    <td colSpan={3} className="table-empty">
                      Belum ada departemen. Klik tombol Tambah untuk membuatnya.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <section className="panel table-panel full-width" aria-label="Daftar pengguna">
        <div className="panel-header">
          <div>
            <h2>Daftar Pengguna</h2>
            <p>{users.length} pengguna terdaftar</p>
          </div>
        </div>
        <div className="panel-toolbar">
          <input
            className="search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, username, atau departemen…"
            aria-label="Cari pengguna"
          />
        </div>
        <div className="table-scroll">
          <table className="users-table">
            <thead>
              <tr>
                <th>Pengguna</th>
                <th>Departemen / Akses</th>
                <th>Status</th>
                <th className="right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {visibleUsers.map((user) => (
                <tr key={user.id}>
                  <td>
                    <strong>{user.full_name}</strong>
                    <small>
                      @{user.username} · {user.role === 'admin' ? 'Admin' : 'Pengguna'}
                    </small>
                  </td>
                  <td>
                    <strong>{user.department || '—'}</strong>
                    <small>{user.access_group || 'Tanpa grup akses'}</small>
                  </td>
                  <td>
                    <span
                      className={user.is_active ? 'badge badge-active' : 'badge badge-inactive'}
                    >
                      {user.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="actions">
                    <button className="text-button" disabled={busy} onClick={() => edit(user)}>
                      Edit
                    </button>
                    {user.is_active && (
                      <button
                        className="text-button danger"
                        disabled={busy || user.id === currentUserId}
                        onClick={() => {
                          setTarget(user);
                          confirm.current?.showModal();
                        }}
                      >
                        Hapus
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!users.length && (
                <tr>
                  <td colSpan={4} className="table-empty">
                    Belum ada pengguna.
                  </td>
                </tr>
              )}
              {users.length > 0 && !visibleUsers.length && (
                <tr>
                  <td colSpan={4} className="table-empty">
                    Tidak ada pengguna yang cocok dengan pencarian “{query}”.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <dialog
        ref={confirm}
        className="confirm-dialog"
        aria-labelledby="delete-user-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <h2 id="delete-user-title">Nonaktifkan pengguna?</h2>
        <p>
          "{target?.full_name}" tidak dapat login lagi dan semua sesi aktifnya akan dicabut. Riwayat
          laporan dan favorit tetap tersimpan. Akun dapat diaktifkan lagi melalui Edit.
        </p>
        <div className="dialog-actions">
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => confirm.current?.close()}
          >
            Batal
          </button>
          <button className="button destructive" disabled={busy} onClick={remove}>
            {busy ? 'Memproses…' : 'Nonaktifkan'}
          </button>
        </div>
      </dialog>
      <dialog
        ref={addDeptDialog}
        className="confirm-dialog"
        aria-labelledby="add-dept-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <h2 id="add-dept-title">Tambah Departemen</h2>
        <form onSubmit={addDepartment} className="form-stack">
          <fieldset disabled={busy}>
            <label>
              Nama departemen <span>*</span>
              <input
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                maxLength={100}
                required
              />
            </label>
            <label>
              Deskripsi (opsional)
              <input
                value={deptForm.description}
                onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                maxLength={500}
              />
            </label>
          </fieldset>
          <div className="dialog-actions">
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => addDeptDialog.current?.close()}
            >
              Batal
            </button>
            <button className="button blue" disabled={busy}>
              {busy ? 'Memproses…' : 'Simpan'}
            </button>
          </div>
        </form>
      </dialog>
      <dialog
        ref={editDeptDialog}
        className="confirm-dialog"
        aria-labelledby="edit-dept-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <h2 id="edit-dept-title">Edit Departemen</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || !editDepartment) return;
            setBusy(true);
            setError('');
            setSuccess('');
            try {
              await api('/api/departments/' + encodeURIComponent(editDepartment.id), 'PATCH', {
                name: editDeptForm.name,
                description: editDeptForm.description || '',
                isActive: editDeptForm.isActive,
              });
              editDeptDialog.current?.close();
              setEditDepartment(null);
              setSuccess('Departemen berhasil diperbarui.');
              await refreshDepartments();
              await refreshUsers();
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
          className="form-stack"
        >
          <fieldset disabled={busy}>
            <label>
              Nama departemen <span>*</span>
              <input
                value={editDeptForm.name}
                onChange={(e) => setEditDeptForm({ ...editDeptForm, name: e.target.value })}
                maxLength={100}
                required
              />
            </label>
            <label>
              Deskripsi (opsional)
              <input
                value={editDeptForm.description}
                onChange={(e) => setEditDeptForm({ ...editDeptForm, description: e.target.value })}
                maxLength={500}
              />
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={editDeptForm.isActive}
                onChange={(e) => setEditDeptForm({ ...editDeptForm, isActive: e.target.checked })}
              />
              Departemen aktif
            </label>
          </fieldset>
          <div className="dialog-actions">
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => editDeptDialog.current?.close()}
            >
              Batal
            </button>
            <button className="button blue" disabled={busy}>
              {busy ? 'Memproses…' : 'Simpan'}
            </button>
          </div>
        </form>
      </dialog>
      <dialog
        ref={confirmDept}
        className="confirm-dialog"
        aria-labelledby="delete-dept-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <h2 id="delete-dept-title">Nonaktifkan departemen?</h2>
        <p>
          Departemen "{deleteDeptTarget?.name}" akan dinonaktifkan. Pengguna dengan departemen ini
          tetap tersimpan tetapi departemen tidak akan muncul di pilihan saat membuat pengguna baru.
        </p>
        <div className="dialog-actions">
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => confirmDept.current?.close()}
          >
            Batal
          </button>
          <button
            className="button destructive"
            disabled={busy}
            onClick={async () => {
              if (!deleteDeptTarget || busy) return;
              setBusy(true);
              setError('');
              setSuccess('');
              try {
                await api(
                  '/api/departments/' + encodeURIComponent(deleteDeptTarget.id),
                  'DELETE',
                  {},
                );
                confirmDept.current?.close();
                setDeleteDeptTarget(null);
                setSuccess('Departemen dinonaktifkan.');
                await refreshDepartments();
                await refreshUsers();
              } catch (e) {
                setError((e as Error).message);
                confirmDept.current?.close();
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Memproses…' : 'Nonaktifkan'}
          </button>
        </div>
      </dialog>
    </div>
  );
}
