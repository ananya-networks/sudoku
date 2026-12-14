import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

export default function HomeRoute() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sudoku</Text>
      <Link href="/game" style={styles.link}>
        Open game
      </Link>
      <Link href="/profile" style={styles.link}>
        Profile
      </Link>
      <Link href="/settings" style={styles.link}>
        Settings
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    backgroundColor: '#F5F4EF',
  },
  title: {
    color: '#243A32',
    fontSize: 32,
    fontWeight: '700',
  },
  link: {
    color: '#41695A',
    fontSize: 18,
  },
});
