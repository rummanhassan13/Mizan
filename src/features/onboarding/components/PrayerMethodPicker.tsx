import { useState } from 'react';
import { View } from 'react-native';
import { useLanguage, useTranslation } from '../../../i18n';
import { countryName } from '../../../location';
import { asrOptions, methodInfo, methodOptions } from '../../../prayer/methods';
import type { CalcMethod } from '../../../prayer/times';
import { useTheme } from '../../../theme';
import { Card, Icon, ListItem, SegmentedControl, Sheet, Text } from '../../../ui';
import type { AsrMethod } from '../draft';
import { useOnboardingStrings } from '../useOnboardingStrings';

export interface PrayerMethodPickerProps {
  method: CalcMethod;
  asr: AsrMethod;
  onMethod: (m: CalcMethod) => void;
  onAsr: (a: AsrMethod) => void;
  /** Country the suggestion is based on, when the method is still its default. */
  suggestedFor?: string | null;
}

/** Calculation method (full name shown, picked from a sheet) and Asr method (Standard / Hanafi). */
export function PrayerMethodPicker({ method, asr, onMethod, onAsr, suggestedFor }: PrayerMethodPickerProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const o = useOnboardingStrings();
  const [open, setOpen] = useState(false);
  const info = methodInfo(method, lang);
  const asrList = asrOptions(lang);
  const asrNow = asrList.find((a) => a.key === asr);

  return (
    <Card padding="lg">
      <View style={{ gap: theme.spacing.md }}>
        <View style={{ gap: theme.spacing.xs }}>
          <Text variant="subheading" accessibilityRole="header">
            {t('onboarding.location.method')}
          </Text>
          <ListItem
            title={info.name}
            subtitle={info.detail}
            chevron
            onPress={() => setOpen(true)}
            accessibilityLabel={`${t('onboarding.location.method')}: ${info.name}`}
            accessibilityHint={o('methodPick')}
            testID="method-open"
          />
          <Text variant="caption" tone="muted">
            {suggestedFor ? `${o('methodFor', { country: countryName(suggestedFor, lang) })}. ` : ''}
            {t('onboarding.location.methodHint')}
          </Text>
        </View>

        <View style={{ gap: theme.spacing.xs }}>
          <Text variant="subheading" accessibilityRole="header">
            {t('onboarding.location.asr')}
          </Text>
          <SegmentedControl<AsrMethod>
            segments={asrList.map((a) => ({ value: a.key, label: a.label, accessibilityLabel: `${a.label}. ${a.description}` }))}
            value={asr}
            onChange={onAsr}
            accessibilityLabel={t('onboarding.location.asr')}
            testID="asr"
          />
          <Text variant="caption" tone="muted">
            {asrNow ? `${asrNow.description}. ` : ''}
            {t('onboarding.location.asrHint')}
          </Text>
        </View>
      </View>

      <Sheet visible={open} onClose={() => setOpen(false)} title={o('methodPick')} testID="method-sheet">
        <View>
          {methodOptions(lang).map((m) => (
            <ListItem
              key={m.key}
              title={m.name}
              subtitle={`${m.region} · ${m.detail}`}
              trailing={m.key === method ? <Icon name="check" color={theme.colors.accentText} /> : undefined}
              onPress={() => {
                onMethod(m.key);
                setOpen(false);
              }}
              accessibilityLabel={o('methodA11y', { name: m.name, detail: `${m.region}. ${m.detail}` })}
              accessibilityHint={m.key === method ? t('common.selected') : undefined}
              testID={`method-${m.key}`}
            />
          ))}
        </View>
      </Sheet>
    </Card>
  );
}
