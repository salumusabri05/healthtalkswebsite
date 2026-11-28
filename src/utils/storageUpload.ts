// Helper to upload a file directly to Supabase Storage bucket and return the public URL

export async function uploadToSupabaseBucket(
  supabaseUrl: string,
  supabaseKey: string,
  bucket: string,
  file: File,
  folder: string = ''
): Promise<{ url: string; path: string; name: string }> {
  const cleanName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const filePath = folder ? `${folder}/${cleanName}` : cleanName;

  const res = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${filePath}`, {
    method: 'POST',
    headers: {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: file,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Imeshindwa kupakia faili kwenye bucket ${bucket}`);
  }

  const publicUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${filePath}`;
  return {
    url: publicUrl,
    path: filePath,
    name: file.name,
  };
}
