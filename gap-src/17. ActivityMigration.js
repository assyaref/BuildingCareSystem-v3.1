/**
 * JALANKAN SEKALI untuk memperbaiki data ACTIVITY lama yang bergeser.
 * Pola lama:
 * A ActivityID | B Email | C Action | D Description | E Datetime | F kosong
 */
function repairLegacyActivityRows() {
  const sheet = getSheet(SHEET.ACTIVITY);
  const headers = ["ActivityID", "Email", "Action", "Module", "Description", "Datetime"];
  sheet.getRange(1, 1, 1, 6).setValues([headers]);

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return success({ repaired: 0 }, "Tidak ada data ACTIVITY untuk diperbaiki.");
  }

  const range = sheet.getRange(2, 1, lastRow - 1, 6);
  const rows = range.getValues();
  let repaired = 0;

  rows.forEach(function(row) {
    // Data lama: kolom E berupa Date dan kolom F kosong.
    if (row[4] instanceof Date && !row[5]) {
      const oldDescription = row[3];
      const oldDatetime = row[4];

      row[3] = inferActivityModule_(row[2]);
      row[4] = oldDescription;
      row[5] = oldDatetime;
      repaired++;
    }
  });

  if (repaired > 0) range.setValues(rows);

  return success(
    { repaired: repaired },
    repaired + " baris ACTIVITY lama berhasil diperbaiki."
  );
}
