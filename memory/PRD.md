# Nikkah Connect - Product Requirements Document

## Vision
Application mobile de rencontre moderne destinée exclusivement aux musulmans célibataires, inspirée de Tinder mais adaptée aux valeurs islamiques. L'objectif est de permettre aux musulmans de se rencontrer dans un cadre sérieux et orienté vers le mariage.

## Tech Stack
- **Frontend**: Expo React Native (iOS + Android + Web), TypeScript
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **AI**: Emergent LLM Key (GPT-5.4) pour algorithme de compatibilité
- **Auth**: JWT + Email/Password
- **State Management**: Zustand
- **Gestures**: react-native-gesture-handler + reanimated

## Features Implemented

### ✅ Phase 1 - Authentication & Profile
- Inscription / Connexion (Email + Password)
- JWT token avec expiration 30 jours
- Configuration de profil en 4 étapes
- Upload de photos (jusqu'à 6, base64)
- Profil détaillé : âge, ville, profession, éducation, pratique religieuse, vision du mariage

### ✅ Phase 2 - Swipe & Matching
- Interface Tinder avec cartes swipeables (gauche/droite/super like)
- Animations fluides (reanimated + gesture-handler)
- Algorithme de découverte avec filtres (genre, âge)
- Détection automatique des matchs
- Limites quotidiennes : 50 swipes, 5 super likes (gratuits)

### ✅ Phase 3 - AI Compatibility
- Score de compatibilité IA basé sur GPT-5.4
- Analyse des profils religieux, valeurs, objectifs

### ✅ Phase 4 - Messaging
- Liste des matchs avec photos
- Chat avec polling (3 secondes)
- Rappel de communication respectueuse
- Bulles de messages stylisées

### ✅ Phase 5 - Islamic Features
- Système Wali (tuteur matrimonial)
- Demande de vérification photo
- Articles de guidance matrimoniale
- Signalement de messages inappropriés
- Mode chaperon optionnel

### ✅ Phase 6 - Admin Dashboard (Backend)
- Statistiques globales (utilisateurs, matchs, signalements)
- Gestion utilisateurs (vérifier, bloquer)
- Gestion des signalements
- Approbation des vérifications

### ✅ Phase 7 - Premium System
- Endpoint d'upgrade (prêt pour intégration paiement)
- Différenciation utilisateurs free/premium
- Système de limites pour gratuit

## API Endpoints

### Auth
- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/me

### Profile
- PUT /api/profile
- GET /api/profile/{user_id}

### Discovery
- GET /api/discover
- POST /api/swipe
- POST /api/compatibility

### Matches & Messages
- GET /api/matches
- GET /api/messages/{match_id}
- POST /api/messages

### Islamic Features
- POST /api/wali/add
- GET /api/wali/info
- POST /api/verification/request
- GET /api/marriage-guidance

### Safety
- POST /api/report
- POST /api/block/{user_id}

### Premium
- POST /api/upgrade-premium

### Admin (header: admin_key)
- GET /api/admin/stats
- GET /api/admin/users
- PUT /api/admin/verify-user/{user_id}
- PUT /api/admin/block-user/{user_id}
- GET /api/admin/reports
- GET /api/admin/verifications

## Pending Features (Future Iterations)
- Intégration de paiement Stripe + Mobile Money (Orange, MTN, Wave)
- Vérification de selfie avec IA
- Notes vocales et appels audio/vidéo dans le chat
- Notifications push (avec deploy)
- Traduction automatique des messages
- Mode invisible (Premium)
- Boost de profil (Premium)
- Voir qui a aimé mon profil (Premium)
- Recherche avancée (Premium)
- Frontend admin web (UI complète pour l'administrateur)

## Design System
- **Couleurs**: Vert émeraude (#10B981), Or (#FFD700), Noir/Gris foncé (#1a1a1a, #2d2d2d)
- **Style**: Premium, élégant, minimaliste, thème sombre
- **Typography**: System fonts (San Francisco / Roboto)
- **Animations**: Smooth 60fps via reanimated
