import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { palette } from './src/theme/palette';

// Placeholder until the jar screen lands (Phase 0 physics spike).
export default function App() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Mizan</Text>
      <Text style={styles.subtitle}>Every good deed, a marble in the jar.</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.parchment,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 32, color: palette.ink, fontWeight: '600' },
  subtitle: { marginTop: 8, color: palette.ink, opacity: 0.7 },
});
