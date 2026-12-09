package com.resumepilot.document;

import com.resumepilot.document.PdfFontSupport.ResolvedFonts;
import com.resumepilot.document.ResumeRenderModel.TemplateStyle;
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
public class PdfCoverLetterRenderer {

    private final PdfFontSupport fontSupport;

    public byte[] render(CoverLetterRenderModel model) {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            TemplateStyle style = model.style();
            ResolvedFonts fonts = fontSupport.loadFonts(doc, style.serifFont());
            PDFont regularFont = fonts.regular();
            PDFont boldFont = fonts.bold();
            boolean unicode = fonts.unicodeCapable();

            Color accentColor = parseHexColor(style.accentHex(), new Color(30, 58, 138));
            Color secondaryColor = parseHexColor(style.secondaryHex(), new Color(71, 85, 105));
            Color bodyColor = new Color(30, 41, 59);
            Color darkColor = new Color(15, 23, 42);

            float margin = Math.max(0.75f, style.marginInches()) * 72f;
            float pageWidth = PDRectangle.LETTER.getWidth();
            float pageHeight = PDRectangle.LETTER.getHeight();
            float contentWidth = pageWidth - (2 * margin);
            float bodySize = Math.max(10f, style.bodySizePt());
            float lineHeight = bodySize * 1.48f;

            PdfCursor cursor = new PdfCursor(doc, pageWidth, pageHeight, margin);

            // Sender Header: Full Name
            String safeName = fontSupport.safeText(boldFont, unicode, model.fullName());
            float nameSize = 18f;
            cursor.ensureSpace(26f);
            float nameX = style.centeredHeader()
                    ? margin + Math.max(0f, (contentWidth - widthOf(boldFont, nameSize, safeName)) / 2f)
                    : margin;
            cursor.drawText(boldFont, nameSize, accentColor, nameX, cursor.y, safeName);
            cursor.y -= 20f;

            // Sender Contact Row
            if (model.contactItems() != null && !model.contactItems().isEmpty()) {
                String contactLine = fontSupport.safeText(regularFont, unicode, String.join("  |  ", model.contactItems()));
                for (String cLine : wrapText(contactLine, regularFont, 9f, contentWidth)) {
                    cursor.ensureSpace(13f);
                    float cx = style.centeredHeader()
                            ? margin + Math.max(0f, (contentWidth - widthOf(regularFont, 9f, cLine)) / 2f)
                            : margin;
                    cursor.drawText(regularFont, 9f, secondaryColor, cx, cursor.y, cLine);
                    cursor.y -= 13f;
                }
            }

            cursor.y -= 4f;
            cursor.drawLine(margin, cursor.y, margin + contentWidth, cursor.y, accentColor, 1.0f);
            cursor.y -= 22f;

            // Date
            if (model.letterDate() != null && !model.letterDate().isBlank()) {
                cursor.ensureSpace(lineHeight);
                cursor.drawText(regularFont, bodySize, secondaryColor, margin, cursor.y,
                        fontSupport.safeText(regularFont, unicode, model.letterDate()));
                cursor.y -= (lineHeight + 8f);
            }

            // Recipient Block
            if (model.recipientLines() != null && !model.recipientLines().isEmpty()) {
                for (int i = 0; i < model.recipientLines().size(); i++) {
                    String line = model.recipientLines().get(i);
                    PDFont f = i == 0 ? boldFont : regularFont;
                    Color c = i == 0 ? darkColor : bodyColor;
                    for (String wrapped : wrapText(fontSupport.safeText(f, unicode, line), f, bodySize, contentWidth)) {
                        cursor.ensureSpace(lineHeight);
                        cursor.drawText(f, bodySize, c, margin, cursor.y, wrapped);
                        cursor.y -= (lineHeight * 0.92f);
                    }
                }
                cursor.y -= 12f;
            }

            // Subject Line
            if (model.subjectLine() != null && !model.subjectLine().isBlank()) {
                for (String wrapped : wrapText(fontSupport.safeText(boldFont, unicode, model.subjectLine()),
                        boldFont, bodySize + 0.8f, contentWidth)) {
                    cursor.ensureSpace(lineHeight * 2f);
                    cursor.drawText(boldFont, bodySize + 0.8f, accentColor, margin, cursor.y, wrapped);
                    cursor.y -= lineHeight;
                }
                cursor.y -= 8f;
            }

            // Salutation
            if (model.salutation() != null && !model.salutation().isBlank()) {
                cursor.ensureSpace(lineHeight * 2f);
                cursor.drawText(regularFont, bodySize, darkColor, margin, cursor.y,
                        fontSupport.safeText(regularFont, unicode, model.salutation()));
                cursor.y -= (lineHeight + 6f);
            }

            // Paragraphs
            drawParagraph(cursor, model.openingParagraph(), regularFont, unicode, bodySize, bodyColor, contentWidth, lineHeight);
            if (model.bodyParagraphs() != null) {
                for (String body : model.bodyParagraphs()) {
                    drawParagraph(cursor, body, regularFont, unicode, bodySize, bodyColor, contentWidth, lineHeight);
                }
            }
            drawParagraph(cursor, model.closingParagraph(), regularFont, unicode, bodySize, bodyColor, contentWidth, lineHeight);

            // Sign-off & Signature
            cursor.ensureSpace(lineHeight * 3.5f);
            if (model.signOff() != null && !model.signOff().isBlank()) {
                cursor.y -= 4f;
                cursor.drawText(regularFont, bodySize, bodyColor, margin, cursor.y,
                        fontSupport.safeText(regularFont, unicode, model.signOff()));
                cursor.y -= (lineHeight * 1.9f);
            }
            if (model.signatureName() != null && !model.signatureName().isBlank()) {
                cursor.drawText(boldFont, bodySize + 0.5f, darkColor, margin, cursor.y,
                        fontSupport.safeText(boldFont, unicode, model.signatureName()));
            }

            cursor.close();
            doc.save(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to generate PDF cover letter document", e);
        }
    }

    private void drawParagraph(
            PdfCursor cursor,
            String text,
            PDFont font,
            boolean unicode,
            float size,
            Color color,
            float contentWidth,
            float lineHeight
    ) throws IOException {
        if (text == null || text.isBlank()) {
            return;
        }
        List<String> lines = wrapText(fontSupport.safeText(font, unicode, text.trim()), font, size, contentWidth);
        for (String line : lines) {
            cursor.ensureSpace(lineHeight);
            cursor.drawText(font, size, color, cursor.margin, cursor.y, line);
            cursor.y -= lineHeight;
        }
        cursor.y -= (lineHeight * 0.48f);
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
        PDPageContentStream stream;
        float y;

        PdfCursor(PDDocument doc, float pageWidth, float pageHeight, float margin) throws IOException {
            this.doc = doc;
            this.pageWidth = pageWidth;
            this.pageHeight = pageHeight;
            this.margin = margin;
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

        void close() throws IOException {
            if (stream != null) {
                stream.close();
            }
        }
    }
}

