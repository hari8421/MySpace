// The installed Android app supplies this origin-restricted message channel.
export const android = window.StillroomAndroid;
export function androidCommand(action, options = {}) {
  android.postMessage(JSON.stringify({ action, ...options }));
}

export async function selectedBlob(file) {
  if (file instanceof Blob) return file;
  const response = await fetch("/selected/" + encodeURIComponent(file.token));
  if (!response.ok) throw new Error("Android could not open this file.");
  return response.blob();
}

export function onAndroidFiles(kind, importFiles) {
  if (!android) return;
  window.addEventListener("stillroom-files", async ({ detail }) => {
    if (detail.kind !== kind) return;
    try {
      await importFiles(detail.files);
    } finally {
      androidCommand("release", { batch: detail.batch });
    }
  });
}
