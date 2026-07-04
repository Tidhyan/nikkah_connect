import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import api from '@/src/api/client';

interface Counselor {
  counselor_id: string;
  name: string;
  title: string;
  specialties: string[];
  languages: string[];
  rating: number;
  sessions: number;
  price_per_session: number;
  photo: string;
  bio: string;
}

export default function CounselorsScreen() {
  const router = useRouter();
  const [counselors, setCounselors] = useState<Counselor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCounselors();
  }, []);

  const loadCounselors = async () => {
    try {
      const response = await api.get('/counselors');
      setCounselors(response.data.counselors || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const bookCounselor = async (counselorId: string) => {
    Alert.alert(
      'Réserver une séance',
      'Voulez-vous réserver une séance avec ce conseiller ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Confirmer',
          onPress: async () => {
            try {
              const tomorrow = new Date();
              tomorrow.setDate(tomorrow.getDate() + 1);
              await api.post(
                `/counselors/book?counselor_id=${counselorId}&session_date=${tomorrow.toISOString()}`,
                {}
              );
              Alert.alert('Succès', 'Séance réservée avec succès !');
            } catch (error) {
              Alert.alert('Erreur', 'Impossible de réserver');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <LinearGradient colors={['#1a1a1a', '#0f3a2e']} style={styles.container}>
        <ActivityIndicator size="large" color="#10B981" style={{ flex: 1 }} />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#1a1a1a', '#0f3a2e']} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={28} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.title}>Conseillers</Text>
          <View style={{ width: 28 }} />
        </View>

        <View style={styles.hero}>
          <Ionicons name="heart-circle" size={64} color="#10B981" />
          <Text style={styles.heroTitle}>Conseillers Matrimoniaux</Text>
          <Text style={styles.heroSubtitle}>
            Consultez des experts certifiés pour vous préparer au mariage islamique
          </Text>
        </View>

        {counselors.map((counselor) => (
          <View key={counselor.counselor_id} style={styles.counselorCard}>
            <Image source={{ uri: counselor.photo }} style={styles.photo} />
            <View style={styles.info}>
              <Text style={styles.name}>{counselor.name}</Text>
              <Text style={styles.titleText}>{counselor.title}</Text>
              
              <View style={styles.stats}>
                <View style={styles.stat}>
                  <Ionicons name="star" size={16} color="#FFD700" />
                  <Text style={styles.statText}>{counselor.rating}</Text>
                </View>
                <View style={styles.stat}>
                  <Ionicons name="people" size={16} color="#9CA3AF" />
                  <Text style={styles.statText}>{counselor.sessions} sessions</Text>
                </View>
              </View>

              <View style={styles.tags}>
                {counselor.specialties.slice(0, 2).map((s, i) => (
                  <View key={i} style={styles.tag}>
                    <Text style={styles.tagText}>{s}</Text>
                  </View>
                ))}
              </View>

              <Text style={styles.bio}>{counselor.bio}</Text>

              <View style={styles.footer}>
                <Text style={styles.price}>{counselor.price_per_session}€/session</Text>
                <TouchableOpacity
                  style={styles.bookButton}
                  onPress={() => bookCounselor(counselor.counselor_id)}
                >
                  <Text style={styles.bookText}>Réserver</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#ffffff' },
  hero: { alignItems: 'center', marginBottom: 32 },
  heroTitle: { fontSize: 24, fontWeight: 'bold', color: '#ffffff', marginTop: 12 },
  heroSubtitle: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 8, paddingHorizontal: 16 },
  counselorCard: { backgroundColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 16, padding: 16, marginBottom: 16, flexDirection: 'row', gap: 12 },
  photo: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#2d2d2d' },
  info: { flex: 1 },
  name: { color: '#ffffff', fontSize: 18, fontWeight: 'bold' },
  titleText: { color: '#10B981', fontSize: 13, marginTop: 2 },
  stats: { flexDirection: 'row', gap: 12, marginTop: 6 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { color: '#D1D5DB', fontSize: 12 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  tag: { backgroundColor: 'rgba(16, 185, 129, 0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  tagText: { color: '#10B981', fontSize: 11 },
  bio: { color: '#9CA3AF', fontSize: 12, marginTop: 8, lineHeight: 16 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  price: { color: '#FFD700', fontSize: 16, fontWeight: 'bold' },
  bookButton: { backgroundColor: '#10B981', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  bookText: { color: '#ffffff', fontWeight: '600' },
});
