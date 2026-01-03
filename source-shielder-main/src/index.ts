import { AndroidManifestParser } from "./lib/AndroidManifest.js";
import * as fs from "fs";
import * as path from "path";

// ========== ÉTAPE 3 : Paramétrage ==========
const args = process.argv.slice(2);
if (args.length === 0) {
    console.error(" Erreur : Veuillez fournir le chemin vers l'application Android");
    console.error("Usage: npm run start <chemin-vers-app-android>");
    console.error("Exemple: npm run start /Users/username/AndroidStudioProjects/mascot");
    process.exit(1);
}

// Assertion de type : on sait que args[0] existe car on a vérifié args.length
const APP_ROOT = args[0] as string;
console.log(`Application cible: ${APP_ROOT}\n`);

// Vérifier que le chemin existe
if (!fs.existsSync(APP_ROOT)) {
    console.error(`Erreur : Le chemin ${APP_ROOT} n'existe pas`);
    process.exit(1);
}

// ========== ÉTAPE 5 : Identification de l'activité principale ==========
function findMainActivity(): string | null {
    const manifestPath = path.join(APP_ROOT, "app/src/main/AndroidManifest.xml");

    if (!fs.existsSync(manifestPath)) {
        console.error(`Erreur : AndroidManifest.xml non trouvé à ${manifestPath}`);
        return null;
    }

    console.log("Analyse du AndroidManifest.xml...");
    const manifestParser = new AndroidManifestParser();
    const manifest = manifestParser.parse(manifestPath);

    const activities = manifest.manifest.application.activity ?? [];
    console.log(`   Activités trouvées: ${activities.length}`);

    for (const activity of activities) {
        console.log(`   - ${activity["@android:name"]}`);

        // Vérifier si l'activité a un intent-filter avec action.MAIN
        const intentFilters = activity["intent-filter"] ?? [];
        for (const filter of intentFilters) {
            const actions = Array.isArray(filter.action) ? filter.action : [filter.action];
            for (const action of actions) {
                if (action["@android:name"] === "android.intent.action.MAIN") {
                    const mainActivity = activity["@android:name"];
                    console.log(` Activité principale trouvée: ${mainActivity}\n`);
                    return mainActivity;
                }
            }
        }
    }

    console.error(" Aucune activité principale trouvée (action.MAIN)");
    return null;
}

// ========== ÉTAPE 6 : Localisation de la classe ==========
function findActivityFile(activityName: string): string | null {
    // Retirer le point initial si présent (.MainActivity -> MainActivity)
    const className = activityName.startsWith(".") ? activityName.substring(1) : activityName;

    console.log(` Recherche du fichier pour la classe: ${className}`);

    const srcDirs = [
        path.join(APP_ROOT, "app/src/main/java"),
        path.join(APP_ROOT, "app/src/main/kotlin")
    ];

    for (const srcDir of srcDirs) {
        if (!fs.existsSync(srcDir)) {
            console.log(`  Répertoire ignoré (n'existe pas): ${srcDir}`);
            continue;
        }

        console.log(` Recherche dans: ${srcDir}`);
        const ktFile = findKotlinFile(srcDir, className);
        if (ktFile) {
            console.log(` Fichier trouvé: ${ktFile}\n`);
            return ktFile;
        }
    }

    console.error(' Fichier non trouvé pour ${className}');
    return null;
}

function findKotlinFile(dir: string, className: string): string | null {
    const files = fs.readdirSync(dir);

    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
            const result = findKotlinFile(filePath, className);
            if (result) return result;
        } else if (file.endsWith(".kt") || file.endsWith(".java")) {
            const content = fs.readFileSync(filePath, "utf-8");
            // Chercher la déclaration de classe (Kotlin ou Java)
            const classRegex = new RegExp(`class\\s+${className}\\s*[:(]`, "m");
            if (classRegex.test(content)) {
                return filePath;
            }
        }
    }

    return null;
}

// ========== ÉTAPE 4 : Insertion des détecteurs ==========
function insertDetectorClass(): boolean {
    console.log(" Insertion de la classe EnvironmentDetectors...");

    // Chemin source (dans le projet TypeScript)
    const detectorSource = path.join(process.cwd(), "resources/EnvironmentDetectors.java");

    if (!fs.existsSync(detectorSource)) {
        console.error(` Fichier source non trouvé: ${detectorSource}`);
        console.log(" Créez un dossier 'resources/' avec EnvironmentDetectors.java");
        return false;
    }

    // Chemin destination dans l'app Android
    // com.example.mascot.ui.security -> com/example/mascot/ui/security
    const packagePath = "com/example/mascot/ui/security";
    const destDir = path.join(APP_ROOT, "app/src/main/java", packagePath);
    const destFile = path.join(destDir, "EnvironmentDetectors.java");

    // Créer les dossiers si nécessaire
    fs.mkdirSync(destDir, { recursive: true });

    // Copier le fichier
    fs.copyFileSync(detectorSource, destFile);
    console.log(` Classe copiée vers: ${destFile}\n`);

    return true;
}

// ========== ÉTAPE 7 : Modification de la classe ==========
function injectSecurityCheck(activityFilePath: string): boolean {
    console.log(" Injection du code de sécurité...");

    let content = fs.readFileSync(activityFilePath, "utf-8");

    // Vérifier si le code a déjà été injecté
    if (content.includes("EnvironmentDetectors.checkAndProtect")) {
        console.log("  Le code de sécurité est déjà présent, injection ignorée\n");
        return true;
    }

    // Ajouter l'import si absent
    const importStatement = "import com.example.mascot.ui.security.EnvironmentDetectors";
    if (!content.includes(importStatement)) {
        // Trouver la ligne du package et ajouter l'import après les autres imports
        const packageMatch = content.match(/package\s+[\w.]+/);
        if (!packageMatch) {
            console.error(" Déclaration package non trouvée");
            return false;
        }

        // Trouver la dernière ligne d'import
        const importRegex = /import\s+[\w.]+(\n|$)/g;
        const imports = content.match(importRegex);

        if (imports && imports.length > 0) {
            // Ajouter après le dernier import - assertion car on a vérifié que length > 0
            const lastImport = imports[imports.length - 1] as string;
            content = content.replace(lastImport, `${lastImport}${importStatement}\n`);
        } else {
            // Pas d'imports existants, ajouter après le package
            content = content.replace(packageMatch[0], `${packageMatch[0]}\n\n${importStatement}\n`);
        }
    }

    // Injecter le code dans onCreate
    // Pattern pour trouver onCreate(savedInstanceState: Bundle?) avec gestion des espaces
    const onCreateRegex = /(override\s+fun\s+onCreate\s*\([^)]*\)\s*\{\s*\n)/;

    if (!onCreateRegex.test(content)) {
        console.error(" Méthode onCreate non trouvée");
        console.log(" Vérifiez que le fichier contient bien 'override fun onCreate'");
        return false;
    }

    // Code à injecter (en début de méthode, après l'accolade ouvrante)
    const securityCode = `        // === INJECTION AUTOMATIQUE DE SÉCURITÉ ===
        EnvironmentDetectors.checkAndProtect(this)
        // === FIN INJECTION ===

`;

    content = content.replace(onCreateRegex, `$1${securityCode}`);

    // Créer une sauvegarde du fichier original
    const backupPath = activityFilePath + ".backup";
    fs.copyFileSync(activityFilePath, backupPath);
    console.log(`    Backup créé: ${backupPath}`);

    // Sauvegarder le fichier modifié
    fs.writeFileSync(activityFilePath, content, "utf-8");
    console.log(`✅ Code de sécurité injecté dans onCreate()\n`);

    return true;
}

// ========== MAIN : Orchestration ==========
async function main() {
    console.log("🛡️  BLINDAGE AUTOMATIQUE D'APPLICATION ANDROID");
    console.log("   Exercice 3 - TP Cybersécurité\n");
    console.log("=".repeat(60) + "\n");

    // Étape 5 : Trouver l'activité principale
    const mainActivity = findMainActivity();
    if (!mainActivity) {
        process.exit(1);
    }

    // Étape 4 : Insérer la classe de détection
    if (!insertDetectorClass()) {
        process.exit(1);
    }

    // Étape 6 : Localiser le fichier de l'activité
    const activityFile = findActivityFile(mainActivity);
    if (!activityFile) {
        process.exit(1);
    }

    // Étape 7 : Injecter le code de sécurité
    if (!injectSecurityCheck(activityFile)) {
        process.exit(1);
    }

    console.log("=".repeat(60));
    console.log("✅ BLINDAGE TERMINÉ AVEC SUCCÈS !");
    console.log("=".repeat(60));
    console.log("\n📋 Prochaines étapes (ÉTAPE 8 - Test) :");
    console.log("   1. Ouvrez l'application dans Android Studio");
    console.log("   2. Sync Gradle (Build → Sync Project with Gradle Files)");
    console.log("   3. Lancez l'application sur un émulateur");
    console.log("   4. ✅ L'application devrait se fermer automatiquement");
    console.log("\n📝 Vérification dans Logcat :");
    console.log("   - Filtre: tag:EnvironmentDetectors");
    console.log("   - Vous devriez voir: 'THREAT DETECTED: Emulator'");
    console.log("\n💾 Fichiers modifiés :");
    console.log(`   - ${activityFile}`);
    console.log(`   - ${activityFile}.backup (sauvegarde)`);
    console.log("\n💡 Pour restaurer : cp <fichier>.backup <fichier>\n");
}

main().catch((error) => {
    console.error("❌ Erreur fatale:", error);
    process.exit(1);
});