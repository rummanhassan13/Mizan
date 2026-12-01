import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { BackupFileIO } from './backupFile';

/**
 * Native file access for backups (expo-file-system File/Paths, expo-sharing,
 * expo-document-picker). Exported files live in one cache folder that is
 * emptied before each export and on delete-everything, so encrypted copies
 * don't pile up on the phone.
 */

const EXPORT_DIR = 'mizan-backups';

function exportDir(): Directory {
  return new Directory(Paths.cache, EXPORT_DIR);
}

export const expoBackupFileIO: BackupFileIO = {
  async writeExport(name, text) {
    const dir = exportDir();
    if (dir.exists) dir.delete();
    dir.create({ intermediates: true });
    const file = new File(dir, name);
    file.create({ overwrite: true });
    await file.write(text);
    return file.uri;
  },

  fileSize(uri) {
    const size = new File(uri).size;
    return typeof size === 'number' && size > 0 ? size : null;
  },

  readText: (uri) => new File(uri).text(),

  canShare: () => Sharing.isAvailableAsync(),

  async share(uri, dialogTitle) {
    await Sharing.shareAsync(uri, { mimeType: 'application/octet-stream', UTI: 'public.data', dialogTitle });
  },

  async pick() {
    const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
    if (result.canceled) return null;
    const asset = result.assets[0];
    return asset ? { uri: asset.uri, name: asset.name } : null;
  },

  async clearExports() {
    const dir = exportDir();
    if (dir.exists) dir.delete();
  },
};
