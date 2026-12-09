// Helper to get the active authenticated Supabase JWT from admin session (with auto-refresh)
// and upload files directly to Supabase Storage buckets.

export async function getSupabaseAuthToken(
  supabaseUrl: string,
  supabaseKey: string
): Promise<string> {
  try {
    const raw = localStorage.getItem('healthtalks_admin_session');
    if (!raw) return supabaseKey;
    const session = JSON.parse(raw);
    const token: string | undefined = session?.token;
    const refreshToken: string | undefined = session?.refresh_token;
    const expiresAt: number | undefined = session?.expires_at;

    // Only use real JWTs (Supabase access tokens start with "eyJ")
    if (!token || !token.startsWith('eyJ')) {
      return supabaseKey;
    }

    // Check if JWT is expired (or within 60s of expiring) and refresh if possible
    const nowSec = Math.floor(Date.now() / 1000);
    let isExpired = false;
    if (expiresAt && expiresAt - 60 <= nowSec) {
      isExpired = true;
    } else {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        if (payload?.exp && payload.exp - 60 <= nowSec) {
          isExpired = true;
        }
      } catch {
        // ignore decode error
      }
    }

    if (isExpired && refreshToken && supabaseUrl && supabaseKey) {
      const refreshRes = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseKey,
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      if (refreshRes.ok) {
        const data = await refreshRes.json();
        const updatedSession = {
          ...session,
          user: data.user || session.user,
          token: data.access_token,
          refresh_token: data.refresh_token || refreshToken,
          expires_at: data.expires_at,
          timestamp: Date.now(),
        };
        localStorage.setItem('healthtalks_admin_session', JSON.stringify(updatedSession));
        return data.access_token;
      }
    }

    return token;
  } catch {
    return supabaseKey;
  }
}

export async function uploadToSupabaseBucket(
  supabaseUrl: string,
  supabaseKey: string,
  bucket: string,
  file: File,
  folder: string = ''
): Promise<{ url: string; path: string; name: string }> {
  const cleanName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const filePath = folder ? `${folder}/${cleanName}` : cleanName;
  const authToken = await getSupabaseAuthToken(supabaseUrl, supabaseKey);

  const res = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${filePath}`, {
    method: 'POST',
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${authToken}`,
      'Content-Type': file.type || 'application/octet-stream',
      'x-upsert': 'true',
    },
    body: file,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const rawMsg = err.message || err.error || res.statusText || 'Unknown error';
    if (res.status === 403 || rawMsg.toLowerCase().includes('row-level security')) {
      throw new Error(
        `Ruhusa ya bucket "${bucket}" imekataliwa (RLS Policy). Hakikisha umeingia na akaunti halisi ya Supabase Admin au ruhusu INSERT policy kwenye bucket.`
      );
    }
    throw new Error(rawMsg);
  }

  const publicUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${filePath}`;
  return {
    url: publicUrl,
    path: filePath,
    name: file.name,
  };
}
