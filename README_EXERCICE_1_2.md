# 🛡️ Exercices 1 & 2 - Détection et Protection Manuelle

> **TP - La cybersécurité par la vérification environnementale : Partie 1**  
> Application : **mascot_exo_1_2**

## 📋 Objectifs des exercices

### Exercice 1 - Recherche de méthodes de détection
Construire un ensemble de **détecteurs** capables d'identifier la présence de vecteurs d'attaque sur un appareil Android.

### Exercice 2 - Implémentation des protections
Intégrer les détecteurs dans une application Android existante et appliquer une **remédiation** (fermeture de l'app) en cas de détection.

---

## 🎯 Vecteurs d'attaque ciblés

L'application détecte **4 vecteurs d'attaque** :

| Vecteur | Description | Risque |
|---------|-------------|--------|
| 🖥️ **Émulateur** | Application exécutée sur Android Studio AVD, Genymotion, etc. | Analyse du comportement, reverse engineering |
| 🔓 **Root** | Appareil avec accès root (su, Magisk, SuperSU) | Contournement des protections, accès mémoire |
| 🐛 **Débogueur** | Débogueur attaché à l'application | Analyse du code en temps réel |
| 👨‍💻 **Mode développeur** | ADB activé sur l'appareil | Injection de code, accès shell |

---

## 📂 Structure du projet

```
mascot_exo_1_2/
├── app/
│   └── src/
│       └── main/
│           ├── java/com/example/mascot/
│           │   ├── MainActivity.kt              # Point d'entrée modifié (Exercice 2)
│           │   ├── MascotActivity.kt
│           │   ├── ResultActivity.kt
│           │   ├── Utils.kt
│           │   └── ui/
│           │       ├── theme/
│           │       └── security/
│           │           └── EnvironmentDetectors.java   # Exercice 1
│           └── AndroidManifest.xml
└── README.md                                   # Ce fichier
```

---

## ✅ Exercice 1 - Recherche de méthodes de détection

### Objectif
Créer une classe Java contenant **4 détecteurs** sous forme de fonctions retournant un booléen.

### Fichier : `EnvironmentDetectors.java`

**Package :** `com.example.mascot.ui.security`

### Détecteurs implémentés

#### 1️⃣ Détection de débogueur

```java
public static boolean isDebuggerAttached() {
    return Debug.isDebuggerConnected() || Debug.waitingForDebugger();
}
```

**Principe :**
- Utilise l'API Android `Debug.isDebuggerConnected()`
- Vérifie si un débogueur (JDWP) est attaché au processus

**Détecte :**
- ✅ Android Studio Debugger
- ✅ JDWP (Java Debug Wire Protocol)
- ✅ `Debug.waitingForDebugger()`

---

#### 2️⃣ Détection du mode développeur

```java
public static boolean isDeveloperModeEnabled(Context ctx) {
    try {
        int adb = 0;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN_MR1) {
            adb = Settings.Global.getInt(ctx.getContentResolver(), 
                                         Settings.Global.ADB_ENABLED, 0);
        } else {
            adb = Settings.Secure.getInt(ctx.getContentResolver(), 
                                        Settings.Secure.ADB_ENABLED, 0);
        }
        return adb == 1;
    } catch (Exception e) {
        return false;
    }
}
```

**Principe :**
- Vérifie si ADB (Android Debug Bridge) est activé
- Lit `Settings.Global.ADB_ENABLED`
- Compatible API 17+ et versions antérieures

**Détecte :**
- ✅ ADB activé (mode développeur)
- ✅ Accès shell possible via `adb shell`

---

#### 3️⃣ Détection de root

```java
public static boolean isDeviceRooted() {
    return checkSuExists() || 
           checkCanExecuteSu() || 
           checkForDangerousProps() || 
           checkForRootPackages();
}
```

**Méthodes de détection :**

**A. Vérification de binaires `su`**
```java
private static boolean checkSuExists() {
    String[] paths = {
        "/system/app/Superuser.apk",
        "/sbin/su",
        "/system/bin/su",
        "/system/xbin/su",
        "/data/local/xbin/su",
        "/data/local/bin/su",
        "/system/sd/xbin/su",
        "/system/bin/failsafe/su",
        "/data/local/su"
    };
    for (String path : paths) {
        if (new File(path).exists()) return true;
    }
    return false;
}
```

**B. Test d'exécution de commandes `su`**
```java
private static boolean checkCanExecuteSu() {
    Process p = Runtime.getRuntime().exec(new String[] { "/system/xbin/which", "su" });
    BufferedReader in = new BufferedReader(new InputStreamReader(p.getInputStream()));
    return in.readLine() != null;
}
```

**C. Analyse des propriétés système**
```java
private static boolean checkForDangerousProps() {
    String roSecure = getSystemProperty("ro.secure");
    String roDebuggable = getSystemProperty("ro.debuggable");
    return "0".equals(roSecure) || "1".equals(roDebuggable);
}
```

**D. Détection de packages root**
```java
private static boolean checkForRootPackages() {
    String[] packages = {
        "com.noshufou.android.su",
        "com.thirdparty.superuser",
        "eu.chainfire.supersu",
        "com.koushikdutta.superuser",
        "com.kingroot.kinguser",
        "com.topjohnwu.magisk"
    };
    // Vérifier si installés
}
```

**Détecte :**
- ✅ Magisk
- ✅ SuperSU
- ✅ KingRoot
- ✅ Binaires `su` custom
- ✅ Propriétés système modifiées

---

#### 4️⃣ Détection d'émulateur

```java
public static boolean isProbablyRunningOnEmulator(Context ctx) {
    // Heuristiques Build
    boolean basicEmu =
        Build.FINGERPRINT.startsWith("generic") ||
        Build.FINGERPRINT.toLowerCase().contains("vbox") ||
        Build.FINGERPRINT.toLowerCase().contains("test-keys") ||
        Build.MODEL.contains("Emulator") ||
        Build.MODEL.contains("Android SDK built for x86") ||
        Build.MANUFACTURER.contains("Genymotion") ||
        Build.BRAND.startsWith("generic") && Build.DEVICE.startsWith("generic") ||
        "google_sdk".equals(Build.PRODUCT);

    // Fichiers QEMU
    boolean qemuFiles = new File("/dev/qemu_pipe").exists() ||
                        new File("/dev/qemu_trace").exists();

    return basicEmu || qemuFiles;
}
```

**Détecte :**
- ✅ Android Studio AVD
- ✅ Genymotion
- ✅ VirtualBox Android
- ✅ Fichiers `/dev/qemu_*`
- ✅ Build fingerprints "generic"

---

### Méthode utilitaire

```java
public static Map<String, Boolean> runAllChecks(Context ctx) {
    Map<String, Boolean> res = new HashMap<>();
    res.put("emulator", isProbablyRunningOnEmulator(ctx));
    res.put("debugger", isDebuggerAttached());
    res.put("developer_mode", isDeveloperModeEnabled(ctx));
    res.put("root", isDeviceRooted());
    return res;
}
```

**Retourne :** Map avec l'état de chaque vecteur

---

### ✅ Validation Exercice 1

- [x] Classe `EnvironmentDetectors.java` créée
- [x] 4 détecteurs implémentés (débogueur, dev mode, root, émulateur)
- [x] Méthode `runAllChecks()` pour exécuter tous les tests
- [x] Code compilable et testé

---

## 🛡️ Exercice 2 - Implémentation des protections

### Objectif
Intégrer les détecteurs dans l'application et appliquer une **remédiation** si un vecteur est détecté.

### Étape 1 - Localiser le point d'injection ✅

**Point d'injection :** Méthode `onCreate()` de l'activité principale

**Fichier :** `MainActivity.kt`

**Raison :** C'est le premier point d'entrée de l'application. Détecter les menaces **le plus tôt possible** empêche toute exploitation.

---

### Étape 2 - Définir une remédiation ✅

**Remédiation choisie :** Tuer l'application immédiatement

**Code :**
```kotlin
Process.killProcess(Process.myPid())
System.exit(1)
```

**Avantages :**
- ✅ Simple et efficace
- ✅ Empêche toute exécution ultérieure
- ✅ Ne laisse pas de trace exploitable

**Autres remédiations possibles :**
- Afficher un message d'erreur
- Logger l'événement sur un serveur
- Rediriger vers une activité factice

---

### Étape 3 - Implémentation ✅

**Fichier modifié :** `MainActivity.kt`

**Code complet :**

```kotlin
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // === ÉTAPE 1 : Initialiser le contexte ===
        EnvironmentDetectors.AppContextHolder.initialize(this)

        // === ÉTAPE 2 : Exécuter tous les checks ===
        val detectionResults = EnvironmentDetectors.runAllChecks(this)

        // === ÉTAPE 3 : Vérifier chaque vecteur ===
        val emulatorDetected = detectionResults["emulator"] ?: false
        val debuggerDetected = detectionResults["debugger"] ?: false
        val developerModeDetected = detectionResults["developer_mode"] ?: false
        val rootDetected = detectionResults["root"] ?: false

        // Logs de debug
        Log.d("SecurityCheck", "Emulator: $emulatorDetected")
        Log.d("SecurityCheck", "Debugger: $debuggerDetected")
        Log.d("SecurityCheck", "Developer Mode: $developerModeDetected")
        Log.d("SecurityCheck", "Root: $rootDetected")

        // === ÉTAPE 4 : Remédiation si menace détectée ===
        if (emulatorDetected || debuggerDetected || developerModeDetected || rootDetected) {
            val detectedVector = EnvironmentDetectors.getName()
            Log.e("SecurityCheck", "Vecteur détecté: $detectedVector")
            Log.e("SecurityCheck", "Application terminée pour raisons de sécurité")

            // REMÉDIATION : Tuer l'application
            Process.killProcess(Process.myPid())
            System.exit(1)
            return
        }

        // Si aucun vecteur détecté, continuer normalement
        Log.i("SecurityCheck", "Aucun vecteur d'attaque détecté - Application démarrée normalement")

        enableEdgeToEdge()
        setContent {
            MascotTheme {
                // ... UI normale
            }
        }
    }
}
```

---

### ✅ Validation Exercice 2

- [x] Point d'injection identifié (`onCreate()` de MainActivity)
- [x] Remédiation définie (`Process.killProcess()` + `System.exit(1)`)
- [x] Code intégré dans `MainActivity.kt`
- [x] Application se ferme sur émulateur
- [x] Logs montrent le vecteur détecté

---

## 🧪 Tests et Validation

### Test 1 - Émulateur

**Environnement :** Android Studio AVD

**Résultat attendu :**
```
D/SecurityCheck: Emulator: true
E/SecurityCheck: Vecteur détecté: Emulateur
E/SecurityCheck: Application terminée pour raisons de sécurité
```

**✅ L'application se ferme immédiatement**

---

### Test 2 - Mode développeur

**Environnement :** Appareil physique avec ADB activé

**Résultat attendu :**
```
D/SecurityCheck: Developer Mode: true
E/SecurityCheck: Vecteur détecté: Mode Developpeur
E/SecurityCheck: Application terminée pour raisons de sécurité
```

**✅ L'application se ferme immédiatement**

---

### Test 3 - Appareil normal

**Environnement :** Appareil physique sans root, sans ADB

**Résultat attendu :**
```
D/SecurityCheck: Emulator: false
D/SecurityCheck: Debugger: false
D/SecurityCheck: Developer Mode: false
D/SecurityCheck: Root: false
I/SecurityCheck: Aucun vecteur d'attaque détecté - Application démarrée normalement
```

**✅ L'application fonctionne normalement**

---

## 📊 Logs de débogage

### Vérifier les logs dans Logcat

**Filtre :** `tag:SecurityCheck`

**Commande adb :**
```bash
adb logcat | grep SecurityCheck
```

**Sortie type (émulateur) :**
```
01-03 10:30:45.123  1234  1234 D SecurityCheck: Emulator: true
01-03 10:30:45.123  1234  1234 D SecurityCheck: Debugger: false
01-03 10:30:45.123  1234  1234 D SecurityCheck: Developer Mode: true
01-03 10:30:45.123  1234  1234 D SecurityCheck: Root: false
01-03 10:30:45.124  1234  1234 E SecurityCheck: Vecteur détecté: Emulateur
01-03 10:30:45.124  1234  1234 E SecurityCheck: Application terminée pour raisons de sécurité
```

---

## 🚀 Installation et exécution

### Prérequis

- Android Studio Hedgehog ou supérieur
- SDK Android API 24+
- Émulateur Android ou appareil physique

### Étapes

1. **Ouvrir le projet**
   ```bash
   cd mascot_exo_1_2
   ```
   Dans Android Studio : **File → Open** → Sélectionner `mascot_exo_1_2/`

2. **Synchroniser Gradle**
   - Build → Sync Project with Gradle Files

3. **Lancer sur émulateur**
   - Run → Run 'app' (Shift+F10)
   - ✅ **L'application se ferme immédiatement**

4. **Lancer sur appareil physique (sans ADB)**
   - Désactiver le mode développeur dans les paramètres
   - Run → Run 'app'
   - ✅ **L'application fonctionne normalement**

---

## 🔧 Personnalisation

### Désactiver certaines détections

Dans `MainActivity.kt`, commentez les vecteurs à ignorer :

```kotlin
if (emulatorDetected || 
    // debuggerDetected || 
    // developerModeDetected || 
    rootDetected) {
    // Remédiation
}
```

### Changer la remédiation

**Exemple : Afficher un message au lieu de fermer**

```kotlin
if (emulatorDetected || debuggerDetected || developerModeDetected || rootDetected) {
    AlertDialog.Builder(this)
        .setTitle("Sécurité")
        .setMessage("Environnement non sécurisé détecté : ${EnvironmentDetectors.getName()}")
        .setCancelable(false)
        .setPositiveButton("OK") { _, _ -> finish() }
        .show()
    return
}
```

---

## 🐛 Problèmes connus

### L'application fonctionne sur émulateur

**Cause :** Les heuristiques de détection d'émulateur peuvent être contournées.

**Solution :** Vérifier les logs pour voir quelle détection échoue.

### L'application se ferme sur appareil physique

**Cause :** Mode développeur ou root détecté.

**Solution :** 
- Désactiver ADB dans les paramètres
- Utiliser un appareil non rooté

### Erreur de compilation

**Erreur :** `Unresolved reference: EnvironmentDetectors`

**Solution :**
1. Vérifier que `EnvironmentDetectors.java` est dans `ui/security/`
2. Build → Clean Project
3. Build → Rebuild Project

---

## 📚 Ressources

### Documentation Android

- [Debug API](https://developer.android.com/reference/android/os/Debug)
- [Settings.Global](https://developer.android.com/reference/android/provider/Settings.Global)
- [Build class](https://developer.android.com/reference/android/os/Build)

### Techniques de détection

- [RootBeer Library](https://github.com/scottyab/rootbeer)
- [SafetyNet Attestation](https://developer.android.com/training/safetynet/attestation)
- [Emulator Detection Techniques](https://github.com/framgia/android-emulator-detector)

---

## ✅ Critères de validation

### Exercice 1

| Critère | Validation |
|---------|------------|
| Classe `EnvironmentDetectors.java` existe | ✅ |
| Détecteur débogueur implémenté | ✅ |
| Détecteur mode dev implémenté | ✅ |
| Détecteur root implémenté | ✅ |
| Détecteur émulateur implémenté | ✅ |
| Méthode `runAllChecks()` fonctionne | ✅ |

### Exercice 2

| Critère | Validation |
|---------|------------|
| Point d'injection identifié (onCreate) | ✅ |
| Remédiation définie (kill process) | ✅ |
| Code intégré dans MainActivity | ✅ |
| Application compile sans erreur | ✅ |
| Application se ferme sur émulateur | ✅ |
| Logs affichent le vecteur détecté | ✅ |

---

## 🎓 Compétences acquises

À la fin de ces exercices, vous maîtrisez :

✅ **Exercice 1 :**
- Détection de vecteurs d'attaque Android
- Utilisation des APIs système (Debug, Settings, Build)
- Recherche de fichiers et binaires système
- Détection de packages installés

✅ **Exercice 2 :**
- Intégration de protections dans une application
- Cycle de vie Android (onCreate)
- Application de remédiations
- Logging et debugging

---

## 🔐 Limitations de sécurité

### Points faibles

⚠️ **Détections contournables**
- Un attaquant peut modifier la classe `EnvironmentDetectors`
- Les heuristiques peuvent être trompées
- Le code peut être désassemblé et modifié

⚠️ **Pas de protection du code**
- Pas d'obfuscation (ProGuard/R8)
- Pas de vérification d'intégrité
- Pas de chiffrement des ressources

---

**🛡️ mascot_exo_1_2** - Détection et Protection Manuelle  
*TP Cybersécurité - Exercices 1 & 2*
