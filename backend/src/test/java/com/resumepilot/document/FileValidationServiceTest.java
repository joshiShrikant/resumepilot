package com.resumepilot.document;

import com.resumepilot.configuration.AppProperties;
import com.resumepilot.exception.FileValidationException;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FileValidationServiceTest {

    private final FileValidationService service = new FileValidationService(
            new AppProperties(
                    null,
                    new AppProperties.CorsProperties(List.of("http://localhost:4200")),
                    new AppProperties.UploadProperties("./uploads", 1024 * 1024),
                    null,
                    null,
                    null
            )
    );

    @Test
    void shouldRejectSpoofedPdfContent() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "fake.pdf", "application/pdf", "Not really a pdf".getBytes(StandardCharsets.UTF_8));
        assertThatThrownBy(() -> service.validateResumeFile(file))
                .isInstanceOf(FileValidationException.class)
                .hasMessageContaining("PDF signature");
    }

    @Test
    void shouldRejectUnsupportedExtension() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "script.html", "text/html", "<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8));
        assertThatThrownBy(() -> service.validateResumeFile(file))
                .isInstanceOf(FileValidationException.class)
                .hasMessageContaining("Unsupported file extension");
    }

    @Test
    void shouldRejectDocxWithMacrosOrPathTraversal() throws Exception {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos)) {
            zos.putNextEntry(new ZipEntry("word/document.xml"));
            zos.write("<w:document/>".getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
            zos.putNextEntry(new ZipEntry("word/vbaProject.bin"));
            zos.write(new byte[]{1, 2, 3});
            zos.closeEntry();
        }
        MockMultipartFile macroDocx = new MockMultipartFile(
                "file", "macro.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                baos.toByteArray()
        );
        assertThatThrownBy(() -> service.validateResumeFile(macroDocx))
                .isInstanceOf(FileValidationException.class)
                .hasMessageContaining("Macro-enabled");
    }

    @Test
    void shouldAcceptValidDocxFile() throws Exception {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (XWPFDocument doc = new XWPFDocument()) {
            doc.createParagraph().createRun().setText("Valid Resume Content");
            doc.write(baos);
        }
        MockMultipartFile validDocx = new MockMultipartFile(
                "file", "resume.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                baos.toByteArray()
        );
        var result = service.validateResumeFile(validDocx);
        assertThat(result.extension()).isEqualTo("docx");
        assertThat(result.bytes()).isNotEmpty();
    }
}

