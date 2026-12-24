export function normalizedScriptPath(value, baseUrl) {
  try {
    return new URL(value, baseUrl).pathname;
  } catch {
    return null;
  }
}

export async function loadScriptsOnce(page, scriptPaths) {
  const loadedPaths = await page.evaluate(() =>
    Array.from(document.scripts)
      .filter(script => script.src)
      .map(script => new URL(script.src, location.href).pathname)
  );
  const seenPaths = new Set(loadedPaths);
  const loaded = [];
  const skipped = [];

  for (const scriptPath of scriptPaths) {
    const url = new URL(`/${scriptPath.replace(/^\/+/, "")}`, page.url());
    const key = normalizedScriptPath(url.href, page.url());
    if (seenPaths.has(key)) {
      skipped.push(scriptPath);
      continue;
    }
    await page.addScriptTag({ url: url.href });
    seenPaths.add(key);
    loaded.push(scriptPath);
  }

  return { loaded, skipped };
}
