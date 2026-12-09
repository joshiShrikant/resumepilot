package com.resumepilot.document;

import com.resumepilot.document.PdfFontSupport.ResolvedFonts;
import com.resumepilot.document.ResumeRenderModel.*;
import lombok.RequiredArgsConstructor;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@Component
@RequiredArgsConstructor
public class PdfResumeRenderer {

    private final PdfFontSupport fontSupport;

    public byte[] render(ResumeRenderModel model) {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            TemplateStyle style = model.style();
            ResolvedFonts fonts = fontSupport.loadFonts(doc, style.serifFont());
            PDFont regularFont = fonts.regular();
            PDFont boldFont = fonts.bold();
            PDFont italicFont = fonts.italic();
            boolean unicode = fonts.unicodeCapable();

            Color accentColor = parseHexColor(style.accentHex(), new Color(30, 58, 138));
            Color secondaryColor = parseHexColor(style.secondaryHex(), new Color(71, 85, 105));
            Color bodyColor = new Color(30, 41, 59);
            Color darkColor = new Color(15, 23, 42);

            float margin = style.marginInches() * 72f;
            float pageWidth = PDRectangle.LETTER.getWidth();
            float pageHeight = PDRectangle.LETTER.getHeight();
            float contentWidth = pageWidth - (2 * margin);
            float bodySize = style.bodySizePt();
            float headingSize = style.headingSizePt();
            float lineHeight = bodySize * 1.38f;

            PdfCursor cursor = new PdfCursor(doc, pageWidth, pageHeight, margin, contentWidth);

            // Header: Name
            String safeName = fontSupport.safeText(boldFont, unicode, model.fullName());
            float nameSize = 18f;
            cursor.ensureSpace(28f);

            // Optional Profile Photo in Header (top right)
            if (model.includePhoto() && model.photoUrl() != null && !model.photoUrl().isBlank()) {
                try {
                    byte[] imgBytes = null;
                    String pUrl = model.photoUrl().trim();
                    if (pUrl.startsWith("data:image/")) {
                        int commaIdx = pUrl.indexOf(",");
                        if (commaIdx > 0) {
                            imgBytes = java.util.Base64.getDecoder().decode(pUrl.substring(commaIdx + 1));
                        }
                    }
                    if (imgBytes != null && imgBytes.length > 0) {
                        org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject pdImage =
                                org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject.createFromByteArray(doc, imgBytes, "profile-photo");
                        float photoDim = 48f;
                        float photoX = margin + contentWidth - photoDim;
                        float photoY = cursor.y - 12f;
                        cursor.drawImage(pdImage, photoX, photoY, photoDim, photoDim);
                    }
                } catch (Exception ignored) {
                    // Safe fallback if photo format is invalid
                }
            }

            float nameX = style.centeredHeader()
                    ? margin + Math.max(0f, (contentWidth - widthOf(boldFont, nameSize, safeName)) / 2f)
                    : margin;
            cursor.drawText(boldFont, nameSize, accentColor, nameX, cursor.y, safeName);
            cursor.y -= 20f;

            // Contact line
            if (!model.contactItems().isEmpty()) {
                String contactLine = fontSupport.safeText(regularFont, unicode, String.join("  |  ", model.contactItems()));
                List<String> contactWrapped = wrapText(contactLine, regularFont, 8.8f, contentWidth);
                for (String cLine : contactWrapped) {
                    cursor.ensureSpace(12f);
                    float cx = style.centeredHeader()
                            ? margin + Math.max(0f, (contentWidth - widthOf(regularFont, 8.8f, cLine)) / 2f)
                            : margin;
                    cursor.drawText(regularFont, 8.8f, secondaryColor, cx, cursor.y, cLine);
                    cursor.y -= 12f;
                }
                cursor.y -= 4f;
            }

            // Summary
            if (model.professionalSummary() != null && !model.professionalSummary().isBlank()) {
                String summaryTitle = model.summaryHeading() != null && !model.summaryHeading().isBlank()
                        ? model.summaryHeading()
                        : "PROFESSIONAL SUMMARY";
                drawSectionHeading(cursor, fontSupport.safeText(boldFont, unicode, summaryTitle),
                        boldFont, headingSize, accentColor, lineHeight);
                List<String> summaryLines = wrapText(
                        fontSupport.safeText(regularFont, unicode, model.professionalSummary()),
                        regularFont, bodySize, contentWidth);
                for (String line : summaryLines) {
                    cursor.ensureSpace(lineHeight);
                    cursor.drawText(regularFont, bodySize, bodyColor, margin, cursor.y, line);
                    cursor.y -= lineHeight;
                }
                cursor.y -= 6f;
            }

            // Dynamic sections
            for (RenderSection section : model.sections()) {
                String sectionTitle = section.title() != null ? section.title().toUpperCase() : "SECTION";
                drawSectionHeading(cursor, fontSupport.safeText(boldFont, unicode, sectionTitle),
                        boldFont, headingSize, accentColor, lineHeight * 2.2f);

                for (String flat : section.flatLines()) {
                    String safeFlat = fontSupport.safeText(regularFont, unicode, flat);
                    int colonIdx = "SKILLS".equalsIgnoreCase(section.sectionType()) ? safeFlat.indexOf(':') : -1;
                    if (colonIdx > 0) {
                        String prefix = fontSupport.safeText(boldFont, unicode, safeFlat.substring(0, colonIdx + 1) + " ");
                        float prefixW = widthOf(boldFont, bodySize, prefix);
                        List<String> wrapped = wrapText(safeFlat, regularFont, bodySize, contentWidth);
                        for (int i = 0; i < wrapped.size(); i++) {
                            cursor.ensureSpace(lineHeight);
                            String line = wrapped.get(i);
                            if (i == 0 && line.startsWith(prefix.trim())) {
                                cursor.drawText(boldFont, bodySize, darkColor, margin, cursor.y, prefix);
                                String rest = line.substring(Math.min(line.length(), prefix.trim().length())).trim();
                                cursor.drawText(regularFont, bodySize, bodyColor, margin + prefixW, cursor.y, rest);
                            } else {
                                cursor.drawText(regularFont, bodySize, bodyColor, margin, cursor.y, line);
                            }
                            cursor.y -= lineHeight;
                        }
                    } else {
                        drawBulletLine(cursor, safeFlat, regularFont, bodySize, bodyColor, margin, contentWidth, lineHeight);
                    }
                }

                for (RenderEntry entry : section.entries()) {
                    cursor.ensureSpace(lineHeight * 2.6f);
                    String primary = fontSupport.safeText(boldFont, unicode, entry.primaryHeading());
                    String dates = fontSupport.safeText(regularFont, unicode, entry.dateRange());

                    float dateW = dates.isEmpty() ? 0f : widthOf(regularFont, 9f, dates);
                    float maxTitleWidth = contentWidth - (dates.isEmpty() ? 0f : dateW + 14f);
                    List<String> titleLines = wrapText(primary, boldFont, bodySize + 0.5f, Math.max(120f, maxTitleWidth));

                    for (int i = 0; i < titleLines.size(); i++) {
                        cursor.ensureSpace(lineHeight);
                        cursor.drawText(boldFont, bodySize + 0.5f, darkColor, margin, cursor.y, titleLines.get(i));
                        if (i == 0 && !dates.isEmpty()) {
                            cursor.drawText(regularFont, 9f, secondaryColor, pageWidth - margin - dateW, cursor.y, dates);
                        }
                        cursor.y -= lineHeight;
                    }

                    if (entry.secondaryMeta() != null && !entry.secondaryMeta().isBlank()) {
                        cursor.ensureSpace(lineHeight);
                        cursor.drawText(italicFont, bodySize, secondaryColor, margin, cursor.y,
                                fontSupport.safeText(italicFont, unicode, entry.secondaryMeta()));
                        cursor.y -= lineHeight;
                    }

                    if (entry.subDescription() != null && !entry.subDescription().isBlank()) {
                        for (String line : wrapText(
                                fontSupport.safeText(regularFont, unicode, entry.subDescription()),
                                regularFont, bodySize, contentWidth)) {
                            cursor.ensureSpace(lineHeight);
                            cursor.drawText(regularFont, bodySize, bodyColor, margin, cursor.y, line);
                            cursor.y -= lineHeight;
                        }
                    }

                    for (String bullet : entry.bullets()) {
                        drawBulletLine(cursor, fontSupport.safeText(regularFont, unicode, bullet),
                                regularFont, bodySize, bodyColor, margin + 8f, contentWidth - 8f, lineHeight);
                    }

                    if (entry.techLine() != null && !entry.techLine().isBlank()) {
                        for (String line : wrapText(
                                fontSupport.safeText(italicFont, unicode, entry.techLine()),
                                italicFont, 9f, contentWidth)) {
                            cursor.ensureSpace(lineHeight * 0.92f);
                            cursor.drawText(italicFont, 9f, secondaryColor, margin, cursor.y, line);
                            cursor.y -= lineHeight * 0.92f;
                        }
                    }
                    cursor.y -= 5f;
                }
            }

            cursor.close();
            doc.save(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to generate PDF resume document", e);
        }
    }

    private void drawSectionHeading(
            PdfCursor cursor,
            String title,
            PDFont boldFont,
            float headingSize,
            Color accentColor,
            float minFollowingSpace
    ) throws IOException {
        cursor.ensureSpace(headingSize + 14f + minFollowingSpace);
        cursor.y -= 5f;
        cursor.drawText(boldFont, headingSize, accentColor, cursor.margin, cursor.y, title);
        cursor.y -= 4f;
        cursor.drawLine(cursor.margin, cursor.y, cursor.margin + cursor.contentWidth, cursor.y, accentColor, 0.8f);
        cursor.y -= (headingSize + 4f);
    }

    private void drawBulletLine(
            PdfCursor cursor,
            String text,
            PDFont font,
            float size,
            Color color,
            float leftX,
            float width,
            float lineHeight
    ) throws IOException {
        float indent = 10f;
        List<String> lines = wrapText(text, font, size, Math.max(80f, width - indent));
        for (int i = 0; i < lines.size(); i++) {
            cursor.ensureSpace(lineHeight);
            if (i == 0) {
                cursor.drawText(font, size, color, leftX, cursor.y, "-");
            }
            cursor.drawText(font, size, color, leftX + indent, cursor.y, lines.get(i));
            cursor.y -= lineHeight;
        }
    }

    private List<String> wrapText(String text, PDFont font, float size, float maxWidth) throws IOException {
        List<String> result = new ArrayList<>();
        if (text == null || text.isBlank()) {
            return result;
        }
        String[] paragraphs = text.split("\\r?\\n");
        for (String para : paragraphs) {
            String[] words = para.trim().split("\\s+");
            StringBuilder current = new StringBuilder();
            for (String word : words) {
                if (word.isEmpty()) continue;
                String candidate = current.isEmpty() ? word : current + " " + word;
                if (widthOf(font, size, candidate) <= maxWidth) {
                    current = new StringBuilder(candidate);
                } else {
                    if (!current.isEmpty()) {
                        result.add(current.toString());
                    }
                    current = new StringBuilder(word);
                }
            }
            if (!current.isEmpty()) {
                result.add(current.toString());
            }
        }
        return result;
    }

    private float widthOf(PDFont font, float size, String text) throws IOException {
        return (font.getStringWidth(text) / 1000f) * size;
    }

    private Color parseHexColor(String hex, Color fallback) {
        try {
            String clean = hex.replace("#", "").trim();
            return new Color(Integer.parseInt(clean, 16));
        } catch (Exception e) {
            return fallback;
        }
    }

    private static final class PdfCursor {
        final PDDocument doc;
        final float pageWidth;
        final float pageHeight;
        final float margin;
        final float contentWidth;
        PDPageContentStream stream;
        float y;

        PdfCursor(PDDocument doc, float pageWidth, float pageHeight, float margin, float contentWidth) throws IOException {
            this.doc = doc;
            this.pageWidth = pageWidth;
            this.pageHeight = pageHeight;
            this.margin = margin;
            this.contentWidth = contentWidth;
            startNewPage();
        }

        void startNewPage() throws IOException {
            if (stream != null) {
                stream.close();
            }
            PDPage page = new PDPage(PDRectangle.LETTER);
            doc.addPage(page);
            stream = new PDPageContentStream(doc, page);
            y = pageHeight - margin;
        }

        void ensureSpace(float neededHeight) throws IOException {
            if (y - neededHeight < margin) {
                startNewPage();
            }
        }

        void drawText(PDFont font, float size, Color color, float x, float yPos, String text) throws IOException {
            stream.beginText();
            stream.setFont(font, size);
            stream.setNonStrokingColor(color);
            stream.newLineAtOffset(x, yPos);
            stream.showText(text);
            stream.endText();
        }

        void drawLine(float x1, float y1, float x2, float y2, Color color, float width) throws IOException {
            stream.setStrokingColor(color);
            stream.setLineWidth(width);
            stream.moveTo(x1, y1);
            stream.lineTo(x2, y2);
            stream.stroke();
        }

        void drawImage(org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject image, float x, float yPos, float width, float height) throws IOException {
            stream.drawImage(image, x, yPos, width, height);
        }

        void close() throws IOException {
            if (stream != null) {
                stream.close();
            }
        }
    }
}
