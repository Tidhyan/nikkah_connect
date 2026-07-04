import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

const { width } = Dimensions.get('window');
const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function AdminDashboard() {
  const [authenticated, setAuthenticated] = useState(false);
  const [adminKey, setAdminKey] = useState('');
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('stats');
  const [loading, setLoading] = useState(false);

  const authenticate = async () => {
    if (!adminKey.trim()) {
      Alert.alert('Erreur', 'Entrez la clé admin');
      return;
    }
    setLoading(true);
    try {
      const response = await axios.get(`${BACKEND_URL}/api/admin/stats`, {
        headers: { admin_key: adminKey },
      });
      setStats(response.data);
      setAuthenticated(true);
      loadUsers();
      loadReports();
    } catch (error: any) {
      Alert.alert('Erreur', 'Clé admin invalide');
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/admin/users`, {
        headers: { admin_key: adminKey },
      });
      setUsers(response.data.users || []);
    } catch (error) {
      console.error(error);
    }
  };

  const loadReports = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/admin/reports`, {
        headers: { admin_key: adminKey },
      });
      setReports(response.data.reports || []);
    } catch (error) {
      console.error(error);
    }
  };

  const verifyUser = async (userId: string) => {
    try {
      await axios.put(
        `${BACKEND_URL}/api/admin/verify-user/${userId}`,
        {},
        { headers: { admin_key: adminKey } }
      );
      Alert.alert('Succès', 'Utilisateur vérifié');
      loadUsers();
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de vérifier');
    }
  };

  const blockUser = async (userId: string) => {
    try {
      await axios.put(
        `${BACKEND_URL}/api/admin/block-user/${userId}`,
        {},
        { headers: { admin_key: adminKey } }
      );
      Alert.alert('Succès', 'Utilisateur bloqué');
      loadUsers();
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de bloquer');
    }
  };

  if (!authenticated) {
    return (
      <LinearGradient colors={['#0f172a', '#1e293b']} style={styles.container}>
        <View style={styles.loginContainer}>
          <Ionicons name="shield-checkmark" size={80} color="#10B981" />
          <Text style={styles.loginTitle}>Admin Dashboard</Text>
          <Text style={styles.loginSubtitle}>Nikkah Connect</Text>
          <TextInput
            style={styles.loginInput}
            placeholder="Clé Admin (ex: nikkah-admin-2024)"
            placeholderTextColor="#6B7280"
            value={adminKey}
            onChangeText={setAdminKey}
            secureTextEntry
          />
          <TouchableOpacity style={styles.loginButton} onPress={authenticate} disabled={loading}>
            {loading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.loginButtonText}>Se connecter</Text>}
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#0f172a', '#1e293b']} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Admin Dashboard</Text>
            <Text style={styles.subtitle}>Nikkah Connect</Text>
          </View>
          <TouchableOpacity onPress={() => setAuthenticated(false)}>
            <Ionicons name="log-out" size={28} color="#EF4444" />
          </TouchableOpacity>
        </View>

        <View style={styles.tabs}>
          {['stats', 'users', 'reports'].map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab === 'stats' && 'Stats'}
                {tab === 'users' && 'Users'}
                {tab === 'reports' && 'Reports'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {activeTab === 'stats' && stats && (
          <View style={styles.statsGrid}>
            {[
              { label: 'Total Users', value: stats.total_users, icon: 'people', color: '#3B82F6' },
              { label: 'Verified Users', value: stats.verified_users, icon: 'shield-checkmark', color: '#10B981' },
              { label: 'Premium Users', value: stats.premium_users, icon: 'star', color: '#FFD700' },
              { label: 'Matches', value: stats.total_matches, icon: 'heart', color: '#EF4444' },
              { label: 'Messages', value: stats.total_messages, icon: 'chatbubbles', color: '#8B5CF6' },
              { label: 'Pending Reports', value: stats.pending_reports, icon: 'warning', color: '#F97316' },
            ].map((stat, i) => (
              <View key={i} style={styles.statCard}>
                <Ionicons name={stat.icon as any} size={32} color={stat.color} />
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>
        )}

        {activeTab === 'users' && (
          <View style={styles.listSection}>
            {users.map((user) => (
              <View key={user.user_id} style={styles.userCard}>
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>
                    {user.name} {user.verified && '✓'} {user.is_premium && '⭐'}
                  </Text>
                  <Text style={styles.userEmail}>{user.email}</Text>
                  <Text style={styles.userMeta}>
                    ID: {user.user_id.substring(0, 20)}...
                  </Text>
                </View>
                <View style={styles.userActions}>
                  {!user.verified && (
                    <TouchableOpacity style={styles.actionBtn} onPress={() => verifyUser(user.user_id)}>
                      <Ionicons name="checkmark" size={20} color="#10B981" />
                    </TouchableOpacity>
                  )}
                  {!user.blocked && (
                    <TouchableOpacity style={styles.actionBtn} onPress={() => blockUser(user.user_id)}>
                      <Ionicons name="ban" size={20} color="#EF4444" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}

        {activeTab === 'reports' && (
          <View style={styles.listSection}>
            {reports.length === 0 ? (
              <Text style={styles.emptyText}>Aucun signalement en attente</Text>
            ) : (
              reports.map((report) => (
                <View key={report.report_id} style={styles.reportCard}>
                  <Text style={styles.reportReason}>Motif: {report.reason}</Text>
                  <Text style={styles.reportMeta}>
                    Reporter: {report.reporter_id}
                  </Text>
                  <Text style={styles.reportMeta}>
                    Reported: {report.reported_user_id}
                  </Text>
                  {report.description && (
                    <Text style={styles.reportDesc}>{report.description}</Text>
                  )}
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20, paddingTop: 60 },
  loginContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  loginTitle: { fontSize: 32, fontWeight: 'bold', color: '#ffffff', marginTop: 24 },
  loginSubtitle: { fontSize: 16, color: '#9CA3AF', marginBottom: 32 },
  loginInput: { width: '100%', maxWidth: 400, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderRadius: 12, padding: 16, color: '#ffffff', fontSize: 16, marginBottom: 16 },
  loginButton: { width: '100%', maxWidth: 400, backgroundColor: '#10B981', padding: 16, borderRadius: 12, alignItems: 'center' },
  loginButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#ffffff' },
  subtitle: { fontSize: 14, color: '#10B981' },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  tab: { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.1)', padding: 12, borderRadius: 8, alignItems: 'center' },
  tabActive: { backgroundColor: '#10B981' },
  tabText: { color: '#9CA3AF', fontWeight: '600' },
  tabTextActive: { color: '#ffffff' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statCard: { width: width > 600 ? (width - 60) / 3 : (width - 52) / 2, backgroundColor: 'rgba(255, 255, 255, 0.05)', padding: 20, borderRadius: 12, alignItems: 'center' },
  statValue: { fontSize: 28, fontWeight: 'bold', color: '#ffffff', marginTop: 8 },
  statLabel: { fontSize: 12, color: '#9CA3AF', marginTop: 4, textAlign: 'center' },
  listSection: { gap: 12 },
  userCard: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: 'rgba(255, 255, 255, 0.05)', padding: 16, borderRadius: 12, alignItems: 'center' },
  userInfo: { flex: 1 },
  userName: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  userEmail: { color: '#9CA3AF', fontSize: 13, marginTop: 2 },
  userMeta: { color: '#6B7280', fontSize: 11, marginTop: 4 },
  userActions: { flexDirection: 'row', gap: 8 },
  actionBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255, 255, 255, 0.1)', justifyContent: 'center', alignItems: 'center' },
  reportCard: { backgroundColor: 'rgba(239, 68, 68, 0.1)', padding: 16, borderRadius: 12, borderLeftWidth: 4, borderLeftColor: '#EF4444' },
  reportReason: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  reportMeta: { color: '#9CA3AF', fontSize: 12, marginTop: 4 },
  reportDesc: { color: '#D1D5DB', fontSize: 14, marginTop: 8 },
  emptyText: { color: '#9CA3AF', textAlign: 'center', padding: 32 },
});
