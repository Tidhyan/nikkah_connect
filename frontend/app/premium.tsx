import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import api from '@/src/api/client';
import { useAuthStore } from '@/src/store/authStore';

interface Plan {
  name: string;
  price: number;
  currency: string;
  duration_days: number;
}

export default function Premium() {
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const [plans, setPlans] = useState<Record<string, Plan>>({});
  const [selectedPlan, setSelectedPlan] = useState<string>('monthly');
  const [loading, setLoading] = useState(false);
  const [showMobileMoney, setShowMobileMoney] = useState(false);
  const [mobileProvider, setMobileProvider] = useState<'orange' | 'mtn' | 'wave'>('orange');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [paymentId, setPaymentId] = useState('');
  const [waitingConfirm, setWaitingConfirm] = useState(false);

  useEffect(() => {
    loadPlans();
  }, []);

  const loadPlans = async () => {
    try {
      const response = await api.get('/premium/plans');
      setPlans(response.data.plans);
    } catch (error) {
      console.error('Error loading plans:', error);
    }
  };

  const handleStripePayment = async () => {
    setLoading(true);
    try {
      const response = await api.post('/premium/checkout-stripe', { plan: selectedPlan });
      if (response.data.checkout_url) {
        await Linking.openURL(response.data.checkout_url);
        Alert.alert(
          'Paiement',
          'Complétez le paiement dans le navigateur puis revenez à l\'app'
        );
      }
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.detail || 'Erreur de paiement');
    } finally {
      setLoading(false);
    }
  };

  const handleMobileMoneyPayment = async () => {
    if (!phoneNumber.trim()) {
      Alert.alert('Erreur', 'Veuillez entrer votre numéro de téléphone');
      return;
    }
    setLoading(true);
    try {
      const response = await api.post('/premium/checkout-mobile-money', {
        plan: selectedPlan,
        provider: mobileProvider,
        phone_number: phoneNumber,
      });
      setPaymentId(response.data.payment_id);
      setWaitingConfirm(true);
      Alert.alert('Confirmation envoyée', `${response.data.message}\n\nCode de test: ${response.data.mock_confirmation_code}`);
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.detail || 'Erreur de paiement');
    } finally {
      setLoading(false);
    }
  };

  const confirmMobileMoney = async () => {
    if (!confirmCode.trim()) {
      Alert.alert('Erreur', 'Veuillez entrer le code');
      return;
    }
    setLoading(true);
    try {
      await api.post(`/premium/confirm-mobile-money/${paymentId}?code=${confirmCode}`);
      Alert.alert('Succès !', 'Vous êtes maintenant Premium 🎉');
      setUser({ ...user!, is_premium: true });
      setShowMobileMoney(false);
      setWaitingConfirm(false);
      router.back();
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.detail || 'Code invalide');
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: 'infinite', text: 'Swipes illimités' },
    { icon: 'heart', text: 'Voir qui vous a liké' },
    { icon: 'star', text: 'Super likes illimités' },
    { icon: 'flash', text: 'Boost de profil hebdomadaire' },
    { icon: 'eye-off', text: 'Mode invisible' },
    { icon: 'search', text: 'Recherche avancée' },
  ];

  return (
    <LinearGradient colors={['#1a1a1a', '#0f3a2e']} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={28} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.title}>Premium</Text>
          <View style={{ width: 28 }} />
        </View>

        <View style={styles.hero}>
          <Ionicons name="star" size={64} color="#FFD700" />
          <Text style={styles.heroTitle}>Nikkah Premium</Text>
          <Text style={styles.heroSubtitle}>
            Débloquez toutes les fonctionnalités et trouvez l'âme sœur plus rapidement
          </Text>
        </View>

        <View style={styles.featuresSection}>
          {features.map((feature, index) => (
            <View key={index} style={styles.featureRow}>
              <View style={styles.featureIcon}>
                <Ionicons name={feature.icon as any} size={20} color="#10B981" />
              </View>
              <Text style={styles.featureText}>{feature.text}</Text>
              <Ionicons name="checkmark-circle" size={20} color="#10B981" />
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Choisissez votre plan</Text>

        {Object.entries(plans).map(([key, plan]) => (
          <TouchableOpacity
            key={key}
            style={[styles.planCard, selectedPlan === key && styles.planCardActive]}
            onPress={() => setSelectedPlan(key)}
          >
            <View style={styles.planLeft}>
              <View style={[styles.radioButton, selectedPlan === key && styles.radioButtonActive]} />
              <View>
                <Text style={styles.planName}>{plan.name}</Text>
                <Text style={styles.planDuration}>
                  {plan.duration_days === 30 && 'Facturé chaque mois'}
                  {plan.duration_days === 90 && 'Facturé tous les 3 mois'}
                  {plan.duration_days === 365 && 'Facturé chaque année - Économisez 33%'}
                </Text>
              </View>
            </View>
            <Text style={styles.planPrice}>{plan.price}€</Text>
          </TouchableOpacity>
        ))}

        <Text style={styles.paymentTitle}>Mode de paiement</Text>

        <TouchableOpacity style={styles.paymentButton} onPress={handleStripePayment} disabled={loading}>
          <Ionicons name="card" size={24} color="#ffffff" />
          <Text style={styles.paymentButtonText}>Carte bancaire (Stripe)</Text>
          {loading && <ActivityIndicator color="#ffffff" />}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.paymentButton, styles.mobileMoneyButton]}
          onPress={() => setShowMobileMoney(true)}
          disabled={loading}
        >
          <Ionicons name="phone-portrait" size={24} color="#ffffff" />
          <Text style={styles.paymentButtonText}>Mobile Money (Orange/MTN/Wave)</Text>
        </TouchableOpacity>

        <View style={styles.securityNote}>
          <Ionicons name="lock-closed" size={16} color="#9CA3AF" />
          <Text style={styles.securityText}>Paiements sécurisés. Annulation possible à tout moment.</Text>
        </View>
      </ScrollView>

      <Modal visible={showMobileMoney} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Mobile Money</Text>
              <TouchableOpacity onPress={() => { setShowMobileMoney(false); setWaitingConfirm(false); }}>
                <Ionicons name="close" size={28} color="#ffffff" />
              </TouchableOpacity>
            </View>

            {!waitingConfirm ? (
              <>
                <Text style={styles.modalLabel}>Choisissez votre opérateur</Text>
                <View style={styles.providersRow}>
                  {['orange', 'mtn', 'wave'].map((provider) => (
                    <TouchableOpacity
                      key={provider}
                      style={[styles.providerButton, mobileProvider === provider && styles.providerButtonActive]}
                      onPress={() => setMobileProvider(provider as any)}
                    >
                      <Text style={[styles.providerText, mobileProvider === provider && styles.providerTextActive]}>
                        {provider.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.modalLabel}>Numéro de téléphone</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="+221 XX XXX XX XX"
                  placeholderTextColor="#6B7280"
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  keyboardType="phone-pad"
                />

                <TouchableOpacity style={styles.modalButton} onPress={handleMobileMoneyPayment} disabled={loading}>
                  {loading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.modalButtonText}>Payer</Text>}
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.modalLabel}>Entrez le code reçu par SMS (Code de test: 1234)</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="Code de confirmation"
                  placeholderTextColor="#6B7280"
                  value={confirmCode}
                  onChangeText={setConfirmCode}
                  keyboardType="number-pad"
                  maxLength={4}
                />

                <TouchableOpacity style={styles.modalButton} onPress={confirmMobileMoney} disabled={loading}>
                  {loading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.modalButtonText}>Confirmer</Text>}
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#ffffff' },
  hero: { alignItems: 'center', marginBottom: 32 },
  heroTitle: { fontSize: 32, fontWeight: 'bold', color: '#FFD700', marginTop: 16 },
  heroSubtitle: { fontSize: 16, color: '#9CA3AF', textAlign: 'center', marginTop: 8, paddingHorizontal: 16 },
  featuresSection: { backgroundColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 16, padding: 20, gap: 16, marginBottom: 32 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(16, 185, 129, 0.2)', justifyContent: 'center', alignItems: 'center' },
  featureText: { flex: 1, fontSize: 16, color: '#ffffff' },
  sectionTitle: { fontSize: 20, fontWeight: 'bold', color: '#ffffff', marginBottom: 16 },
  planCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 2, borderColor: 'transparent' },
  planCardActive: { borderColor: '#10B981', backgroundColor: 'rgba(16, 185, 129, 0.1)' },
  planLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  radioButton: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#6B7280' },
  radioButtonActive: { borderColor: '#10B981', backgroundColor: '#10B981' },
  planName: { fontSize: 16, fontWeight: '600', color: '#ffffff' },
  planDuration: { fontSize: 13, color: '#9CA3AF', marginTop: 2 },
  planPrice: { fontSize: 20, fontWeight: 'bold', color: '#10B981' },
  paymentTitle: { fontSize: 18, fontWeight: 'bold', color: '#ffffff', marginTop: 24, marginBottom: 16 },
  paymentButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#10B981', padding: 16, borderRadius: 12, gap: 12, marginBottom: 12 },
  mobileMoneyButton: { backgroundColor: '#F97316' },
  paymentButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  securityNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 16 },
  securityText: { color: '#9CA3AF', fontSize: 13 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.8)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#1a1a1a', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', color: '#ffffff' },
  modalLabel: { fontSize: 14, color: '#9CA3AF', marginBottom: 12, marginTop: 12 },
  providersRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  providerButton: { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.1)', padding: 14, borderRadius: 12, alignItems: 'center', borderWidth: 2, borderColor: 'transparent' },
  providerButtonActive: { borderColor: '#F97316', backgroundColor: 'rgba(249, 115, 22, 0.1)' },
  providerText: { color: '#9CA3AF', fontWeight: '600' },
  providerTextActive: { color: '#F97316' },
  modalInput: { backgroundColor: 'rgba(255, 255, 255, 0.1)', borderRadius: 12, padding: 16, color: '#ffffff', fontSize: 16, marginBottom: 16 },
  modalButton: { backgroundColor: '#10B981', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  modalButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
