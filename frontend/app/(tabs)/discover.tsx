import { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
  useAnimatedGestureHandler,
  interpolate,
  Extrapolate,
} from 'react-native-reanimated';
import { PanGestureHandler } from 'react-native-gesture-handler';
import { getDiscoverUsers, swipeUser } from '@/src/api/client';
import { useAuthStore } from '@/src/store/authStore';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.3;

interface UserCard {
  user_id: string;
  name: string;
  verified: boolean;
  profile: {
    age?: number;
    city?: string;
    country?: string;
    bio?: string;
    photos?: string[];
    profession?: string;
    religious_practice?: string;
  };
}

export default function Discover() {
  const { user } = useAuthStore();
  const [users, setUsers] = useState<UserCard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [matchModal, setMatchModal] = useState(false);
  const [swipeCount, setSwipeCount] = useState(0);
  
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const response = await getDiscoverUsers();
      if (response.data.users && response.data.users.length > 0) {
        setUsers(response.data.users);
      } else if (response.data.message) {
        Alert.alert('Limite atteinte', response.data.message);
      }
    } catch (error: any) {
      console.error('Error loading users:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSwipe = async (action: 'like' | 'pass' | 'superlike') => {
    if (currentIndex >= users.length) return;

    const currentUser = users[currentIndex];

    try {
      const response = await swipeUser({
        target_user_id: currentUser.user_id,
        action,
      });

      if (response.data.is_match) {
        setMatchModal(true);
        setTimeout(() => setMatchModal(false), 3000);
      }

      setSwipeCount(swipeCount + 1);
      setCurrentIndex(currentIndex + 1);

      // Reload if running out of users
      if (currentIndex >= users.length - 3) {
        loadUsers();
      }
    } catch (error: any) {
      if (error.response?.data?.detail) {
        Alert.alert('Erreur', error.response.data.detail);
      }
    }
  };

  const gestureHandler = useAnimatedGestureHandler({
    onStart: (_, ctx: any) => {
      ctx.startX = translateX.value;
      ctx.startY = translateY.value;
    },
    onActive: (event, ctx: any) => {
      translateX.value = ctx.startX + event.translationX;
      translateY.value = ctx.startY + event.translationY;
    },
    onEnd: (event) => {
      if (Math.abs(translateX.value) > SWIPE_THRESHOLD) {
        // Swipe left or right
        const direction = translateX.value > 0 ? 'right' : 'left';
        translateX.value = withSpring(
          direction === 'right' ? SCREEN_WIDTH + 100 : -SCREEN_WIDTH - 100,
          {},
          () => {
            runOnJS(handleSwipe)(direction === 'right' ? 'like' : 'pass');
            translateX.value = 0;
            translateY.value = 0;
          }
        );
      } else {
        // Return to center
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
      }
    },
  });

  const animatedCardStyle = useAnimatedStyle(() => {
    const rotate = interpolate(
      translateX.value,
      [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
      [-30, 0, 30],
      Extrapolate.CLAMP
    );

    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotate: `${rotate}deg` },
      ],
    };
  });

  const likeOpacityStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      translateX.value,
      [0, SWIPE_THRESHOLD],
      [0, 1],
      Extrapolate.CLAMP
    );
    return { opacity };
  });

  const nopeOpacityStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      translateX.value,
      [-SWIPE_THRESHOLD, 0],
      [1, 0],
      Extrapolate.CLAMP
    );
    return { opacity };
  });

  if (loading) {
    return (
      <LinearGradient colors={['#1a1a1a', '#0f3a2e']} style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#10B981" />
          <Text style={styles.loadingText}>Chargement des profils...</Text>
        </View>
      </LinearGradient>
    );
  }

  if (users.length === 0 || currentIndex >= users.length) {
    return (
      <LinearGradient colors={['#1a1a1a', '#0f3a2e']} style={styles.container}>
        <View style={styles.emptyContainer}>
          <Ionicons name="heart-dislike" size={80} color="#6B7280" />
          <Text style={styles.emptyTitle}>Plus de profils</Text>
          <Text style={styles.emptyText}>
            {!user?.is_premium
              ? 'Passez à Premium pour des swipes illimités !'
              : 'Revenez plus tard pour découvrir de nouveaux profils'}
          </Text>
          <TouchableOpacity style={styles.reloadButton} onPress={loadUsers}>
            <Text style={styles.reloadButtonText}>Actualiser</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  const currentUser = users[currentIndex];
  const photos = currentUser.profile.photos || [];
  const mainPhoto = photos[0] || 'https://via.placeholder.com/400x600';

  return (
    <LinearGradient colors={['#1a1a1a', '#0f3a2e']} style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="heart" size={32} color="#10B981" />
        <Text style={styles.appName}>Nikkah Connect</Text>
        {!user?.is_premium && (
          <TouchableOpacity style={styles.premiumBadge}>
            <Ionicons name="star" size={16} color="#FFD700" />
            <Text style={styles.premiumText}>Premium</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Card Stack */}
      <View style={styles.cardContainer}>
        {/* Next card (underneath) */}
        {currentIndex + 1 < users.length && (
          <View style={[styles.card, styles.nextCard]}>
            <Image
              source={{ uri: users[currentIndex + 1].profile.photos?.[0] }}
              style={styles.cardImage}
            />
          </View>
        )}

        {/* Current card */}
        <PanGestureHandler onGestureEvent={gestureHandler}>
          <Animated.View style={[styles.card, animatedCardStyle]}>
            <Image source={{ uri: mainPhoto }} style={styles.cardImage} />

            {/* Like/Nope indicators */}
            <Animated.View style={[styles.likeStamp, likeOpacityStyle]}>
              <Text style={styles.likeText}>J'AIME</Text>
            </Animated.View>
            <Animated.View style={[styles.nopeStamp, nopeOpacityStyle]}>
              <Text style={styles.nopeText}>NON</Text>
            </Animated.View>

            {/* User info overlay */}
            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.8)']}
              style={styles.cardOverlay}
            >
              <View style={styles.userInfo}>
                <View style={styles.nameContainer}>
                  <Text style={styles.userName}>
                    {currentUser.name}, {currentUser.profile.age || '?'}
                  </Text>
                  {currentUser.verified && (
                    <Ionicons name="checkmark-circle" size={24} color="#10B981" />
                  )}
                </View>
                {currentUser.profile.city && (
                  <View style={styles.locationContainer}>
                    <Ionicons name="location" size={16} color="#9CA3AF" />
                    <Text style={styles.locationText}>
                      {currentUser.profile.city}, {currentUser.profile.country}
                    </Text>
                  </View>
                )}
                {currentUser.profile.profession && (
                  <Text style={styles.professionText}>
                    {currentUser.profile.profession}
                  </Text>
                )}
                {currentUser.profile.bio && (
                  <Text style={styles.bioText} numberOfLines={2}>
                    {currentUser.profile.bio}
                  </Text>
                )}
              </View>
            </LinearGradient>
          </Animated.View>
        </PanGestureHandler>
      </View>

      {/* Action buttons */}
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[styles.actionButton, styles.rejectButton]}
          onPress={() => {
            translateX.value = withSpring(-SCREEN_WIDTH - 100, {}, () => {
              runOnJS(handleSwipe)('pass');
              translateX.value = 0;
            });
          }}
        >
          <Ionicons name="close" size={32} color="#EF4444" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.superlikeButton]}
          onPress={() => handleSwipe('superlike')}
        >
          <Ionicons name="star" size={28} color="#3B82F6" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.likeButton]}
          onPress={() => {
            translateX.value = withSpring(SCREEN_WIDTH + 100, {}, () => {
              runOnJS(handleSwipe)('like');
              translateX.value = 0;
            });
          }}
        >
          <Ionicons name="heart" size={32} color="#10B981" />
        </TouchableOpacity>
      </View>

      {/* Match Modal */}
      {matchModal && (
        <View style={styles.matchModal}>
          <View style={styles.matchContent}>
            <Text style={styles.matchTitle}>C'est un Match ! 🎉</Text>
            <Text style={styles.matchText}>
              Vous et {currentUser.name} vous êtes likés mutuellement
            </Text>
          </View>
        </View>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
  },
  appName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    flex: 1,
    marginLeft: 12,
  },
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  premiumText: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#9CA3AF',
    fontSize: 16,
    marginTop: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 24,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#9CA3AF',
    textAlign: 'center',
    marginBottom: 32,
  },
  reloadButton: {
    backgroundColor: '#10B981',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
  },
  reloadButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  cardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: SCREEN_WIDTH - 40,
    height: SCREEN_HEIGHT * 0.65,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#2d2d2d',
    position: 'absolute',
  },
  nextCard: {
    transform: [{ scale: 0.95 }],
    opacity: 0.5,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
  },
  userInfo: {
    gap: 8,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  userName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: 16,
    color: '#9CA3AF',
  },
  professionText: {
    fontSize: 16,
    color: '#D1D5DB',
  },
  bioText: {
    fontSize: 14,
    color: '#9CA3AF',
    lineHeight: 20,
  },
  likeStamp: {
    position: 'absolute',
    top: 50,
    right: 30,
    backgroundColor: '#10B981',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    transform: [{ rotate: '20deg' }],
  },
  likeText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  nopeStamp: {
    position: 'absolute',
    top: 50,
    left: 30,
    backgroundColor: '#EF4444',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    transform: [{ rotate: '-20deg' }],
  },
  nopeText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  actionsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 30,
    gap: 20,
  },
  actionButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  rejectButton: {
    backgroundColor: '#ffffff',
  },
  superlikeButton: {
    backgroundColor: '#ffffff',
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  likeButton: {
    backgroundColor: '#ffffff',
  },
  matchModal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  matchContent: {
    padding: 32,
    alignItems: 'center',
  },
  matchTitle: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#10B981',
    marginBottom: 16,
  },
  matchText: {
    fontSize: 18,
    color: '#ffffff',
    textAlign: 'center',
  },
});
