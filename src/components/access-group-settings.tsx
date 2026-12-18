'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { api } from './api';
import type { ManagedCategory, AccessGroup, AccessGroupMapping } from '@/lib/access-management';

type CategoryForm = {
  name: string;
  slug: string;
};
type MappingForm = {
  categoryId: string;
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
  });
  const [mappingForm, setMappingForm] = useState<MappingForm>({
    categoryId: '',
    accessGroupId: '',
  });
  const [editing, setEditing] = useState<AccessGroupMapping | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AccessGroupMapping | null>(null);
  const categoryInput = useRef<HTMLInputElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const addCategoryDialog = useRef<HTMLDialogElement>(null);

  const eligibleGroups = accessGroups.filter((g) => !g.all_categories);

  async function refreshData() {
    const data = (await api('/api/access-mappings', 'GET', undefined)) as {
      categories: ManagedCategory[];
      mappings: AccessGroupMapping[];
    };
    setCategories(data.categories);
    setMappings(data.mappings);
  }

  async function addCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const result = (await api('/api/categories', 'POST', {
        ...categoryForm,
        description: '',
        icon: '',
      })) as {
        category: { id: string; name: string; slug: string };
      };
      await refreshData();
      if (editing) {
        setEditing(null);
        setMappingForm({ categoryId: result.category.id, accessGroupId: '' });
      } else {
        setMappingForm({ ...mappingForm, categoryId: result.category.id });
      }
      setCategoryForm({ name: '', slug: '' });
      addCategoryDialog.current?.close();
      setSuccess('Kategori baru berhasil ditambahkan.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function editMapping(mapping: AccessGroupMapping) {
    setEditing(mapping);
    setMappingForm({
      categoryId: mapping.category_id,
      accessGroupId: mapping.access_group_id,
    });
    setError('');
    setSuccess('');
  }

  function cancelEdit() {
    setEditing(null);
    setMappingForm({ categoryId: '', accessGroupId: '' });
    setError('');
  }

  async function addMapping(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    const wasEditing = !!editing;
    try {
      if (editing) {
        await api('/api/access-mappings', 'PATCH', {
          ...mappingForm,
          originalCategoryId: editing.category_id,
          originalAccessGroupId: editing.access_group_id,
        });
      } else {
        await api('/api/access-mappings', 'POST', mappingForm);
      }
      await refreshData();
      setMappingForm({ categoryId: '', accessGroupId: '' });
      setEditing(null);
      setSuccess(wasEditing ? 'Mapping berhasil diperbarui.' : 'Mapping berhasil ditambahkan.');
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
        setEditing(null);
        setMappingForm({ categoryId: '', accessGroupId: '' });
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
          <h2>{editing ? 'Edit Mapping' : 'Tambah Mapping'}</h2>
          <form onSubmit={addMapping} className="form-stack">
            <fieldset disabled={busy}>
              <label>
                Kategori <span>*</span>
                <select
                  value={mappingForm.categoryId}
                  onChange={(e) => setMappingForm({ ...mappingForm, categoryId: e.target.value })}
                  required
                >
                  <option value="">Pilih kategori</option>
                  {categories
                    .filter((c) => c.is_active)
                    .map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  {editing &&
                    !categories.some((c) => c.is_active && c.id === mappingForm.categoryId) && (
                      <option value={editing.category_id}>{editing.category}</option>
                    )}
                </select>
              </label>
              <label>
                Grup Akses <span>*</span>
                <select
                  value={mappingForm.accessGroupId}
                  onChange={(e) =>
                    setMappingForm({ ...mappingForm, accessGroupId: e.target.value })
                  }
                  required
                >
                  <option value="">Pilih grup akses</option>
                  {eligibleGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                  {editing && !eligibleGroups.some((g) => g.id === mappingForm.accessGroupId) && (
                    <option value={editing.access_group_id}>{editing.access_group}</option>
                  )}
                </select>
              </label>
              <p className="field-hint">
                Mapping menentukan kategori mana yang bisa diakses oleh grup akses tertentu. Grup
                "All Akses" tidak perlu mapping.
              </p>
              <button className="button blue wide" disabled={busy}>
                {busy ? 'Memproses…' : editing ? 'Simpan Perubahan' : 'Simpan Mapping'}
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
          <button
            type="button"
            className="text-button inline-action"
            onClick={() => addCategoryDialog.current?.showModal()}
          >
            + Tambah kategori baru
          </button>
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
                      Belum ada mapping. Tambahkan melalui form di samping.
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
      <dialog
        ref={addCategoryDialog}
        className="confirm-dialog"
        aria-labelledby="add-category-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <h2 id="add-category-title">Tambah Kategori</h2>
        <form onSubmit={addCategory} className="form-stack">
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
            <p className="field-hint">
              Slug digunakan untuk URL kategori, contoh: cost-control, finance, production
            </p>
          </fieldset>
          <div className="dialog-actions">
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => addCategoryDialog.current?.close()}
            >
              Batal
            </button>
            <button className="button blue" disabled={busy}>
              {busy ? 'Memproses…' : 'Simpan'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
