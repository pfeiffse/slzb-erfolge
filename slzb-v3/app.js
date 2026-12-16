// ============================================================
// SLZB-Erfolge v3 – App-Logik (Supabase Auth)
// ============================================================

const APP = {
  currentPage: 'dashboard',
  currentErfolgId: null,
  selectedMeldungsart: null,
  _teamBeteiligte: [],
  _bildZaehler: 0,
};
let navigationSequence = 0;

// ── Hilfsfunktionen ──────────────────────────────────────────
function fmt(date) {
  if (!date) return '–';
  return new Date(date).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});
}
function fmtDT(date) {
  if (!date) return '–';
  const d = new Date(date);
  return d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'})+
    ' '+d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
}
function esc(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Status-Vereinfachung für Trainer ─────────────────────────────
function statusFuerTrainer(status) {
  // Trainer sehen vereinfachte Status
  const map = {
    'Entwurf':                      { label: '📝 Entwurf',        cls: 'entwurf',     info: 'Noch nicht eingereicht' },
    'Eingereicht':                  { label: '📤 Eingereicht',    cls: 'eingereicht', info: 'Wird geprüft' },
    'Rückfrage an Melder':          { label: '💬 Rückfrage',      cls: 'rueckfrage',  info: 'Bitte antworten' },
    'Unvollständig':                { label: '⚠️ Unvollständig',  cls: 'rueckfrage',  info: 'Bitte ergänzen' },
    'Datenprüfung':                 { label: '🔍 In Prüfung',     cls: 'eingereicht', info: 'Wird bearbeitet' },
    'Dublettenverdacht':            { label: '🔍 In Prüfung',     cls: 'eingereicht', info: 'Wird bearbeitet' },
    'Einwilligungsprüfung':         { label: '🔍 In Prüfung',     cls: 'eingereicht', info: 'Wird bearbeitet' },
    'Redaktion':                    { label: '✏️ In Bearbeitung', cls: 'eingereicht', info: 'Redaktion prüft' },
    'Freigabe Öffentlichkeitsarbeit':{ label: '✏️ In Bearbeitung',cls: 'eingereicht', info: 'Fast fertig' },
    'Teilweise freigegeben':        { label: '✅ Freigegeben',    cls: 'freigegeben', info: 'Teilweise veröffentlicht' },
    'Freigegeben':                  { label: '✅ Freigegeben',    cls: 'freigegeben', info: 'Bereit zur Veröffentlichung' },
    'Veröffentlicht':               { label: '🌐 Veröffentlicht', cls: 'veroeffentlicht', info: 'Online sichtbar' },
    'Archiviert':                   { label: '🗄️ Archiviert',    cls: 'archiviert',  info: 'Abgeschlossen' },
    'Wegen Einwilligung gesperrt':  { label: '🔒 Gesperrt',       cls: 'gesperrt',    info: 'Datenschutz-Problem' },
    'Widerrufen':                   { label: '🔒 Gesperrt',       cls: 'gesperrt',    info: 'Widerrufen' },
    'Zur Löschung vorgemerkt':      { label: '🗑️ Wird gelöscht', cls: 'geloescht',   info: 'Zur Löschung markiert' },
    'Gelöscht/Anonymisiert':        { label: '🗑️ Gelöscht',      cls: 'geloescht',   info: 'Gelöscht' },
  };
  return map[status] || { label: status, cls: 'entwurf', info: '' };
}

// Status-Badge mit Tooltip für Trainer
function statusBadgeTrainer(status) {
  const s = statusFuerTrainer(status);
  return `<span class="badge badge-${s.cls}" title="${esc(s.info)}">${s.label}</span>`;
}

function statusBadge(status) {
  const map={
    'Entwurf':'entwurf','Unvollständig':'unvollstaendig','Eingereicht':'eingereicht',
    'Rückfrage an Melder':'rueckfrage','Datenprüfung':'datenpruefung',
    'Dublettenverdacht':'dublette','Einwilligungsprüfung':'einwilligung',
    'Redaktion':'redaktion','Freigabe Öffentlichkeitsarbeit':'freigabe-oa',
    'Teilweise freigegeben':'teilweise','Freigegeben':'freigegeben',
    'Veröffentlicht':'veroeffentlicht','Archiviert':'archiviert',
    'Wegen Einwilligung gesperrt':'gesperrt','Widerrufen':'widerrufen',
    'Zur Löschung vorgemerkt':'loeschung','Gelöscht/Anonymisiert':'geloescht',
  };
  return `<span class="badge badge-${map[status]||'entwurf'}">${esc(status)}</span>`;
}
function medailleBadge(m) {
  if (!m||m==='keine') return '';
  const icons={Gold:'🥇',Silber:'🥈',Bronze:'🥉'};
  const cls={Gold:'gold',Silber:'silver',Bronze:'bronze'};
  return `<span class="badge badge-${cls[m]}">${icons[m]} ${m}</span>`;
}
function ebeneBadge(e) {
  if (!e) return '';
  const cls={Schulebene:'info',Bezirk:'info',Landesebene:'warning',
    Bundesebene:'danger',International:'danger',Weltmeisterschaft:'danger',Olympia:'gold'};
  return `<span class="badge badge-${cls[e]||'info'}">${esc(e)}</span>`;
}
function einwilligungIcon(ok) {
  return ok?'<span class="ew-ok">✓</span>':'<span class="ew-nok">✗</span>';
}


// ── Globaler Fehler-Handler ──────────────────────────────────────────────────
window.addEventListener('error', function(e) {
  console.error('[SLZB Fehler]', e.message, 'in', e.filename?.split('/').pop(), 'Zeile', e.lineno);
  // Zeige Fehler nur für Admins
  if (typeof Auth !== 'undefined' && Auth.rolle && Auth.rolle() === 'admin') {
    if (typeof toast === 'function') {
      toast('⚠️ JS-Fehler: ' + e.message.slice(0, 60), 'warning');
    }
  }
});
window.addEventListener('unhandledrejection', function(e) {
  console.error('[SLZB Promise-Fehler]', e.reason?.message || e.reason);
});


// ── Veranstalter-Link-Mapping ─────────────────────────────────────────────────
// Automatische URL-Vorschläge basierend auf Veranstaltungsname + Sportart
const VERANSTALTER_LINKS = {
  // Eisschnelllauf
  'ISU': 'https://www.isu.org',
  'ISU World Cup': 'https://www.isu.org/speed-skating/events',
  'ISU Junior World Cup': 'https://www.isu.org/speed-skating/events',
  'ISU European': 'https://www.isu.org/speed-skating/events',
  'ISU World': 'https://www.isu.org/speed-skating/events',
  'DESG': 'https://www.desg.de',
  'Deutsche Meisterschaft Eisschnelllauf': 'https://www.desg.de',
  // Eiskunstlauf
  'ISU Grand Prix': 'https://www.isu.org/figure-skating/events',
  'ISU Junior Grand Prix': 'https://www.isu.org/figure-skating/events',
  'Deutsche Meisterschaft Eiskunstlauf': 'https://www.desg.de',
  // Judo
  'IJF': 'https://www.ijf.org',
  'European Cup': 'https://www.eju.net',
  'World Cup Judo': 'https://www.ijf.org',
  'Deutsche Meisterschaft Judo': 'https://www.judobund.de',
  // Boxen
  'AIBA': 'https://www.iba.sport',
  'Deutsche Meisterschaft Boxen': 'https://www.boxsport.de',
  'EM Boxen': 'https://www.iba.sport',
  // Bogenschießen
  'World Archery': 'https://worldarchery.sport',
  'Deutsche Meisterschaft Bogenschießen': 'https://www.bogensport.de',
  // Fechten
  'FIE': 'https://fie.org',
  'Deutsche Meisterschaft Fechten': 'https://www.fechten.org',
  // Leichtathletik
  'World Athletics': 'https://worldathletics.org',
  'Deutsche Meisterschaft Leichtathletik': 'https://www.leichtathletik.de',
  // Schwimmen
  'FINA': 'https://www.worldaquatics.com',
  'World Aquatics': 'https://www.worldaquatics.com',
  'Deutsche Meisterschaft Schwimmen': 'https://www.dsv.de',
  'Kurzbahnmeisterschaft': 'https://www.dsv.de',
  // Turnen
  'FIG': 'https://www.gymnastics.sport',
  'Deutsche Meisterschaft Turnen': 'https://www.dtb.de',
  // Volleyball
  'FIVB': 'https://www.fivb.com',
  'Deutsche Meisterschaft Volleyball': 'https://www.volleyball.de',
  // Allgemein
  'DOSB': 'https://www.dosb.de',
  'DSB': 'https://www.dsb.de',
  'Berliner Meisterschaft': 'https://www.lsb-berlin.de',
  'Landesmeisterschaft Berlin': 'https://www.lsb-berlin.de',
  'Bundesmeisterschaft': 'https://www.dosb.de',
  'Olympia': 'https://www.olympic.org',
  'Paralympics': 'https://www.paralympic.org',
};

// Veranstaltungsname → URL-Vorschlag
function veranstalterLinkVorschlag(veranstaltungsname, sportart) {
  if (!veranstaltungsname) return null;
  const name = veranstaltungsname.toLowerCase();
  const sport = (sportart || '').toLowerCase();

  // Exakter Match zuerst
  for (const [key, url] of Object.entries(VERANSTALTER_LINKS)) {
    if (name.includes(key.toLowerCase())) return url;
  }

  // Sportart-basierter Fallback
  if (sport.includes('eisschnell')) return 'https://www.desg.de';
  if (sport.includes('eiskunst')) return 'https://www.desg.de';
  if (sport.includes('judo')) return 'https://www.judobund.de';
  if (sport.includes('boxen')) return 'https://www.boxsport.de';
  if (sport.includes('bogen')) return 'https://www.bogensport.de';
  if (sport.includes('fechten')) return 'https://www.fechten.org';
  if (sport.includes('schwimm')) return 'https://www.dsv.de';
  if (sport.includes('leicht')) return 'https://www.leichtathletik.de';
  if (sport.includes('turnen')) return 'https://www.dtb.de';
  if (sport.includes('volleyball')) return 'https://www.volleyball.de';
  if (sport.includes('handball')) return 'https://www.dhb.de';
  if (sport.includes('basketball')) return 'https://www.basketball-bund.de';
  if (sport.includes('fußball') || sport.includes('fussball')) return 'https://www.dfb.de';
  if (sport.includes('radsport')) return 'https://www.rad-net.de';
  if (sport.includes('gewicht')) return 'https://www.german-weightlifting.de';

  return null;
}

// ── Sportart → Akzentfarbe ────────────────────────────────────────────────────
function sportartFarbe(sportart) {
  if (!sportart) return 'var(--sport-default)';
  const s = sportart.toLowerCase().replace(/[^a-zäöü]/g, '');
  const map = {
    eiskunstlauf: 'var(--sport-eiskunstlauf)',
    eisschnelllauf: 'var(--sport-eisschnelllauf)',
    eishockey: 'var(--sport-eishockey)',
    bogenschiessen: 'var(--sport-bogenschiessen)',
    bogenschießen: 'var(--sport-bogenschiessen)',
    judo: 'var(--sport-judo)',
    boxen: 'var(--sport-boxen)',
    fechten: 'var(--sport-fechten)',
    leichtathletik: 'var(--sport-leichtathletik)',
    schwimmen: 'var(--sport-schwimmen)',
    paraschwimmen: 'var(--sport-para-schwimmen)',
    turnen: 'var(--sport-turnen)',
    volleyball: 'var(--sport-volleyball)',
    basketball: 'var(--sport-basketball)',
    handball: 'var(--sport-handball)',
    fussball: 'var(--sport-fussball)',
    fußball: 'var(--sport-fussball)',
    radsport: 'var(--sport-radsport)',
    gewichtheben: 'var(--sport-gewichtheben)',
    wasserspringen: 'var(--sport-wasserspringen)',
  };
  for (const [key, val] of Object.entries(map)) {
    if (s.includes(key.replace(/[^a-zäöü]/g, ''))) return val;
  }
  return 'var(--sport-default)';
}

// ── Ort/Land → Flaggen-Emoji ──────────────────────────────────────────────────
// Erkennt Flagge aus Ort-String ODER Land-String
function ortZuFlagge(ort, land) {
  // Land hat Vorrang wenn angegeben
  const input = (land || ort || '').toLowerCase().trim();
  if (!input) return null;

  // Berlin → Berliner Flagge
  if (input.includes('berlin')) return '🏴';

  // Deutsche Städte → Deutschland
  const deutscheStaedte = ['münchen','hamburg','köln','frankfurt','stuttgart','düsseldorf',
    'dortmund','essen','leipzig','bremen','dresden','hannover','nürnberg','duisburg',
    'bochum','wuppertal','bielefeld','bonn','münster','karlsruhe','mannheim','augsburg',
    'chemnitz','kiel','halle','magdeburg','freiburg','krefeld','lübeck','oberhausen',
    'erfurt','rostock','mainz','kassel','hagen','saarbrücken','potsdam','mülheim',
    'ingolstadt','heidelberg','darmstadt','braunschweig','regensburg','würzburg',
    'göttingen','wolfsburg','ulm','heilbronn','pforzheim','offenbach','bochum',
    'cottbus','jena','gera','schwerin','neubrandenburg','stralsund','greifswald',
    'inzell','oberstdorf','garmisch','berchtesgaden','füssen','allgäu','schwarzwald',
    'berlin','deutschland','germany','german'];
  if (deutscheStaedte.some(s => input.includes(s))) return '🇩🇪';

  // Länder-Mapping (erweitert mit Städten)
  const laender = {
    '🇦🇹': ['österreich','austria','wien','graz','innsbruck','salzburg','linz','klagenfurt','villach','wels','steyr','feldkirch','bregenz','dornbirn'],
    '🇨🇭': ['schweiz','switzerland','zürich','bern','genf','basel','lausanne','winterthur','luzern','st. gallen','lugano','davos'],
    '🇫🇷': ['frankreich','france','paris','lyon','marseille','toulouse','nice','nantes','strasbourg','montpellier','bordeaux','lille','rennes','grenoble'],
    '🇮🇹': ['italien','italy','rom','mailand','turin','florenz','venedig','bologna','neapel','palermo','genua','verona','padua','triest','brescia'],
    '🇳🇱': ['niederlande','netherlands','amsterdam','rotterdam','heerenveen','utrecht','den haag','eindhoven','tilburg','groningen','almere','breda','nijmegen'],
    '🇧🇪': ['belgien','belgium','brüssel','antwerpen','gent','lüttich','brügge','namur','charleroi'],
    '🇵🇱': ['polen','poland','warschau','krakau','gdansk','danzig','breslau','lodz','poznan','szczecin','bydgoszcz','lublin','katowice','gdynia'],
    '🇨🇿': ['tschechien','czech','prag','brünn','ostrava','pilsen','liberec','olomouc','ceske budejovice'],
    '🇸🇰': ['slowakei','slovakia','bratislava','kosice','presov','zilina','banska bystrica'],
    '🇭🇺': ['ungarn','hungary','budapest','debrecen','miskolc','pecs','gyor','szeged'],
    '🇷🇺': ['russland','russia','moskau','st. petersburg','nowosibirsk','jekaterinburg','kasan','nischni nowgorod','tscheljabinsk'],
    '🇺🇸': ['usa','united states','new york','los angeles','chicago','houston','phoenix','philadelphia','san antonio','san diego','dallas','san jose','austin','jacksonville','fort worth','columbus','charlotte','indianapolis','san francisco','seattle','denver','washington','boston','nashville','baltimore','louisville','portland','las vegas','milwaukee','albuquerque','tucson','fresno','sacramento','mesa','kansas city','atlanta','omaha','colorado springs','raleigh','long beach','virginia beach','minneapolis','tampa','new orleans','honolulu','anaheim','aurora','santa ana','corpus christi','riverside','lexington','stockton','pittsburgh','anchorage','st. louis','cincinnati','greensboro','toledo','newark','plano','henderson','lincoln','buffalo','fort wayne','jersey city','chula vista','orlando','st. paul','norfolk','madison','durham','lubbock','winston-salem','garland','glendale','hialeah','reno','baton rouge','irvine','chesapeake','scottsdale','north las vegas','fremont','gilbert','san bernardino','birmingham','boise','rochester'],
    '🇬🇧': ['großbritannien','england','london','manchester','birmingham','leeds','glasgow','sheffield','bradford','edinburgh','liverpool','bristol','cardiff','belfast','leicester','nottingham','coventry','hull','bradford','stoke','wolverhampton','derby','swansea','southampton','salford','aberdeen','westminster','portsmouth','york','oxford','cambridge'],
    '🇸🇪': ['schweden','sweden','stockholm','göteborg','malmö','uppsala','västerås','örebro','linköping','helsingborg','jönköping','norrköping','lund','umeå','gävle','borås','eskilstuna','södertälje','karlstad','täby'],
    '🇳🇴': ['norwegen','norway','oslo','bergen','trondheim','stavanger','drammen','fredrikstad','kristiansand','tromsø','sandnes','sarpsborg','bodø','ålesund','hamar'],
    '🇩🇰': ['dänemark','denmark','kopenhagen','aarhus','odense','aalborg','esbjerg','randers','kolding','horsens','vejle','roskilde','herning','silkeborg','næstved'],
    '🇫🇮': ['finnland','finland','helsinki','espoo','tampere','vantaa','oulu','turku','jyväskylä','lahti','kuopio','kouvola','pori','joensuu','lappeenranta'],
    '🇪🇸': ['spanien','spain','madrid','barcelona','valencia','sevilla','zaragoza','málaga','murcia','palma','las palmas','bilbao','alicante','córdoba','valladolid','vigo','gijón','hospitalet','vitoria','granada','elche','oviedo','badalona','cartagena','terrassa','jerez','sabadell','móstoles','santa cruz','pamplona','almería','fuenlabrada','leganés','san sebastián','burgos','santander','castellón','alcalá','getafe','logroño','badajoz','huelva','salamanca','marbella','lleida','tarragona','dos hermanas','parla','mataró','jaén','algeciras','torrejón','ourense','alcorcón','torrent','reus','girona','santiago de compostela','vitoria-gasteiz'],
    '🇵🇹': ['portugal','lissabon','porto','braga','amadora','setúbal','coimbra','funchal','almada','agualva','queluz','aveiro','guimarães','viseu','évora','faro'],
    '🇯🇵': ['japan','tokio','osaka','nagoya','sapporo','fukuoka','kobe','kyoto','kawasaki','saitama','hiroshima','sendai','kitakyushu','chiba','sakai','niigata','hamamatsu','kumamoto','sagamihara','shizuoka'],
    '🇨🇳': ['china','peking','shanghai','guangzhou','shenzhen','chengdu','tianjin','wuhan','dongguan','chongqing','nanjing','xi an','hangzhou','shenyang','harbin','suzhou','qingdao','dalian','zhengzhou','jinan'],
    '🇰🇷': ['südkorea','korea','seoul','busan','incheon','daegu','daejeon','gwangju','suwon','ulsan','changwon','seongnam','goyang','yongin','bucheon'],
    '🇨🇦': ['kanada','canada','toronto','montreal','vancouver','calgary','edmonton','ottawa','winnipeg','quebec','québec','hamilton','kitchener','london','victoria','halifax','oshawa','windsor','saskatoon','regina','st. catharines','kelowna','barrie','abbotsford','sherbrooke','guelph','kingston','kanata','burnaby','surrey','richmond','mississauga','brampton','markham','vaughan','richmond hill','oakville','burlington','thunder bay','sudbury','sault ste. marie','lethbridge','red deer','medicine hat','grande prairie','fort mcmurray','kamloops','nanaimo','chilliwack','prince george','saint john','moncton','fredericton','charlottetown','st. johns','yellowknife','whitehorse','iqaluit'],
    '🇦🇺': ['australien','australia','sydney','melbourne','brisbane','perth','adelaide','gold coast','newcastle','canberra','sunshine coast','wollongong','hobart','geelong','townsville','cairns','darwin','toowoomba','ballarat','bendigo'],
    '🇸🇮': ['slowenien','slovenia','ljubljana','maribor','celje','kranj','velenje','koper','novo mesto','ptuj','trbovlje','kamnik','jesenice','nova gorica','domžale'],
    '🇭🇷': ['kroatien','croatia','zagreb','split','rijeka','osijek','zadar','slavonski brod','pula','sesvete','karlovac','varaždin','šibenik','sisak','vinkovci'],
    '🇷🇴': ['rumänien','romania','bukarest','cluj-napoca','timișoara','iași','constanța','craiova','brașov','galați','ploiești','oradea','brăila','arad','pitești'],
    '🇧🇬': ['bulgarien','bulgaria','sofia','plovdiv','varna','burgas','ruse','stara zagora','pleven','sliven','dobrich','shumen'],
    '🇬🇷': ['griechenland','greece','athen','thessaloniki','patras','heraklion','larissa','volos','ioannina','chania','chalcis','agrinio','katerini','trikala'],
    '🇹🇷': ['türkei','turkey','istanbul','ankara','izmir','bursa','adana','gaziantep','konya','antalya','kayseri','mersin','eskişehir','diyarbakır','samsun'],
    '🇺🇦': ['ukraine','kiew','lwiw','charkiw','odessa','dnipro','donezk','saporischschja','lwiw','mykolajiw','mariupol','luhansk','winnyzja','simferopol','cherson'],
    '🇧🇾': ['weißrussland','belarus','minsk','homel','mahiljou','wizebsk','hrodna','brest','baranawitschy','barysau','pinsk','orsha'],
    '🇱🇹': ['litauen','lithuania','vilnius','kaunas','klaipėda','šiauliai','panevėžys','alytus','marijampolė','mažeikiai','jonava','utena'],
    '🇱🇻': ['lettland','latvia','riga','daugavpils','liepāja','jelgava','jūrmala','jēkabpils','jūrmala','valmiera','rēzekne','ventspils'],
    '🇪🇪': ['estland','estonia','tallinn','tartu','narva','pärnu','kohtla-järve','viljandi','rakvere','maardu','sillamäe','kuressaare'],
    '🇷🇸': ['serbien','serbia','belgrad','novi sad','niš','kragujevac','subotica','zrenjanin','pančevo','čačak','novi pazar','kruševac'],
    '🇦🇲': ['armenien','armenia','jerewan','gjumri','vanadzor','vagharshapat','abovyan','kapan','hrazdan','alaverdi','charentsavan'],
    '🇬🇪': ['georgien','georgia','tiflis','kutaissi','batumi','rustawi','gori','zugdidi','poti','samtredia','senaki','zestaponi'],
    '🇦🇿': ['aserbaidschan','azerbaijan','baku','ganja','sumqayit','mingachevir','nakhchivan','shirvan','lankaran','shaki','yevlakh'],
    '🇰🇿': ['kasachstan','kazakhstan','almaty','nur-sultan','astana','shymkent','karaganda','aktobe','taraz','pavlodar','ust-kamenogorsk','semey'],
    '🇺🇿': ['usbekistan','uzbekistan','taschkent','samarkand','namangan','andijan','nukus','bukhara','fergana','qarshi','kokand'],
    '🇮🇱': ['israel','tel aviv','jerusalem','haifa','rishon lezion','petah tikva','ashdod','netanya','beer sheva','bnei brak','holon','ramat gan'],
    '🇿🇦': ['südafrika','south africa','kapstadt','johannesburg','durban','pretoria','port elizabeth','bloemfontein','east london','nelspruit','polokwane'],
    '🇧🇷': ['brasilien','brazil','rio','são paulo','salvador','fortaleza','belo horizonte','manaus','curitiba','recife','porto alegre','belém','goiânia','guarulhos','campinas','são luís','maceió','natal','teresina','campo grande'],
    '🇦🇷': ['argentinien','argentina','buenos aires','córdoba','rosario','mendoza','tucumán','la plata','mar del plata','salta','santa fe','san juan'],
    '🇲🇽': ['mexiko','mexico','mexiko-stadt','guadalajara','monterrey','puebla','tijuana','ciudad juárez','león','zapopan','nezahualcóyotl','monterrey'],
    '🇨🇱': ['chile','santiago','valparaíso','concepción','la serena','antofagasta','temuco','rancagua','talca','arica','chillán'],
    '🇳🇿': ['neuseeland','new zealand','auckland','wellington','christchurch','hamilton','tauranga','napier','dunedin','palmerston north','nelson'],
    '🇮🇳': ['indien','india','mumbai','delhi','bangalore','hyderabad','ahmedabad','chennai','kolkata','surat','pune','jaipur','lucknow','kanpur','nagpur'],
    '🇸🇦': ['saudi-arabien','saudi arabia','riad','jeddah','mekka','medina','dammam','taif','tabuk','buraydah','khobar','dhahran'],
    '🇦🇪': ['vereinigte arabische emirate','dubai','abu dhabi','sharjah','al ain','ajman','ras al-khaimah','fujairah','umm al-quwain'],
    '🇶🇦': ['katar','qatar','doha','al rayyan','al wakrah','al khor','umm salal','al shamal'],
    '🇮🇸': ['island','iceland','reykjavik','akureyri','hafnarfjörður','kópavogur','reykjanesbær'],
    '🇮🇪': ['irland','ireland','dublin','cork','limerick','galway','waterford','drogheda','dundalk','swords','bray'],
    '🇲🇰': ['nordmazedonien','north macedonia','skopje','bitola','kumanovo','prilep','tetovo','veles','ohrid','gostivar'],
    '🇦🇱': ['albanien','albania','tirana','durrës','vlorë','elbasan','shkodër','fier','korçë','berat','lushnjë'],
    '🇧🇦': ['bosnien','bosnia','sarajevo','banja luka','tuzla','zenica','mostar','bijeljina','brčko','prijedor'],
    '🇲🇪': ['montenegro','podgorica','nikšić','herceg novi','bijelo polje','bar','berane','cetinje'],
    '🇽🇰': ['kosovo','pristina','prizren','ferizaj','peja','gjakova','gjilan','mitrovica'],
    '🇲🇩': ['moldau','moldova','chișinău','tiraspol','bălți','bender','rîbnița','cahul'],
    '🇨🇾': ['zypern','cyprus','nikosia','limassol','larnaka','paphos','famagusta'],
    '🇲🇹': ['malta','valletta','birkirkara','qormi','mosta','żabbar','san ġwann'],
    '🇱🇺': ['luxemburg','luxembourg','luxemburg-stadt','esch-sur-alzette','differdange','dudelange'],
    '🇲🇨': ['monaco','monte carlo'],
    '🇱🇮': ['liechtenstein','vaduz','schaan','triesen','balzers'],
    '🇦🇩': ['andorra','andorra la vella','escaldes-engordany'],
    '🇸🇲': ['san marino'],
    '🇻🇦': ['vatikan','vatican'],
    '🇯🇲': ['jamaika','jamaica','kingston'],
    '🇨🇺': ['kuba','cuba','havanna','havana','santiago de cuba'],
    '🇵🇷': ['puerto rico','san juan'],
    '🇨🇴': ['kolumbien','colombia','bogotá','medellín','cali','barranquilla','cartagena'],
    '🇵🇪': ['peru','lima','arequipa','trujillo','chiclayo','piura'],
    '🇻🇪': ['venezuela','caracas','maracaibo','valencia','barquisimeto'],
    '🇪🇨': ['ecuador','quito','guayaquil','cuenca','santo domingo'],
    '🇧🇴': ['bolivien','bolivia','sucre','la paz','cochabamba','santa cruz'],
    '🇵🇾': ['paraguay','asunción','ciudad del este','san lorenzo'],
    '🇺🇾': ['uruguay','montevideo','salto','ciudad de la costa'],
    '🇨🇷': ['costa rica','san josé'],
    '🇵🇦': ['panama','panama-stadt','panama city'],
    '🇬🇹': ['guatemala','guatemala-stadt','mixco','villa nueva'],
    '🇭🇳': ['honduras','tegucigalpa','san pedro sula'],
    '🇸🇻': ['el salvador','san salvador'],
    '🇳🇮': ['nicaragua','managua'],
    '🇩🇴': ['dominikanische republik','santo domingo','santiago'],
    '🇭🇹': ['haiti','port-au-prince'],
    '🇹🇭': ['thailand','bangkok','nonthaburi','pak kret','hat yai','chiang mai'],
    '🇻🇳': ['vietnam','hanoi','ho-chi-minh-stadt','ho chi minh','da nang','haiphong'],
    '🇮🇩': ['indonesien','indonesia','jakarta','surabaya','bandung','medan','bekasi'],
    '🇲🇾': ['malaysia','kuala lumpur','george town','ipoh','shah alam','petaling jaya'],
    '🇸🇬': ['singapur','singapore'],
    '🇵🇭': ['philippinen','philippines','manila','quezon city','davao','caloocan'],
    '🇵🇰': ['pakistan','karachi','lahore','faisalabad','rawalpindi','islamabad'],
    '🇧🇩': ['bangladesch','bangladesh','dhaka','chittagong','khulna','rajshahi'],
    '🇱🇰': ['sri lanka','colombo','dehiwala','moratuwa','jaffna'],
    '🇳🇵': ['nepal','kathmandu','pokhara','lalitpur','bharatpur'],
    '🇲🇳': ['mongolei','mongolia','ulaanbaatar'],
    '🇰🇬': ['kirgisistan','kyrgyzstan','bischkek','osch'],
    '🇹🇯': ['tadschikistan','tajikistan','duschanbe'],
    '🇹🇲': ['turkmenistan','aschgabat'],
    '🇦🇫': ['afghanistan','kabul','kandahar','herat'],
    '🇮🇷': ['iran','teheran','mashhad','isfahan','karaj','tabriz'],
    '🇮🇶': ['irak','bagdad','basra','mosul','erbil'],
    '🇸🇾': ['syrien','damaskus','aleppo','homs','latakia'],
    '🇱🇧': ['libanon','beirut','tripoli','sidon'],
    '🇯🇴': ['jordanien','amman','zarqa','irbid'],
    '🇾🇪': ['jemen','sanaa','aden','taiz'],
    '🇴🇲': ['oman','maskat','salalah','sohar'],
    '🇰🇼': ['kuwait','kuwait-stadt'],
    '🇧🇭': ['bahrain','manama'],
    '🇪🇬': ['ägypten','egypt','kairo','alexandria','gizeh','shubra el-kheima'],
    '🇲🇦': ['marokko','morocco','casablanca','rabat','fès','marrakech','agadir','tanger'],
    '🇩🇿': ['algerien','algeria','algier','oran','constantine','annaba'],
    '🇹🇳': ['tunesien','tunisia','tunis','sfax','sousse','kairouan'],
    '🇱🇾': ['libyen','libya','tripolis','bengasi','misrata'],
    '🇸🇩': ['sudan','khartum','omdurman','port sudan'],
    '🇪🇹': ['äthiopien','ethiopia','addis abeba','dire dawa','mekelle'],
    '🇰🇪': ['kenia','kenya','nairobi','mombasa','kisumu','nakuru'],
    '🇹🇿': ['tansania','tanzania','daressalam','mwanza','arusha','dodoma'],
    '🇺🇬': ['uganda','kampala','gulu','lira','mbarara'],
    '🇷🇼': ['ruanda','rwanda','kigali'],
    '🇳🇬': ['nigeria','lagos','kano','ibadan','abuja','port harcourt'],
    '🇬🇭': ['ghana','accra','kumasi','tamale','sekondi-takoradi'],
    '🇨🇮': ['elfenbeinküste','ivory coast','abidjan','bouaké','daloa'],
    '🇸🇳': ['senegal','dakar','touba','thiès','kaolack'],
    '🇨🇲': ['kamerun','cameroon','douala','yaoundé','garoua'],
    '🇨🇩': ['demokratische republik kongo','kinshasa','lubumbashi','mbuji-mayi'],
    '🇦🇴': ['angola','luanda','huambo','lobito','benguela'],
    '🇿🇲': ['sambia','zambia','lusaka','kitwe','ndola'],
    '🇿🇼': ['simbabwe','zimbabwe','harare','bulawayo','chitungwiza'],
    '🇲🇿': ['mosambik','mozambique','maputo','matola','beira'],
    '🇲🇬': ['madagaskar','madagascar','antananarivo','toamasina'],
    '🇨🇲': ['kamerun','cameroon','douala','yaoundé'],
    '🇨🇫': ['zentralafrikanische republik','bangui'],
    '🇬🇦': ['gabun','gabon','libreville'],
    '🇨🇬': ['republik kongo','brazzaville','pointe-noire'],
    '🇹🇩': ['tschad','chad','n djamena'],
    '🇳🇪': ['niger','niamey'],
    '🇲🇱': ['mali','bamako','sikasso'],
    '🇧🇫': ['burkina faso','ouagadougou','bobo-dioulasso'],
    '🇬🇳': ['guinea','conakry'],
    '🇸🇱': ['sierra leone','freetown'],
    '🇱🇷': ['liberia','monrovia'],
    '🇬🇲': ['gambia','banjul'],
    '🇬🇼': ['guinea-bissau','bissau'],
    '🇨🇻': ['kap verde','praia'],
    '🇸🇹': ['são tomé und príncipe','são tomé'],
    '🇬🇶': ['äquatorialguinea','malabo'],
    '🇧🇮': ['burundi','gitega','bujumbura'],
    '🇩🇯': ['dschibuti','djibouti'],
    '🇸🇴': ['somalia','mogadischu'],
    '🇪🇷': ['eritrea','asmara'],
    '🇸🇸': ['südsudan','juba'],
    '🇨🇴': ['kolumbien','bogotá','medellín'],
    '🇫🇯': ['fidschi','fiji','suva'],
    '🇵🇬': ['papua-neuguinea','port moresby'],
    '🇸🇧': ['salomonen','honiara'],
    '🇻🇺': ['vanuatu','port vila'],
    '🇼🇸': ['samoa','apia'],
    '🇹🇴': ['tonga','nukualofa'],
    '🇰🇮': ['kiribati','south tarawa'],
    '🇫🇲': ['mikronesien','palikir'],
    '🇲🇭': ['marshallinseln','majuro'],
    '🇵🇼': ['palau','ngerulmud'],
    '🇳🇷': ['nauru'],
    '🇹🇻': ['tuvalu','funafuti'],
  };

  for (const [flagge, namen] of Object.entries(laender)) {
    if (namen.some(n => input.includes(n))) return flagge;
  }

  // Fallback: Globus
  return '🌍';
}


function toast(msg, type='info') {
  const t = document.createElement('div');
  t.className = `alert alert-${type}`;
  t.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9999;max-width:380px;box-shadow:0 4px 20px rgba(0,0,0,.2);animation:slideUp .2s ease';
  const icons={info:'ℹ️',success:'✅',warning:'⚠️',danger:'❌'};
  t.innerHTML = `<span class="alert-icon">${icons[type]||'ℹ️'}</span><span>${esc(msg)}</span>`;
  document.body.appendChild(t);
  setTimeout(()=>t.remove(), 3500);
}
function ebeneOptions() {
  return ['Schulebene','Bezirk','Landesebene','Bundesebene','International','Weltmeisterschaft','Olympia','Sonstiges']
    .map(e=>`<option>${e}</option>`).join('');
}

// ── Autocomplete ─────────────────────────────────────────────
function bindAutocomplete(inputId, vorschlaege) {
  const input = document.getElementById(inputId); if (!input) return;
  let liste = document.getElementById(inputId+'-liste');
  if (!liste) {
    liste = document.createElement('datalist');
    liste.id = inputId+'-liste';
    input.parentNode.appendChild(liste);
  }
  input.setAttribute('list', inputId+'-liste');
  liste.innerHTML = vorschlaege.map(v=>`<option value="${esc(v)}">`).join('');
}
function bindSportartAC(inputId, diszInputId) {
  bindAutocomplete(inputId, SLZB_DB.sportarten.map(s=>s.name));
  const input = document.getElementById(inputId); if (!input) return;
  input.addEventListener('input', ()=>{
    const sp = SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===input.value.toLowerCase());
    if (sp && diszInputId) bindAutocomplete(diszInputId, sp.disziplinen||[]);
  });
}

// ── Navigation ───────────────────────────────────────────────
function navigateToPostRender(page, competitionId, broadcastAction, sequence) {
  if (sequence !== navigationSequence || APP.currentPage !== page) {
    return;
  }

  if (
    page === 'dashboard' &&
    APP.resultReturnContext &&
    typeof ergebnisWorkflowReturn === 'function'
  ) {
    const returnContext = {
      ...APP.resultReturnContext
    };

    delete APP.resultReturnContext;
    delete APP.resultId;
    delete APP.resultPrefill;
    delete APP.athleteProfileId;
    delete APP.participantProfileIds;
    delete APP.startId;
    delete APP.startDiscipline;
    delete APP.startDate;
    delete APP.startResultType;

    ergebnisWorkflowReturn(returnContext)
      .catch(error => {
        console.error(
          '[Navigation] Rückkehr zum Ergebniskontext fehlgeschlagen:',
          error
        );
        toast(
          'Der ursprüngliche Arbeitsbereich konnte nicht geöffnet werden: ' +
            error.message,
          'danger'
        );
      });
    return;
  }

  if (page !== 'broadcast') {
    return;
  }

  if (
    competitionId &&
    typeof competitionWorkspaceSelectBroadcastCompetition === 'function'
  ) {
    competitionWorkspaceSelectBroadcastCompetition(competitionId);
  } else if (typeof broadcastStudioAktualisieren === 'function') {
    broadcastStudioAktualisieren();
  }

  if (sequence !== navigationSequence || APP.currentPage !== page) {
    return;
  }

  if (!competitionId) {
    return;
  }

  switch (broadcastAction) {
    case 'team':
      if (typeof broadcastTeamVorstellenOeffnen === 'function') {
        broadcastTeamVorstellenOeffnen();
      }
      break;
    case 'starts':
      if (typeof broadcastProgrammOeffnen === 'function') {
        broadcastProgrammOeffnen('starts');
      }
      break;
    case 'day':
      if (typeof broadcastProgrammOeffnen === 'function') {
        broadcastProgrammOeffnen('day');
      }
      break;
    case 'results':
      if (typeof broadcastAktuelleErgebnisseOeffnen === 'function') {
        broadcastAktuelleErgebnisseOeffnen();
      }
      break;
  }
}

function navigateTo(page, params={}) {
  const sequence = ++navigationSequence;
  APP.currentPage = page;
  for (const key of [
    'achievementId',
    'resultId',
    'resultPrefill',
    'resultReturnContext',
    'messageReturnContext',
    'athleteProfileId',
    'participantProfileIds',
    'startId',
    'startDiscipline',
    'startDate',
    'startResultType'
  ]) {
    if (!Object.prototype.hasOwnProperty.call(params, key)) {
      delete APP[key];
    }
  }
  const broadcastAction =
    page === 'broadcast'
      ? params.broadcastAction
      : null;
  Object.assign(APP, params);
  delete APP.broadcastAction;
  if (Object.prototype.hasOwnProperty.call(params, 'competitionId')) {
    APP.competitionId = params.competitionId || null;
  } else {
    delete APP.competitionId;
  }
  if (
    Object.prototype.hasOwnProperty.call(params, 'returnToCompetitionWorkspace') &&
    params.competitionId
  ) {
    APP.returnToCompetitionWorkspace =
      Boolean(params.returnToCompetitionWorkspace);
  } else {
    delete APP.returnToCompetitionWorkspace;
  }
  const competitionId = APP.competitionId;
  document.querySelectorAll('.nav-item').forEach(el=>
    el.classList.toggle('active', el.dataset.page===page));
  document.getElementById('sidebar')?.classList.remove('open');
  const main = document.getElementById('main-page'); if (!main) return;
  main.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;padding:60px"><div class="spinner"></div></div>`;
  const pages = {
    dashboard:         renderDashboard,
    'neue-meldung':    renderNeueMeldung,
    'ergebnis-erfassen': renderErgebnisErfassung,
    'meine-meldungen': renderMeineMeldungen,
    rueckfragen:       renderRueckfragen,
    redaktion:         renderRedaktion,
    'erfolg-detail':   renderErfolgDetail,
    einwilligungen:    renderEinwilligungen,
    datenschutz_import: renderDatenschutzImport,
    ausgaben:          renderAusgaben,
    broadcast:         renderBroadcastStudio,
    'highlights':      renderHighlightsSeite,
    'nachwuchswahl':   renderNachwuchswahlSeite,
    'countdown':       renderCountdownSeite,
    kalender:          renderKalender,
    'veranstaltungen': renderVeranstaltungen,
    athletenprofile:   zeigeAthletenProfileVerwaltung,
    'jubilaeum':       renderJubilaeumSeite,
    'schulnachrichten':renderSchulnachrichtenSeite,
    archiv:            renderArchiv,
    stammdaten:        renderStammdaten,
    import:            renderImport,
    nutzerverwaltung:  renderNutzerverwaltung,
    'mein-profil':     renderMeinProfil,
    'voting':          renderVotingVerwaltung,
    jahreschronik:     renderJahreschronik,
    diagnose:          renderDiagnose,
    papierkorb:        renderPapierkorb,
  };
  const fn = pages[page];
  try {
    const result = fn ? fn() : null;
    if (result && typeof result.then === 'function') {
      result.then(html => {
        if (sequence !== navigationSequence || APP.currentPage !== page) return;
        main.innerHTML = html || `<div class="page"><p>Seite nicht gefunden.</p></div>`;
        if (sequence === navigationSequence && APP.currentPage === page) {
          navigateToPostRender(page, competitionId, broadcastAction, sequence);
        }
        if (
          sequence === navigationSequence &&
          APP.currentPage === page &&
          page === 'ergebnis-erfassen' &&
          typeof ergebnisProfileFiltern === 'function'
        ) {
          ergebnisTypWechseln(
            document.getElementById('result-type')?.value
          );
        }
        if (
          sequence === navigationSequence &&
          APP.currentPage === page &&
          page === 'neue-meldung' &&
          typeof competitionMessageContextPrefill === 'function'
        ) {
          competitionMessageContextPrefill();
        }
        if (
          sequence === navigationSequence &&
          APP.currentPage === page &&
          page === 'neue-meldung' &&
          APP.selectedMeldungsart &&
          typeof sammelmeldungFormularInitialisieren === 'function'
        ) {
          sammelmeldungFormularInitialisieren();
        }

        if (sequence === navigationSequence && APP.currentPage === page) {
          updateBadges();
        }
      }).catch(e => {
        if (sequence !== navigationSequence || APP.currentPage !== page) return;
        main.innerHTML = `<div class="page"><div class="alert alert-danger"><span class="alert-icon">❌</span><span>Fehler: ${esc(e.message)}</span></div></div>`;
        debug(`Render-Fehler auf ${page}: ${e.message}`);
      });
    } else {
      if (sequence !== navigationSequence || APP.currentPage !== page) return;
      main.innerHTML = result || `<div class="page"><p>Seite nicht gefunden.</p></div>`;
      if (sequence === navigationSequence && APP.currentPage === page) {
        navigateToPostRender(page, competitionId, broadcastAction, sequence);
      }
      if (
        sequence === navigationSequence &&
        APP.currentPage === page &&
        page === 'neue-meldung' &&
        typeof competitionMessageContextPrefill === 'function'
      ) {
        competitionMessageContextPrefill();
      }
      if (
        sequence === navigationSequence &&
        APP.currentPage === page &&
        page === 'neue-meldung' &&
        APP.selectedMeldungsart &&
        typeof sammelmeldungFormularInitialisieren === 'function'
      ) {
        sammelmeldungFormularInitialisieren();
      }
      if (sequence === navigationSequence && APP.currentPage === page) {
        updateBadges();
      }
    }
  } catch(e) {
    if (sequence !== navigationSequence || APP.currentPage !== page) return;
    main.innerHTML = `<div class="page"><div class="alert alert-danger"><span class="alert-icon">❌</span><span>Fehler: ${esc(e.message)}</span></div></div>`;
    debug(`Render-Fehler auf ${page}: ${e.message}`);
  }
  // Nutzerverwaltung: Daten asynchron nachladen
  if (page === 'nutzerverwaltung' && sequence === navigationSequence) {
    setTimeout(() => {
      if (sequence === navigationSequence && APP.currentPage === page) {
        ladeNutzerverwaltung();
      }
    }, 50);
  }
  // Redaktions-Shortcuts aktivieren wenn auf Meldungsdetail
  if (page === 'erfolg-detail' && sequence === navigationSequence) {
    setTimeout(() => {
      if (sequence !== navigationSequence || APP.currentPage !== page) return;
      const handler = (e) => {
        if (['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)) return;
        if (e.key === 'n' || e.key === 'N') {
          naechsteMeldungOeffnen(APP.currentErfolgId);
        }
        if (e.key === 'f' || e.key === 'F') {
          // Freigeben-Button klicken
          const freigebenBtn = [...document.querySelectorAll('.btn')]
            .find(b => b.textContent.includes('Freigeben'));
          if (freigebenBtn) freigebenBtn.click();
        }
      };
      document.addEventListener('keydown', handler);
      // Handler entfernen wenn Seite verlassen
      window._redaktionKeyHandler = handler;
    }, 100);
  } else if (window._redaktionKeyHandler) {
    document.removeEventListener('keydown', window._redaktionKeyHandler);
    window._redaktionKeyHandler = null;
  }
}

function updateBadges() {
  // Immer aus dem aktuellen App-Cache lesen, nicht aus SLZB_DB
  const alle = APP._erfolgeCache || SLZB_DB.erfolge || [];
  const offene = alle.filter(e=>['Eingereicht','Datenprüfung','Dublettenverdacht','Einwilligungsprüfung','Redaktion'].includes(e.status)).length;
  const rueck  = alle.filter(e=>e.status==='Rückfrage an Melder'&&e.melderId===Auth.id()).length;
  const frg    = alle.filter(e=>e.status==='Freigabe Öffentlichkeitsarbeit').length;
  document.querySelectorAll('[data-badge="redaktion"]').forEach(el=>{el.textContent=offene||'';el.classList.toggle('hidden',!offene);});
  document.querySelectorAll('[data-badge="rueckfragen"]').forEach(el=>{el.textContent=rueck||'';el.classList.toggle('hidden',!rueck);});
  document.querySelectorAll('[data-badge="freigabe"]').forEach(el=>{el.textContent=frg||'';el.classList.toggle('hidden',!frg);});
}

// ── Sidebar ──────────────────────────────────────────────────
function renderSidebar() {
  const r = Auth.rolle(); const name = Auth.name();
  const initials = name.split(' ').map(p=>p[0]).join('').slice(0,2).toUpperCase();
  const navDef = [

    /*
     * ?BERSICHT
     */
    {
      section: '?bersicht',
      roles: [
        'trainer',
        'mitarbeiter',
        'schueler',
        'redaktion',
        'oea',
        'datenschutz',
        'admin'
      ]
    },
    {
      page: 'dashboard',
      icon: '\u2302',
      label: 'Dashboard',
      roles: [
        'trainer',
        'mitarbeiter',
        'schueler',
        'redaktion',
        'oea',
        'datenschutz',
        'admin'
      ]
    },

    /*
     * SPORT & ERGEBNISSE
     */
    {
      section: 'Sport & Ergebnisse',
      roles: [
        'trainer',
        'mitarbeiter',
        'schueler',
        'redaktion',
        'oea',
        'admin'
      ]
    },
    {
      page: 'veranstaltungen',
      icon: '\u{1F3C6}',
      label: 'Veranstaltungen',
      roles: [
        'trainer',
        'mitarbeiter',
        'redaktion',
        'oea',
        'admin'
      ]
    },
    {
      page: 'athletenprofile',
      icon: '\u{1F464}',
      label: 'Athletenprofile',
      roles: [
        'trainer',
        'mitarbeiter',
        'redaktion',
        'oea',
        'admin'
      ]
    },
    {
      page: 'kalender',
      icon: '\u{1F4C5}',
      label: 'Veranstaltungskalender',
      roles: [
        'trainer',
        'mitarbeiter',
        'schueler',
        'redaktion',
        'oea',
        'datenschutz',
        'admin'
      ]
    },
    {
      page: 'ergebnis-erfassen',
      icon: '\u{1F3C5}',
      label: 'Ergebnis erfassen',
      roles: [
        'trainer',
        'mitarbeiter',
        'schueler',
        'redaktion',
        'oea',
        'admin'
      ]
    },

    /*
     * MELDUNGEN
     */
    {
      section: 'Meldungen',
      roles: [
        'trainer',
        'mitarbeiter',
        'schueler',
        'redaktion',
        'admin'
      ]
    },
    {
      page: 'neue-meldung',
      icon: '+',
      label: 'Neue Meldung',
      roles: [
        'trainer',
        'mitarbeiter',
        'schueler',
        'redaktion',
        'admin'
      ]
    },
    {
      page: 'meine-meldungen',
      icon: '\u{1F4CB}',
      label: 'Meine Meldungen',
      roles: [
        'trainer',
        'mitarbeiter',
        'schueler',
        'redaktion',
        'admin'
      ]
    },
    {
      page: 'rueckfragen',
      icon: '\u{1F4AC}',
      label: 'Rückfragen',
      badge: 'rueckfragen',
      roles: [
        'trainer',
        'mitarbeiter',
        'schueler',
        'redaktion',
        'admin'
      ]
    },
    {
      page: 'import',
      icon: '\u{1F4E5}',
      label: 'Excel-Import',
      roles: [
        'trainer',
        'mitarbeiter',
        'redaktion',
        'admin'
      ]
    },

    /*
     * REDAKTION
     */
    {
      section: 'Redaktion',
      roles: [
        'redaktion',
        'oea',
        'admin'
      ]
    },
    {
      page: 'redaktion',
      icon: '\u270E',
      label: 'Redaktionsübersicht',
      badge: 'redaktion',
      roles: [
        'redaktion',
        'admin'
      ]
    },
    {
      page: 'ausgaben',
      icon: '\u2713',
      label: 'Freigaben & Ausgaben',
      badge: 'freigabe',
      roles: [
        'redaktion',
        'oea',
        'admin'
      ]
    },
    {
      page: 'archiv',
      icon: '\u{1F5C3}',
      label: 'Archiv & Suche',
      roles: [
        'redaktion',
        'oea',
        'admin'
      ]
    },

    /*
     * AUSGABEN
     */
    {
      section: 'Ausgaben',
      roles: [
        'mitarbeiter',
        'redaktion',
        'oea',
        'admin'
      ]
    },
    {
      page: 'broadcast',
      icon: '\u{1F4FA}',
      label: 'Broadcast-Studio',
      roles: [
        'mitarbeiter',
        'redaktion',
        'oea',
        'admin'
      ]
    },
    {
      page: 'highlights',
      icon: '\u2605',
      label: 'Highlights',
      roles: [
        'mitarbeiter',
        'redaktion',
        'oea',
        'admin'
      ]
    },
    {
      page: 'schulnachrichten',
      icon: '\u{1F4F7}',
      label: 'Foto-Karussell & Poster',
      roles: [
        'mitarbeiter',
        'redaktion',
        'oea',
        'admin'
      ]
    },
    {
      page: 'countdown',
      icon: '\u23F3',
      label: 'Countdown & Events',
      roles: [
        'mitarbeiter',
        'redaktion',
        'oea',
        'admin'
      ]
    },
    {
      page: 'voting',
      icon: '\u{1F3C6}',
      label: 'Sportler des Monats',
      roles: [
        'schueler',
        'mitarbeiter',
        'redaktion',
        'oea',
        'admin'
      ]
    },
    {
      page: 'jahreschronik',
      icon: '\u{1F4DA}',
      label: 'Chronik & Diashow',
      roles: [
        'redaktion',
        'oea',
        'admin'
      ]
    },

    /*
     * DATENSCHUTZ
     */
    {
      section: 'Datenschutz',
      roles: [
        'datenschutz',
        'admin'
      ]
    },
    {
      page: 'einwilligungen',
      icon: '\u{1F512}',
      label: 'Einwilligungen',
      roles: [
        'datenschutz',
        'admin'
      ]
    },
    {
      page: 'datenschutz_import',
      icon: '\u26D4',
      label: 'Negativliste',
      roles: [
        'datenschutz',
        'admin'
      ]
    },

    /*
     * VERWALTUNG
     */
    {
      section: 'Verwaltung',
      roles: [
        'admin'
      ]
    },
    {
      page: 'stammdaten',
      icon: '\u2699',
      label: 'Stammdaten',
      roles: [
        'admin'
      ]
    },
    {
      page: 'nutzerverwaltung',
      icon: '\u{1F465}',
      label: 'Nutzerverwaltung',
      roles: [
        'admin'
      ]
    },
    {
      page: 'diagnose',
      icon: '\u{1FA7A}',
      label: 'Diagnose',
      roles: [
        'admin'
      ]
    },
    {
      page: 'papierkorb',
      icon: '\u{1F5D1}',
      label: 'Papierkorb',
      roles: [
        'admin'
      ]
    },

    /*
     * MEIN KONTO
     */
    {
      section: 'Mein Konto',
      roles: [
        'trainer',
        'mitarbeiter',
        'schueler',
        'redaktion',
        'oea',
        'datenschutz',
        'admin'
      ]
    },
    {
      page: 'mein-profil',
      icon: '\u{1F464}',
      label: 'Mein Profil',
      roles: [
        'trainer',
        'mitarbeiter',
        'schueler',
        'redaktion',
        'oea',
        'datenschutz',
        'admin'
      ]
    }
  ];
  let navHtml = '';
  navDef.forEach(item=>{
    if (!item.roles.includes(r)) return;
    if (item.section) { navHtml+=`<div class="nav-section-label">${esc(item.section)}</div>`; return; }
    const badge = item.badge ? `<span class="nav-badge hidden" data-badge="${item.badge}"></span>` : '';
    navHtml += `<div class="nav-item${APP.currentPage===item.page?' active':''}" data-page="${item.page}"
      onclick="navigateTo('${item.page}')">
      <span class="nav-icon">${item.icon}</span><span>${esc(item.label)}</span>${badge}</div>`;
  });
  document.getElementById('sidebar').innerHTML = `
    <div class="sidebar-logo"><div class="logo-badge">
      <img src="slzb-sport-erfolge-logo.png" alt="SLZB Sport-Erfolge Logo" style="height:52px;width:auto;object-fit:contain"
        onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
      <div class="logo-icon" style="display:none">S</div>
      <div class="logo-text"><strong>SLZB-Erfolge</strong><small>v3 · Schul- und Leistungssportzentrum Berlin</small></div>
    </div></div>
    <div class="sidebar-user">
      <div class="user-avatar">${initials}</div>
      <div class="user-info">
        <div class="user-name">${esc(name)}</div>
        <div class="user-role">${esc({trainer:'Trainer/Melder',mitarbeiter:'Mitarbeiter',redaktion:'Redaktion',oea:'Öffentlichkeitsarbeit',datenschutz:'Datenschutz',admin:'Administrator'}[r]||r)}</div>
      </div>
    </div>
    <nav class="sidebar-nav">${navHtml}</nav>
    <div style="padding:10px 16px;border-top:1px solid rgba(255,255,255,.08)">
      <button class="btn btn-ghost btn-sm" style="width:100%;justify-content:flex-start;gap:8px;color:rgba(255,255,255,.5);font-size:.78rem"
        onclick="typeof zeigeOnboardingTour==='function'&&(localStorage.removeItem('slzb_tour_'+Auth.rolle()),zeigeOnboardingTour(Auth.rolle()))">
        ❓ Einführungstour starten
      </button>
    </div>
    <div style="padding:14px 20px;border-top:1px solid rgba(255,255,255,.1);font-size:.7rem;opacity:.4;text-align:center">SLZB-Erfolge v3.0</div>`;
  updateBadges();
}


function initApp() {
  renderSidebar();
  document.getElementById('topbar-subtitle').textContent =
    `Angemeldet als: ${Auth.name()} (${Auth.rolle()})`;
  renderBottomNav();
  renderFAB();
  navigateTo('dashboard');
  // Onboarding-Tour beim ersten Login
  if (typeof zeigeOnboardingTour === 'function') {
    setTimeout(() => zeigeOnboardingTour(Auth.rolle()), 1000);
  }
  // Benachrichtigungs-System starten
  if (typeof starteBenachrichtigungsTimer === 'function') {
    setTimeout(starteBenachrichtigungsTimer, 2000);
  }
}

// ── Bottom Navigation Bar (Mobile) ───────────────────────────
function renderBottomNav() {
  if (document.getElementById('bottom-nav')) return;
  const r = Auth.rolle();
  const nav = document.createElement('nav');
  nav.id = 'bottom-nav';
  nav.className = 'bottom-nav';
  nav.innerHTML = `
    <button class="bottom-nav-item active" id="bn-dashboard" onclick="navigateTo('dashboard');updateBottomNav('dashboard')">
      <span class="nav-icon-big">🏠</span>
      <span>Start</span>
    </button>
    <button class="bottom-nav-item" id="bn-meine-meldungen" onclick="navigateTo('meine-meldungen');updateBottomNav('meine-meldungen')">
      <span class="nav-icon-big">📋</span>
      <span>Meldungen</span>
    </button>
    <button class="bottom-nav-item" id="bn-neue-meldung" onclick="APP.selectedMeldungsart=null;navigateTo('neue-meldung');updateBottomNav('neue-meldung')" style="position:relative">
      <span class="nav-icon-big">➕</span>
      <span>Neu</span>
    </button>
    ${r==='admin'||r==='redaktion'||r==='oea' ? `
    <button class="bottom-nav-item" id="bn-redaktion" onclick="navigateTo('redaktion');updateBottomNav('redaktion')" style="position:relative">
      <span class="nav-icon-big">✏️</span>
      <span>Prüfen</span>
      <span class="bottom-nav-badge hidden" id="bn-badge-redaktion"></span>
    </button>` : ''}
    <button class="bottom-nav-item" id="bn-ausgaben" onclick="navigateTo('ausgaben');updateBottomNav('ausgaben')">
      <span class="nav-icon-big">📤</span>
      <span>Ausgaben</span>
    </button>
  `;
  document.body.appendChild(nav);
}

function updateBottomNav(page) {
  document.querySelectorAll('.bottom-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.id === 'bn-' + page);
  });
}

// ── Floating Action Button (Neue Meldung) ────────────────────
function renderFAB() {
  if (document.getElementById('fab-neu')) return;
  const fab = document.createElement('button');
  fab.id = 'fab-neu';
  fab.className = 'fab';
  fab.title = 'Neue Meldung';
  fab.innerHTML = '➕';
  fab.onclick = () => {
    APP.selectedMeldungsart = null;
    navigateTo('neue-meldung');
    updateBottomNav('neue-meldung');
  };
  document.body.appendChild(fab);
}




// ── Dashboard ────────────────────────────────────────────────
// Cache für geladene Erfolge
APP._erfolgeCache = null;
APP._lastLoad = 0;

async function ladeErfolge(force=false) {
  const jetzt = Date.now();
  // 30 Sekunden Cache
  if (!force && APP._erfolgeCache && (jetzt - APP._lastLoad) < 30000) {
    return APP._erfolgeCache;
  }
  try {
    const erfolge = await DB.getErfolge();
    APP._erfolgeCache = erfolge;
    APP._lastLoad = jetzt;
    return erfolge;
  } catch(e) {
    debug('Erfolge laden fehlgeschlagen: '+e.message);
    return APP._erfolgeCache || [];
  }
}

async function renderDashboard() {
  // Sofort Spinner zeigen, dann Daten laden
  const alle = await ladeErfolge();
  const freigegeben = alle.filter(e=>['Freigegeben','Veröffentlicht'].includes(e.status)).length;

  // Bevorstehende Wettkämpfe + aktive Veranstaltungen für Dashboard
  let bevorstehend = [], aktiveVeranstaltungen = [];
  try {
    const eigene = await ladeKalenderEintraege();
    const alleT = [...((typeof SLZB_TERMINE!=='undefined')?SLZB_TERMINE:[]), ...eigene];
    const h = new Date(); h.setHours(0,0,0,0);
    const in7 = new Date(h); in7.setDate(h.getDate()+7);
    bevorstehend = alleT.filter(t=>{
      if(!t.datum) return false;
      const p=t.datum.split('-');
      const d=new Date(parseInt(p[0]),parseInt(p[1])-1,parseInt(p[2]));
      return d>=h && d<=in7 && (t.prioritaet===1||t.prioritaet===2);
    }).sort((a,b)=>a.datum.localeCompare(b.datum)).slice(0,4);
    aktiveVeranstaltungen = ladeGespeicherteVeranstaltungen().slice(0,3);
  } catch(e) {}
  const offen = alle.filter(e=>['Eingereicht','Datenprüfung','Redaktion','Einwilligungsprüfung','Dublettenverdacht'].includes(e.status)).length;
  const unvollst = alle.filter(e=>e.status==='Unvollständig').length;
  const gesperrt = alle.filter(e=>e.status==='Wegen Einwilligung gesperrt').length;
  const rueck = alle.filter(e=>e.status==='Rückfrage an Melder').length;
  const frg = alle.filter(e=>e.status==='Freigabe Öffentlichkeitsarbeit').length;
  const recent = [...alle].sort((a,b)=>new Date(b.eingangsdatum)-new Date(a.eingangsdatum)).slice(0,6);

  return `<div class="page">
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
      <div><h1>Dashboard</h1>
      <p>Willkommen, ${esc(Auth.name())}. <span class="text-muted text-sm">v3 · Supabase Auth</span></p></div>
      <button class=\"btn btn-primary\" onclick=\"zeigeWochenvorschau()\" style=\"white-space:nowrap;flex-shrink:0\">&#128197; Wochenvorschau</button>\n    </div>\n    <div class=\"grid grid-4 mb-4\">
      ${alle.length > 0 ? `<div class=\"stat-card clickable\" style=\"cursor:pointer\" onclick=\"navigateTo('meine-meldungen')\"><div class=\"stat-icon blue\">&#128203;</div><div><div class=\"stat-value\">${alle.length}</div><div class=\"stat-label\">Meldungen gesamt</div></div></div>` : ''}
      ${freigegeben > 0 ? `<div class=\"stat-card clickable\" style=\"cursor:pointer\" onclick=\"navigateTo('ausgaben')\"><div class=\"stat-icon green\">&#9989;</div><div><div class=\"stat-value\">${freigegeben}</div><div class=\"stat-label\">Freigegeben</div></div></div>` : ''}
      ${offen > 0 ? `<div class=\"stat-card clickable\" style=\"cursor:pointer\" onclick=\"navigateTo('redaktion')\"><div class=\"stat-icon orange\">&#9203;</div><div><div class=\"stat-value\">${offen}</div><div class=\"stat-label\">In Bearbeitung</div></div></div>` : ''}
      ${rueck > 0 ? `<div class=\"stat-card clickable\" style=\"cursor:pointer\" onclick=\"navigateTo('rueckfragen')\"><div class=\"stat-icon purple\">&#128172;</div><div><div class=\"stat-value\">${rueck}</div><div class=\"stat-label\">R\u00fcckfragen</div></div></div>` : ''}
      ${frg > 0 ? `<div class=\"stat-card clickable\" style=\"cursor:pointer\" onclick=\"navigateTo('ausgaben')\"><div class=\"stat-icon gold\">&#127942;</div><div><div class=\"stat-value\">${frg}</div><div class=\"stat-label\">Warten auf \u00d6A</div></div></div>` : ''}
      ${gesperrt > 0 ? `<div class=\"stat-card clickable\" style=\"cursor:pointer\" onclick=\"navigateTo('einwilligungen')\"><div class=\"stat-icon red\">&#128274;</div><div><div class=\"stat-value\">${gesperrt}</div><div class=\"stat-label\">Gesperrt</div></div></div>` : ''}
      ${unvollst > 0 ? `<div class=\"stat-card clickable\" style=\"cursor:pointer\" onclick=\"navigateTo('redaktion')\"><div class=\"stat-icon orange\">&#9888;</div><div><div class=\"stat-value\">${unvollst}</div><div class=\"stat-label\">Unvollst\u00e4ndig</div></div></div>` : ''}
    </div>
    <div class="card mb-4">
      <div class="card-header"><h2>⚡ Schnellzugriff</h2></div>
      <div class="card-body">
        <div id="quick-actions-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px">
          ${Auth.canDo('erfassen') ? `
            <button class=\"btn btn-primary\" onclick=\"zeigeSportmeldungsartAuswahl()\" style=\"height:64px;flex-direction:column;gap:4px\" title=\"Sporterfolg melden\">
              <span style=\"font-size:1.4rem\">&#127941;</span>
              <span style=\"font-size:.8rem\">Sporterfolg</span>
            </button>
            <button class=\"btn btn-outline\" onclick=\"zeigeMeldungsartAuswahl()\" style=\"height:64px;flex-direction:column;gap:4px\" title=\"Alle Meldungsarten\">
              <span style=\"font-size:1.4rem\">&#8942;</span>
              <span style=\"font-size:.8rem\">Weitere</span>
            </button>` : ''}
          ${Auth.canDo('erfassen') ? `
            <button
              class="btn btn-outline"
              onclick="navigateTo('ergebnis-erfassen')"
              style="height:64px;flex-direction:column;gap:4px"
              title="Ergebnis schnell erfassen">
              <span style="font-size:1.4rem">\u{1F3C5}</span>
              <span style="font-size:.8rem">Ergebnis erfassen</span>
            </button>
            <button class="btn btn-outline" onclick="navigateTo('kalender')" style="height:64px;flex-direction:column;gap:4px">
              <span style="font-size:1.4rem">📅</span>
              <span style="font-size:.8rem">Kalender</span>
            </button>` : ''}
          ${Auth.canDo('redaktion') ? `
            <button class="btn btn-outline" onclick="navigateTo('redaktion')" style="height:64px;flex-direction:column;gap:4px;position:relative">
              <span style="font-size:1.4rem">✏️</span>
              <span style="font-size:.8rem">Redaktion</span>
              ${offen > 0 ? `<span style="position:absolute;top:4px;right:4px;background:#E2001A;color:#fff;border-radius:50%;width:18px;height:18px;font-size:.65rem;display:flex;align-items:center;justify-content:center">${offen}</span>` : ''}
            </button>` : ''}
          ${Auth.canDo('redaktion') ? `
            <button class="btn btn-outline" onclick="navigateTo('ausgaben')" style="height:64px;flex-direction:column;gap:4px;position:relative">
              <span style="font-size:1.4rem">✅</span>
              <span style="font-size:.8rem">Freigaben</span>
              ${frg > 0 ? `<span style="position:absolute;top:4px;right:4px;background:#E2001A;color:#fff;border-radius:50%;width:18px;height:18px;font-size:.65rem;display:flex;align-items:center;justify-content:center">${frg}</span>` : ''}
            </button>` : ''}
          ${Auth.canDo('redaktion') ? `
            <button class="btn btn-outline" onclick="navigateTo('ausgaben-events')" style="height:64px;flex-direction:column;gap:4px">
              <span style="font-size:1.4rem">🎯</span>
              <span style="font-size:.8rem">Event-Poster</span>
            </button>` : ''}
          ${Auth.canDo('redaktion') ? `
            <button class="btn btn-outline" onclick="navigateTo('jahreschronik')" style="height:64px;flex-direction:column;gap:4px">
              <span style="font-size:1.4rem">📊</span>
              <span style="font-size:.8rem">Chronik</span>
            </button>` : ''}
          <button class="btn btn-ghost" onclick="zeigeWochenvorschau()" style="height:64px;flex-direction:column;gap:4px">
            <span style="font-size:1.4rem">📅</span>
            <span style="font-size:.8rem">Wochenvorschau</span>
          </button>
          ${Auth.canDo('erfassen') ? `<button class=\"btn btn-ghost\" onclick=\"kalenderZeigeAktuell()\" style=\"height:64px;flex-direction:column;gap:4px\" title=\"Bevorstehende Wettkämpfe\"><span style=\"font-size:1.4rem\">&#128205;</span><span style=\"font-size:.8rem\">Bald & Aktuell</span></button>` : ''}
          ${Auth.canDo('redaktion') ? `<button class=\"btn btn-ghost\" onclick=\"navigateTo(\'veranstaltungen\')\" style=\"height:64px;flex-direction:column;gap:4px\" title=\"Gespeicherte Veranstaltungen\"><span style=\"font-size:1.4rem\">&#127942;</span><span style=\"font-size:.8rem\">Veranstaltungen</span></button>` : ''}
          ${Auth.canDo('redaktion') ? `<button class=\"btn btn-ghost\" onclick=\"zeigeAthletenVorstellung()\" style=\"height:64px;flex-direction:column;gap:4px\" title=\"WK-Vorschau erstellen\"><span style=\"font-size:1.4rem\">&#127939;</span><span style=\"font-size:.8rem\">WK-Vorschau</span></button>` : ''}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h2>🕐 Letzte Meldungen</h2>
        <button class="btn btn-ghost btn-sm" onclick=\"navigateTo('meine-meldungen')\">Alle →</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Nr.</th><th>Titel</th><th>Sportart</th><th>Datum</th><th>Status</th><th>Melder</th><th></th></tr></thead>
        <tbody>${recent.length===0?'<tr><td colspan="7" class="text-center text-muted" style="padding:30px">Noch keine Meldungen.</td></tr>':
          recent.map(e=>{const sp=SLZB_DB.getSportart(e.sportartId);
            return`<tr class="clickable" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">
              <td class="text-xs text-muted">${esc(e.erfolgNr||'–')}</td>
              <td><strong>${esc(e.titel)}</strong><br><span class="text-xs text-muted">${esc(e.meldungsart)}</span></td>
              <td class="text-sm">${esc(sp?.name||'–')}</td>
              <td class="text-sm">${fmt(e.datum)}</td>
              <td>${statusBadge(e.status)}</td>
              <td class="text-sm">${esc(e.melderName)}</td>
              <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">→</button></td>
            </tr>`;}).join('')}
        </tbody>
      </table></div>
    </div>
  </div>`;
}
