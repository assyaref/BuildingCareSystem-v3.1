/**
 * Jalankan SEKALI untuk memperbaiki EMAIL_NOTIFICATION lama yang salah kolom.
 */
function repairLegacyEmailActivityRows() {
  const sheet = getSheet(SHEET.ACTIVITY);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return success({ repaired: 0 }, "Tidak ada data untuk diperbaiki.");

  const range = sheet.getRange(2, 1, lastRow - 1, 6);
  const rows = range.getValues();
  let repaired = 0;

  rows.forEach(function(row) {
    if (safeString(row[2]).toUpperCase() !== "EMAIL_NOTIFICATION") return;

    // Pola salah: D=pesan, E=Date, F=reportId
    if (row[4] instanceof Date) {
      const oldMessage = safeString(row[3]);
      const oldDate = row[4];
      const reportId = safeString(row[5]);

      row[3] = "Email Notification";
      row[4] = oldMessage + (reportId ? " | Report: " + reportId : "");
      row[5] = oldDate;
      repaired++;
    }
  });

  if (repaired > 0) range.setValues(rows);
  return success({ repaired: repaired }, repaired + " baris EMAIL_NOTIFICATION berhasil diperbaiki.");
}
