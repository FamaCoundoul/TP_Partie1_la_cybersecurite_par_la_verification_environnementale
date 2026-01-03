# 🛡️ Source Shielder - Blindage Automatique d'Applications Android

> [!WARNING]  
> **Source Shielder** est un outil pédagogique développé dans le cadre d'un cours de cybersécurité.  
> Il démontre les techniques de détection de vecteurs d'attaque et d'injection automatique de protections.

**Source Shielder** est un outil TypeScript qui injecte automatiquement des protections de sécurité dans le code source d'applications Android. Il détecte et bloque 4 vecteurs d'attaque courants : émulateurs, appareils rootés, débogueurs et mode développeur.

## 📋 Table des matières

- [Fonctionnalités](#-fonctionnalités)
- [Prérequis](#-prérequis)
- [Installation](#-installation)
- [Utilisation](#-utilisation)
- [Architecture](#-architecture)
- [Vecteurs d'attaque détectés](#-vecteurs-dattaque-détectés)
- [Exemple de sortie](#-exemple-de-sortie)
- [Structure du projet](#-structure-du-projet)
- [Librairies incluses](#-librairies-incluses)
- [Limitations](#-limitations)
- [Licence](#-licence)

---

## ✨ Fonctionnalités

L'outil effectue automatiquement les opérations suivantes :

- ✅ **Analyse du AndroidManifest.xml** - Identifie l'activité principale
- ✅ **Injection de détecteurs de sécurité** - Copie la classe `EnvironmentDetectors.java`
- ✅ **Modification du code source** - Injecte le code de protection dans `onCreate()`
- ✅ **Détection multi-vecteurs** - Émulateur, Root, Debugger, Mode Développeur
- ✅ **Remédiation automatique** - Fermeture de l'application si une menace est détectée
- ✅ **Sauvegarde automatique** - Création d'un backup avant modification

---

## 🔧 Prérequis

- **Node.js** ≥ 16.x
- **npm** ≥ 8.x
- **TypeScript** ≥ 4.x (installé automatiquement)
- Une application Android avec :
  - Structure standard Gradle
  - Fichier `AndroidManifest.xml`
  - Code en Kotlin ou Java

---

## 📦 Installation

### 1. Cloner ou télécharger le projet

```bash
cd source-shielder
```

### 2. Installer les dépendances

```bash
npm install
```

### 3. Préparer les ressources

Assurez-vous que le fichier `EnvironmentDetectors.java` est présent dans le dossier `resources/` :

```
source-shielder/
├── resources/
│   └── EnvironmentDetectors.java  ← IMPORTANT
├── lib/
│   └── AndroidManifest.ts
├── src/
│   └── index.ts
└── package.json
```

---

## 🚀 Utilisation

### 1. Compiler le projet TypeScript

```bash
npm run build
```

### 2. Exécuter le blindage

```bash
npm run start <chemin-vers-application-android>
```

**Exemple :**

```bash
npm run start ../mascot-main
```

ou

```bash
npm run start /Users/username/AndroidStudioProjects/mascot
```

### 3. Résultat

Le script va :
1. ✅ Analyser le `AndroidManifest.xml`
2. ✅ Identifier l'activité principale (ex: `.MainActivity`)
3. ✅ Copier `EnvironmentDetectors.java` → `app/src/main/java/com/example/mascot/ui/security/`
4. ✅ Trouver le fichier `MainActivity.kt` ou `.java`
5. ✅ Créer un backup : `MainActivity.kt.backup`
6. ✅ Injecter le code de sécurité dans la méthode `onCreate()`

### 4. Tester l'application protégée

1. Ouvrez le projet Android dans **Android Studio**
2. **Build → Sync Project with Gradle Files**
3. Lancez l'application sur un **émulateur**
4. ✅ L'application devrait se **fermer immédiatement** (menace détectée)

### 5. Vérifier les logs

Dans **Logcat**, filtrez par `tag:EnvironmentDetectors` :

```
E/EnvironmentDetectors: THREAT DETECTED: Emulator
```

---

## 🏗️ Architecture

### Workflow d'injection

```
┌─────────────────────────────────────────────────────────────┐
│  1. Parse AndroidManifest.xml                               │
│     └─→ Trouve l'activité avec action.MAIN                  │
├─────────────────────────────────────────────────────────────┤
│  2. Copie EnvironmentDetectors.java                         │
│     └─→ Vers app/src/main/java/com/example/mascot/ui/security/ │
├─────────────────────────────────────────────────────────────┤
│  3. Localise MainActivity.kt                                │
│     └─→ Recherche récursive dans /java et /kotlin          │
├─────────────────────────────────────────────────────────────┤
│  4. Injecte le code                                         │
│     └─→ Ajoute import + checkAndProtect(this) dans onCreate()│
├─────────────────────────────────────────────────────────────┤
│  5. Crée un backup                                          │
│     └─→ MainActivity.kt.backup                              │
└─────────────────────────────────────────────────────────────┘
```

### Code injecté

```kotlin

import com.example.mascot.ui.security.EnvironmentDetectors

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        // === INJECTION AUTOMATIQUE DE SÉCURITÉ ===
        EnvironmentDetectors.checkAndProtect(this)
        // === FIN INJECTION ===

        super.onCreate(savedInstanceState)
        // ... reste du code
    }
}
```

---

## 🔒 Vecteurs d'attaque détectés

| Vecteur | Méthode de détection | Indicateurs |
|---------|---------------------|-------------|
| **🖥️ Émulateur** | Heuristiques Build + Fichiers QEMU | `Build.FINGERPRINT`, `/dev/qemu_pipe` |
| **🔓 Root** | Binaires `su` + Packages root | `/system/bin/su`, Magisk, SuperSU |
| **🐛 Débogueur** | API Android Debug | `Debug.isDebuggerConnected()` |
| **👨‍💻 Mode Dev** | ADB activé | `Settings.Global.ADB_ENABLED` |

### Détails des détections

#### 1. Émulateur
- ✅ Détecte Android Studio AVD
- ✅ Détecte Genymotion
- ✅ Détecte VirtualBox
- ✅ Vérifie `Build.FINGERPRINT`, `Build.MODEL`, `Build.BRAND`
- ✅ Recherche fichiers `/dev/qemu_pipe`, `/dev/qemu_trace`

#### 2. Root
- ✅ Vérifie présence de `su` dans 9 emplacements standards
- ✅ Teste exécution de commandes `su`
- ✅ Analyse propriétés système (`ro.secure`, `ro.debuggable`)
- ✅ Détecte packages root (Magisk, SuperSU, KingRoot, etc.)

#### 3. Débogueur
- ✅ `Debug.isDebuggerConnected()`
- ✅ `Debug.waitingForDebugger()`

#### 4. Mode Développeur
- ✅ Vérifie `Settings.Global.ADB_ENABLED`
- ✅ Compatible API 17+ et versions antérieures

---

## 📊 Exemple de sortie

### ✅ Exécution réussie

```bash
BLINDAGE AUTOMATIQUE D'APPLICATION ANDROID
   Exercice 3 - TP Cybersécurité

============================================================

 Analyse du AndroidManifest.xml...
   Activités trouvées: 3
   - .MainActivity
   - .MascotActivity
   - .ResultActivity
Activité principale trouvée: .MainActivity

 Insertion de la classe EnvironmentDetectors...
 Classe copiée vers: ../mascot-main/app/src/main/java/com/example/mascot/ui/security/EnvironmentDetectors.java

 Recherche du fichier pour la classe: MainActivity
    Recherche dans: ../mascot-main/app/src/main/java
 Fichier trouvé: ../mascot-main/app/src/main/java/com/example/mascot/MainActivity.kt

 Injection du code de sécurité...
    Backup créé: ../mascot-main/app/src/main/java/com/example/mascot/MainActivity.kt.backup
 Code de sécurité injecté dans onCreate()

============================================================
 BLINDAGE TERMINÉ AVEC SUCCÈS !
============================================================

 Prochaines étapes (ÉTAPE 8 - Test) :
   1. Ouvrez l'application dans Android Studio
   2. Sync Gradle (Build → Sync Project with Gradle Files)
   3. Lancez l'application sur un émulateur
   4.  L'application devrait se fermer automatiquement

 Vérification dans Logcat :
   - Filtre: tag:EnvironmentDetectors
   - Vous devriez voir: 'THREAT DETECTED: Emulator'

 Fichiers modifiés :
   - ../mascot-main/app/src/main/java/com/example/mascot/MainActivity.kt
   - ../mascot-main/app/src/main/java/com/example/mascot/MainActivity.kt.backup (sauvegarde)


```

### ❌ Erreurs courantes

**Fichier EnvironmentDetectors.java manquant :**
```
❌ Fichier source non trouvé: /path/to/source-shielder/resources/EnvironmentDetectors.java
💡 Créez un dossier 'resources/' avec EnvironmentDetectors.java
```

**AndroidManifest.xml introuvable :**
```
❌ Erreur : AndroidManifest.xml non trouvé à /path/to/app/src/main/AndroidManifest.xml
```

**Activité principale non détectée :**
```
❌ Aucune activité principale trouvée (action.MAIN)
```

---

## 📁 Structure du projet

```
source-shielder/
├── 📂 resources/
│   └── EnvironmentDetectors.java      # Classe de détection (à fournir)
├── 📂 lib/
│   └── AndroidManifest.ts             # Parser XML pour AndroidManifest
├── 📂 src/
│   └── index.ts                       # Script principal
├── 📂 dist/                           # Code compilé (généré)
├── package.json                       # Dépendances npm
├── tsconfig.json                      # Configuration TypeScript
└── README.md                          # Ce fichier
```

---

## 🧰 Librairies incluses

### `fast-xml-parser`
Utilisée pour parser le fichier `AndroidManifest.xml` et extraire :
- Liste des activités
- Intent filters
- Permissions
- Configuration de l'application

### Exemple d'utilisation (dans `lib/AndroidManifest.ts`)

```typescript
const manifestParser = new AndroidManifestParser();
const manifest = manifestParser.parse("path/to/AndroidManifest.xml");

// Accéder aux activités
for (const activity of manifest.manifest.application.activity ?? []) {
    console.log(activity["@android:name"]);
}
```

---

## ⚠️ Limitations

### Compatibilité
- ✅ Applications Android avec structure Gradle standard
- ✅ Code Kotlin ou Java
- ❌ Applications obfusquées (ProGuard/R8)
- ❌ Applications React Native ou Flutter
- ❌ Code binaire (APK compilé)

### Détection
- La détection d'émulateur peut être contournée par des émulateurs avancés
- La détection de root peut manquer certaines méthodes de root récentes
- Les détections sont basées sur des heuristiques, pas des preuves cryptographiques

### Sécurité
- Cet outil est **éducatif**, pas production-ready
- Un attaquant peut désactiver les protections en modifiant le code
- Pour une vraie protection, utilisez des solutions professionnelles de blindage

---

## 🐛 Dépannage

### L'application ne compile pas après injection

**Solution :**
```bash
# Restaurer le backup
cp MainActivity.kt.backup MainActivity.kt

# Dans Android Studio
File → Invalidate Caches / Restart
Build → Clean Project
Build → Rebuild Project
```

### L'application ne se ferme pas sur émulateur

**Vérifications :**

1. Le code a-t-il été injecté ?
   ```bash
   cat MainActivity.kt | grep "checkAndProtect"
   ```

2. Vérifier les logs Logcat :
   ```
   adb logcat | grep EnvironmentDetectors
   ```

3. Tester la détection manuellement :
   ```kotlin
   // Dans onCreate()
   Log.d("Test", "Emulator: ${EnvironmentDetectors.isProbablyRunningOnEmulator(this)}")
   ```

### Restaurer l'application originale

```bash
# Aller dans le dossier de l'app
cd ../mascot-main/app/src/main/java/com/example/mascot/

# Restaurer depuis le backup
cp MainActivity.kt.backup MainActivity.kt

# Supprimer la classe injectée
rm -rf ui/security/EnvironmentDetectors.java
```

---

## 🎓 Contexte pédagogique

Ce projet a été développé dans le cadre du **TP - La cybersécurité par la vérification environnementale : Partie 1**.

### Objectifs d'apprentissage

- ✅ Comprendre les vecteurs d'attaque sur Android
- ✅ Implémenter des détecteurs de menaces
- ✅ Automatiser l'injection de code
- ✅ Manipuler du code source programmatiquement
- ✅ Utiliser TypeScript pour des outils de sécurité

---

## 📚 Ressources complémentaires

### Documentation Android
- [Debug API](https://developer.android.com/reference/android/os/Debug)
- [Settings.Global](https://developer.android.com/reference/android/provider/Settings.Global)
- [PackageManager](https://developer.android.com/reference/android/content/pm/PackageManager)

### Outils de détection
- [RootBeer](https://github.com/scottyab/rootbeer) - Bibliothèque de détection root
- [SafetyNet](https://developer.android.com/training/safetynet) - API Google de détection
- [Android Emulator Detector](https://github.com/framgia/android-emulator-detector)

### Sécurité Android
- [OWASP Mobile Security](https://owasp.org/www-project-mobile-security/)
- [Android Security Tips](https://developer.android.com/training/articles/security-tips)

---

## 🤝 Contribution

Ce projet est à but pédagogique. Les contributions sont les bienvenues pour :
- Améliorer les détections
- Ajouter de nouveaux vecteurs d'attaque
- Optimiser l'injection de code
- Corriger des bugs

---

## 📄 Licence

MIT License - Projet éducatif

**Avertissement** : Cet outil est destiné à l'apprentissage uniquement. Ne l'utilisez pas en production sans une revue de sécurité approfondie.

---

## 👨‍🎓 Auteur

Projet réalisé dans le cadre d'un TP de cybersécurité sur la **vérification environnementale** et le **blindage d'applications Android**.



---

**🛡️ Source Shielder** - Blindage automatique pour applications Android  
*Outil pédagogique de cybersécurité - Version 1.0*
