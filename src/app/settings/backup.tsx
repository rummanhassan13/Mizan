import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from '../../i18n';
import { exportBackupFile, getLockSettings, isLockEnabled, pickBackupFile, readBackupFile, type PickedBackupFile } from '../../security';
import { useMizanActions, useSettings } from '../../store';
import { useTheme } from '../../theme';
import { Button, Header, ListSection, Screen, Text, TextField } from '../../ui';
import { Notice } from '../../features/settings/components/Notice';
import { PassphraseMeter } from '../../features/settings/components/PassphraseMeter';
import { backupProblem, type BackupProblem } from '../../features/settings/backupErrors';
import { goBackToSettings } from '../../features/settings/navigation';
import { exportFormIssue } from '../../features/settings/passphrase';
import { refreshRemindersSoon } from '../../features/settings/sync';
import { useLanguageSwitch } from '../../features/settings/useLanguageSwitch';
import { useSettingsStrings } from '../../features/settings/useSettingsStrings';

type Busy = null | 'export' | 'pick' | 'import';

/** Encrypted backup: export with a passphrase to the share sheet, or restore from a file. */
export default function BackupSettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const s = useSettingsStrings();
  const settings = useSettings();
  const { exportBackup, importBackup, setSettings } = useMizanActions();
  const switchLanguage = useLanguageSwitch();

  const [busy, setBusy] = useState<Busy>(null);
  const [show, setShow] = useState(false);
  const [pass, setPass] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [exportMsg, setExportMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [file, setFile] = useState<PickedBackupFile | null>(null);
  const [importPass, setImportPass] = useState('');
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const issue = exportFormIssue(pass, confirm);
  const issueText =
    !touched || !issue ? null : issue === 'too_short' ? t('settings.backup.passphraseTooShort') : t('settings.backup.passphraseMismatch');

  const problemText = (p: BackupProblem): string => {
    switch (p) {
      case 'wrongPassphrase':
        return t('settings.backup.wrongPassphrase');
      case 'invalidFile':
        return t('settings.backup.invalidFile');
      case 'newerVersion':
        return s('errorNewerVersion');
      case 'damaged':
        return s('errorDamaged');
      case 'unreadable':
        return s('errorUnreadable');
      case 'shareUnavailable':
        return s('errorShare');
      case 'weakPassphrase':
        return t('settings.backup.passphraseTooShort');
      case 'invalidData':
        return s('errorInvalidData');
      default:
        return s('errorUnknown');
    }
  };

  const doExport = async () => {
    setTouched(true);
    if (issue) return;
    setBusy('export');
    setExportMsg(null);
    try {
      await exportBackupFile(exportBackup(), pass, { dialogTitle: t('settings.backup.title') });
      setPass('');
      setConfirm('');
      setTouched(false);
      setExportMsg({ ok: true, text: `${t('settings.backup.exported')} ${s('exportSaveTip')}` });
    } catch (e) {
      setExportMsg({ ok: false, text: problemText(backupProblem(e)) });
    } finally {
      setBusy(null);
    }
  };

  const pick = async () => {
    setBusy('pick');
    setImportMsg(null);
    try {
      const picked = await pickBackupFile();
      if (picked) setFile(picked);
    } catch {
      setImportMsg({ ok: false, text: s('errorUnreadable') });
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    if (!file) return;
    setBusy('import');
    setImportMsg(null);
    try {
      const data = await readBackupFile(file, importPass);
      const previousLanguage = settings.language;
      const restored = importBackup(data);
      // The PIN lives in this phone's secure storage, not in the backup: keep the flags truthful.
      const [lockOn, lockSettings] = await Promise.all([isLockEnabled(), getLockSettings()]);
      setSettings({ appLockEnabled: lockOn, appLockBiometric: lockOn && lockSettings.biometrics });
      refreshRemindersSoon();
      setFile(null);
      setImportPass('');
      setImportMsg({ ok: true, text: `${t('settings.backup.imported')} ${s('restoredLockNote')}` });
      if (restored.settings.language !== previousLanguage) await switchLanguage(restored.settings.language);
    } catch (e) {
      setImportMsg({ ok: false, text: problemText(backupProblem(e)) });
    } finally {
      setBusy(null);
    }
  };

  const confirmRestore = () => {
    Alert.alert(s('restoreTitle'), s('restoreBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: s('restoreAction'), style: 'destructive', onPress: () => void restore() },
    ]);
  };

  const showToggle = (
    <Button
      label={show ? s('hidePassphrase') : s('showPassphrase')}
      variant="ghost"
      size="sm"
      onPress={() => setShow((v) => !v)}
      style={{ alignSelf: 'flex-start' }}
      testID="backup-show"
    />
  );

  return (
    <Screen header={<Header title={t('settings.backup.title')} onBack={goBackToSettings} size="compact" />} keyboardAvoiding testID="backup-settings">
      <Text variant="callout" tone="muted">
        {t('settings.backup.hint')}
      </Text>

      <ListSection title={s('exportSection')}>
        <View style={{ padding: theme.spacing.lg, gap: theme.spacing.md }}>
          <TextField
            label={t('settings.backup.passphrase')}
            value={pass}
            onChangeText={setPass}
            secureTextEntry={!show}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="newPassword"
            testID="backup-passphrase"
          />
          <PassphraseMeter passphrase={pass} />
          <TextField
            label={t('settings.backup.passphraseConfirm')}
            value={confirm}
            onChangeText={setConfirm}
            onBlur={() => setTouched(true)}
            secureTextEntry={!show}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="newPassword"
            error={issueText}
            testID="backup-passphrase-confirm"
          />
          {showToggle}
          <Text variant="caption" tone="muted">
            {t('settings.backup.passphraseHint')} {s('passphraseTip')}
          </Text>
          <Button
            label={busy === 'export' ? t('settings.backup.exporting') : t('settings.backup.export')}
            icon="backup"
            onPress={() => void doExport()}
            loading={busy === 'export'}
            disabled={busy != null || (touched && issue != null) || pass.length === 0}
            fullWidth
            testID="backup-export"
          />
        </View>
      </ListSection>

      {exportMsg ? (
        <Notice icon={exportMsg.ok ? 'check' : 'info'} live testID="backup-export-message">
          {exportMsg.text}
        </Notice>
      ) : null}

      <ListSection title={s('importSection')} footer={t('settings.backup.replaceWarning')}>
        <View style={{ padding: theme.spacing.lg, gap: theme.spacing.md }}>
          {file ? (
            <Text variant="body" testID="backup-file-name">
              {s('pickedFile', { name: file.name })}
            </Text>
          ) : null}
          <Button
            label={s('pickFile')}
            icon="restore"
            variant={file ? 'ghost' : 'secondary'}
            onPress={() => void pick()}
            loading={busy === 'pick'}
            disabled={busy != null}
            testID="backup-pick"
          />
          {file ? (
            <>
              <TextField
                label={t('settings.backup.passphrase')}
                value={importPass}
                onChangeText={setImportPass}
                secureTextEntry={!show}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                textContentType="password"
                testID="backup-import-passphrase"
              />
              <Button
                label={busy === 'import' ? t('settings.backup.importing') : t('settings.backup.import')}
                icon="restore"
                onPress={confirmRestore}
                loading={busy === 'import'}
                disabled={busy != null || importPass.length === 0}
                fullWidth
                testID="backup-restore"
              />
            </>
          ) : null}
        </View>
      </ListSection>

      {importMsg ? (
        <Notice icon={importMsg.ok ? 'check' : 'info'} live testID="backup-import-message">
          {importMsg.text}
        </Notice>
      ) : null}
    </Screen>
  );
}
