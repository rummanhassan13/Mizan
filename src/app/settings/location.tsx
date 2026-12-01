import { useMemo, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useLanguage, useTranslation } from '../../i18n';
import { cityLabel, countryName, locateDevice, placeFromCity, searchCities, settingsPatchForPlace, type Place } from '../../location';
import { asrLabel, methodName } from '../../prayer';
import { useMizanActions, useSettings } from '../../store';
import { useTheme } from '../../theme';
import { Button, Header, ListItem, ListSection, Screen, Text, TextField } from '../../ui';
import { Notice } from '../../features/settings/components/Notice';
import { methodSuggestion, placeSummary } from '../../features/settings/location';
import { goBackToSettings } from '../../features/settings/navigation';
import { refreshRemindersSoon } from '../../features/settings/sync';
import { useSettingsStrings } from '../../features/settings/useSettingsStrings';
import { openExternal } from '../../security/externalScreen';

type LocateState = 'idle' | 'locating' | 'denied' | 'blocked' | 'unavailable';

/** Location for prayer times: the device's approximate position, or an offline city search. */
export default function LocationSettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const s = useSettingsStrings();
  const settings = useSettings();
  const { setSettings } = useMizanActions();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<LocateState>('idle');
  const [saved, setSaved] = useState<string | null>(null);

  const current = placeSummary(settings, lang);
  const results = useMemo(
    () => (query.trim() ? searchCities(query, { limit: 10, preferCountry: settings.countryCode ?? undefined }) : []),
    [query, settings.countryCode],
  );

  const apply = (place: Place) => {
    const previousCountry = settings.countryCode;
    const patch = settingsPatchForPlace(place);
    setSettings(patch);
    refreshRemindersSoon();
    setQuery('');
    setSaved(s('locationSaved', { place: placeSummary(patch, lang) ?? '' }));

    const suggestion = methodSuggestion(settings, previousCountry, patch.countryCode);
    if (suggestion && patch.countryCode) {
      Alert.alert(
        s('suggestTitle', { country: countryName(patch.countryCode, lang) }),
        s('suggestBody', { method: methodName(suggestion.method, lang), asr: asrLabel(suggestion.asr, lang) }),
        [
          { text: s('suggestKeep'), style: 'cancel' },
          {
            text: s('suggestUse'),
            onPress: () => {
              setSettings({ calcMethod: suggestion.method, asrMethod: suggestion.asr, highLatRule: suggestion.highLatitudeRule });
              refreshRemindersSoon();
            },
          },
        ],
      );
    }
  };

  const locate = async () => {
    setState('locating');
    setSaved(null);
    try {
      const r = await locateDevice();
      if (r.status === 'ok') {
        setState('idle');
        apply(r.place);
      } else {
        setState(r.status);
      }
    } catch {
      setState('unavailable');
    }
  };

  const remove = () => {
    setSettings({ lat: null, lng: null, city: null, countryCode: settings.countryCode });
    refreshRemindersSoon();
    setSaved(null);
  };

  const problem =
    state === 'denied' ? t('onboarding.location.denied') : state === 'blocked' ? s('locationBlocked') : state === 'unavailable' ? s('locationUnavailable') : null;

  return (
    <Screen header={<Header title={t('settings.location')} onBack={goBackToSettings} size="compact" />} keyboardAvoiding testID="location-settings">
      <Text variant="callout" tone="muted">
        {t('onboarding.location.body')}
      </Text>

      <ListSection title={s('locationCurrent')}>
        <ListItem icon="location" title={current ?? t('settings.locationNotSet')} testID="location-current" />
        {current ? (
          <ListItem title={s('removeLocation')} subtitle={s('removeLocationHint')} destructive onPress={remove} testID="location-remove" />
        ) : null}
      </ListSection>

      {saved ? (
        <Notice icon="check" live testID="location-saved">
          {saved}
        </Notice>
      ) : null}

      <Button
        label={state === 'locating' ? t('onboarding.location.locating') : t('onboarding.location.useMyLocation')}
        icon="location"
        onPress={() => void locate()}
        loading={state === 'locating'}
        disabled={state === 'locating'}
        fullWidth
        testID="location-use-device"
      />

      {problem ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Notice live>{problem}</Notice>
          {state === 'blocked' ? (
            <Button label={s('openSystemSettings')} variant="secondary" onPress={() => void openExternal(() => Linking.openSettings())} testID="location-open-settings" />
          ) : null}
        </View>
      ) : null}

      <View style={{ gap: theme.spacing.sm }}>
        <TextField
          label={t('onboarding.location.orCity')}
          value={query}
          onChangeText={setQuery}
          placeholder={t('onboarding.location.cityPlaceholder')}
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          testID="location-search"
        />
        {query.trim() && results.length === 0 ? (
          <Text variant="callout" tone="muted" accessibilityLiveRegion="polite">
            {t('onboarding.location.noResults')}
          </Text>
        ) : null}
        {results.length > 0 ? (
          <ListSection>
            {results.map((city) => (
              <ListItem
                key={city.id}
                icon="location"
                title={cityLabel(city, lang)}
                onPress={() => apply(placeFromCity(city))}
                testID={`location-city-${city.id}`}
              />
            ))}
          </ListSection>
        ) : null}
      </View>
    </Screen>
  );
}
