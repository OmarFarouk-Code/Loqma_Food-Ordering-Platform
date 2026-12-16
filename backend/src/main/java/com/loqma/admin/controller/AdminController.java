package com.loqma.admin.controller;

import com.loqma.admin.repository.AdminUserRepository;
import com.loqma.admin.service.ApprovalService;
import com.loqma.common.enums.AccountStatus;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

/** Legacy approval endpoints; approve/reject delegate to ApprovalService so the same rules apply. */
@RestController
@RequestMapping("/api/admin/users")
public class AdminController {

    private final AdminUserRepository adminUserRepository;
    private final ApprovalService approvalService;

    public AdminController(AdminUserRepository adminUserRepository, ApprovalService approvalService) {
        this.adminUserRepository = adminUserRepository;
        this.approvalService = approvalService;
    }

    public record RejectRequest(String reason) {}

    @GetMapping("/pending")
    public List<Map<String, String>> pending() {
        return adminUserRepository.findByStatus(AccountStatus.PENDING_APPROVAL).stream()
                .map(u -> Map.of("id", u.getId(), "name", u.getName(),
                        "email", u.getEmail(), "role", u.getRole().name()))
                .toList();
    }

    @PatchMapping("/{id}/approve")
    public ResponseEntity<Map<String, String>> approve(@PathVariable String id) {
        approvalService.approveUser(id);
        return ResponseEntity.ok(Map.of("message", "Approved"));
    }

    @PatchMapping("/{id}/reject")
    public ResponseEntity<Map<String, String>> reject(@PathVariable String id,
                                                      @RequestBody(required = false) RejectRequest req) {
        if (req == null || req.reason() == null || req.reason().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A rejection reason is required");
        }
        approvalService.rejectUser(id, req.reason());
        return ResponseEntity.ok(Map.of("message", "Rejected"));
    }
}
