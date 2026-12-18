import { randomUUID } from 'node:crypto';
import { requireSession } from '@/lib/auth';
import { transaction } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { categorySchema } from '@/lib/validation';
import { failure, HttpError, jsonBody, reply } from '@/lib/http';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const raw = await jsonBody(request);
    const session = await requireSession(true);
    await rateLimit('write:' + session.sid, 60, 60);
    const data = categorySchema.parse(raw);
    const id = randomUUID();
    await transaction(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock($1)', [17284003]);
      const slugCheck = await db.query(
        'SELECT 1 FROM public.report_categories WHERE lower(slug)=lower($1) LIMIT 1',
        [data.slug],
      );
      if (slugCheck.rowCount) throw new HttpError(409, 'Slug kategori sudah digunakan.');
      const groupCheck = await db.query(
        'SELECT all_categories FROM public.access_groups WHERE id=$1 AND is_active FOR SHARE',
        [data.accessGroupId],
      );
      if (!groupCheck.rowCount) throw new HttpError(400, 'Grup akses tidak aktif.');
      if (groupCheck.rows[0].all_categories)
        throw new HttpError(400, 'Grup "All Akses" tidak memerlukan mapping kategori manual.');
      const maxOrder = await db.query<{ max: number | null }>(
        'SELECT MAX(sort_order) AS max FROM public.report_categories',
      );
      const sortOrder = (maxOrder.rows[0].max ?? -1) + 1;
      await db.query(
        `INSERT INTO public.report_categories
         (id,name,slug,description,icon,sort_order,is_active,created_at,updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,true,now(),now())`,
        [id, data.name, data.slug, data.description || null, data.icon || null, sortOrder],
      );
      await db.query(
        `INSERT INTO public.access_group_categories (access_group_id,category_id,created_at)
         VALUES ($1,$2,now())`,
        [data.accessGroupId, id],
      );
    });
    return reply({ category: { id, name: data.name, slug: data.slug } }, 201);
  } catch (e) {
    return failure(e);
  }
}
