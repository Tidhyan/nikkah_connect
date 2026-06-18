import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/src/store/authStore';

export default function Index() {
  const router = useRouter();
  const { token, user, isLoading } = useAuthStore();

  useEffect(() => {
    if (!isLoading) {
      if (!token) {
        router.replace('/(auth)/welcome');
      } else if (!user?.profile_completed) {
        router.replace('/profile-setup');
      } else {
        router.replace('/(tabs)/discover');
      }
    }
  }, [token, user, isLoading]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1a1a1a' }}>
      <ActivityIndicator size="large" color="#10B981" />
    </View>
  );
}
