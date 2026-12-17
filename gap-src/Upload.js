// =====================================================
// UPLOAD FOTO
// Building Care System Enterprise v3.3.3 Stable
// Radiant Group Duri
// =====================================================

function uploadPhoto(base64, fileName) {
  try {
    Logger.log("[uploadPhoto] START");
    Logger.log("[uploadPhoto] File name: " + (fileName || "tidak ada"));
    Logger.log("[uploadPhoto] Data length: " + (base64 ? base64.length : 0) + " karakter");
    
    if (!base64 || base64.trim() === "") {
      Logger.log("[uploadPhoto] Data foto kosong");
      throw new Error("Data foto kosong.");
    }

    var folderId = CONFIG.DRIVE.FOLDER_ID;
    Logger.log("[uploadPhoto] Folder ID: " + folderId);
    
    try {
      var folder = DriveApp.getFolderById(folderId);
      Logger.log("[uploadPhoto] Folder ditemukan: " + folder.getName());
    } catch (folderErr) {
      Logger.log("[uploadPhoto] Folder tidak ditemukan: " + folderErr.toString());
      throw new Error("Folder Drive tidak ditemukan. Periksa konfigurasi DRIVE.FOLDER_ID");
    }

    var bytes;
    var contentType = "image/jpeg";

    if (base64.startsWith("data:")) {
      var match = base64.match(/^data:(.*);base64,/);
      if (!match) {
        throw new Error("Format Base64 tidak valid.");
      }
      contentType = match[1];
      var base64Data = base64.split(",")[1];
      if (!base64Data) {
        throw new Error("Data Base64 kosong setelah prefix");
      }
      bytes = Utilities.base64Decode(base64Data);
    } else {
      bytes = Utilities.base64Decode(base64);
    }

    if (!bytes || bytes.length === 0) {
      throw new Error("Gagal mendecode Base64");
    }

    Logger.log("[uploadPhoto] Decode success. Size: " + bytes.length + " bytes");

    var extension = contentType.split("/")[1] || "jpg";
    var safeName = fileName
      ? fileName.replace(/[^\w.\-]/g, "_")
      : "photo_" + new Date().getTime() + "." + extension;

    var finalName = "BCS_" + new Date().getTime() + "_" + safeName;
    Logger.log("[uploadPhoto] Final name: " + finalName);

    var blob = Utilities.newBlob(bytes, contentType, finalName);
    var file = folder.createFile(blob);
    Logger.log("[uploadPhoto] File created. ID: " + file.getId());

    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    var fileId = file.getId();

    var thumbnailUrl = "https://lh3.googleusercontent.com/d/" + fileId;
    var previewUrl = "https://lh3.googleusercontent.com/d/" + fileId;
    var downloadUrl = "https://drive.google.com/uc?export=download&id=" + fileId;
    var driveUrl = "https://drive.google.com/file/d/" + fileId + "/view";

    Logger.log("[uploadPhoto] SUCCESS. URL: " + thumbnailUrl);

    return {
      success: true,
      message: "Upload berhasil",
      fileId: fileId,
      fileName: finalName,
      mimeType: contentType,
      size: blob.getBytes().length,
      url: thumbnailUrl,
      previewUrl: previewUrl,
      downloadUrl: downloadUrl,
      driveUrl: driveUrl
    };

  } catch (err) {
    Logger.log("[uploadPhoto] ERROR: " + err.toString());
    try {
      saveError("uploadPhoto()", err.toString());
    } catch (e) {
      Logger.log(e);
    }

    return {
      success: false,
      message: err.toString()
    };
  }
}
