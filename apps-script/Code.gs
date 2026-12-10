/**
 * MemoryTab - Google Drive upload + gallery (Google Apps Script)
 *
 * SETUP (about 2 minutes)
 * 1. Open https://script.google.com and create a new project.
 * 2. Replace the default code with this file.
 * 3. Deploy > New deployment > Web app.
 *      Execute as: Me
 *      Who has access: Anyone
 * 4. Authorise it, then copy the Web app URL (ends in /exec).
 * 5. In MemoryTab Admin > QR Digital Copies, paste that URL, Test connection, Save.
 *
 * Files are stored in Drive > "MemoryTab Photos" > <session id>.
 * The booth sends three uploads per session: colour JPG, B&W PNG, animated GIF.
 */

var ROOT_FOLDER_NAME = 'MemoryTab Photos';

function doPost(e) {
  try {
    var p = (e && e.parameter) || {};
    if ((p.action || 'upload') !== 'upload') {
      return json({ status: 'error', message: 'Unknown action' });
    }

    var session = sanitize(p.session) || 'session';
    var kind = sanitize(p.kind) || 'file';
    var filename = sanitize(p.filename) || (session + '-' + kind);
    var dataUrl = p.fileData || '';
    var match = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
    if (!match) {
      return json({ status: 'error', message: 'Missing or invalid fileData' });
    }

    var folder = getSessionFolder(session);
    var blob = Utilities.newBlob(Utilities.base64Decode(match[2]), match[1], filename);
    var file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareError) {
      // Some Workspace domains block link sharing. The gallery still works for the owner.
    }

    return json({
      status: 'success',
      session: session,
      viewUrl: ScriptApp.getService().getUrl() + '?session=' + encodeURIComponent(session),
      fileUrl: file.getUrl()
    });
  } catch (err) {
    return json({ status: 'error', message: String(err) });
  }
}

function doGet(e) {
  var session = sanitize((e && e.parameter && e.parameter.session) || '');
  if (!session) {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:system-ui;padding:40px;text-align:center">' +
      '<h1>MemoryTab</h1><p>Scan the QR code from the photobooth to get your photos.</p></div>'
    ).setTitle('MemoryTab');
  }
  return HtmlService.createHtmlOutput(galleryHtml(session)).setTitle('Your MemoryTab photos');
}

function getRootFolder() {
  var it = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(ROOT_FOLDER_NAME);
}

function getSessionFolder(session) {
  var root = getRootFolder();
  var it = root.getFoldersByName(session);
  return it.hasNext() ? it.next() : root.createFolder(session);
}

function galleryHtml(session) {
  var files = [];
  try {
    var it = getSessionFolder(session).getFiles();
    while (it.hasNext()) {
      var f = it.next();
      files.push({
        name: f.getName(),
        url: f.getDownloadUrl(),
        when: f.getDateCreated().getTime()
      });
    }
  } catch (err) {
    return messagePage('We could not open this gallery.', String(err));
  }

  if (!files.length) {
    return messagePage('Your photos are still uploading…', 'Refresh this page in a few seconds.');
  }

  var order = { 'color': 0, 'bw': 1, 'gif': 2 };
  files.sort(function (a, b) {
    var ka = kindOf(a.name), kb = kindOf(b.name);
    return (order[ka] === undefined ? 9 : order[ka]) - (order[kb] === undefined ? 9 : order[kb]);
  });

  var cards = files.map(function (f) {
    var kind = kindOf(f.name);
    var label = kind === 'color' ? '🌈 Colour photo'
      : kind === 'bw' ? '⚫ Black & white'
      : kind === 'gif' ? '🎞️ Animated GIF'
      : '📄 ' + f.name;
    var preview = kind === 'gif'
      ? '<div class="preview gif">GIF</div>'
      : '<img class="preview" src="' + f.url + '" alt="">';
    return '<a class="card" href="' + f.url + '" target="_blank" rel="noopener">' +
      preview + '<div class="label">' + label + '</div>' +
      '<div class="hint">Tap to download</div></a>';
  }).join('');

  return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Your photos</title><style>' +
    'body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#0d0c0b;color:#fff;padding:24px;text-align:center}' +
    'h1{font-size:24px;margin:0 0 6px}p{color:#b9b3ac;margin:0 0 22px}' +
    '.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;max-width:640px;margin:0 auto}' +
    '.card{display:block;text-decoration:none;color:#fff;background:#1b1917;border:1px solid #33302c;border-radius:16px;overflow:hidden;padding-bottom:12px}' +
    '.preview{width:100%;aspect-ratio:3/4;object-fit:cover;background:#000;display:block}' +
    '.preview.gif{display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800;color:#ffd166}' +
    '.label{font-weight:700;font-size:14px;margin:10px 0 2px}.hint{font-size:12px;color:#8f8983}' +
    '</style></head><body><h1>Your photos 🎉</h1>' +
    '<p>Tap a file to save it to your phone.</p><div class="grid">' + cards + '</div></body></html>';
}

function messagePage(title, text) {
  return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{margin:0;font-family:system-ui;background:#0d0c0b;color:#fff;text-align:center;padding:60px 24px}' +
    'h1{font-size:22px}p{color:#b9b3ac}</style></head><body><h1>' + title + '</h1><p>' + text + '</p></body></html>';
}

function kindOf(name) {
  if (/-bw\./i.test(name)) return 'bw';
  if (/-gif\./i.test(name) || /\.gif$/i.test(name)) return 'gif';
  if (/-color\./i.test(name) || /\.(jpe?g|png)$/i.test(name)) return 'color';
  return 'other';
}

function sanitize(value) {
  return String(value || '').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 80);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
