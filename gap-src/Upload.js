// =====================================================
// UPLOAD FOTO
// Building Care System Enterprise v3.3.3 Stable
// Radiant Group Duri
// =====================================================

function uploadPhotoByte_(bytes, index) {
  if (!bytes || index < 0 || index >= bytes.length) return -1;
  var value = bytes[index];
  return value < 0 ? value + 256 : value;
}

function uploadPhotoDetectType_(bytes) {
  if (!bytes || bytes.length < 12) return "";

  var b0 = uploadPhotoByte_(bytes, 0);
  var b1 = uploadPhotoByte_(bytes, 1);
  var b2 = uploadPhotoByte_(bytes, 2);
  var b3 = uploadPhotoByte_(bytes, 3);
  var b4 = uploadPhotoByte_(bytes, 4);
  var b5 = uploadPhotoByte_(bytes, 5);
  var b6 = uploadPhotoByte_(bytes, 6);
  var b7 = uploadPhotoByte_(bytes, 7);

  if (b0 === 255 && b1 === 216 && b2 === 255) return "image/jpeg";
  if (b0 === 137 && b1 === 80 && b2 === 78 && b3 === 71 &&
      b4 === 13 && b5 === 10 && b6 === 26 && b7 === 10) return "image/png";
  if (b0 === 82 && b1 === 73 && b2 === 70 && b3 === 70 &&
      uploadPhotoByte_(bytes, 8) === 87 && uploadPhotoByte_(bytes, 9) === 69 &&
      uploadPhotoByte_(bytes, 10) === 66 && uploadPhotoByte_(bytes, 11) === 80) return "image/webp";
  return "";
}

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
    var contentType = "";

    if (base64.startsWith("data:")) {
      var match = base64.match(/^data:([^;,]+);base64,/i);
      if (!match) {
        throw new Error("Format Base64 tidak valid.");
      }
      contentType = String(match[1]).toLowerCase();
      var base64Data = base64.split(",")[1];
      if (!base64Data) {
        throw new Error("Data Base64 kosong setelah prefix");
      }
      bytes = Utilities.base64Decode(base64Data.replace(/\s/g, ""));
    } else {
      bytes = Utilities.base64Decode(base64.replace(/\s/g, ""));
    }

    if (!bytes || bytes.length === 0) {
      throw new Error("Gagal mendecode Base64");
    }
    if (bytes.length > 5 * 1024 * 1024) {
      throw new Error("Ukuran foto maksimal 5 MB.");
    }

    var detectedType = uploadPhotoDetectType_(bytes);
    if (!detectedType) {
      throw new Error("Format foto tidak didukung. Gunakan JPEG, PNG, atau WEBP.");
    }
    if (contentType && ["image/jpeg", "image/png", "image/webp"].indexOf(contentType) === -1) {
      throw new Error("Format foto tidak didukung. Gunakan JPEG, PNG, atau WEBP.");
    }
    contentType = detectedType;

    Logger.log("[uploadPhoto] Decode success. Size: " + bytes.length + " bytes");

    var extension = contentType === "image/jpeg" ? "jpg" : (contentType === "image/png" ? "png" : "webp");
    var suppliedName = String(fileName || "").replace(/[^\w.\-]/g, "_");
    suppliedName = suppliedName.replace(/\.[^.]+$/, "") || "photo";
    var safeName = suppliedName + "." + extension;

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
      message: SERVER_ERROR_MESSAGE_
    };
  }
}
