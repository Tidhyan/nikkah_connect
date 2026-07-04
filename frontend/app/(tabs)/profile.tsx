import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useAuthStore } from '@/src/store/authStore';
import { getMe } from '@/src/api/client';

export default function Profile() {
  const router = useRouter();
  const { user, logout, setUser } = useAuthStore();
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const response = await getMe();
      setProfile(response.data.profile);
    } catch (error) {
      console.error('Error loading profile:', error);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Déconnexion',
      'Êtes-vous sûr de vouloir vous déconnecter ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Déconnexion',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(auth)/welcome');
          },
        },
      ]
    );
  };

  const photos = profile?.photos || [];

  return (
    <LinearGradient colors={['#1a1a1a', '#0f3a2e']} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.title}>Mon Profil</Text>
          <TouchableOpacity onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={28} color="#EF4444" />
          </TouchableOpacity>
        </View>

        {/* Photos */}
        {photos.length > 0 && (
          <View style={styles.photosContainer}>
            <Image source={{ uri: photos[0] }} style={styles.mainPhoto} />
            {photos.length > 1 && (
              <View style={styles.smallPhotos}>
                {photos.slice(1, 4).map((photo: string, index: number) => (
                  <Image key={index} source={{ uri: photo }} style={styles.smallPhoto} />
                ))}
              </View>
            )}
          </View>
        )}

        {/* User Info */}
        <View style={styles.infoCard}>
          <View style={styles.nameContainer}>
            <Text style={styles.name}>
              {user?.name}, {profile?.age || '?'}
            </Text>
            {user?.verified && (
              <Ionicons name="checkmark-circle" size={24} color="#10B981" />
            )}
          </View>

          {profile?.city && (
            <View style={styles.infoRow}>
              <Ionicons name="location" size={20} color="#10B981" />
              <Text style={styles.infoText}>
                {profile.city}, {profile.country}
              </Text>
            </View>
          )}

          {profile?.profession && (
            <View style={styles.infoRow}>
              <Ionicons name="briefcase" size={20} color="#10B981" />
              <Text style={styles.infoText}>{profile.profession}</Text>
            </View>
          )}

          {profile?.education && (
            <View style={styles.infoRow}>
              <Ionicons name="school" size={20} color="#10B981" />
              <Text style={styles.infoText}>{profile.education}</Text>
            </View>
          )}

          {profile?.religious_practice && (
            <View style={styles.infoRow}>
              <Ionicons name="moon" size={20} color="#10B981" />
              <Text style={styles.infoText}>{profile.religious_practice}</Text>
            </View>
          )}
        </View>

        {/* Bio */}
        {profile?.bio && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>À propos</Text>
            <Text style={styles.bioText}>{profile.bio}</Text>
          </View>
        )}

        {/* Marriage Vision */}
        {profile?.marriage_vision && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Vision du mariage</Text>
            <Text style={styles.bioText}>{profile.marriage_vision}</Text>
          </View>
        )}

        {/* Premium Badge */}
        {user?.is_premium ? (
          <View style={styles.premiumCard}>
            <Ionicons name="star" size={32} color="#FFD700" />
            <Text style={styles.premiumTitle}>Membre Premium</Text>
            <Text style={styles.premiumText}>Profitez de tous les avantages</Text>
          </View>
        ) : (
          <TouchableOpacity style={styles.upgradeCard} onPress={() => router.push('/premium')}>
            <Ionicons name="star-outline" size={32} color="#10B981" />
            <Text style={styles.upgradeTitle}>Passer à Premium</Text>
            <Text style={styles.upgradeText}>Swipes illimités, voir qui vous a liké, et plus</Text>
          </TouchableOpacity>
        )}

        {/* Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Paramètres</Text>
          
          <TouchableOpacity style={styles.settingItem}>
            <Ionicons name="create-outline" size={24} color="#10B981" />
            <Text style={styles.settingText}>Modifier le profil</Text>
            <Ionicons name="chevron-forward" size={24} color="#6B7280" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingItem} onPress={() => router.push('/verify-profile')}>
            <Ionicons name="shield-checkmark-outline" size={24} color="#10B981" />
            <Text style={styles.settingText}>Vérifier mon compte</Text>
            <Ionicons name="chevron-forward" size={24} color="#6B7280" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingItem} onPress={() => router.push('/counselors')}>
            <Ionicons name="people-outline" size={24} color="#10B981" />
            <Text style={styles.settingText}>Conseillers matrimoniaux</Text>
            <Ionicons name="chevron-forward" size={24} color="#6B7280" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingItem}>
            <Ionicons name="settings-outline" size={24} color="#10B981" />
            <Text style={styles.settingText}>Préférences</Text>
            <Ionicons name="chevron-forward" size={24} color="#6B7280" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingItem}>
            <Ionicons name="help-circle-outline" size={24} color="#10B981" />
            <Text style={styles.settingText}>Aide & Support</Text>
            <Ionicons name="chevron-forward" size={24} color="#6B7280" />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingTop: 60,
    gap: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  photosContainer: {
    gap: 12,
  },
  mainPhoto: {
    width: '100%',
    height: 400,
    borderRadius: 16,
  },
  smallPhotos: {
    flexDirection: 'row',
    gap: 12,
  },
  smallPhoto: {
    flex: 1,
    height: 120,
    borderRadius: 12,
  },
  infoCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoText: {
    fontSize: 16,
    color: '#D1D5DB',
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
  },
  bioText: {
    fontSize: 16,
    color: '#D1D5DB',
    lineHeight: 24,
  },
  premiumCard: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  premiumTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFD700',
    marginTop: 8,
  },
  premiumText: {
    fontSize: 14,
    color: '#D1D5DB',
    marginTop: 4,
  },
  upgradeCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#10B981',
  },
  upgradeTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10B981',
    marginTop: 8,
  },
  upgradeText: {
    fontSize: 14,
    color: '#D1D5DB',
    marginTop: 4,
    textAlign: 'center',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  settingText: {
    flex: 1,
    fontSize: 16,
    color: '#ffffff',
  },
});
