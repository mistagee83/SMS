// Image upload (SPEC 10.): resized in the browser to at most 1600 px, converted to WebP, stored under the
// workspace's media folder. Returns { path, url }.
import { ref, uploadBytes, getDownloadURL } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-storage.js';
import { storage } from './firebase.js';

const MAX = 1600;

async function toWebp(file) {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  for (const q of [0.85, 0.7, 0.55]) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', q));
    if (blob && blob.size < 1.9 * 1024 * 1024) return { blob, width: canvas.width, height: canvas.height };
  }
  throw new Error('too-large');
}

export async function uploadImage(workspaceId, file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw Object.assign(new Error('type'), { reason: 'type' });
  const { blob, width, height } = await toWebp(file);
  const path = `workspaces/${workspaceId}/media/${crypto.randomUUID()}.webp`;
  await uploadBytes(ref(storage, path), blob, { contentType: 'image/webp' });
  return { path, url: await getDownloadURL(ref(storage, path)), width, height };
}
