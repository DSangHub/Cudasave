// Supabase legacy anon key is a public gateway credential, not a database password.
// The Edge Function exposes only search and outbound redirects.
const endpoint = 'https://iewfbcviqobumuocpkzz.supabase.co/functions/v1/cudasave-directory';
const anon = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlld2ZiY3ZpcW9idW11b2Nwa3p6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg2NjUzNDUsImV4cCI6MjExNDI0MTM0NX0.cCbyxlLrYtERS0pz3ZXFr2yXID619Tz4oFO1yD9V05U';
export async function directory(payload, fetcher = fetch) {
  const res = await fetcher(endpoint, {
    method:'POST',
    headers:{apikey:anon,Authorization:'Bearer '+anon,'Content-Type':'application/json'},
    body:JSON.stringify(payload),
    signal:AbortSignal.timeout(12000)
  });
  if (!res.ok) {
    const err = new Error('Directory HTTP '+res.status);
    err.code = 'DIRECTORY_HTTP_'+res.status;
    throw err;
  }
  const rows=await res.json();
  if(!Array.isArray(rows)) throw new Error('Invalid directory response');
  return rows;
}
