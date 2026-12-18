import { z } from 'zod';
import { requireSession } from '@/lib/auth';
import { pool, transaction } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { updateCategorySchema } from '@/lib/validation';
import { failure, HttpError, jsonBody, reply } from '@/lib/http';
export const runtime = 'nodejs';
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const raw = await jsonBody(request);
    const session = await requireSession(true);
    await rateLimit('write:' + session.sid, 60, 60);
    const id = z.uuid().parse((await context.params).id);
    const data = updateCategorySchema.parse(raw);
    await transaction(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock($1)', [17284003]);
      const category = await db.query(
        'SELECT 1 FROM public.report_categories WHERE id=$1 FOR UPDATE',
        [id],
      );
      if (!category.rowCount) throw new HttpError(404, 'Kategori tidak ditemukan.');
      const slugCheck = await db.query(
        'SELECT 1 FROM public.report_categories WHERE lower(slug)=lower($1) AND id<>$2 LIMIT 1',
        [data.slug, id],
      );
      if (slugCheck.rowCount) throw new HttpError(409, 'Slug kategori sudah digunakan.');
      const groupCheck = await db.query(
        'SELECT all_categories FROM public.access_groups WHERE id=$1 AND is_active FOR SHARE',
        [data.accessGroupId],
      );
      if (!groupCheck.rowCount) throw new HttpError(400, 'Grup akses tidak aktif.');
      if (groupCheck.rows[0].all_categories)
        throw new HttpError(400, 'Grup "All Akses" tidak memerlukan mapping kategori manual.');
      await db.query(
        'UPDATE public.report_categories SET name=$1,slug=$2,updated_at=now() WHERE id=$3',
        [data.name, data.slug, id],
      );
      if (data.originalAccessGroupId !== data.accessGroupId) {
        const mapping = await db.query(
          `SELECT 1 FROM public.access_group_categories
           WHERE access_group_id=$1 AND category_id=$2 FOR UPDATE`,
          [data.originalAccessGroupId, id],
        );
        if (!mapping.rowCount) throw new HttpError(404, 'Mapping tidak ditemukan.');
        await db.query(
          'DELETE FROM public.access_group_categories WHERE access_group_id=$1 AND category_id=$2',
          [data.originalAccessGroupId, id],
        );
        try {
          await db.query(
            `INSERT INTO public.access_group_categories (access_group_id,category_id,created_at)
             VALUES ($1,$2,now())`,
            [data.accessGroupId, id],
          );
        } catch (e) {
          if ((e as { code?: string }).code === '23505')
            throw new HttpError(409, 'Mapping sudah ada.');
          throw e;
        }
      }
    });
    return reply({ ok: true });
  } catch (e) {
    return failure(e);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    await jsonBody(request);
    const session = await requireSession(true);
    await rateLimit('write:' + session.sid, 60, 60);
    const id = z.uuid().parse((await context.params).id);
    const result = await pool().query(
      'UPDATE public.report_categories SET is_active=false,updated_at=now() WHERE id=$1',
      [id],
    );
    if (!result.rowCount) throw new HttpError(404, 'Kategori tidak ditemukan.');
    return reply({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
