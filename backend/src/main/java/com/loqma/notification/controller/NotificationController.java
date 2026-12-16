package com.loqma.notification.controller;

import com.loqma.notification.dto.NotificationResponse;
import com.loqma.notification.service.NotificationService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService service;

    public NotificationController(NotificationService service) {
        this.service = service;
    }

    @GetMapping
    public List<NotificationResponse> list(Authentication authentication) {
        return service.list(authentication.getName());
    }

    @GetMapping("/unread-count")
    public Map<String, Long> unreadCount(Authentication authentication) {
        return Map.of("unreadCount", service.unreadCount(authentication.getName()));
    }

    @PatchMapping("/{id}/read")
    public Map<String, Boolean> markRead(Authentication authentication, @PathVariable String id) {
        service.markRead(authentication.getName(), id);
        return Map.of("read", true);
    }

    @PatchMapping("/read-all")
    public Map<String, Integer> markAllRead(Authentication authentication) {
        return Map.of("updated", service.markAllRead(authentication.getName()));
    }

    @DeleteMapping
    public Map<String, Integer> clearAll(Authentication authentication) {
        return Map.of("deleted", service.clearAll(authentication.getName()));
    }
}