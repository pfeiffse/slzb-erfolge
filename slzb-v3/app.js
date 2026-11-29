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
function navigateTo(page, params={}) {
  APP.currentPage = page;
  Object.assign(APP, params);
  document.querySelectorAll('.nav-item').forEach(el=>
    el.classList.toggle('active', el.dataset.page===page));
  document.getElementById('sidebar')?.classList.remove('open');
  const main = document.getElementById('main-page'); if (!main) return;
  main.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;padding:60px"><div class="spinner"></div></div>`;
  const pages = {
    dashboard:         renderDashboard,
    'neue-meldung':    renderNeueMeldung,
    'meine-meldungen': renderMeineMeldungen,
    rueckfragen:       renderRueckfragen,
    redaktion:         renderRedaktion,
    'erfolg-detail':   renderErfolgDetail,
    einwilligungen:    renderEinwilligungen,
    datenschutz_import: renderDatenschutzImport,
    ausgaben:          renderAusgaben,
    'highlights':      renderHighlightsSeite,
    'nachwuchswahl':   renderNachwuchswahlSeite,
    'countdown':       renderCountdownSeite,
    kalender:          renderKalender,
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
        main.innerHTML = html || `<div class="page"><p>Seite nicht gefunden.</p></div>`;
        updateBadges();
      }).catch(e => {
        main.innerHTML = `<div class="page"><div class="alert alert-danger"><span class="alert-icon">❌</span><span>Fehler: ${esc(e.message)}</span></div></div>`;
        debug(`Render-Fehler auf ${page}: ${e.message}`);
      });
    } else {
      main.innerHTML = result || `<div class="page"><p>Seite nicht gefunden.</p></div>`;
      updateBadges();
    }
  } catch(e) {
    main.innerHTML = `<div class="page"><div class="alert alert-danger"><span class="alert-icon">❌</span><span>Fehler: ${esc(e.message)}</span></div></div>`;
    debug(`Render-Fehler auf ${page}: ${e.message}`);
  }
  // Nutzerverwaltung: Daten asynchron nachladen
  if (page === 'nutzerverwaltung') {
    setTimeout(ladeNutzerverwaltung, 50);
  }
  // Redaktions-Shortcuts aktivieren wenn auf Meldungsdetail
  if (page === 'erfolg-detail') {
    setTimeout(() => {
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
    {page:'dashboard',icon:'🏠',label:'Dashboard',roles:['trainer','mitarbeiter','schueler','redaktion','oea','datenschutz','admin']},
    {section:'Meldungen',roles:['trainer','mitarbeiter','schueler','redaktion','admin']},
    {page:'neue-meldung',icon:'➕',label:'Neue Meldung',roles:['trainer','mitarbeiter','schueler','redaktion','admin']},
    {page:'meine-meldungen',icon:'📋',label:'Meine Meldungen',roles:['trainer','mitarbeiter','schueler','redaktion','admin']},
    {page:'rueckfragen',icon:'💬',label:'Rückfragen',badge:'rueckfragen',roles:['trainer','mitarbeiter','schueler','redaktion','admin']},
    {page:'import',icon:'📥',label:'Excel-Import',roles:['trainer','mitarbeiter','redaktion','admin']},
    {page:'kalender',icon:'📅',label:'Veranstaltungskalender',roles:['trainer','mitarbeiter','schueler','redaktion','oea','datenschutz','admin']},
    {section:'Redaktion',roles:['redaktion','oea','admin']},
    {page:'redaktion',icon:'✏️',label:'Redaktionsübersicht',badge:'redaktion',roles:['redaktion','admin']},
    {page:'ausgaben',icon:'✅',label:'Freigaben & Ausgaben',badge:'freigabe',roles:['redaktion','oea','admin']},
    {page:'archiv',icon:'🗄️',label:'Archiv & Suche',roles:['redaktion','oea','admin']},
    {page:'jahreschronik',icon:'📊',label:'Chronik & Diashow',roles:['redaktion','oea','admin']},
    {section:'Poster & Social Media',roles:['mitarbeiter','redaktion','oea','admin']},
    {page:'highlights',icon:'🎠',label:'Highlights-Karussell',roles:['mitarbeiter','redaktion','oea','admin']},
    {page:'schulnachrichten',icon:'📸',label:'Foto-Karussell & Poster',roles:['mitarbeiter','redaktion','oea','admin']},
    {page:'countdown',icon:'⏳',label:'Countdown & Events',roles:['mitarbeiter','redaktion','oea','admin']},
    {page:'voting',icon:'🏆',label:'Sportler des Monats',roles:['schueler','mitarbeiter','redaktion','oea','admin']},
    {section:'Datenschutz',roles:['datenschutz','admin']},
    {page:'einwilligungen',icon:'🔒',label:'Einwilligungen',roles:['datenschutz','admin']},
    {page:'datenschutz_import',icon:'📋',label:'Negativliste',roles:['datenschutz','admin']},
    {section:'Administration',roles:['admin']},
    {page:'stammdaten',icon:'⚙️',label:'Stammdaten',roles:['admin']},
    {page:'nutzerverwaltung',icon:'👥',label:'Nutzerverwaltung',roles:['admin']},
    {page:'diagnose',icon:'🔍',label:'Diagnose',roles:['admin']},
    {page:'papierkorb',icon:'🗑️',label:'Papierkorb',roles:['admin']},
    {section:'Mein Konto',roles:['trainer','mitarbeiter','schueler','redaktion','oea','datenschutz','admin']},
    {page:'mein-profil',icon:'👤',label:'Mein Profil',roles:['trainer','mitarbeiter','schueler','redaktion','oea','datenschutz','admin']},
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
          ${Auth.canDo('redaktion') ? `<button class=\"btn btn-ghost\" onclick=\"zeigeVeranstaltungsWorkspace()\" style=\"height:64px;flex-direction:column;gap:4px\" title=\"Gespeicherte Veranstaltungen\"><span style=\"font-size:1.4rem\">&#127942;</span><span style=\"font-size:.8rem\">Veranstaltungen</span></button>` : ''}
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

// ── Diagnose-Seite (Admin) ───────────────────────────────────
function renderDiagnose() {
  return `<div class="page">
    <div class="page-header"><h1>🔍 Diagnose & Debug</h1><p>Nur für Administratoren.</p></div>

    <div class="card mb-3">
      <div class="card-header"><h2>Supabase-Verbindung</h2></div>
      <div class="card-body">
        <div class="form-row cols-2">
          <div>
            <div class="section-title">Konfiguration</div>
            <table style="font-size:.82rem;width:100%">
              <tr><td class="text-muted" style="padding:4px 0;width:40%">URL</td><td>${esc(window.SLZB_CONFIG?.supabaseUrl||'–')}</td></tr>
              <tr><td class="text-muted" style="padding:4px 0">Anon-Key</td><td class="text-xs">${(window.SLZB_CONFIG?.supabaseAnonKey||'').slice(0,30)}...</td></tr>
              <tr><td class="text-muted" style="padding:4px 0">Nutzer-ID</td><td class="text-xs">${esc(Auth.id()||'–')}</td></tr>
              <tr><td class="text-muted" style="padding:4px 0">E-Mail</td><td>${esc(Auth.email()||'–')}</td></tr>
              <tr><td class="text-muted" style="padding:4px 0">Rolle</td><td>${esc(Auth.rolle()||'–')}</td></tr>
            </table>
          </div>
          <div>
            <div class="section-title">Tests</div>
            <div class="flex gap-2" style="flex-wrap:wrap">
              <button class="btn btn-outline btn-sm" onclick="testDbVerbindung()">🗄️ DB testen</button>
              <button class="btn btn-outline btn-sm" onclick="testEdgeFunction()">⚡ Edge Function testen</button>
              <button class="btn btn-outline btn-sm" onclick="testNutzerListe()">👥 Nutzerliste laden</button>
            </div>
            <div id="diagnose-ergebnis" class="mt-3"></div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h2>Debug-Log</h2>
        <button class="btn btn-ghost btn-sm" onclick="document.getElementById('debug-log').innerHTML=dbg.join('<br>')">Aktualisieren</button>
      </div>
      <div class="card-body">
        <pre id="debug-log" style="font-size:.72rem;max-height:300px;overflow-y:auto;background:#f8f9fa;padding:12px;border-radius:8px">${dbg.join('\n')}</pre>
      </div>
    </div>
  </div>`;
}

async function testDbVerbindung() {
  const el = document.getElementById('diagnose-ergebnis');
  el.innerHTML = '<div class="alert alert-info"><span class="alert-icon">⏳</span><span>Teste DB...</span></div>';
  try {
    const { data, error } = await Backend.client.from('profiles').select('id').limit(1);
    if (error) throw new Error(error.message);
    el.innerHTML = `<div class="alert alert-success"><span class="alert-icon">✅</span><span>DB erreichbar. ${data?.length||0} Profile gefunden.</span></div>`;
    debug('DB-Test OK');
  } catch(e) {
    el.innerHTML = `<div class="alert alert-danger"><span class="alert-icon">❌</span><span>DB-Fehler: ${esc(e.message)}</span></div>`;
    debug('DB-Test FEHLER: '+e.message);
  }
}

async function testEdgeFunction() {
  const el = document.getElementById('diagnose-ergebnis');
  el.innerHTML = '<div class="alert alert-info"><span class="alert-icon">⏳</span><span>Teste Edge Function admin-user...</span></div>';
  try {
    debug('Edge Function Test: action=list');
    const result = await Backend.invoke('admin-user', { action: 'list' });
    el.innerHTML = `<div class="alert alert-success"><span class="alert-icon">✅</span><span>Edge Function OK. Antwort: ${esc(JSON.stringify(result).slice(0,200))}</span></div>`;
    debug('Edge Function OK: '+JSON.stringify(result).slice(0,100));
  } catch(e) {
    el.innerHTML = `<div class="alert alert-danger"><span class="alert-icon">❌</span><span>Edge Function Fehler: ${esc(e.message)}</span></div>`;
    debug('Edge Function FEHLER: '+e.message);
  }
}

async function testNutzerListe() {
  const el = document.getElementById('diagnose-ergebnis');
  el.innerHTML = '<div class="alert alert-info"><span class="alert-icon">⏳</span><span>Lade Nutzerliste...</span></div>';
  try {
    // Erst Edge Function versuchen
    let users;
    try {
      const result = await UserAdmin.call('list');
      users = result.users || result || [];
      debug('Nutzerliste via Edge Function: '+users.length+' Nutzer');
    } catch(e) {
      debug('Edge Function fehlgeschlagen, Fallback auf profiles: '+e.message);
      users = await UserAdmin.loadFallback();
      debug('Nutzerliste via profiles: '+users.length+' Nutzer');
    }
    el.innerHTML = `<div class="alert alert-success"><span class="alert-icon">✅</span><span>${users.length} Nutzer geladen.</span></div>
      <pre style="font-size:.72rem;background:#f8f9fa;padding:10px;border-radius:6px;margin-top:8px;max-height:200px;overflow-y:auto">${esc(JSON.stringify(users,null,2).slice(0,1000))}</pre>`;
  } catch(e) {
    el.innerHTML = `<div class="alert alert-danger"><span class="alert-icon">❌</span><span>Fehler: ${esc(e.message)}</span></div>`;
    debug('Nutzerliste FEHLER: '+e.message);
  }
}

// ── Neue Meldung ─────────────────────────────────────────────
function renderNeueMeldung() {
  if (!APP.selectedMeldungsart) return renderMeldungsartAuswahl();
  const forms = {
    'Einzelerfolg':         renderEinzelerfolgForm,
    'Teamerfolg':           renderTeamerfolgForm,
    'Sammelmeldung':        renderSammelmeldungForm,
    'Mehrtitel-Athlet':     renderMehrtitelAthlетForm,
    'Veranstaltungs-Bilanz':renderVeranstaltungsBilanzForm,
    'Fertiger Artikel':     renderArtikelForm,
    'Minimalmeldung':       renderMinimalmeldungForm,
  };
  return (forms[APP.selectedMeldungsart]||renderMeldungsartAuswahl)();
}


// Meldungsart-Auswahl Modal

// Sportmeldungsart-Auswahl (nur Sporterfolge)
function zeigeSportmeldungsartAuswahl() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '520px';
  modal.innerHTML = `
    <div class="modal-header">
      <h3>&#127941; Sporterfolg melden</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">&#10005;</button>
    </div>
    <div class="modal-body">
      <p style="font-size:.85rem;color:var(--slzb-text-muted);margin-bottom:16px">
        Welche Art von Sporterfolg möchtest du melden?
      </p>
      <div class="meldungsart-grid">
        ${[
          {art:'Einzelerfolg',     icon:'&#127941;', desc:'Ein Schüler, ein Ergebnis',           empfohlen:true},
          {art:'Teamerfolg',       icon:'&#127942;', desc:'Mehrere Schüler, gemeinsames Ergebnis',empfohlen:true},
          {art:'Sammelmeldung',    icon:'&#128202;', desc:'Mehrere Erfolge auf einmal eingeben',  empfohlen:true},
          {art:'Mehrtitel-Athlet', icon:'&#127941;', desc:'Ein Athlet, mehrere Titel'},
          {art:'Veranstaltungs-Bilanz', icon:'&#127963;', desc:'Gesamtergebnis einer Veranstaltung'},
          {art:'Minimalmeldung',   icon:'&#9889;',   desc:'Schnellmeldung, Details folgen später'},
        ].map(m=>`<div class="meldungsart-card" onclick="APP.selectedMeldungsart='${m.art}';navigateTo('neue-meldung');this.closest('.modal-overlay').remove()">
          ${m.empfohlen?'<div style=\"position:absolute;top:6px;right:6px;background:#E2001A;color:#fff;font-size:.6rem;font-weight:700;padding:1px 5px;border-radius:8px\">&#9733; Häufig</div>':''}
          <div class="meldungsart-icon">${m.icon}</div>
          <div class="meldungsart-title">${m.art}</div>
          <div class="meldungsart-desc">${m.desc}</div>
        </div>`).join('')}
      </div>
    </div>`;
  overlay.appendChild(modal);
  overlay.addEventListener('click', ev => { if(ev.target===overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

function zeigeMeldungsartAuswahl() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '460px';
  modal.innerHTML = `
    <div class="modal-header">
      <h3>&#8942; Weitere Meldungsarten</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">&#10005;</button>
    </div>
    <div class="modal-body">
      <p style="font-size:.85rem;color:var(--slzb-text-muted);margin-bottom:16px">
        Sonstige Ausgaben und spezielle Meldungsarten:
      </p>
      ${Auth.canDo('nichtSport') ? `
      <div style="margin-bottom:16px">
        <p style="font-size:.75rem;font-weight:700;color:var(--slzb-text-muted);text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">Sonstige Ausgaben</p>
        <div style="display:flex;flex-direction:column;gap:8px">
          <button class="btn btn-outline" style="justify-content:flex-start;gap:12px;padding:12px 16px"
            onclick="navigateTo('jubilaeum');this.closest('.modal-overlay').remove()">
            <span style="font-size:1.2rem">&#127941;</span>
            <div style="text-align:left"><div style="font-weight:700">Jubiläum / Ehrung</div><div style="font-size:.75rem;color:var(--slzb-text-muted)">Besondere Anlässe und Ehrungen</div></div>
          </button>
          <button class="btn btn-outline" style="justify-content:flex-start;gap:12px;padding:12px 16px"
            onclick="navigateTo('schulnachrichten');this.closest('.modal-overlay').remove()">
            <span style="font-size:1.2rem">&#128240;</span>
            <div style="text-align:left"><div style="font-weight:700">Schulnachricht / Foto-Karussell</div><div style="font-size:.75rem;color:var(--slzb-text-muted)">Ankündigungen, Events, Fotos</div></div>
          </button>
          <button class="btn btn-outline" style="justify-content:flex-start;gap:12px;padding:12px 16px"
            onclick="navigateTo('countdown');this.closest('.modal-overlay').remove()">
            <span style="font-size:1.2rem">&#9203;</span>
            <div style="text-align:left"><div style="font-weight:700">Countdown-Poster</div><div style="font-size:.75rem;color:var(--slzb-text-muted)">Veranstaltung ankündigen</div></div>
          </button>
        </div>
      </div>` : ''}
      <div>
        <p style="font-size:.75rem;font-weight:700;color:var(--slzb-text-muted);text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">Spezielle Meldungsarten</p>
        <div style="display:flex;flex-direction:column;gap:8px">
          <button class="btn btn-outline" style="justify-content:flex-start;gap:12px;padding:12px 16px"
            onclick="APP.selectedMeldungsart='Fertiger Artikel';navigateTo('neue-meldung');this.closest('.modal-overlay').remove()">
            <span style="font-size:1.2rem">&#128240;</span>
            <div style="text-align:left"><div style="font-weight:700">Fertiger Artikel</div><div style="font-size:.75rem;color:var(--slzb-text-muted)">Text hochladen, KI extrahiert Daten</div></div>
          </button>
          <button class="btn btn-outline" style="justify-content:flex-start;gap:12px;padding:12px 16px"
            onclick="APP.selectedMeldungsart='Minimalmeldung';navigateTo('neue-meldung');this.closest('.modal-overlay').remove()">
            <span style="font-size:1.2rem">&#9889;</span>
            <div style="text-align:left"><div style="font-weight:700">Minimalmeldung</div><div style="font-size:.75rem;color:var(--slzb-text-muted)">Schnellmeldung, Details folgen später</div></div>
          </button>
        </div>
      </div>
    </div>`;
  overlay.appendChild(modal);
  overlay.addEventListener('click', ev => { if(ev.target===overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}
function renderMeldungsartAuswahl() {
  const sportArten = [
    {art:'Einzelerfolg',icon:'🏅',desc:'Ein Schüler, ein Wettbewerb, ein Ergebnis.'},
    {art:'Teamerfolg',icon:'🏆',desc:'Mehrere Schüler, Team/Mannschaft.'},
    {art:'Sammelmeldung',icon:'📊',desc:'CSV-Import oder Schnelleingabe.'},
    {art:'Mehrtitel-Athlet',icon:'🏅',desc:'Ein Athlet, mehrere Titel/Disziplinen auf einmal.'},
    {art:'Veranstaltungs-Bilanz',icon:'🏟️',desc:'Mehrere Athleten, eine Veranstaltung – ein Poster.'},
    {art:'Fertiger Artikel',icon:'📰',desc:'Artikeltext einreichen.'},
    {art:'Minimalmeldung',icon:'⚡',desc:'Schnellmeldung. Status: Unvollständig.'},
  ];
  const nichtSportArten = [
    {art:'Jubiläum',icon:'🏅',desc:'Jubiläum, Ehrung oder Festveranstaltung.',fn:"navigateTo('jubilaeum')"},
    {art:'Schulnachricht',icon:'📰',desc:'Ankündigung oder Information.',fn:"navigateTo('schulnachrichten')"},
    {art:'Countdown-Ankündigung',icon:'⏳',desc:'Veranstaltung ankündigen.',fn:"navigateTo('countdown')"},
  ];
  const kannNichtSport = Auth.canDo('nichtSport');
  return `<div class="page">
    <div class="page-header"><h1>Neue Meldung</h1></div>
    <h2 style="margin:0 0 12px;font-size:.85rem;color:#888;font-weight:700;letter-spacing:2px;text-transform:uppercase">Sportliche Erfolge</h2>
    <div class="meldungsart-grid">
      ${sportArten.map(m=>`<div class="meldungsart-card" onclick="APP.selectedMeldungsart='${m.art}';navigateTo('neue-meldung')">
        <div class="meldungsart-icon">${m.icon}</div>
        <div class="meldungsart-title">${m.art}</div>
        <div class="meldungsart-desc">${m.desc}</div>
      </div>`).join('')}
    </div>
    ${kannNichtSport?`
    <h2 style="margin:24px 0 12px;font-size:.85rem;color:#888;font-weight:700;letter-spacing:2px;text-transform:uppercase">Sonstige Ausgaben</h2>
    <div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>
      <span>Diese Meldungen werden zur Prüfung an die Redaktion weitergeleitet.</span></div>
    <div class="meldungsart-grid">
      ${nichtSportArten.map(m=>`<div class="meldungsart-card" onclick="${m.fn}" style="border-color:rgba(201,162,39,0.4)">
        <div class="meldungsart-icon">${m.icon}</div>
        <div class="meldungsart-title">${m.art}</div>
        <div class="meldungsart-desc">${m.desc}</div>
      </div>`).join('')}
    </div>`:''}
  </div>`;
}


function formularKopf(titel, icon) {
  return `<div class="page-header flex items-center gap-3">
    <button class="btn btn-ghost btn-sm" onclick="APP.selectedMeldungsart=null;navigateTo('neue-meldung')">← Zurück</button>
    <div><h1>${icon} ${titel}</h1></div>
  </div>`;
}

function bilderBlock() {
  return `<div class="card mb-3">
    <div class="card-header"><h2>📷 Bilder <span class="text-muted text-sm">(optional, 0–n)</span></h2></div>
    <div class="card-body">
      <div class="alert alert-info"><span class="alert-icon">ℹ️</span>
        <span>Bilder nur hochladen wenn Nutzungsrechte vorhanden. <strong>Urheber und Quelle sind Pflichtfelder.</strong></span></div>
      <div class="alert alert-warning mt-2"><span class="alert-icon">⚠️</span>
        <span><strong>Teamfoto-Regel:</strong> Fehlt für eine abgebildete Person die Einwilligung, darf das Bild nicht verwendet werden.</span></div>
      <div id="bilder-liste"></div>
      <button class="btn btn-ghost btn-sm mt-2" onclick="addBildRow()">+ Bild hinzufügen</button>
    </div>
  </div>`;
}



// Kompakter Bilder-Block für Minimalmeldung (ohne Teamfoto-Warnung)
function bilderBlockKompakt() {
  return `<div id="bilder-liste"></div>
    <button class="btn btn-ghost btn-sm mt-2" onclick="addBildRow()">+ Bild hinzufügen</button>
    <div class="form-hint" style="margin-top:6px">JPG, PNG, WebP · max. 10 MB · Urheber erforderlich</div>`;
}

function kerndatenFelder(extra='') {
  return `<div id="form-errors"></div>

  <!-- Pflichtfelder -->
  <div class="form-group">
    <label>Titel <span class="required">*</span>
      <span style="font-weight:400;color:#888;font-size:.8rem"> – z.B. "Max Mustermann – 1. Platz 100m Rücken"</span>
    </label>
    <input type="text" id="f-titel" placeholder="z.B. Landesmeister 100m Sprint 2026" maxlength="300" style="font-size:1rem;padding:10px 12px">
  </div>
  <div class="form-row cols-2">
    <div class="form-group"><label>Sportart <span class="required">*</span></label>
      <input type="text" id="f-sportart-text" placeholder="z.B. Schwimmen" autocomplete="off"></div>
    <div class="form-group"><label>Datum <span class="required">*</span></label>
      <input type="date" id="f-datum"></div>
  </div>
  <div class="form-row cols-2">
    <div class="form-group"><label>Platzierung</label>
      <input type="number" id="f-platzierung" min="1" placeholder="1" oninput=\\"syncPlatzMedaille(this.value)\\"></div>
    <div class="form-group"><label>Wettbewerb / Veranstaltung</label>
      <input type="text" id="f-wettbewerb-text" placeholder="z.B. Deutsche Meisterschaften 2026" autocomplete="off"></div>
  </div>

  <!-- Weitere Details ausklappbar -->
  <details style="margin-top:8px;border:1px solid var(--slzb-border);border-radius:8px;padding:0">
    <summary style="padding:10px 14px;cursor:pointer;font-weight:600;color:var(--slzb-primary);list-style:none;display:flex;align-items:center;gap:8px">
      <span>⚙️ Weitere Details</span>
      <span style="font-weight:400;font-size:.8rem;color:#888">(Disziplin, Ort, Ebene, Ergebnis...)</span>
    </summary>
    <div style="padding:12px 14px;border-top:1px solid var(--slzb-border)">
      <div class="form-row cols-2">
        <div class="form-group"><label>Disziplin</label>
          <input type="text" id="f-disziplin" placeholder="z.B. 100m Sprint" autocomplete="off"></div>
        <div class="form-group"><label>Ort</label>
          <input type="text" id="f-ort" placeholder="z.B. Berlin"></div>
      </div>
      <div class="form-row cols-2">
        <div class="form-group"><label>Ebene</label>
          <select id="f-ebene"><option value="">–</option>${ebeneOptions()}</select></div>
        <div class="form-group"><label>Medaille</label>
          <select id="f-medaille" onchange=\\"syncMedaillePlatz(this.value)\\">${['keine','Bronze','Silber','Gold'].map(m=>`<option>${m}</option>`).join('')}</select></div>
      </div>
      <div class="form-row cols-3">
        <div class="form-group"><label>Ergebnis (Wert)</label>
          <input type="number" id="f-ergebnis-wert" step="0.001" placeholder="10.85"></div>
        <div class="form-group"><label>Einheit</label>
          <input type="text" id="f-ergebnis-einheit" placeholder="Sek / m / Pkt"></div>
        <div class="form-group"><label>Ergebnis (Text)</label>
          <input type="text" id="f-ergebnis-text" placeholder="z.B. Neuer Schulrekord"></div>
      </div>
      <div class="form-group"><label>Kurzinfo</label>
        <textarea id="f-kurzinfo" rows="2" placeholder="Kurze Beschreibung..."></textarea></div>
    </div>
  </details>
  ${extra}`;
}

function bindKerndatenAC() {
  setTimeout(()=>{
    bindSportartAC('f-sportart-text','f-disziplin');
    bindAutocomplete('f-wettbewerb-text', SLZB_DB.wettbewerbe.map(w=>w.name));
  },100);
}


// Auto-Titel-Generierung
function autoGeneriereErfolgsTitel() {
  const titelEl = document.getElementById('f-titel');
  if (!titelEl || titelEl.dataset.manuell === '1') return; // Manuell eingegeben → nicht überschreiben
  
  const athlet = document.getElementById('f-schueler-text')?.value.trim();
  const platz = document.getElementById('f-platzierung')?.value;
  const wettbewerb = document.getElementById('f-wettbewerb-text')?.value.trim();
  const disziplin = document.getElementById('f-disziplin')?.value.trim();
  
  if (!athlet && !wettbewerb) return;
  
  const mi = {1:'Gold',2:'Silber',3:'Bronze'};
  const platzText = platz ? (mi[platz] ? mi[platz]+' bei' : platz+'. Platz bei') : 'Erfolg bei';
  const titel = [
    athlet || '',
    platzText,
    disziplin ? disziplin+' –' : '',
    wettbewerb || '',
  ].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
  
  if (titel.length > 5) titelEl.value = titel;
}

function renderEinzelerfolgForm() {
  const html = `<div class="page">
    ${formularKopf('Einzelerfolg melden','🏅')}
    <div class="card mb-3">
      <div class="card-header"><h2>Kerndaten</h2></div>
      <div class="card-body">
        ${kerndatenFelder(`
        <div class="form-group">
          <label>Athlet/in <span class="required">*</span> <span class="hint">(Name erscheint auf dem Poster)</span></label>
          <input type="text" id="f-schueler-text"
            placeholder="z.B. Max Mustermann" autocomplete="off"
            style="border-left:3px solid #E2001A">
        </div>
        <div class="form-group"><label>Quell-URL</label>
          <input type="url" id="f-quelle" placeholder="https://..."></div>\n          <div class=\"form-group\"><label>Video-URL <span class=\"text-muted text-xs\">(YouTube/Vimeo, optional)</span></label>\n          <input type=\"url\" id=\"f-video-url\" placeholder=\"https://www.youtube.com/watch?v=...\" oninput=\"videoUrlVorschauInline(this)\">\n          <div id=\"f-video-status\" class=\"text-xs mt-1\" style=\"color:#888\"></div></div>`)}
      </div>
    </div>
    ${bilderBlock()}
    <div class="card"><div class="card-footer">
      <button class="btn btn-ghost" onclick="APP.selectedMeldungsart=null;navigateTo('neue-meldung')">Abbrechen</button>
      <button class="btn btn-outline" onclick="speichereErfolg('Entwurf','Einzelerfolg')">💾 Entwurf</button>
      <button class="btn btn-primary" onclick="speichereErfolg('Eingereicht','Einzelerfolg')">📤 Einreichen</button>
    </div></div>
  </div>`;
  setTimeout(()=>{
    bindKerndatenAC();
    // Smarte Defaults setzen
    const datumEl = document.getElementById('f-datum');
    if (datumEl && !datumEl.value) {
      datumEl.value = new Date().toISOString().slice(0,10); // Heute
    }
    const ebeneEl = document.getElementById('f-ebene');
    if (ebeneEl && !ebeneEl.value) {
      ebeneEl.value = 'Bundesebene'; // Häufigster Wert
    }
    // Sportart aus letzter Meldung vorausfüllen
    const letztesMeldung = APP._erfolgeCache?.find(e => e.melderId === Auth.id());
    if (letztesMeldung?.sportartText) {
      const sportEl = document.getElementById('f-sportart-text');
      if (sportEl && !sportEl.value) sportEl.value = letztesMeldung.sportartText;
    }
  }, 100);
  return html;
}

function renderTeamerfolgForm() {
  APP._teamBeteiligte = [];
  const html = `<div class="page">
    ${formularKopf('Teamerfolg melden','🏆')}
    <div class="card mb-3">
      <div class="card-header"><h2>Team & Kerndaten</h2></div>
      <div class="card-body">
        ${kerndatenFelder(`
        <div class="form-group">
          <label>Team / Mannschaft <span class="hint">(Freitext)</span></label>
          <input type="text" id="f-team-text"
            placeholder="z.B. Staffel 4×100m Männer" autocomplete="off">
        </div>`)}
      </div>
    </div>
    <div class="card mb-3">
      <div class="card-header"><h2>👥 Beteiligte Personen</h2></div>
      <div class="card-body">
        <div class="alert alert-info"><span class="alert-icon">ℹ️</span>
          <span>Namen als Freitext – keine Vorregistrierung nötig.</span></div>
        <div class="form-row cols-2 mt-3">
          <div class="form-group"><label>Name hinzufügen</label>
            <input type="text" id="schueler-add-text"
              placeholder="z.B. Max M., Klasse 10a" autocomplete="off"></div>
          <div class="form-group"><label>Rolle</label>
            <select id="schueler-add-rolle">
              ${['Athlet','Kapitän','Ersatz','Trainer','Betreuer','Sonstiges'].map(r=>`<option>${r}</option>`).join('')}
            </select></div>
        </div>
        <button class="btn btn-outline btn-sm mb-3" onclick="addFreitextZuTeam()">+ Hinzufügen</button>
        <div id="team-beteiligte-liste"><p class="text-muted text-sm">Noch keine Beteiligten.</p></div>
      </div>
    </div>
    ${bilderBlock()}
    <div class="card"><div class="card-footer">
      <button class="btn btn-ghost" onclick="APP.selectedMeldungsart=null;navigateTo('neue-meldung')">Abbrechen</button>
      <button class="btn btn-outline" onclick="speichereTeamerfolg('Entwurf')">💾 Entwurf</button>
      <button class="btn btn-primary" onclick="speichereTeamerfolg('Eingereicht')">📤 Einreichen</button>
    </div></div>
  </div>`;
  setTimeout(()=>{ bindKerndatenAC(); }, 100);
  return html;
}

function addFreitextZuTeam() {
  const text = document.getElementById('schueler-add-text')?.value?.trim()||'';
  const rolle = document.getElementById('schueler-add-rolle')?.value||'Athlet';
  if (!text) { toast('Bitte Name eingeben','warning'); return; }
  if (APP._teamBeteiligte.find(b=>b.anzeigename===text)) { toast('Name bereits in der Liste','warning'); return; }
  APP._teamBeteiligte.push({ schuelerId:null, anzeigename:text, rolle, einwilligungsstatus:'Nicht geprüft' });
  renderTeamBeteiligteFreitext();
  document.getElementById('schueler-add-text').value='';
}
function removeFreitextVonTeam(name) {
  APP._teamBeteiligte = APP._teamBeteiligte.filter(b=>b.anzeigename!==name);
  renderTeamBeteiligteFreitext();
}
function renderTeamBeteiligteFreitext() {
  const c = document.getElementById('team-beteiligte-liste'); if(!c) return;
  if (!APP._teamBeteiligte.length) { c.innerHTML='<p class="text-muted text-sm">Noch keine Beteiligten.</p>'; return; }
  c.innerHTML=`<div class="schueler-chips">
    ${APP._teamBeteiligte.map(b=>`<div class="schueler-chip">
      <span>${esc(b.anzeigename)}</span>
      <span class="text-xs text-muted">(${esc(b.rolle)})</span>
      <span class="chip-remove" onclick="removeFreitextVonTeam('${esc(b.anzeigename)}')">✕</span>
    </div>`).join('')}
  </div>`;
}


// ══════════════════════════════════════════════════════════════
// OPTION A: MEHRTITEL-ATHLET
// Ein Athlet, mehrere Disziplinen/Titel auf einmal
// ══════════════════════════════════════════════════════════════
function renderMehrtitelAthlетForm() {
  return `<div class="page">
    ${formularKopf('Mehrtitel-Athlet','🏅')}
    <div class="card mb-3">
      <div class="card-header"><h2>🏅 Athlet & Veranstaltung</h2></div>
      <div class="card-body">
        <div class="form-row cols-2">
          <div class="form-group">
            <label>Athletenname <span class="required">*</span></label>
            <input type="text" id="mt-athlet" placeholder="Vorname Nachname" style="width:100%">
          </div>
          <div class="form-group">
            <label>Sportart <span class="required">*</span></label>
            <input type="text" id="mt-sportart" list="mt-sportarten-list" placeholder="z.B. Schwimmen" style="width:100%">
            <datalist id="mt-sportarten-list">${SLZB_DB.sportarten.map(s=>`<option value="${esc(s.name)}">`).join('')}</datalist>
          </div>
          <div class="form-group">
            <label>Veranstaltung <span class="required">*</span></label>
            <input type="text" id="mt-wettbewerb" placeholder="z.B. Deutsche Meisterschaften" style="width:100%">
          </div>
          <div class="form-group">
            <label>Datum <span class="required">*</span></label>
            <input type="date" id="mt-datum" style="width:100%">
          </div>
          <div class="form-group">
            <label>Ort</label>
            <input type="text" id="mt-ort" placeholder="z.B. Berlin" style="width:100%">
          </div>
          <div class="form-group">
            <label>Ebene</label>
            <select id="mt-ebene" style="width:100%"><option value="">– wählen –</option>${ebeneOptions()}</select>
          </div>
        </div>
      </div>
    </div>

    <div class="card mb-3">
      <div class="card-header" style="display:flex;align-items:center;justify-content:space-between">
        <h2>🏆 Titel & Disziplinen</h2>
        <button class="btn btn-ghost btn-sm" onclick="mtTitelHinzu()">+ Titel hinzufügen</button>
      </div>
      <div class="card-body" style="padding:0;overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:.85rem">
          <thead>
            <tr style="background:rgba(226,0,26,0.12)">
              <th style="padding:8px 6px;text-align:left;min-width:160px">Disziplin <span class="required">*</span></th>
              <th style="padding:8px 6px;text-align:left;min-width:80px">Platz</th>
              <th style="padding:8px 6px;text-align:left;min-width:100px">Wettbewerb-Typ</th>
              <th style="padding:8px 6px;text-align:left;min-width:120px">Ergebnis/Zeit</th>
              <th style="padding:8px 4px;width:36px"></th>
            </tr>
          </thead>
          <tbody id="mt-tbody"></tbody>
        </table>
      </div>
      <div class="card-footer" style="display:flex;gap:8px;align-items:center">
        <button class="btn btn-ghost btn-sm" onclick="mtTitelHinzu()">+ Zeile</button>
        <span id="mt-zaehler" class="text-xs text-muted">0 Titel</span>
        <div style="flex:1"></div>
        <button class="btn btn-primary" onclick="mtEinreichen()">📤 Alle einreichen</button>
      </div>
    </div>
  </div>`;
}

function mtTitelHinzu() {
  const tbody = document.getElementById('mt-tbody');
  if (!tbody) return;
  const idx = tbody.rows.length;
  const tr = document.createElement('tr');
  tr.style.borderBottom = '1px solid rgba(255,255,255,.08)';
  tr.innerHTML = `
    <td style="padding:4px 6px"><input type="text" placeholder="z.B. 100m Rücken" style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem" data-field="disziplin"></td>
    <td style="padding:4px 6px"><input type="number" min="1" max="100" placeholder="1" style="width:60px;background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem" data-field="platz"></td>
    <td style="padding:4px 6px"><select style="background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem;width:100%" data-field="typ">
      <option value="Meisterschaft">Meisterschaft</option>
      <option value="Jugendmeisterschaft">Jugendmeisterschaft</option>
      <option value="Staffel">Staffel</option>
      <option value="Pokal">Pokal</option>
      <option value="Sonstiges">Sonstiges</option>
    </select></td>
    <td style="padding:4px 6px"><input type="text" placeholder="z.B. 1:02,34" style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem" data-field="ergebnis"></td>
    <td style="padding:4px 6px;text-align:center"><button onclick="this.closest('tr').remove();mtZaehlerAktualisieren()" style="background:none;border:none;color:#E2001A;cursor:pointer;font-size:1rem">✕</button></td>`;
  tbody.appendChild(tr);
  mtZaehlerAktualisieren();
}

function mtZaehlerAktualisieren() {
  const n = document.getElementById('mt-tbody')?.rows.length || 0;
  const el = document.getElementById('mt-zaehler');
  if (el) el.textContent = n + ' Titel';
}

async function mtEinreichen() {
  const athlet  = document.getElementById('mt-athlet')?.value.trim();
  const sportart = document.getElementById('mt-sportart')?.value.trim();
  const wettbewerb = document.getElementById('mt-wettbewerb')?.value.trim();
  const datum   = document.getElementById('mt-datum')?.value;
  const ort     = document.getElementById('mt-ort')?.value.trim();
  const ebene   = document.getElementById('mt-ebene')?.value;
  const tbody   = document.getElementById('mt-tbody');

  if (!athlet || !sportart || !wettbewerb || !datum) {
    toast('Bitte Athlet, Sportart, Veranstaltung und Datum ausfüllen.', 'warning'); return;
  }
  const zeilen = Array.from(tbody?.rows || []);
  if (!zeilen.length) { toast('Bitte mindestens einen Titel eintragen.', 'warning'); return; }

  const sportartObj = SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===sportart.toLowerCase());
  let ok = 0, fehler = 0;

  for (const tr of zeilen) {
    const disziplin = tr.querySelector('[data-field="disziplin"]')?.value.trim();
    const platz     = parseInt(tr.querySelector('[data-field="platz"]')?.value) || null;
    const typ       = tr.querySelector('[data-field="typ"]')?.value || 'Meisterschaft';
    const ergebnis  = tr.querySelector('[data-field="ergebnis"]')?.value.trim();
    if (!disziplin) continue;

    const medaille = platz===1?'Gold':platz===2?'Silber':platz===3?'Bronze':'keine';
    const titel = `${athlet} – ${platz?platz+'. Platz ':''} ${disziplin} (${typ})`.trim();
    const wbVoll = `${wettbewerb}${typ==='Jugendmeisterschaft'?' (Jugend)':''}`;

    const res = await DB.erstelleErfolg({
      meldungsart: 'Einzelerfolg',
      titel, sportartId: sportartObj?.id || null, sportartText: sportart,
      disziplin, wettbewerbText: wbVoll, datum, ort, ebene,
      platzierung: platz, medaille, ergebnisText: ergebnis||'',
      beteiligte: [{anzeigename: athlet, rolle: 'Athlet/in', einwilligungsstatus: 'Nicht geprüft'}],
      status: 'Eingereicht'
    });
    if (res?.ok) ok++; else fehler++;
  }
  // Zusammenfassende Meldung erstellen
  if (ok > 0) {
    const alleTitel = Array.from(tbody?.rows || []).map(tr => {
      const disziplin = tr.querySelector('[data-field="disziplin"]')?.value.trim();
      const platz = parseInt(tr.querySelector('[data-field="platz"]')?.value) || null;
      const mi = {1:'🥇',2:'🥈',3:'🥉'};
      return `${mi[platz]||''} ${platz?platz+'. Platz – ':''}${disziplin}`.trim();
    }).filter(Boolean);

    const zusammenfassungsTitel = `${athlet} – ${ok} Titel bei ${wettbewerb}`;
    const ergebnisText = alleTitel.join(' | ');

    const resSummary = await DB.erstelleErfolg({
      meldungsart: 'Mehrtitel-Athlet',
      titel: zusammenfassungsTitel,
      sportartId: sportartObj?.id || null,
      sportartText: sportart,
      wettbewerbText: wettbewerb,
      datum, ort, ebene,
      platzierung: 1,
      medaille: 'Gold',
      ergebnisText,
      kurzinfo: `${ok} Titel: ${alleTitel.slice(0,3).join(', ')}${ok>3?'...':''}`,
      status: 'Eingereicht',
    }, [{anzeigename: athlet, rolle: 'Athlet/in', einwilligungsstatus: 'Nicht geprüft'}]);

    if (resSummary?.ok) {
      toast(`✅ ${ok} Einzelmeldungen + 1 Zusammenfassung eingereicht`, 'success');
    } else {
      toast(`✅ ${ok} Titel eingereicht${fehler?', '+fehler+' Fehler':''}`, 'success');
    }
    APP.selectedMeldungsart = null;
    navigateTo('meine-meldungen');
  } else {
    toast(`❌ ${fehler} Fehler beim Einreichen`, 'danger');
  }
}

// ══════════════════════════════════════════════════════════════
// OPTION B: VERANSTALTUNGS-BILANZ
// Mehrere Athleten, eine Veranstaltung – ein gemeinsames Poster
// ══════════════════════════════════════════════════════════════

// Veranstaltungs-Bilanz aus Workspace vorausfüllen
function vbLadeAusWorkspace(wsId) {
  if (!wsId) return;
  const wsListe = JSON.parse(localStorage.getItem('slzb_av_veranstaltungen') || '[]');
  const v = wsListe.find(x => x.id === wsId);
  if (!v) return;

  // Felder vorausfüllen
  const setVal = (id, val) => { const el = document.getElementById(id); if (el && val) el.value = val; };
  setVal('vb-wettbewerb', v.veranstaltung);
  setVal('vb-sportart', v.sportart);
  setVal('vb-ort', v.ort);

  // Athleten aus Workspace als Zeilen einfügen
  const tbody = document.getElementById('vb-tbody');
  if (tbody && v.athleten?.length) {
    tbody.innerHTML = '';
    for (const a of v.athleten) {
      const name = a.name || (a.vorname+' '+a.nachname).trim();
      vbErfolgHinzu(); // Neue Zeile hinzufügen
      const rows = tbody.querySelectorAll('tr');
      const lastRow = rows[rows.length-1];
      if (lastRow) {
        const athletInput = lastRow.querySelector('[data-field="athlet"]');
        if (athletInput) athletInput.value = name;
      }
    }
    toast(`✅ ${v.athleten.length} Athleten aus "${v.veranstaltung}" geladen`, 'info');
  }
}

function renderVeranstaltungsBilanzForm() {
  // Lade gespeicherte Veranstaltungen für Schnellauswahl
  const wsListe = JSON.parse(localStorage.getItem('slzb_av_veranstaltungen') || '[]');
  const wsOptionen = wsListe.map(v =>
    `<option value="${esc(v.id)}">${esc(v.veranstaltung)}${v.ort?' · '+esc(v.ort):''} (${new Date(v.gespeichertAm).toLocaleDateString('de-DE')})</option>`
  ).join('');

  return `<div class="page">
    ${formularKopf('Veranstaltungs-Bilanz','🏟️')}
    <div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>
      <span>Alle Erfolge werden als <strong>eine Meldung</strong> gespeichert und ergeben ein gemeinsames Poster.</span></div>

    ${wsListe.length ? `
    <div class="card mb-3" style="border-color:var(--slzb-primary)">
      <div class="card-header" style="background:rgba(0,51,102,.08)">
        <h2>⚡ Aus gespeicherter Veranstaltung erstellen</h2>
      </div>
      <div class="card-body">
        <div class="form-row cols-2">
          <div class="form-group">
            <label>Veranstaltung wählen</label>
            <select id="vb-ws-select" style="width:100%" onchange="vbLadeAusWorkspace(this.value)">
              <option value="">– Veranstaltung wählen –</option>
              ${wsOptionen}
            </select>
          </div>
          <div class="form-group" style="display:flex;align-items:flex-end">
            <button class="btn btn-primary" onclick="vbLadeAusWorkspace(document.getElementById('vb-ws-select')?.value)">
              📋 Felder vorausfüllen
            </button>
          </div>
        </div>
      </div>
    </div>` : ''}

    <div class="card mb-3">
      <div class="card-header"><h2>🏟️ Veranstaltung</h2></div>
      <div class="card-body">
        <div class="form-row cols-2">
          <div class="form-group">
            <label>Veranstaltungsname <span class="required">*</span></label>
            <input type="text" id="vb-wettbewerb" placeholder="z.B. Deutsche Meisterschaften Schwimmen" style="width:100%">
          </div>
          <div class="form-group">
            <label>Sportart <span class="required">*</span></label>
            <input type="text" id="vb-sportart" list="vb-sportarten-list" placeholder="z.B. Schwimmen" style="width:100%">
            <datalist id="vb-sportarten-list">${SLZB_DB.sportarten.map(s=>`<option value="${esc(s.name)}">`).join('')}</datalist>
          </div>
          <div class="form-group">
            <label>Datum <span class="required">*</span></label>
            <input type="date" id="vb-datum" style="width:100%">
          </div>
          <div class="form-group">
            <label>Ort</label>
            <input type="text" id="vb-ort" placeholder="z.B. Berlin" style="width:100%">
          </div>
          <div class="form-group">
            <label>Ebene</label>
            <select id="vb-ebene" style="width:100%"><option value="">– wählen –</option>${ebeneOptions()}</select>
          </div>
          <div class="form-group">
            <label>Gesamttitel der Meldung <span class="required">*</span></label>
            <input type="text" id="vb-titel" placeholder="z.B. SLZB bei den Deutschen Meisterschaften 2026" style="width:100%">
          </div>
        </div>
      </div>
    </div>

    <div class="card mb-3">
      <div class="card-header" style="display:flex;align-items:center;justify-content:space-between">
        <h2>🏆 Erfolge der Athleten</h2>
        <button class="btn btn-ghost btn-sm" onclick="vbErfolgHinzu()">+ Erfolg hinzufügen</button>
      </div>
      <div class="card-body" style="padding:0;overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:.85rem">
          <thead>
            <tr style="background:rgba(226,0,26,0.12)">
              <th style="padding:8px 6px;text-align:left;min-width:140px">Athlet <span class="required">*</span></th>
              <th style="padding:8px 6px;text-align:left;min-width:140px">Disziplin <span class="required">*</span></th>
              <th style="padding:8px 6px;text-align:left;min-width:70px">Platz</th>
              <th style="padding:8px 6px;text-align:left;min-width:120px">Ergebnis/Zeit</th>
              <th style="padding:8px 4px;width:36px"></th>
            </tr>
          </thead>
          <tbody id="vb-tbody"></tbody>
        </table>
      </div>
      <div class="card-footer" style="display:flex;gap:8px;align-items:center">
        <button class="btn btn-ghost btn-sm" onclick="vbErfolgHinzu()">+ Zeile</button>
        <span id="vb-zaehler" class="text-xs text-muted">0 Erfolge</span>
        <div style="flex:1"></div>
        <button class="btn btn-primary" onclick="vbEinreichen()">📤 Als Bilanz einreichen</button>
      </div>
    </div>
  </div>`;
}

function vbErfolgHinzu() {
  const tbody = document.getElementById('vb-tbody');
  if (!tbody) return;
  const tr = document.createElement('tr');
  tr.style.borderBottom = '1px solid rgba(255,255,255,.08)';
  tr.innerHTML = `
    <td style="padding:4px 6px"><input type="text" placeholder="Vorname Nachname" style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem" data-field="athlet"></td>
    <td style="padding:4px 6px"><input type="text" placeholder="z.B. 100m Rücken" style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem" data-field="disziplin"></td>
    <td style="padding:4px 6px"><input type="number" min="1" max="100" placeholder="1" style="width:60px;background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem" data-field="platz"></td>
    <td style="padding:4px 6px"><input type="text" placeholder="z.B. 1:02,34" style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem" data-field="ergebnis"></td>
    <td style="padding:4px 6px;text-align:center"><button onclick="this.closest('tr').remove();vbZaehlerAktualisieren()" style="background:none;border:none;color:#E2001A;cursor:pointer;font-size:1rem">✕</button></td>`;
  tbody.appendChild(tr);
  vbZaehlerAktualisieren();
}

function vbZaehlerAktualisieren() {
  const n = document.getElementById('vb-tbody')?.rows.length || 0;
  const el = document.getElementById('vb-zaehler');
  if (el) el.textContent = n + ' Erfolge';
}

async function vbEinreichen() {
  const titel     = document.getElementById('vb-titel')?.value.trim();
  const wettbewerb = document.getElementById('vb-wettbewerb')?.value.trim();
  const sportart  = document.getElementById('vb-sportart')?.value.trim();
  const datum     = document.getElementById('vb-datum')?.value;
  const ort       = document.getElementById('vb-ort')?.value.trim();
  const ebene     = document.getElementById('vb-ebene')?.value;
  const tbody     = document.getElementById('vb-tbody');

  if (!titel || !wettbewerb || !sportart || !datum) {
    toast('Bitte Titel, Veranstaltung, Sportart und Datum ausfüllen.', 'warning'); return;
  }
  const zeilen = Array.from(tbody?.rows || []).filter(tr =>
    tr.querySelector('[data-field="athlet"]')?.value.trim() &&
    tr.querySelector('[data-field="disziplin"]')?.value.trim()
  );
  if (!zeilen.length) { toast('Bitte mindestens einen Erfolg eintragen.', 'warning'); return; }

  const sportartObj = SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===sportart.toLowerCase());

  // Alle Erfolge als strukturierten Text zusammenfassen
  const erfolgListe = zeilen.map(tr => {
    const athlet   = tr.querySelector('[data-field="athlet"]')?.value.trim();
    const disziplin = tr.querySelector('[data-field="disziplin"]')?.value.trim();
    const platz    = tr.querySelector('[data-field="platz"]')?.value;
    const ergebnis = tr.querySelector('[data-field="ergebnis"]')?.value.trim();
    return `${athlet}: ${platz?platz+'. Platz – ':''}${disziplin}${ergebnis?' ('+ergebnis+')':''}`;
  }).join('\n');

  // Beteiligte aus allen Zeilen
  const athletenNamen = [...new Set(zeilen.map(tr =>
    tr.querySelector('[data-field="athlet"]')?.value.trim()).filter(Boolean))];
  const beteiligte = athletenNamen.map(n => ({
    anzeigename: n, rolle: 'Athlet/in', einwilligungStatus: 'ausstehend'
  }));

  // Beste Platzierung für Medaille
  const plaetze = zeilen.map(tr => parseInt(tr.querySelector('[data-field="platz"]')?.value)||99).filter(p=>p<99);
  const bestePlatz = plaetze.length ? Math.min(...plaetze) : null;
  const medaille = bestePlatz===1?'Gold':bestePlatz===2?'Silber':bestePlatz===3?'Bronze':'keine';

  const res = await DB.erstelleErfolg({
    meldungsart: 'Teamerfolg',
    titel, sportartId: sportartObj?.id||null, sportartText: sportart,
    wettbewerbText: wettbewerb, datum, ort, ebene,
    platzierung: bestePlatz, medaille,
    ergebnisText: erfolgListe,
    beteiligte, status: 'Eingereicht'
  });

  if (res?.ok) {
    toast('✅ Veranstaltungs-Bilanz eingereicht!', 'success');
    APP.selectedMeldungsart = null;
    navigateTo('meine-meldungen');
  } else {
    toast('❌ Fehler: ' + (res?.fehler||'Unbekannt'), 'danger');
  }
}

function renderMinimalmeldungForm() {
  // Heutiges Datum als Standard
  const heute = new Date().toISOString().slice(0,10);
  return `<div class="page">
    ${formularKopf('Minimalmeldung','⚡')}
    <div class="alert alert-info" style="margin-bottom:16px">
      <span class="alert-icon">⚡</span>
      <span><strong>Schnellmeldung:</strong> Nur das Wichtigste – Details können später ergänzt werden. Status: <strong>Unvollständig</strong>.</span>
    </div>
    <div class="card mb-3">
      <div class="card-body">
        <div id="form-errors"></div>

        <!-- Pflichtfeld: Kurzinfo -->
        <div class="form-group mb-3">
          <label style="font-weight:700;font-size:.9rem">Was ist passiert? <span class="required">*</span></label>
          <textarea id="f-kurzinfo" rows="3"
            placeholder="z.B. Max Mustermann – 1. Platz beim Berliner Landesmeisterschaft im Judo"
            style="font-size:1rem;padding:12px;border-radius:8px;width:100%"></textarea>
        </div>

        <!-- Athlet (optional) -->\n        <div class=\"form-group mb-3\">\n          <label style=\"font-weight:700;font-size:.9rem\">Athlet / Team <span style=\"font-size:.75rem;color:var(--slzb-text-muted);font-weight:400\">(optional)</span></label>\n          <input type=\"text\" id=\"f-schueler-text\" placeholder=\"z.B. Max Mustermann\"\n            style=\"font-size:1rem;padding:10px 12px;border-radius:8px;width:100%\">\n        </div>\n\n
        <!-- Sportart (Pflicht) + Datum (Pflicht) – kompakt -->
        <div class="form-row cols-2" style="margin-bottom:12px">
          <div class="form-group">
            <label>Sportart <span class="required">*</span></label>
            <input type="text" id="f-sportart-text" placeholder="z.B. Judo" autocomplete="off">
          </div>
          <div class="form-group">
            <label>Datum <span class="required">*</span></label>
            <input type="date" id="f-datum" value="${heute}">
          </div>
        </div>

        <!-- Optionale Felder (eingeklappt) -->
        <details style="margin-top:8px">
          <summary style="cursor:pointer;font-size:.82rem;color:var(--slzb-text-muted);font-weight:600;padding:6px 0">
            ➕ Weitere Details (optional)
          </summary>
          <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px">
            <div class="form-row cols-2">
              <div class="form-group">
                <label>Wettbewerb</label>
                <input type="text" id="f-wettbewerb-text" placeholder="z.B. Berliner Landesmeisterschaften" autocomplete="off">
              </div>
              <div class="form-group">
                <label>Ort</label>
                <input type="text" id="f-ort" placeholder="z.B. Berlin">
              </div>
            </div>
            <div class="form-group">
              <label>Titel</label>
              <input type="text" id="f-titel" placeholder="Kurzer Titel (wird automatisch generiert wenn leer)">
            </div>
          </div>
        </details>
      </div>
    </div>

    <!-- Bild-Upload (optional, kompakt) -->
    <div class="card mb-3">
      <div class="card-header" style="padding:12px 16px">
        <h3 style="font-size:.9rem;margin:0">📷 Bild hochladen <span style="font-size:.75rem;color:var(--slzb-text-muted);font-weight:400">(optional)</span></h3>
      </div>
      <div class="card-body" style="padding:12px 16px">
        ${bilderBlockKompakt()}
      </div>
    </div>

    <div class="card">
      <div class="card-footer">
        <button class="btn btn-ghost" onclick="APP.selectedMeldungsart=null;navigateTo('neue-meldung')">Abbrechen</button>
        <button class="btn btn-warning" onclick="speichereErfolg('Unvollständig','Minimalmeldung')">⚡ Schnell einreichen</button>
      </div>
    </div>
  </div>`;
}

function renderArtikelForm() {
  return `<div class="page">
    ${formularKopf('Fertiger Artikel','📰')}
    <div class="card mb-3">
      <div class="card-body">
        <div id="form-errors"></div>
        <div class="alert alert-info"><span class="alert-icon">🤖</span>
          <span>KI-Extraktion erzeugt nur einen <strong>Entwurf</strong>. Alle Daten müssen manuell bestätigt werden.</span></div>
        <div class="form-group"><label>Artikeltext <span class="required">*</span></label>
          <textarea id="f-artikel-text" rows="10" placeholder="Fügen Sie hier den vollständigen Artikeltext ein..."></textarea></div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Sportart <span class="required">*</span></label>
            <input type="text" id="f-sportart-text" placeholder="z.B. Leichtathletik" autocomplete="off"></div>
          <div class="form-group"><label>Datum <span class="required">*</span></label><input type="date" id="f-datum"></div>
        </div>
      </div>
    </div>
    ${bilderBlock()}
    <div class="card">
      <div class="card-footer">
        <button class="btn btn-ghost" onclick="APP.selectedMeldungsart=null;navigateTo('neue-meldung')">Abbrechen</button>
        <button class="btn btn-primary" onclick="speichereArtikel()">📤 Einreichen</button>
      </div>
    </div>
  </div>`;
}

// Bilder aus bilderBlock() nach dem Speichern hochladen
async function uploadBilderAusFormular(erfolgId) {
  const rows = document.querySelectorAll('[id^="bild-row-"]');
  let ok=0, fehler=0, uebersprungen=0;

  // Zähle Bilder mit Datei
  const mitDatei = [...rows].filter(row => {
    const fi = row.querySelector('input[type="file"]');
    return fi?.files?.length > 0;
  });
  if (!mitDatei.length) return; // Keine Bilder → still beenden

  // Ladeindikator anzeigen
  const ladeToast = document.createElement('div');
  ladeToast.id = 'bild-upload-toast';
  ladeToast.className = 'alert alert-info';
  ladeToast.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9999;max-width:320px';
  ladeToast.innerHTML = `<span class="alert-icon">⏳</span><span>Bilder werden hochgeladen (0/${mitDatei.length})...</span>`;
  document.body.appendChild(ladeToast);

  for (const row of rows) {
    const id = row.id.replace('bild-row-','');
    const fileInput = row.querySelector('input[type="file"]');
    const urheber = row.querySelector(`#bild-urheber-${id}`)?.value?.trim()||'';
    const quelle = row.querySelector(`#bild-quelle-${id}`)?.value?.trim()||urheber||'SLZB-Archiv';
    const caption = row.querySelector(`#bild-caption-${id}`)?.value?.trim()||null;
    const altText = row.querySelector(`#bild-alt-${id}`)?.value?.trim()||null;

    if (!fileInput?.files?.length) { uebersprungen++; continue; }

    const datei = fileInput.files[0];

    // Validierungen
    const erlaubteTypen = ['image/jpeg','image/png','image/webp','image/gif'];
    if (!erlaubteTypen.includes(datei.type)) {
      toast(`Bild ${id}: Ungültiges Format (${datei.type||'unbekannt'}) – übersprungen`,'warning');
      fehler++; continue;
    }
    if (datei.size > 10*1024*1024) {
      toast(`Bild ${id}: Zu groß (${(datei.size/1024/1024).toFixed(1)} MB, max. 10 MB) – übersprungen`,'warning');
      fehler++; continue;
    }
    if (!urheber) {
      toast(`Bild ${id}: Urheber fehlt – übersprungen`,'warning');
      fehler++; continue;
    }

    // Ladeindikator aktualisieren
    const ladeSpan = ladeToast.querySelector('span:last-child');
    if (ladeSpan) ladeSpan.textContent = `Bilder werden hochgeladen (${ok+1}/${mitDatei.length})...`;

    try {
      const session = await Backend.session();
      if (!session) throw new Error('Nicht angemeldet – bitte neu einloggen');
      const userId = Auth.id();
      const dateiname = `${Date.now()}_${datei.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
      const pfad = `${userId}/${erfolgId}/${dateiname}`;

      const { data: uploadData, error: uploadError } = await Backend.client.storage
        .from('achievement-media').upload(pfad, datei, {
          cacheControl: '3600',
          upsert: false,
          contentType: datei.type
        });
      if (uploadError) throw new Error('Upload fehlgeschlagen: '+uploadError.message);

      const { error: metaError } = await Backend.client.from('achievement_media').insert([{
        achievement_id: erfolgId,
        storage_path: uploadData.path || pfad,
        original_name: datei.name,
        mime_type: datei.type,
        file_size: datei.size || null,
        creator: urheber,
        copyright_holder: urheber,
        source: quelle,
        caption: caption,
        alt_text: altText,
        uploaded_by: userId || null,
        created_at: new Date().toISOString(),
      }]);
      if (metaError) {
        // Rollback: Storage-Datei löschen
        await Backend.client.storage.from('achievement-media').remove([pfad]).catch(()=>{});
        throw new Error('Metadaten konnten nicht gespeichert werden: '+metaError.message);
      }
      ok++;
    } catch(err) {
      console.error(`[Upload] Bild ${id}:`, err);
      toast(`Bild ${id}: ${err.message}`,'danger');
      fehler++;
    }
  }

  // Ladeindikator entfernen
  ladeToast.remove();

  // Zusammenfassung
  if (ok > 0 && fehler === 0) {
    toast(`✅ ${ok} Bild${ok!==1?'er':''} hochgeladen`,'success');
  } else if (ok > 0 && fehler > 0) {
    toast(`⚠️ ${ok} Bild${ok!==1?'er':''} hochgeladen, ${fehler} fehlgeschlagen`,'warning');
  } else if (fehler > 0) {
    toast(`❌ ${fehler} Bild${fehler!==1?'er':''} konnten nicht hochgeladen werden. Bitte im Erfolg-Detail nachträglich hochladen.`,'danger');
  }
}

async function speichereErfolg(status, meldungsart) {
  const daten = leseDatenAusFormular(meldungsart);
  const athletText = document.getElementById('f-schueler-text')?.value?.trim()||'';

  // Warnung wenn Athletenname fehlt und Meldung eingereicht wird
  if (!athletText && status === 'Eingereicht' && meldungsart === 'Einzelerfolg') {
    const ok = confirm('⚠️ Kein Athletenname eingetragen!\n\nOhne Namen erscheint auf dem Poster nur der Titel.\nTrotzdem einreichen?');
    if (!ok) {
      document.getElementById('f-schueler-text')?.focus();
      return;
    }
  }

  // Datenschutz-Prüfung
  if (athletText && status === 'Eingereicht' && typeof pruefeAthletDatenschutz === 'function') {
    const dsCheck = await pruefeAthletDatenschutz(athletText);
    if (dsCheck.gesperrt) {
      const hinweise = (dsCheck.einschraenkungen||[]).join('\n• ');
      const weiter = confirm(
        `⚠️ DATENSCHUTZ-HINWEIS\n\n` +
        `Für "${athletText}" bestehen folgende Einschränkungen:\n• ${hinweise}\n\n` +
        `Die Meldung kann trotzdem eingereicht werden, aber beachten Sie die Einschränkungen bei der Veröffentlichung.\n\n` +
        `Trotzdem einreichen?`
      );
      if (!weiter) return;
    }
  }

  // Auto-Titel für Minimalmeldung: aus Kurzinfo ableiten wenn leer
  if (meldungsart === 'Minimalmeldung' && !daten.titel && daten.kurzinfo) {
    // Ersten Satz der Kurzinfo als Titel verwenden (max. 80 Zeichen)
    const ersterSatz = daten.kurzinfo.split(/[.!?\n]/)[0].trim();
    daten.titel = ersterSatz.length > 80 ? ersterSatz.slice(0, 77) + '...' : ersterSatz;
  }

  const fehler = validiereFormular(daten, meldungsart);
  if (fehler.length) {
    const el=document.getElementById('form-errors');
    if(el) {
      el.innerHTML=`<div class="alert alert-danger"><span class="alert-icon">❌</span><ul>${fehler.map(f=>`<li>${esc(f)}</li>`).join('')}</ul></div>`;
      el.scrollIntoView({behavior:'smooth', block:'center'});
    }
    // <details> öffnen wenn optionale Felder ausgefüllt sind (damit User sie sieht)
    const details = document.querySelector('details');
    if (details && (daten.wettbewerbText || daten.ort || daten.titel)) {
      details.open = true;
    }
    return;
  }
  const btn=document.querySelector('.card-footer .btn-primary,.card-footer .btn-warning');
  if(btn){btn.disabled=true;btn.textContent='Wird gespeichert...';}
  try {
    // Profil-ID ermitteln wenn Athlet aus Profil stammt
  const profilId = window._letzteProfilId || null;
  window._letzteProfilId = null; // Reset nach Verwendung

  const beteiligte = athletText ? [{
      schuelerId: null,
      anzeigename: athletText,
      rolle: 'Athlet',
      einwilligungsstatus: 'Nicht geprüft',
      profilId: profilId, // Verknüpfung zum Athleten-Profil
    }] : [];
    const result = await DB.erstelleErfolg({...daten,status}, beteiligte);
    if (!result.ok) throw new Error(result.fehler||'Unbekannter Fehler');
    // Bilder aus Formular hochladen
    await uploadBilderAusFormular(result.id);
    APP.selectedMeldungsart=null;
    toast(`Erfolg ${result.nr} ${status==='Entwurf'?'als Entwurf gespeichert':'eingereicht'}!`,'success');
    // Push an Redakteure/ÖA/Admin bei neuer Einreichung
    if (status === 'Eingereicht') {
      sendeRedaktionsPush(result.id, daten.titel||'Neue Meldung', { sportart: daten.sportartText, datum: daten.datum }).catch(()=>{});
    }
    // Auto-Profil: Wenn Athlet noch kein Profil hat, automatisch anlegen
    // athletText bereits oben deklariert
    if (athletText && status === 'Eingereicht') {
      erstelleProfilAusMeldungWennNoetig(athletText, daten.sportartText, result.id).catch(()=>{});
    }
    navigateTo('erfolg-detail',{currentErfolgId:result.id});
  } catch(e) {
    toast('Fehler: '+e.message,'danger');
    if(btn){btn.disabled=false;btn.textContent='📤 Einreichen';}
  }
}

async function speichereTeamerfolg(status) {
  const daten = leseDatenAusFormular('Teamerfolg');
  const teamText = document.getElementById('f-team-text')?.value?.trim()||'';
  const fehler = validiereFormular(daten,'Teamerfolg');
  if (fehler.length) {
    const el=document.getElementById('form-errors');
    if(el) el.innerHTML=`<div class="alert alert-danger"><span class="alert-icon">❌</span><ul>${fehler.map(f=>`<li>${esc(f)}</li>`).join('')}</ul></div>`;
    return;
  }
  const btn=document.querySelector('.card-footer .btn-primary');
  if(btn){btn.disabled=true;btn.textContent='Wird gespeichert...';}
  try {
    const beteiligte = APP._teamBeteiligte.map(b=>({
      schuelerId:null, anzeigename:b.anzeigename,
      rolle:b.rolle, einwilligungsstatus:'Nicht geprüft'
    }));
    const titelFinal = daten.titel || teamText || 'Teamerfolg';
    const result = await DB.erstelleErfolg({...daten,titel:titelFinal,status}, beteiligte);
    if (!result.ok) throw new Error(result.fehler||'Unbekannter Fehler');
    // Bilder aus Formular hochladen
    await uploadBilderAusFormular(result.id);
    APP._teamBeteiligte=[]; APP.selectedMeldungsart=null;
    toast(`Teamerfolg ${result.nr} ${status==='Entwurf'?'gespeichert':'eingereicht'}!`,'success');
    navigateTo('meine-meldungen');
  } catch(e) {
    toast('Fehler: '+e.message,'danger');
    if(btn){btn.disabled=false;btn.textContent='📤 Einreichen';}
  }
}

function renderSammelmeldungForm() {
  // Sportart-Optionen für Datalist
  const sportOptionen = SLZB_DB.sportarten.map(s=>`<option value="${esc(s.name)}">`).join('');
  return `<div class="page">
    ${formularKopf('Sammelmeldung','📊')}

    <!-- Modus-Wähler -->
    <div class="card mb-3" style="background:rgba(226,0,26,0.06);border-color:rgba(226,0,26,0.2)">
      <div class="card-body" style="padding:12px">
        <div style="font-size:.78rem;color:#888;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">Modus wählen</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="modus-einzel" class="btn btn-primary btn-sm" onclick="sammelModusWechsel('einzel')">🏅 Einzelne Meldungen</button>
          <button id="modus-mehrtitel" class="btn btn-ghost btn-sm" onclick="sammelModusWechsel('mehrtitel')">🏆 Mehrtitel-Athlet</button>
          <button id="modus-bilanz" class="btn btn-ghost btn-sm" onclick="sammelModusWechsel('bilanz')">🏟️ Veranstaltungs-Bilanz</button>
        </div>
        <div id="modus-hinweis" style="font-size:.78rem;color:#888;margin-top:6px">
          Einzelne Meldungen: Jede Zeile wird als separate Meldung eingereicht.
        </div>
      </div>
    </div>

    <!-- Tabs -->
    <div class="tabs mb-3" style="display:flex;gap:8px">
      <button class="tab-btn active" id="tab-raster" onclick="sammelTabWechsel('raster')">📋 Raster-Eingabe</button>
      <button class="tab-btn" id="tab-csv" onclick="sammelTabWechsel('csv')">📥 CSV-Import</button>
    </div>

    <!-- RASTER-TAB -->
    <div id="sammel-raster-panel">
      <div class="card mb-3">
        <div class="card-header" style="display:flex;align-items:center;justify-content:space-between">
          <h2>📋 Schnelleingabe</h2>
          <div style="display:flex;gap:8px">
            <button class="btn btn-ghost btn-sm" onclick="sammelRasterZeileHinzu()">+ Zeile</button>
            <button class="btn btn-ghost btn-sm" onclick="sammelRasterLeeren()">🗑️ Leeren</button>
          </div>
        </div>
        <div class="card-body" style="padding:0;overflow-x:auto">
          <datalist id="sammel-sportarten">${sportOptionen}</datalist>
          <table id="sammel-tabelle" style="width:100%;border-collapse:collapse;font-size:.85rem">
            <thead>
              <tr style="background:rgba(226,0,26,0.12);position:sticky;top:0;z-index:1">
                <th style="padding:8px 6px;text-align:left;white-space:nowrap;min-width:180px">Titel <span class="required">*</span></th>
                <th style="padding:8px 6px;text-align:left;white-space:nowrap;min-width:130px">Sportart <span class="required">*</span></th>
                <th style="padding:8px 6px;text-align:left;white-space:nowrap;min-width:120px">Datum <span class="required">*</span></th>
                <th style="padding:8px 6px;text-align:left;white-space:nowrap;min-width:120px">Wettbewerb</th>
                <th style="padding:8px 6px;text-align:left;white-space:nowrap;min-width:80px">Platz</th>
                <th style="padding:8px 6px;text-align:left;white-space:nowrap;min-width:80px">Medaille</th>
                <th style="padding:8px 6px;text-align:left;white-space:nowrap;min-width:120px">Athlet/Team</th>
                <th style="padding:8px 6px;text-align:left;white-space:nowrap;min-width:80px">Ebene</th>
                <th style="padding:8px 6px;text-align:left;white-space:nowrap;min-width:120px">Kurzinfo</th>
                <th style="padding:8px 4px;width:36px"></th>
              </tr>
            </thead>
            <tbody id="sammel-tbody"></tbody>
          </table>
        </div>
        <div class="card-footer" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" onclick="sammelRasterZeileHinzu()">+ Zeile hinzufügen</button>
          <span id="sammel-zaehler" class="text-xs text-muted">0 Zeilen</span>
          <div style="flex:1"></div>
          <div id="sammel-fehler" style="color:#E2001A;font-size:.8rem"></div>
          <button class="btn btn-outline btn-sm" onclick="sammelRasterVorschau()">👁️ Vorschau</button>
          <button class="btn btn-primary" onclick="sammelRasterEinreichen()">📤 Alle einreichen</button>
        </div>
      </div>

      <!-- Bilder für Sammelmeldung -->
      <div class="card mb-3">
        <div class="card-header" style="display:flex;align-items:center;justify-content:space-between">
          <h2>📷 Bilder <span class="text-muted text-sm">(optional – werden allen eingereichten Meldungen zugeordnet)</span></h2>
          <button class="btn btn-ghost btn-sm" onclick="addBildRow()">+ Bild hinzufügen</button>
        </div>
        <div class="card-body">
          <div class="alert alert-info"><span class="alert-icon">ℹ️</span>
            <span>Bilder werden nach dem Einreichen automatisch allen Meldungen dieser Sammlung zugeordnet. Urheber und Quelle sind Pflichtfelder.</span></div>
          <div id="bilder-liste"></div>
        </div>
      </div>
      <div id="sammel-vorschau"></div>
    </div>

    <!-- CSV-TAB -->
    <div id="sammel-csv-panel" style="display:none">
      <div class="card mb-3">
        <div class="card-header"><h2>📥 CSV-Import</h2></div>
        <div class="card-body">
          <div class="alert alert-info"><span class="alert-icon">ℹ️</span>
            <span>Pflichtfelder: Titel, Sportart, Datum. Unterstützt <strong>Excel (.xlsx)</strong> und CSV. Einfach Vorlage herunterladen, ausfüllen und hochladen.</span></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
            <button class="btn btn-primary btn-sm" onclick="PDF.downloadExcelVorlage()">📥 Excel-Vorlage (.xlsx) herunterladen</button>
            <button class="btn btn-ghost btn-sm" onclick="sammelCSVInRaster()">📋 In Raster übernehmen</button>
          </div>
          <div class="form-group mt-3"><label>CSV-Datei hochladen</label>
            <input type="file" id="import-file" accept=".csv,.xlsx" onchange="importDateiGewaehlt(this)"></div>
          <div id="import-preview"></div>
        </div>
      </div>
    </div>
  </div>`;
}

// ── Sammelmeldung Raster-Logik ────────────────────────────────
let _sammelZeilen = [];
let _sammelNaechsteId = 1;

// Aktueller Sammelmeldungs-Modus
window._sammelModus = 'einzel';

function sammelModusWechsel(modus) {
  window._sammelModus = modus;
  // Buttons aktualisieren
  ['einzel','mehrtitel','bilanz'].forEach(m => {
    const btn = document.getElementById('modus-' + m);
    if (!btn) return;
    btn.className = m === modus ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
  });
  // Hinweis aktualisieren
  const hinweise = {
    einzel:    'Einzelne Meldungen: Jede Zeile wird als separate Meldung eingereicht.',
    mehrtitel: 'Mehrtitel-Athlet: Alle Zeilen gehören zu einem Athleten – Athlet-Spalte = Name, Disziplin-Spalte = Disziplin.',
    bilanz:    'Veranstaltungs-Bilanz: Alle Zeilen werden als eine gemeinsame Meldung eingereicht (ein Poster).'
  };
  const el = document.getElementById('modus-hinweis');
  if (el) el.textContent = hinweise[modus] || '';

  // Einreichen-Button anpassen
  const btn = document.querySelector('#sammel-raster-panel .btn-primary');
  if (btn) {
    const labels = {
      einzel:    '📤 Alle einreichen',
      mehrtitel: '🏆 Als Mehrtitel-Athlet einreichen',
      bilanz:    '🏟️ Als Veranstaltungs-Bilanz einreichen'
    };
    btn.textContent = labels[modus] || '📤 Einreichen';
  }
}

function sammelTabWechsel(tab) {
  document.getElementById('sammel-raster-panel').style.display = tab==='raster' ? '' : 'none';
  document.getElementById('sammel-csv-panel').style.display   = tab==='csv'    ? '' : 'none';
  document.querySelectorAll('#tab-raster,#tab-csv').forEach(b=>{
    b.classList.toggle('active', b.id==='tab-'+tab);
  });
}

function sammelRasterZeileHinzu(daten={}) {
  const id = _sammelNaechsteId++;
  _sammelZeilen.push({id, ...daten});
  const tbody = document.getElementById('sammel-tbody');
  if (!tbody) return;
  const tr = document.createElement('tr');
  tr.id = `sammel-zeile-${id}`;
  tr.style.cssText = 'border-bottom:1px solid rgba(255,255,255,.06)';
  const medailleOpts = ['','Gold','Silber','Bronze'].map(m=>`<option value="${m}"${daten.medaille===m?'selected':''}>${m||'–'}</option>`).join('');
  const ebeneOpts = ['','Schulebene','Bezirk','Landesebene','Bundesebene','International'].map(e=>`<option value="${e}"${daten.ebene===e?'selected':''}>${e||'–'}</option>`).join('');
  tr.innerHTML = `
    <td style="padding:4px 6px"><input type="text" class="sammel-input" data-id="${id}" data-field="titel" value="${esc(daten.titel||'')}" placeholder="Titel" style="width:100%;min-width:170px"></td>
    <td style="padding:4px 6px"><input type="text" class="sammel-input" data-id="${id}" data-field="sportart" value="${esc(daten.sportart||'')}" list="sammel-sportarten" placeholder="Sportart" style="width:100%;min-width:120px"></td>
    <td style="padding:4px 6px"><input type="date" class="sammel-input" data-id="${id}" data-field="datum" value="${esc(daten.datum||'')}" style="width:100%;min-width:110px"></td>
    <td style="padding:4px 6px"><input type="text" class="sammel-input" data-id="${id}" data-field="wettbewerb" value="${esc(daten.wettbewerb||'')}" placeholder="Wettbewerb" style="width:100%;min-width:110px"></td>
    <td style="padding:4px 6px"><input type="number" class="sammel-input" data-id="${id}" data-field="platz" value="${daten.platz||''}" min="1" placeholder="1" style="width:60px"></td>
    <td style="padding:4px 6px"><select class="sammel-input" data-id="${id}" data-field="medaille" style="width:80px">${medailleOpts}</select></td>
    <td style="padding:4px 6px"><input type="text" class="sammel-input" data-id="${id}" data-field="athlet" value="${esc(daten.athlet||'')}" placeholder="Name/Team" style="width:100%;min-width:110px"></td>
    <td style="padding:4px 6px"><select class="sammel-input" data-id="${id}" data-field="ebene" style="width:100px">${ebeneOpts}</select></td>
    <td style="padding:4px 6px"><input type="text" class="sammel-input" data-id="${id}" data-field="kurzinfo" value="${esc(daten.kurzinfo||'')}" placeholder="Kurzinfo" style="width:100%;min-width:110px"></td>
    <td style="padding:4px;text-align:center"><button class="btn btn-ghost btn-sm" onclick="sammelZeileLoeschen(${id})" title="Zeile löschen" style="padding:2px 6px;color:#E2001A">✕</button></td>`;
  // Tab-Navigation zwischen Zeilen
  tr.querySelectorAll('input,select').forEach((el,i,arr)=>{
    el.addEventListener('keydown', ev=>{
      if (ev.key==='Tab' && !ev.shiftKey && i===arr.length-1) {
        ev.preventDefault(); sammelRasterZeileHinzu(); 
        setTimeout(()=>document.querySelector(`#sammel-zeile-${_sammelNaechsteId-1} input`)?.focus(),50);
      }
      if (ev.key==='Enter') { ev.preventDefault(); sammelRasterZeileHinzu(); setTimeout(()=>document.querySelector(`#sammel-zeile-${_sammelNaechsteId-1} input`)?.focus(),50); }
    });
    el.addEventListener('change', ()=>sammelZeileAktualisieren(id));
    el.addEventListener('input', ()=>sammelZeileAktualisieren(id));
  });
  tbody.appendChild(tr);
  sammelZaehlerAktualisieren();
  // Erste Zeile: Fokus auf Titel
  if (_sammelZeilen.length===1) tr.querySelector('input')?.focus();
}

function sammelZeileAktualisieren(id) {
  const tr = document.getElementById(`sammel-zeile-${id}`);
  if (!tr) return;
  const zeile = _sammelZeilen.find(z=>z.id===id);
  if (!zeile) return;
  tr.querySelectorAll('.sammel-input').forEach(el=>{
    zeile[el.dataset.field] = el.value;
  });
}

function sammelZeileLoeschen(id) {
  _sammelZeilen = _sammelZeilen.filter(z=>z.id!==id);
  document.getElementById(`sammel-zeile-${id}`)?.remove();
  sammelZaehlerAktualisieren();
}

function sammelRasterLeeren() {
  if (!confirm('Alle Zeilen löschen?')) return;
  _sammelZeilen = [];
  const tbody = document.getElementById('sammel-tbody');
  if (tbody) tbody.innerHTML = '';
  sammelZaehlerAktualisieren();
}

function sammelZaehlerAktualisieren() {
  const el = document.getElementById('sammel-zaehler');
  if (el) el.textContent = `${_sammelZeilen.length} Zeile(n)`;
}

function sammelRasterDatenLesen() {
  // Aktuelle Werte aus DOM lesen
  _sammelZeilen.forEach(z=>{
    const tr = document.getElementById(`sammel-zeile-${z.id}`);
    if (!tr) return;
    tr.querySelectorAll('.sammel-input').forEach(el=>{ z[el.dataset.field]=el.value; });
  });
  return _sammelZeilen;
}

function sammelRasterValidieren(zeilen) {
  const fehler = [];
  zeilen.forEach((z,i)=>{
    const nr = i+1;
    if (!z.titel?.trim()) fehler.push(`Zeile ${nr}: Titel fehlt`);
    if (!z.sportart?.trim()) fehler.push(`Zeile ${nr}: Sportart fehlt`);
    if (!z.datum) fehler.push(`Zeile ${nr}: Datum fehlt`);
    else {
      const d = new Date(z.datum);
      if (isNaN(d)) fehler.push(`Zeile ${nr}: Datum ungültig`);
      else if (d > new Date(Date.now()+365*24*60*60*1000)) fehler.push(`Zeile ${nr}: Datum > 1 Jahr in Zukunft`);
    }
    if (z.platz && (isNaN(z.platz)||Number(z.platz)<1)) fehler.push(`Zeile ${nr}: Platzierung muss ≥ 1 sein`);
  });
  return fehler;
}

function sammelRasterVorschau() {
  const zeilen = sammelRasterDatenLesen();
  const fehler = sammelRasterValidieren(zeilen);
  const vorschauEl = document.getElementById('sammel-vorschau');
  const fehlerEl = document.getElementById('sammel-fehler');
  if (!vorschauEl) return;

  if (fehler.length) {
    if (fehlerEl) fehlerEl.innerHTML = fehler.map(f=>`⚠️ ${esc(f)}`).join('<br>');
    vorschauEl.innerHTML = '';
    return;
  }
  if (fehlerEl) fehlerEl.innerHTML = '';

  const gueltig = zeilen.filter(z=>z.titel?.trim()&&z.sportart?.trim()&&z.datum);
  if (!gueltig.length) { vorschauEl.innerHTML = '<div class="alert alert-warning mt-2"><span class="alert-icon">⚠️</span><span>Keine gültigen Zeilen.</span></div>'; return; }

  vorschauEl.innerHTML = `<div class="card mt-3">
    <div class="card-header"><h2>👁️ Vorschau (${gueltig.length} Meldungen)</h2></div>
    <div class="table-wrap"><table>
      <thead><tr><th>#</th><th>Titel</th><th>Sportart</th><th>Datum</th><th>Wettbewerb</th><th>Platz</th><th>Athlet/Team</th><th>Status</th></tr></thead>
      <tbody>${gueltig.map((z,i)=>`<tr>
        <td class="text-xs text-muted">${i+1}</td>
        <td><strong>${esc(z.titel)}</strong></td>
        <td class="text-sm">${esc(z.sportart)}</td>
        <td class="text-sm">${z.datum?new Date(z.datum).toLocaleDateString('de-DE'):''}</td>
        <td class="text-sm">${esc(z.wettbewerb||'–')}</td>
        <td class="text-sm">${z.platz?`${z.platz}. Platz`+(z.medaille?` (${z.medaille})`:''):'–'}</td>
        <td class="text-sm">${esc(z.athlet||'–')}</td>
        <td><span class="badge badge-eingereicht">Eingereicht</span></td>
      </tr>`).join('')}
      </tbody>
    </table></div>
    <div class="card-footer">
      <button class="btn btn-primary" onclick="sammelRasterEinreichen()">📤 ${gueltig.length} Meldungen einreichen</button>
    </div>
  </div>`;
}

async function sammelRasterEinreichen() {
  const modus = window._sammelModus || 'einzel';

  // Modus-spezifische Einreich-Logik
  if (modus === 'mehrtitel') { await sammelEinreichenMehrtitel(); return; }
  if (modus === 'bilanz')    { await sammelEinreichenBilanz();    return; }

  // Standard: Einzelne Meldungen
  const zeilen = sammelRasterDatenLesen();
  const gueltig = zeilen.filter(z=>z.titel?.trim()&&z.sportart?.trim()&&z.datum);
  const fehler = sammelRasterValidieren(gueltig);
  const fehlerEl = document.getElementById('sammel-fehler');

  if (!gueltig.length) { toast('Keine gültigen Zeilen zum Einreichen','warning'); return; }
  if (fehler.length) {
    if (fehlerEl) fehlerEl.innerHTML = fehler.map(f=>`⚠️ ${esc(f)}`).join('<br>');
    return;
  }
  if (fehlerEl) fehlerEl.innerHTML = '';

  const btn = document.querySelector('#sammel-raster-panel .btn-primary');
  if (btn) { btn.disabled=true; btn.textContent='Wird gespeichert...'; }

  let ok=0, fehlgeschlagen=[], _sammelEingereichtIds=[];
  for (const z of gueltig) {
    try {
      const sp = SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===z.sportart.toLowerCase());
      const wb = SLZB_DB.wettbewerbe.find(w=>w.name.toLowerCase()===(z.wettbewerb||'').toLowerCase());
      const daten = {
        titel: z.titel.trim(),
        sportartId: sp?.id||null, sportartText: z.sportart.trim(),
        wettbewerbId: wb?.id||null, wettbewerbText: z.wettbewerb?.trim()||'',
        datum: z.datum,
        platzierung: z.platz ? Number(z.platz) : null,
        medaille: z.medaille||'keine',
        ebene: z.ebene||'',
        kurzinfo: z.kurzinfo?.trim()||'',
        meldungsart: 'Sammelmeldung',
        status: 'Eingereicht',
      };
      const beteiligte = z.athlet?.trim() ? [{
        schuelerId:null, anzeigename:z.athlet.trim(),
        rolle:'Athlet', einwilligungsstatus:'Nicht geprüft'
      }] : [];
      const result = await DB.erstelleErfolg(daten, beteiligte);
      if (result.ok) { ok++; _sammelEingereichtIds.push(result.id); }
      else fehlgeschlagen.push(`${z.titel}: ${result.fehler}`);
    } catch(e) {
      fehlgeschlagen.push(`${z.titel}: ${e.message}`);
    }
  }

  if (btn) { btn.disabled=false; btn.textContent='📤 Alle einreichen'; }

  if (ok>0) {
    toast(`${ok} Meldung(en) erfolgreich eingereicht!`,'success');
    // Eingereichte Zeilen aus Raster entfernen
    const eingereichtIds = gueltig.slice(0,ok).map(z=>z.id);
    eingereichtIds.forEach(id=>{ _sammelZeilen=_sammelZeilen.filter(z=>z.id!==id); document.getElementById(`sammel-zeile-${id}`)?.remove(); });
    sammelZaehlerAktualisieren();
    APP._erfolgeCache=null;
    // Bilder aus bilderBlock hochladen – für alle eingereichten Meldungen
    const bilderRows = document.querySelectorAll('[id^="bild-row-"]');
    if (bilderRows.length > 0 && _sammelEingereichtIds.length > 0) {
      toast('Bilder werden hochgeladen...','info');
      for (const erfolgId of _sammelEingereichtIds) {
        await uploadBilderAusFormular(erfolgId);
      }
    }
  }
  if (fehlgeschlagen.length) {
    const fehlerEl2 = document.getElementById('sammel-fehler');
    if (fehlerEl2) fehlerEl2.innerHTML = fehlgeschlagen.map(f=>`❌ ${esc(f)}`).join('<br>');
    toast(`${fehlgeschlagen.length} Meldung(en) fehlgeschlagen`,'danger');
  }
}

// CSV-Daten ins Raster übernehmen

// ── Sammelmeldung: Mehrtitel-Athlet-Modus ────────────────────
async function sammelEinreichenMehrtitel() {
  const zeilen = sammelRasterDatenLesen();
  const gueltig = zeilen.filter(z=>z.titel?.trim()&&z.sportart?.trim()&&z.datum);
  if (!gueltig.length) { toast('Keine gültigen Zeilen', 'warning'); return; }

  // Athleten gruppieren (nach Athlet-Spalte)
  const gruppen = {};
  for (const z of gueltig) {
    const key = (z.athlet||z.titel||'Unbekannt').trim();
    if (!gruppen[key]) gruppen[key] = [];
    gruppen[key].push(z);
  }

  let ok = 0, fehler = 0;
  for (const [athlet, zeilen] of Object.entries(gruppen)) {
    const erste = zeilen[0];
    const sp = SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===erste.sportart.toLowerCase());
    const medaille = zeilen.some(z=>z.platz==1)?'Gold':zeilen.some(z=>z.platz==2)?'Silber':zeilen.some(z=>z.platz==3)?'Bronze':'keine';
    const bestePlatz = Math.min(...zeilen.map(z=>z.platz||99).filter(p=>p<99));

    // Jede Disziplin als eigene Meldung
    for (const z of zeilen) {
      const m = z.medaille || (z.platz==1?'Gold':z.platz==2?'Silber':z.platz==3?'Bronze':'keine');
      const res = await DB.erstelleErfolg({
        meldungsart: 'Einzelerfolg',
        titel: z.titel.trim(),
        sportartId: sp?.id||null, sportartText: erste.sportart.trim(),
        wettbewerbText: z.wettbewerb?.trim()||'',
        datum: z.datum, ebene: z.ebene||'',
        platzierung: z.platz ? Number(z.platz) : null,
        medaille: m, kurzinfo: z.kurzinfo?.trim()||'',
        status: 'Eingereicht',
      }, [{schuelerId:null, anzeigename:athlet, rolle:'Athlet', einwilligungsstatus:'Nicht geprüft'}]);
      if (res?.ok) ok++; else fehler++;
    }
  }
  toast(`✅ ${ok} Titel eingereicht${fehler?' ('+fehler+' Fehler)':''}`, ok?'success':'warning');
  if (ok) navigateTo('meine-meldungen');
}

// ── Sammelmeldung: Veranstaltungs-Bilanz-Modus ───────────────
async function sammelEinreichenBilanz() {
  const zeilen = sammelRasterDatenLesen();
  const gueltig = zeilen.filter(z=>z.titel?.trim()&&z.sportart?.trim()&&z.datum);
  if (!gueltig.length) { toast('Keine gültigen Zeilen', 'warning'); return; }

  const erste = gueltig[0];
  const sp = SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===erste.sportart.toLowerCase());

  // Gesamttitel aus Wettbewerb oder erstem Titel
  const wettbewerb = erste.wettbewerb?.trim() || erste.titel.trim();
  const gesamtTitel = `${sp?.name||erste.sportart} bei: ${wettbewerb}`;

  // Alle Erfolge als Text
  const erfolgListe = gueltig.map(z =>
    `${z.athlet||'–'}: ${z.platz?z.platz+'. Platz – ':''}${z.titel}${z.kurzinfo?' ('+z.kurzinfo+')':''}`
  ).join('\n');

  // Beteiligte (eindeutige Athleten)
  const athleten = [...new Set(gueltig.map(z=>z.athlet?.trim()).filter(Boolean))];
  const beteiligte = athleten.map(n=>({schuelerId:null, anzeigename:n, rolle:'Athlet', einwilligungsstatus:'Nicht geprüft'}));

  const bestePlatz = Math.min(...gueltig.map(z=>z.platz||99).filter(p=>p<99));
  const medaille = bestePlatz===1?'Gold':bestePlatz===2?'Silber':bestePlatz===3?'Bronze':'keine';

  const res = await DB.erstelleErfolg({
    meldungsart: 'Teamerfolg',
    titel: gesamtTitel,
    sportartId: sp?.id||null, sportartText: erste.sportart.trim(),
    wettbewerbText: wettbewerb,
    datum: erste.datum, ebene: erste.ebene||'',
    platzierung: bestePlatz < 99 ? bestePlatz : null,
    medaille, ergebnisText: erfolgListe,
    status: 'Eingereicht',
  }, beteiligte);

  if (res?.ok) {
    toast('✅ Veranstaltungs-Bilanz eingereicht!', 'success');
    navigateTo('meine-meldungen');
  } else {
    toast('❌ Fehler: ' + (res?.fehler||'Unbekannt'), 'danger');
  }
}

async function sammelCSVInRaster() {
  const input = document.getElementById('import-file');
  if (!input?.files?.length) { toast('Bitte zuerst CSV-Datei auswählen','warning'); return; }
  try {
    const zeilen = await PDF.leseCSVFlexibel(input.files[0]);
    if (!zeilen.length) { toast('Keine Daten gefunden','warning'); return; }
    sammelTabWechsel('raster');
    zeilen.forEach(z=>{
      // Datum: DD.MM.YYYY → YYYY-MM-DD für input[type=date]
      const rawDatum = z.datum||z.Datum||z['Datum']||z.date||'';
      let datumISO = rawDatum;
      if (rawDatum && rawDatum.includes('.')) {
        const [d,m,y] = rawDatum.split('.');
        if (d&&m&&y) datumISO = `${y.trim()}-${m.trim().padStart(2,'0')}-${d.trim().padStart(2,'0')}`;
      }
      // Athlet: verschiedene Spaltennamen abfangen
      const athlet = z['Athlet/Team']||z['athlet/team']||z.athlet||z.Athlet||z['Athlet']||z.name||z.Name||'';
      sammelRasterZeileHinzu({
        titel:     z.titel||z.Titel||z['Titel']||z.title||'',
        sportart:  z.sportart||z.Sportart||z['Sportart']||z.sport||'',
        datum:     datumISO,
        wettbewerb:z.wettbewerb||z.Wettbewerb||z['Wettbewerb']||z.competition||'',
        platz:     z.platz||z.Platz||z['Platz']||z.placement||'',
        medaille:  z.medaille||z.Medaille||z['Medaille']||z.medal||'',
        athlet,
        ebene:     z.ebene||z.Ebene||z['Ebene']||z.level||'',
        kurzinfo:  z.kurzinfo||z.Kurzinfo||z['Kurzinfo']||z.info||'',
      });
    });
    toast(`${zeilen.length} Zeilen ins Raster übernommen`,'success');
  } catch(e) { toast('Fehler: '+e.message,'danger'); }
}


// Auto-Fill: Sportart aus Profil wenn Athlet-Name eingegeben
let _autoFillTimer = null;
async function fuelleAthletAusProfil(name) {
  clearTimeout(_autoFillTimer);
  if (!name || name.length < 3) return;
  _autoFillTimer = setTimeout(async () => {
    try {
      const profile = await ladeAthletenProfile(name);
      if (!profile.length) return;
      // Bestes Match: exakter Name bevorzugt
      const profil = profile.find(p => p.name.toLowerCase() === name.toLowerCase()) || profile[0];
      // Sportart vorausfüllen wenn noch leer
      const sportartEl = document.getElementById('f-sportart-text');
      if (sportartEl && !sportartEl.value && profil.sportart) {
        sportartEl.value = profil.sportart;
      }
      // Profil-ID für spätere Verknüpfung merken
      window._letzteProfilId = profil.id;
      // Visueller Hinweis
      const athletEl = document.getElementById('f-schueler-text');
      if (athletEl) {
        const hint = athletEl.closest('.form-group')?.querySelector('.field-hint');
        if (hint) {
          hint.innerHTML = `<span style="color:#4caf50">✅ Profil gefunden: ${esc(profil.name)}${profil.sportart?' · '+esc(profil.sportart):''}</span>`;
        }
      }
    } catch(e) { window._letzteProfilId = null; }
  }, 600);
}

async function renderMeineMeldungen() {
  const r = Auth.rolle();
  const filter = r==='admin' ? {} : { melderId: Auth.id() };
  const meldungen = await ladeErfolge();
  const gefiltert = r==='admin' ? meldungen : meldungen.filter(e=>e.melderId===Auth.id());
  const istTrainer = ['trainer','mitarbeiter','schueler'].includes(r);
  return `<div class="page">
    <div class="page-header">
      <h1>📋 Meine Meldungen</h1>
      <p>${gefiltert.length} Meldung(en)
        ${istTrainer ? ' · <span style="font-size:.8rem;color:var(--slzb-text-muted)">Klicke auf eine Meldung für Details</span>' : ''}
      </p>
    </div>
    ${istTrainer && gefiltert.filter(e=>e.status==='Rückfrage an Melder').length > 0 ? `
      <div class="alert alert-warning mb-3">
        <span class="alert-icon">💬</span>
        <span><strong>${gefiltert.filter(e=>e.status==='Rückfrage an Melder').length} Rückfrage(n)</strong> warten auf deine Antwort</span>
      </div>` : ''}
    <div class="card"><div class="table-wrap mobile-cards"><table>
      <thead><tr><th>Nr.</th><th>Titel</th><th>Sportart</th><th>Datum</th><th>Status</th><th></th></tr></thead>
      <tbody>${gefiltert.length===0?'<tr><td colspan="8" class="text-center text-muted" style="padding:30px">Keine Meldungen.</td></tr>':
        gefiltert.map(e=>`<tr class="clickable" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})"
          data-sportart="${esc(e.sportartText||'')}"
          style="border-left:4px solid ${sportartFarbe(e.sportartText)}">
          <td class="text-xs text-muted">${esc(e.erfolgNr||'–')}</td>
          <td><strong>${esc(e.titel)}</strong></td>
          <td class="text-sm">${esc(e.meldungsart)}</td>
          <td class="text-sm">${esc(e.sportartText||'–')}</td>
          <td class="text-sm">${fmt(e.datum)}</td>
          <td>${istTrainer ? statusBadgeTrainer(e.status) : statusBadge(e.status)}</td>
          <td class="text-sm text-muted">${fmtDT(e.eingangsdatum)}</td>
          <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">→</button></td>
        </tr>`).join('')}
      </tbody>
    </table></div></div>
  </div>`;
}

// ── Rückfragen ───────────────────────────────────────────────
async function renderRueckfragen() {
  const uid = Auth.id(); const r = Auth.rolle();
  const alle = await ladeErfolge();
  const rueck = alle.filter(e=>
    e.status==='Rückfrage an Melder'&&(e.melderId===uid||r==='admin'));
  return `<div class="page">
    <div class="page-header"><h1>💬 Rückfragen</h1><p>${rueck.length} offene Rückfrage(n).</p></div>
    ${rueck.length===0?'<div class="alert alert-success"><span class="alert-icon">✅</span><span>Keine offenen Rückfragen.</span></div>':
      rueck.map(e=>{
        const letzterKommentar=[...e.protokoll].reverse().find(p=>p.kommentar);
        return`<div class="card mb-3">
          <div class="card-header">
            <div><strong>${esc(e.titel)}</strong><br><span class="text-xs text-muted">${esc(e.erfolgNr||e.id)}</span></div>
            ${statusBadge(e.status)}
          </div>
          <div class="card-body">
            ${letzterKommentar?`<div class="alert alert-warning"><span class="alert-icon">💬</span>
              <span><strong>Rückfrage:</strong> ${esc(letzterKommentar.kommentar)}</span></div>`:''}
            <div class="form-group"><label>Ihre Antwort</label>
              <textarea id="antwort-${e.id}" rows="3" placeholder="Bitte ergänzen Sie..."></textarea></div>
          </div>
          <div class="card-footer">
            <button class="btn btn-ghost btn-sm" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">Detail</button>
            <button class="btn btn-primary btn-sm" onclick="antworteSenden('${e.id}')">Antwort senden</button>
          </div>
        </div>`;}).join('')}
  </div>`;
}

// ── Redaktionsübersicht ──────────────────────────────────────

// ── Batch-Freigabe ────────────────────────────────────────────────
function batchSelectAll(checkbox, gruppeId) {
  document.querySelectorAll(`.batch-${gruppeId}`).forEach(cb => {
    cb.checked = checkbox.checked;
  });
}

async function batchFreigeben(event) {
  event.stopPropagation();
  const checked = [...document.querySelectorAll('.batch-eingereicht:checked')];
  if (!checked.length) { toast('Bitte Meldungen auswählen', 'warning'); return; }

  const ok = await slzbConfirm(
    `${checked.length} Meldung(en) freigeben?`,
    { titel: 'Batch-Freigabe', icon: '✅', bestaetigenText: 'Alle freigeben', typ: 'default' }
  );
  if (!ok) return;

  let erfolg = 0;
  for (const cb of checked) {
    try {
      await DB.statusWechsel(cb.value, 'Freigegeben', 'Batch-Freigabe');
      erfolg++;
    } catch(e) { console.warn('Batch-Fehler:', e.message); }
  }

  toast(`✅ ${erfolg} von ${checked.length} Meldungen freigegeben`, 'success');
  APP._erfolgeCache = null;
  navigateTo('redaktion');
}


function redaktionFilter(sportart) {
  // Alle Kanban-Karten und Tabellenzeilen filtern
  document.querySelectorAll('.kanban-karte, tbody tr').forEach(el => {
    if (!sportart) {
      el.style.display = '';
    } else {
      const text = el.textContent.toLowerCase();
      el.style.display = text.includes(sportart.toLowerCase()) ? '' : 'none';
    }
  });
  // Aktiven Filter-Button markieren
  document.querySelectorAll('[onclick^="redaktionFilter"]').forEach(btn => {
    btn.style.background = '';
    btn.style.borderColor = '';
  });
  const aktiv = document.querySelector(`[onclick="redaktionFilter('${sportart}')"]`) ||
                document.getElementById('rf-alle');
  if (aktiv) { aktiv.style.background = 'rgba(0,51,102,.15)'; aktiv.style.borderColor = '#003366'; }
}

async function renderRedaktion() {
  const alle = await ladeErfolge();
  const gruppen = [
    {id:'eingereicht',  label:'Neu eingegangen',  status:['Eingereicht'],                          icon:'📥', farbe:'#0B63CE'},
    {id:'unvollstaendig',label:'Unvollständig',   status:['Unvollständig'],                        icon:'⚠️', farbe:'#E07000'},
    {id:'dublette',     label:'Dublettenverdacht', status:['Dublettenverdacht'],                    icon:'🔄', farbe:'#E07000'},
    {id:'einwilligung', label:'Einwilligung',      status:['Einwilligungsprüfung'],                 icon:'🔒', farbe:'#8A9BB0'},
    {id:'redaktion',    label:'In Redaktion',      status:['Redaktion','Datenprüfung'],             icon:'✏️', farbe:'#003366'},
    {id:'freigabe',     label:'Freigabe ÖA',       status:['Freigabe Öffentlichkeitsarbeit'],       icon:'📢', farbe:'#C9A227'},
  ];
  const gesamt = gruppen.reduce((s,g) => s + alle.filter(e=>g.status.includes(e.status)).length, 0);

  return `<div class="page">
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
      <div>
        <h1>✏️ Redaktionsübersicht</h1>
        <p class="text-muted">${gesamt} Meldung(en) in Bearbeitung · <span style="font-size:.8rem;color:#888">Drag & Drop zum Verschieben</span></p>
      <!-- Schnellfilter -->
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
        <button class="btn btn-ghost btn-sm" onclick="redaktionFilter('')" id="rf-alle" style="font-size:.75rem;background:rgba(0,51,102,.1);border-color:#003366">Alle</button>
        ${[...new Set(alle.map(e=>e.sportart).filter(Boolean))].slice(0,6).map(s =>
          `<button class="btn btn-ghost btn-sm" onclick="redaktionFilter('${esc(s)}')" style="font-size:.75rem">${esc(s)}</button>`
        ).join('')}
      </div>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-success btn-sm" onclick="batchFreigeben(event)" title="Ausgewählte Meldungen freigeben">
          ✅ Auswahl freigeben
        </button>
        <button class="btn btn-ghost btn-sm" onclick="ladeErfolge(true).then(()=>navigateTo('redaktion'))">↻ Aktualisieren</button>
      </div>
    </div>

    <!-- Drag & Drop Kanban -->
    <div id="kanban-board" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;margin-bottom:24px">
      ${gruppen.map(g => {
        const items = alle.filter(e => g.status.includes(e.status));
        return `<div
          class="kanban-spalte"
          data-gruppe="${g.id}"
          data-ziel-status="${g.status[0]}"
          style="border:1px solid var(--slzb-border);border-radius:10px;overflow:hidden;
            border-top:3px solid ${g.farbe};min-height:120px;transition:background .2s,box-shadow .2s"
          ondragover="kanbanDragOver(event,this)"
          ondragleave="kanbanDragLeave(this)"
          ondrop="kanbanDrop(event,this,'${g.status[0]}')">

          <!-- Spalten-Header -->
          <div style="padding:10px 14px;background:var(--slzb-bg-secondary);
            display:flex;justify-content:space-between;align-items:center;
            border-bottom:1px solid var(--slzb-border)">
            <span style="font-weight:700;font-size:.85rem">${g.icon} ${esc(g.label)}</span>
            <span style="background:${g.farbe};color:#fff;border-radius:12px;
              padding:2px 9px;font-size:.72rem;font-weight:700">${items.length}</span>
          </div>

          <!-- Karten -->
          <div class="kanban-karten" style="padding:8px;min-height:60px">
            ${items.length === 0
              ? `<div class="kanban-leer" style="padding:12px;color:#888;font-size:.78rem;
                  text-align:center;font-style:italic;border:2px dashed var(--slzb-border);
                  border-radius:8px;margin:4px">Hierher ziehen</div>`
              : items.map(e => `
                <div
                  class="kanban-karte"
                  draggable="true"
                  data-id="${e.id}"
                  data-status="${esc(e.status)}"
                  data-titel="${esc(e.titel||'')}"
                  style="background:var(--slzb-bg);border:1px solid var(--slzb-border);
                    border-radius:8px;padding:10px 12px;margin-bottom:8px;cursor:grab;
                    transition:transform .15s,box-shadow .15s,opacity .15s;user-select:none"
                  ondragstart="kanbanDragStart(event,this)"
                  ondragend="kanbanDragEnd(this)"
                  onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">
                  <div style="font-weight:600;font-size:.83rem;white-space:nowrap;
                    overflow:hidden;text-overflow:ellipsis;margin-bottom:3px">
                    ${esc(e.titel||'–')}
                  </div>
                  <div style="font-size:.72rem;color:#888">
                    ${esc(e.sportart||'–')} · ${fmt(e.datum)}
                  </div>
                  ${e.athletenName ? `<div style="font-size:.72rem;color:#888">${esc(e.athletenName)}</div>` : ''}
                  <div style="margin-top:6px;display:flex;gap:4px;flex-wrap:wrap">
                    ${e.bilder?.length ? `<span style="font-size:.65rem;background:rgba(11,99,206,.15);color:#0B63CE;padding:1px 6px;border-radius:8px">📷 ${e.bilder.length}</span>` : ''}
                    <span style="font-size:.65rem;background:var(--slzb-bg-secondary);color:#888;padding:1px 6px;border-radius:8px">${esc(e.erfolgNr||'–')}</span>
                  </div>
                </div>`).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>

    <!-- Detailliste -->
    ${gruppen.map(g=>{
      const items=alle.filter(e=>g.status.includes(e.status));
      if(!items.length) return '';
      return`<div class="card mb-3">
        <div class="card-header">
          <h2>${g.icon} ${esc(g.label)}</h2>
          <span class="badge badge-info">${items.length}</span>
        </div>
        <div class="table-wrap mobile-cards"><table>
          <thead><tr><th>Nr.</th><th>Titel</th><th>Sportart</th><th>Datum</th><th>Athlet</th><th>Aktionen</th></tr></thead>
          <tbody>${items.map(e=>`<tr style="cursor:pointer" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">
            <td data-label="Nr." class="text-sm text-muted">${esc(e.erfolgNr||'–')}</td>
            <td data-label="Titel"><strong>${esc(e.titel||'–')}</strong></td>
            <td data-label="Sportart" class="text-sm">${esc(e.sportart||'–')}</td>
            <td data-label="Datum" class="text-sm">${fmt(e.datum)}</td>
            <td data-label="Athlet" class="text-sm">${esc(e.athletenName||'–')}</td>
            <td onclick="event.stopPropagation()" style="white-space:nowrap">
              <input type="checkbox" class="batch-cb batch-redaktion" value="${e.id}"
                style="width:16px;height:16px;accent-color:#003366;margin-right:6px;vertical-align:middle"
                onclick="event.stopPropagation()">
              <button class="btn btn-primary btn-sm" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">Prüfen →</button>
            </td>
          </tr>`).join('')}
          </tbody>
        </table></div>
      </div>`;
    }).join('')}
  </div>`;
}
async function renderArchiv() {
  const alle = await ladeErfolge();
  return `<div class="page">
    <div class="page-header"><h1>🗄️ Archiv</h1><p>${alle.length} Meldungen gesamt.</p></div>
    <div class="card mb-3"><div class="card-body">
      <div class="form-row cols-4">
        <div class="form-group"><label>Suche</label>
          <input type="text" id="archiv-suche" placeholder="Titel..." oninput="filterArchiv()"></div>
        <div class="form-group"><label>Sportart</label>
          <select id="archiv-sportart" onchange="filterArchiv()"><option value="">Alle</option>
            ${SLZB_DB.sportarten.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Status</label>
          <select id="archiv-status" onchange="filterArchiv()"><option value="">Alle</option>
            ${['Entwurf','Unvollständig','Eingereicht','Redaktion','Freigegeben','Veröffentlicht','Archiviert'].map(s=>`<option>${s}</option>`).join('')}</select></div>
        <div class="form-group"><label>Ebene</label>
          <select id="archiv-ebene" onchange="filterArchiv()"><option value="">Alle</option>
            ${['Schulebene','Bezirk','Landesebene','Bundesebene','International'].map(e=>`<option>${e}</option>`).join('')}</select></div>
      </div>
    </div></div>
    <div class="card" id="archiv-tabelle">${renderArchivTabelle(SLZB_DB.erfolge)}</div>
  </div>`;
}
function renderArchivTabelle(items) {
  return `<div class="table-wrap"><table>
    <thead><tr><th>Nr.</th><th>Titel</th><th>Art</th><th>Sportart</th><th>Datum</th><th>Ebene</th><th>Platz</th><th>Status</th><th></th></tr></thead>
    <tbody>${items.length===0?'<tr><td colspan="9" class="text-center text-muted" style="padding:30px">Keine Ergebnisse.</td></tr>':
      items.map(e=>{const sp=SLZB_DB.getSportart(e.sportartId);
        return`<tr class="clickable" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">
          <td class="text-xs text-muted">${esc(e.erfolgNr||'–')}</td>
          <td><strong>${esc(e.titel)}</strong></td>
          <td class="text-sm">${esc(e.meldungsart)}</td>
          <td class="text-sm">${esc(sp?.name||'–')}</td>
          <td class="text-sm">${fmt(e.datum)}</td>
          <td>${ebeneBadge(e.ebene)}</td>
          <td class="text-sm">${e.platzierung||'–'}${e.medaille&&e.medaille!=='keine'?' '+medailleBadge(e.medaille):''}</td>
          <td>${statusBadge(e.status)}</td>
          <td><button class="btn btn-ghost btn-sm">→</button></td>
        </tr>`;}).join('')}
    </tbody>
  </table></div>`;
}

// ── Interaktionen ────────────────────────────────────────────
function switchTab(id) {
  document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  const panel=document.getElementById('tab-'+id); if(panel) panel.classList.add('active');
  document.querySelectorAll('.tab-btn').forEach(b=>{
    if(b.getAttribute('onclick')?.includes(`'${id}'`)) b.classList.add('active');
  });
  // Autosave starten wenn Bearbeiten-Tab geöffnet wird
  if (id === 'bearbeiten' && typeof initAutosave === 'function') {
    setTimeout(initAutosave, 100);
  }
  // Zeichen-Zähler und Validierung initialisieren
  if (typeof initZeichenZaehler === 'function') setTimeout(initZeichenZaehler, 100);
  if (typeof initFormValidierung === 'function') setTimeout(initFormValidierung, 100);
}


function removeSchuelerVonTeam(id) {
  APP._teamBeteiligte=APP._teamBeteiligte.filter(b=>b.schuelerId!==id);
  renderTeamBeteiligteUI();
}
function renderTeamBeteiligteUI() {
  const c=document.getElementById('team-beteiligte-liste'); if(!c) return;
  if(!APP._teamBeteiligte.length){c.innerHTML='<p class="text-muted text-sm">Noch keine Beteiligten.</p>';return;}
  const hatFehlende=APP._teamBeteiligte.some(b=>{const s=SLZB_DB.getSchueler(b.schuelerId);return !s?.ew?.foto||s?.ewWiderruf;});
  c.innerHTML=`<div class="schueler-chips">
    ${APP._teamBeteiligte.map(b=>{
      const s=SLZB_DB.getSchueler(b.schuelerId);
      const ok=s?.ew?.foto&&!s?.ewWiderruf;
      return`<div class="schueler-chip">
        <span>${esc(s?.anzeigename||b.schuelerId)}</span>
        <span class="text-xs text-muted">(${esc(b.rolle)})</span>
        <span class="chip-status">${ok?'✅':'⚠️'}</span>
        <span class="chip-remove" onclick="removeSchuelerVonTeam('${b.schuelerId}')">✕</span>
      </div>`;}).join('')}
    </div>
    ${hatFehlende?'<div class="alert alert-warning mt-2"><span class="alert-icon">⚠️</span><span>Mindestens eine Person hat keine Fotofreigabe. Teamfotos dürfen nicht verwendet werden.</span></div>':''}`;
}

function addBildRow() {
  const id=++APP._bildZaehler;
  const c=document.getElementById('bilder-liste'); if(!c) return;
  const div=document.createElement('div');
  div.id=`bild-row-${id}`; div.className='card mb-2'; div.style.padding='14px';
  div.innerHTML=`<div class="flex items-center gap-2 mb-2">
    <strong class="text-sm">Bild ${id}</strong>
    <span id="bild-info-${id}" style="font-size:.75rem;color:var(--slzb-text-muted)"></span>
    <button class="btn btn-ghost btn-sm" onclick="document.getElementById('bild-row-${id}').remove()">✕</button>
  </div>
  <div id="bild-preview-${id}" style="display:none;margin-bottom:10px">
    <img style="max-height:120px;max-width:100%;border-radius:6px;object-fit:contain;background:#f0f0f0" alt="Vorschau">
  </div>
  <div class="form-row cols-3">
    <div class="form-group">
      <label>Datei <span style="font-size:.72rem;color:var(--slzb-text-muted)">(max. 10 MB)</span></label>
      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif"
        id="bild-file-${id}"
        onchange="bildDateiGewaehlt(this, ${id})">
      <div id="bild-fehler-${id}" style="color:#E2001A;font-size:.75rem;margin-top:3px;display:none"></div>
    </div>
    <div class="form-group"><label>Urheber / Fotograf <span class="required">*</span></label>
      <input type="text" id="bild-urheber-${id}" placeholder="Name des Fotografen"></div>
    <div class="form-group"><label>Quelle</label>
      <input type="text" id="bild-quelle-${id}" placeholder="z.B. SLZB-Archiv" value="SLZB-Archiv"></div>
  </div>
  <div class="form-row cols-2">
    <div class="form-group"><label>Bildunterschrift</label><input type="text" id="bild-caption-${id}"></div>
    <div class="form-group"><label>Alternativtext</label><input type="text" id="bild-alt-${id}"></div>
  </div>`;
  c.appendChild(div);
}

// Datei-Validierung bei Auswahl
function bildDateiGewaehlt(input, id) {
  const fehlerEl = document.getElementById(`bild-fehler-${id}`);
  const infoEl   = document.getElementById(`bild-info-${id}`);
  const prevEl   = document.getElementById(`bild-preview-${id}`);
  if (!input.files?.length) return;
  const datei = input.files[0];

  // Format prüfen
  const erlaubteTypen = ['image/jpeg','image/png','image/webp','image/gif'];
  if (!erlaubteTypen.includes(datei.type)) {
    fehlerEl.textContent = `❌ Ungültiges Format: ${datei.type || 'unbekannt'}. Erlaubt: JPG, PNG, WebP, GIF`;
    fehlerEl.style.display = 'block';
    input.value = '';
    if (prevEl) prevEl.style.display = 'none';
    return;
  }

  // Größe prüfen
  const maxMB = 10;
  if (datei.size > maxMB * 1024 * 1024) {
    const istMB = (datei.size / 1024 / 1024).toFixed(1);
    fehlerEl.textContent = `❌ Datei zu groß: ${istMB} MB (max. ${maxMB} MB)`;
    fehlerEl.style.display = 'block';
    input.value = '';
    if (prevEl) prevEl.style.display = 'none';
    return;
  }

  // Alles OK
  fehlerEl.style.display = 'none';
  const kb = datei.size < 1024*1024
    ? Math.round(datei.size/1024) + ' KB'
    : (datei.size/1024/1024).toFixed(1) + ' MB';
  if (infoEl) infoEl.textContent = `✓ ${datei.name} (${kb})`;

  // Vorschau
  if (prevEl) {
    const reader = new FileReader();
    reader.onload = e => {
      const img = prevEl.querySelector('img');
      if (img) { img.src = e.target.result; prevEl.style.display = 'block'; }
    };
    reader.readAsDataURL(datei);
  }
}

function leseDatenAusFormular(meldungsart) {
  const sportartText=document.getElementById('f-sportart-text')?.value?.trim()||'';
  const wettbewerbText=document.getElementById('f-wettbewerb-text')?.value?.trim()||'';
  const sp=SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===sportartText.toLowerCase());
  const wb=SLZB_DB.wettbewerbe.find(w=>w.name.toLowerCase()===wettbewerbText.toLowerCase());
  return {
    titel:           document.getElementById('f-titel')?.value?.trim()||'',
    sportartId:      sp?.id||null, sportartText,
    disziplin:       document.getElementById('f-disziplin')?.value||'',
    wettbewerbId:    wb?.id||null,
    wettbewerbText,
    datum:           document.getElementById('f-datum')?.value||null,
    datumBis:        document.getElementById('f-datum-bis')?.value||null,
    ort:             document.getElementById('f-ort')?.value||'',
    ebene:           document.getElementById('f-ebene')?.value||'',
    platzierung:     document.getElementById('f-platzierung')?.value?Number(document.getElementById('f-platzierung').value):null,
    medaille:        document.getElementById('f-medaille')?.value||'keine',
    ergebnisWert:    document.getElementById('f-ergebnis-wert')?.value?Number(document.getElementById('f-ergebnis-wert').value):null,
    ergebnisEinheit: document.getElementById('f-ergebnis-einheit')?.value||'',
    ergebnisText:    document.getElementById('f-ergebnis-text')?.value||'',
    kurzinfo:        document.getElementById('f-kurzinfo')?.value||'',
    quelleUrl:       document.getElementById('f-quelle')?.value||'',
    videoUrl:        document.getElementById('f-video-url')?.value?.trim()||null,
    meldungsart,
  };
}


// ══════════════════════════════════════════════════════════════
// EINHEITLICHES VALIDIERUNGSSCHEMA
// Wird sowohl im Frontend als auch als Referenz für Backend genutzt
// ══════════════════════════════════════════════════════════════

const VALIDIERUNGSREGELN = {
  einzelerfolg: {
    titel:       { pflicht: true,  min: 3,   max: 200, label: 'Titel' },
    sportartText:{ pflicht: true,  min: 2,   max: 50,  label: 'Sportart' },
    datum:       { pflicht: true,  typ: 'datum', label: 'Datum' },
    athletText:  { pflicht: true,  min: 2,   max: 100, label: 'Athlet/Team',
                   hinweis: 'Name des Athleten oder Teams' },
    platzierung: { pflicht: false, min: 1,   max: 999, typ: 'zahl', label: 'Platzierung' },
    medaille:    { pflicht: false, werte: ['Gold','Silber','Bronze','keine'], label: 'Medaille' },
  },
  teamerfolg: {
    titel:       { pflicht: true,  min: 3,   max: 200, label: 'Titel' },
    sportartText:{ pflicht: true,  min: 2,   max: 50,  label: 'Sportart' },
    datum:       { pflicht: true,  typ: 'datum', label: 'Datum' },
    teamName:    { pflicht: true,  min: 2,   max: 100, label: 'Team/Mannschaft' },
  },
  athletenProfil: {
    vorname:     { pflicht: true,  min: 1,   max: 50,  label: 'Vorname' },
    nachname:    { pflicht: true,  min: 1,   max: 50,  label: 'Nachname' },
    sportart:    { pflicht: false, min: 2,   max: 50,  label: 'Sportart' },
  },
}

// ── Schema-Erweiterungen für alle Formulare ──────────────────────
// Modular: bestehende Regeln bleiben unverändert

Object.assign(VALIDIERUNGSREGELN, {

  // Minimalmeldung: nur Kurzinfo + Sportart + Datum Pflicht, Titel optional (wird auto-generiert)
  minimalmeldung: {
    kurzinfo:    { pflicht: true,  min: 5,   max: 500, label: 'Kurzinfo' },
    sportartText:{ pflicht: true,  min: 2,   max: 50,  label: 'Sportart' },
    datum:       { pflicht: true,  typ: 'datum', label: 'Datum' },
    titel:       { pflicht: false, min: 0,   max: 200, label: 'Titel' },
  },

  athletenProfil: {
    vorname:  { pflicht: true,  min: 1, max: 50,  label: 'Vorname' },
    nachname: { pflicht: true,  min: 1, max: 50,  label: 'Nachname' },
    sportart: { pflicht: false, min: 2, max: 50,  label: 'Sportart' },
    klasse:   { pflicht: false, min: 1, max: 20,  label: 'Klasse' },
    kader:    { pflicht: false, min: 2, max: 100, label: 'Kader' },
  },

  veranstaltung: {
    veranstaltung: { pflicht: true,  min: 3, max: 100, label: 'Veranstaltungsname' },
    sportart:      { pflicht: false, min: 2, max: 50,  label: 'Sportart' },
    ort:           { pflicht: false, min: 2, max: 100, label: 'Ort' },
  },

  ergebnisUpdate: {
    athlet:      { pflicht: true,  label: 'Athlet' },
    platzierung: { pflicht: true,  min: 1, max: 999, typ: 'zahl', label: 'Platzierung' },
    wettbewerb:  { pflicht: true,  min: 3, max: 100, label: 'Wettbewerb' },
    disziplin:   { pflicht: false, min: 1, max: 50,  label: 'Disziplin' },
  },

  schnellMeldung: {
    wettbewerb:  { pflicht: true,  min: 3, max: 100, label: 'Wettbewerb' },
    platzierung: { pflicht: true,  min: 1, max: 999, typ: 'zahl', label: 'Platzierung' },
  },

  votingKampagne: {
    titel: { pflicht: true, min: 3, max: 100, label: 'Titel der Abstimmung' },
    monat: { pflicht: true, label: 'Monat' },
  },

  teamerfolg: {
    titel:       { pflicht: true, min: 3, max: 200, label: 'Titel' },
    sportartText:{ pflicht: true, min: 2, max: 50,  label: 'Sportart' },
    datum:       { pflicht: true, typ: 'datum',     label: 'Datum' },
  },
});

// Hilfsfunktion: Formular-Felder validieren und Fehler anzeigen
function zeigeValidierungsFehler(fehler, containerId) {
  const el = containerId ? document.getElementById(containerId) : null;
  if (!fehler.length) {
    if (el) el.innerHTML = '';
    return true;
  }
  const html = `<div class="alert alert-danger">
    <span class="alert-icon">❌</span>
    <ul style="margin:0;padding-left:16px">
      ${fehler.map(f => `<li>${esc(f)}</li>`).join('')}
    </ul>
  </div>`;
  if (el) el.innerHTML = html;
  else toast(fehler[0], 'danger');
  return false;
}

;

// Einheitliche Validierungsfunktion
function validiereNachSchema(daten, schema) {
  const fehler = [];
  for (const [feld, regel] of Object.entries(schema)) {
    const wert = daten[feld];
    const leer = !wert?.toString().trim();

    if (regel.pflicht && leer) {
      fehler.push(`${regel.label} ist ein Pflichtfeld`);
      // Visuelles Feedback
      const el = document.getElementById('f-' + feld) ||
                 document.getElementById('ap-' + feld) ||
                 document.getElementById(feld);
      if (el) {
        el.classList.add('error');
        el.addEventListener('input', () => el.classList.remove('error'), { once: true });
      }
      continue;
    }
    if (leer) continue; // Optional und leer → OK

    const str = wert.toString().trim();
    if (regel.min && str.length < regel.min)
      fehler.push(`${regel.label} muss mindestens ${regel.min} Zeichen haben`);
    if (regel.max && str.length > regel.max)
      fehler.push(`${regel.label} darf maximal ${regel.max} Zeichen haben`);
    if (regel.typ === 'datum') {
      const d = new Date(str);
      if (isNaN(d)) fehler.push(`${regel.label} ist kein gültiges Datum`);
      else if (d > new Date(Date.now() + 365*24*60*60*1000))
        fehler.push(`${regel.label} liegt mehr als 1 Jahr in der Zukunft`);
      else if (d < new Date('2000-01-01'))
        fehler.push(`${regel.label} vor dem Jahr 2000`);
    }
    if (regel.typ === 'zahl') {
      const n = parseInt(str);
      if (isNaN(n)) fehler.push(`${regel.label} muss eine Zahl sein`);
      else if (regel.min && n < regel.min) fehler.push(`${regel.label} muss mindestens ${regel.min} sein`);
      else if (regel.max && n > regel.max) fehler.push(`${regel.label} darf maximal ${regel.max} sein`);
    }
    if (regel.werte && !regel.werte.includes(str))
      fehler.push(`${regel.label}: ungültiger Wert "${str}"`);
  }

  // Medaille ↔ Platz Konsistenz
  if (daten.medaille && daten.medaille !== 'keine' && daten.platzierung) {
    const erwarteterPlatz = {Gold:1, Silber:2, Bronze:3};
    const erwartet = erwarteterPlatz[daten.medaille];
    if (erwartet && daten.platzierung !== erwartet) {
      fehler.push(`${daten.medaille} entspricht normalerweise Platz ${erwartet} (aktuell: ${daten.platzierung})`);
    }
  }
  return fehler;
}

function validiereFormular(daten, meldungsart) {
  const fehler=[];
  // Titel: Pflichtfeld außer bei Minimalmeldung (dort wird er auto-generiert)
  if(meldungsart !== 'Minimalmeldung' && !daten.titel?.trim()) fehler.push('Titel ist Pflichtfeld');
  if(!daten.sportartId&&!daten.sportartText) fehler.push('Sportart ist Pflichtfeld');
  if(!daten.datum) fehler.push('Datum ist Pflichtfeld');
  else {
    const d=new Date(daten.datum);
    if(isNaN(d)) fehler.push('Datum ist ungültig');
    else if(d>new Date(Date.now()+365*24*60*60*1000)) fehler.push('Datum liegt mehr als 1 Jahr in der Zukunft');
    else if(d<new Date('2000-01-01')) fehler.push('Datum vor dem Jahr 2000');
  }
  if(daten.platzierung!==null&&daten.platzierung<1) fehler.push('Platzierung muss mindestens 1 sein');
  if(meldungsart==='Minimalmeldung'&&!daten.kurzinfo?.trim()) fehler.push('Kurzinfo ist Pflichtfeld');
  return fehler;
}





async function speichereArtikel() {
  const text=document.getElementById('f-artikel-text')?.value?.trim()||'';
  const sportartText=document.getElementById('f-sportart-text')?.value?.trim()||'';
  const datum=document.getElementById('f-datum')?.value||null;
  const fehler=[];
  if(!text) fehler.push('Artikeltext ist Pflichtfeld');
  if(!sportartText) fehler.push('Sportart ist Pflichtfeld');
  if(!datum) fehler.push('Datum ist Pflichtfeld');
  if(fehler.length){
    const el=document.getElementById('form-errors');
    if(el) el.innerHTML=`<div class="alert alert-danger"><span class="alert-icon">❌</span><ul>${fehler.map(f=>`<li>${esc(f)}</li>`).join('')}</ul></div>`;
    return;
  }
  const sp=SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===sportartText.toLowerCase());
  try {
    const result=await DB.erstelleErfolg({
      meldungsart:'Fertiger Artikel',
      titel:'[Aus Artikel] '+text.slice(0,60)+'…',
      sportartId:sp?.id||null, sportartText,
      datum, status:'Eingereicht',
      quelleOriginal:text,
    },[]);
    if(!result.ok) throw new Error(result.fehler);
    // Bilder aus Formular hochladen
    await uploadBilderAusFormular(result.id);
    APP.selectedMeldungsart=null;
    toast(`Artikel ${result.nr} eingereicht!`,'success');
    navigateTo('meine-meldungen');
  } catch(e) {
    toast('Fehler: '+e.message,'danger');
  }
}

function antworteSenden(erfolgId) {
  const antwort=document.getElementById(`antwort-${erfolgId}`)?.value?.trim()||'';
  if(!antwort){toast('Bitte Antwort eingeben','warning');return;}
  SLZB_DB.statusWechsel(erfolgId,'Eingereicht',Auth.name(),`Antwort auf Rückfrage: ${antwort}`);
  toast('Antwort gesendet – Meldung erneut eingereicht','success');
  navigateTo('rueckfragen');
}

async function filterArchiv() {
  const suche=(document.getElementById('archiv-suche')?.value||'').toLowerCase();
  const sportart=document.getElementById('archiv-sportart')?.value||'';
  const status=document.getElementById('archiv-status')?.value||'';
  const ebene=document.getElementById('archiv-ebene')?.value||'';
  const alle=await ladeErfolge();
  const spName=SLZB_DB.getSportart(sportart)?.name?.toLowerCase()||'';
  const gefiltert=alle.filter(e=>{
    if(suche) {
      // Volltextsuche: Titel, Nr, Sportart, Wettbewerb, Athlet, Ort, Disziplin
      const suchFelder = [
        e.titel, e.erfolgNr, e.sportartText, e.wettbewerbText,
        e.ort, e.disziplin, e.melderName, e.kurzinfo,
        ...(e.beteiligte||[]).map(b=>b.anzeigename||''),
      ].filter(Boolean).map(v=>v.toLowerCase()).join(' ');
      if(!suchFelder.includes(suche)) return false;
    }
    if(sportart&&e.sportartId!==sportart&&(e.sportartText||'').toLowerCase()!==spName) return false;
    if(status&&e.status!==status) return false;
    if(ebene&&e.ebene!==ebene) return false;
    return true;
  });
  const tabelle=document.getElementById('archiv-tabelle');
  if(tabelle) tabelle.innerHTML=renderArchivTabelle(gefiltert);
}

async function importDateiGewaehlt(input) {
  const preview=document.getElementById('import-preview'); if(!preview) return;
  if(!input.files?.length){preview.innerHTML='';return;}
  const datei=input.files[0];
  try {
    const zeilen=await PDF.leseCSVFlexibel(datei);
    if(!zeilen.length){preview.innerHTML='<div class="alert alert-warning mt-3"><span class="alert-icon">⚠️</span><span>Keine Daten gefunden.</span></div>';return;}
    // Vorschau-Tabelle
    const felder = Object.keys(zeilen[0]);
    preview.innerHTML=`<div class="alert alert-success mt-3"><span class="alert-icon">✅</span>
      <span>${zeilen.length} Zeilen eingelesen. <button class="btn btn-outline btn-sm ml-2" onclick="sammelCSVInRaster()">📋 In Raster übernehmen</button></span></div>
      <div class="table-wrap mt-2"><table style="font-size:.8rem">
        <thead><tr>${felder.map(f=>`<th>${esc(f)}</th>`).join('')}</tr></thead>
        <tbody>${zeilen.slice(0,5).map(z=>`<tr>${felder.map(f=>`<td>${esc(z[f]||'')}</td>`).join('')}</tr>`).join('')}
        ${zeilen.length>5?`<tr><td colspan="${felder.length}" class="text-center text-muted">... und ${zeilen.length-5} weitere</td></tr>`:''}
        </tbody>
      </table></div>`;
  } catch(e) {
    preview.innerHTML=`<div class="alert alert-danger mt-3"><span class="alert-icon">❌</span><span>Fehler: ${esc(e.message)}</span></div>`;
  }
}
// Video-URL Inline-Validierung im Formular
function videoUrlVorschauInline(input) {
  const status = document.getElementById('f-video-status');
  if (!status) return;
  const url = input.value.trim();
  if (!url) { status.textContent = ''; return; }
  // Einfache Prüfung ohne parseVideoUrl (die ist in app2.js)
  const isYT = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)[a-zA-Z0-9_-]{11}/.test(url);
  const isVimeo = /vimeo\.com\/(?:video\/)?\d+/.test(url);
  if (isYT) { status.textContent = '✅ YouTube-Video erkannt'; status.style.color='#00a040'; }
  else if (isVimeo) { status.textContent = '✅ Vimeo-Video erkannt'; status.style.color='#00a040'; }
  else { status.textContent = '❌ Ungültige URL (YouTube oder Vimeo erwartet)'; status.style.color='#E2001A'; }
}
