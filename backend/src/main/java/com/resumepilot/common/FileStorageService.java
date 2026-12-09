package com.resumepilot.common;

import com.resumepilot.configuration.AppProperties;
import com.resumepilot.exception.FileValidationException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Comparator;
import java.util.UUID;
import java.util.stream.Stream;

@Slf4j
@Service
@RequiredArgsConstructor
public class FileStorageService {

    private final AppProperties appProperties;

    public String storeUserFile(Long userId, String safeOriginalFilename, byte[] bytes) {
        try {
            Path rootDir = Paths.get(appProperties.upload().directory()).toAbsolutePath().normalize();
            Path userDir = rootDir.resolve("user-" + userId).normalize();
            if (!userDir.startsWith(rootDir)) {
                throw new FileValidationException("Invalid file storage path");
            }
            Files.createDirectories(userDir);
            String uniqueName = UUID.randomUUID() + "_" + TextSanitizer.sanitizeOriginalFilename(safeOriginalFilename);
            Path targetPath = userDir.resolve(uniqueName).normalize();
            if (!targetPath.startsWith(userDir)) {
                throw new FileValidationException("Path traversal detected in filename");
            }
            Files.write(targetPath, bytes);
            return targetPath.toString();
        } catch (IOException e) {
            throw new FileValidationException("Failed to store uploaded file safely", e);
        }
    }

    public void deleteStoredFile(String storedPath) {
        if (storedPath == null || storedPath.isBlank()) {
            return;
        }
        try {
            Path rootDir = Paths.get(appProperties.upload().directory()).toAbsolutePath().normalize();
            Path target = Paths.get(storedPath).toAbsolutePath().normalize();
            if (target.startsWith(rootDir)) {
                Files.deleteIfExists(target);
            }
        } catch (IOException e) {
            log.warn("Could not delete stored file {}: {}", storedPath, e.getMessage());
        }
    }

    public void deleteAllUserFiles(Long userId) {
        try {
            Path rootDir = Paths.get(appProperties.upload().directory()).toAbsolutePath().normalize();
            Path userDir = rootDir.resolve("user-" + userId).normalize();
            if (Files.exists(userDir) && userDir.startsWith(rootDir)) {
                try (Stream<Path> walk = Files.walk(userDir)) {
                    walk.sorted(Comparator.reverseOrder())
                            .forEach(path -> {
                                try {
                                    Files.deleteIfExists(path);
                                } catch (IOException ex) {
                                    log.warn("Failed deleting {}: {}", path, ex.getMessage());
                                }
                            });
                }
            }
        } catch (IOException e) {
            log.warn("Could not clean up user {} upload directory: {}", userId, e.getMessage());
        }
    }
}

