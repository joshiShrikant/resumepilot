package com.resumepilot.document;

import com.resumepilot.configuration.AppProperties;
import com.resumepilot.exception.FileValidationException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@Service
@RequiredArgsConstructor
public class FileValidationService {

    private static final Set<String> RESUME_EXTENSIONS = Set.of("pdf", "docx");
    private static final Set<String> JD_EXTENSIONS = Set.of("pdf", "docx", "txt");
    private static final Set<String> PDF_MIMES = Set.of("application/pdf", "application/x-pdf");
    private static final Set<String> DOCX_MIMES = Set.of(
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/zip",
            "application/octet-stream"
    );
    private static final Set<String> TXT_MIMES = Set.of("text/plain", "application/octet-stream");

    private final AppProperties appProperties;

    public ValidatedUpload validateResumeFile(MultipartFile file) {
        return validate(file, RESUME_EXTENSIONS);
    }

    public ValidatedUpload validateJobDescriptionFile(MultipartFile file) {
        return validate(file, JD_EXTENSIONS);
    }

    private ValidatedUpload validate(MultipartFile file, Set<String> allowedExtensions) {
        if (file == null || file.isEmpty()) {
            throw new FileValidationException("Uploaded file is empty");
        }
        long maxBytes = appProperties.upload() != null && appProperties.upload().maxSizeBytes() > 0
                ? appProperties.upload().maxSizeBytes()
                : 10L * 1024 * 1024;
        if (file.getSize() > maxBytes) {
            throw new FileValidationException("File exceeds maximum allowed size of " + (maxBytes / (1024 * 1024)) + " MB");
        }

        String originalName = file.getOriginalFilename();
        if (originalName == null || originalName.isBlank()) {
            throw new FileValidationException("Filename is required");
        }
        String ext = extractExtension(originalName);
        if (!allowedExtensions.contains(ext)) {
            throw new FileValidationException("Unsupported file extension ." + ext + ". Allowed: " + allowedExtensions);
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new FileValidationException("Unable to read uploaded file", e);
        }

        if (bytes.length == 0 || bytes.length > maxBytes) {
            throw new FileValidationException("Invalid file byte size");
        }

        String contentType = file.getContentType() != null
                ? file.getContentType().toLowerCase(Locale.ROOT).split(";")[0].trim()
                : "application/octet-stream";

        switch (ext) {
            case "pdf" -> {
                if (!PDF_MIMES.contains(contentType) && !"application/octet-stream".equals(contentType)) {
                    throw new FileValidationException("Invalid MIME type for PDF file: " + contentType);
                }
                if (!isPdfSignature(bytes)) {
                    throw new FileValidationException("File content does not match a valid PDF signature");
                }
            }
            case "docx" -> {
                if (!DOCX_MIMES.contains(contentType)) {
                    throw new FileValidationException("Invalid MIME type for DOCX file: " + contentType);
                }
                verifyDocxPackage(bytes);
            }
            case "txt" -> {
                if (!TXT_MIMES.contains(contentType)) {
                    throw new FileValidationException("Invalid MIME type for TXT file: " + contentType);
                }
                verifyPlainText(bytes);
            }
            default -> throw new FileValidationException("Unsupported file type");
        }

        return new ValidatedUpload(originalName, ext, contentType, bytes);
    }

    private String extractExtension(String filename) {
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) {
            throw new FileValidationException("File must have a valid extension");
        }
        return filename.substring(dot + 1).toLowerCase(Locale.ROOT).trim();
    }

    private boolean isPdfSignature(byte[] bytes) {
        return bytes.length >= 5
                && bytes[0] == '%'
                && bytes[1] == 'P'
                && bytes[2] == 'D'
                && bytes[3] == 'F'
                && bytes[4] == '-';
    }

    private void verifyDocxPackage(byte[] bytes) {
        if (bytes.length < 4 || bytes[0] != 'P' || bytes[1] != 'K' || bytes[2] != 0x03 || bytes[3] != 0x04) {
            throw new FileValidationException("File content does not match a valid DOCX archive");
        }
        boolean hasDocumentXml = false;
        int entryCount = 0;
        long totalUncompressedHint = 0;
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                entryCount++;
                if (entryCount > 500) {
                    throw new FileValidationException("DOCX archive contains too many entries");
                }
                String name = entry.getName();
                if (name.contains("..") || name.startsWith("/") || name.startsWith("\\")) {
                    throw new FileValidationException("Suspicious path entry inside DOCX archive");
                }
                if (name.toLowerCase(Locale.ROOT).endsWith("vbaproject.bin")) {
                    throw new FileValidationException("Macro-enabled documents are not permitted");
                }
                if ("word/document.xml".equals(name)) {
                    hasDocumentXml = true;
                }
                if (entry.getSize() > 0) {
                    totalUncompressedHint += entry.getSize();
                    if (totalUncompressedHint > 50L * 1024 * 1024) {
                        throw new FileValidationException("DOCX uncompressed content exceeds safety threshold");
                    }
                }
            }
        } catch (IOException e) {
            throw new FileValidationException("Corrupted or unreadable DOCX archive", e);
        }
        if (!hasDocumentXml) {
            throw new FileValidationException("Uploaded file is not a valid Word DOCX document");
        }
    }

    private void verifyPlainText(byte[] bytes) {
        int checkLen = Math.min(bytes.length, 4096);
        for (int i = 0; i < checkLen; i++) {
            if (bytes[i] == 0) {
                throw new FileValidationException("Binary content is not allowed in text files");
            }
        }
        new String(bytes, StandardCharsets.UTF_8);
    }

    public record ValidatedUpload(String originalFilename, String extension, String mimeType, byte[] bytes) {
    }
}

