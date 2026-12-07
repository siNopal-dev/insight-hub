import { z } from 'zod';
import { requireSession } from '@/lib/auth';
import { pool } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { failure, HttpError, jsonBody, reply } from '@/lib/http';
export const runtime = 'nodejs';
type Context = { params: Promise<{ id: string }> };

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
