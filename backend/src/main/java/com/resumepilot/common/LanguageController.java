package com.resumepilot.common;

import com.resumepilot.common.LanguageCatalog.SupportedLanguage;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/languages")
@Tag(name = "Languages", description = "Supported English, German, and European Union localization languages")
public class LanguageController {

    @GetMapping
    @Operation(summary = "List supported languages for tailored resumes and cover letters (German and EU languages)")
    public ResponseEntity<ApiResponse<List<SupportedLanguage>>> listLanguages() {
        return ResponseEntity.ok(ApiResponse.ok(LanguageCatalog.listAll()));
    }
}

