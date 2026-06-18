import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { updateProfile } from '@/src/api/client';
import { useAuthStore } from '@/src/store/authStore';

export default function ProfileSetup() {
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  
  // Profile data
  const [photos, setPhotos] = useState<string[]>([]);
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [profession, setProfession] = useState('');
  const [education, setEducation] = useState('');
  const [bio, setBio] = useState('');
  const [religiousPractice, setReligiousPractice] = useState('');
  const [marriageVision, setMarriageVision] = useState('');
  const [lookingForGender, setLookingForGender] = useState('');
  const [minAge, setMinAge] = useState('');
  const [maxAge, setMaxAge] = useState('');

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission requise', 'Nous avons besoin d\'accéder à vos photos');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setPhotos([...photos, `data:image/jpeg;base64,${result.assets[0].base64}`]);
    }
  };

  const handleSubmit = async () => {
    if (!gender || !lookingForGender || !age || !city || !country) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs requis');
      return;
    }

    setLoading(true);
    try {
      await updateProfile({
        name: user?.name || '',
        age: parseInt(age),
        gender,
        city,
        country,
        profession,
        education,
        bio,
        religious_practice: religiousPractice,
        marriage_vision: marriageVision,
        photos,
        looking_for_gender: lookingForGender,
        min_age_preference: minAge ? parseInt(minAge) : undefined,
        max_age_preference: maxAge ? parseInt(maxAge) : undefined,
      });

      setUser({ ...user!, profile_completed: true });
      router.replace('/(tabs)/discover');
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.detail || 'Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Informations de base</Text>
            
            <View style={styles.genderContainer}>
              <TouchableOpacity
                style={[styles.genderButton, gender === 'male' && styles.genderButtonActive]}
                onPress={() => setGender('male')}
              >
                <Ionicons name="man" size={32} color={gender === 'male' ? '#10B981' : '#9CA3AF'} />
                <Text style={[styles.genderText, gender === 'male' && styles.genderTextActive]}>Homme</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.genderButton, gender === 'female' && styles.genderButtonActive]}
                onPress={() => setGender('female')}
              >
                <Ionicons name="woman" size={32} color={gender === 'female' ? '#10B981' : '#9CA3AF'} />
                <Text style={[styles.genderText, gender === 'female' && styles.genderTextActive]}>Femme</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Âge"
              placeholderTextColor="#6B7280"
              value={age}
              onChangeText={setAge}
              keyboardType="number-pad"
            />
            <TextInput
              style={styles.input}
              placeholder="Ville"
              placeholderTextColor="#6B7280"
              value={city}
              onChangeText={setCity}
            />
            <TextInput
              style={styles.input}
              placeholder="Pays"
              placeholderTextColor="#6B7280"
              value={country}
              onChangeText={setCountry}
            />
            <TextInput
              style={styles.input}
              placeholder="Profession"
              placeholderTextColor="#6B7280"
              value={profession}
              onChangeText={setProfession}
            />
            <TextInput
              style={styles.input}
              placeholder="Niveau d'études"
              placeholderTextColor="#6B7280"
              value={education}
              onChangeText={setEducation}
            />
          </View>
        );
      
      case 2:
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>À propos de vous</Text>
            
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Parlez-nous de vous..."
              placeholderTextColor="#6B7280"
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={4}
            />

            <Text style={styles.label}>Pratique religieuse</Text>
            <View style={styles.optionsContainer}>
              {['Pratiquant', 'Modéré', 'En apprentissage'].map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.optionButton,
                    religiousPractice === option && styles.optionButtonActive,
                  ]}
                  onPress={() => setReligiousPractice(option)}
                >
                  <Text
                    style={[
                      styles.optionText,
                      religiousPractice === option && styles.optionTextActive,
                    ]}
                  >
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Votre vision du mariage..."
              placeholderTextColor="#6B7280"
              value={marriageVision}
              onChangeText={setMarriageVision}
              multiline
              numberOfLines={4}
            />
          </View>
        );
      
      case 3:
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Préférences</Text>
            
            <Text style={styles.label}>Je recherche</Text>
            <View style={styles.genderContainer}>
              <TouchableOpacity
                style={[
                  styles.genderButton,
                  lookingForGender === 'female' && styles.genderButtonActive,
                ]}
                onPress={() => setLookingForGender('female')}
              >
                <Ionicons
                  name="woman"
                  size={32}
                  color={lookingForGender === 'female' ? '#10B981' : '#9CA3AF'}
                />
                <Text
                  style={[
                    styles.genderText,
                    lookingForGender === 'female' && styles.genderTextActive,
                  ]}
                >
                  Femme
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.genderButton,
                  lookingForGender === 'male' && styles.genderButtonActive,
                ]}
                onPress={() => setLookingForGender('male')}
              >
                <Ionicons
                  name="man"
                  size={32}
                  color={lookingForGender === 'male' ? '#10B981' : '#9CA3AF'}
                />
                <Text
                  style={[
                    styles.genderText,
                    lookingForGender === 'male' && styles.genderTextActive,
                  ]}
                >
                  Homme
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Tranche d'âge préférée</Text>
            <View style={styles.rowContainer}>
              <TextInput
                style={[styles.input, styles.halfInput]}
                placeholder="Min"
                placeholderTextColor="#6B7280"
                value={minAge}
                onChangeText={setMinAge}
                keyboardType="number-pad"
              />
              <TextInput
                style={[styles.input, styles.halfInput]}
                placeholder="Max"
                placeholderTextColor="#6B7280"
                value={maxAge}
                onChangeText={setMaxAge}
                keyboardType="number-pad"
              />
            </View>
          </View>
        );
      
      case 4:
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Ajoutez vos photos</Text>
            <Text style={styles.subtitle}>Ajoutez au moins 2 photos (max 6)</Text>
            
            <View style={styles.photosGrid}>
              {photos.map((photo, index) => (
                <View key={index} style={styles.photoContainer}>
                  <Image source={{ uri: photo }} style={styles.photo} />
                  <TouchableOpacity
                    style={styles.removePhoto}
                    onPress={() => setPhotos(photos.filter((_, i) => i !== index))}
                  >
                    <Ionicons name="close-circle" size={24} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
              {photos.length < 6 && (
                <TouchableOpacity style={styles.addPhotoButton} onPress={pickImage}>
                  <Ionicons name="add-circle" size={48} color="#10B981" />
                  <Text style={styles.addPhotoText}>Ajouter</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        );
    }
  };

  return (
    <LinearGradient colors={['#1a1a1a', '#0f3a2e']} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.title}>Complétez votre profil</Text>
          <Text style={styles.stepIndicator}>Étape {step}/4</Text>
        </View>

        <View style={styles.progressBar}>
          {[1, 2, 3, 4].map((s) => (
            <View
              key={s}
              style={[
                styles.progressSegment,
                s <= step && styles.progressSegmentActive,
              ]}
            />
          ))}
        </View>

        {renderStep()}

        <View style={styles.buttonContainer}>
          {step > 1 && (
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => setStep(step - 1)}
            >
              <Text style={styles.secondaryButtonText}>Retour</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.primaryButton, { flex: 1 }]}
            onPress={() => {
              if (step < 4) {
                setStep(step + 1);
              } else {
                handleSubmit();
              }
            }}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {step === 4 ? 'Terminer' : 'Suivant'}
              </Text>
            )}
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
    padding: 24,
    paddingTop: 60,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  stepIndicator: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  progressBar: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 32,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 2,
  },
  progressSegmentActive: {
    backgroundColor: '#10B981',
  },
  stepContainer: {
    marginBottom: 24,
  },
  stepTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    marginBottom: 16,
  },
  label: {
    fontSize: 16,
    color: '#ffffff',
    marginBottom: 12,
    marginTop: 8,
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 16,
    color: '#ffffff',
    fontSize: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  genderContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  genderButton: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  genderButtonActive: {
    borderColor: '#10B981',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  genderText: {
    color: '#9CA3AF',
    fontSize: 16,
    marginTop: 8,
  },
  genderTextActive: {
    color: '#10B981',
    fontWeight: '600',
  },
  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  optionButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  optionButtonActive: {
    borderColor: '#10B981',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  optionText: {
    color: '#9CA3AF',
    fontSize: 14,
  },
  optionTextActive: {
    color: '#10B981',
    fontWeight: '600',
  },
  rowContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  photosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  photoContainer: {
    width: '47%',
    aspectRatio: 3 / 4,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  removePhoto: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  addPhotoButton: {
    width: '47%',
    aspectRatio: 3 / 4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#10B981',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addPhotoText: {
    color: '#10B981',
    fontSize: 14,
    marginTop: 8,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  primaryButton: {
    backgroundColor: '#10B981',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#10B981',
  },
  secondaryButtonText: {
    color: '#10B981',
    fontSize: 16,
    fontWeight: '600',
  },
});
