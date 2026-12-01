import { useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { useLanguage, useTranslation } from '../../../i18n';
import {
  cityLabel,
  countryName,
  locateDevice,
  placeFromCity,
  searchCities,
  type Place,
} from '../../../location';
import { useTheme } from '../../../theme';
import { Button, Card, Icon, ListItem, Text, TextField } from '../../../ui';
import { useOnboardingStrings } from '../useOnboardingStrings';
import { openExternal } from '../../../security/externalScreen';

export interface LocationPickerProps {
  place: Place | null;
  onChange: (place: Place | null) => void;
}

type LocateState = 'idle' | 'locating' | 'denied' | 'blocked' | 'unavailable';

/** A short readable name for a place: "Karachi, Pakistan". */
export function placeLabel(place: Place, language: 'en' | 'ur'): string {
  const parts = [place.city, place.countryCode ? countryName(place.countryCode, language) : null].filter(Boolean);
  if (parts.length) return parts.join(language === 'ur' ? '، ' : ', ');
  return `${place.latitude.toFixed(2)}, ${place.longitude.toFixed(2)}`;
}

/**
 * "Use my location" (approximate, with a plain rationale first) or an
 * offline city search. Location is optional: the user can set it later.
 */
export function LocationPicker({ place, onChange }: LocationPickerProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const lang = useLanguage();
  const o = useOnboardingStrings();
  const [state, setState] = useState<LocateState>('idle');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(place === null);

  const results = useMemo(() => (query.trim() ? searchCities(query, { limit: 8 }) : []), [query]);

  const locate = async () => {
    setState('locating');
    try {
      const r = await locateDevice();
      if (r.status === 'ok') {
        onChange(r.place);
        setSearching(false);
        setState('idle');
      } else {
        setState(r.status);
      }
    } catch {
      setState('unavailable');
    }
  };

  if (place && !searching) {
    return (
      <Card padding="lg" tone="raised">
        <View style={{ gap: theme.spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
            <Icon name="location" color={theme.colors.accentText} />
            <Text variant="bodyStrong" style={{ flex: 1 }} accessibilityLiveRegion="polite">
              {t('onboarding.location.selected', { place: placeLabel(place, lang) })}
            </Text>
          </View>
          <Button
            label={o('changePlace')}
            variant="ghost"
            size="sm"
            onPress={() => {
              setSearching(true);
              setState('idle');
            }}
            testID="location-change"
          />
        </View>
      </Card>
    );
  }

  const message =
    state === 'denied'
      ? t('onboarding.location.denied')
      : state === 'blocked'
        ? o('locationBlocked')
        : state === 'unavailable'
          ? o('locationUnavailable')
          : null;

  return (
    <View style={{ gap: theme.spacing.md }}>
      <Card padding="lg">
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="callout" tone="muted">
            {o('locationRationale')}
          </Text>
          <Button
            label={state === 'locating' ? t('onboarding.location.locating') : t('onboarding.location.useMyLocation')}
            icon="location"
            onPress={locate}
            loading={state === 'locating'}
            disabled={state === 'locating'}
            fullWidth
            testID="location-device"
          />
          {message ? (
            <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
              {message}
            </Text>
          ) : null}
          {state === 'blocked' ? (
            <Button label={o('openPhoneSettings')} variant="ghost" size="sm" onPress={() => void openExternal(() => Linking.openSettings())} />
          ) : null}
        </View>
      </Card>

      <View style={{ gap: theme.spacing.xs }}>
        <TextField
          label={t('onboarding.location.orCity')}
          placeholder={t('onboarding.location.cityPlaceholder')}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          testID="location-search"
        />
        {query.trim() && results.length === 0 ? (
          <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
            {t('onboarding.location.noResults')}
          </Text>
        ) : null}
        {results.map((city) => (
          <ListItem
            key={city.id}
            title={cityLabel(city, lang)}
            icon="location"
            onPress={() => {
              onChange(placeFromCity(city));
              setQuery('');
              setSearching(false);
            }}
            testID={`city-${city.id}`}
          />
        ))}
        {place ? (
          <Button label={t('common.cancel')} variant="ghost" size="sm" onPress={() => setSearching(false)} />
        ) : null}
      </View>
    </View>
  );
}
