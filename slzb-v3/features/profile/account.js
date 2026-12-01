// ============================================================
// SLZB-Erfolge v3 - Account-Helfer
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
function pruefePwStaerke(pw) {
  const fill=document.getElementById('pw-staerke-fill');
  const text=document.getElementById('pw-staerke-text');
  if(!fill||!text) return;
  if(!pw){fill.style.width='0%';text.textContent='';return;}
  let p=0;
  if(pw.length>=12) p++;
  if(pw.length>=16) p++;
  if(/[A-Z]/.test(pw)) p++;
  if(/[a-z]/.test(pw)) p++;
  if(/[0-9]/.test(pw)) p++;
  if(/[^A-Za-z0-9]/.test(pw)) p++;
  const stufen=[
    {min:0,max:1,label:'Sehr schwach',farbe:'#E8001D',breite:'15%'},
    {min:2,max:2,label:'Schwach',farbe:'#E67E00',breite:'30%'},
    {min:3,max:3,label:'Mittel',farbe:'#F5A800',breite:'55%'},
    {min:4,max:4,label:'Gut',farbe:'#1A7A3C',breite:'75%'},
    {min:5,max:6,label:'Stark',farbe:'#0D5C2E',breite:'100%'},
  ];
  const s=stufen.find(s=>p>=s.min&&p<=s.max)||stufen[0];
  fill.style.width=s.breite; fill.style.background=s.farbe;
  text.textContent=`Passwortstärke: ${s.label}`; text.style.color=s.farbe;
}

async function speichereEigenesPasswort() {
  const neu=document.getElementById('pw-neu')?.value||'';
  const best=document.getElementById('pw-bestaetigung')?.value||'';
  const btn=document.getElementById('pw-speichern-btn');
  const errEl=document.getElementById('pw-fehler');
  const errTxt=document.getElementById('pw-fehler-text');
  const okEl=document.getElementById('pw-erfolg');
  const zeigeErr=(msg)=>{errTxt.textContent=msg;errEl.style.display='flex';okEl.style.display='none';};
  if(neu.length<12){zeigeErr('Mindestens 12 Zeichen erforderlich.');return;}
  if(neu!==best){zeigeErr('Passwörter stimmen nicht überein.');return;}
  btn.disabled=true; btn.textContent='Wird gespeichert...';
  try {
    await Auth.aenderePasswort(neu);
    errEl.style.display='none'; okEl.style.display='flex';
    document.getElementById('pw-neu').value='';
    document.getElementById('pw-bestaetigung').value='';
    document.getElementById('pw-staerke-fill').style.width='0%';
    document.getElementById('pw-staerke-text').textContent='';
    toast('Passwort erfolgreich geändert!','success');
  } catch(e) {
    zeigeErr(e.message);
  } finally {
    btn.disabled=false; btn.textContent='🔑 Passwort ändern';
  }
}
