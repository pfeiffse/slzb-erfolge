import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: corsHeaders })

const htmlEscapes: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, character => htmlEscapes[character])

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return json({ ok: true })
  if (req.method !== 'POST') return json({ error: 'Nur POST erlaubt' }, 405)

  const token = /^Bearer\s+(\S+)$/i.exec(req.headers.get('authorization') || '')?.[1]
  if (!token) return json({ error: 'Anmeldung erforderlich' }, 401)

  try {
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const { data: authData, error: authError } = await admin.auth.getUser(token)
    if (authError || !authData.user) return json({ error: 'Anmeldung ungültig' }, 401)

    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('role')
      .eq('user_id', authData.user.id)
      .eq('active', true)
      .maybeSingle()
    if (profileError) throw new Error(profileError.message)
    if (!profile || !['trainer', 'mitarbeiter', 'schueler', 'redaktion', 'oea', 'admin'].includes(profile.role)) {
      return json({ error: 'Keine Berechtigung für Meldungsbenachrichtigungen' }, 403)
    }

    const body = await req.json()
    const erfolgId = typeof body?.erfolgId === 'string' ? body.erfolgId : ''
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(erfolgId)) {
      return json({ error: 'Ungültige Meldungs-ID' }, 400)
    }

    const { data: erfolg, error: erfolgError } = await admin
      .from('achievements')
      .select('id, reporter_id, reporter_name, title, sport_id, event_date, status')
      .eq('id', erfolgId)
      .maybeSingle()
    if (erfolgError) throw new Error(erfolgError.message)
    if (!erfolg || erfolg.reporter_id !== authData.user.id) {
      return json({ error: 'Meldung nicht gefunden oder nicht berechtigt' }, 403)
    }
    if (erfolg.status !== 'Eingereicht') {
      return json({ error: 'Nur eingereichte Meldungen dürfen benachrichtigt werden' }, 409)
    }

    const { data: empfaenger, error: empfErr } = await admin
      .from('profiles')
      .select('user_id')
      .in('role', ['redaktion', 'oea', 'admin'])
      .eq('active', true)

    if (empfErr) throw new Error(empfErr.message)
    if (!empfaenger?.length) return json({ ok: true, skipped: 'Keine Empfänger' })

    const empfaengerIds = empfaenger.map(e => e.user_id)
    const { data: authUsers, error: usersError } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    })
    if (usersError) throw new Error(usersError.message)
    const emailMap = new Map<string, string>()
    for (const user of authUsers?.users || []) {
      if (empfaengerIds.includes(user.id) && user.email) {
        emailMap.set(user.id, user.email)
      }
    }
    const empfaengerEmails = empfaenger
      .map(e => emailMap.get(e.user_id))
      .filter((email): email is string => Boolean(email))

    if (!empfaengerEmails.length) return json({ ok: true, skipped: 'Keine E-Mail-Adressen' })

    const resendKey = Deno.env.get('RESEND_API_KEY')
    if (!resendKey) return json({ error: 'RESEND_API_KEY nicht konfiguriert' }, 500)

    const appUrl = 'https://pfeiffse.github.io/slzb-erfolge/slzb-v3'
    const meldungUrl = `${appUrl}/?action=erfolg-detail&id=${erfolg.id}`
    const titel = escapeHtml(erfolg.title)
    const melder = escapeHtml(erfolg.reporter_name || 'Unbekannt')
    const sportart = escapeHtml(erfolg.sport_id || '')
    const datum = erfolg.event_date
      ? new Date(erfolg.event_date).toLocaleDateString('de-DE')
      : ''

    const htmlBody = `
<!DOCTYPE html>
<html lang="de">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family:Arial,sans-serif;background:#f5f7fb;margin:0;padding:20px">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden">
    <div style="background:#003366;padding:24px;text-align:center;color:#fff;font-size:1.4rem;font-weight:700">SLZB-Erfolge</div>
    <div style="padding:24px">
      <div style="color:#E2001A;font-weight:700;margin-bottom:16px">Neue Meldung eingereicht</div>
      <h2 style="color:#003366;margin:0 0 12px">${titel}</h2>
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
        <tr><td style="padding:6px 0;color:#666;width:120px">Melder:</td><td style="padding:6px 0;font-weight:600">${melder}</td></tr>
        ${sportart ? `<tr><td style="padding:6px 0;color:#666">Sportart:</td><td style="padding:6px 0;font-weight:600">${sportart}</td></tr>` : ''}
        ${datum ? `<tr><td style="padding:6px 0;color:#666">Datum:</td><td style="padding:6px 0;font-weight:600">${escapeHtml(datum)}</td></tr>` : ''}
      </table>
      <a href="${meldungUrl}" style="display:inline-block;background:#003366;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:700">Meldung prüfen</a>
    </div>
    <div style="background:#f5f7fb;padding:16px;text-align:center;font-size:.75rem;color:#888">
      SLZB-Erfolge · Automatische Benachrichtigung · <a href="${appUrl}" style="color:#003366">Zur App</a>
    </div>
  </div>
</body>
</html>`

    let gesendet = 0
    const fehler: string[] = []
    for (const email of empfaengerEmails) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'SLZB-Erfolge <noreply@slzb.de>',
            to: [email],
            subject: `Neue Meldung: ${erfolg.title.replace(/[\r\n]/g, ' ').slice(0, 180)}`,
            html: htmlBody,
          }),
        })
        if (res.ok) {
          gesendet++
        } else {
          const error = await res.json()
          fehler.push(`${email}: ${error.message || res.status}`)
        }
      } catch (error) {
        fehler.push(`${email}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }

    const { error: notificationError } = await admin.from('notifications').insert([{
      typ: 'neue_meldung',
      titel: `Neue Meldung: ${erfolg.title}`,
      nachricht: `${erfolg.reporter_name || 'Unbekannt'} hat eine neue Meldung eingereicht.`,
      link: `/erfolg-detail/${erfolg.id}`,
      erstellt_von: null,
      erstellt_von_name: erfolg.reporter_name || 'System',
      gelesen: false,
    }])

    if (notificationError) {
      console.warn('[notify-new-meldung] DB-Benachrichtigung nicht gespeichert:', notificationError.message)
    }

    return json({
      ok: true,
      gesendet,
      empfaenger: empfaengerEmails.length,
      fehler: fehler.length ? fehler : undefined,
    })
  } catch (error) {
    console.error('[notify-new-meldung]', error)
    return json({ error: error instanceof Error ? error.message : String(error) }, 500)
  }
})
