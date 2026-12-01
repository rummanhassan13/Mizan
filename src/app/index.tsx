import { Text, View } from 'react-native';
import { palette } from '../theme/palette';

export default function Home() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.parchment }}>
      <Text style={{ fontSize: 32, color: palette.ink }}>Mizan</Text>
    </View>
  );
}
