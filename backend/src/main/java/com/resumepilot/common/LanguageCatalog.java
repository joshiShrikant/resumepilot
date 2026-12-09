package com.resumepilot.common;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.FormatStyle;
import java.util.*;

public final class LanguageCatalog {

    private LanguageCatalog() {
    }

    public record SupportedLanguage(
            String code,
            String englishName,
            String nativeName,
            boolean euPriority,
            String summaryHeading,
            String presentLabel,
            String technologiesLabel,
            String techStackLabel,
            String gpaLabel,
            String degreeConnector,
            String subjectPrefix,
            String defaultSalutation,
            String defaultSignOff,
            Map<String, String> sectionTitles,
            Map<String, String> skillCategories
    ) {
    }

    private static final List<SupportedLanguage> LANGUAGES = buildLanguages();
    private static final Map<String, SupportedLanguage> BY_CODE = buildIndex(LANGUAGES);

    public static List<SupportedLanguage> listAll() {
        return LANGUAGES;
    }

    public static String normalizeCode(String raw) {
        if (raw == null || raw.isBlank()) {
            return "en";
        }
        String clean = raw.trim().toLowerCase(Locale.ROOT);
        int dash = clean.indexOf('-');
        if (dash > 0) {
            clean = clean.substring(0, dash);
        }
        int underscore = clean.indexOf('_');
        if (underscore > 0) {
            clean = clean.substring(0, underscore);
        }
        return BY_CODE.containsKey(clean) ? clean : "en";
    }

    public static boolean isSupported(String raw) {
        if (raw == null || raw.isBlank()) return false;
        String clean = raw.trim().toLowerCase(Locale.ROOT);
        return BY_CODE.containsKey(clean);
    }

    public static SupportedLanguage resolve(String rawCode) {
        return BY_CODE.getOrDefault(normalizeCode(rawCode), BY_CODE.get("en"));
    }

    public static String formatLocaleDate(LocalDate date, String languageCode) {
        LocalDate safeDate = date != null ? date : LocalDate.now();
        String code = normalizeCode(languageCode);
        try {
            Locale locale = Locale.forLanguageTag(code);
            return DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG).withLocale(locale).format(safeDate);
        } catch (Exception e) {
            return DateTimeFormatter.ISO_LOCAL_DATE.format(safeDate);
        }
    }

    public static String formatSectionTitle(String sectionType, String explicitTitle, String languageCode) {
        SupportedLanguage lang = resolve(languageCode);
        String normType = sectionType == null ? "CUSTOM" : sectionType.trim().toUpperCase(Locale.ROOT);
        if (explicitTitle != null && !explicitTitle.isBlank()) {
            // If title matches English defaults when rendered in another language, map cleanly
            if (!"en".equals(lang.code())) {
                String localized = lang.sectionTitles().get(normType);
                SupportedLanguage en = resolve("en");
                String defaultEn = en.sectionTitles().get(normType);
                if (localized != null && defaultEn != null && explicitTitle.trim().equalsIgnoreCase(defaultEn)) {
                    return localized;
                }
            }
            return explicitTitle;
        }
        return lang.sectionTitles().getOrDefault(normType, normType);
    }

    public static String formatSkillCategory(String rawCategory, String languageCode) {
        if (rawCategory == null || rawCategory.isBlank()) {
            return resolve(languageCode).skillCategories().getOrDefault("OTHER", "Skills");
        }
        String key = rawCategory.trim().toUpperCase(Locale.ROOT);
        SupportedLanguage lang = resolve(languageCode);
        if (lang.skillCategories().containsKey(key)) {
            return lang.skillCategories().get(key);
        }
        return rawCategory.replace('_', ' ');
    }

    private static List<SupportedLanguage> buildLanguages() {
        List<SupportedLanguage> list = new ArrayList<>();

        list.add(lang(
                "en", "English", "English", true,
                "Professional Summary", "Present", "Technologies", "Tech Stack", "GPA", "in",
                "Application for", "Dear Hiring Manager,", "Sincerely,",
                Map.of(
                        "SKILLS", "Technical Skills",
                        "EXPERIENCE", "Professional Experience",
                        "PROJECTS", "Key Projects",
                        "EDUCATION", "Education",
                        "CERTIFICATIONS", "Certifications",
                        "AWARDS", "Awards & Achievements",
                        "OTHER", "Additional Information"
                ),
                Map.of(
                        "PROGRAMMING_LANGUAGES", "Languages",
                        "FRONTEND", "Frontend",
                        "BACKEND", "Backend",
                        "DATABASES", "Databases",
                        "CLOUD", "Cloud",
                        "DEVOPS", "DevOps",
                        "TESTING", "Testing",
                        "FRAMEWORKS", "Frameworks & Tools",
                        "OTHER", "Other"
                )
        ));

        list.add(lang(
                "de", "German", "Deutsch", true,
                "Berufliches Profil", "heute", "Technologien", "Tech-Stack", "Abschlussnote", "in",
                "Bewerbung als", "Sehr geehrte Damen und Herren,", "Mit freundlichen Grüßen",
                Map.of(
                        "SKILLS", "Technische Kompetenzen",
                        "EXPERIENCE", "Berufserfahrung",
                        "PROJECTS", "Ausgewählte Projekte",
                        "EDUCATION", "Studium & Ausbildung",
                        "CERTIFICATIONS", "Zertifizierungen",
                        "AWARDS", "Auszeichnungen & Erfolge",
                        "OTHER", "Weitere Informationen"
                ),
                Map.of(
                        "PROGRAMMING_LANGUAGES", "Programmiersprachen",
                        "FRONTEND", "Frontend",
                        "BACKEND", "Backend",
                        "DATABASES", "Datenbanken",
                        "CLOUD", "Cloud-Plattformen",
                        "DEVOPS", "DevOps",
                        "TESTING", "Testautomatisierung",
                        "FRAMEWORKS", "Frameworks & Werkzeuge",
                        "OTHER", "Weitere Kenntnisse"
                )
        ));

        list.add(lang(
                "fr", "French", "Français", true,
                "Profil Professionnel", "Présent", "Technologies", "Stack Technique", "Moyenne", "en",
                "Candidature au poste de", "Madame, Monsieur,", "Cordialement,",
                Map.of(
                        "SKILLS", "Compétences Techniques",
                        "EXPERIENCE", "Expérience Professionnelle",
                        "PROJECTS", "Projets Clés",
                        "EDUCATION", "Formation",
                        "CERTIFICATIONS", "Certifications",
                        "AWARDS", "Distinctions & Réalisations",
                        "OTHER", "Informations Complémentaires"
                ),
                Map.of(
                        "PROGRAMMING_LANGUAGES", "Langages",
                        "FRONTEND", "Frontend",
                        "BACKEND", "Backend",
                        "DATABASES", "Bases de données",
                        "CLOUD", "Cloud",
                        "DEVOPS", "DevOps",
                        "TESTING", "Tests",
                        "FRAMEWORKS", "Frameworks & Outils",
                        "OTHER", "Autres"
                )
        ));

        list.add(lang(
                "nl", "Dutch", "Nederlands", true,
                "Professioneel Profiel", "heden", "Technologieën", "Tech Stack", "Gemiddelde", "in",
                "Sollicitatie voor de functie van", "Geachte heer/mevrouw,", "Met vriendelijke groet,",
                Map.of(
                        "SKILLS", "Technische Vaardigheden",
                        "EXPERIENCE", "Werkervaring",
                        "PROJECTS", "Belangrijke Projecten",
                        "EDUCATION", "Opleiding",
                        "CERTIFICATIONS", "Certificeringen",
                        "AWARDS", "Prijzen & Prestaties",
                        "OTHER", "Aanvullende Informatie"
                ),
                Map.of(
                        "PROGRAMMING_LANGUAGES", "Programmeertalen",
                        "FRONTEND", "Frontend",
                        "BACKEND", "Backend",
                        "DATABASES", "Databases",
                        "CLOUD", "Cloud",
                        "DEVOPS", "DevOps",
                        "TESTING", "Testen",
                        "FRAMEWORKS", "Frameworks & Tools",
                        "OTHER", "Overig"
                )
        ));

        list.add(lang(
                "es", "Spanish", "Español", true,
                "Resumen Profesional", "Actualidad", "Tecnologías", "Stack Tecnológico", "Nota media", "en",
                "Candidatura al puesto de", "Estimado/a responsable de selección:", "Atentamente,",
                Map.of(
                        "SKILLS", "Competencias Técnicas",
                        "EXPERIENCE", "Experiencia Profesional",
                        "PROJECTS", "Proyectos Destacados",
                        "EDUCATION", "Formación Académica",
                        "CERTIFICATIONS", "Certificaciones",
                        "AWARDS", "Premios y Logros",
                        "OTHER", "Información Adicional"
                ),
                Map.of(
                        "PROGRAMMING_LANGUAGES", "Lenguajes",
                        "FRONTEND", "Frontend",
                        "BACKEND", "Backend",
                        "DATABASES", "Bases de datos",
                        "CLOUD", "Cloud",
                        "DEVOPS", "DevOps",
                        "TESTING", "Pruebas",
                        "FRAMEWORKS", "Frameworks y Herramientas",
                        "OTHER", "Otros"
                )
        ));

        list.add(lang(
                "it", "Italian", "Italiano", true,
                "Profilo Professionale", "Presente", "Tecnologie", "Stack Tecnologico", "Media", "in",
                "Candidatura per la posizione di", "Gentile Responsabile della Selezione,", "Cordiali saluti,",
                Map.of(
                        "SKILLS", "Competenze Tecniche",
                        "EXPERIENCE", "Esperienza Professionale",
                        "PROJECTS", "Progetti Principali",
                        "EDUCATION", "Istruzione e Formazione",
                        "CERTIFICATIONS", "Certificazioni",
                        "AWARDS", "Riconoscimenti e Risultati",
                        "OTHER", "Altre Informazioni"
                ),
                Map.of(
                        "PROGRAMMING_LANGUAGES", "Linguaggi",
                        "FRONTEND", "Frontend",
                        "BACKEND", "Backend",
                        "DATABASES", "Database",
                        "CLOUD", "Cloud",
                        "DEVOPS", "DevOps",
                        "TESTING", "Testing",
                        "FRAMEWORKS", "Framework e Strumenti",
                        "OTHER", "Altro"
                )
        ));

        list.add(lang(
                "pt", "Portuguese", "Português", true,
                "Resumo Profissional", "Presente", "Tecnologias", "Stack Tecnológica", "Média", "em",
                "Candidatura à vaga de", "Exmo(a). Senhor(a),", "Com os melhores cumprimentos,",
                Map.of(
                        "SKILLS", "Competências Técnicas",
                        "EXPERIENCE", "Experiência Profissional",
                        "PROJECTS", "Projetos Principais",
                        "EDUCATION", "Formação Académica",
                        "CERTIFICATIONS", "Certificações",
                        "AWARDS", "Prémios e Conquistas",
                        "OTHER", "Informação Adicional"
                ),
                Map.of(
                        "PROGRAMMING_LANGUAGES", "Linguagens",
                        "FRONTEND", "Frontend",
                        "BACKEND", "Backend",
                        "DATABASES", "Bases de dados",
                        "CLOUD", "Cloud",
                        "DEVOPS", "DevOps",
                        "TESTING", "Testes",
                        "FRAMEWORKS", "Frameworks e Ferramentas",
                        "OTHER", "Outros"
                )
        ));

        list.add(lang(
                "pl", "Polish", "Polski", true,
                "Profil Zawodowy", "obecnie", "Technologie", "Stack technologiczny", "Średnia", "na kierunku",
                "Aplikacja na stanowisko", "Szanowni Państwo,", "Z poważaniem,",
                Map.of(
                        "SKILLS", "Umiejętności Techniczne",
                        "EXPERIENCE", "Doświadczenie Zawodowe",
                        "PROJECTS", "Wybrane Projekty",
                        "EDUCATION", "Wykształcenie",
                        "CERTIFICATIONS", "Certyfikaty",
                        "AWARDS", "Nagrody i Osiągnięcia",
                        "OTHER", "Dodatkowe Informacje"
                ),
                Map.of(
                        "PROGRAMMING_LANGUAGES", "Języki programowania",
                        "FRONTEND", "Frontend",
                        "BACKEND", "Backend",
                        "DATABASES", "Bazy danych",
                        "CLOUD", "Chmura",
                        "DEVOPS", "DevOps",
                        "TESTING", "Testowanie",
                        "FRAMEWORKS", "Frameworki i Narzędzia",
                        "OTHER", "Inne"
                )
        ));

        list.add(lang(
                "sv", "Swedish", "Svenska", false,
                "Professionell Sammanfattning", "Nuvarande", "Teknologier", "Teknikstack", "Betyg", "inom",
                "Ansökan för rollen som", "Hej,", "Med vänliga hälsningar,",
                Map.of(
                        "SKILLS", "Tekniska Färdigheter",
                        "EXPERIENCE", "Arbetslivserfarenhet",
                        "PROJECTS", "Utvalda Projekt",
                        "EDUCATION", "Utbildning",
                        "CERTIFICATIONS", "Certifieringar",
                        "AWARDS", "Utmärkelser & Resultat",
                        "OTHER", "Övrig Information"
                ),
                defaultCategories("Språk", "Databaser", "Testning", "Ramverk & Verktyg", "Övrigt")
        ));

        list.add(lang(
                "da", "Danish", "Dansk", false,
                "Faglig Profil", "Nu", "Teknologier", "Teknologistak", "Karakter", "i",
                "Ansøgning til stillingen som", "Kære ansættelsesudvalg,", "Med venlig hilsen,",
                Map.of(
                        "SKILLS", "Tekniske Kompetencer",
                        "EXPERIENCE", "Erhvervserfaring",
                        "PROJECTS", "Udvalgte Projekter",
                        "EDUCATION", "Uddannelse",
                        "CERTIFICATIONS", "Certificeringer",
                        "AWARDS", "Priser og Resultater",
                        "OTHER", "Yderligere Oplysninger"
                ),
                defaultCategories("Programmeringssprog", "Databaser", "Test", "Frameworks og Værktøjer", "Øvrigt")
        ));

        list.add(lang(
                "fi", "Finnish", "Suomi", false,
                "Ammatillinen Profiili", "Nykyinen", "Teknologiat", "Teknologiapino", "Keskiarvo", "-",
                "Hakemus tehtävään", "Hyvä rekrytoija,", "Ystävällisin terveisin,",
                Map.of(
                        "SKILLS", "Tekninen Osaaminen",
                        "EXPERIENCE", "Työkokemus",
                        "PROJECTS", "Keskeiset Projektit",
                        "EDUCATION", "Koulutus",
                        "CERTIFICATIONS", "Sertifikaatit",
                        "AWARDS", "Palkinnot ja Saavutukset",
                        "OTHER", "Lisätiedot"
                ),
                defaultCategories("Ohjelmointikielet", "Tietokannat", "Testaus", "Kehykset ja Työkalut", "Muu")
        ));

        list.add(lang(
                "cs", "Czech", "Čeština", false,
                "Profesní Profil", "současnost", "Technologie", "Technologický stack", "Průměr", "v oboru",
                "Žádost o pozici", "Vážený náborový týme,", "S pozdravem,",
                Map.of(
                        "SKILLS", "Technické Dovednosti",
                        "EXPERIENCE", "Pracovní Zkušenosti",
                        "PROJECTS", "Klíčové Projekty",
                        "EDUCATION", "Vzdělání",
                        "CERTIFICATIONS", "Certifikace",
                        "AWARDS", "Ocenění a Úspěchy",
                        "OTHER", "Další Informace"
                ),
                defaultCategories("Programovací jazyky", "Databáze", "Testování", "Frameworky a nástroje", "Ostatní")
        ));

        list.add(lang(
                "sk", "Slovak", "Slovenčina", false,
                "Profesijný Profil", "súčasnosť", "Technológie", "Technologický stack", "Priemer", "v odbore",
                "Žiadosť o pozíciu", "Vážený tím náboru,", "S pozdravom,",
                Map.of(
                        "SKILLS", "Technické Zručnosti",
                        "EXPERIENCE", "Pracovné Skúsenosti",
                        "PROJECTS", "Kľúčové Projekty",
                        "EDUCATION", "Vzdelanie",
                        "CERTIFICATIONS", "Certifikáty",
                        "AWARDS", "Ocenenia a Úspechy",
                        "OTHER", "Ďalšie Informácie"
                ),
                defaultCategories("Programovacie jazyky", "Databázy", "Testovanie", "Frameworky a nástroje", "Ostatné")
        ));

        list.add(lang(
                "hu", "Hungarian", "Magyar", false,
                "Szakmai Összefoglaló", "jelenleg", "Technológiák", "Technológiai stack", "Átlag", "-",
                "Jelentkezés pozícióra:", "Tisztelt Hölgyem/Uram!", "Üdvözlettel:",
                Map.of(
                        "SKILLS", "Technikai Készségek",
                        "EXPERIENCE", "Szakmai Tapasztalat",
                        "PROJECTS", "Főbb Projektek",
                        "EDUCATION", "Tanulmányok",
                        "CERTIFICATIONS", "Tanúsítványok",
                        "AWARDS", "Díjak és Eredmények",
                        "OTHER", "További Információk"
                ),
                defaultCategories("Programozási nyelvek", "Adatbázisok", "Tesztelés", "Keretrendszerek és eszközök", "Egyéb")
        ));

        list.add(lang(
                "ro", "Romanian", "Română", false,
                "Profil Profesional", "Prezent", "Tehnologii", "Stack Tehnologic", "Medie", "în",
                "Candidatură pentru postul de", "Stimate responsabil de recrutare,", "Cu stimă,",
                Map.of(
                        "SKILLS", "Competențe Tehnice",
                        "EXPERIENCE", "Experiență Profesională",
                        "PROJECTS", "Proiecte Relevante",
                        "EDUCATION", "Educație",
                        "CERTIFICATIONS", "Certificări",
                        "AWARDS", "Premii și Realizări",
                        "OTHER", "Informații Suplimentare"
                ),
                defaultCategories("Limbaje de programare", "Baze de date", "Testare", "Framework-uri și Instrumente", "Altele")
        ));

        list.add(lang(
                "bg", "Bulgarian", "Български", false,
                "Професионален Профил", "до момента", "Технологии", "Технологичен стек", "Успех", "по",
                "Кандидатура за позиция", "Уважаеми г-н / г-жо,", "С уважение,",
                Map.of(
                        "SKILLS", "Технически Умения",
                        "EXPERIENCE", "Професионален Опит",
                        "PROJECTS", "Ключови Проекти",
                        "EDUCATION", "Образование",
                        "CERTIFICATIONS", "Сертификати",
                        "AWARDS", "Награди и Постижения",
                        "OTHER", "Допълнителна Информация"
                ),
                defaultCategories("Програмни езици", "Бази данни", "Тестване", "Фреймуърци и инструменти", "Други")
        ));

        list.add(lang(
                "el", "Greek", "Ελληνικά", false,
                "Επαγγελματικό Προφίλ", "Παρόν", "Τεχνολογίες", "Τεχνολογικό Stack", "Βαθμός", "στον τομέα",
                "Αίτηση για τη θέση", "Αξιότιμε υπεύθυνε προσλήψεων,", "Με εκτίμηση,",
                Map.of(
                        "SKILLS", "Τεχνικές Δεξιότητες",
                        "EXPERIENCE", "Επαγγελματική Εμπειρία",
                        "PROJECTS", "Βασικά Έργα",
                        "EDUCATION", "Εκπαίδευση",
                        "CERTIFICATIONS", "Πιστοποιήσεις",
                        "AWARDS", "Βραβεία & Επιτεύγματα",
                        "OTHER", "Πρόσθετες Πληροφορίες"
                ),
                defaultCategories("Γλώσσες προγραμματισμού", "Βάσεις δεδομένων", "Δοκιμές", "Frameworks & Εργαλεία", "Άλλα")
        ));

        list.add(lang(
                "hr", "Croatian", "Hrvatski", false,
                "Profesionalni Profil", "trenutno", "Tehnologije", "Tehnološki stack", "Prosjek", "iz",
                "Prijava za radno mjesto", "Poštovani,", "S poštovanjem,",
                Map.of(
                        "SKILLS", "Tehničke Vještine",
                        "EXPERIENCE", "Radno Iskustvo",
                        "PROJECTS", "Ključni Projekti",
                        "EDUCATION", "Obrazovanje",
                        "CERTIFICATIONS", "Certifikati",
                        "AWARDS", "Nagrade i Postignuća",
                        "OTHER", "Dodatne Informacije"
                ),
                defaultCategories("Programski jezici", "Baze podataka", "Testiranje", "Alati i okviri", "Ostalo")
        ));

        list.add(lang(
                "sl", "Slovenian", "Slovenščina", false,
                "Strokovni Profil", "sedanjost", "Tehnologije", "Tehnološki nabor", "Povprečje", "smer",
                "Prijava na delovno mesto", "Spoštovani,", "Lep pozdrav,",
                Map.of(
                        "SKILLS", "Tehnične Veščine",
                        "EXPERIENCE", "Delovne Izkušnje",
                        "PROJECTS", "Ključni Projekti",
                        "EDUCATION", "Izobrazba",
                        "CERTIFICATIONS", "Certifikati",
                        "AWARDS", "Nagrade in Dosežki",
                        "OTHER", "Dodatne Informacije"
                ),
                defaultCategories("Programski jeziki", "Podatkovne baze", "Testiranje", "Ogrodja in orodja", "Drugo")
        ));

        list.add(lang(
                "et", "Estonian", "Eesti", false,
                "Professionaalne Profiil", "praegu", "Tehnoloogiad", "Tehnoloogiapinu", "Keskmine", "erialal",
                "Kandideerimine ametikohale", "Lugupeetud värbaja,", "Lugupidamisega,",
                Map.of(
                        "SKILLS", "Tehnilised Oskused",
                        "EXPERIENCE", "Töökogemus",
                        "PROJECTS", "Olulisemad Projektid",
                        "EDUCATION", "Haridus",
                        "CERTIFICATIONS", "Sertifikaadid",
                        "AWARDS", "Tunnustused ja Saavutused",
                        "OTHER", "Lisainfo"
                ),
                defaultCategories("Programmeerimiskeeled", "Andmebaasid", "Testimine", "Raamistikud ja tööriistad", "Muu")
        ));

        list.add(lang(
                "lv", "Latvian", "Latviešu", false,
                "Profesionālais Profils", "pašlaik", "Tehnoloģijas", "Tehnoloģiju steks", "Atzīme", "nozarē",
                "Pieteikums amatam", "Godātais personāla speciālist,", "Ar cieņu,",
                Map.of(
                        "SKILLS", "Tehniskās Prasmes",
                        "EXPERIENCE", "Darba Pieredze",
                        "PROJECTS", "Galvenie Projekti",
                        "EDUCATION", "Izglītība",
                        "CERTIFICATIONS", "Sertifikāti",
                        "AWARDS", "Apbalvojumi un Sasniegumi",
                        "OTHER", "Papildinformācija"
                ),
                defaultCategories("Programmēšanas valodas", "Datubāzes", "Testēšana", "Ietvari un rīki", "Citi")
        ));

        list.add(lang(
                "lt", "Lithuanian", "Lietuvių", false,
                "Profesinis Profilis", "dabar", "Technologijos", "Technologijų rinkinys", "Vidurkis", "srityje",
                "Kandidatavimas į poziciją", "Gerb. atrankos vadove,", "Pagarbiai,",
                Map.of(
                        "SKILLS", "Techniniai Įgūdžiai",
                        "EXPERIENCE", "Darbo Patirtis",
                        "PROJECTS", "Pagrindiniai Projektai",
                        "EDUCATION", "Išsilavinimas",
                        "CERTIFICATIONS", "Sertifikatai",
                        "AWARDS", "Apdovanojimai ir Pasiekimai",
                        "OTHER", "Papildoma Informacija"
                ),
                defaultCategories("Programavimo kalbos", "Duomenų bazės", "Testavimas", "Karkasai ir įrankiai", "Kita")
        ));

        list.add(lang(
                "ga", "Irish", "Gaeilge", false,
                "Achoimre Ghairmiúil", "Faoi láthair", "Teicneolaíochtaí", "Cruach Teicneolaíochta", "Meán", "i",
                "Iarratas ar an bpost", "A chara,", "Le meas,",
                Map.of(
                        "SKILLS", "Scileanna Teicniúla",
                        "EXPERIENCE", "Taithí Oibre",
                        "PROJECTS", "Príomhthionscadail",
                        "EDUCATION", "Oideachas",
                        "CERTIFICATIONS", "Teastais",
                        "AWARDS", "Gradaim & Éachtaí",
                        "OTHER", "Eolas Breise"
                ),
                defaultCategories("Teangacha", "Bunachair Shonraí", "Tástáil", "Creataí & Uirlisí", "Eile")
        ));

        list.add(lang(
                "mt", "Maltese", "Malti", false,
                "Profil Professjonali", "Preżenti", "Teknoloġiji", "Teknoloġija", "Medja", "f'",
                "Applikazzjoni għall-irwol ta'", "Għażiż Maniġer,", "Dejjem tiegħek,",
                Map.of(
                        "SKILLS", "Ħiliet Tekniċi",
                        "EXPERIENCE", "Esperjenza Professjonali",
                        "PROJECTS", "Proġetti Ewlenin",
                        "EDUCATION", "Edukazzjoni",
                        "CERTIFICATIONS", "Ċertifikazzjonijiet",
                        "AWARDS", "Premjijiet u Kisbiet",
                        "OTHER", "Informazzjoni Addizzjonali"
                ),
                defaultCategories("Lingwi", "Databases", "Ittestjar", "Frameworks u Għodda", "Oħrajn")
        ));

        return List.copyOf(list);
    }

    private static SupportedLanguage lang(
            String code,
            String englishName,
            String nativeName,
            boolean euPriority,
            String summaryHeading,
            String presentLabel,
            String technologiesLabel,
            String techStackLabel,
            String gpaLabel,
            String degreeConnector,
            String subjectPrefix,
            String defaultSalutation,
            String defaultSignOff,
            Map<String, String> sectionTitles,
            Map<String, String> skillCategories
    ) {
        return new SupportedLanguage(
                code, englishName, nativeName, euPriority, summaryHeading,
                presentLabel, technologiesLabel, techStackLabel, gpaLabel, degreeConnector,
                subjectPrefix, defaultSalutation, defaultSignOff, sectionTitles, skillCategories
        );
    }

    private static Map<String, String> defaultCategories(
            String languages,
            String databases,
            String testing,
            String frameworks,
            String other
    ) {
        return Map.of(
                "PROGRAMMING_LANGUAGES", languages,
                "FRONTEND", "Frontend",
                "BACKEND", "Backend",
                "DATABASES", databases,
                "CLOUD", "Cloud",
                "DEVOPS", "DevOps",
                "TESTING", testing,
                "FRAMEWORKS", frameworks,
                "OTHER", other
        );
    }

    private static Map<String, SupportedLanguage> buildIndex(List<SupportedLanguage> list) {
        Map<String, SupportedLanguage> map = new LinkedHashMap<>();
        for (SupportedLanguage l : list) {
            map.put(l.code(), l);
        }
        return Collections.unmodifiableMap(map);
    }
}

