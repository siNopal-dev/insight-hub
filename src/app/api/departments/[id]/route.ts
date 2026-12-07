import { z } from 'zod';
import { requireSession } from '@/lib/auth';
import { transaction } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { updateDepartmentSchema } from '@/lib/validation';
import { failure, HttpError, jsonBody, reply } from '@/lib/http';
export const runtime = 'nodejs';
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const raw = await jsonBody(request);
    const session = await requireSession(true);
    await rateLimit('write:' + session.sid, 60, 60);
    const id = z.uuid().parse((await context.params).id);
    const data = updateDepartmentSchema.parse(raw);
    await transaction(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock($1)', [17284001]);
      const current = await db.query<{ name: string }>(
        'SELECT name FROM public.departments WHERE id=$1 FOR UPDATE',
        [id],
      );
      if (!current.rowCount) throw new HttpError(404, 'Departemen tidak ditemukan.');
      if (data.name.toLowerCase() !== current.rows[0].name.toLowerCase()) {
        const nameCheck = await db.query(
          'SELECT 1 FROM public.departments WHERE lower(btrim(name))=lower($1) AND id<>$2 LIMIT 1',
          [data.name, id],
        );
        if (nameCheck.rowCount) throw new HttpError(409, 'Nama departemen sudah digunakan.');
      }
      await db.query(
        `UPDATE public.departments SET name=$2,description=$3,is_active=$4,updated_at=now()
         WHERE id=$1`,
        [id, data.name, data.description || null, data.isActive],
      );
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
    const result = await transaction(async (db) =>
      db.query('UPDATE public.departments SET is_active=false,updated_at=now() WHERE id=$1', [id]),
    );
    if (!result.rowCount) throw new HttpError(404, 'Departemen tidak ditemukan.');
    return reply({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
