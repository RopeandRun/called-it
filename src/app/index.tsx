import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { useGame } from '../state/game';
import { color } from '../theme';

export default function Index() {
  const { ready, groupId } = useGame();
  if (!ready) return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  return <Redirect href={groupId ? '/theories' : '/welcome'} />;
}
