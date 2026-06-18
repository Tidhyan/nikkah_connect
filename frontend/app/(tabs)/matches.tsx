import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { getMatches } from '@/src/api/client';

interface Match {
  match_id: string;
  created_at: string;
  user: {
    user_id: string;
    name: string;
    verified: boolean;
    profile: {
      age?: number;
      city?: string;
      photos?: string[];
      profession?: string;
    };
  };
}

export default function Matches() {
  const router = useRouter();
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadMatches();
  }, []);

  const loadMatches = async () => {
    setLoading(true);
    try {
      const response = await getMatches();
      setMatches(response.data.matches || []);
    } catch (error) {
      console.error('Error loading matches:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderMatch = ({ item }: { item: Match }) => {
    const photo = item.user.profile.photos?.[0];

    return (
      <TouchableOpacity
        style={styles.matchCard}
        onPress={() => router.push(`/chat/${item.match_id}`)}
      >
        <Image
          source={{ uri: photo || 'https://via.placeholder.com/100' }}
          style={styles.matchPhoto}
        />
        <View style={styles.matchInfo}>
          <View style={styles.matchHeader}>
            <Text style={styles.matchName}>
              {item.user.name}, {item.user.profile.age || '?'}
            </Text>
            {item.user.verified && (
              <Ionicons name="checkmark-circle" size={16} color="#10B981" />
            )}
          </View>
          {item.user.profile.city && (
            <Text style={styles.matchLocation}>{item.user.profile.city}</Text>
          )}
          {item.user.profile.profession && (
            <Text style={styles.matchProfession}>{item.user.profile.profession}</Text>
          )}
        </View>
        <Ionicons name="chevron-forward" size={24} color="#6B7280" />
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <LinearGradient colors={['#1a1a1a', '#0f3a2e']} style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#10B981" />
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#1a1a1a', '#0f3a2e']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Mes Matchs</Text>
        <TouchableOpacity onPress={loadMatches}>
          <Ionicons name="refresh" size={24} color="#10B981" />
        </TouchableOpacity>
      </View>

      {matches.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="people-outline" size={80} color="#6B7280" />
          <Text style={styles.emptyTitle}>Aucun match pour le moment</Text>
          <Text style={styles.emptyText}>
            Continuez à swiper pour trouver des personnes qui vous correspondent
          </Text>
        </View>
      ) : (
        <FlatList
          data={matches}
          renderItem={renderMatch}
          keyExtractor={(item) => item.match_id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 24,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  listContent: {
    padding: 20,
    gap: 12,
  },
  matchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  matchPhoto: {
    width: 70,
    height: 70,
    borderRadius: 35,
  },
  matchInfo: {
    flex: 1,
    gap: 4,
  },
  matchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  matchName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
  },
  matchLocation: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  matchProfession: {
    fontSize: 14,
    color: '#9CA3AF',
  },
});
