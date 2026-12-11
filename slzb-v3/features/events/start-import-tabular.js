// SLZB-Erfolge
// Offener Tabellenimport für Startlisten

window._startImportTabularState = {
  workbookName: '',
  sheetName: '',
  headers: [],
  mapping: {},
  rawRows: []
};


function startImportTabularNormalize(
  value
) {
  return String(value || '')
    .normalize('NFD')
    .replace(
      /[\u0300-\u036f]/g,
      ''
    )
    .toLowerCase()
    .replace(
      /\u00df/g,
      'ss'
    )
    .replace(
      /[^a-z0-9#]+/g,
      ' '
    )
    .trim()
    .replace(
      /\s+/g,
      ' '
    );
}


function startImportTabularXmlText(
  xml
) {
  return new DOMParser()
    .parseFromString(
      xml,
      'application/xml'
    );
}


function startImportTabularColumnIndex(
  reference
) {
  const letters =
    String(reference || '')
      .replace(
        /[^A-Z]/gi,
        ''
      )
      .toUpperCase();

  let result = 0;

  for (
    const letter of letters
  ) {
    result =
      result * 26 +
      letter.charCodeAt(0) -
      64;
  }

  return Math.max(
    0,
    result - 1
  );
}


function startImportTabularCellText(
  cell,
  sharedStrings
) {
  const type =
    cell.getAttribute('t') || '';

  if (type === 'inlineStr') {
    return [
      ...cell.querySelectorAll(
        'is t'
      )
    ]
      .map(node =>
        node.textContent || ''
      )
      .join('');
  }

  const value =
    cell.querySelector('v')
      ?.textContent || '';

  if (
    type === 's' &&
    value !== ''
  ) {
    return (
      sharedStrings[
        Number(value)
      ] || ''
    );
  }

  if (type === 'b') {
    return value === '1'
      ? 'TRUE'
      : 'FALSE';
  }

  return value;
}


async function startImportTabularSharedStrings(
  zip
) {
  const file =
    zip.file(
      'xl/sharedStrings.xml'
    );

  if (!file) {
    return [];
  }

  const xml =
    await file.async(
      'string'
    );

  const doc =
    startImportTabularXmlText(
      xml
    );

  return [
    ...doc.querySelectorAll('si')
  ].map(item =>
    [
      ...item.querySelectorAll('t')
    ]
      .map(node =>
        node.textContent || ''
      )
      .join('')
  );
}


async function startImportTabularWorkbookSheets(
  zip
) {
  const workbookFile =
    zip.file(
      'xl/workbook.xml'
    );

  const relsFile =
    zip.file(
      'xl/_rels/workbook.xml.rels'
    );

  if (
    !workbookFile ||
    !relsFile
  ) {
    throw new Error(
      'Keine gültige XLSX-Arbeitsmappe erkannt.'
    );
  }

  const workbookXml =
    await workbookFile.async(
      'string'
    );

  const relsXml =
    await relsFile.async(
      'string'
    );

  const workbookDoc =
    startImportTabularXmlText(
      workbookXml
    );

  const relsDoc =
    startImportTabularXmlText(
      relsXml
    );

  const targetById =
    new Map();

  for (
    const rel of
    relsDoc.querySelectorAll(
      'Relationship'
    )
  ) {
    targetById.set(
      rel.getAttribute('Id'),
      rel.getAttribute('Target') || ''
    );
  }

  const sheets = [];

  for (
    const sheet of
    workbookDoc.querySelectorAll(
      'sheet'
    )
  ) {
    const relId =
      sheet.getAttribute(
        'r:id'
      ) ||
      sheet.getAttributeNS(
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
        'id'
      );

    let target =
      targetById.get(
        relId
      ) || '';

    target =
      target
        .replace(
          /^\/+/,
          ''
        )
        .replace(
          /^\.\//,
          ''
        );

    if (
      target &&
      !target.startsWith(
        'xl/'
      )
    ) {
      target =
        'xl/' +
        target;
    }

    if (!target) {
      continue;
    }

    sheets.push({
      name:
        sheet.getAttribute(
          'name'
        ) ||
        'Tabelle',

      path:
        target
    });
  }

  return sheets;
}


async function startImportTabularReadSheet(
  zip,
  sheet,
  sharedStrings
) {
  const file =
    zip.file(
      sheet.path
    );

  if (!file) {
    throw new Error(
      'Das Tabellenblatt "' +
      sheet.name +
      '" konnte nicht gelesen werden.'
    );
  }

  const xml =
    await file.async(
      'string'
    );

  const doc =
    startImportTabularXmlText(
      xml
    );

  const rows = [];

  for (
    const rowNode of
    doc.querySelectorAll(
      'sheetData row'
    )
  ) {
    const values = [];

    for (
      const cell of
      rowNode.querySelectorAll('c')
    ) {
      const columnIndex =
        startImportTabularColumnIndex(
          cell.getAttribute(
            'r'
          )
        );

      while (
        values.length <=
        columnIndex
      ) {
        values.push('');
      }

      values[columnIndex] =
        startImportTabularCellText(
          cell,
          sharedStrings
        );
    }

    rows.push(
      values
    );
  }

  return rows;
}


const START_IMPORT_HEADER_ALIASES = {
  name: [
    'name',
    'athlete',
    'athlet',
    'athletin',
    'starter',
    'starterin',
    'teilnehmer',
    'teilnehmerin',
    'person',
    'competitor',
    'player',
    'sportler',
    'sportlerin'
  ],

  discipline: [
    'disziplin',
    'discipline',
    'event',
    'strecke',
    'distance',
    'wettbewerb',
    'competition'
  ],

  date: [
    'datum',
    'date',
    'startdatum',
    'start date',
    'event date',
    'day',
    'tag'
  ],

  startTime: [
    'startzeit',
    'start time',
    'scheduled time',
    'uhrzeit',
    'beginn',
    'starting time'
  ],

  round: [
    'runde',
    'round',
    'phase',
    'stage',
    'durchgang'
  ],

  heat: [
    'paar',
    'pair',
    'heat',
    'lauf',
    'race',
    'rennen',
    'kampf'
  ],

  lane: [
    'bahn',
    'lane',
    'track',
    'starting lane'
  ],

  startNumber: [
    '#',
    'startnummer',
    'start number',
    'start no',
    'bib',
    'bib number',
    'nummer'
  ],

  group: [
    'gruppe',
    'group',
    'category',
    'kategorie',
    'class',
    'klasse',
    'division'
  ],

  club: [
    'club',
    'verein',
    'team',
    'organisation',
    'organization'
  ],

  nation: [
    'nat',
    'nation',
    'nationality',
    'country',
    'land'
  ],

  ageGroup: [
    'ag',
    'age group',
    'altersgruppe',
    'jahrgang',
    'birth year'
  ],

  /*
   * "Time" bewusst Ergebniszeit,
   * nicht automatisch Startzeit.
   */
  resultTime: [
    'time',
    'result time',
    'resultat',
    'result',
    'zeit',
    'finish time'
  ],

  rank: [
    'rank',
    'rang',
    'platz',
    'placement',
    'place'
  ],

  band: [
    'band',
    'colour',
    'color',
    'farbe'
  ],

  qualification: [
    'quar',
    'qualification',
    'qualifikation'
  ]
};


function startImportTabularHeaderMeaning(
  value
) {
  const normalized =
    startImportTabularNormalize(
      value
    );

  if (!normalized) {
    return '';
  }

  for (
    const [
      meaning,
      aliases
    ] of Object.entries(
      START_IMPORT_HEADER_ALIASES
    )
  ) {
    const found =
      aliases.some(alias =>
        normalized ===
        startImportTabularNormalize(
          alias
        )
      );

    if (found) {
      return meaning;
    }
  }

  return '';
}


function startImportTabularFindHeader(
  rows
) {
  let best = {
    index: -1,
    score: 0,
    mapping: {}
  };

  const limit =
    Math.min(
      rows.length,
      25
    );

  for (
    let rowIndex = 0;
    rowIndex < limit;
    rowIndex++
  ) {
    const row =
      rows[rowIndex] || [];

    const mapping = {};
    let score = 0;

    row.forEach(
      (value, columnIndex) => {
        const meaning =
          startImportTabularHeaderMeaning(
            value
          );

        if (
          meaning &&
          mapping[meaning] ===
            undefined
        ) {
          mapping[meaning] =
            columnIndex;

          score++;
        }
      }
    );

    /*
     * Name ist für einen Startimport zentral.
     */
    if (
      mapping.name !==
      undefined
    ) {
      score += 5;
    }

    /*
     * Typische Startlistenfelder erhöhen
     * die Trefferqualität.
     */
    if (
      mapping.discipline !==
      undefined
    ) {
      score += 2;
    }

    if (
      mapping.heat !==
      undefined
    ) {
      score += 2;
    }

    if (
      mapping.lane !==
      undefined
    ) {
      score += 2;
    }

    if (
      mapping.startNumber !==
      undefined
    ) {
      score += 1;
    }

    /*
     * Eine reine Ergebnistabelle erhält einen
     * kleinen Abschlag.
     */
    if (
      mapping.resultTime !==
        undefined &&
      mapping.rank !==
        undefined &&
      mapping.heat ===
        undefined &&
      mapping.lane ===
        undefined
    ) {
      score -= 2;
    }

    if (
      score >
      best.score
    ) {
      best = {
        index:
          rowIndex,

        score:
          score,

        mapping:
          mapping
      };
    }
  }

  if (
    best.index < 0 ||
    best.mapping.name ===
      undefined
  ) {
    throw new Error(
      'Keine geeignete Kopfzeile mit Namensspalte erkannt.'
    );
  }

  return best;
}


function startImportTabularValue(
  row,
  mapping,
  meaning
) {
  const columnIndex =
    mapping[meaning];

  if (
    columnIndex ===
    undefined
  ) {
    return '';
  }

  return String(
    row[columnIndex] ??
    ''
  ).trim();
}


function startImportTabularMappingSummary(
  headerRow,
  mapping
) {
  return Object.entries(
    mapping
  )
    .map(
      ([
        meaning,
        columnIndex
      ]) => ({
        meaning:
          meaning,

        column:
          columnIndex,

        header:
          String(
            headerRow[
              columnIndex
            ] ??
            ''
          )
      })
    )
    .sort(
      (a, b) =>
        a.column -
        b.column
    );
}


function startImportTabularLane(
  value
) {
  const original =
    String(value || '')
      .trim();

  const normalized =
    startImportTabularNormalize(
      original
    );

  if (
    [
      'i',
      'in',
      'inner',
      'inside',
      'innen'
    ].includes(
      normalized
    )
  ) {
    return 'Innen';
  }

  if (
    [
      'o',
      'out',
      'outer',
      'outside',
      'aussen'
    ].includes(
      normalized
    )
  ) {
    return 'Außen';
  }

  return original;
}


function startImportTabularPrompt(
  label,
  defaultValue = ''
) {
  const result =
    window.prompt(
      label,
      defaultValue
    );

  return result === null
    ? null
    : String(result).trim();
}


function startImportTabularPairLabel(value) {
  const text =
    String(value || '').trim();

  if (!text) return '';

  if (
    /^(paar|pair|heat|lauf|race)\b/i
      .test(text)
  ) {
    return text;
  }

  return 'Paar ' + text;
}


function startImportTabularSourceData(
  row,
  headerRow
) {
  const result = {};

  const length =
    Math.max(
      row.length,
      headerRow.length
    );

  for (
    let i = 0;
    i < length;
    i++
  ) {
    const header =
      String(
        headerRow[i] ?? ''
      ).trim();

    const value =
      String(
        row[i] ?? ''
      ).trim();

    if (!header && !value) {
      continue;
    }

    result[
      header ||
      ('Spalte ' + (i + 1))
    ] = value;
  }

  return result;
}


function startImportTabularRowsToObjects(
  rows,
  headerInfo
) {
  const mapping =
    headerInfo.mapping;

  const headerRow =
    rows[headerInfo.index] || [];


  let defaultDiscipline = '';

  if (
    mapping.discipline === undefined
  ) {
    defaultDiscipline =
      startImportTabularPrompt(
        'Disziplin für diese Datei:',
        '500 m'
      );

    if (defaultDiscipline === null) {
      throw Error(
        'Import wurde abgebrochen.'
      );
    }

    if (!defaultDiscipline) {
      throw Error(
        'Eine Disziplin ist erforderlich.'
      );
    }
  }


  let defaultDate = '';

  if (
    mapping.date === undefined
  ) {
    defaultDate =
      startImportTabularPrompt(
        'Datum für diese Datei, z. B. 11.12.2026:',
        ''
      );

    if (defaultDate === null) {
      throw Error(
        'Import wurde abgebrochen.'
      );
    }
  }


  let defaultRound = '';

  if (
    mapping.round === undefined
  ) {
    defaultRound =
      startImportTabularPrompt(
        'Runde/Phase für diese Datei:',
        ''
      );

    if (defaultRound === null) {
      throw Error(
        'Import wurde abgebrochen.'
      );
    }
  }


  const result = [];

  const dataRows =
    rows.slice(
      headerInfo.index + 1
    );

  for (
    let rowOffset = 0;
    rowOffset < dataRows.length;
    rowOffset++
  ) {
    const row =
      dataRows[rowOffset] || [];

    const athleteName =
      String(
        startImportTabularValue(
          row,
          mapping,
          'name'
        ) || ''
      )
        .trim()
        .replace(/\s+/g, ' ');

    if (!athleteName) {
      continue;
    }

    if (
      /not an official document/i
        .test(athleteName)
    ) {
      continue;
    }

    const discipline =
      startImportTabularValue(
        row,
        mapping,
        'discipline'
      ) ||
      defaultDiscipline;

    if (!discipline) {
      continue;
    }

    const date =
      startImportTabularValue(
        row,
        mapping,
        'date'
      ) ||
      defaultDate;

    const startTime =
      startImportTabularValue(
        row,
        mapping,
        'startTime'
      );

    const round =
      startImportTabularValue(
        row,
        mapping,
        'round'
      ) ||
      defaultRound;

    const heat =
      startImportTabularValue(
        row,
        mapping,
        'heat'
      );

    const lane =
      startImportTabularValue(
        row,
        mapping,
        'lane'
      );

    const startNumber =
      startImportTabularValue(
        row,
        mapping,
        'startNumber'
      );

    result.push({
      athleteName:
        athleteName,

      discipline:
        discipline,

      date:
        date,

      time:
        startTime,

      round:
        round,

      heatLabel:
        startImportTabularPairLabel(
          heat
        ),

      laneLabel:
        startImportTabularLane(
          lane
        ),

      startNumber:
        startNumber,

      raw:
        JSON.stringify(
          startImportTabularSourceData(
            row,
            headerRow
          )
        ),

      sourceRow:
        headerInfo.index +
        rowOffset +
        2
    });
  }

  if (!result.length) {
    throw new Error(
      'Keine importierbaren Datenzeilen erkannt.'
    );
  }

  return result;
}


function startImportTabularObjectsToDelimitedText(
  objects
) {
  const header = [
    'Name',
    'Disziplin',
    'Datum',
    'Uhrzeit',
    'Runde',
    'Paar',
    'Bahn',
    'Startnummer'
  ];

  const clean =
    value =>
      String(value || '')
        .replace(
          /[\r\n]+/g,
          ' '
        )
        .replace(
          /;/g,
          ','
        )
        .trim();

  const rows =
    objects.map(
      item => [
        item.athleteName,
        item.discipline,
        item.date,
        item.time,
        item.round,
        item.heatLabel,
        item.laneLabel,
        item.startNumber
      ]
    );

  return [
    header,
    ...rows
  ]
    .map(row =>
      row
        .map(clean)
        .join(';')
    )
    .join('\n');
}


function startImportTabularDiagnostics(
  rows,
  headerInfo
) {
  const headerRow =
    rows[
      headerInfo.index
    ] || [];

  const mapping =
    startImportTabularMappingSummary(
      headerRow,
      headerInfo.mapping
    );

  console.info(
    '[Startimport Tabellenanalyse]',
    {
      headerRow:
        headerInfo.index + 1,

      score:
        headerInfo.score,

      mapping:
        mapping,

      totalRows:
        rows.length
    }
  );

  return mapping;
}


async function startImportTabularReadXlsx(
  file
) {
  if (!file) {
    throw new Error(
      'Keine Datei ausgewählt.'
    );
  }

  if (!window.JSZip) {
    throw new Error(
      'JSZip ist nicht verfügbar. Bitte die Anwendung neu laden.'
    );
  }


  const arrayBuffer =
    await file.arrayBuffer();


  const zip =
    await window.JSZip.loadAsync(
      arrayBuffer
    );


  const sharedStrings =
    await startImportTabularSharedStrings(
      zip
    );


  const sheets =
    await startImportTabularWorkbookSheets(
      zip
    );


  if (!sheets.length) {
    throw new Error(
      'Die Arbeitsmappe enthält keine lesbaren Tabellenblätter.'
    );
  }


  let selectedSheet =
    sheets[0];


  /*
   * Bei mehreren Tabellenblättern Auswahl anbieten.
   */
  if (sheets.length > 1) {

    const selectionText =
      sheets
        .map(
          (sheet, index) =>
            String(index + 1) +
            ': ' +
            sheet.name
        )
        .join('\n');


    const selected =
      window.prompt(
        'Welches Tabellenblatt soll importiert werden?\n\n' +
        selectionText,
        '1'
      );


    if (selected === null) {
      throw new Error(
        'Import wurde abgebrochen.'
      );
    }


    const selectedIndex =
      Number(selected) - 1;


    if (
      Number.isInteger(
        selectedIndex
      ) &&
      selectedIndex >= 0 &&
      selectedIndex < sheets.length
    ) {
      selectedSheet =
        sheets[selectedIndex];
    } else {
      throw new Error(
        'Ungültige Tabellenblattauswahl.'
      );
    }
  }


  const rows =
    await startImportTabularReadSheet(
      zip,
      selectedSheet,
      sharedStrings
    );


  if (!rows.length) {
    throw new Error(
      'Das ausgewählte Tabellenblatt enthält keine Daten.'
    );
  }


  const headerInfo =
    startImportTabularFindHeader(
      rows
    );


  const mapping =
    startImportTabularDiagnostics(
      rows,
      headerInfo
    );


  const objects =
    startImportTabularRowsToObjects(
      rows,
      headerInfo
    );


  const text =
    startImportTabularObjectsToDelimitedText(
      objects
    );


  window._startImportTabularState = {

    workbookName:
      file.name || '',

    sheetName:
      selectedSheet.name || '',

    headers:
      rows[
        headerInfo.index
      ] || [],

    mapping:
      mapping,

    rawRows:
      rows,

    objects:
      objects
  };


  console.info(
    '[Startimport XLSX]',
    {
      file:
        file.name,

      sheet:
        selectedSheet.name,

      headerRow:
        headerInfo.index + 1,

      importedRows:
        objects.length,

      mapping:
        mapping
    }
  );


  return {
    text:
      text,

    objects:
      objects,

    rows:
      rows,

    sheet:
      selectedSheet,

    headerInfo:
      headerInfo,

    mapping:
      mapping
  };
}


window.startImportFileRead =
  async function startImportFileRead(
    file
  ) {
    if (!file) {
      return;
    }

    const extension =
      String(
        file.name || ''
      )
        .split('.')
        .pop()
        .toLowerCase();


    /*
     * Altes binäres Excel-Format zunächst
     * bewusst nicht automatisch interpretieren.
     */
    if (extension === 'xls') {
      throw new Error(
        'Das alte XLS-Format wird noch nicht direkt unterstützt. ' +
        'Bitte die Datei als XLSX oder CSV speichern.'
      );
    }


    let text = '';


    if (extension === 'xlsx') {

      const parsed =
        await startImportTabularReadXlsx(
          file
        );

      text =
        parsed.text;


    } else if (
      [
        'csv',
        'tsv',
        'txt'
      ].includes(
        extension
      )
    ) {

      text =
        await file.text();


    } else {

      throw new Error(
        'Dieses Dateiformat wird derzeit nicht unterstützt: .' +
        extension
      );
    }


    if (!text.trim()) {
      throw new Error(
        'Die ausgewählte Datei enthält keine importierbaren Daten.'
      );
    }


    const textarea =
      document.getElementById(
        'start-import-text'
      );


    if (!textarea) {
      throw new Error(
        'Das Importtextfeld wurde nicht gefunden.'
      );
    }


    textarea.value =
      text;


    /*
     * Dateityp für die UI festhalten.
     */
    const sourceLabel =
      document.getElementById(
        'start-import-source-label'
      );


    if (
      sourceLabel &&
      extension === 'xlsx'
    ) {
      sourceLabel.textContent =
        'Excel / XLSX';
    }


    /*
     * Jetzt denselben Analyseweg verwenden wie
     * beim manuellen Text-/CSV-Import.
     */
    await startImportAnalyze();


    console.info(
      '[Startimport Datei]',
      {
        filename:
          file.name || '',

        extension:
          extension,

        generatedTextLength:
          text.length
      }
    );
  };
