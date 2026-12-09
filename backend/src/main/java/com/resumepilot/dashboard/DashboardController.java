package com.resumepilot.dashboard;

import com.resumepilot.common.ApiResponse;
import com.resumepilot.dashboard.DashboardDtos.DashboardSummaryDto;
import com.resumepilot.dashboard.DashboardDtos.RecentActivityItemDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/dashboard")
@RequiredArgsConstructor
@Tag(name = "Dashboard", description = "Analytics summary and recent activity endpoints")
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/summary")
    @Operation(summary = "Get analytics summary for the authenticated user")
    public ResponseEntity<ApiResponse<DashboardSummaryDto>> getSummary() {
        return ResponseEntity.ok(ApiResponse.ok(dashboardService.getSummary()));
    }

    @GetMapping("/recent-activity")
    @Operation(summary = "Get recent activity timeline for the authenticated user")
    public ResponseEntity<ApiResponse<List<RecentActivityItemDto>>> getRecentActivity() {
        return ResponseEntity.ok(ApiResponse.ok(dashboardService.getRecentActivity()));
    }
}

