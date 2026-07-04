import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import api from '@/src/api/client';
import { useAuthStore } from '@/src/store/authStore';

export default function VerifyProfile() {
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const [selfie, setSelfie] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const takeSelfie = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission requise', 'Nous avons besoin d\'accéder à la caméra');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setSelfie(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const pickFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission requise', 'Nous avons besoin d\'accéder à vos photos');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setSelfie(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const submitVerification = async () => {
    if (!selfie) {
      Alert.alert('Erreur', 'Veuillez prendre un selfie');
      return;
    }

    setLoading(true);
    try {
      // Use FormData for the AI verification
      const formData = new FormData();
      formData.append('verification_photo', selfie);
      
      const response = await api.post('/verification/ai-verify', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      
      setResult(response.data.analysis);
      
      if (response.data.auto_approved) {
        setUser({ ...user!, verified: true });
        Alert.alert(
          'Succès !',
          'Votre profil a été vérifié automatiquement ! ✓',
          [{ text: 'OK', onPress: () => router.back() }]
        );
      } else {
        Alert.alert(
          'En attente',
          'Votre vérification est en cours de traitement manuel. Vous recevrez une notification.'
        );
      }
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.detail || 'Erreur de vérification');
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={['#1a1a1a', '#0f3a2e']} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={28} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.title}>Vérification</Text>
          <View style={{ width: 28 }} />
        </View>

        <View style={styles.hero}>
          <View style={styles.iconCircle}>
            <Ionicons name="shield-checkmark" size={48} color="#10B981" />
          </View>
          <Text style={styles.heroTitle}>Vérifiez votre profil</Text>
          <Text style={styles.heroSubtitle}>
            Obtenez un badge vérifié en soumettant un selfie
          </Text>
        </View>

        <View style={styles.benefitsCard}>
          <Text style={styles.benefitsTitle}>Avantages du badge vérifié</Text>
          {[
            { icon: 'shield-checkmark', text: 'Confiance accrue des autres membres' },
            { icon: 'trending-up', text: '3x plus de matchs' },
            { icon: 'star', text: 'Plus de visibilité dans les recherches' },
            { icon: 'lock-closed', text: 'Protection contre les faux profils' },
          ].map((b, i) => (
            <View key={i} style={styles.benefit}>
              <Ionicons name={b.icon as any} size={20} color="#10B981" />
              <Text style={styles.benefitText}>{b.text}</Text>
            </View>
          ))}
        </View>

        <View style={styles.selfieSection}>
          {selfie ? (
            <View style={styles.selfieContainer}>
              <Image source={{ uri: selfie }} style={styles.selfiePreview} />
              <TouchableOpacity style={styles.retakeButton} onPress={() => setSelfie(null)}>
                <Ionicons name="refresh" size={20} color="#ffffff" />
                <Text style={styles.retakeText}>Reprendre</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.buttonsRow}>
              <TouchableOpacity style={styles.actionButton} onPress={takeSelfie}>
                <Ionicons name="camera" size={32} color="#10B981" />
                <Text style={styles.actionText}>Caméra</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionButton} onPress={pickFromGallery}>
                <Ionicons name="images" size={32} color="#10B981" />
                <Text style={styles.actionText}>Galerie</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {result && (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>Analyse IA</Text>
            <Text style={styles.resultText}>{result}</Text>
          </View>
        )}

        {selfie && (
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.buttonDisabled]}
            onPress={submitVerification}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={24} color="#ffffff" />
                <Text style={styles.submitText}>Soumettre pour vérification IA</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        <View style={styles.tips}>
          <Text style={styles.tipsTitle}>Conseils pour une bonne vérification :</Text>
          <Text style={styles.tipsText}>• Visage clairement visible</Text>
          <Text style={styles.tipsText}>• Bon éclairage</Text>
          <Text style={styles.tipsText}>• Aucun filtre ou modification</Text>
          <Text style={styles.tipsText}>• Photo récente</Text>
        </View>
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
  iconCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(16, 185, 129, 0.2)', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  heroTitle: { fontSize: 24, fontWeight: 'bold', color: '#ffffff' },
  heroSubtitle: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 8, paddingHorizontal: 16 },
  benefitsCard: { backgroundColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 16, padding: 20, marginBottom: 24 },
  benefitsTitle: { color: '#ffffff', fontSize: 16, fontWeight: 'bold', marginBottom: 12 },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  benefitText: { color: '#D1D5DB', fontSize: 14, flex: 1 },
  selfieSection: { marginBottom: 24 },
  selfieContainer: { alignItems: 'center' },
  selfiePreview: { width: 200, height: 200, borderRadius: 100, borderWidth: 4, borderColor: '#10B981' },
  retakeButton: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255, 255, 255, 0.1)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginTop: 16 },
  retakeText: { color: '#ffffff', fontSize: 14 },
  buttonsRow: { flexDirection: 'row', gap: 12, justifyContent: 'center' },
  actionButton: { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 2, borderColor: 'rgba(16, 185, 129, 0.3)', borderStyle: 'dashed' },
  actionText: { color: '#10B981', fontSize: 14, marginTop: 8, fontWeight: '600' },
  resultCard: { backgroundColor: 'rgba(16, 185, 129, 0.1)', borderRadius: 12, padding: 16, marginBottom: 16, borderLeftWidth: 4, borderLeftColor: '#10B981' },
  resultTitle: { color: '#10B981', fontSize: 14, fontWeight: 'bold', marginBottom: 8 },
  resultText: { color: '#D1D5DB', fontSize: 13, lineHeight: 20 },
  submitButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#10B981', padding: 16, borderRadius: 12, gap: 8, marginTop: 8 },
  buttonDisabled: { opacity: 0.6 },
  submitText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  tips: { marginTop: 24, backgroundColor: 'rgba(255, 255, 255, 0.03)', borderRadius: 12, padding: 16 },
  tipsTitle: { color: '#FFD700', fontSize: 14, fontWeight: 'bold', marginBottom: 8 },
  tipsText: { color: '#9CA3AF', fontSize: 13, marginTop: 4 },
});
