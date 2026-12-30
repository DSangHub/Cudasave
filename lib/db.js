let pool;
export async function query(sql, params) {
  if (!process.env.DATABASE_URL) {
    const error = new Error('Database not configured');
    error.code = 'DATABASE_NOT_CONFIGURED';
    throw error;
  }
  if (!pool) {
    const { Pool } = await import('pg');
    pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 3, connectionTimeoutMillis: 5000, idleTimeoutMillis: 10000 });
  }
  return pool.query(sql, params);
}
export function serviceError(err) {
  if (err.code === 'DATABASE_NOT_CONFIGURED') {
    return Response.json({error:'Credit union search is not configured yet. Please check back soon.'}, {status:503});
  }
  console.error('Database request failed:', err.code || err.name);
  return Response.json({error:'The credit union service is temporarily unavailable.'}, {status:503});
}
