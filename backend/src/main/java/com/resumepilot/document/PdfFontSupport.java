package com.resumepilot.document;

import com.resumepilot.common.TextSanitizer;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.text.Normalizer;
import java.util.List;

/**
 * Loads Unicode-capable TrueType fonts for Apache PDFBox so European diacritics
 * (German äöüß, French/Spanish accents, Polish łćęńóśźż, Czech/Slovak, Romanian șț, Greek, Cyrillic)
 * render reliably across both Linux Docker containers and macOS/Windows development machines.
 */
@Slf4j
@Component
public class PdfFontSupport {

    private static final List<String> SANS_REGULAR_CANDIDATES = List.of(
            "classpath:fonts/DejaVuSans.ttf",
            "/usr/share/fonts/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/ttf-dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/liberation/LiberationSans-Regular.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
            "/usr/share/fonts/noto/NotoSans-Regular.ttf",
            "/System/Library/Fonts/Supplemental/Arial.ttf",
            "/Library/Fonts/Arial.ttf"
    );

    private static final List<String> SANS_BOLD_CANDIDATES = List.of(
            "classpath:fonts/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/ttf-dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/liberation/LiberationSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
            "/usr/share/fonts/noto/NotoSans-Bold.ttf",
            "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
            "/Library/Fonts/Arial Bold.ttf"
    );

    private static final List<String> SANS_ITALIC_CANDIDATES = List.of(
            "classpath:fonts/DejaVuSans-Oblique.ttf",
            "/usr/share/fonts/dejavu/DejaVuSans-Oblique.ttf",
            "/usr/share/fonts/ttf-dejavu/DejaVuSans-Oblique.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf",
            "/usr/share/fonts/liberation/LiberationSans-Italic.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Italic.ttf",
            "/usr/share/fonts/noto/NotoSans-Italic.ttf",
            "/System/Library/Fonts/Supplemental/Arial Italic.ttf",
            "/Library/Fonts/Arial Italic.ttf"
    );

    private static final List<String> SERIF_REGULAR_CANDIDATES = List.of(
            "classpath:fonts/DejaVuSerif.ttf",
            "/usr/share/fonts/dejavu/DejaVuSerif.ttf",
            "/usr/share/fonts/ttf-dejavu/DejaVuSerif.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
            "/usr/share/fonts/liberation/LiberationSerif-Regular.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf",
            "/System/Library/Fonts/Supplemental/Times New Roman.ttf",
            "/System/Library/Fonts/Supplemental/Georgia.ttf"
    );

    private static final List<String> SERIF_BOLD_CANDIDATES = List.of(
            "classpath:fonts/DejaVuSerif-Bold.ttf",
            "/usr/share/fonts/dejavu/DejaVuSerif-Bold.ttf",
            "/usr/share/fonts/ttf-dejavu/DejaVuSerif-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
            "/usr/share/fonts/liberation/LiberationSerif-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
            "/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf",
            "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
    );

    private static final List<String> SERIF_ITALIC_CANDIDATES = List.of(
            "classpath:fonts/DejaVuSerif-Italic.ttf",
            "/usr/share/fonts/dejavu/DejaVuSerif-Italic.ttf",
            "/usr/share/fonts/ttf-dejavu/DejaVuSerif-Italic.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf",
            "/usr/share/fonts/liberation/LiberationSerif-Italic.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf",
            "/System/Library/Fonts/Supplemental/Times New Roman Italic.ttf",
            "/System/Library/Fonts/Supplemental/Georgia Italic.ttf"
    );

    public record ResolvedFonts(
            PDFont regular,
            PDFont bold,
            PDFont italic,
            boolean unicodeCapable
    ) {
    }

    public ResolvedFonts loadFonts(PDDocument doc, boolean serif) {
        PDFont regular = tryLoadAny(doc, serif ? SERIF_REGULAR_CANDIDATES : SANS_REGULAR_CANDIDATES);
        if (regular == null && serif) {
            regular = tryLoadAny(doc, SANS_REGULAR_CANDIDATES);
        }
        if (regular == null) {
            return new ResolvedFonts(
                    new PDType1Font(serif ? Standard14Fonts.FontName.TIMES_ROMAN : Standard14Fonts.FontName.HELVETICA),
                    new PDType1Font(serif ? Standard14Fonts.FontName.TIMES_BOLD : Standard14Fonts.FontName.HELVETICA_BOLD),
                    new PDType1Font(serif ? Standard14Fonts.FontName.TIMES_ITALIC : Standard14Fonts.FontName.HELVETICA_OBLIQUE),
                    false
            );
        }

        PDFont bold = tryLoadAny(doc, serif ? SERIF_BOLD_CANDIDATES : SANS_BOLD_CANDIDATES);
        if (bold == null) {
            bold = serif ? tryLoadAny(doc, SANS_BOLD_CANDIDATES) : null;
        }
        if (bold == null) {
            bold = regular;
        }

        PDFont italic = tryLoadAny(doc, serif ? SERIF_ITALIC_CANDIDATES : SANS_ITALIC_CANDIDATES);
        if (italic == null) {
            italic = serif ? tryLoadAny(doc, SANS_ITALIC_CANDIDATES) : null;
        }
        if (italic == null) {
            italic = regular;
        }

        return new ResolvedFonts(regular, bold, italic, true);
    }

    public String safeText(PDFont font, boolean unicodeCapable, String rawText) {
        if (!unicodeCapable) {
            return TextSanitizer.toPdfSafeText(rawText);
        }
        String prepared = TextSanitizer.toUnicodePdfSafeText(rawText);
        if (prepared.isEmpty()) {
            return "";
        }
        try {
            font.getStringWidth(prepared);
            return prepared;
        } catch (IllegalArgumentException | IOException ex) {
            // Strip only unrenderable code points (e.g., emojis) while preserving all supported EU glyphs
            StringBuilder out = new StringBuilder(prepared.length());
            for (int i = 0; i < prepared.length(); ) {
                int cp = prepared.codePointAt(i);
                i += Character.charCount(cp);
                String piece = new String(Character.toChars(cp));
                try {
                    font.getStringWidth(piece);
                    out.append(piece);
                } catch (Exception unsupported) {
                    String decomposed = Normalizer.normalize(piece, Normalizer.Form.NFD)
                            .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
                    try {
                        if (!decomposed.isEmpty()) {
                            font.getStringWidth(decomposed);
                            out.append(decomposed);
                            continue;
                        }
                    } catch (Exception ignored) {
                        // Replace below
                    }
                    out.append(' ');
                }
            }
            return out.toString();
        }
    }

    private PDFont tryLoadAny(PDDocument doc, List<String> candidates) {
        for (String candidate : candidates) {
            try {
                if (candidate.startsWith("classpath:")) {
                    String cpPath = candidate.substring("classpath:".length());
                    ClassPathResource res = new ClassPathResource(cpPath);
                    if (res.exists()) {
                        try (InputStream in = res.getInputStream()) {
                            return PDType0Font.load(doc, in, true);
                        }
                    }
                } else {
                    File file = new File(candidate);
                    if (file.isFile() && file.canRead()) {
                        return PDType0Font.load(doc, file);
                    }
                }
            } catch (Exception ex) {
                log.debug("Skipping candidate PDF font {}: {}", candidate, ex.getMessage());
            }
        }
        return null;
    }
}

