import { randomUUID } from 'node:crypto';
import { requireSession } from '@/lib/auth';
import { transaction } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { departmentSchema } from '@/lib/validation';
import { failure, HttpError, jsonBody, reply } from '@/lib/http';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const raw = await jsonBody(request);
    const session = await requireSession(true);
    await rateLimit('write:' + session.sid, 60, 60);
    const data = departmentSchema.parse(raw);
    const id = randomUUID();
    await transaction(async (db) => {
      // Serialize additions from this API; avoid a second spelling of an existing department.
      await db.query('SELECT pg_advisory_xact_lock($1)', [17284001]);
      const found = await db.query(
        'SELECT 1 FROM public.departments WHERE lower(btrim(name))=lower($1) LIMIT 1',
        [data.name],
      );
      if (found.rowCount) throw new HttpError(409, 'Departemen tersebut sudah ada.');
      await db.query(
        `INSERT INTO public.departments (id,name,description,is_active,created_at,updated_at)
         VALUES ($1,$2,$3,true,now(),now())`,
        [id, data.name, data.description || null],
      );
    });
    return reply({ department: { id, name: data.name } }, 201);
  } catch (e) {
    return failure(e);
  }
}
