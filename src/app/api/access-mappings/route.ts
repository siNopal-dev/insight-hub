import { requireSession } from '@/lib/auth';
import { transaction } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { accessGroupMappingSchema, updateAccessGroupMappingSchema } from '@/lib/validation';
import { accessGroupManagementData } from '@/lib/access-management';
import { failure, HttpError, jsonBody, reply } from '@/lib/http';
export const runtime = 'nodejs';

export async function GET() {
  try {
    await requireSession(true);
    return reply(await accessGroupManagementData());
  } catch (e) {
    return failure(e);
  }
}

export async function POST(request: Request) {
  try {
    const raw = await jsonBody(request);
    const session = await requireSession(true);
    await rateLimit('write:' + session.sid, 60, 60);
    const data = accessGroupMappingSchema.parse(raw);
    await transaction(async (db) => {
      const groupCheck = await db.query(
        'SELECT all_categories FROM public.access_groups WHERE id=$1 AND is_active FOR SHARE',
        [data.accessGroupId],
      );
      if (!groupCheck.rowCount) throw new HttpError(400, 'Grup akses tidak aktif.');
      if (groupCheck.rows[0].all_categories)
        throw new HttpError(400, 'Grup "All Akses" tidak memerlukan mapping kategori manual.');
      const categoryCheck = await db.query(
        'SELECT 1 FROM public.report_categories WHERE id=$1 AND is_active FOR SHARE',
        [data.categoryId],
      );
      if (!categoryCheck.rowCount) throw new HttpError(400, 'Kategori tidak aktif.');
      try {
        await db.query(
          `INSERT INTO public.access_group_categories (access_group_id,category_id,created_at)
           VALUES ($1,$2,now())`,
          [data.accessGroupId, data.categoryId],
        );
      } catch (e) {
        if ((e as { code?: string }).code === '23505')
          throw new HttpError(409, 'Mapping sudah ada.');
        throw e;
      }
    });
    return reply({ ok: true }, 201);
  } catch (e) {
    return failure(e);
  }
}

export async function PATCH(request: Request) {
  try {
    const raw = await jsonBody(request);
    const session = await requireSession(true);
    await rateLimit('write:' + session.sid, 60, 60);
    const data = updateAccessGroupMappingSchema.parse(raw);
    const unchanged =
      data.categoryId === data.originalCategoryId &&
      data.accessGroupId === data.originalAccessGroupId;
    await transaction(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock($1)', [17284003]);
      const existing = await db.query(
        `SELECT 1 FROM public.access_group_categories
         WHERE access_group_id=$1 AND category_id=$2 FOR UPDATE`,
        [data.originalAccessGroupId, data.originalCategoryId],
      );
      if (!existing.rowCount) throw new HttpError(404, 'Mapping tidak ditemukan.');
      if (unchanged) return;
      const groupCheck = await db.query(
        'SELECT all_categories FROM public.access_groups WHERE id=$1 AND is_active FOR SHARE',
        [data.accessGroupId],
      );
      if (!groupCheck.rowCount) throw new HttpError(400, 'Grup akses tidak aktif.');
      if (groupCheck.rows[0].all_categories)
        throw new HttpError(400, 'Grup "All Akses" tidak memerlukan mapping kategori manual.');
      const categoryCheck = await db.query(
        'SELECT 1 FROM public.report_categories WHERE id=$1 AND is_active FOR SHARE',
        [data.categoryId],
      );
      if (!categoryCheck.rowCount) throw new HttpError(400, 'Kategori tidak aktif.');
      await db.query(
        'DELETE FROM public.access_group_categories WHERE access_group_id=$1 AND category_id=$2',
        [data.originalAccessGroupId, data.originalCategoryId],
      );
      try {
        await db.query(
          `INSERT INTO public.access_group_categories (access_group_id,category_id,created_at)
           VALUES ($1,$2,now())`,
          [data.accessGroupId, data.categoryId],
        );
      } catch (e) {
        if ((e as { code?: string }).code === '23505')
          throw new HttpError(409, 'Mapping sudah ada.');
        throw e;
      }
    });
    return reply({ ok: true });
  } catch (e) {
    return failure(e);
  }
}

export async function DELETE(request: Request) {
  try {
    const raw = await jsonBody(request);
    const session = await requireSession(true);
    await rateLimit('write:' + session.sid, 60, 60);
    const data = accessGroupMappingSchema.parse(raw);
    const result = await transaction(async (db) =>
      db.query(
        'DELETE FROM public.access_group_categories WHERE access_group_id=$1 AND category_id=$2',
        [data.accessGroupId, data.categoryId],
      ),
    );
    if (!result.rowCount) throw new HttpError(404, 'Mapping tidak ditemukan.');
    return reply({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
