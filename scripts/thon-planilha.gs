/**
 * Thon → Google Sheets
 *
 * 1. Na pasta do projeto, crie uma planilha (ex.: "Thon — Leads Video One").
 * 2. Abra a planilha → Extensões → Apps Script.
 * 3. Apague o código padrão, cole este arquivo inteiro e salve.
 * 4. Implantar → Nova implantação → Tipo: App da Web
 *    - Executar como: Eu
 *    - Quem tem acesso: Qualquer pessoa
 * 5. Copie a URL da implantação (/exec) e cole no .env do site:
 *    VITE_THON_SHEETS_URL=https://script.google.com/macros/s/.../exec
 * 6. Reinicie o `npm run dev` (ou faça deploy na Vercel com a mesma env).
 */

var ABA = 'Leads';
var CABECALHO = [
  'Data/Hora',
  'ID',
  'Nome',
  'WhatsApp',
  'Interesse',
  'Nicho',
  'Negócio',
  'Clareza',
  'Detalhe',
  'Modelo',
  'Horário',
];

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, servico: 'Thon Leads' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    var dados = lerPayload(e);
    if (!dados || !dados.id) {
      return json({ ok: false, erro: 'Payload inválido' });
    }

    var sheet = obterAba();
    garantirCabecalho(sheet);

    sheet.appendRow([
      dados.data || new Date().toISOString(),
      dados.id || '',
      dados.nome || '',
      dados.whatsapp || '',
      dados.interesse || '',
      dados.nicho || '',
      dados.negocio || '',
      dados.clareza || '',
      dados.detalhe || '',
      dados.modelo || '',
      dados.horario || '',
    ]);

    return json({ ok: true, id: dados.id });
  } catch (err) {
    return json({ ok: false, erro: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function lerPayload(e) {
  if (!e) return null;
  try {
    if (e.postData && e.postData.contents) {
      return JSON.parse(e.postData.contents);
    }
  } catch (_) {}
  return e.parameter || null;
}

function obterAba() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(ABA);
  if (!sheet) sheet = ss.insertSheet(ABA);
  return sheet;
}

function garantirCabecalho(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(CABECALHO);
    sheet.getRange(1, 1, 1, CABECALHO.length).setFontWeight('bold');
    return;
  }
  var atual = sheet.getRange(1, 1, 1, CABECALHO.length).getValues()[0];
  var ok = CABECALHO.every(function (h, i) { return atual[i] === h; });
  if (!ok) {
    sheet.insertRowBefore(1);
    sheet.getRange(1, 1, 1, CABECALHO.length).setValues([CABECALHO]).setFontWeight('bold');
  }
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
