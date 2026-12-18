'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { api } from './api';
import type { ManagedCategory, AccessGroup, AccessGroupMapping } from '@/lib/access-management';

type CategoryForm = {
  name: string;
  slug: string;
  accessGroupId: string;
};

export function AccessGroupSettings({
  categories: initialCategories,
  accessGroups,
  mappings: initialMappings,
}: {
  categories: ManagedCategory[];
  accessGroups: AccessGroup[];
  mappings: AccessGroupMapping[];
}) {
  const [categories, setCategories] = useState(initialCategories);
  const [mappings, setMappings] = useState(initialMappings);
  const [categoryForm, setCategoryForm] = useState<CategoryForm>({
    name: '',
    slug: '',
    accessGroupId: '',
  });
  const [editing, setEditing] = useState<AccessGroupMapping | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AccessGroupMapping | null>(null);
  const categoryInput = useRef<HTMLInputElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);

  const eligibleGroups = accessGroups.filter((g) => !g.all_categories);

  async function refreshData() {
    const data = (await api('/api/access-mappings', 'GET', undefined)) as {
      categories: ManagedCategory[];
      mappings: AccessGroupMapping[];
    };
    setCategories(data.categories);
    setMappings(data.mappings);
  }

  function resetForm() {
    setCategoryForm({ name: '', slug: '', accessGroupId: '' });
    setEditing(null);
    setError('');
  }

  function editMapping(mapping: AccessGroupMapping) {
    const category = categories.find((c) => c.id === mapping.category_id);
    setEditing(mapping);
    setCategoryForm({
      name: category?.name ?? mapping.category,
      slug: category?.slug ?? '',
      accessGroupId: mapping.access_group_id,
    });
    setError('');
    setSuccess('');
    categoryInput.current?.focus();
  }

  function cancelEdit() {
    resetForm();
  }

  async function saveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    const wasEditing = !!editing;
    try {
      if (editing) {
        await api(`/api/categories/${encodeURIComponent(editing.category_id)}`, 'PATCH', {
          name: categoryForm.name,
          slug: categoryForm.slug,
          accessGroupId: categoryForm.accessGroupId,
          originalAccessGroupId: editing.access_group_id,
        });
      } else {
        await api('/api/categories', 'POST', {
          ...categoryForm,
          description: '',
          icon: '',
        });
      }
      await refreshData();
      setCategoryForm({ name: '', slug: '', accessGroupId: '' });
      setEditing(null);
      setSuccess(
        wasEditing
          ? 'Kategori dan mapping berhasil diperbarui.'
          : 'Kategori dan mapping berhasil ditambahkan.',
      );
      categoryInput.current?.focus();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function removeMapping() {
    if (!deleteTarget || busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api('/api/access-mappings', 'DELETE', {
        categoryId: deleteTarget.category_id,
        accessGroupId: deleteTarget.access_group_id,
      });
      await refreshData();
      if (
        editing &&
        editing.category_id === deleteTarget.category_id &&
        editing.access_group_id === deleteTarget.access_group_id
      ) {
        resetForm();
      }
      confirm.current?.close();
      setDeleteTarget(null);
      setSuccess('Mapping berhasil dihapus.');
    } catch (e) {
      setError((e as Error).message);
      confirm.current?.close();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container settings">
      <div className="section-heading">
        <h1>Kelola Grup Akses</h1>
        <div className="heading-actions">
          <Link className="button secondary" href="/setting">
            Katalog Dashboard
          </Link>
          <Link className="button secondary" href="/setting/pengguna">
            Kelola Pengguna
          </Link>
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
          <h2>{editing ? 'Edit Kategori & Mapping' : 'Tambah Kategori'}</h2>
          <form onSubmit={saveCategory} className="form-stack">
            <fieldset disabled={busy}>
              <label>
                Nama kategori <span>*</span>
                <input
                  ref={categoryInput}
                  value={categoryForm.name}
                  onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                  maxLength={100}
                  required
                />
              </label>
              <label>
                Slug <span>*</span>
                <input
                  value={categoryForm.slug}
                  onChange={(e) => setCategoryForm({ ...categoryForm, slug: e.target.value })}
                  maxLength={100}
                  placeholder="cost-control"
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  required
                />
              </label>
              <label>
                Grup Akses <span>*</span>
                <select
                  value={categoryForm.accessGroupId}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, accessGroupId: e.target.value })
                  }
                  required
                >
                  <option value="">Pilih grup akses</option>
                  {eligibleGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                  {editing && !eligibleGroups.some((g) => g.id === categoryForm.accessGroupId) && (
                    <option value={editing.access_group_id}>{editing.access_group}</option>
                  )}
                </select>
              </label>
              <p className="field-hint">
                Kategori baru langsung dipetakan ke grup akses yang dipilih. Grup "All Akses" tidak
                perlu mapping.
              </p>
              <button className="button blue wide" disabled={busy}>
                {busy ? 'Memproses…' : editing ? 'Simpan Perubahan' : 'Simpan Kategori'}
              </button>
              {editing && (
                <button
                  type="button"
                  className="button secondary wide"
                  disabled={busy}
                  onClick={cancelEdit}
                >
                  Batal Edit
                </button>
              )}
            </fieldset>
          </form>
        </section>
        <section className="panel table-panel" aria-label="Daftar mapping grup akses">
          <div className="table-scroll">
            <table className="mappings-table">
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th>Grup Akses</th>
                  <th className="right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {mappings.map((mapping, idx) => (
                  <tr key={`${mapping.access_group_id}-${mapping.category_id}-${idx}`}>
                    <td>
                      <strong>{mapping.category}</strong>
                    </td>
                    <td>
                      <span className="category-label">{mapping.access_group}</span>
                    </td>
                    <td className="actions">
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={() => editMapping(mapping)}
                      >
                        Edit
                      </button>
                      <button
                        className="text-button danger"
                        disabled={busy}
                        onClick={() => {
                          setDeleteTarget(mapping);
                          confirm.current?.showModal();
                        }}
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
                {!mappings.length && (
                  <tr>
                    <td colSpan={3} className="table-empty">
                      Belum ada kategori. Tambahkan melalui form di samping.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <dialog
        ref={confirm}
        className="confirm-dialog"
        aria-labelledby="delete-mapping-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <h2 id="delete-mapping-title">Hapus mapping?</h2>
        <p>
          Kategori "{deleteTarget?.category}" tidak lagi dapat diakses oleh grup "
          {deleteTarget?.access_group}". Mapping dapat ditambahkan kembali kapan saja.
        </p>
        <div className="dialog-actions">
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => confirm.current?.close()}
          >
            Batal
          </button>
          <button className="button destructive" disabled={busy} onClick={removeMapping}>
            {busy ? 'Memproses…' : 'Hapus Mapping'}
          </button>
        </div>
      </dialog>
    </div>
  );
}
