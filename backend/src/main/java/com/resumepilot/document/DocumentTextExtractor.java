package com.resumepilot.document;

import com.resumepilot.common.TextSanitizer;
import com.resumepilot.exception.FileValidationException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.usermodel.*;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

@Service
public class DocumentTextExtractor {

    public String extractText(FileValidationService.ValidatedUpload upload) {
        return switch (upload.extension()) {
            case "pdf" -> extractFromPdf(upload.bytes());
            case "docx" -> extractFromDocx(upload.bytes());
            case "txt" -> TextSanitizer.cleanText(new String(upload.bytes(), StandardCharsets.UTF_8));
            default -> throw new FileValidationException("Unsupported format for text extraction: " + upload.extension());
        };
    }

    public String extractFromPdf(byte[] bytes) {
        try (PDDocument document = Loader.loadPDF(bytes)) {
            if (document.isEncrypted()) {
                throw new FileValidationException("Encrypted PDF documents are not supported. Please upload an unlocked PDF.");
            }
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            String text = TextSanitizer.cleanText(stripper.getText(document));
            if (text == null || text.isBlank()) {
                throw new FileValidationException("Could not extract readable text from PDF. Scanned image-only PDFs are not supported without OCR.");
            }
            return text;
        } catch (FileValidationException e) {
            throw e;
        } catch (IOException e) {
            throw new FileValidationException("Failed to extract text from PDF document", e);
        }
    }

    public String extractFromDocx(byte[] bytes) {
        try (XWPFDocument document = new XWPFDocument(new ByteArrayInputStream(bytes))) {
            StringBuilder sb = new StringBuilder();
            for (IBodyElement element : document.getBodyElements()) {
                if (element instanceof XWPFParagraph paragraph) {
                    String line = paragraph.getText();
                    if (line != null && !line.isBlank()) {
                        sb.append(line.trim()).append('\n');
                    }
                } else if (element instanceof XWPFTable table) {
                    for (XWPFTableRow row : table.getRows()) {
                        StringBuilder rowText = new StringBuilder();
                        for (XWPFTableCell cell : row.getTableCells()) {
                            String cellText = cell.getText();
                            if (cellText != null && !cellText.isBlank()) {
                                if (!rowText.isEmpty()) {
                                    rowText.append(" | ");
                                }
                                rowText.append(cellText.trim());
                            }
                        }
                        if (!rowText.isEmpty()) {
                            sb.append(rowText).append('\n');
                        }
                    }
                }
            }
            String text = TextSanitizer.cleanText(sb.toString());
            if (text == null || text.isBlank()) {
                throw new FileValidationException("Could not extract readable text from DOCX document");
            }
            return text;
        } catch (FileValidationException e) {
            throw e;
        } catch (IOException e) {
            throw new FileValidationException("Failed to extract text from DOCX document", e);
        }
    }
}

