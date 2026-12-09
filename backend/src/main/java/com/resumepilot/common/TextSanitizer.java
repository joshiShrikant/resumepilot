package com.resumepilot.common;

import java.text.Normalizer;
import java.util.regex.Pattern;

public final class TextSanitizer {

    private static final Pattern CONTROL_CHARS = Pattern.compile("[\\p{Cntrl}&&[^\r\n\t]]");
    private static final Pattern HTML_TAG_PATTERN = Pattern.compile("<[^>]*>");
    private static final Pattern UNSAFE_FILENAME_CHARS = Pattern.compile("[^a-zA-Z0-9._-]");
    private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{InCombiningDiacriticalMarks}+");

    private TextSanitizer() {
    }

    public static String cleanText(String input) {
        if (input == null) {
            return null;
        }
        String withoutControl = CONTROL_CHARS.matcher(input).replaceAll("");
        return withoutControl.trim();
    }

    public static String stripHtml(String input) {
        if (input == null) {
            return null;
        }
        String stripped = HTML_TAG_PATTERN.matcher(input).replaceAll("");
        return cleanText(stripped);
    }

    public static String sanitizeFilenameSegment(String input, String fallback) {
        if (input == null || input.isBlank()) {
            return fallback;
        }
        String replaced = input.trim()
                .replace("ß", "ss")
                .replace("Ä", "Ae")
                .replace("Ö", "Oe")
                .replace("Ü", "Ue")
                .replace("ä", "ae")
                .replace("ö", "oe")
                .replace("ü", "ue")
                .replace("ł", "l")
                .replace("Ł", "L");
        String decomposed = Normalizer.normalize(replaced, Normalizer.Form.NFD);
        String ascii = COMBINING_MARKS.matcher(decomposed).replaceAll("");
        String normalized = ascii
                .replaceAll("\\s+", "_")
                .replaceAll("[^a-zA-Z0-9_-]", "");
        if (normalized.isBlank()) {
            return fallback;
        }
        return normalized.length() > 50 ? normalized.substring(0, 50) : normalized;
    }

    public static String formatPersonNameForFilename(String rawName, String fallback) {
        if (rawName == null || rawName.isBlank()) {
            return fallback;
        }
        String clean = rawName.trim().replaceAll("\\s+", " ");
        // Convert all-caps names to Title Case before building the filename
        if (clean.equals(clean.toUpperCase())) {
            String[] words = clean.split(" ");
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < words.length; i++) {
                if (i > 0) sb.append(" ");
                String w = words[i].toLowerCase();
                if (!w.isEmpty()) {
                    sb.append(Character.toUpperCase(w.charAt(0))).append(w.substring(1));
                }
            }
            clean = sb.toString();
        }
        return sanitizeFilenameSegment(clean, fallback);
    }

    public static String buildExportFileName(String candidateName, String companyName, String jobTitle, String title, String extension) {
        String nameSegment = formatPersonNameForFilename(candidateName, "Candidate");

        String target = "";
        if (companyName != null && !companyName.isBlank()) {
            target = sanitizeFilenameSegment(companyName, "");
        }
        if (target.isBlank() && jobTitle != null && !jobTitle.isBlank()) {
            target = sanitizeFilenameSegment(jobTitle, "");
        }
        if (target.isBlank() && title != null && !title.isBlank()) {
            target = sanitizeFilenameSegment(title, "");
        }

        String ext = (extension != null && !extension.isBlank()) ? extension.toLowerCase().replace(".", "") : "pdf";

        if (!target.isBlank()) {
            return nameSegment + "_" + target + "." + ext;
        }
        return nameSegment + "." + ext;
    }

    public static String sanitizeOriginalFilename(String filename) {
        if (filename == null || filename.isBlank()) {
            return "document";
        }
        String baseName = filename.replace('\\', '/');
        int lastSlash = baseName.lastIndexOf('/');
        if (lastSlash >= 0) {
            baseName = baseName.substring(lastSlash + 1);
        }
        String sanitized = UNSAFE_FILENAME_CHARS.matcher(baseName).replaceAll("_");
        return sanitized.isBlank() ? "document" : sanitized;
    }

    /**
     * Normalizes Unicode punctuation while retaining all printable Unicode letters & European diacritics
     * for TrueType PDFBox rendering.
     */
    public static String toUnicodePdfSafeText(String input) {
        if (input == null) {
            return "";
        }
        String normalized = normalizeSmartPunctuation(input);
        StringBuilder sb = new StringBuilder(normalized.length());
        for (int i = 0; i < normalized.length(); ) {
            int cp = normalized.codePointAt(i);
            i += Character.charCount(cp);
            if (cp == '\n' || cp == '\r' || (cp >= 32 && !Character.isISOControl(cp))) {
                sb.appendCodePoint(cp);
            } else {
                sb.append(' ');
            }
        }
        return sb.toString();
    }

    /**
     * Normalizes characters outside WinAnsiEncoding so Apache PDFBox Standard14 fonts
     * never fail on curly quotes, em-dashes, smart bullets, or uncommon Unicode glyphs.
     */
    public static String toPdfSafeText(String input) {
        if (input == null) {
            return "";
        }
        String normalized = normalizeSmartPunctuation(input);
        StringBuilder sb = new StringBuilder(normalized.length());
        for (int i = 0; i < normalized.length(); i++) {
            char ch = normalized.charAt(i);
            if (ch == '\n' || ch == '\r' || (ch >= 32 && ch <= 255)) {
                sb.append(ch);
            } else {
                sb.append(' ');
            }
        }
        return sb.toString();
    }

    private static String normalizeSmartPunctuation(String input) {
        return input
                .replace("\u2018", "'")
                .replace("\u2019", "'")
                .replace("\u201A", "'")
                .replace("\u201C", "\"")
                .replace("\u201D", "\"")
                .replace("\u201E", "\"")
                .replace("\u2013", "-")
                .replace("\u2014", "--")
                .replace("\u2022", "-")
                .replace("\u25CF", "-")
                .replace("\u25E6", "-")
                .replace("\u00A0", " ")
                .replace("\u2026", "...")
                .replace("\t", "    ");
    }
}
