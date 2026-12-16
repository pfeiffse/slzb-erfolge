const competitionResultMediaSchemaCache = new WeakMap();

async function competitionResultMediaSchemaPruefen(client) {
  if (!client || (typeof client !== 'object' && typeof client !== 'function')) {
    return { available: false, error: 'Supabase ist nicht verfügbar.' };
  }
  if (competitionResultMediaSchemaCache.has(client)) {
    return competitionResultMediaSchemaCache.get(client);
  }

  const check = (async () => {
    try {
      const { error } = await client
        .from('competition_result_media')
        .select('id,creator,source,copyright_holder,crop_settings')
        .limit(0);
      return error
        ? { available: false, error: error.message || 'Die Medienmigration ist nicht verfügbar.' }
        : { available: true, error: null };
    } catch (error) {
      return {
        available: false,
        error: error?.message || 'Die Medienmigration konnte nicht geprüft werden.'
      };
    }
  })();
  competitionResultMediaSchemaCache.set(client, check);
  return check;
}

if (typeof window !== 'undefined') {
  window.competitionResultMediaSchemaPruefen = competitionResultMediaSchemaPruefen;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { competitionResultMediaSchemaPruefen };
}
